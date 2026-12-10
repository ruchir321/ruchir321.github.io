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

export interface HomeLabItem {
  id: string;
  title: string;
  href: string;
  tag: string;
  summary: string;
}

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
    'Three recent builds with measurable outcomes. Open a quick peek or jump into the full case study.',
} as const;

export const HOME_INTERACTIVE_LABS = {
  eyebrow: '02 · Browser Sandboxes',
  title: 'Interactive browser labs',
  intro:
    'Six client-side sandboxes embedded inside their case studies. Inspect real model outputs, 3D optimization surfaces, and time-series diagnostics directly in the browser.',
  items: [
    {
      id: 'image-colorization-gan',
      title: 'CIE LAB Colorization Sandbox',
      href: '/projects/image-colorization-gan/',
      tag: 'TensorFlow.js · GAN',
      summary:
        'Run the Pix2Pix GAN and Baseline CNN in-browser with PSNR and split-slider inspection.',
    },
    {
      id: 'kidney-paired-donation',
      title: 'KPD 3D Matching & Cycle Lab',
      href: '/projects/kidney-paired-donation/',
      tag: '3D Surface · ILP',
      summary:
        'Orbit the matching yield surface and compare 2-way pair exchanges against 3-way cycles.',
    },
    {
      id: 'ckan-mcp-server',
      title: 'CKAN MCP & BM25 Simulator',
      href: '/projects/ckan-mcp-server/',
      tag: 'MCP · Retrieval',
      summary:
        'Trace FastMCP tool dispatch, SSRF guardrails, and offline BM25 civic dataset ranking.',
    },
    {
      id: 'betting-against-beta',
      title: 'Betting Against Beta SML Explorer',
      href: '/projects/betting-against-beta/',
      tag: 'Factor Quant · SML',
      summary:
        'Inspect beta quintiles, leverage scaling, and low-beta alpha against the CAPM line.',
    },
    {
      id: 'freight-flow',
      title: 'Marine Freight Shock Scrubber',
      href: '/projects/freight-flow/',
      tag: '93m STL · Trade',
      summary:
        'Scrub 93 months of Canadian port TEU volume across seasonal, trend, and shock regimes.',
    },
    {
      id: 'world-bicycle-day',
      title: 'Toronto Cycling Risk Lab',
      href: '/projects/world-bicycle-day/',
      tag: 'Forecast · Civic',
      summary:
        'Explore Toronto cycling demand forecasts, 25-ward parking gaps, and bicycle theft risk.',
    },
  ] satisfies HomeLabItem[],
} as const;

export const HOME_BACKGROUND = {
  eyebrow: '03 · Career',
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
