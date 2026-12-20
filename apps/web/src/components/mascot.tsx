"use client";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type { Locale } from "@/lib/content";
import { createHassi, type HassiPose } from "./hassi-gl";

/*
 * Hassi, the studio's mascot: a little figure of flowing prism light with
 * eyes that glow (components/hassi-gl.ts draws it).
 *
 * It is alive the way a face is: it blinks (sometimes twice), its eyes dart
 * to the pointer and its head follows a moment later, it breathes, it looks
 * around when nobody is there and dozes off when left alone. It smiles when
 * the pointer is on it and falls in love if the pointer stays; a poke squashes
 * it like jelly and makes it giggle, four quick pokes make it dizzy, and it
 * can be picked up and thrown, after which it bounces home. It waves hello,
 * cheers, curls up into a ball while it works, and takes out its laptop to
 * type: along with the visitor, or a line of its own into its speech bubble,
 * letter by letter, a slip of the finger noticed and put right.
 *
 * Where WebGL2 is missing a plainer CSS figure stands in.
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
  | "wink"
  | "focus"
  | "think"
  | "shy";

type Fx = "hearts" | "sparks" | "stars";

export type MascotHandle = {
  /** Looks that way: x right, y down, about -1..1. */
  look(x: number, y: number): void;
  /** A face for a while, then another (or back to rest). */
  feel(mood: Mood, ms?: number, then?: [Mood, number]): void;
  /** The face it rests in. */
  rest(mood: Mood): void;
  say(text: string, ms?: number): void;
  /** Takes out the laptop and types the line into its bubble, then keeps it up for `hold` ms. */
  write(text: string, opts?: { hold?: number; typo?: boolean }): Promise<void>;
  burst(kind?: Fx, n?: number): void;
  /** Wobbles the jelly. */
  kick(amount: number): void;
  /** Lets it float up and down by itself. */
  float(on: boolean): void;
  wave(ms?: number): void;
  cheer(ms?: number): void;
  /** Takes the laptop out (and opens it) or puts it away. */
  laptop(on: boolean): void;
  /** One key on the laptop, taking it out first if it has to. */
  key(): void;
  /** Curls up into a ball, as while sending something. */
  curl(on: boolean): void;
};

export const SAYINGS = {
  es: {
    name: "Hassi",
    label: "Hassi, la mascota de HASS Studio: un toque para saludar",
    hello: "¡Hola! Soy Hassi",
    poke: ["¡Jiji!", "¡Cosquillas!", "¡Boop!", "¡Otra vez!", "¡Hola, hola!", "¡Ay, qué rico!"],
    dizzy: "Me mareo…",
    fly: "¡Wiii!",
    wake: "¡Uy! Me dormí",
    love: "¡Qué lindo!",
    ooh: "¡Ooh!",
    idea: "¡Qué buena idea!",
    contact: "¡Hola! Soy Hassi. ¿Me cuentas tu idea?",
    nice: (name: string) => "¡Mucho gusto, " + name + "!",
    service: "¡Me encanta!",
    listening: "Te escucho…",
    missing: "Falta un poquito…",
    sending: "Enviando…",
    sent: (name: string) => "¡Recibido" + (name ? ", " + name : "") + "! Te respondo pronto",
    error: "Uy, algo falló",
    notes: ["Diseñando algo bonito…", "Hola, mundo", "Puliendo píxeles…", "Anotando ideas…"],
  },
  en: {
    name: "Hassi",
    label: "Hassi, HASS Studio's mascot: tap to say hi",
    hello: "Hi! I'm Hassi",
    poke: ["Hehe!", "That tickles!", "Boop!", "Again!", "Hello, hello!", "Ooh, nice!"],
    dizzy: "So dizzy…",
    fly: "Wheee!",
    wake: "Oops, I dozed off",
    love: "Aww!",
    ooh: "Ooh!",
    idea: "What a great idea!",
    contact: "Hi! I'm Hassi. Tell me your idea?",
    nice: (name: string) => "Nice to meet you, " + name + "!",
    service: "I love it!",
    listening: "I'm listening…",
    missing: "Almost there…",
    sending: "Sending…",
    sent: (name: string) => "Got it" + (name ? ", " + name : "") + "! Talk soon",
    error: "Oops, something failed",
    notes: ["Designing something lovely…", "Hello, world", "Polishing pixels…", "Jotting down ideas…"],
  },
};

type V4 = [number, number, number, number];
/**
 * One eye: open, smile (+ arc up, - arc down), size, lid. The lid flattens
 * the top of the eye into a half-moon sloping down to the nose (+), or up to
 * it, worried (-); with no lid the eye is round.
 */
type Eye = V4;
type Face = { l: Eye; r: Eye; fx?: V4; blush?: number; tilt?: number; excite?: number };

const OPEN: Eye = [1, 0, 1, 0.25];
const ROUND: Eye = [1, 0, 1, 0];
const SMILE: Eye = [0.3, 1, 1, 0];
const FACES: Record<Mood, Face> = {
  idle: { l: OPEN, r: OPEN },
  listen: { l: [1, 0, 1.06, 0.05], r: [1, 0, 1.06, 0.05], tilt: 0.09 },
  happy: { l: SMILE, r: SMILE, blush: 0.65, excite: 0.4 },
  poke: { l: ROUND, r: ROUND, fx: [0, 0, 1, 0], blush: 0.85, excite: 0.7 },
  giggle: { l: SMILE, r: SMILE, blush: 0.9, excite: 0.6 },
  dizzy: { l: ROUND, r: ROUND, fx: [0, 1, 0, 0], excite: 0.8 },
  love: { l: ROUND, r: ROUND, fx: [1, 0, 0, 0], blush: 1, excite: 0.7 },
  wow: { l: [1, 0, 1.22, 0], r: [1, 0, 1.22, 0], excite: 0.5 },
  sleepy: { l: [0.1, -1, 1, 0], r: [0.1, -1, 1, 0], tilt: 0.13, excite: -0.3 },
  pixel: { l: OPEN, r: OPEN, fx: [0, 0, 0, 1], excite: 1 },
  sad: { l: [0.88, 0, 0.95, -0.7], r: [0.88, 0, 0.95, -0.7], tilt: 0.08, excite: -0.3 },
  oops: { l: [1, 0, 1.1, -0.4], r: [1, 0, 1.1, -0.4], tilt: -0.07 },
  wink: { l: OPEN, r: SMILE, blush: 0.6, tilt: 0.08 },
  focus: { l: [0.8, 0, 1, 0.3], r: [0.8, 0, 1, 0.3], excite: 0.2 },
  think: { l: [0.82, 0, 0.96, 0.5], r: [0.95, 0, 1, 0.05], tilt: -0.1 },
  shy: { l: [0.3, 1, 0.95, 0], r: [0.3, 1, 0.95, 0], blush: 1, tilt: 0.14 },
};

const ICONS: Record<Fx, string> = {
  hearts:
    "M12 21s-7.5-4.6-9.6-9.2C.8 8.2 3 4.5 6.6 4.5c2.2 0 3.8 1.2 5.4 3.1 1.6-1.9 3.2-3.1 5.4-3.1 3.6 0 5.8 3.7 4.2 7.3C19.5 16.4 12 21 12 21Z",
  sparks: "M12 1.5c.7 6 4.5 9.8 10.5 10.5-6 .7-9.8 4.5-10.5 10.5-.7-6-4.5-9.8-10.5-10.5 6-.7 9.8-4.5 10.5-10.5Z",
  stars: "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8Z",
};
const TINTS = ["#ff6fa6", "#b593ff", "#7fa8ff", "#ff9f7a", "#4fd3b6", "#ffbf3f"];

/** How Hassi types a line: a letter at a time, and once two letters swapped, noticed and put right. */
type Stroke = { ch?: string; erase?: boolean; notice?: boolean; ms: number };
function strokes(text: string, typo: boolean): Stroke[] {
  const chars = Array.from(text);
  const letter = (c: string | undefined) => !!c && /\p{L}/u.test(c);
  let slip = -1;
  if (typo) {
    const spots: number[] = [];
    for (let i = 1; i < chars.length - 2; i++) {
      if (letter(chars[i]) && letter(chars[i + 1]) && chars[i] !== chars[i + 1]) spots.push(i);
    }
    // Early in the line, so the slip is seen.
    if (spots.length) slip = spots[(Math.random() * Math.min(spots.length, 5)) | 0];
  }
  const pace = (c: string) => 52 + Math.random() * 68 + (/[\s,.!?¡¿…]/.test(c) ? 120 : 0);
  const out: Stroke[] = [];
  chars.forEach((c, i) => {
    if (i === slip) {
      out.push({ ch: chars[i + 1], ms: pace(chars[i + 1]) });
      out.push({ ch: c, ms: 260 });
      out.push({ notice: true, ms: 420 });
      out.push({ erase: true, ms: 120 });
      out.push({ erase: true, ms: 180 });
    }
    out.push({ ch: c, ms: pace(c) });
  });
  return out;
}

type Controller = MascotHandle & {
  hover(on: boolean): void;
  poke(): void;
  grab(e: PointerEvent): void;
  drag(e: PointerEvent): void;
  drop(e: PointerEvent, cancel?: boolean): void;
  dragged(): boolean;
  dispose(): void;
};

type Spring = { x: number; v: number };
const spring = (s: Spring, to: number, k: number, c: number, h: number) => {
  s.v += (k * (to - s.x) - c * s.v) * h;
  s.x += s.v * h;
};
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const near = (a: number[], b: readonly number[], k: number) => {
  for (let i = 0; i < a.length; i++) a[i] += (b[i] - a[i]) * k;
};

function alive(
  el: HTMLElement,
  o: { locale: Locale; bob: boolean; calm: boolean; notes: () => string[] | undefined },
): Controller {
  const move = el.querySelector<HTMLElement>(".pet-move")!;
  const canvas = el.querySelector<HTMLCanvasElement>(".pet-gl")!;
  const fx = el.querySelector<HTMLElement>(".pet-fx")!;
  const bubble = el.querySelector<HTMLElement>(".pet-say")!;
  const bubbleText = el.querySelector<HTMLElement>(".pet-say-t")!;
  const lapBody = el.querySelector<HTMLElement>(".lap-body");
  const words = SAYINGS[o.locale];
  const calm = o.calm;
  let bob = o.bob;
  let disposed = false;
  const now = () => performance.now();
  const born = now();

  const gl = createHassi(canvas);
  if (!gl) el.classList.add("no-gl");
  const size = () => {
    if (!gl) return;
    const box = el.clientWidth || 160;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.max(16, Math.round(box * 1.5 * dpr));
    gl.resize(px, px);
    run();
  };
  const sizes = new ResizeObserver(size);
  sizes.observe(el);

  // Faces: one it rests in, and one for a while on top of it.
  let rest: Mood = "idle";
  let hovered = false;
  let sleeping = false;
  let temp: { mood: Mood; until: number; then?: [Mood, number] } | null = null;
  let mood: Mood = "idle";
  const face = { l: [...OPEN], r: [...OPEN], fx: [0, 0, 0, 0], blush: 0, tilt: 0, excite: 0 };

  // The laptop: out of the way, out, open, and on.
  const lap = { want: false, out: false, open: false, on: false, timers: [] as number[] };
  let lastKey = -1e9;

  const pick = (t: number): Mood => {
    if (temp && t >= temp.until) {
      const then = temp.then;
      temp = then ? { mood: then[0], until: t + then[1] } : null;
    }
    if (temp) return temp.mood;
    if (hovered) return "happy";
    if (sleeping) return "sleepy";
    if (lap.on && t - lastKey < 1400) return "focus";
    return rest;
  };
  const show = (t: number) => {
    const m = pick(t);
    if (m !== mood) {
      mood = m;
      el.dataset.mood = m;
    }
  };
  const feel = (m: Mood, ms = 900, then?: [Mood, number]) => {
    temp = { mood: m, until: now() + ms, then };
    show(now());
    run();
  };

  // Words, said at once or typed.
  let sayUntil = 0;
  let job: { cancel(): void } | null = null;
  const open = () => {
    if (!bubble.classList.contains("is-on")) {
      void bubble.offsetWidth;
      bubble.classList.add("is-on");
    }
  };
  const say = (text: string, ms = 1900) => {
    job?.cancel();
    bubbleText.textContent = text;
    bubble.classList.remove("is-writing");
    bubble.classList.remove("is-on");
    void bubble.offsetWidth;
    bubble.classList.add("is-on");
    sayUntil = now() + ms;
    run();
  };

  // Little things that pop out of it.
  const burst = (kind: Fx = "sparks", n = 5) => {
    if (calm) return;
    const box = el.offsetWidth || 160;
    for (let i = 0; i < n; i++) {
      const s = document.createElement("span");
      s.className = "pet-bit";
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      const d = box * (0.5 + Math.random() * 0.36);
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

  // Anything that happens wakes it up.
  let lastActive = now();
  const active = () => {
    lastActive = now();
    if (!sleeping) return;
    sleeping = false;
    feel("wow", 650, ["giggle", 900]);
    say(words.wake);
  };

  // Springs: the jelly, the head that lags behind it, nods, the sway of
  // typing, the two hands on the keys, and the throw.
  const jelly: Spring = { x: 0, v: 0 };
  const lag: Spring = { x: 0, v: 0 };
  const nod: Spring = { x: 0, v: 0 };
  const sway: Spring = { x: 0, v: 0 };
  const lifts: [Spring, Spring] = [
    { x: 0, v: 0 },
    { x: 0, v: 0 },
  ];
  const off = { x: 0, y: 0, vx: 0, vy: 0 };
  const kick = (amount: number) => {
    if (!calm) jelly.v += amount;
    run();
  };

  // Where it looks (x right, y down), and the head that follows the eyes.
  const gaze = { x: 0, y: 0, tx: 0, ty: 0, last: -1e9, wander: 0, jitter: 0, jx: 0, jy: 0 };
  const turn = { x: 0, y: 0 };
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
    run();
  };
  window.addEventListener("pointermove", watch, { passive: true });
  window.addEventListener("pointerdown", watch, { passive: true });

  // Arms: tucked away, waving, cheering, or on the keys.
  let armTemp: "wave" | "cheer" = "wave";
  let armUntil = 0;
  const arms = { l: [-0.32, -0.52, -0.3, -0.58], r: [0.32, -0.52, 0.3, -0.58], w: [0, 0] };
  const wave = (ms = 1600) => {
    armTemp = "wave";
    armUntil = now() + ms;
    run();
  };
  const cheer = (ms = 1800) => {
    armTemp = "cheer";
    armUntil = now() + ms;
    run();
  };

  // The laptop.
  const later = (fn: () => void, ms: number) => {
    lap.timers.push(window.setTimeout(fn, calm ? 0 : ms));
  };
  const laptop = (on: boolean) => {
    // Already on its way there: let it get there.
    if (on === lap.want) return;
    lap.want = on;
    lap.timers.forEach((id) => window.clearTimeout(id));
    lap.timers = [];
    if (on) {
      if (!lap.out) {
        lap.out = true;
        el.classList.add("has-lap");
        kick(1.2);
      }
      later(() => {
        lap.open = true;
        el.classList.add("lap-open");
        run();
      }, 280);
      later(() => {
        lap.on = true;
        el.classList.add("lap-on");
        run();
      }, 720);
    } else if (lap.out) {
      lap.on = false;
      el.classList.remove("lap-on");
      later(() => {
        lap.open = false;
        el.classList.remove("lap-open");
        run();
      }, 120);
      later(() => {
        lap.out = false;
        el.classList.remove("has-lap");
        run();
      }, 640);
    }
    run();
  };

  // A key: a hand goes down, the laptop gives a little, a bit flies off the screen.
  let hand = 0;
  let lastBit = 0;
  let glow = 0;
  const key = (glyph?: string) => {
    const t = now();
    active();
    if (!lap.want) laptop(true);
    lastKey = t;
    hand ^= 1;
    if (!calm) {
      lifts[hand].v -= 3.4;
      sway.v += (hand ? 1 : -1) * 0.24;
      nod.v -= 0.28;
      glow = 1;
      lapBody?.animate?.([{ translate: "0 0" }, { translate: "0 1.4px" }, { translate: "0 0" }], { duration: 120 });
      if (glyph !== "" && t - lastBit > 70) {
        lastBit = t;
        const b = document.createElement("span");
        b.className = "pet-key";
        b.textContent = glyph ?? (Math.random() < 0.5 ? "0" : "1");
        // Out of the laptop's sides, away from the face.
        const side = Math.random() < 0.5 ? -1 : 1;
        b.style.setProperty("--kx", (side * (16 + Math.random() * 10)).toFixed(0) + "%");
        b.style.setProperty("--kd", (side * (22 + Math.random() * 34)).toFixed(0) + "px");
        b.style.setProperty("--ky", (-18 - Math.random() * 26).toFixed(0) + "px");
        b.style.color = TINTS[(Math.random() * TINTS.length) | 0];
        b.addEventListener("animationend", () => b.remove(), { once: true });
        fx.appendChild(b);
      }
    }
    show(t);
    run();
  };

  const write = (text: string, opts: { hold?: number; typo?: boolean } = {}) =>
    new Promise<void>((resolve) => {
      job?.cancel();
      const hold = opts.hold ?? 2400;
      let over = false;
      let timer = 0;
      const end = () => {
        if (over) return;
        over = true;
        window.clearTimeout(timer);
        bubble.classList.remove("is-writing");
        if (job === me) job = null;
        resolve();
      };
      const me = { cancel: end };
      job = me;
      if (calm) {
        laptop(true);
        bubbleText.textContent = text;
        open();
        sayUntil = now() + hold;
        end();
        run();
        return;
      }
      const list = strokes(text, opts.typo !== false);
      let i = 0;
      let typed = "";
      const begin = lap.on ? 140 : 900;
      laptop(true);
      bubbleText.textContent = "";
      bubble.classList.add("is-writing");
      open();
      sayUntil = Infinity;
      const tick = () => {
        if (over) return;
        const s = list[i++];
        if (!s) {
          sayUntil = now() + hold;
          end();
          return;
        }
        if (s.notice) feel("oops", 520);
        else if (s.erase) {
          typed = Array.from(typed).slice(0, -1).join("");
          bubbleText.textContent = typed;
          key("");
        } else if (s.ch !== undefined) {
          typed += s.ch;
          bubbleText.textContent = typed;
          key(s.ch.trim() ? s.ch : "");
        }
        timer = window.setTimeout(tick, s.ms);
      };
      timer = window.setTimeout(tick, begin);
    });

  // Curling up into a ball.
  let curlTo = 0;
  const curl = (on: boolean) => {
    curlTo = on ? 1 : 0;
    if (!on) kick(2.6);
    run();
  };

  // Pokes: a few quick ones make it dizzy.
  let clicks: number[] = [];
  const poke = () => {
    const t = now();
    active();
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
    feel("poke", 320, ["giggle", 1100]);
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
    run();
  };

  // Picking it up and throwing it.
  const grip = { id: -1, x0: 0, y0: 0, ox: 0, oy: 0, lx: 0, ly: 0, lt: 0, vx: 0, vy: 0, moved: false, was: false };
  const rubber = (d: number) => d / (1 + Math.abs(d) / 300);
  const grab = (e: PointerEvent) => {
    if (e.button > 0) return;
    grip.id = e.pointerId;
    grip.x0 = grip.lx = e.clientX;
    grip.y0 = grip.ly = e.clientY;
    grip.lt = now();
    grip.ox = off.x;
    grip.oy = off.y;
    grip.vx = grip.vy = 0;
    grip.moved = false;
    grip.was = false;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* Not every pointer can be captured; it still works without. */
    }
  };
  const drag = (e: PointerEvent) => {
    if (grip.id !== e.pointerId) return;
    const dx = e.clientX - grip.x0;
    const dy = e.clientY - grip.y0;
    if (!grip.moved && Math.hypot(dx, dy) > 7) {
      grip.moved = true;
      feel("wow", 60000);
      kick(1.8);
    }
    if (!grip.moved || calm) return;
    const t = now();
    const dt = Math.max(8, t - grip.lt) / 1000;
    grip.vx = grip.vx * 0.4 + ((e.clientX - grip.lx) / dt) * 0.6;
    grip.vy = grip.vy * 0.4 + ((e.clientY - grip.ly) / dt) * 0.6;
    grip.lx = e.clientX;
    grip.ly = e.clientY;
    grip.lt = t;
    off.x = grip.ox + rubber(dx);
    off.y = grip.oy + rubber(dy);
    run();
  };
  const drop = (e: PointerEvent, cancel = false) => {
    if (grip.id !== e.pointerId) return;
    grip.id = -1;
    if (!grip.moved) return;
    grip.was = !cancel;
    grip.moved = false;
    off.vx = Math.max(-3000, Math.min(3000, grip.vx * 0.5));
    off.vy = Math.max(-3000, Math.min(3000, grip.vy * 0.5));
    feel("wow", 380, ["giggle", 1000]);
    kick(-2.6);
    if (Math.hypot(off.x, off.y) > 60) say(words.fly, 1300);
  };

  // The loop, only while it can be seen.
  let raf = 0;
  let last = now();
  let seen = true;
  let flow = Math.random() * 10;
  let blinkAt = now() + 1400 + Math.random() * 1800;
  let blinkStart = -1;
  let twice = false;
  let zAt = 0;
  let notesDone = 0;
  let noteAt = now() + 15000;
  const curlV = { x: 0 };
  const screen = { x: 0 };
  const pose: HassiPose = {
    time: 0,
    flow: 0,
    fig: [1, 1, 0, 0],
    head: [0, 0, 0, 0],
    gaze: [0, 0],
    eyeL: [...OPEN],
    eyeR: [...OPEN],
    fx: [0, 0, 0, 0],
    mood: [0, 0, 0, 1],
    armL: [0, 0, 0, 0],
    armR: [0, 0, 0, 0],
    armW: [0, 0],
  };

  const step = (t: number) => {
    raf = 0;
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000));
    last = t;
    const s = (t - born) / 1000;

    // The pointer, measured from the head once a frame.
    if (ptr.fresh) {
      ptr.fresh = false;
      const box = el.getBoundingClientRect();
      const reach = Math.max(180, box.width * 1.6);
      look(
        (ptr.x - box.left - box.width / 2 - off.x) / reach,
        (ptr.y - box.top - box.height * 0.31 - off.y) / reach,
      );
    }
    const typing = lap.on && t - lastKey < 1400;
    // With nobody about it looks around now and then; typing, it watches the screen.
    if (typing && t - gaze.last > 600) {
      gaze.tx = (Math.random() - 0.5) * 0.02 + Math.sin(s * 0.9) * 0.25;
      gaze.ty = 0.85;
    } else if (!calm && t - gaze.last > 2800 && t > gaze.wander) {
      gaze.wander = t + 1300 + Math.random() * 2300;
      const centre = Math.random() < 0.35 || lap.on;
      gaze.tx = centre ? 0 : (Math.random() - 0.5) * 1.7;
      gaze.ty = centre ? (lap.on ? 0.1 : 0) : (Math.random() - 0.6) * 1.1;
    }
    // Eyes never rest quite still: tiny darts now and then.
    if (!calm && t > gaze.jitter) {
      gaze.jitter = t + 450 + Math.random() * 1100;
      gaze.jx = (Math.random() - 0.5) * 0.09;
      gaze.jy = (Math.random() - 0.5) * 0.06;
    }
    const kEye = calm ? 1 : ease(26, dt);
    gaze.x += (gaze.tx + gaze.jx - gaze.x) * kEye;
    gaze.y += (gaze.ty + gaze.jy - gaze.y) * kEye;
    const kHead = calm ? 1 : ease(4.5, dt);
    turn.x += (gaze.x - turn.x) * kHead;
    turn.y += (gaze.y - turn.y) * kHead;

    // Moods that come and go.
    const notes = o.notes();
    if (
      notes?.length &&
      !calm &&
      notesDone < 2 &&
      !sleeping &&
      !hovered &&
      !job &&
      !lap.want &&
      t - lastActive > 15000 &&
      t > noteAt
    ) {
      notesDone++;
      noteAt = t + 30000;
      const line = notes[(Math.random() * notes.length) | 0];
      void write(line, { hold: 1800 }).then(() => {
        if (!disposed) window.setTimeout(() => !disposed && !job && laptop(false), 600);
      });
    }
    if (!sleeping && !hovered && rest === "idle" && !temp && !lap.want && !job && t - lastActive > 32000) {
      sleeping = true;
      laptop(false);
    }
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

    // The face melts towards the mood's.
    const f = FACES[mood];
    const kFace = calm ? 1 : ease(15, dt);
    near(face.l, f.l, kFace);
    near(face.r, f.r, kFace);
    near(face.fx, f.fx ?? [0, 0, 0, 0], kFace);
    face.blush += ((f.blush ?? 0) - face.blush) * (calm ? 1 : ease(6, dt));
    face.tilt += ((f.tilt ?? 0) - face.tilt) * (calm ? 1 : ease(5, dt));
    face.excite += ((f.excite ?? 0) - face.excite) * (calm ? 1 : ease(4, dt));

    // Blinking, sometimes twice; never while the eyes are arcs or shapes.
    let blink = 0;
    if (!calm) {
      if (blinkStart < 0 && t >= blinkAt) blinkStart = t;
      if (blinkStart >= 0) {
        const b = t - blinkStart;
        blink = b < 60 ? b / 60 : b < 160 ? 1 - (b - 60) / 100 : 0;
        if (b >= 160) {
          blinkStart = -1;
          twice = !twice && Math.random() < 0.22;
          blinkAt = t + (twice ? 130 : 2200 + Math.random() * 3800);
        }
      }
    }

    // Springs, in small steps so a slow frame cannot blow them up.
    const vx = grip.moved ? grip.vx : off.vx;
    const vy = grip.moved ? grip.vy : off.vy;
    if (!calm) {
      const n = Math.max(1, Math.ceil(dt / 0.012));
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        spring(jelly, 0, 240, 9, h);
        spring(lag, -jelly.x * 0.24, 170, 13, h);
        spring(nod, 0, 120, 10, h);
        spring(sway, 0, 90, 9, h);
        spring(lifts[0], 0, 420, 22, h);
        spring(lifts[1], 0, 420, 22, h);
        if (grip.moved) continue;
        off.vx += (-80 * off.x - 11 * off.vx) * h;
        off.vy += (-80 * off.y - 11 * off.vy) * h;
        off.x += off.vx * h;
        off.y += off.vy * h;
      }
      jelly.x = Math.max(-0.3, Math.min(0.3, jelly.x));
    }
    curlV.x += (curlTo - curlV.x) * (calm ? 1 : ease(6, dt));
    screen.x += ((lap.on ? 1 : 0) - screen.x) * (calm ? 1 : ease(5, dt));
    glow *= Math.exp(-dt * 9);
    flow += dt * (0.06 + 0.16 * Math.max(-0.3, face.excite) + 0.35 * curlV.x);

    // Arms: on the keys while the laptop is open, or waving, or cheering.
    const mode = t < armUntil ? armTemp : lap.open ? "type" : "none";
    const kArm = calm ? 1 : ease(13, dt);
    const lift0 = lifts[0].x * 0.03;
    const lift1 = lifts[1].x * 0.03;
    const wv = Math.sin(s * 9);
    const tl: V4 =
      mode === "type"
        ? [-0.56, -0.6 + lift0 * 0.5, -0.22, -0.72 + lift0]
        : mode === "cheer"
          ? [-0.58, -0.3, -0.72, -0.02 + Math.sin(s * 11) * 0.05]
          : [-0.32, -0.52, -0.3, -0.58];
    const tr: V4 =
      mode === "type"
        ? [0.56, -0.6 + lift1 * 0.5, 0.22, -0.72 + lift1]
        : mode === "cheer"
          ? [0.58, -0.3, 0.72, -0.02 + Math.sin(s * 11 + 1.4) * 0.05]
          : mode === "wave"
            ? [0.6, -0.3, 0.72 + wv * 0.07, -0.04 + Math.cos(s * 9) * 0.025]
            : [0.32, -0.52, 0.3, -0.58];
    near(arms.l, tl, kArm);
    near(arms.r, tr, kArm);
    const wl = mode === "type" || mode === "cheer" ? 1 : 0;
    const wr = mode === "none" ? 0 : 1;
    arms.w[0] += (wl - arms.w[0]) * (calm ? 1 : ease(9, dt));
    arms.w[1] += (wr - arms.w[1]) * (calm ? 1 : ease(9, dt));

    // The body: breathing, the jelly, stretched along its own speed when thrown.
    const breath = calm ? 0 : Math.sin(s * 1.7);
    const speed = Math.min(0.2, Math.hypot(vx, vy) / 2600);
    const ax = Math.abs(vx) / (Math.abs(vx) + Math.abs(vy) + 1e-3);
    const sx = (1 + jelly.x) * (1 - 0.006 * breath) * (1 + speed * ax - speed * 0.55 * (1 - ax));
    const sy = (1 - jelly.x * 0.85) * (1 + 0.014 * breath) * (1 + speed * (1 - ax) - speed * 0.55 * ax);
    const lean = calm
      ? 0
      : sway.x * 0.1 + Math.max(-0.22, Math.min(0.22, vx / 2400)) + Math.sin(s * 0.5) * 0.012;

    // The head: it follows the eyes, nods, lags behind the jelly, and has moods of its own.
    let hx = turn.x * 0.05;
    let hy = -turn.y * 0.035 + lag.x + nod.x * 0.05 + Math.sin(s * 1.7 - 0.6) * 0.008 * (calm ? 0 : 1);
    let tilt = -turn.x * 0.07 + face.tilt + (calm ? 0 : Math.sin(s * 0.55) * 0.02);
    if (mood === "dizzy" && !calm) {
      tilt += Math.sin(s * 4.5) * 0.14;
      hx += Math.cos(s * 4.5) * 0.03;
    }
    if (mood === "giggle" && !calm) hy += Math.abs(Math.sin(s * 15)) * 0.02;
    if (mood === "sleepy") hy -= 0.04;

    pose.time = s;
    pose.flow = flow;
    pose.fig = [sx, sy, lean, face.fx[3] * 0.8];
    pose.head = [hx, hy, tilt, curlV.x];
    pose.gaze = [gaze.x, -gaze.y];
    const shut = 1 - 0.94 * blink;
    pose.eyeL = [face.l[0] * shut, face.l[1], face.l[2], face.l[3]];
    pose.eyeR = [face.r[0] * shut, face.r[1], face.r[2], face.r[3]];
    if (curlV.x > 0.01) {
      // Curled up, it squeezes its eyes shut happily.
      const c = curlV.x;
      pose.eyeL = [pose.eyeL[0] * (1 - c) + 0.3 * c, pose.eyeL[1] * (1 - c) + c, pose.eyeL[2], pose.eyeL[3] * (1 - c)];
      pose.eyeR = [pose.eyeR[0] * (1 - c) + 0.3 * c, pose.eyeR[1] * (1 - c) + c, pose.eyeR[2], pose.eyeR[3] * (1 - c)];
    }
    pose.fx = [face.fx[0], face.fx[1], face.fx[2], face.fx[3]];
    pose.mood = [face.blush, screen.x * (0.85 + 0.15 * glow), face.excite + curlV.x * 0.5, 1];
    pose.armL = [arms.l[0], arms.l[1], arms.l[2], arms.l[3]];
    pose.armR = [arms.r[0], arms.r[1], arms.r[2], arms.r[3]];
    pose.armW = [arms.w[0], arms.w[1]];
    if (gl) {
      if (gl.lost()) el.classList.add("no-gl");
      else gl.render(pose);
    }

    // The whole of it: thrown about, and bobbing if it floats.
    const bx = bob && !calm ? Math.sin(s * 0.9) * 2.5 : 0;
    const by = bob && !calm ? Math.sin(s * 1.7) * 5 : 0;
    move.style.transform = "translate3d(" + (off.x + bx).toFixed(1) + "px," + (off.y + by).toFixed(1) + "px,0)";
    el.style.setProperty("--lift", (by / 5).toFixed(2));
    el.style.setProperty("--curl", curlV.x.toFixed(3));

    if (calm) {
      // Still: draw again only when something is due to change.
      const due = Math.min(temp ? temp.until : Infinity, sayUntil || Infinity, t < armUntil ? armUntil : Infinity);
      if (due < Infinity) window.setTimeout(run, Math.max(16, due - now() + 8));
      return;
    }
    if (seen && !document.hidden) raf = requestAnimationFrame(step);
  };
  function run() {
    if (!raf && !disposed && seen && !document.hidden) {
      last = now();
      raf = requestAnimationFrame(step);
    }
  }
  const io = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    run();
  });
  io.observe(el);
  document.addEventListener("visibilitychange", run);
  show(now());
  size();
  run();

  return {
    look: (x, y) => {
      look(x, y);
      active();
      run();
    },
    feel: (m, ms, then) => feel(m, ms, then),
    rest: (m) => {
      rest = m;
      show(now());
      run();
    },
    say,
    write,
    burst,
    kick,
    float: (on) => {
      bob = on;
      run();
    },
    wave,
    cheer,
    laptop,
    key: () => key(),
    curl,
    hover,
    poke,
    grab,
    drag,
    drop,
    dragged: () => {
      const was = grip.was;
      grip.was = false;
      return was;
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(raf);
      job?.cancel();
      lap.timers.forEach((id) => window.clearTimeout(id));
      io.disconnect();
      sizes.disconnect();
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener("pointermove", watch);
      window.removeEventListener("pointerdown", watch);
      fx.replaceChildren();
      gl?.dispose();
    },
  };
}

/**
 * Hassi as a button: a tap pokes it, a drag throws it. `notes` are lines it
 * may type on its laptop by itself when nobody has done anything for a while.
 */
export function Mascot({
  ref,
  locale,
  bob = true,
  side = "right",
  notes,
  className = "",
}: {
  ref?: Ref<MascotHandle>;
  locale: Locale;
  bob?: boolean;
  side?: "left" | "right" | "center";
  notes?: string[];
  className?: string;
}) {
  const root = useRef<HTMLButtonElement>(null);
  const api = useRef<Controller | null>(null);
  const lines = useRef(notes);
  useEffect(() => {
    lines.current = notes;
  }, [notes]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ctl = alive(el, {
      locale,
      bob,
      calm: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      notes: () => lines.current,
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
      look: (x, y) => api.current?.look(x, y),
      feel: (mood, ms, then) => api.current?.feel(mood, ms, then),
      rest: (mood) => api.current?.rest(mood),
      say: (text, ms) => api.current?.say(text, ms),
      write: (text, opts) => api.current?.write(text, opts) ?? Promise.resolve(),
      burst: (kind, n) => api.current?.burst(kind, n),
      kick: (amount) => api.current?.kick(amount),
      float: (on) => api.current?.float(on),
      wave: (ms) => api.current?.wave(ms),
      cheer: (ms) => api.current?.cheer(ms),
      laptop: (on) => api.current?.laptop(on),
      key: () => api.current?.key(),
      curl: (on) => api.current?.curl(on),
    }),
    [],
  );

  return (
    <button
      ref={root}
      type="button"
      className={"pet " + className}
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
        <canvas className="pet-gl" aria-hidden="true" />
        <span className="pet-css" aria-hidden="true">
          <span className="pet-css-body" />
          <span className="pet-css-head">
            <i />
            <i />
          </span>
        </span>
        <span className="pet-lap" aria-hidden="true">
          <span className="lap-body">
            <span className="lap-lid">
              <span className="lap-logo" />
            </span>
            <span className="lap-base" />
          </span>
        </span>
        <span className="pet-fx" aria-hidden="true" />
        <span className="pet-say" aria-hidden="true">
          <span className="pet-say-t" />
          <i className="pet-caret" />
        </span>
      </span>
    </button>
  );
}
