import { useEffect, useRef, useState } from 'react';
import { RULES, SIDE, newMotif, threadAt, type Motif, type Rule } from '@/lib/loom';
import { Button, Caption } from './controls';
import { fit, position, stageClass, startLoop, type Loop } from './stage';

const THREADS = [
  { name: 'Night', color: [30, 34, 62] },
  { name: 'Red', color: [186, 46, 50] },
  { name: 'Cream', color: [238, 228, 206] },
  { name: 'Gold', color: [226, 166, 56] },
  { name: 'Teal', color: [38, 128, 124] },
] as const;
const WEAVING = 0.9; // seconds to weave a new cloth

/** One crossing of thread, over or under, in each color. */
function crossings(cell: number, dpr: number) {
  return THREADS.map(({ color }) =>
    [true, false].map((over) => {
      const c = document.createElement('canvas');
      c.width = c.height = Math.round(cell * dpr);
      const ctx = c.getContext('2d')!;
      const n = c.width;
      ctx.fillStyle = 'rgb(12 12 16)';
      ctx.fillRect(0, 0, n, n);
      for (let s = 0; s < 3; s++) {
        const light = (s === 1 ? 1 : 0.76) * (over ? 1 : 0.8);
        ctx.fillStyle = `rgb(${color.map((v) => Math.round(v * light)).join(' ')})`;
        const at = n * (0.06 + s * 0.3);
        if (over) ctx.fillRect(0, at, n, n * 0.26);
        else ctx.fillRect(at, 0, n * 0.26, n);
      }
      return c;
    }));
}

export default function Loom() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rule, setRule] = useState<Rule>('kaleidoscope');
  const [thread, setThread] = useState(3);
  const state = useRef({ motif: newMotif(4) as Motif, seed: 4, rule, thread, woven: 0 });
  const loop = useRef<Loop>();
  state.current.thread = thread;

  const weave = (change: Partial<typeof state.current>) => {
    Object.assign(state.current, change, { woven: 0 });
    loop.current?.wake();
  };

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let hover: { row: number; col: number } | null = null;
    let sprites: ReturnType<typeof crossings> = [];
    let made = '';
    const cellFor = (w: number, h: number) => Math.min(15, Math.max(9, Math.min(w, h) / 44));

    const l = startLoop((dt) => {
      const { w, h, dpr } = fit(canvas);
      if (!w) return;
      const cell = cellFor(w, h);
      if (made !== `${cell} ${dpr}`) {
        sprites = crossings(cell, dpr);
        made = `${cell} ${dpr}`;
      }
      const s = state.current;
      s.woven = Math.min(1, s.woven + dt / WEAVING);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = 'rgb(12 12 16)';
      ctx.fillRect(0, 0, w, h);
      const rows = Math.ceil(h / cell);
      const cols = Math.ceil(w / cell);
      const done = s.woven * (rows + 1);
      const twin = hover && threadAt(s.rule, hover.row, hover.col);
      for (let row = 0; row < rows && row < done; row++) {
        // The thread crosses the row being woven, from alternate sides.
        const part = Math.min(1, done - row);
        for (let col = 0; col < cols; col++) {
          const from = row % 2 ? cols - 1 - col : col;
          if (from > part * cols) continue;
          const at = threadAt(s.rule, row, col);
          ctx.drawImage(sprites[s.motif[at]][(row + col) % 2], col * cell, row * cell, cell + 0.5, cell + 0.5);
          if (at === twin && s.woven === 1) {
            ctx.strokeStyle = 'rgb(255 255 255 / 0.85)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(col * cell + 1, row * cell + 1, cell - 2, cell - 2);
          }
        }
      }
      return s.woven < 1;
    }, 100);
    loop.current = l;

    const cellAt = (e: PointerEvent) => {
      const p = position(canvas, e);
      const cell = cellFor(canvas.clientWidth, canvas.clientHeight);
      return { row: Math.max(0, Math.floor(p.y / cell)), col: Math.max(0, Math.floor(p.x / cell)) };
    };
    const paint = () => {
      const s = state.current;
      if (!hover) return;
      s.motif = [...s.motif];
      s.motif[threadAt(s.rule, hover.row, hover.col)] = s.thread;
    };
    const onMove = (e: PointerEvent) => {
      const next = cellAt(e);
      // Fill in the cells between two events, so a fast stroke has no holes.
      if (e.buttons && hover) {
        const steps = Math.max(Math.abs(next.row - hover.row), Math.abs(next.col - hover.col));
        const from = hover;
        for (let k = 1; k <= steps; k++) {
          hover = { row: Math.round(from.row + ((next.row - from.row) * k) / steps), col: Math.round(from.col + ((next.col - from.col) * k) / steps) };
          paint();
        }
      }
      hover = next;
      l.wake();
    };
    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      hover = cellAt(e);
      paint();
      l.wake();
    };
    const onLeave = () => {
      hover = null;
      l.wake();
    };
    const onKey = (e: KeyboardEvent) => {
      const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
      const from = hover ?? { row: SIDE - 1, col: SIDE - 1 };
      if (step) hover = { row: Math.max(0, from.row + step[0]), col: Math.max(0, from.col + step[1]) };
      else if (e.key === 'Enter' || e.key === ' ') {
        hover = from;
        paint();
      } else return;
      e.preventDefault();
      l.wake();
    };
    const size = new ResizeObserver(l.wake);
    size.observe(canvas);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('keydown', onKey);
    return () => {
      l.stop();
      size.disconnect();
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <>
      <div className="relative min-h-0 flex-1">
        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="application"
          aria-label="A woven cloth. Arrow keys move to a thread, Enter colors it and every thread that mirrors it."
          className={`${stageClass} absolute inset-0 h-full w-full cursor-crosshair`}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div role="group" aria-label="Thread color" className="flex gap-2">
          {THREADS.map(({ name, color }, i) => (
            <button
              key={name}
              type="button"
              aria-label={name}
              aria-pressed={thread === i}
              onClick={() => setThread(i)}
              style={{ backgroundColor: `rgb(${color.join(' ')})` }}
              className={`h-10 w-10 rounded-full border border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${thread === i ? 'outline outline-2 outline-offset-2 outline-white' : ''}`}
            />
          ))}
        </div>
        <div role="group" aria-label="Pattern rule" className="flex flex-wrap gap-2">
          {(Object.keys(RULES) as Rule[]).map((r) => (
            <Button key={r} pressed={rule === r} onClick={() => { setRule(r); weave({ rule: r }); }}>{RULES[r].label}</Button>
          ))}
        </div>
      </div>
      <Caption
        note="The patterns are random or your own. None are traditional designs."
        buttons={<>
          <Button onClick={() => weave({ motif: new Array(SIDE * SIDE).fill(0) })}>Plain cloth</Button>
          <Button onClick={() => weave({ seed: state.current.seed + 1, motif: newMotif(state.current.seed + 1) })}>New cloth</Button>
        </>}
      >
        Draw on the cloth, and the rule repeats your thread across all of it. The same symmetry describes real woven textiles and crystals.
      </Caption>
    </>
  );
}
