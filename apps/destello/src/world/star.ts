import { AdditiveBlending, DoubleSide, Group, Mesh, PlaneGeometry, type BufferGeometry } from "three";
import { Figure } from "./figure";
import { PRISM } from "./glsl";
import { TOP } from "./grow";
import { smooth, paint, shape, type Uniforms } from "./kit";

/*
 * The star on top, which is also the mark of the place: four long points and
 * four short ones, cut like a gem. It lights before anything else does, and
 * everything else lights from it.
 */

/** How far the star reaches in a direction: a long point every quarter turn, a short one between. */
export function reachOf(a: number) {
  const four = (t: number, p: number) => Math.pow(Math.pow(Math.abs(Math.cos(t)), p) + Math.pow(Math.abs(Math.sin(t)), p), -1 / p);
  return Math.max(four(a, 0.52), 0.52 * four(a + Math.PI / 4, 0.62));
}

function gem(size: number, thick: number) {
  const n = 64;
  const position: number[] = [];
  const index: number[] = [];
  const ring = (k: number, z: number) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = reachOf(a) * size * k;
      position.push(Math.sin(a) * r, Math.cos(a) * r * 1.16, z);
    }
  };
  position.push(0, 0, thick, 0, 0, -thick);
  ring(1, 0);
  for (let i = 0; i < n; i++) {
    const a = 2 + i;
    const b = 2 + ((i + 1) % n);
    index.push(0, b, a, 1, a, b);
  }
  return shape({ position: [position, 3] }, index);
}

export class Star {
  readonly group = new Group();
  readonly gem: Mesh;
  private readonly halo: Mesh;
  private readonly aura: Mesh;

  private other: Figure | null = null;

  constructor(private readonly shared: Uniforms) {
    this.gem = new Mesh(
      gem(0.3, 0.075),
      paint({
        vertex: `
in vec3 position;
out vec3 vAt;
out vec3 vP;
void main() {
  vP = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vAt = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
        fragment: `
in vec3 vAt;
in vec3 vP;
uniform vec3 uEye;
uniform float uTime;
uniform float uStarGlow;
${PRISM}
void main() {
  vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)));
  vec3 v = normalize(uEye - vAt);
  if (dot(n, v) < 0.0) n = -n;
  float r = length(vP.xy) / 0.3;
  float lit = dot(n, normalize(vec3(-0.45, 0.65, 0.7))) * 0.5 + 0.5;
  vec3 c = mix(vec3(1.0, 0.76, 0.42), vec3(1.0, 0.97, 0.88), smoothstep(0.25, 0.85, lit));
  c = mix(c, prism(lit * 1.1 + n.x * 0.4 + uTime * 0.03) * 1.08, 0.2 + 0.16 * r);
  c = mix(c, vec3(1.0, 0.99, 0.94), exp(-r * r * 11.0) * uStarGlow);
  c *= 0.55 + 0.47 * uStarGlow;
  outColor = vec4(c, 1.0);
}`,
        uniforms: shared,
        side: DoubleSide,
      }),
    );
    this.group.position.y = TOP + 0.2;
    this.group.add(this.gem);

    const board = `
in vec3 position;
out vec2 vUv;
uniform float uSize;
uniform float uBack;
void main() {
  vUv = position.xy * 2.0;
  vec4 c = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  c.xy += position.xy * uSize * length(modelMatrix[0].xyz);
  c.z -= uBack;
  gl_Position = projectionMatrix * c;
}`;
    const plane = new PlaneGeometry(1, 1);
    this.halo = new Mesh(
      plane,
      paint({
        vertex: board,
        fragment: `
in vec2 vUv;
uniform float uTime;
uniform float uGlow;
uniform float uStarGlow;
uniform float uBeat;
void main() {
  float r = length(vUv);
  float fade = 1.0 - smoothstep(0.55, 1.0, r);
  float a = atan(vUv.y, vUv.x);
  float beams = pow(abs(cos(a * 4.0 + sin(uTime * 0.23) * 0.4)), 26.0) * 0.5 + pow(abs(cos(a * 7.0 - uTime * 0.11)), 40.0) * 0.32;
  float soft = exp(-r * 5.0) * 0.5 + exp(-r * 12.0) * 0.42;
  float lines = exp(-abs(vUv.x) * 62.0) * exp(-abs(vUv.y) * 3.4) + exp(-abs(vUv.y) * 62.0) * exp(-abs(vUv.x) * 4.6);
  float k = (soft + beams * exp(-r * 4.2) * 0.55 + lines * 0.6) * fade * uStarGlow * (0.94 + 0.05 * sin(uTime * 2.1) + 0.22 * uBeat);
  vec3 c = mix(vec3(1.0, 0.62, 0.66), vec3(1.0, 0.92, 0.74), exp(-r * 5.0));
  outColor = vec4(c * k * (0.3 + 0.7 * uGlow), 0.0);
}`,
        uniforms: { ...shared, uSize: { value: 3.3 }, uBack: { value: 0.14 } },
        transparent: true,
        blending: AdditiveBlending,
      }),
    );
    this.halo.renderOrder = 82;
    this.halo.frustumCulled = false;
    this.group.add(this.halo);

    // The light the whole tree gives off, behind it.
    this.aura = new Mesh(
      plane,
      paint({
        vertex: board,
        fragment: `
in vec2 vUv;
uniform vec3 uWarm;
uniform float uGlow;
uniform float uShine;
uniform float uLit;
uniform float uBeat;
void main() {
  vec2 p = vUv * vec2(1.25, 0.94) + vec2(0.0, 0.14);
  float r = length(p);
  float k = exp(-r * r * 4.2) * (1.0 - smoothstep(0.7, 1.0, r));
  outColor = vec4(uWarm * k * uGlow * uLit * (0.2 + 0.24 * uShine + 0.12 * uBeat), 0.0);
}`,
        uniforms: { ...shared, uSize: { value: 6.4 }, uBack: { value: 0 } },
        transparent: true,
        blending: AdditiveBlending,
      }),
    );
    this.aura.position.set(0, -2.1, 0);
    this.aura.renderOrder = 70;
    this.aura.frustumCulled = false;
    this.group.add(this.aura);
  }

  /** Puts something else on top instead of the star, or the star again. */
  wear(of: BufferGeometry | null) {
    if (this.other) {
      this.group.remove(this.other.mesh);
      this.other.dispose();
      this.other = null;
    }
    this.gem.visible = !of;
    if (!of) return;
    this.other = new Figure(this.shared, of, [], 0);
    this.other.mesh.scale.setScalar(1.16);
    this.group.add(this.other.mesh);
  }

  step(time: number) {
    const a = Math.sin(time * 0.5) * 0.42;
    // It is not there until it is lit, and it swells while it flares up.
    const glow = this.shared.uStarGlow.value as number;
    const s = Math.max(0.001, smooth(0, 0.5, glow) * (1 + 0.3 * Math.max(0, glow - 1)));
    this.gem.rotation.y = a + (1 - Math.min(1, glow)) * 3;
    this.gem.scale.setScalar(s);
    if (this.other) {
      this.other.mesh.rotation.y = a * 0.8 + (1 - Math.min(1, glow)) * 3;
      this.other.mesh.scale.setScalar(1.16 * s);
    }
  }
}
