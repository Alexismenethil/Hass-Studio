import { AdditiveBlending, DoubleSide, Group, Mesh, PlaneGeometry, Points, type Texture } from "three";
import { AIR, NOISE, PRISM } from "./glsl";
import { copies, paint, seeded, shape, type Uniforms } from "./kit";
import { ground } from "./land";

/*
 * What moves in the air: the pearl that is the moon here, mist over the ice,
 * paper lanterns going up from the village, a shooting star now and then, and
 * the snow. None of it is worked out on the script's side: each thing knows
 * where it is from the time alone.
 */

/** The moon is the studio's own pearl. */
function moon(shared: Uniforms) {
  const m = new Mesh(
    new PlaneGeometry(1, 1),
    paint({
      vertex: `
in vec3 position;
uniform vec3 uEye;
uniform vec3 uMoonAt;
uniform float uMoonBig;
out vec2 vUv;
void main() {
  vUv = position.xy * 2.0;
  vec4 c = viewMatrix * vec4(uEye + uMoonAt * 90.0, 1.0);
  c.xy += position.xy * uMoonBig;
  gl_Position = (projectionMatrix * c).xyww;
}`,
      fragment: `
in vec2 vUv;
uniform float uTime;
uniform float uMoon;
${AIR}
${PRISM}
${NOISE}
void main() {
  // The disc takes a fifth of the picture; the rest is its halo.
  vec2 p = vUv * 5.0;
  float r = length(p);
  float edge = fwidth(r);
  float disc = 1.0 - smoothstep(1.0 - edge, 1.0 + edge, r);
  float z = sqrt(max(1.0 - r * r, 0.0));
  vec3 n = vec3(p, z);
  float rim = 1.0 - z;
  float bands = noise(p * 1.4 + vec2(uTime * 0.02, 3.0)) * 0.5 + noise(p * 3.1 - 4.0) * 0.18;
  vec3 pearl = mix(vec3(1.0, 0.985, 0.97), prism(bands * 0.9 + rim * 0.55 + n.x * 0.22 + 0.62), 0.2 + 0.42 * rim);
  float lit = clamp(dot(n, normalize(vec3(-0.55, 0.5, 0.65))) * 0.62 + 0.5, 0.0, 1.0);
  pearl *= mix(vec3(0.78, 0.74, 0.96), vec3(1.0), lit);
  float shine = exp(-dot(p - vec2(-0.36, 0.42), p - vec2(-0.36, 0.42)) * 11.0);
  pearl += shine * 0.4;
  float halo = exp(-max(r - 1.0, 0.0) * 1.15) * 0.34 + exp(-pow((r - 2.5) * 2.4, 2.0)) * 0.05;
  halo *= 1.0 - smoothstep(3.6, 5.0, r);
  vec3 h = mix(vec3(1.0, 0.95, 0.98), prism(r * 0.16 + 0.55), 0.3);
  outColor = vec4((pearl * disc + h * halo * (1.0 - disc)) * uMoon, disc * uMoon);
}`,
      uniforms: shared,
      transparent: true,
      over: true,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 52;
  return m;
}

/** Long banks of mist that cross the lake close to the far shore. */
function mist(shared: Uniforms, frost: Texture) {
  const r = seeded(31);
  const at: number[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r();
    const far = 10.6 + r() * 2.4;
    at.push(Math.sin(a) * far, 0.18 + r() * 0.3, -Math.cos(a) * far, r());
  }
  const m = new Mesh(
    copies(new PlaneGeometry(1, 1), { aAt: [at, 4] }, at.length / 4),
    paint({
      vertex: `
in vec3 position;
in vec4 aAt;
uniform vec3 uEye;
uniform float uTime;
out vec2 vUv;
out float vOwn;
void main() {
  vUv = position.xy + 0.5;
  vOwn = aAt.w;
  float a = uTime * 0.006 * (0.6 + aAt.w);
  vec3 at = aAt.xyz;
  at.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * at.xz;
  vec3 to = normalize(vec3(uEye.x - at.x, 0.0, uEye.z - at.z));
  vec3 side = vec3(to.z, 0.0, -to.x);
  gl_Position = projectionMatrix * viewMatrix * vec4(at + side * position.x * 15.0 + vec3(0.0, position.y * 1.5, 0.0), 1.0);
}`,
      fragment: `
in vec2 vUv;
in float vOwn;
uniform sampler2D uFrost;
uniform float uTime;
uniform float uMistiness;
${AIR}
void main() {
  float a = texture(uFrost, vec2(vUv.x * 0.7 + vOwn * 3.0 + uTime * 0.004, vUv.y * 0.11 + vOwn)).r;
  float b = texture(uFrost, vec2(vUv.x * 1.9 - uTime * 0.006, vUv.y * 0.23 + vOwn * 5.0)).a;
  float k = smoothstep(0.34, 0.78, a * 0.72 + b * 0.36);
  vec2 q = vUv * 2.0 - 1.0;
  k *= (1.0 - q.x * q.x) * (1.0 - smoothstep(0.1, 1.0, abs(q.y)));
  outColor = vec4(mix(uHorizon, uLow, 0.35), k * 0.6 * uMistiness);
}`,
      uniforms: { ...shared, uFrost: { value: frost } },
      side: DoubleSide,
      transparent: true,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 64;
  return m;
}

/** A paper lantern: a bag narrower at its mouth, with the flame low inside. */
const PAPER = `
in float vA;
in float vTilt;
uniform float uTime;
uniform float uGlow;
void main() {
  if (vA < 0.01) discard;
  vec2 p = (gl_PointCoord * 2.0 - 1.0) * vec2(1.0, -1.0);
  p = mat2(cos(vTilt), -sin(vTilt), sin(vTilt), cos(vTilt)) * p * 3.1;
  float w = mix(0.4, 0.62, smoothstep(-0.72, 0.5, p.y)) * sqrt(clamp(1.0 - pow(max(p.y - 0.1, 0.0) / 0.68, 3.0), 0.0, 1.0));
  float d = max(abs(p.x) - w, max(-p.y - 0.72, p.y - 0.78));
  float body = 1.0 - smoothstep(-0.06, 0.05, d);
  float flame = exp(-(p.x * p.x * 3.2 + (p.y + 0.42) * (p.y + 0.42) * 2.4));
  vec3 paper = mix(vec3(1.0, 0.42, 0.28), vec3(1.0, 0.86, 0.5), flame);
  float r = length(p);
  float halo = exp(-r * 1.75) * 0.42 * (1.0 - smoothstep(2.0, 3.1, r));
  vec3 c = paper * body * 0.98 + vec3(1.0, 0.56, 0.26) * halo * uGlow;
  outColor = vec4(c * vA, body * vA * 0.95);
}`;

/** The wishes: a lantern let go from the tree each time a gift is opened. */
export class Wishes {
  readonly points: Points;
  private readonly from = new Float32Array(12 * 4);
  private next = 0;

  constructor(private readonly shared: Uniforms) {
    this.from.fill(-99);
    this.points = new Points(
      shape({ position: [new Float32Array(12 * 3), 3], aFrom: [this.from, 4] }),
      paint({
        vertex: `
in vec3 position;
in vec4 aFrom;
uniform float uTime;
uniform float uTall;
uniform float uPixel;
out float vA;
out float vTilt;
void main() {
  float t = uTime - aFrom.w;
  float k = t / 22.0;
  vec3 p = aFrom.xyz + position;
  // It wakes, hangs in the air a moment, and goes up over the lake.
  float go = max(t - 0.7, 0.0);
  p.y += 0.34 * go + 0.02 * go * go;
  p.x += sin(t * 0.7 + aFrom.w) * 0.24 * smoothstep(0.0, 3.0, t) + go * 0.07;
  p.z -= go * go * 0.016;
  vec4 v = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * v;
  vA = k < 0.0 || k > 1.0 ? 0.0 : smoothstep(0.0, 0.03, k) * (1.0 - smoothstep(0.75, 1.0, k));
  vTilt = sin(uTime * 1.1 + aFrom.w * 3.0) * 0.14;
  gl_PointSize = vA > 0.0 ? clamp(uTall * 0.92 * smoothstep(0.0, 0.7, t) / -v.z, 4.0, 190.0 * uPixel) : 1.0;
}`,
        fragment: PAPER,
        uniforms: shared,
        transparent: true,
        over: true,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 86;
  }

  release(x: number, y: number, z: number) {
    const a = this.points.geometry.getAttribute("aFrom");
    a.setXYZW(this.next, x, y, z, this.shared.uTime.value as number);
    a.needsUpdate = true;
    this.next = (this.next + 1) % 12;
  }
}

/** Paper lanterns, let go one after the other from the village and from round the lake. */
function lanterns(shared: Uniforms) {
  const r = seeded(63);
  const at: number[] = [];
  const own: number[] = [];
  for (let i = 0; i < 46; i++) {
    const near = i % 3 === 0;
    const az = near ? 0.47 + (r() - 0.5) * 0.5 : (r() - 0.5) * Math.PI * 2;
    const far = near ? 15 + r() * 5 : 12 + r() * 16;
    at.push(Math.sin(az) * far, 0, -Math.cos(az) * far);
    own.push(r(), r(), r());
  }
  const g = shape({ position: [at, 3], aOwn: [own, 3] });
  const VERTEX = `
in vec3 position;
in vec3 aOwn;
uniform float uTime;
uniform float uTall;
uniform float uFlip;
uniform float uLanterns;
out float vA;
out float vTilt;
void main() {
  float life = fract(uTime * (0.0075 + 0.004 * aOwn.y) + aOwn.x);
  vec3 p = position;
  p.y = 0.5 + life * 13.0;
  p.x += sin(uTime * 0.13 + aOwn.z * 20.0) * 0.7 + life * 2.6;
  p.z += cos(uTime * 0.11 + aOwn.z * 14.0) * 0.6;
  vTilt = sin(uTime * 0.8 + aOwn.z * 30.0) * 0.16;
  p.y *= uFlip;
  vec4 v = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * v;
  vA = smoothstep(0.0, 0.06, life) * (1.0 - smoothstep(0.72, 1.0, life)) * step(aOwn.y, uLanterns) * (uFlip < 0.0 ? 0.5 : 1.0);
  gl_PointSize = max(uTall * 0.92 / -v.z, 4.0);
}`;
  const lay = (flip: number, order: number) => {
    const m = new Points(g, paint({ vertex: VERTEX, fragment: PAPER, uniforms: { ...shared, uFlip: { value: flip } }, transparent: true, over: true }));
    m.frustumCulled = false;
    m.renderOrder = order;
    return m;
  };
  return [lay(1, 65), lay(-1, 56)];
}

/** In a photo no flake falls over a face: each is a disc on the picture, its middle, its size, and how wide the picture is for its height. */
const FACES = `
uniform vec4 uFaces[4];
float clear(vec4 at) {
  vec2 q = at.xy / at.w;
  float k = 1.0;
  for (int i = 0; i < 4; i++) {
    if (uFaces[i].z <= 0.0) break;
    vec2 e = (q - uFaces[i].xy) * vec2(uFaces[i].w, 1.0);
    k *= smoothstep(1.0, 1.4, length(e) / uFaces[i].z);
  }
  return k;
}`;

/** Snow: a box of flakes that goes wherever the camera goes. */
function snow(shared: Uniforms, count: number) {
  const r = seeded(5);
  const at: number[] = [];
  const own: number[] = [];
  for (let i = 0; i < count; i++) {
    at.push(r(), r(), r());
    own.push(r(), r());
  }
  const m = new Points(
    shape({ position: [at, 3], aOwn: [own, 2] }),
    paint({
      vertex: `
in vec3 position;
in vec2 aOwn;
uniform float uTime;
uniform float uTall;
uniform float uPixel;
uniform float uSnowing;
uniform vec3 uFall;
uniform vec3 uEye;
out float vA;
out float vSoft;
${FACES}
void main() {
  vec3 box = vec3(9.0, 6.4, 9.0);
  vec3 p = position * box;
  p.y -= uFall.y * (0.55 + aOwn.x * 0.75);
  p.x += uFall.x * (0.6 + aOwn.y) + sin(uTime * (0.35 + aOwn.x * 0.5) + aOwn.y * 40.0) * 0.32;
  p.z += uFall.z * (0.6 + aOwn.x) + cos(uTime * (0.3 + aOwn.y * 0.5) + aOwn.x * 40.0) * 0.3;
  vec3 mid = vec3(uEye.x * 0.42, 2.6, uEye.z * 0.42);
  p = mod(p - mid + box * 0.5, box) - box * 0.5 + mid;
  vec4 v = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * v;
  float d = -v.z;
  float big = mix(0.016, 0.052, aOwn.x * aOwn.x);
  // Those right before the lens are large, soft and out of focus.
  float near = (1.0 - smoothstep(1.2, 4.6, d));
  float s = uTall * big / max(d, 0.4) * (1.0 + near * 2.4);
  gl_PointSize = clamp(s, 1.4 * uPixel, 30.0 * uPixel);
  vSoft = near;
  float shown = step(aOwn.y, uSnowing);
  vA = shown * mix(0.92, 0.3, near) * smoothstep(0.5, 1.3, d) * smoothstep(0.0, 0.5, p.y + 0.1) * (1.0 - smoothstep(10.0, 15.0, d)) * clear(gl_Position);
}`,
      fragment: `
in float vA;
in float vSoft;
uniform vec3 uFlake;
void main() {
  if (vA < 0.01) discard;
  float r = length(gl_PointCoord * 2.0 - 1.0);
  float k = 1.0 - smoothstep(mix(0.25, 0.72, vSoft), 1.0, r);
  outColor = vec4(uFlake, k * vA);
}`,
      uniforms: shared,
      transparent: true,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 90;
  return m;
}

/**
 * What a shake lifts: snow all round the tree, that turns about it, rises, and
 * comes down again. It is there only while the globe has not settled.
 */
function whirl(shared: Uniforms, count: number) {
  const r = seeded(9);
  const at: number[] = [];
  const own: number[] = [];
  for (let i = 0; i < count; i++) {
    at.push(r() * Math.PI * 2, r(), 0.55 + Math.sqrt(r()) * 3.1);
    own.push(r(), r());
  }
  const m = new Points(
    shape({ position: [at, 3], aOwn: [own, 2] }),
    paint({
      vertex: `
in vec3 position;
in vec2 aOwn;
uniform float uTime;
uniform float uTall;
uniform float uPixel;
uniform float uFlurry;
uniform float uStir;
uniform vec3 uFall;
out float vA;
out float vSoft;
${FACES}
void main() {
  // position: round the tree, up it, and how far out.
  float far = position.z * (1.0 + 0.12 * sin(uTime * 1.3 + aOwn.x * 40.0));
  float a = position.x + uFlurry * (1.5 + aOwn.y * 1.3) / (0.55 + far * 0.62);
  float y = mod(position.y * 5.4 - uFall.y * (0.7 + aOwn.x * 0.9), 5.4);
  vec3 p = vec3(sin(a) * far, y + 0.12 * sin(uTime * 2.1 + aOwn.y * 60.0), cos(a) * far);
  vec4 v = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * v;
  float d = -v.z;
  float near = 1.0 - smoothstep(1.2, 4.6, d);
  gl_PointSize = clamp(uTall * mix(0.024, 0.078, aOwn.x * aOwn.x) / max(d, 0.4) * (1.0 + near * 1.6), 1.6 * uPixel, 30.0 * uPixel);
  vSoft = near;
  // They settle one by one.
  vA = smoothstep(0.0, 0.16, uStir - aOwn.y * 0.5) * mix(0.95, 0.3, near) * smoothstep(0.0, 0.35, y) * (1.0 - smoothstep(4.4, 5.4, y)) * smoothstep(0.5, 1.3, d) * clear(gl_Position);
}`,
      fragment: `
in float vA;
in float vSoft;
uniform vec3 uFlake;
void main() {
  if (vA < 0.01) discard;
  float r = length(gl_PointCoord * 2.0 - 1.0);
  outColor = vec4(uFlake, (1.0 - smoothstep(mix(0.25, 0.72, vSoft), 1.0, r)) * vA);
}`,
      uniforms: shared,
      transparent: true,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 91;
  m.visible = false;
  return m;
}

/** Fireflies: they wander round the tree, each at its own pace, and wink. */
function flies(shared: Uniforms, on: { value: number }) {
  const r = seeded(77);
  const at: number[] = [];
  const own: number[] = [];
  for (let i = 0; i < 64; i++) {
    const a = r() * Math.PI * 2;
    const far = 1.1 + r() * 2.6;
    at.push(Math.sin(a) * far, 0.35 + r() * 3.1, Math.cos(a) * far);
    own.push(r(), r());
  }
  const m = new Points(
    shape({ position: [at, 3], aOwn: [own, 2] }),
    paint({
      vertex: `
in vec3 position;
in vec2 aOwn;
uniform float uTime;
uniform float uTall;
uniform float uPixel;
uniform float uFlies;
uniform float uBeat;
out float vA;
out float vHue;
void main() {
  float t = uTime * (0.22 + aOwn.x * 0.2);
  float a = t * 0.35 * (aOwn.y > 0.5 ? 1.0 : -1.0);
  vec3 p = position;
  p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
  p += vec3(sin(t * 2.3 + aOwn.x * 50.0), sin(t * 1.7 + aOwn.y * 50.0), cos(t * 2.0 + aOwn.x * 30.0)) * 0.34;
  p.y = max(p.y, 0.3);
  vec4 v = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * v;
  float wink = smoothstep(-0.25, 0.7, sin(uTime * (0.9 + aOwn.y) + aOwn.x * 60.0));
  vA = uFlies * wink * (0.85 + 0.4 * uBeat);
  vHue = aOwn.y;
  gl_PointSize = clamp(uTall * 0.15 / -v.z, 3.0, 40.0 * uPixel);
}`,
      fragment: `
in float vA;
in float vHue;
void main() {
  if (vA < 0.01) discard;
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot(p, p);
  float k = exp(-r * 9.0) * 0.7 + exp(-r * 60.0) * 1.3;
  k *= 1.0 - smoothstep(0.6, 1.0, r);
  outColor = vec4(mix(vec3(1.0, 0.86, 0.42), vec3(0.72, 1.0, 0.56), vHue) * k * vA, 0.0);
}`,
      uniforms: { ...shared, uFlies: on },
      transparent: true,
      blending: AdditiveBlending,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 87;
  m.visible = false;
  return m;
}

/** Grains of ice on the mound that catch the light as one goes past them. */
function glints(shared: Uniforms) {
  const r = seeded(17);
  const at: number[] = [];
  const own: number[] = [];
  for (let i = 0; i < 260; i++) {
    const a = r() * Math.PI * 2;
    const far = 0.5 + Math.sqrt(r()) * 2.05;
    const x = Math.sin(a) * far;
    const z = Math.cos(a) * far;
    at.push(x, ground(x, z) + 0.012, z);
    own.push(r(), r());
  }
  const m = new Points(
    shape({ position: [at, 3], aOwn: [own, 2] }),
    paint({
      vertex: `
in vec3 position;
in vec2 aOwn;
uniform float uTime;
uniform float uTall;
uniform float uPixel;
uniform vec3 uEye;
out float vA;
void main() {
  vec4 v = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * v;
  vec3 to = normalize(uEye - position);
  float turn = sin(aOwn.x * 90.0 + dot(to, vec3(53.0, 31.0, 47.0)) + uTime * (0.35 + aOwn.y * 0.7));
  vA = smoothstep(0.72, 1.0, turn);
  gl_PointSize = clamp(uTall * (0.045 + 0.07 * aOwn.y * aOwn.y) / -v.z, 2.0 * uPixel, 12.0 * uPixel) * (0.6 + 0.4 * vA);
}`,
      fragment: `
in float vA;
void main() {
  if (vA < 0.01) discard;
  vec2 p = abs(gl_PointCoord * 2.0 - 1.0);
  float k = exp(-p.x * 9.0) * exp(-p.y * 2.6) + exp(-p.y * 9.0) * exp(-p.x * 2.6) + exp(-dot(p, p) * 20.0);
  k *= 1.0 - smoothstep(0.7, 1.0, length(p));
  outColor = vec4(vec3(1.0, 0.97, 0.98) * k * vA * 0.9, 0.0);
}`,
      uniforms: shared,
      transparent: true,
      blending: AdditiveBlending,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 66;
  return m;
}

/** A shooting star, every so often, in a place of its own each time. */
function shooting(shared: Uniforms) {
  const m = new Mesh(
    new PlaneGeometry(1, 1),
    paint({
      vertex: `
in vec3 position;
uniform vec3 uEye;
uniform float uTime;
uniform float uStars;
out vec2 vUv;
out float vA;
void main() {
  float each = 9.0;
  float n = floor(uTime / each);
  float t = fract(uTime / each) * each / 1.25;
  float a = fract(sin(n * 91.7) * 4371.3);
  float b = fract(sin(n * 37.1) * 9137.7);
  vUv = position.xy + 0.5;
  vA = t < 1.0 ? sin(3.1416 * t) * uStars * step(0.25, b) : 0.0;
  float az = (a - 0.5) * 1.1 + atan(-uEye.x, uEye.z);
  float high = 0.34 + b * 0.22;
  vec3 dir = vec3(sin(az) * cos(high), sin(high), -cos(az) * cos(high));
  vec3 side = normalize(vec3(-dir.z, 0.0, dir.x));
  vec3 way = normalize(side * (a > 0.5 ? 1.0 : -1.0) - vec3(0.0, 0.42 + b * 0.3, 0.0));
  vec3 wide = normalize(cross(way, dir));
  vec3 p = uEye + dir * 80.0 + way * ((t - 0.5) * 26.0 + position.x * 13.0) + wide * position.y * 0.9;
  vec4 c = projectionMatrix * viewMatrix * vec4(p, 1.0);
  gl_Position = vA > 0.0 ? c.xyww : vec4(2.0, 2.0, 2.0, 1.0);
}`,
      fragment: `
in vec2 vUv;
in float vA;
void main() {
  float y = abs(vUv.y * 2.0 - 1.0);
  float tail = pow(vUv.x, 3.0) * exp(-y * y * 26.0 / (0.12 + vUv.x));
  float head = exp(-(pow((vUv.x - 0.97) * 26.0, 2.0) + y * y * 9.0));
  outColor = vec4(mix(vec3(0.8, 0.76, 1.0), vec3(1.0), vUv.x) * (tail + head) * vA, 0.0);
}`,
      uniforms: shared,
      side: DoubleSide,
      transparent: true,
      blending: AdditiveBlending,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 53;
  return m;
}

export class Air {
  readonly group = new Group();
  private readonly below: Points;
  private readonly glow = { value: 0 };
  private readonly swarm: Points;
  private readonly flakes: Points;
  private readonly whirl: Points;
  private readonly most: number;

  constructor(shared: Uniforms, frost: Texture, flakes: number) {
    const [up, down] = lanterns(shared);
    this.below = down;
    this.swarm = flies(shared, this.glow);
    this.flakes = snow(shared, flakes);
    this.whirl = whirl(shared, flakes);
    this.most = flakes;
    this.group.add(moon(shared), shooting(shared), up, down, mist(shared, frost), glints(shared), this.flakes, this.whirl, this.swarm);
  }

  /** How many fireflies are about, 0 to 1. */
  flies(on: number) {
    this.glow.value = on;
    this.swarm.visible = on > 0.01;
  }

  /** How much the globe is stirred: once it has settled there is nothing to draw. */
  stirred(k: number) {
    this.whirl.visible = k > 0.01;
  }

  /** How many flakes there can be at most. */
  thin(k: number) {
    this.flakes.geometry.setDrawRange(0, Math.round(this.most * k));
    this.whirl.geometry.setDrawRange(0, Math.round(this.most * k));
  }

  mirrors(on: boolean) {
    this.below.visible = on;
  }
}
