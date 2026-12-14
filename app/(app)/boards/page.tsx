import Link from "next/link";
import { Plus } from "lucide-react";
import { boardList } from "@/lib/data";
import { currentUser } from "@/lib/auth";
import { hueStyle, stageClass } from "@/lib/hue";
import DashComposer from "@/components/DashComposer";

export const dynamic = "force-dynamic";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const day = (iso: string) =>
  iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";

export default async function Boards() {
  const [boards, user] = await Promise.all([boardList(), currentUser()]);
  const first = user?.name?.split(" ")[0] || user?.email?.split("@")[0] || "";
  const cards = boards.reduce((n, b) => n + b.total, 0);
  const finished = boards.reduce((n, b) => n + b.finishedThisWeek, 0);
  const recent = boards
    .flatMap((b) => b.recent.map((c) => ({ ...c, board: b.title, slug: b.slug })))
    .sort((a, b) => b.updated.localeCompare(a.updated))
    .slice(0, 8);

  return (
    <div className="wrap">
      <header className="ph">
        <div>
          <h1>{first ? `Welcome back, ${first}` : "Welcome back"}</h1>
          {boards.length > 0 ? (
            <div className="stats" style={{ marginTop: 6 }}>
              <span>
                <b>{boards.length}</b>
                {boards.length === 1 ? "board" : "boards"}
              </span>
              <span>
                <b>{cards}</b>
                {cards === 1 ? "card" : "cards"}
              </span>
              <span>
                <b>{finished}</b>finished this week
              </span>
            </div>
          ) : (
            <p>Describe the project you&rsquo;re on, and Lanes drafts its board.</p>
          )}
        </div>
      </header>

      <section className="dash-intro" aria-label="Describe a new project">
        <DashComposer />
      </section>

      <section aria-labelledby="yb">
        <h2 id="yb" className="section-h">
          Your boards
        </h2>
        <div className="tiles">
          {boards.map((b) => (
            <Link key={b.slug} href={`/p/${b.slug}`} className="tile">
              <div className="tile-title">
                <span className="swatch" style={hueStyle(b.slug)} />
                <h3>{b.title}</h3>
              </div>
              <p className="tile-desc">{b.description || "No description yet."}</p>
              <div className="lanes-bar" aria-hidden>
                {b.counts.map((c, i) =>
                  c.n ? <span key={c.id} className={stageClass(i, b.counts.length)} style={{ flex: c.n }} /> : null,
                )}
              </div>
              <ul className="tile-counts">
                {b.counts.map((c) => (
                  <li key={c.id}>
                    <span>{c.name}</span>
                    <b>{c.n}</b>
                  </li>
                ))}
              </ul>
              <p className="tile-foot">
                {plural(b.total, "card")}
                {b.updated && `, updated ${day(b.updated)}`}
              </p>
            </Link>
          ))}
          <Link href="/new?tab=form" className="tile tile-new">
            <Plus size={20} />
            Blank board
            <span className="hint">Set columns and labels yourself</span>
          </Link>
        </div>
      </section>

      {recent.length > 0 && (
        <section aria-labelledby="ru" className="dash-recent">
          <h2 id="ru" className="section-h">
            Recently updated
          </h2>
          <ul className="recent">
            {recent.map((c) => (
              <li key={`${c.slug}:${c.id}`}>
                <Link href={`/p/${c.slug}`}>
                  <span className="recent-title">{c.title}</span>
                  <span className="recent-when">{day(c.updated)}</span>
                  <span className="recent-meta">
                    {c.area && (
                      <span className="area" style={hueStyle(c.area)}>
                        {c.area}
                      </span>
                    )}
                    <span>{c.column}</span>
                    <span>in {c.board}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
