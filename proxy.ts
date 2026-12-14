import { NextResponse, type NextRequest } from "next/server";
import { authConfigured, authDisabled, neonAuth, tokenOk } from "@/lib/auth";

// First gate. Pages go through Neon Auth's middleware (which also refreshes sessions);
// API routes check the session or the CLI token themselves, so they are passed through here.
export async function proxy(req: NextRequest) {
  if (authDisabled() || req.nextUrl.pathname.startsWith("/api/") || (await tokenOk(req.headers)))
    return NextResponse.next();
  if (!authConfigured()) return NextResponse.redirect(new URL("/login", req.url));
  return neonAuth().middleware({ loginUrl: "/login" })(req);
}

export const config = { matcher: ["/boards/:path*", "/new", "/p/:path*"] };
