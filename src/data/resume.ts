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
  /** Whether to include this project in the 2-page PDF edition (defaults to true). */
  includeInPdf?: boolean;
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
      'AI and ML engineer with 2+ years of industry ML and data science experience at Accenture and CIBC, alongside independent LLM and agentic systems. Builds agentic workflows, RAG pipelines, and Model Context Protocol (MCP) tool servers with automated evaluations, observability, and human review. Shipped spaCy and BERT NLP models for Fortune 500 clients and modeled 14 million CIBC client records with SHAP.',
    profiles: [
      {
        network: 'GitHub',
        username: 'ruchir321',
        url: 'https://github.com/ruchir321',
      },
      {
        network: 'LinkedIn',
        username: 'ruchirattri',
        url: 'https://www.linkedin.com/in/ruchirattri/',
      },
    ],
  },
  work: [
    {
      organization: 'CIBC',
      position: 'Data Scientist',
      location: 'Toronto, ON',
      url: 'https://www.cibc.com',
      startDate: '2024-09',
      endDate: '2024-12',
      summary:
        'Modeled customer behavior across 14 million CIBC client records and built SHAP-explainable classifiers to guide credit product acquisition and retention strategy.',
      highlights: [
        'Modeled customer behavior in SAS Enterprise Miner and Python and recommended high-signal predictive attributes to marketing to guide credit product acquisition and retention strategy.',
        'Synthesized a 250+ feature training dataset from Environics, Manifold, Netezza payments, and 14 million CIBC client records in SAS SQL via joins across 10+ Customer Information Warehouse (CIW) tables.',
        'Applied SHAP analysis to scikit-learn decision tree, random forest, and gradient boosted classifiers to clarify decision variables and client segment drivers for marketing stakeholders.',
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
        'Built production NLP sensitive-data detection pipelines, enterprise cloud data connectors, and cost-optimized AWS architecture for a Fortune 500 data governance platform.',
      highlights: [
        'Improved sensitive data detection accuracy by 60% by integrating spaCy and BERT NLP models with custom regex and exact-match rules in a data governance platform for Fortune 500 clients.',
        'Automated enterprise reporting across 10+ client data sources by building connectors for platforms including AWS Redshift, DynamoDB, Azure CosmosDB, Hadoop, SAS, and Snowflake.',
        'Saved an estimated $3,000 in monthly AWS cloud expenses by reorganizing software architecture and selecting optimal EC2 compute resources and S3 data storage solutions.',
        'Elevated team velocity by 50% through streamlined team goals and accurate time estimates as Scrum master for a product team of 8 software engineers and data scientists.',
        'Maintained cross-functional product delivery across India and Costa Rica teams by raising critical JIRA tickets and tracking weekly deliverables in Agile sprints to support release alignment.',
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
        'Business Applications of Machine Learning',
        'Emerging Technologies in Business',
        'Business Analytics Programming',
        'Data Management for Business Analytics',
        'Data Visualization',
        'Forecasting and Time Series Prediction',
      ],
    },
    {
      institution: 'University of Mumbai',
      location: 'Mumbai, India',
      degree: 'BTech. in Electronics & Telecommunication Engineering',
      area: 'Electronics & Telecommunication Engineering',
      gpa: '8.45 / 10',
      startDate: '2017-07',
      endDate: '2021-07',
      courses: [
        'Big Data Analytics',
        'Neural Networks and Fuzzy Logic',
        'Data Structures and Analysis of Algorithms',
        'Engineering Mathematics',
      ],
    },
  ],
  skills: [
    {
      name: 'AI & Agentic Systems',
      keywords: [
        'Agentic Workflows',
        'RAG',
        'LLM Evals (LangSmith)',
        'LLMs',
        'LangChain',
        'FastMCP',
        'Hugging Face',
        'Ollama',
      ],
    },
    {
      name: 'ML & NLP',
      keywords: [
        'Machine Learning',
        'Natural Language Processing (NLP)',
        'PyTorch',
        'Scikit-learn',
        'Explainable AI (SHAP)',
        'Statistical Modeling',
        'TensorFlow',
      ],
    },
    {
      name: 'Languages & Data',
      keywords: [
        'Python (FastAPI, Pydantic)',
        'SQL',
        'NoSQL',
        'Java',
        'Pandas',
        'NumPy',
        'Data Warehousing',
        'Tableau',
      ],
    },
    {
      name: 'Cloud & Production',
      keywords: [
        'AWS (EC2, S3, Redshift)',
        'Azure (Blob Storage, VM, CosmosDB)',
        'Docker',
        'CI/CD',
        'Git',
        'Databricks',
        'BigQuery',
        'Agile/Scrum Master',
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
      name: 'Agentic Job-Search & Resume Platform',
      summary:
        'Self-hosted multi-agent career platform (Architect & Sole Developer) with deterministic orchestration, provenance-grounded resume curation, offline LLM evaluations, and read-only MCP access.',
      highlights: [
        'Built an intake and screening pipeline across 40+ alert senders and 230+ employer boards (10 ATS providers), collecting 9,400+ postings and filtering 860+ target roles for review.',
        'Architected a self-hosted multi-agent platform across 18 Python packages in a strict 4-layer DAG that eliminated 19 circular dependencies and isolated credentials behind Unix domain sockets.',
        'Designed a role-separated multi-agent runtime (relevance judge, employer scout, resume curator) on a leased SQLite worker queue that pauses in Telegram for human review on uncertain decisions.',
        'Implemented offline and runtime LLM evaluation gates (schema checks, paired baselines, human labeling, 2,000+ scrubbed runs, 2-run release canaries, 48h guards) and Landlock-sandboxed PDF compilation.',
        'Built 3-provider LLM failover (Anthropic, Gemini, Claude CLI) with cooldowns, file-locked spend caps, Langfuse traces, and Prometheus/Grafana alerts.',
      ],
      startDate: '2026-06',
      endDate: 'Present',
    },
    {
      name: 'Toronto on Two Wheels',
      summary:
        'Interactive public cycling analytics web app and offline Python pipeline uniting 39,969 Toronto Police bicycle theft records, 17,137 municipal bike parking assets, live Bike Share feeds, and 2028 ridership forecasts.',
      highlights: [
        'Mapped 39,593 of 39,969 Toronto Police bicycle theft records and 17,128 of 17,137 bike parking assets across 25 wards in Python, forecasting 10.14M annual trips by 2028 via Holt smoothing.',
        'Shipped a zero-build ES6 web app (Leaflet.js, Chart.js) pairing live Bike Share GBFS feeds with a client-side Naive Bayes theft risk scorer across 17 police divisions.',
      ],
      startDate: '2026-06',
      endDate: '2026-06',
      url: 'https://github.com/ruchir321/world-bicycle-day',
    },
    {
      name: 'CKAN MCP Server',
      summary:
        'Python Model Context Protocol (MCP) server bridging LLMs with CKAN civic open-data portals; Toronto Open Data Awards Honorable Mention for Innovation.',
      highlights: [
        'Earned a Toronto Open Data Awards Honorable Mention for Innovation and demonstrated a live proof of concept to the City of Toronto Open Data Team for natural-language civic data access.',
        'Engineered a Python MCP server with 8 read-only default async FastMCP tools (16 total with opt-in), an SSRF-safe web/PDF crawler, pure-Python BM25 grounding, and 78 offline pytest tests.',
      ],
      startDate: '2026-01',
      endDate: '2026-01',
      url: 'https://github.com/ruchir321/ckan-mcp-server',
    },
    {
      name: 'Freight Flow Analytics Dashboard',
      summary:
        'Interactive Streamlit and Plotly analytics dashboard monitoring 7+ years of Canadian marine trade and port throughput data.',
      highlights: [
        'Built an interactive Streamlit web application to monitor 7+ years of Canadian marine trade data and identify seasonal trends and growth vectors.',
        'Synthesized logistics data with dynamic Plotly visualizations to track shifts in US vs. International trade volumes, port throughput, and TEU fluctuations.',
        'Cleaned 3,000+ trade records in Python (Pandas) and applied StatsModels time-series decomposition to report supply chain resilience and post-2020 recovery patterns.',
      ],
      startDate: '2025-10',
      endDate: '2025-10',
      url: 'https://github.com/ruchir321/freight-flow',
    },
    {
      name: 'WikiHow RAG Application',
      summary:
        'Retrieval-Augmented Generation (RAG) chatbot over wikiHow articles built with pgvector, LangChain, Gemma 3, Redis caching, and LangSmith evaluations.',
      highlights: [
        'Created a wikiHow chatbot by developing a Retrieval-Augmented Generation (RAG) application using pgvector, LangChain, and Gemma 3.',
        'Improved output quality and retrieval latency by integrating Redis for LLM memory and caching.',
        'Defined an evaluation framework in LangSmith that rated LLM output on recall and coherence to validate RAG answer quality.',
      ],
      startDate: '2025-10',
      endDate: '2025-10',
    },
    {
      name: 'Canada Renewable Energy Forecasts',
      summary:
        'Reproducible Python pipeline and SARIMAX(1,1,1) forecasting suite projecting 5-year Canadian renewable energy capacity and generation from 10 years of IRENA data.',
      highlights: [
        'Engineered a reproducible end-to-end data pipeline to ingest, clean, and standardize 10 years of IRENA renewable energy data for Canada (109.5 GW renewable capacity in 2024, +169.7% solar PV, -62.1% coal).',
        'Developed statsmodels SARIMAX(1,1,1) time-series models to project capacity and generation trends over a 5-year horizon through 2029.',
      ],
      startDate: '2025-10',
      endDate: '2025-10',
      url: '/projects/canada-renewable-energy/',
    },
    {
      name: 'GPT From Scratch',
      summary:
        '33.81M-parameter decoder-only causal Transformer (6L, 6H, 384d) implemented from scratch in PyTorch with a custom 30,000-token BPE tokenizer and published to Hugging Face (ruchir99/transformer-101).',
      highlights: [
        'Constructed a 33.81M-parameter decoder-only Transformer from scratch in PyTorch, wrapped as a Hugging Face PreTrainedModel, trained on streaming WikiHow, and published at ruchir99/transformer-101.',
      ],
      startDate: '2025-09',
      endDate: '2025-09',
      url: '/projects/gpt-from-scratch/',
    },
    {
      name: 'Google Hackathon',
      summary:
        'Looker Studio origin-destination map, BigQuery ML ARIMA_PLUS demand forecasting across 179,976 order items and 10 US distribution hubs, and ML.GENERATE_TEXT retention outreach.',
      highlights: [
        'Audited 179,976 eCommerce order items across 10 US distribution hubs and built a Looker Studio origin-destination dashboard tracking conversion funnel and hub utilization.',
        'Flagged excess inventory across top-selling brands using BigQuery ML ARIMA_PLUS 12-month demand forecasts and built locale-aware retention emails with ML.GENERATE_TEXT.',
      ],
      startDate: '2024-02',
      endDate: '2024-02',
      url: '/projects/google-hackathon-thelook/',
    },
    {
      name: 'Colorization of Black and White Images',
      summary:
        'MobileNetV2-based Pix2Pix GAN trained end-to-end in TensorFlow on 7,200 curated images in CIE LAB color space (26.87 dB PSNR, 0.0107 MSE); published in IRJET (Vol. 8, Issue 10).',
      highlights: [
        'Trained a MobileNetV2-based Pix2Pix GAN in CIE LAB color space with transfer learning on 7,200 curated landscape images in TensorFlow, achieving 0.0107 MSE and 26.87 dB PSNR at ~61 ms average inference time.',
        'Published peer-reviewed capstone paper in the International Research Journal of Engineering and Technology (IRJET), Vol. 8, Issue 10, Oct 2021.',
      ],
      startDate: '2020-08',
      endDate: '2021-05',
      url: 'https://www.irjet.net/archives/V8/i10/IRJET-V8I10231.pdf',
    },
  ],
};
