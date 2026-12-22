import { AdditiveBlending, DoubleSide, Group, Mesh, Points } from "three";
import { AIR } from "./glsl";
import { paint, seeded, shape, type Uniforms } from "./kit";
import { banks, shoreAt } from "./land";

/*
 * A handful of houses and their little church on the far shore, the windows
 * lit. Boxes and gables under a thick quilt of snow, all in one geometry.
 */
type Out = { position: number[]; normal: number[]; kind: number[]; index: number[] };
type Place = { x: number; y: number; z: number; turn: number; size: number; own: number };

const WALL = 0;
const SNOW = 1;
const WINDOW = 2;
const DARK = 3;

function builder(out: Out, at: Place) {
  const c = Math.cos(at.turn);
  const s = Math.sin(at.turn);
  const place = (p: number[]) => [at.x + (p[0] * c + p[2] * s) * at.size, at.y + p[1] * at.size, at.z + (-p[0] * s + p[2] * c) * at.size];
  /** A flat face, its corners given in order. */
  const face = (kind: number, ...corners: number[][]) => {
    const p = corners.map(place);
    const u = [0, 1, 2].map((k) => p[1][k] - p[0][k]);
    const v = [0, 1, 2].map((k) => p[2][k] - p[0][k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    const from = out.position.length / 3;
    for (const q of p) {
      out.position.push(...q);
      out.normal.push(n[0] / l, n[1] / l, n[2] / l);
      out.kind.push(kind, at.own);
    }
    for (let k = 1; k < p.length - 1; k++) out.index.push(from, from + k, from + k + 1);
  };
  const box = (kind: number, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const [a, b, e, f, g, i] = [x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2];
    face(kind, [a, e, i], [b, e, i], [b, f, i], [a, f, i]);
    face(kind, [b, e, g], [a, e, g], [a, f, g], [b, f, g]);
    face(kind, [b, e, i], [b, e, g], [b, f, g], [b, f, i]);
    face(kind, [a, e, g], [a, e, i], [a, f, i], [a, f, g]);
    face(kind, [a, f, i], [b, f, i], [b, f, g], [a, f, g]);
  };
  /** A gable along z, thick with snow and wider than its walls. */
  const gable = (x: number, y: number, z: number, w: number, h: number, d: number) => {
    const t = 0.1;
    const e = 0.09;
    const [a, b, g, i] = [x - w / 2 - e, x + w / 2 + e, z - d / 2 - e, z + d / 2 + e];
    const low = y - (e * h) / (w / 2);
    face(WALL, [x - w / 2, y, i - e], [x + w / 2, y, i - e], [x, y + h, i - e]);
    face(WALL, [x + w / 2, y, g + e], [x - w / 2, y, g + e], [x, y + h, g + e]);
    face(SNOW, [a, low + t, i], [x, y + h + t, i], [x, y + h + t, g], [a, low + t, g]);
    face(SNOW, [x, y + h + t, i], [b, low + t, i], [b, low + t, g], [x, y + h + t, g]);
    face(SNOW, [a, low, i], [x, y + h, i], [x, y + h + t, i], [a, low + t, i]);
    face(SNOW, [x, y + h, i], [b, low, i], [b, low + t, i], [x, y + h + t, i]);
    face(SNOW, [a, low, g], [a, low, i], [a, low + t, i], [a, low + t, g]);
    face(SNOW, [b, low, i], [b, low, g], [b, low + t, g], [b, low + t, i]);
  };
  const pane = (x: number, y: number, z: number, w: number, h: number, sideways = false) => {
    if (sideways) face(WINDOW, [x, y, z + w / 2], [x, y, z - w / 2], [x, y + h, z - w / 2], [x, y + h, z + w / 2]);
    else face(WINDOW, [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]);
  };
  return { face, box, gable, pane };
}

function house(out: Out, at: Place, w: number, d: number, h: number, q: number) {
  const { box, gable, pane } = builder(out, at);
  box(WALL, 0, -0.3, 0, w, h + 0.3, d);
  gable(0, h, 0, w, q, d);
  const z = d / 2 + 0.006;
  pane(-w * 0.27, h * 0.42, z, w * 0.2, h * 0.34);
  pane(w * 0.27, h * 0.42, z, w * 0.2, h * 0.34);
  pane(0, h * 1.12, z, w * 0.15, h * 0.2);
  for (const k of [-0.25, 0.25]) {
    pane(w / 2 + 0.006, h * 0.42, d * k, d * 0.2, h * 0.34, true);
  }
  // Its door, and a chimney with its own cap of snow.
  builder(out, at).face(DARK, [-w * 0.09, 0, z], [w * 0.09, 0, z], [w * 0.09, h * 0.62, z], [-w * 0.09, h * 0.62, z]);
  box(DARK, w * 0.26, h + q * 0.2, -d * 0.2, 0.1, q * 0.95, 0.1);
  box(SNOW, w * 0.26, h + q * 1.15, -d * 0.2, 0.14, 0.05, 0.14);
}

/** White, with two towers, as they are in the highlands. */
function church(out: Out, at: Place) {
  const { box, gable, pane, face } = builder(out, at);
  box(WALL, 0, -0.3, -0.35, 0.8, 1.15, 1.5);
  gable(0, 0.85, -0.35, 0.8, 0.42, 1.5);
  for (const x of [-0.5, 0.5]) {
    box(WALL, x, -0.3, 0.36, 0.36, 1.65, 0.36);
    box(WALL, x, 1.41, 0.36, 0.28, 0.3, 0.28);
    box(SNOW, x, 1.33, 0.36, 0.44, 0.08, 0.44);
    pane(x, 1.46, 0.36 + 0.146, 0.13, 0.2);
    pane(x, 0.62, 0.36 + 0.186, 0.1, 0.26);
    pane(x + Math.sign(x) * 0.146, 1.46, 0.36, 0.13, 0.2, true);
    // The little roof of the tower, and its cross.
    const [a, b, g, i, y] = [x - 0.2, x + 0.2, 0.16, 0.56, 1.71];
    const peak = [x, y + 0.36, 0.36];
    face(SNOW, [a, y, i], [b, y, i], peak);
    face(SNOW, [b, y, i], [b, y, g], peak);
    face(SNOW, [b, y, g], [a, y, g], peak);
    face(SNOW, [a, y, g], [a, y, i], peak);
    box(DARK, x, y + 0.34, 0.36, 0.022, 0.2, 0.022);
    box(DARK, x, y + 0.43, 0.36, 0.1, 0.022, 0.022);
  }
  // The rose window and the door, lit from inside.
  const rose = Array.from({ length: 10 }, (_, k) => [Math.sin((k / 10) * -6.283) * 0.11, 0.84 + Math.cos((k / 10) * 6.283) * 0.11, 0.402]);
  face(WINDOW, ...rose);
  pane(0, 0, 0.402, 0.24, 0.46);
  for (const k of [-0.75, -0.35, 0.02]) pane(0.406, 0.32, k, 0.13, 0.34, true);
}

export class Village {
  readonly group = new Group();
  private readonly mirror: Mesh;

  constructor(shared: Uniforms) {
    const r = seeded(8);
    const out: Out = { position: [], normal: [], kind: [], index: [] };
    const glow: number[] = [];
    const big: number[] = [];
    const at = (az: number, back: number, size: number, turn = 0): Place => {
      const far = shoreAt(az) + back;
      const x = Math.sin(az) * far;
      const z = -Math.cos(az) * far;
      const y = banks(az, far) - 0.03;
      glow.push(x, y + 0.45 * size, z);
      big.push(size, r());
      // Its front looks at the lake.
      return { x, y, z, turn: Math.atan2(-x, -z) + turn, size, own: r() };
    };
    church(out, at(0.475, 2.6, 1.12, 0.25));
    for (const [az, back, size, turn, w, d] of [
      [0.365, 1.5, 0.92, 0.5, 0.95, 1.1],
      [0.415, 1.0, 1, -0.15, 1.15, 0.95],
      [0.535, 1.3, 0.96, -0.5, 1, 1.15],
      [0.585, 2.6, 0.9, 0.2, 1.1, 0.95],
      [0.4, 3.6, 0.85, 0.3, 1, 1],
      [0.545, 4.4, 0.85, -0.3, 1.05, 1],
      [0.33, 3.4, 0.8, 0.7, 0.9, 1],
      // And a few on their own, for whoever walks round.
      [-0.4, 1.7, 0.95, 0.4, 1.05, 1.1],
      [-1.5, 1.6, 1, -0.3, 1.1, 1],
      [-1.62, 2.4, 0.9, 0.3, 1, 1.1],
      [2.5, 1.4, 1, 0.2, 1.1, 1.1],
      [1.9, 2.2, 0.95, -0.4, 1, 1],
    ])
      house(out, at(az, back, size, turn), w, d, 0.52 + r() * 0.14, 0.42 + r() * 0.16);

    const walls = shape({ position: [out.position, 3], normal: [out.normal, 3], aKind: [out.kind, 2] }, out.index);
    const lay = (flip: number) => {
      const m = new Mesh(
        walls,
        paint({
          vertex: `
in vec3 position;
in vec3 normal;
in vec2 aKind;
uniform float uFlip;
out vec3 vAt;
flat out vec3 vN;
flat out vec2 vKind;
void main() {
  vAt = position;
  vN = normal;
  vKind = aKind;
  vec3 w = position;
  w.y = uFlip < 0.0 ? min(-w.y, 0.0) : w.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`,
          fragment: `
in vec3 vAt;
flat in vec3 vN;
flat in vec2 vKind;
uniform float uFlip;
uniform float uTime;
uniform vec3 uWarm;
${AIR}
void main() {
  float sun = max(dot(vN, normalize(uSunDir)), 0.0);
  float up = vN.y * 0.5 + 0.5;
  vec3 snow = mix(mix(uSnowShade, uSnowLit, 0.4 + 0.35 * up), uSunCol, smoothstep(0.1, 0.7, sun) * 0.6);
  vec3 wall = mix(uSnowShade * 0.72, vec3(1.0, 0.95, 0.92), 0.34 + 0.14 * vKind.y) * (0.78 + 0.22 * up) + uSunCol * sun * 0.3;
  // The windows light the snow and the wall under them.
  wall += vec3(1.0, 0.62, 0.3) * 0.12 * uGlow;
  vec3 dark = mix(uSnowShade * 0.42, uZenith, 0.35);
  vec3 c = vKind.x < 0.5 ? wall : vKind.x < 1.5 ? snow : vKind.x > 2.5 ? dark : vec3(1.0, 0.86, 0.54) * (0.94 + 0.14 * uGlow + 0.05 * sin(uTime * (1.0 + vKind.y) + vKind.y * 40.0));
  float haze = vKind.x > 1.5 && vKind.x < 2.5 ? 0.06 : 0.2 + 0.2 * exp(-max(vAt.y, 0.0) * 2.0);
  c = mix(c, mix(uHorizon, uLow, 0.45), haze);
  if (uFlip < 0.0) c = mix(c, uSnowShade, 0.22) * 0.92;
  outColor = vec4(c, 1.0);
}`,
          uniforms: { ...shared, uFlip: { value: flip } },
          side: DoubleSide,
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = 18;
      return m;
    };
    this.mirror = lay(-1);
    this.group.add(lay(1), this.mirror);

    // The glow round each house, and its light on the ice.
    const lights = new Points(
      shape({ position: [glow, 3], aBig: [big, 2] }),
      paint({
        vertex: `
in vec3 position;
in vec2 aBig;
uniform float uTall;
uniform float uTime;
out float vA;
void main() {
  vec4 v = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * v;
  vA = 0.92 + 0.08 * sin(uTime * 1.3 + aBig.y * 30.0);
  gl_PointSize = uTall * 3.6 * aBig.x / -v.z;
}`,
        fragment: `
in float vA;
uniform float uGlow;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  float k = (exp(-r * r * 5.0) + exp(-r * r * 26.0) * 0.5) * (1.0 - smoothstep(0.6, 1.0, r));
  outColor = vec4(vec3(1.0, 0.56, 0.26) * k * 0.52 * uGlow * vA, 0.0);
}`,
        uniforms: shared,
        transparent: true,
        blending: AdditiveBlending,
      }),
    );
    lights.frustumCulled = false;
    lights.renderOrder = 63;
    this.group.add(lights);
  }

  mirrors(on: boolean) {
    this.mirror.visible = on;
  }
}
