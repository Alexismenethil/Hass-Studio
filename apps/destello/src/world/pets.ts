import { Group, Vector3, type PerspectiveCamera } from "three";
import { BONE, FRIENDS } from "./friends";
import type { FriendId } from "./ids";
import { Figure } from "./figure";
import { clamp, ease, type Uniforms } from "./kit";
import type { Kiln } from "./kiln";
import { ground } from "./land";
import type { V3 } from "./clay";
import type { Arms, Pose, Shot, Stance } from "./poses";

/*
 * The friends, alive: they breathe, blink, look round at each other, at the
 * tree and at whoever is there, wave now and then, and hop when touched.
 */
export const PLACES: [x: number, z: number, turn: number][] = [
  [-0.6, 1.76, 0.14],
  [-1.18, 1.4, 0.4],
  [1.34, 1.24, -0.4],
];
const SIZE = 0.96;

type Spring = { x: number; v: number };
const spring = (s: Spring, to: number, stiff: number, damp: number, h: number) => {
  s.v += (stiff * (to - s.x) - damp * s.v) * h;
  s.x += s.v * h;
};

const first = (id: FriendId, bone: number) => FRIENDS[id].masses.find((m) => m.bone === bone)?.lumps[0];

/** An arm: the shoulder it turns about, and the way it was modelled. A wing hangs from its upper end. */
function arm(id: FriendId, bone: number) {
  const l = first(id, bone);
  if (!l) return null;
  const at = new Vector3(...l.at);
  if (l.k === "rod" && l.to) return { at, way: new Vector3(...l.to).sub(at).normalize() };
  const turn = l.turn?.[2] ?? 0;
  const way = new Vector3(Math.sin(turn), -Math.cos(turn), 0);
  const long = Array.isArray(l.r) ? l.r[1] : l.r;
  return { at: at.addScaledVector(way, -long * 0.72), way };
}

/** Where each one's own parts turn. */
function joints(id: FriendId): V3[] {
  const mid = (bone: number): V3 => [...(first(id, bone)?.at ?? [0, 0, 0])] as V3;
  const shoulder = (bone: number): V3 => arm(id, bone)?.at.toArray() ?? [0, 0, 0];
  const eyes = mid(BONE.eyes);
  const tail = mid(BONE.tail);
  const ears = mid(BONE.ears);
  return [
    [0, 0, 0],
    FRIENDS[id].neck,
    shoulder(BONE.left),
    shoulder(BONE.right),
    [0, eyes[1], eyes[2]],
    [tail[0] * 0.4, tail[1] - 0.03, tail[2]],
    [0, ears[1] - 0.12, ears[2]],
  ];
}

class Pet {
  readonly figure: Figure;
  readonly at: Vector3;
  readonly tall: number;
  private readonly seed = Math.random() * 10;
  private clock = 0;
  private readonly big: Spring = { x: 0, v: 0 };
  private readonly squash: Spring = { x: 0, v: 0 };
  private lift = 0;
  private fall = 0;
  private spin = 0;
  private wave = 0;
  private joy = 0;
  private glad = 0;
  private smile = 0;
  private readonly arms;
  private blinkAt = 1.5 + Math.random() * 3;
  private readonly gaze = { x: 0, y: 0, tx: 0, ty: 0, next: 1 + Math.random() * 2, held: 0 };
  leaving = false;

  constructor(
    readonly id: FriendId,
    readonly place: number,
    shared: Uniforms,
    of: Figure["mesh"]["geometry"],
  ) {
    const eye = first(id, BONE.eyes)!;
    this.figure = new Figure(shared, of, joints(id), 1, [eye.at[0], Array.isArray(eye.r) ? eye.r[0] : eye.r]);
    this.arms = [arm(id, BONE.left), arm(id, BONE.right)];
    const [x, z, turn] = PLACES[place];
    this.at = new Vector3(x, ground(x, z), z);
    this.figure.mesh.rotation.y = turn;
    this.tall = FRIENDS[id].tall * SIZE;
  }

  get size() {
    return Math.max(0, this.big.x);
  }
  get high() {
    return this.lift;
  }

  hop(force = 1) {
    if (this.lift > 0.02) return;
    this.fall = 1.9 * force;
    this.lift = 0.001;
    this.squash.v -= 2.2 * force;
  }

  /** Someone touched it. */
  greet() {
    this.hop(1.1);
    this.joy = this.clock + 2.2;
    this.wave = this.clock + 1.9;
    if (Math.random() < 0.3) this.spin = 1;
  }

  /** Smiles at whoever is there. */
  beam(s: Stance, seconds: number) {
    this.watch(0, 0, seconds);
    this.glad = this.clock + seconds;
    if (s.arms === "up") this.joy = this.glad;
    else if (s.arms !== "down") this.wave = this.glad;
    if (s.lift) this.hop();
  }

  /** Holds a pose for a photo. What it gives back lets it go on. */
  pose(s: Stance, x: number, z: number, eye: Vector3): () => void {
    const { figure } = this;
    const m = figure.mesh;
    const back = figure.keep();
    const was = { at: this.at.clone(), lift: this.lift, big: this.big.x };
    this.at.set(x, ground(x, z), z);
    this.lift = s.lift ?? 0;
    this.big.x = 1;
    const tilt = s.tilt ?? 0;
    // Its body a little towards the others, its face straight at the photo.
    const inward = clamp(-x * 0.24, -0.26, 0.26);
    m.position.set(x, this.at.y + this.lift, z);
    m.rotation.set(0, Math.atan2(eye.x - x, eye.z - z) + inward, tilt * 0.34);
    m.scale.setScalar(SIZE);
    m.visible = true;
    figure.breath.value = this.lift * 0.22;
    figure.blink.value = 1;
    figure.smile.value = [...s.eyes];
    figure.bend(BONE.head, -0.05, -inward, tilt);
    figure.bend(BONE.tail, 0, 0.3, 0.1);
    figure.bend(BONE.ears, this.lift * -0.8, 0, tilt * 0.3);
    this.arms.forEach((a, i) => {
      if (!a) return;
      const side = i ? 1 : -1;
      // It waves with the hand it has free, on the outside.
      const free = s.arms !== "wave" || side === (x < 0 ? -1 : 1);
      // A snowman has only sticks for arms: nothing to hold its cheeks with.
      const arms: Arms = !free ? "down" : s.arms === "cheeks" && this.id === "muneco" ? "up" : s.arms;
      if (arms === "down") figure.bend(i ? BONE.right : BONE.left, 0, 0, 0);
      else figure.point(i ? BONE.right : BONE.left, a.way, this.reach(arms, side, a.at));
    });
    return () => {
      back();
      this.at.copy(was.at);
      this.lift = was.lift;
      this.big.x = was.big;
    };
  }
  private reach(arms: Arms, side: number, from: Vector3) {
    const to = new Vector3();
    if (arms === "cheeks") {
      const c = FRIENDS[this.id].cheeks;
      return to
        .set(side * (c[0] + 0.012), c[1] - 0.012, c[2] + 0.05)
        .sub(from)
        .normalize();
    }
    if (arms === "wide") return to.set(side * 0.95, 0.12, 0.28).normalize();
    return to.set(side * (arms === "up" ? 0.52 : 0.7), arms === "up" ? 0.84 : 0.7, 0.2).normalize();
  }

  watch(x: number, y: number, seconds = 1.4) {
    this.gaze.tx = clamp(x, -1, 1);
    this.gaze.ty = clamp(y, -1, 1);
    this.gaze.held = this.clock + seconds;
  }

  step(dt: number, calm: boolean, beat: number) {
    this.clock += dt;
    const s = this.clock + this.seed;
    const { gaze, figure } = this;
    if (!calm && this.clock > gaze.held && this.clock > gaze.next) {
      gaze.next = this.clock + 1.6 + Math.random() * 3.2;
      const back = Math.random() < 0.45;
      gaze.tx = back ? 0 : (Math.random() - 0.5) * 1.7;
      gaze.ty = back ? 0 : (Math.random() - 0.3) * 0.9;
      // One in a while waves at whoever is there.
      if (back && Math.random() < 0.16) this.wave = this.clock + 1.5;
    }
    gaze.x += (gaze.tx - gaze.x) * ease(6, dt);
    gaze.y += (gaze.ty - gaze.y) * ease(6, dt);

    if (this.lift > 0) {
      this.fall -= 9.2 * dt;
      this.lift += this.fall * dt;
      if (this.lift <= 0) {
        this.lift = 0;
        this.squash.v += 2.8;
        if (this.clock < this.joy) this.hop(0.7);
      }
    }
    if (this.spin > 0) this.spin = Math.max(0, this.spin - dt * 1.5);
    const n = Math.max(1, Math.ceil(dt / 0.012));
    for (let i = 0; i < n; i++) {
      spring(this.big, this.leaving ? 0 : 1, 150, this.leaving ? 24 : 12.5, dt / n);
      spring(this.squash, 0, 230, 10, dt / n);
    }
    if (calm) this.big.x = this.leaving ? 0 : 1;

    const joy = this.clock < this.joy ? 1 : 0;
    this.smile += ((joy || this.clock < this.glad ? 1 : 0) - this.smile) * (calm ? 1 : ease(16, dt));
    figure.smile.value = [this.smile, this.smile];
    const waving = clamp((this.wave - this.clock) * 5, 0, 1);
    const sway = Math.sin(s * 1.05) * 0.02 + beat * 0.02;
    figure.breath.value = calm ? 0 : Math.sin(s * 2) * 0.012 - clamp(this.squash.x, -0.3, 0.3);
    let blink = 1;
    if (this.clock > this.blinkAt) {
      const b = (this.clock - this.blinkAt) / 0.17;
      blink = b < 1 ? Math.abs(b * 2 - 1) : 1;
      if (b >= 1) this.blinkAt = this.clock + (Math.random() < 0.2 ? 0.12 : 2 + Math.random() * 4);
    }
    figure.blink.value = Math.max(0.1, blink);
    figure.bend(BONE.head, -gaze.y * 0.2 + (joy ? Math.sin(s * 14) * 0.05 : 0), gaze.x * 0.5, Math.sin(s * 0.8) * 0.045 + gaze.x * -0.06);
    figure.bend(BONE.left, joy * -0.4, 0, -joy * (1.5 + Math.sin(s * 16) * 0.3) - Math.sin(s * 1.4) * 0.04);
    figure.bend(BONE.right, -waving * 0.35, 0, Math.max(joy, waving) * (1.75 + Math.sin(s * 13) * 0.38) + Math.sin(s * 1.3) * 0.04);
    figure.bend(BONE.tail, 0, Math.sin(s * (joy ? 13 : 2.6)) * (joy ? 0.5 : 0.22), Math.sin(s * 1.7) * 0.08);
    figure.bend(BONE.ears, Math.sin(s * 1.9) * 0.05 - this.lift * 0.8, 0, Math.sin(s * 0.7) * 0.03);

    const m = figure.mesh;
    m.position.set(this.at.x, this.at.y + this.lift, this.at.z);
    m.scale.setScalar(Math.max(0.0001, this.big.x) * SIZE);
    m.rotation.y = PLACES[this.place][2] + this.spin * Math.PI * 2 * (this.spin > 0 ? 1 : 0) + sway;
    m.rotation.z = sway * 0.6;
    m.visible = this.big.x > 0.01;
  }

  get gone() {
    return this.leaving && this.big.x < 0.02;
  }
}

export class Pets {
  readonly group = new Group();
  private list: (Pet | null)[] = [null, null, null];
  private going: Pet[] = [];
  private asked = "";
  calm = false;

  constructor(
    private readonly shared: Uniforms,
    private readonly kiln: Kiln,
  ) {}

  /** Who is there. Whoever was already keeps its place. */
  async set(ids: FriendId[]) {
    const want = ids.slice(0, PLACES.length);
    const key = want.join();
    this.asked = key;
    const shapes = await Promise.all(want.map((id) => this.kiln.bake(`friend:${id}`)));
    if (this.asked !== key) return;
    this.list.forEach((p, i) => {
      if (p && p.id !== want[i]) {
        p.leaving = true;
        this.going.push(p);
        this.list[i] = null;
      }
    });
    want.forEach((id, i) => {
      if (this.list[i]) return;
      const p = new Pet(id, i, this.shared, shapes[i]);
      this.list[i] = p;
      this.group.add(p.figure.mesh);
    });
  }

  get all() {
    return this.list.filter((p): p is Pet => !!p);
  }

  step(dt: number) {
    const beat = this.shared.uBeat.value as number;
    for (const p of [...this.all, ...this.going]) p.step(dt, this.calm, beat);
    this.going = this.going.filter((p) => {
      if (!p.gone) return true;
      this.group.remove(p.figure.mesh);
      p.figure.dispose();
      return false;
    });
  }

  /** Everybody looks at something for a moment. */
  watch(at: Vector3, seconds = 1.5) {
    for (const p of this.all) {
      const dx = at.x - p.at.x;
      const dz = at.z - p.at.z;
      const turn = PLACES[p.place][2];
      let a = Math.atan2(dx, dz) - turn;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      p.watch(a / 1.1, (at.y - p.at.y - p.tall) / 1.6, seconds);
    }
  }
  cheer() {
    this.all.forEach((p, i) => setTimeout(() => p.greet(), i * 130));
  }
  beam(p: Pose, seconds: number) {
    for (const a of this.all) a.beam(p.friends[a.place], seconds);
  }
  /** All of them hold a pose for a photo. What it gives back lets them go on. */
  pose({ pose, friends }: Shot, eye: Vector3): () => void {
    const back = this.all.map((p) => p.pose(pose.friends[p.place], ...friends[p.place], eye));
    return () => back.forEach((f) => f());
  }

  /** Which one a finger is on. */
  pick(x: number, y: number, camera: PerspectiveCamera, width: number, height: number) {
    const a = new Vector3();
    const b = new Vector3();
    for (const p of this.all) {
      a.copy(p.at).project(camera);
      b.set(p.at.x, p.at.y + p.tall, p.at.z).project(camera);
      const px = (a.x * 0.5 + 0.5) * width;
      const y0 = (-b.y * 0.5 + 0.5) * height;
      const y1 = (-a.y * 0.5 + 0.5) * height;
      const h = y1 - y0;
      if (Math.abs(x - px) < h * 0.42 && y > y0 - h * 0.08 && y < y1 + h * 0.08) return p;
    }
    return null;
  }
}
export type { Pet };
