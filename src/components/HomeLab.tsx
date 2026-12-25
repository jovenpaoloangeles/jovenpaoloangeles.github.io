import { Blocks, Boxes, CalendarClock, HardDrive, Home, LineChart, MessageSquareText, type LucideIcon } from 'lucide-react';
import { ABOUT_HOME_LAB, type HomeLabUse } from '@/content/about';

const ICONS: Record<HomeLabUse['icon'], LucideIcon> = {
  training: CalendarClock, trading: LineChart, blockchain: Blocks, language: MessageSquareText,
  home: Home, storage: HardDrive, apps: Boxes,
};

const Cable = ({ className }: { className: string }) => (
  <span aria-hidden="true" className={`h-px bg-muted-foreground/60 ${className}`} />
);

/** One side of the house. Cables run to the server: sideways when wide, up to it on phones. */
function Room({ title, uses, side }: { title: string; uses: readonly HomeLabUse[]; side: 'left' | 'right' }) {
  const left = side === 'left';
  return (
    <div className="flex flex-col">
      <h4 className={`relative pb-3 pl-4 pt-5 text-sm font-medium text-foreground md:px-0 md:pb-4 md:pt-0 ${left ? '' : 'md:text-right'}`}>
        <span aria-hidden="true" className="absolute bottom-0 left-0 top-0 w-px bg-muted-foreground/60 md:hidden" />
        {title}
      </h4>
      <ul className="flex flex-1 flex-col md:justify-around md:gap-5">
        {uses.map((use) => {
          const Icon = ICONS[use.icon];
          return (
            <li key={use.name} className={`relative flex items-center pb-4 last:pb-0 md:pb-0 ${left ? '' : 'md:flex-row-reverse'}`}>
              {/* Phones: a trunk down the side, through both rooms when they stack, to the last item. */}
              <span aria-hidden="true" className={`absolute left-0 top-0 w-px bg-muted-foreground/60 md:hidden ${use === uses[uses.length - 1] ? (left ? 'h-full sm:h-1/2' : 'h-1/2') : 'h-full'}`} />
              <Cable className="w-3 shrink-0 md:hidden" />
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-muted-foreground/40 bg-background text-foreground">
                <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <span className={`min-w-0 px-2 md:px-3 ${left ? '' : 'md:text-right'}`}>
                <span className="block text-sm font-medium leading-tight text-foreground">{use.name}</span>
                <span className="mt-0.5 block text-xs leading-snug">{use.note}</span>
              </span>
              <Cable className="hidden min-w-4 flex-1 md:block" />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const Lights = () => (
  <span aria-hidden="true" className="flex gap-1">
    {[1, 0.6, 0.3].map((o) => <span key={o} className="h-1.5 w-1.5 rounded-full bg-primary-foreground" style={{ opacity: o }} />)}
  </span>
);

/** The house cut open: experiments on one side, family on the other, one server between them. */
export function HomeLab() {
  const { server, rooms: [experiments, family] } = ABOUT_HOME_LAB;
  return (
    <div className="mt-6">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="block h-14 w-full overflow-visible fill-none stroke-foreground md:h-20">
        <path d="M0 100L50 0L100 100" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="grid gap-x-3 border-x-[1.5px] border-b-[1.5px] border-foreground px-3 pb-5 pt-2 sm:grid-cols-2 md:grid-cols-[1fr_11rem_1fr] md:gap-x-0 md:px-6 md:pb-8 md:pt-4">
        <div className="flex flex-col gap-1.5 rounded-md bg-primary p-2 text-primary-foreground sm:col-span-2 md:order-2 md:col-span-1">
          <p className="flex items-center justify-between px-2 py-1 text-sm font-medium">Home server <Lights /></p>
          {server.map((unit) => (
            <div key={unit.name} className="flex flex-1 flex-col justify-center rounded border border-primary-foreground/30 px-2 py-2">
              <p className="text-sm font-medium leading-tight">{unit.name}</p>
              <p className="mt-0.5 text-xs leading-snug opacity-80">{unit.note}</p>
            </div>
          ))}
          <div aria-hidden="true" className="mt-0.5 hidden h-5 rounded bg-[repeating-linear-gradient(90deg,currentColor_0_1px,transparent_1px_6px)] opacity-30 md:block" />
        </div>
        <div className="md:order-1"><Room title={experiments.title} uses={experiments.uses} side="left" /></div>
        <div className="md:order-3"><Room title={family.title} uses={family.uses} side="right" /></div>
      </div>
    </div>
  );
}
