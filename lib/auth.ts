import "server-only";
import { createNeonAuth } from "@neondatabase/auth/next/server";

// Sign-in is Neon Auth (managed Better Auth), email + password.
//   NEON_AUTH_BASE_URL       Neon console → Connect → Auth
//   NEON_AUTH_COOKIE_SECRET  32+ chars, signs the session cookie
//   BOARD_API_TOKEN          bearer token for the CLI and agents (optional)
export const authConfigured = () => !!process.env.NEON_AUTH_BASE_URL && !!process.env.NEON_AUTH_COOKIE_SECRET;

/** Local dev without Neon Auth stays open; production without it stays locked. */
export const authDisabled = () => !authConfigured() && process.env.NODE_ENV !== "production";

let instance: ReturnType<typeof createNeonAuth> | null = null;
export function neonAuth() {
  instance ??= createNeonAuth({
    baseUrl: process.env.NEON_AUTH_BASE_URL!,
    cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
  });
  return instance;
}

const enc = new TextEncoder();
/** Compare by hashing both sides first, so length and content leak no timing. */
async function safeEqual(a: string, b: string) {
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))));
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < u.length; i++) diff |= u[i] ^ v[i];
  return diff === 0;
}

export async function tokenOk(headers: Headers) {
  const bearer = headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  const token = process.env.BOARD_API_TOKEN;
  return !!bearer && !!token && safeEqual(bearer, token);
}

const SESSION_COOKIE = "__Secure-neon-auth.session_token";
export type SessionUser = { name: string; email: string };
const confirmed = new Map<string, { until: number; user: SessionUser }>(); // session token -> confirmation
const CONFIRM_MS = 60_000;

/**
 * Ask Neon Auth whether this session token is live.
 * Not neonAuth().getSession(): that forwards the browser's Origin header, which is absent on Back/Forward and
 * typed-in URLs, so Neon rejects it as an untrusted origin and a signed-in user looks signed out.
 * Here the Origin is always this site's own origin.
 */
async function sessionUser(cookieHeader: string, origin: string): Promise<SessionUser | null> {
  const token = cookieHeader.split(/;\s*/).find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  if (!token) return null;
  const hit = confirmed.get(token);
  if (hit && hit.until > Date.now()) return hit.user;
  try {
    const r = await fetch(`${process.env.NEON_AUTH_BASE_URL}/get-session`, {
      headers: { Cookie: token, Origin: origin },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    const body = r.ok ? await r.json().catch(() => null) : null;
    if (!body?.user) {
      confirmed.delete(token);
      return null;
    }
    const user = { name: String(body.user.name ?? ""), email: String(body.user.email ?? "") };
    if (confirmed.size > 500) confirmed.clear();
    confirmed.set(token, { until: Date.now() + CONFIRM_MS, user });
    return user;
  } catch {
    return null;
  }
}

const originOf = (h: Headers) => {
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
};

/** The signed-in user for a set of request headers, or null. Local dev without Neon Auth gets a stand-in. */
export async function userFrom(h: Headers): Promise<SessionUser | null> {
  if (authDisabled()) return { name: "", email: "" };
  if (!authConfigured()) return null;
  return sessionUser(h.get("cookie") ?? "", originOf(h));
}

/** For server components: the user behind the incoming request. */
export async function currentUser() {
  const { headers } = await import("next/headers");
  return userFrom(await headers());
}

export const hasSession = async () => !!(await currentUser());

export async function isAuthed(req: Request) {
  return (await tokenOk(req.headers)) || !!(await userFrom(req.headers));
}
