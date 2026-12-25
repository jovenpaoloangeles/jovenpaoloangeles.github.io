import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { ArrowRight, Download, Mail } from 'lucide-react';
import { GitHubCalendar } from 'react-github-calendar';
import { ABOUT_CONTACT, ABOUT_DOORS, ABOUT_HOME_LAB, ABOUT_INTRO, ABOUT_NOW, ABOUT_PATH } from '@/content/about';
import { useTheme } from '@/hooks/useTheme';
import { reveal } from '@/lib/motion';
import { showTab } from '@/lib/show-tab';
import { plainButton, primaryButton } from './PeakChart';
import { PeakDemo } from './PeakDemo';

const textLink = 'font-medium text-foreground underline underline-offset-4 hover:no-underline';
const GITHUB = 'https://github.com/jovenpaoloangeles';

const Section = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section aria-labelledby={id} className="mt-12 border-t border-muted-foreground/30 pt-8">
    <h3 id={id} className="font-display text-xl font-medium tracking-tight text-foreground">{title}</h3>
    {children}
  </section>
);

export function About() {
  const { theme } = useTheme();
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
          <Download className="h-4 w-4" aria-hidden="true" /> Download CV
        </a>
        <a href="mailto:jovenpaoloangeles@gmail.com" className={`inline-flex items-center gap-2 ${plainButton}`}>
          <Mail className="h-4 w-4" aria-hidden="true" /> Email me
        </a>
      </div>

      <div className="mt-10 grid gap-8 border-t border-muted-foreground/30 pt-8 md:grid-cols-3">
        {ABOUT_DOORS.map((door) => (
          <section key={door.title} aria-labelledby={`door-${door.tab}`} className="flex flex-col">
            <h3 id={`door-${door.tab}`} className="font-display text-xl font-medium tracking-tight text-foreground">{door.title}</h3>
            <p className="mt-2 text-sm leading-relaxed">{door.text}</p>
            <ul className="mb-4 mt-4 space-y-2 text-sm font-medium leading-snug text-foreground">
              {door.proof.map((fact) => <li key={fact}>{fact}</li>)}
            </ul>
            <a href={`#${door.tab}`} onClick={() => showTab(door.tab)} className={`mt-auto inline-flex items-center gap-1.5 self-start py-1 text-sm ${textLink}`}>
              {door.link} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </section>
        ))}
      </div>

      <Section id="about-demo" title="Watch my research idea work">
        <p className="mb-2 mt-2 max-w-[62ch] text-sm leading-relaxed">
          Say each point on this line is a nanoparticle recipe, and testing one takes a day. The algorithm cannot see the solid curve. It has six tests to find the top. This is a made-up curve, not lab data.
        </p>
        <PeakDemo seed={12} />
      </Section>

      <Section id="about-path" title="How a physicist ended up here">
        <ol className="mt-5 grid gap-5 md:grid-cols-5 md:gap-4">
          {ABOUT_PATH.map((stop) => (
            <li key={stop.title} className="relative border-l border-muted-foreground/40 pl-5 md:border-l-0 md:border-t md:pl-0 md:pt-4">
              <span aria-hidden="true" className="absolute -left-[5px] top-1.5 h-[9px] w-[9px] rounded-full bg-primary md:-top-[5px] md:left-0" />
              <p className="text-xs tabular-nums">{stop.when}</p>
              <p className="mt-0.5 font-medium text-foreground">{stop.title}</p>
              <p className="mt-1 text-sm leading-snug">{stop.text}</p>
            </li>
          ))}
        </ol>
      </Section>

      <div className="grid md:grid-cols-2 md:gap-10">
        <Section id="about-now" title="What I am doing now">
          <p className="mt-1 text-xs">Updated {ABOUT_NOW.updated}</p>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed">
            {ABOUT_NOW.items.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </Section>
        <Section id="about-home-lab" title="My home lab">
          <p className="mt-1 text-xs">{ABOUT_HOME_LAB.text}</p>
          <div className="mt-4">
            <p className="rounded-md bg-primary px-3 py-2 text-center text-sm font-medium text-primary-foreground">Home server</p>
            <div className="grid grid-cols-2">
              {ABOUT_HOME_LAB.uses.map((use) => (
                <div key={use.title} className="px-1.5 first:pl-0 last:pr-0">
                  <div aria-hidden="true" className="mx-auto h-4 w-px bg-muted-foreground/60" />
                  <div className="h-[calc(100%-1rem)] rounded-md border border-muted-foreground/40 p-3">
                    <p className="text-sm font-medium text-foreground">{use.title}</p>
                    <ul className="mt-1.5 space-y-1.5 text-xs leading-snug">
                      {use.items.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Section>
      </div>

      <Section id="about-github" title="Code, day by day">
        <div className="mt-4 overflow-x-auto text-foreground" tabIndex={0} role="region" aria-label="GitHub contributions, scrolls sideways">
          <GitHubCalendar
            username="jovenpaoloangeles"
            blockSize={10}
            blockMargin={4}
            fontSize={12}
            colorScheme={theme}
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
