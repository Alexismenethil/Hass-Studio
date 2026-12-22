import { TUNE, type Playing, type TuneId } from "@/lib/music";
import type { Heard, SoundId } from "@/world/world";

/*
 * What is heard. Each tune goes round and round, with the list of its notes
 * beside it: every one of them lights the tree at its own height. The small
 * sounds (a bell, a star, the snow) are made here, note by note, out of
 * nothing, and in the key of what is playing.
 */
type Score = { dur: number; from?: number; notes: [t: number, height: number, strength: number][]; beats: [t: number, strength: number][] };
type Tune = { src: string; title: string; score: () => Promise<{ default: unknown }>; loud: number; key: number; wheel?: boolean };

const TUNES: Record<TuneId, Tune> = {
  // Cut to turn without a seam (music/bucle.py), so it has to turn on a wheel.
  navidad: { src: "/music/navidad.m4a", title: "Last Christmas", score: () => import("./navidad.json"), loud: 0.5, key: 2, wheel: true },
  caja: { src: "/music/nochebuena.m4a", title: "Nochebuena de cristal", score: () => import("./nochebuena.json"), loud: 0.72, key: 0 },
};

const KEPT = "destello:sound";
/** The five notes that go with any other of their key. */
const SCALE = [0, 2, 4, 7, 9];

/** Whatever turns: from where it was, as loud as it is told, and able to say where it is. */
interface Machine {
  readonly on: boolean;
  start(): Promise<void>;
  stop(): void;
  loud(to: number, seconds: number): void;
  where(): number | null;
  dispose(): void;
}

/** A long tune: the phone plays it as it comes. */
class Tape implements Machine {
  private readonly a: HTMLAudioElement;
  private timer = 0;
  private clock = { t: 0, on: 0 };
  constructor(
    tune: Tune,
    private readonly score: Score,
  ) {
    const a = (this.a = new Audio(tune.src));
    a.loop = true;
    a.preload = "auto";
    a.volume = 0;
  }
  get on() {
    return !this.a.paused;
  }
  start() {
    return this.a.play();
  }
  stop() {
    this.a.pause();
  }
  loud(to: number, seconds: number) {
    clearInterval(this.timer);
    const from = this.a.volume;
    const t0 = performance.now();
    this.timer = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / 1000 / seconds);
      this.a.volume = from + (to - from) * k;
      if (k === 1) clearInterval(this.timer);
    }, 40);
  }
  where() {
    if (this.a.paused) return null;
    // Some phones only say where the music is a few times a second: in between, by the clock.
    const now = performance.now();
    if (this.a.currentTime !== this.clock.t) this.clock = { t: this.a.currentTime, on: now };
    return (this.clock.t + Math.min(0.4, (now - this.clock.on) / 1000)) % this.score.dur;
  }
  dispose() {
    clearInterval(this.timer);
    this.a.pause();
    this.a.removeAttribute("src");
  }
}

/** A short one: it is unrolled whole, and the end meets the beginning to the very sample. */
class Wheel implements Machine {
  private buffer: Promise<AudioBuffer> | null = null;
  private node: AudioBufferSourceNode | null = null;
  private readonly gain: GainNode;
  private t0 = 0;
  private off = 0;
  on = false;
  constructor(
    private readonly tune: Tune,
    private readonly score: Score,
    private readonly ctx: AudioContext,
  ) {
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(ctx.destination);
  }
  async start() {
    if (this.on) return;
    this.on = true;
    this.buffer ??= fetch(this.tune.src)
      .then((r) => r.arrayBuffer())
      .then((b) => this.ctx.decodeAudioData(b));
    const buffer = await this.buffer.catch((e: unknown) => {
      this.buffer = null;
      this.on = false;
      throw e;
    });
    if (!this.on || this.node) return;
    const { from = 0, dur } = this.score;
    const n = (this.node = this.ctx.createBufferSource());
    n.buffer = buffer;
    n.loop = true;
    n.loopStart = from;
    n.loopEnd = from + dur;
    n.connect(this.gain);
    n.start(0, from + this.off);
    this.t0 = this.ctx.currentTime - this.off;
  }
  stop() {
    this.off = this.where() ?? this.off;
    this.on = false;
    this.node?.stop();
    this.node?.disconnect();
    this.node = null;
  }
  loud(to: number, seconds: number) {
    const g = this.gain.gain;
    const t = this.ctx.currentTime;
    const now = g.value;
    g.cancelScheduledValues(t);
    g.setValueAtTime(now, t);
    g.linearRampToValueAtTime(to, t + seconds);
  }
  where() {
    if (!this.node) return null;
    const late = this.ctx.outputLatency || this.ctx.baseLatency || 0;
    return Math.max(0, this.ctx.currentTime - late - this.t0) % this.score.dur;
  }
  dispose() {
    this.stop();
    this.gain.disconnect();
  }
}

export class Player {
  /** Whether one wants to hear anything at all. */
  wanted = true;
  /** What goes round here; nothing if the tree has a song from elsewhere, or none. */
  private tune: TuneId | null = TUNE;
  /** A tree whose owner chose silence keeps it whole: not even the small sounds. */
  private hushed = false;
  private readonly made: { [k in TuneId]?: Promise<{ m: Machine; score: Score }> } = {};
  private live: { id: TuneId; m: Machine; score: Score } | null = null;
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private hall: ConvolverNode | null = null;
  private awake = false;
  private resting = 0;
  private readonly told = new Set<() => void>();
  // Where in the lists it is, so as not to look for it every time.
  private i = 0;
  private j = 0;
  private at = 0;
  private readonly heard: Heard = { on: false, beat: 0, notes: new Float32Array(18) };
  private rung = 0;
  private gone = false;

  constructor() {
    try {
      this.wanted = localStorage.getItem(KEPT) !== "off";
    } catch {
      // Nothing is kept here.
    }
    document.addEventListener("visibilitychange", this.seen);
  }

  dispose() {
    this.gone = true;
    document.removeEventListener("visibilitychange", this.seen);
    clearTimeout(this.resting);
    for (const p of Object.values(this.made))
      void p.then(
        ({ m }) => m.dispose(),
        () => undefined,
      );
    void this.ctx?.close();
  }

  watch(f: () => void) {
    this.told.add(f);
    return () => void this.told.delete(f);
  }
  private tell() {
    for (const f of this.told) f();
  }

  get playing() {
    return !!this.live?.m.on;
  }
  /** Something has been touched already, so there may be sound. */
  get ready() {
    return this.awake;
  }

  private readonly seen = () => {
    if (document.hidden) {
      clearTimeout(this.resting);
      this.live?.m.stop();
      void this.ctx?.suspend();
    } else if (this.awake && this.wanted) {
      void this.ctx?.resume();
      void this.music();
    }
  };

  /** What this tree plays. */
  plays(what: Playing) {
    this.tune = what.kind === "tune" ? what.tune : null;
    this.hushed = what.kind === "none";
    void this.music();
  }

  /** Browsers only let a page sound once it has been touched: this is that touch. */
  wake() {
    if (this.awake) {
      // Phones put it to sleep on their own now and then.
      if (this.wanted && this.ctx?.state === "suspended") void this.ctx.resume();
      return;
    }
    this.awake = true;
    if (this.wanted) {
      this.bells();
      void this.ctx?.resume();
      void this.music();
    }
    this.tell();
  }

  toggle(on = !this.wanted) {
    this.wanted = on;
    this.awake = true;
    try {
      localStorage.setItem(KEPT, on ? "on" : "off");
    } catch {
      // Not kept, then.
    }
    if (on) {
      this.bells();
      void this.ctx?.resume();
    }
    void this.music();
    this.tell();
  }

  private machine(id: TuneId) {
    return (this.made[id] ??= TUNES[id].score().then((j) => {
      const score = j.default as Score;
      return { score, m: TUNES[id].wheel && this.ctx ? new Wheel(TUNES[id], score, this.ctx) : new Tape(TUNES[id], score) };
    }));
  }

  /** Leaves playing what should be, and nothing else. */
  private async music() {
    const id = this.awake && this.wanted && !document.hidden ? this.tune : null;
    const was = this.live;
    if (was && was.id !== id) {
      this.live = null;
      was.m.loud(0, 0.5);
      clearTimeout(this.resting);
      this.resting = window.setTimeout(() => this.live?.id !== was.id && was.m.stop(), 560);
    }
    if (!id) return;
    try {
      const { m, score } = await this.machine(id);
      // By now something else may have been asked for.
      if (this.gone || this.tune !== id || !this.wanted || document.hidden) return;
      this.live = { id, m, score };
      this.i = this.j = 0;
      await m.start();
      m.loud(TUNES[id].loud, 2.4);
      if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: TUNES[id].title, artist: "Destello" });
    } catch {
      // It was not a touch after all, or the signal went: the next touch will do.
      delete this.made[id];
      this.live = null;
      this.awake = false;
    }
    this.tell();
  }

  /** What is sounding this instant, for the lights. */
  readonly hear = (): Heard => {
    const h = this.heard;
    const notes = h.notes as Float32Array;
    const t = this.live?.m.where() ?? null;
    h.on = t !== null;
    if (t === null) {
      h.beat = 0;
      for (let k = 0; k < 6; k++) notes[k * 3 + 2] *= 0.94;
      return h;
    }
    const s = this.live!.score;
    if (t < this.at - 0.3) this.i = this.j = 0;
    this.at = t;
    while (this.i < s.notes.length && s.notes[this.i][0] <= t) this.i++;
    while (this.j < s.beats.length && s.beats[this.j][0] <= t) this.j++;
    // The last ones of a turn are still in the air when the next one begins.
    const since = (on: number) => (t >= on ? t - on : t - on + s.dur);
    const last = <T>(of: T[], n: number) => of[(n + of.length) % of.length];
    for (let k = 0; k < 6; k++) {
      const n = last(s.notes, this.i - 1 - k);
      notes[k * 3] = n[1];
      notes[k * 3 + 1] = since(n[0]);
      notes[k * 3 + 2] = n[2];
    }
    const b = last(s.beats, this.j - 1);
    h.beat = b[1] * Math.exp(-since(b[0]) * 6);
    return h;
  };

  /** A note of the scale of what is playing, as many steps up as asked. */
  private hz(step: number) {
    const key = this.tune ? TUNES[this.tune].key : 0;
    return 440 * 2 ** ((72 + key + SCALE[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5) - 69) / 12);
  }

  // ------------------------------------------------------------ small sounds

  private bells() {
    if (this.ctx) return;
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return;
    const ctx = (this.ctx = new C());
    this.out = ctx.createGain();
    this.out.gain.value = 0.5;
    const soft = ctx.createDynamicsCompressor();
    soft.threshold.value = -14;
    soft.ratio.value = 6;
    this.out.connect(soft).connect(ctx.destination);
    // The valley: a second and a half of snow falling, which is what an echo is.
    const n = Math.floor(ctx.sampleRate * 1.6);
    const wave = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = wave.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2;
    }
    this.hall = ctx.createConvolver();
    this.hall.buffer = wave;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    this.hall.connect(wet).connect(this.out);
  }

  /** A small bell of glass: one tone that makes another tremble. */
  private bell(f: number, at: number, loud: number, long = 1.4, bright = 1) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(loud, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    const one = ctx.createOscillator();
    const two = ctx.createOscillator();
    const deep = ctx.createGain();
    one.frequency.value = f;
    two.frequency.value = f * 3.51;
    deep.gain.setValueAtTime(f * 1.5 * bright, at);
    deep.gain.exponentialRampToValueAtTime(f * 0.02, at + long * 0.5);
    two.connect(deep).connect(one.frequency);
    one.connect(g);
    g.connect(this.out!);
    g.connect(this.hall!);
    for (const o of [one, two]) {
      o.start(at);
      o.stop(at + long + 0.05);
    }
  }

  /** Air: noise through a window that moves. */
  private air(at: number, long: number, from: number, to: number, loud: number, narrow = 1.2) {
    const ctx = this.ctx!;
    const n = Math.floor(ctx.sampleRate * long);
    const b = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource();
    s.buffer = b;
    const w = ctx.createBiquadFilter();
    w.type = "bandpass";
    w.Q.value = narrow;
    w.frequency.setValueAtTime(from, at);
    w.frequency.exponentialRampToValueAtTime(to, at + long);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud, at + long * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    s.connect(w).connect(g);
    g.connect(this.out!);
    g.connect(this.hall!);
    s.start(at);
  }

  /** A tone that slides: a hop, a pop, a far thump. */
  private slide(at: number, from: number, to: number, long: number, loud: number, kind: OscillatorType = "sine") {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = kind;
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + long);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g).connect(this.out!);
    o.start(at);
    o.stop(at + long + 0.02);
  }

  readonly ring = (what: SoundId, k = 1) => {
    const ctx = this.ctx;
    if (!ctx || !this.wanted || this.hushed || ctx.state !== "running") return;
    const t = ctx.currentTime + 0.01;
    // Not all at once, however fast one taps.
    if (what === "bell" && t - this.rung < 0.05) return;
    this.rung = t;
    switch (what) {
      case "bell":
        this.bell(this.hz(Math.round(k * 9)), t, 0.2);
        this.bell(this.hz(Math.round(k * 9) + 5), t + 0.02, 0.06, 0.9);
        break;
      case "star":
        [0, 2, 4, 5, 7, 9].forEach((n, i) => this.bell(this.hz(n + 5), t + i * 0.055, 0.12 * k, 1.8 - i * 0.12));
        break;
      case "hang":
        this.bell(this.hz(3), t, 0.24, 2);
        [5, 7, 8, 10].forEach((n, i) => this.bell(this.hz(n), t + 0.09 + i * 0.075, 0.13, 1.7));
        break;
      case "lit":
        [0, 2, 3, 5, 7, 8, 10, 12].forEach((n, i) => this.bell(this.hz(n), t + i * 0.07, 0.13, 2.4, 0.8));
        break;
      case "grow":
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((n, i) => this.bell(this.hz(n), t + i * 0.16 + (i % 2) * 0.02, 0.05 + 0.05 * k, 1.5, 0.6));
        this.air(t, 2.2, 300, 3800, 0.05 * k);
        break;
      case "shake":
        for (let i = 0; i < 6; i++) this.air(t + i * 0.085, 0.09, 7200, 8600, 0.2 * k, 3);
        [6, 9, 7, 11].forEach((n, i) => this.bell(this.hz(n), t + 0.12 + i * 0.09, 0.05 * k, 1));
        break;
      case "whoosh":
        this.air(t, 0.75, 420, 2600, 0.15 * k, 0.9);
        break;
      case "hop":
        this.slide(t, 230, 480, 0.16, 0.16 * k, "triangle");
        break;
      case "pop":
        this.slide(t, 380, 860, 0.09, 0.2 * k);
        this.bell(this.hz(7), t + 0.05, 0.07 * k, 0.8);
        break;
      case "snap":
        // The two clicks of a camera, and a glint.
        this.air(t, 0.034, 4600, 3200, 0.34, 0.8);
        this.air(t + 0.082, 0.045, 2700, 1900, 0.28, 0.8);
        this.bell(this.hz(10), t + 0.1, 0.05 * k, 1.1);
        break;
      case "fire":
        // Far away: first the light, and a moment later this.
        this.slide(t + 0.12, 150, 48, 0.5, 0.3 * k);
        this.air(t + 0.16, 0.8, 2600, 900, 0.07 * k, 0.6);
        break;
    }
  };
}
