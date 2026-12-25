import type { ReactNode } from 'react';

export const textLink = 'font-medium text-foreground underline underline-offset-4 hover:no-underline';

/** A titled part of a tab, under a rule. `id` goes on the heading. */
export const Section = ({ id, title, children }: { id: string; title: ReactNode; children: ReactNode }) => (
  <section aria-labelledby={id} className="mt-12 border-t border-muted-foreground/30 pt-8">
    <h3 id={id} className="scroll-mt-8 font-display text-xl font-medium tracking-tight text-foreground">{title}</h3>
    {children}
  </section>
);
