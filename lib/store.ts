import "server-only";
import { type Board, type BoardSummary, SLUG_RE, normalizeBoard } from "./schema";
import { fileDriver } from "./drivers/file";
import { postgresDriver } from "./drivers/postgres";

export class StoreError extends Error {
  constructor(
    public status: number,
    message: string,
    public board?: Board,
  ) {
    super(message);
  }
}

/** Raw storage. `tag` is an opaque version (ETag or mtime) used for compare-and-swap. */
export type Stored = { data: unknown; tag: string };
export interface Driver {
  list(): Promise<string[]>;
  read(slug: string): Promise<Stored | null>;
  /** Write only if absent. Returns false when the slug is taken. */
  create(slug: string, json: string): Promise<boolean>;
  /** Write only if still at `tag`. Returns false when someone wrote in between. */
  replace(slug: string, json: string, tag: string): Promise<boolean>;
  remove(slug: string): Promise<boolean>;
}

// Postgres when a database is configured (Vercel + Neon); local JSON files otherwise.
// Vercel's disk is read-only, so production must have DATABASE_URL.
const driver: Driver = process.env.DATABASE_URL || process.env.POSTGRES_URL ? postgresDriver : fileDriver;

const check = (slug: string) => {
  if (!SLUG_RE.test(slug)) throw new StoreError(400, `bad slug "${slug}"`);
  return slug;
};
const serialize = (b: Board) => JSON.stringify(b, null, 2) + "\n";

async function readWithTag(slug: string) {
  const s = await driver.read(check(slug));
  return s && { board: normalizeBoard(s.data, slug), tag: s.tag };
}

export async function readBoard(slug: string): Promise<Board | null> {
  return (await readWithTag(slug))?.board ?? null;
}

export async function listBoards(): Promise<BoardSummary[]> {
  const slugs = await driver.list();
  const boards = await Promise.all(slugs.map((s) => readBoard(s).catch(() => null)));
  return boards
    .filter((b): b is Board => !!b)
    .map((b) => {
      const colName = new Map(b.columns.map((c) => [c.id, c.name]));
      const last = b.columns[b.columns.length - 1].id;
      const weekAgo = new Date(Date.now() - 7 * 864e5).toLocaleDateString("en-CA");
      return {
        slug: b.slug,
        title: b.title,
        description: b.description,
        total: b.cards.length,
        counts: b.columns.map((c) => ({ ...c, n: b.cards.filter((x) => x.column === c.id).length })),
        updated: b.cards.reduce((m, c) => (c.updated > m ? c.updated : m), ""),
        finishedThisWeek: b.cards.filter((c) => c.column === last && c.updated >= weekAgo).length,
        // Later cards in the array were touched later (moves append), so walk from the end on ties.
        recent: [...b.cards]
          .map((c, i) => ({ c, i }))
          .sort((x, y) => y.c.updated.localeCompare(x.c.updated) || y.i - x.i)
          .slice(0, 6)
          .map(({ c }) => ({ id: c.id, title: c.title, area: c.area, column: colName.get(c.column) ?? c.column, updated: c.updated })),
      };
    })
    .sort((a, b) => b.updated.localeCompare(a.updated) || a.title.localeCompare(b.title));
}

export async function createBoard(raw: unknown): Promise<Board> {
  const board = normalizeBoard(raw);
  check(board.slug);
  board.rev = 1;
  if (!(await driver.create(board.slug, serialize(board))))
    throw new StoreError(409, `a project with slug "${board.slug}" already exists`);
  return board;
}

/** Replace a board, but only if the caller saw the latest rev and nobody wrote since we read. */
export async function saveBoard(slug: string, raw: unknown): Promise<Board> {
  const incoming = normalizeBoard(raw, slug);
  incoming.slug = slug;
  const current = await readWithTag(slug);
  if (!current) throw new StoreError(404, "no such project");
  if (incoming.rev !== current.board.rev)
    throw new StoreError(409, "the board changed since you loaded it", current.board);
  incoming.rev = current.board.rev + 1;
  if (!(await driver.replace(slug, serialize(incoming), current.tag))) {
    const fresh = await readBoard(slug);
    throw new StoreError(409, "the board changed while saving", fresh ?? undefined);
  }
  return incoming;
}

export async function deleteBoard(slug: string) {
  if (!(await driver.remove(check(slug)))) throw new StoreError(404, "no such project");
}
