/*
 * The skies and the trees one can choose. A sky is five colours from the
 * horizon up, the light it throws and what it does to the snow; a tree is the
 * colour of its heart, its boughs and its tips. Any tree is made to stand
 * under any sky.
 */
export type RGB = [number, number, number];

const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;

export type SkyId = "ocaso" | "aurora" | "perla" | "alba";
export type TreeId = "pino" | "verde" | "blanco" | "rosa" | "azul" | "dorado";

export type Sky = {
  horizon: RGB;
  low: RGB;
  mid: RGB;
  high: RGB;
  zenith: RGB;
  /** The low sun (or moon): its colour, and where it stands. */
  sun: RGB;
  sunDir: RGB;
  snowLit: RGB;
  snowShade: RGB;
  /** The wood round the lake, in its depths and where the light gets to it. */
  woodDark: RGB;
  woodLight: RGB;
  /** How much of each there is in the sky: aurora, stars, thin clouds. */
  aurora: number;
  stars: number;
  clouds: number;
  /** The moon, the mist over the lake, and the lanterns that go up from the village. */
  moon: number;
  mist: number;
  lanterns: number;
  /** How strongly lights glow in it: bright skies drown them. */
  glow: number;
  /** Whether words over it are white or ink. */
  ink: "light" | "dark";
  /** How it looks at the very top of a screen: what a phone paints round the page. The same as --edge in globals.css. */
  edge: string;
};

export const SKIES: Record<SkyId, Sky> = {
  ocaso: {
    horizon: hex("#ffd9b8"),
    low: hex("#ffa0b8"),
    mid: hex("#a077dd"),
    high: hex("#4640ae"),
    zenith: hex("#19164f"),
    sun: hex("#ffc39a"),
    sunDir: [-0.62, 0.3, -0.42],
    snowLit: hex("#ffe9ee"),
    snowShade: hex("#8272d6"),
    woodDark: hex("#1d1a4f"),
    woodLight: hex("#4b6f97"),
    aurora: 0.16,
    stars: 0.95,
    clouds: 0.8,
    moon: 0.95,
    mist: 0.8,
    lanterns: 0.9,
    glow: 1.05,
    ink: "light",
    edge: "#594cab",
  },
  aurora: {
    horizon: hex("#c779c9"),
    low: hex("#6d4fc4"),
    mid: hex("#2f38a0"),
    high: hex("#151c62"),
    zenith: hex("#070a30"),
    sun: hex("#b9c4ff"),
    sunDir: [-0.5, 0.5, 0.35],
    snowLit: hex("#cfd6ff"),
    snowShade: hex("#3d3f9e"),
    woodDark: hex("#0a1040"),
    woodLight: hex("#2b4f8a"),
    aurora: 1,
    stars: 1,
    clouds: 0.15,
    moon: 1,
    mist: 0.55,
    lanterns: 1,
    glow: 1.15,
    ink: "light",
    edge: "#3647a0",
  },
  perla: {
    horizon: hex("#fff0df"),
    low: hex("#ffdfe6"),
    mid: hex("#ecd9f7"),
    high: hex("#cdd0f8"),
    zenith: hex("#a9b9ee"),
    sun: hex("#fff3df"),
    sunDir: [-0.55, 0.55, 0.3],
    snowLit: hex("#ffffff"),
    snowShade: hex("#c3c0ee"),
    woodDark: hex("#6f7fb8"),
    woodLight: hex("#a8c4d8"),
    aurora: 0,
    stars: 0,
    clouds: 1,
    moon: 0.55,
    mist: 1,
    lanterns: 0.35,
    glow: 0.55,
    ink: "dark",
    edge: "#dddefa",
  },
  alba: {
    horizon: hex("#ffe9c2"),
    low: hex("#ffc2b4"),
    mid: hex("#7fc6d6"),
    high: hex("#2f7fb0"),
    zenith: hex("#123a78"),
    sun: hex("#ffe1b0"),
    sunDir: [0.62, 0.3, -0.4],
    snowLit: hex("#fff6ea"),
    snowShade: hex("#6aa3cf"),
    woodDark: hex("#12406b"),
    woodLight: hex("#4e94a8"),
    aurora: 0.15,
    stars: 0.35,
    clouds: 0.9,
    moon: 0.8,
    mist: 1,
    lanterns: 0.7,
    glow: 0.85,
    ink: "light",
    edge: "#4577a5",
  },
};

export type Tree = {
  /** The dark heart of the tree, its boughs, and the tips that catch the light. */
  heart: RGB;
  bough: RGB;
  tip: RGB;
  /** The light that comes through its edges. */
  rim: RGB;
  /** How much of the prism plays over it, and how much frost it wears. */
  prism: number;
  frost: number;
};

export const TREES: Record<TreeId, Tree> = {
  pino: {
    heart: hex("#0a2f3c"),
    bough: hex("#12716f"),
    tip: hex("#74dfc0"),
    rim: hex("#ffc9e2"),
    prism: 0.34,
    frost: 0.42,
  },
  verde: {
    heart: hex("#0c2a20"),
    bough: hex("#1f7743"),
    tip: hex("#a4e07e"),
    rim: hex("#fff0b8"),
    prism: 0.14,
    frost: 0.34,
  },
  blanco: {
    heart: hex("#6d68b4"),
    bough: hex("#cfc8f0"),
    tip: hex("#ffffff"),
    rim: hex("#ffd9c4"),
    prism: 0.42,
    frost: 0.7,
  },
  rosa: {
    heart: hex("#5c1f63"),
    bough: hex("#d4569f"),
    tip: hex("#ffc6dc"),
    rim: hex("#fff0d6"),
    prism: 0.3,
    frost: 0.36,
  },
  azul: {
    heart: hex("#101e5a"),
    bough: hex("#3563cc"),
    tip: hex("#a6dcff"),
    rim: hex("#e6c8ff"),
    prism: 0.34,
    frost: 0.4,
  },
  dorado: {
    heart: hex("#8c4458"),
    bough: hex("#f0ad52"),
    tip: hex("#fff1b4"),
    rim: hex("#ffe1ee"),
    prism: 0.24,
    frost: 0.3,
  },
};

export const SKY_IDS = Object.keys(SKIES) as SkyId[];
export const TREE_IDS = Object.keys(TREES) as TreeId[];

/** The bulbs of the garland: each takes one of these. */
export type LightsId = "mixtas" | "calidas" | "prisma" | "hielo" | "caramelo" | "bosque";
export const LIGHTS: Record<LightsId, RGB[]> = {
  mixtas: ["#ffc878", "#ffc878", "#ffc878", "#ff9a6e", "#ff7fb8", "#ffc878", "#a98bff", "#6fa8ff", "#5fdcbb"].map(hex),
  calidas: ["#ffc470", "#ffd08a", "#ffb95e"].map(hex),
  prisma: ["#ff9466", "#ff6eb2", "#a880ff", "#66a3ff", "#54dbb8", "#ffd657"].map(hex),
  hielo: ["#e6f4ff", "#9ad0ff", "#b9b2ff", "#e6f4ff", "#7fe6ff"].map(hex),
  caramelo: ["#ff3f62", "#fff0ec", "#ff3f62", "#ff8fb8"].map(hex),
  bosque: ["#6dffa8", "#ffd672", "#3fe6c4", "#ffd672"].map(hex),
};
export const LIGHTS_IDS = Object.keys(LIGHTS) as LightsId[];

/** The balls that come with the tree, if one wants them. */
export type BallsId = "ninguna" | "rojas" | "perlas" | "azules" | "arcoiris";
export const BALLS: Record<BallsId, RGB[]> = {
  ninguna: [],
  rojas: ["#e8274f", "#ffc24a", "#e8274f", "#ff7a86"].map(hex),
  perlas: ["#fff4fa", "#ffb4d2", "#fff4fa", "#ffd8b4"].map(hex),
  azules: ["#3f74ff", "#eaf1ff", "#8fc8ff", "#6a5cff"].map(hex),
  arcoiris: ["#ff8f5e", "#ff5fae", "#9668ff", "#4a8dff", "#2fcfa8", "#ffc83d"].map(hex),
};
export const BALLS_IDS = Object.keys(BALLS) as BallsId[];

/** What a gift can be painted in: the prism, and the pearl and the red of the season. */
export const TINTS = {
  rubi: hex("#f0325c"),
  durazno: hex("#ff8f5e"),
  mantequilla: hex("#ffc83d"),
  menta: hex("#2fcfa8"),
  azul: hex("#4a8dff"),
  lila: hex("#9668ff"),
  rosa: hex("#ff5fae"),
  perla: hex("#f4efff"),
} satisfies Record<string, RGB>;
export type TintId = keyof typeof TINTS;
export const TINT_IDS = Object.keys(TINTS) as TintId[];
