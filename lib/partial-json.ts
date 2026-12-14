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

const STR = String.raw`"((?:[^"\\]|\\.)*)"`;
const unq = (s: string) => JSON.parse(`"${s}"`) as string;

/** Columns of a streaming draft whose id and name have both arrived. */
export function draftedColumns(raw: string): { id: string; name: string }[] {
  const at = raw.indexOf('"columns"');
  if (at < 0) return [];
  const ends = ['"areas"', '"cards"'].map((k) => raw.indexOf(k, at)).filter((i) => i > 0);
  const seg = raw.slice(at, ends.length ? Math.min(...ends) : undefined);
  const re = new RegExp(String.raw`\{\s*"id"\s*:\s*${STR}\s*,\s*"name"\s*:\s*${STR}`, "g");
  return [...seg.matchAll(re)].map((m) => ({ id: unq(m[1]), name: unq(m[2]) }));
}

/** Cards of a streaming draft whose column and title have arrived (area too, once it has). */
export function draftedCards(raw: string): { column: string; title: string; area: string }[] {
  const at = raw.indexOf('"cards"');
  if (at < 0) return [];
  const re = new RegExp(
    String.raw`"column"\s*:\s*${STR}\s*,\s*"title"\s*:\s*${STR}(?:\s*,\s*"area"\s*:\s*${STR})?`,
    "g",
  );
  return [...raw.slice(at).matchAll(re)].map((m) => ({ column: unq(m[1]), title: unq(m[2]), area: m[3] ? unq(m[3]) : "" }));
}
