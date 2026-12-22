import { AdditiveBlending, DoubleSide, Group, Mesh, PlaneGeometry, Points, Vector3 } from "three";
import type { AroundId } from "./ids";
import { Figure } from "./figure";
import { AIR, NOISE } from "./glsl";
import { paint, seeded, shape, type Uniforms } from "./kit";
import type { Kiln } from "./kiln";
import { ground } from "./land";
import type { Marks } from "./marks";

/*
 * What is laid out round the tree: a toy train on its rails, a heap of
 * presents, lanterns on the snow, a campfire, a sled.
 */

const RAIL = 1.43;
const CAR = 0.42;

/** Two rails and their sleepers, following the snow. */
function rails(shared: Uniforms) {
  const position: number[] = [];
  const kind: number[] = [];
  const index: number[] = [];
  const n = 112;
  for (const r of [RAIL - 0.066, RAIL + 0.066]) {
    const from = position.length / 3;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const y = ground(s * r, c * r) + 0.006;
      for (const [dr, dy] of [
        [-0.0085, 0],
        [-0.0085, 0.021],
        [0.0085, 0.021],
        [0.0085, 0],
      ]) {
        position.push(s * (r + dr), y + dy, c * (r + dr));
        kind.push(dy > 0 ? 1 : 0.45);
      }
      if (i < n)
        for (let k = 0; k < 3; k++) {
          const a0 = from + i * 4 + k;
          index.push(a0, a0 + 1, a0 + 4, a0 + 1, a0 + 5, a0 + 4);
        }
    }
  }
  const ties = 58;
  for (let i = 0; i < ties; i++) {
    const a = (i / ties) * Math.PI * 2;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const from = position.length / 3;
    const y = ground(s * RAIL, c * RAIL) + 0.004;
    for (const [dr, dt] of [
      [-0.098, -0.02],
      [0.098, -0.02],
      [0.098, 0.02],
      [-0.098, 0.02],
    ]) {
      position.push(s * (RAIL + dr) + c * dt, y + 0.006, c * (RAIL + dr) - s * dt);
      kind.push(0);
    }
    index.push(from, from + 1, from + 2, from, from + 2, from + 3);
  }
  const m = new Mesh(
    shape({ position: [position, 3], aKind: [kind, 1] }, index),
    paint({
      vertex: `
in vec3 position;
in float aKind;
uniform vec3 uEye;
out float vKind;
out vec3 vAt;
void main() {
  vKind = aKind;
  vAt = position;
  gl_Position = nearer(position, uEye, 0.04);
}`,
      fragment: `
in float vKind;
in vec3 vAt;
uniform float uOn;
uniform vec3 uWarm;
uniform float uShine;
${AIR}
void main() {
  vec3 wood = mix(vec3(0.62, 0.36, 0.44), uSnowShade, 0.35);
  vec3 gold = mix(vec3(0.86, 0.6, 0.42), vec3(1.0, 0.9, 0.66), smoothstep(0.4, 1.0, vKind));
  vec3 c = vKind < 0.1 ? wood : gold;
  c = c * mix(uSnowShade, vec3(1.0), 0.72) + uWarm * 0.12 * uShine;
  // It is laid all the way round, one length after the other.
  float a = atan(vAt.x, vAt.z) / 6.2831853 + 0.5;
  if (a > uOn) discard;
  outColor = vec4(c, 1.0);
}`,
      uniforms: { ...shared, uOn: { value: 0 } },
      side: DoubleSide,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 62.4;
  return m;
}

class Train {
  readonly group = new Group();
  private cars: Figure[] = [];
  private rail: Mesh;
  private run = 0.4;
  private speed = 0;
  private puffAt = 0;
  on = 0;
  want = false;
  /** Where its chimney is, for the smoke. */
  readonly smoke: [number, number, number] = [0, 0, 0];

  constructor(
    private readonly shared: Uniforms,
    kiln: Kiln,
  ) {
    this.rail = rails(shared);
    this.group.add(this.rail);
    void Promise.all((["engine", "wagon:0", "wagon:1", "wagon:2"] as const).map((id) => kiln.bake(id))).then((all) => {
      this.cars = all.map((g) => new Figure(shared, g, [], 0.5));
      for (const c of this.cars) this.group.add(c.mesh);
    });
  }

  step(dt: number, marks: Marks, puff: (at: [number, number, number]) => void) {
    this.on += ((this.want ? 1 : 0) - this.on) * (1 - Math.exp(-dt * 2.6));
    this.group.visible = this.on > 0.01;
    if (!this.group.visible) return;
    const uOn = (this.rail.material as unknown as { uniforms: Uniforms }).uniforms.uOn;
    uOn.value = Math.min(1.01, this.on * 1.1);
    this.speed += ((this.want ? 0.34 : 0) - this.speed) * (1 - Math.exp(-dt * 0.9));
    this.run += (this.speed / RAIL) * dt;
    const time = this.shared.uTime.value as number;
    this.cars.forEach((c, i) => {
      const a = this.run - (i * CAR + (i ? 0.05 : 0)) / RAIL;
      const x = Math.sin(a) * RAIL;
      const z = Math.cos(a) * RAIL;
      const m = c.mesh;
      const up = Math.min(1, Math.max(0, this.on * 1.6 - 0.35 - i * 0.05));
      m.position.set(x, ground(x, z) + 0.026 + Math.abs(Math.sin(time * 9 + i * 1.7)) * 0.0035, z);
      m.rotation.set(0, a + Math.PI / 2, Math.sin(time * 6 + i * 2.1) * 0.012);
      m.scale.setScalar(Math.max(0.001, up));
      marks.lay(x, z, 0.16 * up, { dark: 0.8, long: 1.7, turn: a + Math.PI / 2 });
      if (i === 0) {
        // Its lamp, on the snow ahead of it.
        marks.lay(Math.sin(a + 0.27) * RAIL, Math.cos(a + 0.27) * RAIL, 0.3 * up, { light: 0.6 });
        this.smoke[0] = x + Math.cos(a) * 0.12;
        this.smoke[1] = m.position.y + 0.37;
        this.smoke[2] = z - Math.sin(a) * 0.12;
        if (time > this.puffAt && up > 0.9) {
          this.puffAt = time + 0.34;
          puff(this.smoke);
        }
      }
    });
  }
}

/** The fire itself: tongues of light on an upright card. */
function flame(shared: Uniforms, on: { value: number }) {
  const m = new Mesh(
    new PlaneGeometry(1, 1),
    paint({
      vertex: `
in vec3 position;
uniform vec3 uFire;
uniform vec3 uEye;
uniform float uOn;
out vec2 vUv;
void main() {
  vUv = vec2(position.x * 2.0, position.y + 0.5);
  vec3 to = uEye - uFire;
  to.y = 0.0;
  to = normalize(to);
  vec3 side = vec3(to.z, 0.0, -to.x);
  vec3 w = uFire + side * position.x * 0.6 * uOn + vec3(0.0, vUv.y * 0.56 * uOn, 0.0) + to * 0.05;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`,
      fragment: `
in vec2 vUv;
uniform float uTime;
uniform float uOn;
${NOISE}
void main() {
  vec2 p = vUv;
  float t = uTime * 1.35;
  float n = noise(vec2(p.x * 2.6, p.y * 2.4 - t * 1.5)) * 0.62 + noise(vec2(p.x * 6.0 + 4.0, p.y * 5.0 - t * 2.6)) * 0.38;
  p.x += (n - 0.5) * 0.62 * p.y;
  float body = 1.0 - abs(p.x) / (0.78 * pow(max(1.0 - p.y, 0.0), 0.62) * smoothstep(-0.06, 0.24, p.y) + 0.001);
  float h = body - p.y * 0.26 + (n - 0.5) * 0.8;
  float k = smoothstep(0.02, 0.34, h);
  vec3 c = mix(vec3(1.0, 0.3, 0.32), vec3(1.0, 0.56, 0.2), smoothstep(0.05, 0.42, h));
  c = mix(c, vec3(1.0, 0.88, 0.46), smoothstep(0.34, 0.8, h));
  c = mix(c, vec3(1.0, 0.99, 0.88), smoothstep(0.78, 1.15, h + (0.3 - p.y) * 0.5));
  float soft = exp(-dot(vUv - vec2(0.0, 0.28), (vUv - vec2(0.0, 0.28)) * vec2(1.0, 1.7)) * 4.2) * 0.4 * (1.0 - smoothstep(0.5, 1.0, length((vUv - vec2(0.0, 0.4)) * vec2(1.0, 1.4))));
  outColor = vec4((c * k + vec3(1.0, 0.45, 0.2) * soft) * uOn, k * 0.75 * uOn);
}`,
      uniforms: { ...shared, uOn: on, uFire: { value: [0.02, ground(0.02, 2.02) + 0.03, 2.02] } },
      side: DoubleSide,
      transparent: true,
      over: true,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 71.5;
  return m;
}

/** Sparks going up from the fire, one after the other. */
function embers(shared: Uniforms, on: { value: number }) {
  const r = seeded(8);
  const own: number[] = [];
  const at: number[] = [];
  for (let i = 0; i < 26; i++) {
    at.push((r() - 0.5) * 0.18, 0, (r() - 0.5) * 0.18);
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
uniform float uOn;
uniform vec3 uFire;
out float vA;
void main() {
  float k = fract(uTime * (0.26 + 0.2 * aOwn.y) + aOwn.x);
  vec3 p = uFire + position + vec3(sin(k * 7.0 + aOwn.x * 40.0) * 0.12 * k, 0.12 + k * 1.15, cos(k * 6.0 + aOwn.y * 40.0) * 0.1 * k);
  vec4 v = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * v;
  vA = (1.0 - k) * smoothstep(0.0, 0.1, k) * uOn;
  gl_PointSize = max(uTall * 0.03 / -v.z, 1.6 * uPixel);
}`,
      fragment: `
in float vA;
void main() {
  float r = length(gl_PointCoord * 2.0 - 1.0);
  outColor = vec4(vec3(1.0, 0.66, 0.3) * (1.0 - smoothstep(0.2, 1.0, r)) * vA, 0.0);
}`,
      uniforms: { ...shared, uOn: on, uFire: { value: [0.02, ground(0.02, 2.02), 2.02] } },
      transparent: true,
      blending: AdditiveBlending,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 72.5;
  return m;
}

/** The glow over each lantern on the snow. */
function candles(shared: Uniforms, at: [number, number][], on: { value: number }) {
  const m = new Points(
    shape({ position: [at.flatMap(([x, z]) => [x, ground(x, z) + 0.13, z]), 3] }),
    paint({
      vertex: `
in vec3 position;
uniform float uTall;
uniform float uPixel;
uniform float uOn;
uniform float uTime;
out float vA;
void main() {
  vec4 v = viewMatrix * vec4(position, 1.0);
  v.xyz *= 1.0 - 0.06 / -v.z;
  gl_Position = projectionMatrix * v;
  vA = uOn * (0.88 + 0.08 * sin(uTime * 7.0 + position.x * 30.0) + 0.06 * sin(uTime * 11.0 + position.z * 50.0));
  gl_PointSize = clamp(uTall * 0.6 / -v.z, 4.0, 130.0 * uPixel);
}`,
      fragment: `
in float vA;
uniform float uGlow;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot(p, p);
  if (r > 1.0) discard;
  float k = exp(-r * 6.0) * 0.55 * (1.0 - r) + exp(-r * 30.0) * 0.4;
  outColor = vec4(vec3(1.0, 0.68, 0.32) * k * vA * (0.4 + 0.6 * uGlow), 0.0);
}`,
      uniforms: { ...shared, uOn: on },
      transparent: true,
      blending: AdditiveBlending,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 74;
  return m;
}

/** Thirteen lanterns: a ring open at the front, where one walks in. */
export const LANTERNS: [number, number][] = Array.from({ length: 13 }, (_, i) => {
  const a = 0.36 + (i / 12) * (Math.PI * 2 - 0.72);
  return [Math.sin(a) * 2.28, Math.cos(a) * 2.28];
});

type Slot = {
  id: Exclude<AroundId, "tren">;
  on: { value: number };
  want: boolean;
  made: boolean;
  figures: { figure: Figure; x: number; z: number; turn: number; size: number }[];
  lights: (Mesh | Points)[];
};

export class Around {
  readonly group = new Group();
  readonly train: Train;
  private readonly slots: Slot[] = (["regalos", "farolitos", "fogata", "trineo"] as const).map((id) => ({
    id,
    on: { value: 0 },
    want: false,
    made: false,
    figures: [],
    lights: [],
  }));

  constructor(
    private readonly shared: Uniforms,
    private readonly kiln: Kiln,
  ) {
    this.train = new Train(shared, kiln);
    this.train.group.visible = false;
    this.group.add(this.train.group);
  }

  set(ids: AroundId[]) {
    this.train.want = ids.includes("tren");
    for (const s of this.slots) {
      s.want = ids.includes(s.id);
      if (s.want && !s.made) {
        s.made = true;
        void this.make(s);
      }
    }
  }

  private async make(s: Slot) {
    const put = async (id: "presents" | "lantern" | "firewood" | "sled", spots: [x: number, z: number, turn: number, size: number][]) => {
      const g = await this.kiln.bake(id);
      for (const [x, z, turn, size] of spots) {
        const figure = new Figure(this.shared, g, [], id === "presents" ? 0.55 : 0.8);
        figure.mesh.position.set(x, ground(x, z), z);
        figure.mesh.rotation.y = turn;
        figure.mesh.scale.setScalar(0.001);
        this.group.add(figure.mesh);
        s.figures.push({ figure, x, z, turn, size });
      }
    };
    if (s.id === "regalos")
      await put("presents", [
        [0, 0.12, 0, 1.06],
        [0.02, -0.14, Math.PI, 1],
      ]);
    if (s.id === "trineo") await put("sled", [[-1.86, 0.52, 0.66, 1.12]]);
    if (s.id === "fogata") {
      await put("firewood", [[0.02, 2.02, 0.3, 0.92]]);
      s.lights.push(flame(this.shared, s.on), embers(this.shared, s.on));
    }
    if (s.id === "farolitos") {
      await put(
        "lantern",
        LANTERNS.map(([x, z], i) => [x, z, Math.atan2(x, z) + Math.sin(i * 3.1) * 0.3, 1.05]),
      );
      s.lights.push(candles(this.shared, LANTERNS, s.on));
    }
    for (const l of s.lights) this.group.add(l);
  }

  step(dt: number, marks: Marks, puff: (at: [number, number, number]) => void) {
    this.train.step(dt, marks, puff);
    const grown = this.shared.uGrow.value as number;
    for (const s of this.slots) {
      const to = s.want && s.figures.length && grown > 0.75 ? 1 : 0;
      s.on.value += (to - s.on.value) * (1 - Math.exp(-dt * 3.4));
      const on = s.on.value;
      const shown = on > 0.01;
      for (const l of s.lights) l.visible = shown;
      s.figures.forEach((f, i) => {
        const k = Math.min(1, Math.max(0, on * 1.5 - (i / Math.max(1, s.figures.length)) * 0.5));
        const pop = k < 1 ? 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2 : 1;
        f.figure.mesh.visible = shown;
        f.figure.mesh.scale.setScalar(Math.max(0.001, f.size * pop));
        if (!shown) return;
        if (s.id === "farolitos") marks.lay(f.x, f.z, 0.62, { light: 0.55 * pop, dark: 0.12 });
        if (s.id === "trineo") marks.lay(f.x, f.z, 0.27, { dark: 0.75 * pop, long: 1.6, turn: f.turn });
        if (s.id === "regalos" && i === 0) marks.lay(0.08, 0.74, 0.78, { dark: 0.7 * pop, long: 0.36 });
        if (s.id === "fogata") {
          marks.lay(f.x, f.z, 0.36, { dark: 0.5 * pop });
          marks.lay(f.x, f.z, 1.15, { light: 0.62 * pop });
        }
      });
    }
  }

  /** What burns is laid over Hassi or under it, whichever stands nearer to the eye. */
  order(eye: Vector3, hassi: Vector3, order: number) {
    const fire = this.slots[2];
    const near = eye.distanceTo(this.at.set(0.02, 0.4, 2.02)) < eye.distanceTo(hassi);
    fire.lights.forEach((l, i) => (l.renderOrder = near ? order + 0.5 + i * 0.1 : order - 0.5 + i * 0.1));
  }
  private readonly at = new Vector3();

  /** Whether something in it keeps moving. */
  get busy() {
    return this.train.on > 0.02 || this.slots.some((s) => s.id !== "regalos" && s.on.value > 0.02);
  }
}
