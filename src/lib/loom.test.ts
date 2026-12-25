import { describe, it, expect } from 'vitest';
import { RULES, SIDE, newMotif, threadAt, type Rule } from './loom';

const N = SIDE * 2;
const cloth = (rule: Rule) => Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => threadAt(rule, r, c)));

describe('threadAt', () => {
  it.each(Object.keys(RULES) as Rule[])('%s stays inside the motif and repeats', (rule) => {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      expect(threadAt(rule, r, c)).toBeGreaterThanOrEqual(0);
      expect(threadAt(rule, r, c)).toBeLessThan(SIDE * SIDE);
      expect(threadAt(rule, r + N, c + N)).toBe(threadAt(rule, r, c));
    }
  });

  it('has the symmetry each rule promises', () => {
    const last = N - 1;
    const same = (rule: Rule, move: (r: number, c: number) => [number, number]) => {
      const t = cloth(rule);
      return t.every((row, r) => row.every((v, c) => { const [a, b] = move(r, c); return t[a][b] === v; }));
    };
    expect(same('mirror', (r, c) => [r, last - c])).toBe(true);
    expect(same('quarter', (r, c) => [c, last - r])).toBe(true);
    expect(same('kaleidoscope', (r, c) => [c, r])).toBe(true);
    expect(same('half', (r, c) => [SIDE - 1 - (r % SIDE) + SIDE * Math.floor(r / SIDE), last - c])).toBe(true);
    expect(same('steps', (r, c) => [SIDE - 1 - (r % SIDE) + SIDE * Math.floor(r / SIDE), (c + SIDE) % N])).toBe(true);
  });
});

it('newMotif uses every color', () => {
  for (let seed = 1; seed < 20; seed++) expect(new Set(newMotif(seed)).size).toBe(5);
});
