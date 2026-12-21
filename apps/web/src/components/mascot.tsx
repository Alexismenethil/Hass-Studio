"use client";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type { Locale } from "@/lib/content";
import { createHassi, type HassiPose } from "./hassi-gl";

/*
 * Hassi, the studio's mascot: a little figure of flowing prism light with
 * eyes that glow (components/hassi-gl.ts draws it).
 *
 * It is alive the way a face is: it blinks (sometimes twice, and often when
 * its eyes jump somewhere new), its eyes dart to the pointer and its head
 * follows a moment later, it breathes, and it dozes off when left alone.
 * Left to itself it keeps busy: it hops, hums a tune, stretches, peeks
 * around, winks, sparkles, looks at its own hand, or takes out its laptop to
 * work on something, a little spinner turning while it types, and says when
 * it is done.
 *
 * It notices things. A pointer that rushes past startles it, one that comes
 * slowly makes it curious; on it, it smiles, and falls in love if it stays.
 * A poke squashes it like jelly and makes it giggle, four quick pokes make it
 * dizzy, and it can be picked up and thrown, after which it bounces home.
 * Scrolling wobbles it. It says good morning, afternoon or evening, welcomes
 * back a visitor it has met, and is glad when someone comes back to the tab.
 * While an idea is written it listens, and when it recognises what kind of
 * thing it is (a café, a shop, a game…) its eyes sparkle and it says so.
 *
 * Its hands are small round mittens of light that pop out only when it needs
 * them: to wave, to cheer, to stretch, to think, to be shy and to type, when
 * they peek over the laptop's edge and bob on the keys.
 *
 * Where WebGL2 is missing a plainer CSS figure stands in. With reduced motion
 * it keeps still and only changes face.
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
  | "shy"
  | "spark"
  | "curious"
  | "hum";

type Fx = "hearts" | "sparks" | "stars" | "notes";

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
  /** Hears an idea as it is written; when it knows what kind of thing it is, it says so. */
  react(text: string): void;
  /** Hello, by the time of day, or welcoming back a visitor it has met before. */
  greet(ms?: number): void;
  /** Rests while it is hidden (the opening hides it as the reader flies in). */
  pause(on: boolean): void;
};

export const SAYINGS = {
  es: {
    name: "Hassi",
    label: "Hassi, la mascota de HASS Studio: un toque para saludar",
    hello: "¡Hola! Soy Hassi",
    greet: ["¡Buenos días! Soy Hassi", "¡Buenas tardes! Soy Hassi", "¡Buenas noches! Soy Hassi"],
    again: "¡Hola otra vez! Te extrañé",
    back: "¡Volviste!",
    startle: ["¡Uy!", "¡Qué rápido!", "¡Ay!"],
    done: "¡Listo!",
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
    /** What it works on by itself, a spinner turning beside the words. */
    notes: [
      "Diseñando",
      "Puliendo píxeles",
      "Mezclando colores",
      "Afinando curvas",
      "Soñando en RGB",
      "Ordenando ideas",
      "Probando botones",
      "Ajustando sombras",
      "Tomando un cafecito",
      "Dibujando",
    ],
  },
  en: {
    name: "Hassi",
    label: "Hassi, HASS Studio's mascot: tap to say hi",
    hello: "Hi! I'm Hassi",
    greet: ["Good morning! I'm Hassi", "Good afternoon! I'm Hassi", "Good evening! I'm Hassi"],
    again: "Hi again! I missed you",
    back: "You're back!",
    startle: ["Whoa!", "So fast!", "Eek!"],
    done: "Done!",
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
    notes: [
      "Designing",
      "Polishing pixels",
      "Mixing colours",
      "Tuning curves",
      "Dreaming in RGB",
      "Sorting ideas",
      "Testing buttons",
      "Tweaking shadows",
      "Sipping coffee",
      "Doodling",
    ],
  },
};

/** The kinds of ideas Hassi recognises, matched on the words without accents. */
const IDEAS: { k: RegExp; es: string; en: string }[] = [
  { k: /\b(cafe|cafeteria|coffee|barista|latte|cafecito)/, es: "¡Me encanta el café!", en: "I love coffee!" },
  {
    k: /\b(restaurante?s?|comida|cocina|menu|carta|pizza|sushi|burger|hamburguesa|shawarma|food|bakery|panaderia|pasteleria|postres?|helad|restaurant)/,
    es: "¡Ñam, qué rico!",
    en: "Yum, sounds tasty!",
  },
  { k: /\b(tienda|ecommerce|e-commerce|shop|store|vender|ventas|catalogo|carrito)/, es: "¡Una tienda! Qué emoción", en: "A shop! How exciting" },
  { k: /\b(apps?|aplicacion|movil|celular|android|ios|mobile)\b/, es: "¡Una app! Ya me la imagino", en: "An app! I can picture it" },
  { k: /\b(juegos?|videojuegos?|games?|gaming|jugar)\b/, es: "¡Un juego! ¿Puedo jugar?", en: "A game! Can I play?" },
  {
    k: /\b(escuela|colegio|clases|curso|educa|aprend|ninos|kids|school|learn|course|academ)/,
    es: "¡A aprender jugando!",
    en: "Learning made fun!",
  },
  { k: /\b(viajes?|turismo|hotel|tours?|travel|trip|hostal)\b/, es: "¡Me voy de viaje!", en: "Pack my bags!" },
  { k: /\b(marca|logo|branding|identidad|brand)/, es: "¡Una marca con estilo!", en: "A brand with style!" },
  { k: /\b(sistema|software|dashboard|panel|crm|erp|inventario|gestion|system)/, es: "¡Orden y magia!", en: "Order and magic!" },
  { k: /\b(musica|banda|cancion|dj|music|band|song|concierto)/, es: "¡Con ritmo!", en: "With rhythm!" },
  { k: /\b(mascotas?|perros?|gatos?|veterinari|pets?|dogs?|cats?|vet)\b/, es: "¡Amo a los animalitos!", en: "I love little animals!" },
  { k: /\b(gym|gimnasio|fitness|deporte|entren|yoga|sport|workout)/, es: "¡A moverse!", en: "Let's move!" },
  { k: /\b(salud|clinica|doctor|medic|dental|dentista|psicolog|health|clinic)/, es: "¡Cuidando a todos!", en: "Taking care of everyone!" },
  { k: /\b(web|pagina|sitio|landing|portafolio|portfolio|website|site)/, es: "¡Una web bonita, ya verás!", en: "A lovely website, you'll see!" },
];

type V4 = [number, number, number, number];
/**
 * One eye: open 0..1, smile (+ arc up, - arc down, asleep), size, and shape:
 * 1 the resting arch with its floor sloping down to the nose, 0 round, -1
 * worried (the arch turned over, its flat side rising to the nose).
 */
type Eye = V4;
type Face = { l: Eye; r: Eye; fx?: V4; fx2?: V4; blush?: number; tilt?: number; excite?: number };

const ARCH: Eye = [1, 0, 1, 1];
const ROUND: Eye = [1, 0, 1, 0];
const SMILE: Eye = [0.3, 1, 1, 0];
const FACES: Record<Mood, Face> = {
  idle: { l: ARCH, r: ARCH },
  listen: { l: [1, 0, 1.05, 0.55], r: [1, 0, 1.05, 0.55], tilt: 0.09 },
  happy: { l: SMILE, r: SMILE, blush: 0.65, excite: 0.4 },
  poke: { l: ROUND, r: ROUND, fx: [0, 0, 1, 0], blush: 0.85, excite: 0.7 },
  giggle: { l: SMILE, r: SMILE, blush: 0.9, excite: 0.6 },
  dizzy: { l: ROUND, r: ROUND, fx: [0, 1, 0, 0], excite: 0.8 },
  love: { l: ROUND, r: ROUND, fx: [1, 0, 0, 0], blush: 1, excite: 0.7 },
  wow: { l: [1, 0, 1.18, 0], r: [1, 0, 1.18, 0], excite: 0.5 },
  sleepy: { l: [0.1, -1, 1, 0.6], r: [0.1, -1, 1, 0.6], tilt: 0.13, excite: -0.3 },
  pixel: { l: ARCH, r: ARCH, fx: [0, 0, 0, 1], excite: 1 },
  sad: { l: [0.95, 0, 0.96, -0.85], r: [0.95, 0, 0.96, -0.85], tilt: 0.08, excite: -0.3 },
  oops: { l: [1, 0, 1.08, -0.45], r: [1, 0, 1.08, -0.45], tilt: -0.07 },
  wink: { l: ARCH, r: SMILE, blush: 0.6, tilt: 0.08 },
  focus: { l: [0.82, 0, 0.98, 1], r: [0.82, 0, 0.98, 1], excite: 0.2 },
  think: { l: [0.85, 0, 0.96, 1], r: [1, 0, 1.04, 0.4], tilt: -0.1 },
  shy: { l: [0.3, 1, 0.95, 0], r: [0.3, 1, 0.95, 0], blush: 1, tilt: 0.14 },
  spark: { l: ROUND, r: ROUND, fx2: [1, 0, 0, 0], blush: 0.4, excite: 0.9 },
  curious: { l: [1, 0, 1.08, 0.55], r: [1, 0, 1, 0.75], tilt: 0.1 },
  hum: { l: SMILE, r: SMILE, blush: 0.35, excite: 0.2 },
};
const NONE: V4 = [0, 0, 0, 0];

const ICONS: Record<Fx, string> = {
  hearts:
    "M12 21s-7.5-4.6-9.6-9.2C.8 8.2 3 4.5 6.6 4.5c2.2 0 3.8 1.2 5.4 3.1 1.6-1.9 3.2-3.1 5.4-3.1 3.6 0 5.8 3.7 4.2 7.3C19.5 16.4 12 21 12 21Z",
  sparks: "M12 1.5c.7 6 4.5 9.8 10.5 10.5-6 .7-9.8 4.5-10.5 10.5-.7-6-4.5-9.8-10.5-10.5 6-.7 9.8-4.5 10.5-10.5Z",
  stars: "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8Z",
  notes: "M9 18.6a3.1 3.1 0 1 1-2.1-2.9V5.4L19.6 3v12.6a3.1 3.1 0 1 1-2.1-2.9V7.6L9 9.3Z",
};
const TINTS = ["#ff6fa6", "#b593ff", "#7fa8ff", "#ff9f7a", "#4fd3b6", "#ffbf3f"];
/** The spinner that turns while it works, back and forth. */
const SPIN = ["·", "✢", "✳\uFE0E", "✶", "✻", "✽", "✻", "✶", "✳\uFE0E", "✢"];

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

/** What its hands are doing: hidden, on the keys, or a gesture. */
type Hands = "none" | "type" | "wave" | "cheer" | "stretch" | "think" | "shy" | "inspect";
/** What it does by itself now and then, and how often, relatively. */
type Act = "hop" | "hum" | "stretch" | "peek" | "wink" | "shine" | "inspect" | "think" | "work";
const ACTS: [Act, number][] = [
  ["hop", 2],
  ["hum", 1.8],
  ["stretch", 1.3],
  ["peek", 1.4],
  ["wink", 1],
  ["shine", 1],
  ["inspect", 1.1],
  ["think", 0.9],
  ["work", 2.2],
];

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
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Gravity for its hops, in pixels per second squared. */
const G = 5200;

function alive(
  el: HTMLElement,
  o: { locale: Locale; bob: boolean; calm: boolean; notes: () => string[] | undefined },
): Controller {
  const move = el.querySelector<HTMLElement>(".pet-move")!;
  const canvas = el.querySelector<HTMLCanvasElement>(".pet-gl")!;
  const fx = el.querySelector<HTMLElement>(".pet-fx")!;
  const bubble = el.querySelector<HTMLElement>(".pet-say")!;
  const bubbleText = el.querySelector<HTMLElement>(".pet-say-t")!;
  const spinner = el.querySelector<HTMLElement>(".pet-spin")!;
  const lapBody = el.querySelector<HTMLElement>(".lap-body");
  const words = SAYINGS[o.locale];
  const calm = o.calm;
  let bob = o.bob;
  let disposed = false;
  const now = () => performance.now();
  const born = now();
  // A phone draws fewer pixels, and a modest one a lighter flow of colours.
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const device = navigator as Navigator & { deviceMemory?: number };
  const modest = (device.hardwareConcurrency || 8) <= 4 || (device.deviceMemory ?? 8) <= 4;

  const gl = createHassi(canvas);
  if (!gl) el.classList.add("no-gl");
  else if (modest) gl.detail(0);
  let box = 160;
  const rect = { x: 0, y: 0, w: 160, h: 160, at: -1e9 };
  const size = () => {
    box = el.clientWidth || 160;
    rect.at = -1e9;
    if (!gl) return;
    const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
    const px = Math.max(16, Math.round(box * 1.5 * dpr));
    gl.resize(px, px);
    run();
  };
  const sizes = new ResizeObserver(size);
  sizes.observe(el);
  // Where it is on screen, measured a few times a second at most.
  const measure = (t: number) => {
    if (t - rect.at < 250) return;
    rect.at = t;
    const b = el.getBoundingClientRect();
    rect.x = b.left;
    rect.y = b.top;
    rect.w = b.width;
    rect.h = b.height;
  };

  // Faces: one it rests in, and one for a while on top of it.
  let rest: Mood = "idle";
  let hovered = false;
  let sleeping = false;
  let curious = false;
  let temp: { mood: Mood; until: number; then?: [Mood, number] } | null = null;
  let mood: Mood = "idle";
  const face = { l: [...ARCH], r: [...ARCH], fx: [...NONE], fx2: [...NONE], blush: 0, tilt: 0, excite: 0 };

  // The laptop: out of the way, out, open, and on.
  const lap = { want: false, out: false, open: false, on: false, timers: [] as number[] };
  let lastKey = -1e9;

  // Blinks, declared early: a look can ask for one.
  let blinkAt = now() + 1400 + Math.random() * 1800;
  let blinkStart = -1;
  let twice = false;

  const pick = (t: number): Mood => {
    if (temp && t >= temp.until) {
      const then = temp.then;
      temp = then ? { mood: then[0], until: t + then[1] } : null;
    }
    if (temp) return temp.mood;
    if (hovered) return "happy";
    if (sleeping) return "sleepy";
    if (lap.on && t - lastKey < 1400) return "focus";
    if (curious && rest === "idle") return "curious";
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

  // Words, said at once or typed; while it works, a spinner turns beside them.
  let sayUntil = 0;
  let job: { cancel(): void } | null = null;
  let spinTimer = 0;
  const spin = (on: boolean) => {
    window.clearInterval(spinTimer);
    spinTimer = 0;
    bubble.classList.toggle("is-working", on);
    spinner.textContent = on ? SPIN[4] : "";
    if (!on || calm) return;
    let i = 0;
    spinTimer = window.setInterval(() => {
      spinner.textContent = SPIN[++i % SPIN.length];
    }, 120);
  };
  const open = () => {
    if (!bubble.classList.contains("is-on")) {
      void bubble.offsetWidth;
      bubble.classList.add("is-on");
    }
  };
  const say = (text: string, ms = 1900) => {
    job?.cancel();
    spin(false);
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
    for (let i = 0; i < n; i++) {
      const s = document.createElement("span");
      s.className = "pet-bit" + (kind === "notes" ? " is-note" : "");
      const a = kind === "notes" ? -Math.PI / 2 + (Math.random() < 0.5 ? -0.7 : 0.7) : -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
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

  // Anything at all wakes it up; something done to it or with it also stops
  // whatever it was doing by itself.
  let lastActive = now();
  let lastDirect = now();
  const active = () => {
    lastActive = now();
    if (!sleeping) return;
    sleeping = false;
    feel("wow", 650, ["giggle", 900]);
    say(words.wake);
  };
  const busy = () => {
    lastDirect = now();
    active();
    stopAct();
  };

  // Springs: the jelly, the head that lags behind it, nods, the sway of
  // typing, the two hands on the keys, the throw and the hop.
  const jelly: Spring = { x: 0, v: 0 };
  const lag: Spring = { x: 0, v: 0 };
  const nod: Spring = { x: 0, v: 0 };
  const sway: Spring = { x: 0, v: 0 };
  const lifts: [Spring, Spring] = [
    { x: 0, v: 0 },
    { x: 0, v: 0 },
  ];
  const off = { x: 0, y: 0, vx: 0, vy: 0 };
  const hop = { y: 0, v: 0 };
  const kick = (amount: number) => {
    if (!calm) jelly.v += amount;
    run();
  };
  const jump = () => {
    if (calm) return;
    hop.v = -Math.sqrt(2 * G * box * 0.3);
    jelly.v -= 2.8;
    run();
  };

  // Where it looks (x right, y down), and the head that follows the eyes.
  const gaze = { x: 0, y: 0, tx: 0, ty: 0, last: -1e9, wander: 0, jitter: 0, jx: 0, jy: 0 };
  const turn = { x: 0, y: 0 };
  const look = (x: number, y: number) => {
    const l = Math.hypot(x, y);
    const k = l > 1 ? 1 / l : 1;
    const nx = x * k;
    const ny = y * k;
    // A big jump of the eyes often comes with a blink.
    if (Math.hypot(nx - gaze.tx, ny - gaze.ty) > 0.75 && blinkStart < 0 && Math.random() < 0.35) {
      blinkAt = Math.min(blinkAt, now() + 30);
    }
    gaze.tx = nx;
    gaze.ty = ny;
    gaze.last = now();
  };
  const ptr = { x: 0, y: 0, t: 0, speed: 0, fresh: false, mouse: false };
  const watch = (e: PointerEvent) => {
    const t = now();
    const dt = Math.max(8, t - ptr.t);
    const v = (Math.hypot(e.clientX - ptr.x, e.clientY - ptr.y) / dt) * 1000;
    ptr.speed = ptr.t && t - ptr.t < 200 ? ptr.speed * 0.5 + v * 0.5 : 0;
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    ptr.t = t;
    ptr.mouse = e.pointerType === "mouse" || e.pointerType === "pen";
    ptr.fresh = true;
    active();
    run();
  };
  window.addEventListener("pointermove", watch, { passive: true });
  window.addEventListener("pointerdown", watch, { passive: true });

  // Hands: hidden, on the keys while the laptop is open, or a gesture.
  let handTemp: Hands = "none";
  let handUntil = 0;
  const handAt = [
    [-0.5, -0.62, 0.25],
    [0.5, -0.62, -0.25],
  ];
  const handSize: [Spring, Spring] = [
    { x: 0, v: 0 },
    { x: 0, v: 0 },
  ];
  const gesture = (h: Hands, ms: number) => {
    handTemp = h;
    handUntil = now() + ms;
    run();
  };
  const wave = (ms = 1600) => gesture("wave", ms);
  const cheer = (ms = 1800) => gesture("cheer", ms);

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

  // A key: a hand hops up off the keys and comes down on one, the laptop
  // gives a little, and a bit flies off the screen.
  let hand = 0;
  let lastBit = 0;
  let glow = 0;
  const press = (glyph?: string) => {
    const t = now();
    if (!lap.want) laptop(true);
    lastKey = t;
    hand ^= 1;
    if (!calm) {
      lifts[hand].v += 3.6;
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

  /** Types a line into the bubble; resolves true once it is all there, false if cut short. */
  const writeLine = (text: string, opts: { hold?: number; typo?: boolean; working?: boolean } = {}) =>
    new Promise<boolean>((resolve) => {
      job?.cancel();
      const hold = opts.hold ?? 2400;
      let over = false;
      let timer = 0;
      const end = (whole: boolean) => {
        if (over) return;
        over = true;
        window.clearTimeout(timer);
        bubble.classList.remove("is-writing");
        if (!whole) spin(false);
        if (job === me) job = null;
        resolve(whole);
      };
      const me = { cancel: () => end(false) };
      job = me;
      spin(!!opts.working);
      if (calm) {
        laptop(true);
        bubbleText.textContent = text;
        open();
        sayUntil = now() + hold;
        end(true);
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
          end(true);
          return;
        }
        if (s.notice) feel("oops", 520);
        else if (s.erase) {
          typed = Array.from(typed).slice(0, -1).join("");
          bubbleText.textContent = typed;
          press("");
        } else if (s.ch !== undefined) {
          typed += s.ch;
          bubbleText.textContent = typed;
          press(s.ch.trim() ? s.ch : "");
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
    busy();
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
    busy();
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
    busy();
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
    off.vx = clamp(grip.vx * 0.5, -3000, 3000);
    off.vy = clamp(grip.vy * 0.5, -3000, 3000);
    feel("wow", 380, ["giggle", 1000]);
    kick(-2.6);
    if (Math.hypot(off.x, off.y) > 60) say(words.fly, 1300);
  };

  // Ideas: after a pause in the writing, the kind of thing it is.
  let reactTimer = 0;
  let lastIdea = -1;
  const react = (text: string) => {
    window.clearTimeout(reactTimer);
    reactTimer = window.setTimeout(() => {
      if (disposed) return;
      const plain = text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      const i = IDEAS.findIndex((idea) => idea.k.test(plain));
      if (i < 0 || i === lastIdea) return;
      lastIdea = i;
      feel("spark", 1300, ["happy", 900]);
      burst("sparks", 4);
      kick(1.6);
      say(IDEAS[i][o.locale], 2400);
    }, 800);
  };

  // Hello, by the time of day; a visitor it has met before is welcomed back.
  const greet = (ms = 2600) => {
    const h = new Date().getHours();
    let line = words.greet[h >= 5 && h < 12 ? 0 : h >= 12 && h < 19 ? 1 : 2];
    try {
      const met = Number(localStorage.getItem("hass-hassi-met") || 0);
      if (met && Date.now() - met > 20 * 60 * 1000) line = words.again;
      localStorage.setItem("hass-hassi-met", String(Date.now()));
    } catch {
      /* Without storage every visit is a first one. */
    }
    say(line, ms);
  };

  // What it does by itself, now and then, while nobody is busy with it.
  let acting: Act | null = null;
  let lastAct: Act | null = null;
  let actAt = now() + 6000 + Math.random() * 3000;
  let actTimers: number[] = [];
  let humming = false;
  let reachTo = 0;
  const soon = (ms: number, fn: () => void) => {
    actTimers.push(window.setTimeout(() => !disposed && fn(), ms));
  };
  const actDone = (ms: number) =>
    soon(ms, () => {
      acting = null;
      actAt = now() + 5000 + Math.random() * 4500;
    });
  function stopAct() {
    if (!acting) return;
    actTimers.forEach((id) => window.clearTimeout(id));
    actTimers = [];
    if (acting === "work") {
      job?.cancel();
      if (bubble.classList.contains("is-working")) {
        spin(false);
        bubble.classList.remove("is-on");
        sayUntil = 0;
      }
      laptop(false);
    }
    if (handTemp !== "wave" && handTemp !== "cheer") handUntil = 0;
    acting = null;
    humming = false;
    reachTo = 0;
    actAt = now() + 9000 + Math.random() * 5000;
  }
  const startAct = () => {
    const notes = o.notes();
    const pool = ACTS.filter(
      ([a]) => a !== lastAct && (a !== "work" || (!!notes?.length && !lap.want)),
    );
    let r = Math.random() * pool.reduce((sum, [, w]) => sum + w, 0);
    let act = pool[0][0];
    for (const [a, w] of pool) {
      r -= w;
      if (r <= 0) {
        act = a;
        break;
      }
    }
    acting = act;
    lastAct = act;
    if (act === "hop") {
      // A crouch, a jump, and a landing that squashes it; sometimes two.
      const jumps = Math.random() < 0.35 ? 2 : 1;
      for (let j = 0; j < jumps; j++) {
        soon(j * 640, () => {
          kick(2.2);
          feel("happy", 760);
        });
        soon(j * 640 + 140, jump);
      }
      actDone(jumps * 640 + 520);
    } else if (act === "hum") {
      humming = true;
      feel("hum", 3400);
      for (let i = 0; i < 5; i++) soon(250 + i * 650, () => burst("notes", 1));
      soon(3400, () => {
        humming = false;
      });
      actDone(3700);
    } else if (act === "stretch") {
      reachTo = 1;
      gesture("stretch", 1500);
      feel("sleepy", 1500, ["happy", 700]);
      soon(1450, () => {
        reachTo = 0;
        kick(2.6);
      });
      actDone(2300);
    } else if (act === "peek") {
      const side = Math.random() < 0.5 ? -1 : 1;
      feel("curious", 2500, ["happy", 700]);
      look(side, -0.15);
      soon(900, () => look(-side, 0));
      soon(1850, () => look(0, 0));
      actDone(3300);
    } else if (act === "wink") {
      look(0, 0);
      feel("wink", 950, ["happy", 500]);
      soon(160, () => burst("sparks", 2));
      actDone(1700);
    } else if (act === "shine") {
      feel("spark", 1500, ["happy", 600]);
      soon(80, () => {
        burst("sparks", 5);
        sway.v += 1.3;
      });
      soon(330, () => {
        sway.v -= 1.8;
      });
      soon(580, () => {
        sway.v += 1.2;
      });
      actDone(2300);
    } else if (act === "inspect") {
      gesture("inspect", 2200);
      feel("curious", 2200, ["happy", 600]);
      soon(200, () => look(0.3, 0.85));
      soon(2150, () => look(0, 0));
      actDone(2900);
    } else if (act === "think") {
      gesture("think", 2300);
      feel("think", 2300, ["happy", 600]);
      look(0.55, -0.6);
      soon(2250, () => look(0, 0));
      actDone(3000);
    } else {
      const line = notes![(Math.random() * notes!.length) | 0];
      laptop(true);
      soon(820, () => {
        void writeLine(line + "…", { hold: 60000, typo: Math.random() < 0.5, working: true }).then((whole) => {
          if (!whole || acting !== "work") return;
          soon(1500 + Math.random() * 1000, () => {
            say(words.done, 1500);
            cheer(1100);
            feel("happy", 1200);
            burst("sparks", 3);
            soon(1000, () => {
              if (!job) laptop(false);
            });
            actDone(1500);
          });
        });
      });
    }
    run();
  };

  // Back to the tab after a while: it is glad, and waves.
  let hiddenAt = 0;
  // Scrolling wobbles it and it glances the way the page goes.
  let scrollY = window.scrollY;
  let scrollAt = 0;
  const scrolled = () => {
    const y = window.scrollY;
    const dy = y - scrollY;
    scrollY = y;
    if (calm || !seen || paused) return;
    active();
    const t = now();
    if (Math.abs(dy) < 3 || t - scrollAt < 140) return;
    scrollAt = t;
    jelly.v += clamp(dy * 0.02, -1.4, 1.4);
    if (t - gaze.last > 900) {
      gaze.ty = dy > 0 ? 0.55 : -0.55;
      gaze.last = t - 1800;
    }
    run();
  };
  window.addEventListener("scroll", scrolled, { passive: true });

  // The loop, only while it can be seen.
  let raf = 0;
  let last = now();
  let seen = true;
  let paused = false;
  let flow = Math.random() * 10;
  let zAt = 0;
  let startleAt = 0;
  let nearFor = 0;
  // Lively: something is moving; otherwise a phone draws every other frame.
  let lively = true;
  let drawn = 0;
  const curlV = { x: 0 };
  const screen = { x: 0 };
  const reach = { x: 0 };
  const humK = { x: 0 };
  let shown = { move: "", lift: "", curl: "" };
  const pose: HassiPose = {
    time: 0,
    flow: 0,
    fig: [1, 1, 0, 0],
    head: [0, 0, 0, 0],
    gaze: [0, 0],
    eyeL: [...ARCH],
    eyeR: [...ARCH],
    fx: [0, 0, 0, 0],
    fx2: [0, 0, 0, 0],
    mood: [0, 0, 0, 1],
    armL: [0, 0, 0, 0],
    armR: [0, 0, 0, 0],
  };

  const step = (t: number) => {
    raf = 0;
    if (disposed) return;
    if (coarse && !lively && !calm && t - drawn < 30) {
      raf = requestAnimationFrame(step);
      return;
    }
    drawn = t;
    const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000));
    last = t;
    const s = (t - born) / 1000;

    // The pointer, measured from the head: it looks at it, is startled when it
    // rushes past, and curious when it comes slowly.
    if (ptr.fresh) {
      ptr.fresh = false;
      measure(t);
      const cx = rect.x + rect.w / 2 + off.x;
      const cy = rect.y + rect.h * 0.31 + off.y;
      const reachPx = Math.max(180, rect.w * 1.6);
      look((ptr.x - cx) / reachPx, (ptr.y - cy) / reachPx);
      const d = Math.hypot(ptr.x - cx, ptr.y - cy);
      if (ptr.mouse && !calm && !hovered && grip.id < 0) {
        if (ptr.speed > 2600 && d < rect.w * 1.3 && t > startleAt && !temp && !acting) {
          startleAt = t + 8000;
          feel("wow", 420, ["oops", 650]);
          kick(2.8);
          if (Math.random() < 0.55) say(words.startle[(Math.random() * words.startle.length) | 0], 1000);
        }
        nearFor = d < rect.w * 1.25 && ptr.speed < 600 ? nearFor + dt : 0;
      }
    }
    curious = nearFor > 0.5 && t - ptr.t < 1500;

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

    // What it gets up to by itself, while the visitor is around.
    if (
      !calm &&
      !acting &&
      t > actAt &&
      !sleeping &&
      !hovered &&
      !curious &&
      !temp &&
      !job &&
      grip.id < 0 &&
      curlTo === 0 &&
      t - lastDirect > 6000 &&
      t - lastActive < 60000
    ) {
      startAct();
    }
    if (!sleeping && !acting && !hovered && rest === "idle" && !temp && !lap.want && !job && t - lastActive > 40000) {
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
      spin(false);
      bubble.classList.remove("is-on");
    }
    show(t);

    // The face melts towards the mood's.
    const f = FACES[mood];
    const kFace = calm ? 1 : ease(15, dt);
    near(face.l, f.l, kFace);
    near(face.r, f.r, kFace);
    near(face.fx, f.fx ?? NONE, kFace);
    near(face.fx2, f.fx2 ?? NONE, kFace);
    face.blush += ((f.blush ?? 0) - face.blush) * (calm ? 1 : ease(6, dt));
    face.tilt += ((f.tilt ?? 0) - face.tilt) * (calm ? 1 : ease(5, dt));
    face.excite += ((f.excite ?? 0) - face.excite) * (calm ? 1 : ease(4, dt));

    // Blinking, sometimes twice.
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

    // The hands: where they go for what they are doing.
    const mode: Hands = t < handUntil ? handTemp : curlTo > 0 ? "none" : lap.open ? "type" : "none";
    const wv = s * 9;
    const aim = (i: 0 | 1): V4 => {
      const side = i ? 1 : -1;
      const away: V4 = [side * 0.5, -0.62, -side * 0.25, 0];
      switch (mode) {
        case "type":
          return [side * 0.25, -0.35 + lifts[i].x * 0.5, -side * 0.2, 1];
        case "wave":
          return i ? [0.76 + Math.sin(wv) * 0.02, 0.3 + Math.cos(wv) * 0.015, -0.35 + Math.sin(wv) * 0.5, 1] : away;
        case "cheer":
          return [side * 0.8, 0.5 + Math.abs(Math.sin(wv + i * 1.6)) * 0.07, -side * (0.4 - Math.sin(wv + i) * 0.2), 1];
        case "stretch":
          return [side * 0.42, 1.1 + Math.sin(s * 3 + i) * 0.02, -side * 0.3, 1];
        case "think":
          return i ? [0.3, -0.33 + Math.sin(s * 2.4) * 0.01, 0.55, 1] : away;
        case "shy":
          return [side * (0.12 + Math.sin(s * 5 + i * 2) * 0.012), -0.6, side * 0.35, 1];
        case "inspect":
          return i ? [0.24, -0.28 + Math.sin(s * 2.2) * 0.02, 0.25 + Math.sin(s * 3.1) * 0.55, 1] : away;
        default:
          return away;
      }
    };
    const aims = [aim(0), aim(1)];
    const kHand = calm ? 1 : ease(14, dt);
    for (let i = 0; i < 2; i++) {
      const g = aims[i];
      const at = handAt[i];
      // A hand pops out right where it is wanted.
      if (handSize[i].x < 0.04 && g[3] > 0) {
        at[0] = g[0];
        at[1] = g[1];
        at[2] = g[2];
      }
      at[0] += (g[0] - at[0]) * kHand;
      at[1] += (g[1] - at[1]) * kHand;
      at[2] += (g[2] - at[2]) * kHand;
      if (calm) handSize[i].x = g[3];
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
        spring(handSize[0], aims[0][3], 300, 16, h);
        spring(handSize[1], aims[1][3], 300, 16, h);
        if (hop.v !== 0 || hop.y < 0) {
          hop.v += G * h;
          hop.y += hop.v * h;
          if (hop.y >= 0 && hop.v > 0) {
            hop.y = 0;
            hop.v = 0;
            jelly.v += 3.4;
          }
        }
        if (grip.moved) continue;
        off.vx += (-80 * off.x - 11 * off.vx) * h;
        off.vy += (-80 * off.y - 11 * off.vy) * h;
        off.x += off.vx * h;
        off.y += off.vy * h;
      }
      jelly.x = clamp(jelly.x, -0.3, 0.3);
    }
    curlV.x += (curlTo - curlV.x) * (calm ? 1 : ease(6, dt));
    screen.x += ((lap.on ? 1 : 0) - screen.x) * (calm ? 1 : ease(5, dt));
    reach.x += (reachTo - reach.x) * (calm ? 1 : ease(5, dt));
    humK.x += ((humming ? 1 : 0) - humK.x) * (calm ? 1 : ease(4, dt));
    glow *= Math.exp(-dt * 9);
    flow += dt * (0.06 + 0.16 * Math.max(-0.3, face.excite) + 0.35 * curlV.x);

    // The body: breathing, the jelly, stretched along its own speed when
    // thrown, reaching up when it stretches, swaying to its tune.
    const breath = calm ? 0 : Math.sin(s * 1.7);
    const speed = Math.min(0.2, Math.hypot(vx, vy) / 2600);
    const ax = Math.abs(vx) / (Math.abs(vx) + Math.abs(vy) + 1e-3);
    const beat = Math.sin(s * 4.4);
    const sx = (1 + jelly.x) * (1 - 0.006 * breath) * (1 + speed * ax - speed * 0.55 * (1 - ax)) * (1 - 0.07 * reach.x);
    const sy = (1 - jelly.x * 0.85) * (1 + 0.014 * breath) * (1 + speed * (1 - ax) - speed * 0.55 * ax) * (1 + 0.1 * reach.x);
    const lean = calm
      ? 0
      : sway.x * 0.1 + clamp(vx / 2400, -0.22, 0.22) + Math.sin(s * 0.5) * 0.012 + beat * 0.07 * humK.x;

    // The head: it follows the eyes, nods, lags behind the jelly, and has moods of its own.
    let hx = turn.x * 0.05;
    let hy =
      -turn.y * 0.035 + lag.x + nod.x * 0.05 + (calm ? 0 : Math.sin(s * 1.7 - 0.6) * 0.008) + Math.abs(beat) * 0.014 * humK.x;
    let tilt = -turn.x * 0.07 + face.tilt + (calm ? 0 : Math.sin(s * 0.55) * 0.02) + Math.sin(s * 4.4 + 0.6) * 0.12 * humK.x;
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
    pose.fx2 = [face.fx2[0], face.fx2[1], face.fx2[2], face.fx2[3]];
    pose.mood = [face.blush, screen.x * (0.85 + 0.15 * glow), face.excite + curlV.x * 0.5, 1];
    pose.armL = [handAt[0][0], handAt[0][1], handAt[0][2], Math.max(0, handSize[0].x)];
    pose.armR = [handAt[1][0], handAt[1][1], handAt[1][2], Math.max(0, handSize[1].x)];
    if (gl) {
      if (gl.lost()) el.classList.add("no-gl");
      else gl.render(pose);
    }

    // The whole of it: thrown about, hopping, and bobbing if it floats. Its
    // styles are only written when they change.
    const bx = bob && !calm ? Math.sin(s * 0.9) * 2.5 : 0;
    const by = bob && !calm ? Math.sin(s * 1.7) * 5 : 0;
    const transform =
      "translate3d(" + (off.x + bx).toFixed(1) + "px," + (off.y + by + hop.y).toFixed(1) + "px,0)";
    const lift = (by / 5 + (hop.y / (box * 0.3)) * 1.2).toFixed(2);
    const curled = curlV.x.toFixed(3);
    if (transform !== shown.move) move.style.transform = transform;
    if (lift !== shown.lift) el.style.setProperty("--lift", lift);
    if (curled !== shown.curl) el.style.setProperty("--curl", curled);
    shown = { move: transform, lift, curl: curled };

    lively =
      t - lastDirect < 2500 ||
      !!acting ||
      !!temp ||
      hovered ||
      grip.id >= 0 ||
      hop.v !== 0 ||
      Math.abs(jelly.v) + Math.abs(off.vx) + Math.abs(off.vy) > 0.05 ||
      handSize[0].x + handSize[1].x > 0.01 ||
      Math.abs(curlTo - curlV.x) > 0.01 ||
      typing;

    if (calm) {
      // Still: draw again only when something is due to change.
      const due = Math.min(temp ? temp.until : Infinity, sayUntil || Infinity, t < handUntil ? handUntil : Infinity);
      if (due < Infinity) window.setTimeout(run, Math.max(16, due - now() + 8));
      return;
    }
    if (seen && !paused && !document.hidden) raf = requestAnimationFrame(step);
  };
  function run() {
    if (!raf && !disposed && seen && !paused && !document.hidden) {
      last = now();
      raf = requestAnimationFrame(step);
    }
  }
  const io = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    run();
  });
  io.observe(el);
  const visible = () => {
    if (document.hidden) {
      hiddenAt = now();
      return;
    }
    if (hiddenAt && now() - hiddenAt > 15000 && seen && !paused && !calm && !sleeping) {
      window.setTimeout(() => {
        if (disposed || job) return;
        feel("wow", 380, ["happy", 1500]);
        kick(2.2);
        wave(1500);
        say(words.back, 2200);
      }, 450);
    }
    hiddenAt = 0;
    lastActive = now();
    run();
  };
  document.addEventListener("visibilitychange", visible);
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
    write: (text, opts) => {
      busy();
      return writeLine(text, opts).then(() => undefined);
    },
    burst,
    kick,
    float: (on) => {
      bob = on;
      run();
    },
    wave,
    cheer,
    laptop: (on) => {
      busy();
      laptop(on);
    },
    key: () => {
      busy();
      press();
    },
    curl: (on) => {
      busy();
      curl(on);
    },
    react: (text) => {
      busy();
      react(text);
    },
    greet,
    pause: (on) => {
      if (on === paused) return;
      paused = on;
      if (on) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else run();
    },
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
      window.clearInterval(spinTimer);
      window.clearTimeout(reactTimer);
      actTimers.forEach((id) => window.clearTimeout(id));
      lap.timers.forEach((id) => window.clearTimeout(id));
      io.disconnect();
      sizes.disconnect();
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("scroll", scrolled);
      window.removeEventListener("pointermove", watch);
      window.removeEventListener("pointerdown", watch);
      fx.replaceChildren();
      gl?.dispose();
    },
  };
}

/**
 * Hassi as a button: a tap pokes it, a drag throws it. `notes` are the things
 * it may work on by itself on its laptop when nobody is busy with it.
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
      react: (text) => api.current?.react(text),
      greet: (ms) => api.current?.greet(ms),
      pause: (on) => api.current?.pause(on),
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
          <span className="pet-spin" />
          <span className="pet-say-t" />
          <i className="pet-caret" />
        </span>
      </span>
    </button>
  );
}
