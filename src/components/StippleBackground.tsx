import { useEffect, useRef } from 'react';
import { RIPPLE_S, terrainDots } from '@/lib/terrain';

const FRAME_MS = 33;
// Drift stops this long after the last cursor movement: no battery use at rest,
// and nothing keeps moving behind the text for more than 5 seconds (WCAG 2.2.2).
const REST_MS = 4000;
const MAX_RIPPLES = 4;

/** Decorative dotted hills behind the page. A change of `tab`, or a click on the page itself, sends a ripple through them. A still picture under reduced motion. */
export function StippleBackground({ theme, tab }: { theme: string; tab: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const rippleRef = useRef<() => void>(() => {});
  const lastTab = useRef(tab);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pointer = { x: 0, y: 0, strength: 0, glow: 0 };
    let target = { x: 0, y: 0, on: false, glow: 0 };
    let raf = 0;
    let last = 0;
    let time = 0;
    let restAt = performance.now() + REST_MS;
    let ripples: { x: number; y: number; from: number }[] = [];

    const draw = () => {
      const { innerWidth: w, innerHeight: h } = window;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = getComputedStyle(canvas).color;
      const now = performance.now();
      ripples = ripples.filter((r) => now - r.from < RIPPLE_S * 1000);
      for (const d of terrainDots(w, h, time, pointer, ripples.map((r) => ({ x: r.x, y: r.y, age: (now - r.from) / 1000 })))) {
        ctx.globalAlpha = d.alpha;
        ctx.fillRect(d.x, d.y, d.size, d.size);
      }
    };

    const frame = (now: number) => {
      raf = 0;
      if (now - last >= FRAME_MS) {
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        // Slow to a stop over the last second instead of freezing.
        time += still ? 0 : dt * Math.min(1, Math.max(0, (restAt - now) / 1000));
        pointer.x += (target.x - pointer.x) * 0.25;
        pointer.y += (target.y - pointer.y) * 0.25;
        pointer.strength += ((target.on && now < restAt ? 1 : 0) - pointer.strength) * 0.12;
        pointer.glow += (target.glow - pointer.glow) * 0.25;
        draw();
      }
      if (!still && (now < restAt || pointer.strength > 0.01 || ripples.length)) raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      raf ||= requestAnimationFrame(frame);
    };
    const send = (x: number, y: number) => {
      if (still) return;
      ripples = [...ripples, { x, y, from: performance.now() }].slice(-MAX_RIPPLES);
      wake();
    };
    rippleRef.current = () => {
      const from = document.querySelector('[role="tab"][aria-selected="true"]')?.getBoundingClientRect();
      send(from ? from.left + from.width / 2 : window.innerWidth / 2, Math.max(0, from?.bottom ?? 0));
    };
    // Only the background: not the cards, the chat or a dialog.
    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element).closest('.bg-card, a, button, input, dialog')) send(e.clientX, e.clientY);
    };
    const onMove = (e: PointerEvent) => {
      if (still || document.querySelector('dialog[open]')) return; // hidden behind the dialog
      if (!target.on || pointer.strength < 0.02) Object.assign(pointer, { x: e.clientX, y: e.clientY });
      // Over the content dots only ripple; darkening them there fights the text.
      const overContent = (e.target as Element).closest('.bg-card') !== null;
      target = { x: e.clientX, y: e.clientY, on: true, glow: overContent ? 0 : 1 };
      restAt = performance.now() + REST_MS;
      wake();
    };
    const onLeave = () => {
      target.on = false;
      wake();
    };

    wake();
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('click', onClick);
    window.addEventListener('resize', wake);
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('click', onClick);
      window.removeEventListener('resize', wake);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, [theme]);

  useEffect(() => {
    if (lastTab.current === tab) return;
    lastTab.current = tab;
    rippleRef.current();
  }, [tab]);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 h-full w-full text-foreground" />;
}
