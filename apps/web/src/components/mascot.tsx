"use client";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type { Locale } from "@/lib/content";

/*
 * Burbu, the studio's mascot: a soap bubble with a face.
 *
 * It blinks, looks at the pointer (or around, when nobody is there), smiles
 * when the pointer is on it and loves it if the pointer stays; a poke squashes
 * it like jelly and makes it giggle, four quick pokes make it dizzy, and it can
 * be picked up and thrown, after which it bounces home. Left alone for a while
 * it falls asleep.
 *
 * The face is an SVG with every expression drawn once; the controller shows
 * one pair of eyes and one mouth at a time. The body is CSS glass, or nothing
 * where a shader draws the glass (the opening), which then reads the jelly
 * from state().
 */

export type Mood =
  | "idle"
  | "listen"
  | "happy"
  | "poke"
  | "giggle"
  | "dizzy"
  | "love"
  | "wow"
  | "sleepy"
  | "pixel"
  | "sad"
  | "oops"
  | "wink";

type Fx = "hearts" | "sparks" | "stars";

export type MascotHandle = {
  /** The drag offset (px) and the jelly (x and y scale), for a body drawn elsewhere. */
  state(): { x: number; y: number; sx: number; sy: number };
  /** Looks that way: x right, y down, about -1..1. */
  look(x: number, y: number): void;
  /** A face for a while, then another (or back to rest). */
  feel(mood: Mood, ms?: number, then?: [Mood, number]): void;
  /** The face it rests in. */
  rest(mood: Mood): void;
  say(text: string, ms?: number): void;
  burst(kind?: Fx, n?: number): void;
  /** Wobbles the jelly. */
  kick(amount: number): void;
  /** Lets it float up and down by itself. */
  float(on: boolean): void;
};

export const SAYINGS = {
  es: {
    name: "Burbu",
    label: "Burbu, la mascota de HASS Studio. Tócala para saludar.",
    hello: "¡Hola! Soy Burbu",
    poke: ["¡Jiji!", "¡Cosquillas!", "¡Boop!", "¡Otra vez!", "¡Hola, hola!", "¡Ay, qué rico!"],
    dizzy: "Me mareo…",
    fly: "¡Wiii!",
    wake: "¡Uy! Me dormí",
    love: "¡Qué lindo!",
    ooh: "¡Ooh!",
    contact: "¡Hola! Soy Burbu. ¿Me cuentas tu idea?",
    listening: "¡Genial! Te escucho",
    missing: "Falta un poquito…",
    sending: "Enviando…",
    sent: "¡Recibido! Te respondo pronto",
    error: "Uy, algo falló",
  },
  en: {
    name: "Burbu",
    label: "Burbu, HASS Studio's mascot. Tap to say hi.",
    hello: "Hi! I'm Burbu",
    poke: ["Hehe!", "That tickles!", "Boop!", "Again!", "Hello, hello!", "Ooh, nice!"],
    dizzy: "So dizzy…",
    fly: "Wheee!",
    wake: "Oops, I dozed off",
    love: "Aww!",
    ooh: "Ooh!",
    contact: "Hi! I'm Burbu. Tell me your idea?",
    listening: "Yay! I'm listening",
    missing: "Almost there…",
    sending: "Sending…",
    sent: "Got it! Talk soon",
    error: "Oops, something failed",
  },
};

/** Which eyes and which mouth make each face. */
const FACES: Record<Mood, [string, string]> = {
  idle: ["open", "smile"],
  listen: ["open", "smile"],
  happy: ["happy", "open"],
  poke: ["squeeze", "o"],
  giggle: ["happy", "cat"],
  dizzy: ["spiral", "wave"],
  love: ["heart", "cat"],
  wow: ["wide", "o"],
  sleepy: ["closed", "o"],
  pixel: ["pixel", "flat"],
  sad: ["sad", "frown"],
  oops: ["wide", "wave"],
  wink: ["wink", "cat"],
};

const ICONS: Record<Fx, string> = {
  hearts:
    "M12 21s-7.5-4.6-9.6-9.2C.8 8.2 3 4.5 6.6 4.5c2.2 0 3.8 1.2 5.4 3.1 1.6-1.9 3.2-3.1 5.4-3.1 3.6 0 5.8 3.7 4.2 7.3C19.5 16.4 12 21 12 21Z",
  sparks: "M12 1.5c.7 6 4.5 9.8 10.5 10.5-6 .7-9.8 4.5-10.5 10.5-.7-6-4.5-9.8-10.5-10.5 6-.7 9.8-4.5 10.5-10.5Z",
  stars: "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8Z",
};
const TINTS = ["#ff6fa6", "#b593ff", "#7fa8ff", "#ff9f7a", "#4fd3b6", "#ffbf3f"];

const EYES: [number, number][] = [
  [73, 104],
  [127, 104],
];

/** A spiral for dizzy eyes, written out once (the same on the server and the client). */
function spiral(cx: number, cy: number) {
  let d = "";
  for (let i = 0; i <= 56; i++) {
    const t = i / 56;
    const a = t * 2.3 * Math.PI * 2;
    const r = 1.4 + t * 10.2;
    d += (i ? "L" : "M") + (cx + Math.cos(a) * r).toFixed(1) + " " + (cy + Math.sin(a) * r).toFixed(1);
  }
  return d;
}

function heart(cx: number, cy: number) {
  const p = (x: number, y: number) => (cx + x).toFixed(1) + " " + (cy + y).toFixed(1);
  return (
    "M" + p(0, 10) +
    "C" + p(-3.5, 7.5) + " " + p(-14, 1) + " " + p(-14, -5) +
    "C" + p(-14, -11) + " " + p(-7, -14) + " " + p(0, -7.5) +
    "C" + p(7, -14) + " " + p(14, -11) + " " + p(14, -5) +
    "C" + p(14, 1) + " " + p(3.5, 7.5) + " " + p(0, 10) + "Z"
  );
}

function pixels(cx: number, cy: number) {
  return [
    [-8, -8],
    [1, -8],
    [-8, 1],
    [1, 1],
  ]
    .map(([x, y]) => "M" + (cx + x) + " " + (cy + y) + "h7v7h-7z")
    .join("");
}

/** The face: every expression, drawn once. Eyes look about with --lx and --ly. */
function Face() {
  return (
    <svg className="pet-face" viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <radialGradient id="pet-blush">
          <stop offset="0" stopColor="#ff7eab" stopOpacity="0.72" />
          <stop offset="1" stopColor="#ff7eab" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="pet-look">
        <ellipse className="pet-blush" cx="52" cy="124" rx="17" ry="10" fill="url(#pet-blush)" />
        <ellipse className="pet-blush" cx="148" cy="124" rx="17" ry="10" fill="url(#pet-blush)" />
        <g className="pet-eyes">
          <g className="pet-e is-on" data-k="open">
            {EYES.map(([x, y]) => (
              <g key={x} className="pet-eye">
                <ellipse cx={x} cy={y} rx="10.5" ry="14" />
                <circle className="pet-shine" cx={x - 4} cy={y - 6} r="4.2" />
                <circle className="pet-shine" cx={x + 4} cy={y + 6.5} r="2" />
              </g>
            ))}
          </g>
          <g className="pet-e pet-line" data-k="happy">
            {EYES.map(([x, y]) => (
              <path key={x} d={`M${x - 11} ${y + 4}Q${x} ${y - 12} ${x + 11} ${y + 4}`} />
            ))}
          </g>
          <g className="pet-e pet-line" data-k="squeeze">
            <path d="M64 95L82 104L64 113" />
            <path d="M136 95L118 104L136 113" />
          </g>
          <g className="pet-e pet-line pet-spin" data-k="spiral">
            {EYES.map(([x, y]) => (
              <path key={x} d={spiral(x, y)} />
            ))}
          </g>
          <g className="pet-e pet-hearts" data-k="heart">
            {EYES.map(([x, y]) => (
              <path key={x} d={heart(x, y)} />
            ))}
          </g>
          <g className="pet-e" data-k="wide">
            {EYES.map(([x, y]) => (
              <g key={x} className="pet-eye">
                <circle cx={x} cy={y} r="13" />
                <circle className="pet-shine" cx={x - 4.5} cy={y - 5.5} r="5" />
                <circle className="pet-shine" cx={x + 4.5} cy={y + 6} r="2.3" />
              </g>
            ))}
          </g>
          <g className="pet-e pet-line" data-k="closed">
            {EYES.map(([x, y]) => (
              <path key={x} d={`M${x - 11} ${y - 1}Q${x} ${y + 9} ${x + 11} ${y - 1}`} />
            ))}
          </g>
          <g className="pet-e pet-pixel" data-k="pixel">
            <path className="pet-px-a" d={pixels(73, 104) + pixels(127, 104)} />
            <path className="pet-px-b" d={pixels(73, 104) + pixels(127, 104)} />
            <path d={pixels(73, 104) + pixels(127, 104)} />
          </g>
          <g className="pet-e" data-k="sad">
            {EYES.map(([x, y]) => (
              <g key={x} className="pet-eye">
                <ellipse cx={x} cy={y + 2} rx="10" ry="12" />
                <circle className="pet-shine" cx={x - 3.5} cy={y - 3} r="3.6" />
              </g>
            ))}
            <path className="pet-brow" d="M61 90L80 84" />
            <path className="pet-brow" d="M139 90L120 84" />
            <path className="pet-tear" d="M134 117q5 7 0 10.5q-5 -3.5 0 -10.5Z" />
          </g>
          <g className="pet-e" data-k="wink">
            <g className="pet-eye">
              <ellipse cx="73" cy="104" rx="10.5" ry="14" />
              <circle className="pet-shine" cx="69" cy="98" r="4.2" />
              <circle className="pet-shine" cx="77" cy="110.5" r="2" />
            </g>
            <path className="pet-wink" d="M116 108Q127 92 138 108" />
          </g>
        </g>
        <g className="pet-mouths">
          <path className="pet-m pet-line is-on" data-k="smile" d="M92.5 120Q100 127.5 107.5 120" />
          <path className="pet-m pet-line" data-k="cat" d="M89 119.5Q94.5 126.5 100 120.5Q105.5 126.5 111 119.5" />
          <g className="pet-m" data-k="open">
            <path d="M90 118.5Q100 121 110 118.5Q109 133 100 133Q91 133 90 118.5Z" />
            <path className="pet-tongue" d="M94.5 129Q100 125 105.5 129Q103 133 100 133Q97 133 94.5 129Z" />
          </g>
          <ellipse className="pet-m" data-k="o" cx="100" cy="124" rx="4.8" ry="5.8" />
          <path className="pet-m pet-line" data-k="wave" d="M88 124Q94 118.5 100 124Q106 129.5 112 124" />
          <path className="pet-m pet-line" data-k="flat" d="M93 123H107" />
          <path className="pet-m pet-line" data-k="frown" d="M92.5 127Q100 119.5 107.5 127" />
        </g>
      </g>
    </svg>
  );
}

const REST = { x: 0, y: 0, sx: 1, sy: 1 };
type Controller = MascotHandle & {
  hover(on: boolean): void;
  poke(): void;
  grab(e: PointerEvent): void;
  drag(e: PointerEvent): void;
  drop(e: PointerEvent, cancel?: boolean): void;
  dragged(): boolean;
  dispose(): void;
};

function alive(el: HTMLElement, o: { locale: Locale; bob: boolean; calm: boolean }): Controller {
  const move = el.querySelector<HTMLElement>(".pet-move")!;
  const shape = el.querySelector<HTMLElement>(".pet-shape")!;
  const fx = el.querySelector<HTMLElement>(".pet-fx")!;
  const bubble = el.querySelector<HTMLElement>(".pet-say")!;
  const eyes = Array.from(el.querySelectorAll<SVGElement>(".pet-e"));
  const mouths = Array.from(el.querySelectorAll<SVGElement>(".pet-m"));
  const words = SAYINGS[o.locale];
  const calm = o.calm;
  let bob = o.bob;
  const now = () => performance.now();

  // Faces: one it rests in, and one for a while on top of it.
  let rest: Mood = "idle";
  let hovered = false;
  let sleeping = false;
  let temp: { mood: Mood; until: number; then?: [Mood, number] } | null = null;
  let shown = "";
  const show = (t: number) => {
    if (temp && t >= temp.until) {
      const then = temp.then;
      temp = then ? { mood: then[0], until: t + then[1] } : null;
    }
    const mood = temp ? temp.mood : hovered ? "happy" : sleeping ? "sleepy" : rest;
    if (mood === shown) return;
    shown = mood;
    el.dataset.mood = mood;
    const [e, m] = FACES[mood];
    eyes.forEach((g) => g.classList.toggle("is-on", g.dataset.k === e));
    mouths.forEach((g) => g.classList.toggle("is-on", g.dataset.k === m));
  };
  const feel = (mood: Mood, ms = 900, then?: [Mood, number]) => {
    temp = { mood, until: now() + ms, then };
    show(now());
  };

  // Words.
  let sayUntil = 0;
  const say = (text: string, ms = 1900) => {
    bubble.textContent = text;
    bubble.classList.remove("is-on");
    void bubble.offsetWidth;
    bubble.classList.add("is-on");
    sayUntil = now() + ms;
  };

  // Little things that pop out of it.
  const burst = (kind: Fx = "sparks", n = 5) => {
    if (calm) return;
    const size = el.offsetWidth || 160;
    for (let i = 0; i < n; i++) {
      const s = document.createElement("span");
      s.className = "pet-bit";
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      const d = size * (0.5 + Math.random() * 0.36);
      s.style.setProperty("--x", (Math.cos(a) * d).toFixed(0) + "px");
      s.style.setProperty("--y", (Math.sin(a) * d * 0.9).toFixed(0) + "px");
      s.style.setProperty("--r", ((Math.random() - 0.5) * 80).toFixed(0) + "deg");
      s.style.setProperty("--s", (0.7 + Math.random() * 0.6).toFixed(2));
      s.style.animationDelay = i * 40 + "ms";
      s.style.color = TINTS[(Math.random() * TINTS.length) | 0];
      s.innerHTML = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="' + ICONS[kind] + '"/></svg>';
      s.addEventListener("animationend", () => s.remove(), { once: true });
      fx.appendChild(s);
    }
  };

  // Alive: anything that happens wakes it up.
  let lastActive = now();
  const active = () => {
    lastActive = now();
    if (!sleeping) return;
    sleeping = false;
    feel("wow", 650, ["giggle", 900]);
    say(words.wake);
  };

  // Jelly and the throw: springs, so it overshoots and settles.
  const jelly = { j: 0, v: 0 };
  const off = { x: 0, y: 0, vx: 0, vy: 0 };
  const kick = (amount: number) => {
    if (!calm) jelly.v += amount;
  };

  // Where it looks.
  const gaze = { x: 0, y: 0, tx: 0, ty: 0, last: -1e9, wander: 0 };
  const look = (x: number, y: number) => {
    const l = Math.hypot(x, y);
    const k = l > 1 ? 1 / l : 1;
    gaze.tx = x * k;
    gaze.ty = y * k;
    gaze.last = now();
  };
  const ptr = { x: 0, y: 0, fresh: false };
  const watch = (e: PointerEvent) => {
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    ptr.fresh = true;
    active();
  };
  window.addEventListener("pointermove", watch, { passive: true });
  window.addEventListener("pointerdown", watch, { passive: true });

  // Pokes: a few quick ones make it dizzy.
  let clicks: number[] = [];
  const poke = () => {
    const t = now();
    active();
    // Already dizzy: it only wobbles and sees more stars.
    if (temp && temp.mood === "dizzy" && t < temp.until) {
      kick(2.4);
      burst("stars", 3);
      return;
    }
    clicks = clicks.filter((c) => t - c < 1500);
    clicks.push(t);
    kick(3.4);
    if (clicks.length >= 4) {
      clicks = [];
      feel("dizzy", 2400, ["giggle", 900]);
      burst("stars", 7);
      say(words.dizzy, 2000);
      return;
    }
    feel("poke", 300, ["giggle", 1100]);
    burst(Math.random() < 0.5 ? "hearts" : "sparks", 3 + ((Math.random() * 3) | 0));
    if (Math.random() < 0.6) say(words.poke[(Math.random() * words.poke.length) | 0]);
  };

  // Hover: a smile, and love if the pointer stays.
  let hoverAt = 0;
  let loved = false;
  const hover = (on: boolean) => {
    active();
    hovered = on;
    if (on) {
      hoverAt = now();
      loved = false;
      kick(1.4);
    }
    show(now());
  };

  // Picking it up and throwing it.
  const hand = { id: -1, x0: 0, y0: 0, ox: 0, oy: 0, lx: 0, ly: 0, lt: 0, vx: 0, vy: 0, moved: false, was: false };
  const rubber = (d: number) => d / (1 + Math.abs(d) / 300);
  const grab = (e: PointerEvent) => {
    if (e.button > 0) return;
    hand.id = e.pointerId;
    hand.x0 = hand.lx = e.clientX;
    hand.y0 = hand.ly = e.clientY;
    hand.lt = now();
    hand.ox = off.x;
    hand.oy = off.y;
    hand.vx = hand.vy = 0;
    hand.moved = false;
    hand.was = false;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* Not every pointer can be captured; it still works without. */
    }
  };
  const drag = (e: PointerEvent) => {
    if (hand.id !== e.pointerId) return;
    const dx = e.clientX - hand.x0;
    const dy = e.clientY - hand.y0;
    if (!hand.moved && Math.hypot(dx, dy) > 7) {
      hand.moved = true;
      feel("wow", 60000);
      kick(1.8);
    }
    if (!hand.moved || calm) return;
    const t = now();
    const dt = Math.max(8, t - hand.lt) / 1000;
    hand.vx = hand.vx * 0.4 + ((e.clientX - hand.lx) / dt) * 0.6;
    hand.vy = hand.vy * 0.4 + ((e.clientY - hand.ly) / dt) * 0.6;
    hand.lx = e.clientX;
    hand.ly = e.clientY;
    hand.lt = t;
    off.x = hand.ox + rubber(dx);
    off.y = hand.oy + rubber(dy);
  };
  const drop = (e: PointerEvent, cancel = false) => {
    if (hand.id !== e.pointerId) return;
    hand.id = -1;
    if (!hand.moved) return;
    hand.was = !cancel;
    hand.moved = false;
    off.vx = Math.max(-3000, Math.min(3000, hand.vx * 0.5));
    off.vy = Math.max(-3000, Math.min(3000, hand.vy * 0.5));
    feel("wow", 380, ["giggle", 1000]);
    kick(-2.6);
    if (Math.hypot(off.x, off.y) > 60) say(words.fly, 1300);
  };

  // The loop, only while it can be seen.
  let raf = 0;
  let last = now();
  let seen = true;
  let blinkAt = now() + 1600 + Math.random() * 1800;
  let blinkEnd = 0;
  let blinking = false;
  let twice = false;
  let zAt = 0;
  let sx = 1;
  let sy = 1;
  let lx = "";
  let ly = "";
  const step = (t: number) => {
    raf = 0;
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;

    // The pointer, measured from its own middle once a frame.
    if (ptr.fresh) {
      ptr.fresh = false;
      const box = el.getBoundingClientRect();
      const reach = Math.max(180, box.width * 1.6);
      look((ptr.x - box.left - box.width / 2 - off.x) / reach, (ptr.y - box.top - box.height / 2 - off.y) / reach);
    }
    // With nobody about, it looks around now and then.
    if (t - gaze.last > 2800 && t > gaze.wander) {
      gaze.wander = t + 1300 + Math.random() * 2300;
      const centre = Math.random() < 0.3;
      gaze.tx = centre ? 0 : (Math.random() - 0.5) * 1.7;
      gaze.ty = centre ? 0 : (Math.random() - 0.6) * 1.1;
    }
    const g = calm ? 1 : Math.min(1, dt * 15);
    gaze.x += (gaze.tx - gaze.x) * g;
    gaze.y += (gaze.ty - gaze.y) * g;
    const nx = gaze.x.toFixed(3);
    const ny = gaze.y.toFixed(3);
    if (nx !== lx) el.style.setProperty("--lx", (lx = nx));
    if (ny !== ly) el.style.setProperty("--ly", (ly = ny));

    // Blinking, sometimes twice.
    if (!blinking && t >= blinkAt) {
      blinking = true;
      blinkEnd = t + 110;
      el.classList.add("is-blink");
    } else if (blinking && t >= blinkEnd) {
      blinking = false;
      el.classList.remove("is-blink");
      twice = !twice && Math.random() < 0.22;
      blinkAt = t + (twice ? 150 : 2200 + Math.random() * 3800);
    }

    // Moods that come and go.
    if (!sleeping && !hovered && rest === "idle" && !temp && t - lastActive > 26000) sleeping = true;
    if (hovered && !loved && t - hoverAt > 2800) {
      loved = true;
      feel("love", 1800);
      burst("hearts", 5);
      say(words.love);
    }
    if (sleeping && t > zAt && !calm) {
      zAt = t + 1400;
      const z = document.createElement("span");
      z.className = "pet-z";
      z.textContent = "z";
      z.addEventListener("animationend", () => z.remove(), { once: true });
      fx.appendChild(z);
    }
    if (sayUntil && t > sayUntil) {
      sayUntil = 0;
      bubble.classList.remove("is-on");
    }
    show(t);

    // Springs, in small steps so a slow frame cannot blow them up.
    if (!calm) {
      const n = Math.max(1, Math.ceil(dt / 0.012));
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        jelly.v += (-240 * jelly.j - 9 * jelly.v) * h;
        jelly.j += jelly.v * h;
        if (hand.moved) continue;
        off.vx += (-80 * off.x - 11 * off.vx) * h;
        off.vy += (-80 * off.y - 11 * off.vy) * h;
        off.x += off.vx * h;
        off.y += off.vy * h;
      }
      jelly.j = Math.max(-0.3, Math.min(0.3, jelly.j));
    }
    // Squashed by the jelly, stretched along its own speed.
    const vx = hand.moved ? hand.vx : off.vx;
    const vy = hand.moved ? hand.vy : off.vy;
    const speed = Math.min(0.2, Math.hypot(vx, vy) / 2600);
    const ax = Math.abs(vx) / (Math.abs(vx) + Math.abs(vy) + 1e-3);
    sx = (1 + jelly.j) * (1 + speed * ax - speed * 0.55 * (1 - ax));
    sy = (1 - jelly.j * 0.85) * (1 + speed * (1 - ax) - speed * 0.55 * ax);

    const s = t / 1000;
    const bx = bob && !calm ? Math.sin(s * 0.9) * 2.5 : 0;
    const by = bob && !calm ? Math.sin(s * 1.7) * 5 : 0;
    const rot = calm ? 0 : Math.sin(s * 1.2) * 2.2 + Math.max(-12, Math.min(12, vx / 160));
    move.style.transform = "translate3d(" + (off.x + bx).toFixed(1) + "px," + (off.y + by).toFixed(1) + "px,0)";
    shape.style.transform = "rotate(" + rot.toFixed(2) + "deg) scale(" + sx.toFixed(3) + "," + sy.toFixed(3) + ")";
    el.style.setProperty("--lift", (by / 5).toFixed(2));

    if (seen && !document.hidden) raf = requestAnimationFrame(step);
  };
  const run = () => {
    if (!raf && seen && !document.hidden) {
      last = now();
      raf = requestAnimationFrame(step);
    }
  };
  const io = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    run();
  });
  io.observe(el);
  document.addEventListener("visibilitychange", run);
  show(now());
  run();

  return {
    state: () => ({ x: off.x, y: off.y, sx, sy }),
    look: (x, y) => {
      look(x, y);
      active();
    },
    feel: (mood, ms, then) => feel(mood, ms, then),
    rest: (mood) => {
      rest = mood;
      show(now());
    },
    say,
    burst,
    kick,
    float: (on) => {
      bob = on;
    },
    hover,
    poke,
    grab,
    drag,
    drop,
    dragged: () => {
      const was = hand.was;
      hand.was = false;
      return was;
    },
    dispose: () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener("pointermove", watch);
      window.removeEventListener("pointerdown", watch);
      fx.replaceChildren();
    },
  };
}

/**
 * The mascot as a button: a tap pokes it, a drag throws it. `body` is "css"
 * for its own glass, or "glass" where the page draws the glass itself.
 */
export function Mascot({
  ref,
  locale,
  body = "css",
  bob = true,
  side = "right",
  className = "",
}: {
  ref?: Ref<MascotHandle>;
  locale: Locale;
  body?: "css" | "glass";
  bob?: boolean;
  side?: "left" | "right" | "center";
  className?: string;
}) {
  const root = useRef<HTMLButtonElement>(null);
  const api = useRef<Controller | null>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ctl = alive(el, {
      locale,
      bob,
      calm: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
    api.current = ctl;
    return () => {
      ctl.dispose();
      api.current = null;
    };
  }, [locale, bob]);

  useImperativeHandle(
    ref,
    () => ({
      state: () => api.current?.state() ?? REST,
      look: (x, y) => api.current?.look(x, y),
      feel: (mood, ms, then) => api.current?.feel(mood, ms, then),
      rest: (mood) => api.current?.rest(mood),
      say: (text, ms) => api.current?.say(text, ms),
      burst: (kind, n) => api.current?.burst(kind, n),
      kick: (amount) => api.current?.kick(amount),
      float: (on) => api.current?.float(on),
    }),
    [],
  );

  return (
    <button
      ref={root}
      type="button"
      className={"pet " + className}
      data-body={body}
      data-side={side}
      data-mood="idle"
      aria-label={SAYINGS[locale].label}
      onPointerEnter={(e) => e.pointerType === "mouse" && api.current?.hover(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && api.current?.hover(false)}
      onPointerDown={(e) => api.current?.grab(e.nativeEvent)}
      onPointerMove={(e) => api.current?.drag(e.nativeEvent)}
      onPointerUp={(e) => api.current?.drop(e.nativeEvent)}
      onPointerCancel={(e) => api.current?.drop(e.nativeEvent, true)}
      onClick={() => {
        if (!api.current?.dragged()) api.current?.poke();
      }}
    >
      <span className="pet-shadow" aria-hidden="true" />
      <span className="pet-move">
        <span className="pet-shape">
          <span className="pet-body" aria-hidden="true" />
          <Face />
        </span>
        <span className="pet-fx" aria-hidden="true" />
        <span className="pet-say" aria-hidden="true" />
      </span>
    </button>
  );
}
