export interface HeroDeckMetric {
  value: string;
  label: string;
}

export interface HeroSpecimenCard {
  id: 'accenture-ml' | 'cibc-ds' | 'agentic-platform' | 'ckan-mcp';
  indexLabel: string;
  domain: string;
  badge: string;
  badgeVariant: 'cobalt' | 'positive';
  title: string;
  metrics: [HeroDeckMetric, HeroDeckMetric, HeroDeckMetric];
  summary: string;
  stackLabel: string;
  ctaLabel: string;
  href: string;
}

export const HERO_SPECIMEN_CARDS: HeroSpecimenCard[] = [
  {
    id: 'accenture-ml',
    indexLabel: 'Specimen 01 / 04',
    domain: 'Production ML',
    badge: 'Accenture · 2021–2023',
    badgeVariant: 'cobalt',
    title: 'Production ML Engineering at Accenture',
    metrics: [
      { value: '+60%', label: 'NLP accuracy' },
      { value: '~$3K/mo', label: 'AWS savings' },
      { value: '+50%', label: 'Team velocity' },
    ],
    summary:
      'Combined spaCy and BERT with matching rules for sensitive-data detection across 10+ enterprise data connectors, cut AWS spend, and delivered with an 8-person Scrum team.',
    stackLabel: 'Python · spaCy · BERT · AWS',
    ctaLabel: 'Full resume',
    href: '/resume/',
  },
  {
    id: 'cibc-ds',
    indexLabel: 'Specimen 02 / 04',
    domain: 'Data Science',
    badge: 'CIBC · 2024',
    badgeVariant: 'cobalt',
    title: 'Credit & Customer Analytics at CIBC',
    metrics: [
      { value: '14M', label: 'Client records' },
      { value: '250+', label: 'Features' },
      { value: 'SHAP', label: 'Explainability' },
    ],
    summary:
      'Built SAS SQL joins across 10+ CIW tables during my UBC Sauder MBAN (3.8 GPA) and trained SHAP-explainable scikit-learn credit acquisition and retention models.',
    stackLabel: 'Python · SAS · SQL · SHAP',
    ctaLabel: 'Full resume',
    href: '/resume/',
  },
  {
    id: 'agentic-platform',
    indexLabel: 'Specimen 03 / 04',
    domain: 'Multi-agent systems',
    badge: 'Self-hosted',
    badgeVariant: 'cobalt',
    title: 'Agentic Job-Search & Resume Platform',
    metrics: [
      { value: '9,400+', label: 'Postings' },
      { value: '860+', label: 'Target roles' },
      { value: '2,000+', label: 'Offline eval runs' },
    ],
    summary:
      'Fixed-role agents screen postings from 230+ employer boards and pause in Telegram for human review before building provenance-checked resumes.',
    stackLabel: '18 Python packages · 4 layers',
    ctaLabel: 'Explore DAG Lab',
    href: '/projects/agentic-job-search-platform/#lab',
  },
  {
    id: 'ckan-mcp',
    indexLabel: 'Specimen 04 / 04',
    domain: 'Civic infrastructure',
    badge: 'Honorable Mention',
    badgeVariant: 'positive',
    title: 'CKAN MCP Server',
    metrics: [
      { value: '8', label: 'Default tools' },
      { value: '16', label: 'Opt-in tools' },
      { value: '78', label: 'Offline tests' },
    ],
    summary:
      'Built a read-only FastMCP interface to municipal open-data portals with SSRF protection and BM25 grounding, demoed to the City of Toronto Open Data Team.',
    stackLabel: 'FastMCP · BM25',
    ctaLabel: 'Explore MCP Lab',
    href: '/projects/ckan-mcp-server/#ckan-lab',
  },
];
