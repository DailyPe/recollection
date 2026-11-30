import { useState, useEffect } from "react";
import { Payment, columns } from "@/components/users/columns";
import { DataTable } from "@/components/users/data-table";
import { authPost } from "@/lib/backend/session";

async function getData(): Promise<Payment[]> {
  const response = await authPost(import.meta.env.VITE_GET_LOAN_DETAILS, {
    query_type: "all_user_loan_collection_details",
  });
  if (!response.ok) throw new Error(`Error: ${response.status}`);
  const data = await response.json();
  return data.response.map((x: Payment & { fname?: string; mname?: string; lname?: string }) => ({
    ...x,
    name: [x.fname, x.mname, x.lname].filter(Boolean).join(" "),
  }));
}

export const Home = () => {
  const [data, setData] = useState<Payment[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    getData()
      .then((rows) => { setData(rows); setStatus("ready"); })
      .catch((error) => { console.error(error); setStatus("error"); });
  }, []);

  return (
    <div className="container mx-auto py-10">
      {status === "loading" && <p className="mb-4 text-light-3">Loading today's collections… this can take about 20 seconds.</p>}
      {status === "error" && <p className="mb-4" style={{ color: "#e5484d" }}>Could not load today's collections. Refresh the page to try again.</p>}
      <DataTable columns={columns} data={data} />
    </div>
  );
};
