import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  MAX_BEACON_BYTES,
  utf8ByteLength,
  type AnalyticsEngineDataPoint,
  type BeaconEnv,
} from '../src/collector.ts';
import worker from '../src/index.ts';

const BASE_PAYLOAD = {
  v: 1,
  event: 'page_view',
  path: '/episodes/ep04-1987-zombie-permits/',
  landing_path: '/episodes/ep04-1987-zombie-permits/',
  route_group: 'civic_atlas',
  entity_id: 'ep04-1987-zombie-permits',
  action: 'load',
  label: 'civic_atlas',
  vp: 'desktop',
  syn: 0,
};

function makeRequest(body: string, headers: Record<string, string> = {}): Request {
  return new Request('https://tothedata.org/_v/e', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://tothedata.org',
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      ...headers,
    },
    body,
  });
}

void test('accepts exact 512-byte UTF-8 payload and rejects 513-byte payload', async () => {
  const scaffold = {
    ...BASE_PAYLOAD,
    route_group: 'project_case_study',
    entity_id: 'ckan-mcp-server-entity-1234',
    action: 'slider_commit_1234',
    utm_source: 'instagram',
    utm_medium: 'pinned_comment',
    utm_campaign: 'ep04-1987-zombie-permits-1234567890',
    utm_content: 'pinned_comment_slot_1234567890',
    ref_host: 'www.instagram.com',
    sid: '0123456789abcdef',
    val: 90,
    label: '',
  };
  const padLen = MAX_BEACON_BYTES - utf8ByteLength(JSON.stringify(scaffold));
  assert.ok(padLen >= 1 && padLen <= 64);

  const exact512 = JSON.stringify({ ...scaffold, label: 'a'.repeat(padLen) });
  assert.equal(utf8ByteLength(exact512), 512);
  const waeWrites: AnalyticsEngineDataPoint[] = [];
  const env: BeaconEnv = {
    AE: {
      writeDataPoint(dp) {
        if (dp) waeWrites.push(dp);
      },
    },
  };

  const res512 = await worker.fetch(makeRequest(exact512), env);
  assert.equal(res512.status, 204);
  assert.equal(waeWrites.length, 1);

  const exact513 = JSON.stringify({ ...scaffold, label: 'a'.repeat(padLen + 1) });
  assert.equal(utf8ByteLength(exact513), 513);
  const res513 = await worker.fetch(makeRequest(exact513), env);
  assert.equal(res513.status, 413);
  assert.equal(waeWrites.length, 1);
});

void test('rejects prototype pollution keys and malformed JSON payloads', async () => {
  for (const raw of [
    '',
    '{',
    '[]',
    'null',
    `${JSON.stringify(BASE_PAYLOAD).slice(0, -1)},"__proto__":{"polluted":true}}`,
    `${JSON.stringify(BASE_PAYLOAD).slice(0, -1)},"constructor":{"prototype":{"polluted":true}}}`,
  ]) {
    const res = await worker.fetch(makeRequest(raw));
    assert.equal(res.status, 400);
  }
});

void test('honors Sec-GPC: 1 regardless of header casing and allows stateless sid omission', async () => {
  for (const headerName of ['Sec-GPC', 'SEC-GPC', 'sec-gpc']) {
    const waeWrites: AnalyticsEngineDataPoint[] = [];
    const res = await worker.fetch(
      makeRequest(JSON.stringify(BASE_PAYLOAD), { [headerName]: '1' }),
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
  }

  for (const badSid of ['', '0123456789abcde', '0123456789abcdef0', '0123456789ABCDEF']) {
    const res = await worker.fetch(makeRequest(JSON.stringify({ ...BASE_PAYLOAD, sid: badSid })));
    assert.equal(res.status, 400);
  }
});

void test('suppresses or rejects spoofed syn=1 from non-bot UA when ALLOW_SYNTHETIC is unset', async () => {
  const waeWrites: AnalyticsEngineDataPoint[] = [];
  const res = await worker.fetch(makeRequest(JSON.stringify({ ...BASE_PAYLOAD, syn: 1 })), {
    AE: {
      writeDataPoint(dp) {
        if (dp) waeWrites.push(dp);
      },
    },
  });
  assert.ok(res.status === 204 || res.status === 400 || res.status === 403);
  assert.equal(
    waeWrites.length,
    0,
    'Spoofed syn=1 event must not write telemetry when ALLOW_SYNTHETIC is unset',
  );
});

void test('hardens owned-subdomain CORS allowlist and rejects wildcard or cross-site requests', async () => {
  const waeWrites: AnalyticsEngineDataPoint[] = [];
  const env: BeaconEnv = {
    ALLOWED_ORIGINS: 'https://tothedata.org, *',
    AE: {
      writeDataPoint(dp) {
        if (dp) waeWrites.push(dp);
      },
    },
  };

  const preflight = await worker.fetch(
    new Request('https://collect.tothedata.org/_v/e', {
      method: 'OPTIONS',
      headers: {
        origin: 'https://tothedata.org',
        'sec-fetch-site': 'same-site',
      },
    }),
    env,
  );
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), 'https://tothedata.org');
  assert.equal(preflight.headers.get('vary'), 'Origin');
  assert.equal(preflight.headers.get('access-control-allow-credentials'), null);
  assert.equal(preflight.headers.get('cross-origin-resource-policy'), 'same-site');

  const postAllowed = await worker.fetch(
    new Request('https://collect.tothedata.org/_v/e', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://tothedata.org',
        'sec-fetch-site': 'same-site',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      },
      body: JSON.stringify(BASE_PAYLOAD),
    }),
    env,
  );
  assert.equal(postAllowed.status, 204);
  assert.equal(postAllowed.headers.get('access-control-allow-origin'), 'https://tothedata.org');
  assert.equal(waeWrites.length, 1);

  const wildcardBypass = await worker.fetch(
    new Request('https://collect.tothedata.org/_v/e', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://untrusted.example',
        'sec-fetch-site': 'same-site',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      },
      body: JSON.stringify(BASE_PAYLOAD),
    }),
    env,
  );
  assert.equal(wildcardBypass.status, 403);

  const crossSiteBlocked = await worker.fetch(
    new Request('https://collect.tothedata.org/_v/e', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://tothedata.org',
        'sec-fetch-site': 'cross-site',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      },
      body: JSON.stringify(BASE_PAYLOAD),
    }),
    env,
  );
  assert.equal(crossSiteBlocked.status, 403);
  assert.equal(waeWrites.length, 1);
});

void test('requires non-empty Origin and User-Agent headers on POST /_v/e with zero writes', async () => {
  const waeWrites: AnalyticsEngineDataPoint[] = [];
  const d1Binds: unknown[][] = [];
  const env: BeaconEnv = {
    ALLOW_SYNTHETIC: '1',
    ALLOWED_ORIGINS: 'https://tothedata.org',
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

  // Missing Origin on direct POST (even with Sec-Fetch-Site: same-origin and valid UA)
  const missingOriginRes = await worker.fetch(
    new Request('https://tothedata.org/_v/e', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'sec-fetch-site': 'same-origin',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      },
      body: JSON.stringify(BASE_PAYLOAD),
    }),
    env,
  );
  assert.equal(missingOriginRes.status, 403);
  assert.equal(await missingOriginRes.text(), 'missing_origin');
  assert.equal(missingOriginRes.headers.get('cache-control'), 'no-store');
  assert.equal(missingOriginRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(missingOriginRes.headers.get('cross-origin-resource-policy'), 'same-origin');

  // Empty / whitespace Origin
  for (const emptyOrigin of ['', '   ']) {
    const res = await worker.fetch(
      makeRequest(JSON.stringify(BASE_PAYLOAD), { origin: emptyOrigin }),
      env,
    );
    assert.equal(res.status, 403);
    assert.equal(await res.text(), 'missing_origin');
  }

  // Opaque Origin: null
  const opaqueOriginRes = await worker.fetch(
    makeRequest(JSON.stringify(BASE_PAYLOAD), { origin: 'null' }),
    env,
  );
  assert.equal(opaqueOriginRes.status, 403);

  // Missing / empty / whitespace User-Agent (even with ALLOW_SYNTHETIC=1 and syn=1)
  const missingUaRes = await worker.fetch(
    new Request('https://tothedata.org/_v/e', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://tothedata.org',
      },
      body: JSON.stringify({ ...BASE_PAYLOAD, syn: 1 }),
    }),
    env,
  );
  assert.equal(missingUaRes.status, 403);
  assert.equal(await missingUaRes.text(), 'missing_user_agent');
  assert.equal(missingUaRes.headers.get('cache-control'), 'no-store');
  assert.equal(missingUaRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(missingUaRes.headers.get('cross-origin-resource-policy'), 'same-origin');

  for (const emptyUa of ['', '   ']) {
    const res = await worker.fetch(
      makeRequest(JSON.stringify({ ...BASE_PAYLOAD, syn: 1 }), { 'user-agent': emptyUa }),
      env,
    );
    assert.equal(res.status, 403);
    assert.equal(await res.text(), 'missing_user_agent');
  }

  // Missing User-Agent on ALLOWED_ORIGINS subdomain collector
  const subdomainMissingUaRes = await worker.fetch(
    new Request('https://collect.tothedata.org/_v/e', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://tothedata.org',
        'sec-fetch-site': 'same-site',
      },
      body: JSON.stringify(BASE_PAYLOAD),
    }),
    env,
  );
  assert.equal(subdomainMissingUaRes.status, 403);
  assert.equal(await subdomainMissingUaRes.text(), 'missing_user_agent');

  // OPTIONS preflight without Origin is also rejected
  const optionsNoOriginRes = await worker.fetch(
    new Request('https://collect.tothedata.org/_v/e', {
      method: 'OPTIONS',
    }),
    env,
  );
  assert.equal(optionsNoOriginRes.status, 403);
  assert.equal(await optionsNoOriginRes.text(), 'missing_origin');

  // Non-POST GET without Origin/User-Agent still yields 405
  const getNoHeadersRes = await worker.fetch(
    new Request('https://tothedata.org/_v/e', { method: 'GET' }),
    env,
  );
  assert.equal(getNoHeadersRes.status, 405);
  assert.equal(getNoHeadersRes.headers.get('allow'), 'POST');

  // Bot UA with valid Origin still silently drops with 204 (not 403) when syn=0
  const botUaRes = await worker.fetch(
    makeRequest(JSON.stringify(BASE_PAYLOAD), { 'user-agent': 'curl/8.7.1' }),
    env,
  );
  assert.equal(botUaRes.status, 204);

  // Sec-GPC: 1 with valid Origin and non-empty User-Agent returns 204 with zero writes
  const gpcRes = await worker.fetch(
    makeRequest(JSON.stringify(BASE_PAYLOAD), { 'sec-gpc': '1' }),
    env,
  );
  assert.equal(gpcRes.status, 204);

  assert.equal(waeWrites.length, 0);
  assert.equal(d1Binds.length, 0);
});

void test('rejects chunked ReadableStream body over 512 bytes without Content-Length and cancels early', async () => {
  let chunksPulled = 0;
  let cancelled = false;
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      chunksPulled += 1;
      if (chunksPulled > 100) {
        controller.close();
        return;
      }
      controller.enqueue(encoder.encode('a'.repeat(128)));
    },
    cancel() {
      cancelled = true;
    },
  });

  const req = new Request('https://tothedata.org/_v/e', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://tothedata.org',
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    },
    body: stream,
    duplex: 'half',
  } as RequestInit);
  assert.equal(req.headers.get('content-length'), null);

  const res = await worker.fetch(req);
  assert.equal(res.status, 413);
  assert.equal(await res.text(), 'payload_too_large');
  assert.equal(cancelled, true);
  assert.ok(
    chunksPulled <= 6,
    `Expected bounded stream reader to stop early, pulled ${chunksPulled} chunks`,
  );

  const emptyBodyReq = new Request('https://tothedata.org/_v/e', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://tothedata.org',
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    },
  });
  assert.equal(emptyBodyReq.body, null);
  const emptyRes = await worker.fetch(emptyBodyReq);
  assert.equal(emptyRes.status, 400);
});

void test('rejects phone numbers, Canadian postal codes, and IPv6/IPv4 literals without false positives', async () => {
  const hostilePayloads = [
    { ...BASE_PAYLOAD, label: '416-555-0199' },
    { ...BASE_PAYLOAD, label: 'M5V2T6' },
    { ...BASE_PAYLOAD, label: '2001:db8::1' },
    { ...BASE_PAYLOAD, label: 'fe80::1' },
    { ...BASE_PAYLOAD, label: '[::1]' },
    { ...BASE_PAYLOAD, entity_id: '416.555.0199' },
    { ...BASE_PAYLOAD, action: 'm5v-2t6' },
    { ...BASE_PAYLOAD, utm_campaign: '416-555-0199' },
    { ...BASE_PAYLOAD, utm_content: 'm5v2t6' },
    { ...BASE_PAYLOAD, ref_host: '192.168.1.5' },
    { ...BASE_PAYLOAD, ref_host: '[::1]' },
    { ...BASE_PAYLOAD, ref_host: '2001:db8::1' },
  ];

  for (const payload of hostilePayloads) {
    const res = await worker.fetch(makeRequest(JSON.stringify(payload)));
    assert.equal(res.status, 400, `Expected 400 for hostile payload ${JSON.stringify(payload)}`);
  }

  const validPayloads = [
    {
      ...BASE_PAYLOAD,
      path: '/projects/ckan-mcp-server/',
      landing_path: '/episodes/ep04-1987-zombie-permits/',
      entity_id: 'ep04-1987-zombie-permits',
      action: 'load',
      label: '2026-12-27',
      utm_campaign: 'ep04-1987-zombie-permits',
      ref_host: 'www.instagram.com',
    },
    {
      ...BASE_PAYLOAD,
      label: 'ward:14',
      entity_id: '2026-12-27',
    },
  ];

  for (const payload of validPayloads) {
    const res = await worker.fetch(makeRequest(JSON.stringify(payload)));
    assert.equal(res.status, 204, `Expected 204 for valid payload ${JSON.stringify(payload)}`);
  }
});

void test('prebuilt beacon and redirect artifacts enforce privacy-safe observability and omit accountId', () => {
  const beaconOutRoot = resolve(process.cwd(), 'workers/beacon/.cloudflare/output/v1');
  const beaconWorkerConfigPath = resolve(beaconOutRoot, 'workers/default/worker.config.json');
  const beaconRootConfigPath = resolve(beaconOutRoot, 'config.json');
  assert.ok(existsSync(beaconWorkerConfigPath), 'Missing prebuilt beacon worker.config.json');
  assert.ok(existsSync(beaconRootConfigPath), 'Missing prebuilt beacon config.json');

  const beaconWorkerConfig = JSON.parse(readFileSync(beaconWorkerConfigPath, 'utf8'));
  assert.equal(beaconWorkerConfig.observability?.enabled, true);
  assert.equal(beaconWorkerConfig.observability?.redactQueryString, true);
  assert.equal(beaconWorkerConfig.observability?.logs?.enabled, true);
  assert.equal(beaconWorkerConfig.observability?.logs?.invocationLogs, false);
  assert.equal(beaconWorkerConfig.observability?.logs?.headSamplingRate, 0.1);
  assert.equal(beaconWorkerConfig.observability?.traces?.enabled, false);
  assert.equal(beaconWorkerConfig.observability?.issues?.enabled, true);

  const beaconRootConfig = JSON.parse(readFileSync(beaconRootConfigPath, 'utf8'));
  assert.equal(beaconRootConfig.settings?.accountId, undefined);

  const redirectOutRoot = resolve(process.cwd(), 'workers/redirect/.cloudflare/output/v1');
  const redirectWorkerConfigPath = resolve(redirectOutRoot, 'workers/default/worker.config.json');
  const redirectRootConfigPath = resolve(redirectOutRoot, 'config.json');
  assert.ok(existsSync(redirectWorkerConfigPath), 'Missing prebuilt redirect worker.config.json');
  assert.ok(existsSync(redirectRootConfigPath), 'Missing prebuilt redirect config.json');

  const redirectWorkerConfig = JSON.parse(readFileSync(redirectWorkerConfigPath, 'utf8'));
  assert.equal(redirectWorkerConfig.observability?.enabled, true);
  assert.equal(redirectWorkerConfig.observability?.redactQueryString, true);
  assert.equal(redirectWorkerConfig.observability?.logs?.enabled, true);
  assert.equal(redirectWorkerConfig.observability?.logs?.invocationLogs, false);
  assert.equal(redirectWorkerConfig.observability?.logs?.headSamplingRate, 0.1);
  assert.equal(redirectWorkerConfig.observability?.traces?.enabled, false);
  assert.equal(redirectWorkerConfig.observability?.issues?.enabled, true);

  const redirectRootConfig = JSON.parse(readFileSync(redirectRootConfigPath, 'utf8'));
  assert.equal(redirectRootConfig.settings?.accountId, undefined);
});
