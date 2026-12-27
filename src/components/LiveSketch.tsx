import { Component, lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { XIcon } from '@/components/icons';
import { EASE, reducedMotion } from '@/lib/motion';

// Each piece downloads when it is first played.
const PIECES = {
  faces: lazy(() => import('./sketches/Faces')),
  sers: lazy(() => import('./sketches/Sers')),
  loom: lazy(() => import('./sketches/Loom')),
  grains: lazy(() => import('./sketches/Grains')),
  brain: lazy(() => import('./sketches/GlassBrain')),
};
// The others are pictures made for black, so they stay dark in light mode.
const FOLLOWS_THEME: Partial<Record<SketchId, true>> = { brain: true };
export type SketchId = keyof typeof PIECES;

/** Closed (null) or playing one piece. */
export type LiveState = { title: string; sketch: SketchId; tile?: HTMLElement } | null;

// Without this, a failed download (offline, or an old tab after a deploy) would blank the whole site.
class Safe extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    return this.state.failed ? <p role="alert" className="text-sm text-muted-foreground">This piece could not start. Reload the page to try again.</p> : this.props.children;
  }
}

/** Stays mounted while closed, like FullscreenViewer, so focus returns to the Play button. */
export function LiveSketch({ state, onClose }: { state: LiveState; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isOpen = state !== null;
  const tile = state?.tile;
  const Piece = state && PIECES[state.sketch];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
      // Opens out of the tile it was played from.
      if (tile && dialog.animate && !reducedMotion()) {
        const { top, right, bottom, left } = tile.getBoundingClientRect();
        dialog.animate(
          { clipPath: [`inset(${Math.max(0, top)}px ${window.innerWidth - right}px ${Math.max(0, window.innerHeight - bottom)}px ${left}px round 12px)`, 'inset(0 round 0)'] },
          { duration: 420, easing: EASE },
        );
      }
    }
    else if (!isOpen && dialog.open) dialog.close();
  }, [isOpen, tile]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={state ? `${state.title}, live` : undefined}
      onClose={onClose}
      className={`fixed inset-0 !m-0 h-dvh max-h-none w-screen max-w-none flex-col gap-3 p-3 text-foreground backdrop:bg-transparent open:flex sm:p-5 ${state && FOLLOWS_THEME[state.sketch] ? 'bg-background' : 'dark bg-black'}`}
    >
      {Piece && (
        <>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl tracking-tight">{state.title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-foreground/10 hover:bg-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <XIcon className="h-6 w-6" />
            </button>
          </div>
          <Safe key={state.sketch}>
            <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
              <Piece />
            </Suspense>
          </Safe>
        </>
      )}
    </dialog>
  );
}
