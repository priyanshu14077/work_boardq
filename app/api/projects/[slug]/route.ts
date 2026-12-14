import { NextResponse } from "next/server";
import { errorResponse, unauthorized } from "@/lib/http";
import { deleteBoard, readBoard, saveBoard } from "@/lib/store";

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const deny = await unauthorized(_req);
  if (deny) return deny;
  try {
    const board = await readBoard((await params).slug);
    return board
      ? NextResponse.json(board, { headers: { "Cache-Control": "no-store" } })
      : NextResponse.json({ error: "no such project" }, { status: 404 });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PUT(req: Request, { params }: Ctx) {
  const deny = await unauthorized(req);
  if (deny) return deny;
  try {
    return NextResponse.json(await saveBoard((await params).slug, await req.json()));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const deny = await unauthorized(_req);
  if (deny) return deny;
  try {
    await deleteBoard((await params).slug);
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    return errorResponse(e);
  }
}
