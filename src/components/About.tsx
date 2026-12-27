import { cloneElement, useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { ArrowRightIcon, DownloadSimpleIcon, EnvelopeSimpleIcon } from '@/components/icons';
import { GitHubCalendar } from 'react-github-calendar';
import { ABOUT_CONTACT, ABOUT_DOORS, ABOUT_HOME_LAB, ABOUT_INTRO, ABOUT_NOW, ABOUT_PATH } from '@/content/about';
import { useTheme } from '@/hooks/useTheme';
import { reveal } from '@/lib/motion';
import { showTab } from '@/lib/show-tab';
import { GameCard } from './GameCard';
import { HomeLab } from './HomeLab';
import { Section, textLink } from './Section';
import { plainButton, primaryButton } from './PeakChart';

const GITHUB = 'https://github.com/jovenpaoloangeles';

const DAY_MS = 86_400_000;

export function About() {
  const { theme } = useTheme();
  const calendar = useRef<HTMLDivElement>(null);
  const calendarSeen = useInView(calendar, { once: true, amount: 0.4 });
  return (
    <motion.div
      variants={reveal}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true }}
      className="text-muted-foreground sm:p-2"
    >
      <h2 className="max-w-[24ch] text-balance font-display text-[length:var(--step-h2)] font-medium leading-[1.12] tracking-tight text-foreground sm:max-w-[30ch]">
        {ABOUT_INTRO.headline}
      </h2>
      <p className="mt-4 max-w-[62ch] leading-relaxed">{ABOUT_INTRO.text}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <a href="/Angeles_CV.pdf" download="Joven-Paolo-Angeles-Academic-CV.pdf" className={`inline-flex items-center gap-2 ${primaryButton}`}>
          <DownloadSimpleIcon className="act-drop h-4 w-4" aria-hidden="true" /> Download CV
        </a>
        <a href="mailto:jovenpaoloangeles@gmail.com" className={`inline-flex items-center gap-2 ${plainButton}`}>
          <EnvelopeSimpleIcon className="act-lift h-4 w-4" aria-hidden="true" /> Email me
        </a>
      </div>

      <div className="mt-10 grid gap-8 border-t border-muted-foreground/30 pt-8 md:grid-cols-3">
        {ABOUT_DOORS.map((door) => (
          <section key={door.title} aria-labelledby={`door-${door.tab}`} className="flex flex-col">
            <h3 id={`door-${door.tab}`} className="font-display text-xl font-medium tracking-tight text-foreground">{door.title}</h3>
            <p className="mb-4 mt-2 text-sm leading-relaxed">{door.text}</p>
            <a href={`#${door.tab}`} onClick={() => showTab(door.tab)} className={`mt-auto inline-flex items-center gap-1.5 self-start py-1 text-sm ${textLink}`}>
              {door.link} <ArrowRightIcon className="act-nudge h-4 w-4" aria-hidden="true" />
            </a>
          </section>
        ))}
      </div>

      <Section id="about-path" title={ABOUT_PATH.title}>
        <p className="mt-2 max-w-[62ch] leading-relaxed">{ABOUT_PATH.text}</p>
        <ol className="mt-6 grid gap-5 md:grid-cols-5 md:gap-4">
          {ABOUT_PATH.stops.map((stop) => (
            <li key={stop.title} className="relative border-l border-muted-foreground/40 pl-5 md:border-l-0 md:border-t md:pl-0 md:pt-4">
              <span aria-hidden="true" className="absolute -left-[5px] top-1.5 h-[9px] w-[9px] rounded-full bg-primary md:-top-[5px] md:left-0" />
              <p className="text-xs tabular-nums">{stop.when}</p>
              <p className="mt-0.5 font-medium text-foreground">{stop.title}</p>
              <p className="mt-1 text-sm leading-snug">{stop.text}</p>
            </li>
          ))}
        </ol>
        <a href="#experience" onClick={() => showTab('experience')} className={`mt-6 inline-flex items-center gap-1.5 py-1 text-sm ${textLink}`}>
          See my work experience <ArrowRightIcon className="act-nudge h-4 w-4" aria-hidden="true" />
        </a>
      </Section>

      <Section id="about-game" title="Try the idea behind my research">
        <div className="mt-5"><GameCard /></div>
      </Section>

      <Section id="about-now" title="What I am doing now">
        <p className="mt-1 text-xs">Updated {ABOUT_NOW.updated}</p>
        <ul className="mt-4 grid gap-4 text-sm leading-relaxed md:grid-cols-3 md:gap-8">
          {ABOUT_NOW.items.map((item) => <li key={item}>{item}</li>)}
        </ul>
      </Section>

      <Section id="about-home-lab" title="My home lab">
        <p className="mt-2 text-sm">{ABOUT_HOME_LAB.text}</p>
        <HomeLab />
      </Section>

      <Section id="about-github" title="Code, day by day">
        <div ref={calendar} className={`mt-4 overflow-x-auto text-foreground ${calendarSeen ? 'calendar-in' : ''}`} tabIndex={0} role="region" aria-label="GitHub contributions, scrolls sideways">
          <GitHubCalendar
            username="jovenpaoloangeles"
            blockSize={10}
            blockMargin={4}
            fontSize={12}
            colorScheme={theme}
            // Weeks arrive from left to right.
            renderBlock={(block, { date }) => cloneElement(block, {
              style: { ...block.props.style, animationDelay: `${Math.max(0, 53 - (Date.now() - Date.parse(date)) / (7 * DAY_MS)) * 16}ms` },
            })}
            errorMessage="The GitHub calendar is not loading right now."
          />
        </div>
        <a href={GITHUB} target="_blank" rel="noopener noreferrer" className={`mt-4 inline-block text-sm ${textLink}`}>See my GitHub</a>
      </Section>

      <Section id="about-contact" title="Work with me">
        <p className="mt-2 max-w-[62ch] leading-relaxed">
          {ABOUT_CONTACT} Email <a href="mailto:jovenpaoloangeles@gmail.com" className={textLink}>jovenpaoloangeles@gmail.com</a>. For custom 3D prints, visit{' '}
          <a href="https://print3dmnl.vercel.app/" target="_blank" rel="noopener noreferrer" className={textLink}>PRINT3D.MNL</a>.
        </p>
      </Section>
    </motion.div>
  );
}
