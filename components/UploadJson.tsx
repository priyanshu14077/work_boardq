"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { type Board, formatZodError, normalizeBoard } from "@/lib/schema";

export default function UploadJson({ initialText = "", source = "" }: { initialText?: string; source?: string }) {
  const router = useRouter();
  const [text, setText] = useState(initialText);
  const [fileName, setFileName] = useState(source);
  const [slug, setSlug] = useState("");
  const [over, setOver] = useState(false);
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);

  let parsed: Board | null = null;
  let problem = "";
  if (text.trim()) {
    try {
      const raw = JSON.parse(text);
      parsed = normalizeBoard(slug ? { ...raw, slug } : raw);
    } catch (e) {
      problem = e instanceof SyntaxError ? `Not valid JSON: ${e.message}` : formatZodError(e);
    }
  }

  async function readFile(f: File | undefined) {
    if (!f) return;
    setFileName(f.name);
    setServerError("");
    setText(await f.text());
  }

  async function create() {
    if (!parsed) return;
    setBusy(true);
    setServerError("");
    const r = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed),
    });
    const out = await r.json();
    setBusy(false);
    if (!r.ok) return setServerError(out.error ?? `Create failed (${r.status})`);
    router.push(`/p/${out.slug}`);
  }

  return (
    <div className="form">
      <label
        className={`drop${over ? " over" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          readFile(e.dataTransfer.files[0]);
        }}
      >
        <span>{fileName ? `Loaded ${fileName}` : "Drop a .json board here, or click to choose a file"}</span>
        <input
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => readFile(e.target.files?.[0])}
        />
      </label>
      <p className="hint">
        Or paste it below. Shape: <a href="/template.json" download>template.json</a>. Required: <code>title</code>,{" "}
        <code>columns[].id/name</code>, and for each card <code>title</code> + <code>column</code>. A board exported from
        this app imports as-is.
      </p>
      <label>
        JSON
        <textarea
          rows={10}
          spellCheck={false}
          style={{ fontFamily: "ui-monospace, monospace", fontSize: 12 }}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setServerError("");
          }}
        />
      </label>
      {problem && <pre className="err">{problem}</pre>}
      {parsed && (
        <fieldset>
          <legend>Preview</legend>
          <div>
            <strong>{parsed.title}</strong> · {parsed.cards.length} cards
            {parsed.description && <p className="hint">{parsed.description}</p>}
          </div>
          <div className="chips">
            {parsed.columns.map((c) => (
              <span key={c.id}>
                {c.name} {parsed!.cards.filter((x) => x.column === c.id).length}
              </span>
            ))}
          </div>
          <label>
            Slug (change it if a project with this slug exists)
            <input
              value={slug || parsed.slug}
              pattern="[a-z0-9][a-z0-9\-]{0,62}"
              onChange={(e) => setSlug(e.target.value)}
            />
          </label>
        </fieldset>
      )}
      {serverError && <pre className="err">{serverError}</pre>}
      <div className="row">
        <button className="primary" disabled={!parsed || busy} onClick={create}>
          Create board from JSON
        </button>
      </div>
    </div>
  );
}
