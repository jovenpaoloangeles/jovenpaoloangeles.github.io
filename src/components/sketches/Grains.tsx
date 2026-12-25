import { useEffect, useRef, useState } from 'react';
import { anneal, cellOf, isSolid, scatter, settle, type Box, type Cell, type Grain, type Point } from '@/lib/grains';
import { Button, Caption } from './controls';
import { ease, fit, position, stageClass, startLoop, type Loop } from './stage';

const REST = 500;
const MOST = 170;
const FEWEST = 8; // heating stops here, or one grain would take the whole view
const RINGS = 9;
const RING_STEP = 0.075; // each ring is this much smaller than the grain
const ORANGE = [235, 164, 96] as const;

// melt ──(the last gap closes)──▶ solid ⇄ hot, solid ⇄ settling; Melt returns to melt from any
type Phase = 'melt' | 'solid' | 'hot' | 'settling';

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const mix = (a: readonly number[], b: readonly number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

export default function Grains() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>('melt');
  const [fresh, setFresh] = useState(true); // still as it froze, not heated or settled since
  const [facts, setFacts] = useState({ count: 0, held: '' });
  const act = useRef<{ go: (next: Phase) => void }>({ go: () => {} });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let grains: (Grain & { born: number })[] = [];
    let cells: (Cell | null)[] = [];
    let now = 'melt' as Phase;
    let size = { w: 0, h: 0 };
    let clock = 0; // how long the melt has been cooling
    let front = 0; // the radius of a crystal that started at 0
    let warmth = 0;
    let settled = 0;
    let nextId = 0;
    let seed = 1 + Math.floor(Math.random() * 9999);
    let pointer: Point | null = null;
    let held: number | null = null; // id of the grain being dragged
    let lastDrop: Point | null = null;
    let loop: Loop | null = null;

    const isHot = () => now === 'hot';
    const unit = () => Math.sqrt((size.w * size.h) / 75); // about one grain across
    const margin = () => unit() * 1.2; // the block of metal is a little larger than the view
    const go = (next: Phase) => {
      now = next;
      settled = 0;
      setPhase(next);
      if (next !== 'solid') setFresh(next === 'melt');
      loop?.wake();
    };
    const add = (p: Point) => {
      if (grains.length >= MOST) return;
      grains.push({ ...p, id: nextId++, weight: 0, turn: Math.random() * Math.PI, born: front });
    };
    const start = () => {
      grains = [];
      clock = 0;
      front = 0;
      const { w, h } = size;
      const edge = margin();
      const count = Math.round(((w + 2 * edge) * (h + 2 * edge)) / unit() ** 2);
      scatter(count, w, h, edge, seed++).forEach(add);
      go('melt');
    };
    act.current.go = (next) => {
      if (next !== 'melt') return go(next);
      // An empty melt to fill by hand. Without motion there is no growth to watch, so make a new metal instead.
      if (still) return start();
      grains = [];
      clock = 0;
      front = 0;
      go('melt');
    };
    const grainAt = (p: Point) => {
      let best = -1;
      let least = Infinity;
      grains.forEach((g, i) => {
        const power = (g.x - p.x) ** 2 + (g.y - p.y) ** 2 - g.weight;
        if (power < least) [best, least] = [i, power];
      });
      return now === 'melt' && least > 0 ? -1 : best;
    };

    const draw = (dpr: number) => {
      const { w, h } = size;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = `rgb(${mix([0, 0, 0], [46, 12, 4], warmth).join(' ')})`;
      ctx.fillRect(0, 0, w, h);
      const mean = unit() ** 2;
      const lines = mix(ORANGE, [255, 214, 150], warmth);
      const hovered = pointer && held === null ? grainAt(pointer) : grains.findIndex((g) => g.id === held);
      ctx.lineJoin = 'round';
      cells.forEach((cell, i) => {
        if (!cell) return;
        const { outline, center, area } = cell;
        if (outline.every((q) => q.x < 0) || outline.every((q) => q.x > w) || outline.every((q) => q.y < 0) || outline.every((q) => q.y > h)) return; // out of view
        const g = grains[i];
        const trace = (k: number) => {
          outline.forEach((p, n) => {
            const x = center.x + (p.x - center.x) * k;
            const y = center.y + (p.y - center.y) * k;
            if (n) ctx.lineTo(x, y);
            else ctx.moveTo(x, y);
          });
          ctx.closePath();
        };
        // The crystal's own direction, as fine lines that show best in large, empty grains.
        const rings = RINGS * smooth(clamp01((1.02 * mean - area) / (0.45 * mean)));
        const plain = 1 - rings / RINGS;
        const tone = 0.5 + 0.5 * Math.cos(g.turn * 2);
        ctx.beginPath();
        trace(1);
        ctx.fillStyle = `rgb(${lines.join(' ')} / ${(i === hovered ? 0.26 : 0.03 + 0.1 * tone) + 0.05 * warmth})`;
        ctx.fill();
        if (plain > 0.02) {
          ctx.save();
          ctx.clip();
          ctx.beginPath();
          const reach = Math.max(...outline.map((p) => Math.hypot(p.x - center.x, p.y - center.y)));
          const [ux, uy] = [Math.cos(g.turn), Math.sin(g.turn)];
          for (let s = -reach; s <= reach; s += 7) {
            ctx.moveTo(center.x - uy * s - ux * reach, center.y + ux * s - uy * reach);
            ctx.lineTo(center.x - uy * s + ux * reach, center.y + ux * s + uy * reach);
          }
          ctx.strokeStyle = `rgb(${lines.join(' ')} / ${(0.12 + 0.2 * tone) * plain})`;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
        }
        ctx.strokeStyle = `rgb(${lines.join(' ')})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath(); // one path per grain: a single huge path is far slower to stroke
        const whole = Math.floor(rings);
        for (let r = 0; r <= whole; r++) trace(1 - r * RING_STEP);
        ctx.stroke();
        // The next ring fades in or out instead of popping.
        if (rings - whole > 0.02 && whole < RINGS) {
          ctx.globalAlpha = rings - whole;
          ctx.beginPath();
          trace(1 - (whole + 1) * RING_STEP);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      });
      if (now === 'melt' && !grains.length) {
        ctx.fillStyle = 'rgb(255 255 255 / 0.75)';
        ctx.font = '500 18px "Geist Variable", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Click or drag to start crystals', w / 2, h / 2);
      }
      return hovered;
    };

    let shown = '';
    loop = startLoop((dt) => {
      const { w, h, dpr } = fit(canvas);
      if (!w) return;
      if (w !== size.w || h !== size.h) {
        const first = !size.w;
        // Keep the metal in place when the window changes size.
        if (!first) grains = grains.map((g) => ({ ...g, x: (g.x * w) / size.w, y: (g.y * h) / size.h }));
        size = { w, h };
        if (first) start();
      }
      const edge = margin();
      const block: Box = { left: -edge, top: -edge, right: w + edge, bottom: h + edge };
      if (now === 'melt' && grains.length) {
        // Steady at first, then faster, so a melt with few crystals does not take a minute.
        const step = still ? 1 : dt;
        do {
          clock += step;
          front += step * unit() * (0.16 + 0.03 * clock ** 2);
          grains.forEach((g) => { g.weight = (front - g.born) ** 2; });
        } while (still && !isSolid(grains, w, h));
        if (isSolid(grains, w, h)) go('solid');
      }
      if (now === 'hot') {
        // Small steps, so no grain can vanish and leave its neighbors behind.
        // On a slow device the metal heats more slowly instead of stuttering.
        for (let left = still ? 6 : Math.min(dt, 0.05); left > 0 && grains.length > FEWEST; left -= 0.03) {
          grains = anneal(grains, block, unit() ** 2 * 0.17, Math.min(0.03, left)) as typeof grains;
        }
        if (grains.length <= FEWEST || still) go('solid');
      }
      if (now === 'settling') {
        for (let k = 0; k < (still ? 40 : 1); k++) grains = settle(grains, block, still ? 0.1 : dt) as typeof grains;
        settled += dt;
        if (settled > 3) go('solid');
      }
      warmth = ease(warmth, isHot() ? 1 : 0, dt, 3);
      cells = grains.map((g, i) => cellOf(grains, i, now === 'melt' ? Math.sqrt(g.weight) : block));
      const at = draw(dpr);
      const cell = at >= 0 ? cells[at] : null;
      const note = !cell || !cell.closed || now === 'melt' ? '' : `${cell.sides} neighbors: ${cell.sides > 6 ? 'grows' : cell.sides < 6 ? 'shrinks' : 'holds its size'} when hot`;
      const inView = cells.filter((c) => c && c.center.x > 0 && c.center.x < w && c.center.y > 0 && c.center.y < h).length;
      if (shown !== `${inView} ${note}`) {
        shown = `${inView} ${note}`;
        setFacts({ count: inView, held: note });
      }
      const moving: Record<Phase, boolean> = { melt: grains.length > 0, solid: false, hot: true, settling: true };
      return moving[now] || (!isHot() && warmth > 0.01);
    }, REST);

    const drop = (p: Point) => {
      const g = grainAt(p);
      if (g >= 0 || (lastDrop && Math.hypot(p.x - lastDrop.x, p.y - lastDrop.y) < 34)) return;
      lastDrop = p;
      add(p);
    };
    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      pointer = position(canvas, e);
      lastDrop = null;
      if (now === 'melt') drop(pointer);
      else held = grains[grainAt(pointer)]?.id ?? null;
      loop?.wake();
    };
    const onMove = (e: PointerEvent) => {
      const p = position(canvas, e);
      if (e.buttons && now === 'melt') drop(p);
      else if (held !== null && pointer) {
        const by = { x: p.x - pointer.x, y: p.y - pointer.y };
        grains = grains.map((g) => ({ ...g, goal: undefined, ...(g.id === held && { x: g.x + by.x, y: g.y + by.y }) }));
      }
      pointer = p;
      loop?.wake();
    };
    const onUp = () => {
      held = null;
      loop?.wake();
    };
    const onLeave = () => {
      if (held === null) pointer = null;
      loop?.wake();
    };
    const onKey = (e: KeyboardEvent) => {
      const step = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
      const from = pointer ?? { x: size.w / 2, y: size.h / 2 };
      if (step) {
        const to = { x: Math.min(size.w, Math.max(0, from.x + step[0])), y: Math.min(size.h, Math.max(0, from.y + step[1])) };
        // With Shift, the grain under the cursor comes along.
        const id = e.shiftKey && now !== 'melt' ? grains[grainAt(from)]?.id : undefined;
        grains = grains.map((g) => (g.id === id ? { ...g, x: g.x + to.x - from.x, y: g.y + to.y - from.y } : g));
        pointer = to;
      } else if ((e.key === 'Enter' || e.key === ' ') && now === 'melt') {
        pointer = from;
        lastDrop = null;
        drop(from);
      } else return;
      e.preventDefault();
      loop?.wake();
    };
    const observer = new ResizeObserver(() => loop?.wake());
    observer.observe(canvas);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('keydown', onKey);
    return () => {
      loop?.stop();
      observer.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('keydown', onKey);
    };
  }, []);

  const hint = {
    melt: 'Crystals grow in the molten metal until they touch. Click or drag in the dark to start more.',
    solid: fresh ? 'The walls where they met are a Voronoi pattern. Drag a grain to move it, or heat the metal.' : 'Solid again. Drag a grain, heat the metal some more, or melt it and start your own crystals.',
    hot: 'Hot metal: small grains vanish and big ones take their place.',
    settling: 'Evening out, towards a honeycomb.',
  }[phase];

  return (
    <>
      <div className="relative min-h-0 flex-1">
        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="application"
          aria-label="Metal grains. Arrow keys move the cursor. In the melt, Enter starts a crystal. In solid metal, Shift with an arrow key moves the grain."
          className={`${stageClass} absolute inset-0 h-full w-full ${phase === 'melt' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
        />
      </div>
      <Caption
        note={facts.held || 'In hot metal, a grain with more than six neighbors grows and one with fewer shrinks: von Neumann’s rule.'}
        buttons={<>
          <Button pressed={phase === 'hot'} disabled={phase === 'melt'} onClick={() => act.current.go(phase === 'hot' ? 'solid' : 'hot')}>Heat</Button>
          <Button disabled={phase === 'melt'} onClick={() => act.current.go('settling')}>Settle</Button>
          <Button onClick={() => act.current.go('melt')}>Melt</Button>
        </>}
      >
        <span className="mr-3 inline-block rounded-md bg-white/10 px-2.5 py-1 font-semibold text-white">{facts.count} {facts.count === 1 ? 'grain' : 'grains'}</span>
        {hint}
      </Caption>
    </>
  );
}
