"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { type Board, type BoardInput, defaultPrefix, slugify } from "@/lib/schema";
import { putBoard } from "@/lib/client";

type ColRow = { key: number; id?: string; name: string };
type CardRow = { key: number; title: string; area: string; owner: string; column: number };

const DEFAULT_COLUMNS = ["Later", "Next up", "In progress", "Waiting on someone", "Done"];
const DEFAULT_IDS = ["backlog", "next", "doing", "waiting", "done"];

let seq = 0;
const key = () => ++seq;
const splitList = (s: string) => [...new Set(s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean))];

/** Give every column a stable, unique id; existing ids are kept. */
function columnIds(rows: ColRow[]) {
  const taken = new Set(rows.flatMap((r) => (r.id ? [r.id] : [])));
  return rows.map((r) => {
    if (r.id) return { id: r.id, name: r.name.trim() };
    const base = slugify(r.name) || "column";
    let id = base;
    for (let i = 2; taken.has(id); i++) id = `${base}-${i}`;
    taken.add(id);
    return { id, name: r.name.trim() };
  });
}

export default function ProjectForm({ existing }: { existing?: Board }) {
  const router = useRouter();
  const editing = !!existing;
  const [title, setTitle] = useState(existing?.title ?? "");
  const [slug, setSlug] = useState(existing?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(editing);
  const [description, setDescription] = useState(existing?.description ?? "");
  const [idPrefix, setIdPrefix] = useState(existing?.idPrefix ?? "");
  const [cols, setCols] = useState<ColRow[]>(
    existing
      ? existing.columns.map((c) => ({ key: key(), id: c.id, name: c.name }))
      : DEFAULT_COLUMNS.map((name, i) => ({ key: key(), id: DEFAULT_IDS[i], name })),
  );
  const [areas, setAreas] = useState(existing?.areas.join(", ") ?? "");
  const [owners, setOwners] = useState(existing?.owners.join(", ") ?? "");
  const [cards, setCards] = useState<CardRow[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const effectiveSlug = slugTouched ? slug : slugify(title);
  const removedCols = existing?.columns.filter((c) => !cols.some((r) => r.id === c.id)) ?? [];
  const orphaned = existing?.cards.filter((c) => removedCols.some((r) => r.id === c.column)).length ?? 0;

  const moveCol = (i: number, d: -1 | 1) => {
    const next = [...cols];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setCols(next);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const columns = columnIds(cols.filter((c) => c.name.trim()));
    if (!columns.length) return setError("Add at least one column.");
    const meta = {
      title: title.trim(),
      description: description.trim(),
      idPrefix: idPrefix.trim() || defaultPrefix(title),
      columns,
      areas: splitList(areas),
      owners: splitList(owners),
    };
    setBusy(true);
    try {
      if (existing) {
        const keep = new Set(columns.map((c) => c.id));
        const res = await putBoard({
          ...existing,
          ...meta,
          cards: existing.cards.map((c) => (keep.has(c.column) ? c : { ...c, column: columns[0].id })),
        });
        if (res.error) return setError(res.error);
        if (res.conflict) return setError("The board changed while you edited. Reload the page and try again.");
        router.push(`/p/${existing.slug}`);
        router.refresh();
        return;
      }
      const body: BoardInput = {
        ...meta,
        slug: effectiveSlug,
        cards: cards
          .filter((c) => c.title.trim())
          .map((c) => ({
            title: c.title.trim(),
            area: c.area.trim(),
            owner: c.owner.trim(),
            column: columns[Math.min(c.column, columns.length - 1)].id,
          })),
      };
      const r = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const out = await r.json();
      if (!r.ok) return setError(out.error ?? `Create failed (${r.status})`);
      router.push(`/p/${out.slug}`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function del() {
    if (!existing || busy) return;
    setBusy(true);
    const r = await fetch(`/api/projects/${existing.slug}`, { method: "DELETE" });
    if (!r.ok) {
      setBusy(false);
      return setError(`Delete failed (${r.status})`);
    }
    router.push("/boards");
    router.refresh();
  }

  const body = (
    <form className="form" onSubmit={submit}>
      <section className="panel">
        <h2>Project</h2>
        <label>
          Title
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Studio site relaunch" />
        </label>
        <div className="two">
          <label>
            Slug (URL and file name)
            <input
              required
              disabled={editing}
              pattern="[a-z0-9][a-z0-9\-]{0,62}"
              value={effectiveSlug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
            />
          </label>
          <label>
            Card id prefix
            <input
              value={idPrefix}
              pattern="[A-Za-z]{1,6}"
              placeholder={title ? defaultPrefix(title) : "V"}
              onChange={(e) => setIdPrefix(e.target.value)}
            />
          </label>
        </div>
        <label>
          Description
          <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
      </section>

      <section className="panel">
        <h2>Columns</h2>
        <p className="hint">Left to right. Cards in a column you remove move to the first column.</p>
        {cols.map((c, i) => (
          <div className="line" key={c.key}>
            <input
              aria-label={`Column ${i + 1} name`}
              value={c.name}
              onChange={(e) => setCols(cols.map((x) => (x.key === c.key ? { ...x, name: e.target.value } : x)))}
            />
            <button type="button" className="icon ghost" disabled={i === 0} onClick={() => moveCol(i, -1)} aria-label="Move left" title="Move left">
              <ArrowUp size={15} />
            </button>
            <button
              type="button"
              className="icon ghost"
              disabled={i === cols.length - 1}
              onClick={() => moveCol(i, 1)}
              aria-label="Move right"
              title="Move right"
            >
              <ArrowDown size={15} />
            </button>
            <button
              type="button"
              className="icon ghost"
              title="Remove column"
              disabled={cols.length === 1}
              onClick={() => setCols(cols.filter((x) => x.key !== c.key))}
              aria-label="Remove column"
            >
              <X size={15} />
            </button>
          </div>
        ))}
        <div>
          <button type="button" className="sm" onClick={() => setCols([...cols, { key: key(), name: "" }])}>
            <Plus size={14} />
            Column
          </button>
        </div>
        {orphaned > 0 && (
          <p className="hint">
            {orphaned} card{orphaned > 1 ? "s" : ""} in {removedCols.map((c) => c.name).join(", ")} will move to “
            {cols[0]?.name}”.
          </p>
        )}
      </section>

      <section className="panel">
        <h2>Labels</h2>
        <p className="hint">Comma-separated. These are suggestions on cards; you can still type new ones.</p>
        <label>
          Areas
          <textarea rows={2} value={areas} onChange={(e) => setAreas(e.target.value)} placeholder="Design, Content, Infra" />
        </label>
        <label>
          Owners
          <input value={owners} onChange={(e) => setOwners(e.target.value)} placeholder="Me, Claude" />
        </label>
      </section>

      {!editing && (
        <section className="panel">
        <h2>Starting cards (optional)</h2>
          {cards.map((c) => {
            const upd = (patch: Partial<CardRow>) => setCards(cards.map((x) => (x.key === c.key ? { ...x, ...patch } : x)));
            return (
              <div className="cardrow" key={c.key}>
                <input aria-label="Card title" placeholder="Title" value={c.title} onChange={(e) => upd({ title: e.target.value })} />
                <input aria-label="Area" placeholder="Area" list="f-areas" value={c.area} onChange={(e) => upd({ area: e.target.value })} />
                <input aria-label="Owner" placeholder="Owner" list="f-owners" value={c.owner} onChange={(e) => upd({ owner: e.target.value })} />
                <select aria-label="Column" value={c.column} onChange={(e) => upd({ column: Number(e.target.value) })}>
                  {cols.map((col, i) => (
                    <option key={col.key} value={i}>
                      {col.name || `Column ${i + 1}`}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="icon ghost"
                  aria-label="Remove card"
                  title="Remove card"
                  onClick={() => setCards(cards.filter((x) => x.key !== c.key))}
                >
                  <X size={15} />
                </button>
              </div>
            );
          })}
          <div>
            <button
              type="button"
              className="sm"
              onClick={() => setCards([...cards, { key: key(), title: "", area: "", owner: "", column: Math.min(1, cols.length - 1) }])}
            >
              <Plus size={14} />
              Card
            </button>
          </div>
          <datalist id="f-areas">
            {splitList(areas).map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
          <datalist id="f-owners">
            {splitList(owners).map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
        </section>
      )}

      {error && <pre className="err">{error}</pre>}
      <div className="row form-actions">
        {editing &&
          (confirmDelete ? (
            <span className="row" style={{ marginRight: "auto", justifyContent: "flex-start" }}>
              <span className="status">
                Delete “{existing.title}” and its {existing.cards.length} cards? This can&rsquo;t be undone.
              </span>
              <button type="button" className="danger" onClick={del} disabled={busy}>
                {busy ? "Deleting…" : "Yes, delete"}
              </button>
              <button type="button" className="ghost" onClick={() => setConfirmDelete(false)}>
                Keep it
              </button>
            </span>
          ) : (
            <button type="button" className="danger ghost" style={{ marginRight: "auto" }} onClick={() => setConfirmDelete(true)}>
              <Trash2 size={15} />
              Delete board
            </button>
          ))}
        <Link className="btn ghost" href={editing ? `/p/${existing.slug}` : "/boards"}>
          Cancel
        </Link>
        <button className="primary" disabled={busy}>
          {editing ? "Save settings" : "Create board"}
        </button>
      </div>
    </form>
  );

  if (!editing) return body;
  return (
    <div className="wrap narrow">
      <header className="ph">
        <div>
          <Link href={`/p/${existing.slug}`} className="crumb">
            <ArrowLeft size={14} />
            {existing.title}
          </Link>
          <h1>Board settings</h1>
        </div>
      </header>
      {body}
    </div>
  );
}
