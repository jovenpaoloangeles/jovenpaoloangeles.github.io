/** Gray lines where text will be, so the page does not jump when it arrives. */
export const Skeleton = ({ label, lines = 6 }: { label: string; lines?: number }) => (
  <div role="status" className="space-y-4 motion-safe:animate-pulse sm:p-2">
    <span className="sr-only">{label}</span>
    <div aria-hidden="true" className="h-8 w-3/5 rounded bg-foreground/10" />
    {Array.from({ length: lines }, (_, i) => (
      <div key={i} aria-hidden="true" className="h-4 rounded bg-foreground/10" style={{ width: `${92 - ((i * 17) % 40)}%` }} />
    ))}
  </div>
);
