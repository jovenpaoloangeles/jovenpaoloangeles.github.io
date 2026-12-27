import React from 'react';
import { PROJECT_GROUPS, PROJECTS, type Project } from '@/content/projects';
import { cn } from '@/lib/utils';

// Work cards put the picture beside the text; personal ones are compact, two to a row.
const ProjectCard: React.FC<{ project: Project }> = ({ project }) => {
  const { title, url, description, role, stack, ctaLabel, media, group } = project;
  const headingId = `project-${title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`;
  const isWork = group === 'work';
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-labelledby={headingId}
      className={cn(
        'group flex h-full flex-col gap-4 rounded-xl bg-card p-4 text-foreground shadow transition-shadow duration-200 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
        isWork && 'sm:flex-row sm:gap-6 sm:p-6'
      )}
    >
      <div className={cn('shrink-0 self-start overflow-hidden rounded-md border border-border', isWork ? 'w-full sm:w-56' : 'w-full')}>
      <img
        src={media.src}
        alt={media.alt}
        width={960}
        height={600}
        loading="lazy"
        decoding="async"
        className={cn(
          'aspect-[16/10] w-full',
          media.kind === 'logo' ? 'bg-white object-contain p-6' : 'object-cover object-top transition-transform duration-500 motion-safe:group-hover:scale-105 motion-safe:group-focus-visible:scale-105'
        )}
      />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <h4 id={headingId} className={cn('font-bold leading-snug', isWork ? 'text-xl' : 'text-lg')}>{title}</h4>
        <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
        {(role || stack) && (
          <dl className="space-y-1 text-xs leading-relaxed text-muted-foreground">
            {role && <div><dt className="inline font-medium text-foreground">Role: </dt><dd className="inline">{role}</dd></div>}
            {stack && <div><dt className="inline font-medium text-foreground">Stack: </dt><dd className="inline">{stack}</dd></div>}
          </dl>
        )}
        <span className="mt-auto text-sm font-semibold text-primary underline-offset-4 group-hover:underline">
          {ctaLabel} <span aria-hidden className="inline-block transition-transform duration-200 motion-safe:group-hover:translate-x-1">→</span>
        </span>
      </div>
    </a>
  );
};

export const Projects: React.FC = () => (
  <div>
    <h2 className="font-display tracking-tight leading-[1.05] text-[length:var(--step-h2)] text-foreground mb-8">Projects</h2>
    <div className="space-y-12">
      {PROJECT_GROUPS.map(({ id, title, intro }) => (
        <section key={id} aria-labelledby={`projects-${id}`}>
          <h3 id={`projects-${id}`} className="text-[length:var(--step-h3)] font-semibold text-foreground">{title}</h3>
          <p className="mb-5 mt-1 text-sm text-muted-foreground">{intro}</p>
          <ul className={cn('grid gap-6', id === 'personal' && 'sm:grid-cols-2')}>
            {PROJECTS.filter((p) => p.group === id).map((project) => (
              <li key={project.title}><ProjectCard project={project} /></li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  </div>
);
