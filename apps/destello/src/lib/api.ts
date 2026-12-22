import type { Look } from "@/world/look";
import type { GiftData, Lang, TreeData, Trouble } from "./types";

/* What the page asks of its server. Whatever goes wrong is thrown as a Trouble. */
export class Oops extends Error {
  constructor(readonly why: Trouble) {
    super(why);
  }
}
export const whyOf = (e: unknown): Trouble => (e instanceof Oops ? e.why : "down");

type Asked = { method?: string; body?: unknown; key?: string; patience?: number };
async function call(path: string, o: Asked): Promise<Response> {
  const form = o.body instanceof FormData;
  try {
    return await fetch("/api/" + path, {
      method: o.method ?? "GET",
      headers: { ...(o.body !== undefined && !form && { "content-type": "application/json" }), ...(o.key && { "x-key": o.key }) },
      body: o.body instanceof FormData ? o.body : o.body === undefined ? undefined : JSON.stringify(o.body),
      signal: AbortSignal.timeout(o.patience ?? 15000),
    });
  } catch {
    throw new Oops("down");
  }
}
async function ask<T>(path: string, o: Asked = {}): Promise<T> {
  const r = await call(path, o);
  const said = (await r.json().catch(() => null)) as (T & { error?: Trouble }) | null;
  if (!r.ok || !said) throw new Oops(said?.error ?? "down");
  return said;
}

/** The first moment of the 25th where this phone is. */
const christmas = () => new Date(new Date().getFullYear(), 11, 25).toISOString();

export const api = {
  plant: (o: { name: string; look: Look; lang: Lang; website?: string }) =>
    ask<{ key: string; tree: TreeData }>("trees", { method: "POST", body: { ...o, opens: christmas() } }),
  tree: (slug: string, key?: string | null) => ask<TreeData>(`trees/${slug}`, { key: key ?? undefined }),
  give: (slug: string, g: { shape: string; tint: string; name: string; message: string; website?: string }, photo?: Blob) => {
    if (!photo) return ask<GiftData>(`trees/${slug}/gifts`, { method: "POST", body: g });
    const body = new FormData();
    body.set("gift", JSON.stringify(g));
    body.set("photo", photo, "foto.jpg");
    // From the middle of nowhere it takes its time.
    return ask<GiftData>(`trees/${slug}/gifts`, { method: "POST", body, patience: 60000 });
  },
  photo: async (slug: string, key: string, id: string, small: boolean): Promise<Blob> => {
    const r = await call(`trees/${slug}/gifts/${id}/photo${small ? "?small" : ""}`, { key, patience: 30000 });
    if (!r.ok) throw new Oops("down");
    return r.blob().catch(() => {
      throw new Oops("down");
    });
  },
  save: (slug: string, key: string, o: { look?: Look; music?: string }) => ask<{ ok: true }>(`trees/${slug}`, { method: "PATCH", key, body: o }),
  open: (slug: string, key: string, id: string) => ask<{ ok: true }>(`trees/${slug}/gifts/${id}`, { method: "POST", key, body: {} }),
  remove: (slug: string, key: string, id: string) => ask<{ ok: true }>(`trees/${slug}/gifts/${id}`, { method: "DELETE", key }),
  enter: (key: string) => ask<{ slug: string; name: string; key: string }>("enter", { method: "POST", body: { key } }),
};
