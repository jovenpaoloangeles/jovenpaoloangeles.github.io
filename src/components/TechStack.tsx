import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { GraphIcon, ListBulletsIcon } from '@/components/icons';
import { TechStackList } from './techstack/TechStackList';
import { TechStackGraph } from './techstack/TechStackGraph';
import { cn } from '@/lib/utils';

type View = 'graph' | 'list';
const KEY = 'techstack-view';

function readView(): View {
  if (typeof window === 'undefined') return 'graph';
  return localStorage.getItem(KEY) === 'list' ? 'list' : 'graph';
}

/** Slides between the two views. */
const Thumb = () => (
  <motion.span layoutId="stack-view" transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }} aria-hidden="true" className="absolute inset-0 rounded-[calc(var(--radius)-2px)] bg-primary" />
);

export function TechStack() {
  const [view, setView] = useState<View>(readView);

  useEffect(() => {
    localStorage.setItem(KEY, view);
  }, [view]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display tracking-tight leading-[1.05] text-[length:var(--step-h2)] text-foreground">Technical Skills</h2>
        <div role="group" aria-label="Tech stack view" className="inline-flex rounded-md border border-border bg-card p-0.5">
          <button
            type="button"
            aria-label="Graph view"
            aria-pressed={view === 'graph'}
            onClick={() => setView('graph')}
            className={cn(
              'relative inline-flex items-center gap-1.5 rounded-[calc(var(--radius)-2px)] px-2.5 py-2.5 text-xs font-medium transition-colors',
              view === 'graph' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {view === 'graph' && <Thumb />}
            <GraphIcon className="relative h-3.5 w-3.5" /> <span className="relative">Graph</span>
          </button>
          <button
            type="button"
            aria-label="List view"
            aria-pressed={view === 'list'}
            onClick={() => setView('list')}
            className={cn(
              'relative inline-flex items-center gap-1.5 rounded-[calc(var(--radius)-2px)] px-2.5 py-2.5 text-xs font-medium transition-colors',
              view === 'list' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {view === 'list' && <Thumb />}
            <ListBulletsIcon className="relative h-3.5 w-3.5" /> <span className="relative">List</span>
          </button>
        </div>
      </div>

      {view === 'graph' ? <TechStackGraph /> : <TechStackList />}
    </div>
  );
}
