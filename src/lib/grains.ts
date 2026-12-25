import { random } from './peak-game';

// Grains in a metal. Crystals start as points and grow as circles until they
// touch. When all start together, the walls between them are a Voronoi pattern.

export interface Point { x: number; y: number }
export interface Grain extends Point {
  id: number;
  /** Radius squared. Between two grains, the larger one pushes the wall away. */
  weight: number;
  /** The direction of its crystal, in radians. */
  turn: number;
  /** While hot: the area it should have by now, so small errors do not add up. */
  goal?: number;
}
export interface Cell {
  /** Each corner carries the number of the grain across the wall that follows it, or −1 for no grain. */
  outline: (Point & { edge: number })[];
  /** Neighbors it shares a wall with. */
  sides: number;
  /** No part of the outline is still growing or on the edge of the block. */
  closed: boolean;
  area: number;
  center: Point;
}

const ARC = 40;
let walls = new Float64Array(256); // kept between calls, which come thousands of times a second
export interface Box { left: number; top: number; right: number; bottom: number }
/** The space of grains[i], cut by the wall to every other grain. In a melt it starts as a circle with a radius, in solid metal as the whole block. */
export function cellOf(grains: Grain[], i: number, space: number | Box): Cell | null {
  const g = grains[i];
  let corners = typeof space === 'number'
    ? Array.from({ length: ARC }, (_, k) => ({
      x: g.x + space * Math.cos((k / ARC) * 2 * Math.PI),
      y: g.y + space * Math.sin((k / ARC) * 2 * Math.PI),
      edge: -1,
    }))
    : [[space.left, space.top], [space.right, space.top], [space.right, space.bottom], [space.left, space.bottom]].map(([x, y]) => ({ x, y, edge: -1 }));
  let far = Math.max(...corners.map((p) => Math.hypot(p.x - g.x, p.y - g.y)));
  // How far the wall to each other grain stands from this grain's middle.
  if (walls.length < grains.length) walls = new Float64Array(grains.length * 2);
  for (let k = 0; k < grains.length; k++) {
    const o = grains[k];
    const d = Math.hypot(o.x - g.x, o.y - g.y) || 1e-6;
    walls[k] = k === i ? Infinity : (d * d + g.weight - o.weight) / (2 * d);
  }
  for (;;) {
    // Nearest wall first. Only a dozen or so matter, so finding them one by one beats sorting them all.
    let k = 0;
    for (let n = 1; n < grains.length; n++) if (walls[n] < walls[k]) k = n;
    const wall = walls[k];
    if (wall >= far) break; // nor can any after it reach the cell
    walls[k] = Infinity;
    const d = Math.hypot(grains[k].x - g.x, grains[k].y - g.y) || 1e-6;
    const nx = (grains[k].x - g.x) / d;
    const ny = (grains[k].y - g.y) / d;
    const over = (p: Point) => (p.x - g.x) * nx + (p.y - g.y) * ny - wall;
    const kept: typeof corners = [];
    corners.forEach((p, n) => {
      const q = corners[(n + 1) % corners.length];
      const a = over(p);
      const b = over(q);
      const crossing = () => ({ x: p.x + ((q.x - p.x) * a) / (a - b), y: p.y + ((q.y - p.y) * a) / (a - b) });
      if (a <= 0) kept.push(p);
      if (a <= 0 && b > 0) kept.push({ ...crossing(), edge: k });
      else if (a > 0 && b <= 0) kept.push({ ...crossing(), edge: p.edge });
    });
    if (kept.length < 3) return null;
    corners = kept;
    far = Math.max(...corners.map((p) => Math.hypot(p.x - g.x, p.y - g.y)));
  }
  let area = 0;
  let cx = 0;
  let cy = 0;
  corners.forEach((p, n) => {
    const q = corners[(n + 1) % corners.length];
    const cross = (p.x - g.x) * (q.y - g.y) - (q.x - g.x) * (p.y - g.y);
    area += cross / 2;
    cx += ((p.x + q.x - 2 * g.x) * cross) / 6;
    cy += ((p.y + q.y - 2 * g.y) * cross) / 6;
  });
  if (area < 1e-6) return null;
  return {
    outline: corners,
    sides: new Set(corners.map((c) => c.edge).filter((e) => e >= 0)).size,
    closed: corners.every((c) => c.edge >= 0),
    area,
    center: { x: g.x + cx / area, y: g.y + cy / area },
  };
}

/** `count` crystals scattered over a w × h view and a margin around it, so grains run off the edge. */
export function scatter(count: number, w: number, h: number, margin: number, seed: number): Point[] {
  const rnd = random(seed);
  // Of a few tries, keep the point with the most room, so none start on top of each other.
  const points: Point[] = [];
  for (let i = 0; i < count; i++) {
    let best = { x: 0, y: 0 };
    let room = -1;
    for (let k = 0; k < 3; k++) {
      const p = { x: -margin + rnd() * (w + 2 * margin), y: -margin + rnd() * (h + 2 * margin) };
      const r = Math.min(Infinity, ...points.map((o) => Math.hypot(o.x - p.x, o.y - p.y)));
      if (r > room) [best, room] = [p, r];
    }
    points.push(best);
  }
  return points;
}

/** Whether the grains, as circles, cover the whole view. */
export function isSolid(grains: Grain[], w: number, h: number): boolean {
  if (!grains.length) return false;
  for (let c = 0; c <= 24; c++) {
    for (let r = 0; r <= 16; r++) {
      const x = (c / 24) * w;
      const y = (r / 16) * h;
      if (!grains.some((g) => (g.x - x) ** 2 + (g.y - y) ** 2 <= g.weight)) return false;
    }
  }
  return true;
}

/** The area gained when the weight grows by 1: each wall moves by 1 / (2 × distance). */
function give(grains: Grain[], g: Grain, { outline }: Cell): number {
  return outline.reduce((sum, p, n) => {
    const o = grains[p.edge];
    if (!o) return sum;
    const q = outline[(n + 1) % outline.length];
    return sum + Math.hypot(q.x - p.x, q.y - p.y) / (2 * Math.hypot(o.x - g.x, o.y - g.y));
  }, 0);
}

/**
 * Hot metal for `dt` seconds. By von Neumann's rule a grain's area changes in
 * proportion to its number of neighbors minus six, so few-sided grains shrink
 * and vanish while many-sided ones grow. `speed` is an area per second.
 */
export function anneal(grains: Grain[], block: Box, speed: number, dt: number): Grain[] {
  const pace = Math.min(1, dt * 0.7);
  let next = grains.flatMap((g, i): Grain[] => {
    const cell = cellOf(grains, i, block);
    if (!cell) return [];
    if (!cell.closed) return [{ ...g, goal: undefined }];
    const goal = (g.goal ?? cell.area) + (cell.sides - 6) * speed * dt;
    if (goal < speed * 0.1) return [];
    // The middle follows the shape, or the walls would drift out of it.
    return [{ ...g, goal, x: g.x + (cell.center.x - g.x) * pace, y: g.y + (cell.center.y - g.y) * pace }];
  });
  // Moving the middles changed the areas too, so set the weights that give the areas the rule asks for.
  for (let round = 0; round < 4; round++) {
    const from = next;
    next = from.map((g, i) => {
      const cell = g.goal ? cellOf(from, i, block) : null;
      if (!cell?.closed) return g;
      return { ...g, weight: g.weight + (0.7 * (g.goal! - cell.area)) / Math.max(give(from, g, cell), 0.2) };
    });
  }
  return next;
}

/** Evens the grains out towards a honeycomb. */
export function settle(grains: Grain[], block: Box, dt: number): Grain[] {
  const mean = grains.reduce((s, g) => s + g.weight, 0) / (grains.length || 1);
  const pace = Math.min(1, dt * 3);
  return grains.map((g, i) => {
    const to = cellOf(grains, i, block)?.center ?? g;
    return { ...g, goal: undefined, x: g.x + (to.x - g.x) * pace, y: g.y + (to.y - g.y) * pace, weight: g.weight + (mean - g.weight) * pace };
  });
}
