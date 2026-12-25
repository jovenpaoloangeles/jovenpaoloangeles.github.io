import type { ReactNode } from 'react';

export function Button({ children, onClick, pressed, disabled }: { children: ReactNode; onClick: () => void; pressed?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      disabled={disabled}
      className={`rounded-full disabled:opacity-40 px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black ${
        pressed ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'
      }`}
    >
      {children}
    </button>
  );
}

/** The words and buttons under a piece. */
export function Caption({ children, note, buttons }: { children: ReactNode; note?: ReactNode; buttons: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm text-gray-300">
      <div className="min-w-0 max-w-2xl">
        <p>{children}</p>
        {note && <p className="mt-0.5 text-xs text-gray-400">{note}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{buttons}</div>
    </div>
  );
}
