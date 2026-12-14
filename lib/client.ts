import type { Board } from "./schema";

export type SaveResult = { board: Board; conflict: boolean; error?: string };

export async function putBoard(board: Board): Promise<SaveResult> {
  const r = await fetch(`/api/projects/${board.slug}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(board),
  });
  const body = await r.json();
  if (r.ok) return { board: body, conflict: false };
  if (r.status === 409 && body.board) return { board: body.board, conflict: true };
  return { board, conflict: false, error: body.error ?? `save failed (${r.status})` };
}

export function downloadJson(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}
