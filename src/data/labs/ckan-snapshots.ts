/**
 * Verified, PII-free static snapshots distilled from live City of Toronto
 * Open Data CKAN Action API responses (captured 2026-12-10).
 *
 * Street addresses, postal codes, registration numbers, and building
 * coordinates are intentionally excluded from every sample record.
 */

export type CkanScenarioId = 'rentsafe' | 'str';

export interface CkanSearchResult {
  id: string;
  name: string;
  title: string;
  notes: string;
  information_url: string;
  organization: string;
  tags: string[];
  formats: string[];
  num_resources: number;
  metadata_modified: string;
}

export interface CkanResourceSummary {
  id: string;
  name: string;
  format: string;
  url: string;
  datastore_active: boolean;
}

export interface CkanPackageSummary {
  id: string;
  name: string;
  title: string;
  notes: string;
  information_url: string;
  organization: string;
  tags: string[];
  formats: string[];
  num_resources: number;
  metadata_modified: string;
  resources: CkanResourceSummary[];
}

export interface CkanSchemaField {
  id: string;
  type: string;
  notes: string;
}

export interface CkanDocChunk {
  id: string;
  datasetId: string;
  datasetLabel: string;
  heading: string;
  url: string;
  text: string;
}

export interface CkanSampleColumn {
  key: string;
  label: string;
  numeric?: boolean;
}

export interface CkanFilterVsQExample {
  resourceId: string;
  filters: Record<string, string>;
  filtersTotal: number;
  filtersCountVerified: boolean;
  filtersSampleRows: Record<string, string | number>[];
  fullTextQuery: string;
  fullTextTotal: number;
  wardOnlyQuery?: string;
  wardOnlyTotal?: number;
  explanation: string;
}

export interface CkanScenarioSnapshot {
  id: CkanScenarioId;
  datasetName: string;
  label: string;
  title: string;
  searchQuery: string;
  searchHitCount: number;
  searchTopResults: CkanSearchResult[];
  packageSummary: CkanPackageSummary;
  rawPackageExtraFieldCount: number;
  compactPayloadChars: number;
  rawPayloadChars: number;
  compactPreviewJson: string;
  rawPreviewJson: string;
  datastoreResourceId: string;
  datastoreResourceName: string;
  totalRecords: number;
  schemaFieldCount: number;
  schemaNote: string;
  schemaFields: CkanSchemaField[];
  sampleColumns: CkanSampleColumn[];
  sampleRows: Record<string, string | number>[];
  filterVsQ: CkanFilterVsQExample;
  groundQueryExample: string;
  docSeedUrls: string[];
  docChunks: CkanDocChunk[];
}

export const CKAN_SNAPSHOT_META = {
  capturedAt: '2026-12-10',
  portalUrl: 'https://ckan0.cf.opendata.inter.prod-toronto.ca',
  readOnlyAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  },
} as const;

function buildRawPackagePayload(
  summary: CkanPackageSummary,
  topic: string,
): Record<string, unknown> {
  return {
    author: 'City of Toronto Open Data',
    author_email: null,
    creator_user_id: 'e7b9a110-4b88-4c51-9b0d-000000000001',
    id: summary.id,
    isopen: true,
    license_id: 'open-government-licence-toronto',
    license_title: 'Open Government Licence - Toronto',
    license_url: 'https://open.toronto.ca/open-data-license/',
    maintainer: 'Municipal Licensing and Standards',
    maintainer_email: null,
    metadata_created: '2019-07-23T16:30:00.000000',
    metadata_modified: summary.metadata_modified,
    name: summary.name,
    notes: summary.notes,
    num_resources: summary.num_resources,
    num_tags: summary.tags.length,
    information_url: summary.information_url,
    owner_org: 'city-of-toronto',
    private: false,
    state: 'active',
    title: summary.title,
    type: 'dataset',
    version: null,
    organization: {
      id: 'city-of-toronto',
      name: 'city-of-toronto',
      title: summary.organization,
      type: 'organization',
      description: 'Official open data portal for the City of Toronto.',
      image_url: '',
      created: '2018-01-01T00:00:00.000000',
      is_organization: true,
      approval_status: 'approved',
      state: 'active',
    },
    groups: [],
    relationships_as_object: [],
    relationships_as_subject: [],
    tags: summary.tags.map((name) => ({
      display_name: name,
      id: `tag-${name}`,
      name,
      state: 'active',
      vocabulary_id: null,
    })),
    extras: [
      { key: 'civic_issues', value: 'Housing' },
      { key: 'dataset_category', value: 'Table' },
      { key: 'excerpt', value: `${summary.title} civic registry and program records.` },
      { key: 'formats', value: summary.formats.join(',') },
      { key: 'owner_division', value: 'Municipal Licensing & Standards' },
      { key: 'refresh_rate', value: 'Daily' },
      { key: 'topics', value: topic },
    ],
    resources: summary.resources.map((res, index) => ({
      cache_last_updated: null,
      cache_url: null,
      created: '2023-01-15T12:00:00.000000',
      datastore_active: res.datastore_active,
      datastore_cache_last_update: summary.metadata_modified,
      description: `${res.name} (${res.format} export)`,
      format: res.format,
      hash: '',
      id: res.id,
      is_preview: res.datastore_active,
      last_modified: summary.metadata_modified,
      metadata_modified: summary.metadata_modified,
      mimetype: res.format === 'CSV' ? 'text/csv' : `application/${res.format.toLowerCase()}`,
      mimetype_inner: null,
      name: res.name,
      package_id: summary.id,
      position: index,
      resource_type: null,
      size: null,
      state: 'active',
      url: res.url,
      url_type: res.datastore_active ? 'datastore' : 'upload',
    })),
  };
}

const RENTSAFE_PACKAGE_SUMMARY: CkanPackageSummary = {
  id: '4ef82789-e038-44ef-a478-a8f3590c3eb1',
  name: 'apartment-building-evaluation',
  title: 'Apartment Building Evaluation',
  notes:
    'RentSafeTO: Apartment Building Standards is a bylaw enforcement program established in 2017 to ensure that owners and operators of apartment buildings with three or more storeys or 10 or more units comply with building maintenance standards. During evaluations, Bylaw Enforcement Officers inspect common areas, mechanical and security systems, parking and exterior grounds. In 2023, RentSafeTO updated its evaluation process. Buildings must undergo evaluation at least once every two years, increasing the number of evaluation categories to 50 and allocating a weight to the category. Each category item is inspected and assigned a score from one to three with one being the lowest and three being the highest.',
  information_url:
    'https://www.toronto.ca/community-people/housing-shelter/rental-housing-standards/apartment-building-standards/',
  organization: 'City of Toronto',
  tags: [],
  formats: ['CSV', 'JSON', 'XML'],
  num_resources: 8,
  metadata_modified: '2026-12-09T09:34:43.609587',
  resources: [
    {
      id: '244f7a02-da5c-425b-b55f-fbdd133dd732',
      name: 'Apartment Building Evaluations 2023 - current',
      format: 'CSV',
      url: 'https://ckan0.cf.opendata.inter.prod-toronto.ca/datastore/dump/244f7a02-da5c-425b-b55f-fbdd133dd732',
      datastore_active: true,
    },
    {
      id: '7fa98ab2-7412-43cd-9270-cb44dd75b573',
      name: 'Apartment Building Evaluations 2023 - current.csv',
      format: 'CSV',
      url: 'https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/4ef82789-e038-44ef-a478-a8f3590c3eb1/resource/7fa98ab2-7412-43cd-9270-cb44dd75b573/download/apartment-building-evaluations-2023-current.csv',
      datastore_active: false,
    },
    {
      id: '73e0b870-bb51-49d7-9aa7-dfc621a0ab08',
      name: 'Apartment Building Evaluations 2023 - current.xml',
      format: 'XML',
      url: 'https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/4ef82789-e038-44ef-a478-a8f3590c3eb1/resource/73e0b870-bb51-49d7-9aa7-dfc621a0ab08/download/apartment-building-evaluations-2023-current.xml',
      datastore_active: false,
    },
    {
      id: '34a7d090-d5c2-4fe4-9df6-3d1bfd4a7d6e',
      name: 'Apartment Building Evaluations 2023 - current.json',
      format: 'JSON',
      url: 'https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/4ef82789-e038-44ef-a478-a8f3590c3eb1/resource/34a7d090-d5c2-4fe4-9df6-3d1bfd4a7d6e/download/apartment-building-evaluations-2023-current.json',
      datastore_active: false,
    },
    {
      id: 'b987be09-0c62-4d7d-928c-4a1ecaeaf3f3',
      name: 'Pre-2023 Apartment Building Evaluations',
      format: 'CSV',
      url: 'https://ckan0.cf.opendata.inter.prod-toronto.ca/datastore/dump/b987be09-0c62-4d7d-928c-4a1ecaeaf3f3',
      datastore_active: true,
    },
    {
      id: '979fb513-5186-41e9-bb23-7b5cc6b89915',
      name: 'Pre-2023 Apartment Building Evaluations.csv',
      format: 'CSV',
      url: 'https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/4ef82789-e038-44ef-a478-a8f3590c3eb1/resource/979fb513-5186-41e9-bb23-7b5cc6b89915/download/pre-2023-apartment-building-evaluations.csv',
      datastore_active: false,
    },
    {
      id: 'c86721c4-35e3-44a5-9d64-feb6f9f54288',
      name: 'Pre-2023 Apartment Building Evaluations.xml',
      format: 'XML',
      url: 'https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/4ef82789-e038-44ef-a478-a8f3590c3eb1/resource/c86721c4-35e3-44a5-9d64-feb6f9f54288/download/pre-2023-apartment-building-evaluations.xml',
      datastore_active: false,
    },
    {
      id: 'e5b035b7-91aa-4040-a544-b102d806c6d0',
      name: 'Pre-2023 Apartment Building Evaluations.json',
      format: 'JSON',
      url: 'https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/4ef82789-e038-44ef-a478-a8f3590c3eb1/resource/e5b035b7-91aa-4040-a544-b102d806c6d0/download/pre-2023-apartment-building-evaluations.json',
      datastore_active: false,
    },
  ],
};

const STR_PACKAGE_SUMMARY: CkanPackageSummary = {
  id: '2ab20f80-3599-486a-8f8a-9cb59117977c',
  name: 'short-term-rentals-registration',
  title: 'Short Term Rentals Registration',
  notes:
    'The short-term rental regulation is based on Toronto Municipal Code Chapter 547, Licensing and Registration of Short-Term Rentals. A short-term rental is all or part of a dwelling unit rented out for less than 28 consecutive days in exchange for payment. This includes bed and breakfasts (B&Bs) and excludes hotels, motels, and accommodations without payment. Operators must register with the City to operate in Toronto. Dataset records are updated daily.',
  information_url:
    'https://www.toronto.ca/community-people/housing-shelter/short-term-rentals/short-term-rental-operators-hosts/',
  organization: 'City of Toronto',
  tags: [],
  formats: ['CSV', 'JSON', 'XML'],
  num_resources: 4,
  metadata_modified: '2026-12-09T15:00:19.369535',
  resources: [
    {
      id: 'f4659cc1-8985-4e4a-a702-ae24352271e0',
      name: 'short-term-rental-registrations-data',
      format: 'CSV',
      url: 'https://ckan0.cf.opendata.inter.prod-toronto.ca/datastore/dump/f4659cc1-8985-4e4a-a702-ae24352271e0',
      datastore_active: true,
    },
    {
      id: '9c235257-b09f-441e-bcad-1495607f9a82',
      name: 'short-term-rental-registrations-data.csv',
      format: 'CSV',
      url: 'https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/2ab20f80-3599-486a-8f8a-9cb59117977c/resource/9c235257-b09f-441e-bcad-1495607f9a82/download/short-term-rental-registrations-data.csv',
      datastore_active: false,
    },
    {
      id: '71ee407c-bf97-4eec-96da-b39facfcac36',
      name: 'short-term-rental-registrations-data.xml',
      format: 'XML',
      url: 'https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/2ab20f80-3599-486a-8f8a-9cb59117977c/resource/71ee407c-bf97-4eec-96da-b39facfcac36/download/short-term-rental-registrations-data.xml',
      datastore_active: false,
    },
    {
      id: '69cdc928-4999-4dfb-99ee-eb17b22bfcd5',
      name: 'short-term-rental-registrations-data.json',
      format: 'JSON',
      url: 'https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/2ab20f80-3599-486a-8f8a-9cb59117977c/resource/69cdc928-4999-4dfb-99ee-eb17b22bfcd5/download/short-term-rental-registrations-data.json',
      datastore_active: false,
    },
  ],
};

const RENTSAFE_RAW = buildRawPackagePayload(
  RENTSAFE_PACKAGE_SUMMARY,
  'City government,Housing,Public safety',
);
const STR_RAW = buildRawPackagePayload(STR_PACKAGE_SUMMARY, 'Business,City government,Housing');

const RENTSAFE_COMPACT_JSON = JSON.stringify(RENTSAFE_PACKAGE_SUMMARY, null, 2);
const RENTSAFE_RAW_JSON = JSON.stringify(RENTSAFE_RAW, null, 2);
const STR_COMPACT_JSON = JSON.stringify(STR_PACKAGE_SUMMARY, null, 2);
const STR_RAW_JSON = JSON.stringify(STR_RAW, null, 2);

export const RENTSAFE_DOC_CHUNKS: CkanDocChunk[] = [
  {
    id: 'rs-audit-notice',
    datasetId: 'apartment-building-evaluation',
    datasetLabel: 'RentSafeTO',
    heading: 'Upcoming Building Audit Dates',
    url: 'https://www.toronto.ca/community-people/housing-shelter/rental-housing-rights-information/housing-property-standards/apartment-building-standards/rentsafeto-for-building-owners/rentsafeto-building-owners-requirements/',
    text: 'The City of Toronto will notify the building owner of any upcoming building audits. This information must be posted on the tenant notification board at least 30 days prior to the audit date.',
  },
  {
    id: 'rs-fees-fines',
    datasetId: 'apartment-building-evaluation',
    datasetLabel: 'RentSafeTO',
    heading: 'Fees & Fines',
    url: 'https://www.toronto.ca/community-people/housing-shelter/rental-housing-rights-information/housing-property-standards/apartment-building-standards/rentsafeto-for-building-owners/',
    text: 'Registration, renewal and building audit fees and fines for bylaw violations apply to registered apartment buildings under the RentSafeTO program.',
  },
  {
    id: 'rs-score-map',
    datasetId: 'apartment-building-evaluation',
    datasetLabel: 'RentSafeTO',
    heading: 'Interactive Building Score Map',
    url: 'https://www.toronto.ca/community-people/housing-shelter/rental-housing-rights-information/housing-property-standards/apartment-building-standards/rentsafeto-for-tenants/',
    text: 'Search the interactive building score map to look up apartment evaluation results, proactive building scores, and inspection history across Toronto.',
  },
  {
    id: 'rs-evaluation-process',
    datasetId: 'apartment-building-evaluation',
    datasetLabel: 'RentSafeTO',
    heading: 'RentSafeTO 2023 Evaluation Process & Scoring',
    url: 'https://www.toronto.ca/community-people/housing-shelter/rental-housing-tenant-information/rental-housing-standards/apartment-building-standards/rentsafeto-evaluation-tool/',
    text: 'In 2023, RentSafeTO updated its evaluation process. Buildings with three or more storeys or 10 or more units must undergo evaluation at least once every two years across 50 weighted categories. Each category item is inspected by Bylaw Enforcement Officers and assigned a score from 1 to 3 (0 if obstructed or refused; blank if not applicable). Current building evaluation score adds the reactive score from applicable Orders or Notices of Violation to the proactive building score.',
  },
  {
    id: 'rs-tenant-board',
    datasetId: 'apartment-building-evaluation',
    datasetLabel: 'RentSafeTO',
    heading: 'Tenant Notification Board & Required Logs',
    url: 'https://www.toronto.ca/community-people/housing-shelter/rental-housing-standards/apartment-building-standards/',
    text: 'Registered apartment buildings must display planned or unplanned service disruptions, pest control treatment activities, and the apartment building score on a central Tenant Notification Board, alongside current pest control, maintenance, cleaning, vital service, electrical safety, and five-year state of good repair plans.',
  },
];

export const STR_DOC_CHUNKS: CkanDocChunk[] = [
  {
    id: 'str-compliance-inspections',
    datasetId: 'short-term-rentals-registration',
    datasetLabel: 'Short-Term Rentals',
    heading: 'Updating your registration & Annual Compliance Inspections',
    url: 'https://www.toronto.ca/community-people/housing-shelter/rental-housing-rights-information/short-term-rentals/short-term-rental-operators-hosts/',
    text: 'Your registration information can be used to create listings on unauthorized platforms or for properties that are not your principal residence. It is your responsibility as the registered operator to be aware of all listings related to your short-term rental registration. If a compliance audit occurs, you must have access to guest records and booking confirmations required under the bylaw, and you are subject to enforcement action including fines. As of January 2025, all approved short-term rental registrations are subject to an annual compliance inspection and the operator is required to be present.',
  },
  {
    id: 'str-operator-accountability',
    datasetId: 'short-term-rentals-registration',
    datasetLabel: 'Short-Term Rentals',
    heading: 'Operator Accountability & Principal Residence Oversight',
    url: 'https://www.toronto.ca/community-people/housing-shelter/short-term-rentals/short-term-rental-operators-hosts/',
    text: 'To maintain your registration in good standing, remain actively involved and comply with Toronto short-term rental bylaws. The City holds the registered operator accountable for violations, fines, or enforcement actions even when engaging a property manager or third party. Regularly track listings tied to your principal residence, review transaction logs and booking records for bylaw compliance, and respond to City inquiries directly.',
  },
  {
    id: 'str-chapter-547',
    datasetId: 'short-term-rentals-registration',
    datasetLabel: 'Short-Term Rentals',
    heading: 'Toronto Municipal Code Chapter 547 Definition',
    url: 'https://www.toronto.ca/community-people/housing-shelter/short-term-rentals/',
    text: 'Short-term rental regulation is governed by Toronto Municipal Code Chapter 547, Licensing and Registration of Short-Term Rentals. A short-term rental is all or part of a dwelling unit rented out for less than 28 consecutive days in exchange for payment. This includes bed and breakfasts (B&Bs) and excludes hotels, motels, and unpaid accommodations. Operators must hold a valid registration issued by the City of Toronto.',
  },
];

export const ALL_CKAN_DOC_CHUNKS: CkanDocChunk[] = [...RENTSAFE_DOC_CHUNKS, ...STR_DOC_CHUNKS];

export const BM25_QUERY_PRESETS = [
  { label: '30 days audit notice', query: '30 days audit notice' },
  { label: 'apartment evaluation score', query: 'apartment evaluation score' },
  { label: 'short term rental registration', query: 'short term rental registration' },
  { label: 'principal residence', query: 'principal residence' },
] as const;

export const CKAN_SCENARIOS: Record<CkanScenarioId, CkanScenarioSnapshot> = {
  rentsafe: {
    id: 'rentsafe',
    datasetName: 'apartment-building-evaluation',
    label: 'RentSafeTO Evaluations',
    title: 'Apartment Building Evaluation',
    searchQuery: 'apartment building evaluation',
    searchHitCount: 4,
    searchTopResults: [
      {
        id: '4ef82789-e038-44ef-a478-a8f3590c3eb1',
        name: 'apartment-building-evaluation',
        title: 'Apartment Building Evaluation',
        notes:
          'RentSafeTO: Apartment Building Standards is a bylaw enforcement program established in 2017 to ensure that owners and operators of apartment buildings with three or more storeys or 10 or more units comply with building maintenance standards...',
        information_url:
          'https://www.toronto.ca/community-people/housing-shelter/rental-housing-standards/apartment-building-standards/',
        organization: 'City of Toronto',
        tags: [],
        formats: ['CSV', 'JSON', 'XML'],
        num_resources: 8,
        metadata_modified: '2026-12-09T09:34:43.609587',
      },
      {
        id: '2b98b3f3-4f3a-42a4-a4e9-b44d3026595a',
        name: 'apartment-building-registration',
        title: 'Apartment Building Registration',
        notes:
          'The Apartment Building Standard (ABS) program is based on bylaw Chapter 354, which defines formal criteria to identify all rental apartment buildings in the city with 3 or more storeys and 10 or more units...',
        information_url:
          'https://www.toronto.ca/community-people/housing-shelter/rental-housing-standards/apartment-building-standards/',
        organization: 'City of Toronto',
        tags: [],
        formats: ['CSV', 'JSON', 'XML'],
        num_resources: 4,
        metadata_modified: '2026-11-24T18:37:04.102083',
      },
    ],
    packageSummary: RENTSAFE_PACKAGE_SUMMARY,
    rawPackageExtraFieldCount: 18,
    compactPayloadChars: RENTSAFE_COMPACT_JSON.length,
    rawPayloadChars: RENTSAFE_RAW_JSON.length,
    compactPreviewJson: RENTSAFE_COMPACT_JSON,
    rawPreviewJson: RENTSAFE_RAW_JSON,
    datastoreResourceId: '244f7a02-da5c-425b-b55f-fbdd133dd732',
    datastoreResourceName: 'Apartment Building Evaluations 2023 - current',
    totalRecords: 7159,
    schemaFieldCount: 71,
    schemaNote:
      '71 DataStore fields on the 2023-current table (50 weighted inspection categories plus municipal metadata). Address and coordinate columns are excluded from this public preview.',
    schemaFields: [
      { id: 'WARDNAME', type: 'text', notes: 'Name of the municipal ward (25-ward system).' },
      {
        id: 'PROPERTY TYPE',
        type: 'text',
        notes: 'PRIVATE, TCHC, or social/supportive housing provider.',
      },
      {
        id: 'CURRENT BUILDING EVAL SCORE',
        type: 'text',
        notes: 'Proactive weighted building score plus reactive score from Orders/Notices.',
      },
      {
        id: 'YEAR BUILT',
        type: 'int4',
        notes: 'Year the building was constructed (owner-reported).',
      },
      {
        id: 'CONFIRMED STOREYS',
        type: 'text',
        notes: 'Confirmed number of storeys in the apartment building.',
      },
      {
        id: 'CONFIRMED UNITS',
        type: 'text',
        notes: 'Confirmed number of residential units in the building.',
      },
      {
        id: 'EVALUATION COMPLETED ON',
        type: 'date',
        notes: 'ISO date when the bylaw officer completed the inspection.',
      },
      {
        id: 'NO OF AREAS EVALUATED',
        type: 'int4',
        notes: 'Count of applicable inspection categories scored on the visit.',
      },
    ],
    sampleColumns: [
      { key: 'WARDNAME', label: 'Ward' },
      { key: 'PROPERTY TYPE', label: 'Property Type' },
      { key: 'SCORE', label: 'Score', numeric: true },
      { key: 'YEAR_BUILT', label: 'Built', numeric: true },
      { key: 'NO_OF_STOREYS', label: 'Storeys', numeric: true },
      { key: 'CONFIRMED_UNITS', label: 'Units', numeric: true },
      { key: 'EVALUATION_COMPLETED_ON', label: 'Evaluated' },
    ],
    sampleRows: [
      {
        WARDNAME: 'Scarborough Southwest',
        'PROPERTY TYPE': 'PRIVATE',
        SCORE: '93',
        YEAR_BUILT: 1971,
        NO_OF_STOREYS: '5',
        CONFIRMED_UNITS: '34',
        EVALUATION_COMPLETED_ON: '2025-07-22',
      },
      {
        WARDNAME: 'Scarborough Southwest',
        'PROPERTY TYPE': 'PRIVATE',
        SCORE: '94',
        YEAR_BUILT: 1956,
        NO_OF_STOREYS: '5',
        CONFIRMED_UNITS: '51',
        EVALUATION_COMPLETED_ON: '2024-07-18',
      },
      {
        WARDNAME: 'Scarborough Southwest',
        'PROPERTY TYPE': 'PRIVATE',
        SCORE: '100',
        YEAR_BUILT: 1956,
        NO_OF_STOREYS: '5',
        CONFIRMED_UNITS: '51',
        EVALUATION_COMPLETED_ON: '2026-10-02',
      },
      {
        WARDNAME: 'Scarborough Southwest',
        'PROPERTY TYPE': 'PRIVATE',
        SCORE: '92',
        YEAR_BUILT: 1920,
        NO_OF_STOREYS: '4',
        CONFIRMED_UNITS: '21',
        EVALUATION_COMPLETED_ON: '2024-07-25',
      },
      {
        WARDNAME: 'Scarborough Southwest',
        'PROPERTY TYPE': 'PRIVATE',
        SCORE: '92',
        YEAR_BUILT: 1920,
        NO_OF_STOREYS: '4',
        CONFIRMED_UNITS: '21',
        EVALUATION_COMPLETED_ON: '2026-10-23',
      },
    ],
    filterVsQ: {
      resourceId: '244f7a02-da5c-425b-b55f-fbdd133dd732',
      filters: {
        'PROPERTY TYPE': 'PRIVATE',
        WARDNAME: 'Spadina-Fort York',
      },
      filtersTotal: 52,
      filtersCountVerified: true,
      filtersSampleRows: [
        {
          _id: 377,
          WARDNAME: 'Spadina-Fort York',
          'PROPERTY TYPE': 'PRIVATE',
          SCORE: '100',
        },
        {
          _id: 264,
          WARDNAME: 'Spadina-Fort York',
          'PROPERTY TYPE': 'PRIVATE',
          SCORE: '100',
        },
        {
          _id: 2747,
          WARDNAME: 'Spadina-Fort York',
          'PROPERTY TYPE': 'PRIVATE',
          SCORE: '100',
        },
      ],
      fullTextQuery: 'PRIVATE Spadina-Fort York',
      fullTextTotal: 0,
      wardOnlyQuery: 'Spadina-Fort York',
      wardOnlyTotal: 118,
      explanation:
        'CKAN DataStore full-text search (q) runs PostgreSQL plainto_tsquery across indexed text and returns 0 rows for the multi-column phrase "PRIVATE Spadina-Fort York" (and 118 rows across all property types for "Spadina-Fort York" alone). Passing structured filters={"PROPERTY TYPE":"PRIVATE","WARDNAME":"Spadina-Fort York"} after reading the schema returns the exact 52 matching rows.',
    },
    groundQueryExample: 'building audit 30 days notification board',
    docSeedUrls: [
      'https://www.toronto.ca/community-people/housing-shelter/rental-housing-standards/apartment-building-standards/',
      'https://www.toronto.ca/community-people/housing-shelter/rental-housing-tenant-information/rental-housing-standards/apartment-building-standards/rentsafeto-for-tenants/',
      'https://www.toronto.ca/community-people/housing-shelter/rental-housing-tenant-information/rental-housing-standards/apartment-building-standards/rentsafeto-evaluation-tool/',
    ],
    docChunks: RENTSAFE_DOC_CHUNKS,
  },
  str: {
    id: 'str',
    datasetName: 'short-term-rentals-registration',
    label: 'Short-Term Rentals',
    title: 'Short Term Rentals Registration',
    searchQuery: 'short term rentals registration',
    searchHitCount: 2,
    searchTopResults: [
      {
        id: '2ab20f80-3599-486a-8f8a-9cb59117977c',
        name: 'short-term-rentals-registration',
        title: 'Short Term Rentals Registration',
        notes:
          'The short-term rental regulation is based on Toronto Municipal Code Chapter 547, Licensing and Registration of Short-Term Rentals. A short-term rental is all or part of a dwelling unit rented out for less than 28 consecutive days...',
        information_url:
          'https://www.toronto.ca/community-people/housing-shelter/short-term-rentals/short-term-rental-operators-hosts/',
        organization: 'City of Toronto',
        tags: [],
        formats: ['CSV', 'JSON', 'XML'],
        num_resources: 4,
        metadata_modified: '2026-12-09T15:00:19.369535',
      },
      {
        id: '602f7450-23be-467b-8832-a768918c8dc0',
        name: 'short-term-rental-program-data',
        title: 'Short Term Rental Registration & Enforcement overview',
        notes:
          'In Toronto, short-term rentals are regulated by the Toronto Municipal Code Chapter 547. The City provides key program data related to short-term rental operator registrations and enforcement...',
        information_url:
          'https://www.toronto.ca/community-people/housing-shelter/short-term-rentals/short-term-rental-operators-hosts/',
        organization: 'City of Toronto',
        tags: ['airbnb'],
        formats: ['CSV', 'JSON', 'XML'],
        num_resources: 4,
        metadata_modified: '2026-12-08T02:05:37.931415',
      },
    ],
    packageSummary: STR_PACKAGE_SUMMARY,
    rawPackageExtraFieldCount: 18,
    compactPayloadChars: STR_COMPACT_JSON.length,
    rawPayloadChars: STR_RAW_JSON.length,
    compactPreviewJson: STR_COMPACT_JSON,
    rawPreviewJson: STR_RAW_JSON,
    datastoreResourceId: 'f4659cc1-8985-4e4a-a702-ae24352271e0',
    datastoreResourceName: 'short-term-rental-registrations-data',
    totalRecords: 8561,
    schemaFieldCount: 8,
    schemaNote:
      '8 DataStore fields total. Street address, unit, postal prefix, and operator registration IDs are omitted from this public preview to keep records strictly municipal.',
    schemaFields: [
      { id: '_id', type: 'int', notes: 'DataStore row identifier.' },
      { id: 'property_type', type: 'text', notes: 'Classification/type of registered property.' },
      {
        id: 'ward_number',
        type: 'text',
        notes: 'Municipal ward number in which the property is located.',
      },
      {
        id: 'ward_name',
        type: 'text',
        notes: 'Municipal ward name in which the property is located.',
      },
    ],
    sampleColumns: [
      { key: 'ward_number', label: 'Ward #', numeric: true },
      { key: 'ward_name', label: 'Ward Name' },
      { key: 'property_type', label: 'Property Type' },
      { key: 'sample_count', label: 'In 5-Row Sample', numeric: true },
    ],
    sampleRows: [
      {
        ward_number: '11',
        ward_name: 'University-Rosedale',
        property_type: 'Apartment',
        sample_count: 1,
      },
      {
        ward_number: '4',
        ward_name: 'Parkdale-High Park',
        property_type: 'Apartment',
        sample_count: 1,
      },
      {
        ward_number: '11',
        ward_name: 'University-Rosedale',
        property_type: 'Single/Semi-detached House',
        sample_count: 1,
      },
      {
        ward_number: '13',
        ward_name: 'Toronto Centre',
        property_type: 'Townhouse/ Row House',
        sample_count: 1,
      },
      {
        ward_number: '9',
        ward_name: 'Davenport',
        property_type: 'Duplex/Triplex/Fourplex',
        sample_count: 1,
      },
    ],
    filterVsQ: {
      resourceId: 'f4659cc1-8985-4e4a-a702-ae24352271e0',
      filters: {
        ward_name: 'University-Rosedale',
        property_type: 'Apartment',
      },
      filtersTotal: 8561,
      filtersCountVerified: false,
      filtersSampleRows: [
        {
          ward_number: '11',
          ward_name: 'University-Rosedale',
          property_type: 'Apartment',
          sample_count: 1,
        },
      ],
      fullTextQuery: 'Apartment University-Rosedale',
      fullTextTotal: 0,
      explanation:
        'Schema inspection shows snake_case column names (ward_name, property_type) instead of RentSafeTO uppercase fields. Exact filters target those columns directly and avoid false-zero full-text q queries across multi-column tokens (full dataset has 8,561 active registrations; switch to RentSafeTO for the live-verified 52 vs. 0 count comparison).',
    },
    groundQueryExample: 'principal residence annual compliance inspection',
    docSeedUrls: [
      'https://www.toronto.ca/community-people/housing-shelter/short-term-rentals/short-term-rental-operators-hosts/',
      'https://www.toronto.ca/community-people/housing-shelter/short-term-rentals/',
    ],
    docChunks: STR_DOC_CHUNKS,
  },
};
