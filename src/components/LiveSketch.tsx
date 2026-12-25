import { useEffect, useRef } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { SKETCHES, type Point, type SketchId } from '@/lib/sketches';

/** Closed (null) or playing one piece. */
export type LiveState = { title: string; sketch: SketchId } | null;

const REST_MS = 1500; // the picture comes to rest this long after the last input
const MAX_MARKS = 24;

/** Positions are 0 to 1 across the canvas, so they survive a resize. */
function SketchCanvas({ title, sketch }: { title: string; sketch: SketchId }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const restart = useRef(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { background, draw } = SKETCHES[sketch];
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let seed = 1 + Math.floor(Math.random() * 9999);
    let marks: Point[] = [];
    let target = { x: 0.5, y: 0.5, strength: 0 };
    let pointer = { ...target };
    let time = 0;
    let last = 0;
    let restAt = 0;
    let raf = 0;

    const paint = () => {
      const { clientWidth: w, clientHeight: h } = canvas;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, w, h);
      const px = <T extends Point>(p: T): T => ({ ...p, x: p.x * w, y: p.y * h });
      draw(ctx, { w, h, seed, time, pointer: px(pointer), marks: marks.map(px) });
    };
    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (still) pointer = { ...target };
      else {
        const k = 1 - Math.exp(-dt * 9);
        pointer.x += (target.x - pointer.x) * k;
        pointer.y += (target.y - pointer.y) * k;
        pointer.strength += (target.strength - pointer.strength) * k;
        time += dt * Math.min(1, Math.max(0, (restAt - now) / 1000));
      }
      paint();
      if (!still && now < restAt) raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      restAt = performance.now() + REST_MS;
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const moveTo = (x: number, y: number) => {
      const next = { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)), strength: 1 };
      if (pointer.strength < 0.02) pointer = { ...next, strength: pointer.strength }; // appear in place, do not fly in
      target = next;
      wake();
    };
    const mark = () => {
      marks = [...marks, { x: target.x, y: target.y }].slice(-MAX_MARKS);
      wake();
    };

    const onPointer = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      moveTo((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
      if (e.type === 'pointerdown') mark();
    };
    const onLeave = () => {
      target = { ...target, strength: 0 };
      wake();
    };
    const onKey = (e: KeyboardEvent) => {
      const step = { ArrowLeft: [-0.04, 0], ArrowRight: [0.04, 0], ArrowUp: [0, -0.04], ArrowDown: [0, 0.04] }[e.key];
      if (step) moveTo(target.x + step[0], target.y + step[1]);
      else if (e.key === 'Enter' || e.key === ' ') {
        moveTo(target.x, target.y);
        mark();
      } else return;
      e.preventDefault();
    };
    restart.current = () => {
      seed += 1;
      marks = [];
      wake();
    };

    const size = new ResizeObserver(wake);
    size.observe(canvas);
    wake();
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      canvas.removeEventListener('pointermove', onPointer);
      canvas.removeEventListener('pointerdown', onPointer);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('keydown', onKey);
    };
  }, [sketch]);

  return (
    <>
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="application"
        aria-label={`${title}, live. Arrow keys move the cursor, Enter clicks.`}
        className="min-h-0 w-full flex-1 cursor-crosshair touch-none rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm text-gray-300">
        <p>
          <span className="font-semibold text-white">{title}.</span> {SKETCHES[sketch].hint}
          <span className="block text-xs text-gray-400">Rebuilt for the browser from the original Processing pictures.</span>
        </p>
        <button
          type="button"
          onClick={() => restart.current()}
          className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 font-medium text-black hover:bg-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
        >
          <RotateCcw className="h-4 w-4" aria-hidden /> New version
        </button>
      </div>
    </>
  );
}

/** Stays mounted while closed, like FullscreenViewer, so focus returns to the Play button. */
export function LiveSketch({ state, onClose }: { state: LiveState; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isOpen = state !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    else if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={state ? `${state.title}, live` : undefined}
      onClose={onClose}
      className="fixed inset-0 !m-0 h-dvh max-h-none w-screen max-w-none flex-col gap-3 bg-black p-4 backdrop:bg-transparent open:flex sm:p-6"
    >
      {state && (
        <>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 shrink-0 items-center justify-center self-end rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="h-6 w-6" />
          </button>
          <SketchCanvas {...state} />
        </>
      )}
    </dialog>
  );
}
