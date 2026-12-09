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
    'I am Ruchir Attri, a Toronto-based engineer with 3+ years of machine learning and AI experience across CIBC, Accenture, and independent LLM systems. I hold a Master of Business Analytics from UBC Sauder and turn messy enterprise and civic data into explainable models and auditable AI tools.',
  actions: [
    { label: 'Explore projects', href: '/projects/', variant: 'primary' },
    { label: 'Read resume', href: '/resume/', variant: 'primary' },
    {
      label: 'Download resume PDF',
      href: '/assets/pdf/Resume_Ruchir_Attri.pdf',
      variant: 'secondary',
      download: 'Resume_Ruchir_Attri.pdf',
    },
  ] satisfies HomeAction[],
} as const;

export const HOME_CTA = {
  eyebrow: 'Open to opportunities · Canada',
  title: 'Looking for my next AI, ML, or Data Systems role',
  description:
    'Based in Toronto and open to AI Engineering, Applied Machine Learning, Data Science, and Analytics roles across Canada. Reach out directly if your team builds production AI or decision systems.',
} as const;

export const HOME_SELECTED_WORK = {
  eyebrow: '01 · Portfolio',
  title: 'Selected work',
  intro:
    'Three recent builds with measurable outcomes. Open a quick peek or jump into the full case study.',
} as const;

export const HOME_BACKGROUND = {
  eyebrow: '02 · Career',
  title: 'Background',
  intro:
    'Enterprise ML in banking and consulting, backed by UBC Sauder MBAN and Mumbai BTech degrees.',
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
    'Independent software builds, civic open-data tools, and graduate analytics studies, each framed around the problem solved and its verified outcome.',
  closingNote: 'Looking for more? Check out the rest of my work on',
} as const;
