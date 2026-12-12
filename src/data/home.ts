export interface HomeAction {
  label: string;
  href: string;
  variant: 'primary' | 'secondary';
  download?: string;
}

export interface ProofLedgerItem {
  organization: string;
  highlight: string;
  detail: string;
}

export interface BackgroundExperienceItem {
  organization: string;
  role: string;
  location: string;
  period: string;
  summary: string;
}

export interface BackgroundEducationItem {
  institution: string;
  degree: string;
  location: string;
  period: string;
  gpa: string;
  summary: string;
}

export const HOME_HERO = {
  eyebrow: 'AI Engineering & Applied ML',
  headlinePrefix: 'AI & ML engineer building',
  headlineEmphasis: 'production NLP, RAG, and agentic systems.',
  headline: 'AI & ML engineer building production NLP, RAG, and agentic systems.',
  pitch:
    'Former Machine Learning Engineer at Accenture (+60% sensitive-data NLP accuracy and ~$3K/mo AWS savings) and Data Scientist at CIBC (14M client records with SHAP interpretability). UBC Sauder MBAN graduate shipping open-source MCP servers, retrieval pipelines, and auditable agent workflows.',
  actions: [
    { label: 'Explore projects', href: '/projects/', variant: 'primary' },
    {
      label: 'Download resume PDF',
      href: '/assets/pdf/Resume_Ruchir_Attri.pdf',
      variant: 'secondary',
      download: 'Resume_Ruchir_Attri.pdf',
    },
  ] satisfies HomeAction[],
  proofLedger: [
    {
      organization: 'Accenture',
      highlight: '+60% NLP accuracy',
      detail: '$3K/mo AWS savings',
    },
    {
      organization: 'CIBC',
      highlight: '14M client records',
      detail: 'SHAP interpretability',
    },
    {
      organization: 'Toronto Open Data',
      highlight: 'Honorable Mention',
      detail: 'CKAN MCP Server',
    },
  ] satisfies ProofLedgerItem[],
} as const;

export const HOME_CTA = {
  eyebrow: 'Open to opportunities · Canada',
  title: 'Looking for my next AI, ML, or Data Systems role',
  description:
    'Based in Toronto and open to AI Engineering and Applied Machine Learning roles across Canada. Reach out directly if your team builds production ML or agentic systems.',
} as const;

export const INTERACTIVE_LAB_IDS = new Set<string>([
  'image-colorization-gan',
  'kidney-paired-donation',
  'ckan-mcp-server',
  'betting-against-beta',
  'freight-flow',
  'world-bicycle-day',
]);

export const HOME_SELECTED_WORK = {
  eyebrow: '01 · Portfolio',
  title: 'Selected work',
  intro:
    'Three recent builds across civic MCP tooling, multi-agent orchestration, and geospatial forecasting.',
} as const;

export const HOME_BACKGROUND = {
  eyebrow: '02 · Career',
  title: 'Experience & Education',
  intro:
    'Enterprise ML in banking and consulting, backed by UBC Sauder MBAN and University of Mumbai BTech degrees.',
  experience: [
    {
      organization: 'CIBC',
      role: 'Data Scientist',
      location: 'Toronto, ON',
      period: 'Sep 2024 to Dec 2024',
      summary:
        'Joined 14M client records into a 250+ feature dataset and built SHAP-explainable credit acquisition and retention classifiers.',
    },
    {
      organization: 'Accenture',
      role: 'Machine Learning Engineer',
      location: 'Bengaluru, India',
      period: 'Jul 2021 to Jul 2023',
      summary:
        'Lifted sensitive-data detection accuracy 60% with spaCy + BERT, cut ~$3K/mo AWS spend, and raised 8-person team velocity 50%.',
    },
  ] satisfies BackgroundExperienceItem[],
  education: [
    {
      institution: 'UBC Sauder School of Business',
      degree: 'Master of Business Analytics',
      location: 'Vancouver, BC',
      period: 'Aug 2023 to Sep 2024',
      gpa: '3.8 / 4.0',
      summary: 'Applied machine learning, forecasting, data management, and decision optimization.',
    },
    {
      institution: 'University of Mumbai',
      degree: 'BTech in Electronics and Telecommunication Engineering',
      location: 'Mumbai, India',
      period: 'Jul 2017 to Jul 2021',
      gpa: '8.45 / 10',
      summary: 'Algorithms, neural networks, computer vision, and big data analytics.',
    },
  ] satisfies BackgroundEducationItem[],
} as const;

export const PROJECTS_PAGE = {
  title: 'Projects',
  intro:
    'Independent software builds, civic open-data tools, and applied ML research, each framed around the problem solved and its verified outcome.',
  closingNote: 'Looking for more? Check out the rest of my work on',
} as const;

export const WRITING_PAGE = {
  title: 'Writing',
  intro:
    'Engineering notes on multi-agent orchestration, production ML pipelines, and systems architecture.',
} as const;

export const CIVIC_HEARTBEAT_PAGE = {
  title: 'Civic Heartbeat',
  intro:
    'Deterministic data sonification and reproducible civic open-data journalism built from City of Toronto public archives.',
} as const;
