import { z } from "zod";

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;

export const today = () => new Date().toLocaleDateString("en-CA"); // local YYYY-MM-DD

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63);

export const ColumnSchema = z.object({
  id: z.string().regex(SLUG_RE, "column id must be lowercase letters, digits and dashes"),
  name: z.string().trim().min(1, "column name is required"),
});

export const CardSchema = z.object({
  id: z.string().trim().min(1).optional(),
  column: z.string().min(1, "card column is required"),
  title: z.string().trim().min(1, "card title is required"),
  area: z.string().trim().default(""),
  owner: z.string().trim().default(""),
  notes: z.string().default(""),
  updated: z.string().default(() => today()),
});

/** What a user may upload or POST: ids on cards are optional, rev is ignored. */
export const BoardInputSchema = z
  .object({
    slug: z.string().regex(SLUG_RE, "slug must be lowercase letters, digits and dashes").optional(),
    title: z.string().trim().min(1, "title is required"),
    description: z.string().default(""),
    idPrefix: z
      .string()
      .regex(/^[A-Za-z]{1,6}$/, "idPrefix must be 1–6 letters")
      .optional(),
    columns: z.array(ColumnSchema).min(1, "at least one column is required"),
    areas: z.array(z.string().trim().min(1)).default([]),
    owners: z.array(z.string().trim().min(1)).default([]),
    cards: z.array(CardSchema).default([]),
    rev: z.number().int().nonnegative().optional(),
  })
  .superRefine((b, ctx) => {
    const colIds = new Set<string>();
    b.columns.forEach((c, i) => {
      if (colIds.has(c.id))
        ctx.addIssue({ code: "custom", path: ["columns", i, "id"], message: `duplicate column id "${c.id}"` });
      colIds.add(c.id);
    });
    const cardIds = new Set<string>();
    b.cards.forEach((c, i) => {
      if (!colIds.has(c.column))
        ctx.addIssue({
          code: "custom",
          path: ["cards", i, "column"],
          message: `card "${c.title}" uses column "${c.column}", which is not in columns (${[...colIds].join(", ")})`,
        });
      if (c.id) {
        if (cardIds.has(c.id))
          ctx.addIssue({ code: "custom", path: ["cards", i, "id"], message: `duplicate card id "${c.id}"` });
        cardIds.add(c.id);
      }
    });
  });

export type BoardInput = z.input<typeof BoardInputSchema>;
export type Column = z.infer<typeof ColumnSchema>;
export type Card = Required<z.infer<typeof CardSchema>>;

export type Board = {
  slug: string;
  title: string;
  description: string;
  idPrefix: string;
  columns: Column[];
  areas: string[];
  owners: string[];
  cards: Card[];
  rev: number;
};

export type BoardSummary = {
  slug: string;
  title: string;
  description: string;
  total: number;
  counts: { id: string; name: string; n: number }[];
  updated: string;
  /** Cards in the board's last column (treated as "done") updated in the past 7 days. */
  finishedThisWeek: number;
  /** Most recently updated cards, newest first. */
  recent: { id: string; title: string; area: string; column: string; updated: string }[];
};

export const defaultPrefix = (title: string) =>
  (title.match(/[A-Za-z]/)?.[0] ?? "C").toUpperCase();

export function nextCardId(prefix: string, cards: { id?: string }[]) {
  const re = new RegExp(`^${prefix}(\\d+)$`);
  let n = 0;
  for (const c of cards) {
    const m = c.id?.match(re);
    if (m) n = Math.max(n, Number(m[1]));
  }
  return `${prefix}${n + 1}`;
}

/** Validate input and fill in every default, including missing card ids. */
export function normalizeBoard(raw: unknown, slugFallback?: string): Board {
  const b = BoardInputSchema.parse(raw);
  const slug = b.slug ?? slugFallback ?? slugify(b.title);
  if (!SLUG_RE.test(slug)) throw new Error(`cannot make a slug from title "${b.title}"; give one`);
  const idPrefix = b.idPrefix ?? defaultPrefix(b.title);
  const cards: Card[] = [];
  for (const c of b.cards) {
    cards.push({ ...c, id: c.id ?? nextCardId(idPrefix, [...b.cards, ...cards]) });
  }
  return {
    slug,
    title: b.title,
    description: b.description,
    idPrefix,
    columns: b.columns,
    areas: b.areas,
    owners: b.owners,
    cards,
    rev: b.rev ?? 0,
  };
}

export const formatZodError = (e: unknown) =>
  e instanceof z.ZodError ? z.prettifyError(e) : e instanceof Error ? e.message : String(e);
