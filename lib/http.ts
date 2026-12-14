import { NextResponse } from "next/server";
import { z } from "zod";
import { formatZodError } from "./schema";
import { StoreError } from "./store";
import { isAuthed } from "./auth";

export function errorResponse(e: unknown) {
  if (e instanceof StoreError)
    return NextResponse.json({ error: e.message, board: e.board }, { status: e.status });
  if (e instanceof z.ZodError || e instanceof Error)
    return NextResponse.json({ error: formatZodError(e) }, { status: 400 });
  return NextResponse.json({ error: "unexpected error" }, { status: 500 });
}

/** Route-handler auth check; returns a 401 response, or null when the caller may proceed. */
export async function unauthorized(req: Request) {
  return (await isAuthed(req)) ? null : NextResponse.json({ error: "sign in first" }, { status: 401 });
}
