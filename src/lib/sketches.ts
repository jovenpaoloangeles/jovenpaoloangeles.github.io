import { random } from './peak-game';

// Live versions of the Creative Coding pictures, rebuilt by eye from the stills.
// They are not the original Processing code.

export interface Point { x: number; y: number }
export interface Scene {
  w: number;
  h: number;
  seed: number;
  /** Seconds of movement so far. Stands still when the visitor does. */
  time: number;
  /** The cursor, in pixels, and how much it counts: 0 (away) to 1 (present). */
  pointer: Point & { strength: number };
  /** Where the visitor clicked, in pixels, oldest first. */
  marks: Point[];
}
interface Sketch {
  background: string;
  /** What moving and clicking do. */
  hint: string;
  draw: (ctx: CanvasRenderingContext2D, scene: Scene) => void;
}

const near = (a: Point, b: Point, radius: number) =>
  Math.exp(-((a.x - b.x) ** 2 + (a.y - b.y) ** 2) / (2 * radius * radius));
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

const TABLE = (() => {
  const rnd = random(11);
  return Float32Array.from({ length: 65536 }, rnd);
})();
/** Smooth random hills, 0 to 1. */
function noise(x: number, y: number, seed: number): number {
  const at = (i: number, j: number) => TABLE[(i + j * 251 + seed * 8191) & 65535];
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = smooth(x - i);
  const v = smooth(y - j);
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
}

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
function voronoi(ctx: CanvasRenderingContext2D, { w, h, seed, pointer, marks }: Scene) {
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

function skin(ctx: CanvasRenderingContext2D, { w, h, seed, time, pointer, marks }: Scene) {
  const gap = Math.max(7, Math.sqrt((w * h) / 9000));
  const reach = Math.min(w, h) * 0.16;
  ctx.fillStyle = 'rgb(206 206 206)';
  for (let gy = -h * 0.15; gy < h * 1.15; gy += gap) {
    ctx.beginPath(); // one path per row: a single huge path is far slower to fill
    for (let gx = -w * 0.15; gx < w * 1.15; gx += gap) {
      const p = { x: gx, y: gy };
      const u = gx / 210;
      const v = gy / 210;
      let up = noise(u, v + time * 0.12, seed) + 0.35 * noise(u * 2.7, v * 2.7 - time * 0.15, seed + 9) - 0.6;
      up += 0.75 * pointer.strength * near(p, pointer, reach);
      for (const m of marks) up += 0.6 * near(p, m, reach * 0.8);
      // Raised dots are nearer to the eye: larger, and spread from the middle.
      const zoom = 1 / (1 - 0.38 * Math.min(1.6, up));
      const x = w / 2 + (gx - w / 2) * zoom + (noise(u * 1.4, v * 1.4, seed + 5) - 0.5) * 40;
      const y = h / 2 + (gy - h / 2) * zoom - up * 34;
      if (x < -6 || y < -6 || x > w + 6 || y > h + 6) continue;
      const r = gap * 0.32 * zoom;
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, 7);
    }
    ctx.fill();
  }
}

function sigils(ctx: CanvasRenderingContext2D, { w, h, seed, pointer, marks }: Scene) {
  const size = Math.max(44, Math.min(w, h) / 9);
  const cols = Math.ceil(w / size);
  const rows = Math.ceil(h / size);
  const reach = size * 2.2;
  ctx.lineWidth = 1.3;
  ctx.lineJoin = 'round';
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const ox = (w - cols * size) / 2 + col * size;
      const oy = (h - rows * size) / 2 + row * size;
      const middle = { x: ox + size / 2, y: oy + size / 2 };
      // Every click in this square rewrites its sign.
      const rewrites = marks.filter((m) => Math.floor((m.x - ox) / size) === 0 && Math.floor((m.y - oy) / size) === 0).length;
      const rnd = random(seed * 7919 + row * 101 + col * 13 + rewrites * 4241);
      rnd();
      const points = Array.from({ length: 5 + Math.floor(rnd() * 3) }, () => ({
        x: ox + (0.05 + 0.3 * Math.floor(rnd() * 4)) * size,
        y: oy + (0.05 + 0.3 * Math.floor(rnd() * 4)) * size,
      }));
      const close = pointer.strength * near(middle, pointer, reach);
      const light = Math.round(110 + 80 * rnd() + (255 - 190) * close);
      ctx.strokeStyle = `rgb(${light} ${light} ${light})`;
      // Straight strokes away from the cursor, curves next to it.
      const bend = close / 3;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 0; i < points.length - 1; i++) {
        const a = points[Math.max(0, i - 1)];
        const b = points[i];
        const c = points[i + 1];
        const d = points[Math.min(points.length - 1, i + 2)];
        ctx.bezierCurveTo(b.x + (c.x - a.x) * bend, b.y + (c.y - a.y) * bend, c.x - (d.x - b.x) * bend, c.y - (d.y - b.y) * bend, c.x, c.y);
      }
      ctx.stroke();
    }
  }
}

function flower(ctx: CanvasRenderingContext2D, center: Point, radius: number, seed: number, { time, pointer }: Scene) {
  const turns = 8;
  const steps = turns * 40;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const out = i / steps;
    const turn = Math.floor(i / 40);
    const angle = (i / 40) * Math.PI * 2 + time * 0.25 * (1 - out);
    // Petals are deep in the heart of the flower and fade outside, where the line wanders and crosses itself.
    const petals = Math.sin(angle * 5 + turn * 1.9 + seed) * 0.34 * (1 - out) ** 1.5;
    const wander = (noise(i * 0.045, 0, seed) - 0.5) * 0.5 * smooth(Math.min(1, out * 3));
    const rough = (noise(i * 0.4, 7, seed) - 0.5) * 0.13;
    const r = radius * out * (1 + petals + wander + rough);
    let x = center.x + Math.cos(angle) * r;
    let y = center.y + Math.sin(angle) * r;
    // The line leans away from the cursor.
    const push = 46 * pointer.strength * near({ x, y }, pointer, 70);
    const d = Math.hypot(x - pointer.x, y - pointer.y) || 1;
    x += ((x - pointer.x) / d) * push;
    y += ((y - pointer.y) / d) * push;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
}

function flora(ctx: CanvasRenderingContext2D, scene: Scene) {
  const { w, h, seed, marks } = scene;
  ctx.strokeStyle = 'rgb(255 0 0)';
  ctx.lineWidth = 1.3;
  flower(ctx, { x: w / 2, y: h / 2 }, Math.min(w, h) * 0.42, seed, scene);
  marks.forEach((m, i) => flower(ctx, m, Math.min(w, h) * (0.1 + 0.12 * random(seed + i * 17)()), seed + i + 1, scene));
}

export const SKETCHES = {
  skin: { background: 'rgb(30 30 30)', hint: 'Move to raise the surface. Click to leave a hill.', draw: skin },
  voronoi: { background: 'black', hint: 'Move to crowd the cells together. Click to add a cell.', draw: voronoi },
  sigils: { background: 'black', hint: 'Move to bend the signs. Click one to rewrite it.', draw: sigils },
  flora: { background: 'rgb(28 28 28)', hint: 'Move to push the petals aside. Click to plant a flower.', draw: flora },
} satisfies Record<string, Sketch>;

export type SketchId = keyof typeof SKETCHES;
