import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from '@/lib/motion';
import type * as Waves from '@/lib/portrait';

/** If the lines take longer than this to arrive, show the photo without the entrance. */
const PATIENCE_MS = 1000;

// waiting ──lines arrive──▶ entrance ──done──▶ photo ⇄ lines
//    └──too slow, failed, or reduced motion──▶ photo
// Pointing at it or tapping it switches the last two. From the entrance, both lead on from where it is.
type View = 'waiting' | 'entrance' | 'photo' | 'lines';

/** His photo and the portrait he coded from it: lines that wave more often where the photo is darker. */
export function Portrait() {
  const [view, setView] = useState<View>('waiting');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const waves = useRef<typeof Waves | null>(null);
  const look = useRef<Waves.Look | null>(null);
  const byMouse = useRef(false);

  useEffect(() => {
    let settled = false;
    const settle = (next: View) => {
      if (settled) return;
      settled = true;
      setView((now) => (now === 'waiting' ? next : now));
    };
    const tooSlow = setTimeout(() => settle('photo'), PATIENCE_MS);
    if (reducedMotion()) settle('photo');
    import('@/lib/portrait').then((lib) => {
      waves.current = lib;
      look.current ??= lib.lookOf(settled ? lib.PHOTO : { cover: 1, drawn: 0, wound: 0 });
      settle('entrance');
    }, () => settle('photo'));
    return () => clearTimeout(tooSlow);
  }, []);

  // Plays the way from the look on show to the one this view rests on.
  useEffect(() => {
    const canvas = canvasRef.current;
    const lib = waves.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !lib || !ctx || !look.current || view === 'waiting') return;
    const px = Math.round(canvas.clientWidth * Math.min(3, window.devicePixelRatio || 1));
    if (canvas.width !== px) canvas.width = canvas.height = px;
    const draw = () => {
      const css = getComputedStyle(canvas);
      lib.drawPortrait(ctx, px, look.current!, `hsl(${css.getPropertyValue('--background')})`, `hsl(${css.getPropertyValue('--foreground')})`);
    };
    const moves = view === 'entrance' ? lib.ENTRANCE : view === 'lines' ? lib.TO_PORTRAIT : lib.TO_PHOTO;
    const from = look.current;
    const length = lib.lengthOf(moves);
    let began = 0;
    let raf = 0;
    const frame = (now: number) => {
      began ||= now;
      const ms = reducedMotion() ? length : now - began;
      look.current = lib.lookAt(from, moves, ms);
      draw();
      if (ms < length) raf = requestAnimationFrame(frame);
      else if (view === 'entrance') setView('photo');
    };
    raf = requestAnimationFrame(frame);
    const theme = new MutationObserver(draw);
    theme.observe(document.documentElement, { attributeFilter: ['class'] });
    return () => {
      cancelAnimationFrame(raf);
      theme.disconnect();
    };
  }, [view]);

  return (
    <button
      type="button"
      aria-pressed={view === 'lines'}
      aria-label="Joven Paolo Angeles. Show the portrait I drew with code"
      title="Drawn with code: the darker the photo, the more often the line waves"
      onPointerEnter={(e) => { byMouse.current = e.pointerType === 'mouse'; if (byMouse.current) setView('lines'); }}
      onPointerLeave={() => { if (byMouse.current) setView('photo'); byMouse.current = false; }}
      onClick={() => { if (!byMouse.current) setView(view === 'lines' ? 'photo' : 'lines'); }}
      className="relative mx-auto mb-4 block h-40 w-40 overflow-hidden rounded-full border-4 border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <img
        src="/profile_pictures/profile-photo.webp"
        alt="Portrait of Joven Paolo Angeles smiling outdoors"
        className={`h-full w-full object-cover ${view === 'waiting' ? 'opacity-0' : ''}`}
      />
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
    </button>
  );
}
