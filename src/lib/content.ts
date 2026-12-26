import type { Activity } from '@/components/types';

export interface ResearchExperience {
  title: string;
  organization: string;
  /** The project, program or laboratory inside the organization. */
  project?: string;
  group: 'ai' | 'lab';
  dateRange: string;
  keyAchievements?: string;
  techniques?: string;
  details?: string[];
}

export interface ResearchConference {
  title: string;
  authors: string;
  venue: string;
  location?: string;
  date: string;
  /** Paper number in the proceedings. */
  reference?: string;
  award?: string;
}

export interface ResearchBook {
  title: string;
  authors: string;
  year: number;
  publisher: string;
  url: string;
  roles: string[];
  description: string;
}

export interface PeerReviewedPublication {
  title: string;
  authors: string;
  journal: string;
  volume: string;
  issue: string;
  pages: string;
  year: number;
  month: string;
  doi: string;
}

export interface SubmittedPublication {
  title: string;
  authors: string;
  journal: string;
  status: string;
}

export interface InPreparationPublication {
  title: string;
  authors: string;
  journal: string;
  status: string;
}

export interface Publications {
  /** Groups the owner does not want shown for now. Take a name out to show that group again. */
  hidden: string[];
  peerReviewed: PeerReviewedPublication[];
  submitted: SubmittedPublication[];
  inPreparation: InPreparationPublication[];
}

export interface CertificationCourse {
  name: string;
  license: string;
  date: string;
}

export interface Certification {
  title: string;
  details?: string;
  courses?: CertificationCourse[];
}

export interface ResearchContent {
  experiences: ResearchExperience[];
  conferences: ResearchConference[];
  books: ResearchBook[];
  publications: Publications;
  certifications?: Certification[];
}

/** The publications without the hidden groups. The site and the chat both use this. */
export const visiblePublications = ({ hidden, ...p }: Publications) => ({
  peerReviewed: hidden.includes('peerReviewed') ? [] : p.peerReviewed,
  submitted: hidden.includes('submitted') ? [] : p.submitted,
  inPreparation: hidden.includes('inPreparation') ? [] : p.inPreparation,
});

type ActivityRecord = Omit<Activity, 'timestamp'> & { timestamp: string };

let researchContentPromise: Promise<ResearchContent> | null = null;
let activitiesPromise: Promise<Activity[]> | null = null;

export const loadResearchContent = async (): Promise<ResearchContent> => {
  if (!researchContentPromise) {
    researchContentPromise = import('@/content/research.json').then((module) => module.default as ResearchContent);
  }

  return researchContentPromise;
};

export const loadActivities = async (): Promise<Activity[]> => {
  if (!activitiesPromise) {
    activitiesPromise = import('@/content/activities.json').then((module) => {
      const records = module.default as ActivityRecord[];
      return records.map((record) => ({
        ...record,
        timestamp: new Date(record.timestamp),
      }));
    });
  }

  return activitiesPromise;
};
