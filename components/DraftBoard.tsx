"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, Braces, RotateCcw, Square } from "lucide-react";
import { postStream, streamError } from "@/lib/ndjson-client";
import { type Board, formatZodError, normalizeBoard } from "@/lib/schema";
import { tidyDraft } from "@/lib/draft";
import BoardPreview from "./BoardPreview";
import Composer from "./Composer";
import { HANDOFF_KEY } from "./DashComposer";

type Col = { id: string; name: string };
type Live = { model: string; switched: boolean; title: string; columns: Col[]; cards: { column: string; title: string; area: string }[] };
type Phase = { at: "compose" } | { at: "drafting"; live: Live } | { at: "review"; board: Board; raw: unknown };

const empty = (): Live => ({ model: "", switched: false, title: "", columns: [], cards: [] });

/**
 * Describe a project, watch the board draft itself, ask for changes, then create it.
 * `onEditJson` hands the draft to the JSON tab for hand edits.
 */
export default function DraftBoard({ onEditJson }: { onEditJson: (json: string) => void }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<Phase>({ at: "compose" });
  const [change, setChange] = useState("");
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const lastReview = useRef<Phase | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  // Arriving from the dashboard's composer: pick up its text and start straight away. Deferred a tick so a
  // development double-mount (which aborts the first mount's request) starts it only once.
  useEffect(() => {
    const t = setTimeout(() => {
      const handed = sessionStorage.getItem(HANDOFF_KEY);
      if (!handed) return;
      sessionStorage.removeItem(HANDOFF_KEY);
      setText(handed);
      draft(handed);
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function draft(requirements: string, revise?: { draft: unknown; change: string }) {
    setError("");
    lastReview.current = phase.at === "review" ? phase : null;
    setPhase({ at: "drafting", live: empty() });
    const ctl = (abort.current = new AbortController());
    let done: unknown = null;
    try {
      await postStream(
        "/api/draft",
        { requirements, revise },
        (e) => {
          if (e.t === "status")
            setPhase((p) =>
              p.at === "drafting" ? { at: "drafting", live: { ...p.live, model: String(e.model), switched: !!p.live.model } } : p,
            );
          else if (e.t === "progress")
            setPhase((p) =>
              p.at === "drafting"
                ? {
                    at: "drafting",
                    live: { ...p.live, title: String(e.title), columns: e.columns as Col[], cards: e.cards as Live["cards"] },
                  }
                : p,
            );
          else if (e.t === "error") throw new Error(String(e.message));
          else if (e.t === "done") done = e.board;
        },
        ctl.signal,
      );
      if (!done) throw new Error("The draft was cut off. Try again.");
      let board: Board;
      try {
        board = normalizeBoard(tidyDraft(done));
      } catch (err) {
        throw new Error(`The draft didn't fit the board format:\n${formatZodError(err)}`);
      }
      setPhase({ at: "review", board, raw: tidyDraft(done) });
      setChange("");
    } catch (err) {
      setError(streamError(err));
      // Stopping or failing a revision goes back to the draft you had; a first draft goes back to the text.
      setPhase(lastReview.current ?? { at: "compose" });
    } finally {
      abort.current = null;
    }
  }

  async function create(board: Board) {
    setCreating(true);
    setError("");
    // If the slug is taken, try board-2, board-3, ...: a drafted board should never fail on its URL.
    let problem = "Couldn't find a free URL for this board. Rename it in the JSON tab.";
    for (let n = 1; n <= 6; n++) {
      const slug = n === 1 ? board.slug : `${board.slug.slice(0, 58)}-${n}`;
      const r = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...board, slug }),
      });
      const out = await r.json().catch(() => ({}));
      if (r.ok) {
        router.push(`/p/${out.slug}`);
        router.refresh();
        return;
      }
      if (r.status !== 409) {
        problem = out.error ?? `Create failed (${r.status})`;
        break;
      }
    }
    setError(problem);
    setCreating(false);
  }

  if (phase.at === "compose")
    return (
      <div className="new-hero">
        <Composer value={text} onChange={setText} onSubmit={() => draft(text)} autoFocus />
        {error && <p className="err">{error}</p>}
      </div>
    );

  if (phase.at === "drafting") {
    const { live } = phase;
    return (
      <div className="preview new-hero">
        <div className="preview-head">
          <div>
            <h2>{live.title || "Drafting your board"}</h2>
            <p className="drafting-line" role="status">
              <span className="dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              {live.cards.length
                ? `${live.cards.length} card${live.cards.length === 1 ? "" : "s"} so far`
                : live.switched
                  ? "That model is busy, trying another"
                  : live.columns.length
                    ? "Laying out the work"
                    : "Reading your description"}
              {live.model && <span className="chat-model">{live.model}</span>}
            </p>
          </div>
          <span className="spacer" />
          <button onClick={() => abort.current?.abort()}>
            <Square size={13} fill="currentColor" />
            Stop
          </button>
        </div>
        <BoardPreview columns={live.columns} cards={live.cards} live />
      </div>
    );
  }

  const { board, raw } = phase;
  return (
    <div className="preview new-hero">
      <div className="preview-head">
        <div style={{ minWidth: 0 }}>
          <h2>{board.title}</h2>
          {board.description && <p>{board.description}</p>}
        </div>
        <span className="spacer" />
        <button className="ghost" onClick={() => setPhase({ at: "compose" })} title="Back to your description">
          <RotateCcw size={15} />
          Start over
        </button>
        <button onClick={() => onEditJson(JSON.stringify(raw, null, 2))}>
          <Braces size={15} />
          Edit as JSON
        </button>
        <button className="primary" disabled={creating} onClick={() => create(board)}>
          {creating ? "Creating…" : `Create board with ${board.cards.length} cards`}
        </button>
      </div>

      <BoardPreview columns={board.columns} cards={board.cards} />

      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          if (change.trim().length >= 2) draft(text, { draft: raw, change: change.trim() });
        }}
      >
        <div className="refine">
          <textarea
            rows={1}
            value={change}
            aria-label="Ask for changes"
            placeholder="Ask for changes: “split design into two cards”, “Sam owns testing”, “add a QA column”"
            onChange={(e) => setChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (change.trim().length >= 2) draft(text, { draft: raw, change: change.trim() });
              }
            }}
            style={{ minHeight: 0 }}
          />
          <button className="ai" disabled={change.trim().length < 2}>
            Revise
            <ArrowUp size={15} />
          </button>
        </div>
      </form>
      {error && <p className="err">{error}</p>}
    </div>
  );
}
