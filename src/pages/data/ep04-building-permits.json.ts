import { EP04 } from '../../data/ep04';

export function GET() {
  const payload = {
    generated_at_utc: EP04.generatedAtUtc,
    published_date: EP04.publishedDate,
    pull_date: EP04.pullDate,
    attribution: {
      oglt: 'Contains information licensed under the Open Government Licence - Toronto.',
      non_affiliation:
        'Independent civic open-data project. Not affiliated with or endorsed by the City of Toronto, TTC, or any municipal agency.',
    },
    sources: [
      {
        dataset_slug: 'building-permits-active-permits',
        url: 'https://open.toronto.ca/dataset/building-permits-active-permits/',
      },
      {
        dataset_slug: 'building-permits-cleared-permits',
        url: 'https://open.toronto.ca/dataset/building-permits-cleared-permits/',
      },
      {
        dataset_slug: 'ward-profiles-25-ward-model',
        url: 'https://open.toronto.ca/dataset/ward-profiles-25-ward-model/',
      },
    ],
    episode: {
      id: EP04.id,
      slug: EP04.slug,
      title: EP04.title,
      summary: EP04.summary,
    },
    headlines: EP04.headlines,
    age_cohorts: EP04.ageCohorts,
    wait_2025_to_2026: EP04.wait2025To2026,
    duration_comparison: EP04.durationComparison,
    dwelling_dedup: EP04.dwellingDedup,
    pre2020_by_status: EP04.pre2020ByStatus,
    oldest_10_permits: EP04.oldest10Permits,
    top_10_wards: EP04.top10Wards,
    integrity_audit: EP04.integrityAudit,
    caveats: EP04.caveats,
  };

  return new Response(`${JSON.stringify(payload, null, 2)}\n`, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}
