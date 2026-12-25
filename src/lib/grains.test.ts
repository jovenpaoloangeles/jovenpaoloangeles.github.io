import { describe, it, expect } from 'vitest';
import { anneal, cellOf, isSolid, scatter, settle, type Grain } from './grains';

const metal = (count = 90, seed = 3): Grain[] => scatter(count, 800, 500, 120, seed).map((p, id) => ({ ...p, id, weight: 1e4, turn: 0 }));
const block = { left: -120, top: -120, right: 920, bottom: 620 };
const cells = (grains: Grain[]) => grains.map((_, i) => cellOf(grains, i, block));

describe('cellOf', () => {
  it('gives every point to the nearest grain when all start together', () => {
    const grains = metal();
    cells(grains).forEach((cell, i) => {
      if (!cell?.closed) return;
      const gaps = grains.map((g) => Math.hypot(g.x - cell.center.x, g.y - cell.center.y));
      expect(gaps.indexOf(Math.min(...gaps))).toBe(i);
      // A corner is a meeting point: at least three grains are equally near.
      for (const p of cell.outline) {
        const near = grains.map((g) => Math.hypot(g.x - p.x, g.y - p.y)).sort((a, b) => a - b);
        expect(near[2] - near[0]).toBeLessThan(1e-6);
      }
    });
  });

  it('leaves a growing grain round until it touches another', () => {
    const [a, b] = [{ x: 0, y: 0, id: 0, weight: 100, turn: 0 }, { x: 50, y: 0, id: 1, weight: 100, turn: 0 }];
    expect(cellOf([a, b], 0, 10)).toMatchObject({ sides: 0, closed: false });
    expect(cellOf([a, b], 0, 30)).toMatchObject({ sides: 1, closed: false });
  });
});

it('isSolid waits for the last gap to close', () => {
  const grains = metal();
  expect(isSolid(grains.map((g) => ({ ...g, weight: 20 ** 2 })), 800, 500)).toBe(false);
  expect(isSolid(grains.map((g) => ({ ...g, weight: 300 ** 2 })), 800, 500)).toBe(true);
});

describe('anneal', () => {
  it('follows von Neumann: areas change by the number of sides minus six', () => {
    let grains = metal();
    const owed = new Map<number, number>(); // what each grain's area should be, added up here on its own
    for (let k = 0; k < 40; k++) {
      cells(grains).forEach((c, i) => {
        const { id } = grains[i];
        if (!c?.closed) owed.delete(id);
        else owed.set(id, (owed.get(id) ?? c.area) + (c.sides - 6) * 450 * 0.03);
      });
      grains = anneal(grains, block, 450, 0.03);
    }
    // Grains well inside, away from the open rim.
    const inside = cells(grains).flatMap((c, i) => (c?.closed && c.center.x > 100 && c.center.x < 700 && c.center.y > 100 && c.center.y < 400 ? [Math.abs(c.area - owed.get(grains[i].id)!)] : []));
    expect(inside.length).toBeGreaterThan(20);
    expect(Math.max(...inside)).toBeLessThan(250); // of areas around 8,000
  });

  it('leaves fewer, larger grains, and never a hole', () => {
    let grains = metal();
    const count = grains.length;
    for (let k = 0; k < 200; k++) grains = anneal(grains, block, 1800, 0.03);
    expect(grains.length).toBeLessThan(count * 0.8);
    expect(grains.length).toBeGreaterThan(5);
    for (let x = 5; x < 800; x += 40) for (let y = 5; y < 500; y += 40) {
      const power = grains.map((g) => (g.x - x) ** 2 + (g.y - y) ** 2 - g.weight);
      expect(cellOf(grains, power.indexOf(Math.min(...power)), block)).not.toBeNull();
    }
  });
});

it('settle evens the grains out and keeps them all in the block', () => {
  const spread = (grains: Grain[]) => {
    const areas = cells(grains).flatMap((c) => (c?.closed ? [c.area] : []));
    const mean = areas.reduce((s, v) => s + v, 0) / areas.length;
    return Math.sqrt(areas.reduce((s, v) => s + (v - mean) ** 2, 0) / areas.length) / mean;
  };
  let grains = metal();
  const before = spread(grains);
  for (let k = 0; k < 60; k++) grains = settle(grains, block, 0.1);
  expect(spread(grains)).toBeLessThan(before * 0.6);
  const inView = (list: Grain[]) => list.filter((g) => g.x > 0 && g.x < 800 && g.y > 0 && g.y < 500).length;
  expect(Math.abs(inView(grains) - inView(metal()))).toBeLessThan(6);
  // The cells still fill the block.
  expect(cells(grains).reduce((sum, c) => sum + (c?.area ?? 0), 0)).toBeCloseTo(1040 * 740, 0);
});
