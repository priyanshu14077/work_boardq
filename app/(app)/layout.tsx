import { redirect } from "next/navigation";
import { hasSession } from "@/lib/auth";
import "../board.css";

// Every page here reads the session cookie, so none can be prerendered.
export const dynamic = "force-dynamic";

// Every board page re-checks the session here; the proxy is only the first gate.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!(await hasSession())) redirect("/login");
  return <div className="app">{children}</div>;
}
