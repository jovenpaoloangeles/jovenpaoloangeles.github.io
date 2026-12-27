interface ProjectMedia {
  src: string;
  alt: string;
  /** Screenshots are 960x600 and fill the frame. Logos sit whole on white, so dark ink stays visible in dark mode. */
  kind: 'screenshot' | 'logo';
}

export interface Project {
  title: string;
  group: 'work' | 'personal';
  url: string;
  description: string;
  /** What he did on it. Leave it out until he has said so; do not guess. */
  role?: string;
  stack?: string;
  ctaLabel: string;
  media: ProjectMedia;
}

/** Sections of the Projects tab, in order. */
export const PROJECT_GROUPS = [
  { id: 'work', title: 'Work', intro: 'Projects at DOST-ASTI, the Advanced Science and Technology Institute.' },
  { id: 'personal', title: 'Personal', intro: 'Small tools I made.' },
] as const satisfies readonly { id: Project['group']; title: string; intro: string }[];

// Facts here are operator-supplied; do not estimate.
export const PROJECTS: Project[] = [
  {
    title: 'ACABAI-PH',
    group: 'work',
    url: 'https://acabai.ph/',
    description:
      'Website of ACABAI-PH, the three-year DOST-ASTI flagship program for computing, analytics, big data, and artificial intelligence in the Philippines. DOST-NAIRA, iTANONG, and DIMER are part of the program.',
    stack: 'React · TypeScript · Vite · Tailwind CSS',
    ctaLabel: 'Visit acabai.ph',
    media: { src: '/projects/acabai-ph.webp', alt: 'Home page of the ACABAI-PH website', kind: 'screenshot' },
  },
  {
    title: 'DOST-NAIRA',
    group: 'work',
    url: 'https://acabai.ph/naira',
    description:
      'The DOST Nexus for Artificial Intelligence Research and Applications. It is a shared AI-as-a-Service platform that lets researchers, MSMEs, and government agencies use AI without building their own infrastructure.',
    role: 'Senior AI Engineer since October 2026. Designs AI models for NLP and predictive analytics, and builds the pipelines that run them.',
    ctaLabel: 'Explore DOST-NAIRA',
    media: { src: '/projects/dost-naira.webp', alt: 'DOST-NAIRA page on the ACABAI-PH website', kind: 'screenshot' },
  },
  {
    title: 'JuanaKNOW by PROPEL',
    group: 'work',
    url: 'https://juanaknow.asti.dost.gov.ph/',
    description:
      'A multi-agent AI assistant for DOST innovators under Program PROPEL. It covers market intelligence and IP assessment, and helps them check novelty, find funding, and commercialize their work.',
    role: 'Senior AI Engineer, August 2025 to October 2026. Spearheaded its development and led the multi-agent architecture.',
    stack: 'Agno · Python · PostgreSQL',
    ctaLabel: 'Ask JuanaKNOW',
    media: { src: '/projects/JUANAKNOW.png', alt: 'JuanaKNOW logo', kind: 'logo' },
  },
  {
    title: 'iTANONG',
    group: 'work',
    url: 'https://itanong.asti.dost.gov.ph/',
    description:
      'Lets people ask government databases questions in Filipino, English, or Taglish. It is a multilingual Natural Language Interface to Databases (NLIDB) by DOST-ASTI, in public beta.',
    stack: 'OpenAI · LangChain · ChromaDB · FastAPI',
    ctaLabel: 'Open iTANONG',
    media: { src: '/projects/iTANONG.jpg', alt: 'iTANONG logo', kind: 'logo' },
  },
  {
    title: 'XRD Analyzer',
    group: 'personal',
    url: 'https://jovenpaoloangeles.github.io/xrd-analyzer/',
    description:
      'Upload X-ray diffraction data to plot it, measure its peaks and crystallite sizes, and compare it with a reference pattern. It also has Rietveld refinement. Used in materials characterization coursework.',
    stack: 'TypeScript · React · Plotly.js · MUI',
    ctaLabel: 'Launch analyzer',
    media: { src: '/projects/xrd-analyzer.webp', alt: 'XRD Analyzer with a calculated pattern fitted to simulated quartz data', kind: 'screenshot' },
  },
  {
    title: 'Raman Analyzer',
    group: 'personal',
    url: 'https://jovenpaoloangeles.github.io/raman-analyzer/',
    description:
      'Upload a Raman spectrum to remove its background and cosmic rays, fit its peaks, and measure defects in graphene. It also works out SERS enhancement factors. Runs in your browser.',
    stack: 'TypeScript · React · SVG · Vite',
    ctaLabel: 'Launch analyzer',
    media: { src: '/projects/raman-analyzer.webp', alt: 'Raman Analyzer with fitted peaks on a simulated spectrum of graphene on silicon', kind: 'screenshot' },
  },
  {
    title: 'UV–Vis Analyzer',
    group: 'personal',
    url: 'https://jovenpaoloangeles.github.io/uvvis-analyzer/',
    description:
      'Upload a UV–Vis spectrum to find the size of gold or silver nanoparticles with Mie theory, or a band gap with a Tauc plot. It also builds calibration lines. Runs in your browser.',
    stack: 'TypeScript · React · SVG · Vite',
    ctaLabel: 'Launch analyzer',
    media: { src: '/projects/uvvis-analyzer.webp', alt: 'UV–Vis Analyzer fitting Mie theory to a simulated spectrum of gold nanoparticles', kind: 'screenshot' },
  },
  {
    title: 'ChunkingExpress',
    group: 'personal',
    url: 'https://huggingface.co/spaces/jovenpaolo/ChunkingExpress',
    description:
      'Shows how different chunking strategies split a document for Retrieval-Augmented Generation (RAG), with live previews. A public Hugging Face Space.',
    stack: 'Python · Streamlit · LangChain · Hugging Face Transformers',
    ctaLabel: 'Try the RAG tool',
    media: { src: '/projects/chunking-express.webp', alt: 'Text in ChunkingExpress with each chunk highlighted in its own color', kind: 'screenshot' },
  },
  {
    title: 'Philippine WFH Optimizer',
    group: 'personal',
    url: 'https://jovenpaoloangeles.github.io/philippine-wfh-optimizer/',
    description:
      'I made this to plan my days ahead. It places leave and compensatory time off (CTO) credits around Philippine holidays and work-from-home days, to get the most non-working days out of them. It runs in your browser, with no login.',
    stack: 'TypeScript · React · shadcn/ui · Tailwind CSS',
    ctaLabel: 'Plan your days off',
    media: { src: '/projects/wfh-optimizer.webp', alt: 'Calendar in the WFH Optimizer with holidays, a leave day, and a work-from-home day marked', kind: 'screenshot' },
  },
  {
    title: 'Puzzle-a-Day Solver',
    group: 'personal',
    url: 'https://jovenpaoloangeles.github.io/puzzle-a-day/',
    description:
      'For people who bought our 3D-printed Puzzle-A-Day, based on the DragonFjord board. If you give up on the day\'s puzzle, you can see the solution here. The answers are worked out in advance with Algorithm X.',
    stack: 'TypeScript · Python · React · Vite',
    ctaLabel: "See today's solution",
    media: { src: '/projects/puzzle-a-day.webp', alt: 'Puzzle board filled with colored pieces', kind: 'screenshot' },
  },
];
