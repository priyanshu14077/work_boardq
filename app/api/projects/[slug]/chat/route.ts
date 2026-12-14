import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, unauthorized } from "@/lib/http";
import { geminiConfigured, planChanges } from "@/lib/gemini";
import { checkOps } from "@/lib/ops";
import { readBoard } from "@/lib/store";

const Body = z.object({
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(4000) }))
    .min(1)
    .max(30),
});

/** Plans changes only. Nothing is saved here: the browser shows the plan and saves it if you apply it. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const deny = await unauthorized(req);
  if (deny) return deny;
  if (!geminiConfigured())
    return NextResponse.json({ error: "The chat needs GEMINI_API_KEY set on the server." }, { status: 503 });
  try {
    const board = await readBoard((await params).slug);
    if (!board) return NextResponse.json({ error: "no such project" }, { status: 404 });
    const { history } = Body.parse(await req.json());
    const plan = await planChanges(board, history);
    return NextResponse.json({ reply: plan.reply, rev: board.rev, ...checkOps(board, plan.ops) });
  } catch (e) {
    return errorResponse(e);
  }
}
