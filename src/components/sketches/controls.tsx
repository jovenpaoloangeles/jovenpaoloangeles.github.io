import type { ReactNode } from 'react';

export function Button({ children, onClick, pressed, disabled }: { children: ReactNode; onClick: () => void; pressed?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      disabled={disabled}
      className={`rounded-full disabled:opacity-40 px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
        pressed ? 'bg-foreground text-background' : 'bg-foreground/10 text-foreground hover:bg-foreground/20'
      }`}
    >
      {children}
    </button>
  );
}

/** The words and buttons under a piece. */
export function Caption({ children, note, buttons }: { children: ReactNode; note?: ReactNode; buttons: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm text-foreground/85">
      <div className="min-w-0 max-w-2xl">
        <p>{children}</p>
        {note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{buttons}</div>
    </div>
  );
}
