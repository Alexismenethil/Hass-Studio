import { NoToneMapping, PerspectiveCamera, Scene, Vector3, Vector4, WebGLRenderer } from "three";
import { Air, Wishes } from "./air";
import { Around } from "./around";
import { Balls } from "./balls";
import { Forest } from "./forest";
import { Gifts, type Gift, type Offered } from "./gifts";
import { SEATS } from "./grow";
import { Hassi, HASSI_SIZE } from "./hassi";
import { Kiln } from "./kiln";
import { clamp, ease, mix, smooth, type Uniforms } from "./kit";
import { ground, Land } from "./land";
import { PLAIN, type Look } from "./look";
import { Marks } from "./marks";
import { SKIES, TINTS, TREES, type RGB } from "./palettes";
import { Pets } from "./pets";
import type { Pose, Shot } from "./poses";
import { Sky } from "./sky";
import { Sparks } from "./sparks";
import { Star } from "./star";
import { Tree } from "./tree";
import { Village } from "./village";

/*
 * The place, and everything one can ask of it: how it looks, what hangs from
 * the tree, where to look from, and the little scenes that Hassi plays in it.
 * The page only talks to this; nothing in here knows about the page.
 */
export type Bars = { top: number; right: number; bottom: number; left: number };
export type ViewId = "whole" | "poster" | "tree" | "lights" | "top" | "friends" | "around" | "sky" | "hassi" | "gift";
/** Where it looks, how much of it must fit, from what height; and the ground it rests on, if there is room to spare. */
type View = { at: [number, number, number]; tall: number; wide: number; up: number; foot?: number };

const VIEWS: Record<Exclude<ViewId, "gift">, View> = {
  whole: { at: [0, 2.12, 0], tall: 4.75, wide: 3.36, up: 1.3 },
  poster: { at: [0, 2.12, 0], tall: 4.75, wide: 3.45, up: 1.3 },
  tree: { at: [0, 2.04, 0], tall: 4.66, wide: 3.1, up: 1.7 },
  lights: { at: [0, 2.2, 0], tall: 3.5, wide: 2.9, up: 1.9 },
  top: { at: [0, 3.78, 0], tall: 1.75, wide: 1.9, up: 3.25 },
  friends: { at: [0.02, 0.78, 1.1], tall: 1.75, wide: 3.15, up: 1.15, foot: -0.3 },
  around: { at: [0, 0.86, 0.7], tall: 2.5, wide: 3.9, up: 1.9, foot: -0.45 },
  sky: { at: [0, 2.75, 0], tall: 6.3, wide: 4.2, up: 0.95 },
  hassi: { at: [0.78, 0.86, 1.5], tall: 1.72, wide: 1.72, up: 1.12, foot: -0.22 },
};

/** What a phone is asked to draw. It starts where it seems able to, and goes down if it cannot keep up. */
const LEVELS = [
  { dpr: 2, full: 1, flakes: 1, mirror: true },
  { dpr: 1.6, full: 0.86, flakes: 0.75, mirror: true },
  { dpr: 1.3, full: 0.7, flakes: 0.55, mirror: true },
  { dpr: 1, full: 0.55, flakes: 0.4, mirror: false },
];

export type Hits =
  | { kind: "gift"; id: string }
  | { kind: "hassi" }
  | { kind: "friend"; place: number }
  | { kind: "star" }
  | { kind: "tree"; height: number }
  | { kind: "train" }
  | { kind: "none" };

export type Heard = { on: boolean; beat: number; notes: ArrayLike<number> };
export type SoundId = "star" | "bell" | "hop" | "whoosh" | "hang" | "shake" | "pop" | "lit" | "fire" | "grow" | "snap";

type Handlers = {
  /** The first picture is on the screen. */
  ready?: () => void;
  tap?: (hit: Hits, x: number, y: number) => void;
  /** After each picture: where Hassi's head and hands are on the screen. */
  frame?: (head: { x: number; y: number; size: number }) => void;
  /** Something that ought to sound. */
  sound?: (what: SoundId, strength: number) => void;
  shaken?: () => void;
};

type Tween = { t: number; s: number; f: (k: number) => void; done: () => void };

const out3 = (k: number) => 1 - (1 - k) ** 3;
const both3 = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);

export class World {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(34, 1, 0.45, 220);
  readonly shared: Uniforms;
  readonly hassi: Hassi;
  readonly pets: Pets;
  readonly gifts: Gifts;
  readonly around: Around;
  readonly sparks: Sparks;
  readonly on: Handlers = {};
  /** What is playing just now, asked before every picture. */
  hear: (() => Heard) | null = null;

  private readonly sky: Sky;
  private readonly land: Land;
  private readonly forest: Forest;
  private readonly village: Village;
  private readonly air: Air;
  private readonly wishes: Wishes;
  private readonly tree: Tree;
  private readonly star: Star;
  private readonly balls: Balls;
  private readonly marks: Marks;
  private readonly kiln: Kiln;

  private look: Look = PLAIN;
  private size = { w: 1, h: 1, dirty: true };
  private bars: Bars = { top: 0, right: 0, bottom: 0, left: 0 };
  private level: number;
  private view: View = VIEWS.whole;
  private viewId: ViewId = "whole";
  private readonly at = new Vector3(0, 2.12, 0);
  private far = 11;
  private lens = 1;
  private up = 0.7;
  private yaw = -0.55;
  private yawTo = 0;
  private yawV = 0;
  private upAdd = 0;
  private upAddTo = 0;
  private zoom = 1;
  private zoomTo = 1;
  private tiltX = 0;
  private tiltTo = 0;
  private shiftX = 0;
  private shiftY = 0;
  private settle = 1.5;
  private readonly tweens: Tween[] = [];
  private raf = 0;
  private last = 0;
  private drawnAt = 0;
  private briskUntil = 0;
  private slow = { n: 0, ms: 0 };
  private stopped = false;
  private ready = false;
  private flurry = 0;
  private stir = 0;
  private snowTo = 0.75;
  private snowingTo = 0.75;
  private lanternsTo = 0.9;
  private fliesTo = 0;
  private flies = 0;
  private shineTo = 0.5;
  private busy = 0;
  private readonly tmp = new Vector3();
  private readonly tmp2 = new Vector3();
  private readonly unhook: (() => void)[] = [];

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly o: { calm?: boolean; touch?: boolean; level?: number } = {},
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: false, powerPreference: "high-performance" });
    this.renderer.toneMapping = NoToneMapping;
    this.level = o.level ?? this.guess();
    const v3 = (c: ArrayLike<number>) => ({ value: new Vector3(c[0], c[1], c[2]) });
    const s = SKIES[PLAIN.sky];
    const t = TREES[PLAIN.tree];
    const az = 0.3;
    const el = 0.235;
    const shared: Uniforms = (this.shared = {
      uTime: { value: 0 },
      uPixel: { value: 1 },
      uTall: { value: 1 },
      uEye: v3([0, 0, 0]),
      uZenith: v3(s.zenith),
      uHigh: v3(s.high),
      uMid: v3(s.mid),
      uLow: v3(s.low),
      uHorizon: v3(s.horizon),
      uSunCol: v3(s.sun),
      uSunDir: v3(s.sunDir),
      uSnowLit: v3(s.snowLit),
      uSnowShade: v3(s.snowShade),
      uWoodDark: v3(s.woodDark),
      uWoodLight: v3(s.woodLight),
      uGlow: { value: s.glow },
      uSnow: { value: 0.75 },
      uMoon: { value: s.moon },
      uMoonAt: { value: new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)) },
      uMoonBig: { value: 30 },
      uMistiness: { value: s.mist },
      uLanterns: { value: s.lanterns },
      uFlurry: { value: 0 },
      uStir: { value: 0 },
      uSnowing: { value: 0.75 },
      uFall: { value: new Vector3() },
      uFlake: v3([1, 1, 1]),
      uAurora: { value: s.aurora },
      uStars: { value: s.stars },
      uClouds: { value: s.clouds },
      uHeart: v3(t.heart),
      uBough: v3(t.bough),
      uTip: v3(t.tip),
      uRim: v3(t.rim),
      uPrism: { value: t.prism },
      uFrostiness: { value: t.frost },
      uWarm: v3([1, 0.74, 0.5]),
      uGrow: { value: 0 },
      uLit: { value: 0 },
      uShine: { value: 0.5 },
      uStarGlow: { value: 0 },
      uWind: { value: 0.3 },
      uBeat: { value: 0 },
      uTune: { value: 0 },
      uNotes: { value: Array.from({ length: 6 }, () => new Vector3(0, 9, 0)) },
      uWave: { value: new Vector4(0, 0, 0, -1) },
      uFaces: { value: Array.from({ length: 4 }, () => new Vector4()) },
    });
    const small = !!o.touch;
    const lean = small && this.level > 0;
    this.kiln = new Kiln(lean ? 0.76 : 1);
    this.sky = new Sky(shared);
    this.land = new Land(shared, lean);
    this.tree = new Tree(shared, lean);
    this.star = new Star(shared);
    this.forest = new Forest(shared, { needles: this.tree.needles, pads: this.tree.snow }, small ? 288 : 384);
    this.village = new Village(shared);
    this.air = new Air(shared, this.land.grain, small ? 620 : 900);
    this.wishes = new Wishes(shared);
    this.balls = new Balls(this.tree);
    this.marks = new Marks(shared);
    this.sparks = new Sparks(shared);
    this.gifts = new Gifts(shared, this.tree, this.kiln);
    this.pets = new Pets(shared, this.kiln);
    this.around = new Around(shared, this.kiln);
    this.hassi = new Hassi(shared);
    this.hassi.calm = this.pets.calm = !!o.calm;
    this.tree.group.position.y = 0.14;
    this.tree.group.add(this.star.group, this.balls.mesh, this.gifts.group);
    this.tree.reflection.position.y = -0.14;
    this.scene.add(
      this.forest.group,
      this.village.group,
      this.air.group,
      this.sky.lay,
      this.sky.stars,
      this.land.group,
      this.tree.group,
      this.tree.reflection,
      this.marks.mesh,
      this.around.group,
      this.pets.group,
      this.hassi.mesh,
      this.sparks.points,
      this.wishes.points,
    );
    this.fit();
    this.listen();
  }

  /** How much this device seems able to draw, before it has drawn anything. */
  private guess() {
    if (!this.o.touch) return (navigator.hardwareConcurrency || 8) <= 4 ? 1 : 0;
    const gl = this.renderer.getContext();
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String((info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) || "");
    const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 6;
    if (/Apple/.test(name)) return 0;
    if (/Adreno.*?([5-6][01]\d|50\d)|Mali-(T|G3|G5[0-2])|PowerVR/i.test(name) || memory <= 3) return 2;
    return memory >= 8 ? 1 : 2;
  }

  // ------------------------------------------------------------------ looks

  /** Dresses the place. What can melt from one into the other does. */
  setLook(look: Look, instant = false) {
    const was = this.look;
    this.look = look;
    this.tree.lamps(look.lights);
    this.balls.set(look.balls, instant);
    this.snowTo = [0.16, 0.75, 1.15][look.snow];
    this.snowingTo = { nieve: 0.72, nevada: 1, luciernagas: 0.18, linternas: 0.3, calma: 0 }[look.air];
    this.lanternsTo = look.air === "linternas" ? 1.2 : SKIES[look.sky].lanterns * 0.8;
    this.fliesTo = look.air === "luciernagas" ? 1 : 0;
    if (look.top !== was.top || instant) {
      if (look.top === "destello") this.star.wear(null);
      else
        void this.kiln.bake(`top:${look.top}`).then((g) => {
          if (this.look.top === look.top) this.star.wear(g);
        });
      if (!instant && this.ready) this.sparkle(this.tmp.set(0, 4.1, 0), 12);
    }
    if (look.hat !== was.hat || instant) void this.hassi.wear(look.hat);
    // The company comes once the tree has grown.
    if (this.hassi.present) {
      this.around.set(look.around);
      void this.pets.set(look.friends);
    }
    if (instant) this.melt(1);
    this.brisk(1600);
  }

  get looks() {
    return this.look;
  }

  private melt(k: number) {
    const u = this.shared;
    const s = SKIES[this.look.sky];
    const t = TREES[this.look.tree];
    const to = (name: string, c: RGB) => {
      const v = u[name].value as Vector3;
      v.x += (c[0] - v.x) * k;
      v.y += (c[1] - v.y) * k;
      v.z += (c[2] - v.z) * k;
    };
    const num = (name: string, v: number) => (u[name].value += (v - (u[name].value as number)) * k);
    to("uZenith", s.zenith);
    to("uHigh", s.high);
    to("uMid", s.mid);
    to("uLow", s.low);
    to("uHorizon", s.horizon);
    to("uSunCol", s.sun);
    to("uSunDir", s.sunDir);
    to("uSnowLit", s.snowLit);
    to("uSnowShade", s.snowShade);
    to("uWoodDark", s.woodDark);
    to("uWoodLight", s.woodLight);
    to("uHeart", t.heart);
    to("uBough", t.bough);
    to("uTip", t.tip);
    to("uRim", t.rim);
    num("uGlow", s.glow);
    num("uMoon", s.moon);
    num("uMistiness", s.mist);
    num("uLanterns", this.lanternsTo);
    // The more gifts there are, the more the sky joins in.
    num("uAurora", s.aurora + s.stars * 0.14 * (this.shineTo * 2 - 1));
    num("uStars", s.stars);
    num("uClouds", s.clouds);
    num("uPrism", t.prism);
    num("uFrostiness", t.frost * mix(0.5, 1.15, clamp(this.snowTo)));
    num("uSnowing", Math.min(1, this.snowingTo + this.stir));
    num("uShine", this.shineTo);
    this.flies += (this.fliesTo - this.flies) * k;
    this.air.flies(this.flies);
  }

  /** What hangs from the tree: the more there is, the more it shines. */
  setGifts(list: Gift[], instant = false) {
    this.shineTo = 0.5 + 0.5 * (1 - Math.exp(-list.length / 14));
    this.brisk(2500);
    return this.gifts.set(list, instant);
  }

  // ----------------------------------------------------------------- frames

  /** The part of the screen that is free of words and buttons. */
  setBars(bars: Partial<Bars>) {
    this.bars = { top: 0, right: 0, bottom: 0, left: 0, ...bars };
    this.brisk(900);
  }

  /** Where to look from. Coming back to a view leaves the turn the visitor gave it. */
  look2(id: Exclude<ViewId, "gift">, turn?: number) {
    this.viewId = id;
    this.view = VIEWS[id];
    this.gifts.choose(null);
    this.zoomTo = 1;
    this.upAddTo = 0;
    if (turn !== undefined) this.face(turn);
    if (this.aside) {
      this.aside = false;
      this.hassi.go(HOME[0], HOME[1]);
    }
    this.brisk(1800);
  }

  /** Comes up to one gift. */
  approach(seat: number, close = 1) {
    const s = SEATS[seat];
    this.viewId = "gift";
    this.view = { at: [s.at[0] * 0.92, s.at[1] - 0.02, s.at[2] * 0.92], tall: 1.5 / close, wide: 1.35 / close, up: Math.max(0.7, s.at[1] + 0.34) };
    this.zoomTo = 1;
    this.upAddTo = 0;
    this.face(s.around);
    this.brisk(1800);
    const there = this.gifts.at(seat);
    if (there) {
      void this.gifts.refine(there.shape);
      this.gifts.choose(there.id);
    }
    // Hassi steps aside, so as not to stand in front of it.
    const mine = Math.atan2(this.hassi.at.x, this.hassi.at.z);
    const off = Math.atan2(Math.sin(mine - s.around), Math.cos(mine - s.around));
    if (this.hassi.present && !this.hassi.away && Math.abs(off) < 0.5) {
      const a = s.around + (off < 0 ? -0.62 : 0.62);
      this.hassi.go(Math.sin(a) * 1.9, Math.cos(a) * 1.9);
      this.aside = true;
    }
  }
  private aside = false;

  private face(turn: number) {
    // The short way round.
    const d = Math.atan2(Math.sin(turn - this.yawTo), Math.cos(turn - this.yawTo));
    this.yawTo += d;
    this.yawV = 0;
  }

  private fit() {
    this.size.w = this.canvas.clientWidth || innerWidth;
    this.size.h = this.canvas.clientHeight || innerHeight;
    this.size.dirty = true;
  }

  private resize() {
    // Only right before drawing: resizing a canvas empties it.
    this.size.dirty = false;
    const { w, h } = this.size;
    const dpr = Math.min(devicePixelRatio || 1, LEVELS[this.level].dpr);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.shared.uPixel.value = dpr;
    this.sky.resize(w * dpr, h * dpr);
    this.tree.fullness(LEVELS[this.level].full);
    this.air.thin(LEVELS[this.level].flakes);
    const m = LEVELS[this.level].mirror;
    this.land.mirrors(m);
    this.forest.mirrors(m);
    this.air.mirrors(m);
  }

  /** Puts the camera where this view, in this much free screen, asks for. */
  private aim(w: number, h: number, bars: Bars, k: number) {
    const v = this.view;
    const freeW = Math.max(80, w - bars.left - bars.right);
    const freeH = Math.max(80, h - bars.top - bars.bottom);
    const plain = Math.tan((w / h < 0.8 ? 18 : 15) * (Math.PI / 180));
    // Three friends stand wider than the tree.
    const wide = this.viewId === "whole" && this.pets.all.length > 1 ? Math.max(v.wide, 3.86) : v.wide;
    const need = Math.max((v.tall * h) / (2 * plain * freeH), (wide * h) / (2 * plain * freeW));
    const far = Math.min(clamp(need, 1.6, 17) * this.zoom, 16.4) * (1 + 0.05 * this.settle);
    this.far += (far - this.far) * k;
    // The woods are right behind by then: with less free screen than that, it is the lens that opens.
    this.lens += (clamp(need / 16.4, 1, 1.9) - this.lens) * k;
    const t = plain * this.lens;
    this.at.x += (v.at[0] - this.at.x) * k;
    const y = v.foot === undefined ? v.at[1] : Math.max(v.at[1], v.foot + (t * far * freeH) / h);
    this.at.y += (y - this.at.y) * k;
    this.at.z += (v.at[2] - this.at.z) * k;
    this.up += (v.up + this.upAdd - this.up) * k;
    this.shiftX += ((bars.left - bars.right) / 2 - this.shiftX) * k;
    this.shiftY += ((bars.top - bars.bottom) / 2 - this.shiftY) * k;
    const time = this.shared.uTime.value as number;
    const drift = this.o.calm ? 0 : Math.sin(time * 0.16) * 0.1 + this.tiltX * 0.16;
    const yaw = this.yaw + (this.viewId === "gift" ? drift * 0.4 : drift);
    const c = this.camera;
    c.fov = (Math.atan(t) * 360) / Math.PI;
    c.aspect = w / h;
    const rise = clamp(this.up - this.at.y, -this.far * 0.6, this.far * 0.8);
    const flat = Math.sqrt(Math.max(0.2, this.far * this.far - rise * rise));
    c.position.set(this.at.x + Math.sin(yaw) * flat, Math.max(0.32, this.up), this.at.z + Math.cos(yaw) * flat);
    c.lookAt(this.at);
    c.setViewOffset(w, h, -this.shiftX, -this.shiftY, w, h);
    c.updateMatrixWorld();
    this.shared.uEye.value.copy(c.position);
    this.shared.uTall.value = (h * (this.shared.uPixel.value as number)) / (2 * t);
  }

  /** Draws every frame for a while, instead of every other one. */
  brisk(ms: number) {
    this.briskUntil = Math.max(this.briskUntil, performance.now() + ms);
  }

  start() {
    if (this.raf || this.stopped) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  pause() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /** Gets its shaders ready without holding the page, and starts. */
  async open() {
    try {
      await this.renderer.compileAsync(this.scene, this.camera);
    } catch {
      // Drawn without waiting, then.
    }
    if (!this.stopped) this.start();
  }

  private readonly loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const gap = now - this.last;
    this.last = now;
    this.watchPace(gap);
    // On a phone, thirty times a second is plenty while nothing goes on.
    if (this.o.touch && now > this.briskUntil && !this.busy && now - this.drawnAt < 28) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.drawnAt) / 1000));
    this.drawnAt = now;
    this.step(dt);
    this.draw();
    if (!this.ready) {
      this.ready = true;
      this.on.ready?.();
    }
  };

  private watchPace(gap: number) {
    if (!this.ready || document.hidden || gap > 220) {
      this.slow = { n: 0, ms: 0 };
      return;
    }
    this.slow.n++;
    this.slow.ms += gap;
    if (this.slow.ms < 1700) return;
    const mean = this.slow.ms / this.slow.n;
    this.slow = { n: 0, ms: 0 };
    // Two readings in a row, so that one hiccup does not cost anybody their picture.
    if (mean > 25) this.lagging++;
    else this.lagging = 0;
    if (this.lagging >= 2 && this.level < LEVELS.length - 1) {
      this.lagging = 0;
      this.level++;
      this.size.dirty = true;
    }
  }
  private lagging = 0;

  /** For the tests: how it is being drawn. */
  get stats() {
    return { level: this.level, calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, needles: this.tree.count };
  }

  private step(dt: number) {
    const u = this.shared;
    const time = (u.uTime.value += dt) as number;
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const w = this.tweens[i];
      w.t += dt;
      const k = clamp(w.t / w.s);
      w.f(k);
      if (k >= 1) {
        this.tweens.splice(i, 1);
        w.done();
      }
    }
    this.melt(this.o.calm ? 1 : ease(3.4, dt));

    // The music: how strong it beats, and the last notes, each at its height.
    const heard = this.hear?.();
    const notes = u.uNotes.value as Vector3[];
    u.uTune.value += ((heard?.on ? 1 : 0) - (u.uTune.value as number)) * ease(1.6, dt);
    if (heard) {
      u.uBeat.value += (heard.beat - (u.uBeat.value as number)) * ease(heard.beat > (u.uBeat.value as number) ? 30 : 9, dt);
      for (let i = 0; i < 6; i++) notes[i].set(heard.notes[i * 3], heard.notes[i * 3 + 1], heard.notes[i * 3 + 2]);
    } else {
      u.uBeat.value *= Math.exp(-dt * 4);
      for (const n of notes) n.z *= Math.exp(-dt * 5);
    }

    // The globe settles after a shake.
    this.stir *= Math.exp(-dt * 0.42);
    this.flurry += this.stir * dt * 2.1;
    u.uFlurry.value = this.flurry;
    u.uStir.value = this.stir;
    this.air.stirred(this.stir);
    const fall = u.uFall.value as Vector3;
    fall.x += dt * (0.12 + this.stir * 0.7);
    fall.y += dt * (0.42 - Math.max(0, this.stir - 0.35) * 2.6);
    fall.z += dt * 0.05;
    u.uWind.value = 0.3 + this.stir * 1.6;
    // What was on the boughs is thrown off, and little by little it lies on them again.
    const lie = this.snowTo * (1 - 0.7 * smooth(0.15, 0.8, this.stir));
    u.uSnow.value += (lie - (u.uSnow.value as number)) * ease(lie < (u.uSnow.value as number) ? 5 : 0.6, dt);

    const wave = u.uWave.value as Vector4;
    if (wave.w >= 0) {
      wave.w += dt;
      if (wave.w > 3) wave.w = -1;
    }

    this.tree.step(dt);
    this.star.step(time);
    this.balls.step(dt);
    this.hassi.step(dt, this.camera);
    this.pets.step(dt);
    this.shades(dt);
    this.sparks.step();
    // What Hassi holds goes where its hands go.
    this.hassi.palms(this.tmp, this.camera.position);
    const e = this.camera.position;
    this.gifts.carry(this.tmp, Math.atan2(e.x - this.tmp.x, e.z - this.tmp.z) + Math.sin(time * 1.7) * 0.22, Math.sin(time * 2.3) * 0.08, dt);

    // The camera.
    if (this.drag.on === 0) {
      this.yawTo += this.yawV * dt;
      this.yawV *= Math.exp(-dt * 3.2);
    }
    this.settle *= Math.exp(-dt * 0.9);
    const follow = this.drag.on ? 18 : this.viewId === "gift" ? 3.1 : 3.6;
    this.yaw += (this.yawTo - this.yaw) * ease(follow, dt);
    this.upAdd += (this.upAddTo - this.upAdd) * ease(this.drag.on ? 16 : 3.6, dt);
    this.zoom += (this.zoomTo - this.zoom) * ease(9, dt);
    this.tiltX += (this.tiltTo - this.tiltX) * ease(3, dt);
    this.aim(this.size.w, this.size.h, this.bars, ease(3.3, dt));
  }

  /** The shade of everybody on the snow, and what goes over what. */
  private shades(dt: number) {
    this.marks.clear();
    if (this.hassi.present) {
      const [wide, dark] = this.hassi.shade;
      this.marks.lay(this.hassi.at.x, this.hassi.at.z, wide, { dark, long: 0.62 });
    }
    for (const p of this.pets.all)
      this.marks.lay(p.at.x, p.at.z, 0.33 * p.size * (1 + p.high * 0.4), { dark: 0.78 * p.size * Math.exp(-p.high * 2.4), long: 0.8 });
    this.around.step(dt, this.marks, this.puff);
    this.marks.done();
    this.around.order(this.camera.position, this.hassi.at, this.hassi.mesh.renderOrder);
  }

  private readonly puff = (at: [number, number, number]) => {
    const c = (this.shared.uSnowLit.value as Vector3).toArray() as RGB;
    this.sparks.throw("puff", at, [(Math.random() - 0.5) * 0.1, 0.4 + Math.random() * 0.12, (Math.random() - 0.5) * 0.1], {
      color: c,
      size: 0.17,
      life: 1.7,
      fall: -0.05,
    });
  };

  private draw() {
    if (this.size.dirty) this.resize();
    this.land.prepare(this.renderer);
    this.forest.prepare(this.renderer);
    this.sky.render(this.renderer, this.camera);
    this.renderer.render(this.scene, this.camera);
    if (this.on.frame) {
      const { w, h } = this.size;
      const p = this.hassi.crown(this.tmp, this.camera.position);
      const d = this.camera.position.distanceTo(p);
      p.project(this.camera);
      this.on.frame({ x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h, size: (h / (2 * Math.tan((this.camera.fov * Math.PI) / 360) * d)) * HASSI_SIZE });
    }
  }

  /** Where something in the place is on the screen. */
  screen(x: number, y: number, z: number) {
    const p = this.tmp2.set(x, y, z).project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * this.size.w, y: (-p.y * 0.5 + 0.5) * this.size.h };
  }

  tween(seconds: number, f: (k: number) => void): Promise<void> {
    if (this.o.calm) {
      f(1);
      return Promise.resolve();
    }
    this.brisk(seconds * 1000 + 300);
    return new Promise((done) => this.tweens.push({ t: 0, s: seconds, f, done }));
  }
  wait(seconds: number) {
    return this.tween(seconds, () => undefined);
  }

  // ----------------------------------------------------------------- scenes

  /** The tree grows, its star lights, the light runs down it, and Hassi comes out. */
  async arrive() {
    const u = this.shared;
    this.on.sound?.("grow", 0.6);
    void this.tween(2.7, (k) => (u.uGrow.value = out3(k)));
    await this.wait(1.35);
    this.ignite();
    await this.wait(0.45);
    void this.tween(1.9, (k) => (u.uLit.value = k));
    await this.wait(0.55);
    this.appear();
    await this.wait(0.35);
    void this.pets.set(this.look.friends);
    this.around.set(this.look.around);
    await this.wait(0.8);
  }

  private ignite() {
    const u = this.shared;
    void this.tween(0.8, (k) => (u.uStarGlow.value = k < 0.4 ? (k / 0.4) * 1.55 : mix(1.55, 1, smooth(0.4, 1, k))));
    this.sparkle(this.tmp.set(0, 4.05, 0), 18);
    this.on.sound?.("star", 1);
  }

  /** Everything is already there: for whoever wants no show. */
  settleNow() {
    const u = this.shared;
    u.uGrow.value = u.uLit.value = u.uStarGlow.value = 1;
    this.settle = 0;
    this.yaw = this.yawTo;
    this.hassi.present = true;
    this.around.set(this.look.around);
    void this.pets.set(this.look.friends);
  }

  private appear() {
    this.hassi.present = true;
    this.hassi.at.set(HOME[0], 0, HOME[1]);
    this.hassi.hop(1);
    this.hassi.feel("happy", 1.6, ["idle", 0.1]);
    this.hassi.use("wave", 1.9);
    this.hassi.look(0, 0, 2);
    this.on.sound?.("pop", 0.7);
  }

  /** A new tree: the old one goes back into the snow, Hassi plants a light, and it grows. */
  async plant(look: Look) {
    const u = this.shared;
    this.look2("whole", 0);
    this.busy++;
    this.on.sound?.("whoosh", 0.6);
    void this.tween(0.5, (k) => (u.uLit.value = 1 - k));
    void this.tween(0.9, (k) => (u.uStarGlow.value = 1 - k));
    void this.pets.set([]);
    this.around.set([]);
    await this.tween(1.05, (k) => (u.uGrow.value = 1 - both3(k)));
    this.setLook({ ...look, friends: [], around: [] });
    this.tree.group.updateMatrixWorld();
    this.hassi.go(0.42, 1.15);
    await this.wait(0.85);
    // A star falls from the sky into the snow.
    this.hassi.look(-0.5, 1, 1.4);
    this.hassi.feel("wow", 1.4);
    this.on.sound?.("star", 0.7);
    const trail = 64;
    for (let i = 0; i < trail; i++) {
      const k = 1 - i / trail;
      const at: [number, number, number] = [-2.3 * k ** 1.25 + (Math.random() - 0.5) * 0.05, 0.34 + 4.5 * k, 0.25];
      const last = i > trail - 5;
      this.sparks.throw("star", at, [(Math.random() - 0.5) * 0.16, 0.05 + Math.random() * 0.12, 0], {
        color: [
          [1, 0.9, 0.66],
          [1, 0.64, 0.86],
          [0.76, 0.7, 1],
        ][i % 3] as [number, number, number],
        size: last ? 0.34 : 0.07 + Math.random() * 0.12,
        life: last ? 0.5 : 0.7 + Math.random() * 0.5,
        wait: (i / trail) * 0.68,
        fall: 0.35,
      });
    }
    await this.wait(0.72);
    this.sparkle(this.tmp.set(0, 0.4, 0.2), 26);
    this.shake(0.12, true);
    this.on.sound?.("grow", 1);
    this.hassi.go(HOME[0], HOME[1]);
    void this.tween(2.8, (k) => (u.uGrow.value = out3(k)));
    await this.wait(1.6);
    this.ignite();
    this.hassi.feel("spark", 1.5, ["happy", 1.4]);
    this.hassi.use("cheer", 2);
    await this.wait(0.4);
    void this.tween(1.8, (k) => (u.uLit.value = k));
    this.wave(0, 3.7, 0);
    this.setLook(look);
    void this.pets.set(look.friends);
    await this.wait(1.3);
    this.pets.cheer();
    this.busy--;
  }

  /** Hassi shows what one is about to give. */
  async offer(what: Offered | null) {
    await this.gifts.offer(what);
    if (what) {
      this.hassi.use(what.shape === "foto" ? "frame" : "hold", 3600);
      this.hassi.look(0, -0.7, 0.9);
      this.hassi.kick(0.9);
    } else this.hassi.use("none", 0);
    this.brisk(what?.picture ? 2900 : 900);
  }

  /** The picture of a snapshot that hangs comes up, for its owner. */
  develop(id: string, picture: CanvasImageSource, instant = false) {
    this.gifts.develop(id, picture, instant);
    this.brisk(instant ? 400 : 2900);
  }

  /** Hassi flies round the tree with it, hangs it, and the light of it runs through all of it. */
  async hang(gift: Gift, all: Gift[]) {
    const seat = SEATS[gift.seat];
    const h = this.hassi;
    this.busy++;
    this.viewId = "whole";
    this.view = { at: [0, Math.max(1.5, seat.at[1] * 0.7 + 0.5), 0], tall: 3.9, wide: 3, up: 1.75 };
    this.zoomTo = 1;
    this.upAddTo = 0;
    await this.offer({ shape: gift.shape, tint: gift.tint });
    h.feel("happy", 6);
    h.kick(-2.4);
    this.on.sound?.("whoosh", 0.8);
    const from = h.at.clone();
    const a0 = Math.atan2(from.x, from.z);
    const r0 = Math.hypot(from.x, from.z);
    const a1 = seat.around;
    // Once round the whole of it, whichever way is longer.
    let turn = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
    if (Math.abs(turn) < 2.4) turn -= Math.sign(turn || 1) * Math.PI * 2;
    this.face(a1 * 0.8);
    const s = HASSI_SIZE;
    const r1 = Math.hypot(seat.at[0], seat.at[2]) + 0.3;
    const y1 = seat.at[1] + 0.14 - 0.5 * s - 0.24;
    await h.fly((k) => {
      const e = both3(k);
      const a = a0 + turn * e;
      const r = mix(r0, r1, e) + Math.sin(e * Math.PI) * 0.42;
      return this.tmp2.set(Math.sin(a) * r, mix(from.y, y1, smooth(0, 1, e)) + Math.sin(k * Math.PI) * 0.35, Math.cos(a) * r).clone();
    }, 2.5);
    // There.
    this.on.sound?.("hang", 1);
    void this.gifts.offer(null);
    void this.setGifts(all);
    this.tree.flick(seat.bough, 1.5);
    this.wave(seat.at[0], seat.at[1], seat.at[2]);
    this.sparkle(this.gifts.spot(gift.seat, this.tmp), 22, [TINTS[gift.tint], [1, 0.94, 0.78], [1, 1, 1]]);
    h.use("cheer", 1.5);
    h.feel("spark", 1.1, ["happy", 2.4]);
    this.pets.cheer();
    // It stays up there a moment, looking at how it turned out.
    const up = h.at.clone();
    await h.fly((k) => this.tmp2.set(up.x, up.y + Math.sin(k * Math.PI * 2) * 0.05, up.z).clone(), 0.95);
    const b0 = Math.atan2(up.x, up.z);
    const b1 = Math.atan2(HOME[0], HOME[1]);
    const back = Math.atan2(Math.sin(b1 - b0), Math.cos(b1 - b0));
    const rb = Math.hypot(up.x, up.z);
    const rh = Math.hypot(HOME[0], HOME[1]);
    await h.fly((k) => {
      const e = both3(k);
      const a = b0 + back * e;
      const r = mix(rb, rh, e) + Math.sin(e * Math.PI) * 0.25;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      return this.tmp2.set(x, mix(up.y, ground(x, z), e) + Math.sin(k * Math.PI) * 0.22, z).clone();
    }, 1.35);
    h.kick(3);
    this.on.sound?.("hop", 0.5);
    this.look2("whole", 0);
    this.busy--;
  }

  /** A gift is opened: it lights up, and its wish goes up to the sky. */
  async unwrap(id: string) {
    const g = this.gifts.get(id);
    if (!g) return;
    const p = this.gifts.spot(g.seat, this.tmp).clone();
    this.gifts.choose(id);
    this.tree.flick(SEATS[g.seat].bough, 1.1);
    this.sparkle(p, 30, [TINTS[g.tint], [1, 0.94, 0.78], [1, 1, 1]]);
    this.wave(p.x, p.y - 0.14, p.z);
    this.on.sound?.("lit", 1);
    this.wishes.release(p.x * 1.12, p.y - 0.1, p.z * 1.12);
    await this.wait(0.5);
  }

  /** The great night: fireworks over the peaks. */
  async fireworks(n = 7) {
    const colors = Object.values(TINTS) as RGB[];
    for (let i = 0; i < n; i++) {
      const side = (Math.random() - 0.5) * 1.1 + this.yaw + Math.PI;
      const at = new Vector3(Math.sin(side) * 26, 11 + Math.random() * 5, Math.cos(side) * 26);
      this.sparks.firework(at, colors[(Math.random() * 7) | 0], colors[(Math.random() * 7) | 0], 5 + Math.random() * 2.4);
      this.on.sound?.("fire", 0.6 + Math.random() * 0.4);
      await this.wait(0.42 + Math.random() * 0.5);
    }
  }

  /** A ring of light runs through the tree from somewhere in it. */
  wave(x: number, y: number, z: number) {
    (this.shared.uWave.value as Vector4).set(x, y, z, 0);
    this.brisk(2600);
  }

  sparkle(
    at: Vector3,
    n: number,
    colors: RGB[] = [
      [1, 0.9, 0.66],
      [1, 0.62, 0.84],
      [0.74, 0.66, 1],
      [0.6, 0.86, 1],
    ],
  ) {
    this.sparks.burst("star", at, n, colors, { force: 0.95, size: 0.15, life: 1.3, fall: 0.6 });
    this.brisk(1800);
  }

  /** The globe is shaken: the snow of the boughs flies, and falls again. */
  shake(force = 1, quiet = false) {
    this.stir = Math.min(1.25, this.stir + force);
    for (let i = 0; i < 40; i++) this.tree.flick((Math.random() * 78) | 0, (Math.random() - 0.4) * 2.4 * force);
    this.brisk(5200);
    if (quiet) return;
    this.on.sound?.("shake", force);
    if (force > 0.5) {
      this.hassi.feel("dizzy", 1.5, ["giggle", 1.3]);
      this.hassi.hop(1.3);
      this.pets.cheer();
      // What lay on the boughs comes off in clouds.
      const color = (this.shared.uSnowLit.value as Vector3).toArray() as RGB;
      for (let i = 0; i < 34; i++) {
        const high = 0.45 + Math.random() * 2.75;
        const a = Math.random() * Math.PI * 2;
        const r = 1.45 * (1 - high / 3.9);
        const v = (0.7 + Math.random() * 1.1) * force;
        this.sparks.throw("puff", [Math.sin(a) * r, high, Math.cos(a) * r], [Math.sin(a + 0.9) * v, 0.25 + Math.random() * 0.5, Math.cos(a + 0.9) * v], {
          color,
          size: 0.2 + Math.random() * 0.3,
          life: 1.4 + Math.random() * 1.2,
          fall: 0.3,
          wait: Math.random() * 0.22,
        });
      }
    }
  }

  // ------------------------------------------------------------------ hands

  private readonly drag = { on: 0, id: -1, x: 0, y: 0, x0: 0, y0: 0, t: 0, moved: 0, pinch: 0, rub: 0, way: 0, rubAt: 0 };
  private readonly fingers = new Map<number, { x: number; y: number }>();

  private listen() {
    const c = this.canvas;
    const hook = <K extends string>(to: EventTarget, name: K, f: (e: never) => void, o?: AddEventListenerOptions) => {
      to.addEventListener(name, f as unknown as EventListener, o);
      this.unhook.push(() => to.removeEventListener(name, f as unknown as EventListener, o));
    };
    hook(c, "pointerdown", (e: PointerEvent) => {
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        c.setPointerCapture(e.pointerId);
      } catch {
        // It has already gone.
      }
      const d = this.drag;
      if (this.fingers.size === 1) {
        Object.assign(d, { on: 1, id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), moved: 0, rub: 0, way: 0 });
        this.yawV = 0;
        this.yawTo = this.yaw;
      } else if (this.fingers.size === 2) {
        const [a, b] = [...this.fingers.values()];
        d.pinch = Math.hypot(a.x - b.x, a.y - b.y);
        d.moved = 99;
      }
      this.brisk(1500);
    });
    hook(c, "pointermove", (e: PointerEvent) => {
      const f = this.fingers.get(e.pointerId);
      if (!f) {
        if (e.pointerType === "mouse") {
          this.tiltTo = (e.clientX / this.size.w - 0.5) * 0.8;
          this.glance(e.clientX, e.clientY);
        }
        return;
      }
      f.x = e.clientX;
      f.y = e.clientY;
      const d = this.drag;
      this.brisk(1500);
      if (this.fingers.size === 2) {
        const [a, b] = [...this.fingers.values()];
        const now = Math.hypot(a.x - b.x, a.y - b.y);
        if (d.pinch > 0) this.zoomTo = clamp(this.zoomTo * (d.pinch / Math.max(20, now)), 0.42, 1.3);
        d.pinch = now;
        return;
      }
      if (e.pointerId !== d.id) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      d.x = e.clientX;
      d.y = e.clientY;
      d.moved += Math.abs(dx) + Math.abs(dy);
      if (d.moved < 7) return;
      const now = performance.now();
      const per = 3.4 / Math.max(320, Math.min(this.size.w, 900));
      this.yawTo -= dx * per;
      this.upAddTo = clamp(this.upAddTo + dy * 0.0085, -0.85, 3.1);
      const dt = Math.max(8, now - d.t) / 1000;
      d.t = now;
      this.yawV = clamp(mix(this.yawV, (-dx * per) / dt, 0.4), -5, 5);
      // Rubbed quickly from side to side, it is being shaken.
      const way = Math.sign(dx);
      if (way && way !== d.way && Math.abs(dx) > 5) {
        d.rub = now - d.rubAt < 260 ? d.rub + 1 : 0;
        d.rubAt = now;
        d.way = way;
        if (d.rub >= 4) {
          d.rub = 0;
          this.shake(0.8);
          this.on.shaken?.();
        }
      }
    });
    const up = (e: PointerEvent) => {
      if (!this.fingers.delete(e.pointerId)) return;
      const d = this.drag;
      if (this.fingers.size) return;
      if (e.type === "pointerup" && d.on && d.moved < 9) this.touch(e.clientX, e.clientY);
      if (performance.now() - d.t > 90) this.yawV = 0;
      d.on = 0;
      d.pinch = 0;
    };
    hook(c, "pointerup", up);
    hook(c, "pointercancel", up);
    hook(
      c,
      "wheel",
      (e: WheelEvent) => {
        e.preventDefault();
        this.zoomTo = clamp(this.zoomTo * Math.exp(e.deltaY * 0.0012), 0.42, 1.3);
        this.brisk(900);
      },
      { passive: false },
    );
    hook(window, "resize", () => {
      this.fit();
      this.brisk(600);
    });
    hook(document, "visibilitychange", () => {
      if (document.hidden) this.pause();
      else this.start();
    });
    hook(c, "webglcontextlost", (e: Event) => {
      e.preventDefault();
      this.pause();
    });
    hook(c, "webglcontextrestored", () => {
      this.land.repaint();
      this.forest.repaint();
      this.size.dirty = true;
      this.start();
    });
  }

  /** Tilting the phone looks round a little. */
  tilt(x: number) {
    this.tiltTo = clamp(x, -1, 1) * 1.5;
  }

  /** Hassi and its friends look at what moves near them. */
  private glance(x: number, y: number) {
    const head = this.hassi.crown(this.tmp, this.camera.position).project(this.camera);
    const hx = (head.x * 0.5 + 0.5) * this.size.w;
    const hy = (-head.y * 0.5 + 0.5) * this.size.h;
    const reach = Math.max(180, this.size.h * 0.35);
    this.hassi.look((x - hx) / reach, (hy + 40 - y) / reach, 1.6);
  }

  /** What is under a finger, and what it does about it. */
  private touch(x: number, y: number) {
    const { w, h } = this.size;
    const c = this.camera;
    const near = this.o.touch ? 34 : 26;
    const head = this.hassi.crown(this.tmp, c.position).clone();
    const feet = this.hassi.at.clone();
    head.project(c);
    feet.project(c);
    const hx = (head.x * 0.5 + 0.5) * w;
    const hy = (-head.y * 0.5 + 0.5) * h;
    const fy = (-feet.y * 0.5 + 0.5) * h;
    this.brisk(1800);
    if (this.hassi.present && Math.abs(x - hx) < (fy - hy) * 0.34 && y > hy - 8 && y < fy + 10) {
      this.on.tap?.({ kind: "hassi" }, x, y);
      return;
    }
    const pet = this.pets.pick(x, y, c, w, h);
    if (pet) {
      pet.greet();
      this.sparks.burst(
        "heart",
        this.tmp.set(pet.at.x, pet.at.y + pet.tall * 0.95, pet.at.z),
        5,
        [
          [1, 0.42, 0.62],
          [1, 0.66, 0.8],
        ],
        { force: 0.42, up: 0.75, size: 0.15, life: 1.4, fall: -0.1 },
      );
      this.on.sound?.("hop", 0.8);
      this.on.tap?.({ kind: "friend", place: pet.place }, x, y);
      return;
    }
    const gift = this.gifts.pick(x, y, c, w, h, near);
    if (gift) {
      this.tree.flick(SEATS[gift.seat].bough, 0.8);
      this.on.tap?.({ kind: "gift", id: gift.id }, x, y);
      return;
    }
    const top = this.screen(0, 4.06, 0);
    if (Math.hypot(x - top.x, y - top.y) < near * 1.4) {
      this.ignite();
      this.wave(0, 3.9, 0);
      this.on.tap?.({ kind: "star" }, x, y);
      return;
    }
    // The tree: a touch rings on it, higher or lower, and shakes its bough.
    const foot = this.screen(0, 0.55, 0);
    const k = clamp((foot.y - y) / Math.max(1, foot.y - top.y));
    const reach = (this.screen(1.45, 0.9, 0).x - this.screen(-1.45, 0.9, 0).x) * 0.5;
    if (k > 0.01 && k < 1 && Math.abs(x - mix(foot.x, top.x, k)) < Math.abs(reach) * (1 - k * 0.86)) {
      const side = (x - mix(foot.x, top.x, k)) / Math.max(1, Math.abs(reach) * (1 - k * 0.86));
      const e = c.matrixWorld.elements;
      const r = 1.2 * (1 - k * 0.9);
      const ahead = Math.sqrt(Math.max(0, 1 - side * side));
      const px = (e[0] * side + e[8] * ahead) * r;
      const pz = (e[2] * side + e[10] * ahead) * r;
      this.wave(px, 0.6 + k * 3.1, pz);
      let best = 0;
      let far = 9;
      for (const s of SEATS) {
        const d = Math.hypot(s.at[0] - px, s.at[1] - 0.6 - k * 3.1, s.at[2] - pz);
        if (d < far) {
          far = d;
          best = s.bough;
        }
      }
      this.tree.flick(best, 1.3);
      this.sparks.burst(
        "star",
        this.tmp.set(px * 1.05, 0.74 + k * 3.1, pz * 1.05),
        7,
        [
          [1, 0.9, 0.66],
          [1, 0.62, 0.84],
          [0.74, 0.66, 1],
        ],
        { force: 0.6, size: 0.11, life: 0.9 },
      );
      this.on.sound?.("bell", k);
      this.on.tap?.({ kind: "tree", height: k }, x, y);
      return;
    }
    this.on.tap?.({ kind: "none" }, x, y);
  }

  // ----------------------------------------------------------------- photos

  /** Everybody smiles for the photo, for whoever can see them meanwhile. */
  cheese(p: Pose) {
    this.hassi.look(0, 0.1, 2.4);
    this.hassi.feel(p.mood, 2, ["happy", 0.9]);
    this.hassi.use(p.hands, 2.1);
    if (p.lift) this.hassi.hop(1);
    else this.hassi.kick(-1.6);
    this.pets.beam(p, 2.2);
    this.brisk(2600);
  }

  /** They take their places and hold their pose. What it gives back lets them go on. */
  private strike(shot: Shot) {
    const { over } = shot.pose;
    const back = [this.hassi.pose(shot.pose, ...shot.hassi), this.pets.pose(shot, this.camera.position)];
    if (over) {
      const { x, y, z } = this.hassi.at;
      const hues = OVER[over];
      const spots = [
        [-0.4, 0.96, 0.25],
        [0.44, 1.1, 0.32],
        [0.16, 1.47, 0.2],
      ];
      back.push(
        this.sparks.still(
          over,
          spots.map(([dx, dy, size], i) => ({ at: [x + dx, y + dy, z + 0.12], size, color: hues[i] })),
        ),
      );
    }
    // And no flake over anybody's face.
    const c = this.camera;
    const faces = this.shared.uFaces.value as Vector4[];
    const t = Math.tan((c.fov * Math.PI) / 360);
    [{ at: this.hassi.at, high: 0.66, wide: 0.34 }, ...this.pets.all.map((p) => ({ at: p.at, high: p.high + p.tall * 0.72, wide: 0.24 }))].forEach(
      ({ at, high, wide }, i) => {
        const m = this.tmp.set(at.x, at.y + high, at.z);
        const far = m.distanceTo(c.position);
        m.project(c);
        faces[i].set(m.x, m.y, wide / (far * t), c.aspect);
      },
    );
    back.push(() => faces.forEach((f) => f.set(0, 0, 0, 0)));
    this.shades(0);
    return () => back.forEach((f) => f());
  }

  /** A picture of the place at any size, without the page noticing: as it is, or with everybody posing. */
  photo(w: number, h: number, o: { bars?: Partial<Bars>; view?: ViewId; yaw?: number; up?: number; shot?: Shot } = {}): HTMLCanvasElement {
    const kept = {
      view: this.view,
      viewId: this.viewId,
      yaw: this.yaw,
      yawTo: this.yawTo,
      at: this.at.clone(),
      far: this.far,
      lens: this.lens,
      up: this.up,
      zoom: this.zoom,
      upAdd: this.upAdd,
      tilt: this.tiltX,
      settle: this.settle,
      sx: this.shiftX,
      sy: this.shiftY,
      level: this.level,
    };
    const u = this.shared;
    const wave = (u.uWave.value as Vector4).w;
    (u.uWave.value as Vector4).w = -1;
    // All its lights on, whatever note was sounding.
    const music = { tune: u.uTune.value, beat: u.uBeat.value, notes: u.uNotes.value };
    u.uTune.value = u.uBeat.value = 0;
    u.uNotes.value = (music.notes as Vector3[]).map(() => new Vector3(0, 9, 0));
    if (o.view && o.view !== "gift") this.view = VIEWS[o.view];
    this.zoom = 1;
    this.upAdd = o.up ?? 0;
    this.tiltX = 0;
    this.settle = 0;
    this.yaw = o.yaw ?? 0;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    u.uPixel.value = Math.max(1, w / 430);
    this.sky.resize(w, h);
    this.tree.fullness(1);
    this.air.thin(1);
    this.land.mirrors(true);
    this.forest.mirrors(true);
    this.air.mirrors(true);
    const time = u.uTime.value;
    this.aim(w, h, { top: 0, right: 0, bottom: 0, left: 0, ...o.bars }, 1);
    u.uTall.value = h / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
    const back = o.shot && this.hassi.present ? this.strike(o.shot) : null;
    this.gifts.cover(true);
    this.land.prepare(this.renderer);
    this.forest.prepare(this.renderer);
    this.sky.render(this.renderer, this.camera);
    this.renderer.render(this.scene, this.camera);
    this.gifts.cover(false);
    back?.();
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    out.getContext("2d")!.drawImage(this.canvas, 0, 0);
    u.uTime.value = time;
    (u.uWave.value as Vector4).w = wave;
    u.uTune.value = music.tune;
    u.uBeat.value = music.beat;
    u.uNotes.value = music.notes;
    this.view = kept.view;
    this.viewId = kept.viewId;
    this.yaw = kept.yaw;
    this.yawTo = kept.yawTo;
    this.at.copy(kept.at);
    this.far = kept.far;
    this.lens = kept.lens;
    this.up = kept.up;
    this.zoom = kept.zoom;
    this.upAdd = kept.upAdd;
    this.tiltX = kept.tilt;
    this.settle = kept.settle;
    this.shiftX = kept.sx;
    this.shiftY = kept.sy;
    // Back as it was, and drawn again before anybody sees it.
    this.resize();
    this.aim(this.size.w, this.size.h, this.bars, 0);
    this.shades(0);
    this.draw();
    return out;
  }

  dispose() {
    this.stopped = true;
    this.pause();
    for (const f of this.unhook) f();
    this.kiln.dispose();
    this.sky.dispose();
    this.land.dispose();
    this.forest.dispose();
    this.renderer.dispose();
  }
}

/** What floats over Hassi in some photos. */
const OVER: Record<NonNullable<Pose["over"]>, [RGB, RGB, RGB]> = {
  heart: [
    [1, 0.5, 0.7],
    [1, 0.32, 0.54],
    [1, 0.66, 0.8],
  ],
  star: [
    [1, 0.9, 0.62],
    [1, 0.72, 0.88],
    [0.8, 0.76, 1],
  ],
  note: [
    [0.62, 0.5, 1],
    [1, 0.44, 0.7],
    [0.3, 0.72, 0.95],
  ],
};

/** Where Hassi stands when it is not doing anything else. */
export const HOME: [number, number] = [0.8, 1.66];
