import {
  AdditiveBlending,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  LatheGeometry,
  Line,
  Mesh,
  Points,
  Vector2,
  type BufferAttribute,
  type BufferGeometry,
  type InstancedBufferGeometry,
} from "three";
import { AIR, NOTES, PRISM, TURN } from "./glsl";
import { along, BOUGHS, FOOT, LAMPS, MAIN, PLAN, TOP, type P3 } from "./grow";
import { clamp, copies, mix, paint, shape, smooth, type Uniforms } from "./kit";
import { needle, needles, pad, pads, type Blade } from "./needles";
import { LIGHTS, type LightsId, type RGB } from "./palettes";

/*
 * The tree: some thousands of soft blades, like feathers, laid along its
 * boughs. All of its light is worked out at their corners rather than at every
 * pixel, so that a phone draws it for next to nothing: how deep in the tree a
 * blade is, the sky over it, the low sun, the frost, the nearest lamp of the
 * garland and the colours of the gifts that hang close by.
 */

/** Things every blade does: it grows out of the trunk, sways, and dips with its bough. */
export const SWAY = `
uniform float uTime;
uniform float uGrow;
uniform float uWind;
uniform vec4 uBob[${Math.ceil(MAIN / 4)}];
float grown(float order) {
  float g = clamp((uGrow * 1.4 - order) / 0.4, 0.0, 1.0) - 1.0;
  return max(0.0, 1.0 + 2.1 * g * g * g + 1.1 * g * g);
}
vec3 swayed(vec3 p, float bough) {
  int i = int(bough + 0.5);
  float out2 = dot(p.xz, p.xz);
  float dip = uBob[i / 4][i % 4];
  p.y += dip * out2 + (sin(uTime * 1.1 + bough * 1.7) * 0.011 + sin(uTime * 2.7 + bough * 4.1) * 0.004) * (0.6 + uWind) * out2;
  float lean = (sin(uTime * 0.7) * 0.008 + sin(uTime * 1.9 + p.y) * 0.003) * (0.5 + uWind * 1.6);
  p.x += lean * p.y * p.y * 0.4;
  p.z += lean * p.y * p.y * 0.16;
  return p;
}`;

const BLADE = {
  vertex: `
in vec3 position;
in vec3 aPos;
in vec4 aRot;
in vec4 aDim;
in vec4 aInfo;
in vec4 aLamp;
in vec3 aTint;
uniform vec3 uHeart;
uniform vec3 uBough;
uniform vec3 uTip;
uniform vec3 uRim;
uniform float uPrism;
uniform float uFrostiness;
uniform float uLit;
uniform float uShine;
uniform float uStarGlow;
uniform vec4 uWave;
uniform float uWide;
uniform vec3 uEye;
out vec3 vColor;
out vec3 vRim;
out float vSide;
${SWAY}
${AIR}
${PRISM}
${NOTES}
${TURN}
void main() {
  float g = grown(aInfo.w);
  float t = position.y;
  vec3 p = vec3(position.x * aDim.y * uWide, t * aDim.x, aDim.z * t * t);
  vec3 n = normalize(vec3(position.z * 0.42, -2.0 * aDim.z * t / max(aDim.x, 0.01), 1.0));
  p = turn(aRot, p) * g;
  n = turn(aRot, n);
  vec3 root = mix(vec3(0.0, aPos.y - 0.12, 0.0), aPos, clamp(g, 0.0, 1.1));
  vec3 w = swayed(root + p, aInfo.y);
  vec4 world = modelMatrix * vec4(w, 1.0);
  gl_Position = projectionMatrix * viewMatrix * world;

  vec3 v = normalize(uEye - world.xyz);
  if (dot(n, v) < 0.0) n = -n;
  // Half its own face, half the round of the whole tree: soft, but not flat.
  vec3 globe = normalize(vec3(aPos.x, 0.42 * length(aPos.xz) + 0.05, aPos.z));
  vec3 N = normalize(n * 0.75 + globe * 0.62);
  float deep = aInfo.x;
  float ramp = clamp(deep * 0.5 + t * 0.42 + (aDim.w - 0.5) * 0.26, 0.0, 1.0);
  vec3 base = mix(uHeart, uBough, smoothstep(0.12, 0.62, ramp));
  base = mix(base, uTip, smoothstep(0.6, 1.08, ramp + N.y * 0.16));
  float shade = mix(0.3, 1.0, smoothstep(0.1, 1.0, deep)) * mix(0.56, 1.04, t);

  float sky = N.y * 0.5 + 0.5;
  vec3 dome = mix(mix(uLow, uSnowShade, 0.45), mix(uHigh, uMid, 0.5) * 1.15, sky);
  float sun = max(dot(N, normalize(uSunDir)) * 0.7 + 0.3, 0.0);
  vec3 c = base * (0.44 + dome * 0.62) * shade;
  c += base * uSunCol * sun * sun * 0.62 * shade;

  // The prism slides over it with the height and the angle one looks from.
  float edge = 1.0 - max(dot(N, v), 0.0);
  vec3 film = prism(aInfo.z * 0.9 + edge * 0.75 + aDim.w * 0.12 + uTime * 0.012);
  c = mix(c, c * 0.45 + film * (0.5 + 0.35 * sky) * shade, uPrism * smoothstep(0.1, 0.9, edge) * smoothstep(0.3, 1.0, deep));

  // Frost on whatever faces up, near the tips.
  float frost = smoothstep(0.5, 1.05, N.y * 0.72 + t * 0.34 + (aDim.w - 0.5) * 0.34) * smoothstep(0.35, 0.8, deep) * uFrostiness;
  c = mix(c, mix(uSnowShade, uSnowLit, 0.45 + 0.55 * sun) * (0.82 + 0.24 * sky), frost);

  // The lamps: each blade knows how much light reaches it, and from which one.
  float tw = 0.74 + 0.26 * sin(uTime * (0.9 + fract(aLamp.w * 7.0)) + aLamp.w * 44.0);
  float note = played(aInfo.z);
  // A pale tree gives back more of it, so it asks for less.
  float pale = 1.0 - 0.5 * dot(base, vec3(0.34, 0.46, 0.2));
  c += aLamp.rgb * (base * 0.7 + 0.16) * pale * uLit * uGlow * (tw * (0.55 + 0.5 * uShine) * (1.0 - 0.42 * uTune) + note * 0.8 + uBeat * 0.1);
  // The gifts, in their own colours.
  c += aTint * (base * 0.6 + 0.4) * pale * uGlow * ((0.72 + 0.14 * sin(uTime * 1.3 + aPos.y * 5.0)) * (1.0 - 0.2 * uTune) + note * 0.36);
  // The star on top.
  float below = TOP_Y - w.y;
  c += vec3(1.0, 0.86, 0.6) * uStarGlow * uGlow * exp(-below * below * 1.7) * (0.08 + 0.42 * base) * mix(0.35, 1.0, N.y * 0.5 + 0.5);
  // A touch runs through the whole of it as a ring of light.
  float ring = (distance(w, uWave.xyz) - uWave.w * 2.6) * 3.4;
  c += prism(uWave.w * 0.5 + aInfo.z) * exp(-ring * ring) * exp(-uWave.w * 1.5) * 0.85 * step(0.0, uWave.w);

  // While it grows, light climbs with it.
  float rise = uGrow * 1.4 - aInfo.z * 0.74 - 0.3;
  c += mix(vec3(1.0, 0.8, 0.56), prism(aInfo.z * 1.6 + aDim.w * 0.2), 0.45) * exp(-rise * rise * 17.0) * (0.3 + 0.75 * base) * (1.0 - smoothstep(0.82, 1.0, uGrow));

  // The sky behind comes through its outline.
  vec3 flatN = normalize(vec3(aPos.x, 0.12, aPos.z));
  float out3 = pow(1.0 - clamp(dot(flatN, v), 0.0, 1.0), 2.6) * smoothstep(0.45, 1.0, deep) * mix(0.4, 1.0, t);
  float toSun = dot(normalize(aPos.xz + 0.0001), normalize(uSunDir.xz)) * 0.5 + 0.5;
  c += mix(uLow, uSunCol, toSun) * out3 * (0.1 + 0.42 * toSun);

  // Bright spots bend instead of burning out, and keep most of their colour as they do.
  vec3 over = max(c - 0.74, 0.0);
  vec3 bent = c + over / (1.0 + over * 2.4) - over;
  float m = max(c.r, max(c.g, c.b));
  float more = max(m - 0.72, 0.0);
  c *= (min(m, 0.72) + more / (1.0 + more * 2.7)) / max(m, 0.001);
  vColor = mix(bent, c, 0.72);
  vRim = mix(uRim, film, 0.35) * (0.16 + 0.5 * edge) * shade * (0.55 + 0.45 * uGlow);
  vSide = position.z;
}`.replace("TOP_Y", TOP.toFixed(2)),
  fragment: `
in vec3 vColor;
in vec3 vRim;
in float vSide;
void main() {
  float e = abs(vSide);
  outColor = vec4(vColor + vRim * e * e, 1.0);
}`,
};

/** The snow on its boughs. */
const PAD = {
  vertex: `
in vec3 position;
in vec3 aPos;
in vec4 aRot;
in vec4 aDim;
in vec4 aInfo;
uniform float uSnow;
uniform float uLit;
uniform float uShine;
uniform float uStarGlow;
uniform vec3 uWarm;
uniform vec3 uEye;
out vec3 vColor;
${SWAY}
${AIR}
${NOTES}
${TURN}
void main() {
  float g = grown(aInfo.w + 0.08) * smoothstep(0.0, 0.35, uSnow - aDim.w * 0.55);
  // Lumps of its own, so that no two are the same.
  float lump = 1.0 + 0.24 * sin(position.x * 5.0 + aDim.w * 40.0) * cos(position.z * 4.0 + aDim.w * 70.0);
  vec3 p = position * aDim.xyz * g * vec3(lump, 1.0, 2.0 - lump);
  p.y *= (0.7 + 0.55 * uSnow) * (0.82 + 0.3 * sin(position.x * 3.0 + aDim.w * 90.0));
  vec3 n = turn(aRot, normalize(position / vec3(1.0, 0.62, 1.7)));
  vec3 w = swayed(aPos + turn(aRot, p), aInfo.y);
  vec4 world = modelMatrix * vec4(w, 1.0);
  gl_Position = projectionMatrix * viewMatrix * world;
  vec3 v = normalize(uEye - world.xyz);
  vec3 l = normalize(uSunDir);
  float up = n.y * 0.5 + 0.5;
  float deep = mix(0.6, 1.0, aInfo.x);
  vec3 c = mix(uSnowShade * 0.86, mix(uSnowShade, uSnowLit, 0.82), smoothstep(0.2, 0.95, up)) * deep;
  float sun = max(dot(n, l) * 0.6 + 0.3, 0.0);
  c = mix(c, uSnowLit * mix(vec3(1.0), uSunCol, 0.3), sun * 0.7 * smoothstep(0.35, 0.8, up));
  // Light goes through its thin edge.
  float rim = pow(1.0 - max(dot(n, v), 0.0), 2.2);
  c += mix(uLow, uSunCol, 0.5) * rim * 0.26;
  float note = played(aInfo.z);
  c += uWarm * (1.0 - up * 0.85) * uLit * uGlow * ((0.2 + 0.2 * uShine) * (1.0 - 0.4 * uTune) + 0.32 * note);
  vColor = c;
}`,
  fragment: `
in vec3 vColor;
void main() { outColor = vec4(vColor, 1.0); }`,
};

const LAMP = {
  vertex: `
in vec3 position;
in vec4 aLamp;
in vec3 aColor;
uniform float uPixel;
uniform float uTall;
uniform float uLit;
uniform float uShine;
uniform float uFade;
uniform vec3 uEye;
out vec4 vC;
out float vHot;
${SWAY}
${NOTES}
void main() {
  float g = grown(0.25 + aLamp.z * 0.62);
  vec3 w = swayed(position, aLamp.w);
  vec4 view = viewMatrix * modelMatrix * vec4(w, 1.0);
  // A little towards the eye, so that its own bough does not cut its glow.
  view.xyz *= 1.0 - 0.09 / max(-view.z, 0.5);
  gl_Position = projectionMatrix * view;
  float tw = 0.74 + 0.26 * sin(uTime * (0.9 + fract(aLamp.x * 7.0)) + aLamp.x * 44.0);
  // Seen edge on they would pile up into one white blot.
  float face = dot(normalize(position.xz), normalize(uEye.xz));
  float front = mix(0.05, 1.0, smoothstep(0.02, 0.85, face));
  // They come on one after the other, from the star down.
  float on = smoothstep(0.0, 0.08, uLit * 1.1 - (1.0 - aLamp.z));
  // A young tree has only some of them lit.
  on *= smoothstep(0.0, 0.12, uShine * 1.15 + 0.32 - fract(aLamp.x * 13.0));
  float note = played(aLamp.z);
  float a = on * (tw * 0.85 * (1.0 - 0.4 * uTune) + note * 0.8 + uBeat * 0.12) * g;
  vC = vec4(aColor, a * uFade * front);
  vHot = clamp(note, 0.0, 1.0);
  gl_PointSize = clamp(uTall * (0.17 + 0.05 * a + 0.06 * note) * mix(0.6, 1.0, front) / -view.z, 3.0, 90.0 * uPixel);
}`,
  fragment: `
in vec4 vC;
in float vHot;
uniform float uGlow;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot(p, p);
  if (r > 1.0) discard;
  float core = 1.0 - smoothstep(0.018, 0.05, r);
  float halo = exp(-r * 7.5) * 0.62 + exp(-r * 26.0) * 0.6;
  halo *= 1.0 - smoothstep(0.55, 1.0, r);
  vec3 c = vC.rgb * halo * (0.35 + 0.65 * uGlow) + (vC.rgb * 0.35 + 0.65) * core * 1.1;
  outColor = vec4(c * vC.a, core * vC.a * 0.6);
}`,
};

/** The bulb's own colour as it is seen, and the deeper one it throws on the boughs. */
const bulb = (lights: LightsId, hue: number): { seen: RGB; cast: RGB } => {
  const all = LIGHTS[lights];
  const c = all[Math.min(all.length - 1, Math.floor(hue * all.length))];
  const top = Math.max(...c);
  return { seen: c.map((v) => mix(v, 1, 0.16)) as RGB, cast: c.map((v) => Math.pow(v / top, 1.5)) as RGB };
};

export class Tree {
  readonly group = new Group();
  readonly reflection = new Group();
  /** How far each bough hangs down, and how fast it is moving. */
  private readonly bob = new Float32Array(Math.ceil(MAIN / 4) * 4);
  private readonly pull = new Float32Array(this.bob.length);
  private readonly blades = needles(PLAN, 404);
  /** Its needles and its snow, which the wood is made of too. */
  readonly needles: InstancedBufferGeometry;
  readonly snow: InstancedBufferGeometry;
  private readonly below: InstancedBufferGeometry;
  private readonly wide = { value: 1 };
  private readonly tint: InstancedBufferAttribute;
  private readonly tintBelow: InstancedBufferAttribute;
  private readonly low: number[] = [];
  private readonly string: BufferGeometry;
  private lights: LightsId | null = null;
  /** The blades by how high they are, a quarter of a step each: light only looks for those near it. */
  private readonly floors: number[][] = [];

  /** What anything that hangs from a bough needs to sway with it. */
  readonly moves: Uniforms;

  constructor(shared: Uniforms, lean = false) {
    const own = { ...shared, uBob: { value: this.bob }, uWide: this.wide };
    this.moves = own;
    this.blades.forEach((b, i) => (this.floors[Math.floor(b.at[1] * 4)] ??= []).push(i));
    const pack = (pick: number[]) => ({
      aPos: [Float32Array.from(pick.flatMap((i) => this.blades[i].at)), 3] as [Float32Array, number],
      aRot: [Float32Array.from(pick.flatMap((i) => this.blades[i].rot)), 4] as [Float32Array, number],
      aDim: [Float32Array.from(pick.flatMap((i) => this.blades[i].dim)), 4] as [Float32Array, number],
      aInfo: [Float32Array.from(pick.flatMap((i) => this.blades[i].info)), 4] as [Float32Array, number],
      aLamp: [new Float32Array(pick.length * 4), 4] as [Float32Array, number],
      aTint: [new Float32Array(pick.length * 3), 3] as [Float32Array, number],
    });
    const one = needle(lean);
    const all = this.blades.map((_, i) => i);
    this.needles = copies(one, pack(all), all.length);
    this.tint = this.needles.getAttribute("aTint") as InstancedBufferAttribute;
    const mesh = new Mesh(this.needles, paint({ ...BLADE, uniforms: own, side: DoubleSide, cheap: true }));
    mesh.frustumCulled = false;
    this.group.add(mesh);

    const snow = pads(PLAN, 77);
    const heap = (pick: number[]) => {
      const of = (list: Float32Array, size: number) =>
        [Float32Array.from(pick.flatMap((i) => [...list.subarray(i * size, i * size + size)])), size] as [Float32Array, number];
      return copies(pad(lean), { aPos: of(snow.aPos, 3), aRot: of(snow.aRot, 4), aDim: of(snow.aDim, 4), aInfo: of(snow.aInfo, 4) }, pick.length);
    };
    const each = Array.from({ length: snow.count }, (_, i) => i);
    this.snow = heap(each);
    // In the ice, only that of the skirt.
    const sunk = heap(each.filter((i) => snow.aInfo[i * 4 + 2] < 0.5 && i % 5 < 3));
    for (const [into, of] of [
      [this.group, this.snow],
      [this.reflection, sunk],
    ] as const) {
      const m = new Mesh(of, paint({ ...PAD, uniforms: own, side: DoubleSide, cheap: true }));
      m.frustumCulled = false;
      into.add(m);
    }

    // In the ice only the skirt of the tree is seen, and half its blades do.
    this.low = all.filter((i) => this.blades[i].info[2] < 0.62 && this.blades[i].info[0] > 0.3 && i % 5 < 3);
    this.below = copies(one, pack(this.low), this.low.length);
    this.tintBelow = this.below.getAttribute("aTint") as InstancedBufferAttribute;
    const under = new Mesh(this.below, paint({ ...BLADE, uniforms: { ...own, uWide: { value: 1.35 } }, side: DoubleSide, cheap: true }));
    under.frustumCulled = false;
    this.reflection.add(under);

    // What is behind the blades: the dark of the tree, and the trunk.
    const inside: Vector2[] = [new Vector2(0.075, 0.12), new Vector2(0.06, FOOT - 0.12)];
    for (let k = 0; k <= 10; k++) {
      const h = k / 10;
      inside.push(new Vector2(mix(0.52, 0.02, Math.pow(h, 0.85)) * (k % 2 ? 0.86 : 1), mix(FOOT + 0.02, TOP - 0.34, h)));
    }
    const core = new Mesh(
      new LatheGeometry(inside, 14),
      paint({
        vertex: `
in vec3 position;
uniform float uGrow;
out float vH;
void main() {
  vH = position.y;
  float g = clamp(uGrow * 1.7 - position.y * 0.18, 0.0, 1.0);
  vec3 p = vec3(position.x * g, mix(0.1, position.y, g), position.z * g);
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
}`,
        fragment: `
in float vH;
uniform vec3 uHeart;
uniform vec3 uSnowShade;
void main() {
  vec3 bark = mix(vec3(0.27, 0.15, 0.2), uSnowShade * 0.45, 0.3);
  outColor = vec4(mix(bark, uHeart * 0.62, smoothstep(0.42, 0.6, vH)), 1.0);
}`,
        uniforms: own,
        side: DoubleSide,
      }),
    );
    core.frustumCulled = false;
    this.group.add(core);

    // The garland.
    const near = LAMPS.map((l) => {
      let id = 0;
      let best = 9;
      for (const b of BOUGHS) {
        if (!b.main) continue;
        const p = along(b, 0.9);
        const d = Math.hypot(p[0] - l.at[0], p[1] - l.at[1], p[2] - l.at[2]);
        if (d < best) {
          best = d;
          id = b.id;
        }
      }
      return id;
    });
    const string = shape({
      position: [LAMPS.flatMap((l) => l.at), 3],
      aLamp: [LAMPS.flatMap((l, i) => [l.phase, l.hue, l.height, near[i]]), 4],
      aColor: [new Float32Array(LAMPS.length * 3), 3],
    });
    this.string = string;
    const glow = (fade: number) => {
      const p = new Points(string, paint({ ...LAMP, uniforms: { ...own, uFade: { value: fade } }, transparent: true, blending: AdditiveBlending }));
      p.frustumCulled = false;
      p.renderOrder = 80;
      return p;
    };
    this.group.add(glow(1));
    this.reflection.add(glow(0.6));
    const wire = new Line(
      string,
      paint({
        vertex: `
in vec3 position;
in vec4 aLamp;
${SWAY}
out float vA;
void main() {
  vA = grown(0.25 + aLamp.z * 0.62);
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(swayed(position, aLamp.w), 1.0);
}`,
        fragment: `
in float vA;
uniform vec3 uHeart;
void main() {
  outColor = vec4(mix(uHeart, vec3(1.0, 0.85, 0.6), 0.3), 0.55 * vA);
}`,
        uniforms: own,
        transparent: true,
      }),
    );
    wire.frustumCulled = false;
    this.group.add(wire);
    this.reflection.scale.y = -1;
    this.lamps("mixtas");
  }

  /** Changes the bulbs of the garland, and the light they throw. */
  lamps(lights: LightsId) {
    if (lights === this.lights) return;
    this.lights = lights;
    const seen = this.string.getAttribute("aColor") as BufferAttribute;
    const whole = this.needles.getAttribute("aLamp") as InstancedBufferAttribute;
    const out = whole.array as Float32Array;
    const best = new Float32Array(this.blades.length).fill(9);
    out.fill(0);
    LAMPS.forEach((l, i) => {
      const { seen: s, cast } = bulb(lights, l.hue);
      seen.setXYZ(i, ...s);
      this.near(l.at, 0.4, (k, d2) => {
        const f = Math.exp(-d2 * 34);
        out[k * 4] += cast[0] * f;
        out[k * 4 + 1] += cast[1] * f;
        out[k * 4 + 2] += cast[2] * f;
        if (d2 < best[k]) {
          best[k] = d2;
          out[k * 4 + 3] = l.phase;
        }
      });
    });
    for (let k = 0; k < out.length; k++) if (k % 4 < 3) out[k] = Math.min(out[k], 1.3) * 0.62;
    const under = this.below.getAttribute("aLamp") as InstancedBufferAttribute;
    this.low.forEach((i, k) => (under.array as Float32Array).set(out.subarray(i * 4, i * 4 + 4), k * 4));
    seen.needsUpdate = whole.needsUpdate = under.needsUpdate = true;
  }

  /** The blades round a point, and how far each is (squared). */
  private near(at: ArrayLike<number>, reach: number, each: (blade: number, d2: number) => void) {
    for (let f = Math.floor((at[1] - reach) * 4); f <= Math.floor((at[1] + reach) * 4); f++)
      for (const k of this.floors[f] ?? []) {
        const b = this.blades[k].at;
        const d2 = (at[0] - b[0]) ** 2 + (at[1] - b[1]) ** 2 + (at[2] - b[2]) ** 2;
        if (d2 < reach * reach) each(k, d2);
      }
  }

  /** The gifts light the boughs round them, each in its own colour. */
  glow(gifts: { at: P3; color: RGB; power: number }[]) {
    const out = this.tint.array as Float32Array;
    out.fill(0);
    for (const g of gifts)
      this.near(g.at, 0.56, (k, d2) => {
        const f = Math.exp(-d2 * 15) * 0.6 * g.power;
        for (let c = 0; c < 3; c++) out[k * 3 + c] = Math.min(0.75, out[k * 3 + c] + g.color[c] * f);
      });
    this.low.forEach((i, k) => (this.tintBelow.array as Float32Array).set(out.subarray(i * 3, i * 3 + 3), k * 3));
    this.tint.needsUpdate = this.tintBelow.needsUpdate = true;
  }

  /** Something lands on a bough, or a finger flicks it: it dips and springs back. */
  flick(bough: number, force: number) {
    this.pull[bough] -= force;
  }

  /** How far a bough is down just now, for what hangs from it. */
  dip(bough: number) {
    return this.bob[bough];
  }

  step(dt: number) {
    const n = Math.max(1, Math.ceil(dt / 0.012));
    const h = dt / n;
    for (let i = 0; i < MAIN; i++) {
      if (Math.abs(this.pull[i]) + Math.abs(this.bob[i]) < 1e-4) continue;
      for (let k = 0; k < n; k++) {
        this.pull[i] += (-95 * this.bob[i] - 5.2 * this.pull[i]) * h;
        this.bob[i] += this.pull[i] * h;
      }
      this.bob[i] = clamp(this.bob[i], -0.3, 0.3);
    }
  }

  /** How full the tree is drawn: a modest phone draws fewer, wider blades. */
  fullness(k: number) {
    this.needles.instanceCount = Math.round(this.blades.length * k);
    this.wide.value = 1 / Math.sqrt(k);
    this.below.instanceCount = Math.round(this.low.length * k);
  }

  get count() {
    return this.blades.length;
  }
}
