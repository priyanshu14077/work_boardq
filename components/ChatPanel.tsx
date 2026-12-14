"use client";

import { useEffect, useRef, useState } from "react";
import type { Board } from "@/lib/schema";
import type { Change, Op } from "@/lib/ops";

type Msg =
  | { role: "user"; text: string }
  | {
      role: "assistant";
      text: string;
      changes: Change[];
      problems: string[];
      picked: boolean[];
      status: "open" | "applied" | "discarded";
    }
  | { role: "error"; text: string };

const EXAMPLES = [
  "Move the DNS card to Done",
  "Add a card for writing the launch email under Email, next up",
  "What is waiting on someone?",
];

export default function ChatPanel({
  board,
  onApply,
  onClose,
}: {
  board: Board;
  onApply: (ops: Op[]) => Promise<boolean>;
  onClose: () => void;
}) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Braces matter: newer browsers return a Promise from scrollIntoView, and React must not get it back.
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs, busy]);

  async function send(message: string) {
    const m = message.trim();
    if (!m || busy) return;
    const next: Msg[] = [...msgs, { role: "user", text: m }];
    setMsgs(next);
    setText("");
    setBusy(true);
    const history = next.flatMap((x) => (x.role === "error" ? [] : [{ role: x.role, text: x.text }]));
    try {
      const r = await fetch(`/api/projects/${board.slug}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ history }),
      });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error ?? `Request failed (${r.status})`);
      setMsgs((cur) => [
        ...cur,
        {
          role: "assistant",
          text: out.reply,
          changes: out.changes,
          problems: out.problems,
          picked: out.changes.map((c: Change) => !c.danger),
          status: "open",
        },
      ]);
    } catch (e) {
      setMsgs((cur) => [...cur, { role: "error", text: e instanceof Error ? e.message : "Something went wrong." }]);
    } finally {
      setBusy(false);
    }
  }

  function update(i: number, patch: Partial<Extract<Msg, { role: "assistant" }>>) {
    setMsgs((cur) => cur.map((m, j) => (j === i && m.role === "assistant" ? { ...m, ...patch } : m)));
  }

  async function apply(i: number) {
    const m = msgs[i];
    if (m.role !== "assistant") return;
    const ops = m.changes.filter((_, k) => m.picked[k]).map((c) => c.op);
    if (!ops.length) return;
    if (await onApply(ops)) update(i, { status: "applied" });
  }

  return (
    <aside className="chat" aria-label="Board assistant">
      <header className="chat-h">
        <strong>Ask about this board</strong>
        <button onClick={onClose} aria-label="Close assistant">
          ✕
        </button>
      </header>

      <div className="chat-log">
        {msgs.length === 0 && (
          <div className="chat-empty">
            <p>Describe an update in plain words. You&rsquo;ll see the changes before anything is saved.</p>
            {EXAMPLES.map((e) => (
              <button key={e} className="chat-ex" onClick={() => send(e)}>
                {e}
              </button>
            ))}
          </div>
        )}
        {msgs.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="msg msg-user">
              {m.text}
            </div>
          ) : m.role === "error" ? (
            <div key={i} className="msg msg-err" role="alert">
              {m.text}
            </div>
          ) : (
            <div key={i} className="msg msg-ai">
              <p>{m.text}</p>
              {m.changes.length > 0 && (
                <ul className="chat-changes">
                  {m.changes.map((c, k) => (
                    <li key={k} className={c.danger ? "danger" : undefined}>
                      <label>
                        <input
                          type="checkbox"
                          checked={m.picked[k]}
                          disabled={m.status !== "open"}
                          onChange={(e) => update(i, { picked: m.picked.map((p, j) => (j === k ? e.target.checked : p)) })}
                        />
                        {c.text}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              {m.problems.length > 0 && (
                <ul className="chat-problems">
                  {m.problems.map((p, k) => (
                    <li key={k}>Skipped: {p}</li>
                  ))}
                </ul>
              )}
              {m.changes.length > 0 &&
                (m.status === "open" ? (
                  <div className="row">
                    <button onClick={() => update(i, { status: "discarded" })}>Discard</button>
                    <button className="primary" disabled={!m.picked.some(Boolean)} onClick={() => apply(i)}>
                      Apply {m.picked.filter(Boolean).length} change{m.picked.filter(Boolean).length === 1 ? "" : "s"}
                    </button>
                  </div>
                ) : (
                  <p className="chat-status">{m.status === "applied" ? "Applied" : "Discarded"}</p>
                ))}
            </div>
          ),
        )}
        {busy && <div className="msg msg-ai chat-wait">Working out the changes…</div>}
        <div ref={end} />
      </div>

      <form
        className="chat-in"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <textarea
          rows={3}
          value={text}
          placeholder="e.g. Cloudflare access came through, move it to Done and add a card to set up the tunnel"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(text);
            }
          }}
          aria-label="Message"
        />
        <button className="primary" disabled={busy || !text.trim()}>
          Send
        </button>
      </form>
    </aside>
  );
}
