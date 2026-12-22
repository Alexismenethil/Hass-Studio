import { TREE_IDS, type TreeId } from "@/world/palettes";

/*
 * What this phone remembers: the trees that were planted from it, with their
 * keys and which gifts had already been seen hanging, and the trees of others
 * it has been to.
 */
export type Mine = { slug: string; key: string; name: string; seen: string[]; tree?: TreeId };
export type Friend = { slug: string; name: string; tree: TreeId };
const MINE = "destello:mine";
const FRIENDS = "destello:friends";

type Kept = { slug: string; name: string } & Record<string, unknown>;
function read(place: string): Kept[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(place) ?? "[]");
    return Array.isArray(v) ? v.filter((t): t is Kept => typeof t?.slug === "string" && typeof t.name === "string") : [];
  } catch {
    return [];
  }
}
function put(place: string, list: { slug: string }[]) {
  try {
    localStorage.setItem(place, JSON.stringify(list.slice(0, 12)));
  } catch {
    // Not kept: the key, or the link, still opens it.
  }
}
const kind = (id: unknown) => TREE_IDS.find((t) => t === id);

const all = () =>
  read(MINE)
    .filter((t): t is Kept & { key: string } => typeof t.key === "string")
    .map(({ slug, name, key, seen, tree }): Mine => ({ slug, name, key, seen: Array.isArray(seen) ? seen : [], tree: kind(tree) }));

export const mine = {
  last: () => all()[0] ?? null,
  of: (slug: string) => all().find((t) => t.slug === slug) ?? null,
  keep(t: Mine) {
    put(MINE, [t, ...all().filter((x) => x.slug !== t.slug)]);
  },
  saw(slug: string, seen: string[]) {
    put(
      MINE,
      all().map((t) => (t.slug === slug ? { ...t, seen } : t)),
    );
  },
};

export const friends = {
  /** Where one can go from here: the trees of others, the last one first, and one's own besides the one in use. */
  all(): Friend[] {
    const own = all();
    return [...read(FRIENDS).filter((t) => !own.some((m) => m.slug === t.slug)), ...own.slice(1)].map((t) => ({
      slug: t.slug,
      name: t.name,
      tree: kind(t.tree) ?? "pino",
    }));
  },
  met(f: Friend) {
    put(FRIENDS, [f, ...read(FRIENDS).filter((t) => t.slug !== f.slug)]);
  },
  forget(slug: string) {
    put(
      FRIENDS,
      read(FRIENDS).filter((t) => t.slug !== slug),
    );
  },
};
