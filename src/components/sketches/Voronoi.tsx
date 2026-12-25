import { useEffect, useRef } from 'react';
import { drawVoronoi, type Point } from '@/lib/voronoi';
import { Button, Caption } from './controls';
import { ease, fit, position, stageClass, startLoop } from './stage';

const REST = 1500;
const MAX_ADDED = 24;

export default function Voronoi() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const restart = useRef(() => {});

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let seed = 1 + Math.floor(Math.random() * 9999);
    // Positions run 0 to 1 across the canvas, so they survive a resize.
    let added: Point[] = [];
    let target = { x: 0.5, y: 0.5, strength: 0 };
    let pointer = { ...target };

    const loop = startLoop((dt) => {
      const { w, h, dpr } = fit(canvas);
      for (const k of ['x', 'y', 'strength'] as const) pointer[k] = ease(pointer[k], target[k], dt, 9);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = 'black';
      ctx.fillRect(0, 0, w, h);
      const px = <T extends Point>(p: T): T => ({ ...p, x: p.x * w, y: p.y * h });
      drawVoronoi(ctx, { w, h, seed, pointer: px(pointer), marks: added.map(px) });
    }, REST);

    const moveTo = (x: number, y: number) => {
      const next = { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)), strength: 1 };
      if (pointer.strength < 0.02) pointer = { ...next, strength: pointer.strength }; // appear in place, do not fly in
      target = next;
      loop.wake();
    };
    const add = () => {
      added = [...added, { x: target.x, y: target.y }].slice(-MAX_ADDED);
      loop.wake();
    };
    const onPointer = (e: PointerEvent) => {
      const p = position(canvas, e);
      moveTo(p.x / canvas.clientWidth, p.y / canvas.clientHeight);
      if (e.type === 'pointerdown') add();
    };
    const onLeave = () => {
      target = { ...target, strength: 0 };
      loop.wake();
    };
    const onKey = (e: KeyboardEvent) => {
      const step = { ArrowLeft: [-0.04, 0], ArrowRight: [0.04, 0], ArrowUp: [0, -0.04], ArrowDown: [0, 0.04] }[e.key];
      if (step) moveTo(target.x + step[0], target.y + step[1]);
      else if (e.key === 'Enter' || e.key === ' ') {
        moveTo(target.x, target.y);
        add();
      } else return;
      e.preventDefault();
    };
    restart.current = () => {
      seed += 1;
      added = [];
      loop.wake();
    };
    const size = new ResizeObserver(loop.wake);
    size.observe(canvas);
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('keydown', onKey);
    return () => {
      loop.stop();
      size.disconnect();
      canvas.removeEventListener('pointermove', onPointer);
      canvas.removeEventListener('pointerdown', onPointer);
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
          aria-label="Voronoi cells. Arrow keys move the cursor, Enter adds a cell."
          className={`${stageClass} absolute inset-0 h-full w-full cursor-crosshair`}
        />
      </div>
      <Caption note="Rebuilt for the browser from the original Processing picture." buttons={<Button onClick={() => restart.current()}>New version</Button>}>
        Move to crowd the cells together. Click to add a cell.
      </Caption>
    </>
  );
}
