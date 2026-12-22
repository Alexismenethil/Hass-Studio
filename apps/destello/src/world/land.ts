import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  RepeatWrapping,
  Scene,
  Sphere,
  Vector3,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { AIR, NOISE } from "./glsl";
import { clamp, cover, mix, paint, shape, smooth, type Uniforms } from "./kit";

/*
 * The place: a frozen lake high in the Andes, snow peaks all round it with the
 * last light on them, a few firs along the shore, and in the middle the little
 * mound of snow the tree grows on. What stands behind the ice is drawn twice,
 * the second time upside down and under it: that is its reflection.
 */

/** Value noise on the script's side, for shaping the ground once. */
function field(seed: number) {
  const h = (x: number, y: number) => {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed * 1274126177;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  return (x: number, y: number) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const f = x - i;
    const g = y - j;
    const u = f * f * (3 - 2 * f);
    const v = g * g * (3 - 2 * g);
    return mix(mix(h(i, j), h(i + 1, j), u), mix(h(i, j + 1), h(i + 1, j + 1), u), v);
  };
}

const ridges = (n: ReturnType<typeof field>) => (x: number, y: number) => {
  const v = 1 - Math.abs(2 * n(x, y) - 1);
  return v * v;
};

const PARTS = 8;

/** A ring of land: rows going away from the lake, all the way round. In parts, so that only those in the picture are drawn. */
function ring(o: { rows: number; cols: number; at: (az: number, v: number) => [far: number, y: number] }) {
  const position: number[] = [];
  const parts: number[][] = Array.from({ length: PARTS }, () => []);
  for (let j = 0; j <= o.rows; j++) {
    for (let i = 0; i < o.cols; i++) {
      // Every other row is shifted half a step: the facets turn into scales, not squares.
      const az = ((i + (j % 2) * 0.5) / o.cols) * Math.PI * 2;
      const [far, y] = o.at(az, j / o.rows);
      position.push(Math.sin(az) * far, y, -Math.cos(az) * far);
    }
  }
  for (let j = 0; j < o.rows; j++)
    for (let i = 0; i < o.cols; i++) {
      const a = j * o.cols + i;
      const b = j * o.cols + ((i + 1) % o.cols);
      const c = a + o.cols;
      const d = b + o.cols;
      const to = parts[Math.floor((i / o.cols) * PARTS)];
      if (j % 2) to.push(a, b, d, a, d, c);
      else to.push(a, b, c, b, d, c);
    }
  const whole = shape({ position: [position, 3] }, parts.flat());
  whole.computeVertexNormals();
  return parts.map((index) => {
    const g = new BufferGeometry();
    g.setAttribute("position", whole.getAttribute("position"));
    g.setAttribute("normal", whole.getAttribute("normal"));
    g.setIndex(new BufferAttribute(Uint16Array.from(index), 1));
    // Its middle is on the water: the same ball holds it and its reflection.
    const mid = new Vector3();
    for (const k of index) mid.add(new Vector3(position[k * 3], 0, position[k * 3 + 2]));
    mid.divideScalar(index.length);
    let far = 0;
    for (const k of index) far = Math.max(far, Math.hypot(position[k * 3] - mid.x, position[k * 3 + 1], position[k * 3 + 2] - mid.z));
    g.boundingSphere = new Sphere(mid, far + 0.5);
    return g;
  });
}

/** Snow peaks: lower behind the tree, where the camera rests, and higher to its sides. */
function peaks(o: { near: number; far: number; rows: number; cols: number; high: number; seed: number; rough: number; low: number }) {
  const n = field(o.seed);
  const ridge = ridges(n);
  return ring({
    rows: o.rows,
    cols: o.cols,
    at: (az, v) => {
      const cx = Math.sin(az) * 5 + 40;
      const cz = Math.cos(az) * 5 + 40;
      const crest = 0.34 + 0.42 * ridge(cx * 0.62, cz * 0.62) + 0.3 * ridge(cx * 1.5 + 9, cz * 1.5) + 0.12 * n(cx * 5, cz * 5);
      const ahead = Math.abs(((az + Math.PI) % (Math.PI * 2)) - Math.PI);
      const frame = o.low + (1.16 - o.low) * smooth(0.06, 0.42, ahead) - 0.18 * smooth(0.9, 1.6, ahead);
      const up = v < 0.72 ? Math.pow(v / 0.72, 1.22) : 1 - (v - 0.72) * 0.9;
      const body = Math.sin(Math.PI * clamp(v / 0.86));
      const gullies =
        (ridge(cx * 3.1, cz * 3.1 + v * 1.9) - 0.42) * 0.3 * body +
        (ridge(cx * 7.7 + v * 1.3, cz * 7.7 - v * 1.1) - 0.45) * 0.15 * body +
        (ridge(cx * 17, cz * 17 + v * 4) - 0.45) * 0.055 * Math.min(1, v * 2.4) +
        (n(cx * 26 + v * 11, cz * 26) - 0.5) * 0.03;
      const y = Math.max(0, crest * frame * up + gullies * o.rough) * o.high;
      const far = mix(o.near, o.far, v) + (n(cx * 4, cz * 4 + v * 5) - 0.5) * 2.2;
      return [far, v === 0 ? -0.05 : y];
    },
  });
}

/** Where the ice ends, in each direction. The shader knows the same line. */
export const shoreAt = (az: number) => 13.4 + 1.5 * Math.sin(az * 3 + 0.9) + Math.sin(az * 5 + 2.4) + 0.4 * Math.sin(az * 11);
export const SHORE = `
float shoreAt(float az) { return 13.4 + 1.5 * sin(az * 3.0 + 0.9) + sin(az * 5.0 + 2.4) + 0.4 * sin(az * 11.0); }`;

const hill = field(5);
const HILLS = 34;
/** How high the snow lies beyond the shore: a bank first, and then the hills. */
export function banks(az: number, far: number) {
  const t = far - shoreAt(az);
  if (t <= 0) return 0;
  const cx = Math.sin(az) * 6 + 40;
  const cz = Math.cos(az) * 6 + 40;
  const roll = hill(cx * 1.1, cz * 1.1 + far * 0.07);
  const small = hill(cx * 3.7 + far * 0.21, cz * 3.7 - far * 0.24);
  return (
    0.3 * smooth(0, 1.5, t) * (0.6 + 0.8 * small) + 2.9 * Math.pow(smooth(2.4, 20, t), 1.15) * (0.32 + 0.9 * roll) + 0.42 * smooth(2, 7, t) * (small - 0.35)
  );
}

const ROCK = {
  vertex: `
in vec3 position;
in vec3 normal;
uniform float uFlip;
out vec3 vAt;
out vec3 vN;
void main() {
  vec3 p = position;
  vAt = p;
  vN = normal;
  // Its image never comes up through the ice.
  p.y = uFlip < 0.0 ? min(-p.y, -0.002) : p.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
  fragment: `
in vec3 vAt;
in vec3 vN;
uniform float uHaze;
uniform float uFlip;
uniform float uTop;
uniform float uScale;
uniform float uRough;
uniform float uMist;
uniform sampler2D uRelief;
${AIR}
void main() {
  float az = atan(vAt.x, -vAt.z) * 0.15915494;
  // No seam behind the camera: the picture goes round a whole number of times.
  vec2 q = vec2(az * uScale, vAt.y / uTop * uScale * 0.075);
  vec4 a = texture(uRelief, q);
  vec4 b = texture(uRelief, q * 4.0 + 0.37);
  vec2 g = ((a.rg - 0.5) * vec2(1.9, 0.9) + (b.rg - 0.5) * vec2(0.7, 0.35)) * uRough;
  vec3 side = normalize(vec3(-vAt.z, 0.0, vAt.x));
  vec3 big = normalize(vN);
  vec3 n = normalize(big + side * g.x + vec3(0.0, g.y, 0.0));
  vec3 l = normalize(uSunDir);
  // The great faces decide what is lit; the gullies only cut into them.
  float sun = max(dot(n, l) * 0.62 + dot(big, l) * 0.5, 0.0);
  float h = clamp(vAt.y / uTop, 0.0, 1.0);
  // Snow lies on what is not too steep, and more of it higher up.
  float snow = smoothstep(0.2, 0.5, big.y * 0.9 + 0.34 + h * 0.2 - abs(g.x) * 0.62 + (a.b - 0.5) * 0.62 + (1.0 - uRough) * 0.6);
  vec3 shade = mix(uSnowShade * 0.7, uSnowShade * 1.12, clamp(n.y * 0.8 + 0.2 + g.x * 0.12, 0.0, 1.0));
  vec3 rock = mix(uSnowShade * 0.46, uZenith, 0.42);
  vec3 c = mix(rock, shade, snow);
  // The last sun: only on the faces turned to it, warmest near the tops.
  vec3 fire = mix(uSunCol, uLow, 0.3);
  c = mix(c, fire * mix(0.6, 1.07, snow), smoothstep(0.16, 0.6, sun) * mix(0.16, 0.95, smoothstep(0.08, 0.62, h)));
  c += uHigh * 0.1 * (1.0 - n.y);
  // Air between here and there, thicker down by the water.
  vec3 air = mix(uHorizon, uLow, 0.35 + 0.3 * h);
  float fog = clamp(uHaze + (1.0 - uHaze) * exp(-h * 5.2) * uMist, 0.0, 1.0);
  c = mix(c, air, fog);
  if (uFlip < 0.0) c = mix(c, uSnowShade, 0.22) * 0.9;
  outColor = vec4(c, 1.0);
}`,
};

/** Painted once, when the world is made: drifts (r), cracks (g), glitter (b) and a finer drift (a). */
const FROST = `
in vec2 vUv;
${NOISE}
float wrapped(vec2 uv, float n) {
  // Tiles: four neighbours faded into each other.
  uv = fract(uv);
  vec2 p = uv * n;
  vec2 f = uv;
  float a = fbm(p);
  float b = fbm(p - vec2(n, 0.0));
  float c = fbm(p - vec2(0.0, n));
  float d = fbm(p - vec2(n));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
vec2 cell(vec2 p) { return vec2(hash(p), hash(p + 37.2)); }
float cracks(vec2 uv, float n) {
  vec2 p = uv * n;
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = 8.0;
  float b = 8.0;
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = cell(mod(i + g, n)) - f + g;
      float d = dot(o, o);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
  return sqrt(b) - sqrt(a);
}
void main() {
  vec2 bend = vec2(wrapped(vUv, 6.0), wrapped(vUv + 0.37, 6.0)) - 0.45;
  float line = 1.0 - smoothstep(0.0, 0.035, cracks(fract(vUv + bend * 0.09), 5.0));
  line += (1.0 - smoothstep(0.0, 0.04, cracks(fract(vUv + bend * 0.05 + 0.5), 11.0))) * 0.4;
  float g = pow(hash(floor(vUv * 512.0)), 22.0);
  outColor = vec4(wrapped(vUv, 5.0), clamp(line, 0.0, 1.0), g, wrapped(vUv + 0.21, 17.0));
}`;

/** Painted once too: gullies running down a slope. Which way they lean (rg), and how high they stand (b). */
const RELIEF = `
in vec2 vUv;
${NOISE}
float knot(vec2 i, vec2 n) { return hash(mod(i, n) + 3.0); }
float soft(vec2 p, vec2 n) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(knot(i, n), knot(i + vec2(1.0, 0.0), n), u.x), mix(knot(i + vec2(0.0, 1.0), n), knot(i + vec2(1.0), n), u.x), u.y);
}
float high(vec2 uv) {
  vec2 bend = vec2(soft(uv * vec2(5.0, 4.0), vec2(5.0, 4.0)), soft(uv * vec2(4.0, 5.0) + 0.5, vec2(4.0, 5.0))) - 0.5;
  uv += bend * vec2(0.055, 0.04);
  float v = 0.0;
  float k = 0.52;
  vec2 n = vec2(10.0, 3.0);
  float last = 1.0;
  for (int i = 0; i < 5; i++) {
    float r = 1.0 - abs(2.0 * soft(uv * n, n) - 1.0);
    r *= r;
    v += r * k * mix(0.5, 1.0, last);
    last = r;
    k *= 0.52;
    n *= 2.0;
  }
  return v;
}
void main() {
  float e = 1.0 / 512.0;
  float h = high(vUv);
  vec2 g = vec2(high(vUv + vec2(e, 0.0)) - h, high(vUv + vec2(0.0, e)) - h) / e;
  outColor = vec4(clamp(-g * vec2(0.032, 0.032) + 0.5, 0.0, 1.0), h, 1.0);
}`;

const ICE = {
  vertex: `
in vec3 position;
out vec3 vAt;
void main() {
  vAt = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`,
  fragment: `
in vec3 vAt;
uniform sampler2D uFrost;
uniform vec3 uWarm;
uniform float uShine;
uniform float uBeat;
uniform vec3 uEye;
${AIR}
${SHORE}
void main() {
  float r = length(vAt.xz);
  float shore = shoreAt(atan(vAt.x, -vAt.z));
  vec4 a = texture(uFrost, vAt.xz * 0.085);
  vec4 b = texture(uFrost, vAt.xz * 0.31 + 0.4);
  vec3 v = normalize(uEye - vAt);
  float facing = v.y;
  // Snow blown across the ice, gathering at the shore and round the mound.
  float wind = texture(uFrost, vAt.xz * vec2(0.034, 0.12) + 0.13).r;
  float drift = smoothstep(0.56, 0.8, wind * 0.8 + a.r * 0.26 + (b.a - 0.45) * 0.3 + smoothstep(shore - 2.2, shore + 0.3, r) * 0.95 + (1.0 - smoothstep(2.5, 3.3, r)) * 0.34);
  float line = max(a.g * 0.5, b.g * 0.22) * (1.0 - drift) * (1.0 - smoothstep(4.0, 15.0, r));
  vec3 snow = mix(uSnowShade, uSnowLit, 0.5 + 0.34 * b.r);
  // The light of the tree lying on the ice.
  float pool = exp(-r * 0.46) * (0.4 + 0.42 * uShine + 0.25 * uBeat) * uGlow;
  vec3 c = mix(mix(uSnowShade, uHigh, 0.55) * 0.92, snow, max(drift, line));
  float alpha = mix(clamp(0.05 + 1.9 * facing, 0.0, 0.78), 0.9, drift);
  alpha = max(alpha, line * 0.5);
  c += uWarm * pool * mix(0.22, 0.5, drift);
  // Far out the ice is lost in the mist.
  float far = smoothstep(9.0, 26.0, length(uEye.xz - vAt.xz));
  c = mix(c, mix(uHorizon, uLow, 0.3), far * 0.75);
  alpha = mix(alpha, 0.6, far);
  outColor = vec4(c, alpha);
}`,
};

const MOUND = {
  vertex: `
in vec3 position;
out vec3 vAt;
void main() {
  vAt = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`,
  fragment: `
in vec3 vAt;
uniform sampler2D uFrost;
uniform vec3 uWarm;
uniform float uShine;
uniform float uBeat;
uniform float uGrow;
uniform vec3 uEye;
${AIR}
void main() {
  vec4 a = texture(uFrost, vAt.xz * 0.16);
  vec4 b = texture(uFrost, vAt.xz * 0.62);
  float r = length(vAt.xz);
  // The slope of the mound, and the drifts the wind left on it.
  float k = clamp((r - 0.2) / 2.65, 0.0, 1.0);
  float slope = 0.66 * k * (1.0 - k);
  vec3 n = normalize(vec3(vAt.x / max(r, 0.01) * slope, 1.0, vAt.z / max(r, 0.01) * slope) + vec3(a.a - 0.47, 0.0, a.r - 0.47) * 1.25 + vec3(b.a - 0.47, 0.0, b.r - 0.47) * 0.42);
  // Fresh snow under an open sky: bright on the crests of the drifts, the colour of the sky in their hollows.
  vec3 from = normalize(vec3(uSunDir.x * 1.2, 0.62, uSunDir.z * 0.5 + 0.3));
  float sun = clamp(dot(n, from) * 1.9 - 0.62, 0.0, 1.0);
  float hollow = smoothstep(0.36, 0.62, a.r * 0.75 + b.r * 0.25);
  vec3 c = mix(uSnowShade, uSnowLit, 0.4 + 0.3 * hollow);
  c = mix(c, mix(uSnowLit, vec3(1.0), 0.35), sun * 0.85);
  c = mix(c, mix(uSnowLit, uSunCol, 0.42), smoothstep(0.55, 1.0, sun) * smoothstep(0.9, 2.2, r) * 0.45);
  // Under the boughs the snow is in their shade, and lit by their lamps.
  float under = exp(-pow(r / 0.95, 2.0)) * uGrow;
  c = mix(c, uSnowShade * 0.7, under * 0.62);
  // Warm light, broken up by the boughs it comes through.
  float az = atan(vAt.x, vAt.z);
  float through = 0.72 + 0.28 * sin(az * 13.0 + sin(r * 7.0) * 1.3) * sin(r * 9.0 + 1.0);
  float pool = exp(-pow((r - 0.5) / 1.35, 2.0)) * (0.36 + 0.46 * uShine + 0.3 * uBeat) * uGlow * uGrow;
  c = mix(c, uWarm * vec3(1.0, 0.95, 0.94), pool * 0.46 * through);
  c += uWarm * pool * 0.13;
  vec3 v = normalize(uEye - vAt);
  c = mix(c, mix(uLow, uSnowLit, 0.6), pow(1.0 - max(dot(n, v), 0.0), 4.0) * 0.3);
  // Its edge melts into the ice in drifts.
  float edge = 1.0 - smoothstep(2.2, 2.66, r + (a.r - 0.47) * 1.5 + (b.r - 0.47) * 0.35);
  outColor = vec4(c, edge);
}`,
};

/** How high the snow of the mound lies at a place. The shaders know the same mound. */
export function ground(x: number, z: number) {
  const r = Math.hypot(x, z);
  return 0.25 * smooth(2.85, 0.2, r) + 0.016 * Math.sin(x * 3.1 + 1) * Math.cos(z * 2.7) * smooth(2.7, 1.4, r);
}
export const GROUND = `
float ground(vec2 p) {
  float r = length(p);
  return 0.25 * (1.0 - smoothstep(0.2, 2.85, r)) + 0.016 * sin(p.x * 3.1 + 1.0) * cos(p.y * 2.7) * (1.0 - smoothstep(1.4, 2.7, r));
}`;

export class Land {
  readonly group = new Group();
  private readonly mirror = new Group();
  private readonly frost = new WebGLRenderTarget(512, 512, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
  });
  private readonly relief = new WebGLRenderTarget(512, 512, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
  });
  private painted = false;

  constructor(shared: Uniforms, lean = false) {
    const up = { value: 1 };
    const down = { value: -1 };
    const frost = { value: this.frost.texture };
    const relief = { value: this.relief.texture };
    this.relief.texture.anisotropy = 4;
    this.frost.texture.anisotropy = 4;

    const rock = (parts: BufferGeometry[], order: number, o: { haze: number; mist: number; top: number; scale: number; rough: number }) => {
      for (const [into, flip] of [
        [this.group, up],
        [this.mirror, down],
      ] as const) {
        const material = paint({
          ...ROCK,
          uniforms: {
            ...shared,
            uFlip: flip,
            uHaze: { value: o.haze },
            uMist: { value: o.mist },
            uTop: { value: o.top },
            uScale: { value: o.scale },
            uRough: { value: o.rough },
            uRelief: relief,
          },
          side: DoubleSide,
        });
        for (const part of parts) {
          const m = new Mesh(part, material);
          m.renderOrder = order;
          into.add(m);
        }
      }
    };
    // A phone gets by with fewer facets: the relief of the rock is painted, not modelled.
    const cols = (n: number) => Math.round((n * (lean ? 0.62 : 1)) / PARTS) * PARTS;
    rock(peaks({ near: 80, far: 128, rows: 16, cols: cols(360), high: 25, seed: 47, rough: 1.05, low: 0.72 }), 22, {
      haze: 0.52,
      mist: 0.9,
      top: 25,
      scale: 20,
      rough: 0.9,
    });
    rock(peaks({ near: 32, far: 66, rows: lean ? 16 : 20, cols: cols(384), high: 13.5, seed: 11, rough: 0.62, low: 0.42 }), 21, {
      haze: 0.1,
      mist: 0.94,
      top: 13.5,
      scale: 14,
      rough: 1,
    });
    rock(
      ring({
        rows: 13,
        cols: cols(224),
        at: (az, v) => {
          const far = v === 0 ? shoreAt(az) - 0.05 : mix(shoreAt(az), HILLS, Math.pow(v, 1.5));
          return [far, v === 0 ? -0.02 : banks(az, far)];
        },
      }),
      20,
      { haze: 0.1, mist: 0.34, top: 2.8, scale: 30, rough: 0.34 },
    );
    this.group.add(this.mirror);

    // The ice: a disc of rings, closer together near the middle.
    const disc: number[] = [0, 0, 0];
    const fans: number[] = [];
    const rings = [2, 4, 7, 11, 16, 24, 36];
    const around = 48;
    rings.forEach((radius, k) => {
      for (let i = 0; i < around; i++) disc.push(Math.sin((i / around) * Math.PI * 2) * radius, 0, Math.cos((i / around) * Math.PI * 2) * radius);
      for (let i = 0; i < around; i++) {
        const a = 1 + k * around + i;
        const b = 1 + k * around + ((i + 1) % around);
        if (!k) fans.push(0, a, b);
        else fans.push(a - around, a, b, a - around, b, b - around);
      }
    });
    const ice = new Mesh(shape({ position: [disc, 3] }, fans), paint({ ...ICE, uniforms: { ...shared, uFrost: frost }, transparent: true }));
    ice.frustumCulled = false;
    ice.renderOrder = 60;
    this.group.add(ice);

    // The mound.
    const top: number[] = [];
    const faces: number[] = [];
    const rows = 16;
    const round = 56;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i < round; i++) {
        const rad = (j / rows) * 2.95;
        const a = (i / round) * Math.PI * 2;
        const x = Math.sin(a) * rad;
        const z = Math.cos(a) * rad;
        top.push(x, ground(x, z) + 0.004, z);
      }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < round; i++) {
        const a = j * round + i;
        const b = j * round + ((i + 1) % round);
        faces.push(a, a + round, b, b, a + round, b + round);
      }
    const mound = new Mesh(
      shape({ position: [top, 3] }, faces),
      paint({ ...MOUND, uniforms: { ...shared, uFrost: frost }, transparent: true, depthWrite: true }),
    );
    mound.frustumCulled = false;
    mound.renderOrder = 61;
    this.group.add(mound);
  }

  /** Paints the frost, once (and again if the phone has taken it away). */
  prepare(renderer: WebGLRenderer) {
    if (this.painted) return;
    this.painted = true;
    const before = renderer.getRenderTarget();
    const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    for (const [fragment, target] of [
      [FROST, this.frost],
      [RELIEF, this.relief],
    ] as const) {
      const scene = new Scene();
      const brush = new Mesh(
        cover(),
        paint({
          vertex: `
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`,
          fragment,
          uniforms: {},
          depthTest: false,
          depthWrite: false,
        }),
      );
      brush.frustumCulled = false;
      scene.add(brush);
      renderer.setRenderTarget(target);
      renderer.render(scene, flat);
      brush.geometry.dispose();
      brush.material.dispose();
    }
    renderer.setRenderTarget(before);
  }

  repaint() {
    this.painted = false;
  }

  /** The picture of the frost, for whatever else is made of the same stuff. */
  get grain() {
    return this.frost.texture;
  }

  /** Whether the lake mirrors the mountains and the firs. */
  mirrors(on: boolean) {
    this.mirror.visible = on;
  }

  dispose() {
    this.frost.dispose();
    this.relief.dispose();
  }
}
