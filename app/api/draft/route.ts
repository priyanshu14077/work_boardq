import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, unauthorized } from "@/lib/http";
import { draftBoard, geminiConfigured } from "@/lib/gemini";
import { ndjson } from "@/lib/ndjson";
import { draftedCards, draftedColumns, partialString } from "@/lib/partial-json";

export const maxDuration = 120;

const Body = z.object({
  requirements: z.string().trim().min(10).max(20000),
  // To revise: the previous draft and what to change about it.
  revise: z
    .object({
      draft: z.unknown().refine((d) => JSON.stringify(d ?? "").length < 100_000, "draft too large"),
      change: z.string().trim().min(2).max(2000),
    })
    .optional(),
});

/**
 * Streams a drafted board as NDJSON:
 *   {t:"status", model}                       which model is answering (again if it falls back)
 *   {t:"progress", title, columns, cards}     what has been written so far, for a live preview
 *   {t:"done", board}                         the full draft
 *   {t:"error", message}
 * Nothing is created here.
 */
export async function POST(req: Request) {
  const deny = await unauthorized(req);
  if (deny) return deny;
  if (!geminiConfigured())
    return NextResponse.json({ error: "Drafting needs GEMINI_API_KEY set on the server." }, { status: 503 });
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch (e) {
    return errorResponse(e);
  }
  return ndjson(async (send, signal) => {
    let last = "";
    const board = await draftBoard(
      body.requirements,
      body.revise,
      (raw) => {
        const progress = { title: partialString(raw, "title") ?? "", columns: draftedColumns(raw), cards: draftedCards(raw) };
        const key = JSON.stringify(progress);
        if (key !== last) {
          last = key;
          send({ t: "progress", ...progress });
        }
      },
      signal,
      (model) => send({ t: "status", model }),
    );
    send({ t: "done", board });
  }, req.signal);
}
