import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, unauthorized } from "@/lib/http";
import { draftBoard, geminiConfigured } from "@/lib/gemini";

const Body = z.object({ requirements: z.string().trim().min(10).max(20000) });

/** Drafts a board from requirements. Returns JSON for the upload preview; nothing is created here. */
export async function POST(req: Request) {
  const deny = await unauthorized(req);
  if (deny) return deny;
  if (!geminiConfigured())
    return NextResponse.json({ error: "Drafting needs GEMINI_API_KEY set on the server." }, { status: 503 });
  try {
    const { requirements } = Body.parse(await req.json());
    return NextResponse.json(await draftBoard(requirements));
  } catch (e) {
    return errorResponse(e);
  }
}
