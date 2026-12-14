import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { boardList } from "@/lib/data";
import Sidebar from "@/components/Sidebar";
import "../board.css";

// Every page here reads the session cookie, so none can be prerendered.
export const dynamic = "force-dynamic";

// Every board page re-checks the session here; the proxy is only the first gate.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const [boards, jar] = await Promise.all([boardList().catch(() => []), cookies()]);
  const collapsed = jar.get("lanes-side")?.value === "collapsed";
  return (
    <div className="app">
      <Sidebar
        collapsed={collapsed}
        boards={boards.map((b) => ({ slug: b.slug, title: b.title }))}
        user={user}
      >
        {children}
      </Sidebar>
    </div>
  );
}
