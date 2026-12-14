import { NextResponse } from "next/server";
import { COOKIE, checkPassword, makeSession } from "@/lib/auth";

// Slow down guessing. Per instance only, which is enough for one user behind a long password.
const failures = new Map<string, { n: number; until: number }>();

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const f = failures.get(ip);
  if (f && f.until > Date.now())
    return NextResponse.json({ error: "Too many attempts. Wait a minute and try again." }, { status: 429 });

  const form = await req.formData();
  const next = String(form.get("next") ?? "/boards");
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/boards";

  if (!(await checkPassword(String(form.get("password") ?? "")))) {
    const n = (f?.n ?? 0) + 1;
    failures.set(ip, { n, until: n >= 5 ? Date.now() + 60_000 : 0 });
    await new Promise((r) => setTimeout(r, 400));
    return NextResponse.json(
      { error: process.env.APP_PASSWORD ? "That password is wrong." : "APP_PASSWORD is not set on the server." },
      { status: 401 },
    );
  }
  failures.delete(ip);
  const s = await makeSession();
  const res = NextResponse.json({ next: safeNext });
  res.cookies.set(COOKIE, s.value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: s.maxAge,
  });
  return res;
}
