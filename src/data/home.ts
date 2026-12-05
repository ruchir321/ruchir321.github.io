export interface CapabilityPillar {
  index: string;
  domain: string;
  title: string;
  proofBadge: string;
  summary: string;
  evidence: string[];
  linkLabel: string;
  linkHref: string;
}

export const HOME_HERO = {
  eyebrow: 'Toronto, ON · AI, Machine Learning & Data Systems',
  headline: 'Building production AI systems and enterprise ML that drive decisions.',
  pitch:
    'UBC Sauder MBAN graduate and engineer with hands-on delivery across Accenture, CIBC, and shipped LLM applications. I connect enterprise data pipelines and applied machine learning to measurable business outcomes.',
} as const;

export const CAPABILITY_PILLARS: CapabilityPillar[] = [
  {
    index: '01',
    domain: 'AI & Agentic Systems',
    title: 'Shipped LLM tools, RAG, and multi-agent workflows',
    proofBadge: 'Toronto Open Data Awards Honoree',
    summary:
      'Builds bounded, observable AI applications with deterministic orchestration, offline evaluations, and human review gates.',
    evidence: [
      'Earned a Toronto Open Data Awards Honorable Mention for Innovation and pitched Agentic AI adoption to the City of Toronto Open Data Team with CKAN MCP Server.',
      'Built a self-hosted multi-agent job-search and resume platform with offline LLM evaluations, Langfuse and Prometheus observability, and pgvector/Redis RAG pipelines.',
    ],
    linkLabel: 'Read multi-agent case study',
    linkHref: '/projects/agentic-job-search-platform/',
  },
  {
    index: '02',
    domain: 'Enterprise ML & Analytics',
    title: 'Multi-million-row modeling for business decisions',
    proofBadge: 'CIBC & Accenture (Fortune 500)',
    summary:
      'Turns fragmented enterprise warehouses into explainable models and production NLP pipelines trusted by business stakeholders.',
    evidence: [
      'Joined 14 million CIBC client records with Environics, Manifold, and Netezza payments data across 10+ CIW tables into 250+ features and SHAP-explainable models guiding credit-product acquisition and retention strategy.',
      'Improved sensitive data detection accuracy by 60% at Accenture by integrating spaCy and BERT NLP models with custom regex and exact-match rules in a Fortune 500 data governance platform.',
    ],
    linkLabel: 'View experience timeline',
    linkHref: '/resume/#experience-heading',
  },
  {
    index: '03',
    domain: 'Cloud & Backend Engineering',
    title: 'Cost-efficient data pipelines and production systems',
    proofBadge: '$3,000/mo AWS Spend Saved',
    summary:
      'Builds maintainable Python backends, automated cloud integrations, and lean infrastructure tuned for operating cost.',
    evidence: [
      'Saved an estimated $3,000 in monthly AWS cloud expenses at Accenture by reorganizing software architecture and selecting optimal EC2 compute and S3 storage solutions.',
      'Automated enterprise reporting across 10+ client data sources by building connectors for AWS Redshift, DynamoDB, Azure CosmosDB, Hadoop, SAS, and Snowflake alongside FastAPI, Docker, and CI/CD workflows.',
    ],
    linkLabel: 'Inspect technical skills',
    linkHref: '/resume/#skills-heading',
  },
  {
    index: '04',
    domain: 'Delivery & Stakeholder Bridge',
    title: 'Cross-functional leadership and business translation',
    proofBadge: '+50% Velocity · UBC Sauder MBAN',
    summary:
      'Connects engineering execution with business priorities, translating model behavior and technical tradeoffs for partner teams.',
    evidence: [
      'Elevated team velocity by 50% as Scrum master for an 8-person software engineering and data science team at Accenture, and coordinated cross-functional Agile delivery across India and Costa Rica teams.',
      'Combines a UBC Sauder Master of Business Analytics (3.8 GPA) with a B.Tech in Engineering to bridge business strategy and production software.',
    ],
    linkLabel: 'Full background & education',
    linkHref: '/resume/#education-heading',
  },
];

export const HOME_CTA = {
  eyebrow: 'Next role',
  title: 'Open to AI Engineering, Applied ML, Data Science, and Analytics roles in Canada.',
  description:
    'Based in Toronto and ready to contribute on teams shipping LLM systems, production ML pipelines, or decision analytics.',
} as const;
