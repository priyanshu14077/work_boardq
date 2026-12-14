"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Board } from "@/lib/schema";
import type { Change, Op } from "@/lib/ops";
import { postStream, streamError } from "@/lib/ndjson-client";
import Spark from "./Spark";
import { ArrowRight, ArrowUp, Check, Columns3, Pencil, Plus, RotateCcw, Square, Trash2, X } from "lucide-react";

type Assistant = {
  role: "assistant";
  text: string;
  changes: Change[];
  problems: string[];
  picked: boolean[];
  status: "open" | "applied" | "discarded";
};
type Msg = { role: "user"; text: string } | Assistant | { role: "error"; text: string; retry?: string };

/** The answer while it streams in: which model, and the reply so far. */
type Live = { model: string; text: string; switched?: boolean };

const EXAMPLES = [
  "What is waiting on someone?",
  "Move the first card in Next up to In progress",
  "Add a card to write the launch notes, next up",
];

const KIND: Record<Op["op"], { Icon: typeof Plus; label: string }> = {
  add_card: { Icon: Plus, label: "Add card" },
  move_card: { Icon: ArrowRight, label: "Move card" },
  update_card: { Icon: Pencil, label: "Edit card" },
  delete_card: { Icon: Trash2, label: "Delete card" },
  add_column: { Icon: Columns3, label: "Add column" },
};

const MAX_KEPT = 40;
const storeKey = (slug: string) => `lanes:chat:${slug}`;

/** Reveal streamed text at a steady pace, so big chunks read like typing instead of jumping in. */
function useTyped(target: string) {
  const [shown, setShown] = useState("");
  const shownRef = useRef("");
  useEffect(() => {
    if (!target.startsWith(shownRef.current)) shownRef.current = "";
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      shownRef.current = target;
      setShown(target);
      return;
    }
    let raf = 0;
    const step = () => {
      const cur = shownRef.current;
      if (cur.length >= target.length) return;
      // Faster when far behind, so long replies never lag much.
      const n = Math.max(2, Math.ceil((target.length - cur.length) / 12));
      shownRef.current = target.slice(0, cur.length + n);
      setShown(shownRef.current);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return shown;
}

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
  const [live, setLive] = useState<Live | null>(null);
  const [applying, setApplying] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const loaded = useRef(false);
  const typed = useTyped(live?.text ?? "");
  const busy = live !== null;

  // The conversation survives reloads, per board, on this device only.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey(board.slug)) ?? "[]") as Msg[];
      // An answer that was never applied can't be applied later: the board has moved on.
      setMsgs(saved.map((m) => (m.role === "assistant" && m.status === "open" ? { ...m, status: "discarded" } : m)));
    } catch {}
    loaded.current = true;
    input.current?.focus();
  }, [board.slug]);
  useEffect(() => {
    if (!loaded.current) return;
    try {
      localStorage.setItem(storeKey(board.slug), JSON.stringify(msgs.slice(-MAX_KEPT)));
    } catch {}
  }, [msgs, board.slug]);

  // Stay pinned to the bottom while text streams in, unless you scrolled up to read.
  const pinned = useRef(true);
  useLayoutEffect(() => {
    const el = log.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [msgs, typed, live?.model]);

  // Stop any request still running when the panel closes.
  useEffect(() => () => abort.current?.abort(), []);

  // Grow the box with what you type, up to a limit.
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [text]);

  async function send(message: string, base: Msg[] = msgs) {
    const m = message.trim();
    if (!m || abort.current) return;
    const next: Msg[] = [...base.filter((x) => x.role !== "error"), { role: "user", text: m }];
    setMsgs(next);
    setText("");
    setLive({ model: "", text: "" });
    pinned.current = true;
    const history = next.flatMap((x) => (x.role === "error" ? [] : [{ role: x.role, text: x.text }])).slice(-20);
    const ctl = (abort.current = new AbortController());
    let done = false;
    try {
      await postStream(
        `/api/projects/${board.slug}/chat`,
        { history },
        (e) => {
          if (e.t === "status") setLive((l) => ({ model: String(e.model), text: l?.text ?? "", switched: !!l?.model }));
          else if (e.t === "reply") setLive((l) => ({ ...(l ?? { model: "" }), text: String(e.text) }));
          else if (e.t === "error") throw new Error(String(e.message));
          else if (e.t === "plan") {
            done = true;
            const changes = e.changes as Change[];
            setMsgs((cur) => [
              ...cur,
              {
                role: "assistant",
                text: String(e.reply),
                changes,
                problems: e.problems as string[],
                picked: changes.map((c) => !c.danger),
                status: "open",
              },
            ]);
          }
        },
        ctl.signal,
      );
      if (!done) throw new Error("The answer was cut off. Try again.");
    } catch (err) {
      setMsgs((cur) => [...cur, { role: "error", text: streamError(err), retry: m }]);
    } finally {
      abort.current = null;
      setLive(null);
      input.current?.focus();
    }
  }

  function update(i: number, patch: Partial<Assistant>) {
    setMsgs((cur) => cur.map((m, j) => (j === i && m.role === "assistant" ? { ...m, ...patch } : m)));
  }

  async function apply(i: number) {
    const m = msgs[i];
    if (m.role !== "assistant") return;
    const ops = m.changes.filter((_, k) => m.picked[k]).map((c) => c.op);
    if (!ops.length) return;
    setApplying(i);
    if (await onApply(ops)) update(i, { status: "applied" });
    setApplying(null);
  }

  // Ask the failed question again: drop it and its error, then resend.
  const retry = (i: number, message: string) => send(message, msgs.slice(0, i - 1));

  const lastOpen = msgs.findLastIndex((m) => m.role === "assistant" && m.status === "open");

  return (
    <aside className="chat" aria-label="Board assistant">
      <header className="chat-h">
        <span className="chat-title">
          <Spark size={15} />
          <strong>Ask AI</strong>
          <span className="chat-sub">{board.title}</span>
        </span>
        <span className="chat-tools">
          {msgs.length > 0 && (
            <button className="ghost sm" disabled={busy} onClick={() => setMsgs([])} title="Start a new conversation">
              <RotateCcw size={14} />
              New chat
            </button>
          )}
          <button className="ghost icon sm" onClick={onClose} aria-label="Close assistant" title="Close (Esc)">
            <X size={16} />
          </button>
        </span>
      </header>

      <div
        className="chat-log"
        ref={log}
        onScroll={(e) => {
          const el = e.currentTarget;
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
      >
        {msgs.length === 0 && !busy && (
          <div className="chat-empty">
            <Spark size={22} />
            <p>
              Tell me what happened or what&rsquo;s next, in plain words. I&rsquo;ll list the changes; nothing is saved
              until you press Apply.
            </p>
            <div className="chat-exs">
              {EXAMPLES.map((e) => (
                <button key={e} className="chat-ex" onClick={() => send(e)}>
                  {e}
                </button>
              ))}
            </div>
          </div>
        )}

        {msgs.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="msg msg-user">
              {m.text}
            </div>
          ) : m.role === "error" ? (
            <div key={i} className="msg msg-err" role="alert">
              <span>{m.text}</span>
              {m.retry && i === msgs.length - 1 && (
                <button className="ghost sm" disabled={busy} onClick={() => retry(i, m.retry!)}>
                  Try again
                </button>
              )}
            </div>
          ) : (
            <div key={i} className={`msg msg-ai${m.status !== "open" ? " settled" : ""}`}>
              <p>{m.text}</p>
              {m.changes.length > 0 && (
                <ul className="chat-changes">
                  {m.changes.map((c, k) => (
                    <li key={k} className={`chg${c.danger ? " danger" : ""}`}>
                      <label>
                        <input
                          type="checkbox"
                          checked={m.picked[k]}
                          disabled={m.status !== "open"}
                          onChange={(e) =>
                            update(i, { picked: m.picked.map((p, j) => (j === k ? e.target.checked : p)) })
                          }
                        />
                        <span className={`chg-icon chg-${c.op.op}`} title={KIND[c.op.op].label}>
                          {(() => {
                            const { Icon } = KIND[c.op.op];
                            return <Icon size={13} strokeWidth={2.4} />;
                          })()}
                        </span>
                        <span>{c.text}</span>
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
                    <button className="ghost sm" onClick={() => update(i, { status: "discarded" })}>
                      Discard
                    </button>
                    <button
                      className="primary sm"
                      disabled={!m.picked.some(Boolean) || applying !== null || i !== lastOpen}
                      onClick={() => apply(i)}
                    >
                      {applying === i
                        ? "Applying…"
                        : `Apply ${m.picked.filter(Boolean).length} change${m.picked.filter(Boolean).length === 1 ? "" : "s"}`}
                    </button>
                  </div>
                ) : (
                  <p className={`chat-status ${m.status}`}>
                    {m.status === "applied" ? (
                      <>
                        <Check size={14} /> Applied to the board
                      </>
                    ) : (
                      "Not applied"
                    )}
                  </p>
                ))}
            </div>
          ),
        )}

        {busy && (
          <div className="msg msg-ai live" aria-busy="true">
            {typed ? (
              <p>
                {typed}
                <span className="caret" aria-hidden="true" />
              </p>
            ) : (
              <p className="thinking">
                <span className="dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                {live?.switched ? "That model is busy, trying another" : live?.model ? "Reading the board" : "Connecting"}
              </p>
            )}
            {live?.model && <span className="chat-model">{live.model}</span>}
          </div>
        )}
        {/* Screen readers hear finished answers once, not every streamed character. */}
        <p className="sr-only" aria-live="polite">
          {msgs.at(-1)?.role === "assistant" ? msgs.at(-1)!.text : ""}
        </p>
      </div>

      <form
        className="chat-in"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <div className="chat-box">
          <textarea
            ref={input}
            rows={1}
            value={text}
            placeholder="Tell Ask AI what changed"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(text);
              }
            }}
            aria-label="Message"
          />
          {busy ? (
            <button type="button" className="sm" onClick={() => abort.current?.abort()}>
              <Square size={11} fill="currentColor" /> Stop
            </button>
          ) : (
            <button className="ai icon sm" disabled={!text.trim()} aria-label="Send" title="Send (Enter)">
              <ArrowUp size={16} />
            </button>
          )}
        </div>
        <p className="chat-hint">Enter to send, Shift+Enter for a new line, ⌘J to open or close</p>
      </form>
    </aside>
  );
}
