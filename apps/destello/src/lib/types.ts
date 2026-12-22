import type { ShapeId } from "@/world/ids";
import type { Look } from "@/world/look";
import type { TintId } from "@/world/palettes";

export type Lang = "es" | "en";

export type GiftData = {
  id: string;
  seat: number;
  shape: ShapeId;
  tint: TintId;
  /** Who left it. */
  name: string;
  at: string;
  opened: boolean;
  /** Only for the owner, and only once it is time. */
  message: string | null;
};

export type TreeData = {
  slug: string;
  name: string;
  look: Look;
  music: string;
  lang: Lang;
  /** When its gifts may be opened. */
  opens: string;
  open: boolean;
  mine: boolean;
  gifts: GiftData[];
};

/** How long a name and a message may be. */
export const NAME = 28;
export const MESSAGE = 280;

/** Why something could not be done. */
export type Trouble = "missing" | "full" | "slow" | "invalid" | "key" | "down";
