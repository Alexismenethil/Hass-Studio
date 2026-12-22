import { clamp, mix, seeded, smooth } from "./kit";

/*
 * How a fir grows, worked out once from a few numbers: where each bough
 * leaves the trunk and the curve it takes. Nothing in here draws. The tree in
 * the middle and those of the wood round the lake come out of the same rules.
 */
export type P3 = [x: number, y: number, z: number];

export type Bough = {
  /** Its number, for the ones that can dip under a weight. */
  id: number;
  around: number;
  y: number;
  long: number;
  lift: number;
  droop: number;
  curl: number;
  tier: number;
  main: boolean;
};

export type Shape = {
  seed: number;
  tiers: number;
  foot: number;
  top: number;
  /** How far the lowest boughs reach. */
  reach: number;
  /** Boughs in the lowest and in the highest ring. */
  low: number;
  high: number;
  /** How much they hang. */
  droop: number;
  /** How unlike each other they are. */
  ragged: number;
};

export type Plan = { shape: Shape; boughs: Bough[]; main: number };

export function grow(shape: Shape): Plan {
  const { seed, tiers, foot, top, reach, ragged } = shape;
  const r = seeded(seed);
  const wide = (tier: number) => reach * Math.pow(1 - tier / (tiers - 0.1), 0.92) + 0.09;
  const level = (tier: number) => foot + (top - 0.56 - foot) * Math.pow(tier / (tiers - 1), 0.92);
  const boughs: Bough[] = [];
  let main = 0;
  for (let tier = 0; tier < tiers; tier++) {
    const n = Math.round(mix(shape.low, shape.high, tier / (tiers - 1)));
    const turn = tier * 2.399 + 0.3;
    for (let k = 0; k < n; k++) {
      const long = wide(tier) * (1 - ragged + r() * ragged * 2);
      boughs.push({
        id: main++,
        around: turn + ((k + (r() - 0.5) * (0.12 + ragged * 2)) / n) * Math.PI * 2,
        y: level(tier) + (r() - 0.5) * (0.02 + ragged * 0.5),
        long,
        lift: 0.1 + 0.1 * (tier / tiers),
        droop: shape.droop * long + 0.05,
        curl: 0.27 * long,
        tier,
        main: true,
      });
    }
  }
  // Shorter ones in between and a little above, to close the gaps.
  for (let tier = 0; tier < tiers; tier++) {
    const all = boughs.filter((b) => b.main && b.tier === tier);
    const gap = tier < tiers - 1 ? level(tier + 1) - level(tier) : 0.24;
    all.forEach((b, k) => {
      const next = all[(k + 1) % all.length];
      const step = k + 1 === all.length ? Math.PI * 2 : 0;
      boughs.push({
        id: b.id,
        around: (b.around + next.around + step) / 2 + (r() - 0.5) * 0.1,
        y: b.y + gap * 0.46,
        long: b.long * (0.8 + r() * 0.07),
        lift: 0.09,
        droop: shape.droop * 0.88 * b.long,
        curl: 0.2 * b.long,
        tier,
        main: false,
      });
    });
  }
  return { shape, boughs, main };
}

/** A point along a bough: 0 at the trunk, 1 at its tip. */
export function along(b: Bough, s: number): P3 {
  const out = 0.045 + b.long * s;
  const up = b.y + b.lift * s - b.droop * s * s + b.curl * s * s * s * s;
  return [Math.sin(b.around) * out, up, Math.cos(b.around) * out];
}

/** The tree of the place. */
export const PLAN = grow({ seed: 2026, tiers: 9, foot: 0.6, top: 3.72, reach: 1.24, low: 13, high: 5, droop: 0.5, ragged: 0.06 });
export const { foot: FOOT, top: TOP, tiers: TIERS } = PLAN.shape;
export const BOUGHS = PLAN.boughs;
/** How many boughs can dip (the main ones). */
export const MAIN = PLAN.main;

/** How far out the boughs reach at a height, near enough. */
function reach(y: number) {
  let best = 0.05;
  for (const b of BOUGHS) {
    if (!b.main) continue;
    for (const s of [0.55, 0.7, 0.85, 1]) {
      const p = along(b, s);
      const out = Math.hypot(p[0], p[2]);
      const k = 1 - Math.abs(p[1] - y) / 0.17;
      if (k > 0) best = Math.max(best, out * smooth(0, 0.5, k) + 0.05 * (1 - smooth(0, 0.5, k)));
    }
  }
  return best;
}

export type Lamp = { at: P3; phase: number; hue: number; height: number };

/** The garland: it winds down from the star, sagging a little between one bough and the next. */
export const LAMPS: Lamp[] = (() => {
  const q = seeded(9);
  const list: Lamp[] = [];
  const turns = 7.5;
  const from = TOP - 0.3;
  const to = FOOT - 0.22;
  const table = Array.from({ length: 81 }, (_, i) => reach(mix(to, from, i / 80)));
  // A running average: the wire does not dive into every gap.
  const env = (y: number) => {
    const x = clamp((y - to) / (from - to)) * 80;
    let sum = 0;
    let n = 0;
    for (let k = -5; k <= 5; k++) {
      const i = Math.round(x + k);
      if (i < 0 || i > 80) continue;
      sum += table[i];
      n++;
    }
    return sum / n;
  };
  let a = 0;
  while (a < turns * Math.PI * 2) {
    const k = a / (turns * Math.PI * 2);
    const y = mix(from, to, Math.pow(k, 0.86));
    const sag = Math.pow(Math.abs(Math.sin(a * 3.5)), 2) * 0.055;
    const out = env(y) * 0.985 + 0.015;
    list.push({ at: [Math.sin(a) * out, y - sag, Math.cos(a) * out], phase: q(), hue: q(), height: clamp((y - FOOT) / (TOP - FOOT)) });
    a += Math.min(0.5, 0.118 / Math.max(out, 0.12));
  }
  return list;
})();

export type Seat = { at: P3; bough: number; around: number; size: number };

/**
 * Where gifts hang, in the order they are taken: the first ones face whoever
 * comes to the tree and lie well apart from each other; each new one goes to
 * the place furthest from those already there.
 */
export const SEATS: Seat[] = (() => {
  const spots: (Seat & { front: number })[] = [];
  for (const b of BOUGHS) {
    if (b.tier > TIERS - 2) continue;
    const s = b.main ? 0.97 : 1;
    const p = along(b, s);
    // None so low that it would lie on the snow, or in the way of the train.
    if (p[1] < 0.56) continue;
    const around = Math.atan2(p[0], p[2]);
    // Those low in front come later: Hassi and its friends stand before them.
    const front = Math.cos(around) - (p[1] < 0.95 && p[2] > 0 && Math.abs(p[0]) > 0.3 ? 1.1 : 0);
    const size = mix(1, 0.62, b.tier / (TIERS - 1)) * (b.main ? 1 : 0.86);
    // Just past the tip, so that the needles frame a gift instead of hiding it.
    const out = 1 + 0.075 / Math.max(0.3, Math.hypot(p[0], p[2]));
    spots.push({ at: [p[0] * out, p[1] - 0.005, p[2] * out], bough: b.id, around, size, front });
  }
  const taken: typeof spots = [];
  const left = new Set(spots);
  while (left.size) {
    let best: (typeof spots)[number] | null = null;
    let score = -1e9;
    for (const s of left) {
      let near = 9;
      for (const t of taken) near = Math.min(near, Math.hypot(s.at[0] - t.at[0], (s.at[1] - t.at[1]) * 1.15, s.at[2] - t.at[2]));
      // The front fills first, then the sides, then the back.
      const lean = taken.length < 26 ? 1.5 : 0.35;
      const v = Math.min(near, 1.4) + s.front * lean * 0.6 - (taken.length < 5 ? Math.abs(s.at[1] - 1.7) * 0.25 : 0);
      if (v > score) {
        score = v;
        best = s;
      }
    }
    left.delete(best!);
    taken.push(best!);
  }
  return taken.map(({ at, bough, around, size }) => ({ at, bough, around, size }));
})();
