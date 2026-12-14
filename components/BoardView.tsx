"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { type Board, type Card, nextCardId, today } from "@/lib/schema";
import { downloadJson, putBoard } from "@/lib/client";
import { hueStyle } from "@/lib/hue";
import { applyOps, type Op } from "@/lib/ops";
import ChatPanel from "./ChatPanel";
import Spark from "./Spark";
import { Download, MoreHorizontal, Plus, Search, Settings, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

type Draft = Omit<Card, "id" | "updated"> & { id?: string };

const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort((a, b) => a.localeCompare(b));

export default function BoardView({ initial }: { initial: Board }) {
  const router = useRouter();
  const [board, setBoard] = useState(initial);
  const [q, setQ] = useState("");
  const [area, setArea] = useState("");
  const [owner, setOwner] = useState("");
  const [msg, setMsg] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [chat, setChatState] = useState(false);
  const [flash, setFlash] = useState<Set<string>>(new Set());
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
    const ok = !res.error && !res.conflict;
    // Clears the client page cache, so the dashboard and sidebar show this change when you go back.
    if (ok) {
      router.refresh();
      setTimeout(() => setMsg((m) => (m === "Saved" ? "" : m)), 2000);
    }
    return ok;
  }

  // Remember whether the assistant was open, so a reload keeps the layout you had.
  function setChat(open: boolean) {
    setChatState(open);
    try {
      localStorage.setItem("lanes:chat-open", open ? "1" : "");
    } catch {}
  }
  useEffect(() => {
    try {
      if (localStorage.getItem("lanes:chat-open")) setChatState(true);
    } catch {}
  }, []);

  const chatRef = useRef(chat);
  chatRef.current = chat;
  // ⌘J / Ctrl+J toggles the assistant, Escape closes it (unless a card dialog is open).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setChat(!chatRef.current);
      } else if (e.key === "Escape" && chatRef.current && !dlg.current?.open) setChat(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Assistant changes apply to the latest board we hold, then save with the usual rev check.
  // Cards that changed glow briefly so you can see what the assistant did.
  async function applyFromChat(ops: Op[]) {
    const before = new Map(latest.current.cards.map((c) => [c.id, JSON.stringify(c)]));
    const next = applyOps(latest.current, ops);
    const touched = next.cards.filter((c) => before.get(c.id) !== JSON.stringify(c)).map((c) => c.id);
    const ok = await commit(next);
    if (ok) {
      setFlash(new Set(touched));
      setTimeout(() => setFlash(new Set()), 2400);
      requestAnimationFrame(() => {
        document.getElementById(`card-${touched[0]}`)?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
      });
    }
    return ok;
  }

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
      <header className="board-head">
        <h1 title={board.title}>{board.title}</h1>
        <label className="search">
          <Search size={15} />
          <input type="search" placeholder="Search cards" aria-label="Search cards" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        {areas.length > 0 && (
          <select aria-label="Filter by area" value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="">All areas</option>
            {areas.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        )}
        {owners.length > 0 && (
          <select aria-label="Filter by owner" value={owner} onChange={(e) => setOwner(e.target.value)}>
            <option value="">All owners</option>
            {owners.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        )}
        <span className="status" role="status">
          {msg}
        </span>
        <span className="spacer" />
        <button
          className={`ask${chat ? " on" : ""}`}
          aria-pressed={chat}
          onClick={() => setChat(!chat)}
          title="Ask AI (⌘J)"
        >
          <Spark /> Ask AI
        </button>
        <button className="primary" onClick={() => openCard(null)}>
          <Plus size={15} />
          Add card
        </button>
        <BoardMenu slug={board.slug} onExport={() => downloadJson(`${board.slug}.json`, board)} />
      </header>

      <div className={chat ? "with-chat" : undefined}>
        <main className="board">
          {board.columns.map((col) => {
            const cards = board.cards.filter((c) => c.column === col.id && visible(c));
            return (
              <section
                key={col.id}
                className={`col${overCol === col.id ? " over" : ""}`}
                aria-label={col.name}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOverCol(col.id);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) setOverCol(null);
                }}
                onDrop={() => drop(col.id)}
              >
                <div className="col-h">
                  <h2>{col.name}</h2>
                  <span className="count">{cards.length}</span>
                  <button
                    className="ghost icon sm"
                    aria-label={`Add card to ${col.name}`}
                    title={`Add card to ${col.name}`}
                    onClick={() => openCard(null, col.id)}
                  >
                    <Plus size={15} />
                  </button>
                </div>
                <div className="cards">
                  {cards.map((c) => (
                    <article
                      key={c.id}
                      id={`card-${c.id}`}
                      className={`card${flash.has(c.id) ? " flash" : ""}`}
                      draggable
                      tabIndex={0}
                      onDragStart={() => (dragId.current = c.id)}
                      onClick={() => openCard(c)}
                      onKeyDown={(e) => e.key === "Enter" && openCard(c)}
                    >
                      <div className="t">{c.title}</div>
                      {c.notes && <div className="notes">{c.notes}</div>}
                      <div className="meta">
                        {c.area && (
                          <span className="area" style={hueStyle(c.area)}>
                            {c.area}
                          </span>
                        )}
                        {c.owner && <span>{c.owner}</span>}
                        <span className="spacer" />
                        <span className="mono">{c.id}</span>
                      </div>
                    </article>
                  ))}
                  {cards.length === 0 && (
                    <p className="col-empty">{needle || area || owner ? "No matching cards" : "Drop a card here"}</p>
                  )}
                </div>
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
      <h2 className="dialog-h">
        {d.id ? "Edit card" : "New card"}
        {d.id && <span className="mono">{d.id}</span>}
      </h2>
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
          <button type="button" className="danger ghost" onClick={props.onDelete} style={{ marginRight: "auto" }}>
            <Trash2 size={15} />
            Delete
          </button>
        )}
        <button type="button" className="ghost" onClick={props.onCancel}>
          Cancel
        </button>
        <button className="primary">{d.id ? "Save card" : "Add card"}</button>
      </div>
    </form>
  );
}

/** Less-used board actions, behind one button so the header stays about the work. */
function BoardMenu({ slug, onExport }: { slug: string; onExport: () => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div className="menu" ref={root}>
      <button className="icon" aria-label="More board actions" aria-expanded={open} title="More" onClick={() => setOpen(!open)}>
        <MoreHorizontal size={16} />
      </button>
      {open && (
        <div className="menu-pop" role="menu">
          <button
            role="menuitem"
            onClick={() => {
              onExport();
              setOpen(false);
            }}
          >
            <Download size={15} />
            Export JSON
          </button>
          <Link role="menuitem" className="btn" href={`/p/${slug}/settings`}>
            <Settings size={15} />
            Board settings
          </Link>
        </div>
      )}
    </div>
  );
}
