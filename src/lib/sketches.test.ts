import { describe, it, expect } from 'vitest';
import { random } from './peak-game';
import { areaAndCenter, voronoiCell } from './sketches';

describe('voronoiCell', () => {
  const rnd = random(3);
  const seeds = Array.from({ length: 40 }, () => ({ x: rnd() * 300, y: rnd() * 200 }));
  const cells = seeds.map((_, i) => voronoiCell(seeds, i, 300, 200));

  it('fills the box with no gaps or overlaps', () => {
    expect(cells.reduce((sum, c) => sum + areaAndCenter(c).area, 0)).toBeCloseTo(300 * 200, 3);
  });

  it('holds only points nearest to its own seed', () => {
    cells.forEach((cell, i) => {
      const { center: c } = areaAndCenter(cell);
      const gaps = seeds.map((s) => Math.hypot(s.x - c.x, s.y - c.y));
      expect(gaps.indexOf(Math.min(...gaps))).toBe(i);
    });
  });
});
