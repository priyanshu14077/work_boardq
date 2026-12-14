import LoginForm from "./LoginForm";
import { Mark, NAME } from "@/components/landing/bits";
import "../landing.css";

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="l l-login">
      <div className="l-login-box">
        <span className="l-brand">
          <Mark />
          {NAME.toLowerCase()}
        </span>
        <h1>Sign in to your boards</h1>
        <LoginForm next={next ?? "/boards"} />
      </div>
    </div>
  );
}
