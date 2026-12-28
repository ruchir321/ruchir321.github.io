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
  availability: 'Toronto, Canada · Data Scientist & Creator of TOtheData',
  eyebrow: 'Toronto, Canada · Data Scientist & Creator of TOtheData',
  role: 'Data Science, BI, Forecasting & Applied AI',
  roles: [
    'Data Scientist',
    'Business Intelligence & Analytics',
    'Forecasting & Data Storytelling',
    'Applied AI Engineer',
  ] as const,
  headlinePrefix: 'I make complex data make sense for real people and',
  headlineEmphasis: 'business teams.',
  headline: 'I make complex data make sense for real people and business teams.',
  pitch:
    "From retail banking and global enterprise systems to Toronto's public transit and housing records, I turn messy datasets into plain-English answers. Teams bring me in to bridge technical modeling and everyday decision-making so analytics actually get used.",
  actions: [
    { label: 'Explore projects', href: '/projects/', variant: 'primary' },
    {
      label: 'Resume PDF',
      href: '/assets/pdf/Resume_Ruchir_Attri.pdf',
      variant: 'secondary',
    },
  ] satisfies HomeAction[],
  proofLedger: [
    {
      organization: 'Accenture',
      highlight: '+60% detection recall',
      detail: '10+ sources · ~$3K/mo AWS saved',
    },
    {
      organization: 'CIBC',
      highlight: '14M client records',
      detail: 'Credit models & live Tableau BI',
    },
    {
      organization: 'Toronto Open Data',
      highlight: 'Honorable Mention (2025)',
      detail: 'Plain-English civic data AI',
    },
  ] satisfies ProofLedgerItem[],
} as const;

export const HOME_CTA = {
  eyebrow: 'Open to opportunities · Canada',
  title: 'Open to Data Science, BI, Risk Analytics, and Applied AI roles',
  description:
    'Based in Toronto and open to roles across Canada. Reach out directly if your team builds analytics dashboards, credit or operational risk models, forecasting systems, or governed AI workflows.',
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
  eyebrow: 'Selected Work',
  title: 'Auditable analytics, forecasting, and governed AI',
  intro:
    'Featured builds spanning plain-English municipal data lookup, Canadian maritime forecasting, and 591-store retail turnover analytics.',
} as const;

export const HOME_BACKGROUND = {
  eyebrow: 'Career',
  title: 'Experience & Education',
  intro:
    'Retail banking analytics at CIBC and enterprise data governance at Accenture, grounded in a UBC Sauder Master of Business Analytics and a University of Mumbai BTech.',
  experience: [
    {
      organization: 'CIBC',
      role: 'Data Scientist',
      location: 'Toronto, ON',
      period: 'Sep 2024 to Dec 2024',
      summary:
        'Built a 250+ variable SAS and SQL dataset across 14M client records, delivered explainable credit acquisition and retention models, and wired a live Tableau dashboard to monthly modeling tables.',
    },
    {
      organization: 'Accenture',
      role: 'Machine Learning Engineer',
      location: 'Bengaluru, India',
      period: 'Jul 2021 to Jul 2023',
      summary:
        'Automated reporting across 10+ enterprise data sources, lifted sensitive-data detection recall 60%, cut ~$3K/mo AWS spend, and raised 8-person team delivery velocity 50%.',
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
    'Fourteen open-data, benchmark, and research case studies spanning Business Intelligence, Risk & Governance, Forecasting, and Applied AI. Eleven business-decision case studies paired with three core AI/ML engineering builds and full technical architecture.',
  closingNote: 'More repositories and experiments live on',
} as const;

export const WRITING_PAGE = {
  title: 'Writing',
  intro:
    'Practical governance notes on preventing stale reporting logic, enforcing edit-access boundaries on shared tables, and keeping automated Python data and AI workflows reliable.',
} as const;

export const CIVIC_HEARTBEAT_PAGE = {
  title: 'Civic Heartbeat',
  intro:
    'Reproducible Toronto open-data journalism paired with deterministic Web Audio sonification. Every track is synthesized in the browser directly from City of Toronto public archives, with zero AI-generated audio and full methodology tables.',
} as const;
