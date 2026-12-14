import { NextResponse } from "next/server";
import { errorResponse, unauthorized } from "@/lib/http";
import { createBoard, listBoards } from "@/lib/store";

export async function GET(req: Request) {
  const deny = await unauthorized(req);
  if (deny) return deny;
  return NextResponse.json(await listBoards());
}

export async function POST(req: Request) {
  const deny = await unauthorized(req);
  if (deny) return deny;
  try {
    return NextResponse.json(await createBoard(await req.json()), { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
