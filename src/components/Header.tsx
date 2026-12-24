import { MapPin } from 'lucide-react';
import { ContactInfo } from './ContactInfo';
import { ResearchInterests } from './ResearchInterests';
import { Education } from './Education';
import { ProfileCarousel } from './ProfileCarousel';
import { TypeAnimation } from 'react-type-animation';

export function Header() {
  const roles = [
    'PhD Candidate',
    'Researcher',
    'Photographer',
    'Creative Coder',
    'AI Engineer'
  ];
  const sequence = roles.flatMap((role) => [role, 5000]);

  return (
    <div className="bg-card rounded-lg shadow-sm p-6">
      <div className="text-center">
        <ProfileCarousel />
        <h1>
          <span className="sr-only">Joven Paolo Angeles</span>
          <img src="/brand/lockup.svg" alt="" width="1118" height="256" className="mx-auto h-auto w-56 dark:hidden" />
          <img src="/brand/lockup-dark.svg" alt="" width="1118" height="256" className="mx-auto hidden h-auto w-56 dark:block" />
        </h1>
        <TypeAnimation
          sequence={sequence}
          wrapper="p"
          speed={50}
          className="text-lg text-muted-foreground mt-1"
          repeat={Infinity}
          aria-hidden="true"
          role="presentation"
        />
        <p className="sr-only">{roles.join(', ')}</p>
        <div className="flex items-center justify-center gap-2 mt-2">
          <MapPin className="w-4 h-4 mt-1 text-primary shrink-0" />
          <span className="text-sm text-muted-foreground">Department of Science and Technology - Advanced Science and Technology Institute, Quezon City, Philippines</span>
        </div>
      </div>
      <div className="mt-6 space-y-6">
        <ContactInfo />
        <ResearchInterests />
        <Education />
      </div>
    </div>
  );
}
