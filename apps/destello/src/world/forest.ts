import {
  DoubleSide,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  Scene,
  Vector4,
  WebGLRenderTarget,
  type BufferGeometry,
  type WebGLRenderer,
} from "three";
import { AIR, TURN } from "./glsl";
import { copies, mix, paint, seeded, shape, type Uniforms } from "./kit";
import { banks, shoreAt } from "./land";

/*
 * The wood round the lake. Every fir in it is our own tree, needle by needle
 * and with the snow on its boughs, seen once from the front and kept as a
 * picture: four of them, stretched and thinned so that no two look the same.
 * What is kept is not colours but how light each spot is, how much snow lies
 * on it and which way it faces, so the wood takes the light of any sky.
 */
const CELLS = 4;
/** Width, how much it hangs, how ragged it is, and how much snow it carries. */
const FORMS = [
  [0.68, 0.02, 0.1, 1.0],
  [0.52, 0.16, 0.14, 0.85],
  [0.76, 0.06, 0.16, 1.15],
  [0.6, 0.22, 0.24, 1.0],
];

const FORM = `
uniform vec4 uForm;
uniform float uTurn;
vec3 formed(vec3 p, float bough) {
  float c = cos(uTurn);
  float s = sin(uTurn);
  p.xz = mat2(c, -s, s, c) * p.xz;
  float own = fract(sin(bough * 12.9898 + uTurn * 7.0) * 43758.5453);
  float out2 = length(p.xz);
  p.xz *= uForm.x * (1.0 - uForm.z + own * uForm.z * 1.6);
  p.y -= uForm.y * out2 * out2 + (own - 0.5) * uForm.z * 0.3 * out2;
  return p;
}`;

const PORTRAIT = {
  needle: {
    vertex: `
in vec3 position;
in vec3 aPos;
in vec4 aRot;
in vec4 aDim;
in vec4 aInfo;
out vec3 vOut;
${TURN}
${FORM}
void main() {
  float t = position.y;
  vec3 p = vec3(position.x * aDim.y * 1.5, t * aDim.x * 1.06, aDim.z * t * t);
  vec3 n = normalize(vec3(position.z * 0.42, -2.0 * aDim.z * t / max(aDim.x, 0.01), 1.0));
  vec3 w = formed(aPos + turn(aRot, p), aInfo.y);
  n = turn(aRot, n);
  float c = cos(uTurn);
  float s = sin(uTurn);
  n.xz = mat2(c, -s, s, c) * n.xz;
  if (n.z < 0.0) n = -n;
  vec3 globe = normalize(vec3(w.x, 0.3, w.z));
  n = normalize(n * 0.6 + globe * 0.8);
  float deep = aInfo.x;
  float tone = clamp(smoothstep(0.1, 1.0, deep) * (0.3 + 0.7 * t) * (0.55 + 0.55 * n.y) + (aDim.w - 0.5) * 0.16, 0.02, 1.0);
  float snow = smoothstep(0.42, 0.9, n.y * 0.8 + t * 0.35 + (aDim.w - 0.5) * 0.4) * smoothstep(0.35, 0.8, deep) * uForm.w * 0.9;
  vOut = vec3(tone, clamp(snow, 0.0, 1.0), n.x * 0.5 + 0.5);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`,
    fragment: `
in vec3 vOut;
void main() { outColor = vec4(vOut, 1.0); }`,
  },
  pad: {
    vertex: `
in vec3 position;
in vec3 aPos;
in vec4 aRot;
in vec4 aDim;
in vec4 aInfo;
out vec3 vOut;
${TURN}
${FORM}
void main() {
  vec3 p = position * aDim.xyz * vec3(1.35, 1.5, 1.2) * uForm.w;
  vec3 w = formed(aPos + turn(aRot, p), aInfo.y);
  vec3 n = turn(aRot, normalize(position / vec3(1.0, 0.7, 1.6)));
  float c = cos(uTurn);
  float s = sin(uTurn);
  n.xz = mat2(c, -s, s, c) * n.xz;
  float tone = clamp(0.62 + 0.42 * n.y + 0.1 * n.z, 0.1, 1.0) * mix(0.62, 1.0, aInfo.x);
  vOut = vec3(tone, 1.0, n.x * 0.5 + 0.5);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`,
    fragment: `
in vec3 vOut;
void main() { outColor = vec4(vOut, 1.0); }`,
  },
};

const FIR = {
  vertex: `
in vec2 position;
in vec4 aAt;
in vec4 aLook;
uniform vec3 uEye;
uniform float uFlip;
uniform float uTime;
out vec2 vUv;
out vec4 vLit;
out float vHigh;
out float vFog;
out float vOwn;
out float vNear;
${AIR}
void main() {
  vec3 to = uEye - aAt.xyz;
  to.y = 0.0;
  to = normalize(to);
  vec3 side = vec3(to.z, 0.0, -to.x);
  float h = position.y;
  vec3 w = aAt.xyz + side * position.x * aAt.w * aLook.x;
  w.y += h * aAt.w;
  // The wind bends them ever so slightly, each at its own time.
  w += side * sin(uTime * 0.6 + aLook.y * 30.0) * 0.012 * h * h * aAt.w;
  vHigh = w.y;
  w.y = uFlip < 0.0 ? min(-w.y, 0.0) : w.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  float mirrored = aLook.w;
  vUv = vec2((aLook.z + 0.5 + position.x * mirrored) / ${CELLS}.0, h);
  vec3 l = normalize(uSunDir);
  // How the low sun meets it: from the side, from the front, from above; and the light of our own tree.
  float home = dot(side, normalize(vec3(-aAt.x, 0.0, -aAt.z)));
  float way = sign(mirrored);
  vLit = vec4(dot(side, l) * way, dot(to, l), home * way, exp(-max(length(aAt.xz) - 9.0, 0.0) * 0.16));
  vFog = clamp((length(aAt.xz) - 12.0) / 20.0, 0.0, 1.0);
  vOwn = aLook.y;
  // One that would stand right before the eye, or between it and our tree, steps out of the picture.
  vec2 there = aAt.xz - uEye.xz;
  float off = dot(normalize(there), normalize(-uEye.xz));
  vNear = smoothstep(4.3, 5.6, length(there)) * (1.0 - smoothstep(0.93, 0.965, off) * (1.0 - smoothstep(-2.6, -1.2, length(there) - length(uEye.xz))));
}`,
  fragment: `
in vec2 vUv;
in vec4 vLit;
in float vHigh;
in float vFog;
in float vOwn;
in float vNear;
uniform sampler2D uFirs;
uniform vec3 uWoodDark;
uniform vec3 uWoodLight;
uniform vec3 uWarm;
uniform float uShine;
uniform float uFlip;
${AIR}
void main() {
  vec4 t = texture(uFirs, vUv);
  if (t.a * vNear < 0.02) discard;
  vec3 d = t.rgb / t.a;
  float x = d.b * 2.0 - 1.0;
  float z = sqrt(max(1.0 - x * x, 0.0));
  float sun = clamp(x * vLit.x * 1.1 + z * max(vLit.y, -0.4) + 0.14, 0.0, 1.0);
  vec3 needle = mix(uWoodDark, uWoodLight, d.r * (0.8 + 0.4 * vOwn));
  needle += uSunCol * sun * d.r * 0.34;
  vec3 snow = mix(uSnowShade * 0.8, mix(uSnowShade, uSnowLit, 0.78), d.r);
  snow = mix(snow, mix(uSunCol, uLow, 0.22) * (0.66 + 0.42 * d.r), smoothstep(0.14, 0.76, sun) * (0.34 + 0.62 * d.r));
  vec3 c = mix(needle, snow, d.g);
  // Our tree shines on the side of them that looks to it.
  c += uWarm * clamp(x * vLit.z * 0.7 + 0.45, 0.0, 1.0) * vLit.w * (0.05 + 0.1 * uShine) * uGlow * (0.35 + d.r);
  vec3 air = mix(uHorizon, uLow, 0.45);
  float fog = clamp(vFog * 0.72 + exp(-max(vHigh, 0.0) * 1.9) * 0.36, 0.0, 0.92);
  c = mix(c, air, fog);
  if (uFlip < 0.0) c = mix(c, uSnowShade, 0.25) * 0.9;
  outColor = vec4(c, 1.0) * t.a * vNear;
}`,
};

type Fir = { x: number; y: number; z: number; tall: number; wide: number; form: number; own: number };

/** Where they stand: big ones on the points of the shore, woods behind them, and a dark fringe up the hills. */
function plant(): Fir[] {
  const r = seeded(41);
  const list: Fir[] = [];
  const add = (az: number, far: number, tall: number) => {
    list.push({
      x: Math.sin(az) * far,
      y: banks(az, far) - 0.03 * tall,
      z: -Math.cos(az) * far,
      tall,
      wide: 0.94 + r() * 0.16,
      form: Math.floor(r() * CELLS),
      own: r(),
    });
  };
  // How thick the wood is in each direction: open behind the tree, open at the village.
  const thick = (az: number) => {
    const wave = 0.5 + 0.5 * Math.sin(az * 4 + 2.6) * Math.cos(az * 2.3 - 0.4);
    const gap = Math.exp(-(((az - 0.02) / 0.1) ** 2)) * 0.75 + Math.exp(-(((az - 0.47) / 0.13) ** 2)) * 0.95;
    return Math.max(0.05, wave * 0.75 + 0.35 - gap);
  };
  for (let i = 0; i < 2600 && list.length < 300; i++) {
    const az = (r() - 0.5) * Math.PI * 2;
    if (r() > thick(az)) continue;
    const back = Math.pow(r(), 1.5);
    const far = shoreAt(az) + 0.7 + back * 13;
    const tall = mix(2.5, 1.7, back) * (0.62 + r() * 0.75) + (r() < 0.08 ? 0.9 : 0);
    add(az, far, tall);
  }
  // The grown ones, close to the water, that frame the picture.
  for (const [az, tall] of [
    [-0.62, 5.1],
    [-0.5, 3.9],
    [-0.7, 3.4],
    [-0.31, 3.0],
    [0.68, 5.4],
    [0.78, 4.2],
    [0.6, 3.2],
    [0.27, 2.7],
    [1.15, 4.6],
    [1.6, 5],
    [2.1, 4.4],
    [2.7, 5.2],
    [-1.2, 5],
    [-1.75, 4.5],
    [-2.3, 5.1],
    [-2.8, 4.3],
  ])
    add(az, shoreAt(az) + 0.45 + r() * 0.5, tall);
  // Furthest first: they are laid over each other like cut paper.
  return list.sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z));
}

export class Forest {
  readonly group = new Group();
  private readonly mirror: Mesh;
  private readonly picture: WebGLRenderTarget;
  private ready = false;

  constructor(
    shared: Uniforms,
    private readonly from: { needles: BufferGeometry; pads: BufferGeometry },
    size: number,
  ) {
    this.picture = new WebGLRenderTarget(size * CELLS, size * 2, {
      samples: 4,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
    });
    this.picture.texture.anisotropy = 2;
    const firs = plant();
    const card = shape({ position: [[-0.25, 0, 0.25, 0, 0.25, 1, -0.25, 1], 2] }, [0, 1, 2, 0, 2, 3]);
    // The picture is half as wide as it is tall: x is kept within its cell.
    const wood = copies(
      card,
      {
        aAt: [firs.flatMap((f) => [f.x, f.y, f.z, f.tall]), 4],
        aLook: [firs.flatMap((f) => [f.wide, f.own, f.form, f.own > 0.5 ? 2 : -2]), 4],
      },
      firs.length,
    );
    const own = { ...shared, uFirs: { value: this.picture.texture } };
    const lay = (flip: number, order: number) => {
      const m = new Mesh(wood, paint({ ...FIR, uniforms: { ...own, uFlip: { value: flip } }, side: DoubleSide, transparent: true, over: true }));
      m.frustumCulled = false;
      m.renderOrder = order;
      return m;
    };
    this.mirror = lay(-1, 54);
    this.group.add(this.mirror, lay(1, 62));
  }

  /** Takes the four portraits, once (and again if the phone has lost them). */
  prepare(renderer: WebGLRenderer) {
    if (this.ready) return;
    this.ready = true;
    const camera = new OrthographicCamera(-0.95, 0.95, 4.0, 0.2, -5, 5);
    const scene = new Scene();
    const form = { value: new Vector4() };
    const turn = { value: 0 };
    const uniforms = { uForm: form, uTurn: turn };
    const a = new Mesh(this.from.needles, paint({ ...PORTRAIT.needle, uniforms, side: DoubleSide }));
    const b = new Mesh(this.from.pads, paint({ ...PORTRAIT.pad, uniforms, side: DoubleSide }));
    a.frustumCulled = b.frustumCulled = false;
    scene.add(a, b);
    const before = renderer.getRenderTarget();
    const color = renderer.getClearAlpha();
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(this.picture);
    renderer.clear();
    const w = this.picture.width / CELLS;
    renderer.autoClear = false;
    for (let i = 0; i < CELLS; i++) {
      form.value.fromArray(FORMS[i]);
      turn.value = 0.7 + i * 1.9;
      this.picture.viewport.set(i * w, 0, w, this.picture.height);
      renderer.setRenderTarget(this.picture);
      renderer.render(scene, camera);
    }
    renderer.autoClear = true;
    this.picture.viewport.set(0, 0, this.picture.width, this.picture.height);
    renderer.setClearAlpha(color);
    renderer.setRenderTarget(before);
    a.material.dispose();
    b.material.dispose();
  }

  repaint() {
    this.ready = false;
  }

  mirrors(on: boolean) {
    this.mirror.visible = on;
  }

  dispose() {
    this.picture.dispose();
  }
}
