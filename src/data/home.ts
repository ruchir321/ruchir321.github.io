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
  availability: 'Toronto, ON · Open to AI & ML roles across Canada',
  eyebrow: 'Applied ML & AI Engineering · Toronto, ON',
  role: 'AI, ML & Data Systems Engineer',
  headlinePrefix: 'Applied ML and AI engineer building',
  headlineEmphasis: 'production NLP, data, and agentic systems.',
  headline: 'Applied ML and AI engineer building production NLP, data, and agentic systems.',
  pitch:
    'Former Machine Learning Engineer at Accenture (+60% sensitive-data NLP accuracy, ~$3K/mo AWS saved) and Data Scientist at CIBC (14M client records modeled with SHAP interpretability), holding a UBC Sauder MBAN. Today I build self-hosted multi-agent workflows, open-source MCP servers, and interactive browser ML tools backed by automated evaluations and verifiable data.',
  actions: [
    { label: 'Explore projects', href: '/projects/', variant: 'primary' },
    {
      label: 'Resume PDF',
      href: '/assets/pdf/Resume_Ruchir_Attri.pdf',
      variant: 'secondary',
      download: 'Resume_Ruchir_Attri.pdf',
    },
  ] satisfies HomeAction[],
  proofLedger: [
    {
      organization: 'Accenture',
      highlight: '+60% NLP accuracy',
      detail: '~$3K/mo AWS saved',
    },
    {
      organization: 'CIBC',
      highlight: '14M client records',
      detail: '250+ features, SHAP',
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
  title: 'Looking for my next Applied ML or AI Engineering role',
  description:
    'Based in Toronto and open to roles across Canada. Reach out directly if your team builds production NLP, retrieval pipelines, or evaluated agentic systems.',
} as const;

export const INTERACTIVE_LAB_IDS = new Set<string>([
  'agentic-job-search-platform',
  'image-colorization-gan',
  'kidney-paired-donation',
  'ckan-mcp-server',
  'betting-against-beta',
  'freight-flow',
  'world-bicycle-day',
  'civic-heartbeat-ttc',
  'canada-renewable-energy',
  'hr-analytics-canada-retail',
  'sec-10k-text-analytics',
  'socialbuzz-marketing-capstone',
]);

export const PROJECT_LAB_ANCHORS: Record<string, string> = {
  'ckan-mcp-server': 'ckan-lab',
  'agentic-job-search-platform': 'lab',
  'world-bicycle-day': 'cycling-lab',
  'freight-flow': 'freight-lab',
  'image-colorization-gan': 'colorization-lab',
  'kidney-paired-donation': 'kpd-lab',
  'betting-against-beta': 'bab-lab',
  'civic-heartbeat-ttc': 'heartbeat-lab',
  'canada-renewable-energy': 'energy-lab',
  'hr-analytics-canada-retail': 'hr-analytics-lab',
  'sec-10k-text-analytics': 'sec10k-analytics-lab',
  'socialbuzz-marketing-capstone': 'socialbuzz-analytics-lab',
};

export const HOME_SELECTED_WORK = {
  eyebrow: '01 · Selected Work',
  title: 'Production systems and civic tools',
  intro:
    'Three flagship builds spanning open-source MCP tooling, bounded multi-agent orchestration, and city-scale geospatial forecasting.',
} as const;

export const HOME_BACKGROUND = {
  eyebrow: '02 · Career',
  title: 'Experience & Education',
  intro:
    'Production ML across Fortune 500 consulting at Accenture and retail banking at CIBC, grounded in a UBC Sauder MBAN and a University of Mumbai BTech.',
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
    'Production AI systems, civic open-data software, and applied ML research. Each build states the engineering constraint, the architecture choices behind it, and the measured outcome.',
  closingNote: 'More repositories and experiments live on',
} as const;

export const WRITING_PAGE = {
  title: 'Writing',
  intro:
    'Field notes from building and operating real software, covering multi-agent coordination on live Python codebases, evaluation gates, and production ML architecture.',
} as const;

export const CIVIC_HEARTBEAT_PAGE = {
  title: 'Civic Heartbeat',
  intro:
    'Reproducible Toronto open-data journalism paired with deterministic Web Audio sonification. Every track is synthesized in the browser directly from City of Toronto public archives, with zero AI-generated audio and full methodology tables.',
} as const;
