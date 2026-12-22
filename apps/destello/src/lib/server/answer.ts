import "server-only";
import { z } from "zod";
import type { Trouble } from "@/lib/types";
import { Refused } from "./store";

const STATUS: Record<Trouble, number> = { missing: 404, full: 409, slow: 429, invalid: 400, key: 403, down: 503 };

/** Best effort, on each server on its own: so many of a thing from one address in a while. */
const seen = new Map<string, number[]>();
export function often(request: Request, what: string, most: number, minutes: number) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "here";
  const id = `${what} ${ip}`;
  const now = Date.now();
  const list = (seen.get(id) ?? []).filter((t) => now - t < minutes * 60_000);
  list.push(now);
  if (seen.size > 8000) seen.clear();
  seen.set(id, list);
  if (list.length > most) throw new Refused("slow");
}

/** Only our own page may ask for changes. */
function ours(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("host") || url.host;
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== host) throw new Refused("invalid");
}

/** Runs what a route does and turns whatever goes wrong into an answer the page understands. A picture is handed over as it comes. */
export async function answer(request: Request, work: () => Promise<unknown>) {
  try {
    if (request.method !== "GET") ours(request);
    const done = await work();
    return done instanceof Response ? done : Response.json(done, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    const why: Trouble = e instanceof Refused ? e.why : e instanceof z.ZodError || e instanceof SyntaxError ? "invalid" : "down";
    if (why === "down" && !(e instanceof Refused)) console.error("destello:", e);
    return Response.json({ error: why }, { status: STATUS[why], headers: { "cache-control": "no-store" } });
  }
}

export function keyOf(request: Request) {
  const key = request.headers.get("x-key");
  if (!key) throw new Refused("key");
  return key;
}
