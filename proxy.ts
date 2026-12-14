import { NextResponse, type NextRequest } from "next/server";
import { isAuthed } from "@/lib/auth";

// First gate for the app. Route handlers and the (app) layout check again; this only saves a round trip.
export async function proxy(req: NextRequest) {
  if (await isAuthed(req)) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  const url = new URL("/login", req.url);
  url.searchParams.set("next", req.nextUrl.pathname);
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/boards/:path*", "/new", "/p/:path*", "/api/projects/:path*"] };
