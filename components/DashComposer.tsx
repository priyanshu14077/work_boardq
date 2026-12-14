"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Composer from "./Composer";

export const HANDOFF_KEY = "lanes:draft-request";

/** Dashboard entry to drafting: hands the text to /new, which drafts straight away. Kept out of the URL. */
export default function DashComposer() {
  const router = useRouter();
  const [text, setText] = useState("");
  return (
    <Composer
      value={text}
      onChange={setText}
      title="Start a board by describing the project"
      onSubmit={() => {
        sessionStorage.setItem(HANDOFF_KEY, text.trim());
        router.push("/new");
      }}
    />
  );
}
