import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { decodeFaces, gridFor, placeFace } from './faces';

const faces = decodeFaces(JSON.parse(readFileSync('public/sketches/faces.json', 'utf8')));
const away = { x: 0, y: 0, strength: 0 };

describe('faces', () => {
  it('decodes every face to points around its center', () => {
    expect(faces).toHaveLength(1670);
    for (const p of faces.flat(2)) expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThanOrEqual(0.5);
  });

  it.each([[1232, 560], [358, 460]])('fits the whole crowd into %i × %i', (w, h) => {
    const grid = gridFor(faces.length, w, h);
    for (let i = 0; i < faces.length; i++) {
      const { x, y } = placeFace(i, 0.5, grid, w, h, away, 0);
      expect(x > 0 && x < w && y > 0 && y < h).toBe(true);
    }
  });

  it('brings everyone to the middle when they blend', () => {
    const grid = gridFor(faces.length, 800, 500);
    for (const chance of [0, 0.5, 1]) expect(placeFace(7, chance, grid, 800, 500, away, 1)).toMatchObject({ x: 400, y: 250, blend: 1 });
  });
});
