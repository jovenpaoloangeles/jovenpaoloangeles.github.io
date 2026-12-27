import React, { lazy, Suspense, useRef, useState } from 'react';
import { useInView } from 'framer-motion';

// Without the catch, a failed download (offline, or an old tab after a deploy) would blank the whole site.
const PeakGame = lazy(() => import('./PeakGame').then((m) => ({ default: m.PeakGame })).catch(() => ({
  default: () => <p role="alert" className="text-sm">The game could not load. Reload the page to try again.</p>,
})));

export const GameCard: React.FC = () => {
  // unopened ──Learn and play──▶ open ◀──Close / Learn and play──▶ closed
  // The game downloads on the first opening and stays mounted when closed, so the tally survives.
  const [game, setGame] = useState<'unopened' | 'open' | 'closed'>('unopened');
  const picture = useRef<SVGSVGElement>(null);
  const seen = useInView(picture, { once: true, amount: 0.8 });
  return (
    <section aria-labelledby="project-find-the-peak" className="bg-card rounded-xl shadow p-6 text-foreground">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
        {/* Plays once: the curve draws, then the diamond hops from guess to guess up to the peak. */}
        <svg ref={picture} viewBox="0 0 96 96" aria-hidden="true" className={`h-24 w-24 flex-shrink-0 rounded-md bg-card shadow-sm ${seen ? 'peak-hop' : ''}`}>
          <path d="M8 78C20 76 20 44 30 44S40 70 48 70 56 20 66 20 78 74 88 76" className="peak-curve fill-none stroke-foreground" strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="24" cy="52" r="4" className="peak-guess fill-card stroke-foreground" strokeWidth="2" />
          <circle cx="48" cy="70" r="4" className="peak-guess fill-card stroke-foreground" strokeWidth="2" />
          <path d="M66 14l6 6-6 6-6-6Z" className="peak-diamond fill-foreground" />
        </svg>
        <div className="flex-1 space-y-4">
          <div>
            <h3 id="project-find-the-peak" className="font-bold text-xl sm:text-2xl text-foreground leading-snug">Find the Peak</h3>
            <p className="mt-2 text-base text-muted-foreground leading-relaxed">
              A short lesson and a game. See how an algorithm finds the best setting with only a few tests, then try to beat it.
            </p>
          </div>
          <dl className="flex flex-wrap gap-x-4 gap-y-1">
            {[['Stack', 'TypeScript · React · SVG'], ['Data', 'Simulated curves, not research data']].map(([label, value]) => (
              <div key={label} className="flex items-center gap-1 text-xs">
                <dt className="font-medium text-foreground">{label}:</dt>
                <dd className="text-muted-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          {/* One button for both, so focus stays on it when the game appears. */}
          <button
            type="button"
            aria-expanded={game === 'open'}
            onClick={() => setGame(game === 'open' ? 'closed' : 'open')}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-transform duration-150 hover:bg-primary/90 motion-safe:active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {game === 'open' ? 'Close' : 'Learn and play'}
          </button>
        </div>
      </div>
      {game !== 'unopened' && (
        <div hidden={game === 'closed'} className="mt-6 border-t border-border pt-6">
          <Suspense fallback={<p className="text-sm text-muted-foreground">Loading the game…</p>}>
            <PeakGame />
          </Suspense>
        </div>
      )}
    </section>
  );
};
