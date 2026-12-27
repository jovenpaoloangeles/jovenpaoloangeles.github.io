import data from './portrait-lines.json';

/** The owner's line portrait as waves, over the whole circle: the darker the photo, the more often a line waves. See scripts/build-portrait.mjs. */
export const LINES = data.rows.length;

/** How each line looks right now, all 0 to 1. */
export interface Look {
  /** how much of its strip of the photo is covered */
  cover: Float32Array;
  /** how far it has been drawn, from the left */
  drawn: Float32Array;
  /** how far its waves are wound up, from flat to the portrait */
  wound: Float32Array;
}
export type Pose = { cover: number; drawn: number; wound: number };

export const lookOf = ({ cover, drawn, wound }: Pose): Look => ({
  cover: new Float32Array(LINES).fill(cover),
  drawn: new Float32Array(LINES).fill(drawn),
  wound: new Float32Array(LINES).fill(wound),
});

export const PHOTO: Pose = { cover: 0, drawn: 1, wound: 0 };
export const PORTRAIT: Pose = { cover: 1, drawn: 1, wound: 1 };

/** Part of a pose to reach, one line after another. Times in ms. */
export interface Move { part: keyof Pose; to: number; start: number; each: number; takes: number }

// Entrance: flat lines are ruled, waves wind up into the face, then the photo develops from the top.
export const ENTRANCE: Move[] = [
  { part: 'drawn', to: 1, start: 0, each: 9, takes: 450 },
  { part: 'wound', to: 1, start: 450, each: 11, takes: 1100 },
  { part: 'wound', to: 0, start: 2900, each: 11, takes: 450 },
  { part: 'cover', to: 0, start: 2950, each: 11, takes: 350 },
];
export const TO_PORTRAIT: Move[] = [
  { part: 'cover', to: 1, start: 0, each: 9, takes: 180 },
  { part: 'drawn', to: 1, start: 0, each: 9, takes: 180 },
  { part: 'wound', to: 1, start: 60, each: 9, takes: 650 },
];
export const TO_PHOTO: Move[] = [
  { part: 'wound', to: 0, start: 0, each: 7, takes: 350 },
  { part: 'cover', to: 0, start: 80, each: 7, takes: 300 },
];
export const lengthOf = (moves: Move[]) => Math.max(...moves.map((m) => m.start + m.each * (LINES - 1) + m.takes));

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** The look `ms` into `moves`, from the look they began with. A later move of the same part goes on from an earlier one. */
export function lookAt(from: Look, moves: Move[], ms: number): Look {
  const look: Look = { cover: from.cover.slice(), drawn: from.drawn.slice(), wound: from.wound.slice() };
  for (const { part, to, start, each, takes } of moves) {
    for (let i = 0; i < LINES; i++) {
      const t = Math.min(1, Math.max(0, (ms - start - i * each) / takes));
      look[part][i] += (to - look[part][i]) * ease(t);
    }
  }
  return look;
}

/** Height of line `i` at sample position `at`, in artwork pixels. */
function heightAt(i: number, at: number, wound: number): number {
  const phase = data.phase[i];
  const size = data.size[i];
  const k = Math.min(phase.length - 2, Math.floor(at));
  const f = at - k;
  const s = size[k] + (size[k + 1] - size[k]) * f;
  return -s * Math.min(1, wound * 2.5) * Math.sin((phase[k] + (phase[k + 1] - phase[k]) * f) * wound);
}

/** Draws the lines over a square of `px` device pixels. Covered strips hide the photo behind the canvas. */
export function drawPortrait(ctx: CanvasRenderingContext2D, px: number, look: Look, paper: string, pen: string) {
  const scale = px / data.width;
  const gap = data.rows[1] - data.rows[0];
  ctx.clearRect(0, 0, px, px);
  ctx.strokeStyle = pen;
  ctx.fillStyle = paper;
  ctx.lineWidth = Math.max(1, 2.6 * scale);
  ctx.lineJoin = 'round';
  // Strips first, or each would cut off the waves of the line above.
  data.rows.forEach((y, i) => {
    if (look.cover[i] <= 0) return;
    ctx.globalAlpha = look.cover[i];
    const top = i ? Math.round((y - gap / 2) * scale) : 0;
    const bottom = i < LINES - 1 ? Math.round((data.rows[i + 1] - gap / 2) * scale) : px;
    ctx.fillRect(0, top, px, bottom - top);
  });
  data.rows.forEach((y, i) => {
    if (look.cover[i] <= 0 || look.drawn[i] <= 0) return;
    ctx.globalAlpha = look.cover[i];
    ctx.beginPath();
    const end = px * look.drawn[i];
    for (let x = 0; x <= end; x += 0.5) {
      ctx.lineTo(x, (y + heightAt(i, x / scale / data.step, look.wound[i])) * scale);
    }
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
}
