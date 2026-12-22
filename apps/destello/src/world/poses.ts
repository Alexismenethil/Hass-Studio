import type { Hands, Mood } from "./hassi";

/*
 * For a photo everybody looks straight at it with their best face. Each pose is
 * one of the whole company. They come out as cards off a shuffled pack, never
 * two of a kind in a row, so that no photo is like the one before.
 */
export type Arms = "down" | "up" | "wave" | "cheeks" | "wide";
/** A friend: how much each eye smiles, its arms, the tilt of its head, and how high it has jumped. */
export type Stance = { eyes: [left: number, right: number]; arms: Arms; tilt?: number; lift?: number };
export type Pose = {
  mood: Mood;
  hands: Hands;
  tilt?: number;
  lift?: number;
  /** What floats over Hassi. */
  over?: "heart" | "star" | "note";
  friends: [Stance, Stance, Stance];
};
type Spot = [x: number, z: number];
export type Shot = { pose: Pose; hassi: Spot; friends: [Spot, Spot, Spot] };

const JOY: Stance["eyes"] = [1, 1];
const OPEN: Stance["eyes"] = [0, 0];
const WINK: Stance["eyes"] = [0, 1];
const WINK2: Stance["eyes"] = [1, 0];
const s = (eyes: Stance["eyes"], arms: Arms, tilt = 0, lift = 0): Stance => ({ eyes, arms, tilt, lift });

export const POSES: Pose[][] = [
  // Smiles
  [
    { mood: "glee", hands: "wave", tilt: 0.06, friends: [s(JOY, "wave", 0.1), s(OPEN, "up", -0.06), s(JOY, "wave", -0.1)] },
    { mood: "glee", hands: "cheer", lift: 0.2, over: "star", friends: [s(JOY, "up", 0.05, 0.13), s(JOY, "up", -0.08, 0.24), s(JOY, "up", 0.08, 0.17)] },
    { mood: "happy", hands: "cheeks", tilt: 0.11, friends: [s(JOY, "cheeks", -0.14), s(OPEN, "cheeks", 0.14), s(JOY, "cheeks", 0.14)] },
    { mood: "glee", hands: "wide", tilt: -0.07, friends: [s(JOY, "wide", -0.16), s(JOY, "wide", -0.1), s(OPEN, "wide", 0.16)] },
  ],
  // Winks
  [
    { mood: "wink", hands: "salute", tilt: 0.05, friends: [s(WINK2, "wave", 0.12), s(JOY, "down", -0.12), s(WINK, "wave", -0.12)] },
    { mood: "kiss", hands: "kiss", tilt: -0.1, over: "heart", friends: [s(JOY, "cheeks", -0.12), s(WINK, "down", 0.14), s(OPEN, "cheeks", 0.12)] },
    { mood: "cheeky", hands: "cheer", tilt: 0.06, friends: [s(WINK, "up", 0.1), s(JOY, "wave", 0.12), s(WINK2, "up", -0.1)] },
  ],
  // Eyes full of something
  [
    { mood: "love", hands: "heart", tilt: 0.05, over: "heart", friends: [s(JOY, "cheeks", -0.16), s(JOY, "wide", -0.12), s(JOY, "cheeks", 0.16)] },
    { mood: "spark", hands: "wide", over: "star", friends: [s(OPEN, "up", 0.08), s(JOY, "up", -0.1), s(OPEN, "up", -0.08)] },
    { mood: "hum", hands: "wave", tilt: -0.12, over: "note", friends: [s(JOY, "up", -0.16), s(JOY, "wide", 0.16), s(JOY, "up", -0.16)] },
  ],
  // And the rest of it
  [
    { mood: "poke", hands: "cheeks", lift: 0.1, friends: [s(JOY, "up", 0.16), s(JOY, "cheeks", -0.16, 0.1), s(JOY, "up", -0.16)] },
    { mood: "bashful", hands: "shy", tilt: 0.05, friends: [s(OPEN, "cheeks", 0.14), s(JOY, "down", 0.12), s(OPEN, "cheeks", -0.14)] },
    { mood: "tender", hands: "heart", tilt: 0.12, friends: [s(OPEN, "wave", -0.12), s(OPEN, "down", 0.16), s(JOY, "wave", 0.12)] },
  ],
];

/** Where they stand: where they live, the other way round, or close together. */
const PLACES: (Omit<Shot, "pose"> & { close?: boolean })[] = [
  {
    hassi: [0.72, 1.72],
    friends: [
      [-0.54, 1.8],
      [-1.13, 1.46],
      [1.38, 1.34],
    ],
  },
  {
    hassi: [0.31, 1.98],
    friends: [
      [-0.3, 2],
      [-0.9, 1.82],
      [0.95, 1.8],
    ],
    close: true,
  },
  {
    hassi: [-0.72, 1.72],
    friends: [
      [0.54, 1.8],
      [1.13, 1.46],
      [-1.38, 1.34],
    ],
  },
];

const mixed = <T>(list: readonly T[]) =>
  list
    .map((x) => [Math.random(), x] as const)
    .sort((a, b) => a[0] - b[0])
    .map(([, x]) => x);

const packs: Pose[][] = POSES.map(() => []);
let kinds: number[] = [];
let kind = -1;
let place = Math.floor(Math.random() * PLACES.length);

/** The next photo. With a fire in front of the tree, nobody stands on it. */
export function nextShot(fire = false): Shot {
  if (!kinds.length) {
    kinds = mixed(POSES.map((_, i) => i));
    if (kinds[0] === kind) kinds.push(kinds.shift()!);
  }
  kind = kinds.shift()!;
  if (!packs[kind].length) packs[kind] = mixed(POSES[kind]);
  const free = PLACES.filter((p) => !fire || !p.close);
  place = (place + 1) % free.length;
  return { pose: packs[kind].pop()!, hassi: free[place].hassi, friends: free[place].friends };
}
