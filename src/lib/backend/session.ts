// Supabase session for the one-auth backend.
// Login: notification /agent_email_login (email or username + password) returns a
// Supabase session. Renewal: auth /refresh_token. Refresh tokens rotate, so the
// new one is always stored.

const stage = String(import.meta.env.VITE_GET_LOAN_DETAILS || "").includes("-dev.") ? "dev" : "prod";
const NOTIF_URL = import.meta.env.VITE_NOTIFICATION_URL || `https://notification-${stage}.dailype.in`;
const AUTH_URL = import.meta.env.VITE_AUTH_URL || `https://auth-${stage}.dailype.in`;

const ACCESS = "authToken"; // same key the app always used
const REFRESH = "refreshToken";
const EXP = "tokenExp";
const RENEW_BEFORE_SECONDS = 120;

function read(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* storage blocked: session lives only in memory for this page */ }
}

function jwtExp(token: string): number | null {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}

function saveSession(access: string, refresh: string, expiresIn?: number) {
  write(ACCESS, access);
  write(REFRESH, refresh);
  write(EXP, String(jwtExp(access) ?? Math.floor(Date.now() / 1000) + (expiresIn ?? 3600)));
}

export function clearSession() {
  [ACCESS, REFRESH, EXP].forEach((k) => write(k, null));
}

function expiresWithin(seconds: number) {
  const exp = Number(read(EXP) || jwtExp(read(ACCESS) || "") || 0);
  return !exp || exp - seconds <= Date.now() / 1000;
}

/** Logged in, or able to renew without asking for the password again. */
export function hasSession() {
  return Boolean(read(ACCESS) && read(REFRESH));
}

export async function login(identifier: string, password: string) {
  const res = await fetch(`${NOTIF_URL}/agent_email_login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: identifier.trim(), password }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw new Error("Wrong email or password");
  if (res.status === 403) throw new Error(data?.message || "Account blocked");
  const s = data?.supabase;
  if (!res.ok || !s?.access_token || !s?.refresh_token) throw new Error(data?.message || "Login failed, try again");
  saveSession(s.access_token, s.refresh_token, s.expires_in);
}

let refreshing: Promise<boolean> | null = null;

/** One shared refresh at a time, so a rotating refresh token is never spent twice. */
export function refreshSession(): Promise<boolean> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const refresh = read(REFRESH);
    if (!refresh) return false;
    try {
      const res = await fetch(`${AUTH_URL}/refresh_token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refresh }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.status !== "success" || !data?.access_token || !data?.refresh_token) return false;
      saveSession(data.access_token, data.refresh_token, data.expires_in);
      return true;
    } catch {
      return false;
    }
  })().finally(() => { refreshing = null; });
  return refreshing;
}

/** A usable access token, renewed shortly before it expires; null means log in again. */
export async function getAccessToken(): Promise<string | null> {
  if (!read(ACCESS)) return null;
  if (expiresWithin(RENEW_BEFORE_SECONDS)) await refreshSession();
  return expiresWithin(0) ? null : read(ACCESS);
}

export function logout() {
  clearSession();
  window.location.href = "/sign-in";
}

/** POST JSON with the current token; on 401/403 renew once and retry; no session → login page. */
export async function authPost(url: string, body: unknown): Promise<Response> {
  const send = (token: string) =>
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: token },
      body: JSON.stringify(body),
    });
  const token = await getAccessToken();
  if (!token) { logout(); throw new Error("Session expired"); }
  let res = await send(token);
  if ((res.status === 401 || res.status === 403) && (await refreshSession())) {
    res = await send(read(ACCESS) || token);
  }
  if (res.status === 401) { logout(); throw new Error("Session expired"); }
  return res;
}

/** Renew in the background while the tab is open, so long sessions never drop. */
export function startAutoRefresh() {
  const id = window.setInterval(() => {
    if (read(REFRESH) && expiresWithin(RENEW_BEFORE_SECONDS + 60)) refreshSession();
  }, 60_000);
  return () => window.clearInterval(id);
}
