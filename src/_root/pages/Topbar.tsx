import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useUserContext } from "@/context/AuthContext";

const Topbar = () => {
  const { signOut } = useUserContext();
  return (
    <section className="topbar flex justify-between items-center">
      <div className="py-4 px-5">
        <Link to="/" className="flex gap-3 items-center">
          <img src="/assets/images/logo.png" alt="logo" width={130} height={325} />
        </Link>
      </div>
      <div className="px-5">
        <Button variant="ghost" onClick={signOut}>Log out</Button>
      </div>
    </section>
  );
};

export default Topbar;
