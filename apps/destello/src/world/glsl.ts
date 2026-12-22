/*
 * The bits of GLSL the whole world shares. Colours are painted straight in
 * display space, the way a picture is: there is no light transport here, only
 * a palette (see palettes.ts) and a few rules about how it falls on things.
 */

/** The studio's prism, the same six colours Hassi is made of. */
export const PRISM = `
vec3 prism(float t) {
  t = fract(t) * 6.0;
  float f = fract(t);
  f = f * f * (3.0 - 2.0 * f);
  vec3 a = t < 1.0 ? vec3(1.0, 0.58, 0.40) : t < 2.0 ? vec3(1.0, 0.43, 0.70) : t < 3.0 ? vec3(0.66, 0.50, 1.0) : t < 4.0 ? vec3(0.40, 0.64, 1.0) : t < 5.0 ? vec3(0.33, 0.86, 0.72) : vec3(1.0, 0.84, 0.34);
  vec3 b = t < 1.0 ? vec3(1.0, 0.43, 0.70) : t < 2.0 ? vec3(0.66, 0.50, 1.0) : t < 3.0 ? vec3(0.40, 0.64, 1.0) : t < 4.0 ? vec3(0.33, 0.86, 0.72) : t < 5.0 ? vec3(1.0, 0.84, 0.34) : vec3(1.0, 0.58, 0.40);
  return mix(a, b, f);
}`;

export const NOISE = `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.03 + 11.7;
    a *= 0.5;
  }
  return v;
}`;

/** What the air does to anything far away: it takes the colour of the horizon behind it. */
export const AIR = `
uniform vec3 uZenith;
uniform vec3 uHigh;
uniform vec3 uMid;
uniform vec3 uLow;
uniform vec3 uHorizon;
uniform vec3 uSunCol;
uniform vec3 uSunDir;
uniform vec3 uSnowLit;
uniform vec3 uSnowShade;
uniform float uGlow;
/** The bare sky at a height: 0 on the horizon, 1 straight up as far as the picture reaches. */
vec3 skyAt(float e) {
  vec3 c = mix(uHorizon, uLow, smoothstep(0.0, 0.16, e));
  c = mix(c, uMid, smoothstep(0.1, 0.36, e));
  c = mix(c, uHigh, smoothstep(0.28, 0.68, e));
  return mix(c, uZenith, smoothstep(0.58, 1.15, e));
}`;

/**
 * The music on the tree. Each of the last notes played lights the height it
 * belongs to (low notes below, high notes above) and fades: x height 0..1,
 * y seconds since it sounded, z strength.
 */
export const NOTES = `
uniform vec3 uNotes[6];
uniform float uBeat;
/** With music the garland waits, half asleep, for its notes. */
uniform float uTune;
float played(float h) {
  float s = 0.0;
  for (int i = 0; i < 6; i++) {
    vec3 n = uNotes[i];
    float d = (h - n.x) * 7.0;
    s += n.z * exp(-d * d) * exp(-n.y * 3.2);
  }
  // However many sound at once, the tree shines, it does not burn.
  return 0.86 * s / pow(1.0 + s * s * s, 0.3333);
}`;

/** A quaternion turning a vector. */
export const TURN = `
vec3 turn(vec4 q, vec3 v) {
  return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}`;
