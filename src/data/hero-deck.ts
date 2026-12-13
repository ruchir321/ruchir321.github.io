export interface HeroDeckMetric {
  value: string;
  label: string;
}

export interface HeroSpecimenCard {
  id: 'enterprise-ml' | 'agentic-platform' | 'ckan-mcp' | 'interactive-labs';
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
    id: 'enterprise-ml',
    indexLabel: 'Specimen 01 / 04',
    domain: 'Enterprise ML',
    badge: 'Production',
    badgeVariant: 'cobalt',
    title: 'Production ML at Accenture & CIBC',
    metrics: [
      { value: '+60%', label: 'NLP accuracy' },
      { value: '~$3K/mo', label: 'AWS savings' },
      { value: '14M', label: 'Client records' },
    ],
    summary:
      'Combined spaCy and BERT with matching rules to detect sensitive data at Accenture and used SHAP to explain credit models at CIBC.',
    stackLabel: 'Python · AWS · SAS · SQL',
    ctaLabel: 'Full resume',
    href: '/resume/',
  },
  {
    id: 'agentic-platform',
    indexLabel: 'Specimen 02 / 04',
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
    indexLabel: 'Specimen 03 / 04',
    domain: 'Civic infrastructure',
    badge: 'Honorable Mention',
    badgeVariant: 'positive',
    title: 'CKAN MCP Server',
    metrics: [
      { value: '8', label: 'Default tools' },
      { value: '16', label: 'Tools with opt-in' },
      { value: '78', label: 'Offline tests' },
    ],
    summary:
      'Built a read-only FastMCP interface to municipal open-data portals with SSRF protection and BM25 grounding, demoed to the City of Toronto Open Data Team.',
    stackLabel: 'FastMCP · BM25',
    ctaLabel: 'Explore MCP lab',
    href: '/projects/ckan-mcp-server/#ckan-lab',
  },
  {
    id: 'interactive-labs',
    indexLabel: 'Specimen 04 / 04',
    domain: 'Interactive labs',
    badge: 'WebGL2',
    badgeVariant: 'cobalt',
    title: 'Browser ML, Port Analytics & Civic Audio',
    metrics: [
      { value: '26.87 dB', label: 'Image PSNR' },
      { value: '4.82%', label: 'Freight MAPE' },
      { value: '189,335', label: 'TTC delay rows' },
    ],
    summary:
      'Browser-native labs colorize landscapes via TensorFlow.js WebGL2, forecast 93 months of Canadian container traffic, and sonify Toronto transit delays.',
    stackLabel: 'TensorFlow.js · Web Audio',
    ctaLabel: 'Civic Heartbeat',
    href: '/civic-heartbeat/',
  },
];
