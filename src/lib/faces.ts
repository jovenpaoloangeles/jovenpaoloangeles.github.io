import type { Point } from './sers';

/** One drawn line of a face. Coordinates run −0.5 to 0.5 around the face's center. */
export type Stroke = Point[];

export function decodeFaces(encoded: string[]): Stroke[][] {
  return encoded.map((text) => {
    const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
    const strokes: Stroke[] = [];
    for (let i = 0; i < bytes.length; ) {
      const count = bytes[i++];
      strokes.push(Array.from({ length: count }, (_, k) => ({ x: bytes[i + 2 * k], y: bytes[i + 2 * k + 1] })));
      i += 2 * count;
    }
    // Drawings start at 0, 0 and are 255 on their long side.
    const midX = Math.max(...strokes.flat().map((p) => p.x)) / 2;
    const midY = Math.max(...strokes.flat().map((p) => p.y)) / 2;
    return strokes.map((s) => s.map((p) => ({ x: (p.x - midX) / 255, y: (p.y - midY) / 255 })));
  });
}

export interface Grid { cols: number; rows: number; cell: number; left: number; top: number }
/** The largest square cells that fit `count` faces into w × h. */
export function gridFor(count: number, w: number, h: number): Grid {
  let best: Grid = { cols: 1, rows: count, cell: 0, left: 0, top: 0 };
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const cell = Math.min(w / cols, h / rows);
    if (cell > best.cell) best = { cols, rows, cell, left: (w - cols * cell) / 2, top: (h - rows * cell) / 2 };
  }
  return best;
}

export interface Placed { x: number; y: number; size: number; /** 1 in the crowd, more under the cursor */ zoom: number; /** 0 in the crowd, 1 in the blend */ blend: number }
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Where face `i` stands. `chance` (0 to 1) is its own random number, so faces do not all move at once. */
export function placeFace(i: number, chance: number, grid: Grid, w: number, h: number, cursor: Point & { strength: number }, gather: number): Placed {
  const homeX = grid.left + ((i % grid.cols) + 0.5) * grid.cell;
  const homeY = grid.top + (Math.floor(i / grid.cols) + 0.5) * grid.cell;
  const dx = homeX - cursor.x;
  const dy = homeY - cursor.y;
  const away = Math.hypot(dx, dy) || 1;
  const reach = grid.cell * 5.2;
  const more = cursor.strength * (Math.min(5.5, Math.max(3.8, 88 / grid.cell)) - 1);
  const near = clamp01(1 - away / reach);
  const zoom = 1 + more * smooth(near);
  // Each face is pushed out by all the growth between it and the cursor, so the
  // crowd parts without anyone standing in front. Farther out it squeezes up.
  const relax = grid.cell * 26;
  const pushed = more * reach * (0.5 - (near ** 3 - near ** 4 / 2)) * Math.exp(-Math.max(0, away - reach) / relax);
  const squeeze = away > reach ? 1 - pushed / relax : 1;
  const blend = smooth(clamp01(gather * 1.6 - 0.6 * chance));
  const x = cursor.x + dx * (1 + pushed / away);
  const y = cursor.y + dy * (1 + pushed / away);
  const size = grid.cell * 0.8 * zoom * squeeze;
  return {
    x: x + (w / 2 - x) * blend,
    y: y + (h / 2 - y) * blend,
    // Slightly different sizes, or every face would touch the same square edge.
    size: size + (Math.min(w, h) * (0.78 + 0.16 * ((chance * 7) % 1)) - size) * blend,
    zoom,
    blend,
  };
}
