import { slugify } from "./schema";

type RawCol = { id?: unknown; name?: unknown };
type RawCard = { column?: unknown } & Record<string, unknown>;

/**
 * Make a model-drafted board fit the board format before validation. Models sometimes write column ids
 * as names ("Next up"), so ids are slugified and deduplicated, and each card is pointed at its column by
 * old id or name, falling back to the first column. Anything else is left for normal validation to judge.
 */
export function tidyDraft(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const b = raw as { columns?: RawCol[]; cards?: RawCard[] };
  if (!Array.isArray(b.columns)) return raw;
  const taken = new Set<string>();
  const lookup = new Map<string, string>();
  const columns = b.columns.map((c, i) => {
    const name = String(c.name ?? c.id ?? `Column ${i + 1}`).trim();
    const base = slugify(String(c.id ?? "")) || slugify(name) || `column-${i + 1}`;
    let id = base;
    for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
    taken.add(id);
    // First column to claim a key keeps it, so a duplicate can't steal its cards.
    for (const key of [id, c.id, c.name]) {
      const k = String(key ?? "").trim().toLowerCase();
      if (k && !lookup.has(k)) lookup.set(k, id);
    }
    return { id, name };
  });
  const first = columns[0]?.id;
  const cards = Array.isArray(b.cards)
    ? b.cards.map((card) => {
        const key = String(card.column ?? "").trim().toLowerCase();
        return { ...card, column: lookup.get(key) ?? lookup.get(slugify(key)) ?? first };
      })
    : b.cards;
  return { ...b, columns, cards };
}
