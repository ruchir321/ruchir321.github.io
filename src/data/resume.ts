export interface ResumeProfile {
  network: string;
  username: string;
  url: string;
}

export interface WorkEntry {
  organization: string;
  position: string;
  location: string;
  url?: string;
  startDate: string;
  endDate: string;
  summary: string;
  highlights: string[];
}

export interface EducationEntry {
  institution: string;
  location: string;
  url?: string;
  degree: string;
  area: string;
  gpa?: string;
  startDate: string;
  endDate: string;
  courses: string[];
}

export interface SkillGroup {
  name: string;
  keywords: string[];
}

export interface ResumeProject {
  name: string;
  summary: string;
  highlights: string[];
  startDate: string;
  endDate: string;
  url?: string;
}

export interface ResumeData {
  basics: {
    name: string;
    label: string;
    email: string;
    url: string;
    location: string;
    summary: string;
    profiles: ResumeProfile[];
  };
  work: WorkEntry[];
  education: EducationEntry[];
  skills: SkillGroup[];
  languages: Array<{ language: string; fluency: string }>;
  projects: ResumeProject[];
}

export const RESUME: ResumeData = {
  basics: {
    name: 'Ruchir Attri',
    label: 'AI, ML & Data Systems Engineer',
    email: 'ruchir.attri99@gmail.com',
    url: 'https://ruchir321.github.io',
    location: 'Toronto, ON',
    summary:
      'AI and Machine Learning Engineer with 3+ years of hands-on delivery across Accenture, CIBC, and shipped LLM systems, spanning agentic workflows, RAG pipelines, explainable ML, cloud data engineering, and decision analytics.',
    profiles: [
      {
        network: 'LinkedIn',
        username: 'ruchirattri',
        url: 'https://www.linkedin.com/in/ruchirattri/',
      },
      {
        network: 'GitHub',
        username: 'ruchir321',
        url: 'https://github.com/ruchir321',
      },
    ],
  },
  work: [
    {
      organization: 'Canadian Imperial Bank of Commerce',
      position: 'Data Scientist',
      location: 'Toronto, ON',
      url: 'https://www.cibc.com',
      startDate: '2024-09',
      endDate: '2024-12',
      summary:
        'Modeled customer behavior across 14M+ client records and delivered SHAP-explainable classifiers guiding marketing acquisition and retention strategy for credit products.',
      highlights: [
        'Engineered 250+ features by joining 14M+ client records with Netezza payments and marketing signals across 10+ tables using SQL and Python.',
        'Developed explainable decision tree, random forest, and gradient boosted classifiers in scikit-learn and SAS Enterprise Miner with SHAP explainability to guide credit-product acquisition and retention strategy.',
      ],
    },
    {
      organization: 'Accenture',
      position: 'Machine Learning Engineer',
      location: 'Bengaluru, India',
      url: 'https://www.accenture.com',
      startDate: '2021-07',
      endDate: '2023-07',
      summary:
        'Built PII detection NLP pipelines, cloud data connectors, and classification ensembles for a Fortune 500 data governance SaaS product.',
      highlights: [
        'Built 10+ automated connectors across Snowflake, AWS Redshift, Azure CosmosDB, SharePoint, and Jira while reducing AWS EC2/S3 spend by $3,000/month.',
        'Served as Scrum Master for an 8-person team across India and Costa Rica, lifting sprint velocity by 50%.',
        'Architected a PII detection pipeline combining spaCy, BERT, and rule-based matchers in Python, raising compliance detection accuracy by 60%.',
        'Optimized XGBoost classification by aggregating calibrated confidence scores across multiple models.',
      ],
    },
  ],
  education: [
    {
      institution: 'UBC Sauder School of Business',
      location: 'Vancouver, BC',
      url: 'https://www.sauder.ubc.ca',
      degree: 'Master of Business Analytics',
      area: 'Business Analytics',
      gpa: '3.8 / 4.0',
      startDate: '2023-08',
      endDate: '2024-09',
      courses: [
        'Machine Learning',
        'Experimentation and Causal Inference',
        'Optimization Techniques',
        'Database Management Systems',
        'Data Visualization',
        'Statistical Analysis',
      ],
    },
    {
      institution: 'KJ Somaiya College of Engineering, University of Mumbai',
      location: 'Mumbai, India',
      url: 'https://kjsce.somaiya.edu/en/',
      degree: 'Bachelor of Technology',
      area: 'Electronics & Communication Engineering',
      gpa: '8.5 / 10',
      startDate: '2017-07',
      endDate: '2021-07',
      courses: [
        'Neural Networks and Fuzzy Logic',
        'Image Processing',
        'Data Structures and Analysis of Algorithms',
      ],
    },
  ],
  skills: [
    {
      name: 'AI & Agentic Systems',
      keywords: [
        'Agentic Workflows',
        'RAG',
        'LLM Evals (LangSmith, Langfuse)',
        'LLMs',
        'FastMCP',
        'LangChain',
      ],
    },
    {
      name: 'ML & NLP',
      keywords: [
        'Machine Learning',
        'Explainable AI (SHAP)',
        'PyTorch',
        'Scikit-learn',
        'spaCy',
        'BERT',
      ],
    },
    {
      name: 'Languages & Backend',
      keywords: ['Python (FastAPI, Pydantic)', 'SQL', 'NoSQL', 'Java', 'Pandas', 'NumPy'],
    },
    {
      name: 'Cloud & Production',
      keywords: [
        'CI/CD',
        'Docker',
        'AWS (EC2, S3, Redshift)',
        'Azure (Blob Storage, VM, CosmosDB)',
        'Databricks',
        'PostgreSQL (pgvector)',
        'Redis',
      ],
    },
  ],
  languages: [
    {
      language: 'English',
      fluency: 'Fluent',
    },
  ],
  projects: [
    {
      name: 'LinkedIn Leads (Agentic Job-Search Platform)',
      summary:
        'Self-hosted multi-agent LLM orchestration system with queue-driven human review, offline evaluations, and read-only MCP access.',
      highlights: [
        'Built fixed-role LLM agents (relevance judge, employer scout, resume curator) with deterministic orchestration and human review gates.',
        'Added offline LLM evaluations, Prometheus/Grafana/Langfuse observability, and a read-only MCP server.',
      ],
      startDate: '2026-06',
      endDate: 'Present',
    },
    {
      name: 'CKAN MCP Server',
      summary:
        'Model Context Protocol server bridging LLMs with public CKAN open data portals; Toronto Open Data Awards honorable mention for Innovation.',
      highlights: [
        'Architected a read-only Python FastMCP 3.x server with 8 default tools (16 total with opt-in flag), SSRF-safe document crawling, built-in BM25 search, and 78 offline tests.',
        'Earned an honorable mention for Innovation at the Toronto Open Data Awards.',
      ],
      startDate: '2026-01',
      endDate: '2026-01',
      url: 'https://github.com/ruchir321/ckan-mcp-server',
    },
    {
      name: 'WikiHow RAG Application',
      summary:
        'Retrieval Augmented Generation system built with pgvector, LangChain, Gemma 3, Redis caching, and LangSmith evaluations.',
      highlights: [
        'Indexed structured and unstructured documentation in pgvector with Redis caching to lower retrieval latency.',
        'Evaluated retrieval and generation quality systematically using LangSmith.',
      ],
      startDate: '2025-10',
      endDate: '2025-10',
    },
    {
      name: 'GPT From Scratch',
      summary: 'Decoder-only transformer implemented from first principles in PyTorch.',
      highlights: [
        'Implemented multi-head causal self-attention, positional embeddings, and training loops in PyTorch.',
      ],
      startDate: '2025-09',
      endDate: '2025-09',
    },
  ],
};
