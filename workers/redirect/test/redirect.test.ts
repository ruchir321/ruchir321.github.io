import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.ts';
import { SHORTLINK_MAP, handleRedirectRequest } from '../src/router.ts';

const EXPECTED_SHORTLINKS: ReadonlyArray<readonly [string, string]> = [
  ['/', 'https://tothedata.org/?utm_source=shortlink&utm_medium=go&utm_campaign=home'],
  ['/ig', 'https://tothedata.org/atlas?utm_source=instagram&utm_medium=bio&utm_campaign=profile'],
  [
    '/wards',
    'https://tothedata.org/wards?utm_source=social&utm_medium=link&utm_campaign=ward-lookup',
  ],
  [
    '/towers',
    'https://tothedata.org/towers?utm_source=social&utm_medium=link&utm_campaign=condo-towers',
  ],
  [
    '/episodes',
    'https://tothedata.org/episodes?utm_source=social&utm_medium=link&utm_campaign=episodes',
  ],
  ['/pdf', 'https://tothedata.org/downloads/2026-Toronto-25-Ward-Data-Receipt.pdf'],
  [
    '/ep01',
    'https://tothedata.org/wards?utm_source=social&utm_medium=social&utm_campaign=ep01-311-wrapped',
  ],
  [
    '/ep01-ig',
    'https://tothedata.org/wards?utm_source=instagram&utm_medium=social&utm_campaign=ep01-311-wrapped',
  ],
  [
    '/ep01-yt',
    'https://tothedata.org/wards?utm_source=youtube&utm_medium=social&utm_campaign=ep01-311-wrapped',
  ],
  [
    '/ep02',
    'https://tothedata.org/episodes?utm_source=social&utm_medium=social&utm_campaign=ep02-ttc-delays#ep02',
  ],
  [
    '/ep02-ig',
    'https://tothedata.org/episodes?utm_source=instagram&utm_medium=social&utm_campaign=ep02-ttc-delays#ep02',
  ],
  [
    '/ep02-yt',
    'https://tothedata.org/episodes?utm_source=youtube&utm_medium=social&utm_campaign=ep02-ttc-delays#ep02',
  ],
  [
    '/ep03',
    'https://tothedata.org/towers?utm_source=social&utm_medium=social&utm_campaign=ep03-vertical-condo-hotels',
  ],
  [
    '/ep03-ig',
    'https://tothedata.org/towers?utm_source=instagram&utm_medium=social&utm_campaign=ep03-vertical-condo-hotels',
  ],
  [
    '/ep03-yt',
    'https://tothedata.org/towers?utm_source=youtube&utm_medium=social&utm_campaign=ep03-vertical-condo-hotels',
  ],
  [
    '/ep03-bsky',
    'https://tothedata.org/towers?utm_source=bluesky&utm_medium=social&utm_campaign=ep03-vertical-condo-hotels',
  ],
  [
    '/ep04',
    'https://tothedata.org/episodes/ep04-1987-zombie-permits?utm_source=social&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  ],
  [
    '/ep04-ig',
    'https://tothedata.org/episodes/ep04-1987-zombie-permits?utm_source=instagram&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  ],
  [
    '/ep04-yt',
    'https://tothedata.org/episodes/ep04-1987-zombie-permits?utm_source=youtube&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  ],
  [
    '/ep04-bsky',
    'https://tothedata.org/episodes/ep04-1987-zombie-permits?utm_source=bluesky&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  ],
  [
    '/ep04-th',
    'https://tothedata.org/episodes/ep04-1987-zombie-permits?utm_source=threads&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  ],
  [
    '/ep04-pin',
    'https://tothedata.org/episodes/ep04-1987-zombie-permits?utm_source=pinterest&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  ],
  [
    '/ep04-sub',
    'https://tothedata.org/episodes/ep04-1987-zombie-permits?utm_source=substack&utm_medium=newsletter&utm_campaign=ep04-1987-zombie-permits',
  ],
  ['/privacy', 'https://tothedata.org/privacy'],
  ['/terms', 'https://tothedata.org/terms'],
  ['/methodology', 'https://tothedata.org/methodology'],
  ['/corrections', 'https://tothedata.org/corrections'],
  ['/editorial-standards', 'https://tothedata.org/editorial-standards'],
];

void test('SHORTLINK_MAP covers all 28 verified slugs (original 21 + 7 EP04 slugs)', async () => {
  assert.equal(Object.keys(SHORTLINK_MAP).length, EXPECTED_SHORTLINKS.length);

  for (const [slug, expectedLocation] of EXPECTED_SHORTLINKS) {
    const res = await worker.fetch(new Request(`https://go.tothedata.org${slug}`));
    assert.equal(res.status, 302, `Expected 302 for ${slug}`);
    assert.equal(res.headers.get('location'), expectedLocation, `Location mismatch for ${slug}`);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(res.headers.get('cross-origin-resource-policy'), 'same-origin');

    if (slug !== '/') {
      const upperTrailing = await worker.fetch(
        new Request(`https://go.tothedata.org${slug.toUpperCase()}/`),
      );
      assert.equal(upperTrailing.status, 302, `Expected 302 for ${slug.toUpperCase()}/`);
      assert.equal(upperTrailing.headers.get('location'), expectedLocation);
    }
  }
});

void test('unknown go.tothedata.org slugs redirect to safe fallback without echoing input', () => {
  const res = handleRedirectRequest(
    new Request('https://go.tothedata.org/unknown-slug?inject=<script>'),
  );
  assert.equal(res.status, 302);
  const loc = res.headers.get('location') ?? '';
  assert.equal(loc, 'https://tothedata.org/?utm_source=shortlink&utm_medium=fallback');
  assert.equal(loc.includes('unknown-slug'), false);
  assert.equal(loc.includes('inject'), false);
});

void test('www.tothedata.org permanently redirects (301) to apex preserving path and query', async () => {
  const cases: ReadonlyArray<readonly [string, string]> = [
    ['https://www.tothedata.org/', 'https://tothedata.org/'],
    ['https://www.tothedata.org/privacy', 'https://tothedata.org/privacy'],
    [
      'https://www.tothedata.org/wards?ward=14&view=str',
      'https://tothedata.org/wards?ward=14&view=str',
    ],
    [
      'https://www.tothedata.org/episodes/ep04-1987-zombie-permits',
      'https://tothedata.org/episodes/ep04-1987-zombie-permits',
    ],
    [
      'https://www.tothedata.org/projects/ckan-mcp-server/',
      'https://tothedata.org/projects/ckan-mcp-server/',
    ],
  ];

  for (const [source, expected] of cases) {
    const res = await worker.fetch(new Request(source));
    assert.equal(res.status, 301, `Expected 301 for ${source}`);
    assert.equal(res.headers.get('location'), expected);
    assert.equal(res.headers.get('cache-control'), 'public, max-age=86400');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
  }
});

void test('unexpected host safely redirects to apex root without echoing host or path', () => {
  const res = handleRedirectRequest(new Request('https://unexpected.example/some/path?x=1'));
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), 'https://tothedata.org/');
});
