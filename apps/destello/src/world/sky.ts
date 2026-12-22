import {
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PerspectiveCamera,
  Matrix4,
  Points,
  AdditiveBlending,
  Scene,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { AIR, NOISE } from "./glsl";
import { cover, paint, seeded, shape, type Uniforms } from "./kit";

/*
 * The sky. It is painted small, a quarter of the screen across, and laid over
 * the whole of it: nothing in it has an edge, so nobody can tell, and it costs
 * a phone a sixteenth. Below the horizon it is the same sky upside down: the
 * lake is frozen, and mirrors it.
 */
const SKY = `
in vec3 vDir;
uniform float uTime;
uniform float uAurora;
uniform float uClouds;
uniform float uBeat;
uniform float uShine;
${AIR}
${NOISE}

vec3 aurora(float az, float e) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float x = az * (1.15 + k * 0.3) + k * 2.6 + 0.7;
    float fold = noise(vec2(x * 1.7 + uTime * 0.035, k * 7.0)) * 0.5 + noise(vec2(x * 4.6 - uTime * 0.05, k * 3.0)) * 0.1;
    float h = e - (0.05 + k * 0.1 + fold * 0.72);
    float rays = 0.45 + 0.55 * noise(vec2(x * 30.0 + fold * 22.0, uTime * 0.16 + k * 5.0));
    float curtain = smoothstep(-0.02, 0.035, h) * exp(-max(h, 0.0) * (4.6 - k * 0.7));
    float patchy = smoothstep(0.22, 0.72, noise(vec2(x * 1.05 - uTime * 0.02, 9.0 + k * 5.0)));
    vec3 c = mix(vec3(0.3, 1.0, 0.72), vec3(0.42, 0.66, 1.0), smoothstep(0.03, 0.2, h));
    c = mix(c, vec3(0.86, 0.42, 1.0), smoothstep(0.16, 0.36, h));
    c = mix(c, vec3(1.0, 0.5, 0.8), smoothstep(0.32, 0.6, h));
    sum += c * curtain * rays * patchy;
  }
  // Where curtains cross they never burn into one flat slab.
  return sum / (1.0 + 0.62 * max(sum.r, max(sum.g, sum.b)));
}

void main() {
  vec3 d = normalize(vDir);
  float ice = step(d.y, 0.0);
  if (d.y < 0.0) {
    // The mirror is not quite still: long, flat ripples in the ice.
    float r = noise(vec2(d.x / max(-d.y, 0.02) * 1.6, 1.0 / max(-d.y, 0.02) * 1.1));
    d.y = -d.y * (1.0 + (r - 0.5) * 0.22);
  }
  float e = asin(clamp(d.y, 0.0, 1.0)) / 0.72;
  float az = atan(d.x, -d.z);
  vec2 flat2 = normalize(d.xz);
  float side = dot(flat2, normalize(uSunDir.xz));

  // The glow of the low sun lifts the warm colours on its side.
  float lift = smoothstep(-0.4, 1.0, side);
  vec3 c = skyAt(max(0.0, e * mix(1.18, 0.86, lift)));
  vec3 glowDir = normalize(vec3(uSunDir.x, 0.07, uSunDir.z));
  float s = max(dot(d, glowDir), 0.0);
  c += uSunCol * (pow(s, 5.0) * 0.1 + pow(s, 28.0) * 0.22);

  // Thin clouds, drawn out along the horizon and lit from under it.
  if (uClouds > 0.01) {
    vec2 q = vec2(az * 2.4, e * 6.0);
    float n = fbm(q * vec2(1.0, 2.3) + vec2(uTime * 0.006, 0.0) + noise(q * 1.7) * 0.9);
    float band = smoothstep(0.03, 0.16, e) * (1.0 - smoothstep(0.3, 0.95, e));
    float cl = smoothstep(0.46, 0.82, n) * band * uClouds;
    vec3 lit = mix(uHorizon, vec3(1.0, 0.97, 0.98), 0.3);
    c = mix(c, mix(lit, c * 1.08, smoothstep(0.2, 0.9, e)), cl * 0.6);
  }
  if (uAurora > 0.01) c += aurora(az, e) * uAurora * (0.5 + 0.28 * uShine + 0.3 * uBeat) * smoothstep(0.0, 0.2, e);

  // A breath of mist along the water's edge.
  c = mix(c, mix(uHorizon, uLow, 0.25), exp(-e * 26.0) * 0.55);
  if (ice > 0.5) c = mix(c, uSnowShade, 0.2) * 0.93;
  outColor = vec4(c, 1.0);
}`;

const LAY = `
in vec2 vUv;
uniform sampler2D uPicture;
void main() {
  vec3 c = texture(uPicture, vUv).rgb;
  // A grain too fine to see keeps the long gradients from banding.
  float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  outColor = vec4(c + (g - 0.5) / 255.0 * 1.6, 1.0);
}`;

const STAR = {
  vertex: `
in vec3 position;
in vec2 aStar;
uniform float uTime;
uniform float uPixel;
uniform float uStars;
uniform float uBeat;
out float vA;
out float vHue;
void main() {
  vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
  gl_Position = p.xyww;
  float tw = 0.55 + 0.45 * sin(uTime * (0.6 + aStar.y * 1.9) + aStar.y * 40.0);
  vA = uStars * tw * (0.35 + 0.65 * aStar.x) * smoothstep(0.05, 0.4, normalize(position).y);
  vHue = aStar.y;
  gl_PointSize = (1.6 + aStar.x * aStar.x * 5.2) * uPixel;
}`,
  fragment: `
in float vA;
in float vHue;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  float rays = exp(-abs(p.x) * 13.0) * exp(-abs(p.y) * 2.6) + exp(-abs(p.y) * 13.0) * exp(-abs(p.x) * 2.6);
  float a = exp(-r * r * 9.0) + rays * 0.5;
  a *= 1.0 - smoothstep(0.7, 1.0, r);
  outColor = vec4(mix(vec3(0.82, 0.88, 1.0), vec3(1.0, 0.86, 0.92), vHue) * a * vA, 0.0);
}`,
};

export class Sky {
  readonly lay: Mesh;
  readonly stars: Points;
  private readonly picture = new WebGLRenderTarget(16, 16, { depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
  private readonly scene = new Scene();
  private readonly flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly inverse = { value: new Matrix4() };

  constructor(shared: Uniforms) {
    const full = cover();
    const brush = new Mesh(
      full,
      paint({
        vertex: `
in vec3 position;
uniform mat4 uInverse;
uniform vec3 uEye;
out vec3 vDir;
void main() {
  vec4 far = uInverse * vec4(position.xy, 1.0, 1.0);
  vDir = far.xyz / far.w - uEye;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`,
        fragment: SKY,
        uniforms: { ...shared, uInverse: this.inverse },
        depthTest: false,
        depthWrite: false,
      }),
    );
    brush.frustumCulled = false;
    this.scene.add(brush);

    this.lay = new Mesh(
      full,
      paint({
        vertex: `
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`,
        fragment: LAY,
        uniforms: { uPicture: { value: this.picture.texture } },
        depthWrite: false,
      }),
    );
    this.lay.frustumCulled = false;
    this.lay.renderOrder = 50;

    const r = seeded(21);
    const at: number[] = [];
    const star: number[] = [];
    for (let i = 0; i < 520; i++) {
      const az = r() * Math.PI * 2;
      const y = 0.06 + 0.94 * Math.pow(r(), 1.25);
      const w = Math.sqrt(1 - y * y);
      at.push(Math.cos(az) * w * 80, y * 80, Math.sin(az) * w * 80);
      star.push(Math.pow(r(), 5), r());
    }
    this.stars = new Points(
      shape({ position: [at, 3], aStar: [star, 2] }),
      paint({ ...STAR, uniforms: shared, transparent: true, blending: AdditiveBlending }),
    );
    this.stars.frustumCulled = false;
    this.stars.renderOrder = 51;
  }

  resize(width: number, height: number) {
    this.picture.setSize(Math.max(8, Math.round(width / 4)), Math.max(8, Math.round(height / 4)));
  }

  /** Paints it again, as seen from where the camera is now. */
  render(renderer: WebGLRenderer, camera: PerspectiveCamera) {
    this.inverse.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(this.picture);
    renderer.render(this.scene, this.flat);
    renderer.setRenderTarget(before);
  }

  dispose() {
    this.picture.dispose();
  }
}
