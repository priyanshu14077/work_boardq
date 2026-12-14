import Link from "next/link";
import { listBoards } from "@/lib/store";
import { hueStyle } from "@/lib/hue";
import SignOut from "@/components/SignOut";

export const dynamic = "force-dynamic";

export default async function Home() {
  const boards = await listBoards();
  return (
    <>
      <header className="top">
        <h1>Boards</h1>
        <span className="spacer" />
        <a className="btn" href="/template.json" download>
          JSON template
        </a>
        <Link className="btn primary" href="/new">
          + New project
        </Link>
        <SignOut />
      </header>
      <main className="page" style={{ maxWidth: "none" }}>
        {boards.length === 0 ? (
          <p className="empty">No projects yet. Create one from the form or upload a JSON board.</p>
        ) : (
          <div className="grid">
            {boards.map((b) => (
              <Link key={b.slug} href={`/p/${b.slug}`} className="proj">
                <h2>{b.title}</h2>
                {b.description && <p>{b.description}</p>}
                <div className="bar" aria-hidden>
                  {b.counts.map((c) =>
                    c.n ? <span key={c.id} style={{ flex: c.n, ...hueStyle(c.id) }} /> : null,
                  )}
                </div>
                <div className="chips">
                  {b.counts.map((c) => (
                    <span key={c.id}>
                      {c.name} {c.n}
                    </span>
                  ))}
                </div>
                <p>
                  {b.total} cards{b.updated && ` · updated ${b.updated}`}
                </p>
              </Link>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
