"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileJson } from "lucide-react";
import { type Board, formatZodError, normalizeBoard } from "@/lib/schema";
import BoardPreview from "./BoardPreview";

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
    const out = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setServerError(out.error ?? `Create failed (${r.status})`);
    router.push(`/p/${out.slug}`);
    router.refresh();
  }

  return (
    <div className="form" style={{ paddingBottom: 48 }}>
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
        <FileJson size={22} />
        <span>{fileName ? `Loaded ${fileName}` : "Drop a .json board here, or click to choose a file"}</span>
        <input type="file" accept="application/json,.json" hidden onChange={(e) => readFile(e.target.files?.[0])} />
      </label>
      <label>
        Or paste the JSON
        <textarea
          className="code"
          rows={10}
          spellCheck={false}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setServerError("");
          }}
        />
      </label>
      <p className="hint">
        Needs <code>title</code>, <code>columns</code> (each with <code>id</code> and <code>name</code>) and, for each
        card, <code>title</code> and <code>column</code>. See the{" "}
        <a href="/template.json" download>
          template
        </a>
        . A board exported from Lanes imports as it is.
      </p>
      {problem && <pre className="err">{problem}</pre>}
      {parsed && (
        <section className="panel">
          <h2>
            {parsed.title}{" "}
            <span className="count">
              {parsed.cards.length} card{parsed.cards.length === 1 ? "" : "s"}
            </span>
          </h2>
          {parsed.description && <p className="hint">{parsed.description}</p>}
          <BoardPreview columns={parsed.columns} cards={parsed.cards} />
          <label>
            Board URL
            <input
              value={slug || parsed.slug}
              pattern="[a-z0-9][a-z0-9\-]{0,62}"
              onChange={(e) => setSlug(e.target.value)}
            />
            <span className="hint">Change it if a board with this URL already exists.</span>
          </label>
        </section>
      )}
      {serverError && <pre className="err">{serverError}</pre>}
      <div className="row">
        <button className="primary" disabled={!parsed || busy} onClick={create}>
          {busy ? "Creating…" : "Create board"}
        </button>
      </div>
    </div>
  );
}
