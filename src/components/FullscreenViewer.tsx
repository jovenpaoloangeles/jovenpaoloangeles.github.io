import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { XIcon } from '@/components/icons';
import { imageVariant } from '@/lib/images';
import { EASE, reducedMotion } from '@/lib/motion';
import type { Gallery } from '@/content/galleries';

// The viewer's whole state: closed (null) or open on one image of a gallery.
// A single value makes "open with no gallery" unrepresentable.
export type ViewerState = (Gallery & {
  index: number;
  /** The tile it was opened from, and on which picture: the picture grows out of the tile and shrinks back. */
  from?: { tile: HTMLElement; index: number };
}) | null;

interface Box { left: number; top: number; width: number; height: number }

/** The picture at `at` seen as the tile shows it: cropped to fill, and centered. */
const asTile = (tile: DOMRect, at: Box) => {
  const scale = Math.max(tile.width / at.width, tile.height / at.height);
  const x = tile.left + tile.width / 2 - (at.left + at.width / 2);
  const y = tile.top + tile.height / 2 - (at.top + at.height / 2);
  const cropX = Math.max(0, (at.width - tile.width / scale) / 2);
  const cropY = Math.max(0, (at.height - tile.height / scale) / 2);
  return { transform: `translate(${x}px, ${y}px) scale(${scale})`, clipPath: `inset(${cropY}px ${cropX}px round ${12 / scale}px)` };
};
const FULL = { transform: 'none', clipPath: 'inset(0px 0px round 0px)' };

/** The tile's own copy of the picture: already loaded, so it can stand in and give the shape. */
const tilePicture = (state: ViewerState) =>
  state?.from && state.from.index === state.index
    ? [...state.from.tile.querySelectorAll('img')].find((img) =>
        img.naturalWidth > 0 && (['thumbs', 'large'] as const).some((size) => img.getAttribute('src') === imageVariant(state.images[state.index], size)))
    : undefined;

interface FullscreenViewerProps {
  state: ViewerState;
  onChange: (next: ViewerState) => void;
}

const controlClass =
  'z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';

export function FullscreenViewer({ state, onChange }: FullscreenViewerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const isOpen = state !== null;
  const imgRef = useRef<HTMLImageElement>(null);
  /** The picture and where it last was, for the way back: by then the dialog has closed. */
  const last = useRef<{ state: ViewerState; box: Box } | null>(null);
  /** Which way the visitor last moved: 1 next, -1 previous, 0 just opened. */
  const [way, setWay] = useState(0);
  const standIn = tilePicture(state);

  // The native dialog traps focus, closes on Escape and returns focus to the
  // opener. It stays mounted while closed, because removing it skips that return.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    else if (!isOpen && dialog.open) dialog.close();
    if (!isOpen) return setWay(0);
    // Grow out of the tile.
    const img = imgRef.current;
    const tile = last.current?.state?.from?.tile;
    if (!img?.offsetWidth || !tile || !img.style.aspectRatio || reducedMotion()) return;
    const box = { left: img.offsetLeft, top: img.offsetTop, width: img.offsetWidth, height: img.offsetHeight };
    const timing = { duration: 420, easing: EASE };
    img.animate([asTile(tile.getBoundingClientRect(), box), FULL], timing);
    dialog.animate({ backgroundColor: ['rgb(0 0 0 / 0)', 'rgb(0 0 0 / 0.9)'] }, timing);
  }, [isOpen]);

  // Remember the picture's place. Offsets ignore the animation's transform.
  useLayoutEffect(() => {
    if (state) last.current = { state, box: last.current?.box ?? { left: 0, top: 0, width: 0, height: 0 } };
  }, [state]);
  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    const watch = new ResizeObserver(() => {
      if (last.current && img.offsetWidth) last.current.box = { left: img.offsetLeft, top: img.offsetTop, width: img.offsetWidth, height: img.offsetHeight };
    });
    watch.observe(img);
    return () => watch.disconnect();
  }, [state?.index, isOpen]);

  // Shrink back onto the tile, as a copy above the page, if it still shows the same picture.
  useEffect(() => {
    if (!isOpen) return;
    return () => {
      const { state: was, box } = last.current ?? {};
      last.current = null;
      const tile = was?.from?.tile;
      if (!was || !box?.width || !tile?.isConnected || was.from?.index !== was.index || reducedMotion()) return;
      const copy = new Image();
      copy.src = imageVariant(was.images[was.index], 'large');
      copy.alt = '';
      Object.assign(copy.style, {
        position: 'fixed', left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, maxWidth: 'none', zIndex: '60', pointerEvents: 'none',
      });
      document.body.append(copy);
      if (!copy.animate) return copy.remove();
      const run = copy.animate([FULL, asTile(tile.getBoundingClientRect(), box)], { duration: 320, easing: EASE });
      run.onfinish = run.oncancel = () => copy.remove();
    };
  }, [isOpen]);

  // Opening adds a history entry, so the browser's Back closes the picture instead of leaving the tab.
  // Closing any other way takes that entry off again.
  useEffect(() => {
    if (!isOpen) return;
    window.history.pushState({ viewer: true }, '');
    const onBack = () => dialogRef.current?.close();
    window.addEventListener('popstate', onBack);
    return () => {
      window.removeEventListener('popstate', onBack);
      if (window.history.state?.viewer) window.history.back();
    };
  }, [isOpen]);

  const step = (delta: number) => {
    if (!state) return;
    const n = state.images.length;
    setWay(delta);
    onChange({ ...state, index: (state.index + delta + n) % n });
  };

  const onTouchStart = (e: React.TouchEvent) => {
    // Two fingers, or a page already zoomed in, means looking closer rather than moving on.
    const alone = e.touches.length === 1 && (window.visualViewport?.scale ?? 1) <= 1.01;
    touchStart.current = alone ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || !state || state.images.length < 2) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
  };

  // Waits for the picture on show, so its neighbors never slow it down.
  const preloadNeighbors = () => {
    if (!state) return;
    const n = state.images.length;
    for (const i of [state.index + 1, state.index - 1 + n]) new Image().src = imageVariant(state.images[i % n], 'large');
  };

  useEffect(() => {
    if (!state) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <dialog
      ref={dialogRef}
      aria-label={state ? `${state.title} gallery` : undefined}
      onClose={() => onChange(null)}
      onClick={(e) => e.target === e.currentTarget && onChange(null)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onTouchCancel={() => { touchStart.current = null; }}
      className="fixed inset-0 !m-0 h-dvh max-h-none w-screen max-w-none flex-col items-center justify-center gap-3 bg-black/90 p-0 backdrop:bg-transparent open:flex"
    >
      {state && (
        <>
          <button type="button" onClick={() => onChange(null)} className={`${controlClass} absolute right-4 top-4`} aria-label="Close viewer">
            <XIcon className="h-6 w-6" />
          </button>
          <img
            ref={imgRef}
            key={state.index}
            src={imageVariant(state.images[state.index], 'large')}
            alt={`${state.title}, image ${state.index + 1} of ${state.images.length}`}
            // With a stand-in the final size is known before the large file arrives.
            style={standIn && ({
              '--ratio': standIn.naturalWidth / standIn.naturalHeight,
              aspectRatio: `${standIn.naturalWidth} / ${standIn.naturalHeight}`,
              background: `url("${standIn.src}") center / cover`,
            } as CSSProperties)}
            className={`max-h-[min(78vh,calc(100dvh-9rem))] max-w-full object-contain sm:max-w-[calc(100vw-9rem)] ${standIn ? 'viewer-sized' : `animate-in fade-in duration-300 motion-reduce:animate-none ${way > 0 ? 'slide-in-from-right-12' : way < 0 ? 'slide-in-from-left-12' : ''}`}`}
            decoding="async"
            onLoad={preloadNeighbors}
          />
          {/* On phones the arrows sit beside the caption, clear of the picture. Wider screens have room at the sides. */}
          <div className="flex w-full items-center justify-center gap-3 px-3">
            {state.images.length > 1 && (
              <button type="button" onClick={() => step(-1)} className={`${controlClass} sm:absolute sm:left-4 sm:top-1/2 sm:-translate-y-1/2`} aria-label="Previous image">
                ←
              </button>
            )}
            {/* Touch screens have no hover, so this is where they read about the gallery. */}
            <div className="max-w-xl flex-1 text-center text-sm text-gray-300">
              <p className="font-semibold text-white">
                {state.title}{state.images.length > 1 && <span className="font-normal text-gray-300"> · {state.index + 1} of {state.images.length}</span>}
              </p>
              <p className="mt-1">{state.description}</p>
            </div>
            {state.images.length > 1 && (
              <button type="button" onClick={() => step(1)} className={`${controlClass} sm:absolute sm:right-4 sm:top-1/2 sm:-translate-y-1/2`} aria-label="Next image">
                →
              </button>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
