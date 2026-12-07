export interface HomeAction {
  label: string;
  href: string;
  variant: 'primary' | 'secondary';
  download?: string;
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
  eyebrow: 'Toronto, ON · AI Engineering & Applied Machine Learning',
  headlinePrefix: 'AI and machine learning systems',
  headlineEmphasis: 'built for real decisions.',
  headline: 'AI and machine learning systems built for real decisions.',
  pitch:
    'I am Ruchir Attri, a Toronto-based engineer with 3+ years of hands-on machine learning and AI work across CIBC and Accenture, alongside independent LLM systems. I hold a Master of Business Analytics from UBC Sauder School of Business and a BTech in Electronics and Telecommunication Engineering from the University of Mumbai. My work turns messy enterprise and civic data into explainable models and AI tools with explicit guardrails and auditable outputs.',
  actions: [
    { label: 'Explore selected work', href: '#selected-work', variant: 'primary' },
    { label: 'Read full resume', href: '/resume/', variant: 'primary' },
    {
      label: 'Download resume PDF',
      href: '/assets/pdf/Resume_Ruchir_Attri.pdf',
      variant: 'secondary',
      download: 'Resume_Ruchir_Attri.pdf',
    },
    { label: 'Email Ruchir', href: 'mailto:ruchir.attri99@gmail.com', variant: 'secondary' },
  ] satisfies HomeAction[],
} as const;

export const HOME_SELECTED_WORK = {
  eyebrow: '01 · Portfolio',
  title: 'Selected work',
  intro:
    'Three independent projects built to turn complex data into usable tools for real people, backed by measurable outcomes and transparent verification.',
  archivePointer:
    'Six additional case studies and graduate analytics projects live in the Projects archive. For smaller experiments and complete public repository history, visit GitHub.',
} as const;

export const HOME_BACKGROUND = {
  eyebrow: '02 · Career',
  title: 'Background',
  intro:
    'Enterprise machine learning in banking and global consulting, backed by graduate business analytics and engineering degrees.',
  experience: [
    {
      organization: 'CIBC',
      role: 'Data Scientist',
      location: 'Toronto, ON',
      period: 'Sep 2024 to Dec 2024',
      summary:
        'Built a 250+ variable customer dataset by joining 14 million CIBC client records with external demographic and payments data, then used explainable predictive models (SHAP) so marketing leaders could act on credit acquisition and retention drivers.',
    },
    {
      organization: 'Accenture',
      role: 'Machine Learning Engineer',
      location: 'Bengaluru, India',
      period: 'Jul 2021 to Jul 2023',
      summary:
        'Raised sensitive-data detection accuracy by 60% for Fortune 500 governance clients by pairing spaCy and BERT NLP models with custom pattern rules, and automated enterprise reporting across 10+ client data platforms. Cut monthly AWS spend by an estimated $3,000 through compute and storage restructuring. Lifted velocity by 50% as Scrum master for an 8-person engineering and data science team, and coordinated cross-functional delivery across India and Costa Rica teams.',
    },
  ] satisfies BackgroundExperienceItem[],
  education: [
    {
      institution: 'UBC Sauder School of Business',
      degree: 'Master of Business Analytics',
      location: 'Vancouver, BC',
      period: 'Aug 2023 to Sep 2024',
      gpa: '3.8 / 4.0',
      summary:
        'Graduate training in applied machine learning, forecasting, data management, and business analytics programming.',
    },
    {
      institution: 'University of Mumbai',
      degree: 'BTech in Electronics and Telecommunication Engineering',
      location: 'Mumbai, India',
      period: 'Jul 2017 to Jul 2021',
      gpa: '8.45 / 10',
      summary:
        'Undergraduate engineering foundation in algorithms, data structures, neural networks, and big data analytics.',
    },
  ] satisfies BackgroundEducationItem[],
} as const;

export const HOME_CTA = {
  eyebrow: '03 · Contact',
  title: 'Next role',
  description:
    'I am based in Toronto and open to AI Engineering, Applied Machine Learning, Data Science, and Analytics roles across Canada. If your team builds production AI systems or applied machine learning for business decisions, reach out directly.',
} as const;

export const PROJECTS_ARCHIVE = {
  eyebrow: 'Archive',
  title: 'Projects',
  intro:
    'Independent software builds and earlier graduate analytics work, each framed around the problem solved and its verified outcome.',
  githubNote:
    'This archive curates nine documented projects. For smaller experiments and full public repository history, browse GitHub.',
} as const;
