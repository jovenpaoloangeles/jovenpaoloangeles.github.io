import { describe, it, expect } from 'vitest';
import { GOLD, MIN_GAP, ORDERS, REACH, clearance, enhancement, fieldAt, freeMolecule, gapBetween, intensity, moveBead, ramanCounts, solveField, type Bead } from './sers';

const x = { x: 1, y: 0 };
const y = { x: 0, y: 1 };
const center = { x: 0, y: 0 };
const sphere = (px: number, py = 0): Bead => ({ x: px, y: py, kind: 'sphere', turn: 0 });
const star = (px: number, py = 0, turn = 0): Bead => ({ x: px, y: py, kind: 'star', turn });
const pair = (gap: number) => [sphere(-25 - gap / 2), sphere(25 + gap / 2)];
const TIP = 27 * 1.145;

describe('solveField', () => {
  it('gives the textbook field at the edge of one sphere', () => {
    // 1 + β, with β = (ε − 1) / (ε + 1)
    const [r, i] = GOLD;
    const n = (r + 1) ** 2 + i ** 2;
    const beta = [(r * r + i * i - 1) / n, (2 * i) / n];
    expect(intensity(solveField([sphere(0)], x), 25, 0)).toBeCloseTo((1 + beta[0]) ** 2 + beta[1] ** 2, 4);
  });

  it('leaves no field along the surface of perfect metal, for stars and spheres together', () => {
    const beads = [star(-31, 2, 0.3), sphere(27, -5), star(3, 52, 1)];
    const field = solveField(beads, { x: 0.6, y: 0.8 }, [1e7, 0], 32);
    for (const b of beads) {
      for (let a = 0; a < 6.28; a += 0.2) {
        const far = { x: b.x + 40 * Math.cos(a), y: b.y + 40 * Math.sin(a) };
        let p = far;
        for (let k = 0; k < 30; k++) {
          const { distance, out } = clearance(b, p);
          p = { x: p.x - out.x * distance, y: p.y - out.y * distance };
        }
        const { out } = clearance(b, p);
        const [ex, ey] = fieldAt(field, p.x, p.y);
        expect(Math.abs(-ex * out.y + ey * out.x)).toBeLessThan(0.001);
      }
    }
  });

  it('agrees with a separate boundary-element solution for gold stars', () => {
    const near = (value: number, reference: number) => expect(Math.abs(value / reference - 1)).toBeLessThan(0.005);
    near(enhancement(solveField([star(0)], x, GOLD, ORDERS), { x: TIP + 0.5, y: 0 }), 617.07);
    near(enhancement(solveField([star(-TIP - 2), sphere(27)], { x: 0.8, y: 0.6 }), center), 28219);
  });

  it('has enough terms for the narrowest gap', () => {
    const [few, many] = [ORDERS, 40].map((orders) => enhancement(solveField(pair(1), x, GOLD, orders), center));
    expect(few / many).toBeGreaterThan(0.85);
    expect(few / many).toBeLessThan(1.15);
  });

  it('loses nothing by using fewer terms when there is room', () => {
    for (const gap of [4.1, 9.9, 10.1, 30]) {
      const beads = [star(-TIP - gap / 2), sphere(25 + gap / 2)];
      const [quick, full] = [solveField(beads, x), solveField(beads, x, GOLD, 32)].map((f) => enhancement(f, center));
      expect(Math.abs(quick / full - 1)).toBeLessThan(0.05);
    }
  });

  it('gets stronger as beads close in, but only with the light along the gap', () => {
    const efs = [40, 10, 4, 1].map((gap) => enhancement(solveField(pair(gap), x), center));
    expect([...efs].sort((a, b) => a - b)).toEqual(efs);
    expect(efs[3]).toBeGreaterThan(1e6);
    expect(enhancement(solveField(pair(1), y), center)).toBeLessThan(1);
  });

  it('makes a star tip hotter than a sphere', () => {
    const [tip, side] = [enhancement(solveField([star(0)], x), { x: TIP + 0.5, y: 0 }), enhancement(solveField([sphere(0)], x), { x: 25.5, y: 0 })];
    expect(tip).toBeGreaterThan(10 * side);
  });
});

describe('moving things', () => {
  it('lets the molecule into a 1 nm gap but not into the gold', () => {
    const beads = pair(1);
    const p = freeMolecule({ x: 3, y: 0.2 }, beads);
    for (const b of beads) expect(clearance(b, p).distance).toBeGreaterThan(REACH - 0.05);
    expect(Math.abs(p.x)).toBeLessThan(0.2);
  });

  it('knows inside from outside everywhere on a star', () => {
    for (let a = 0; a < 6.28; a += 0.05) {
      let outside = false;
      for (let r = 0; r < 60; r += 0.25) {
        const p = { x: r * Math.cos(a), y: r * Math.sin(a) };
        const { distance, out } = clearance(star(0), p);
        // Every way out leads away from the middle, and gold ends between the valleys and the tips.
        if (r > 1) expect(out.x * p.x + out.y * p.y).toBeGreaterThan(0);
        if (r < 21.5) expect(distance).toBeLessThan(0);
        if (r > 31) expect(distance).toBeGreaterThan(0);
        if (distance > 0) outside = true;
        else expect(outside).toBe(false); // one edge on the way out, no holes
      }
    }
  });

  it('keeps the smallest gap between any two shapes, even where there is no room', () => {
    const others = [sphere(-46, 14), sphere(40, 14), star(-3, 80, 0.4)];
    let moving = star(84, -44, 1);
    for (let k = 1; k <= 30; k++) {
      moving = moveBead(moving, { x: 84 - 2.9 * k, y: -44 + 2.6 * k }, others);
      for (const b of others) expect(gapBetween(moving, b).gap).toBeGreaterThan(MIN_GAP - 0.1);
    }
  });
});

it('the spectrum grows with the enhancement', () => {
  expect(Math.max(...ramanCounts(1000)) / Math.max(...ramanCounts(1))).toBeCloseTo(1000, 3);
});
