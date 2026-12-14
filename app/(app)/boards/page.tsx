import Link from "next/link";
import { listBoards } from "@/lib/store";
import { currentUser } from "@/lib/auth";
import { hue, hueStyle } from "@/lib/hue";
import { Mark, NAME } from "@/components/landing/bits";
import SignOut from "@/components/SignOut";

export const dynamic = "force-dynamic";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default async function Boards() {
  const [boards, user] = await Promise.all([listBoards(), currentUser()]);
  const first = user?.name?.split(" ")[0] || user?.email?.split("@")[0] || "";
  const cards = boards.reduce((n, b) => n + b.total, 0);
  const finished = boards.reduce((n, b) => n + b.finishedThisWeek, 0);
  const recent = boards
    .flatMap((b) => b.recent.map((c) => ({ ...c, board: b.title, slug: b.slug })))
    .sort((a, b) => b.updated.localeCompare(a.updated))
    .slice(0, 8);

  return (
    <div className="dash">
      <aside className="side">
        <Link href="/" className="side-brand">
          <Mark size={20} />
          {NAME.toLowerCase()}
        </Link>
        <nav className="side-nav" aria-label="Main">
          <Link href="/boards" aria-current="page">
            Boards
          </Link>
          <Link href="/new">New board</Link>
          <Link href="/new?tab=json">Import JSON</Link>
          <a href="/template.json" download>
            JSON template
          </a>
        </nav>
        {boards.length > 0 && (
          <div className="side-list">
            <h2>Your boards</h2>
            {boards.map((b) => (
              <Link key={b.slug} href={`/p/${b.slug}`}>
                <span className="side-swatch" style={hueStyle(b.slug)} />
                {b.title}
              </Link>
            ))}
          </div>
        )}
        <div className="side-user">
          {user?.email && (
            <div className="side-who">
              <strong>{user.name || user.email.split("@")[0]}</strong>
              <span>{user.email}</span>
            </div>
          )}
          <SignOut />
        </div>
      </aside>

      <main className="dash-main">
        <header className="dash-head">
          <div>
            <h1>{first ? `Welcome back, ${first}` : "Welcome back"}</h1>
            <p>
              {boards.length === 0
                ? "Start a board for the project you're on now."
                : `${plural(boards.length, "board")} · ${plural(cards, "card")} · ${plural(finished, "card")} finished this week`}
            </p>
          </div>
          <Link className="btn primary" href="/new">
            + New board
          </Link>
        </header>

        <section aria-labelledby="yb">
          <h2 id="yb" className="dash-h2">
            Your boards
          </h2>
          <div className="tiles">
            {boards.map((b) => {
              const h = hue(b.slug);
              return (
                <Link key={b.slug} href={`/p/${b.slug}`} className="tile">
                  <div
                    className="tile-top"
                    style={{ background: `linear-gradient(135deg, hsl(${h} 62% 44%), hsl(${(h + 40) % 360} 62% 36%))` }}
                  >
                    <h3>{b.title}</h3>
                  </div>
                  <div className="tile-body">
                    {b.description && <p className="tile-desc">{b.description}</p>}
                    <div className="bar" aria-hidden>
                      {b.counts.map((c) => (c.n ? <span key={c.id} style={{ flex: c.n, ...hueStyle(c.id) }} /> : null))}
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
                      {b.updated && ` · updated ${b.updated}`}
                    </p>
                  </div>
                </Link>
              );
            })}
            <Link href="/new" className="tile tile-new">
              <span>+</span>
              Create new board
              <small>From a form or a JSON file</small>
            </Link>
          </div>
        </section>

        {recent.length > 0 && (
          <section aria-labelledby="ru" className="dash-recent">
            <h2 id="ru" className="dash-h2">
              Recently updated
            </h2>
            <ul className="recent">
              {recent.map((c) => (
                <li key={`${c.slug}:${c.id}`}>
                  <Link href={`/p/${c.slug}`}>
                    <span className="recent-title">{c.title}</span>
                    <span className="recent-meta">
                      {c.area && (
                        <span className="area" style={hueStyle(c.area)}>
                          {c.area}
                        </span>
                      )}
                      <span>{c.column}</span>
                      <span>{c.board}</span>
                      <span>
                        {c.id} · {c.updated}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
