import { DoubleSide, Mesh, Texture, Vector3, Vector4, type PerspectiveCamera } from "three";
import { HASSI } from "./hassi-face";
import type { HatId } from "./ids";
import { hatPicture } from "./hats";
import { clamp, ease, paint, shape, type Uniforms } from "./kit";
import { ground } from "./land";
import type { RGB } from "./palettes";
import type { Pose } from "./poses";

/*
 * Hassi, alive in the place: how it feels, where it looks, what its hands do,
 * how it hops and flies. Its moods, its springs and the way it stands are the
 * ones it has on byhass.com, lighter: here it has a tree to look after.
 */
type V4 = [number, number, number, number];
type Face = { l: V4; r: V4; fx?: V4; fx2?: V4; blush?: number; tilt?: number; excite?: number };

const ARCH: V4 = [1, 0, 1, 1];
const ROUND: V4 = [1, 0, 1, 0];
const SMILE: V4 = [0.3, 1, 1, 0];
const NONE: V4 = [0, 0, 0, 0];
const FACES = {
  idle: { l: ARCH, r: ARCH },
  listen: { l: [1, 0, 1.05, 0.55], r: [1, 0, 1.05, 0.55], tilt: 0.09 },
  happy: { l: SMILE, r: SMILE, blush: 0.65, excite: 0.4 },
  giggle: { l: SMILE, r: SMILE, blush: 0.9, excite: 0.6 },
  poke: { l: ROUND, r: ROUND, fx: [0, 0, 1, 0], blush: 0.85, excite: 0.7 },
  dizzy: { l: ROUND, r: ROUND, fx: [0, 1, 0, 0], excite: 0.8 },
  love: { l: ROUND, r: ROUND, fx: [1, 0, 0, 0], blush: 1, excite: 0.7 },
  wow: { l: [1, 0, 1.18, 0], r: [1, 0, 1.18, 0], excite: 0.5 },
  sleepy: { l: [0.1, -1, 1, 0.6], r: [0.1, -1, 1, 0.6], tilt: 0.13, excite: -0.3 },
  sad: { l: [0.95, 0, 0.96, -0.85], r: [0.95, 0, 0.96, -0.85], tilt: 0.08, excite: -0.3 },
  oops: { l: [1, 0, 1.08, -0.45], r: [1, 0, 1.08, -0.45], tilt: -0.07 },
  wink: { l: ARCH, r: SMILE, blush: 0.6, tilt: 0.08 },
  think: { l: [0.85, 0, 0.96, 1], r: [1, 0, 1.04, 0.4], tilt: -0.1 },
  shy: { l: [0.3, 1, 0.95, 0], r: [0.3, 1, 0.95, 0], blush: 1, tilt: 0.14 },
  spark: { l: ROUND, r: ROUND, fx2: [1, 0, 0, 0], blush: 0.4, excite: 0.9 },
  curious: { l: [1, 0, 1.08, 0.55], r: [1, 0, 1, 0.75], tilt: 0.1 },
  hum: { l: SMILE, r: SMILE, blush: 0.35, excite: 0.2 },
  glee: { l: [0.3, 1, 1.15, 0], r: [0.3, 1, 1.15, 0], blush: 0.85, excite: 0.6 },
  kiss: { l: SMILE, r: [1, 0, 1.06, 1], blush: 0.9, tilt: -0.05, excite: 0.3 },
  cheeky: { l: ROUND, r: ROUND, fx2: [1, 0, 0, 1], blush: 0.75, tilt: 0.06, excite: 0.6 },
  tender: { l: [1, 0, 1.12, 0.62], r: [1, 0, 1.12, 0.62], blush: 1, excite: 0.2 },
  bashful: { l: [0.3, 1, 0.98, 0], r: [0.3, 1, 0.98, 0], blush: 1.25, tilt: 0.09 },
} satisfies Record<string, Face>;
export type Mood = keyof typeof FACES;
export type Hands = "none" | "wave" | "cheer" | "hold" | "frame" | "think" | "shy" | "up" | "cheeks" | "wide" | "salute" | "heart" | "kiss";

/** Where a hand is while it does something: its place, its turn and its size, at a given moment. */
function reach(mode: Hands, i: 0 | 1, s: number): V4 {
  const side = i ? 1 : -1;
  const wv = s * 9;
  const away: V4 = [side * 0.5, -0.62, -side * 0.25, 0];
  switch (mode) {
    case "wave":
      return i ? [0.76 + Math.sin(wv) * 0.02, 0.3 + Math.cos(wv) * 0.015, -0.35 + Math.sin(wv) * 0.5, 1] : away;
    case "cheer":
      return [side * 0.8, 0.5 + Math.abs(Math.sin(wv + i * 1.6)) * 0.07, -side * (0.4 - Math.sin(wv + i) * 0.2), 1];
    case "up":
      return [side * 0.74, 0.12 + Math.sin(s * 11 + i) * 0.05, -side * 0.9, 1];
    case "hold":
      return [side * 0.24, -0.42 + Math.sin(s * 2.4) * 0.012, side * 0.5, 1.05];
    // By the edges, as photos are held.
    case "frame":
      return [side * 0.41, -0.47 + Math.sin(s * 2.4) * 0.012, side * 0.9, 1.05];
    case "think":
      return i ? [0.3, -0.33 + Math.sin(s * 2.4) * 0.01, 0.55, 1] : away;
    case "shy":
      return [side * (0.12 + Math.sin(s * 5 + i * 2) * 0.012), -0.6, side * 0.35, 1];
    case "cheeks":
      return [side * (0.47 + Math.sin(s * 5) * 0.012), 0.05, side * 0.5, 1.12];
    case "wide":
      return [side * 0.86, -0.1 + Math.sin(s * 5 + i) * 0.03, -side * 1.15, 1.08];
    case "salute":
      return i ? [0.63, 0.36 + Math.sin(s * 6) * 0.015, 0.25, 1.1] : away;
    case "heart":
      return [side * 0.105, -0.37 + Math.sin(s * 4) * 0.012, side * 0.62, 1.12];
    case "kiss":
      return i ? away : [-0.2 - Math.abs(Math.sin(s * 2.6)) * 0.16, 0.03, -0.35, 1.1];
    default:
      return away;
  }
}

type Spring = { x: number; v: number };
const spring = (s: Spring, to: number, stiff: number, damp: number, h: number) => {
  s.v += (stiff * (to - s.x) - damp * s.v) * h;
  s.x += s.v * h;
};
const near = (a: number[], b: readonly number[], k: number) => {
  for (let i = 0; i < a.length; i++) a[i] += (b[i] - a[i]) * k;
};

export const HASSI_SIZE = 0.48;

export class Hassi {
  readonly mesh: Mesh;
  /** Where its feet are. */
  readonly at = new Vector3(0.74, 0, 1.52);
  /** How big it is drawn: 0 it is not there yet. */
  private readonly big: Spring = { x: 0, v: 0 };
  present = false;
  /** Whether it hums along to the music. */
  humming = false;
  calm = false;

  private mood: Mood = "idle";
  private queue: { mood: Mood; until: number }[] = [];
  private clock = 0;
  private flow = Math.random() * 10;
  private breathing = 0;
  private readonly face = { l: [...ARCH] as V4, r: [...ARCH] as V4, fx: [...NONE] as V4, fx2: [...NONE] as V4, blush: 0, tilt: 0, excite: 0 };
  private readonly jelly: Spring = { x: 0, v: 0 };
  private readonly lag: Spring = { x: 0, v: 0 };
  private readonly nod: Spring = { x: 0, v: 0 };
  private readonly handSize: [Spring, Spring] = [
    { x: 0, v: 0 },
    { x: 0, v: 0 },
  ];
  private readonly handAt: [number[], number[]] = [
    [-0.5, -0.6, 0],
    [0.5, -0.6, 0],
  ];
  private hands: Hands = "none";
  private handsUntil = 0;
  private lift = 0;
  private fall = 0;
  private blinkAt = 2;
  private blinkStart = -1;
  private twice = false;
  private readonly gaze = { x: 0, y: 0, tx: 0, ty: 0, jx: 0, jy: 0, jitter: 0, wander: 3, held: 0 };
  private readonly turn = { x: 0, y: 0 };
  private trip: { from: Vector3; to: Vector3; t: number; hops: number } | null = null;
  private flight: { path: (k: number) => Vector3; t: number; ms: number; done: () => void } | null = null;
  private readonly speed = new Vector3();
  private readonly before = new Vector3();
  private lean = 0;
  private lastBeat = 0;
  private readonly headAt = { x: 0, y: 0.37 };
  private readonly own;

  constructor(private readonly shared: Uniforms) {
    this.own = {
      ...shared,
      uAt: { value: this.at },
      uBig: { value: 0 },
      uTurn: { value: 0 },
      uFlow: { value: 0 },
      uDetail: { value: 1 },
      uFig: { value: new Vector4(1, 1, 0, 0) },
      uHead: { value: new Vector4() },
      uGaze: { value: [0, 0] },
      uEyeL: { value: new Vector4(...ARCH) },
      uEyeR: { value: new Vector4(...ARCH) },
      uEyeFx: { value: new Vector4() },
      uEyeFx2: { value: new Vector4() },
      uMood: { value: new Vector4(0, 0, 0, 1) },
      uArmL: { value: new Vector4() },
      uArmR: { value: new Vector4() },
      uHat: { value: null as Texture | null },
      uHatOn: { value: 0 },
      uScarf: { value: new Vector4(0.94, 0.2, 0.36, 1) },
      uWarmth: { value: new Vector3(0.6, 0.4, 0.2) },
      uAir: { value: new Vector3(1, 1, 1) },
    };
    this.mesh = new Mesh(
      shape({ position: [[-1.28, -1.16, 1.28, -1.16, 1.28, 1.92, -1.28, 1.92], 2] }, [0, 1, 2, 0, 2, 3]),
      paint({
        vertex: `
in vec2 position;
uniform vec3 uAt;
uniform vec3 uEye;
uniform float uBig;
out vec2 vP;
void main() {
  vP = position;
  vec3 to = uEye - uAt;
  to.y = 0.0;
  to = normalize(to);
  vec3 side = vec3(to.z, 0.0, -to.x);
  vec3 w = uAt + (side * position.x + vec3(0.0, position.y + 0.98, 0.0)) * uBig;
  // Its card stands upright: what of it would sink into the slope is drawn all the same.
  gl_Position = nearer(w, uEye, 0.22 * uBig / 0.48);
}`,
        fragment: HASSI,
        uniforms: this.own,
        side: DoubleSide,
        transparent: true,
        over: true,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 84;
  }

  /** Puts a hat on it, or takes it off. */
  async wear(id: HatId) {
    if (id === "nada") {
      this.hatTo = 0;
      return;
    }
    const t = await hatPicture(id);
    this.own.uHat.value?.dispose();
    this.own.uHat.value = t;
    this.own.uHatOn.value = this.calm ? 1 : 0.5;
    this.hat.v = 3;
    this.hatTo = 1;
  }
  private hatTo = 0;
  private readonly hat: Spring = { x: 0, v: 0 };

  scarf(color: RGB) {
    (this.own.uScarf.value as Vector4).set(color[0], color[1], color[2], 1);
  }

  /** How it feels for a while, and what comes after. */
  feel(mood: Mood, seconds = 1.6, ...then: [Mood, number][]) {
    let until = this.clock + seconds;
    this.mood = mood;
    this.queue = [{ mood, until }];
    for (const [m, s] of then) {
      until += s;
      this.queue.push({ mood: m, until });
    }
  }
  use(hands: Hands, seconds = 1.6) {
    this.hands = hands;
    this.handsUntil = this.clock + seconds;
  }
  hop(force = 1) {
    if (this.lift > 0.01 || this.flight) return;
    this.fall = 2.1 * force;
    this.lift = 0.001;
    this.jelly.v -= 2.4 * force;
  }
  kick(v: number) {
    this.jelly.v += v;
  }
  /** Looks somewhere: x and y about -1..1 on the screen, from its head. */
  look(x: number, y: number, seconds = 1.2) {
    this.gaze.tx = clamp(x, -1, 1);
    this.gaze.ty = clamp(y, -1, 1);
    this.gaze.held = this.clock + seconds;
  }
  /** Goes somewhere on the snow, in little hops. */
  go(x: number, z: number) {
    if (this.flight) return;
    const far = Math.hypot(x - this.at.x, z - this.at.z);
    if (far < 0.06) return;
    this.trip = { from: this.at.clone(), to: new Vector3(x, 0, z), t: 0, hops: Math.max(1, Math.round(far / 0.42)) };
  }
  get away() {
    return !!this.trip || !!this.flight;
  }
  fly(path: (k: number) => Vector3, seconds: number) {
    this.trip = null;
    this.lift = 0;
    this.fall = 0;
    return new Promise<void>((done) => {
      this.flight = { path, t: 0, ms: seconds, done };
    });
  }

  /** The middle of its head, and the place between its hands, in the world. */
  private spot(x: number, y: number, out: Vector3, eye: Vector3) {
    const dx = eye.x - this.at.x;
    const dz = eye.z - this.at.z;
    const l = Math.hypot(dx, dz) || 1;
    const s = this.big.x * HASSI_SIZE;
    return out.set(this.at.x + ((x * dz) / l) * s, this.at.y + (y + 0.98) * s, this.at.z - ((x * dx) / l) * s);
  }
  crown(out: Vector3, eye: Vector3) {
    return this.spot(this.headAt.x, this.headAt.y + 0.95, out, eye);
  }
  palms(out: Vector3, eye: Vector3) {
    const s = this.spot((this.handAt[0][0] + this.handAt[1][0]) / 2, (this.handAt[0][1] + this.handAt[1][1]) / 2 + 0.12, out, eye);
    // A little before it, so that what it holds is not inside it.
    const dx = eye.x - this.at.x;
    const dz = eye.z - this.at.z;
    const l = Math.hypot(dx, dz) || 1;
    s.x += (dx / l) * 0.12;
    s.z += (dz / l) * 0.12;
    return s;
  }

  /** The shade it throws on the snow: how wide, and how dark. */
  get shade(): [wide: number, dark: number] {
    const big = Math.max(0, Math.min(1.1, this.big.x));
    const high = Math.max(0, this.at.y - ground(this.at.x, this.at.z));
    return [0.33 * big * (1 + high * 0.4), 0.72 * big * Math.exp(-high * 2.4)];
  }

  detail(level: number) {
    this.own.uDetail.value = level;
  }

  /** Holds a pose for a photo, looking straight at it. What it gives back lets it go on with what it was doing. */
  pose(p: Pose, x: number, z: number): () => void {
    const o = this.own;
    const at = this.at.clone();
    const { visible } = this.mesh;
    const held = [o.uFig, o.uHead, o.uEyeL, o.uEyeR, o.uEyeFx, o.uEyeFx2, o.uMood, o.uArmL, o.uArmR].map((u) => ({ u, was: u.value.clone() }));
    const gaze = [...o.uGaze.value];
    const big = o.uBig.value;
    const flow = o.uFlow.value;
    const f: Face = FACES[p.mood];
    const lift = p.lift ?? 0;
    this.at.set(x, ground(x, z) + lift, z);
    this.mesh.visible = true;
    o.uBig.value = HASSI_SIZE;
    // In other colours each time.
    o.uFlow.value = flow + Math.random() * 9;
    // In the air it is a little longer.
    o.uFig.value.set(1 - lift * 0.16, 1 + lift * 0.3, 0, 0);
    o.uHead.value.set(0, 0.015, (p.tilt ?? 0) + (f.tilt ?? 0), 0);
    o.uGaze.value[0] = 0;
    o.uGaze.value[1] = 0.12;
    o.uEyeL.value.set(...f.l);
    o.uEyeR.value.set(...f.r);
    o.uEyeFx.value.set(...(f.fx ?? NONE));
    o.uEyeFx2.value.set(...(f.fx2 ?? NONE));
    o.uMood.value.set(f.blush ?? 0.5, 0, f.excite ?? 0, 1);
    o.uArmL.value.set(...reach(p.hands, 0, 0.1));
    o.uArmR.value.set(...reach(p.hands, 1, 0.1));
    return () => {
      this.at.copy(at);
      this.mesh.visible = visible;
      for (const { u, was } of held) u.value.copy(was);
      [o.uGaze.value[0], o.uGaze.value[1]] = gaze;
      o.uBig.value = big;
      o.uFlow.value = flow;
    };
  }

  step(dt: number, camera: PerspectiveCamera) {
    const { calm, gaze, face } = this;
    this.clock += dt;
    const s = this.clock;
    const beat = this.shared.uBeat.value as number;

    while (this.queue.length && s > this.queue[0].until) {
      this.queue.shift();
      this.mood = this.queue[0]?.mood ?? "idle";
    }
    if (!this.queue.length) this.mood = this.humming && Math.sin(s * 0.35) > 0.35 ? "hum" : "idle";

    // Getting about: hopping over the snow, or flying.
    this.before.copy(this.at);
    if (this.flight) {
      const f = this.flight;
      f.t += dt / f.ms;
      const k = clamp(f.t);
      this.at.copy(f.path(k));
      if (k >= 1) {
        this.flight = null;
        f.done();
      }
    } else {
      if (this.trip) {
        const p = this.trip;
        p.t += dt / (0.3 * p.hops);
        const k = clamp(p.t);
        this.at.x = p.from.x + (p.to.x - p.from.x) * k;
        this.at.z = p.from.z + (p.to.z - p.from.z) * k;
        const h = (k * p.hops) % 1;
        this.lift = k < 1 ? Math.sin(h * Math.PI) * 0.16 : 0;
        if (h < 0.18) this.jelly.x += (0.12 - this.jelly.x) * ease(24, dt);
        if (k >= 1) this.trip = null;
      } else if (this.lift > 0 || this.fall > 0) {
        this.fall -= 9.4 * dt;
        this.lift += this.fall * dt;
        if (this.lift <= 0) {
          this.lift = 0;
          this.fall = 0;
          this.jelly.v += 3.2;
          this.hat.v += 1.6;
        }
      }
      this.at.y = ground(this.at.x, this.at.z) + this.lift;
    }
    this.speed.subVectors(this.at, this.before).divideScalar(Math.max(dt, 1e-3));
    const e = camera.matrixWorld.elements;
    const sideways = this.speed.x * e[0] + this.speed.y * e[1] + this.speed.z * e[2];

    // Looking: at what it was told to, else about, now and then at whoever is there.
    if (s > gaze.held && s > gaze.wander && !calm) {
      gaze.wander = s + 1.3 + Math.random() * 2.6;
      const back = Math.random() < 0.5;
      gaze.tx = back ? 0 : (Math.random() - 0.5) * 1.6;
      gaze.ty = back ? 0 : (Math.random() - 0.35) * 1;
    }
    if (s > gaze.jitter && !calm) {
      gaze.jitter = s + 0.45 + Math.random() * 1.1;
      gaze.jx = (Math.random() - 0.5) * 0.09;
      gaze.jy = (Math.random() - 0.5) * 0.06;
    }
    const kEye = calm ? 1 : ease(26, dt);
    gaze.x += (gaze.tx + gaze.jx - gaze.x) * kEye;
    gaze.y += (gaze.ty + gaze.jy - gaze.y) * kEye;
    const kHead = calm ? 1 : ease(4.5, dt);
    this.turn.x += (gaze.x - this.turn.x) * kHead;
    this.turn.y += (gaze.y - this.turn.y) * kHead;

    const f: Face = FACES[this.mood];
    const kFace = calm ? 1 : ease(15, dt);
    near(face.l, f.l, kFace);
    near(face.r, f.r, kFace);
    near(face.fx, f.fx ?? NONE, kFace);
    near(face.fx2, f.fx2 ?? NONE, kFace);
    face.blush += ((f.blush ?? 0.12) - face.blush) * (calm ? 1 : ease(6, dt));
    face.tilt += ((f.tilt ?? 0) - face.tilt) * (calm ? 1 : ease(5, dt));
    face.excite += ((f.excite ?? 0) - face.excite) * (calm ? 1 : ease(4, dt));

    let blink = 0;
    if (!calm) {
      if (this.blinkStart < 0 && s >= this.blinkAt) this.blinkStart = s;
      if (this.blinkStart >= 0) {
        const b = (s - this.blinkStart) * 1000;
        blink = b < 60 ? b / 60 : b < 160 ? 1 - (b - 60) / 100 : 0;
        if (b >= 160) {
          this.blinkStart = -1;
          this.twice = !this.twice && Math.random() < 0.22;
          this.blinkAt = s + (this.twice ? 0.13 : 2.2 + Math.random() * 3.8);
        }
      }
    }

    // Its hands.
    const mode: Hands = this.flight && this.hands !== "hold" && this.hands !== "frame" ? "up" : s < this.handsUntil ? this.hands : "none";
    const aims = [reach(mode, 0, s), reach(mode, 1, s)];
    const kHand = calm ? 1 : ease(14, dt);
    for (let i = 0; i < 2; i++) {
      const g = aims[i];
      const at = this.handAt[i];
      if (this.handSize[i].x < 0.04 && g[3] > 0) for (let k = 0; k < 3; k++) at[k] = g[k];
      for (let k = 0; k < 3; k++) at[k] += (g[k] - at[k]) * kHand;
    }

    // On the beat it nods.
    if (this.humming && beat > 0.5 && this.lastBeat <= 0.5) this.nod.v -= 1.3;
    this.lastBeat = beat;
    const n = Math.max(1, Math.ceil(dt / 0.012));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      spring(this.jelly, 0, 240, 9, h);
      spring(this.lag, -this.jelly.x * 0.24, 170, 13, h);
      spring(this.nod, 0, 120, 10, h);
      spring(this.handSize[0], aims[0][3], 300, 16, h);
      spring(this.handSize[1], aims[1][3], 300, 16, h);
      spring(this.big, this.present ? 1 : 0, 130, 13, h);
      spring(this.hat, this.hatTo, 210, 12, h);
    }
    if (calm) this.big.x = this.present ? 1 : 0;
    this.jelly.x = clamp(this.jelly.x, -0.3, 0.3);
    this.breathing += dt * (this.mood === "sleepy" ? 1.1 : 1.7 + 1.3 * Math.max(0, face.excite));
    this.flow += dt * (0.06 + 0.16 * Math.max(-0.3, face.excite));

    const breath = calm ? 0 : Math.sin(this.breathing);
    const rise = Math.min(0.16, Math.abs(this.speed.y) / 22);
    const sx = (1 + this.jelly.x) * (1 - 0.006 * breath) * (1 - rise * 0.55);
    const sy = (1 - this.jelly.x * 0.85) * (1 + 0.014 * breath) * (1 + rise);
    this.lean += (clamp(-sideways * 0.11, -0.34, 0.34) - this.lean) * ease(9, dt);
    const sing = this.humming && !this.away ? Math.sin(s * 2.2) : 0;
    const lean = calm ? 0 : this.lean + Math.sin(s * 0.5) * 0.012 + sing * 0.05;
    const hx = this.turn.x * 0.05;
    const hy = this.turn.y * 0.035 + this.lag.x + this.nod.x * 0.05 + (calm ? 0 : Math.sin(this.breathing - 0.6) * 0.008);
    let tilt = -this.turn.x * 0.07 + face.tilt + (calm ? 0 : Math.sin(s * 0.55) * 0.02) + sing * 0.07;
    if (this.mood === "dizzy") tilt += Math.sin(s * 4.5) * 0.14;

    const o = this.own;
    o.uBig.value = Math.max(0, this.big.x) * HASSI_SIZE;
    this.mesh.visible = this.big.x > 0.01;
    o.uFlow.value = this.flow;
    o.uFig.value.set(sx, sy, lean, 0);
    o.uHead.value.set(hx, hy, tilt, 0);
    o.uGaze.value[0] = gaze.x;
    o.uGaze.value[1] = gaze.y;
    const shut = 1 - 0.94 * blink;
    o.uEyeL.value.set(face.l[0] * shut, face.l[1], face.l[2], face.l[3]);
    o.uEyeR.value.set(face.r[0] * shut, face.r[1], face.r[2], face.r[3]);
    o.uEyeFx.value.set(...face.fx);
    o.uEyeFx2.value.set(...face.fx2);
    o.uMood.value.set(face.blush, 0, face.excite, 1);
    o.uArmL.value.set(this.handAt[0][0], this.handAt[0][1], this.handAt[0][2], Math.max(0, this.handSize[0].x));
    o.uArmR.value.set(this.handAt[1][0], this.handAt[1][1], this.handAt[1][2], Math.max(0, this.handSize[1].x));
    o.uHatOn.value = Math.max(0, this.hat.x);

    // Where its head has ended up, worked out as the shader does.
    const c = Math.cos(lean);
    const m = Math.sin(lean);
    const up = (1.35 + hy) * sy;
    this.headAt.x = c * hx * sx - m * up;
    this.headAt.y = -0.98 + m * hx * sx + c * up;
  }
}
