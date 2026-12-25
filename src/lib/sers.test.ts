import { describe, it, expect } from 'vitest';
import { BETA, ORDERS, RADIUS, REACH, enhancement, fieldAt, intensity, keepApart, ramanCounts, solveField } from './sers';

const x = { x: 1, y: 0 };
const y = { x: 0, y: 1 };
const pair = (gap: number) => [{ x: -RADIUS - gap / 2, y: 0 }, { x: RADIUS + gap / 2, y: 0 }];
const center = { x: 0, y: 0 };

describe('solveField', () => {
  it('gives the textbook field at the tip of one bead', () => {
    const tip = intensity(solveField([center], x), RADIUS, 0);
    expect(tip).toBeCloseTo((1 + BETA[0]) ** 2 + BETA[1] ** 2, 4);
  });

  it('leaves no field along the surface of perfect metal, however the beads are placed', () => {
    const beads = [{ x: -28, y: 3 }, { x: 25, y: -6 }, { x: 4, y: 45 }];
    const field = solveField(beads, { x: 0.6, y: 0.8 }, [1, 0], 30);
    for (const b of beads) {
      for (let a = 0; a < 6.28; a += 0.3) {
        const [ex, ey] = fieldAt(field, b.x + RADIUS * Math.cos(a), b.y + RADIUS * Math.sin(a));
        expect(Math.abs(-ex * Math.sin(a) + ey * Math.cos(a))).toBeLessThan(0.02);
      }
    }
  });

  it('has enough terms for the narrowest gap', () => {
    const [few, many] = [ORDERS, 48].map((orders) => enhancement(solveField(pair(1), x, BETA, orders), center));
    expect(few / many).toBeGreaterThan(0.85);
    expect(few / many).toBeLessThan(1.15);
  });

  it('gets stronger as beads close in, but only with the light along the gap', () => {
    const efs = [40, 10, 4, 1].map((gap) => enhancement(solveField(pair(gap), x), center));
    expect([...efs].sort((a, b) => a - b)).toEqual(efs);
    expect(efs[3]).toBeGreaterThan(1e4);
    expect(enhancement(solveField(pair(1), y), center)).toBeLessThan(1);
  });
});

it('keepApart lets the molecule into a 1 nm gap but not into the gold', () => {
  const beads = pair(1);
  const p = keepApart({ x: 3, y: 0.2 }, beads, RADIUS + REACH);
  for (const b of beads) expect(Math.hypot(p.x - b.x, p.y - b.y)).toBeGreaterThan(RADIUS + REACH - 0.05);
  expect(Math.abs(p.x)).toBeLessThan(0.2);
});

it('the spectrum grows with the enhancement', () => {
  expect(Math.max(...ramanCounts(1000)) / Math.max(...ramanCounts(1))).toBeCloseTo(1000, 3);
});
