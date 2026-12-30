import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import worker from '../src/index.ts';
import { SHORTLINK_MAP, handleRedirectRequest } from '../src/router.ts';

const EXPECTED_SHORTLINKS: ReadonlyArray<readonly [string, string]> = [
  ['/', 'https://tothedata.org/?utm_source=shortlink&utm_medium=go&utm_campaign=home'],
  ['/ig', 'https://tothedata.org/atlas/?utm_source=instagram&utm_medium=bio&utm_campaign=profile'],
  [
    '/wards',
    'https://tothedata.org/wards/?utm_source=social&utm_medium=link&utm_campaign=ward-lookup',
  ],
  [
    '/towers',
    'https://tothedata.org/towers/?utm_source=social&utm_medium=link&utm_campaign=condo-towers',
  ],
  [
    '/episodes',
    'https://tothedata.org/episodes/?utm_source=social&utm_medium=link&utm_campaign=episodes',
  ],
  ['/pdf', 'https://tothedata.org/downloads/2026-Toronto-25-Ward-Data-Receipt.pdf'],
  [
    '/ep01',
    'https://tothedata.org/wards/?utm_source=social&utm_medium=social&utm_campaign=ep01-311-wrapped',
  ],
  [
    '/ep01-ig',
    'https://tothedata.org/wards/?utm_source=instagram&utm_medium=social&utm_campaign=ep01-311-wrapped',
  ],
  [
    '/ep01-yt',
    'https://tothedata.org/wards/?utm_source=youtube&utm_medium=social&utm_campaign=ep01-311-wrapped',
  ],
  [
    '/ep02',
    'https://tothedata.org/episodes/?utm_source=social&utm_medium=social&utm_campaign=ep02-ttc-delays#ep02',
  ],
  [
    '/ep02-ig',
    'https://tothedata.org/episodes/?utm_source=instagram&utm_medium=social&utm_campaign=ep02-ttc-delays#ep02',
  ],
  [
    '/ep02-yt',
    'https://tothedata.org/episodes/?utm_source=youtube&utm_medium=social&utm_campaign=ep02-ttc-delays#ep02',
  ],
  [
    '/ep03',
    'https://tothedata.org/towers/?utm_source=social&utm_medium=social&utm_campaign=ep03-vertical-condo-hotels',
  ],
  [
    '/ep03-ig',
    'https://tothedata.org/towers/?utm_source=instagram&utm_medium=social&utm_campaign=ep03-vertical-condo-hotels',
  ],
  [
    '/ep03-yt',
    'https://tothedata.org/towers/?utm_source=youtube&utm_medium=social&utm_campaign=ep03-vertical-condo-hotels',
  ],
  [
    '/ep03-bsky',
    'https://tothedata.org/towers/?utm_source=bluesky&utm_medium=social&utm_campaign=ep03-vertical-condo-hotels',
  ],
  [
    '/ep04',
    'https://tothedata.org/episodes/ep04-1987-zombie-permits/?utm_source=social&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  ],
  [
    '/ep04-ig',
    'https://tothedata.org/episodes/ep04-1987-zombie-permits/?utm_source=instagram&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  ],
  [
    '/ep04-yt',
    'https://tothedata.org/episodes/ep04-1987-zombie-permits/?utm_source=youtube&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  ],
  [
    '/ep04-bsky',
    'https://tothedata.org/episodes/ep04-1987-zombie-permits/?utm_source=bluesky&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  ],
  [
    '/ep04-th',
    'https://tothedata.org/episodes/ep04-1987-zombie-permits/?utm_source=threads&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  ],
  [
    '/ep04-pin',
    'https://tothedata.org/episodes/ep04-1987-zombie-permits/?utm_source=pinterest&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  ],
  [
    '/ep04-sub',
    'https://tothedata.org/episodes/ep04-1987-zombie-permits/?utm_source=substack&utm_medium=newsletter&utm_campaign=ep04-1987-zombie-permits',
  ],
  [
    '/fs01',
    'https://tothedata.org/wards/?utm_source=social&utm_medium=social&utm_campaign=fs01-housing-entitlement-starts',
  ],
  [
    '/fs01-ig',
    'https://tothedata.org/wards/?utm_source=instagram&utm_medium=social&utm_campaign=fs01-housing-entitlement-starts',
  ],
  [
    '/rr01',
    'https://tothedata.org/episodes/?utm_source=social&utm_medium=social&utm_campaign=rr01-holiday-excess-garbage',
  ],
  [
    '/rr01-ig',
    'https://tothedata.org/episodes/?utm_source=instagram&utm_medium=social&utm_campaign=rr01-holiday-excess-garbage',
  ],
  ['/privacy', 'https://tothedata.org/privacy/'],
  ['/terms', 'https://tothedata.org/terms/'],
  ['/methodology', 'https://tothedata.org/methodology/'],
  ['/corrections', 'https://tothedata.org/corrections/'],
  ['/editorial-standards', 'https://tothedata.org/editorial-standards/'],
];

void test('SHORTLINK_MAP covers all 32 verified slugs (original 21 + 7 EP04 + 4 FS01/RR01 slugs)', async () => {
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

void test('www.tothedata.org permanently redirects (301) to apex with canonical trailing slash', async () => {
  const cases: ReadonlyArray<readonly [string, string]> = [
    ['https://www.tothedata.org/', 'https://tothedata.org/'],
    ['https://www.tothedata.org/privacy', 'https://tothedata.org/privacy/'],
    [
      'https://www.tothedata.org/wards?ward=14&view=str',
      'https://tothedata.org/wards/?ward=14&view=str',
    ],
    [
      'https://www.tothedata.org/episodes/ep04-1987-zombie-permits',
      'https://tothedata.org/episodes/ep04-1987-zombie-permits/',
    ],
    [
      'https://www.tothedata.org/projects/ckan-mcp-server/',
      'https://tothedata.org/projects/ckan-mcp-server/',
    ],
    [
      'https://www.tothedata.org/downloads/2026-Toronto-25-Ward-Data-Receipt.pdf',
      'https://tothedata.org/downloads/2026-Toronto-25-Ward-Data-Receipt.pdf',
    ],
    ['https://www.tothedata.org/robots.txt', 'https://tothedata.org/robots.txt'],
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

void test('go.tothedata.org writes zero-PII WAE datapoints for matched and fallback slugs', async () => {
  const events: Array<{ blobs?: string[]; doubles?: number[]; indexes?: string[] }> = [];
  const env = {
    AE: {
      writeDataPoint(event?: { blobs?: string[]; doubles?: number[]; indexes?: string[] }) {
        if (event) {
          events.push(event);
        }
      },
    },
  };

  const fs01Res = await worker.fetch(
    new Request('https://go.tothedata.org/FS01/?utm_source=attacker&email=user@example.com'),
    env,
  );
  assert.equal(fs01Res.status, 302);
  assert.equal(
    fs01Res.headers.get('location'),
    'https://tothedata.org/wards/?utm_source=social&utm_medium=social&utm_campaign=fs01-housing-entitlement-starts',
  );

  const igRes = await worker.fetch(new Request('https://go.tothedata.org/ig'), env);
  assert.equal(igRes.status, 302);

  const homeRes = await worker.fetch(new Request('https://go.tothedata.org/'), env);
  assert.equal(homeRes.status, 302);

  const fallbackRes = await worker.fetch(
    new Request(
      'https://go.tothedata.org/untrusted-slug?utm_source=evil&utm_content=pii&token=secret',
    ),
    env,
  );
  assert.equal(fallbackRes.status, 302);
  assert.equal(
    fallbackRes.headers.get('location'),
    'https://tothedata.org/?utm_source=shortlink&utm_medium=fallback',
  );

  // www.tothedata.org redirects must not emit go.tothedata.org shortlink datapoints
  const wwwRes = await worker.fetch(new Request('https://www.tothedata.org/wards'), env);
  assert.equal(wwwRes.status, 301);

  assert.deepEqual(events, [
    {
      blobs: [
        'fs01',
        'social',
        'social',
        'fs01-housing-entitlement-starts',
        '',
        '1',
        'go.tothedata.org',
      ],
      doubles: [1],
      indexes: ['fs01'],
    },
    {
      blobs: ['ig', 'instagram', 'bio', 'profile', '', '1', 'go.tothedata.org'],
      doubles: [1],
      indexes: ['ig'],
    },
    {
      blobs: ['home', 'shortlink', 'go', 'home', '', '1', 'go.tothedata.org'],
      doubles: [1],
      indexes: ['home'],
    },
    {
      blobs: ['fallback', 'shortlink', 'fallback', '', '', '0', 'go.tothedata.org'],
      doubles: [1],
      indexes: ['fallback'],
    },
  ]);

  const serialized = JSON.stringify(events);
  assert.equal(serialized.includes('attacker'), false);
  assert.equal(serialized.includes('user@example.com'), false);
  assert.equal(serialized.includes('untrusted-slug'), false);
  assert.equal(serialized.includes('evil'), false);
  assert.equal(serialized.includes('pii'), false);
  assert.equal(serialized.includes('secret'), false);
});

void test('missing env/AE or throwing writeDataPoint never breaks 302 redirects', async () => {
  const noEnvRes = handleRedirectRequest(new Request('https://go.tothedata.org/rr01'));
  assert.equal(noEnvRes.status, 302);
  assert.equal(
    noEnvRes.headers.get('location'),
    'https://tothedata.org/episodes/?utm_source=social&utm_medium=social&utm_campaign=rr01-holiday-excess-garbage',
  );

  const emptyEnvRes = await worker.fetch(new Request('https://go.tothedata.org/rr01-ig'), {});
  assert.equal(emptyEnvRes.status, 302);
  assert.equal(
    emptyEnvRes.headers.get('location'),
    'https://tothedata.org/episodes/?utm_source=instagram&utm_medium=social&utm_campaign=rr01-holiday-excess-garbage',
  );

  const throwingEnv = {
    AE: {
      writeDataPoint() {
        throw new Error('WAE unavailable');
      },
    },
  };
  const throwingRes = await worker.fetch(
    new Request('https://go.tothedata.org/fs01-ig'),
    throwingEnv,
  );
  assert.equal(throwingRes.status, 302);
  assert.equal(
    throwingRes.headers.get('location'),
    'https://tothedata.org/wards/?utm_source=instagram&utm_medium=social&utm_campaign=fs01-housing-entitlement-starts',
  );
});

void test('prebuilt Cloudflare Worker output bundle exists and serves verified redirects', async () => {
  const outRoot = resolve(process.cwd(), 'workers/redirect/.cloudflare/output/v1');
  const rootConfigPath = resolve(outRoot, 'config.json');
  const workerConfigPath = resolve(outRoot, 'workers/default/worker.config.json');
  const bundleEntryPath = resolve(outRoot, 'workers/default/bundle/index.js');

  assert.ok(
    existsSync(rootConfigPath),
    'Missing prebuilt config.json (run npm run build:redirect-worker)',
  );
  assert.ok(
    existsSync(workerConfigPath),
    'Missing prebuilt worker.config.json (run npm run build:redirect-worker)',
  );
  assert.ok(
    existsSync(bundleEntryPath),
    'Missing prebuilt bundle/index.js (run npm run build:redirect-worker)',
  );

  const rootConfig = JSON.parse(readFileSync(rootConfigPath, 'utf8'));
  assert.equal(rootConfig.settings?.accountId, undefined);

  const workerConfig = JSON.parse(readFileSync(workerConfigPath, 'utf8'));
  assert.equal(workerConfig.name, 'tothedata-redirect');
  assert.deepEqual(workerConfig.domains, ['www.tothedata.org', 'go.tothedata.org']);
  assert.equal(workerConfig.env?.AE?.type, 'analytics-engine-dataset');
  assert.equal(workerConfig.env?.AE?.name, 'tothedata_shortlink_clicks');
  assert.equal(workerConfig.observability?.redactQueryString, true);
  assert.equal(workerConfig.observability?.logs?.invocationLogs, false);
  assert.equal(workerConfig.observability?.traces?.enabled, false);
  assert.equal(workerConfig.manifest?.mainModule, 'index.js');

  const bundledMod = (await import(pathToFileURL(bundleEntryPath).href)) as {
    default: {
      fetch: (
        req: Request,
        env?: { AE?: { writeDataPoint(event?: Record<string, unknown>): void } },
      ) => Promise<Response>;
    };
  };
  const igRes = await bundledMod.default.fetch(new Request('https://go.tothedata.org/ig'));
  assert.equal(igRes.status, 302);
  assert.equal(
    igRes.headers.get('location'),
    'https://tothedata.org/atlas/?utm_source=instagram&utm_medium=bio&utm_campaign=profile',
  );
  const ep04Res = await bundledMod.default.fetch(new Request('https://go.tothedata.org/ep04-ig'));
  assert.equal(ep04Res.status, 302);
  assert.equal(
    ep04Res.headers.get('location'),
    'https://tothedata.org/episodes/ep04-1987-zombie-permits/?utm_source=instagram&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  );
  const bundledEvents: Array<Record<string, unknown>> = [];
  const fs01IgRes = await bundledMod.default.fetch(
    new Request('https://go.tothedata.org/fs01-ig'),
    {
      AE: {
        writeDataPoint(event?: Record<string, unknown>) {
          if (event) {
            bundledEvents.push(event);
          }
        },
      },
    },
  );
  assert.equal(fs01IgRes.status, 302);
  assert.equal(
    fs01IgRes.headers.get('location'),
    'https://tothedata.org/wards/?utm_source=instagram&utm_medium=social&utm_campaign=fs01-housing-entitlement-starts',
  );
  assert.deepEqual(bundledEvents, [
    {
      blobs: [
        'fs01-ig',
        'instagram',
        'social',
        'fs01-housing-entitlement-starts',
        '',
        '1',
        'go.tothedata.org',
      ],
      doubles: [1],
      indexes: ['fs01-ig'],
    },
  ]);
});
