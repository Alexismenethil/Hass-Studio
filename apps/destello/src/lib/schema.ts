import { z } from "zod";
import { SHAPE_IDS } from "@/world/ids";
import { readLook } from "@/world/look";
import { TINT_IDS } from "@/world/palettes";
import { musicKept } from "./music";
import { MESSAGE, NAME } from "./types";

/* What the page may send. Anything else is turned down before it gets near the trees. */
const CONTROL = /[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g;
/** A name fits on one line; a message may have several, but not a page of blank ones. */
const line = (most: number) =>
  z
    .string()
    .max(400)
    .transform((s) => s.replace(CONTROL, "").replace(/\s+/g, " ").trim())
    .pipe(z.string().min(1).max(most));

const look = z.unknown().transform(readLook);
const trap = z.string().max(200).optional();

export const creating = z.object({ name: line(NAME), look, opens: z.iso.datetime({ offset: true }), lang: z.enum(["es", "en"]), website: trap });
export const giving = z.object({
  shape: z.enum([...SHAPE_IDS, "foto"]),
  tint: z.enum(TINT_IDS as [string, ...string[]]),
  name: line(NAME),
  message: z
    .string()
    .max(2000)
    .transform((s) =>
      s
        .replace(CONTROL, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim(),
    )
    .pipe(z.string().max(MESSAGE)),
  website: trap,
});
export const saving = z.object({ look: look.optional(), music: z.string().refine(musicKept).optional() });
export const entering = z.object({ key: z.string().max(40) });
