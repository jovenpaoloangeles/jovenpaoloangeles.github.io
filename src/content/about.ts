// The words of the About tab. The chat answers from this too, so run
// `npm run chat:knowledge` after a change.

export const ABOUT_INTRO = {
  /** Joined, these read as one sentence. `strong` is heavy; `dotted` is heavy and breaks up into dots. */
  headline: [
    { text: 'I build AI that helps scientists run ' },
    { text: 'fewer ', look: 'strong' },
    { text: 'experiments', look: 'dotted' },
    { text: ', and AI systems that ' },
    { text: 'government teams', look: 'strong' },
    { text: ' can use.' },
  ] satisfies { text: string; look?: 'strong' | 'dotted' }[],
  text: 'I am a Senior AI Engineer at DOST-ASTI, working on DOST-NAIRA, and a PhD candidate in Materials Science at the University of the Philippines.',
};

interface Door {
  title: string;
  text: string;
  tab: 'research' | 'projects' | 'photography';
  link: string;
}

/** What each kind of visitor came for. */
export const ABOUT_DOORS: Door[] = [
  {
    title: 'Research',
    text: 'My thesis uses Bayesian optimization to find good nanoparticle recipes in fewer experiments, so research costs less time and money.',
    tab: 'research',
    link: 'See my research',
  },
  {
    title: 'AI engineering',
    text: 'I design models for language and prediction at DOST-NAIRA, and build the pipelines that run them, from data ingestion to monitoring.',
    tab: 'projects',
    link: 'See my projects',
  },
  {
    title: 'Photography and making',
    text: 'I photograph, write generative art, and run PRINT3D.MNL, a 3D printing studio for computational design.',
    tab: 'photography',
    link: 'See my photographs',
  },
];

export const ABOUT_PATH = {
  title: 'From the physics lab to AI',
  text: 'I started out making and testing materials by hand. Now I build AI that helps find the right one in fewer tries.',
  stops: [
    { when: '2011–2015', title: 'Physics', text: 'Built small generators that turn touch and motion into electricity.' },
    { when: '2016–2017', title: 'Textiles', text: 'Tested the strength of Cordillera weaves and designed a camera setup to study their patterns.' },
    { when: '2018–2020', title: 'Nanomaterials', text: 'Studied gold nanostars on graphene, which can help detect tiny traces of chemicals.' },
    { when: '2021–now', title: 'PhD', text: 'Teaching an algorithm to choose the next nanoparticle experiment.' },
    { when: '2025–now', title: 'AI for government', text: 'Led the AI development of JuanaKNOW, an AI assistant for DOST innovators. Now working on DOST-NAIRA.' },
  ],
};

export const ABOUT_NOW = {
  /** Change this with the list, so visitors can tell how fresh it is. */
  updated: 'December 2026',
  items: [
    'Designing language and prediction models for DOST-NAIRA, and testing fast decision and time series models.',
    'Writing up domain-aware Bayesian optimization for gold nanoparticles, from my PhD.',
    'Exploring federated learning, which trains one model across many machines without pooling their data.',
  ],
};

export interface HomeLabUse {
  icon: 'training' | 'trading' | 'blockchain' | 'language' | 'home' | 'storage' | 'apps';
  name: string;
  note: string;
}

export const ABOUT_HOME_LAB = {
  text: 'One server at home runs my experiments and looks after the family.',
  server: [
    { name: 'Docker', note: 'Holds the services' },
    { name: 'Ubuntu', note: 'Runs the machine' },
  ],
  rooms: [
    {
      title: 'My experiments',
      uses: [
        { icon: 'training', name: 'Model training', note: 'Runs on a schedule' },
        { icon: 'trading', name: 'Trading algorithms', note: 'Built with machine learning' },
        { icon: 'blockchain', name: 'Blockchain', note: 'A place to test ideas' },
        { icon: 'language', name: 'Language models', note: 'Run at home, not in the cloud' },
      ],
    },
    {
      title: 'My family',
      uses: [
        { icon: 'home', name: 'Smart home', note: 'Run by the same server' },
        { icon: 'storage', name: 'Shared storage', note: 'One central NAS for files' },
        { icon: 'apps', name: 'Self-hosted apps', note: 'In place of paid subscriptions' },
      ],
    },
  ] satisfies { title: string; uses: HomeLabUse[] }[],
};

export const ABOUT_CONTACT =
  'Working on Bayesian optimization, nanomaterials, or AI for public services? I would like to hear about it.';
