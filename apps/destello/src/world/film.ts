import { BufferAttribute, BufferGeometry, CanvasTexture, LinearFilter, LinearMipmapLinearFilter } from "three";
import { CLAY_LIGHT } from "./figure";
import { AIR, PRISM } from "./glsl";
import { shape } from "./kit";

/*
 * A snapshot. To whoever passes by it is sealed: foil of its own colour, with
 * a star on it. The picture is there only for whoever may see it, and comes up
 * slowly, as on instant film. The peg and the loop are of clay, like all that
 * hangs (see trinkets.ts); the paper is cut here, and the film laid over it.
 */
const PAPER = { y: -0.585, wide: 0.36, high: 0.43, thick: 0.026, round: 0.045, edge: 0.018 };
const WINDOW = { x: -0.3, y: -0.805, side: 0.6 };
const WHITE = [1, 0.988, 1, 0.3];
/** All in the open, and a sheet of paper: not clay (see gifts.ts). */
const SHEET = [1, 1, 0.5];

/** Its paper, joined to the clay it hangs by. */
const joined = new WeakMap<BufferGeometry, BufferGeometry>();
export function framed(of: BufferGeometry): BufferGeometry {
  const there = joined.get(of);
  if (there) return there;
  const { y, wide, high, thick, round, edge } = PAPER;
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  // Its outline, one corner after another.
  const line: [x: number, y: number, nx: number, ny: number][] = [];
  for (let c = 0; c < 4; c++)
    for (let i = 0; i <= 4; i++) {
      const a = ((c + i / 4) * Math.PI) / 2;
      const sx = c === 0 || c === 3 ? 1 : -1;
      const sy = c < 2 ? 1 : -1;
      line.push([sx * (wide - round) + Math.cos(a) * round, y + sy * (high - round) + Math.sin(a) * round, Math.cos(a), Math.sin(a)]);
    }
  const n = line.length;
  // From the front to the back: a face, its soft edge, its side, and the same again.
  for (const [z, into, facing] of [
    [thick, edge, 1],
    [thick - edge, 0, 0],
    [edge - thick, 0, 0],
    [-thick, edge, -1],
  ])
    for (const [px, py, nx, ny] of line) {
      position.push(px - nx * into, py - ny * into, z);
      normal.push(...(facing ? [0, 0, facing] : [nx, ny, 0]));
    }
  for (let ring = 0; ring < 3; ring++)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a = ring * n + i;
      const b = ring * n + j;
      index.push(a, a + n, b, b, a + n, b + n);
    }
  for (let i = 1; i < n - 1; i++) index.push(0, i, i + 1, 3 * n, 3 * n + i + 1, 3 * n + i);

  const count = position.length / 3;
  const with2 = (name: string, more: number[], size: number) => {
    const was = of.getAttribute(name).array;
    const all = new Float32Array(was.length + more.length);
    all.set(was);
    all.set(more, was.length);
    return new BufferAttribute(all, size);
  };
  const g = new BufferGeometry();
  const first = of.getAttribute("position").count;
  g.setAttribute("position", with2("position", position, 3));
  g.setAttribute("normal", with2("normal", normal, 3));
  g.setAttribute("aTint", with2("aTint", Array.from({ length: count }, () => WHITE).flat(), 4));
  g.setAttribute("aWay", with2("aWay", Array.from({ length: count }, () => SHEET).flat(), 3));
  g.setIndex([...of.index!.array, ...index.map((i) => i + first)]);
  g.boundingSphere = of.boundingSphere;
  joined.set(of, g);
  return g;
}

/** What it is laid on: a square, just in front of the paper. */
export const window2 = () => {
  const { x, y, side } = WINDOW;
  const z = PAPER.thick + 0.003;
  return shape({ position: [[x, y, z, x + side, y, z, x + side, y + side, z, x, y + side, z], 3] }, [0, 1, 2, 0, 2, 3]);
};

/** `HUNG` puts it where its paper is: see gifts.ts. */
export const film = (HUNG: string) => ({
  vertex: `
in vec3 position;
in vec3 aCell;
out vec2 vUv;
out vec3 vAt;
out vec3 vN;
out vec3 vColor;
out vec3 vCell;
${HUNG}
void main() {
  vec3 p = position;
  vec3 n = vec3(0.0, 0.0, 1.0);
  vec3 own = hung(p, n);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vUv = (position.xy - vec2(${WINDOW.x.toFixed(3)}, ${WINDOW.y.toFixed(3)})) / ${WINDOW.side.toFixed(3)};
  vAt = w.xyz;
  vN = n;
  vColor = aColor.rgb;
  vCell = aCell;
  gl_Position = nearer(w.xyz, uEye, own.z > 0.5 ? 0.432 : 0.012);
}`,
  fragment: `
in vec2 vUv;
in vec3 vAt;
in vec3 vN;
in vec3 vColor;
in vec3 vCell;
uniform float uTime;
uniform sampler2D uAlbum;
uniform float uSide;
uniform float uShown;
${AIR}
${PRISM}
${CLAY_LIGHT}
void main() {
  // Its corners are a little round.
  if (length(max(abs(vUv - 0.5) - 0.462, 0.0)) > 0.038) discard;
  vec3 n = normalize(vN);
  vec3 v = normalize(uEye - vAt);
  float lean = dot(v, vec3(n.z, 0.0, -n.x));
  // Sealed: the light runs over the foil as it swings.
  vec3 foil = prism(vUv.x * 0.36 + vUv.y * 0.5 + lean * 0.9 + uTime * 0.025);
  vec3 c = mix(mix(vColor, vec3(1.0), 0.36), foil, 0.46);
  vec2 s = abs(vUv - 0.5) / 0.31;
  c = mix(c, vec3(1.0), smoothstep(1.07, 0.95, pow(s.x, 0.58) + pow(s.y, 0.58)) * 0.94);
  float k = 0.0;
  if (vCell.x > -0.5) {
    // aCell: which picture, since when, and whether it comes up or goes.
    float age = uTime - vCell.y;
    k = (vCell.z > 0.0 ? smoothstep(0.0, 2.6, age) : 1.0 - smoothstep(1.1, 2.5, age)) * uShown;
    vec2 at = (vec2(mod(vCell.x, uSide), uSide - 1.0 - floor(vCell.x / uSide)) + clamp(vUv, 0.012, 0.988)) / uSide;
    vec3 p = texture(uAlbum, at).rgb;
    vec3 pale = mix(vec3(dot(p, vec3(0.3, 0.59, 0.11))), p, smoothstep(0.35, 1.0, k));
    c = mix(c, mix(vec3(0.95, 0.93, 0.98), pale, 0.2 + 0.8 * smoothstep(0.2, 1.0, k)), smoothstep(0.0, 0.4, k));
  }
  c = mix(lit(c, n, vAt, 1.0, 0.3, 0.0), c, 0.35 + 0.2 * k);
  // Glossy, as they are; and the paper's own shade along its edge.
  c += smoothstep(0.13, 0.0, abs(fract(vUv.x * 0.42 + vUv.y * 0.3 + lean * 1.2 + 0.2) - 0.5)) * mix(0.16, 0.07, k);
  vec2 q = min(vUv, 1.0 - vUv);
  c *= 0.84 + 0.16 * smoothstep(0.0, 0.055, min(q.x, q.y));
  outColor = vec4(c, 1.0);
}`,
});

/** All the pictures there are to show, laid out on one sheet: the more there are, the smaller each. */
export class Album {
  private readonly sheet = document.createElement("canvas");
  readonly texture: CanvasTexture;
  readonly side: { value: number };
  private readonly pictures: { id: string; picture: CanvasImageSource }[] = [];
  private wet = false;
  private since = 0;

  constructor(
    private readonly size: number,
    private readonly least: number,
  ) {
    this.side = { value: least };
    this.sheet.width = this.sheet.height = size;
    this.texture = new CanvasTexture(this.sheet);
    this.texture.minFilter = LinearMipmapLinearFilter;
    this.texture.magFilter = LinearFilter;
    this.texture.anisotropy = 4;
  }

  /** Lays one down, and says where. */
  put(id: string, picture: CanvasImageSource) {
    const there = this.pictures.findIndex((p) => p.id === id);
    const at = there < 0 ? this.pictures.push({ id, picture }) - 1 : there;
    this.pictures[at].picture = picture;
    const side = Math.max(this.least, Math.ceil(Math.sqrt(this.pictures.length)));
    if (side !== this.side.value) {
      this.side.value = side;
      this.pictures.forEach((_, i) => this.draw(i));
    } else this.draw(at);
    this.wet = true;
    return at;
  }

  private draw(i: number) {
    const cell = this.size / this.side.value;
    this.sheet.getContext("2d")!.drawImage(this.pictures[i].picture, (i % this.side.value) * cell, Math.floor(i / this.side.value) * cell, cell, cell);
  }

  /** Several that come at once are handed to the graphics card together. */
  dry(now: number) {
    if (!this.wet || Math.abs(now - this.since) < 0.3) return;
    this.wet = false;
    this.since = now;
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}
