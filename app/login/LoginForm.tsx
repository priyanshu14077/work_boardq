"use client";

import { useState } from "react";
import { Chevrons } from "@/components/landing/bits";
import { authClient } from "@/lib/auth-client";

export default function LoginForm({ next }: { next: string }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/boards";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim();
    const password = String(f.get("password"));
    setBusy(true);
    setError("");
    const fallback = mode === "in" ? "Wrong email or password." : "Could not create the account.";
    // Neon's client returns { error } on some failures and throws on others (e.g. a 401), so handle both.
    let message = "";
    try {
      const { error } =
        mode === "in"
          ? await authClient.signIn.email({ email, password })
          : await authClient.signUp.email({ email, password, name: String(f.get("name") || email.split("@")[0]) });
      if (error) message = error.message || fallback;
    } catch (err) {
      message = err instanceof Error && err.message ? err.message : fallback;
    }
    setBusy(false);
    if (message) return setError(message);
    // replace, not assign: keeps /login out of history so Back does not land on the form again.
    location.replace(safeNext);
  }

  return (
    <form className="l-login-form" onSubmit={submit}>
      {mode === "up" && (
        <label>
          Name
          <input name="name" autoComplete="name" />
        </label>
      )}
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required autoFocus />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          minLength={8}
          autoComplete={mode === "in" ? "current-password" : "new-password"}
          required
        />
      </label>
      {error && (
        <p className="l-login-err" role="alert">
          {error}
        </p>
      )}
      <button className="l-act l-act-blue" disabled={busy}>
        {busy ? (mode === "in" ? "Signing in" : "Creating account") : mode === "in" ? "Sign in" : "Create account"}
        <Chevrons />
      </button>
      <button
        type="button"
        className="l-login-switch"
        onClick={() => {
          setMode(mode === "in" ? "up" : "in");
          setError("");
        }}
      >
        {mode === "in" ? "No account yet? Create one" : "Have an account? Sign in"}
      </button>
    </form>
  );
}
