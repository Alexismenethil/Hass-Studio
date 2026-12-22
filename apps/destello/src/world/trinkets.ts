import type { ShapeId } from "./ids";
import type { Lump, Mass, V3 } from "./clay";

/*
 * What hangs from the tree. Each gift a friend leaves is one of these, in the
 * colour they chose: a mass whose colour is TINT takes it. They hang from the
 * origin, about one unit tall, and face +z.
 */

/** Stands for the chosen colour; TINT2 for a paler one of the same. */
export const TINT: V3 = [-1, 0, 0];
export const TINT2: V3 = [-1, 1, 0];

const c = (h: string): V3 => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as V3;
const GOLD = c("#ffd27a");
const WHITE = c("#fffaff");
const INK = c("#241a3d");

/** The cap and the loop it hangs by. */
const cap = (y: number, r = 0.1): Mass[] => [
  { color: GOLD, gloss: 0.9, fine: 14, melt: 0.02, lumps: [{ k: "rod", at: [0, y, 0], to: [0, y + 0.045, 0], r }] },
  { color: GOLD, gloss: 0.9, fine: 16, lumps: [{ k: "ring", at: [0, y + 0.15, 0], r: [0.055, 1, 0.055], r2: 0.016, turn: [Math.PI / 2, 0, 0] }] },
];

/** Rods laid like the sticks of a star. */
const spokes = (n: number, from: number, to: number, r: number, at: V3, start = 0): Lump[] =>
  Array.from({ length: n }, (_, i) => {
    const a = start + (i / n) * Math.PI * 2;
    return {
      k: "rod",
      at: [at[0] + Math.sin(a) * from, at[1] + Math.cos(a) * from, at[2]],
      to: [at[0] + Math.sin(a) * to, at[1] + Math.cos(a) * to, at[2]],
      r,
    };
  });

export const TRINKETS: Record<ShapeId, Mass[]> = {
  // Only what holds a snapshot: a peg in the chosen colour. Its paper and its picture are cut in film.ts.
  foto: [
    {
      color: TINT,
      gloss: 0.7,
      fine: 40,
      melt: 0.004,
      lumps: [
        { k: "box", at: [0, -0.165, 0.052], r: [0.058, 0.125, 0.026], round: 0.024 },
        { k: "box", at: [0, -0.165, -0.052], r: [0.058, 0.125, 0.026], round: 0.024 },
      ],
    },
    { color: GOLD, gloss: 0.9, fine: 24, lumps: [{ k: "box", at: [0, -0.15, 0], r: [0.066, 0.017, 0.086], round: 0.015 }] },
    { color: GOLD, gloss: 0.9, fine: 14, lumps: [{ k: "ring", at: [0, -0.005, 0], r: [0.055, 1, 0.055], r2: 0.016, turn: [Math.PI / 2, 0, 0] }] },
  ],
  esfera: [
    { color: TINT, gloss: 1, fine: 24, lumps: [{ at: [0, -0.48, 0], r: 0.4 }] },
    { color: TINT2, gloss: 0.8, fine: 40, lumps: [{ k: "ring", at: [0, -0.48, 0], r: [0.376, 1, 0.376], r2: 0.052 }] },
    ...[0, 1, 2, 3, 4, 5].map((i): Mass => {
      const a = (i / 6) * Math.PI * 2;
      return { color: WHITE, gloss: 1, glow: 0.25, fine: 8, lumps: [{ at: [Math.sin(a) * 0.36, -0.3, Math.cos(a) * 0.36], r: 0.03 }] };
    }),
    ...cap(-0.09),
  ],
  corazon: [
    {
      color: TINT,
      gloss: 1,
      melt: 0.1,
      fine: 30,
      lumps: [
        { at: [0.165, -0.37, 0], r: [0.215, 0.205, 0.175], turn: [0, 0, -0.5], both: true },
        { k: "rod", at: [0.13, -0.46, 0], to: [0.012, -0.8, 0], r: 0.185, r2: 0.035, both: true },
        { at: [0, -0.52, 0], r: [0.16, 0.2, 0.17] },
      ],
    },
    ...cap(-0.215, 0.07),
  ],
  estrella: [
    {
      color: TINT,
      gloss: 0.95,
      melt: 0.09,
      fine: 34,
      lumps: [...spokes(5, 0, 0.36, 0.165, [0, -0.5, 0]).map((l) => ({ ...l, r2: 0.06 })), { at: [0, -0.5, 0], r: [0.24, 0.24, 0.18] }],
    },
    ...cap(-0.08, 0.07),
  ],
  campana: [
    {
      color: TINT,
      gloss: 1,
      melt: 0.16,
      fine: 26,
      lumps: [
        { at: [0, -0.33, 0], r: [0.225, 0.24, 0.225] },
        { k: "rod", at: [0, -0.36, 0], to: [0, -0.56, 0], r: 0.215, r2: 0.235 },
        { k: "ring", at: [0, -0.7, 0], r: [0.24, 1, 0.24], r2: 0.075 },
        { at: [0, -0.66, 0], r: [0.24, 0.1, 0.24] },
      ],
    },
    { color: TINT2, gloss: 0.9, fine: 30, lumps: [{ k: "ring", at: [0, -0.74, 0], r: [0.315, 1, 0.315], r2: 0.045 }] },
    { color: GOLD, gloss: 1, fine: 12, lumps: [{ at: [0, -0.83, 0], r: 0.085 }] },
    // Two leaves and their berries.
    { color: c("#27a474"), gloss: 0.4, fine: 16, melt: 0.01, lumps: [{ at: [0.12, -0.1, 0.12], r: [0.13, 0.055, 0.04], turn: [0, 0.5, 0.35], both: true }] },
    { color: c("#ff4a6b"), gloss: 1, fine: 10, lumps: [{ at: [0, -0.13, 0.17], r: 0.052 }] },
    ...cap(-0.04, 0.06),
  ],
  luna: [
    {
      color: TINT,
      gloss: 0.9,
      melt: 0.03,
      soft: 0.08,
      fine: 34,
      lumps: [
        { at: [-0.03, -0.5, 0], r: [0.41, 0.41, 0.18] },
        { at: [0.17, -0.42, 0], r: [0.33, 0.33, 0.5], cut: true },
      ],
    },
    // A sleepy eye and a cheek.
    { color: INK, gloss: 0.6, fine: 14, lumps: [{ k: "rod", at: [-0.29, -0.5, 0.15], to: [-0.215, -0.52, 0.145], r: 0.014 }] },
    { color: c("#ff9db4"), fine: 9, lumps: [{ at: [-0.21, -0.6, 0.145], r: [0.045, 0.03, 0.016] }] },
    { color: WHITE, gloss: 1, glow: 0.4, fine: 12, melt: 0.05, lumps: spokes(4, 0, 0.1, 0.034, [0.2, -0.43, 0]).map((l) => ({ ...l, r2: 0.008 })) },
    { color: GOLD, gloss: 0.9, fine: 14, lumps: [{ k: "ring", at: [-0.03, -0.055, 0], r: [0.055, 1, 0.055], r2: 0.016, turn: [Math.PI / 2, 0, 0] }] },
  ],
  copo: [
    {
      color: TINT2,
      gloss: 0.9,
      melt: 0.03,
      fine: 40,
      lumps: [
        ...spokes(6, 0, 0.39, 0.04, [0, -0.5, 0]),
        ...[0, 1, 2, 3, 4, 5].flatMap((i): Lump[] => {
          const a = (i / 6) * Math.PI * 2;
          const mid: V3 = [Math.sin(a) * 0.22, -0.5 + Math.cos(a) * 0.22, 0];
          return [-1, 1].map((s) => ({
            k: "rod" as const,
            at: mid,
            to: [mid[0] + Math.sin(a + s * 0.85) * 0.15, mid[1] + Math.cos(a + s * 0.85) * 0.15, 0] as V3,
            r: 0.032,
          }));
        }),
      ],
    },
    { color: TINT, gloss: 1, fine: 14, lumps: [{ at: [0, -0.5, 0.02], r: [0.1, 0.1, 0.075] }] },
    { color: GOLD, gloss: 0.9, fine: 14, lumps: [{ k: "ring", at: [0, -0.05, 0], r: [0.055, 1, 0.055], r2: 0.016, turn: [Math.PI / 2, 0, 0] }] },
  ],
  baston: [
    // A cane in two colours, wound out of short pieces.
    ...[0, 1].map((which): Mass => ({
      color: which ? WHITE : TINT,
      gloss: 0.9,
      melt: 0.01,
      fine: 40,
      lumps: Array.from({ length: 13 }, (_, i) => i)
        .filter((i) => i % 2 === which)
        .map((i): Lump => {
          const at = (k: number): V3 => {
            // Straight up, then round the crook.
            if (k < 7.5) return [0.13, -0.95 + k * 0.085, 0];
            const a = ((k - 7.5) / 5.5) * Math.PI * 1.08;
            return [0.13 - 0.165 + Math.cos(a) * 0.165, -0.312 + Math.sin(a) * 0.165, 0];
          };
          return { k: "rod", at: at(i), to: at(i + 1), r: which ? 0.082 : 0.085 };
        }),
    })),
    {
      color: c("#27a474"),
      gloss: 0.4,
      fine: 20,
      melt: 0.02,
      lumps: [
        { at: [0.13 + 0.09, -0.42, 0.075], r: [0.1, 0.06, 0.04], turn: [0, 0, 0.35] },
        { at: [0.13 - 0.09, -0.42, 0.075], r: [0.1, 0.06, 0.04], turn: [0, 0, -0.35] },
      ],
    },
    { color: GOLD, gloss: 1, fine: 10, lumps: [{ at: [0.13, -0.425, 0.1], r: 0.045 }] },
    { color: GOLD, gloss: 0.9, fine: 14, lumps: [{ k: "ring", at: [-0.03, -0.02, 0], r: [0.055, 1, 0.055], r2: 0.016, turn: [Math.PI / 2, 0, 0] }] },
  ],
  galleta: [
    {
      color: c("#e8a56e"),
      gloss: 0.12,
      melt: 0.06,
      fine: 34,
      lumps: [
        { at: [0, -0.31, 0], r: [0.205, 0.195, 0.095] },
        { k: "rod", at: [0, -0.52, 0], to: [0, -0.68, 0], r: 0.135 },
        { k: "rod", at: [0.08, -0.52, 0], to: [0.27, -0.47, 0], r: 0.076, both: true },
        { k: "rod", at: [0.07, -0.72, 0], to: [0.14, -0.9, 0], r: 0.082, both: true },
      ],
    },
    { color: INK, gloss: 0.9, fine: 9, lumps: [{ at: [0.072, -0.29, 0.092], r: [0.024, 0.029, 0.014], both: true }] },
    { color: c("#ff8fae"), fine: 8, lumps: [{ at: [0.128, -0.345, 0.076], r: [0.034, 0.022, 0.014], both: true }] },
    {
      color: WHITE,
      gloss: 0.3,
      fine: 18,
      melt: 0.01,
      lumps: [
        { k: "rod", at: [-0.042, -0.372, 0.093], to: [0, -0.39, 0.095], r: 0.0115 },
        { k: "rod", at: [0, -0.39, 0.095], to: [0.042, -0.372, 0.093], r: 0.0115 },
      ],
    },
    { color: WHITE, gloss: 0.3, fine: 9, lumps: [{ k: "ring", at: [0.262, -0.472, 0], r: [0.071, 1, 0.071], r2: 0.0145, turn: [0, 0, 1.3], both: true }] },
    { color: WHITE, gloss: 0.3, fine: 12, lumps: [{ k: "ring", at: [0.135, -0.872, 0], r: [0.08, 1, 0.08], r2: 0.0145, turn: [0, 0, -0.35], both: true }] },
    { color: TINT, gloss: 0.9, fine: 9, lumps: [{ at: [0, -0.53, 0.132], r: 0.033 }] },
    { color: TINT, gloss: 0.9, fine: 9, lumps: [{ at: [0, -0.65, 0.132], r: 0.033 }] },
    { color: GOLD, gloss: 0.9, fine: 14, lumps: [{ k: "ring", at: [0, -0.07, 0], r: [0.055, 1, 0.055], r2: 0.016, turn: [Math.PI / 2, 0, 0] }] },
  ],
  caja: [
    { color: TINT, gloss: 0.5, fine: 24, lumps: [{ k: "box", at: [0, -0.6, 0], r: [0.31, 0.26, 0.31], round: 0.035 }] },
    { color: TINT, gloss: 0.5, fine: 26, lumps: [{ k: "box", at: [0, -0.33, 0], r: [0.345, 0.062, 0.345], round: 0.03 }] },
    { color: WHITE, gloss: 0.75, fine: 28, lumps: [{ k: "box", at: [0, -0.56, 0], r: [0.068, 0.312, 0.354], round: 0.014 }] },
    { color: WHITE, gloss: 0.75, fine: 28, lumps: [{ k: "box", at: [0, -0.56, 0], r: [0.354, 0.312, 0.068], round: 0.014 }] },
    {
      color: WHITE,
      gloss: 0.75,
      fine: 20,
      lumps: [{ k: "ring", at: [0.125, -0.175, 0], r: [0.1, 1.9, 0.062], r2: 0.031, turn: [Math.PI / 2, 0, 0.5], both: true }],
    },
    { color: WHITE, gloss: 0.75, fine: 12, lumps: [{ at: [0, -0.215, 0], r: 0.062 }] },
    { color: GOLD, gloss: 0.9, fine: 14, lumps: [{ k: "ring", at: [0, -0.085, 0], r: [0.055, 1, 0.055], r2: 0.016, turn: [Math.PI / 2, 0, 0] }] },
  ],
  paneton: [
    // Its paper cup, in the chosen colour, with a band; and the domed top with its fruit.
    {
      color: TINT,
      gloss: 0.45,
      melt: 0.02,
      fine: 26,
      lumps: [
        { k: "rod", at: [0, -0.84, 0], to: [0, -0.62, 0], r: 0.27, r2: 0.285 },
        { k: "box", at: [0, -1.2, 0], r: [0.6, 0.22, 0.6], cut: true },
        { k: "box", at: [0, -0.3, 0], r: [0.6, 0.22, 0.6], cut: true },
      ],
    },
    { color: GOLD, gloss: 0.85, fine: 32, lumps: [{ k: "ring", at: [0, -0.72, 0], r: [0.268, 1, 0.268], r2: 0.03 }] },
    { color: c("#e89a4e"), gloss: 0.35, fine: 26, lumps: [{ at: [0, -0.45, 0], r: [0.325, 0.235, 0.325] }] },
    {
      color: c("#f6c27c"),
      gloss: 0.3,
      fine: 18,
      melt: 0.02,
      lumps: [
        { k: "rod", at: [-0.14, -0.235, 0.05], to: [0.14, -0.235, 0.05], r: 0.034 },
        { k: "rod", at: [0, -0.24, -0.1], to: [0, -0.24, 0.19], r: 0.034 },
      ],
    },
    ...(
      [
        ["#f0325c", 0.17, -0.31, 0.21],
        ["#2fbf7d", -0.19, -0.33, 0.2],
        ["#5a2748", 0.03, -0.41, 0.315],
        ["#5a2748", -0.27, -0.43, 0.12],
        ["#f0325c", -0.09, -0.3, 0.25],
        ["#2fbf7d", 0.27, -0.42, 0.13],
      ] as [string, number, number, number][]
    ).map(([h, x, y, z]): Mass => ({ color: c(h), gloss: 0.9, fine: 8, lumps: [{ at: [x, y, z], r: [0.038, 0.034, 0.034] }] })),
    { color: GOLD, gloss: 0.9, fine: 14, lumps: [{ k: "ring", at: [0, -0.135, 0], r: [0.055, 1, 0.055], r2: 0.016, turn: [Math.PI / 2, 0, 0] }] },
  ],
  gorrito: [
    {
      color: TINT,
      gloss: 0.2,
      melt: 0.07,
      fine: 32,
      lumps: [
        { at: [0, -0.52, 0], r: [0.29, 0.24, 0.26] },
        { k: "rod", at: [0, -0.42, 0], to: [0.14, -0.2, 0], r: 0.19, r2: 0.09 },
        { k: "rod", at: [0.14, -0.2, 0], to: [0.33, -0.3, 0.03], r: 0.085, r2: 0.045 },
        { k: "box", at: [0, -0.9, 0], r: [0.6, 0.25, 0.6], cut: true },
      ],
    },
    { color: WHITE, gloss: 0.05, fine: 34, lumps: [{ k: "ring", at: [0, -0.64, 0], r: [0.275, 1, 0.25], r2: 0.085 }] },
    { color: WHITE, gloss: 0.05, fine: 14, lumps: [{ at: [0.36, -0.36, 0.03], r: 0.092 }] },
    { color: GOLD, gloss: 0.9, fine: 14, lumps: [{ k: "ring", at: [0.12, -0.075, 0], r: [0.055, 1, 0.055], r2: 0.016, turn: [Math.PI / 2, 0, 0] }] },
  ],
  hassi: [
    // The studio's own spirit, small: a head on round shoulders, and eyes of light.
    {
      color: TINT,
      gloss: 0.7,
      melt: 0.06,
      fine: 26,
      lumps: [
        { at: [0, -0.43, 0], r: [0.29, 0.285, 0.25] },
        { at: [0, -0.5, 0], r: [0.3, 0.215, 0.255] },
      ],
    },
    {
      color: TINT2,
      gloss: 0.6,
      melt: 0.05,
      fine: 24,
      lumps: [
        { k: "box", at: [0, -0.86, -0.01], r: [0.265, 0.098, 0.185], round: 0.094 },
        { at: [0, -0.82, -0.01], r: [0.2, 0.12, 0.17] },
      ],
    },
    // Its eyes: two little domes of light, flat below.
    ...[1, -1].map((s): Mass => ({
      color: [1, 1, 1],
      glow: 1,
      fine: 17,
      lumps: [
        { at: [0.122 * s, -0.47, 0.226], r: [0.084, 0.084, 0.034], turn: [0.06, 0.42 * s, 0] },
        { k: "box", at: [0.122 * s, -0.6, 0.23], r: [0.2, 0.1, 0.2], turn: [0, 0, 0.1 * s], cut: true },
      ],
    })),
    { color: c("#ff9db4"), fine: 9, lumps: [{ at: [0.2, -0.565, 0.178], r: [0.042, 0.024, 0.018], turn: [0, 0.75, 0], both: true }] },
    ...cap(-0.115, 0.075),
  ],
};
