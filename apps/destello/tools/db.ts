import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { PGlite } from "@electric-sql/pglite";

/*
 * A database of our own to work with: the real functions of the migration, on
 * a PostgreSQL that lives in memory and answers like Supabase does. It keeps
 * the photos as well, as R2 would. Nothing here ever reaches the real ones.
 *
 *   pnpm --filter @hass/destello db
 */
export async function openDb() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated;
    -- As Supabase comes: whatever is made in public may be called by anybody, unless told otherwise.
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;`);
  await db.exec(await readFile(new URL("../../../supabase/migrations/002_destello.sql", import.meta.url), "utf8"));
  await db.exec("grant usage on schema public to anon, authenticated;");
  return db;
}

/** Calls one of the functions as anybody from outside would. */
export async function rpc<T = unknown>(db: PGlite, name: string, args: Record<string, unknown>): Promise<T> {
  const names = Object.keys(args);
  return db.transaction(async (tx) => {
    await tx.exec("set local role anon");
    const r = await tx.query<{ out: T }>(`select public.${name}(${names.map((n, i) => `${n} => $${i + 1}`).join(", ")}) as out`, Object.values(args));
    return r.rows[0]?.out ?? (null as T);
  });
}

async function serve() {
  const db = await openDb();
  const port = Number(process.env.PORT ?? 54329);
  const photos = new Map<string, Buffer>();
  createServer(async (req, res) => {
    const parts: Buffer[] = [];
    for await (const part of req) parts.push(part as Buffer);
    const whole = Buffer.concat(parts);
    if (req.url?.startsWith("/r2/")) {
      if (!req.headers.authorization?.startsWith("AWS4-HMAC-SHA256 ")) return res.writeHead(403).end();
      if (req.method === "PUT" && !req.headers["content-length"]) return res.writeHead(411).end();
      if (req.method === "PUT") photos.set(req.url, whole);
      if (req.method === "DELETE") photos.delete(req.url);
      const there = req.method === "GET" && photos.get(req.url);
      return req.method === "GET" && !there ? res.writeHead(404).end() : res.writeHead(200, { "content-type": "image/webp" }).end(there || undefined);
    }
    const body = whole.toString();
    const say = (status: number, what: unknown) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(what));
    const name = /^\/rest\/v1\/rpc\/(destello_[a-z]+)$/.exec(req.url ?? "")?.[1];
    if (req.method === "POST" && req.url === "/sql") {
      // Only for the tests: to move a tree's clock.
      return db.exec(body).then(
        () => say(200, { ok: true }),
        (e: Error) => say(400, { message: e.message }),
      );
    }
    if (!name) return say(404, { message: "not here" });
    try {
      say(200, await rpc(db, name, JSON.parse(body || "{}")));
    } catch (e) {
      const { message, code } = e as { message: string; code?: string };
      say(400, { message, code });
    }
  }).listen(port, "127.0.0.1", () => console.log(`Destello's own database, at http://127.0.0.1:${port}`));
}

if (process.argv[1]?.endsWith("db.ts")) void serve();
