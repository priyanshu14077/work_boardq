import "server-only";
import { BlobPreconditionFailedError, del, get, head, list, put } from "@vercel/blob";
import type { Driver } from "../store";

// Production store: one private blob per board at boards/<slug>.json.
// Writes are conditional on the ETag we read, so two saves cannot silently overwrite each other.
const PREFIX = "boards/";
const pathOf = (slug: string) => `${PREFIX}${slug}.json`;
const opts = { access: "private" as const, contentType: "application/json", addRandomSuffix: false };

async function exists(slug: string) {
  try {
    await head(pathOf(slug));
    return true;
  } catch {
    return false;
  }
}

export const blobDriver: Driver = {
  async list() {
    const slugs: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: PREFIX, cursor, limit: 1000 });
      for (const b of page.blobs) if (b.pathname.endsWith(".json")) slugs.push(b.pathname.slice(PREFIX.length, -5));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return slugs;
  },
  async read(slug) {
    const res = await get(pathOf(slug), { access: "private", useCache: false });
    if (!res || res.statusCode !== 200) return null;
    const text = await new Response(res.stream).text();
    return { data: JSON.parse(text), tag: res.blob.etag };
  },
  async create(slug, json) {
    if (await exists(slug)) return false;
    try {
      await put(pathOf(slug), json, { ...opts, allowOverwrite: false });
      return true;
    } catch (e) {
      if (await exists(slug)) return false; // lost a create race
      throw e;
    }
  },
  async replace(slug, json, tag) {
    try {
      await put(pathOf(slug), json, { ...opts, ifMatch: tag });
      return true;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError) return false;
      throw e;
    }
  },
  async remove(slug) {
    if (!(await exists(slug))) return false;
    await del(pathOf(slug));
    return true;
  },
};
