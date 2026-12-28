export type BeaconEventName =
  | 'page_view'
  | 'carousel_step'
  | 'lab_interact'
  | 'atlas_interact'
  | 'palette_use'
  | 'copy_markdown'
  | 'diagram_zoom'
  | 'outbound_click'
  | 'file_download'
  | 'scroll_depth'
  | 'theme_toggle';

export type RouteGroup =
  | 'home'
  | 'portfolio'
  | 'project_case_study'
  | 'writing'
  | 'resume'
  | 'civic_atlas'
  | 'legal'
  | 'other';

export type ViewportBucket = 'mobile' | 'tablet' | 'desktop';

export interface BeaconRecord {
  v: 1;
  event: BeaconEventName;
  path: string;
  landing_path: string;
  route_group: RouteGroup;
  entity_id: string;
  action: string;
  label: string;
  val?: number;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  ref_host?: string;
  sid?: string;
  vp: ViewportBucket;
  syn: 0 | 1;
}

export interface AnalyticsEngineDataPoint {
  blobs?: string[];
  doubles?: number[];
  indexes?: string[];
}

export interface AnalyticsEngineDataset {
  writeDataPoint(event?: AnalyticsEngineDataPoint): void;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  run(): Promise<unknown>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface BeaconEnv {
  AE?: AnalyticsEngineDataset;
  DB?: D1Database;
  ALLOW_SYNTHETIC?: string;
  ALLOWED_ORIGINS?: string;
}

export interface NdjsonBeaconRecord extends BeaconRecord {
  ts: string;
  country: string;
}

export interface CollectHooks {
  onRecord?: (record: NdjsonBeaconRecord, wae: AnalyticsEngineDataPoint) => void;
  onSuppressed?: (reason: 'gpc' | 'bot') => void;
}

type RequestWithCf = Request & { cf?: { country?: string } };

export const MAX_BEACON_BYTES = 512;

const VALID_EVENTS: ReadonlySet<string> = new Set([
  'page_view',
  'carousel_step',
  'lab_interact',
  'atlas_interact',
  'palette_use',
  'copy_markdown',
  'diagram_zoom',
  'outbound_click',
  'file_download',
  'scroll_depth',
  'theme_toggle',
]);

const VALID_ROUTE_GROUPS: ReadonlySet<string> = new Set([
  'home',
  'portfolio',
  'project_case_study',
  'writing',
  'resume',
  'civic_atlas',
  'legal',
  'other',
]);

const VALID_VIEWPORTS: ReadonlySet<string> = new Set(['mobile', 'tablet', 'desktop']);

const ALLOWED_KEYS: ReadonlySet<string> = new Set([
  'v',
  'event',
  'path',
  'landing_path',
  'route_group',
  'entity_id',
  'action',
  'label',
  'val',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'ref_host',
  'sid',
  'vp',
  'syn',
]);

const UTM_SHORT_RE = /^[a-z0-9_-]{1,32}$/;
const UTM_LONG_RE = /^[a-z0-9_-]{1,64}$/;
const HEX16_RE = /^[0-9a-f]{16}$/;
const HOSTNAME_RE = /^[a-z0-9.-]{1,64}$/;
const PATH_RE = /^\/[A-Za-z0-9/_.-]{0,127}$/;
const SAFE_TOKEN_RE = /^[A-Za-z0-9_.:/-]{1,64}$/;

const EMAIL_PII_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const IPV4_PII_RE = /\b(?:\d{1,3}\.){3}\d{1,3}\b/;
const IPV6_PII_RE =
  /\[[0-9a-f.]*:[0-9a-f:.]*\]|(?:^|[^0-9a-z])(?:(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}|(?:[0-9a-f]{1,4}:){1,6}:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,5}|(?:[0-9a-f]{1,4}:){1,7}:|:(?::[0-9a-f]{1,4}){1,7})(?:$|[^0-9a-z])/i;
const PHONE_PII_RE = /(?:^|[^0-9])(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}(?:$|[^0-9])/;
const CA_POSTAL_PII_RE = /\b[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z][\s-]?\d[ABCEGHJ-NPRSTV-Z]\d\b/i;
const NUMERIC_HOST_RE = /^\d+(?:\.\d+)*$/;
const QUERY_OR_FRAGMENT_RE = /[?&#=]/;

const BOT_UA_RE =
  /\b(bot|crawler|spider|headlesschrome|playwright|lighthouse|curl|python|wget|fetch|http-client|slurp|bingpreview|bytespider|gptbot|claudebot|anthropic-ai|ccbot|semrush|ahrefs)\b/i;

const SECURITY_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

export function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x80) {
      bytes += 1;
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

function hasPiiPattern(value: string): boolean {
  return (
    EMAIL_PII_RE.test(value) ||
    IPV4_PII_RE.test(value) ||
    IPV6_PII_RE.test(value) ||
    PHONE_PII_RE.test(value) ||
    CA_POSTAL_PII_RE.test(value) ||
    QUERY_OR_FRAGMENT_RE.test(value)
  );
}

export async function readBoundedText(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; text: string } | { ok: false; reason: 'payload_too_large' }> {
  if (request.body === null) {
    return { ok: true, text: '' };
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let totalBytes = 0;
  let text = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (!value || value.byteLength === 0) {
        continue;
      }
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel('payload_too_large');
        return { ok: false, reason: 'payload_too_large' };
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally {
    reader.releaseLock();
  }

  if (utf8ByteLength(text) > maxBytes) {
    return { ok: false, reason: 'payload_too_large' };
  }

  return { ok: true, text };
}

function beaconResponse(status: number, body?: string, extraHeaders?: Record<string, string>) {
  return new Response(body ?? null, {
    status,
    headers: {
      ...SECURITY_HEADERS,
      ...(extraHeaders ?? {}),
    },
  });
}

export function validateBeaconPayload(
  rawText: string,
): { ok: true; record: BeaconRecord } | { ok: false; reason: string } {
  if (!rawText || utf8ByteLength(rawText) > MAX_BEACON_BYTES) {
    return { ok: false, reason: 'payload_size_invalid' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, reason: 'invalid_json' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, reason: 'expected_json_object' };
  }

  const obj = parsed as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (!ALLOWED_KEYS.has(key)) {
      return { ok: false, reason: `disallowed_field:${key}` };
    }
  }

  if (obj.v !== 1) {
    return { ok: false, reason: 'unsupported_schema_version' };
  }

  if (typeof obj.event !== 'string' || !VALID_EVENTS.has(obj.event)) {
    return { ok: false, reason: 'invalid_event' };
  }

  if (typeof obj.route_group !== 'string' || !VALID_ROUTE_GROUPS.has(obj.route_group)) {
    return { ok: false, reason: 'invalid_route_group' };
  }

  if (typeof obj.vp !== 'string' || !VALID_VIEWPORTS.has(obj.vp)) {
    return { ok: false, reason: 'invalid_viewport' };
  }

  if (obj.syn !== 0 && obj.syn !== 1) {
    return { ok: false, reason: 'invalid_syn' };
  }

  if (
    typeof obj.path !== 'string' ||
    !PATH_RE.test(obj.path) ||
    obj.path.includes('..') ||
    hasPiiPattern(obj.path)
  ) {
    return { ok: false, reason: 'invalid_path' };
  }

  if (
    typeof obj.landing_path !== 'string' ||
    !PATH_RE.test(obj.landing_path) ||
    obj.landing_path.includes('..') ||
    hasPiiPattern(obj.landing_path)
  ) {
    return { ok: false, reason: 'invalid_landing_path' };
  }

  if (
    typeof obj.entity_id !== 'string' ||
    !SAFE_TOKEN_RE.test(obj.entity_id) ||
    hasPiiPattern(obj.entity_id)
  ) {
    return { ok: false, reason: 'invalid_entity_id' };
  }

  if (
    typeof obj.action !== 'string' ||
    obj.action.length === 0 ||
    obj.action.length > 48 ||
    !SAFE_TOKEN_RE.test(obj.action) ||
    hasPiiPattern(obj.action)
  ) {
    return { ok: false, reason: 'invalid_action' };
  }

  if (
    typeof obj.label !== 'string' ||
    obj.label.length > 64 ||
    (obj.label.length > 0 && (!SAFE_TOKEN_RE.test(obj.label) || hasPiiPattern(obj.label)))
  ) {
    return { ok: false, reason: 'invalid_label' };
  }

  if (obj.val !== undefined && (typeof obj.val !== 'number' || !Number.isFinite(obj.val))) {
    return { ok: false, reason: 'invalid_val' };
  }

  if (
    obj.utm_source !== undefined &&
    (typeof obj.utm_source !== 'string' ||
      !UTM_SHORT_RE.test(obj.utm_source) ||
      hasPiiPattern(obj.utm_source))
  ) {
    return { ok: false, reason: 'invalid_utm_source' };
  }

  if (
    obj.utm_medium !== undefined &&
    (typeof obj.utm_medium !== 'string' ||
      !UTM_SHORT_RE.test(obj.utm_medium) ||
      hasPiiPattern(obj.utm_medium))
  ) {
    return { ok: false, reason: 'invalid_utm_medium' };
  }

  if (
    obj.utm_campaign !== undefined &&
    (typeof obj.utm_campaign !== 'string' ||
      !UTM_LONG_RE.test(obj.utm_campaign) ||
      hasPiiPattern(obj.utm_campaign))
  ) {
    return { ok: false, reason: 'invalid_utm_campaign' };
  }

  if (
    obj.utm_content !== undefined &&
    (typeof obj.utm_content !== 'string' ||
      !UTM_LONG_RE.test(obj.utm_content) ||
      hasPiiPattern(obj.utm_content))
  ) {
    return { ok: false, reason: 'invalid_utm_content' };
  }

  if (
    obj.ref_host !== undefined &&
    (typeof obj.ref_host !== 'string' ||
      (obj.ref_host.length > 0 &&
        (!HOSTNAME_RE.test(obj.ref_host) ||
          obj.ref_host.includes('..') ||
          obj.ref_host.startsWith('.') ||
          obj.ref_host.endsWith('.') ||
          obj.ref_host.startsWith('-') ||
          obj.ref_host.endsWith('-') ||
          NUMERIC_HOST_RE.test(obj.ref_host) ||
          hasPiiPattern(obj.ref_host))))
  ) {
    return { ok: false, reason: 'invalid_ref_host' };
  }

  if (obj.sid !== undefined && (typeof obj.sid !== 'string' || !HEX16_RE.test(obj.sid))) {
    return { ok: false, reason: 'invalid_sid' };
  }

  const record: BeaconRecord = {
    v: 1,
    event: obj.event as BeaconEventName,
    path: obj.path,
    landing_path: obj.landing_path,
    route_group: obj.route_group as RouteGroup,
    entity_id: obj.entity_id,
    action: obj.action,
    label: obj.label,
    vp: obj.vp as ViewportBucket,
    syn: obj.syn,
    ...(obj.val !== undefined ? { val: obj.val } : {}),
    ...(obj.utm_source !== undefined ? { utm_source: obj.utm_source } : {}),
    ...(obj.utm_medium !== undefined ? { utm_medium: obj.utm_medium } : {}),
    ...(obj.utm_campaign !== undefined ? { utm_campaign: obj.utm_campaign } : {}),
    ...(obj.utm_content !== undefined ? { utm_content: obj.utm_content } : {}),
    ...(obj.ref_host ? { ref_host: obj.ref_host } : {}),
    ...(obj.sid !== undefined ? { sid: obj.sid } : {}),
  };

  return { ok: true, record };
}

export function toWaeDataPoint(
  record: BeaconRecord,
  country: string,
  tsMs = Date.now(),
): AnalyticsEngineDataPoint {
  const indexKey = (record.utm_campaign || record.route_group || 'portfolio').slice(0, 96);
  return {
    indexes: [indexKey],
    blobs: [
      record.event,
      record.path,
      record.landing_path,
      record.route_group,
      record.entity_id,
      record.action,
      record.label,
      record.utm_source ?? '',
      record.utm_medium ?? '',
      record.utm_campaign ?? '',
      record.utm_content ?? '',
      record.ref_host ?? '',
      record.vp,
      country,
      record.sid ?? '',
    ],
    doubles: [record.v, record.val ?? 0, record.syn, tsMs],
  };
}

export function toNdjsonRecord(
  record: BeaconRecord,
  country: string,
  tsMs = Date.now(),
): NdjsonBeaconRecord {
  return {
    ...record,
    ts: new Date(tsMs).toISOString(),
    country,
  };
}

export function toD1StatementParams(
  record: BeaconRecord,
  country: string,
  tsMs = Date.now(),
): unknown[] {
  return [
    new Date(tsMs).toISOString(),
    record.event,
    record.path,
    record.landing_path,
    record.route_group,
    record.entity_id,
    record.action,
    record.label,
    record.val ?? null,
    record.utm_source ?? '',
    record.utm_medium ?? '',
    record.utm_campaign ?? '',
    record.utm_content ?? '',
    record.ref_host ?? '',
    record.sid ?? '',
    record.vp,
    country,
    record.syn,
  ];
}

function resolveOriginPolicy(
  request: Request,
  url: URL,
  env?: BeaconEnv,
):
  | { allowed: true; corsHeaders: Record<string, string> }
  | { allowed: false; reason: 'missing_origin' | 'Forbidden' } {
  const secFetchSite = request.headers.get('sec-fetch-site');
  if (secFetchSite === 'cross-site') {
    return { allowed: false, reason: 'Forbidden' };
  }

  const origin = request.headers.get('origin')?.trim() ?? '';
  if (!origin) {
    return { allowed: false, reason: 'missing_origin' };
  }

  if (origin === url.origin) {
    return { allowed: true, corsHeaders: {} };
  }

  if (env?.ALLOWED_ORIGINS) {
    const allowed = env.ALLOWED_ORIGINS.split(',')
      .map((item) => item.trim())
      .filter((item) => item !== '*' && /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(item));
    if (allowed.includes(origin)) {
      return {
        allowed: true,
        corsHeaders: {
          'Access-Control-Allow-Origin': origin,
          Vary: 'Origin',
          'Cross-Origin-Resource-Policy': 'same-site',
        },
      };
    }
  }

  return { allowed: false, reason: 'Forbidden' };
}

export async function handleBeaconRequest(
  request: Request,
  env: BeaconEnv = {},
  hooks: CollectHooks = {},
): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname !== '/_v/e' && url.pathname !== '/_v/e/') {
    return beaconResponse(404, 'Not Found');
  }

  const originPolicy = resolveOriginPolicy(request, url, env);
  if (request.method === 'OPTIONS') {
    if (!originPolicy.allowed) {
      return beaconResponse(403, originPolicy.reason);
    }
    if (!originPolicy.corsHeaders['Access-Control-Allow-Origin']) {
      return beaconResponse(405, 'Method Not Allowed', { Allow: 'POST' });
    }
    return beaconResponse(204, undefined, {
      ...originPolicy.corsHeaders,
      'Access-Control-Allow-Methods': 'POST',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    });
  }

  if (request.method !== 'POST') {
    return beaconResponse(405, 'Method Not Allowed', { Allow: 'POST' });
  }

  if (!originPolicy.allowed) {
    return beaconResponse(403, originPolicy.reason);
  }

  const extraHeaders = originPolicy.corsHeaders;

  const ua = request.headers.get('user-agent')?.trim() ?? '';
  if (!ua) {
    return beaconResponse(403, 'missing_user_agent', extraHeaders);
  }

  // Respect Global Privacy Control unconditionally with zero telemetry stored.
  if (request.headers.get('sec-gpc') === '1') {
    hooks.onSuppressed?.('gpc');
    return beaconResponse(204, undefined, extraHeaders);
  }

  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BEACON_BYTES) {
      return beaconResponse(413, 'payload_too_large', extraHeaders);
    }
  }

  const bodyResult = await readBoundedText(request, MAX_BEACON_BYTES);
  if (!bodyResult.ok) {
    return beaconResponse(413, bodyResult.reason, extraHeaders);
  }

  const validation = validateBeaconPayload(bodyResult.text);
  if (!validation.ok) {
    return beaconResponse(400, validation.reason, extraHeaders);
  }

  const allowSynthetic = env.ALLOW_SYNTHETIC === '1' && validation.record.syn === 1;
  if (validation.record.syn === 1 && env.ALLOW_SYNTHETIC !== '1') {
    hooks.onSuppressed?.('bot');
    return beaconResponse(204, undefined, extraHeaders);
  }
  if (BOT_UA_RE.test(ua) && !allowSynthetic) {
    hooks.onSuppressed?.('bot');
    return beaconResponse(204, undefined, extraHeaders);
  }

  const rawCountry = (request as RequestWithCf).cf?.country;
  const country =
    typeof rawCountry === 'string' && /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : 'XX';
  const tsMs = Date.now();
  const waePoint = toWaeDataPoint(validation.record, country, tsMs);
  const ndjsonRecord = toNdjsonRecord(validation.record, country, tsMs);

  if (env.AE) {
    env.AE.writeDataPoint(waePoint);
  }

  if (env.DB) {
    const params = toD1StatementParams(validation.record, country, tsMs);
    await env.DB.prepare(
      'INSERT INTO web_events (ts, event, path, landing_path, route_group, entity_id, action, label, val, utm_source, utm_medium, utm_campaign, utm_content, ref_host, sid, vp, country, syn) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
      .bind(...params)
      .run();
  }

  hooks.onRecord?.(ndjsonRecord, waePoint);
  return beaconResponse(204, undefined, extraHeaders);
}
