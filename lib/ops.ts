import { z } from "zod";
import { type Board, type Card, nextCardId, slugify, today } from "./schema";

// What the assistant may ask for. Flat on purpose: one shape with an `op` enum is easier for a model
// to fill reliably than a union, and every op is re-checked against the real board before it is shown.
export const OpSchema = z.object({
  op: z.enum(["add_card", "update_card", "move_card", "delete_card", "add_column"]),
  cardId: z.string().optional().describe("Existing card id, e.g. V12. Required for update_card, move_card, delete_card."),
  title: z.string().optional().describe("Card title. Required for add_card; for update_card only when renaming."),
  column: z.string().optional().describe("Column id or name. Required for add_card and move_card."),
  area: z.string().optional(),
  owner: z.string().optional(),
  notes: z.string().optional().describe("Full replacement notes text."),
  columnName: z.string().optional().describe("Name of the new column, for add_column."),
});
export type Op = z.infer<typeof OpSchema>;

export const PlanSchema = z.object({
  reply: z.string().describe("One or two plain sentences to the user about what you propose, or a question if unclear."),
  ops: z.array(OpSchema).describe("Changes to apply. Empty when only answering a question or asking one."),
});
export type Plan = z.infer<typeof PlanSchema>;

export type Change = { op: Op; text: string; danger?: boolean };
export type Checked = { changes: Change[]; problems: string[] };

function findColumn(board: Board, ref?: string) {
  if (!ref) return undefined;
  const r = ref.trim().toLowerCase();
  return board.columns.find((c) => c.id === r || c.name.toLowerCase() === r);
}

/** Resolve each op against the board, describing the valid ones and listing the rest as problems. */
export function checkOps(board: Board, ops: Op[]): Checked {
  const changes: Change[] = [];
  const problems: string[] = [];
  const cards = new Map(board.cards.map((c) => [c.id, c]));
  const pendingColumns: string[] = [];
  const colName = (ref?: string) =>
    findColumn(board, ref)?.name ?? pendingColumns.find((n) => n.toLowerCase() === ref?.trim().toLowerCase());

  for (const op of ops) {
    const card = op.cardId ? cards.get(op.cardId.trim()) : undefined;
    switch (op.op) {
      case "add_card": {
        const col = colName(op.column);
        if (!op.title?.trim()) problems.push("A new card had no title.");
        else if (!col) problems.push(`"${op.title}": column "${op.column}" does not exist.`);
        else changes.push({ op, text: `Add “${op.title.trim()}” to ${col}${op.area ? ` (${op.area})` : ""}` });
        break;
      }
      case "move_card": {
        const col = colName(op.column);
        if (!card) problems.push(`No card ${op.cardId ?? "(no id)"} to move.`);
        else if (!col) problems.push(`${card.id}: column "${op.column}" does not exist.`);
        else if (findColumn(board, op.column)?.id === card.column) problems.push(`${card.id} is already in ${col}.`);
        else changes.push({ op, text: `Move ${card.id} “${card.title}” to ${col}` });
        break;
      }
      case "update_card": {
        if (!card) {
          problems.push(`No card ${op.cardId ?? "(no id)"} to edit.`);
          break;
        }
        const fields = (["title", "area", "owner", "notes"] as const).filter((k) => op[k] !== undefined && op[k] !== card[k]);
        if (!fields.length) problems.push(`${card.id}: nothing to change.`);
        else changes.push({ op, text: `Edit ${card.id} “${card.title}”: ${fields.join(", ")}` });
        break;
      }
      case "delete_card": {
        if (!card) problems.push(`No card ${op.cardId ?? "(no id)"} to delete.`);
        else changes.push({ op, text: `Delete ${card.id} “${card.title}”`, danger: true });
        break;
      }
      case "add_column": {
        const name = op.columnName?.trim();
        if (!name) problems.push("A new column had no name.");
        else if (colName(name)) problems.push(`Column "${name}" already exists.`);
        else {
          pendingColumns.push(name);
          changes.push({ op, text: `Add column “${name}”` });
        }
        break;
      }
    }
  }
  return { changes, problems };
}

/** Apply checked changes to a board and return the new board. Ops that no longer resolve are skipped. */
export function applyOps(board: Board, ops: Op[]): Board {
  const b: Board = structuredClone(board);
  const stamp = today();
  for (const op of ops) {
    const i = op.cardId ? b.cards.findIndex((c) => c.id === op.cardId?.trim()) : -1;
    switch (op.op) {
      case "add_column": {
        const name = op.columnName?.trim();
        if (!name || findColumn(b, name)) break;
        let id = slugify(name) || "column";
        for (let n = 2; b.columns.some((c) => c.id === id); n++) id = `${slugify(name)}-${n}`;
        b.columns.push({ id, name });
        break;
      }
      case "add_card": {
        const col = findColumn(b, op.column);
        if (!col || !op.title?.trim()) break;
        const card: Card = {
          id: nextCardId(b.idPrefix, b.cards),
          column: col.id,
          title: op.title.trim(),
          area: op.area?.trim() ?? "",
          owner: op.owner?.trim() ?? "",
          notes: op.notes ?? "",
          updated: stamp,
        };
        b.cards.push(card);
        break;
      }
      case "move_card": {
        const col = findColumn(b, op.column);
        if (i < 0 || !col) break;
        const [card] = b.cards.splice(i, 1);
        b.cards.push({ ...card, column: col.id, updated: stamp });
        break;
      }
      case "update_card": {
        if (i < 0) break;
        const c = b.cards[i];
        b.cards[i] = {
          ...c,
          title: op.title?.trim() || c.title,
          area: op.area ?? c.area,
          owner: op.owner ?? c.owner,
          notes: op.notes ?? c.notes,
          updated: stamp,
        };
        break;
      }
      case "delete_card":
        if (i >= 0) b.cards.splice(i, 1);
        break;
    }
  }
  return b;
}
