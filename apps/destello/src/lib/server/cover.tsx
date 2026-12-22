import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { ReactNode } from "react";
import sharp from "sharp";
import type { Lang, TreeData } from "@/lib/types";
import { WORDS } from "@/lib/words";
import { SKIES } from "@/world/palettes";

/*
 * The picture that shows with a tree's link in a chat: the same sky and the same
 * tree, photographed beforehand (og/), with its owner's name and its lights.
 */
const W = 1200;
const H = 630;
const HUES = ["#ffb27a", "#ff8fc4", "#c0a2ff", "#8fc0ff", "#7fe6cb", "#ffd976"];
const SPARK = "M12 .8c.7 6.6 3.3 10.3 10 11.2-6.7.9-9.3 4.6-10 11.2-.7-6.6-3.3-10.3-10-11.2C8.7 11.1 11.3 7.4 12 .8Z";
const at = (...p: string[]) => join(process.cwd(), "og", ...p);

let type: Promise<{ name: string; data: ArrayBuffer; weight: 300 | 400 | 900; style: "normal" }[]> | null = null;
const faces = () =>
  (type ??= Promise.all(
    (
      [
        ["Serif", 300, "newsreader-300.ttf"],
        ["Serif", 400, "newsreader-400.ttf"],
        ["Pixel", 900, "doto.ttf"],
      ] as const
    ).map(async ([name, weight, file]) => {
      const b = await readFile(at("type", file));
      return { name, weight, style: "normal" as const, data: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer };
    }),
  ));

type Ink = { png: Buffer; w: number; h: number };
type Hand = { font: string; weight: number; size: number; color: string; tight: number };
/** A line of text on nothing, cut to the very edge of its ink. */
async function line(text: ReactNode, letters: number, o: Hand): Promise<Ink> {
  const r = new ImageResponse(
    <div
      style={{
        display: "flex",
        alignItems: "center",
        width: "100%",
        height: "100%",
        paddingLeft: o.size * 0.3,
        whiteSpace: "pre",
        fontFamily: o.font,
        fontWeight: o.weight,
        fontSize: o.size,
        letterSpacing: o.tight * o.size,
        color: o.color,
      }}
    >
      {text}
    </div>,
    { width: Math.ceil(letters * o.size * 0.95 + o.size), height: Math.ceil(o.size * 1.6), fonts: await faces() },
  );
  const { data, info } = await sharp(Buffer.from(await r.arrayBuffer()))
    .trim()
    .png()
    .toBuffer({ resolveWithObject: true });
  return { png: data, w: info.width, h: info.height };
}
const fit = async (i: Ink, k: number): Promise<Ink> => {
  const [w, h] = [Math.max(1, Math.round(i.w * k)), Math.max(1, Math.round(i.h * k))];
  return { png: await sharp(i.png).resize({ width: w, height: h, fit: "fill" }).png().toBuffer(), w, h };
};

/** Only what the type can write: the rest would come out as empty boxes. */
const plain = (s: string) => s.replace(/[^\p{Script=Latin}\p{Nd}\p{Zs}.,'’!¡?¿&()+\-]/gu, "").trim();

/** A long name goes in two lines, as even as they can be. */
function halves(name: string): string[] {
  const words = name.split(" ");
  if (name.length < 14 || words.length < 2) return [name];
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  return cuts.sort((a, b) => Math.max(...a.map((l) => l.length)) - Math.max(...b.map((l) => l.length)))[0];
}

/** Words made of bulbs, as on the page. */
const bulbs = (text: string, color: (i: number) => string, size: number) =>
  line(
    [...text].map((l, i) => (
      <span key={i} style={{ color: color(i), marginRight: l === " " ? -size * 0.2 : 0 }}>
        {l}
      </span>
    )),
    text.length,
    { font: "Pixel", weight: 900, size, color: "#fff", tight: -0.05 },
  );

type Words = { scene: string; dark: boolean; small?: string; rows: string[]; size: number; lit: string };
async function compose({ scene, dark, small, rows, size, lit }: Words): Promise<Buffer> {
  const ink = dark ? "#2a2356" : "#ffffff";
  const [over, who, bulb, glow, brand] = await Promise.all([
    small ? line(small, small.length, { font: "Serif", weight: 400, size: 52, color: ink, tight: -0.02 }) : null,
    Promise.all(rows.map((r) => line(r, r.length, { font: "Serif", weight: 300, size: 180, color: ink, tight: -0.045 }))),
    lit ? bulbs(lit, () => (dark ? "#7a3fd0" : "#fffaf2"), size) : null,
    lit && !dark ? bulbs(lit, (i) => HUES[i % HUES.length], size) : null,
    line("Destello", 8, { font: "Serif", weight: 400, size: 42, color: ink, tight: -0.03 }),
  ]);
  const k = Math.min(1, 505 / Math.max(1, ...who.map((r) => r.w)), rows.length > 1 ? 0.62 : 1);
  const names = await Promise.all(who.map((r) => fit(r, k)));

  // From the middle of the left side, one under the other.
  type Put = { input: Buffer; left: number; top: number };
  const put: Put[] = [];
  const halo: Put[] = [];
  const stack: [Ink, number, Ink?][] = [];
  if (over) stack.push([over, 0]);
  names.forEach((n, i) => stack.push([n, i ? 14 : 24]));
  if (bulb) stack.push([bulb, 34, glow ?? undefined]);
  let y = Math.round(H / 2 + 14 - stack.reduce((sum, [i, gap]) => sum + i.h + gap, 0) / 2);
  for (const [i, gap, behind] of stack) {
    y += gap;
    put.push({ input: i.png, left: 70, top: y });
    if (behind) halo.push({ input: behind.png, left: 70, top: y });
    y += i.h;
  }
  put.push(
    {
      input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 24 24"><path d="${SPARK}" fill="${ink}"/></svg>`),
      left: 66,
      top: 50,
    },
    { input: brand.png, left: 112, top: 52 },
  );

  // The words, and under them a soft shade of their own so that they read over anything.
  const sheet = (list: Put[]) =>
    sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite(list)
      .png()
      .toBuffer();
  const [words, colors] = await Promise.all([sheet(put), halo.length ? sheet(halo) : null]);
  const shade = async (blur: number, strength: number) =>
    sharp({ create: { width: W, height: H, channels: 3, background: dark ? "#fdf6ff" : "#2b1a73" } })
      .joinChannel(await sharp(words).extractChannel("alpha").blur(blur).linear(strength, 0).raw().toBuffer(), { raw: { width: W, height: H, channels: 1 } })
      .png()
      .toBuffer();
  const veil = dark ? "#fff" : "#22146b";
  const side = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="g"><stop stop-color="${veil}" stop-opacity=".5"/><stop offset=".58" stop-color="${veil}" stop-opacity="0"/></linearGradient></defs><path fill="url(#g)" d="M0 0h${W}v${H}H0z"/></svg>`,
  );
  const shine =
    colors &&
    (await Promise.all(
      [14, 5].map((b) =>
        sharp(colors)
          .blur(b)
          .linear([1, 1, 1, b > 8 ? 2.6 : 1.5], [0, 0, 0, 0])
          .png()
          .toBuffer(),
      ),
    ));
  return sharp(at(`${scene}.webp`))
    .composite([
      { input: side },
      { input: await shade(30, 1.7) },
      { input: await shade(6, 0.7) },
      ...(shine ?? []).map((input) => ({ input })),
      { input: words },
    ])
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer();
}

/** Whose it is, the name as large as it fits, and how many lights it has. */
export function cover(t: TreeData) {
  const w = WORDS[t.lang];
  const name = plain(t.name);
  return compose({
    scene: `${t.look.sky}-${t.look.tree}`,
    dark: SKIES[t.look.sky].ink === "dark",
    small: name && w.treeOf,
    rows: name ? halves(name) : [],
    size: 84,
    lit: t.gifts.length ? w.lights(t.gifts.length) : "",
  });
}

/** The one of the first page. */
export function front(lang: Lang) {
  const [first, second] = WORDS[lang].title;
  return compose({ scene: "portada", dark: false, rows: [first], size: 124, lit: second });
}

/** So that a chat asks for it again only when something in it has changed. */
export const edition = (t: TreeData) => `${t.look.sky}-${t.look.tree}-${t.gifts.length}`;
