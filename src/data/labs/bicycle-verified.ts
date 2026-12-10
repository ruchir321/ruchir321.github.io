export interface PoliceDivisionRecord {
  code: string;
  corridor: string;
  label: string;
  thefts: number;
}

export interface PremisesRecord {
  name: string;
  thefts: number;
}

export interface WardGapRecord {
  wardNum: string;
  name: string;
  thefts: number;
  racks: number;
  theftsPerRack: number;
  gapScore: number;
}

export interface RidershipPoint {
  year: number;
  trips: number;
  kind: 'observed' | 'forecast';
  lowerCi?: number;
  upperCi?: number;
}

export interface BrandCountRecord {
  brand: string;
  count: number;
}

export const BICYCLE_META = {
  snapshotDate: '2026-06-03',
  totalThefts: 39969,
  mappedWardThefts: 39593,
  recoveredCount: 401,
  recoveryRatePct: 1.0,
  nsaDivisionCount: 128,
  namedDivisionTotal: 39841,
  totalParking: 17137,
  activeParking: 16830,
  mappedWardParking: 17128,
  unmappedParking: 9,
  unrecordedBrandCount: 16564,
} as const;

export const POLICE_DIVISIONS: readonly PoliceDivisionRecord[] = [
  {
    code: 'D52',
    corridor: 'Bay Street Corridor / University',
    label: 'D52: Bay Street Corridor / University',
    thefts: 7038,
  },
  {
    code: 'D14',
    corridor: 'Downtown West / Trinity Bellwoods',
    label: 'D14: Downtown West / Trinity Bellwoods',
    thefts: 6830,
  },
  {
    code: 'D51',
    corridor: 'Downtown East / Regent Park',
    label: 'D51: Downtown East / Regent Park',
    thefts: 6503,
  },
  {
    code: 'D55',
    corridor: 'The Beaches / Leslieville',
    label: 'D55: The Beaches / Leslieville',
    thefts: 3698,
  },
  {
    code: 'D53',
    corridor: 'Midtown / Yonge-Eglinton',
    label: 'D53: Midtown / Yonge-Eglinton',
    thefts: 3418,
  },
  {
    code: 'D11',
    corridor: 'High Park / Junction',
    label: 'D11: High Park / Junction',
    thefts: 2655,
  },
  {
    code: 'D32',
    corridor: 'Willowdale / North York',
    label: 'D32: Willowdale / North York',
    thefts: 2062,
  },
  {
    code: 'D22',
    corridor: 'Lakeshore / Etobicoke',
    label: 'D22: Lakeshore / Etobicoke',
    thefts: 1706,
  },
  {
    code: 'D13',
    corridor: 'St. Clair / Wychwood',
    label: 'D13: St. Clair / Wychwood',
    thefts: 1430,
  },
  {
    code: 'D41',
    corridor: 'Golden Mile / Scarborough',
    label: 'D41: Golden Mile / Scarborough',
    thefts: 790,
  },
  {
    code: 'D43',
    corridor: 'Guildwood / South Scarborough',
    label: 'D43: Guildwood / South Scarborough',
    thefts: 716,
  },
  {
    code: 'D31',
    corridor: 'Downsview / York University',
    label: 'D31: Downsview / York University',
    thefts: 689,
  },
  { code: 'D33', corridor: 'Don Mills', label: 'D33: Don Mills', thefts: 667 },
  {
    code: 'D42',
    corridor: 'Malvern / North Scarborough',
    label: 'D42: Malvern / North Scarborough',
    thefts: 461,
  },
  { code: 'D12', corridor: 'York-Weston', label: 'D12: York-Weston', thefts: 411 },
  { code: 'D54', corridor: 'East York', label: 'D54: East York', thefts: 391 },
  {
    code: 'D23',
    corridor: 'Rexdale / North Etobicoke',
    label: 'D23: Rexdale / North Etobicoke',
    thefts: 376,
  },
];

export const THEFTS_BY_HOUR: readonly number[] = [
  2240, 1083, 736, 646, 502, 501, 674, 924, 1738, 2090, 1623, 1503, 2413, 1836, 1901, 2072, 2151,
  2612, 2782, 2332, 2154, 1926, 1787, 1743,
];

export const THEFTS_BY_PREMISES: readonly PremisesRecord[] = [
  { name: 'Outside', thefts: 11750 },
  { name: 'Apartment', thefts: 9818 },
  { name: 'House', thefts: 5668 },
  { name: 'Other', thefts: 5162 },
  { name: 'Commercial', thefts: 4969 },
  { name: 'Educational', thefts: 1755 },
  { name: 'Transit', thefts: 847 },
];

export const WARD_INFRASTRUCTURE_GAP: readonly WardGapRecord[] = [
  {
    wardNum: '24',
    name: 'Scarborough-Guildwood',
    thefts: 312,
    racks: 0,
    theftsPerRack: 312.0,
    gapScore: -5.0,
  },
  {
    wardNum: '02',
    name: 'Etobicoke Centre',
    thefts: 358,
    racks: 2,
    theftsPerRack: 179.0,
    gapScore: -2.61,
  },
  {
    wardNum: '22',
    name: 'Scarborough-Agincourt',
    thefts: 239,
    racks: 2,
    theftsPerRack: 119.5,
    gapScore: -1.55,
  },
  {
    wardNum: '17',
    name: 'Don Valley North',
    thefts: 443,
    racks: 11,
    theftsPerRack: 40.27,
    gapScore: -0.12,
  },
  {
    wardNum: '07',
    name: 'Humber River-Black Creek',
    thefts: 488,
    racks: 16,
    theftsPerRack: 30.5,
    gapScore: 0.43,
  },
  {
    wardNum: '01',
    name: 'Etobicoke North',
    thefts: 285,
    racks: 10,
    theftsPerRack: 28.5,
    gapScore: 0.73,
  },
  {
    wardNum: '25',
    name: 'Scarborough-Rouge Park',
    thefts: 303,
    racks: 11,
    theftsPerRack: 27.55,
    gapScore: 0.87,
  },
  {
    wardNum: '21',
    name: 'Scarborough Centre',
    thefts: 436,
    racks: 23,
    theftsPerRack: 18.96,
    gapScore: 2.16,
  },
  {
    wardNum: '06',
    name: 'York Centre',
    thefts: 598,
    racks: 37,
    theftsPerRack: 16.16,
    gapScore: 2.58,
  },
  {
    wardNum: '23',
    name: 'Scarborough North',
    thefts: 138,
    racks: 12,
    theftsPerRack: 11.5,
    gapScore: 3.28,
  },
  {
    wardNum: '16',
    name: 'Don Valley East',
    thefts: 256,
    racks: 29,
    theftsPerRack: 8.83,
    gapScore: 3.68,
  },
  {
    wardNum: '20',
    name: 'Scarborough Southwest',
    thefts: 551,
    racks: 92,
    theftsPerRack: 5.99,
    gapScore: 4.1,
  },
  {
    wardNum: '15',
    name: 'Don Valley West',
    thefts: 949,
    racks: 218,
    theftsPerRack: 4.35,
    gapScore: 4.35,
  },
  {
    wardNum: '03',
    name: 'Etobicoke-Lakeshore',
    thefts: 1422,
    racks: 332,
    theftsPerRack: 4.28,
    gapScore: 4.36,
  },
  {
    wardNum: '18',
    name: 'Willowdale',
    thefts: 1032,
    racks: 245,
    theftsPerRack: 4.21,
    gapScore: 4.37,
  },
  {
    wardNum: '08',
    name: 'Eglinton-Lawrence',
    thefts: 1042,
    racks: 291,
    theftsPerRack: 3.58,
    gapScore: 4.46,
  },
  {
    wardNum: '05',
    name: 'York South-Weston',
    thefts: 424,
    racks: 123,
    theftsPerRack: 3.45,
    gapScore: 4.48,
  },
  {
    wardNum: '13',
    name: 'Toronto Centre',
    thefts: 7723,
    racks: 2861,
    theftsPerRack: 2.7,
    gapScore: 4.6,
  },
  {
    wardNum: '14',
    name: 'Toronto-Danforth',
    thefts: 2510,
    racks: 1192,
    theftsPerRack: 2.11,
    gapScore: 4.68,
  },
  {
    wardNum: '12',
    name: "Toronto-St. Paul's",
    thefts: 1764,
    racks: 859,
    theftsPerRack: 2.05,
    gapScore: 4.69,
  },
  {
    wardNum: '19',
    name: 'Beaches-East York',
    thefts: 1474,
    racks: 737,
    theftsPerRack: 2.0,
    gapScore: 4.7,
  },
  {
    wardNum: '09',
    name: 'Davenport',
    thefts: 2201,
    racks: 1184,
    theftsPerRack: 1.86,
    gapScore: 4.72,
  },
  {
    wardNum: '10',
    name: 'Spadina-Fort York',
    thefts: 6912,
    racks: 3970,
    theftsPerRack: 1.74,
    gapScore: 4.74,
  },
  {
    wardNum: '11',
    name: 'University-Rosedale',
    thefts: 5819,
    racks: 3619,
    theftsPerRack: 1.61,
    gapScore: 4.76,
  },
  {
    wardNum: '04',
    name: 'Parkdale-High Park',
    thefts: 1914,
    racks: 1252,
    theftsPerRack: 1.53,
    gapScore: 4.77,
  },
];

export const RIDERSHIP_SERIES: readonly RidershipPoint[] = [
  { year: 2015, trips: 665000, kind: 'observed' },
  { year: 2016, trips: 830000, kind: 'observed' },
  { year: 2017, trips: 1500000, kind: 'observed' },
  { year: 2018, trips: 1920000, kind: 'observed' },
  { year: 2019, trips: 2440000, kind: 'observed' },
  { year: 2020, trips: 2900000, kind: 'observed' },
  { year: 2021, trips: 3575000, kind: 'observed' },
  { year: 2022, trips: 4600000, kind: 'observed' },
  { year: 2023, trips: 5700000, kind: 'observed' },
  { year: 2024, trips: 6900000, kind: 'observed' },
  { year: 2025, trips: 7800000, kind: 'observed' },
  { year: 2026, trips: 8463497, kind: 'forecast', lowerCi: 7981526, upperCi: 8945467 },
  { year: 2027, trips: 9299749, kind: 'forecast', lowerCi: 8618139, upperCi: 9981359 },
  { year: 2028, trips: 10136001, kind: 'forecast', lowerCi: 9301203, upperCi: 10970799 },
];

export const TOP_STOLEN_BRANDS: readonly BrandCountRecord[] = [
  { brand: 'Giant', count: 3189 },
  { brand: 'Trek', count: 2949 },
  { brand: 'Norco', count: 1761 },
  { brand: 'CCM', count: 1363 },
  { brand: 'Supercycle', count: 1285 },
  { brand: 'Cannondale', count: 1123 },
  { brand: 'Raleigh', count: 1064 },
  { brand: 'Schwinn', count: 995 },
  { brand: 'Specialized', count: 836 },
  { brand: 'Kona', count: 764 },
];
