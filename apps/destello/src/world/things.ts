import type { TopId } from "./ids";
import type { Lump, Mass, V3 } from "./clay";

/*
 * What stands round the tree: a little train that goes round and round it,
 * a heap of presents, paper lanterns on the snow, a sled. And what may stand
 * on its top.
 */
const c = (h: string): V3 => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as V3;
const GOLD = c("#ffcf6b");
const RED = c("#ee3358");
const GREEN = c("#1f9d76");
const BLUE = c("#4a7dff");
const LILAC = c("#9a70ff");
const CREAM = c("#fff3e2");
const INK = c("#2b2350");
const PINK = c("#ff6fae");
const WHITE = c("#fffaff");

/** Four wheels, or six, in gold and ink. */
const wheels = (at: number[], r = 0.05): Mass[] =>
  at.flatMap((z): Mass[] => [
    { color: INK, gloss: 0.5, fine: 14, lumps: [{ k: "rod", at: [0.082, r, z], to: [0.092, r, z], r, both: true }] },
    { color: GOLD, gloss: 0.9, fine: 9, lumps: [{ at: [0.118, r, z], r: [0.026, r * 0.52, r * 0.52], both: true }] },
  ]);
const present = (x: number, y: number, z: number, s: number, color: V3, ribbon: V3, turn = 0): Mass[] => [
  { color, gloss: 0.45, fine: 14, lumps: [{ k: "box", at: [x, y + s, z], r: [s, s, s], round: s * 0.14, turn: [0, turn, 0] }] },
  {
    color: ribbon,
    gloss: 0.7,
    fine: 18,
    melt: 0.004,
    lumps: [
      { k: "box", at: [x, y + s, z], r: [s * 0.2, s * 1.045, s * 1.045], round: 0.004, turn: [0, turn, 0] },
      { k: "box", at: [x, y + s, z], r: [s * 1.045, s * 1.045, s * 0.2], round: 0.004, turn: [0, turn, 0] },
    ],
  },
  {
    color: ribbon,
    gloss: 0.7,
    fine: 14,
    melt: 0.01,
    lumps: [
      { at: [x + s * 0.36 * Math.cos(turn), y + s * 2.2, z - s * 0.36 * Math.sin(turn)], r: [s * 0.36, s * 0.2, s * 0.17], turn: [0, turn, 0.42] },
      { at: [x - s * 0.36 * Math.cos(turn), y + s * 2.2, z + s * 0.36 * Math.sin(turn)], r: [s * 0.36, s * 0.2, s * 0.17], turn: [0, turn, -0.42] },
      { at: [x, y + s * 2.12, z], r: s * 0.17 },
    ],
  },
];

/** The engine; it runs towards +z. */
export const ENGINE: Mass[] = [
  ...wheels([-0.12, 0, 0.12]),
  { color: INK, gloss: 0.4, fine: 24, lumps: [{ k: "box", at: [0, 0.075, 0.01], r: [0.08, 0.024, 0.21], round: 0.012 }] },
  { color: RED, gloss: 0.7, melt: 0.01, fine: 24, lumps: [{ k: "rod", at: [0, 0.175, -0.02], to: [0, 0.175, 0.15], r: 0.082 }] },
  { color: GOLD, gloss: 0.95, fine: 20, lumps: [{ k: "ring", at: [0, 0.175, 0.1], r: [0.08, 1, 0.08], r2: 0.0125, turn: [Math.PI / 2, 0, 0] }] },
  { color: GOLD, gloss: 0.95, fine: 20, lumps: [{ k: "ring", at: [0, 0.175, 0.02], r: [0.08, 1, 0.08], r2: 0.0125, turn: [Math.PI / 2, 0, 0] }] },
  { color: CREAM, gloss: 0.8, glow: 0.85, fine: 12, lumps: [{ at: [0, 0.185, 0.232], r: [0.036, 0.036, 0.018] }] },
  { color: GOLD, gloss: 0.95, fine: 16, lumps: [{ k: "ring", at: [0, 0.185, 0.226], r: [0.038, 1, 0.038], r2: 0.0105, turn: [Math.PI / 2, 0, 0] }] },
  { color: INK, gloss: 0.5, melt: 0.012, fine: 20, lumps: [{ k: "rod", at: [0, 0.25, 0.12], to: [0, 0.325, 0.12], r: 0.026, r2: 0.038 }] },
  { color: GOLD, gloss: 0.95, fine: 14, lumps: [{ k: "ring", at: [0, 0.345, 0.12], r: [0.036, 1, 0.036], r2: 0.0125 }] },
  { color: GOLD, gloss: 0.95, fine: 10, lumps: [{ at: [0, 0.262, 0.03], r: [0.026, 0.032, 0.026] }] },
  // The cab, its roof and its windows.
  { color: GREEN, gloss: 0.6, fine: 22, lumps: [{ k: "box", at: [0, 0.2, -0.125], r: [0.092, 0.115, 0.075], round: 0.016 }] },
  { color: CREAM, glow: 1, fine: 16, lumps: [{ k: "box", at: [0, 0.236, -0.125], r: [0.0965, 0.036, 0.04], round: 0.01 }] },
  { color: RED, gloss: 0.6, fine: 22, lumps: [{ at: [0, 0.32, -0.125], r: [0.122, 0.034, 0.108] }] },
  { color: WHITE, fine: 18, lumps: [{ at: [0, 0.342, -0.125], r: [0.1, 0.024, 0.088] }] },
  // The guard at its front.
  {
    color: GOLD,
    gloss: 0.9,
    fine: 16,
    melt: 0.012,
    lumps: [
      { k: "rod", at: [0.074, 0.04, 0.215], to: [0, 0.045, 0.27], r: 0.017 },
      { k: "rod", at: [-0.074, 0.04, 0.215], to: [0, 0.045, 0.27], r: 0.017 },
    ],
  },
];
const wagon = (color: V3): Mass[] => [
  ...wheels([-0.085, 0.085], 0.045),
  {
    color,
    gloss: 0.6,
    melt: 0.01,
    fine: 24,
    lumps: [
      { k: "box", at: [0, 0.135, 0], r: [0.092, 0.062, 0.15], round: 0.02 },
      { k: "box", at: [0, 0.19, 0], r: [0.076, 0.062, 0.133], round: 0.01, cut: true },
    ],
  },
  { color: GOLD, gloss: 0.9, fine: 26, lumps: [{ k: "box", at: [0, 0.105, 0], r: [0.0965, 0.009, 0.1545], round: 0.004 }] },
];
export const WAGONS: Mass[][] = [
  [...wagon(BLUE), ...present(0, 0.15, -0.062, 0.05, PINK, WHITE, 0.25), ...present(-0.006, 0.15, 0.062, 0.04, GOLD, RED, -0.3)],
  [
    ...wagon(LILAC),
    ...present(0.004, 0.15, 0.05, 0.053, GREEN, GOLD, 0.2),
    { color: RED, gloss: 0.9, fine: 14, lumps: [{ at: [0, 0.2, -0.07], r: 0.052 }] },
    { color: GOLD, gloss: 0.9, fine: 9, lumps: [{ at: [0, 0.255, -0.07], r: 0.014 }] },
  ],
  // The last one carries a tree of its own.
  [
    ...wagon(RED),
    {
      color: GREEN,
      gloss: 0.2,
      melt: 0.015,
      fine: 26,
      lumps: [
        { k: "cone", at: [0, 0.21, 0], to: [0, 0.3, 0], r: 0.085, r2: 0.012 },
        { k: "cone", at: [0, 0.285, 0], to: [0, 0.365, 0], r: 0.064, r2: 0.01 },
        { k: "cone", at: [0, 0.35, 0], to: [0, 0.415, 0], r: 0.044, r2: 0.006 },
      ],
    },
    { color: GOLD, gloss: 0.9, glow: 0.7, fine: 10, lumps: [{ at: [0, 0.435, 0], r: 0.022 }] },
  ],
];

export const PRESENTS: Mass[] = [
  ...present(-0.42, 0, 0.62, 0.115, RED, GOLD, 0.35),
  ...present(-0.16, 0, 0.78, 0.085, LILAC, WHITE, -0.4),
  ...present(0.36, 0, 0.66, 0.125, GREEN, WHITE, -0.25),
  ...present(0.12, 0, 0.7, 0.07, GOLD, RED, 0.5),
  ...present(-0.4, 0.235, 0.61, 0.07, BLUE, WHITE, -0.2),
  ...present(0.62, 0, 0.48, 0.08, PINK, GOLD, 0.3),
];

export const SLED: Mass[] = [
  {
    color: GOLD,
    gloss: 0.9,
    fine: 34,
    melt: 0.012,
    lumps: [
      { k: "rod", at: [0.13, 0.02, -0.26], to: [0.13, 0.02, 0.22], r: 0.0165, both: true },
      { k: "rod", at: [0.13, 0.02, 0.22], to: [0.13, 0.065, 0.31], r: 0.0165, both: true },
      { k: "rod", at: [0.13, 0.065, 0.31], to: [0.13, 0.14, 0.315], r: 0.0165, both: true },
      { k: "rod", at: [0.13, 0.14, 0.315], to: [0.13, 0.165, 0.265], r: 0.0165, both: true },
    ],
  },
  {
    color: GOLD,
    gloss: 0.9,
    fine: 20,
    lumps: [
      { k: "rod", at: [0.13, 0.02, 0.12], to: [0.11, 0.11, 0.1], r: 0.0125, both: true },
      { k: "rod", at: [0.13, 0.02, -0.17], to: [0.11, 0.11, -0.16], r: 0.0125, both: true },
    ],
  },
  {
    color: RED,
    gloss: 0.6,
    melt: 0.03,
    fine: 30,
    lumps: [
      { k: "box", at: [0, 0.125, -0.02], r: [0.15, 0.022, 0.235], round: 0.018 },
      { k: "box", at: [0, 0.2, -0.235], r: [0.145, 0.1, 0.022], round: 0.018, turn: [0.18, 0, 0] },
    ],
  },
  ...present(0.02, 0.145, 0.02, 0.09, BLUE, WHITE, 0.2),
  ...present(-0.03, 0.145, -0.14, 0.068, GREEN, GOLD, -0.3),
];

/** Four logs, leaning on each other, in a ring of stones. */
export const FIREWOOD: Mass[] = [
  ...[0, 1, 2, 3].flatMap((i): Mass[] => {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const at: V3 = [Math.sin(a) * 0.17, 0.035, Math.cos(a) * 0.17];
    const to: V3 = [-Math.sin(a) * 0.035, 0.155, -Math.cos(a) * 0.035];
    return [
      { color: c("#8a5470"), gloss: 0.1, fine: 12, lumps: [{ k: "rod", at, to, r: 0.036, r2: 0.03 }] },
      { color: c("#ffd9b0"), gloss: 0.1, fine: 9, lumps: [{ at: [at[0] * 1.13, at[1] - 0.004, at[2] * 1.13], r: 0.028 }] },
    ];
  }),
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i): Mass => {
    const a = (i / 9) * Math.PI * 2;
    const r = 0.036 + 0.009 * Math.sin(i * 2.7);
    return {
      color: i % 3 ? c("#a9a2dc") : c("#c4bdf0"),
      gloss: 0.15,
      fine: 9,
      lumps: [{ at: [Math.sin(a) * 0.235, 0.022, Math.cos(a) * 0.235], r: [r * 1.2, r, r], turn: [0, -a, 0] }],
    };
  }),
];

/** A paper bag with a candle in it, for the snow. */
export const LANTERN: Mass[] = [
  { color: c("#ffe2ae"), glow: 0.86, fine: 16, melt: 0.01, lumps: [{ k: "box", at: [0, 0.085, 0], r: [0.052, 0.085, 0.042], round: 0.012 }] },
  {
    color: c("#fff6dc"),
    glow: 1,
    fine: 12,
    melt: 0.03,
    lumps: [0, 1, 2, 3].map((i): Lump => ({
      k: "rod",
      at: [0, 0.095, 0.03],
      to: [Math.sin((i * Math.PI) / 2) * 0.03, 0.095 + Math.cos((i * Math.PI) / 2) * 0.034, 0.036],
      r: 0.0135,
      r2: 0.004,
    })),
  },
];

/** What a tree may wear on its top besides the studio's star; they glow as it does. */
const ROSE = c("#ff5c8f");
export const TOPS: Record<Exclude<TopId, "destello">, Mass[]> = {
  estrella: [
    {
      color: c("#ffc94d"),
      gloss: 0.9,
      glow: 0.3,
      melt: 0.05,
      fine: 40,
      lumps: Array.from({ length: 5 }, (_, i): Lump => {
        const a = (i / 5) * Math.PI * 2;
        return { k: "rod", at: [0, 0, 0], to: [Math.sin(a) * 0.225, Math.cos(a) * 0.225, 0], r: 0.095, r2: 0.014 };
      }),
    },
  ],
  corazon: [
    {
      color: ROSE,
      gloss: 1,
      glow: 0.18,
      melt: 0.07,
      fine: 38,
      lumps: [
        { at: [0.1, 0.055, 0], r: [0.128, 0.122, 0.1], turn: [0, 0, -0.5], both: true },
        { k: "rod", at: [0.078, 0.0, 0], to: [0.007, -0.205, 0], r: 0.11, r2: 0.02, both: true },
        { at: [0, -0.035, 0], r: [0.095, 0.12, 0.1] },
      ],
    },
  ],
  luna: [
    {
      color: c("#ffe08a"),
      gloss: 0.8,
      glow: 0.35,
      melt: 0.015,
      fine: 44,
      lumps: [
        { at: [0, 0, 0], r: [0.225, 0.225, 0.09] },
        { at: [0.105, 0.05, 0], r: [0.186, 0.186, 0.3], cut: true },
      ],
    },
    {
      color: WHITE,
      gloss: 1,
      glow: 1,
      fine: 18,
      melt: 0.03,
      lumps: [0, 1, 2, 3].map((i): Lump => ({
        k: "rod",
        at: [0.115, 0.045, 0],
        to: [0.115 + Math.sin((i * Math.PI) / 2) * 0.075, 0.045 + Math.cos((i * Math.PI) / 2) * 0.085, 0],
        r: 0.024,
        r2: 0.005,
      })),
    },
  ],
  copo: [
    {
      color: c("#d9f1ff"),
      gloss: 1,
      glow: 0.35,
      melt: 0.015,
      fine: 48,
      lumps: Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2).flatMap((a): Lump[] => {
        const at = (r: number): V3 => [Math.sin(a) * r, Math.cos(a) * r, 0];
        const side = (r: number, s: number, l: number): Lump => ({
          k: "rod",
          at: at(r),
          to: [at(r)[0] + Math.sin(a + s) * l, at(r)[1] + Math.cos(a + s) * l, 0],
          r: 0.0165,
        });
        return [
          { k: "rod", at: [0, 0, 0], to: at(0.25), r: 0.021 },
          side(0.11, 0.9, 0.075),
          side(0.11, -0.9, 0.075),
          side(0.175, 0.9, 0.055),
          side(0.175, -0.9, 0.055),
        ];
      }),
    },
  ],
  lazo: [
    // A satin bow: two loops, their inside, two tails and the knot.
    {
      color: RED,
      gloss: 0.75,
      glow: 0.06,
      fine: 34,
      lumps: [{ k: "ring", at: [0.15, 0.045, 0], r: [0.125, 3.2, 0.078], r2: 0.021, turn: [Math.PI / 2, 0, 0.42], both: true }],
    },
    { color: c("#b4143f"), gloss: 0.4, fine: 14, lumps: [{ at: [0.15, 0.045, -0.01], r: [0.115, 0.07, 0.022], turn: [0, 0, 0.42], both: true }] },
    {
      color: RED,
      gloss: 0.75,
      glow: 0.06,
      fine: 22,
      melt: 0.02,
      lumps: [
        { k: "box", at: [0.062, -0.085, 0.012], r: [0.034, 0.1, 0.022], round: 0.016, turn: [0, 0, 0.5], both: true },
        { k: "box", at: [0.128, -0.19, 0.012], r: [0.043, 0.06, 0.022], round: 0.014, turn: [0, 0, 0.72], both: true },
      ],
    },
    { color: RED, gloss: 0.8, glow: 0.08, fine: 14, lumps: [{ at: [0, 0.01, 0.014], r: [0.05, 0.062, 0.05] }] },
  ],
};
