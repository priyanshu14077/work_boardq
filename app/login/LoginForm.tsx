"use client";

import { useState } from "react";
import { Chevrons } from "@/components/landing/bits";

export default function LoginForm({ next }: { next: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="l-login-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        const r = await fetch("/api/login", { method: "POST", body: new FormData(e.currentTarget) });
        const out = await r.json().catch(() => ({}));
        setBusy(false);
        if (!r.ok) return setError(out.error ?? "Sign-in failed.");
        location.assign(out.next);
      }}
    >
      <input type="hidden" name="next" value={next} />
      <label>
        Password
        <input name="password" type="password" autoComplete="current-password" required autoFocus />
      </label>
      {error && <p className="l-login-err" role="alert">{error}</p>}
      <button className="l-act l-act-blue" disabled={busy}>
        {busy ? "Signing in" : "Sign in"}
        <Chevrons />
      </button>
    </form>
  );
}
