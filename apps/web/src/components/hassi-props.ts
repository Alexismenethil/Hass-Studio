/*
 * What Hassi wears, holds and plays with: pixel sunglasses, a hat for the
 * holidays, a mug of coffee, a butterfly of light and soap bubbles. Each is a
 * still picture on a layer of its own that the compositor carries about, so an
 * act costs a phone next to nothing (components/mascot.tsx stages them; their
 * looks are in styles/mascot.css).
 *
 * Paths are in Hassi's own units: the button that holds it is -1..1, y up.
 */

export type Point = [x: number, y: number];

/** Sunglasses in fat pixels, like the ones that drop from the sky in the old meme. */
export const GLASSES = (() => {
  const rows: [y: number, from: number, to: number][] = [
    [0, 0, 26],
    [1, 0, 26],
    [2, 2, 12],
    [2, 14, 24],
    [3, 2, 12],
    [3, 14, 24],
    [4, 3, 11],
    [4, 15, 23],
    [5, 4, 10],
    [5, 16, 22],
  ];
  const cells = (list: typeof rows) => list.map(([y, a, b]) => `M${a} ${y}h${b - a}v1h${a - b}z`).join("");
  const glints: typeof rows = [
    [2, 5, 6],
    [3, 4, 5],
    [2, 8, 9],
    [3, 7, 8],
    [4, 6, 7],
    [2, 17, 18],
    [3, 16, 17],
    [2, 20, 21],
    [3, 19, 20],
    [4, 18, 19],
  ];
  return `<svg viewBox="0 0 26 6" shape-rendering="crispEdges"><path fill="#131218" d="${cells(rows)}"/><path fill="#fff" d="${cells(glints)}"/></svg>`;
})();

/** The holiday hat, drawn around the head's own middle: 100 to one of its units, y down. */
export const HAT = `<svg viewBox="-70 -116 140 92"><defs>
<linearGradient id="hh-a" x1="0" y1="0" x2="1" y2="0.7"><stop offset="0" stop-color="#ff7d8c"/><stop offset="0.45" stop-color="#ef3357"/><stop offset="1" stop-color="#b4143f"/></linearGradient>
<linearGradient id="hh-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="0.6" stop-color="#fbf8ff"/><stop offset="1" stop-color="#cfc6ec"/></linearGradient>
<radialGradient id="hh-c" cx="0.36" cy="0.3" r="0.8"><stop offset="0" stop-color="#fff"/><stop offset="0.55" stop-color="#f7f3ff"/><stop offset="1" stop-color="#c9bfe8"/></radialGradient></defs>
<path fill="url(#hh-a)" d="M-37-44C-38-76-22-107 4-108C30-109 52-92 57-66C58-60 50-58 47-64C43-73 36-77 32-74C36-66 38-56 37-44Z"/>
<path fill="none" stroke="#8f0f34" stroke-opacity="0.35" stroke-width="3" stroke-linecap="round" d="M31-73C25-82 15-88 5-89"/>
<path fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="5" stroke-linecap="round" d="M-29-68C-25-85-15-97-2-100"/>
<circle cx="54" cy="-61" r="10.5" fill="url(#hh-c)"/>
<path fill="url(#hh-b)" d="M-45-39C-50-49-41-56-35-53C-34-61-23-64-18-59C-14-67-3-68 1-62C6-68 17-66 20-59C26-64 36-60 36-52C44-55 50-47 45-39C47-31 38-27 33-32C28-26 20-28 18-35C13-30 4-32 1-38C-3-32-13-31-17-36C-20-28-29-27-33-32C-39-27-47-31-45-39Z"/></svg>`;

/** A white mug with the studio's pearl on it. */
export const MUG = `<svg viewBox="0 0 104 84"><defs>
<linearGradient id="hm-a" x1="0" y1="0" x2="1" y2="0.3"><stop offset="0" stop-color="#fff"/><stop offset="0.6" stop-color="#f4f1fb"/><stop offset="1" stop-color="#cdc6e2"/></linearGradient>
<linearGradient id="hm-p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb08a"/><stop offset="0.35" stop-color="#ff7fbc"/><stop offset="0.65" stop-color="#a98bff"/><stop offset="1" stop-color="#6fb4ff"/></linearGradient></defs>
<path fill="none" stroke="#d9d3ea" stroke-width="10" d="M74 28c26-6 27 34-2 32"/>
<path fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" d="M76 27c20-4 22 24 6 31"/>
<path fill="url(#hm-a)" d="M10 14h66v46c0 14-10 23-24 23H34C20 83 10 74 10 60Z"/>
<ellipse cx="43" cy="14" rx="33" ry="8" fill="#e6e0f3"/><ellipse cx="43" cy="14.6" rx="28.5" ry="5.8" fill="#6d3f2a"/>
<path fill="none" stroke="#b9805f" stroke-width="2" stroke-linecap="round" d="M24 14.4c5-3 15-4 22-3.4"/>
<circle cx="43" cy="48" r="13" fill="url(#hm-p)"/><circle cx="38.5" cy="43" r="4" fill="#fff" fill-opacity="0.85"/></svg>`;
/** Its steam: two curls that rise one after the other. */
export const STEAM = `<i></i><i></i>`;

const WING = (id: string) => `<svg viewBox="0 0 60 84"><defs>
<linearGradient id="${id}" x1="0.1" y1="0.9" x2="0.9" y2="0.1"><stop offset="0" stop-color="#7fd4ff"/><stop offset="0.35" stop-color="#8f8bff"/><stop offset="0.68" stop-color="#ff7fc4"/><stop offset="1" stop-color="#ffb37a"/></linearGradient></defs>
<path fill="url(#${id})" stroke="#fff" stroke-width="2.4" stroke-linejoin="round" d="M3 43C4 16 26 2 44 5C60 8 60 28 44 37C34 42 20 43 8 44C26 45 42 52 40 66C37 80 14 77 3 47Z"/>
<circle cx="43" cy="18" r="5" fill="#fff" fill-opacity="0.85"/><circle cx="31" cy="27" r="3" fill="#fff" fill-opacity="0.6"/><circle cx="28" cy="62" r="3.4" fill="#fff" fill-opacity="0.75"/></svg>`;
/** A butterfly of the same light: two wings that beat on their own, and a little body. */
export const BUTTERFLY = `<b class="fw is-l">${WING("hw-l")}</b><b class="fw">${WING("hw-r")}</b><svg class="fb" viewBox="0 0 24 46"><path fill="none" stroke="#2b2540" stroke-width="1.8" stroke-linecap="round" d="M11.4 13C9 7 6 4 3 3M12.6 13C15 7 18 4 21 3"/><rect x="9.6" y="12" width="4.8" height="29" rx="2.4" fill="#2b2540"/></svg>`;

/** A soap bubble: a film of the prism, thickest at the rim, and two windows of light. */
export const SOAP = `<i class="soap-film"></i><i class="soap-light"></i>`;

/**
 * Keyframes for a thing that follows a path, `n` steps of it, `half` being half
 * the button in pixels. Straight from one to the next, so the compositor plays
 * the curve by itself.
 */
export function along(
  path: (k: number) => Point,
  half: number,
  n: number,
  extra: (k: number) => { turn?: number; size?: number; opacity?: number } = () => ({}),
): Keyframe[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const k = i / n;
    const [x, y] = path(k);
    const { turn = 0, size = 1, opacity = 1 } = extra(k);
    return {
      offset: k,
      opacity,
      transform: `translate3d(${(x * half).toFixed(1)}px,${(-y * half).toFixed(1)}px,0) rotate(${turn.toFixed(1)}deg) scale(${size.toFixed(3)})`,
    };
  });
}

/** Juggled from hand to hand, over its head: once round, there and back. */
export const juggled = (k: number): Point => {
  const u = ((k % 1) + 1) % 1;
  const there = u < 0.5;
  const h = there ? u * 2 : u * 2 - 1;
  return [(there ? 1 : -1) * (-0.72 + 1.44 * h), -0.06 + 1.62 * 4 * h * (1 - h)];
};

/** A butterfly's way in: round it once and a bit, closing on `to`. */
export const flutterIn = (to: Point, dir: number) => (k: number): Point => {
  const r = Math.pow(1 - k, 0.85) * 1.75;
  const a = 0.5 + dir * 0.35 + dir * Math.PI * 2.6 * k;
  const shiver = Math.sin(k * 34) * 0.05 * (1 - k);
  return [to[0] + Math.cos(a) * r, to[1] + Math.sin(a) * r * 0.72 + shiver];
};
/** …and off again, up and away to one side. */
export const flutterOut = (from: Point, dir: number) => (k: number): Point => [
  from[0] + dir * (Math.pow(k, 1.3) * 1.7 + Math.sin(k * 15) * 0.1 * k),
  from[1] + k * 1.35 + Math.sin(k * 21) * 0.09,
];

/** The holidays, by the visitor's own calendar: from 8 December to Epiphany. */
export function holidays(d = new Date()): "christmas" | "newyear" | null {
  const m = d.getMonth();
  const day = d.getDate();
  if ((m === 11 && day === 31) || (m === 0 && day <= 2)) return "newyear";
  return (m === 11 && day >= 8) || (m === 0 && day <= 6) ? "christmas" : null;
}
