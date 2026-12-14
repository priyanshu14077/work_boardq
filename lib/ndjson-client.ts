// Browser side of lib/ndjson.ts: POST JSON, then hand each streamed event to onEvent as it arrives.

export type StreamEvent = { t: string } & Record<string, unknown>;

export async function postStream(
  url: string,
  body: unknown,
  onEvent: (e: StreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  // Errors before streaming starts (no key, signed out, bad input) come back as ordinary JSON.
  if (!r.ok || !r.body) {
    const out = await r.json().catch(() => ({}));
    if (r.status === 401) throw new Error("You've been signed out. Reload the page and sign in again.");
    throw new Error((out as { error?: string }).error ?? `Request failed (${r.status})`);
  }
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line) onEvent(JSON.parse(line) as StreamEvent);
    }
  }
  if (buf.trim()) onEvent(JSON.parse(buf) as StreamEvent);
}

/** "Stopped." from an AbortController, a plain message otherwise. */
export const streamError = (e: unknown) =>
  e instanceof DOMException && e.name === "AbortError" ? "Stopped." : e instanceof Error ? e.message : "Something went wrong.";
