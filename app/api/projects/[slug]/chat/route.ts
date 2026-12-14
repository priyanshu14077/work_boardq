import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, unauthorized } from "@/lib/http";
import { geminiConfigured, planChanges } from "@/lib/gemini";
import { ndjson } from "@/lib/ndjson";
import { checkOps } from "@/lib/ops";
import { partialString } from "@/lib/partial-json";
import { readBoard } from "@/lib/store";

export const maxDuration = 120;

const Body = z.object({
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(4000) }))
    .min(1)
    .max(30),
});

/**
 * Streams the assistant's answer as NDJSON:
 *   {t:"reply", text}   the reply so far (sent whenever it grows)
 *   {t:"plan", reply, changes, problems, rev}   once, at the end
 *   {t:"status", model}   which model is answering (sent again if it falls back to another)
 *   {t:"error", message}
 * Nothing is saved here: the browser shows the plan and saves it if you apply it.
 */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const deny = await unauthorized(req);
  if (deny) return deny;
  if (!geminiConfigured())
    return NextResponse.json({ error: "The chat needs GEMINI_API_KEY set on the server." }, { status: 503 });
  let board, history;
  try {
    board = await readBoard((await params).slug);
    if (!board) return NextResponse.json({ error: "no such project" }, { status: 404 });
    history = Body.parse(await req.json()).history;
  } catch (e) {
    return errorResponse(e);
  }
  const b = board;
  return ndjson(async (send, signal) => {
    let shown = "";
    const plan = await planChanges(
      b,
      history,
      (raw) => {
        const text = partialString(raw, "reply");
        if (text && text.length > shown.length) send({ t: "reply", text: (shown = text) });
      },
      signal,
      (model) => send({ t: "status", model }),
    );
    send({ t: "plan", reply: plan.reply, rev: b.rev, ...checkOps(b, plan.ops) });
  }, req.signal);
}
