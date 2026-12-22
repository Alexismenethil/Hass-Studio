import { AROUND_IDS, FRIEND_IDS, HAT_IDS, TOP_IDS, type AroundId, type FriendId, type HatId, type TopId } from "./ids";
import { BALLS_IDS, LIGHTS_IDS, SKY_IDS, TREE_IDS, type BallsId, type LightsId, type SkyId, type TreeId } from "./palettes";

/*
 * What makes one tree unlike any other. It is kept with the tree as it is
 * written here; whatever is not understood falls back to how a tree comes.
 */
export type AirId = "nieve" | "nevada" | "luciernagas" | "linternas" | "calma";
export const AIR_IDS: AirId[] = ["nieve", "nevada", "luciernagas", "linternas", "calma"];

export type Look = {
  sky: SkyId;
  tree: TreeId;
  /** How much snow lies on it: none, some, a lot. */
  snow: 0 | 1 | 2;
  lights: LightsId;
  top: TopId;
  balls: BallsId;
  friends: FriendId[];
  around: AroundId[];
  air: AirId;
  hat: HatId;
};

export const PLAIN: Look = {
  sky: "ocaso",
  tree: "pino",
  snow: 1,
  lights: "mixtas",
  top: "destello",
  balls: "ninguna",
  friends: ["oso"],
  around: ["regalos"],
  air: "nieve",
  hat: "gorro",
};

const one = <T>(v: unknown, of: readonly T[], or: T): T => (of.includes(v as T) ? (v as T) : or);
const some = <T>(v: unknown, of: readonly T[], or: T[], most: number): T[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is T => of.includes(x as T)))].slice(0, most) : or;

/** Makes a look out of anything: what comes from outside is never trusted. */
export function readLook(from: unknown): Look {
  const v = (from && typeof from === "object" ? from : {}) as Record<string, unknown>;
  return {
    sky: one(v.sky, SKY_IDS, PLAIN.sky),
    tree: one(v.tree, TREE_IDS, PLAIN.tree),
    snow: one(v.snow, [0, 1, 2] as const, PLAIN.snow),
    lights: one(v.lights, LIGHTS_IDS, PLAIN.lights),
    top: one(v.top, TOP_IDS, PLAIN.top),
    balls: one(v.balls, BALLS_IDS, PLAIN.balls),
    friends: some(v.friends, FRIEND_IDS, PLAIN.friends, 3),
    around: some(v.around, AROUND_IDS, PLAIN.around, AROUND_IDS.length),
    air: one(v.air, AIR_IDS, PLAIN.air),
    hat: one(v.hat, HAT_IDS, PLAIN.hat),
  };
}

const pick = <T>(of: readonly T[]) => of[Math.floor(Math.random() * of.length)];
/** A tree nobody has thought of yet. */
export function surprise(): Look {
  const friends = [...FRIEND_IDS].sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 3));
  const around = AROUND_IDS.filter(() => Math.random() < 0.5);
  return {
    sky: pick(SKY_IDS),
    tree: pick(TREE_IDS),
    snow: pick([0, 1, 1, 2] as const),
    lights: pick(LIGHTS_IDS),
    top: pick(TOP_IDS),
    balls: pick(BALLS_IDS),
    friends,
    around: around.length ? around : ["regalos"],
    air: pick(AIR_IDS.slice(0, 4)),
    hat: pick(HAT_IDS.slice(0, 4)),
  };
}
