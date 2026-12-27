import { MapPinIcon } from '@/components/icons';
import { ContactInfo } from './ContactInfo';
import { ResearchInterests } from './ResearchInterests';
import { Education } from './Education';
import { ProfileCarousel } from './ProfileCarousel';
import { useReducedMotion } from 'framer-motion';
import { TypeAnimation } from 'react-type-animation';

export function Header() {
  const roles = [
    'PhD Candidate',
    'Researcher',
    'Photographer',
    'Creative Coder',
    'AI Engineer'
  ];
  // One quick pass that rests on the last role: nothing here moves for more than about 5 seconds.
  const sequence = roles.flatMap((role) => [role, 500]);
  const still = useReducedMotion();

  return (
    <div className="bg-card rounded-lg shadow-sm p-6">
      <div className="text-center">
        <ProfileCarousel />
        <h1 className="font-display font-medium tracking-tight leading-[1.05] text-3xl text-foreground">Joven Paolo Angeles</h1>
        {still ? <p aria-hidden="true" className="text-lg text-muted-foreground mt-1">{roles[roles.length - 1]}</p> : <TypeAnimation
          sequence={sequence}
          wrapper="p"
          speed={80}
          deletionSpeed={90}
          cursor={false} // it would blink forever
          className="text-lg text-muted-foreground mt-1"
          aria-hidden="true"
          role="presentation"
        />}
        <p className="sr-only">{roles.join(', ')}</p>
        <div className="flex items-center justify-center gap-2 mt-2">
          <MapPinIcon className="w-4 h-4 text-primary shrink-0" />
          <span className="text-sm text-muted-foreground">DOST Advanced Science and Technology Institute, Quezon City, Philippines</span>
        </div>
      </div>
      <div className="mt-6">
        <ContactInfo />
      </div>
    </div>
  );
}

/** The rest of the sidebar. Apart from the header, so phones can show it after the tabs. */
export function Background() {
  return (
    <div className="bg-card rounded-lg shadow-sm p-6 space-y-6 lg:self-start">
      <ResearchInterests />
      <Education />
    </div>
  );
}
