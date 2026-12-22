import {
  BufferAttribute,
  BufferGeometry,
  FrontSide,
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  NormalBlending,
  RawShaderMaterial,
  Sphere,
  Vector3,
  type Blending,
  type IUniform,
  type Side,
} from "three";

/** The same numbers in the same order for everybody: every tree grows alike. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (lo: number, hi: number, v: number) => {
  const t = clamp((v - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};
/** Closes in on a value at the same pace whatever the frame rate. */
export const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export type Uniforms = Record<string, IUniform>;

const VERTEX = `precision highp float;
precision highp int;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform vec3 cameraPosition;
/** Where a point lands on the screen, but as near to the eye as if it stood that much closer. */
vec4 nearer(vec3 w, vec3 eye, float by) {
  vec4 p = projectionMatrix * viewMatrix * vec4(w, 1.0);
  vec4 q = projectionMatrix * viewMatrix * vec4(w + normalize(eye - w) * by, 1.0);
  p.z = q.z / q.w * p.w;
  return p;
}
`;

/** A material out of its own two shaders, sharing whatever uniforms it is handed. */
export function paint(o: {
  vertex: string;
  fragment: string;
  uniforms: Uniforms;
  side?: Side;
  blending?: Blending;
  transparent?: boolean;
  depthWrite?: boolean;
  depthTest?: boolean;
  /** Its colour already carries its alpha (edges that were smoothed beforehand). */
  over?: boolean;
  /** Plain colours need no more than this, and some phones run them twice as fast. */
  cheap?: boolean;
}) {
  return new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: VERTEX + o.vertex,
    fragmentShader: (o.cheap ? "precision mediump float;\n" : "precision highp float;\nprecision highp int;\n") + "out vec4 outColor;\n" + o.fragment,
    uniforms: o.uniforms,
    side: o.side ?? FrontSide,
    blending: o.blending ?? NormalBlending,
    transparent: o.transparent ?? false,
    depthWrite: o.depthWrite ?? !o.transparent,
    depthTest: o.depthTest ?? true,
    // Light is added as it is, not weighed by an alpha.
    premultipliedAlpha: o.over || o.blending !== undefined,
  });
}

const everywhere = new Sphere(new Vector3(), 1e4);

/** A geometry from plain lists. Nothing here is ever culled by its box: shaders move it about. */
export function shape(attributes: Record<string, [list: ArrayLike<number>, size: number]>, index?: ArrayLike<number>) {
  const g = new BufferGeometry();
  for (const [name, [list, size]] of Object.entries(attributes)) g.setAttribute(name, new BufferAttribute(Float32Array.from(list), size));
  if (index) g.setIndex(new BufferAttribute(Uint16Array.from(index), 1));
  g.boundingSphere = everywhere;
  return g;
}

/** Many copies of one geometry, each with its own few numbers. */
export function copies(of: BufferGeometry, each: Record<string, [list: ArrayLike<number>, size: number]>, count: number) {
  const g = new InstancedBufferGeometry();
  g.index = of.index;
  for (const [name, attribute] of Object.entries(of.attributes)) g.setAttribute(name, attribute);
  for (const [name, [list, size]] of Object.entries(each))
    g.setAttribute(name, new InstancedBufferAttribute(list instanceof Float32Array ? list : Float32Array.from(list), size));
  g.instanceCount = count;
  g.boundingSphere = everywhere;
  return g;
}

/** One triangle that covers the whole picture. */
export const cover = () => shape({ position: [[-1, -1, 0, 3, -1, 0, -1, 3, 0], 3] });
