import { IcosahedronGeometry, InstancedBufferAttribute, Mesh, type InstancedBufferGeometry } from "three";
import { CLAY_LIGHT } from "./figure";
import { AIR, NOTES, PRISM } from "./glsl";
import { along, BOUGHS, FOOT, TIERS, TOP } from "./grow";
import { copies, mix, paint, seeded, shape } from "./kit";
import { BALLS, type BallsId } from "./palettes";
import { SWAY, type Tree } from "./tree";

/** The balls that come with the tree: small, glossy, a little deeper in than the gifts. */
const SPOTS = (() => {
  const r = seeded(12);
  const all = BOUGHS.filter((b) => b.main && b.tier < TIERS - 1).map((b) => {
    const p = along(b, 0.8 + r() * 0.07);
    return { x: p[0], y: p[1] - 0.045, z: p[2], bough: b.id, size: mix(0.068, 0.04, b.tier / TIERS) * (0.85 + r() * 0.35), own: r() };
  });
  const taken: typeof all = [];
  const left = new Set(all);
  while (left.size && taken.length < 58) {
    let best = [...left][0];
    let far = -1;
    for (const s of left) {
      let near = 9;
      for (const t of taken) near = Math.min(near, Math.hypot(s.x - t.x, (s.y - t.y) * 1.2, s.z - t.z));
      if (near > far) {
        far = near;
        best = s;
      }
    }
    left.delete(best);
    taken.push(best);
  }
  return taken;
})();

/** A ball of few knots, each of them shared by the faces round it. */
function ball() {
  const from = new IcosahedronGeometry(1, 2);
  const p = from.getAttribute("position");
  const known = new Map<string, number>();
  const position: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e3)).join();
    let n = known.get(key);
    if (n === undefined) {
      known.set(key, (n = position.length / 3));
      position.push(p.getX(i), p.getY(i), p.getZ(i));
    }
    index.push(n);
  }
  from.dispose();
  return shape({ position: [position, 3] }, index);
}

export class Balls {
  readonly mesh: Mesh;
  private readonly own: InstancedBufferGeometry;
  private readonly on = { value: 0 };
  private now: BallsId = "ninguna";
  private next: BallsId = "ninguna";

  constructor(tree: Tree) {
    this.own = copies(
      ball(),
      {
        aAt: [SPOTS.flatMap((s) => [s.x, s.y, s.z, s.bough]), 4],
        aOwn: [SPOTS.flatMap((s) => [s.size, s.own]), 2],
        aColor: [new Float32Array(SPOTS.length * 3), 3],
      },
      SPOTS.length,
    );
    this.mesh = new Mesh(
      this.own,
      paint({
        vertex: `
in vec3 position;
in vec4 aAt;
in vec2 aOwn;
in vec3 aColor;
uniform float uOn;
out vec3 vAt;
out vec3 vN;
out vec3 vColor;
out float vNote;
${SWAY}
${NOTES}
void main() {
  float h = clamp((aAt.y - FOOT_Y) / (TOP_Y - FOOT_Y), 0.0, 1.0);
  float g = grown(0.2 + (1.0 - h) * 0.5) * clamp(uOn * 1.6 - aOwn.y * 0.6, 0.0, 1.0);
  vNote = played(h);
  vN = position;
  vec4 w = modelMatrix * vec4(swayed(aAt.xyz, aAt.w) + position * aOwn.x * g * (1.0 + 0.12 * vNote), 1.0);
  vAt = w.xyz;
  vColor = aColor;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
          .replaceAll("FOOT_Y", FOOT.toFixed(2))
          .replaceAll("TOP_Y", TOP.toFixed(2)),
        fragment: `
in vec3 vAt;
in vec3 vN;
in vec3 vColor;
in float vNote;
${AIR}
${PRISM}
${CLAY_LIGHT}
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(uEye - vAt);
  vec3 c = lit(vColor, n, vAt, 0.92, 1.0, 0.0);
  float edge = 1.0 - max(dot(n, v), 0.0);
  c += prism(edge * 0.9 + n.y * 0.3) * edge * edge * 0.3 + vColor * vNote * 0.5;
  outColor = vec4(c, 1.0);
}`,
        uniforms: { ...tree.moves, uOn: this.on, uTreeLight: { value: 0.35 } },
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  set(id: BallsId, instant = false) {
    this.next = id;
    if (instant) this.dye();
  }

  private dye() {
    this.now = this.next;
    const all = BALLS[this.now];
    if (!all.length) return;
    const c = this.own.getAttribute("aColor") as InstancedBufferAttribute;
    SPOTS.forEach((s, i) => c.setXYZ(i, ...all[Math.floor(s.own * 997) % all.length]));
    c.needsUpdate = true;
  }

  step(dt: number) {
    const to = this.now === this.next && this.now !== "ninguna" ? 1 : 0;
    this.on.value += (to - this.on.value) * (1 - Math.exp(-dt * (to ? 4 : 9)));
    if (this.now !== this.next && this.on.value < 0.06) this.dye();
    this.mesh.visible = this.on.value > 0.02;
  }
}
