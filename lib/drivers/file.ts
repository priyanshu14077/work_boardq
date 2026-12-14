import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Driver } from "../store";

// Local development store: data/boards/<slug>.json. Not usable on Vercel (read-only, ephemeral disk).
const DIR = path.join(process.cwd(), "data", "boards");
const file = (slug: string) => path.join(DIR, `${slug}.json`);

// Serialize writes per slug inside this process so check-then-write cannot interleave.
const locks = new Map<string, Promise<unknown>>();
function withLock<T>(slug: string, fn: () => Promise<T>): Promise<T> {
  const run = (locks.get(slug) ?? Promise.resolve()).then(fn, fn);
  locks.set(slug, run.catch(() => {}));
  return run;
}

const isMissing = (e: unknown) => (e as NodeJS.ErrnoException).code === "ENOENT";

async function tagOf(slug: string) {
  return String((await fs.stat(file(slug))).mtimeMs);
}

async function write(slug: string, json: string) {
  await fs.mkdir(DIR, { recursive: true });
  const tmp = `${file(slug)}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, json);
  await fs.rename(tmp, file(slug));
}

export const fileDriver: Driver = {
  async list() {
    await fs.mkdir(DIR, { recursive: true });
    return (await fs.readdir(DIR)).filter((n) => n.endsWith(".json")).map((n) => n.slice(0, -5));
  },
  async read(slug) {
    try {
      const [text, tag] = await Promise.all([fs.readFile(file(slug), "utf8"), tagOf(slug)]);
      return { data: JSON.parse(text), tag };
    } catch (e) {
      if (isMissing(e)) return null;
      throw e;
    }
  },
  create: (slug, json) =>
    withLock(slug, async () => {
      try {
        await fs.access(file(slug));
        return false;
      } catch {
        await write(slug, json);
        return true;
      }
    }),
  replace: (slug, json, tag) =>
    withLock(slug, async () => {
      try {
        if ((await tagOf(slug)) !== tag) return false;
      } catch (e) {
        if (isMissing(e)) return false;
        throw e;
      }
      await write(slug, json);
      return true;
    }),
  remove: (slug) =>
    withLock(slug, async () => {
      try {
        await fs.unlink(file(slug));
        return true;
      } catch (e) {
        if (isMissing(e)) return false;
        throw e;
      }
    }),
};
