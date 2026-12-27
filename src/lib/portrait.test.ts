import { expect, it } from 'vitest';
import { ENTRANCE, LINES, PHOTO, PORTRAIT, TO_PHOTO, TO_PORTRAIT, lengthOf, lookAt, lookOf } from './portrait';
import data from './portrait-lines.json';

const rested = (look: ReturnType<typeof lookOf>, pose: typeof PHOTO) => {
  for (const part of ['cover', 'drawn', 'wound'] as const) for (const v of look[part]) expect(v).toBeCloseTo(pose[part], 5);
};

it('has a full wave for every line, from the top edge to the bottom', () => {
  const gap = data.rows[1] - data.rows[0];
  expect(data.rows[0]).toBeLessThan(gap);
  expect(data.width - data.rows[LINES - 1]).toBeLessThan(gap);
  expect(data.phase).toHaveLength(LINES);
  for (const part of [data.phase, data.size]) expect(part.every((line) => line.length === data.width / data.step)).toBe(true);
});

it('ends the entrance on the photo, within 5 seconds, after passing through the portrait', () => {
  const start = lookOf({ cover: 1, drawn: 0, wound: 0 });
  expect(lengthOf(ENTRANCE)).toBeLessThan(5000);
  rested(lookAt(start, ENTRANCE, 2800), PORTRAIT);
  rested(lookAt(start, ENTRANCE, lengthOf(ENTRANCE)), PHOTO);
});

it('turns round halfway without a jump, and still arrives', () => {
  const half = lookAt(lookOf(PHOTO), TO_PORTRAIT, 400);
  expect(lookAt(half, TO_PHOTO, 0)).toEqual(half);
  rested(lookAt(half, TO_PHOTO, lengthOf(TO_PHOTO)), PHOTO);
});
