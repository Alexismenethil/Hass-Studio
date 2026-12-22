import { encode } from "uqr";
import { SKIES, type RGB } from "@/world/palettes";
import { nextShot, type Shot } from "@/world/poses";
import type { World } from "@/world/world";
import type { TreeData } from "./types";
import type { Words } from "./words";

/*
 * The picture that is sent: the tree as it is this very moment, in one of three
 * ways, with its owner's name, its lights, and a code that leads to it.
 */
const W = 1080;
const H = 1920;
type Ctx = CanvasRenderingContext2D;
type Faces = { serif: string; sans: string; pixel: string };
const HUES = ["#ffb27a", "#ff8fc4", "#c0a2ff", "#8fc0ff", "#7fe6cb", "#ffd976"];
const css = (c: RGB, a = 1) => `rgba(${c.map((v) => Math.round(v * 255)).join(",")},${a})`;

let faces: Faces | null = null;
async function fonts(): Promise<Faces> {
  if (faces) return faces;
  const s = getComputedStyle(document.documentElement);
  const of = (v: string) => s.getPropertyValue(v).trim();
  faces = { serif: of("--font-serif") || "Georgia", sans: of("--font-sans") || "sans-serif", pixel: of("--font-pixel") || "monospace" };
  await Promise.all(
    [`300 80px ${faces.serif}`, `400 80px ${faces.serif}`, `500 40px ${faces.sans}`, `900 60px ${faces.pixel}`].map((f) => document.fonts.load(f, "Aá9")),
  );
  return faces;
}

type Hand = { font: string; size: number; weight?: number; fill?: string | CanvasGradient; align?: CanvasTextAlign; max?: number; tight?: number };
/** Takes up the pen: how large the letters will be, if they are not to go past `max`. */
function fitted(c: Ctx, text: string, o: Hand) {
  const set = (size: number) => {
    c.font = `${o.weight ?? 300} ${size}px ${o.font}`;
    if ("letterSpacing" in c) c.letterSpacing = `${(o.tight ?? -0.03) * size}px`;
    return size;
  };
  set(o.size);
  const wide = c.measureText(text).width;
  return o.max && wide > o.max ? set((o.size * o.max) / wide) : o.size;
}
/** Writes, and says how wide it came out. Shrinks to fit if it has to. */
function write(c: Ctx, text: string, x: number, y: number, o: Hand) {
  const size = fitted(c, text, o);
  c.textAlign = o.align ?? "left";
  c.textBaseline = "alphabetic";
  c.fillStyle = o.fill ?? "#fff";
  c.fillText(text, x, y);
  return { size, wide: c.measureText(text).width };
}

/** Words made of bulbs, as on the page. */
function bulbs(c: Ctx, f: Faces, text: string, x: number, y: number, size: number, glow = true, ink?: string) {
  c.save();
  c.font = `900 ${size}px ${f.pixel}`;
  c.textBaseline = "alphabetic";
  c.textAlign = "left";
  const step = size * 0.555;
  const gap = size * 0.3;
  const wide = [...text].reduce((s, l) => s + (l === " " ? gap : step), 0);
  let at = x - wide / 2;
  [...text].forEach((l, i) => {
    if (l === " ") {
      at += gap;
      return;
    }
    const hue = HUES[i % HUES.length];
    if (glow) {
      c.shadowColor = hue;
      c.fillStyle = hue;
      for (const b of [0.7, 0.3]) {
        c.shadowBlur = size * b;
        c.fillText(l, at, y);
      }
      c.shadowBlur = size * 0.08;
    }
    c.fillStyle = ink ?? (glow ? "#fffaf0" : hue);
    c.fillText(l, at, y);
    at += step;
  });
  c.restore();
  return wide;
}

function round(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

function spark(c: Ctx, x: number, y: number, r: number, fill: string | CanvasGradient) {
  c.beginPath();
  c.moveTo(x, y - r);
  const k = 0.14;
  const tips = [
    [r, 0],
    [0, r],
    [-r, 0],
    [0, -r],
  ];
  let [px, py] = [0, -r];
  for (const [tx, ty] of tips) {
    c.bezierCurveTo(x + px * k + tx * 0.06, y + py * k + ty * 0.06, x + tx * k + px * 0.06, y + ty * k + py * 0.06, x + tx, y + ty);
    [px, py] = [tx, ty];
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

/** The code, in round dots, with the star of the tree in the middle. */
function code(c: Ctx, text: string, x: number, y: number, size: number, ink = "#17131f") {
  const { data } = encode(text, { ecc: "Q", border: 0 });
  const n = data.length;
  const u = size / n;
  c.save();
  c.fillStyle = ink;
  const eye = (r: number, col: number) => (r < 7 && col < 7) || (r < 7 && col >= n - 7) || (r >= n - 7 && col < 7);
  const mid = (n - 1) / 2;
  c.beginPath();
  for (let r = 0; r < n; r++)
    for (let k = 0; k < n; k++) {
      if (!data[r][k] || eye(r, k) || Math.hypot(r - mid, k - mid) < n * 0.105 + 0.6) continue;
      const cx = x + (k + 0.5) * u;
      const cy = y + (r + 0.5) * u;
      c.moveTo(cx + u * 0.47, cy);
      c.arc(cx, cy, u * 0.47, 0, 7);
    }
  c.fill();
  for (const [ex, ey] of [
    [0, 0],
    [n - 7, 0],
    [0, n - 7],
  ]) {
    c.lineWidth = u;
    c.strokeStyle = ink;
    round(c, x + (ex + 0.5) * u, y + (ey + 0.5) * u, u * 6, u * 6, u * 1.9);
    c.stroke();
    round(c, x + (ex + 2) * u, y + (ey + 2) * u, u * 3, u * 3, u * 1.05);
    c.fill();
  }
  const g = c.createLinearGradient(x + size * 0.4, y + size * 0.4, x + size * 0.6, y + size * 0.6);
  g.addColorStop(0, "#ff7a8a");
  g.addColorStop(0.5, "#b05cff");
  g.addColorStop(1, "#4e8dff");
  spark(c, x + size / 2, y + size / 2, n * 0.1 * u, g);
  c.restore();
}

/** A little order in the chance, so that the same card always comes out the same. */
function chance(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export type Sent = { world: World | null; t: TreeData; w: Words; link: string; shot?: Shot };

async function picture(o: Sent, w: number, h: number, how: Parameters<World["photo"]>[2]): Promise<CanvasImageSource> {
  if (o.world) return o.world.photo(w, h, { ...how, shot: o.shot });
  const i = new Image();
  i.src = "/fondo.jpg";
  await i.decode();
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const k = Math.max(w / i.width, h / i.height);
  c.getContext("2d")!.drawImage(i, (w - i.width * k) / 2, (h - i.height * k) * 0.6, i.width * k, i.height * k);
  return c;
}

const short = (link: string) => link.replace(/^https?:\/\//, "");
const count = (o: Sent) => (o.t.gifts.length ? o.w.lights(o.t.gifts.length) : null);

// —————————————————————————————————————————————— the place, all of it
async function landscape(c: Ctx, f: Faces, o: Sent) {
  const sky = SKIES[o.t.look.sky];
  const dark = sky.ink === "dark";
  const ink = dark ? "#2a2356" : "#fff";
  c.drawImage(await picture(o, W, H, { view: "poster", bars: { top: 500, bottom: 318 } }), 0, 0);
  const veil = c.createLinearGradient(0, 0, 0, 640);
  veil.addColorStop(0, dark ? "rgba(255,255,255,.4)" : "rgba(20,14,76,.46)");
  veil.addColorStop(1, dark ? "rgba(255,255,255,0)" : "rgba(20,14,76,0)");
  c.fillStyle = veil;
  c.fillRect(0, 0, W, 640);
  spark(c, W / 2, 118, 25, ink);
  c.shadowColor = dark ? "transparent" : "rgba(40,20,110,.4)";
  c.shadowBlur = 40;
  write(c, o.w.treeOf, W / 2, 218, { font: f.serif, size: 56, weight: 400, align: "center", fill: ink, tight: -0.02 });
  const hand: Hand = { font: f.serif, size: 178, align: "center", max: W - 150, fill: ink, tight: -0.04 };
  // A long name comes out smaller, and what goes under it moves up.
  const base = 246 + fitted(c, o.t.name, hand) * 0.74;
  write(c, o.t.name, W / 2, base, hand);
  c.shadowBlur = 0;
  c.shadowColor = "transparent";
  const n = count(o);
  if (n) bulbs(c, f, n, W / 2, base + 92, 66, !dark, dark ? "#7a3fd0" : undefined);
  ticket(c, f, o, 1622);
}

/** The way in: what to do, where, and the code. */
function ticket(c: Ctx, f: Faces, o: Sent, y: number) {
  c.save();
  c.shadowColor = "rgba(24,10,80,.42)";
  c.shadowBlur = 60;
  c.shadowOffsetY = 22;
  const g = c.createLinearGradient(64, y, W - 64, y + 236);
  g.addColorStop(0, "#fff3f7");
  g.addColorStop(0.5, "#faf8fc");
  g.addColorStop(1, "#eef2ff");
  c.fillStyle = g;
  round(c, 64, y, W - 128, 236, 62);
  c.fill();
  c.restore();
  write(c, o.w.invite[0], 122, y + 90, { font: f.serif, size: 61, fill: "#17131f", max: 560 });
  write(c, o.w.invite[1], 122, y + 152, { font: f.serif, size: 61, fill: "#17131f", max: 560 });
  write(c, short(o.link), 124, y + 199, { font: f.sans, size: 27, weight: 500, fill: "#5d5870", max: 580, tight: -0.01 });
  code(c, o.link, W - 64 - 28 - 180, y + 28, 180);
}

// —————————————————————————————————————————————— the snow globe
async function globe(c: Ctx, f: Faces, o: Sent) {
  const sky = SKIES[o.t.look.sky];
  const s = [sky.zenith, sky.high, sky.mid, sky.low, sky.horizon] as RGB[];
  const back = c.createLinearGradient(0, 0, 0, H);
  s.forEach((k, i) => back.addColorStop([0, 0.24, 0.52, 0.76, 1][i], css(k)));
  c.fillStyle = back;
  c.fillRect(0, 0, W, H);
  const dark = sky.ink === "dark";
  const ink = dark ? "#2a2356" : "#fff";
  // Lights out of focus, far behind.
  const luck = chance(o.t.slug.length * 977 + o.t.name.length * 131 + 7);
  c.globalCompositeOperation = dark ? "source-over" : "lighter";
  for (let i = 0; i < 46; i++) {
    const r = 14 + luck() ** 2 * 82;
    const x = luck() * W;
    const y = luck() * H;
    const hue = HUES[Math.floor(luck() * HUES.length)];
    const g = c.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, hue + "1c");
    g.addColorStop(0.8, hue + "34");
    g.addColorStop(1, hue + "00");
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }
  const x = W / 2;
  const y = 792;
  const r = 436;
  // What it lights round it.
  const halo = c.createRadialGradient(x, y, r * 0.8, x, y, r * 1.5);
  halo.addColorStop(0, dark ? "rgba(255,240,250,.7)" : "rgba(176,110,255,.62)");
  halo.addColorStop(1, dark ? "rgba(255,240,250,0)" : "rgba(176,110,255,0)");
  c.fillStyle = halo;
  c.fillRect(0, y - r * 1.5, W, r * 3);
  c.globalCompositeOperation = "source-over";

  // The foot it stands on: glazed, with a thread of gold.
  const top = y + r * 0.84;
  const foot = 1352;
  c.save();
  c.fillStyle = "rgba(24,12,70,.34)";
  c.filter = "blur(26px)";
  c.beginPath();
  c.ellipse(x, foot + 8, 400, 34, 0, 0, 7);
  c.fill();
  c.restore();
  const glaze = c.createLinearGradient(x - 390, 0, x + 390, 0);
  for (const [k, v] of [
    [0, "#6d58c8"],
    [0.16, "#b7a3f2"],
    [0.34, "#fbf6ff"],
    [0.52, "#e9ddfb"],
    [0.8, "#a48ce6"],
    [1, "#6550bd"],
  ] as const)
    glaze.addColorStop(k, v);
  c.fillStyle = glaze;
  c.beginPath();
  c.moveTo(x - 292, top);
  c.bezierCurveTo(x - 318, top + 84, x - 372, foot - 96, x - 384, foot - 34);
  c.quadraticCurveTo(x - 388, foot, x - 350, foot + 10);
  c.quadraticCurveTo(x, foot + 48, x + 350, foot + 10);
  c.quadraticCurveTo(x + 388, foot, x + 384, foot - 34);
  c.bezierCurveTo(x + 372, foot - 96, x + 318, top + 84, x + 292, top);
  c.closePath();
  c.fill();
  c.strokeStyle = "rgba(255,255,255,.7)";
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(x - 381, foot - 46);
  c.quadraticCurveTo(x, foot - 6, x + 381, foot - 46);
  c.stroke();
  const gold = c.createLinearGradient(x - 300, 0, x + 300, 0);
  for (const [k, v] of [
    [0, "#a9713a"],
    [0.3, "#ffe9b0"],
    [0.55, "#e7b266"],
    [0.75, "#fff0c4"],
    [1, "#a06a36"],
  ] as const)
    gold.addColorStop(k, v);

  // The glass, and the place inside.
  const inside = Math.round(r * 2 + 20);
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.clip();
  c.drawImage(await picture(o, inside, inside, { view: "poster", bars: { top: 52, bottom: 96 } }), x - inside / 2, y - inside / 2);
  const edge = c.createRadialGradient(x, y, r * 0.66, x, y, r);
  edge.addColorStop(0, "rgba(90,60,190,0)");
  edge.addColorStop(0.72, "rgba(90,60,190,.16)");
  edge.addColorStop(0.93, "rgba(236,222,255,.42)");
  edge.addColorStop(1, "rgba(255,255,255,.9)");
  c.fillStyle = edge;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  // Snow that is still falling, some of it very near.
  for (let i = 0; i < 74; i++) {
    const a = luck() * 6.283;
    const d = Math.sqrt(luck()) * r * 0.97;
    const q = 1.6 + luck() ** 3 * 11;
    c.globalAlpha = q > 6 ? 0.55 : 0.92;
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, q, 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
  // A window, far away, on the glass.
  c.save();
  c.filter = "blur(7px)";
  c.lineCap = "round";
  c.strokeStyle = "rgba(255,255,255,.74)";
  c.lineWidth = 27;
  c.beginPath();
  c.arc(x, y, r * 0.885, Math.PI * 1.08, Math.PI * 1.34);
  c.stroke();
  c.lineWidth = 15;
  c.beginPath();
  c.arc(x, y, r * 0.885, Math.PI * 1.39, Math.PI * 1.43);
  c.stroke();
  c.strokeStyle = "rgba(255,206,240,.5)";
  c.lineWidth = 17;
  c.beginPath();
  c.arc(x, y, r * 0.915, Math.PI * 0.1, Math.PI * 0.3);
  c.stroke();
  c.restore();
  c.restore();
  c.strokeStyle = "rgba(255,255,255,.86)";
  c.lineWidth = 4;
  c.beginPath();
  c.arc(x, y, r - 1, 0, 7);
  c.stroke();

  // The ring that holds it.
  c.strokeStyle = gold;
  c.lineWidth = 24;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x - 288, top + 6);
  c.quadraticCurveTo(x, top + 74, x + 288, top + 6);
  c.stroke();
  c.strokeStyle = "rgba(255,255,255,.55)";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x - 284, top);
  c.quadraticCurveTo(x, top + 67, x + 284, top);
  c.stroke();

  write(c, o.t.name, x, foot - 54, { font: f.serif, size: 90, weight: 400, align: "center", max: 540, fill: "#3b2a7c", tight: -0.035 });
  c.shadowColor = dark ? "transparent" : "rgba(40,20,110,.4)";
  c.shadowBlur = 40;
  spark(c, x, 112, 25, ink);
  write(c, `${o.w.invite[0]} ${o.w.invite[1]}`, x, 214, { font: f.serif, size: 66, align: "center", fill: ink, max: W - 150 });
  c.shadowBlur = 0;
  c.shadowColor = "transparent";
  const n = count(o);
  if (n) bulbs(c, f, n, x, 314, 60, !dark, dark ? "#7a3fd0" : undefined);
  // The code, on a card of its own.
  c.save();
  c.shadowColor = "rgba(24,10,80,.34)";
  c.shadowBlur = 50;
  c.shadowOffsetY = 18;
  c.fillStyle = "#fbf9fd";
  round(c, x - 128, 1478, 256, 256, 56);
  c.fill();
  c.restore();
  code(c, o.link, x - 98, 1508, 196);
  const low = sky.horizon as RGB;
  const bright = low[0] * 0.3 + low[1] * 0.6 + low[2] * 0.1 > 0.62;
  write(c, short(o.link), x, 1800, { font: f.sans, size: 32, weight: 500, align: "center", fill: bright ? "#3a2c66" : ink, max: W - 160, tight: -0.01 });
}

// —————————————————————————————————————————————— a postcard, of paper
async function paper(c: Ctx, f: Faces, o: Sent) {
  c.fillStyle = "#f7f5f3";
  c.fillRect(0, 0, W, H);
  for (const [gx, gy, gr, k] of [
    [0, 0, 900, "255,214,232"],
    [W, 0, 820, "214,226,255"],
    [W, H, 900, "232,216,255"],
    [0, H, 800, "255,228,208"],
  ] as const) {
    const g = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
    g.addColorStop(0, `rgba(${k},.85)`);
    g.addColorStop(1, `rgba(${k},0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }
  // The studio's arch, open onto the lake.
  const arch = (d: number) => {
    const [l, t, r, b] = [90 - d, 96 - d, W - 90 + d, 1330 + d];
    const q = (r - l) / 2;
    c.beginPath();
    c.moveTo(l, b - 46);
    c.lineTo(l, t + q);
    c.arc(l + q, t + q, q, Math.PI, 0);
    c.lineTo(r, b - 46);
    c.quadraticCurveTo(r, b, r - 46, b);
    c.lineTo(l + 46, b);
    c.quadraticCurveTo(l, b, l, b - 46);
    c.closePath();
  };
  c.save();
  c.shadowColor = "rgba(50,24,110,.34)";
  c.shadowBlur = 70;
  c.shadowOffsetY = 26;
  c.fillStyle = "#fff";
  arch(14);
  c.fill();
  c.restore();
  c.save();
  arch(0);
  c.clip();
  c.drawImage(await picture(o, W - 180, 1234, { view: "poster", bars: { top: 128, bottom: 46 } }), 90, 96);
  c.restore();
  const ring = c.createLinearGradient(90, 96, W - 90, 1330);
  ["#ff9466", "#ff5fae", "#9a6bff", "#4e8dff", "#35d3b2"].forEach((k, i) => ring.addColorStop(i / 4, k));
  c.strokeStyle = ring;
  c.lineWidth = 5;
  arch(14);
  c.stroke();

  const ink = "#17131f";
  const hand: Hand = { font: f.serif, size: 150, fill: ink, max: 600, tight: -0.045 };
  const size = fitted(c, o.t.name, hand);
  write(c, o.w.treeOf, 90, 1572 - size * 0.74, { font: f.serif, size: 52, weight: 400, fill: "#5d5870", tight: -0.02 });
  write(c, o.t.name, 84, 1592, hand);
  const n = count(o);
  c.save();
  if (n) {
    const wide = [...n].reduce((s, l) => s + (l === " " ? 17 : 32), 0);
    bulbs(c, f, n, 92 + wide / 2, 1668, 58, false, "#8a4be0");
  }
  c.restore();
  write(c, `${o.w.invite[0]} ${o.w.invite[1]}`, 90, 1752, { font: f.serif, size: 45, weight: 400, fill: ink, max: 600, tight: -0.02 });
  write(c, short(o.link), 91, 1802, { font: f.sans, size: 29, weight: 500, fill: "#5d5870", max: 600, tight: -0.01 });
  code(c, o.link, W - 90 - 246, 1556, 246);

  // The mark of the post, over the edge of the picture.
  c.save();
  c.translate(W - 90 - 123, 1420);
  c.rotate(-0.16);
  c.strokeStyle = "#8a4be0";
  c.fillStyle = "#8a4be0";
  c.globalAlpha = 0.78;
  c.lineWidth = 4;
  c.beginPath();
  c.arc(0, 0, 92, 0, 7);
  c.stroke();
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, 62, 0, 7);
  c.stroke();
  const year = String(new Date().getFullYear());
  write(c, year, 0, 13, { font: f.pixel, size: 44, weight: 900, align: "center", fill: "#8a4be0", tight: -0.04 });
  const round2 = `${o.w.stamp.toUpperCase()} · DESTELLO · `;
  c.font = `500 21px ${f.sans}`;
  if ("letterSpacing" in c) c.letterSpacing = "0px";
  c.textAlign = "center";
  [...round2].forEach((l, i) => {
    c.save();
    c.rotate((i / round2.length) * Math.PI * 2 - 1.15);
    c.fillText(l, 0, -70);
    c.restore();
  });
  c.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    for (let x = -96; x >= -300; x -= 6) {
      const y = -42 + i * 28 + Math.sin(x * 0.055) * 8;
      if (x === -96) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.globalAlpha = 0.5;
    c.stroke();
  }
  c.restore();
}

/** Who is in the photo, and how: another pose every time. */
export const pose = (t: TreeData) => nextShot(t.look.around.includes("fogata"));

/** Draws one of them. */
export async function postcard(which: 0 | 1 | 2, o: Sent): Promise<HTMLCanvasElement> {
  const f = await fonts();
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const c = out.getContext("2d")!;
  await [landscape, globe, paper][which](c, f, o);
  return out;
}

export const jpeg = (c: HTMLCanvasElement) =>
  new Promise<Blob>((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/jpeg", 0.93));
