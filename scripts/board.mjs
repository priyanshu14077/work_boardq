#!/usr/bin/env node
// Edit boards from the terminal (for you or an agent), through the app's API.
//   npm run board -- list                      projects
//   npm run board -- list SLUG                 cards by column
//   npm run board -- move SLUG CARD_ID COLUMN
//   npm run board -- add SLUG COLUMN "Title" [--area A] [--owner O] [--notes N]
// BOARD_URL (default http://localhost:8791) and BOARD_API_TOKEN come from the environment or .env.local.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const envFile = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ".env.local");
if (existsSync(envFile))
  for (const line of readFileSync(envFile, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }

const BASE = (process.env.BOARD_URL ?? "http://localhost:8791").replace(/\/$/, "");
const TOKEN = process.env.BOARD_API_TOKEN;
const today = () => new Date().toLocaleDateString("en-CA");
const die = (m) => {
  console.error(m);
  process.exit(1);
};

async function api(p, init = {}) {
  const r = await fetch(`${BASE}/api/projects${p}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(TOKEN && { Authorization: `Bearer ${TOKEN}` }) },
  }).catch((e) => die(`cannot reach ${BASE}: ${e.message}`));
  const body = await r.json().catch(() => ({}));
  if (r.status === 401) die(`401 from ${BASE}: set BOARD_API_TOKEN to the token the app was started with`);
  if (!r.ok) die(`${r.status}: ${body.error ?? "request failed"}`);
  return body;
}

/** Apply a change to the latest board, retrying if someone saved in between. */
async function update(slug, change) {
  for (let i = 0; i < 3; i++) {
    const b = await api(`/${slug}`);
    const out = change(b);
    const r = await fetch(`${BASE}/api/projects/${slug}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...(TOKEN && { Authorization: `Bearer ${TOKEN}` }) },
      body: JSON.stringify(b),
    });
    if (r.ok) return out;
    if (r.status !== 409) die(`${r.status}: ${(await r.json().catch(() => ({}))).error ?? "save failed"}`);
  }
  die("the board kept changing; try again");
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "list" && !args[0]) {
  for (const b of await api("")) console.log(`${b.slug.padEnd(24)} ${b.title} (${b.total} cards)`);
} else if (cmd === "list") {
  const b = await api(`/${args[0]}`);
  for (const col of b.columns) {
    const cards = b.cards.filter((c) => c.column === col.id);
    console.log(`\n${col.name} [${col.id}] (${cards.length})`);
    for (const c of cards) console.log(`  ${c.id.padEnd(5)} [${c.area}] ${c.title}  · ${c.owner}`);
  }
} else if (cmd === "move" && args.length === 3) {
  const [slug, id, column] = args;
  await update(slug, (b) => {
    const card = b.cards.find((c) => c.id === id);
    if (!card) die(`no card ${id}`);
    if (!b.columns.some((c) => c.id === column)) die(`columns: ${b.columns.map((c) => c.id).join(", ")}`);
    b.cards = [...b.cards.filter((c) => c !== card), { ...card, column, updated: today() }];
  });
  console.log(`${id} → ${column}`);
} else if (cmd === "add" && args.length >= 3) {
  const [slug, column, title, ...rest] = args;
  const opt = {};
  for (let i = 0; i < rest.length; i += 2) opt[rest[i].replace(/^--/, "")] = rest[i + 1] ?? "";
  const id = await update(slug, (b) => {
    if (!b.columns.some((c) => c.id === column)) die(`columns: ${b.columns.map((c) => c.id).join(", ")}`);
    const re = new RegExp(`^${b.idPrefix}(\\d+)$`);
    const n = Math.max(0, ...b.cards.map((c) => Number(c.id.match(re)?.[1] ?? 0))) + 1;
    const card = { id: `${b.idPrefix}${n}`, column, title, area: opt.area ?? "", owner: opt.owner ?? "", notes: opt.notes ?? "", updated: today() };
    b.cards.push(card);
    return card.id;
  });
  console.log(`added ${id}`);
} else {
  die(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 8).join("\n").replace(/^\/\/ ?/gm, ""));
}
