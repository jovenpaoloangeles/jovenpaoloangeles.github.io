const COLS = 16;
const ROWS = 3;

/** The page's dotted hills in small: a wave runs through the dots while waiting. */
export function ChatThinking() {
  return (
    <div className="rounded-lg bg-muted px-3 py-3">
      <svg viewBox="0 0 96 26" width="96" height="26" aria-hidden="true" className="text-foreground">
        {Array.from({ length: COLS * ROWS }, (_, i) => {
          const col = i % COLS;
          const row = Math.floor(i / COLS);
          return (
            <circle
              key={i}
              cx={3 + col * 6}
              cy={7 + row * 6}
              r="1.1"
              fill="currentColor"
              className="chat-dot"
              style={{ animationDelay: `${(col * 0.09 + row * 0.12 - 3).toFixed(2)}s` }}
            />
          );
        })}
      </svg>
      <span className="sr-only">Thinking…</span>
    </div>
  );
}
