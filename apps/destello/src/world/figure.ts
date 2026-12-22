import { BufferAttribute, BufferGeometry, Mesh, Quaternion, Vector3, Euler } from "three";
import { AIR, TURN } from "./glsl";
import type { Clay, V3 } from "./clay";
import { paint, type Uniforms } from "./kit";

/*
 * How clay is lit: by the open sky above, by the snow below, by the low sun,
 * and by our tree, which stands behind it. And how it moves: every corner
 * knows its bone, and each bone turns about its own place.
 */
export const BONES = 7;

export function geometry(clay: Clay) {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(clay.position, 3));
  g.setAttribute("normal", new BufferAttribute(clay.normal, 3));
  g.setAttribute("aTint", new BufferAttribute(clay.tint, 4));
  g.setAttribute("aWay", new BufferAttribute(clay.way, 3));
  g.setIndex(new BufferAttribute(clay.index, 1));
  g.computeBoundingSphere();
  return g;
}

export const CLAY_LIGHT = `
uniform vec3 uWarm;
uniform vec3 uEye;
uniform float uShine;
uniform float uLit;
uniform float uBeat;
uniform float uTreeLight;
vec3 lit(vec3 base, vec3 n, vec3 at, float open, float gloss, float glow) {
  vec3 v = normalize(uEye - at);
  vec3 l = normalize(uSunDir);
  float up = n.y * 0.5 + 0.5;
  // Light from all round: the sky from above, and as much again off the snow.
  vec3 sky = mix(uMid, vec3(1.0), 0.62);
  vec3 floor2 = mix(uSnowShade, uSnowLit, 0.66);
  vec3 dome = mix(floor2, sky, smoothstep(0.15, 0.9, up));
  vec3 c = base * dome * mix(vec3(0.5, 0.42, 0.66), vec3(1.02), open);
  // A big soft lamp, up and to the left of whoever looks: it draws the volumes.
  vec3 key = normalize(vec3(v.z, 0.0, -v.x) * -0.55 + vec3(0.0, 0.8, 0.0) + v * 0.55);
  float k = dot(n, key) * 0.5 + 0.5;
  c *= 0.74 + 0.38 * smoothstep(0.1, 0.95, k);
  float sun = max(dot(n, l) * 0.75 + 0.25, 0.0);
  c += base * uSunCol * sun * sun * 0.26 * open;
  // Our tree, behind and above.
  vec3 to = vec3(0.0, 1.5, 0.0) - at;
  float near = 1.0 / (0.55 + dot(to, to) * 0.32);
  float w = max(dot(n, normalize(to)) * 0.6 + 0.4, 0.0);
  c += base * uWarm * w * w * near * (0.34 + 0.3 * uShine + 0.24 * uBeat) * uLit * uGlow * uTreeLight;
  // The light that comes round its edge.
  float rim = pow(1.0 - max(dot(n, v), 0.0), 2.6);
  c += mix(mix(uLow, vec3(1.0), 0.35), uSunCol, sun) * rim * (0.16 + 0.34 * up) * (0.4 + 0.6 * open);
  vec3 h = normalize(key + v);
  float s = pow(max(dot(n, h), 0.0), mix(14.0, 130.0, gloss));
  c += vec3(1.0, 0.98, 0.99) * s * gloss * gloss * 0.95;
  // What is polished shows the sky and the snow round it.
  float polish = smoothstep(0.55, 1.0, gloss);
  if (polish > 0.0) {
    vec3 r = reflect(-v, n);
    vec3 round2 = r.y > 0.0 ? mix(uHorizon, uMid, smoothstep(0.0, 0.55, r.y)) : mix(uHorizon, uSnowLit, 0.6);
    round2 = mix(round2, vec3(1.0), smoothstep(0.55, 1.0, r.y) * 0.4);
    float f = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    c = mix(c, base * (0.35 + round2 * 0.95), polish * 0.5) + round2 * polish * (0.05 + 0.5 * f) * (0.4 + 0.6 * open);
  }
  return mix(c, base * 1.06, glow);
}`;

/** A figure of clay and the bones that move it. */
export class Figure {
  readonly mesh: Mesh;
  private readonly turns: Float32Array = new Float32Array(BONES * 4);
  private readonly pivots: Float32Array = new Float32Array(BONES * 3);
  readonly breath = { value: 0 };
  readonly blink = { value: 1 };
  /** How much each eye smiles: closed into an arc, the left one and the right one. */
  readonly smile = { value: [0, 0] };
  private readonly q = new Quaternion();
  private readonly e = new Euler();

  /** `eyes`: how far each of them is from the middle, and how big. */
  constructor(shared: Uniforms, of: BufferGeometry, pivots: V3[] = [], light = 1, eyes: [number, number] = [0, 1]) {
    for (let i = 0; i < BONES; i++) this.turns[i * 4 + 3] = 1;
    pivots.forEach((p, i) => this.pivots.set(p, i * 3));
    this.mesh = new Mesh(
      of,
      paint({
        vertex: `
in vec3 position;
in vec3 normal;
in vec4 aTint;
in vec3 aWay;
uniform vec4 uTurns[${BONES}];
uniform vec3 uPivots[${BONES}];
uniform float uBreath;
uniform float uBlink;
uniform vec2 uSmile;
uniform vec2 uEyes;
uniform float uFlip;
out vec3 vAt;
out vec3 vN;
out vec4 vTint;
out vec2 vWay;
${TURN}
void main() {
  int b = int(aWay.y + 0.5);
  vec3 p = position;
  vec3 n = normal;
  // The eyes close about their own middle, and go wherever the head goes.
  if (b == 4) {
    float side = p.x < 0.0 ? -1.0 : 1.0;
    float smile = p.x < 0.0 ? uSmile.x : uSmile.y;
    float u = (p.x * side - uEyes.x) / uEyes.y;
    float y = p.y - uPivots[4].y;
    // Smiling, each closes into an arc, a little wider, and its glint goes out.
    vec3 arc = vec3(side * (uEyes.x + u * uEyes.y * 1.24), y * 0.4 + uEyes.y * (0.62 - 1.35 * u * u), p.z + uEyes.y * 0.42);
    if (aWay.z > 0.5) arc = vec3(side * uEyes.x, 0.0, uPivots[4].z);
    p = mix(vec3(p.x, y * uBlink, p.z), arc, smile);
    p.y += uPivots[4].y;
  }
  if (b > 0 && b != 4) {
    p = turn(uTurns[b], p - uPivots[b]) + uPivots[b];
    n = turn(uTurns[b], n);
  }
  if (b == 4 || b == 6) {
    p = turn(uTurns[1], p - uPivots[1]) + uPivots[1];
    n = turn(uTurns[1], n);
  }
  // Breath: a little wider as it gets a little lower.
  p.y *= 1.0 + uBreath;
  p.xz *= 1.0 - uBreath * 0.55;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vAt = w.xyz;
  vN = normalize(mat3(modelMatrix) * n);
  vTint = aTint;
  vWay = vec2(aWay.x, aWay.z);
  if (uFlip < 0.0) w.y = -w.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
        fragment: `
in vec3 vAt;
in vec3 vN;
in vec4 vTint;
in vec2 vWay;
${AIR}
${CLAY_LIGHT}
void main() {
  outColor = vec4(lit(vTint.rgb, normalize(vN), vAt, vWay.x, vTint.a, vWay.y), 1.0);
}`,
        uniforms: {
          ...shared,
          uTurns: { value: this.turns },
          uPivots: { value: this.pivots },
          uBreath: this.breath,
          uBlink: this.blink,
          uSmile: this.smile,
          uEyes: { value: eyes },
          uFlip: { value: 1 },
          uTreeLight: { value: light },
        },
      }),
    );
  }

  /** Turns a bone, in radians. */
  bend(bone: number, x: number, y: number, z: number) {
    this.q.setFromEuler(this.e.set(x, y, z, "YXZ"));
    this.q.toArray(this.turns, bone * 4);
  }

  /** Points a limb: from the way it was modelled to the way it should go. */
  point(bone: number, from: Vector3, to: Vector3) {
    this.q.setFromUnitVectors(from, to);
    this.q.toArray(this.turns, bone * 4);
  }

  /** Remembers how it stands. What it gives back puts it so again. */
  keep() {
    const turns = this.turns.slice();
    const { position, rotation, scale } = this.mesh;
    const was = [position.clone(), rotation.clone(), scale.clone(), this.breath.value, this.blink.value, this.smile.value, this.mesh.visible] as const;
    return () => {
      this.turns.set(turns);
      position.copy(was[0]);
      rotation.copy(was[1]);
      scale.copy(was[2]);
      this.breath.value = was[3];
      this.blink.value = was[4];
      this.smile.value = was[5];
      this.mesh.visible = was[6];
    };
  }

  dispose() {
    (this.mesh.material as { dispose(): void }).dispose();
  }
}
