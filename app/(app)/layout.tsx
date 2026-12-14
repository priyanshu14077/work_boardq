import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, authDisabled, validSession } from "@/lib/auth";
import "../board.css";

// Every board page re-checks the session here; the proxy is only the first gate.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!authDisabled() && !(await validSession((await cookies()).get(COOKIE)?.value))) redirect("/login");
  return <div className="app">{children}</div>;
}
