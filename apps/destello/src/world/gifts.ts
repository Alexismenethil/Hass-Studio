import {
  AdditiveBlending,
  Group,
  InstancedBufferAttribute,
  Mesh,
  Points,
  Vector3,
  Vector4,
  type InstancedBufferGeometry,
  type PerspectiveCamera,
  type RawShaderMaterial,
} from "three";
import { CLAY_LIGHT } from "./figure";
import { Album, film, framed, window2 } from "./film";
import { AIR, NOTES, PRISM } from "./glsl";
import { FOOT, SEATS, TOP } from "./grow";
import { copies, mix, paint, shape, smooth, type Uniforms } from "./kit";
import type { Kiln } from "./kiln";
import { TINTS, type RGB, type TintId } from "./palettes";
import { SWAY, type Tree } from "./tree";
import type { ShapeId } from "./ids";

/*
 * The gifts on the tree. Each kind of ornament is drawn once for all of its
 * copies; each copy knows the bough it hangs from, its colour and when it was
 * hung, swings from its loop and lights up with the music. The one Hassi
 * carries is the same thing, held in the air.
 */
export type Gift = { id: string; seat: number; shape: ShapeId; tint: TintId; opened?: boolean };

const MOST = SEATS.length;
export const GIFT_SIZE = 0.34;
/** How big one is in Hassi's hands: a photo has to be seen. */
const inHands = (shape: ShapeId) => GIFT_SIZE * (shape === "foto" ? 1.42 : 1.12);

/** Where a point of any of them is just now, swinging from its loop. It says how lit it is, how high it hangs and whether it is held. */
const HUNG = `
in vec4 aSeat;
in vec4 aHang;
in vec4 aColor;
uniform vec4 uHold;
uniform vec4 uHoldTurn;
uniform vec3 uEye;
uniform float uPicked;
${SWAY}
${NOTES}
vec3 hung(inout vec3 p, inout vec3 n) {
  // aHang: which way it faces, its own phase, how big it is, when it was hung.
  bool held = aSeat.w < 0.0;
  float age = uTime - aHang.w;
  float pop = held ? 1.0 : clamp(age * 2.6, 0.0, 1.0) - 1.0;
  pop = held ? 1.0 : 1.0 + 2.7 * pop * pop * pop + 1.7 * pop * pop;
  float h = clamp((aSeat.y - FOOT_Y) / (TOP_Y - FOOT_Y), 0.0, 1.0);
  float note = held ? 0.0 : played(h);
  float picked = held ? 0.0 : 1.0 - step(0.5, abs(uPicked - aColor.w));
  float s = (held ? uHold.w : aHang.z * pop * grown(aHang.y * 0.3 + (1.0 - h) * 0.6)) * (1.0 + 0.09 * note + 0.16 * picked);
  // It swings from its loop.
  float a = held ? uHoldTurn.y : (sin(uTime * 1.25 + aHang.y * 40.0) * 0.05 + sin(uTime * 3.1 + aHang.y * 11.0) * 0.012) * (0.7 + uWind) + exp(-max(age, 0.0) * 1.3) * sin(age * 7.5) * 0.55 * step(0.0, age);
  float b = held ? uHoldTurn.z : sin(uTime * 0.9 + aHang.y * 23.0) * 0.045 * (0.7 + uWind);
  float yaw = held ? uHoldTurn.x : aHang.x + sin(uTime * 0.31 + aHang.y * 60.0) * 0.3 + picked * sin(uTime * 2.0) * 0.4;
  p *= s;
  float cy = cos(yaw); float sy = sin(yaw);
  float ca = cos(a); float sa = sin(a);
  float cb = cos(b); float sb = sin(b);
  p.xy = mat2(ca, sa, -sa, ca) * p.xy; n.xy = mat2(ca, sa, -sa, ca) * n.xy;
  p.yz = mat2(cb, sb, -sb, cb) * p.yz; n.yz = mat2(cb, sb, -sb, cb) * n.yz;
  p.xz = mat2(cy, -sy, sy, cy) * p.xz; n.xz = mat2(cy, -sy, sy, cy) * n.xz;
  p += held ? uHold.xyz - vec3(0.0, uOff, 0.0) : swayed(aSeat.xyz, aSeat.w);
  return vec3(note + picked * 0.8, h, held ? 1.0 : 0.0);
}`
  .replaceAll("FOOT_Y", FOOT.toFixed(2))
  .replaceAll("TOP_Y", TOP.toFixed(2))
  .replaceAll("uOff", "0.14");

const PIECE = {
  vertex: `
in vec3 position;
in vec3 normal;
in vec4 aTint;
in vec3 aWay;
out vec3 vAt;
out vec3 vN;
out vec4 vTint;
out vec3 vWay;
out vec3 vOwn;
${HUNG}
void main() {
  vec3 p = position;
  vec3 n = normal;
  vOwn = hung(p, n);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vAt = w.xyz;
  vN = n;
  vec3 c = aTint.rgb;
  if (c.r < -0.5) c = mix(aColor.rgb, vec3(1.0), aTint.g * 0.52);
  vTint = vec4(c, aTint.a);
  // Glass, clay or, on a snapshot, paper.
  vWay = vec3(aWay.x, aWay.z, aTint.r < -0.5 ? 1.0 : -aWay.y);
  // What Hassi carries goes before it.
  gl_Position = vOwn.z > 0.5 ? nearer(w.xyz, uEye, 0.42) : projectionMatrix * viewMatrix * w;
}`,
  fragment: `
in vec3 vAt;
in vec3 vN;
in vec4 vTint;
in vec3 vWay;
in vec3 vOwn;
uniform float uTime;
${AIR}
${PRISM}
${CLAY_LIGHT}
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(uEye - vAt);
  vec3 c = lit(vTint.rgb, n, vAt, vWay.x, vTint.a, vWay.y);
  // Glass: the prism runs along its edge, and it is lit from within.
  float edge = 1.0 - max(dot(n, v), 0.0);
  vec3 film = prism(edge * 0.8 + n.y * 0.25 + vOwn.y + uTime * 0.03);
  float glass = max(vWay.z, 0.0);
  c += film * edge * edge * 0.34 * glass * vTint.a;
  float pale = smoothstep(0.5, 0.86, min(vTint.r, min(vTint.g, vTint.b)));
  c += vTint.rgb * (1.0 - edge) * glass * (0.16 + 0.55 * vOwn.x) * (0.5 + 0.5 * uGlow) * (1.0 - 0.7 * pale);
  // However bright it gets, its shape is still seen: pearl is not a white hole.
  vec3 soft = mix(c, 1.0 - 0.32 * exp(-(c - 0.68) / 0.32), step(0.68, c));
  vec3 milk = mix(c, 0.95 - 0.39 * exp(-(c - 0.56) / 0.62), step(0.56, c));
  vec3 pearl = mix(soft, milk * mix(vec3(1.04, 1.0, 1.03), film * 0.85 + 0.32, 0.2 + 0.34 * edge), pale);
  c = vWay.z < -0.5 ? min(c, 0.985) : pearl;
  outColor = vec4(c, 1.0);
}`,
};

/** The halo each one has, in its own colour. */
const HALO = {
  vertex: `
in vec3 position;
in vec4 aHang;
in vec4 aColor;
in float aBough;
uniform float uTall;
uniform float uPixel;
uniform vec3 uEye;
uniform float uPicked;
uniform float uHalo;
out vec4 vC;
${SWAY}
${NOTES}
void main() {
  vec3 w = swayed(position, aBough);
  w.y -= aHang.z * 0.5;
  vec4 at = modelMatrix * vec4(w, 1.0);
  vec4 view = viewMatrix * at;
  view.xyz *= 1.0 - 0.02 / max(-view.z, 0.5);
  gl_Position = projectionMatrix * view;
  float h = clamp((position.y - FOOT_Y) / (TOP_Y - FOOT_Y), 0.0, 1.0);
  float note = played(h);
  float picked = 1.0 - step(0.5, abs(uPicked - aColor.w));
  float face = dot(normalize(position.xz), normalize(uEye.xz));
  float age = max(uTime - aHang.w, 0.0);
  float a = (uHalo + 0.08 * sin(uTime * 1.3 + aHang.y * 40.0) + note * 0.7 + picked * 0.5 + 1.4 * exp(-age * 1.6)) * smoothstep(-0.25, 0.45, face) * smoothstep(0.0, 0.2, age) * uGrow;
  vC = vec4(aColor.rgb, a * (1.0 - 0.5 * min(aColor.r, min(aColor.g, aColor.b))));
  gl_PointSize = clamp(uTall * aHang.z * (3.3 + 1.2 * note + picked + 2.4 * exp(-age * 1.6)) / -view.z, 4.0, 150.0 * uPixel);
}`
    .replaceAll("FOOT_Y", FOOT.toFixed(2))
    .replaceAll("TOP_Y", TOP.toFixed(2)),
  fragment: `
in vec4 vC;
uniform float uGlow;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot(p, p);
  if (r > 1.0) discard;
  float k = exp(-r * 4.2) * (1.0 - r);
  outColor = vec4(mix(vC.rgb, vec3(1.0), 0.18) * k * vC.a * (0.4 + 0.6 * uGlow), 0.0);
}`,
};

type Film = { geometry: InstancedBufferGeometry; mesh: Mesh; cell: Float32Array };
type Kind = { geometry: InstancedBufferGeometry; mesh: Mesh; seat: Float32Array; hang: Float32Array; color: Float32Array; film?: Film; fine?: boolean };
/** What is given: an ornament, or a snapshot with its picture for as long as it is still to be seen. */
export type Offered = { shape: ShapeId; tint: TintId; picture?: CanvasImageSource | null };

const outward = (seat: number) => SEATS[seat].around;

export class Gifts {
  readonly group = new Group();
  private readonly own: Uniforms;
  private readonly kinds = new Map<ShapeId, Kind>();
  private list: (Gift & { born: number; n: number })[] = [];
  private readonly halo: Points;
  private readonly halos: { at: Float32Array; hang: Float32Array; color: Float32Array; bough: Float32Array };
  private readonly picked = { value: -9 };
  /** How strong each halo is: many of them add up. */
  private readonly halo1 = { value: 0.5 };
  private held: { mesh: Mesh; shape: ShapeId; film?: Film } | null = null;
  /** The pictures inside the snapshots that hang, for whoever may see them, and the one in Hassi's hands. */
  private album: Album | null = null;
  private inHand: Album | null = null;
  private inHands: CanvasImageSource | null = null;
  private readonly seen = new Map<string, { cell: number; since: number }>();
  private readonly shown = { value: 1 };
  private readonly hold = { value: new Vector4(0, 0, 0, 0) };
  private readonly holdTurn = { value: new Vector4() };
  private holding = 0;
  private made = 0;
  private scale = 1;

  constructor(
    private readonly shared: Uniforms,
    private readonly tree: Tree,
    private readonly kiln: Kiln,
  ) {
    this.own = { ...tree.moves, uHold: this.hold, uHoldTurn: this.holdTurn, uPicked: this.picked, uHalo: this.halo1, uTreeLight: { value: 0.3 } };
    this.halos = { at: new Float32Array(MOST * 3), hang: new Float32Array(MOST * 4), color: new Float32Array(MOST * 4), bough: new Float32Array(MOST) };
    const g = shape({ position: [this.halos.at, 3], aHang: [this.halos.hang, 4], aColor: [this.halos.color, 4], aBough: [this.halos.bough, 1] });
    g.setDrawRange(0, 0);
    this.halo = new Points(g, paint({ ...HALO, uniforms: this.own, transparent: true, blending: AdditiveBlending }));
    this.halo.frustumCulled = false;
    this.halo.renderOrder = 81;
    this.group.add(this.halo);
  }

  private material() {
    return paint({ ...PIECE, uniforms: this.own });
  }

  /** The film of a snapshot goes wherever its paper does. */
  private film(paper: InstancedBufferGeometry, album: Album | null, count: number): Film {
    const cell = new Float32Array(count * 3).fill(-1);
    const geometry = copies(window2(), { aCell: [cell, 3] }, paper.instanceCount);
    for (const name of ["aSeat", "aHang", "aColor"]) geometry.setAttribute(name, paper.getAttribute(name));
    const uniforms = { ...this.own, uAlbum: { value: album?.texture ?? null }, uSide: album?.side ?? { value: 1 }, uShown: this.shown };
    const mesh = new Mesh(geometry, paint({ ...film(HUNG), uniforms }));
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return { geometry, mesh, cell };
  }

  private async bake(id: ShapeId, rough = 1) {
    const of = await this.kiln.bake(`gift:${id}`, rough);
    return id === "foto" ? framed(of) : of;
  }

  private async kind(id: ShapeId): Promise<Kind> {
    const there = this.kinds.get(id);
    if (there) return there;
    const of = await this.bake(id, 0.66);
    const again = this.kinds.get(id);
    if (again) return again;
    const seat = new Float32Array(MOST * 4);
    const hang = new Float32Array(MOST * 4);
    const color = new Float32Array(MOST * 4);
    const geometry = copies(of, { aSeat: [seat, 4], aHang: [hang, 4], aColor: [color, 4] }, 0);
    const mesh = new Mesh(geometry, this.material());
    mesh.frustumCulled = false;
    this.group.add(mesh);
    const made: Kind = { geometry, mesh, seat, hang, color, film: id === "foto" ? this.film(geometry, this.album, MOST) : undefined };
    this.kinds.set(id, made);
    return made;
  }

  /** One that is looked at from close by is worth all of its detail. */
  async refine(id: ShapeId) {
    const k = this.kinds.get(id);
    if (!k || k.fine) return;
    k.fine = true;
    const of = await this.bake(id);
    for (const [name, attribute] of Object.entries(of.attributes)) k.geometry.setAttribute(name, attribute);
    k.geometry.setIndex(of.index);
  }

  /** What hangs from the tree. Those that were not there before pop out, one after the other. */
  async set(list: Gift[], instant = false) {
    const mine = ++this.made;
    const was = new Map(this.list.map((g) => [g.id, g]));
    const now = this.shared.uTime.value as number;
    let fresh = 0;
    this.list = list
      .filter((g) => g.seat < SEATS.length)
      .map((g, n) => ({ ...g, n, born: was.get(g.id)?.born ?? (instant ? now - 9 : now + Math.min(1.6, 0.05 * fresh++)) }));
    await Promise.all([...new Set(list.map((g) => g.shape))].map((s) => this.kind(s)));
    if (mine !== this.made) return;
    this.lay();
  }

  private lay() {
    const counts = new Map<ShapeId, number>();
    // The more there are, the smaller each hangs: a full tree is not a heap.
    this.scale = mix(1, 0.7, smooth(24, 100, this.list.length));
    this.halo1.value = mix(0.5, 0.22, smooth(12, 90, this.list.length));
    this.list.forEach((g, i) => {
      const k = this.kinds.get(g.shape);
      const seat = SEATS[g.seat];
      const c = TINTS[g.tint];
      const size = GIFT_SIZE * this.scale * seat.size;
      const phase = Math.abs(Math.sin(g.seat * 12.9898 + 4.1)) % 1;
      const hang = [outward(g.seat), phase, size, g.born];
      if (k) {
        const j = counts.get(g.shape) ?? 0;
        counts.set(g.shape, j + 1);
        k.seat.set([...seat.at, seat.bough], j * 4);
        k.hang.set(hang, j * 4);
        k.color.set([...c, g.n], j * 4);
        const seen = this.seen.get(g.id);
        k.film?.cell.set(seen ? [seen.cell, seen.since, 1] : [-1, 0, 0], j * 3);
      }
      this.halos.at.set(seat.at, i * 3);
      this.halos.hang.set(hang, i * 4);
      this.halos.color.set([...c, g.n], i * 4);
      this.halos.bough[i] = seat.bough;
    });
    for (const [id, k] of this.kinds) {
      k.geometry.instanceCount = counts.get(id) ?? 0;
      k.mesh.visible = k.geometry.instanceCount > 0;
      for (const name of ["aSeat", "aHang", "aColor"]) (k.geometry.getAttribute(name) as InstancedBufferAttribute).needsUpdate = true;
      if (!k.film) continue;
      k.film.geometry.instanceCount = k.geometry.instanceCount;
      k.film.mesh.visible = k.mesh.visible;
      k.film.geometry.getAttribute("aCell").needsUpdate = true;
    }
    const g = this.halo.geometry;
    // Its own copies of the lists: what was handed over was copied.
    (g.getAttribute("position").array as Float32Array).set(this.halos.at);
    (g.getAttribute("aHang").array as Float32Array).set(this.halos.hang);
    (g.getAttribute("aColor").array as Float32Array).set(this.halos.color);
    (g.getAttribute("aBough").array as Float32Array).set(this.halos.bough);
    for (const name of ["position", "aHang", "aColor", "aBough"]) g.getAttribute(name).needsUpdate = true;
    g.setDrawRange(0, this.list.length);
    this.tree.glow(
      this.list.map((x) => {
        const s = SEATS[x.seat];
        return {
          at: [s.at[0], s.at[1] - GIFT_SIZE * 0.5 * s.size, s.at[2]] as [number, number, number],
          color: TINTS[x.tint] as RGB,
          power: mix(1.15, 0.7, smooth(12, 90, this.list.length)),
        };
      }),
    );
  }

  /** The first place that is free. */
  free() {
    const taken = new Set(this.list.map((g) => g.seat));
    for (let i = 0; i < SEATS.length; i++) if (!taken.has(i)) return i;
    return -1;
  }

  /** Where a seat is just now, in the world. */
  spot(seat: number, out: Vector3) {
    const s = SEATS[seat];
    return out.set(s.at[0], s.at[1] + 0.14 + this.tree.dip(s.bough) * (s.at[0] ** 2 + s.at[2] ** 2), s.at[2]);
  }

  /** The picture inside one that hangs comes up, for its owner's eyes. */
  develop(id: string, picture: CanvasImageSource, instant = false) {
    if (this.seen.has(id)) return;
    this.album ??= new Album(1024, 4);
    const film = this.kinds.get("foto")?.film;
    const its = film && (film.mesh.material as RawShaderMaterial).uniforms;
    if (its && !its.uAlbum.value) {
      its.uAlbum.value = this.album.texture;
      its.uSide = this.album.side;
    }
    const now = this.shared.uTime.value as number;
    this.seen.set(id, { cell: this.album.put(id, picture), since: instant ? now - 9 : now });
    this.lay();
  }

  /** Nobody's pictures go out on a postcard. */
  cover(yes: boolean) {
    this.shown.value = yes ? 0 : 1;
  }

  /** What Hassi holds shows its picture, or closes over it. */
  private expose(film: Film, picture: CanvasImageSource | null) {
    const now = this.shared.uTime.value as number;
    if (picture === this.inHands) return;
    if (picture) this.inHand!.put("", picture);
    // What was never there does not go away.
    film.cell.set(picture ? [0, now, 1] : [0, now, -1]);
    film.geometry.getAttribute("aCell").needsUpdate = true;
    this.inHands = picture;
  }

  /** Puts one in Hassi's hands, or takes it away. */
  async offer(what: Offered | null) {
    if (!what) {
      this.holding = 0;
      return;
    }
    const of = await this.bake(what.shape);
    this.holding = 1;
    if (this.held?.shape !== what.shape) {
      if (this.held) this.group.remove(this.held.mesh);
      if (this.held?.film) this.group.remove(this.held.film.mesh);
      const g = copies(of, { aSeat: [[0, 0, 0, -1], 4], aHang: [[0, 0, 1, 0], 4], aColor: [[...TINTS[what.tint], -5], 4] }, 1);
      const mesh = new Mesh(g, this.material());
      mesh.frustumCulled = false;
      mesh.renderOrder = 73;
      this.group.add(mesh);
      this.held = { mesh, shape: what.shape };
      if (what.shape === "foto") {
        this.inHand ??= new Album(512, 1);
        this.inHands = null;
        this.held.film = this.film(g, this.inHand, 1);
        this.held.film.mesh.renderOrder = 74;
      }
      this.hold.value.w = 0;
    } else {
      const c = this.held.mesh.geometry.getAttribute("aColor") as InstancedBufferAttribute;
      (c.array as Float32Array).set(TINTS[what.tint], 0);
      c.needsUpdate = true;
    }
    if (this.held.film) this.expose(this.held.film, what.picture ?? null);
  }

  /** Where what Hassi holds is, and how it leans. */
  carry(at: Vector3, yaw: number, swing: number, dt: number) {
    const v = this.hold.value;
    // It hangs from its loop: the middle of it is what is held.
    const size = this.held ? inHands(this.held.shape) : 0;
    v.w += (this.holding * size - v.w) * (1 - Math.exp(-dt * (this.holding ? 11 : 24)));
    v.x = at.x;
    v.y = at.y + v.w * 0.52;
    v.z = at.z;
    this.holdTurn.value.set(yaw, swing, 0, 0);
    if (this.held) this.held.mesh.visible = v.w > 0.004;
    if (this.held?.film) this.held.film.mesh.visible = v.w > 0.004;
    const now = this.shared.uTime.value as number;
    this.album?.dry(now);
    this.inHand?.dry(now);
  }

  /** Which one a finger is on: the nearest to it, of those that face us. */
  pick(x: number, y: number, camera: PerspectiveCamera, width: number, height: number, within = 34) {
    const p = new Vector3();
    let best: (typeof this.list)[number] | null = null;
    let near = within;
    for (const g of this.list) {
      const s = SEATS[g.seat];
      const facing = s.at[0] * camera.position.x + s.at[2] * camera.position.z;
      if (facing < 0) continue;
      this.spot(g.seat, p);
      p.y -= GIFT_SIZE * s.size * 0.5;
      p.project(camera);
      const d = Math.hypot((p.x * 0.5 + 0.5) * width - x, (-p.y * 0.5 + 0.5) * height - y);
      if (d < near) {
        near = d;
        best = g;
      }
    }
    return best;
  }

  choose(id: string | null) {
    const g = id ? this.list.find((x) => x.id === id) : null;
    this.picked.value = g ? g.n : -9;
    return g ?? null;
  }

  get count() {
    return this.list.length;
  }

  get(id: string) {
    return this.list.find((g) => g.id === id) ?? null;
  }
  at(seat: number) {
    return this.list.find((g) => g.seat === seat) ?? null;
  }

  dispose() {
    for (const k of this.kinds.values()) k.geometry.dispose();
    this.album?.dispose();
    this.inHand?.dispose();
  }
}
