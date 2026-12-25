// Surface-enhanced Raman scattering (SERS) in two dimensions: gold beads and
// rounded stars in water, lit by a 633 nm laser. The field is the quasi-static
// solution for all of them together, so hot spots come from the physics.
// Lengths are in nanometres; fields are relative to the laser's.

export interface Point { x: number; y: number }

export const MIN_GAP = 1;
/** The molecule's own half width: the nearest its center gets to gold. */
export const REACH = 0.5;
export const MAX_BEADS = 6;
/** Terms kept for each bead. Fields in a 1 nm gap need about this many. */
export const ORDERS = 24;

type Complex = readonly [re: number, im: number];
const mul = (a: Complex, b: Complex): Complex => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const div = (a: Complex, b: Complex): Complex => {
  const n = b[0] ** 2 + b[1] ** 2;
  return [(a[0] * b[0] + a[1] * b[1]) / n, (a[1] * b[0] - a[0] * b[1]) / n];
};

/** Gold's permittivity divided by water's, at 633 nm. Gold rounded from Johnson and Christy (1972). */
export const GOLD: Complex = [-11.7 / 1.77, 1.24 / 1.77];

/**
 * An outline is the image of the unit circle under z = w + c₁/w⁴ + c₂/w⁹, times
 * `scale`. That gives a circle or a five-pointed star with rounded tips, and turns
 * everything outside the star into everything outside a circle.
 */
export const SHAPES = {
  sphere: { scale: 25, c1: 0, c2: 0 },
  star: { scale: 27, c1: 0.17, c2: -0.025 },
} as const;
export type Kind = keyof typeof SHAPES;
export interface Bead extends Point { kind: Kind; /** radians */ turn: number }

/** z(w) and its derivative, for |w| near or above 1, before scaling and turning. */
function outline(kind: Kind, w: Complex): [z: Complex, slope: Complex] {
  const { c1, c2 } = SHAPES[kind];
  if (!c1) return [w, [1, 0]];
  const v = div([1, 0], w);
  const v2 = mul(v, v);
  const v5 = mul(mul(v2, v2), v);
  const v10 = mul(v5, v5);
  return [
    mul(w, [1 + c1 * v5[0] + c2 * v10[0], c1 * v5[1] + c2 * v10[1]]),
    [1 - 4 * c1 * v5[0] - 9 * c2 * v10[0], -4 * c1 * v5[1] - 9 * c2 * v10[1]],
  ];
}

// Asked for thousands of times a frame, so each bead's is kept.
const axes = new WeakMap<Bead, Complex>();
function axis(bead: Bead): Complex {
  let known = axes.get(bead);
  if (!known) {
    const { scale } = SHAPES[bead.kind];
    axes.set(bead, (known = [scale * Math.cos(bead.turn), scale * Math.sin(bead.turn)]));
  }
  return known;
}

/** The w of a point, by Newton's method. Inside the gold it is only good for telling so: |w| < 1. */
function unwrap(bead: Bead, x: number, y: number): [w: Complex, slope: Complex] {
  const z = div([x - bead.x, y - bead.y], axis(bead));
  if (bead.kind === 'sphere') return [z, [1, 0]];
  const size = Math.hypot(z[0], z[1]);
  let w: Complex = size > 1 ? z : size ? [z[0] / size, z[1] / size] : [1, 0];
  // The valleys are 0.8 from the middle, so this is deep in the gold, where the search would get lost.
  if (size < 0.78) return [[w[0] * 0.9, w[1] * 0.9], [1, 0]];
  let slope: Complex = [1, 0];
  for (let k = 0; k < 7; k++) {
    const [at, s] = outline(bead.kind, w);
    slope = s;
    const step = div([at[0] - z[0], at[1] - z[1]], s);
    w = [w[0] - step[0], w[1] - step[1]];
    const r = Math.hypot(w[0], w[1]);
    if (r < 0.9) w = r ? [(w[0] / r) * 0.9, (w[1] / r) * 0.9] : [0.9, 0];
  }
  // Outside the gold the search always settles. Where it did not, the point is inside a tip.
  const [at] = outline(bead.kind, w);
  if (Math.hypot(at[0] - z[0], at[1] - z[1]) > 1e-3) return [[(z[0] / size) * 0.9, (z[1] / size) * 0.9], [1, 0]];
  return [w, slope];
}

const NODES = 128;
/** cos and sin of p·θ at every node; `p` may be negative. */
const wave = (p: number, k: number): Complex => {
  const a = (2 * Math.PI * (((p * k) % NODES) + NODES)) / NODES;
  return [Math.cos(a), Math.sin(a)];
};
const RIMS = Object.fromEntries((['sphere', 'star'] as const).map((kind) => [kind, Array.from({ length: NODES }, (_, k) => outline(kind, wave(1, k))[0])])) as Record<Kind, Complex[]>;
const rim = (bead: Bead): Point[] => {
  const [c, s] = axis(bead);
  return RIMS[bead.kind].map(([x, y]) => ({ x: bead.x + x * c - y * s, y: bead.y + x * s + y * c }));
};

type Matrix = Complex[][];
/** Solves a·x = b for every column of b, in place. */
function solve(a: Matrix, b: Matrix): Matrix {
  const n = a.length;
  const width = b[0].length;
  const re = a.map((row, r) => Float64Array.from([...row.map((v) => v[0]), ...b[r].map((v) => v[0])]));
  const im = a.map((row, r) => Float64Array.from([...row.map((v) => v[1]), ...b[r].map((v) => v[1])]));
  for (let c = 0; c < n; c++) {
    let best = c;
    for (let r = c + 1; r < n; r++) if (re[r][c] ** 2 + im[r][c] ** 2 > re[best][c] ** 2 + im[best][c] ** 2) best = r;
    [re[c], re[best]] = [re[best], re[c]];
    [im[c], im[best]] = [im[best], im[c]];
    const [pr, pi] = [re[c], im[c]];
    for (let r = c + 1; r < n; r++) {
      const [f, g] = div([re[r][c], im[r][c]], [pr[c], pi[c]]);
      if (!f && !g) continue;
      const [rr, ri] = [re[r], im[r]];
      for (let k = c; k < n + width; k++) {
        rr[k] -= f * pr[k] - g * pi[k];
        ri[k] -= f * pi[k] + g * pr[k];
      }
    }
  }
  const x: Matrix = Array.from({ length: n }, () => new Array<Complex>(width));
  for (let col = 0; col < width; col++) {
    for (let r = n - 1; r >= 0; r--) {
      let p = re[r][n + col];
      let q = im[r][n + col];
      for (let k = r + 1; k < n; k++) {
        const v = x[k][col];
        p -= re[r][k] * v[0] - im[r][k] * v[1];
        q -= re[r][k] * v[1] + im[r][k] * v[0];
      }
      x[r][col] = div([p, q], [re[r][r], im[r][r]]);
    }
  }
  return x;
}

/**
 * How a shape answers. The potential arriving on its rim is Σ u₊e^{ipθ} + u₋e^{−ipθ};
 * what it sends out is Σ P/w̄ᵖ + Q/wᵖ. Returns the matrices that take u₊ + u₋ to
 * P + Q and u₊ − u₋ to P − Q.
 */
function answer(kind: Kind, gold: Complex, orders: number): [sum: Matrix, difference: Matrix] {
  const index = Array.from({ length: orders }, (_, k) => k);
  const identity = (v: Complex): Matrix => index.map((r) => index.map((c) => (r === c ? v : [0, 0])));
  // `slopes` takes a potential inside the shape to its slope across the rim. For a circle it changes nothing.
  let slopes = identity([1, 0]);
  if (kind !== 'sphere') {
    const plus: Matrix = index.map(() => []);
    const minus: Matrix = index.map(() => []);
    const fine = 256;
    for (const n of index) {
      const powers = Array.from({ length: fine }, (_, k) => {
        const a = (2 * Math.PI * k) / fine;
        const [z] = outline(kind, [Math.cos(a), Math.sin(a)]);
        const r = Math.hypot(z[0], z[1]) ** (n + 1);
        const t = Math.atan2(z[1], z[0]) * (n + 1);
        return [r * Math.cos(t), r * Math.sin(t)];
      });
      for (const p of index) {
        let a = 0;
        let b = 0;
        powers.forEach(([x, y], k) => {
          const t = (2 * Math.PI * (p + 1) * k) / fine;
          a += x * Math.cos(t) + y * Math.sin(t);
          b += x * Math.cos(t) - y * Math.sin(t);
        });
        plus[p][n] = [(a + b) / fine, 0];
        minus[p][n] = [(a - b) / fine, 0];
      }
    }
    // slopes · plus = minus, solved as plusᵀ · slopesᵀ = minusᵀ
    const flip = (m: Matrix): Matrix => index.map((r) => index.map((c) => m[c][r]));
    slopes = flip(solve(flip(plus), flip(minus)));
  }
  const lack: Complex = [1 - gold[0], -gold[1]];
  const scaled = (m: Matrix, by: Complex) => m.map((row) => row.map((v) => mul(v, by)));
  const plusOne = (m: Matrix, one: Complex) => m.map((row, r) => row.map((v, c): Complex => (r === c ? [v[0] + one[0], v[1] + one[1]] : v)));
  return [solve(plusOne(scaled(slopes, gold), [1, 0]), scaled(slopes, lack)), solve(plusOne(slopes, gold), identity(lack))];
}
const answers = new Map<string, [Matrix, Matrix]>();
const answerOf = (kind: Kind, gold: Complex, orders: number) => {
  const key = `${kind} ${gold} ${orders}`;
  if (!answers.has(key)) answers.set(key, answer(kind, gold, orders));
  return answers.get(key)!;
};

/** What P and Q of `from` make `to` send out, as four orders × orders blocks: P←P, P←Q, Q←P, Q←Q (re, im). */
function coupling(to: Bead, from: Bead, gold: Complex, orders: number): Float64Array[] {
  const n = orders;
  // First the potential of each term on the rim of `to`, as waves. F±[p][m]: 1/wᵐ → e^{±ipθ}.
  const plus = [new Float64Array(n * n), new Float64Array(n * n)];
  const minus = [new Float64Array(n * n), new Float64Array(n * n)];
  rim(to).forEach((node, k) => {
    const v = div([1 / NODES, 0], unwrap(from, node.x, node.y)[0]);
    const step: Complex = [v[0] * NODES, v[1] * NODES];
    let power: Complex = v;
    for (let m = 0; m < n; m++) {
      for (let p = 0; p < n; p++) {
        const [c, s] = WAVES[((p + 1) * k) % NODES];
        const at = p * n + m;
        const a = power[0] * c;
        const b = power[1] * s;
        const d = power[1] * c;
        const e = power[0] * s;
        plus[0][at] += a + b;
        plus[1][at] += d - e;
        minus[0][at] += a - b;
        minus[1][at] += d + e;
      }
      power = mul(power, step);
    }
  });
  // Then the answer of `to`. 1/w̄ᵐ makes the mirrored waves: conj(F∓).
  const [sum, difference] = answerOf(to.kind, gold, orders);
  const blocks = Array.from({ length: 8 }, () => new Float64Array(n * n));
  for (let r = 0; r < n; r++) {
    for (let k = 0; k < n; k++) {
      const same: Complex = [(sum[r][k][0] + difference[r][k][0]) / 2, (sum[r][k][1] + difference[r][k][1]) / 2];
      const swap: Complex = [(sum[r][k][0] - difference[r][k][0]) / 2, (sum[r][k][1] - difference[r][k][1]) / 2];
      if (Math.abs(same[0]) + Math.abs(same[1]) + Math.abs(swap[0]) + Math.abs(swap[1]) < 1e-14) continue;
      for (let m = 0; m < n; m++) {
        const at = k * n + m;
        const to_ = r * n + m;
        const add = (block: number, a: Complex, x: number, y: number) => {
          blocks[block][to_] += a[0] * x - a[1] * y;
          blocks[block + 1][to_] += a[0] * y + a[1] * x;
        };
        add(0, same, minus[0][at], -minus[1][at]);
        add(0, swap, plus[0][at], -plus[1][at]);
        add(2, same, plus[0][at], plus[1][at]);
        add(2, swap, minus[0][at], minus[1][at]);
        add(4, same, plus[0][at], -plus[1][at]);
        add(4, swap, minus[0][at], -minus[1][at]);
        add(6, same, minus[0][at], minus[1][at]);
        add(6, swap, plus[0][at], plus[1][at]);
      }
    }
  }
  return blocks;
}
const WAVES = Array.from({ length: NODES }, (_, k) => wave(1, k));

// Moving one bead leaves the other pairs as they were, and beads are never changed in place.
const pairs = new WeakMap<Bead, WeakMap<Bead, { orders: number; blocks: Float64Array[] }>>();
function pairOf(to: Bead, from: Bead, gold: Complex, orders: number) {
  if (gold !== GOLD) return coupling(to, from, gold, orders);
  if (!pairs.has(to)) pairs.set(to, new WeakMap());
  const known = pairs.get(to)!;
  if (known.get(from)?.orders !== orders) known.set(from, { orders, blocks: coupling(to, from, gold, orders) });
  return known.get(from)!.blocks;
}

/** Fewer terms are just as good when nothing is close, and much quicker to solve. */
function ordersFor(beads: Bead[]): number {
  const narrowest = Math.min(Infinity, ...beads.flatMap((a, i) => beads.slice(i + 1).map((b) => (Math.hypot(a.x - b.x, a.y - b.y) > 80 ? 80 : gapBetween(a, b).gap))));
  return narrowest < 4 ? ORDERS : narrowest < 10 ? 16 : 12;
}

export interface Field {
  beads: Bead[];
  light: Point;
  /** Places kept for each bead in `terms`. */
  orders: number;
  /** For each bead and order m: m·P and m·conj(Q), as re, im, re, im. */
  terms: Float32Array;
}

/**
 * Every bead answers the laser and what the others send out, which gives one
 * linear system for all P and Q. z = x + iy, so space already uses i; the light's
 * phase needs its own, and P and conj(Q) carry its two halves.
 */
export function solveField(beads: Bead[], light: Point, gold: Complex = GOLD, orders = ordersFor(beads)): Field {
  const half = beads.length * orders;
  const a: Matrix = Array.from({ length: 2 * half }, (_, r) => Array.from({ length: 2 * half }, (_, c): Complex => (r === c ? [1, 0] : [0, 0])));
  const b: Matrix = Array.from({ length: 2 * half }, (): Complex[] => [[0, 0]]);
  beads.forEach((bead, i) => {
    // The laser on the rim: −(ē·z + e·z̄)/2 with z = w + c₁/w⁴ + c₂/w⁹.
    const { scale, c1, c2 } = SHAPES[bead.kind];
    const e = div(mul([light.x, light.y], [scale, 0]), [Math.cos(bead.turn), Math.sin(bead.turn)]);
    const wavesIn: [p: number, part: number, mirrored: boolean][] = [[1, 1, false], [4, c1, true], [9, c2, true]];
    const [sum, difference] = answerOf(bead.kind, gold, orders);
    for (const [p, part, mirrored] of wavesIn) {
      const up: Complex = [(-part * e[0]) / 2, ((mirrored ? -1 : 1) * part * e[1]) / 2];
      const down: Complex = [up[0], -up[1]];
      for (let r = 0; r < orders; r++) {
        const s = mul(sum[r][p - 1], [up[0] + down[0], up[1] + down[1]]);
        const d = mul(difference[r][p - 1], [up[0] - down[0], up[1] - down[1]]);
        const [at, on] = [i * orders + r, half + i * orders + r];
        b[at][0] = [b[at][0][0] + (s[0] + d[0]) / 2, b[at][0][1] + (s[1] + d[1]) / 2];
        b[on][0] = [b[on][0][0] + (s[0] - d[0]) / 2, b[on][0][1] + (s[1] - d[1]) / 2];
      }
    }
    beads.forEach((from, j) => {
      if (i === j) return;
      const blocks = pairOf(bead, from, gold, orders);
      for (let r = 0; r < orders; r++) {
        for (let m = 0; m < orders; m++) {
          const k = r * orders + m;
          [0, 1, 2, 3].forEach((q) => {
            a[(q >> 1) * half + i * orders + r][(q & 1) * half + j * orders + m] = [-blocks[2 * q][k], -blocks[2 * q + 1][k]];
          });
        }
      }
    });
  });
  const x = solve(a, b);
  const places = Math.max(orders, ORDERS); // terms left out stay 0
  const terms = new Float32Array(beads.length * places * 4);
  for (let k = 0; k < half; k++) {
    const m = (k % orders) + 1;
    terms.set([m * x[k][0][0], m * x[k][0][1], m * x[k + half][0][0], -m * x[k + half][0][1]], (Math.floor(k / orders) * places + m - 1) * 4);
  }
  return { beads, light, orders: places, terms };
}

/** The two halves of the field at a point: A = Ex + iEy, and B with the light's phase reversed. */
export function fieldAt({ beads, light, orders, terms }: Field, x: number, y: number): [ax: number, ay: number, bx: number, by: number] {
  const out: [number, number, number, number] = [light.x, light.y, light.x, light.y];
  beads.forEach((bead, i) => {
    const [w, slope] = unwrap(bead, x, y);
    // Inside the gold, take the light at its surface.
    const r2 = Math.max(w[0] ** 2 + w[1] ** 2, Math.hypot(w[0], w[1]) || 1);
    const v: Complex = [w[0] / r2, w[1] / r2]; // 1 / w̄
    const whole = mul(slope, axis(bead));
    const spread = mul(mul(v, v), div([2, 0], [whole[0], -whole[1]]));
    for (const s of [0, 2]) {
      let sum: Complex = [0, 0];
      for (let m = orders - 1; m >= 0; m--) {
        const k = (i * orders + m) * 4 + s;
        const t = mul(sum, v);
        sum = [t[0] + terms[k], t[1] + terms[k + 1]];
      }
      const e = mul(sum, spread);
      out[s] += e[0];
      out[s + 1] += e[1];
    }
  });
  return out;
}

/** |E|² compared with the bare laser. */
export function intensity(field: Field, x: number, y: number): number {
  const [ax, ay, bx, by] = fieldAt(field, x, y);
  return (ax * ax + ay * ay + bx * bx + by * by) / 2;
}

/** The usual estimate: the light going in and the Raman light coming out are both enhanced, so |E|⁴. */
export const enhancement = (field: Field, at: Point) => intensity(field, at.x, at.y) ** 2;

/** The distance from the gold's surface, below 0 inside, and the way out. Exact close to the surface. */
export function clearance(bead: Bead, p: Point): { distance: number; out: Point } {
  const [w, slope] = unwrap(bead, p.x, p.y);
  const r = Math.hypot(w[0], w[1]) || 1;
  const whole = mul(slope, axis(bead));
  const steep = Math.hypot(whole[0], whole[1]);
  const n = mul([w[0] / r, w[1] / r], [whole[0] / steep, whole[1] / steep]);
  const distance = (r - 1) * steep;
  // Deep in a tip the search can end on the wrong side, so go straight away from the middle.
  const d = { x: p.x - bead.x, y: p.y - bead.y };
  const far = Math.hypot(d.x, d.y);
  if (distance < 0 && far && n[0] * d.x + n[1] * d.y < 0.2 * far) return { distance, out: { x: d.x / far, y: d.y / far } };
  return { distance, out: { x: n[0], y: n[1] } };
}

/** The narrowest gap between two beads, its middle, and the way from b to a. */
export function gapBetween(a: Bead, b: Bead): { gap: number; at: Point; out: Point } {
  // Distance to a sphere is quickest to find, so walk along the other one's rim.
  if (a.kind === 'sphere' && b.kind !== 'sphere') {
    const { gap, at, out } = gapBetween(b, a);
    return { gap, at, out: { x: -out.x, y: -out.y } };
  }
  let best = { gap: Infinity, at: { x: 0, y: 0 }, out: { x: 1, y: 0 } };
  for (const p of rim(a)) {
    const { distance, out } = clearance(b, p);
    if (distance < best.gap) best = { gap: distance, at: { x: p.x - (out.x * distance) / 2, y: p.y - (out.y * distance) / 2 }, out };
  }
  return best;
}

/** Moves the molecule out of the gold. */
export function freeMolecule(p: Point, beads: Bead[]): Point {
  let { x, y } = p;
  for (let round = 0; round < 80; round++) {
    let worst = 0;
    for (const bead of beads) {
      const { distance, out } = clearance(bead, { x, y });
      const short = REACH - distance;
      if (short < 1e-3) continue;
      worst = Math.max(worst, short);
      x += out.x * short;
      y += out.y * short;
    }
    if (!worst) break;
  }
  return { x, y };
}

/** Moves a bead as close to `to` as the others let it, or not at all where it does not fit. */
export function moveBead(bead: Bead, to: Point, others: Bead[]): Bead {
  for (const part of [1, 0.5, 0.2, 0.05]) {
    let moved = { ...bead, x: bead.x + (to.x - bead.x) * part, y: bead.y + (to.y - bead.y) * part };
    for (let round = 0; round < 16; round++) {
      let clear = true;
      for (const other of others) {
        if (Math.hypot(moved.x - other.x, moved.y - other.y) > 70) continue; // too far apart to touch
        const { gap, out } = gapBetween(moved, other);
        const short = MIN_GAP - gap;
        if (short < 0.02) continue;
        clear = false;
        moved = { ...moved, x: moved.x + out.x * short, y: moved.y + out.y * short };
      }
      if (clear) return moved;
    }
  }
  return bead;
}

/** Main Raman bands of rhodamine 6G, in cm⁻¹, with rough relative heights. */
export const BANDS: readonly (readonly [shift: number, height: number])[] = [
  [612, 0.75], [773, 0.5], [1127, 0.2], [1183, 0.45], [1311, 0.6], [1363, 1], [1509, 0.95], [1575, 0.45], [1650, 0.8],
];
export const SHIFTS = { from: 500, to: 1800, step: 2 };

/** Counts on the detector at each shift, before noise. Without gold the bands are far below the noise. */
export function ramanCounts(ef: number): number[] {
  const width = 8;
  return Array.from({ length: (SHIFTS.to - SHIFTS.from) / SHIFTS.step + 1 }, (_, i) => {
    const s = SHIFTS.from + i * SHIFTS.step;
    return BANDS.reduce((sum, [at, height]) => sum + (0.12 * ef * height) / (1 + ((s - at) / width) ** 2), 0);
  });
}
