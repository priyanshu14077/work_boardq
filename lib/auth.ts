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

/** For server components and route handlers (reads the session cookie via next/headers). */
export async function hasSession() {
  if (authDisabled()) return true;
  if (!authConfigured()) return false;
  const { data } = await neonAuth().getSession();
  return !!data?.user;
}

export async function isAuthed(req: Request) {
  return (await tokenOk(req.headers)) || hasSession();
}
