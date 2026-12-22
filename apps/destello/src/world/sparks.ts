import { BufferAttribute, Points, type Vector3 } from "three";
import { paint, shape, type Uniforms } from "./kit";
import type { RGB } from "./palettes";

/*
 * Little things that fly off when something happens: stars, hearts, notes,
 * crumbs of light, and the fireworks of the great night. Each is thrown once
 * and then goes by itself: the script only says from where, and how hard.
 */
const MOST = 720;
export type SparkId = "star" | "heart" | "note" | "dot" | "fire" | "puff";
const KIND: Record<SparkId, number> = { star: 0, heart: 1, note: 2, dot: 3, fire: 4, puff: 5 };

export class Sparks {
  readonly points: Points;
  private readonly at = new Float32Array(MOST * 3);
  private readonly way = new Float32Array(MOST * 4);
  private readonly look = new Float32Array(MOST * 4);
  private readonly tint = new Float32Array(MOST * 3);
  private next = 0;
  private touched: [number, number] | null = null;
  /** When the last of them will have gone out. */
  private until = 0;

  constructor(private readonly shared: Uniforms) {
    this.look.fill(-99);
    this.points = new Points(
      shape({ position: [this.at, 3], aWay: [this.way, 4], aLook: [this.look, 4], aTint: [this.tint, 3] }),
      paint({
        vertex: `
in vec3 position;
in vec4 aWay;
in vec4 aLook;
in vec3 aTint;
uniform float uTime;
uniform float uTall;
uniform float uPixel;
out vec4 vC;
out float vKind;
out float vTurn;
void main() {
  // aWay: where it goes, and how much it falls; aLook: when it left, how long it lasts, how big it is, what it is.
  float t = uTime - aLook.x;
  float k = t / aLook.y;
  vKind = aLook.w;
  if (k < 0.0 || k > 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 1.0;
    vC = vec4(0.0);
    vTurn = 0.0;
    return;
  }
  bool fire = vKind > 3.5 && vKind < 4.5;
  bool puff = vKind > 4.5;
  // The air slows it down.
  float drag = fire ? 1.7 : 2.6;
  vec3 p = position + aWay.xyz * (1.0 - exp(-drag * t)) / drag;
  p.y -= aWay.w * t * t * 0.5;
  p.x += sin(t * 5.0 + aLook.x * 31.0) * 0.03 * t * step(vKind, 3.5);
  vec4 v = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * v;
  float a = smoothstep(0.0, puff ? 0.18 : 0.06, k) * pow(1.0 - k, fire || puff ? 1.3 : 0.8);
  if (fire) a *= 0.75 + 0.25 * sin(uTime * 40.0 + aLook.x * 900.0);
  vC = vec4(aTint, a);
  vTurn = sin(aLook.x * 70.0) * 0.5 + t * (vKind < 0.5 ? 1.4 : 0.2);
  gl_PointSize = clamp(uTall * aLook.z * (fire ? 1.0 : puff ? 0.45 + 1.1 * sqrt(k) : 0.6 + 0.6 * smoothstep(0.0, 0.2, k)) / -v.z, 2.0, 70.0 * uPixel);
}`,
        fragment: `
in vec4 vC;
in float vKind;
in float vTurn;
void main() {
  if (vC.a < 0.01) discard;
  vec2 p = (gl_PointCoord * 2.0 - 1.0) * vec2(1.0, -1.0);
  float c = cos(vTurn);
  float s = sin(vTurn);
  vec3 rgb = vC.rgb;
  float k;
  float solid = 0.0;
  if (vKind < 0.5) {
    p = mat2(c, -s, s, c) * p;
    vec2 q = abs(p);
    // The mark of the place: four long points.
    float d = pow(q.x + 1e-4, 0.55) + pow(q.y + 1e-4, 0.55);
    k = (1.0 - smoothstep(0.72, 1.0, d));
    solid = k * 0.75;
    rgb = mix(rgb, vec3(1.0), (1.0 - smoothstep(0.3, 0.9, d)) * 0.75);
    k += exp(-dot(p, p) * 5.0) * 0.28;
  } else if (vKind < 1.5) {
    p = mat2(cos(vTurn * 0.3), -sin(vTurn * 0.3), sin(vTurn * 0.3), cos(vTurn * 0.3)) * p * 1.35;
    p.y += 0.18;
    float a = atan(p.x, p.y) / 3.1415927;
    float h = abs(a);
    float r = (13.0 * h - 22.0 * h * h + 10.0 * h * h * h) / (6.0 - 5.0 * h);
    k = (1.0 - smoothstep(-0.06, 0.06, length(p) - r));
    solid = k;
    rgb = mix(rgb, vec3(1.0), (1.0 - smoothstep(0.0, 0.5, length(p - vec2(-0.3, 0.42)))) * 0.6);
  } else if (vKind < 2.5) {
    p = mat2(cos(vTurn * 0.3), -sin(vTurn * 0.3), sin(vTurn * 0.3), cos(vTurn * 0.3)) * p * 1.2;
    float head = length((p - vec2(-0.2, -0.55)) * vec2(0.85, 1.15)) - 0.27;
    float stem = max(abs(p.x - 0.03) - 0.055, abs(p.y - 0.08) - 0.62);
    vec2 f = p - vec2(0.03, 0.68);
    float flag = max(abs(f.y + f.x * 0.75) - 0.11, max(-f.x, f.x - 0.42));
    k = (1.0 - smoothstep(-0.05, 0.05, min(head, min(stem, flag))));
    solid = k;
  } else if (vKind > 4.5) {
    // Steam does not shine: it is a small cloud, lit from above.
    k = pow(1.0 - smoothstep(0.0, 1.0, dot(p, p)), 1.4) * 0.72;
    solid = k;
    rgb *= mix(0.84, 1.05, p.y * 0.5 + 0.5);
  } else {
    float r = dot(p, p);
    k = exp(-r * 4.5) * (1.0 - smoothstep(0.7, 1.0, r));
    rgb = mix(rgb, vec3(1.0), exp(-r * 14.0) * 0.8);
  }
  outColor = vec4(rgb * k * vC.a, solid * vC.a);
}`,
        uniforms: shared,
        transparent: true,
        over: true,
        depthWrite: false,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 88;
    this.points.visible = false;
  }

  /** One of them, thrown. */
  throw(
    kind: SparkId,
    from: Vector3 | [number, number, number],
    way: [number, number, number],
    o: { life?: number; size?: number; fall?: number; color: RGB; wait?: number },
  ) {
    const i = this.next;
    this.next = (this.next + 1) % MOST;
    const f = Array.isArray(from) ? from : [from.x, from.y, from.z];
    const now = (this.shared.uTime.value as number) + (o.wait ?? 0);
    const life = o.life ?? 1.2;
    const g = this.points.geometry;
    (g.getAttribute("position").array as Float32Array).set(f, i * 3);
    (g.getAttribute("aWay").array as Float32Array).set([...way, o.fall ?? 0], i * 4);
    (g.getAttribute("aLook").array as Float32Array).set([now, life, o.size ?? 0.12, KIND[kind]], i * 4);
    (g.getAttribute("aTint").array as Float32Array).set(o.color, i * 3);
    this.touched = this.touched ? [Math.min(this.touched[0], i), Math.max(this.touched[1], i)] : [i, i];
    this.until = Math.max(this.until, now + life);
  }

  /** A handful, every way. */
  burst(kind: SparkId, from: Vector3, n: number, colors: RGB[], o: { force?: number; up?: number; size?: number; life?: number; fall?: number } = {}) {
    const force = o.force ?? 1;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = Math.asin(Math.random() * 1.6 - 0.6);
      const v = force * (0.55 + Math.random() * 0.75);
      this.throw(kind, from, [Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v + (o.up ?? 0.5), Math.sin(a) * Math.cos(e) * v], {
        color: colors[(Math.random() * colors.length) | 0],
        size: (o.size ?? 0.12) * (0.6 + Math.random() * 0.8),
        life: (o.life ?? 1.2) * (0.7 + Math.random() * 0.6),
        fall: o.fall ?? 0.5,
        wait: Math.random() * 0.08,
      });
    }
  }

  /** A rocket's flower, far away over the peaks. */
  firework(at: Vector3, color: RGB, second: RGB, big = 5) {
    const n = 90;
    for (let i = 0; i < n; i++) {
      // Spread evenly over a ball.
      const y = 1 - (2 * (i + 0.5)) / n;
      const a = i * 2.39996;
      const r = Math.sqrt(1 - y * y);
      const v = big * (i % 3 === 0 ? 0.6 : 1) * (0.94 + Math.random() * 0.12);
      this.throw("fire", at, [Math.cos(a) * r * v, y * v, Math.sin(a) * r * v], {
        color: i % 3 === 0 ? second : color,
        size: 0.55 + Math.random() * 0.25,
        life: 1.9 + Math.random() * 0.8,
        fall: 0.9,
      });
    }
  }

  /** Some of them held in the air for a photo. What it gives back takes them away. */
  still(kind: SparkId, list: { at: [number, number, number]; size: number; color: RGB }[]) {
    const from = this.next;
    const { until } = this;
    for (const s of list) this.throw(kind, s.at, [0, 0, 0], { life: 14, size: s.size, color: s.color, wait: -1 });
    this.step();
    return () => {
      const look = this.points.geometry.getAttribute("aLook").array as Float32Array;
      list.forEach((_, i) => (look[((from + i) % MOST) * 4] = -99));
      this.touched = [0, MOST - 1];
      this.until = until;
      this.step();
    };
  }

  /** Whether any is still in the air. */
  get alive() {
    return (this.shared.uTime.value as number) < this.until;
  }

  step() {
    this.points.visible = this.alive;
    if (!this.touched) return;
    // Told whole: it is seldom, and small.
    for (const name of ["position", "aWay", "aLook", "aTint"]) (this.points.geometry.getAttribute(name) as BufferAttribute).needsUpdate = true;
    this.touched = null;
  }
}
