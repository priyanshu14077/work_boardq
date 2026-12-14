// Single-user sign-in. Runs in both proxy and route handlers, so it only uses Web Crypto.
//   APP_PASSWORD     the password for the sign-in page (required in production)
//   SESSION_SECRET   signs the session cookie; defaults to APP_PASSWORD, so changing the password signs you out
//   BOARD_API_TOKEN  bearer token for the CLI and agents (optional)
export const COOKIE = "lanes_session";
const MAX_AGE = 60 * 60 * 24 * 30;
const enc = new TextEncoder();

const password = () => process.env.APP_PASSWORD ?? "";
const secret = () => process.env.SESSION_SECRET || password();

/** Local dev without APP_PASSWORD stays open; production without it stays locked. */
export const authDisabled = () => !password() && process.env.NODE_ENV !== "production";

const b64url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function hmac(msg: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}

/** Compare by hashing both sides first, so length and content leak no timing. */
export async function safeEqual(a: string, b: string) {
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))));
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < u.length; i++) diff |= u[i] ^ v[i];
  return diff === 0;
}

export async function checkPassword(given: string) {
  return !!password() && (await safeEqual(given, password()));
}

export async function makeSession() {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  return { value: `${exp}.${await hmac(`v1:${exp}`)}`, maxAge: MAX_AGE };
}

export async function validSession(value: string | undefined) {
  if (!value || !secret()) return false;
  const [exp, sig] = value.split(".");
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return safeEqual(sig, await hmac(`v1:${exp}`));
}

/** True for a valid session cookie, or a valid bearer token on API calls. */
export async function isAuthed(req: { headers: Headers; cookies: { get(n: string): { value: string } | undefined } }) {
  if (authDisabled()) return true;
  const bearer = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  const token = process.env.BOARD_API_TOKEN;
  if (bearer && token && (await safeEqual(bearer, token))) return true;
  return validSession(req.cookies.get(COOKIE)?.value);
}
