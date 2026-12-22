import { InstancedBufferAttribute, Mesh, type InstancedBufferGeometry } from "three";
import { AIR } from "./glsl";
import { copies, paint, shape, type Uniforms } from "./kit";
import { GROUND } from "./land";

/*
 * Marks on the snow: the shade under whatever stands on it, and the warm pool
 * round whatever burns. All of them are laid at once, each on the slope of
 * the mound where it falls.
 */
const MOST = 40;

export class Marks {
  readonly mesh: Mesh;
  private readonly at = new Float32Array(MOST * 4);
  private readonly look = new Float32Array(MOST * 4);
  private readonly own: InstancedBufferGeometry;
  private n = 0;

  constructor(shared: Uniforms) {
    const n = 5;
    const p: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.push((i / n) * 2 - 1, (j / n) * 2 - 1);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i;
        index.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
      }
    this.own = copies(shape({ position: [p, 2] }, index), { aAt: [this.at, 4], aLook: [this.look, 4] }, 0);
    this.mesh = new Mesh(
      this.own,
      paint({
        vertex: `
in vec2 position;
in vec4 aAt;
in vec4 aLook;
uniform vec3 uEye;
out vec2 vUv;
out vec4 vLook;
${GROUND}
void main() {
  vUv = position;
  vLook = aLook;
  float c = cos(aAt.w);
  float s = sin(aAt.w);
  // Turned as anything else that stands here is: about the vertical, from z to x.
  vec2 p = mat2(c, -s, s, c) * (position * vec2(aAt.z, aAt.z * aLook.w));
  p += aAt.xy;
  // Laid over the snow, never fighting with it.
  gl_Position = nearer(vec3(p.x, ground(p) + 0.01, p.y), uEye, 0.05);
}`,
        fragment: `
in vec2 vUv;
in vec4 vLook;
uniform float uTime;
uniform vec3 uWarm;
${AIR}
void main() {
  float r = dot(vUv, vUv);
  if (r > 1.0) discard;
  float k = exp(-r * 3.4) * (1.0 - r);
  // Shade when it is dark (x > 0), light when it burns (y > 0).
  float shade = k * vLook.x;
  float flick = 0.88 + 0.08 * sin(uTime * 7.0 + vLook.z * 40.0) + 0.05 * sin(uTime * 13.0 + vLook.z * 90.0);
  vec3 light = mix(uWarm, vec3(1.0, 0.6, 0.24), 0.45) * k * vLook.y * flick * (0.35 + 0.65 * uGlow);
  outColor = vec4(uSnowShade * 0.5 * shade + light, shade);
}`,
        uniforms: shared,
        transparent: true,
        over: true,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 61.5;
  }

  /** Starts over: what is laid from here on is all there is. */
  clear() {
    this.n = 0;
  }

  lay(x: number, z: number, wide: number, o: { dark?: number; light?: number; long?: number; turn?: number }) {
    if (this.n >= MOST || wide < 0.01) return;
    const i = this.n++ * 4;
    this.at.set([x, z, wide, o.turn ?? 0], i);
    this.look.set([o.dark ?? 0, o.light ?? 0, Math.abs(Math.sin(x * 9 + z * 5)), o.long ?? 1], i);
  }

  done() {
    this.own.instanceCount = this.n;
    (this.own.getAttribute("aAt") as InstancedBufferAttribute).needsUpdate = true;
    (this.own.getAttribute("aLook") as InstancedBufferAttribute).needsUpdate = true;
  }
}
