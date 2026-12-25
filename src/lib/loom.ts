import { random } from './peak-game';

/** The motif is SIDE × SIDE threads; each entry is a thread color, 0 to 4. */
export const SIDE = 12;
export type Motif = number[];

// Each rule says which thread of the motif shows at a row and column of the
// cloth: `r` and `c` inside the tile, `tr` and `tc` for the tile itself.
type Fold = (r: number, c: number, tr: number, tc: number) => [r: number, c: number];
const flip = (v: number) => SIDE - 1 - v;
const mirror: Fold = (r, c, tr, tc) => [tr % 2 ? flip(r) : r, tc % 2 ? flip(c) : c];

export const RULES = {
  repeat: { label: 'Repeat', fold: (r, c) => [r, c] },
  steps: { label: 'Footsteps', fold: (r, c, _tr, tc) => [tc % 2 ? flip(r) : r, c] },
  half: { label: 'Half turn', fold: (r, c, _tr, tc) => (tc % 2 ? [flip(r), flip(c)] : [r, c]) },
  mirror: { label: 'Mirror', fold: mirror },
  quarter: {
    label: 'Quarter turn',
    fold: (r, c, tr, tc) => {
      if (tr % 2 === 0) return tc % 2 === 0 ? [r, c] : [flip(c), r];
      return tc % 2 === 0 ? [c, flip(r)] : [flip(r), flip(c)];
    },
  },
  kaleidoscope: {
    label: 'Kaleidoscope',
    fold: (r, c, tr, tc) => {
      const [a, b] = mirror(r, c, tr, tc);
      return a < b ? [b, a] : [a, b];
    },
  },
} satisfies Record<string, { label: string; fold: Fold }>;
export type Rule = keyof typeof RULES;

/** Which thread of the motif shows at this row and column of the cloth. */
export function threadAt(rule: Rule, row: number, col: number): number {
  const [r, c] = RULES[rule].fold(row % SIDE, col % SIDE, Math.floor(row / SIDE), Math.floor(col / SIDE));
  return r * SIDE + c;
}

/** A random motif made of soft blobs, so it has shapes and not only noise. */
export function newMotif(seed: number): Motif {
  const rnd = random(seed);
  let field = Array.from({ length: SIDE * SIDE }, rnd);
  const at = (r: number, c: number) => field[((r + SIDE) % SIDE) * SIDE + ((c + SIDE) % SIDE)];
  for (let round = 0; round < 2; round++) {
    field = field.map((v, i) => {
      const r = Math.floor(i / SIDE);
      const c = i % SIDE;
      return (v + at(r - 1, c) + at(r + 1, c) + at(r, c - 1) + at(r, c + 1)) / 5;
    });
  }
  const sorted = [...field].sort((a, b) => a - b);
  const cuts = [0.34, 0.58, 0.78, 0.92].map((q) => sorted[Math.floor(q * sorted.length)]);
  return field.map((v) => cuts.filter((cut) => v >= cut).length);
}
