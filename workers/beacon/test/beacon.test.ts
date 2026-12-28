import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import {
  MAX_BEACON_BYTES,
  toD1StatementParams,
  toNdjsonRecord,
  toWaeDataPoint,
  validateBeaconPayload,
  type AnalyticsEngineDataPoint,
  type BeaconEnv,
  type NdjsonBeaconRecord,
} from '../src/collector.ts';
import worker from '../src/index.ts';

const VALID_PAYLOAD = {
  v: 1,
  event: 'page_view',
  path: '/episodes/ep04-1987-zombie-permits/',
  landing_path: '/episodes/ep04-1987-zombie-permits/',
  route_group: 'civic_atlas',
  entity_id: 'ep04-1987-zombie-permits',
  action: 'load',
  label: 'civic_atlas',
  utm_source: 'instagram',
  utm_medium: 'social',
  utm_campaign: 'ep04-1987-zombie-permits',
  utm_content: 'pinned_comment',
  sid: '0123456789abcdef',
  vp: 'desktop',
  syn: 0,
};

function makeBeaconRequest(
  body: string,
  headers: Record<string, string> = {},
  method = 'POST',
  url = 'https://tothedata.org/_v/e',
): Request {
  return new Request(url, {
    method,
    headers: {
      'content-type': 'application/json',
      origin: 'https://tothedata.org',
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      ...headers,
    },
    body: method === 'GET' ? undefined : body,
  });
}

void test('accepts valid R3 event and writes WAE datapoint + D1/NDJSON structures', async () => {
  const waeWrites: AnalyticsEngineDataPoint[] = [];
  const d1Binds: unknown[][] = [];
  const captured: NdjsonBeaconRecord[] = [];

  const env: BeaconEnv = {
    AE: {
      writeDataPoint(dp) {
        if (dp) waeWrites.push(dp);
      },
    },
    DB: {
      prepare() {
        return {
          bind(...values) {
            d1Binds.push(values);
            return this;
          },
          async run() {
            return { success: true };
          },
        };
      },
    },
  };

  const res = await worker.fetch(makeBeaconRequest(JSON.stringify(VALID_PAYLOAD)), env);
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('cross-origin-resource-policy'), 'same-origin');

  assert.equal(waeWrites.length, 1);
  assert.deepEqual(waeWrites[0].indexes, ['ep04-1987-zombie-permits']);
  assert.equal(waeWrites[0].blobs?.[0], 'page_view');
  assert.equal(waeWrites[0].blobs?.[9], 'ep04-1987-zombie-permits');
  assert.equal(d1Binds.length, 1);
  assert.equal(d1Binds[0].length, 18);

  const parsed = validateBeaconPayload(JSON.stringify(VALID_PAYLOAD));
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    const ndjson = toNdjsonRecord(parsed.record, 'CA', 1766870400000);
    captured.push(ndjson);
    assert.equal(ndjson.country, 'CA');
    assert.equal(ndjson.ts, '2025-12-27T21:20:00.000Z');
    const wae = toWaeDataPoint(parsed.record, 'CA', 1766870400000);
    assert.equal(wae.blobs?.[13], 'CA');
    const d1Params = toD1StatementParams(parsed.record, 'CA', 1766870400000);
    assert.equal(d1Params[16], 'CA');
  }
  assert.equal(captured.length, 1);
});

void test('honors Sec-GPC: 1 with 204 No Content and zero storage writes', async () => {
  const waeWrites: AnalyticsEngineDataPoint[] = [];
  const res = await worker.fetch(
    makeBeaconRequest(JSON.stringify(VALID_PAYLOAD), { 'sec-gpc': '1' }),
    {
      AE: {
        writeDataPoint(dp) {
          if (dp) waeWrites.push(dp);
        },
      },
    },
  );
  assert.equal(res.status, 204);
  assert.equal(waeWrites.length, 0);
});

void test('filters bot and headless UAs with zero writes unless ALLOW_SYNTHETIC=1 with syn=1', async () => {
  const waeWrites: AnalyticsEngineDataPoint[] = [];
  const env: BeaconEnv = {
    AE: {
      writeDataPoint(dp) {
        if (dp) waeWrites.push(dp);
      },
    },
  };

  for (const ua of [
    'Googlebot/2.1 (+http://www.google.com/bot.html)',
    'Mozilla/5.0 HeadlessChrome/135.0.0.0',
    'curl/8.7.1',
  ]) {
    const res = await worker.fetch(
      makeBeaconRequest(JSON.stringify({ ...VALID_PAYLOAD, syn: 1 }), { 'user-agent': ua }),
      env,
    );
    assert.equal(res.status, 204);
    assert.equal(waeWrites.length, 0, `Expected zero writes for UA ${ua}`);
  }

  const synRes = await worker.fetch(
    makeBeaconRequest(JSON.stringify({ ...VALID_PAYLOAD, syn: 1 }), {
      'user-agent': 'Mozilla/5.0 HeadlessChrome/135.0.0.0',
    }),
    { ...env, ALLOW_SYNTHETIC: '1' },
  );
  assert.equal(synRes.status, 204);
  assert.equal(waeWrites.length, 1);
});

void test('rejects non-POST methods, wrong routes, and cross-origin requests', async () => {
  const waeWrites: AnalyticsEngineDataPoint[] = [];
  const env: BeaconEnv = {
    AE: {
      writeDataPoint(dp) {
        if (dp) waeWrites.push(dp);
      },
    },
  };

  const getRes = await worker.fetch(makeBeaconRequest('', {}, 'GET'), env);
  assert.equal(getRes.status, 405);
  assert.equal(getRes.headers.get('allow'), 'POST');

  const notFoundRes = await worker.fetch(
    makeBeaconRequest(JSON.stringify(VALID_PAYLOAD), {}, 'POST', 'https://tothedata.org/other'),
    env,
  );
  assert.equal(notFoundRes.status, 404);

  const crossOriginRes = await worker.fetch(
    makeBeaconRequest(JSON.stringify(VALID_PAYLOAD), { origin: 'https://evil.example' }),
    env,
  );
  assert.equal(crossOriginRes.status, 403);

  const crossSiteFetchRes = await worker.fetch(
    makeBeaconRequest(JSON.stringify(VALID_PAYLOAD), { 'sec-fetch-site': 'cross-site' }),
    env,
  );
  assert.equal(crossSiteFetchRes.status, 403);

  const missingOriginRes = await worker.fetch(
    new Request('https://tothedata.org/_v/e', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      },
      body: JSON.stringify(VALID_PAYLOAD),
    }),
    env,
  );
  assert.equal(missingOriginRes.status, 403);
  assert.equal(await missingOriginRes.text(), 'missing_origin');
  assert.equal(missingOriginRes.headers.get('cache-control'), 'no-store');
  assert.equal(missingOriginRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(missingOriginRes.headers.get('cross-origin-resource-policy'), 'same-origin');

  const emptyOriginRes = await worker.fetch(
    makeBeaconRequest(JSON.stringify(VALID_PAYLOAD), { origin: '' }),
    env,
  );
  assert.equal(emptyOriginRes.status, 403);
  assert.equal(await emptyOriginRes.text(), 'missing_origin');

  const missingUaRes = await worker.fetch(
    new Request('https://tothedata.org/_v/e', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://tothedata.org',
      },
      body: JSON.stringify(VALID_PAYLOAD),
    }),
    env,
  );
  assert.equal(missingUaRes.status, 403);
  assert.equal(await missingUaRes.text(), 'missing_user_agent');
  assert.equal(missingUaRes.headers.get('cache-control'), 'no-store');
  assert.equal(missingUaRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(missingUaRes.headers.get('cross-origin-resource-policy'), 'same-origin');

  for (const emptyUa of ['', '   ']) {
    const emptyUaRes = await worker.fetch(
      makeBeaconRequest(JSON.stringify(VALID_PAYLOAD), { 'user-agent': emptyUa }),
      env,
    );
    assert.equal(emptyUaRes.status, 403);
    assert.equal(await emptyUaRes.text(), 'missing_user_agent');
  }

  assert.equal(waeWrites.length, 0);
});

void test('rejects PII keys, emails, query strings, raw IPs, and oversized payloads', async () => {
  const piiCases = [
    { ...VALID_PAYLOAD, email: 'user@example.com' },
    { ...VALID_PAYLOAD, label: 'user@example.com' },
    { ...VALID_PAYLOAD, path: '/projects/ckan-mcp-server/?search=secret' },
    { ...VALID_PAYLOAD, label: '192.168.1.42' },
    { ...VALID_PAYLOAD, ref_host: 'google.com/search?q=ruchir' },
    { ...VALID_PAYLOAD, ua: 'Mozilla/5.0' },
  ];

  for (const bad of piiCases) {
    const res = await worker.fetch(makeBeaconRequest(JSON.stringify(bad)));
    assert.equal(res.status, 400, `Expected 400 for PII payload ${JSON.stringify(bad)}`);
  }

  const oversized = JSON.stringify({
    ...VALID_PAYLOAD,
    label: 'a'.repeat(MAX_BEACON_BYTES),
  });
  const bigRes = await worker.fetch(makeBeaconRequest(oversized));
  assert.equal(bigRes.status, 413);
});

void test('prebuilt Cloudflare Worker output bundle exists and serves verified beacon responses', async () => {
  const outRoot = resolve(process.cwd(), 'workers/beacon/.cloudflare/output/v1');
  const workerConfigPath = resolve(outRoot, 'workers/default/worker.config.json');
  const bundleEntryPath = resolve(outRoot, 'workers/default/bundle/index.js');

  assert.ok(
    existsSync(workerConfigPath),
    'Missing prebuilt worker.config.json (run npm run build:beacon-worker)',
  );
  assert.ok(
    existsSync(bundleEntryPath),
    'Missing prebuilt bundle/index.js (run npm run build:beacon-worker)',
  );

  const workerConfig = JSON.parse(readFileSync(workerConfigPath, 'utf8'));
  assert.equal(workerConfig.name, 'tothedata-beacon');
  assert.equal(workerConfig.domains, undefined);
  assert.deepEqual(workerConfig.triggers, [
    { type: 'fetch', pattern: 'tothedata.org/_v/e*', zone: 'tothedata.org' },
  ]);
  assert.deepEqual(workerConfig.env, {
    AE: { type: 'analytics-engine-dataset', name: 'tothedata_web_events' },
  });
  assert.equal(workerConfig.manifest?.mainModule, 'index.js');

  const bundledMod = (await import(pathToFileURL(bundleEntryPath).href)) as {
    default: { fetch: (req: Request, env?: BeaconEnv) => Promise<Response> };
  };

  const waeWrites: AnalyticsEngineDataPoint[] = [];
  const env: BeaconEnv = {
    AE: {
      writeDataPoint(dp) {
        if (dp) waeWrites.push(dp);
      },
    },
  };

  const okRes = await bundledMod.default.fetch(
    makeBeaconRequest(JSON.stringify(VALID_PAYLOAD)),
    env,
  );
  assert.equal(okRes.status, 204);
  assert.equal(okRes.headers.get('cache-control'), 'no-store');
  assert.equal(waeWrites.length, 1);
  assert.equal(waeWrites[0].blobs?.[0], 'page_view');

  const gpcRes = await bundledMod.default.fetch(
    makeBeaconRequest(JSON.stringify(VALID_PAYLOAD), { 'sec-gpc': '1' }),
    env,
  );
  assert.equal(gpcRes.status, 204);
  assert.equal(waeWrites.length, 1);

  const getRes = await bundledMod.default.fetch(makeBeaconRequest('', {}, 'GET'), env);
  assert.equal(getRes.status, 405);

  const bundledMissingOrigin = await bundledMod.default.fetch(
    new Request('https://tothedata.org/_v/e', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      },
      body: JSON.stringify(VALID_PAYLOAD),
    }),
    env,
  );
  assert.equal(bundledMissingOrigin.status, 403);
  assert.equal(await bundledMissingOrigin.text(), 'missing_origin');
  assert.equal(waeWrites.length, 1);

  const bundledMissingUa = await bundledMod.default.fetch(
    new Request('https://tothedata.org/_v/e', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://tothedata.org',
      },
      body: JSON.stringify(VALID_PAYLOAD),
    }),
    env,
  );
  assert.equal(bundledMissingUa.status, 403);
  assert.equal(await bundledMissingUa.text(), 'missing_user_agent');
  assert.equal(waeWrites.length, 1);
});
