"use client";

import { useState } from "react";

/** Free-text requirements in, board JSON out. The JSON then goes through the normal upload preview. */
export default function DraftBoard({ onDraft }: { onDraft: (json: string) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function draft() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requirements: text }),
      });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error ?? `Drafting failed (${r.status})`);
      onDraft(JSON.stringify(out, null, 2));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Drafting failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="form">
      <p className="hint">
        Paste requirements, meeting notes or a to-do list. Gemini drafts a board; you check it in the JSON preview
        before anything is created.
      </p>
      <label>
        Requirements
        <textarea
          rows={12}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"Relaunch the studio site by March.\nDone: repo set up.\nNeed: pick heading type (Ana), write 3 case studies, point domain at Vercel, set up analytics."}
        />
      </label>
      {error && <pre className="err">{error}</pre>}
      <div className="row">
        <button className="primary" disabled={busy || text.trim().length < 10} onClick={draft}>
          {busy ? "Drafting…" : "Draft board"}
        </button>
      </div>
    </div>
  );
}
