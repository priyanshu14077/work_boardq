"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export default function SignOut({ compact = false }: { compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      className={`ghost${compact ? " icon" : ""}`}
      style={compact ? undefined : { justifyContent: "flex-start" }}
      disabled={busy}
      title="Sign out"
      onClick={async () => {
        setBusy(true);
        await authClient.signOut().catch(() => {});
        location.assign("/");
      }}
    >
      <LogOut size={16} />
      {!compact && <span className="label">{busy ? "Signing out…" : "Sign out"}</span>}
    </button>
  );
}
