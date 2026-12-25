import { Component, lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

// Each piece downloads when it is first played.
const PIECES = {
  faces: lazy(() => import('./sketches/Faces')),
  sers: lazy(() => import('./sketches/Sers')),
  loom: lazy(() => import('./sketches/Loom')),
  voronoi: lazy(() => import('./sketches/Voronoi')),
};
export type SketchId = keyof typeof PIECES;

/** Closed (null) or playing one piece. */
export type LiveState = { title: string; sketch: SketchId } | null;

// Without this, a failed download (offline, or an old tab after a deploy) would blank the whole site.
class Safe extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    return this.state.failed ? <p role="alert" className="text-sm text-gray-300">This piece could not start. Reload the page to try again.</p> : this.props.children;
  }
}

/** Stays mounted while closed, like FullscreenViewer, so focus returns to the Play button. */
export function LiveSketch({ state, onClose }: { state: LiveState; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isOpen = state !== null;
  const Piece = state && PIECES[state.sketch];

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
      className="fixed inset-0 !m-0 h-dvh max-h-none w-screen max-w-none flex-col gap-3 bg-black p-3 text-white backdrop:bg-transparent open:flex sm:p-5"
    >
      {Piece && (
        <>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{state.title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="h-6 w-6" />
            </button>
          </div>
          <Safe key={state.sketch}>
            <Suspense fallback={<p className="text-sm text-gray-400">Loading…</p>}>
              <Piece />
            </Suspense>
          </Safe>
        </>
      )}
    </dialog>
  );
}
