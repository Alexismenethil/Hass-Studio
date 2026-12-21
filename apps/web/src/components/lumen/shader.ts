/*
 * The opening of the site, drawn in one pass.
 *
 * Every pixel looks out from the middle of a bubble whose inside is papered
 * with the studio's work: website screens, phones, round details and a few
 * quiet blank cards. The paper bends away towards the edges of the screen
 * (`curve`), so the work wraps around the title instead of sitting flat behind
 * it, turns slowly sideways (the pan, driven from script), and breaks into a
 * prism at its edges (`aber`).
 *
 * A glass bubble with a face (the studio's mascot, drawn over it in HTML)
 * floats over the paper and magnifies what is under it; poked, it squashes and
 * stretches like jelly. A touch on the paper sends a ring through it, and now
 * and then the whole picture glitches for a few frames, in step with the
 * title's last line. Scrolling
 * flies into the bubble (`dive`) and on into the light (`light`): the prism
 * widens, the pictures overexpose from the middle outwards and the page is
 * left pearl, which is what the work is shown on next.
 *
 * The scene is evaluated three times, once per colour channel, at slightly
 * different places: that is the chromatic aberration, and inside the lens the
 * three places are further apart, which is what makes it read as glass. A
 * device that cannot keep up gets one look (uLooks): the prism goes, the rest
 * stays.
 */

export const MAX_TILES = 40;

export const VERTEX = /* glsl */ `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`;

export const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
out vec4 outColor;

uniform vec2 uRes;
uniform float uTime;
uniform sampler2D uAtlas;
uniform vec2 uAtlasPx;
uniform vec4 uRect[${MAX_TILES}];
uniform int uWebCount;
uniform int uTallCount;
uniform vec4 uLens;      // xy centre (scene units), z radius, w strength 0..1
uniform vec2 uLensSquash; // the glass squashed and stretched: x and y scale
uniform float uGlitch;   // 0..1 a burst of digital glitch
uniform vec4 uRipple;    // xy where the paper was touched, z seconds since, w strength
uniform float uIntro;    // 0..1 the bubble opening
uniform float uCurve;
uniform float uZoom;
uniform vec2 uPan;
uniform float uTwist;    // a turn of the whole paper around the middle, in radians
uniform float uCard;
uniform float uSquash;
uniform float uAber;
uniform float uDive;
uniform float uLight;
uniform float uClear;    // the clearing around the title, as an ellipse radius
uniform vec2 uClearShape;
uniform float uLooks;    // 3: one look per colour channel; 1: a single look
uniform vec3 uSpot;      // Hassi's place: xy centre, z radius (0: none)

const vec3 PEARL = vec3(0.961, 0.961, 0.949);
const vec3 BLANK = vec3(0.992, 0.992, 0.988);
const vec3 SKELETON = vec3(0.80, 0.80, 0.82);
const float TAU = 6.2831853;

// The studio's light: peach, pink, lilac, blue and a breath of mint, the way a
// prism or a soap film breaks white. Never the full rainbow: no yellow-green.
const vec3 HUES[5] = vec3[5](
  vec3(1.00, 0.63, 0.47),
  vec3(1.00, 0.47, 0.73),
  vec3(0.67, 0.50, 1.00),
  vec3(0.38, 0.62, 1.00),
  vec3(0.42, 0.90, 0.82)
);

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float box(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec3 prism(float t) {
  float x = fract(t) * 5.0;
  int i = int(floor(x));
  float f = smoothstep(0.0, 1.0, fract(x));
  return mix(HUES[i], HUES[(i + 1) % 5], f);
}

// "object-fit: cover" inside one tile of the atlas. s is 0..1 across the shape
// (y up); returns atlas coordinates.
vec2 coverTile(vec2 s, vec4 rect, float shapeAspect, float top) {
  float tileAspect = (rect.z * uAtlasPx.x) / (rect.w * uAtlasPx.y);
  vec2 c = s - 0.5;
  if (tileAspect > shapeAspect) c.x *= shapeAspect / tileAspect;
  else {
    float k = tileAspect / shapeAspect;
    c.y *= k;
    // Screens keep their top (the header and the hero) when they must be cut.
    c.y += (0.5 - 0.5 * k) * top;
  }
  vec2 t = c + 0.5;
  return rect.xy + vec2(t.x, 1.0 - t.y) * rect.zw;
}

vec3 scene(vec2 p) {
  // The bubble: equal angles from the middle, so the paper bends away at the
  // edges. uSquash keeps the bend even on a wide screen.
  vec2 e = p * vec2(uSquash, 1.0);
  float r = length(e);
  float k = uCurve;
  float g = r > 1e-4 ? atan(r * k) / (r * k) : 1.0;
  vec2 q = p * g;

  // Flying in, the paper turns a little around the middle, like a stair.
  float cs = cos(uTwist), sn = sin(uTwist);
  q = mat2(cs, sn, -sn, cs) * q;

  vec2 gq = q * uZoom + uPan;
  gq.y += 0.035 * sin(gq.x * 1.6 + uTime * 0.21);

  // A little more than a pixel, in the paper's own units, taken before any
  // branching so it is the same for the whole quad.
  vec2 fw = fwidth(gq);
  float px = max(fw.x, fw.y);

  vec2 cell = vec2(1.0, 0.68) * uCard;
  float row = floor(gq.y / cell.y);
  gq.x += mod(row, 2.0) * 0.5 * cell.x;
  vec2 id = floor(gq / cell);
  vec2 lc = (fract(gq / cell) - 0.5) * cell;
  vec2 half_ = cell * 0.5 - 0.055 * uCard;

  float h = hash21(id + 7.13);
  float h2 = hash21(id * 1.73 + 2.9);
  float h3 = hash21(id * 0.37 + 11.1);

  // What hangs in this cell: a website, a phone, a round detail, or nothing much.
  float isPhone = step(0.54, h) * (1.0 - step(0.76, h));
  float isRound = step(0.76, h) * (1.0 - step(0.9, h));
  float isBlank = step(0.9, h);
  float isWeb = 1.0 - isPhone - isRound - isBlank;
  if (uTallCount == 0) { isWeb += isPhone; isPhone = 0.0; }

  vec2 phoneHalf = vec2(half_.y * 0.47, half_.y);
  vec2 roundHalf = vec2(half_.y * 0.9);
  vec2 shapeHalf = isPhone * phoneHalf + isRound * roundHalf + (isWeb + isBlank) * half_;
  // Phones and rounds stand somewhere in their cell, not always in the middle.
  vec2 offset = vec2((h2 - 0.5) * max(half_.x - shapeHalf.x, 0.0) * 1.3, 0.0);
  vec2 sp = lc - offset;

  float radius = mix(0.075 * uCard, shapeHalf.x * 0.3, isPhone);
  float d = mix(box(sp, shapeHalf, radius), length(sp) - roundHalf.x, isRound);

  // Depth of field: the far edges and the middle are out of focus.
  vec2 sr = p * vec2(uSquash, 1.0);
  float rr = length(sr);
  float edgeBlur = smoothstep(0.55, 1.25, rr);
  float blur = edgeBlur * 1.2 + uDive * 0.9 + (1.0 - smoothstep(0.0, 0.6, rr)) * 0.6;
  float aa = px * (0.9 + edgeBlur * 1.8 + uDive * 1.6);
  float inside = 1.0 - smoothstep(-aa, aa, d);

  // Which picture, out of the web screens or the phone screens.
  int count = isPhone > 0.5 ? uTallCount : uWebCount;
  int base = isPhone > 0.5 ? uWebCount : 0;
  int pick = base + int(floor(h3 * float(max(count, 1)))) % max(count, 1);
  vec4 rect = uRect[pick];
  vec2 s = sp / (2.0 * shapeHalf) + 0.5;
  vec2 auv = coverTile(s, rect, shapeHalf.x / shapeHalf.y, 1.0 - isRound);

  // Mip level from the paper's pixel size and the tile's texel density.
  float texels = (rect.w * uAtlasPx.y) / (2.0 * shapeHalf.y);
  float lod = clamp(log2(max(px * texels, 1e-4)) + blur, 0.0, 4.5);
  vec3 picture = textureLod(uAtlas, auv, lod).rgb;

  // A blank card carries two or three grey lines, like copy not yet written.
  vec2 bl = sp / half_;
  float lines = 0.0;
  for (int i = 0; i < 3; i++) {
    float y = 0.42 - float(i) * 0.2;
    float w = 0.62 - float(i) * 0.14 - h2 * 0.12;
    float l = box(bl - vec2(-0.86 + w, y - 0.55), vec2(w, 0.035), 0.03);
    lines = max(lines, 1.0 - smoothstep(-0.02, 0.02, l));
  }
  vec3 blank = mix(BLANK, SKELETON, lines * 0.5);
  // Some blank cards are glass instead, tinted by the prism behind them.
  vec3 glass = mix(BLANK, prism(h2 * 0.9 + uTime * 0.02), 0.32 + 0.2 * (1.0 - bl.y * 0.5));
  blank = mix(blank, glass, step(0.955, h));
  vec3 fill = mix(picture, blank, isBlank);

  // A soft shadow lifts each card off the paper.
  float shade = (1.0 - smoothstep(0.0, 0.12 * uCard, d)) * (1.0 - inside) * 0.075;
  vec3 col = PEARL * (1.0 - shade);
  col = mix(col, fill, inside);

  // The prism: a thin rim of colour along the edges, stronger towards the
  // sides of the screen.
  float rim = (1.0 - smoothstep(0.0, 0.032 * uCard + aa * 0.5, abs(d))) * smoothstep(0.3, 1.15, rr);
  vec3 tint = prism(atan(sp.y, sp.x) / TAU + rr * 0.7 + uTime * 0.03 + h2);
  col = mix(col, col * 0.75 + tint * 0.5, rim * 0.6);

  // A sheen travels across the paper now and then.
  float band = sin((p.x * 0.8 + p.y * 0.5) * 1.6 - uTime * 0.23);
  float sheen = smoothstep(0.86, 1.0, band) * inside * (1.0 - isBlank);
  col = mix(col, col * 0.7 + prism(p.x * 0.4 + uTime * 0.05) * 0.4 + 0.12, sheen * 0.4);

  // The title's clearing: the work comes close but never covers the words.
  float clearing = smoothstep(uClear * 0.45, uClear, length(p * uClearShape));
  // And around Hassi, so it stands in a space of its own.
  if (uSpot.z > 0.0) clearing = min(clearing, smoothstep(uSpot.z * 0.8, uSpot.z * 2.1, length(p - uSpot.xy)));
  col = mix(PEARL, col, mix(0.06, 1.0, clearing));

  // Opening: the work appears from the middle outwards, like a ripple.
  float wave = uIntro * 2.6 - 0.3;
  float appear = smoothstep(rr - 0.45, rr + 0.05, wave);
  col = mix(PEARL, col, appear);

  // Into the light. The pictures lift and wash out from the middle outwards
  // while a ring of prism light opens around the title, then the page is left
  // pearl. Never through grey, never through a darker colour.
  float lift = smoothstep(0.0, 0.7, uLight);
  float reach = smoothstep(rr - 0.8, rr + 0.3, uLight * 2.4);
  col = mix(col, mix(col, vec3(1.0), 0.55) , lift * reach);
  float halo = exp(-pow((rr - (0.35 + uLight * 1.1)) / 0.32, 2.0)) * sin(3.14159 * clamp(uLight * 1.15, 0.0, 1.0));
  col += prism(rr * 0.6 + atan(sr.y, sr.x) / TAU * 0.5 - uTime * 0.04) * halo * 0.22;
  return mix(col, PEARL, smoothstep(0.45, 0.95, uLight));
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y * 2.0;

  // A touch sends a ring through the paper, like a drop on a soap film: it
  // bends the paper as it passes and catches the prism's light.
  float ringGlow = 0.0;
  float ringAngle = 0.0;
  if (uRipple.w > 0.0) {
    vec2 rd = p - uRipple.xy;
    float rl = length(rd);
    float fade = exp(-uRipple.z * 1.3) * uRipple.w;
    float ringPos = exp(-pow((rl - uRipple.z * 1.4) / 0.12, 2.0));
    p -= rd / max(rl, 1e-3) * ringPos * 0.085 * fade;
    ringGlow = ringPos * fade;
    ringAngle = atan(rd.y, rd.x) / TAU;
  }

  // A glitch: for a few frames bands of the picture jump sideways and the
  // colours come apart. The bands and their jumps change many times a second.
  float jolt = 0.0;
  if (uGlitch > 0.0) {
    float tick = floor(uTime * 30.0);
    float band = floor(gl_FragCoord.y / uRes.y * 24.0);
    float r = hash21(vec2(band, tick));
    float sgn = hash21(vec2(tick, band * 1.7)) < 0.5 ? -1.0 : 1.0;
    jolt = step(0.62, r) * sgn * (0.04 + 0.14 * r) * uGlitch;
    p.x += jolt;
  }

  vec2 m = uLens.xy;
  float R = uLens.z * uLens.w;
  vec2 dp0 = p - m;
  // The glass is measured squashed, so it bulges and narrows like jelly.
  vec2 dp = dp0 / uLensSquash;
  float d = length(dp);
  float pixel = 2.0 / uRes.y;
  float inLens = R > 0.0 ? 1.0 - smoothstep(R - pixel * 1.5, R + pixel * 1.5, d) : 0.0;
  float u = clamp(d / max(R, 1e-4), 0.0, 1.0);

  // Through the glass: the middle is magnified, the rim squeezed, and the
  // three colours bend by different amounts.
  float lens = 0.5 + 0.5 * u * u;
  float split = 0.085 * u * u;
  vec2 lr = m + dp0 * lens * (1.0 + split);
  vec2 lg = m + dp0 * lens;
  vec2 lb = m + dp0 * lens * (1.0 - split);

  // Outside the glass the aberration grows towards the edges of the screen,
  // and on the way into the light it opens into a full prism.
  float rr = dot(p * vec2(uSquash, 1.0), p * vec2(uSquash, 1.0));
  vec2 ab = p * (uAber * 0.0042 * rr + uDive * 0.006 + sin(3.14159 * uLight) * 0.03);
  ab.x += uGlitch * (0.012 + abs(jolt) * 0.25);
  vec2 sr = mix(p + ab, lr, inLens);
  vec2 sg = mix(p, lg, inLens);
  vec2 sb = mix(p - ab, lb, inLens);

  // The scene takes screen derivatives, so the choice of looks is made on a
  // uniform, the same for every pixel; a branch on anything else would break
  // them along its edge.
  vec3 col;
  if (uLooks > 1.5) col = vec3(scene(sr).r, scene(sg).g, scene(sb).b);
  else col = scene(sg);

  if (R > 0.0) {
    // A little milk in the glass, more in the middle, so whatever sits in it
    // reads on whatever picture is behind it.
    col = mix(col, vec3(1.0), inLens * (0.36 - 0.22 * u * u));
    float angle = atan(dp.y, dp.x) / TAU;
    vec3 iri = prism(angle * 1.5 + uTime * 0.06 + u * 0.8);
    // The coloured rim of the glass, brighter where it faces away.
    float fresnel = smoothstep(0.62, 1.0, u) * inLens;
    col = mix(col, col * 0.84 + iri * 0.45, fresnel * 0.9);
    // A highlight up and to the left, and a softer one below it.
    float spec = 1.0 - clamp(length(dp / R - vec2(-0.36, 0.42)) * 2.1, 0.0, 1.0);
    col += inLens * spec * spec * 0.5;
    float low = 1.0 - clamp(length(dp / R - vec2(0.3, -0.5)) * 3.0, 0.0, 1.0);
    col += inLens * low * low * 0.12 * iri;
    // A thin ring of light just outside the glass.
    float ring = exp(-pow((d - R) / (R * 0.05), 2.0));
    col += ring * iri * 0.3 * uLens.w;
  }

  col += prism(ringAngle + uTime * 0.1) * ringGlow * 0.32;

  // The corners dissolve into the paper, as in a photograph of light.
  float corner = smoothstep(1.35, 2.3, length(p * vec2(uSquash * 1.05, 1.0)));
  col = mix(col, PEARL, corner * 0.42);

  // A whisper of noise so the gradients never band.
  float n = hash21(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5;
  outColor = vec4(min(col, vec3(1.0)) + n / 255.0, 1.0);
}`;
