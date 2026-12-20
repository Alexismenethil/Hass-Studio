/*
 * Hassi's picture: one WebGL2 pass over a small canvas.
 *
 * Hassi is a big head sitting on a pair of round shoulders, drawn as distance
 * fields: the head in front with a clean edge and its shadow on the shoulders,
 * the two melting into one when the whole figure curls up into a ball. Its
 * colours flow through the studio's prism like oil on water and ride on the
 * head as it turns; the light comes from up and to the left, and a fine print
 * of dots catches it on the brow. The eyes are light: wide half-moons at rest,
 * they open round, close, blink, smile into arcs, sleep, narrow or worry, and
 * turn into hearts, spirals, squeezes or pixels, every shape melting into the
 * next. Little arms come out to wave, to cheer and to type.
 *
 * The canvas is half again as big as the button that holds it, so the arms,
 * the squash and the halo have room. Figure units: the button is -1..1, y up.
 */

export type HassiPose = {
  time: number;
  /** The colours' own clock: it runs faster when Hassi is excited. */
  flow: number;
  /** Body scale x and y (the jelly), lean (radians), glitch 0..1. */
  fig: [number, number, number, number];
  /** Head offset x and y, tilt (radians), curl 0..1. */
  head: [number, number, number, number];
  /** Where the eyes look: x right, y up, about -1..1. */
  gaze: [number, number];
  /** Each eye: open 0..1, smile (+ arc up, - arc down), size, lid (+ cross, - worried). */
  eyeL: [number, number, number, number];
  eyeR: [number, number, number, number];
  /** Heart, spiral, squeeze, pixel: 0..1 each. */
  fx: [number, number, number, number];
  /** Blush, screen light, excitement, visibility. */
  mood: [number, number, number, number];
  /** Each arm: elbow x, y and hand x, y. */
  armL: [number, number, number, number];
  armR: [number, number, number, number];
  /** How much of each arm is out, 0..1. */
  armW: [number, number];
};

const VERT = `#version 300 es
in vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;

uniform vec2 uRes;
uniform float uSpan;
uniform float uTime;
uniform float uFlow;
uniform vec4 uFig;
uniform vec4 uHead;
uniform vec2 uGaze;
uniform vec4 uEyeL;
uniform vec4 uEyeR;
uniform vec4 uEyeFx;
uniform vec4 uMood;
uniform vec4 uArmL;
uniform vec4 uArmR;
uniform vec2 uArmW;

out vec4 outColor;

const float TAU = 6.28318530718;

vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}
float hash1(float n) {
  return fract(sin(n * 12.9898) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(dot(hash2(i), f), dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
    mix(dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)), dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    s += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return s;
}

// The prism, peach to pink to lilac to blue to mint to butter, round and round.
vec3 prism(float t) {
  vec3 c[6] = vec3[6](
    vec3(1.0, 0.58, 0.40),
    vec3(1.0, 0.43, 0.70),
    vec3(0.66, 0.50, 1.0),
    vec3(0.40, 0.64, 1.0),
    vec3(0.33, 0.86, 0.72),
    vec3(1.0, 0.84, 0.34)
  );
  t = fract(t) * 6.0;
  int i = int(floor(t));
  float f = fract(t);
  f = f * f * (3.0 - 2.0 * f);
  return mix(c[i], c[(i + 1) % 6], f);
}

mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}
float dot2(vec2 v) {
  return dot(v, v);
}
float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
float sdEllipse(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-5);
}
float sdArc(vec2 p, vec2 sc, float ra, float rb) {
  p.x = abs(p.x);
  return ((sc.y * p.x > sc.x * p.y) ? length(p - sc * ra) : abs(length(p) - ra)) - rb;
}
float sdHeart(vec2 p) {
  p.x = abs(p.x);
  if (p.y + p.x > 1.0) return sqrt(dot2(p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
  return sqrt(min(dot2(p - vec2(0.0, 1.0)), dot2(p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
}

// The flowing colours: the prism, stirred like oil on water.
vec3 flow(vec2 q, float tt, float hue) {
  vec2 warp = vec2(fbm(q * 0.75 + vec2(tt, -tt * 0.7)), fbm(q * 0.75 + vec2(4.1 - tt * 0.6, 2.7 + tt)));
  float n = fbm(q * 0.8 + warp * 1.3 + vec2(-tt * 0.4, tt * 0.25));
  return prism(n * 2.1 + uTime * 0.01 + hue);
}

// The head: an egg of a rounded square, fuller at the brow than at the chin.
float sdHead(vec2 q) {
  q.x /= 1.0 + 0.1 * clamp(q.y / 0.56, -1.0, 1.0);
  return sdRoundBox(q, vec2(0.62, 0.56), 0.5);
}

// One eye, in its own units; s is -1 for the left eye and +1 for the right.
// Resting, it is a wide half-moon of light whose flat top slopes down towards
// the nose (lid > 0); with no lid it is round, and with lid < 0 it worries.
// Arcs, hearts, spirals, squeezes and pixels melt in and out of it.
float eye(vec2 u, float s, vec4 e) {
  float sz = e.z;
  if (uEyeFx.w > 0.5) {
    float g = 0.046 * sz;
    u = (floor(u / g) + 0.5) * g;
  }
  float w = 0.148 * sz;
  float h = 0.126 * sz;
  float hh = mix(0.024 * sz, h, clamp(e.x, 0.0, 1.0));
  float d = sdRoundBox(u, vec2(w, hh), min(w, hh));
  float lid = e.w;
  float inner = -s * u.x;
  float tilt = 0.55 * lid * abs(lid);
  float cut = hh * (1.0 - 0.72 * abs(lid));
  float dl = (u.y - cut + tilt * inner) / sqrt(1.0 + tilt * tilt);
  d = max(d, mix(-1.0, dl, clamp(abs(lid) * 6.0, 0.0, 1.0)));
  // A smile closes the eye into an arc, up; sleep closes it into an arc, down.
  float sm = e.y;
  if (abs(sm) > 0.001) {
    float ra = 0.15 * sz;
    vec2 q = vec2(u.x, (sm > 0.0 ? u.y : -u.y) + ra * 0.58);
    float da = sdArc(q, vec2(sin(1.08), cos(1.08)), ra, 0.03 * sz);
    d = mix(d, da, min(1.0, abs(sm)));
  }
  if (uEyeFx.x > 0.001) {
    float k = 0.27 * sz;
    d = mix(d, sdHeart(u / k + vec2(0.0, 0.52)) * k, uEyeFx.x);
  }
  if (uEyeFx.y > 0.001) {
    float r = length(u);
    float k = 0.036 * sz;
    float f = r / k - atan(u.y, u.x * s) / TAU + uTime * 1.7;
    float ds = max((0.5 - abs(fract(f) - 0.5)) * k - 0.008 * sz, r - 0.16 * sz);
    d = mix(d, ds, uEyeFx.y);
  }
  if (uEyeFx.z > 0.001) {
    vec2 tip = vec2(-0.06 * s, 0.0) * sz;
    float dc = min(sdSegment(u, tip, vec2(0.07 * s, 0.08) * sz), sdSegment(u, tip, vec2(0.07 * s, -0.08) * sz)) - 0.026 * sz;
    d = mix(d, dc, uEyeFx.z);
  }
  return d;
}

float arm(vec2 p, vec2 shoulder, vec4 a, float w) {
  if (w < 0.01) return 1e3;
  float limb = min(sdSegment(p, shoulder, a.xy), sdSegment(p, a.xy, a.zw)) - 0.08 * w;
  return smin(limb, length(p - a.zw) - 0.098 * w, 0.04);
}

void main() {
  vec2 p = (gl_FragCoord.xy / uRes * 2.0 - 1.0) * uSpan;
  float px = 2.0 * uSpan / uRes.y;
  float curl = uHead.w;
  float glitch = uFig.w;
  if (glitch > 0.0) {
    float band = floor(p.y * 9.0 + floor(uTime * 24.0) * 3.0);
    p.x += step(0.55, hash1(band)) * (hash1(band + 7.0) - 0.5) * 0.16 * glitch;
  }

  // The body stands on its feet: squashed about them and leaning from them.
  // Round shoulders on a wider base, like a bell; the head covers its top.
  vec2 feet = vec2(0.0, -0.98);
  mat2 lean = rot(uFig.z);
  vec2 fig = vec2(uFig.x, uFig.y * mix(1.0, 0.8, curl));
  vec2 pb = (rot(-uFig.z) * (p - feet)) / fig + feet;
  float shoulders = sdEllipse(pb - vec2(0.0, mix(-0.56, -0.6, curl)), mix(vec2(0.46, 0.4), vec2(0.54, 0.38), curl));
  float base = sdRoundBox(pb - vec2(0.0, -0.84), vec2(0.5, 0.14), 0.14);
  float body = smin(shoulders, base, 0.22);

  // The head sits on the shoulders, in front of them, and sinks into them
  // when it curls up.
  vec2 hc = feet + lean * ((vec2(0.0, 0.37) + uHead.xy - feet) * fig);
  hc = mix(hc, feet + lean * vec2(0.0, 0.5), curl);
  float hs = mix(1.0, 0.82, curl);
  vec2 hp = (rot(-uHead.z - uFig.z) * (p - hc)) / hs;
  float head = sdHead(hp) * hs;

  vec2 shL = feet + lean * ((vec2(-0.3, -0.48) - feet) * fig);
  vec2 shR = feet + lean * ((vec2(0.3, -0.48) - feet) * fig);
  float arms = min(arm(p, shL, uArmL, uArmW.x), arm(p, shR, uArmR, uArmW.y));

  float d = smin(smin(head, body, mix(0.07, 0.34, curl)), arms, 0.05);

  // Far outside it there is nothing to draw.
  if (d > 0.42) {
    outColor = vec4(0.0);
    return;
  }

  // Which layer shows: the head in front of the shoulders with a clean edge,
  // the arms in front of both; curled up, head and body melt into one.
  float aa = px * 1.2;
  float wH = mix(1.0 - smoothstep(-aa, aa, head), smoothstep(0.1, -0.1, head - body), curl);
  float wA = arms < 0.5 ? 1.0 - smoothstep(-aa, aa, arms) : 0.0;
  float tt = uFlow;
  vec3 L = normalize(vec3(-0.5, 0.66, 0.76));
  vec3 cool = vec3(0.66, 0.8, 1.0);
  vec2 nq = hp / vec2(0.62, 0.56);

  // The shoulders: a soft dome in the head's shadow.
  vec3 cb = vec3(0.0);
  if (wH < 0.999 || wA > 0.001) {
    cb = flow(pb * 0.72 + vec2(3.1, 1.3), tt, 0.22);
    vec2 nb = (pb - vec2(0.0, -0.62)) / vec2(0.52, 0.44);
    vec3 nB = normalize(vec3(nb * 0.75, sqrt(max(0.0, 1.0 - dot(nb, nb) * 0.75))));
    cb *= 0.78 + 0.3 * max(dot(nB, L), 0.0);
    cb = mix(cb, vec3(1.0), pow(1.0 - nB.z, 2.4) * 0.25);
  }
  vec3 col = cb;
  float below = smoothstep(0.15, -0.3, p.y - hc.y) * (1.0 - curl);
  float hd = max(head, 0.0);
  col *= 1.0 - (exp(-hd / 0.04) * 0.3 + exp(-hd / 0.2) * 0.12) * below;
  col += cool * uMood.y * 0.1;

  // The head: a dome lit from up and to the left, a fine print of dots where
  // the light falls, cheeks, the laptop's light from below, and the eyes.
  if (wH > 0.001) {
    vec3 c = flow(hp * 0.82 + uGaze * vec2(0.15, 0.1), tt, 0.06);
    vec3 nH = normalize(vec3(nq * 0.9, sqrt(max(0.0, 1.0 - dot(nq, nq) * 0.82))));
    vec3 N = normalize(mix(nH, vec3(0.0, 0.0, 1.0), curl * 0.3));
    c *= 0.8 + 0.3 * max(dot(N, L), 0.0);
    c = mix(c, vec3(1.0), pow(1.0 - N.z, 2.4) * 0.3);
    c += exp(-dot2((nq - vec2(-0.4, 0.52)) / vec2(0.34, 0.2))) * 0.15;
    vec2 cell = fract(hp / 0.043) - 0.5;
    float dotR = 0.34 * smoothstep(0.0, 0.95, dot(nq, normalize(vec2(-0.6, 0.8))));
    float dots = 1.0 - smoothstep(dotR - 0.1, dotR, length(cell));
    c = mix(c, c * 1.06 + 0.1, dots * 0.75);
    c += cool * uMood.y * 0.26 * smoothstep(0.3, -0.62, hp.y);
    vec2 ch = vec2(abs(hp.x) - 0.4, hp.y + 0.2);
    c = mix(c, vec3(1.0, 0.43, 0.6), exp(-dot2(ch / vec2(0.12, 0.066))) * uMood.x * 0.6);

    // The eyes: light, with a glow round them. The far one narrows as the head turns.
    float ed = 1e3;
    for (int i = 0; i < 2; i++) {
      float s = i == 0 ? -1.0 : 1.0;
      vec4 e = i == 0 ? uEyeL : uEyeR;
      vec2 ec = vec2(0.25 * s + uGaze.x * 0.1 - abs(uGaze.x) * 0.02 * s, -0.05 + uGaze.y * 0.075);
      float fore = 1.0 - 0.22 * max(0.0, uGaze.x * s);
      vec2 u = hp - ec;
      u.x /= fore;
      ed = min(ed, eye(u, s, e) * fore);
    }
    ed *= hs;
    float core = 1.0 - smoothstep(-px, px, ed);
    float glow = exp(-max(ed, 0.0) / 0.058);
    c = mix(c, vec3(1.0), core);
    c += vec3(1.0, 0.97, 0.94) * glow * 0.6 * (1.0 - core);
    col = mix(col, c, wH);
  }

  // The arms: the body's own colours, a little lighter and round, and a soft
  // shadow where they pass in front.
  float ad = max(arms, 0.0);
  col *= 1.0 - exp(-ad / 0.03) * 0.2 * (1.0 - wA);
  if (wA > 0.001) {
    float r = 0.08 * max(max(uArmW.x, uArmW.y), 0.05);
    float across = clamp(-arms / r, 0.0, 1.0);
    vec3 ca = (cb * 1.03 + 0.05) * (0.88 + 0.16 * sqrt(across));
    col = mix(col, ca, wA);
  }
  col = mix(col, col * 1.06 + 0.03, clamp(uMood.z, 0.0, 1.0) * 0.5);

  // The edge: a little soft, with a halo of its own colours round it.
  float a = 1.0 - smoothstep(-px * 1.2, px * 1.2 + 0.006, d);
  float halo = exp(-max(d, 0.0) / 0.075) * 0.26 * (1.0 - a);
  vec3 rgb = col * a + mix(col, vec3(1.0), 0.35) * halo;
  outColor = vec4(rgb, a + halo) * uMood.w;
}`;


export type HassiGL = {
  resize(width: number, height: number): void;
  render(pose: HassiPose): void;
  /** True once the browser has taken the context away. */
  lost(): boolean;
  dispose(): void;
};

/** Hassi's renderer on a canvas, or null where WebGL2 is not to be had. */
export function createHassi(canvas: HTMLCanvasElement, span = 1.5): HassiGL | null {
  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });
  } catch {
    gl = null;
  }
  if (!gl) return null;
  const g = gl;

  const shader = (type: number, source: string) => {
    const s = g.createShader(type);
    if (!s) return null;
    g.shaderSource(s, source);
    g.compileShader(s);
    if (!g.getShaderParameter(s, g.COMPILE_STATUS)) {
      console.warn("Hassi:", g.getShaderInfoLog(s));
      g.deleteShader(s);
      return null;
    }
    return s;
  };
  const vs = shader(g.VERTEX_SHADER, VERT);
  const fs = shader(g.FRAGMENT_SHADER, FRAG);
  const program = g.createProgram();
  if (!vs || !fs || !program) return null;
  g.attachShader(program, vs);
  g.attachShader(program, fs);
  g.linkProgram(program);
  g.deleteShader(vs);
  g.deleteShader(fs);
  if (!g.getProgramParameter(program, g.LINK_STATUS)) {
    console.warn("Hassi:", g.getProgramInfoLog(program));
    g.deleteProgram(program);
    return null;
  }

  const vao = g.createVertexArray();
  const buffer = g.createBuffer();
  g.bindVertexArray(vao);
  g.bindBuffer(g.ARRAY_BUFFER, buffer);
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  const at = g.getAttribLocation(program, "aPos");
  g.enableVertexAttribArray(at);
  g.vertexAttribPointer(at, 2, g.FLOAT, false, 0, 0);
  g.bindVertexArray(null);

  const u = (name: string) => g.getUniformLocation(program, name);
  const loc = {
    res: u("uRes"),
    span: u("uSpan"),
    time: u("uTime"),
    flow: u("uFlow"),
    fig: u("uFig"),
    head: u("uHead"),
    gaze: u("uGaze"),
    eyeL: u("uEyeL"),
    eyeR: u("uEyeR"),
    fx: u("uEyeFx"),
    mood: u("uMood"),
    armL: u("uArmL"),
    armR: u("uArmR"),
    armW: u("uArmW"),
  };

  let gone = false;
  let dead = false;
  const lostIt = (e: Event) => {
    e.preventDefault();
    gone = true;
  };
  canvas.addEventListener("webglcontextlost", lostIt);

  return {
    resize(width, height) {
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    },
    render(f) {
      if (dead || gone || g.isContextLost()) return;
      g.viewport(0, 0, canvas.width, canvas.height);
      g.clearColor(0, 0, 0, 0);
      g.clear(g.COLOR_BUFFER_BIT);
      g.useProgram(program);
      g.bindVertexArray(vao);
      g.uniform2f(loc.res, canvas.width, canvas.height);
      g.uniform1f(loc.span, span);
      g.uniform1f(loc.time, f.time);
      g.uniform1f(loc.flow, f.flow);
      g.uniform4fv(loc.fig, f.fig);
      g.uniform4fv(loc.head, f.head);
      g.uniform2fv(loc.gaze, f.gaze);
      g.uniform4fv(loc.eyeL, f.eyeL);
      g.uniform4fv(loc.eyeR, f.eyeR);
      g.uniform4fv(loc.fx, f.fx);
      g.uniform4fv(loc.mood, f.mood);
      g.uniform4fv(loc.armL, f.armL);
      g.uniform4fv(loc.armR, f.armR);
      g.uniform2fv(loc.armW, f.armW);
      g.drawArrays(g.TRIANGLES, 0, 3);
      g.bindVertexArray(null);
    },
    lost: () => gone || g.isContextLost(),
    // The context itself is left alone: React may mount this canvas again
    // straight away, and a context that was lost on purpose stays lost.
    dispose() {
      dead = true;
      canvas.removeEventListener("webglcontextlost", lostIt);
      if (g.isContextLost()) return;
      g.deleteBuffer(buffer);
      g.deleteVertexArray(vao);
      g.deleteProgram(program);
    },
  };
}
