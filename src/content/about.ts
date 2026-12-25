// The words of the About tab. The chat answers from this too, so run
// `npm run chat:knowledge` after a change.

export const ABOUT_INTRO = {
  headline: 'I build AI that helps scientists run fewer experiments, and AI systems that government teams can use.',
  text: 'I am a Senior AI Engineer at DOST-ASTI, working on DOST-NAIRA, and a PhD candidate in Materials Science at the University of the Philippines.',
};

interface Door {
  title: string;
  text: string;
  /** Results a visitor can check in the tab the door opens, or in the CV. */
  proof: string[];
  tab: 'research' | 'projects' | 'photography';
  link: string;
}

/** What each kind of visitor came for. */
export const ABOUT_DOORS: Door[] = [
  {
    title: 'Research',
    text: 'My thesis uses Bayesian optimization to find good nanoparticle recipes in fewer experiments, so research costs less time and money.',
    proof: ['Best Scientific Poster, NRCP 2024', 'Best Scientific Presentation, Samahang Pisika ng Pilipinas 2020', 'Visiting PhD student, Kyoto University, 2022'],
    tab: 'research',
    link: 'See my research',
  },
  {
    title: 'AI engineering',
    text: 'I design models for language and prediction at DOST-NAIRA, and build the pipelines that run them, from data ingestion to monitoring.',
    proof: ['Led the multi-agent design of JuanaKNOW, an AI assistant for DOST innovators', 'Built the document pipeline and hybrid search for Program PROPEL'],
    tab: 'projects',
    link: 'See my projects',
  },
  {
    title: 'Photography and making',
    text: 'I photograph, write generative art, and run PRINT3D.MNL, a 3D printing studio for computational design.',
    proof: ['Two 1st places, International Photography Awards 2018', 'Exhibited at the Singapore International Photography Festival 2019'],
    tab: 'photography',
    link: 'See my photographs',
  },
];

export const ABOUT_PATH = [
  { when: '2011–2015', title: 'Physics', text: 'BSc at UP. Built nanogenerators that turn motion into electricity.' },
  { when: '2016–2017', title: 'Textiles', text: 'Measured Cordillera weaves and analyzed their patterns.' },
  { when: '2018–2020', title: 'Nanomaterials', text: 'MSc at UP. Studied how gold nanostars strengthen faint light signals.' },
  { when: '2021–now', title: 'PhD', text: 'Bayesian optimization for nanoparticles, with three months at Kyoto University.' },
  { when: '2025–now', title: 'AI for government', text: 'Data scientist, then Senior AI Engineer: JuanaKNOW, now DOST-NAIRA.' },
];

export const ABOUT_NOW = {
  /** Change this with the list, so visitors can tell how fresh it is. */
  updated: 'December 2026',
  items: [
    'Designing language and prediction models for DOST-NAIRA, and testing fast decision and time series models.',
    'Writing up domain-aware Bayesian optimization for gold nanoparticles, from my PhD.',
    'Exploring federated learning, which trains one model across many machines without pooling their data.',
  ],
};

export const ABOUT_HOME_LAB = {
  text: 'One self-hosted Ubuntu and Docker server at home does two jobs.',
  uses: [
    { title: 'My experiments', items: ['Scheduled AI model training', 'Machine learning trading algorithms', 'Blockchain experiments', 'Local language models'] },
    { title: 'My family', items: ['Smart home', 'Shared storage (NAS)', 'Self-hosted apps in place of paid subscriptions'] },
  ],
};

export const ABOUT_CONTACT =
  'Working on Bayesian optimization, nanomaterials, or AI for public services? I would like to hear about it.';
