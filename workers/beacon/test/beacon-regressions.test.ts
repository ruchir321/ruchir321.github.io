import assert from 'node:assert/strict';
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
