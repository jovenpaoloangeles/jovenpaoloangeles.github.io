// Surface-enhanced Raman scattering (SERS) in two dimensions: gold beads in
// water, lit by a 633 nm laser. The field is the quasi-static solution for
// coupled cylinders, so hot spots come from the physics, not from an effect.
// Lengths are in nanometres; fields are relative to the laser's.

export interface Point { x: number; y: number }

export const RADIUS = 25;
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

const GOLD: Complex = [-11.7, 1.24]; // permittivity at 633 nm, rounded from Johnson and Christy (1972)
const WATER = 1.77;
/** How strongly a gold cylinder answers the field. */
export const BETA: Complex = div([GOLD[0] - WATER, GOLD[1]], [GOLD[0] + WATER, GOLD[1]]);

export interface Field {
  beads: Point[];
  light: Point;
  orders: number;
  /** For each bead and order m: m·P and m·conj(Q), as re, im, re, im. */
  terms: Float32Array;
}

/**
 * Outside the gold the potential is −E₀·r + Σ P/z̄ᵐ + Q/zᵐ around each bead.
 * Every bead turns the field arriving from the others into its own P and Q, which
 * gives one linear system. z = x + iy, so space already uses i; the light's phase
 * needs its own, and P and conj(Q) carry its two halves.
 */
export function solveField(beads: Point[], light: Point, beta: Complex = BETA, orders = ORDERS): Field {
  const half = beads.length * orders;
  const size = half * 2;
  const re = Array.from({ length: size }, () => new Float64Array(size + 1));
  const im = Array.from({ length: size }, () => new Float64Array(size + 1));
  beads.forEach((a, i) => {
    for (let n = 1; n <= orders; n++) {
      const p = i * orders + n - 1;
      re[p][p] = 1;
      re[p + half][p + half] = 1;
    }
    const first = i * orders;
    const from = (sign: number) => mul(beta, [light.x / 2, (sign * light.y) / 2]);
    [re[first][size], im[first][size]] = from(-1);
    [re[first + half][size], im[first + half][size]] = from(1);
    beads.forEach((b, j) => {
      if (i === j) return;
      const inverse = div([1, 0], [(a.x - b.x) / RADIUS, (a.y - b.y) / RADIUS]);
      const powers: Complex[] = [[1, 0]];
      for (let k = 1; k <= 2 * orders; k++) powers.push(mul(powers[k - 1], inverse));
      for (let m = 1; m <= orders; m++) {
        let binomial = 1; // C(m + n − 1, n), with the sign of (−1)ⁿ
        for (let n = 1; n <= orders; n++) {
          binomial *= -(m + n - 1) / n;
          const t = powers[m + n];
          const row = i * orders + n - 1;
          const col = j * orders + m - 1;
          [re[row][col + half], im[row][col + half]] = mul(beta, [t[0] * binomial, t[1] * binomial]);
          [re[row + half][col], im[row + half][col]] = mul(beta, [t[0] * binomial, -t[1] * binomial]);
        }
      }
    });
  });

  // Gaussian elimination with partial pivoting.
  for (let c = 0; c < size; c++) {
    let best = c;
    for (let r = c + 1; r < size; r++) if (Math.hypot(re[r][c], im[r][c]) > Math.hypot(re[best][c], im[best][c])) best = r;
    [re[c], re[best]] = [re[best], re[c]];
    [im[c], im[best]] = [im[best], im[c]];
    for (let r = c + 1; r < size; r++) {
      if (!re[r][c] && !im[r][c]) continue;
      const f = div([re[r][c], im[r][c]], [re[c][c], im[c][c]]);
      for (let k = c; k <= size; k++) {
        re[r][k] -= f[0] * re[c][k] - f[1] * im[c][k];
        im[r][k] -= f[0] * im[c][k] + f[1] * re[c][k];
      }
    }
  }
  const x: Complex[] = new Array(size);
  for (let r = size - 1; r >= 0; r--) {
    let a = re[r][size];
    let b = im[r][size];
    for (let k = r + 1; k < size; k++) {
      a -= re[r][k] * x[k][0] - im[r][k] * x[k][1];
      b -= re[r][k] * x[k][1] + im[r][k] * x[k][0];
    }
    x[r] = div([a, b], [re[r][r], im[r][r]]);
  }

  const terms = new Float32Array(half * 4);
  for (let k = 0; k < half; k++) {
    const m = (k % orders) + 1;
    terms.set([m * x[k][0], m * x[k][1], m * x[k + half][0], -m * x[k + half][1]], k * 4);
  }
  return { beads, light, orders, terms };
}

/** The two halves of the field at a point: A = Ex + iEy, and B with the light's phase reversed. */
export function fieldAt({ beads, light, orders, terms }: Field, x: number, y: number): [ax: number, ay: number, bx: number, by: number] {
  const out: [number, number, number, number] = [light.x, light.y, light.x, light.y];
  beads.forEach((bead, i) => {
    const dx = (x - bead.x) / RADIUS;
    const dy = (y - bead.y) / RADIUS;
    const r2 = dx * dx + dy * dy;
    const w: Complex = [dx / r2, dy / r2]; // 1 / z̄
    for (const s of [0, 2]) {
      let sum: Complex = [0, 0];
      for (let m = orders - 1; m >= 0; m--) {
        const k = (i * orders + m) * 4 + s;
        const t = mul(sum, w);
        sum = [t[0] + terms[k], t[1] + terms[k + 1]];
      }
      const e = mul(mul(sum, w), w);
      out[s] += 2 * e[0];
      out[s + 1] += 2 * e[1];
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

/** Moves `p` until it is at least `distance` from every point in `others`. */
export function keepApart(p: Point, others: Point[], distance: number): Point {
  let { x, y } = p;
  for (let round = 0; round < 40; round++) {
    let moved = false;
    for (const o of others) {
      const dx = x - o.x;
      const dy = y - o.y;
      const d = Math.hypot(dx, dy);
      if (d >= distance - 1e-6) continue;
      x = o.x + (d ? dx / d : 1) * distance;
      y = o.y + (d ? dy / d : 0) * distance;
      moved = true;
    }
    if (!moved) break;
  }
  return { x, y };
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
