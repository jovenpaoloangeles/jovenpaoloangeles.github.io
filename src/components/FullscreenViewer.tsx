import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { imageVariant } from '@/lib/images';
import type { Gallery } from '@/content/galleries';

// The viewer's whole state: closed (null) or open on one image of a gallery.
// A single value makes "open with no gallery" unrepresentable.
export type ViewerState = (Gallery & { index: number }) | null;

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

  // The native dialog traps focus, closes on Escape and returns focus to the
  // opener. It stays mounted while closed, because removing it skips that return.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    else if (!isOpen && dialog.open) dialog.close();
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
            <X className="h-6 w-6" />
          </button>
          <img
            key={state.index}
            src={imageVariant(state.images[state.index], 'large')}
            alt={`${state.title}, image ${state.index + 1} of ${state.images.length}`}
            className="max-h-[min(78vh,calc(100dvh-9rem))] max-w-full object-contain sm:max-w-[calc(100vw-9rem)] animate-in fade-in duration-200 motion-reduce:animate-none"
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
