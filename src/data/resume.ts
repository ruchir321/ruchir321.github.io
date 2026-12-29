export interface ResumeProfile {
  network: string;
  username: string;
  url: string;
}

export interface CareerHighlight {
  lead: string;
  text: string;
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
  /** Whether to include this project in the 1-page PDF edition (defaults to true). */
  includeInPdf?: boolean;
}

export interface ResumeData {
  basics: {
    name: string;
    label: string;
    subtitle?: string;
    email: string;
    url: string;
    location: string;
    summary: string;
    profiles: ResumeProfile[];
  };
  careerHighlights?: CareerHighlight[];
  work: WorkEntry[];
  education: EducationEntry[];
  skills: SkillGroup[];
  languages: Array<{ language: string; fluency: string }>;
  projects: ResumeProject[];
}

export const RESUME: ResumeData = {
  basics: {
    name: 'Ruchir Attri',
    label: 'Data Scientist & AI Engineer',
    subtitle:
      'Data Scientist & AI Engineer | Python, SQL, Gradient-Boosted Trees, Hybrid Retrieval & Calibration',
    email: 'ruchir.attri99@gmail.com',
    url: 'https://tothedata.org',
    location: 'Toronto, ON',
    summary:
      'Data Scientist and AI Engineer in Toronto with 2+ years of enterprise ML experience at CIBC and Accenture plus a UBC Sauder Master of Business Analytics (3.8/4.0). Engineered 250+ features across 14 million CIBC client records in SQL and SAS with SHAP explainability and live Tableau dashboards, lifted Fortune 500 sensitive-data detection accuracy by 60% and cut AWS spend by ~$3,000/month at Accenture, and built calibrated tabular ML, hybrid RAG, and LLM evaluation systems.',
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
  careerHighlights: [
    {
      lead: 'Enterprise Credit ML',
      text: 'Engineered 250+ features across 14 million CIBC client records in SQL and SAS, using SHAP on tree models to inform a proposed acquisition and retention strategy.',
    },
    {
      lead: 'Tabular ML & Leakage Fixes',
      text: 'Cut flight-duration error to 5.29 min Mean Absolute Error (MAE) and take-off weight error by 49.5% across 369,013 flights using LightGBM, XGBoost, and CatBoost with zero-leakage CV.',
    },
    {
      lead: 'Fortune 500 Compliance ML',
      text: 'Improved sensitive-data detection accuracy by 60% over legacy rule-based scanners for Fortune 500 clients using spaCy and BERT Natural Language Processing (NLP).',
    },
  ],
  work: [
    {
      organization: 'CIBC',
      position: 'Data Scientist',
      location: 'Toronto, ON',
      url: 'https://www.cibc.com',
      startDate: '2024-09',
      endDate: '2024-12',
      summary:
        'Engineered 250+ SAS SQL features across 14 million CIBC client records, applied SHAP on scikit-learn tree models, migrated SAS workflows to Python on Databricks and Apache Spark, and delivered Tableau dashboards.',
      highlights: [
        'Credit Modeling: Informed a proposed credit acquisition and retention strategy handed to the data science team across 14 million records and 250+ SAS SQL features using SHAP on scikit-learn trees.',
        'Pipeline Modernization: Accelerated modeling by migrating legacy SAS to Python pipelines on Databricks and Apache Spark, delivering Tableau dashboards to the manager and internal data science team.',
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
        'Built spaCy and BERT NLP sensitive-data detection models for Fortune 500 data governance clients, automated ingestion across 10+ enterprise platforms, and reduced monthly AWS spend by an estimated $3,000.',
      highlights: [
        'Compliance Modeling: Improved sensitive-data detection accuracy by 60% over legacy rule-based scanners for Fortune 500 clients using spaCy and BERT NLP in an enterprise data governance platform.',
        'Cloud Pipelines: Reduced monthly AWS spend by an estimated $3,000 on EC2 and S3 while automating ingestion across 10+ platforms including Snowflake, Redshift, Azure Cosmos DB, Hadoop, and SAS in Java and Python.',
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
      name: 'Languages & Frameworks',
      keywords: [
        'Python',
        'SQL',
        'SAS',
        'scikit-learn',
        'spaCy',
        'BERT',
        'Java',
        'LightGBM',
        'XGBoost',
        'CatBoost',
        'PyTorch',
        'Hugging Face Transformers',
      ],
    },
    {
      name: 'Modeling, Statistics & Calibration',
      keywords: [
        'Gradient-Boosted Trees',
        'SHAP Explainability',
        'NLP',
        'Deep Learning',
        'Hybrid Retrieval-Augmented Generation (RAG)',
        'Cross-Encoder Reranking',
        'MCP',
        'LLM Evaluation',
        'Probability Calibration',
        'Conformalized Quantile Regression (CQR)',
      ],
    },
    {
      name: 'Data Platforms & Cloud',
      keywords: [
        'Enterprise SQL Warehouses',
        'Databricks',
        'Apache Spark',
        'Tableau',
        'Data Governance',
        'AWS',
        'Azure Cosmos DB',
        'Snowflake',
        'Hadoop',
        'SQLite',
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
      name: 'LLM Evaluation & Funnel Analytics',
      summary:
        'Benchmarked 7 quantized open-weight LLMs with temperature scaling across 767 held-out items and resolved cohort outcome bias across 696 documents in Python and SQL.',
      highlights: [
        'Local Model Benchmarking: Cut probability calibration error 40% to 68% and reached 97.7% classification exact match across 767 held-out items by benchmarking 7 quantized open-weight LLMs with temperature scaling on GPU.',
        "Cohort Analysis: Uncovered a 2.19x cohort outcome gap and resolved Simpson's paradox bias across 696 documents via stratified statistical analysis in Python and SQL, focusing effort on top-converting segments.",
      ],
      startDate: '2026-06',
      endDate: 'Present',
      url: '/projects/agentic-job-search-platform/',
      includeInPdf: true,
    },
    {
      name: 'Open Data Hybrid Search & MCP',
      summary:
        'Python MCP server with hybrid RAG and cross-encoder reranking for Toronto open data, earning the City of Toronto Open Data Awards Honourable Mention for Innovation.',
      highlights: [
        'Hybrid Search & Award: Lifted 10-task live-HTML Recall@5 from 80% to 100% via hybrid RAG and cross-encoder reranking in a Python MCP server earning the City of Toronto Open Data Awards Honourable Mention for Innovation.',
      ],
      startDate: '2026-01',
      endDate: 'Present',
      url: 'https://github.com/ruchir321/ckan-mcp-server',
      includeInPdf: true,
    },
    {
      name: 'Personal Finance ML Categorizer',
      summary:
        'Calibrated LinearSVC, TF-IDF, and dense-embedding transaction classifier with bipartite multi-hop transfer matching in Python and SQLite.',
      highlights: [
        'Auto-Categorization: Raised automated categorization at 98%+ precision from 61.7% to 83.2% across 865 out-of-time transactions with calibrated LinearSVC, TF-IDF, and dense embeddings in scikit-learn.',
        'Cold-Start & Transfer Matching: Delivered a 3.4x cold-start precision lift on 2,461 unseen-merchant rows and 100% blind accuracy across 117 multi-hop transfer pairs via bipartite matching in Python and SQLite.',
      ],
      startDate: '2026-10',
      endDate: '2026-12',
      includeInPdf: true,
    },
    {
      name: 'Flight ETA & Weight Prediction',
      summary:
        'Gradient-boosted tabular models (LightGBM, XGBoost, CatBoost) with zero-leakage expanding cross-validation and conformalized quantile regression across 369,013 flights.',
      highlights: [
        'Tabular Modeling: Cut flight-duration error to 5.29 min MAE and take-off weight error by 49.5% to 4,108.8 kg RMSE across 369,013 flights using LightGBM, XGBoost, and CatBoost over 5 expanding CV folds.',
        'Leakage & Interval Calibration: Halved wheels-up ETA error from 12.60 to 6.20 min by fixing target-encoding overfitting, and lifted 80% interval coverage from 48.1% to 78.4% on ETA and 24.6% to 74.1% on weight via CQR.',
      ],
      startDate: '2024-10',
      endDate: '2026-12',
      includeInPdf: true,
    },
    {
      name: 'PyTorch Transformer From Scratch',
      summary:
        '33.8M-parameter 6-layer causal Transformer pretrained from scratch in PyTorch with a 30,000-token BPE tokenizer and packaged for Hugging Face Transformers.',
      highlights: [
        'Transformer Pretraining: Pretrained a 33.8M-parameter 6-layer causal Transformer from scratch in PyTorch with a 30,000-token BPE tokenizer over 50,000 streaming GPU steps, packaged for Hugging Face Transformers.',
      ],
      startDate: '2025-01',
      endDate: '2025-07',
      url: '/projects/gpt-from-scratch/',
      includeInPdf: true,
    },
    {
      name: 'Toronto Transit Delay Audit',
      summary:
        'City of Toronto open-data audit across 189,335 delay records (103,880 operational delays), separating 65.9% zero-minute subway logs from 1.24M real bus delay minutes.',
      highlights: [
        'Audited 189,335 TTC delay records into 103,880 verified operational delays across bus, streetcar, and subway feeds, showing 65.9% of subway logs report zero delay minutes while buses absorb 1.24M real delay minutes.',
      ],
      startDate: '2025-01',
      endDate: '2026-10',
      url: '/projects/civic-heartbeat-ttc/',
      includeInPdf: false,
    },
    {
      name: 'Canadian Marine Freight Flow Analytics',
      summary:
        'Live interactive BI dashboard and monthly Statistics Canada WDS pipeline tracking customs marine trade (+13.95% YoY in 2026 YTD, CAD), rail intermodal containers (4.73% 6-month MAPE), and archival 4-port TEUs (4.82% 6-month MAPE).',
      highlights: [
        'Automated a zero-auth Statistics Canada WDS monthly pipeline via GitHub Actions unifying 118 months of customs marine trade ($331.6B vs. $291.0B YTD), 117 months of rail intermodal containers, and 93 archival 4-port container months.',
        'Applied statsmodels seasonal decomposition and damped Holt-Winters forecasting (4.73% 6-month MAPE on rail intermodal, 4.82% on archival 4-port TEUs) to separate recurring shipping cycles from port strike shocks (Jul 2023 BC strike: -74.03k residual).',
      ],
      startDate: '2025-10',
      endDate: 'Present',
      url: 'https://github.com/ruchir321/freight-flow',
      includeInPdf: false,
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
      includeInPdf: false,
    },
    {
      name: 'Toronto Bike Theft & Rack Gap Atlas',
      summary:
        'Interactive municipal map dashboard and offline Python pipeline uniting 39,969 recorded Toronto Police bicycle thefts, 17,137 city racks, live Bike Share feeds, and a 10.14M-trip 2028 ridership forecast.',
      highlights: [
        'Mapped 39,593 of 39,969 Toronto Police bicycle theft records and 17,128 of 17,137 bike parking assets across 25 wards in Python, forecasting 10.14M annual trips by 2028 via Holt smoothing.',
        'Shipped a zero-build ES6 web app (Leaflet.js, Chart.js) pairing live Bike Share GBFS feeds with a client-side Naive Bayes theft exposure scorer across 17 police divisions.',
      ],
      startDate: '2026-06',
      endDate: '2026-06',
      url: 'https://github.com/ruchir321/world-bicycle-day',
      includeInPdf: false,
    },
    {
      name: 'Low-Risk Equity Monitor (1930–2026)',
      summary:
        'Dual-track asset-pricing monitor pairing a frozen 1930–2023 CRSP replication (2,981,527 stock-months) with a live monthly AQR and Kenneth French U.S. and Canadian factor tracker.',
      highlights: [
        'Validated 96 years of U.S. Betting Against Beta factor spreads (+8.51%/yr before trading fees CAPM alpha, 0.70 Sharpe) alongside a monthly GitHub Actions out-of-sample tracker (+2.32%/yr U.S., +19.98%/yr Canada before trading fees across 34 months).',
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
      includeInPdf: false,
    },
    {
      name: 'Google Cloud Hackathon: eCommerce Operations & Forecasting',
      summary:
        'Looker Studio origin-destination map, BigQuery ML ARIMA_PLUS demand forecasting across 179,976 order items and 10 US distribution hubs, and ML.GENERATE_TEXT retention outreach.',
      highlights: [
        'Audited 179,976 eCommerce order items across 10 US distribution hubs and built a Looker Studio origin-destination dashboard tracking conversion funnel and hub utilization.',
        'Flagged excess inventory across top-selling brands using BigQuery ML ARIMA_PLUS 12-month demand forecasts and built locale-aware retention emails with ML.GENERATE_TEXT.',
      ],
      startDate: '2024-02',
      endDate: '2024-02',
      url: '/projects/google-hackathon-thelook/',
      includeInPdf: false,
    },
    {
      name: 'Colorizing Black & White Images',
      summary:
        'MobileNetV2-based Pix2Pix GAN trained end-to-end in TensorFlow on 7,200 curated images in CIE LAB color space (26.87 dB PSNR, 0.0107 MSE); published in IRJET (Vol. 8, Issue 10).',
      highlights: [
        'Trained a MobileNetV2-based Pix2Pix GAN in CIE LAB color space with transfer learning on 7,200 curated landscape images in TensorFlow, achieving 0.0107 MSE and 26.87 dB PSNR at ~61 ms average inference time.',
        'Published peer-reviewed capstone paper in the International Research Journal of Engineering and Technology (IRJET), Vol. 8, Issue 10, Oct 2021.',
      ],
      startDate: '2020-08',
      endDate: '2021-05',
      url: 'https://www.irjet.net/archives/V8/i10/IRJET-V8I10231.pdf',
      includeInPdf: false,
    },
  ],
};
