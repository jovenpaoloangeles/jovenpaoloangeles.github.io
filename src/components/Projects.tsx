import React from 'react';
import { PROJECTS } from '@/content/projects';

export const Projects: React.FC = () => {
  return (
    <div>
      <h2 className="font-display tracking-tight leading-[1.05] text-[length:var(--step-h2)] text-foreground mb-8">Projects</h2>
      <div className="flex flex-col gap-8">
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
