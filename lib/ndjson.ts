// Newline-delimited JSON over a streaming Response: one event per line, flushed as it happens.
export type Send = (event: Record<string, unknown>) => void;

export function ndjson(run: (send: Send, signal: AbortSignal) => Promise<void>, signal: AbortSignal) {
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send: Send = (e) => {
        try {
          controller.enqueue(enc.encode(JSON.stringify(e) + "\n"));
        } catch {
          // client went away; nothing to do
        }
      };
      try {
        await run(send, signal);
      } catch (e) {
        send({ t: "error", message: e instanceof Error ? e.message : "Something went wrong." });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
