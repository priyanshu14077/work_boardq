"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { type Board, type Card, nextCardId, today } from "@/lib/schema";
import { downloadJson, putBoard } from "@/lib/client";
import { hueStyle } from "@/lib/hue";
import { applyOps, type Op } from "@/lib/ops";
import ChatPanel from "./ChatPanel";

type Draft = Omit<Card, "id" | "updated"> & { id?: string };

const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort((a, b) => a.localeCompare(b));

export default function BoardView({ initial }: { initial: Board }) {
  const [board, setBoard] = useState(initial);
  const [q, setQ] = useState("");
  const [area, setArea] = useState("");
  const [owner, setOwner] = useState("");
  const [msg, setMsg] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [chat, setChat] = useState(false);
  const [overCol, setOverCol] = useState<string | null>(null);
  const dlg = useRef<HTMLDialogElement>(null);
  const dragId = useRef<string | null>(null);
  const latest = useRef(board);
  latest.current = board;

  const areas = useMemo(() => uniq([...board.areas, ...board.cards.map((c) => c.area)]), [board]);
  const owners = useMemo(() => uniq([...board.owners, ...board.cards.map((c) => c.owner)]), [board]);

  // Pick up edits made elsewhere (another tab, the CLI, an agent editing the JSON).
  useEffect(() => {
    const t = setInterval(async () => {
      if (dlg.current?.open) return;
      const r = await fetch(`/api/projects/${board.slug}`, { cache: "no-store" }).catch(() => null);
      if (!r?.ok) return;
      const b: Board = await r.json();
      if (b.rev !== latest.current.rev) setBoard(b);
    }, 5000);
    return () => clearInterval(t);
  }, [board.slug]);

  /** Save a new version of the board. Resolves true when the save landed. */
  async function commit(next: Board) {
    setBoard(next);
    setMsg("Saving…");
    const res = await putBoard(next);
    setBoard(res.board);
    setMsg(res.error ?? (res.conflict ? "The board changed elsewhere; reloaded it. Redo your last change." : "Saved"));
    return !res.error && !res.conflict;
  }

  // Assistant changes apply to the latest board we hold, then save with the usual rev check.
  const applyFromChat = (ops: Op[]) => commit(applyOps(latest.current, ops));

  function openCard(card: Card | null, column?: string) {
    setDraft(
      card
        ? { ...card }
        : { title: "", area: "", owner: "", notes: "", column: column ?? board.columns[0].id },
    );
    queueMicrotask(() => dlg.current?.showModal());
  }

  function saveDraft(d: Draft) {
    const stamp = { updated: today() };
    const cards = d.id
      ? board.cards.map((c) => (c.id === d.id ? { ...c, ...d, ...stamp } as Card : c))
      : [...board.cards, { ...d, ...stamp, id: nextCardId(board.idPrefix, board.cards) }];
    commit({ ...board, cards });
  }

  function remove(id: string) {
    commit({ ...board, cards: board.cards.filter((c) => c.id !== id) });
  }

  function drop(column: string) {
    setOverCol(null);
    const card = board.cards.find((c) => c.id === dragId.current);
    dragId.current = null;
    if (!card || card.column === column) return;
    // Move to the end of the target column so order within a column reflects arrival.
    const rest = board.cards.filter((c) => c.id !== card.id);
    commit({ ...board, cards: [...rest, { ...card, column, updated: today() }] });
  }

  const needle = q.trim().toLowerCase();
  const visible = (c: Card) =>
    (!area || c.area === area) &&
    (!owner || c.owner === owner) &&
    (!needle || `${c.id} ${c.title} ${c.notes}`.toLowerCase().includes(needle));

  return (
    <>
      <header className="top">
        <Link href="/boards" className="crumb">
          ← Boards
        </Link>
        <h1>{board.title}</h1>
        <input placeholder="Search" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Area" value={area} onChange={(e) => setArea(e.target.value)}>
          <option value="">All areas</option>
          {areas.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <select aria-label="Owner" value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="">All owners</option>
          {owners.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
        <button className="primary" onClick={() => openCard(null)}>
          + Card
        </button>
        <span className="msg" role="status">
          {msg}
        </span>
        <span className="spacer" />
        <button className={chat ? "primary" : undefined} aria-pressed={chat} onClick={() => setChat(!chat)}>
          Ask AI
        </button>
        <button onClick={() => downloadJson(`${board.slug}.json`, board)}>Export JSON</button>
        <Link className="btn" href={`/p/${board.slug}/settings`}>
          Settings
        </Link>
      </header>

      <div className={chat ? "with-chat" : undefined}>
      <main className="board">
        {board.columns.map((col) => {
          const cards = board.cards.filter((c) => c.column === col.id && visible(c));
          return (
            <section
              key={col.id}
              className={`col${overCol === col.id ? " over" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setOverCol(col.id);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setOverCol(null);
              }}
              onDrop={() => drop(col.id)}
            >
              <h2>
                <span>{col.name}</span>
                <span>
                  {cards.length}{" "}
                  <button
                    aria-label={`Add card to ${col.name}`}
                    style={{ padding: "0 6px", marginLeft: 4 }}
                    onClick={() => openCard(null, col.id)}
                  >
                    +
                  </button>
                </span>
              </h2>
              {cards.map((c) => (
                <article
                  key={c.id}
                  className="card"
                  draggable
                  tabIndex={0}
                  onDragStart={() => (dragId.current = c.id)}
                  onClick={() => openCard(c)}
                  onKeyDown={(e) => e.key === "Enter" && openCard(c)}
                >
                  <div className="t">{c.title}</div>
                  <div className="meta">
                    {c.area && (
                      <span className="area" style={hueStyle(c.area)}>
                        {c.area}
                      </span>
                    )}
                    {c.owner && <span>{c.owner}</span>}
                    <span>
                      {c.id} · {c.updated}
                    </span>
                  </div>
                  {c.notes && <div className="notes">{c.notes}</div>}
                </article>
              ))}
            </section>
          );
        })}
      </main>
      {chat && <ChatPanel board={board} onApply={applyFromChat} onClose={() => setChat(false)} />}
      </div>

      <dialog ref={dlg} onClose={() => setDraft(null)}>
        {draft && (
          <CardForm
            key={draft.id ?? "new"}
            draft={draft}
            board={board}
            areas={areas}
            owners={owners}
            onSave={(d) => {
              saveDraft(d);
              dlg.current?.close();
            }}
            onDelete={
              draft.id
                ? () => {
                    remove(draft.id!);
                    dlg.current?.close();
                  }
                : undefined
            }
            onCancel={() => dlg.current?.close()}
          />
        )}
      </dialog>
    </>
  );
}

function CardForm(props: {
  draft: Draft;
  board: Board;
  areas: string[];
  owners: string[];
  onSave: (d: Draft) => void;
  onDelete?: () => void;
  onCancel: () => void;
}) {
  const [d, setD] = useState(props.draft);
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value });
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        props.onSave({ ...d, title: d.title.trim(), area: d.area.trim(), owner: d.owner.trim() });
      }}
    >
      <strong>{d.id ? `Edit ${d.id}` : "New card"}</strong>
      <label>
        Title
        <input required autoFocus value={d.title} onChange={set("title")} />
      </label>
      <div className="two">
        <label>
          Area
          <input list="areas" value={d.area} onChange={set("area")} />
        </label>
        <label>
          Owner
          <input list="owners" value={d.owner} onChange={set("owner")} />
        </label>
      </div>
      <label>
        Column
        <select value={d.column} onChange={set("column")}>
          {props.board.columns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Notes
        <textarea rows={5} value={d.notes} onChange={set("notes")} />
      </label>
      <datalist id="areas">
        {props.areas.map((a) => (
          <option key={a} value={a} />
        ))}
      </datalist>
      <datalist id="owners">
        {props.owners.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
      <div className="row">
        {props.onDelete && (
          <button type="button" className="danger" onClick={props.onDelete} style={{ marginRight: "auto" }}>
            Delete
          </button>
        )}
        <button type="button" onClick={props.onCancel}>
          Cancel
        </button>
        <button className="primary">Save</button>
      </div>
    </form>
  );
}
