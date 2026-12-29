/**
 * Verified EP04 ("The 1987 Zombie Permit Tower") evidence receipt.
 * Transcribed directly from locked City of Toronto Open Data CKAN findings
 * (ep04_zombie_permits.json, pulled 2026-12-15T21:00:14Z) and live Instagram
 * analytics metadata (Reel DhYzpiUy_n0, published 2026-12-25).
 *
 * Privacy guardrail: private residential street addresses and GEO_IDs are
 * omitted; oldest active permits carry only permit metadata, ward, and 3-char FSA.
 */

export interface Ep04AgeCohort {
  cohort: string;
  shortLabel: string;
  activePermits: number;
  sharePct: number;
}

export interface Ep04WaitCohort {
  cohort: string;
  permitsIssued: number;
  medianDays: number;
  meanDays: number;
  p75Days: number;
  p90Days: number;
  focal?: boolean;
}

export interface Ep04DurationRow {
  group: string;
  count: number;
  medianDays: number;
  medianYears: number;
  p90Years: number;
}

export interface Ep04DedupRow {
  level: string;
  units: number;
  notes: string;
  focal?: boolean;
}

export interface Ep04OldestPermit {
  permitNum: string;
  appDate: string;
  issuedDate: string;
  ageYears: number;
  status: string;
  permitType: string;
  structure: string;
  wardLabel: string;
  fsa: string;
}

export interface Ep04StatusRow {
  status: string;
  count: number;
  sharePct: number;
}

export interface Ep04WardRow {
  rank: number;
  wardNumber: number;
  wardName: string;
  activePermits: number;
  pre2020Active: number;
  pre2020SharePct: number;
  medianAgeYears: number;
}

export const EP04 = {
  id: 'EP04',
  slug: 'ep04-1987-zombie-permits',
  title: 'The 1987 Zombie Permit Tower',
  pillar: 'Receipts',
  publishedDate: '2026-12-25',
  pullDate: '2026-12-15',
  generatedAtUtc: '2026-12-15T21:00:14Z',
  reelShortcode: 'DhYzpiUy_n0',
  instagramUrl: 'https://www.instagram.com/reel/DhYzpiUy_n0/',
  summary:
    'Out of 184,792 open Toronto building permits, 86,781 go back before 2020, including a 1987 semi-detached home addition in Don Valley East still sitting open 39.69 years later. Most of those old files (72.46%) sit at the inspection stage, raising a direct question for residents: how many open projects finished years ago without final City sign-off?',
  headlines: {
    totalRowsAnalyzed: 1_100_920,
    activeTotal: 184_792,
    clearedCombinedDedup: 916_128,
    clearedSince2017: 468_052,
    cleared2000To2016: 448_093,
    pre2020Count: 86_781,
    pre2020Pct: 46.96,
    pre2015Count: 48_293,
    pre2015Pct: 26.13,
    pre2010Count: 21_670,
    pre2010Pct: 11.73,
    pre2000Count: 1_192,
    pre2000Pct: 0.65,
    activeMedianAgeYears: 6.14,
    activeMedianAgeDays: 2_241.0,
    closedMedianYears: 1.53,
    closedMedianDays: 559.0,
    dormantClearedCount: 26_337,
    dormantMedianYears: 22.07,
    waitCombinedMedianDays: 28.0,
    waitCombinedP90Days: 164.0,
    waitActiveOnlyMedianDays: 32.0,
    waitActiveOnlyP90Days: 210.0,
    waitClearedOnlyMedianDays: 21.0,
    waitClearedOnlyP90Days: 111.0,
    waitCombinedCount: 73_505,
    unitsProjectDedup: 278_358,
    uniqueActiveProjects: 96_920,
    unitsRawSum: 282_356,
    unitsDuplicatesRemoved: 3_998,
    unitsPre2020: 155_065,
    unitsPre2020Pct: 55.71,
    oldestPermitNum: '87 251012 BLD',
    oldestAppDate: '1987-04-08',
    oldestIssuedDate: '1987-12-25',
    oldestAgeYears: 39.69,
    oldestWardLabel: 'Ward 16 (Don Valley East)',
    oldestFsa: 'M3A',
    oldestDescriptor: 'SFD - Semi-Detached - Addition(s)',
  },
  ageCohorts: [
    {
      cohort: 'Pre-2000 (1987-1999)',
      shortLabel: 'Pre-2000',
      activePermits: 1_192,
      sharePct: 0.65,
    },
    { cohort: '2000-2009', shortLabel: '2000-09', activePermits: 20_478, sharePct: 11.08 },
    { cohort: '2010-2014', shortLabel: '2010-14', activePermits: 26_623, sharePct: 14.41 },
    { cohort: '2015-2019', shortLabel: '2015-19', activePermits: 38_488, sharePct: 20.83 },
    { cohort: '2020-2024', shortLabel: '2020-24', activePermits: 51_161, sharePct: 27.69 },
    { cohort: '2025-2026', shortLabel: '2025-26', activePermits: 46_850, sharePct: 25.35 },
  ] satisfies Ep04AgeCohort[],
  wait2025To2026: [
    {
      cohort: 'Active-only (biased)',
      permitsIssued: 42_174,
      medianDays: 32.0,
      meanDays: 98.5,
      p75Days: 73.0,
      p90Days: 210.0,
    },
    {
      cohort: 'Cleared-only',
      permitsIssued: 31_331,
      medianDays: 21.0,
      meanDays: 61.5,
      p75Days: 46.0,
      p90Days: 111.0,
    },
    {
      cohort: 'Combined (Active + Cleared)',
      permitsIssued: 73_505,
      medianDays: 28.0,
      meanDays: 82.7,
      p75Days: 60.0,
      p90Days: 164.0,
      focal: true,
    },
  ] satisfies Ep04WaitCohort[],
  durationComparison: [
    {
      group: 'All currently active permits (age as of 2026-12-15)',
      count: 184_792,
      medianDays: 2_241.0,
      medianYears: 6.14,
      p90Years: 17.91,
    },
    {
      group: 'Cleared since 2017: Closed (application to completion)',
      count: 394_985,
      medianDays: 559.0,
      medianYears: 1.53,
      p90Years: 10.96,
    },
    {
      group: 'Cleared since 2017: Closed - Dormant (administrative cleanup)',
      count: 26_337,
      medianDays: 8_062.0,
      medianYears: 22.07,
      p90Years: 28.29,
    },
    {
      group: 'Cleared since 2017: Cancelled (application to completion)',
      count: 44_028,
      medianDays: 241.0,
      medianYears: 0.66,
      p90Years: 6.65,
    },
  ] satisfies Ep04DurationRow[],
  dwellingDedup: [
    {
      level: 'Raw row sum (naive, double-counted)',
      units: 282_356,
      notes: 'Sums repeated values across revisions and trade permits (PLB, HVA, DRN, BLD).',
    },
    {
      level: 'Deduplicated by PERMIT_NUM (max)',
      units: 280_572,
      notes: 'Collapses revision rows (REVISION_NUM).',
    },
    {
      level: 'Deduplicated by project stem (YY NNNNNN max)',
      units: 278_358,
      notes: 'Primary project-level metric across 96,920 projects (155,065 or 55.71% pre-2020).',
      focal: true,
    },
    {
      level: 'Conservative floor by normalized street address (max)',
      units: 243_843,
      notes: 'Collapses multi-phase towers sharing one street address.',
    },
    {
      level: 'Conservative floor by non-blank GEO_ID (max)',
      units: 235_760,
      notes: 'Excludes 5,390 blank-GEO_ID rows and collapses multi-tower blocks.',
    },
  ] satisfies Ep04DedupRow[],
  pre2020ByStatus: [
    { status: 'Inspection', count: 62_881, sharePct: 72.46 },
    { status: 'Permit Issued', count: 10_178, sharePct: 11.73 },
    { status: 'Revision Issued', count: 8_514, sharePct: 9.81 },
    { status: 'Revocation Pending', count: 2_013, sharePct: 2.32 },
    { status: 'Application On Hold', count: 990, sharePct: 1.14 },
    { status: 'Work Not Started', count: 572, sharePct: 0.66 },
  ] satisfies Ep04StatusRow[],
  oldest10Permits: [
    {
      permitNum: '87 251012 BLD',
      appDate: '1987-04-08',
      issuedDate: '1987-12-25',
      ageYears: 39.69,
      status: 'Inspection',
      permitType: 'Small Residential Projects',
      structure: 'SFD - Semi-Detached',
      wardLabel: 'Ward 16 (Don Valley East)',
      fsa: 'M3A',
    },
    {
      permitNum: '89 012287 BLD',
      appDate: '1989-01-10',
      issuedDate: '1989-01-10',
      ageYears: 37.93,
      status: 'Permit Issued',
      permitType: 'Small Residential Projects',
      structure: 'Unknown',
      wardLabel: 'Ward 4 (Parkdale-High Park)',
      fsa: 'M6R',
    },
    {
      permitNum: '89 017264 BLD',
      appDate: '1989-04-20',
      issuedDate: '1989-04-20',
      ageYears: 37.65,
      status: 'Inspection',
      permitType: 'Small Residential Projects',
      structure: 'Unknown',
      wardLabel: 'Ward 14 (Toronto-Danforth)',
      fsa: 'M4J',
    },
    {
      permitNum: '89 017265 PLB',
      appDate: '1989-04-20',
      issuedDate: '1989-04-20',
      ageYears: 37.65,
      status: 'Inspection',
      permitType: 'Plumbing(PS)',
      structure: 'Unknown',
      wardLabel: 'Ward 14 (Toronto-Danforth)',
      fsa: 'M4J',
    },
    {
      permitNum: '89 251005 BLD',
      appDate: '1989-06-15',
      issuedDate: '1989-12-25',
      ageYears: 37.5,
      status: 'Inspection',
      permitType: 'Small Residential Projects',
      structure: 'SFD - Detached',
      wardLabel: 'Ward 8 (Eglinton-Lawrence)',
      fsa: 'M5M',
    },
    {
      permitNum: '89 251018 HVA',
      appDate: '1989-07-04',
      issuedDate: '1989-07-25',
      ageYears: 37.45,
      status: 'Inspection',
      permitType: 'Mechanical(MS)',
      structure: 'SFD - Detached',
      wardLabel: 'Ward 18 (Willowdale)',
      fsa: 'M2N',
    },
    {
      permitNum: '89 251021 PLB',
      appDate: '1989-10-06',
      issuedDate: '1989-10-06',
      ageYears: 37.19,
      status: 'Inspection',
      permitType: 'Plumbing(PS)',
      structure: 'SFD - Detached',
      wardLabel: 'Ward 18 (Willowdale)',
      fsa: 'M2N',
    },
    {
      permitNum: '89 026985 BLD',
      appDate: '1989-10-26',
      issuedDate: '1990-07-05',
      ageYears: 37.14,
      status: 'Inspection',
      permitType: 'Building Additions/Alterations',
      structure: 'Unknown',
      wardLabel: 'Ward 5 (York South-Weston)',
      fsa: 'M6N',
    },
    {
      permitNum: '89 027575 BLD',
      appDate: '1989-11-07',
      issuedDate: '1990-05-01',
      ageYears: 37.1,
      status: 'Inspection',
      permitType: 'Building Additions/Alterations',
      structure: 'Unknown',
      wardLabel: 'Ward 14 (Toronto-Danforth)',
      fsa: 'M4M',
    },
    {
      permitNum: '90 012527 PLB',
      appDate: '1990-01-16',
      issuedDate: '1990-01-17',
      ageYears: 36.91,
      status: 'Inspection',
      permitType: 'Plumbing(PS)',
      structure: 'Unknown',
      wardLabel: 'Ward 14 (Toronto-Danforth)',
      fsa: 'M4K',
    },
  ] satisfies Ep04OldestPermit[],
  top10Wards: [
    {
      rank: 1,
      wardNumber: 11,
      wardName: 'University-Rosedale',
      activePermits: 15_060,
      pre2020Active: 7_089,
      pre2020SharePct: 47.07,
      medianAgeYears: 6.18,
    },
    {
      rank: 2,
      wardNumber: 3,
      wardName: 'Etobicoke-Lakeshore',
      activePermits: 12_604,
      pre2020Active: 6_187,
      pre2020SharePct: 49.09,
      medianAgeYears: 6.63,
    },
    {
      rank: 3,
      wardNumber: 10,
      wardName: 'Spadina-Fort York',
      activePermits: 12_257,
      pre2020Active: 5_910,
      pre2020SharePct: 48.22,
      medianAgeYears: 6.5,
    },
    {
      rank: 4,
      wardNumber: 14,
      wardName: 'Toronto-Danforth',
      activePermits: 11_970,
      pre2020Active: 6_092,
      pre2020SharePct: 50.89,
      medianAgeYears: 7.18,
    },
    {
      rank: 5,
      wardNumber: 4,
      wardName: 'Parkdale-High Park',
      activePermits: 11_165,
      pre2020Active: 5_669,
      pre2020SharePct: 50.77,
      medianAgeYears: 7.14,
    },
    {
      rank: 6,
      wardNumber: 8,
      wardName: 'Eglinton-Lawrence',
      activePermits: 10_636,
      pre2020Active: 5_538,
      pre2020SharePct: 52.07,
      medianAgeYears: 7.19,
    },
    {
      rank: 7,
      wardNumber: 19,
      wardName: 'Beaches-East York',
      activePermits: 9_397,
      pre2020Active: 4_734,
      pre2020SharePct: 50.38,
      medianAgeYears: 7.05,
    },
    {
      rank: 8,
      wardNumber: 9,
      wardName: 'Davenport',
      activePermits: 8_561,
      pre2020Active: 3_405,
      pre2020SharePct: 39.77,
      medianAgeYears: 4.72,
    },
    {
      rank: 9,
      wardNumber: 12,
      wardName: "Toronto-St. Paul's",
      activePermits: 8_538,
      pre2020Active: 3_868,
      pre2020SharePct: 45.3,
      medianAgeYears: 5.71,
    },
    {
      rank: 10,
      wardNumber: 13,
      wardName: 'Toronto Centre',
      activePermits: 7_595,
      pre2020Active: 3_564,
      pre2020SharePct: 46.93,
      medianAgeYears: 6.08,
    },
  ] satisfies Ep04WardRow[],
  integrityAudit: {
    clearedCrossFileDuplicatesRemoved: 17,
    futureDatedCompletedExcluded: 1,
    negativeWaitActiveExcluded: 9,
    negativeWaitClearedExcluded: 838,
    negativeCompletionClearedExcluded: 148,
    redactedCostRows: 80_511,
    nonNumericCostRows: 83_379,
    mappedWardRows: 184_459,
    legacyWardOver25Excluded: 293,
    blankUnparsedWardExcluded: 40,
  },
  caveats: [
    'An open permit means the City file has never been formally closed; physical construction may have ended years ago without a final inspection sign-off. Exactly 72.46% of pre-2020 active permits sit in Inspection status.',
    'Survivorship bias: measuring 2025-2026 issuance wait times from active permits alone gives a 32.0-day median (210.0-day p90), whereas combining active and cleared permits lowers the true median to 28.0 days (164.0-day p90).',
    'Residential unit deduplication: summing raw active permit rows yields 282,356 dwelling units created; project-stem deduplication yields 278,358 across 96,920 unique projects (55.71% from pre-2020 applications).',
    'Privacy guardrail: private residential street addresses are stripped from all public outputs. The 1987 oldest active permit is reported strictly by permit metadata, Ward 16 (Don Valley East), and 3-character postal FSA (M3A).',
    'Legacy pre-amalgamation dates: the 1987-12-25 issued date on permit 87 251012 BLD (and 1989-12-25 on permit 89 251005 BLD) likely reflects a legacy database migration placeholder; 293 active rows retain legacy WARD_GRID ward numbers above 25.',
  ],
} as const;
