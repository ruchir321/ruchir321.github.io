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
    label: 'Data Science, BI, Risk Analytics & Applied AI',
    email: 'ruchir.attri99@gmail.com',
    url: 'https://ruchir321.github.io',
    location: 'Toronto, ON',
    summary:
      'Data Scientist and Analytics Engineer focused on Business Intelligence (BI), Risk Analytics, and Applied AI. Brings 2+ years of industry work at Accenture (Jul 2021–Jul 2023) and CIBC (Sep–Dec 2024), plus a UBC Sauder Master of Business Analytics (3.8/4.0). Built a 250+ variable SAS and SQL dataset across 14M CIBC client records, explainable credit models, and a live Tableau dashboard. Automated reporting across 10+ sources at Accenture, raising sensitive-data detection recall 60% and saving ~$3K/mo on AWS.',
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
        'Modeled customer behavior across 14 million CIBC client records, built SHAP-explainable credit classifiers, and wired a live Tableau dashboard to monthly modeling tables for marketing and internal stakeholders.',
      highlights: [
        'Modeled customer behavior in SAS Enterprise Miner and Python (supporting SAS-to-Python workflow migration) and recommended high-signal predictive attributes to marketing to guide credit product acquisition and retention strategy.',
        'Synthesized a 250+ feature training dataset from Environics, Manifold, Netezza payments, and 14 million CIBC client records in SAS SQL via joins across 10+ Customer Information Warehouse (CIW) tables.',
        'Built a live Tableau dashboard wired directly to monthly aggregated modeling datasets, making credit acquisition and retention drivers continuously available to marketing and internal stakeholders.',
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
        'Built production NLP sensitive-data detection pipelines, enterprise cloud data connectors across 10+ sources, and cost-optimized AWS architecture for a Fortune 500 data governance platform.',
      highlights: [
        'Improved sensitive-data detection recall by 60% by integrating spaCy and BERT NLP models with custom regex and exact-match rules in a data governance platform for Fortune 500 clients.',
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
      name: 'Data Analytics, BI & SQL',
      keywords: [
        'SQL (SAS SQL, BigQuery, PostgreSQL)',
        'Python',
        'Pandas',
        'Tableau',
        'Looker Studio',
        'Data Warehousing',
        'NumPy',
        'Excel Modeling',
      ],
    },
    {
      name: 'Risk, Forecasting & ML',
      keywords: [
        'Scikit-learn',
        'Explainable AI (SHAP)',
        'Time-Series Forecasting',
        'Statistical Modeling',
        'Natural Language Processing (NLP)',
        'PyTorch',
        'TensorFlow',
      ],
    },
    {
      name: 'Applied AI & Governance',
      keywords: [
        'Agentic Workflows',
        'LLM Evals',
        'FastMCP',
        'Data Governance',
        'RAG',
        'LangChain',
        'Hugging Face',
        'Ollama',
      ],
    },
    {
      name: 'Cloud & Delivery',
      keywords: [
        'AWS (EC2, S3, Redshift)',
        'Azure (Blob Storage, VM, CosmosDB)',
        'Snowflake',
        'Databricks',
        'FastAPI & Pydantic',
        'CI/CD',
        'Git',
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
      name: 'Toronto Open Data AI Assistant (CKAN MCP)',
      summary:
        'Plain-English open-data query assistant built on FastMCP with read-only safeguards and source-cited answers; Toronto Open Data Awards 2025 Honorable Mention for Innovation.',
      highlights: [
        'Earned a Toronto Open Data Awards 2025 Honorable Mention for Innovation and demonstrated a live proof of concept to the City of Toronto Open Data Team for natural-language civic data access.',
        'Engineered 8 read-only default async FastMCP tools (16 total with opt-in), trimming raw portal metadata by 62–63% behind an SSRF-safe crawler and pure-Python BM25 document grounding.',
      ],
      startDate: '2025-11',
      endDate: '2026-01',
      url: 'https://github.com/ruchir321/ckan-mcp-server',
    },
    {
      name: 'Canadian Marine Freight Flow Analytics',
      summary:
        'Live interactive BI dashboard and monthly Statistics Canada WDS pipeline tracking 9+ years of Canadian marine trade (+13.95% YoY in 2026 YTD, CAD) and rail container volume across four major ports (4.73% 6-month MAPE).',
      highlights: [
        'Automated a zero-auth Statistics Canada WDS monthly pipeline via GitHub Actions unifying 118 months of customs marine trade ($331.6B vs. $291.0B YTD), 117 months of rail intermodal containers, and 93 archival 4-port container months.',
        'Applied statsmodels seasonal decomposition and damped Holt-Winters forecasting (4.73% 6-month MAPE) to separate recurring shipping cycles from port strike shocks (Jul 2023 BC strike: -74.03k residual).',
      ],
      startDate: '2025-10',
      endDate: 'Present',
      url: 'https://github.com/ruchir321/freight-flow',
    },
    {
      name: 'Canadian Retail Turnover & Store Performance',
      summary:
        'Store-level KPI scorecards and regression analysis across 591 Canadian retail stores (13,002 store-months) and 8,798 employee records benchmarked against public FY2019 Canadian Tire filings.',
      highlights: [
        'Found voluntary turnover peaks every August (7.07% in 2018, 7.47% in 2019) while correlating at r = 0.0158 with store EBITDA, supporting targeted seasonal retention over blanket wage hikes.',
        'Segmented 8,798 employee records via k-means clustering and cohort analysis, surfacing early exits among 241 top-rated associates vs. 155 retained.',
      ],
      startDate: '2024-01',
      endDate: '2024-01',
      url: '/projects/hr-analytics-canada-retail/',
    },
    {
      name: 'Auditable AI Workflow & Source-Cited Drafting System',
      summary:
        'Self-hosted Python AI engineering testbed (Architect & Sole Developer) screening 9,400+ job postings into 860+ target roles with deterministic orchestration, source-cited drafting rules, and offline evaluations.',
      highlights: [
        'Built an intake and screening pipeline across 40+ alert senders and 230+ employer boards (10 ATS providers), collecting 9,400+ job postings and filtering 860+ target roles for owner review.',
        'Architected a 4-layer DAG across 18 Python packages eliminating 19 circular dependencies and isolating credentials behind Unix domain sockets (SO_PEERCRED).',
        'Implemented offline and runtime evaluation gates (2,000+ scrubbed runs, 240s inline Telegram Q&A, bounded 5–10m attended browser handoffs, Landlock-sandboxed PDF builds) with local TranscriptLogger, RuntimeGauges, and 5-minute systemd alert-only monitors.',
      ],
      startDate: '2026-06',
      endDate: 'Present',
      url: '/projects/agentic-job-search-platform/',
    },
    {
      name: 'Toronto Bike Theft & Rack Gap Atlas',
      summary:
        'Interactive municipal map dashboard and offline Python pipeline uniting 39,969 recorded Toronto Police bicycle thefts, 17,137 city racks, live Bike Share feeds, and a 10.14M-trip 2028 ridership forecast.',
      highlights: [
        'Mapped 39,593 of 39,969 Toronto Police bicycle theft records and 17,128 of 17,137 bike parking assets across 25 wards in Python, forecasting 10.14M annual trips by 2028 via Holt smoothing.',
        'Shipped a zero-build ES6 web app (Leaflet.js, Chart.js) pairing live Bike Share GBFS feeds with a client-side Naive Bayes theft risk scorer across 17 police divisions.',
      ],
      startDate: '2026-06',
      endDate: '2026-06',
      url: 'https://github.com/ruchir321/world-bicycle-day',
    },
    {
      name: 'Low-Risk Equity Monitor (1930–2026)',
      summary:
        'Dual-track asset-pricing monitor pairing a frozen 1930–2023 CRSP replication (2,981,527 stock-months) with a live monthly AQR and Kenneth French U.S. and Canadian factor tracker.',
      highlights: [
        'Validated 96 years of U.S. Betting Against Beta factor spreads (+8.51%/yr pre-cost CAPM alpha, 0.70 Sharpe) alongside a monthly GitHub Actions out-of-sample tracker (+2.32%/yr U.S., +19.98%/yr Canada pre-cost across 34 months).',
      ],
      startDate: '2024-02',
      endDate: 'Present',
      url: '/projects/betting-against-beta/',
      includeInPdf: false,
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
