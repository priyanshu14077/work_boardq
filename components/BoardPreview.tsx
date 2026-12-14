import { hueStyle } from "@/lib/hue";

type Col = { id: string; name: string };
type Card = { column: string; title: string; area?: string };

/** A read-only miniature of a board, used while a draft streams in and when reviewing it. */
export default function BoardPreview({ columns, cards, live = false }: { columns: Col[]; cards: Card[]; live?: boolean }) {
  // While streaming, columns may not have arrived yet: show the usual five as placeholders.
  const cols = columns.length ? columns : live ? PLACEHOLDER : [];
  const known = new Set(cols.map((c) => c.id));
  const stray = cards.filter((c) => !known.has(c.column));
  return (
    <div className="mini" aria-busy={live}>
      {cols.map((col, i) => {
        const mine = [...cards.filter((c) => c.column === col.id), ...(i === 0 ? stray : [])];
        return (
          <section key={col.id} className="mini-col" aria-label={col.name}>
            <h3>
              {columns.length ? col.name : <span className="sk" style={{ width: 70, height: 12 }} />}
              <span>{mine.length || ""}</span>
            </h3>
            {mine.map((c, k) => (
              <div key={k} className="mini-card">
                {c.title}
                {c.area && (
                  <span className="area" style={hueStyle(c.area)}>
                    {c.area}
                  </span>
                )}
              </div>
            ))}
            {live && mine.length === 0 && <div className="mini-ghost" />}
          </section>
        );
      })}
    </div>
  );
}

const PLACEHOLDER = ["a", "b", "c", "d", "e"].map((id) => ({ id, name: "" }));
