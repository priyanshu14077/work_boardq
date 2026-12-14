import "server-only";
import postgres from "postgres";
import type { Driver } from "../store";

// Production store: one row per board in Postgres (Neon on Vercel).
// Board JSON goes in through sql.json(): passing the string with a ::jsonb cast double-encodes it into a jsonb string.
// `version` is the compare-and-swap tag: an update only lands if the row is still at the version we read.
const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;

// prepare:false so it works through Neon's pgbouncer pooler; small pool per function instance.
const sql = url ? postgres(url, { prepare: false, max: 3, idle_timeout: 20 }) : null;

let ready: Promise<unknown> | null = null;
function db() {
  if (!sql) throw new Error("DATABASE_URL is not set");
  ready ??= sql`
    create table if not exists boards (
      slug       text primary key,
      data       jsonb not null,
      version    bigint not null default 1,
      updated_at timestamptz not null default now()
    )`.catch((e) => {
    ready = null; // retry on the next request instead of caching the failure
    throw e;
  });
  return ready.then(() => sql);
}

export const postgresDriver: Driver = {
  async list() {
    const q = await db();
    const rows = await q<{ slug: string }[]>`select slug from boards order by slug`;
    return rows.map((r) => r.slug);
  },
  async read(slug) {
    const q = await db();
    const [row] = await q<{ data: unknown; version: string }[]>`
      select data, version::text from boards where slug = ${slug}`;
    return row ? { data: row.data, tag: row.version } : null;
  },
  async create(slug, json) {
    const q = await db();
    const rows = await q`
      insert into boards (slug, data) values (${slug}, ${q.json(JSON.parse(json))})
      on conflict (slug) do nothing returning slug`;
    return rows.length === 1;
  },
  async replace(slug, json, tag) {
    const q = await db();
    const rows = await q`
      update boards set data = ${q.json(JSON.parse(json))}, version = version + 1, updated_at = now()
      where slug = ${slug} and version = ${tag}::bigint returning slug`;
    return rows.length === 1;
  },
  async remove(slug) {
    const q = await db();
    const rows = await q`delete from boards where slug = ${slug} returning slug`;
    return rows.length === 1;
  },
};
