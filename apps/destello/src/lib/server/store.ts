import "server-only";
import { readKey } from "@/lib/key";
import type { GiftData, TreeData, Trouble } from "@/lib/types";
import { readLook, type Look } from "@/world/look";

/*
 * Where trees are kept. Everything goes through the functions of
 * supabase/migrations/002_destello.sql: they check the key and seal the
 * messages, so what this server may do is no more than what anybody may.
 */
export class Refused extends Error {
  constructor(readonly why: Trouble) {
    super(why);
  }
}

const KNOWN: Trouble[] = ["missing", "full", "slow", "invalid"];

async function call<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Refused("down");
  let r: Response;
  try {
    r = await fetch(`${url}/rest/v1/rpc/destello_${name}`, {
      method: "POST",
      headers: { apikey: key, "content-type": "application/json" },
      body: JSON.stringify(args),
      cache: "no-store",
      signal: AbortSignal.timeout(9000),
    });
  } catch {
    throw new Refused("down");
  }
  if (r.ok) return (await r.json()) as T;
  const { message = "", code = "" } = (await r.json().catch(() => ({}))) as { message?: string; code?: string };
  const why = KNOWN.find((k) => k === message) ?? (code === "23514" || code === "22P02" ? "invalid" : "down");
  if (why === "down") console.error("destello:", name, r.status, code, message);
  // The caller tries again with another name for the page.
  if (code === "23505") throw new Refused("slow");
  throw new Refused(why);
}

const tidy = (t: TreeData): TreeData => ({ ...t, look: readLook(t.look) });

export const create = async (o: { slug: string; name: string; look: Look; opens: string; key: string; lang: string }) =>
  tidy(await call<TreeData>("create", { p_slug: o.slug, p_name: o.name, p_look: o.look, p_opens: o.opens, p_key: o.key, p_lang: o.lang }));

export async function tree(slug: string, key?: string | null): Promise<TreeData | null> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)+$/.test(slug) || slug.length > 48) return null;
  const t = await call<TreeData | null>("tree", { p_slug: slug, p_key: (key && readKey(key)) || null });
  return t && tidy(t);
}

export const give = (slug: string, g: { shape: string; tint: string; name: string; message: string; photo?: string }) =>
  call<GiftData>("give", { p_slug: slug, p_shape: g.shape, p_tint: g.tint, p_name: g.name, p_message: g.message, p_photo: g.photo ?? null });

export const save = (slug: string, key: string, o: { look?: Look; music?: string }) =>
  call<boolean>("save", { p_slug: slug, p_key: key, p_look: o.look ?? null, p_music: o.music ?? null });

export const open = (slug: string, key: string, gift: string) => call<boolean>("open", { p_slug: slug, p_key: key, p_gift: gift });
export const remove = (slug: string, key: string, gift: string) =>
  call<{ id: string; photo: string | null } | null>("remove", { p_slug: slug, p_key: key, p_gift: gift });
export const photoOf = (slug: string, key: string, gift: string) => call<string | null>("photo", { p_slug: slug, p_key: key, p_gift: gift });
export const enter = (key: string) => call<{ slug: string; name: string } | null>("enter", { p_key: key });
