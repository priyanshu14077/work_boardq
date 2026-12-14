import Link from "next/link";
import LaneField from "@/components/landing/LaneField";
import { Action, Mark, NAME, Tag } from "@/components/landing/bits";
import { hueStyle } from "@/lib/hue";
import { normalizeBoard } from "@/lib/schema";
import "./landing.css";

// Sample data only: the landing page is public, real boards are not.
// The board beside the JSON is built from this exact text by the same validator the upload uses.
const SAMPLE_JSON = `{
  "title": "Studio site relaunch",
  "idPrefix": "S",
  "columns": [
    { "id": "next",  "name": "Next up" },
    { "id": "doing", "name": "In progress" },
    { "id": "done",  "name": "Done" }
  ],
  "cards": [
    { "column": "done",  "area": "Infra",
      "title": "Set up the repo" },
    { "column": "doing", "area": "Design",
      "title": "Pick type for headings" },
    { "column": "next",  "area": "Content",
      "title": "Write the case studies" },
    { "column": "next",  "area": "Infra",
      "title": "Point the domain at Vercel" }
  ]
}`;
const SAMPLE = normalizeBoard(JSON.parse(SAMPLE_JSON));

const HISTORY = [
  { what: "Added to Later", where: "S7 · from the form", state: "ok" },
  { what: "Moved to Next up", where: "S7 · dragged", state: "ok" },
  { what: "Moved to In progress", where: "S7 · from the terminal", state: "ok" },
  { what: "Waiting on Ana", where: "S7 · review", state: "now" },
];

const ACTIVITY = [
  ["09:42", "S12 moved to Done", "studio-site"],
  ["09:40", "P3 added", "tax-return"],
  ["09:31", "S7 moved to Waiting", "studio-site"],
  ["09:12", "board imported", "kitchen-reno"],
];

export default function Landing() {
  return (
    <div className="l">
      <nav className="l-nav">
        <Link href="/" className="l-brand">
          <Mark />
          <span>{NAME.toLowerCase()}</span>
        </Link>
        <div className="l-links">
          <a href="#how">How it works</a>
          <a href="#json">JSON import</a>
          <a href="#terminal">Terminal</a>
        </div>
        <div className="l-navact">
          <Action href="/login" kind="white">
            Sign in
          </Action>
          <Action href="/boards">Open boards</Action>
        </div>
      </nav>

      <header className="l-hero">
        <LaneField />
        <div className="l-frame l-hero-copy">
          <Link href="#json" className="l-pill">
            <span>New</span>Upload a JSON file and get a board
          </Link>
          <h1>
            A board for every project you&rsquo;re running
          </h1>
          <p>
            Fill in a form or drop in a JSON file, and {NAME} builds the board. Drag cards between columns, filter by
            area and owner, and let your scripts move cards while you work.
          </p>
          <div className="l-row">
            <Action href="/boards">Open your boards</Action>
            <Action href="/template.json" kind="white" download>
              Get the JSON template
            </Action>
          </div>
        </div>
      </header>

      <section id="how" className="l-frame l-split">
        <div>
          <Tag>How it works</Tag>
          <h2>Every project gets its own board, and you see all of them at once</h2>
          <p>
            Trello is built for teams. When you are the only one moving the cards, you want something lighter: one page
            per project, columns you name yourself, and a home screen that shows how far along each one is.
          </p>
          <p>
            Each board is a plain JSON file. Export it, keep it in git, hand it to a script, and import it again
            whenever you like.
          </p>
          <div className="l-trio">
            <div>
              <h3>Form</h3>
              <p>Name the project, set the columns and labels, add a few starting cards.</p>
            </div>
            <div>
              <h3>JSON</h3>
              <p>Drop in a file. It is checked before anything is created, line by line.</p>
            </div>
            <div>
              <h3>Terminal</h3>
              <p>List, add and move cards from a script, with a token instead of a password.</p>
            </div>
          </div>
        </div>
        <div className="l-stage" aria-label="Example card history and activity">
          <div className="l-panel l-panel-a">
            <div className="l-panel-h">
              <span className="l-dot" />
              Card history
              <code>S7</code>
            </div>
            <ol className="l-steps">
              {HISTORY.map((s) => (
                <li key={s.what} data-state={s.state}>
                  <div>
                    <strong>{s.what}</strong>
                    <code>{s.where}</code>
                  </div>
                  <span className="l-badge">{s.state === "now" ? "waiting" : "done"}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="l-panel l-panel-b">
            <div className="l-panel-h">
              Activity
              <small>All boards</small>
            </div>
            <ul className="l-stream">
              {ACTIVITY.map(([t, what, board]) => (
                <li key={t}>
                  <code>{t}</code>
                  {what}
                  <small>{board}</small>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div className="l-gutter" aria-hidden />

      <section id="json" className="l-frame l-center">
        <Tag>JSON import</Tag>
        <h2>Drop in a file. Get a board.</h2>
        <p className="l-lede">
          Only the title, the columns, and a title and column for each card are required. Missing IDs are numbered for
          you. If a card points at a column that doesn&rsquo;t exist, you&rsquo;re told which card and which column
          before anything is saved.
        </p>
        <div className="l-io">
          <pre className="l-code" aria-label="Example JSON">
            <code>{SAMPLE_JSON}</code>
          </pre>
          <div className="l-mini" aria-label="The board this JSON makes">
            <div className="l-mini-h">{SAMPLE.title}</div>
            <div className="l-mini-cols">
              {SAMPLE.columns.map((col) => (
                <div key={col.id} className="l-mini-col">
                  <div className="l-mini-name">{col.name}</div>
                  {SAMPLE.cards
                    .filter((c) => c.column === col.id)
                    .map((c) => (
                      <div key={c.id} className="l-mini-card">
                        {c.title}
                        <div>
                          <span style={hueStyle(c.area)}>{c.area}</span>
                          <code>{c.id}</code>
                        </div>
                      </div>
                    ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="l-gutter" aria-hidden />

      <section id="terminal" className="l-frame l-split l-split-rev">
        <pre className="l-term" aria-label="Terminal example">
          <code>
            <span className="l-p">$</span> npm run board -- list studio-site{"\n"}
            {"\n"}Next up [next] (2){"\n"}
            {"  "}S4 [Content] Write the case study pages{"\n"}
            {"  "}S5 [Infra] Point the domain at Vercel{"\n"}
            {"\n"}
            <span className="l-p">$</span> npm run board -- move studio-site S5 done{"\n"}
            <span className="l-ok">S5 → done</span>
          </code>
        </pre>
        <div>
          <Tag>Terminal</Tag>
          <h2>Your scripts can move cards too</h2>
          <p>
            The same board, from the command line. Point it at your deployment with a token and an agent or a cron job
            can add cards and move them as work finishes. Open boards notice within five seconds.
          </p>
          <p>
            Every save checks it is writing on top of the latest version, so a script and a browser tab never overwrite
            each other.
          </p>
        </div>
      </section>

      <section className="l-cta">
        <div className="l-frame">
          <h2>Start with the project you&rsquo;re on now.</h2>
          <Action href="/new">Create a board</Action>
        </div>
      </section>

      <footer className="l-frame l-foot">
        <span className="l-brand">
          <Mark size={18} />
          {NAME.toLowerCase()}
        </span>
        <span>A personal board. Private behind your password.</span>
      </footer>
    </div>
  );
}
