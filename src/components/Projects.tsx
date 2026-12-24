import React, { lazy, Suspense, useState } from 'react';
import { PROJECTS } from '@/content/projects';

// Without the catch, a failed download (offline, or an old tab after a deploy) would blank the whole site.
const PeakGame = lazy(() => import('./PeakGame').then((m) => ({ default: m.PeakGame })).catch(() => ({
  default: () => <p role="alert" className="text-sm">The game could not load. Reload the page to try again.</p>,
})));

const GameCard: React.FC = () => {
  // unopened ──Learn and play──▶ open ◀──Close / Learn and play──▶ closed
  // The game downloads on the first opening and stays mounted when closed, so the tally survives.
  const [game, setGame] = useState<'unopened' | 'open' | 'closed'>('unopened');
  return (
    <section aria-labelledby="project-find-the-peak" className="bg-card rounded-xl shadow p-6 text-foreground">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
        <svg viewBox="0 0 96 96" aria-hidden="true" className="h-24 w-24 flex-shrink-0 rounded-md bg-card shadow-sm">
          <path d="M8 78C20 76 20 44 30 44S40 70 48 70 56 20 66 20 78 74 88 76" className="fill-none stroke-foreground" strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="24" cy="52" r="4" className="fill-card stroke-foreground" strokeWidth="2" />
          <circle cx="48" cy="70" r="4" className="fill-card stroke-foreground" strokeWidth="2" />
          <path d="M66 14l6 6-6 6-6-6Z" className="fill-foreground" />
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
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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

export const Projects: React.FC = () => {
  return (
    <div>
      <h2 className="font-display tracking-tight leading-[1.05] text-[length:var(--step-h2)] text-foreground mb-8">Projects</h2>
      <div className="flex flex-col gap-8">
        <GameCard />
        {PROJECTS.map((project) => {
          const headingId = `project-${project.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`;
          return (
          <a
            key={project.title}
            href={project.url}
            target="_blank"
            rel="noopener noreferrer"
            className="block bg-card rounded-xl shadow transition-shadow duration-200 p-6 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary hover:shadow-lg"
              aria-labelledby={headingId}
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
              <div className="flex-shrink-0">
                <picture>
                  {project.media.avif && (
                    <source type="image/avif" srcSet={project.media.avif} />
                  )}
                  {project.media.webp && (
                    <source type="image/webp" srcSet={project.media.webp} />
                  )}
                  <img
                    src={project.media.png}
                    alt={project.media.alt}
                    width={project.media.width}
                    height={project.media.height}
                    loading="lazy"
                    decoding="async"
                    className="w-24 h-24 object-contain rounded-md bg-card shadow-sm"
                    onError={(event) => {
                      const img = event.currentTarget;
                      if (img.dataset.fallbackApplied === 'true') {
                        return;
                      }
                      img.dataset.fallbackApplied = 'true';
                      img.src = project.media.png;
                      img.srcset = '';
                    }}
                  />
                </picture>
              </div>
              <div className="flex-1 space-y-4">
                <div>
                  <h3 id={headingId} className="font-bold text-xl sm:text-2xl text-foreground leading-snug">
                    {project.title}
                  </h3>
                  <p className="mt-2 text-base text-muted-foreground leading-relaxed">
                    {project.description}
                  </p>
                </div>

                <dl className="flex flex-wrap gap-x-4 gap-y-1">
                  {project.meta.map(({ label, value }) => (
                    <div key={label} className="flex items-center gap-1 text-xs">
                      <dt className="font-medium text-foreground">{label}:</dt>
                      <dd className="text-muted-foreground">{value}</dd>
                    </div>
                  ))}
                </dl>

                <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
                  {project.ctaLabel}
                  <span aria-hidden>→</span>
                </span>
              </div>
            </div>
          </a>
          );
        })}
      </div>
    </div>
  );
};
