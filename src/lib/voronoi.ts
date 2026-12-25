import { random } from './peak-game';

// The live version of the Voronoi picture, rebuilt by eye from the still.

export interface Point { x: number; y: number }
interface Scene {
  w: number;
  h: number;
  seed: number;
  /** The cursor, in pixels, and how much it counts: 0 (away) to 1 (present). */
  pointer: Point & { strength: number };
  /** Where the visitor clicked, in pixels, oldest first. */
  marks: Point[];
}

const near = (a: Point, b: Point, radius: number) =>
  Math.exp(-((a.x - b.x) ** 2 + (a.y - b.y) ** 2) / (2 * radius * radius));
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** The part of a w × h box that is closer to seeds[i] than to any other seed. */
export function voronoiCell(seeds: Point[], i: number, w: number, h: number): Point[] {
  let cell: Point[] = [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
  const s = seeds[i];
  const gap = (p: Point) => Math.hypot(p.x - s.x, p.y - s.y);
  // Nearest first. A seed more than twice as far as the farthest corner cannot cut the cell, nor can any after it.
  const others = seeds.map((p, k) => ({ k, d: gap(p) })).filter((o) => o.k !== i).sort((a, b) => a.d - b.d);
  for (const { k, d } of others) {
    if (!cell.length || d > 2 * Math.max(...cell.map(gap))) break;
    // Keep the side of the halfway line between the two seeds that s is on.
    const dx = seeds[k].x - s.x;
    const dy = seeds[k].y - s.y;
    const limit = (seeds[k].x ** 2 + seeds[k].y ** 2 - s.x ** 2 - s.y ** 2) / 2;
    const over = (p: Point) => p.x * dx + p.y * dy - limit;
    const kept: Point[] = [];
    cell.forEach((p, n) => {
      const q = cell[(n + 1) % cell.length];
      const a = over(p);
      const b = over(q);
      if (a <= 0) kept.push(p);
      if (a < 0 !== b < 0 && a !== b) kept.push({ x: p.x + ((q.x - p.x) * a) / (a - b), y: p.y + ((q.y - p.y) * a) / (a - b) });
    });
    cell = kept;
  }
  return cell;
}

/** Signed area and center of a polygon. */
export function areaAndCenter(cell: Point[]): { area: number; center: Point } {
  let area = 0;
  let x = 0;
  let y = 0;
  cell.forEach((p, n) => {
    const q = cell[(n + 1) % cell.length];
    const cross = p.x * q.y - q.x * p.y;
    area += cross / 2;
    x += ((p.x + q.x) * cross) / 6;
    y += ((p.y + q.y) * cross) / 6;
  });
  return { area: Math.abs(area), center: area ? { x: x / area, y: y / area } : cell[0] };
}

const RING_STEP = 0.075; // each ring is this much smaller than the cell
export function drawVoronoi(ctx: CanvasRenderingContext2D, { w, h, seed, pointer, marks }: Scene) {
  const rnd = random(seed);
  const count = Math.round(Math.min(220, Math.max(50, (w * h) / 4200)));
  const seeds: Point[] = Array.from({ length: count }, () => {
    const p = { x: rnd() * w, y: rnd() * h };
    // Seeds crowd towards the cursor, so the cells there shrink and fill with rings.
    const pull = 0.55 * pointer.strength * near(p, pointer, 110);
    return { x: p.x + (pointer.x - p.x) * pull, y: p.y + (pointer.y - p.y) * pull };
  });
  seeds.push(...marks);
  const mean = (w * h) / seeds.length;
  ctx.strokeStyle = 'rgb(235 164 96)';
  ctx.lineWidth = 1.2;
  seeds.forEach((_, i) => {
    const cell = voronoiCell(seeds, i, w, h);
    if (cell.length < 3) return;
    const { area, center } = areaAndCenter(cell);
    // Cells below the average size get rings; large ones stay empty.
    const rings = Math.round(9 * smooth(clamp01((1.05 * mean - area) / (0.2 * mean))));
    ctx.beginPath(); // one path per cell: a single huge path is far slower to stroke
    for (let r = 0; r <= rings; r++) {
      const k = 1 - r * RING_STEP;
      cell.forEach((p, n) => {
        const x = center.x + (p.x - center.x) * k;
        const y = center.y + (p.y - center.y) * k;
        if (n) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
      ctx.closePath();
    }
    ctx.stroke();
  });
}
