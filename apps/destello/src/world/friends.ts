import type { Lump, Mass, V3 } from "./clay";
import type { FriendId } from "./ids";

/*
 * Who keeps the tree company. Each is a list of lumps of clay, standing on
 * the ground at the origin and looking towards +z.
 */

/** What moves by itself: the body breathes, the head looks round, the arms wave, the eyes blink, the tail wags. */
export const BONE = { body: 0, head: 1, left: 2, right: 3, eyes: 4, tail: 5, ears: 6 };

const c = (h: string): V3 => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as V3;
const INK = c("#241a3d");
const BLUSH = c("#ff9db4");
const { head, left, right, eyes, tail, ears } = BONE;

/** Two eyes, each with its glint. */
const look = (x: number, y: number, z: number, r = 0.02): Mass[] => [
  { color: INK, gloss: 1, bone: eyes, fine: 14, lumps: [{ at: [x, y, z], r: [r, r * 1.24, r * 0.72], both: true }] },
  { color: [1, 1, 1], glow: 1, bone: eyes, fine: 9, lumps: [{ at: [x - r * 0.28, y + r * 0.48, z + r * 0.52], r: r * 0.36 }] },
  { color: [1, 1, 1], glow: 1, bone: eyes, fine: 9, lumps: [{ at: [-x - r * 0.28, y + r * 0.48, z + r * 0.52], r: r * 0.36 }] },
];
const cheeks = (x: number, y: number, z: number, r = 0.03, turn = 0.6): Mass => ({
  color: BLUSH,
  bone: head,
  fine: 9,
  lumps: [{ at: [x, y, z], r: [r, r * 0.68, r * 0.4], turn: [0, turn, 0], both: true }],
});
const scarf = (color: V3, y: number, r: V3, thick: number, tailAt: V3): Mass[] => [
  { color, gloss: 0.05, fine: 30, lumps: [{ k: "ring", at: [0, y, 0.008], r, r2: thick }] },
  { color, gloss: 0.05, fine: 20, lumps: [{ k: "box", at: tailAt, r: [thick * 0.95, thick * 2.1, thick * 0.46], round: 0.015, turn: [-0.12, 0.1, 0.16] }] },
];

const MADE: Record<FriendId, { tall: number; neck: V3; masses: Mass[] }> = {
  oso: {
    tall: 0.68,
    neck: [0, 0.33, 0],
    masses: [
      {
        color: c("#fbf7ff"),
        melt: 0.05,
        fine: 24,
        lumps: [
          { at: [0, 0.2, -0.01], r: [0.19, 0.2, 0.175] },
          { at: [0.125, 0.065, 0.13], r: [0.072, 0.066, 0.1], turn: [0, 0.3, 0], both: true },
          { at: [0, 0.13, -0.18], r: 0.045 },
        ],
      },
      { color: c("#ffb9c9"), fine: 9, lumps: [{ at: [0.15, 0.072, 0.222], r: [0.036, 0.034, 0.014], turn: [0, 0.3, 0], both: true }] },
      { color: c("#fbf7ff"), bone: left, fine: 12, lumps: [{ k: "rod", at: [-0.16, 0.28, 0.05], to: [-0.2, 0.15, 0.13], r: 0.058, r2: 0.05 }] },
      { color: c("#fbf7ff"), bone: right, fine: 12, lumps: [{ k: "rod", at: [0.16, 0.28, 0.05], to: [0.2, 0.15, 0.13], r: 0.058, r2: 0.05 }] },
      {
        color: c("#fffbff"),
        bone: head,
        melt: 0.05,
        fine: 26,
        lumps: [
          { at: [0, 0.48, 0.01], r: [0.205, 0.172, 0.175] },
          { at: [0.15, 0.61, -0.01], r: [0.062, 0.062, 0.042], both: true },
          { at: [0, 0.43, 0.155], r: [0.085, 0.062, 0.062] },
        ],
      },
      { color: c("#ffb9c9"), bone: head, fine: 9, lumps: [{ at: [0.152, 0.612, 0.024], r: [0.036, 0.036, 0.016], both: true }] },
      { color: INK, gloss: 0.9, bone: head, fine: 10, lumps: [{ at: [0, 0.456, 0.213], r: [0.03, 0.021, 0.016] }] },
      ...look(0.088, 0.492, 0.166, 0.026),
      cheeks(0.138, 0.44, 0.134),
      ...scarf(c("#f0325c"), 0.335, [0.142, 1, 0.13], 0.038, [0.085, 0.245, 0.165]),
    ],
  },
  pinguino: {
    tall: 0.66,
    neck: [0, 0.32, 0],
    masses: [
      {
        color: c("#3a3f96"),
        gloss: 0.3,
        melt: 0.09,
        fine: 24,
        lumps: [
          { at: [0, 0.22, 0], r: [0.19, 0.215, 0.17] },
          { at: [0, 0.05, -0.15], r: [0.05, 0.03, 0.06] },
        ],
      },
      { color: c("#fdf8ff"), fine: 20, lumps: [{ at: [0, 0.2, 0.05], r: [0.15, 0.185, 0.142] }] },
      { color: c("#3a3f96"), gloss: 0.3, bone: head, fine: 24, lumps: [{ at: [0, 0.445, 0], r: [0.178, 0.16, 0.162] }] },
      {
        color: c("#fdf8ff"),
        bone: head,
        melt: 0.03,
        fine: 22,
        lumps: [
          { at: [0.064, 0.437, 0.078], r: [0.082, 0.088, 0.098], both: true },
          { at: [0, 0.392, 0.082], r: [0.098, 0.062, 0.092] },
        ],
      },
      { color: c("#ffa23d"), gloss: 0.45, bone: head, fine: 12, lumps: [{ at: [0, 0.408, 0.18], r: [0.038, 0.022, 0.044] }] },
      { color: c("#ffa23d"), gloss: 0.3, melt: 0.02, fine: 20, lumps: [{ at: [0.082, 0.022, 0.1], r: [0.062, 0.026, 0.085], turn: [0, 0.25, 0], both: true }] },
      { color: c("#333888"), gloss: 0.3, bone: left, fine: 14, lumps: [{ at: [-0.2, 0.235, 0.01], r: [0.03, 0.12, 0.066], turn: [0, 0, -0.32] }] },
      { color: c("#333888"), gloss: 0.3, bone: right, fine: 14, lumps: [{ at: [0.2, 0.235, 0.01], r: [0.03, 0.12, 0.066], turn: [0, 0, 0.32] }] },
      ...look(0.07, 0.454, 0.163, 0.026),
      cheeks(0.112, 0.402, 0.147, 0.027, 0.55),
      // A woolly hat with its bobble.
      {
        color: c("#ff5fae"),
        bone: head,
        fine: 20,
        lumps: [
          { at: [0, 0.555, -0.008], r: [0.148, 0.098, 0.14] },
          { k: "box", at: [0, 0.44, 0], r: [0.3, 0.075, 0.3], cut: true },
        ],
      },
      { color: c("#fff3fa"), bone: head, fine: 24, lumps: [{ k: "ring", at: [0, 0.532, -0.006], r: [0.142, 1, 0.134], r2: 0.026 }] },
      { color: c("#fff3fa"), bone: head, fine: 10, lumps: [{ at: [0, 0.668, -0.012], r: 0.042 }] },
    ],
  },
  conejo: {
    tall: 0.72,
    neck: [0, 0.28, 0],
    masses: [
      {
        color: c("#fdf6ff"),
        melt: 0.05,
        fine: 22,
        lumps: [
          { at: [0, 0.165, -0.01], r: [0.158, 0.168, 0.155] },
          { at: [0.09, 0.036, 0.115], r: [0.05, 0.036, 0.092], turn: [0, 0.16, 0], both: true },
        ],
      },
      { color: c("#ffe3ee"), fine: 12, lumps: [{ at: [0, 0.16, 0.075], r: [0.1, 0.112, 0.08] }] },
      { color: [1, 1, 1], bone: tail, fine: 10, lumps: [{ at: [0, 0.12, -0.17], r: 0.058 }] },
      { color: c("#fdf6ff"), bone: left, fine: 11, lumps: [{ k: "rod", at: [-0.12, 0.225, 0.06], to: [-0.082, 0.155, 0.148], r: 0.042, r2: 0.038 }] },
      { color: c("#fdf6ff"), bone: right, fine: 11, lumps: [{ k: "rod", at: [0.12, 0.225, 0.06], to: [0.082, 0.155, 0.148], r: 0.042, r2: 0.038 }] },
      {
        color: c("#fffaff"),
        bone: head,
        melt: 0.04,
        fine: 24,
        lumps: [
          { at: [0, 0.4, 0.02], r: [0.178, 0.148, 0.155] },
          { at: [0.042, 0.352, 0.125], r: [0.056, 0.042, 0.05], both: true },
        ],
      },
      {
        color: c("#fffaff"),
        bone: ears,
        fine: 22,
        lumps: [{ at: [0.072, 0.61, -0.012], r: [0.046, 0.142, 0.028], turn: [0, 0, 0.16], both: true }],
      },
      { color: c("#ffa9c6"), bone: ears, fine: 18, lumps: [{ at: [0.073, 0.605, 0.01], r: [0.026, 0.108, 0.014], turn: [0, 0, 0.16], both: true }] },
      { color: c("#ff86ab"), gloss: 0.5, bone: head, fine: 9, lumps: [{ at: [0, 0.378, 0.178], r: [0.02, 0.014, 0.012] }] },
      ...look(0.084, 0.41, 0.147, 0.027),
      cheeks(0.128, 0.362, 0.122, 0.03),
      {
        color: c("#2fcfa8"),
        gloss: 0.15,
        fine: 18,
        melt: 0.012,
        lumps: [
          { at: [0.046, 0.262, 0.142], r: [0.044, 0.03, 0.022], turn: [0, 0, 0.25], both: true },
          { at: [0, 0.262, 0.152], r: 0.02 },
        ],
      },
    ],
  },
  zorro: {
    tall: 0.66,
    neck: [0, 0.31, 0],
    masses: [
      {
        color: c("#ff8a4c"),
        melt: 0.05,
        fine: 22,
        lumps: [
          { at: [0, 0.175, -0.01], r: [0.148, 0.178, 0.142] },
          { at: [0.09, 0.055, 0.06], r: [0.06, 0.055, 0.09], both: true },
        ],
      },
      { color: c("#fff4ec"), fine: 14, lumps: [{ at: [0, 0.205, 0.062], r: [0.092, 0.112, 0.088] }] },
      { color: c("#5a2748"), melt: 0.02, fine: 16, lumps: [{ at: [0.085, 0.026, 0.13], r: [0.042, 0.028, 0.048], both: true }] },
      {
        color: c("#ff8a4c"),
        bone: tail,
        melt: 0.06,
        fine: 20,
        lumps: [
          { at: [0.155, 0.1, -0.13], r: [0.07, 0.07, 0.07] },
          { at: [0.225, 0.22, -0.13], r: [0.082, 0.14, 0.08], turn: [0, 0, -0.35] },
        ],
      },
      { color: c("#fff4ec"), bone: tail, fine: 12, lumps: [{ at: [0.268, 0.352, -0.13], r: [0.052, 0.072, 0.052], turn: [0, 0, -0.35] }] },
      {
        color: c("#ff8a4c"),
        bone: head,
        melt: 0.04,
        fine: 26,
        lumps: [
          { at: [0, 0.435, 0.01], r: [0.195, 0.148, 0.155] },
          { k: "cone", at: [0.115, 0.505, -0.01], to: [0.158, 0.645, -0.02], r: 0.066, r2: 0.012, both: true },
        ],
      },
      {
        color: c("#fff4ec"),
        bone: head,
        melt: 0.04,
        fine: 24,
        lumps: [
          { at: [0.108, 0.372, 0.052], r: [0.086, 0.066, 0.088], turn: [0, 0, 0.35], both: true },
          { k: "rod", at: [0, 0.38, 0.11], to: [0, 0.392, 0.2], r: 0.052, r2: 0.027 },
        ],
      },
      {
        color: c("#5a2748"),
        bone: head,
        fine: 14,
        lumps: [{ k: "cone", at: [0.12, 0.525, 0.03], to: [0.148, 0.615, 0.012], r: 0.034, r2: 0.006, both: true }],
      },
      { color: INK, gloss: 0.9, bone: head, fine: 9, lumps: [{ at: [0, 0.408, 0.226], r: [0.021, 0.017, 0.015] }] },
      ...look(0.086, 0.45, 0.142, 0.026),
      cheeks(0.142, 0.398, 0.12, 0.026, 0.8),
      ...scarf(c("#4a8dff"), 0.312, [0.118, 1, 0.108], 0.032, [-0.07, 0.235, 0.142]),
    ],
  },
  reno: {
    tall: 0.8,
    neck: [0, 0.31, 0],
    masses: [
      {
        color: c("#dda08c"),
        melt: 0.05,
        fine: 22,
        lumps: [
          { at: [0, 0.18, -0.01], r: [0.158, 0.182, 0.15] },
          { at: [0.1, 0.05, 0.1], r: [0.055, 0.05, 0.085], turn: [0, 0.25, 0], both: true },
        ],
      },
      { color: c("#fff0e6"), fine: 13, lumps: [{ at: [0, 0.18, 0.068], r: [0.1, 0.12, 0.088] }] },
      { color: c("#7a4560"), gloss: 0.3, fine: 16, lumps: [{ at: [0.118, 0.046, 0.178], r: [0.04, 0.042, 0.026], turn: [0, 0.25, 0], both: true }] },
      { color: c("#fff0e6"), bone: tail, fine: 9, lumps: [{ at: [0, 0.15, -0.165], r: [0.036, 0.046, 0.03] }] },
      { color: c("#dda08c"), bone: left, fine: 11, lumps: [{ k: "rod", at: [-0.135, 0.26, 0.05], to: [-0.155, 0.15, 0.125], r: 0.045, r2: 0.04 }] },
      { color: c("#dda08c"), bone: right, fine: 11, lumps: [{ k: "rod", at: [0.135, 0.26, 0.05], to: [0.155, 0.15, 0.125], r: 0.045, r2: 0.04 }] },
      {
        color: c("#dda08c"),
        bone: head,
        melt: 0.03,
        fine: 26,
        lumps: [
          { at: [0, 0.455, 0], r: [0.172, 0.155, 0.15] },
          { at: [0.196, 0.5, -0.02], r: [0.066, 0.032, 0.022], turn: [0, 0, 0.42], both: true },
        ],
      },
      { color: c("#ffc4bd"), bone: head, fine: 13, lumps: [{ at: [0.204, 0.503, 0.0], r: [0.04, 0.017, 0.01], turn: [0, 0, 0.42], both: true }] },
      { color: c("#fff0e6"), bone: head, fine: 14, lumps: [{ at: [0, 0.402, 0.108], r: [0.098, 0.072, 0.082] }] },
      { color: c("#ff2f55"), gloss: 1, glow: 0.5, bone: head, fine: 12, lumps: [{ at: [0, 0.432, 0.192], r: 0.034 }] },
      {
        color: c("#8a5470"),
        gloss: 0.2,
        bone: head,
        melt: 0.02,
        fine: 34,
        lumps: [
          { k: "rod", at: [0.066, 0.585, -0.01], to: [0.128, 0.705, -0.02], r: 0.019, r2: 0.016, both: true },
          { k: "rod", at: [0.128, 0.705, -0.02], to: [0.108, 0.79, -0.015], r: 0.016, r2: 0.014, both: true },
          { k: "rod", at: [0.112, 0.67, -0.018], to: [0.186, 0.716, 0], r: 0.015, r2: 0.013, both: true },
        ],
      },
      ...look(0.086, 0.48, 0.13, 0.026),
      cheeks(0.132, 0.42, 0.118, 0.028),
      ...scarf(c("#2fae7d"), 0.322, [0.124, 1, 0.114], 0.034, [0.08, 0.24, 0.145]),
    ],
  },
  alpaca: {
    tall: 0.84,
    neck: [0, 0.42, 0.1],
    masses: [
      {
        color: c("#fff9f4"),
        melt: 0.045,
        fine: 28,
        lumps: [
          { at: [0, 0.27, -0.05], r: [0.17, 0.142, 0.2] },
          { at: [0.09, 0.3, -0.15], r: 0.085, both: true },
          { at: [0.085, 0.25, 0.07], r: 0.092, both: true },
          { k: "rod", at: [0.09, 0.16, 0.07], to: [0.092, 0.045, 0.075], r: 0.056, r2: 0.046, both: true },
          { k: "rod", at: [0.09, 0.16, -0.15], to: [0.092, 0.045, -0.155], r: 0.056, r2: 0.046, both: true },
          { k: "rod", at: [0, 0.32, 0.1], to: [0, 0.52, 0.12], r: 0.105, r2: 0.088 },
          { at: [0, 0.31, -0.255], r: 0.056 },
        ],
      },
      {
        color: c("#c9a4b4"),
        fine: 20,
        lumps: [
          { at: [0.092, 0.02, 0.085], r: [0.044, 0.022, 0.05], both: true },
          { at: [0.092, 0.02, -0.148], r: [0.044, 0.022, 0.05], both: true },
        ],
      },
      {
        color: c("#fffaf6"),
        bone: head,
        melt: 0.03,
        fine: 24,
        lumps: [
          { at: [0, 0.6, 0.135], r: [0.108, 0.1, 0.108] },
          { at: [0, 0.706, 0.12], r: [0.082, 0.062, 0.076] },
          { at: [0.058, 0.688, 0.15], r: 0.052, both: true },
          { at: [0, 0.692, 0.178], r: 0.05 },
        ],
      },
      { color: c("#ffeade"), bone: head, fine: 14, lumps: [{ at: [0, 0.57, 0.228], r: [0.056, 0.043, 0.046] }] },
      { color: c("#fffaf6"), bone: ears, fine: 18, lumps: [{ at: [0.092, 0.732, 0.092], r: [0.024, 0.07, 0.018], turn: [0, 0, -0.3], both: true }] },
      { color: c("#ff4f8b"), bone: ears, fine: 14, lumps: [{ at: [0.121, 0.79, 0.092], r: 0.029, both: true }] },
      { color: c("#8c4d68"), gloss: 0.6, bone: head, fine: 8, lumps: [{ at: [0, 0.586, 0.272], r: [0.017, 0.011, 0.009] }] },
      ...look(0.064, 0.614, 0.222, 0.0225),
      cheeks(0.082, 0.57, 0.212, 0.022, 0.7),
      // Its blanket, in the colours of a fair, and the bobbles on its neck.
      {
        color: c("#e8327c"),
        fine: 24,
        lumps: [
          { at: [0, 0.285, -0.055], r: [0.186, 0.146, 0.13] },
          { k: "box", at: [0, 0.12, -0.05], r: [0.3, 0.11, 0.3], cut: true },
        ],
      },
      {
        color: c("#ffc83d"),
        fine: 24,
        lumps: [
          { at: [0, 0.285, -0.055], r: [0.191, 0.151, 0.078] },
          { k: "box", at: [0, 0.128, -0.05], r: [0.3, 0.11, 0.3], cut: true },
        ],
      },
      {
        color: c("#22b8a6"),
        fine: 24,
        lumps: [
          { at: [0, 0.285, -0.055], r: [0.195, 0.155, 0.034] },
          { k: "box", at: [0, 0.136, -0.05], r: [0.3, 0.11, 0.3], cut: true },
        ],
      },
      { color: c("#4a8dff"), gloss: 0.2, fine: 18, lumps: [{ at: [0.066, 0.436, 0.19], r: 0.022, both: true }] },
      { color: c("#ffc83d"), gloss: 0.2, fine: 10, lumps: [{ at: [0, 0.422, 0.212], r: 0.025 }] },
    ],
  },
  gato: {
    tall: 0.64,
    neck: [0, 0.3, 0],
    masses: [
      {
        color: c("#b7b2ee"),
        melt: 0.05,
        fine: 22,
        lumps: [
          { at: [0, 0.17, -0.02], r: [0.148, 0.172, 0.14] },
          { at: [0.068, 0.034, 0.1], r: [0.045, 0.034, 0.06], both: true },
        ],
      },
      { color: c("#fdf8ff"), fine: 14, lumps: [{ at: [0, 0.18, 0.052], r: [0.088, 0.12, 0.088] }] },
      {
        color: c("#a29ce6"),
        bone: tail,
        melt: 0.03,
        fine: 22,
        lumps: [
          { k: "rod", at: [0.1, 0.05, -0.12], to: [0.21, 0.06, -0.05], r: 0.036 },
          { k: "rod", at: [0.21, 0.06, -0.05], to: [0.235, 0.075, 0.06], r: 0.036, r2: 0.038 },
          { at: [0.215, 0.09, 0.12], r: [0.04, 0.042, 0.052] },
        ],
      },
      {
        color: c("#bdb8f2"),
        bone: head,
        melt: 0.035,
        fine: 26,
        lumps: [
          { at: [0, 0.425, 0.0], r: [0.196, 0.152, 0.158] },
          { k: "cone", at: [0.112, 0.505, -0.01], to: [0.142, 0.618, -0.015], r: 0.06, r2: 0.014, both: true },
        ],
      },
      {
        color: c("#ffb3cd"),
        bone: head,
        fine: 14,
        lumps: [{ k: "cone", at: [0.117, 0.52, 0.026], to: [0.137, 0.592, 0.014], r: 0.03, r2: 0.006, both: true }],
      },
      {
        color: c("#fdf8ff"),
        bone: head,
        melt: 0.02,
        fine: 20,
        lumps: [
          { at: [0.034, 0.376, 0.138], r: [0.05, 0.036, 0.04], both: true },
          { at: [0, 0.44, 0.142], r: [0.026, 0.05, 0.026] },
        ],
      },
      { color: c("#ff86ab"), gloss: 0.5, bone: head, fine: 8, lumps: [{ at: [0, 0.396, 0.182], r: [0.015, 0.011, 0.01] }] },
      ...look(0.094, 0.426, 0.142, 0.029),
      cheeks(0.142, 0.376, 0.118, 0.028, 0.7),
      // A red ribbon with its bell.
      { color: c("#f0325c"), gloss: 0.2, fine: 26, lumps: [{ k: "ring", at: [0, 0.3, 0.004], r: [0.112, 1, 0.106], r2: 0.02 }] },
      { color: c("#ffc83d"), gloss: 1, fine: 12, lumps: [{ at: [0, 0.27, 0.126], r: 0.032 }] },
    ],
  },
  muneco: {
    tall: 0.86,
    neck: [0, 0.48, 0],
    masses: [
      {
        color: c("#fdfaff"),
        melt: 0.02,
        fine: 28,
        lumps: [
          { at: [0, 0.165, 0], r: [0.198, 0.178, 0.19] },
          { at: [0, 0.385, 0], r: [0.148, 0.138, 0.142] },
        ],
      },
      { color: c("#fffdff"), bone: head, fine: 20, lumps: [{ at: [0, 0.572, 0], r: [0.13, 0.118, 0.124] }] },
      { color: c("#ff8a3d"), gloss: 0.25, bone: head, fine: 16, lumps: [{ k: "cone", at: [0, 0.566, 0.11], to: [0.016, 0.556, 0.225], r: 0.022, r2: 0.005 }] },
      { color: INK, gloss: 0.6, fine: 11, lumps: [{ at: [0, 0.43, 0.137], r: [0.016, 0.016, 0.011] }] },
      { color: INK, gloss: 0.6, fine: 11, lumps: [{ at: [0, 0.374, 0.142], r: [0.016, 0.016, 0.011] }] },
      { color: INK, gloss: 0.6, fine: 11, lumps: [{ at: [0, 0.25, 0.176], r: [0.018, 0.018, 0.011] }] },
      ...look(0.05, 0.602, 0.107, 0.021),
      cheeks(0.082, 0.553, 0.098, 0.022, 0.6),
      {
        color: c("#8a5470"),
        bone: left,
        melt: 0.01,
        fine: 26,
        lumps: [
          { k: "rod", at: [-0.13, 0.41, 0], to: [-0.29, 0.5, 0.05], r: 0.013, r2: 0.01 },
          { k: "rod", at: [-0.24, 0.47, 0.035], to: [-0.268, 0.55, 0.03], r: 0.01, r2: 0.008 },
        ],
      },
      {
        color: c("#8a5470"),
        bone: right,
        melt: 0.01,
        fine: 26,
        lumps: [
          { k: "rod", at: [0.13, 0.41, 0], to: [0.29, 0.5, 0.05], r: 0.013, r2: 0.01 },
          { k: "rod", at: [0.24, 0.47, 0.035], to: [0.268, 0.55, 0.03], r: 0.01, r2: 0.008 },
        ],
      },
      ...scarf(c("#9668ff"), 0.482, [0.112, 1, 0.106], 0.031, [-0.075, 0.4, 0.142]),
      // Top hat, a touch askew.
      {
        color: c("#2b2350"),
        gloss: 0.3,
        bone: head,
        melt: 0.012,
        fine: 24,
        lumps: [
          { at: [0.012, 0.682, -0.01], r: [0.128, 0.016, 0.128], turn: [0, 0, -0.12] },
          { k: "rod", at: [0.013, 0.69, -0.01], to: [0.028, 0.778, -0.01], r: 0.072, r2: 0.076 },
          { k: "box", at: [0.034, 0.868, -0.01], r: [0.12, 0.05, 0.12], round: 0.008, turn: [0, 0, -0.12], cut: true },
        ],
      },
      { color: c("#f0325c"), bone: head, fine: 18, lumps: [{ k: "ring", at: [0.015, 0.708, -0.01], r: [0.071, 1.1, 0.071], r2: 0.0155, turn: [0, 0, -0.12] }] },
    ],
  },
};

/** Each of them, and where its cheeks are, for when it puts its hands on them. */
export const FRIENDS = Object.fromEntries(
  Object.entries(MADE).map(([id, f]) => [id, { ...f, cheeks: f.masses.find((m) => m.color === BLUSH)!.lumps[0].at }]),
) as Record<FriendId, { tall: number; neck: V3; masses: Mass[]; cheeks: V3 }>;

export type { Lump };
