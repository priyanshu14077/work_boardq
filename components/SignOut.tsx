"use client";

import { authClient } from "@/lib/auth-client";

export default function SignOut() {
  return (
    <button
      onClick={async () => {
        await authClient.signOut();
        location.assign("/");
      }}
    >
      Sign out
    </button>
  );
}
