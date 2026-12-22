/*
 * Clay. Everything small and round in the place (the animals, the train, what
 * hangs from the tree) is modelled out of a few lumps that melt into each
 * other, and turned here into a mesh: a net is thrown over the lumps, pulled
 * tight onto their surface, and shaded by how closed in each spot is. It is
 * plain arithmetic, so it can be done away from the page's own thread.
 */
export type V3 = [x: number, y: number, z: number];

export type Lump = {
  /** A ball unless said otherwise. */
  k?: "ball" | "rod" | "box" | "ring" | "cone";
  at: V3;
  /** Radii of a ball, half the size of a box, how thick a rod is. */
  r: number | V3;
  /** Where a rod or a cone ends, and how thick it is there. */
  to?: V3;
  r2?: number;
  /** Turned about x, then y, then z. */
  turn?: V3;
  /** How round the corners of a box are. */
  round?: number;
  /** Taken away instead of put on. */
  cut?: boolean;
  /** Twice: once on each side of the middle. */
  both?: boolean;
};

export type Mass = {
  color: V3;
  /** From matt (0) to a wet eye (1). */
  gloss?: number;
  /** What moves it: see BONES in friends.ts. */
  bone?: number;
  /** How much it shines by itself. */
  glow?: number;
  /** How far its lumps melt into each other. */
  melt?: number;
  /** How closely the net is woven: cells along its longest side. */
  fine?: number;
  lumps: Lump[];
  /** How round the edges are where something was cut out of it. */
  soft?: number;
};

export type Clay = {
  position: Float32Array;
  normal: Float32Array;
  /** Colour, and how glossy. */
  tint: Float32Array;
  /** How open to the light, which bone, how much it glows. */
  way: Float32Array;
  index: Uint16Array;
};

type Field = (x: number, y: number, z: number) => number;

function lump(l: Lump): Field {
  const [ax, ay, az] = l.at;
  const r: V3 = typeof l.r === "number" ? [l.r, l.r, l.r] : l.r;
  const [ca, sa, cb, sb, cc, sc] = l.turn ? l.turn.flatMap((t) => [Math.cos(t), Math.sin(t)]) : [1, 0, 1, 0, 1, 0];
  const local = (x: number, y: number, z: number): V3 => {
    x -= ax;
    y -= ay;
    z -= az;
    if (!l.turn) return [x, y, z];
    // Undone in the opposite order.
    let t = x * cc + y * sc;
    y = -x * sc + y * cc;
    x = t;
    t = x * cb - z * sb;
    z = x * sb + z * cb;
    x = t;
    t = y * ca + z * sa;
    z = -y * sa + z * ca;
    y = t;
    return [x, y, z];
  };
  switch (l.k ?? "ball") {
    case "ball":
      return (x, y, z) => {
        const p = local(x, y, z);
        const k0 = Math.hypot(p[0] / r[0], p[1] / r[1], p[2] / r[2]);
        const k1 = Math.hypot(p[0] / (r[0] * r[0]), p[1] / (r[1] * r[1]), p[2] / (r[2] * r[2]));
        return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
      };
    case "box": {
      const c = l.round ?? 0.02;
      return (x, y, z) => {
        const p = local(x, y, z);
        const q = [Math.abs(p[0]) - r[0] + c, Math.abs(p[1]) - r[1] + c, Math.abs(p[2]) - r[2] + c];
        return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(q[0], q[1], q[2]), 0) - c;
      };
    }
    case "ring":
      // Lies flat unless it is turned: r[0] and r[2] are how wide it is, r2 how thick.
      return (x, y, z) => {
        const p = local(x, y, z);
        const k = Math.hypot(p[0] / r[0], p[2] / r[2]);
        const w = (k - 1) * Math.min(r[0], r[2]);
        return Math.hypot(w, p[1] / (r[1] || 1)) * Math.min(1, r[1] || 1) - (l.r2 ?? 0.03);
      };
    default: {
      // A rod with two ends, thick and thin.
      const to = l.to!;
      const d: V3 = [to[0] - ax, to[1] - ay, to[2] - az];
      const dd = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9;
      const one = r[0];
      const two = l.r2 ?? (l.k === "cone" ? 0.004 : one);
      return (x, y, z) => {
        x -= ax;
        y -= ay;
        z -= az;
        const h = Math.max(0, Math.min(1, (x * d[0] + y * d[1] + z * d[2]) / dd));
        return (Math.hypot(x - d[0] * h, y - d[1] * h, z - d[2] * h) - (one + (two - one) * h)) * 0.94;
      };
    }
  }
}

const mirrored = (l: Lump): Lump => ({
  ...l,
  both: false,
  at: [-l.at[0], l.at[1], l.at[2]],
  to: l.to && [-l.to[0], l.to[1], l.to[2]],
  turn: l.turn && [l.turn[0], -l.turn[1], -l.turn[2]],
});

const spread = (list: Lump[]) => list.flatMap((l) => (l.both ? [{ ...l, both: false }, mirrored(l)] : [l]));

function field(m: Mass): Field {
  const melt = m.melt ?? 0.03;
  const on = spread(m.lumps.filter((l) => !l.cut)).map(lump);
  const off = spread(m.lumps.filter((l) => l.cut)).map(lump);
  return (x, y, z) => {
    let d = on[0](x, y, z);
    for (let i = 1; i < on.length; i++) {
      const e = on[i](x, y, z);
      const h = Math.max(melt - Math.abs(d - e), 0) / melt;
      d = Math.min(d, e) - h * h * melt * 0.25;
    }
    for (const f of off) {
      const e = -f(x, y, z);
      const k = m.soft ?? Math.min(melt, 0.02);
      const h = Math.max(k - Math.abs(d - e), 0) / k;
      d = Math.max(d, e) + h * h * k * 0.25;
    }
    return d;
  };
}

/** The box a mass fits in. */
function bounds(m: Mass) {
  const lo = [1e9, 1e9, 1e9];
  const hi = [-1e9, -1e9, -1e9];
  for (const l of spread(m.lumps)) {
    if (l.cut) continue;
    const r: V3 = typeof l.r === "number" ? [l.r, l.r, l.r] : l.r;
    const reach =
      l.k === "ring" ? Math.max(r[0], r[2]) + (l.r2 ?? 0.03) : l.turn || l.k === "rod" || l.k === "cone" ? Math.max(...r) * (l.k === "box" ? 1.75 : 1) : 0;
    for (const p of l.to ? [l.at, l.to] : [l.at])
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], p[k] - (reach || r[k]));
        hi[k] = Math.max(hi[k], p[k] + (reach || r[k]));
      }
  }
  return { lo, hi };
}

/** Whether a mass is two things apart, one the image of the other. */
const apart = (m: Mass) =>
  m.lumps.every((l) => {
    const r = Math.max(...(typeof l.r === "number" ? [l.r] : l.r), l.r2 ?? 0);
    return l.both && !l.cut && Math.min(l.at[0], l.to?.[0] ?? 9) > r + (m.melt ?? 0.03) * 0.5;
  });

/** An arm: it moves away from what it was modelled against, so the shade between them is only a hint. */
const swings = (m: Mass) => m.bone === 2 || m.bone === 3;

/** Turns masses into one mesh; `fine` weaves all of it closer (1) or looser. */
export function model(masses: Mass[], fine = 1): Clay {
  const position: number[] = [];
  const normal: number[] = [];
  const tint: number[] = [];
  const way: number[] = [];
  const index: number[] = [];
  const fields = masses.map(field);
  const boxes = masses.map(bounds);

  masses.forEach((m, which) => {
    const pair = apart(m);
    const one = pair ? { ...m, lumps: m.lumps.map((l) => ({ ...l, both: false })) } : m;
    const f = pair ? field(one) : fields[which];
    const { lo, hi } = pair ? bounds(one) : boxes[which];
    const first = position.length / 3;
    const start = index.length;
    const size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
    // Never so loose that a bead stops being round.
    const s = size / Math.max(fine < 0.4 ? 5 : 7, (m.fine ?? 20) * fine);
    // Lumps that melt together swell a little past themselves: the net has to reach that far.
    const swell = (m.melt ?? 0.03) * 0.25 * Math.min(6, spread(one.lumps.filter((l) => !l.cut)).length - 1);
    const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / s) + 4 + 2 * Math.max(0, Math.ceil(swell / s) - 1));
    const from = [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2 - ((n[k] - 1) * s) / 2);
    const [nx, ny, nz] = n;
    const v = new Float32Array(nx * ny * nz);
    for (let z = 0, i = 0; z < nz; z++)
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) v[i] = f(from[0] + x * s, from[1] + y * s, from[2] + z * s);

    const own = new Int32Array(nx * ny * nz).fill(-1);
    const at = (x: number, y: number, z: number) => x + nx * (y + ny * z);
    const e = s * 0.08;
    const slope = (p: number[]): V3 => {
      const g: V3 = [
        f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]),
        f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]),
        f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e),
      ];
      const l = Math.hypot(...g) || 1;
      return [g[0] / l, g[1] / l, g[2] / l];
    };
    // One knot in every cell the surface goes through.
    for (let z = 0; z < nz - 1; z++)
      for (let y = 0; y < ny - 1; y++)
        for (let x = 0; x < nx - 1; x++) {
          let inside = 0;
          for (let c = 0; c < 8; c++) if (v[at(x + (c & 1), y + ((c >> 1) & 1), z + (c >> 2))] < 0) inside++;
          if (inside === 0 || inside === 8) continue;
          const sum = [0, 0, 0];
          let hits = 0;
          for (let a = 0; a < 8; a++)
            for (let bit = 1; bit < 8; bit <<= 1) {
              if (a & bit) continue;
              const b = a | bit;
              const p = [x + (a & 1), y + ((a >> 1) & 1), z + (a >> 2)];
              const q = [x + (b & 1), y + ((b >> 1) & 1), z + (b >> 2)];
              const va = v[at(p[0], p[1], p[2])];
              const vb = v[at(q[0], q[1], q[2])];
              if (va < 0 === vb < 0) continue;
              const t = va / (va - vb);
              for (let k = 0; k < 3; k++) sum[k] += p[k] + (q[k] - p[k]) * t;
              hits++;
            }
          const p = [0, 1, 2].map((k) => from[k] + (sum[k] / hits) * s);
          // Pulled onto the surface, so that few knots look like many.
          let g = slope(p);
          for (let k = 0; k < 2; k++) {
            const d = Math.max(-s * 0.7, Math.min(s * 0.7, f(p[0], p[1], p[2])));
            for (let j = 0; j < 3; j++) p[j] -= g[j] * d;
            g = slope(p);
          }
          own[at(x, y, z)] = position.length / 3;
          position.push(p[0], p[1], p[2]);
          normal.push(...g);
          tint.push(...m.color, m.gloss ?? 0.12);
          // How closed in it is: what stands within a palm of it, along its normal.
          let open = 1;
          for (const [far, weigh] of [
            [0.03, 7],
            [0.075, 3.4],
            [0.16, 1.5],
          ]) {
            let near = far;
            const q = [p[0] + g[0] * far, p[1] + g[1] * far, p[2] + g[2] * far];
            for (let o = 0; o < fields.length; o++) {
              const b = boxes[o];
              if (q[0] < b.lo[0] - far || q[0] > b.hi[0] + far || q[1] < b.lo[1] - far || q[1] > b.hi[1] + far || q[2] < b.lo[2] - far || q[2] > b.hi[2] + far)
                continue;
              const d = fields[o](q[0], q[1], q[2]);
              near = Math.min(near, swings(masses[o]) === swings(m) ? d : far - (far - d) * 0.35);
            }
            open -= Math.max(0, far - near) * weigh;
          }
          way.push(Math.max(0.12, Math.min(1, open)), m.bone ?? 0, m.glow ?? 0);
        }
    // And a patch across every edge of the grid that goes through it.
    const patch = (a: number, b: number, c: number, d: number, out: boolean) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      if (out) index.push(a, b, c, a, c, d);
      else index.push(a, c, b, a, d, c);
    };
    for (let z = 1; z < nz - 1; z++)
      for (let y = 1; y < ny - 1; y++)
        for (let x = 1; x < nx - 1; x++) {
          const here = v[at(x, y, z)] < 0;
          if (here !== v[at(x + 1, y, z)] < 0) patch(own[at(x, y - 1, z - 1)], own[at(x, y, z - 1)], own[at(x, y, z)], own[at(x, y - 1, z)], here);
          if (here !== v[at(x, y + 1, z)] < 0) patch(own[at(x - 1, y, z - 1)], own[at(x - 1, y, z)], own[at(x, y, z)], own[at(x, y, z - 1)], here);
          if (here !== v[at(x, y, z + 1)] < 0) patch(own[at(x - 1, y - 1, z)], own[at(x, y - 1, z)], own[at(x, y, z)], own[at(x - 1, y, z)], here);
        }
    if (pair) {
      const last = position.length / 3;
      const end = index.length;
      for (let i = first; i < last; i++) {
        position.push(-position[i * 3], position[i * 3 + 1], position[i * 3 + 2]);
        normal.push(-normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]);
        tint.push(tint[i * 4], tint[i * 4 + 1], tint[i * 4 + 2], tint[i * 4 + 3]);
        way.push(way[i * 3], way[i * 3 + 1], way[i * 3 + 2]);
      }
      for (let i = start; i < end; i += 3) index.push(index[i] + last - first, index[i + 2] + last - first, index[i + 1] + last - first);
    }
  });
  return {
    position: Float32Array.from(position),
    normal: Float32Array.from(normal),
    tint: Float32Array.from(tint),
    way: Float32Array.from(way),
    index: Uint16Array.from(index),
  };
}
