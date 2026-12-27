import { useRef, type MouseEvent, type ReactNode } from 'react';
import { EASE, reducedMotion } from '@/lib/motion';

interface FoldProps {
  open?: boolean;
  className?: string;
  summaryClass: string;
  summary: ReactNode;
  children: ReactNode;
}

/** A <details> that eases open and shut. Without motion it is a plain one. */
export function Fold({ open, className = '', summaryClass, summary, children }: FoldProps) {
  const root = useRef<HTMLDetailsElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const running = useRef<Animation | null>(null);

  const toggle = (e: MouseEvent) => {
    const details = root.current;
    const content = body.current;
    if (!details || !content || reducedMotion() || !content.animate) return; // the browser toggles it
    e.preventDefault();
    const closing = details.open && !('closing' in details.dataset);
    const from = details.open ? content.offsetHeight : 0;
    running.current?.cancel();
    details.open = true;
    if (closing) details.dataset.closing = '';
    else delete details.dataset.closing;
    const to = closing ? 0 : content.scrollHeight;
    const run = (running.current = content.animate(
      [{ height: `${from}px`, opacity: from ? 1 : 0 }, { height: `${to}px`, opacity: closing ? 0 : 1 }],
      { duration: 260, easing: EASE },
    ));
    run.onfinish = () => {
      if (closing) details.open = false;
      delete details.dataset.closing;
    };
  };

  return (
    <details ref={root} open={open} className={`fold group ${className}`}>
      <summary className={summaryClass} onClick={toggle}>{summary}</summary>
      <div ref={body} className="overflow-hidden">{children}</div>
    </details>
  );
}
