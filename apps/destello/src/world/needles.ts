import { Matrix4, Quaternion, Vector3 } from "three";
import { along, type P3, type Plan } from "./grow";
import { clamp, mix, seeded, shape, smooth } from "./kit";

/** The needle: seven corners from the stalk to the tip (five on a phone). Its two sides look a little away from each other. */
export function needle(lean = false) {
  const position: number[] = [];
  for (const [t, w] of lean
    ? [
        [0, 0.5],
        [0.52, 1],
      ]
    : [
        [0, 0.45],
        [0.34, 1],
        [0.72, 0.82],
      ])
    position.push(-w, t, -1, w, t, 1);
  position.push(0, 1, 0);
  return shape({ position: [position, 3] }, lean ? [0, 1, 2, 1, 3, 2, 2, 3, 4] : [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
}

export type Blade = { at: P3; rot: number[]; dim: number[]; info: number[] };

/** Lays the needles along the boughs, thick where there is room and thin at the tips. */
export function needles(plan: Plan, seed: number, look: { fine?: number; many?: number } = {}) {
  const { boughs, main } = plan;
  const { foot, top } = plan.shape;
  const { fine = 1, many = 1 } = look;
  const r = seeded(seed);
  const list: Blade[] = [];
  const x = new Vector3();
  const y = new Vector3();
  const z = new Vector3();
  const up = new Vector3(0, 1, 0);
  const m = new Matrix4();
  const q = new Quaternion();
  const put = (at: P3, dir: Vector3, face: Vector3, long: number, wide: number, bend: number, deep: number, bough: number) => {
    y.copy(dir).normalize();
    x.crossVectors(y, face).normalize();
    z.crossVectors(x, y).normalize();
    m.makeBasis(x, y, z);
    q.setFromRotationMatrix(m);
    const height = clamp((at[1] - foot) / (top - foot));
    list.push({
      at,
      rot: [q.x, q.y, q.z, q.w],
      dim: [long, wide * fine, bend, r()],
      info: [deep, bough, height, clamp(height * 0.74 + deep * 0.24)],
    });
  };
  const tangent = new Vector3();
  const side = new Vector3();
  const over = new Vector3();
  const dir = new Vector3();
  for (const b of boughs) {
    const n = Math.round(((b.main ? 10 : 8) + b.long * (b.main ? 27 : 20)) * many);
    const size = mix(0.66, 1, smooth(0.1, 1.1, b.long));
    for (let j = 0; j <= n; j++) {
      const s = clamp(0.13 + (0.88 * (j + (r() - 0.5) * 0.8)) / n, 0.1, 1);
      const p = along(b, s);
      const a = along(b, Math.max(0, s - 0.02));
      const c = along(b, s + 0.02);
      tangent.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
      side.crossVectors(up, tangent).normalize();
      over.crossVectors(tangent, side).normalize();
      const deep = clamp(Math.pow(s, 1.15) * (b.main ? 1 : 0.86));
      // Widest a third of the way out, closing towards the tip.
      const spread = mix(1.12, 0.2, Math.pow(s, 1.7));
      const span = (0.17 + 0.15 * Math.sin(Math.PI * clamp(s * 0.86 + 0.1))) * size;
      for (const w of [-1, 1])
        for (let k = 0; k < 2; k++) {
          const angle = spread * (0.8 + r() * 0.36);
          dir
            .copy(tangent)
            .multiplyScalar(Math.cos(angle))
            .addScaledVector(side, w * Math.sin(angle))
            .addScaledVector(over, (k ? -0.12 : 0.2) + (r() - 0.5) * 0.34);
          z.copy(over).addScaledVector(side, w * -0.3 + (r() - 0.5) * 0.5);
          put(p, dir, z.clone(), span * (0.8 + r() * 0.36), 0.0095 + 0.005 * r() + 0.003 * size, -0.03 - r() * 0.05, deep, b.id);
        }
      for (let k = 0; k < (b.main ? 2 : 1); k++) {
        dir
          .copy(tangent)
          .addScaledVector(over, 0.3 + r() * 0.5)
          .addScaledVector(side, (r() - 0.5) * 0.95);
        put(p, dir, over.clone().addScaledVector(tangent, -0.4), span * (0.62 + r() * 0.3), 0.0095 + 0.005 * r(), -0.04, deep, b.id);
      }
      if (j % 2 === 0) {
        dir
          .copy(tangent)
          .addScaledVector(over, -0.45 - r() * 0.35)
          .addScaledVector(side, (r() - 0.5) * 0.9);
        put(p, dir, over.clone(), span * 0.8, 0.011, 0.03, deep * 0.7, b.id);
      }
    }
  }
  // The leader, standing up to hold the star.
  for (let k = 0; k < 230; k++) {
    const h = k / 230;
    const a = k * 2.399;
    const lean = mix(2.1, 0.32, Math.pow(h, 0.7)) * (0.8 + r() * 0.4);
    dir.set(Math.sin(a) * lean, 0.75, Math.cos(a) * lean);
    const at: P3 = [Math.sin(a) * 0.02, mix(top - 0.66, top - 0.1, h), Math.cos(a) * 0.02];
    put(at, dir, new Vector3(-Math.sin(a), 0.6, -Math.cos(a)), mix(0.25, 0.12, h) * (0.8 + r() * 0.4), 0.0115, 0.04, 0.8, main - 1);
  }
  // Shuffled: any first part of the list is the whole tree, only thinner.
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export type Pads = { count: number; aPos: Float32Array; aRot: Float32Array; aDim: Float32Array; aInfo: Float32Array };

/** The snow that has settled on the boughs: soft pads along the top of each, thinner towards the tip. */
export function pads(plan: Plan, seed: number): Pads {
  const r = seeded(seed);
  const { foot, top } = plan.shape;
  const list: { pos: P3; rot: number[]; dim: number[]; info: number[] }[] = [];
  const x = new Vector3();
  const y = new Vector3();
  const z = new Vector3();
  const up = new Vector3(0, 1, 0);
  const m = new Matrix4();
  const q = new Quaternion();
  for (const b of plan.boughs) {
    const n = b.main ? Math.max(2, Math.round(1 + b.long * 4.6)) : Math.max(1, Math.round(b.long * 3.2));
    for (let j = 0; j < n; j++) {
      const s = clamp(mix(0.34, 0.93, n === 1 ? 0.7 : j / (n - 1)) + (r() - 0.5) * 0.13);
      const p = along(b, s);
      const a = along(b, s - 0.03);
      const c = along(b, s + 0.03);
      // z runs along the bough, y stands on it.
      z.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
      x.crossVectors(up, z).normalize();
      y.crossVectors(z, x).normalize();
      // Never quite in line with the bough, nor quite on its middle.
      const askew = (r() - 0.5) * 0.9;
      const off = (r() - 0.5) * 0.07;
      p[0] += x.x * off;
      p[2] += x.z * off;
      z.addScaledVector(x, askew).normalize();
      x.crossVectors(y, z).normalize();
      m.makeBasis(x, y, z);
      q.setFromRotationMatrix(m);
      const size = mix(0.56, 0.96, smooth(0.1, 1, b.long)) * (0.55 + r() * 0.6);
      const height = clamp((p[1] - foot) / (top - foot));
      const deep = clamp(Math.pow(s, 1.15) * (b.main ? 1 : 0.86));
      list.push({
        pos: [p[0] + y.x * 0.022, p[1] + y.y * 0.022, p[2] + y.z * 0.022],
        rot: [q.x, q.y, q.z, q.w],
        // Wide, high, long, and a number of its own.
        dim: [0.1 * size * mix(1, 0.7, s), 0.062 * size, 0.15 * size, r()],
        info: [deep, b.id, height, clamp(height * 0.74 + deep * 0.24)],
      });
    }
  }
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return {
    count: list.length,
    aPos: Float32Array.from(list.flatMap((p) => p.pos)),
    aRot: Float32Array.from(list.flatMap((p) => p.rot)),
    aDim: Float32Array.from(list.flatMap((p) => p.dim)),
    aInfo: Float32Array.from(list.flatMap((p) => p.info)),
  };
}

/** One pad: a little cushion, round on top and ragged at its hem. */
export function pad(lean = false) {
  const position: number[] = [0, 1, 0];
  const index: number[] = [];
  const around = lean ? 7 : 9;
  const rings = [
    [0.62, 0.74],
    [1, 0.12],
    [0.86, -0.32],
  ];
  rings.forEach(([out, y], k) => {
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2 + k * 0.35;
      const w = out * (k ? 1 + 0.13 * Math.sin(i * 4.1 + k) : 1);
      position.push(Math.sin(a) * w, y, Math.cos(a) * w);
    }
    for (let i = 0; i < around; i++) {
      const a = 1 + k * around + i;
      const b = 1 + k * around + ((i + 1) % around);
      if (!k) index.push(0, a, b);
      else index.push(a - around, a, b, a - around, b, b - around);
    }
  });
  return shape({ position: [position, 3] }, index);
}
