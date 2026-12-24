import { describe, it, expect } from 'vitest';
import { terrainDots } from './terrain';

describe('terrainDots', () => {
  const away = terrainDots(1200, 800, 0, { x: 600, y: 500, strength: 0, glow: 0 });
  const near = terrainDots(1200, 800, 0, { x: 600, y: 500, strength: 1, glow: 1 });
  const dist = (d: { x: number; y: number }) => Math.hypot(d.x - 600, d.y - 500);

  it('pushes only the dots close to the pointer, outwards', () => {
    const wrong = away.filter((d, i) =>
      dist(d) < 90 ? dist(near[i]) <= dist(d) : dist(d) > 400 && (near[i].x !== d.x || near[i].y !== d.y));
    expect(wrong).toEqual([]);
  });

  it('keeps the dot count bounded on very wide screens', () => {
    expect(terrainDots(5000, 1400, 0, { x: 0, y: 0, strength: 0, glow: 0 }).length).toBeLessThan(23000);
  });
});
