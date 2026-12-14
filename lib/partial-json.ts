// Readers for JSON that is still streaming in. Pure functions, used on the server.

/**
 * Read a string field out of JSON that is still arriving: everything after `"key": "` up to the closing quote,
 * or up to the end of the text so far. Escapes are decoded; a half-received escape is left for the next chunk.
 */
export function partialString(raw: string, key: string): string | null {
  const m = new RegExp(`"${key}"\\s*:\\s*"`).exec(raw);
  if (!m) return null;
  const ESC: Record<string, string> = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f" };
  let out = "";
  for (let i = m.index + m[0].length; i < raw.length; ) {
    const c = raw[i];
    if (c === '"') return out;
    if (c !== "\\") {
      out += c;
      i++;
      continue;
    }
    if (i + 1 >= raw.length) break;
    const n = raw[i + 1];
    if (n === "u") {
      if (i + 6 > raw.length) break;
      out += String.fromCharCode(parseInt(raw.slice(i + 2, i + 6), 16));
      i += 6;
    } else {
      out += ESC[n] ?? n;
      i += 2;
    }
  }
  return out;
}

