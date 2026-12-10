export interface HrMonthlyTurnover {
  label: string;
  year: number;
  month: number;
  meanVoluntaryTurnover: number;
}

export interface HrCohort {
  id: string;
  label: string;
  count: number;
  rule: string;
  detail: string;
}

export interface Word2VecNeighbor {
  term: string;
  cosineSimilarity: number;
}

export interface Crisis2008Drop {
  firm: string;
  price2007: number;
  price2008: number;
  pctChange: number;
}

export interface SocialBuzzCategory {
  rank: number;
  category: string;
  popularityScore: number;
  reactionCount: number;
  positive: number;
  negative: number;
  neutral: number;
  negToPosRatio: number;
}

export interface SocialBuzzCreator {
  rank: number;
  name: string;
  monetary: number;
  frequency: number;
  recencyDays: number;
  rfmCode: string;
}

export const HR_VERIFIED = {
  counts: {
    uniqueStores: 591,
    storeMonthObservations: 13002,
    months: 22,
    employeeRecords: 8798,
    applicantRecords: 54,
  },
  turnoverEbitdaPearsonR: 0.0158,
  monthlyTurnover: [
    { label: '2018-01', year: 2018, month: 1, meanVoluntaryTurnover: 4.3449 },
    { label: '2018-02', year: 2018, month: 2, meanVoluntaryTurnover: 4.3257 },
    { label: '2018-03', year: 2018, month: 3, meanVoluntaryTurnover: 4.6423 },
    { label: '2018-04', year: 2018, month: 4, meanVoluntaryTurnover: 4.6775 },
    { label: '2018-05', year: 2018, month: 5, meanVoluntaryTurnover: 5.4931 },
    { label: '2018-06', year: 2018, month: 6, meanVoluntaryTurnover: 5.1999 },
    { label: '2018-07', year: 2018, month: 7, meanVoluntaryTurnover: 5.1436 },
    { label: '2018-08', year: 2018, month: 8, meanVoluntaryTurnover: 7.0711 },
    { label: '2018-09', year: 2018, month: 9, meanVoluntaryTurnover: 5.3368 },
    { label: '2018-10', year: 2018, month: 10, meanVoluntaryTurnover: 4.8743 },
    { label: '2018-11', year: 2018, month: 11, meanVoluntaryTurnover: 4.9577 },
    { label: '2018-12', year: 2018, month: 12, meanVoluntaryTurnover: 5.3323 },
    { label: '2019-01', year: 2019, month: 1, meanVoluntaryTurnover: 4.7361 },
    { label: '2019-02', year: 2019, month: 2, meanVoluntaryTurnover: 4.4733 },
    { label: '2019-03', year: 2019, month: 3, meanVoluntaryTurnover: 5.0483 },
    { label: '2019-04', year: 2019, month: 4, meanVoluntaryTurnover: 5.3074 },
    { label: '2019-05', year: 2019, month: 5, meanVoluntaryTurnover: 5.9938 },
    { label: '2019-06', year: 2019, month: 6, meanVoluntaryTurnover: 5.8083 },
    { label: '2019-07', year: 2019, month: 7, meanVoluntaryTurnover: 5.6782 },
    { label: '2019-08', year: 2019, month: 8, meanVoluntaryTurnover: 7.4706 },
    { label: '2019-09', year: 2019, month: 9, meanVoluntaryTurnover: 5.4016 },
    { label: '2019-10', year: 2019, month: 10, meanVoluntaryTurnover: 4.6274 },
  ] as readonly HrMonthlyTurnover[],
  cohorts: [
    {
      id: 'average',
      label: 'Average',
      count: 1838,
      rule: '2 < turnover < 4 and 1 < overall_rating < 3',
      detail: '1,838 employees with turnover tier 3 and mid-band overall ratings.',
    },
    {
      id: 'worst',
      label: 'Worst',
      count: 517,
      rule: 'turnover >= 4 and overall_rating <= 1',
      detail: '350 in turnover tier 4 and 167 in turnover tier 5 with low overall ratings.',
    },
    {
      id: 'best',
      label: 'Best',
      count: 241,
      rule: 'turnover == 1 and overall_rating == 3',
      detail: '241 top-rated associates who departed at turnover tier 1.',
    },
    {
      id: 'retained_best',
      label: 'Retained Best',
      count: 155,
      rule: 'turnover > 3 and overall_rating == 3',
      detail: '115 in turnover tier 4 and 40 in turnover tier 5 with top overall ratings.',
    },
  ] as readonly HrCohort[],
} as const;

export type Sec10kSeedTerm = 'merchandise' | 'marijuana' | 'customer';

export const SEC10K_VERIFIED = {
  scope: {
    sicGroupsInPublicFirms: 68,
    uniqueFirmsSic59: 387,
    panelYears: 27,
    panelSpan: '1994-2020',
    overlapping2020Firms: 7,
    firmsFull27Years: 7,
  },
  word2vec: {
    merchandise: [
      { term: 'inseason', cosineSimilarity: 0.892034 },
      { term: 'assortment', cosineSimilarity: 0.873849 },
      { term: 'assortments', cosineSimilarity: 0.868821 },
      { term: 'retailer', cosineSimilarity: 0.850886 },
      { term: 'stores', cosineSimilarity: 0.843773 },
      { term: 'instock', cosineSimilarity: 0.833184 },
      { term: 'instore', cosineSimilarity: 0.822969 },
      { term: 'retail', cosineSimilarity: 0.822286 },
    ],
    marijuana: [
      { term: 'cannabis', cosineSimilarity: 0.956154 },
      { term: 'medicaluse', cosineSimilarity: 0.88914 },
      { term: 'adultuse', cosineSimilarity: 0.884036 },
      { term: 'hemp', cosineSimilarity: 0.8571 },
      { term: 'cultivation', cosineSimilarity: 0.831085 },
      { term: 'decriminalization', cosineSimilarity: 0.828608 },
      { term: 'legalizing', cosineSimilarity: 0.825664 },
      { term: 'legalized', cosineSimilarity: 0.819864 },
    ],
    customer: [
      { term: 'client', cosineSimilarity: 0.943739 },
      { term: 'endcustomer', cosineSimilarity: 0.888902 },
      { term: 'enduser', cosineSimilarity: 0.88062 },
      { term: 'customers', cosineSimilarity: 0.875816 },
      { term: 'biller', cosineSimilarity: 0.841215 },
      { term: 'clients', cosineSimilarity: 0.837083 },
      { term: 'postsale', cosineSimilarity: 0.836645 },
      { term: 'vendor', cosineSimilarity: 0.831408 },
    ],
  } as Record<Sec10kSeedTerm, readonly Word2VecNeighbor[]>,
  crisis2008Drops: [
    { firm: 'FINLAY ENTERPRISES INC', price2007: 2.04, price2008: 0.04, pctChange: -98.04 },
    { firm: 'BORDERS GROUP INC', price2007: 10.65, price2008: 0.4, pctChange: -96.24 },
    { firm: 'XPONENTIAL INC', price2007: 0.82, price2008: 0.04, pctChange: -95.12 },
    { firm: 'IMEDIA BRANDS INC', price2007: 6.29, price2008: 0.33, pctChange: -94.75 },
    { firm: 'SPORT CHALET INC', price2007: 7.25, price2008: 0.43, pctChange: -94.07 },
  ] as readonly Crisis2008Drop[],
} as const;

export const SOCIALBUZZ_VERIFIED = {
  scope: {
    joinedTables: 6,
    rawReactions: 25553,
    cleanedReactions: 24573,
    categories: 16,
    contentItems: 1000,
    reactionTypes: 16,
    syntheticUsers: 500,
    rfmScoredUsers: 400,
    rfm333Count: 21,
    datasetOrigin: 'Synthetic Accenture Forage Social Buzz dataset',
  },
  overallSentiment: {
    positive: 13807,
    positivePct: 56.19,
    negative: 7695,
    negativePct: 31.31,
    neutral: 3071,
    neutralPct: 12.5,
    negToPosRatio: 0.5573,
  },
  top10Categories: [
    {
      rank: 1,
      category: 'animals',
      popularityScore: 74965,
      reactionCount: 1897,
      positive: 1050,
      negative: 618,
      neutral: 229,
      negToPosRatio: 0.5886,
    },
    {
      rank: 2,
      category: 'science',
      popularityScore: 71168,
      reactionCount: 1796,
      positive: 1015,
      negative: 547,
      neutral: 234,
      negToPosRatio: 0.5389,
    },
    {
      rank: 3,
      category: 'healthy eating',
      popularityScore: 69339,
      reactionCount: 1717,
      positive: 985,
      negative: 520,
      neutral: 212,
      negToPosRatio: 0.5279,
    },
    {
      rank: 4,
      category: 'technology',
      popularityScore: 68738,
      reactionCount: 1698,
      positive: 974,
      negative: 510,
      neutral: 214,
      negToPosRatio: 0.5236,
    },
    {
      rank: 5,
      category: 'food',
      popularityScore: 66676,
      reactionCount: 1699,
      positive: 943,
      negative: 544,
      neutral: 212,
      negToPosRatio: 0.5769,
    },
    {
      rank: 6,
      category: 'culture',
      popularityScore: 66579,
      reactionCount: 1676,
      positive: 943,
      negative: 523,
      neutral: 210,
      negToPosRatio: 0.5546,
    },
    {
      rank: 7,
      category: 'travel',
      popularityScore: 64880,
      reactionCount: 1647,
      positive: 918,
      negative: 533,
      neutral: 196,
      negToPosRatio: 0.5806,
    },
    {
      rank: 8,
      category: 'cooking',
      popularityScore: 64756,
      reactionCount: 1664,
      positive: 932,
      negative: 550,
      neutral: 182,
      negToPosRatio: 0.5901,
    },
    {
      rank: 9,
      category: 'soccer',
      popularityScore: 57783,
      reactionCount: 1457,
      positive: 817,
      negative: 440,
      neutral: 200,
      negToPosRatio: 0.5386,
    },
    {
      rank: 10,
      category: 'education',
      popularityScore: 57436,
      reactionCount: 1433,
      positive: 815,
      negative: 430,
      neutral: 188,
      negToPosRatio: 0.5276,
    },
  ] as readonly SocialBuzzCategory[],
  top8Rfm333Creators: [
    {
      rank: 1,
      name: 'Lisa Kreiter',
      monetary: 6198,
      frequency: 160,
      recencyDays: 0,
      rfmCode: '333',
    },
    {
      rank: 2,
      name: 'Elvin Gehrke',
      monetary: 6162,
      frequency: 150,
      recencyDays: 0,
      rfmCode: '333',
    },
    { rank: 3, name: 'Lee Horn', monetary: 6030, frequency: 152, recencyDays: 2, rfmCode: '333' },
    {
      rank: 4,
      name: 'Erin Carroll',
      monetary: 5663,
      frequency: 145,
      recencyDays: 0,
      rfmCode: '333',
    },
    {
      rank: 5,
      name: 'Jamie Thomas',
      monetary: 5301,
      frequency: 136,
      recencyDays: 2,
      rfmCode: '333',
    },
    {
      rank: 6,
      name: 'Richard Uhlig',
      monetary: 5254,
      frequency: 123,
      recencyDays: 1,
      rfmCode: '333',
    },
    {
      rank: 7,
      name: 'Charles Tanimoto',
      monetary: 5138,
      frequency: 135,
      recencyDays: 2,
      rfmCode: '333',
    },
    {
      rank: 8,
      name: 'Timothy Call',
      monetary: 5097,
      frequency: 120,
      recencyDays: 1,
      rfmCode: '333',
    },
  ] as readonly SocialBuzzCreator[],
} as const;
