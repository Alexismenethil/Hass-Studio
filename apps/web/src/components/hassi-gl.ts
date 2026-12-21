/*
 * Hassi's picture: one WebGL2 pass over a small canvas.
 *
 * Hassi is a big head sitting on a pair of round shoulders, drawn as distance
 * fields: the head in front with a clean edge and its shadow on the shoulders,
 * the two melting into one when the whole figure curls up into a ball. Its
 * colours flow through the studio's prism in wide, slow fields, like oil on
 * water, and ride on the head as it turns; the light comes from up and to the
 * left, and a fine print of dots catches it on the brow.
 *
 * The eyes are light. At rest each is a little dome with a flat floor that
 * slopes down towards the nose, which makes the face bright and curious; it
 * blinks by closing down onto that floor. The same eye opens round, worries
 * (the dome turned over, its flat side up), smiles into an arc, sleeps, and
 * melts into hearts, spirals, squeezes, sparkles or pixels.
 *
 * It has rosy cheeks, and two little round mittens with a thumb each that
 * float at its sides and come up to wave, to cheer, to stretch, to think and
 * to type.
 *
 * The canvas is half again as big as the button that holds it, so the hands,
 * the squash and the halo have room. Figure units: the button is -1..1, y up.
 */

export type HassiPose = {
  time: number;
  /** The colours' own clock: it runs faster when Hassi is excited. */
  flow: number;
  /** Body scale x and y (the jelly), lean (radians), glitch 0..1. */
  fig: [number, number, number, number];
  /** Head offset x and y, tilt (radians), curl 0..1; on to 2 it draws in into a round ball. */
  head: [number, number, number, number];
  /** Where the eyes look: x right, y up, about -1..1. */
  gaze: [number, number];
  /**
   * Each eye: open 0..1, smile (+ arc up, - arc down, asleep), size, and
   * shape: 1 the resting dome with its floor sloping to the nose, 0 round,
   * -1 worried (the dome turned over, its flat side up and rising to the nose).
   */
  eyeL: [number, number, number, number];
  eyeR: [number, number, number, number];
  /** Heart, spiral, squeeze, pixel: 0..1 each. */
  fx: [number, number, number, number];
  /**
   * Sparkle; anger (a turned-over eye then falls to the nose, a frown, and
   * the whole figure flushes red); cross-eyed, looking at its own nose: 0..1.
   * And one eye squeezed shut, the other not: -1 the left one, +1 the right.
   */
  fx2: [number, number, number, number];
  /** Blush, screen light, excitement, visibility. */
  mood: [number, number, number, number];
  /** Each hand: x and y (figure units, before the lean), turn (radians), size (0 hides it). */
  armL: [number, number, number, number];
  armR: [number, number, number, number];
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
uniform float uDetail;
uniform vec4 uFig;
uniform vec4 uHead;
uniform vec2 uGaze;
uniform vec4 uEyeL;
uniform vec4 uEyeR;
uniform vec4 uEyeFx;
uniform vec4 uEyeFx2;
uniform vec4 uMood;
uniform vec4 uArmL;
uniform vec4 uArmR;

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
// Three octaves, or two where the phone has less to spare.
float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    if (float(i) > uDetail + 1.5) break;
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
float smax(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return max(a, b) + h * h * k * 0.25;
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
// A star of n points; m between 2 and n says how deep its sides curve in.
float sdStar(vec2 p, float r, float n, float m) {
  float an = 3.141593 / n;
  float en = 3.141593 / m;
  vec2 acs = vec2(cos(an), sin(an));
  vec2 ecs = vec2(cos(en), sin(en));
  float bn = mod(atan(p.x, p.y), 2.0 * an) - an;
  p = length(p) * vec2(cos(bn), abs(sin(bn)));
  p -= r * acs;
  p += ecs * clamp(-dot(p, ecs), 0.0, r * acs.y / ecs.y);
  return length(p) * sign(p.x);
}
// The flowing colours: the prism, stirred like oil on water, in wide fields.
vec3 flow(vec2 q, float tt, float hue) {
  vec2 warp = vec2(fbm(q * 0.7 + vec2(tt, -tt * 0.7)), fbm(q * 0.7 + vec2(4.1 - tt * 0.6, 2.7 + tt)));
  float n = fbm(q * 0.72 + warp * 1.25 + vec2(-tt * 0.4, tt * 0.25));
  // A slow slope across it, so two or three neighbouring colours lie side by
  // side in wide bands from the top right down to the bottom left.
  return prism(n * 1.15 + dot(q, vec2(-0.24, -0.24)) + uTime * 0.01 + hue);
}

// A rounded square of exponent 3 (|x|^3 + |y|^3 = 1, scaled to r): its
// distance, close enough near the edge.
float sdSquircle(vec2 p, vec2 r) {
  vec2 a = abs(p) / r;
  float g = pow(a.x * a.x * a.x + a.y * a.y * a.y, 1.0 / 3.0);
  vec2 grad = a * a / r / max(g * g, 1e-6);
  return (g - 1.0) / max(length(grad), 1e-4);
}
// The head: a round crown over a fuller, softly squared jaw, widest a little
// below the middle; as wide as it is tall.
float sdHead(vec2 q) {
  q.y += 0.04;
  return q.y > 0.0 ? sdEllipse(q, vec2(0.584, 0.62)) : sdSquircle(q, vec2(0.584, 0.54));
}

// One eye, in its own units; s is -1 for the left eye and +1 for the right.
float eye(vec2 u, float s, vec4 e) {
  float sz = e.z;
  if (uEyeFx.w > 0.5) {
    float g = 0.046 * sz;
    u = (floor(u / g) + 0.5) * g;
  }
  float open = clamp(e.x, 0.0, 1.0);
  float shp = clamp(e.w, -1.0, 1.0);
  float k = abs(shp);
  // Worried, the arch is turned over: its flat side on top, rising to the nose.
  vec2 v = vec2(u.x, shp >= 0.0 ? u.y : -u.y);
  // The floor: below the arch's middle, sloping down towards the nose. Cross,
  // it slopes the other way, so a turned-over eye frowns.
  float fy = (-0.058 + 0.217 * s * v.x * (1.0 - 2.0 * clamp(uEyeFx2.y, 0.0, 1.0))) * sz;
  // Blinking presses the eye down flat onto its floor.
  float sq = max(open, 0.07);
  v.y = fy + (v.y - fy) / sq;
  // At rest an arch: a dome over two straight sides, cut by the floor.
  float da = v.y > 0.0 ? sdEllipse(v, vec2(0.15, 0.143) * sz) : abs(v.x) - 0.15 * sz;
  da = smax(da, (fy - v.y) * 0.977, 0.043 * sz);
  // With no shape it opens into a round eye.
  float dr = sdEllipse(v - vec2(0.0, 0.03) * sz, vec2(0.128, 0.134) * sz);
  float d = mix(dr, da, k) * mix(sq, 1.0, 0.25);
  // A smile closes the eye into an arc, up; sleep closes it into an arc, down.
  float sm = e.y;
  if (abs(sm) > 0.001) {
    float ra = 0.15 * sz;
    vec2 q = vec2(u.x, (sm > 0.0 ? u.y : -u.y) + ra * 0.56);
    float da = sdArc(q, vec2(sin(1.1), cos(1.1)), ra, 0.034 * sz);
    d = mix(d, da, min(1.0, abs(sm)));
  }
  if (uEyeFx.x > 0.001) {
    float hk = 0.27 * sz;
    d = mix(d, sdHeart(u / hk + vec2(0.0, 0.52)) * hk, uEyeFx.x);
  }
  if (uEyeFx.y > 0.001) {
    float r = length(u);
    float rk = 0.036 * sz;
    float f = r / rk - atan(u.y, u.x * s) / TAU + uTime * 1.7;
    float ds = max((0.5 - abs(fract(f) - 0.5)) * rk - 0.008 * sz, r - 0.16 * sz);
    d = mix(d, ds, uEyeFx.y);
  }
  float pinch = max(uEyeFx.z, clamp(uEyeFx2.w * s, 0.0, 1.0));
  if (pinch > 0.001) {
    vec2 tip = vec2(-0.06 * s, 0.0) * sz;
    float dc = min(sdSegment(u, tip, vec2(0.07 * s, 0.08) * sz), sdSegment(u, tip, vec2(0.07 * s, -0.08) * sz)) - 0.026 * sz;
    d = mix(d, dc, pinch);
  }
  if (uEyeFx2.x > 0.001) {
    float tw = 1.0 + 0.07 * sin(uTime * 7.0 + s);
    float dst = sdStar(u, 0.17 * sz * tw, 4.0, 2.3) - 0.01 * sz;
    d = mix(d, dst, uEyeFx2.x);
  }
  return d;
}

// A hand: a round mitten with a little thumb on the side towards the body.
// h is its place, turn (radians) and size; s is -1 for the left hand.
float mitten(vec2 p, vec4 h, float s) {
  if (h.w < 0.02) return 1e3;
  vec2 q = rot(-h.z) * (p - h.xy) / h.w;
  float palm = sdEllipse(q, vec2(0.086, 0.097));
  vec2 t = rot(-s * 0.7) * (q - vec2(-s * 0.08, 0.016));
  float thumb = sdEllipse(t, vec2(0.036, 0.05));
  return smin(palm, thumb, 0.022) * h.w;
}

void main() {
  vec2 p = (gl_FragCoord.xy / uRes * 2.0 - 1.0) * uSpan;
  float px = 2.0 * uSpan / uRes.y;
  float curl = min(uHead.w, 1.0);
  float ball = clamp(uHead.w - 1.0, 0.0, 1.0);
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
  float shoulders = sdEllipse(
    pb - vec2(0.0, mix(-0.56, -0.6, curl)),
    mix(mix(vec2(0.46, 0.4), vec2(0.54, 0.38), curl), vec2(0.3, 0.26), ball)
  );
  float base = sdRoundBox(pb - vec2(0.0, mix(-0.84, -0.76, ball)), mix(vec2(0.5, 0.14), vec2(0.2, 0.14), ball), 0.14);
  float body = smin(shoulders, base, 0.22);

  // The head sits on the shoulders, in front of them, and sinks into them
  // when it curls up.
  vec2 hc = feet + lean * ((vec2(0.0, 0.37) + uHead.xy - feet) * fig);
  hc = mix(hc, feet + lean * vec2(0.0, 0.5), curl);
  float hs = mix(1.0, 0.82, curl);
  vec2 hp = (rot(-uHead.z - uFig.z) * (p - hc)) / hs;
  float hsd = sdHead(hp);
  if (ball > 0.0) hsd = mix(hsd, length(hp) - 0.6, ball);
  float head = hsd * hs;

  // The hands float in front of everything, carried along by the body's lean
  // and squash.
  vec4 hL = vec4(feet + lean * ((uArmL.xy - feet) * fig), uArmL.z + uFig.z, uArmL.w);
  vec4 hR = vec4(feet + lean * ((uArmR.xy - feet) * fig), uArmR.z + uFig.z, uArmR.w);
  float mL = mitten(p, hL, -1.0);
  float mR = mitten(p, hR, 1.0);
  float hands = min(mL, mR);
  vec4 hand = mL < mR ? hL : hR;

  float d = min(smin(head, body, mix(0.07, 0.34, curl)), hands);

  // Far outside it there is nothing to draw.
  if (d > 0.42) {
    outColor = vec4(0.0);
    return;
  }

  // Which layer shows: the head in front of the shoulders with a clean edge,
  // the hands in front of both; curled up, head and
  // body melt into one.
  float aa = px * 1.2;
  float wH = mix(1.0 - smoothstep(-aa, aa, head), smoothstep(0.1, -0.1, head - body), curl);
  float wA = hands < 0.5 ? 1.0 - smoothstep(-aa, aa, hands) : 0.0;
  float tt = uFlow;
  vec3 L = normalize(vec3(-0.5, 0.66, 0.76));
  vec3 cool = vec3(0.66, 0.8, 1.0);
  vec2 hq = hp + vec2(0.0, 0.04);
  vec2 nq = hq / max(length(hq) - hsd, 0.05);

  // The shoulders: a soft dome in the head's shadow.
  vec3 cb = vec3(0.0);
  if (wH < 0.999) {
    cb = flow(pb * 0.56 + vec2(3.1, 1.3), tt, 0.24);
    vec2 nb = (pb - vec2(0.0, -0.62)) / vec2(0.52, 0.44);
    vec3 nB = normalize(vec3(nb * 0.75, sqrt(max(0.0, 1.0 - dot(nb, nb) * 0.75))));
    cb *= 0.8 + 0.28 * max(dot(nB, L), 0.0);
    cb = mix(cb, vec3(1.0), pow(1.0 - nB.z, 2.4) * 0.25);
  }
  vec3 col = cb;
  float below = smoothstep(0.15, -0.3, p.y - hc.y) * (1.0 - curl);
  float hd = max(head, 0.0);
  col *= 1.0 - (exp(-hd / 0.04) * 0.3 + exp(-hd / 0.2) * 0.12) * below;
  col += cool * uMood.y * 0.1;

  // The head: a dome lit from up and to the left, a fine print of dots where
  // the light falls, cheeks, the laptop's light from below, and the eyes.
  float lit = 0.0;
  if (wH > 0.001) {
    vec3 c = flow(hp * 0.6 + uGaze * vec2(0.12, 0.08), tt, 0.04);
    vec3 nH = normalize(vec3(nq * 0.9, sqrt(max(0.0, 1.0 - dot(nq, nq) * 0.82))));
    vec3 N = normalize(mix(nH, vec3(0.0, 0.0, 1.0), curl * 0.3));
    // The light stays where it is as the head turns.
    vec3 Lh = vec3(rot(-uHead.z - uFig.z) * L.xy, L.z);
    c *= 0.84 + 0.24 * max(dot(N, Lh), 0.0);
    c *= 1.0 - 0.06 * smoothstep(0.1, -1.0, nq.y);
    c = mix(c, vec3(1.0), pow(1.0 - N.z, 2.4) * 0.3);
    c += exp(-dot2((rot(uHead.z + uFig.z) * nq - vec2(-0.4, 0.52)) / vec2(0.34, 0.2))) * 0.14;
    vec2 cell = fract(hp / 0.043) - 0.5;
    float dotR = 0.34 * smoothstep(0.0, 0.95, dot(nq, normalize(vec2(-0.6, 0.8))));
    float dots = 1.0 - smoothstep(dotR - 0.1, dotR, length(cell));
    c = mix(c, c * 1.05 + 0.08, dots * 0.4);
    c += cool * uMood.y * 0.26 * smoothstep(0.3, -0.62, hp.y);
    // Rosy cheeks when it blushes.
    vec2 ch = vec2(abs(hp.x) - 0.36, hp.y + 0.27);
    c = mix(c, vec3(1.0, 0.38, 0.56), exp(-dot2(ch / vec2(0.11, 0.066))) * uMood.x * 0.62);

    // The eyes: light, with a glow round them that lights the face. The far
    // one narrows as the head turns.
    float core = 0.0;
    float glow = 0.0;
    for (int i = 0; i < 2; i++) {
      float s = i == 0 ? -1.0 : 1.0;
      vec4 e = i == 0 ? uEyeL : uEyeR;
      vec2 ec = vec2(0.249 * s * (1.0 - 0.27 * uEyeFx2.z) + uGaze.x * 0.1 - abs(uGaze.x) * 0.02 * s, -0.075 + uGaze.y * 0.075);
      float fore = 1.0 - 0.22 * max(0.0, uGaze.x * s);
      vec2 u = hp - ec;
      u.x /= fore;
      float ed = eye(u, s, e) * fore * hs;
      core = max(core, 1.0 - smoothstep(-px * 1.2, px * 1.2 + 0.006, ed));
      float eo = max(ed, 0.0);
      glow += exp(-eo / 0.042) * 0.44 + exp(-eo / 0.13) * 0.05;
    }
    c = mix(c, vec3(1.0, 0.97, 0.88), min(glow, 0.6));
    c = mix(c, vec3(1.0), core);
    col = mix(col, c, wH);
    lit = core * wH;
  }

  // The hands: little round mittens of the same light, lit like soft balls,
  // with a shadow where they come close to the body.
  float ha = max(hands, 0.0);
  col *= 1.0 - exp(-ha / 0.03) * 0.2 * (1.0 - wA);
  if (wA > 0.001) {
    vec2 hq = (p - hand.xy) / max(hand.w, 0.05);
    vec2 hn = hq / vec2(0.1, 0.11);
    vec3 nM = normalize(vec3(hn * 0.85, sqrt(max(0.05, 1.0 - dot(hn, hn) * 0.72))));
    // Both hands take the colour of the middle of the body, paler, like pearl.
    vec3 cm = flow(vec2(0.0, -0.6) * 0.56 + hq * 0.8 + vec2(3.1, 1.3), tt, 0.24);
    cm = mix(cm, vec3(1.0), 0.3);
    cm *= 0.8 + 0.3 * max(dot(nM, L), 0.0);
    cm = mix(cm, vec3(1.0), pow(1.0 - nM.z, 2.2) * 0.28);
    cm += exp(-dot2((hn - vec2(-0.32, 0.4)) / vec2(0.3, 0.22))) * 0.2;
    cm += cool * uMood.y * 0.12;
    col = mix(col, cm, wA);
  }
  col = mix(col, col * 1.06 + 0.03, clamp(uMood.z, 0.0, 1.0) * 0.5);
  // Cross, it flushes red all over, its light and shade kept, its eyes still white.
  float flush = clamp(uEyeFx2.y, 0.0, 1.0);
  if (flush > 0.001) {
    float lum = dot(col, vec3(0.3, 0.55, 0.15));
    col = mix(col, vec3(1.0, 0.2, 0.24) * (0.4 + lum * 0.85), flush * 0.58 * (1.0 - lit));
  }

  // The edge: a little soft, with a halo of its own colours round it.
  float a = 1.0 - smoothstep(-px * 1.2, px * 1.2 + 0.006, d);
  float halo = exp(-max(d, 0.0) / 0.075) * 0.26 * (1.0 - a);
  vec3 rgb = col * a + mix(col, vec3(1.0), 0.35) * halo;
  outColor = vec4(rgb, a + halo) * uMood.w;
}`;


export type HassiGL = {
  resize(width: number, height: number): void;
  /** Draws it; false while the GPU is still building what that takes. */
  render(pose: HassiPose): boolean;
  /** 1 for the full flow of colours, 0 for a lighter one on phones that struggle. */
  detail(level: number): void;
  /** Whether it cannot be drawn: the browser has taken the GPU away, for now or for good. */
  lost(): boolean;
  dispose(): void;
};

/**
 * Hassi's renderer on a canvas, or null where WebGL2 is not to be had. A phone
 * may take the GPU away from a page left in the background; `onTurn` tells when
 * it has, and when it has given it back and Hassi can be drawn again.
 */
export function createHassi(canvas: HTMLCanvasElement, span = 1.5, onTurn?: () => void): HassiGL | null {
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

  // What it has on the GPU, made again if that is taken away and given back.
  // Set going, and asked about only once the GPU has built it (see ready()
  // below): a phone takes its time, and waiting for it would freeze the page.
  const build = () => {
    const shader = (type: number, source: string) => {
      const s = g.createShader(type);
      if (!s) return null;
      g.shaderSource(s, source);
      g.compileShader(s);
      return s;
    };
    const vs = shader(g.VERTEX_SHADER, VERT);
    const fs = shader(g.FRAGMENT_SHADER, FRAG);
    const program = g.createProgram();
    if (!vs || !fs || !program) return null;
    g.attachShader(program, vs);
    g.attachShader(program, fs);
    g.bindAttribLocation(program, 0, "aPos");
    g.linkProgram(program);
    const parallel = g.getExtension("KHR_parallel_shader_compile");

    const vao = g.createVertexArray();
    const buffer = g.createBuffer();
    g.bindVertexArray(vao);
    g.bindBuffer(g.ARRAY_BUFFER, buffer);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.bindVertexArray(null);
    return { vs, fs, program, parallel, vao, buffer };
  };
  let made = build();
  if (!made) return null;

  const u = (name: string) => (made ? g.getUniformLocation(made.program, name) : null);
  const locate = () => ({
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
    fx2: u("uEyeFx2"),
    detail: u("uDetail"),
    mood: u("uMood"),
    armL: u("uArmL"),
    armR: u("uArmR"),
  });
  let loc: ReturnType<typeof locate> | null = null;
  let failed = false;
  let gone = false;
  let dead = false;
  let detail = 1;
  /** Whether the program is there to draw with; never waits for it. */
  const ready = () => {
    if (loc) return true;
    if (failed || dead || !made || g.isContextLost()) return false;
    const { program, parallel, vs, fs } = made;
    if (parallel && !g.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return false;
    if (!g.getProgramParameter(program, g.LINK_STATUS)) {
      failed = true;
      console.warn("Hassi:", g.getShaderInfoLog(fs) || g.getShaderInfoLog(vs) || g.getProgramInfoLog(program));
      return false;
    }
    loc = locate();
    g.deleteShader(vs);
    g.deleteShader(fs);
    return true;
  };

  const takenAway = (e: Event) => {
    // Only a page that says so is given its GPU back.
    e.preventDefault();
    gone = true;
    loc = null;
    onTurn?.();
  };
  const givenBack = () => {
    made = build();
    failed = !made;
    const tell = () => {
      if (dead || g.isContextLost()) return;
      if (ready() || failed) onTurn?.();
      else window.setTimeout(tell, 60);
    };
    tell();
  };
  canvas.addEventListener("webglcontextlost", takenAway);
  canvas.addEventListener("webglcontextrestored", givenBack);

  return {
    resize(width, height) {
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    },
    render(f) {
      if (dead || gone || g.isContextLost() || !ready() || !loc || !made) return false;
      g.viewport(0, 0, canvas.width, canvas.height);
      g.clearColor(0, 0, 0, 0);
      g.clear(g.COLOR_BUFFER_BIT);
      g.useProgram(made.program);
      g.bindVertexArray(made.vao);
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
      g.uniform4fv(loc.fx2, f.fx2);
      g.uniform1f(loc.detail, detail);
      g.uniform4fv(loc.mood, f.mood);
      g.uniform4fv(loc.armL, f.armL);
      g.uniform4fv(loc.armR, f.armR);
      g.drawArrays(g.TRIANGLES, 0, 3);
      g.bindVertexArray(null);
      return true;
    },
    detail(level) {
      detail = level;
    },
    lost: () => {
      // Given back, it is out until it can be drawn.
      if (gone && ready()) gone = false;
      return gone || failed || g.isContextLost();
    },
    // The context itself is left alone: React may mount this canvas again
    // straight away, and a context that was lost on purpose stays lost.
    dispose() {
      dead = true;
      canvas.removeEventListener("webglcontextlost", takenAway);
      canvas.removeEventListener("webglcontextrestored", givenBack);
      if (!made || g.isContextLost()) return;
      g.deleteBuffer(made.buffer);
      g.deleteVertexArray(made.vao);
      g.deleteProgram(made.program);
      g.deleteShader(made.vs);
      g.deleteShader(made.fs);
    },
  };
}
