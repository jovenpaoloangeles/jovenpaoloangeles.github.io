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
  'absolute z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';

export function FullscreenViewer({ state, onChange }: FullscreenViewerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isOpen = state !== null;

  // The native dialog traps focus, closes on Escape and returns focus to the
  // opener. It stays mounted while closed, because removing it skips that return.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    else if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const step = (delta: number) => {
    if (!state) return;
    const n = state.images.length;
    onChange({ ...state, index: (state.index + delta + n) % n });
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
      className="fixed inset-0 !m-0 h-dvh max-h-none w-screen max-w-none flex-col items-center justify-center gap-3 bg-black/90 p-0 backdrop:bg-transparent open:flex"
    >
      {state && (
        <>
          <button type="button" onClick={() => onChange(null)} className={`${controlClass} right-4 top-4`} aria-label="Close viewer">
            <X className="h-6 w-6" />
          </button>
          {state.images.length > 1 && (
            <>
              <button type="button" onClick={() => step(-1)} className={`${controlClass} left-4 top-1/2 -translate-y-1/2`} aria-label="Previous image">
                ←
              </button>
              <button type="button" onClick={() => step(1)} className={`${controlClass} right-4 top-1/2 -translate-y-1/2`} aria-label="Next image">
                →
              </button>
            </>
          )}
          <img
            key={state.index}
            src={imageVariant(state.images[state.index], 'large')}
            alt={`${state.title}, image ${state.index + 1} of ${state.images.length}`}
            className="max-h-[min(78vh,calc(100dvh-9rem))] max-w-[90vw] object-contain animate-in fade-in duration-200 motion-reduce:animate-none"
            decoding="async"
          />
          {/* Touch screens have no hover, so this is where they read about the gallery. */}
          <div className="max-w-xl px-6 text-center text-sm text-gray-300">
            <p className="font-semibold text-white">
              {state.title}{state.images.length > 1 && <span className="font-normal text-gray-300"> · {state.index + 1} of {state.images.length}</span>}
            </p>
            <p className="mt-1">{state.description}</p>
          </div>
        </>
      )}
    </dialog>
  );
}
