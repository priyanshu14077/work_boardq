import { redirect } from "next/navigation";
import LoginForm from "./LoginForm";
import { Mark, NAME } from "@/components/landing/bits";
import { hasSession } from "@/lib/auth";
import "../landing.css";

export const dynamic = "force-dynamic";

const safe = (next?: string) => (next && next.startsWith("/") && !next.startsWith("//") ? next : "/boards");

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safe((await searchParams).next);
  // Already signed in (e.g. pressed Back onto this page): skip the form.
  if (await hasSession()) redirect(next);
  return (
    <div className="l l-login">
      <div className="l-login-box">
        <span className="l-brand">
          <Mark />
          {NAME.toLowerCase()}
        </span>
        <h1>Your boards</h1>
        <LoginForm next={next} />
      </div>
    </div>
  );
}
