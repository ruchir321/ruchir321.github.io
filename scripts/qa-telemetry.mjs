/* global document, window, sessionStorage, localStorage, performance, URL, Buffer, Request, navigator, fetch */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';
import { handleBeaconRequest, MAX_BEACON_BYTES } from '../workers/beacon/src/collector.ts';

const DIST_DIR = resolve(process.cwd(), 'dist');
const HEADERS_PATH = resolve(process.cwd(), 'public/_headers');
const HOME_JS_BUDGET_BYTES = 95 * 1024;
const ALLOWED_EVENT_KEYS = new Set([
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
  'ts',
  'country',
]);
const FORBIDDEN_PII_KEYS = new Set(['email', 'ip', 'ua', 'user_agent', 'query', 'search', 'q']);
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const IPV4_RE = /\b(?:\d{1,3}\.){3}\d{1,3}\b/;
const EASY_PRIVACY_BLOCK_RE =
  /(\/analytics|\/collect|\/gtag|cloudflareinsights\.com|umami|plausible|google-analytics\.com|googletagmanager\.com)/i;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.pdf': 'application/pdf',
  '.wasm': 'application/wasm',
};

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function parseArgs(argv) {
  let exportNdjsonPath = null;
  let scenario = 'all';
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--export-ndjson') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        console.error('Missing file path after --export-ndjson');
        process.exit(1);
      }
      exportNdjsonPath = resolve(process.cwd(), next);
      i += 1;
    } else if (arg === '--scenario') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        console.error('Missing scenario name after --scenario');
        process.exit(1);
      }
      if (next !== 'all' && next !== 'e2e-ep04') {
        console.error(`Unsupported --scenario value: ${next}`);
        process.exit(1);
      }
      scenario = next;
      i += 1;
    } else {
      console.error(`Unrecognized argument: ${arg}`);
      process.exit(1);
    }
  }
  return { exportNdjsonPath, scenario };
}

function resolveBrowserExecutable() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    '/usr/bin/brave-browser',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

function parseHeadersRules(headersPath) {
  if (!existsSync(headersPath)) return [];
  const rules = [];
  let current = null;
  for (const rawLine of readFileSync(headersPath, 'utf8').split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    if (!/^\s/.test(rawLine)) {
      const escaped = trimmed.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
      current = { pattern: new RegExp(`^${escaped}$`), ops: [] };
      rules.push(current);
    } else if (current) {
      if (trimmed.startsWith('!')) {
        current.ops.push({ remove: trimmed.slice(1).trim().toLowerCase() });
      } else {
        const colonIdx = trimmed.indexOf(':');
        if (colonIdx > 0) {
          current.ops.push({
            name: trimmed.slice(0, colonIdx).trim(),
            value: trimmed.slice(colonIdx + 1).trim(),
          });
        }
      }
    }
  }
  return rules;
}

function resolveHeaders(urlPath, rules) {
  const map = new Map();
  for (const rule of rules) {
    if (!rule.pattern.test(urlPath)) continue;
    for (const op of rule.ops) {
      if ('remove' in op) {
        map.delete(op.remove);
      } else {
        const key = op.name.toLowerCase();
        map.set(key, { name: op.name, value: op.value });
      }
    }
  }
  const out = {};
  for (const { name, value } of map.values()) {
    out[name] = value;
  }
  return out;
}

async function startTelemetryServer() {
  const headersFile = existsSync(join(DIST_DIR, '_headers'))
    ? join(DIST_DIR, '_headers')
    : HEADERS_PATH;
  const headerRules = parseHeadersRules(headersFile);
  const captured = [];
  const suppressed = { gpc: 0, bot: 0 };
  const state = { stripBrowserDefaultGpc: true };

  const server = createServer(async (req, res) => {
    const rawUrl = req.url ?? '/';
    const urlPath = rawUrl.split('?')[0];

    if (urlPath === '/__qa__/probe-collect' || urlPath === '/__qa__/probe-analytics') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end('{"ok":true}');
      return;
    }

    if (urlPath === '/_v/e' || urlPath === '/_v/e/') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const bodyBuf = Buffer.concat(chunks);
      const bodyText = bodyBuf.toString('utf8');
      const host = req.headers.host ?? '127.0.0.1';
      const fwdHeaders = { ...req.headers };
      if (state.stripBrowserDefaultGpc) {
        delete fwdHeaders['sec-gpc'];
      }
      const request = new Request(`http://${host}${rawUrl}`, {
        method: req.method ?? 'GET',
        headers: fwdHeaders,
        body: req.method === 'POST' ? bodyText : undefined,
      });

      const workerRes = await handleBeaconRequest(
        request,
        { ALLOW_SYNTHETIC: '1' },
        {
          onRecord(record) {
            captured.push({ record, bytes: bodyBuf.byteLength, raw: bodyText });
          },
          onSuppressed(reason) {
            suppressed[reason] += 1;
          },
        },
      );

      const responseHeaders = {};
      workerRes.headers.forEach((v, k) => {
        responseHeaders[k] = v;
      });
      res.writeHead(workerRes.status, responseHeaders);
      res.end(await workerRes.text());
      return;
    }

    let decodedPath;
    try {
      decodedPath = decodeURIComponent(urlPath);
    } catch {
      res.writeHead(400);
      res.end('Bad Request');
      return;
    }

    const rel = decodedPath.replace(/^\/+/, '');
    let filePath = resolve(DIST_DIR, rel);
    if (filePath !== DIST_DIR && !filePath.startsWith(`${DIST_DIR}${sep}`)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    if (existsSync(filePath) && statSync(filePath).isDirectory()) {
      filePath = join(filePath, 'index.html');
    } else if (!existsSync(filePath) && existsSync(`${filePath}.html`)) {
      filePath = `${filePath}.html`;
    }
    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
      const notFoundPath = join(DIST_DIR, '404.html');
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(existsSync(notFoundPath) ? readFileSync(notFoundPath) : 'Not Found');
      return;
    }

    const ext = extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
    const fileBuf = readFileSync(filePath);
    const customHeaders = resolveHeaders(decodedPath, headerRules);
    res.writeHead(200, {
      ...customHeaders,
      'Content-Type': contentType,
      'Content-Length': String(fileBuf.length),
    });
    res.end(fileBuf);
  });

  await new Promise((resolvePromise, rejectPromise) => {
    server.on('error', rejectPromise);
    server.listen(0, '127.0.0.1', resolvePromise);
  });

  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind telemetry QA server');
  }

  return {
    server,
    baseUrl: `http://127.0.0.1:${addr.port}`,
    captured,
    suppressed,
    state,
    reset() {
      captured.length = 0;
      suppressed.gpc = 0;
      suppressed.bot = 0;
    },
  };
}

async function createQaContext(browser, options = {}) {
  const {
    gpc = false,
    optout = false,
    ownerIgnore = false,
    stateless = false,
    consent = 'granted',
    viewport = { width: 1440, height: 900 },
  } = options;
  const context = await browser.newContext({ viewport });
  await context.addInitScript(
    ({ gpcVal, optoutVal, ownerIgnoreVal, statelessVal, consentVal }) => {
      window.__qaCspViolations = [];
      document.addEventListener('securitypolicyviolation', (event) => {
        window.__qaCspViolations.push({
          directive: event.violatedDirective,
          effectiveDirective: event.effectiveDirective,
          blockedURI: event.blockedURI,
        });
      });
      try {
        sessionStorage.setItem('tothedata_qa_syn', '1');
        if (statelessVal) {
          sessionStorage.setItem('tothedata_attr_mode', 'stateless');
        } else {
          sessionStorage.removeItem('tothedata_attr_mode');
        }
        if (optoutVal) {
          localStorage.setItem('tothedata_optout', '1');
        } else {
          localStorage.removeItem('tothedata_optout');
        }
        if (ownerIgnoreVal) {
          localStorage.setItem('tothedata_owner_ignore', '1');
        } else {
          localStorage.removeItem('tothedata_owner_ignore');
        }
        if (!sessionStorage.getItem('__qa_consent_seeded')) {
          sessionStorage.setItem('__qa_consent_seeded', '1');
          if (consentVal === 'granted' || consentVal === 'denied') {
            localStorage.setItem('tothedata_consent', consentVal);
          } else {
            localStorage.removeItem('tothedata_consent');
          }
        }
      } catch {
        // Ignore opaque origin pre-navigation
      }
      Object.defineProperty(navigator, 'globalPrivacyControl', {
        value: gpcVal,
        configurable: true,
      });
    },
    {
      gpcVal: gpc,
      optoutVal: optout,
      ownerIgnoreVal: ownerIgnore,
      statelessVal: stateless,
      consentVal: consent,
    },
  );
  return context;
}

function attachPageMonitors(page, baseUrl) {
  const issues = [];
  const externalRequests = [];
  const beaconRequests = [];
  const beaconStatuses = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      issues.push(`console.error: ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => {
    issues.push(`pageerror: ${err.message}`);
  });
  page.on('response', (res) => {
    const resUrl = res.url();
    try {
      const parsed = new URL(resUrl);
      if (
        parsed.origin === baseUrl &&
        (parsed.pathname === '/_v/e' || parsed.pathname === '/_v/e/')
      ) {
        beaconStatuses.push(res.status());
      }
    } catch {
      // Ignore non-URL responses
    }
    if (res.status() >= 400) {
      issues.push(`HTTP ${res.status()}: ${resUrl}`);
    }
  });
  page.on('request', (req) => {
    const reqUrl = req.url();
    if (reqUrl.startsWith('http://') || reqUrl.startsWith('https://')) {
      const parsed = new URL(reqUrl);
      if (parsed.origin !== baseUrl) {
        externalRequests.push(reqUrl);
      } else if (parsed.pathname === '/_v/e' || parsed.pathname === '/_v/e/') {
        beaconRequests.push(reqUrl);
      }
    }
  });

  return { issues, externalRequests, beaconRequests, beaconStatuses };
}

function validateCapturedEntries(entries, forbiddenStrings = []) {
  for (const item of entries) {
    assert(
      item.bytes > 0 && item.bytes <= MAX_BEACON_BYTES,
      `Payload size ${item.bytes} B exceeds ${MAX_BEACON_BYTES} B limit: ${item.raw}`,
    );
    const { record } = item;
    for (const key of Object.keys(record)) {
      assert(!FORBIDDEN_PII_KEYS.has(key), `Forbidden PII key "${key}" present in record`);
      assert(ALLOWED_EVENT_KEYS.has(key), `Unexpected key "${key}" present in record`);
    }
    const serialized = JSON.stringify(record);
    assert(!EMAIL_RE.test(serialized), `Email pattern leaked in beacon payload: ${serialized}`);
    assert(!IPV4_RE.test(serialized), `IPv4 pattern leaked in beacon payload: ${serialized}`);
    for (const secret of forbiddenStrings) {
      assert(
        !serialized.includes(secret),
        `Forbidden input text "${secret}" leaked in beacon payload: ${serialized}`,
      );
    }
  }
}

async function assertPageClean(page, monitors, label) {
  const csp = await page.evaluate(() => window.__qaCspViolations ?? []);
  assert(csp.length === 0, `${label}: CSP violation(s): ${JSON.stringify(csp)}`);
  assert(
    monitors.issues.length === 0,
    `${label}: runtime issue(s): ${monitors.issues.join(' | ')}`,
  );
  assert(
    monitors.externalRequests.length === 0,
    `${label}: external origin request(s): ${monitors.externalRequests.join(', ')}`,
  );
}

async function runEp04FunnelScenario(browser, qa) {
  qa.reset();
  qa.state.stripBrowserDefaultGpc = true;

  const context = await createQaContext(browser, { consent: null });
  try {
    const page = await context.newPage();
    const monitors = attachPageMonitors(page, qa.baseUrl);
    const utmQuery =
      '?utm_source=instagram&utm_medium=social&utm_campaign=ep04-1987-zombie-permits&utm_content=pinned_comment';

    // Step 1: Land on EP04 with Instagram UTM query; verify prior blocking before opt-in
    await page.goto(`${qa.baseUrl}/episodes/ep04-1987-zombie-permits/${utmQuery}`, {
      waitUntil: 'networkidle',
    });
    await page.waitForTimeout(150);

    const banner = page.locator('#analytics-consent-banner');
    await banner.waitFor({ state: 'visible', timeout: 5000 });
    assert(qa.captured.length === 0, 'Beacon fired before user accepted consent banner');
    const preConsentUtm = await page.evaluate(() => sessionStorage.getItem('tothedata_utm'));
    assert(preConsentUtm === null, 'tothedata_utm written before user accepted consent banner');

    const btnSymmetry = await page.evaluate(() => {
      const rejectBtn = document.querySelector('[data-consent-choice="denied"]');
      const acceptBtn = document.querySelector('[data-consent-choice="granted"]');
      if (!rejectBtn || !acceptBtn) return null;
      const r1 = rejectBtn.getBoundingClientRect();
      const r2 = acceptBtn.getBoundingClientRect();
      return {
        widthDiff: Math.abs(r1.width - r2.width),
        heightDiff: Math.abs(r1.height - r2.height),
      };
    });
    assert(
      btnSymmetry && btnSymmetry.widthDiff <= 2 && btnSymmetry.heightDiff <= 2,
      `Consent buttons must have equal prominence (${JSON.stringify(btnSymmetry)})`,
    );

    // Explicitly accept analytics on the landing page, then scroll >= 50%
    await page.locator('[data-consent-choice="granted"]').click();
    await banner.waitFor({ state: 'hidden', timeout: 5000 });
    await page.evaluate(() => window.scrollTo(0, Math.round(document.body.scrollHeight * 0.65)));
    await page.waitForTimeout(250);

    // Step 2: Same-tab MPA navigation to /projects/ckan-mcp-server/, trigger lab_interact + copy_markdown
    await page.goto(`${qa.baseUrl}/projects/ckan-mcp-server/`, { waitUntil: 'networkidle' });
    await page.locator('[data-ckan-tab="bm25"]').click();
    await page.locator('[data-copy-md-btn]').click();
    await page.waitForTimeout(200);

    // Step 3: Same-tab MPA navigation to /resume/, click Resume PDF
    await page.goto(`${qa.baseUrl}/resume/`, { waitUntil: 'networkidle' });
    const popupPromise = context.waitForEvent('page', { timeout: 3000 }).catch(() => null);
    await page.locator('a[href="/assets/pdf/Resume_Ruchir_Attri.pdf"]').first().click();
    const popup = await popupPromise;
    await page.waitForTimeout(300);
    if (popup) {
      await popup.close();
    }

    await assertPageClean(page, monitors, 'e2e-ep04');

    const cookies = await context.cookies();
    const docCookie = await page.evaluate(() => document.cookie);
    assert(cookies.length === 0, `Expected 0 browser cookies, got ${cookies.length}`);
    assert(docCookie === '', `Expected empty document.cookie, got "${docCookie}"`);

    validateCapturedEntries(qa.captured);

    const records = qa.captured.map((item) => item.record);
    assert(records.length >= 6, `Expected >= 6 EP04 funnel events, got ${records.length}`);

    const firstSid = records[0].sid;
    assert(
      typeof firstSid === 'string' && /^[0-9a-f]{16}$/.test(firstSid),
      `Expected 16-hex sid, got ${String(firstSid)}`,
    );

    for (const r of records) {
      assert(r.sid === firstSid, `Expected consistent sid ${firstSid}, got ${r.sid}`);
      assert(
        r.landing_path === '/episodes/ep04-1987-zombie-permits/',
        `Expected landing_path /episodes/ep04-1987-zombie-permits/, got ${r.landing_path}`,
      );
      assert(r.utm_source === 'instagram', `Lost utm_source on ${r.event} (${r.path})`);
      assert(r.utm_medium === 'social', `Lost utm_medium on ${r.event} (${r.path})`);
      assert(
        r.utm_campaign === 'ep04-1987-zombie-permits',
        `Lost utm_campaign on ${r.event} (${r.path})`,
      );
      assert(r.utm_content === 'pinned_comment', `Lost utm_content on ${r.event} (${r.path})`);
      assert(r.syn === 1, `Expected syn === 1 on synthetic QA event ${r.event}`);
    }

    const pageviews = records.filter((r) => r.event === 'page_view');
    assert(pageviews.length === 3, `Expected 3 EP04 page_view events, got ${pageviews.length}`);
    assert(
      records.some((r) => r.event === 'scroll_depth' && typeof r.val === 'number' && r.val >= 50),
      'Missing scroll_depth >= 50 event on EP04',
    );
    assert(
      records.some((r) => r.event === 'lab_interact' && r.entity_id === 'ckan-mcp-server'),
      'Missing lab_interact event on ckan-mcp-server',
    );
    assert(
      records.some((r) => r.event === 'copy_markdown' && r.entity_id.startsWith('ckan-mcp-server')),
      'Missing copy_markdown event on ckan-mcp-server',
    );
    assert(
      records.some((r) => r.event === 'file_download' && r.entity_id === 'resume_pdf'),
      'Missing file_download (resume_pdf) event on /resume/',
    );

    return {
      records,
      maxPayloadBytes: Math.max(...qa.captured.map((item) => item.bytes)),
    };
  } finally {
    await context.close();
  }
}

async function runPrivacyAndResilienceSuite(browser, qa) {
  // 1 & 2. Home JS budget + cookies + payload size
  qa.reset();
  qa.state.stripBrowserDefaultGpc = true;
  let homeJsDecodedBytes;

  const homeCtx = await createQaContext(browser);
  try {
    const page = await homeCtx.newPage();
    const monitors = attachPageMonitors(page, qa.baseUrl);
    await page.goto(`${qa.baseUrl}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);

    homeJsDecodedBytes = await page.evaluate(() => {
      return performance
        .getEntriesByType('resource')
        .filter((r) => r.initiatorType === 'script' || /\.m?js(?:\?|$)/i.test(r.name))
        .reduce((acc, r) => acc + (r.decodedBodySize || 0), 0);
    });
    assert(
      homeJsDecodedBytes > 0 && homeJsDecodedBytes <= HOME_JS_BUDGET_BYTES,
      `Decoded / JS ${homeJsDecodedBytes} B exceeds budget ${HOME_JS_BUDGET_BYTES} B`,
    );
    assert((await homeCtx.cookies()).length === 0, 'Home context set cookies');
    assert((await page.evaluate(() => document.cookie)) === '', 'Home document.cookie non-empty');
    await assertPageClean(page, monitors, 'home-budget');
    validateCapturedEntries(qa.captured);
    assert(qa.captured.length >= 1, 'Home page_view beacon was not received');
  } finally {
    await homeCtx.close();
  }

  // 3. Zero PII & zero raw search query leakage across #ward-search, #tower-search, Command Palette
  qa.reset();
  qa.state.stripBrowserDefaultGpc = true;
  const searchCanaries = [
    'secret-ward-query-123',
    'secret-tower-query-456',
    'secret-palette-query-789',
  ];
  const piiCtx = await createQaContext(browser);
  try {
    const page = await piiCtx.newPage();
    const monitors = attachPageMonitors(page, qa.baseUrl);

    await page.goto(`${qa.baseUrl}/wards/`, { waitUntil: 'networkidle' });
    await page.locator('#ward-search').fill(searchCanaries[0]);
    await page.locator('[data-sort-col]').first().click();

    await page.goto(`${qa.baseUrl}/towers/`, { waitUntil: 'networkidle' });
    await page.locator('#tower-search').fill(searchCanaries[1]);
    await page.locator('[data-sort-col]').first().click();

    await page.locator('[data-header-utilities] [data-command-palette-open]').click();
    await page.locator('#command-palette-input').fill(searchCanaries[2]);
    await page.locator('#command-palette-input').press('Enter');
    await page.waitForTimeout(250);

    await assertPageClean(page, monitors, 'pii-search-guard');
    validateCapturedEntries(qa.captured, searchCanaries);
    assert(
      qa.captured.some((item) => item.record.event === 'palette_use'),
      'Expected palette_use event when opening command palette',
    );
  } finally {
    await piiCtx.close();
  }

  // 4. Global Privacy Control: overrides even stored consent, suppresses beacons & banner
  qa.reset();
  qa.state.stripBrowserDefaultGpc = false;
  const gpcCtx = await createQaContext(browser, { gpc: true, consent: 'granted' });
  try {
    const page = await gpcCtx.newPage();
    const monitors = attachPageMonitors(page, qa.baseUrl);
    await page.goto(
      `${qa.baseUrl}/episodes/ep04-1987-zombie-permits/?utm_source=instagram&utm_campaign=ep04-1987-zombie-permits`,
      { waitUntil: 'networkidle' },
    );
    await page.locator('[data-header-utilities] [data-theme-toggle]').click();
    await page.waitForTimeout(200);

    assert(
      monitors.beaconRequests.length === 0,
      `GPC client emitted ${monitors.beaconRequests.length} beacon(s); expected 0`,
    );
    assert(
      qa.captured.length === 0,
      `GPC client stored ${qa.captured.length} record(s); expected 0`,
    );
    const storedUtm = await page.evaluate(() => sessionStorage.getItem('tothedata_utm'));
    assert(storedUtm === null, 'GPC client wrote tothedata_utm to sessionStorage');
    await page.locator('[data-consent-open]').first().click();
    const acceptDisabledUnderGpc = await page
      .locator('[data-consent-choice="granted"]')
      .isDisabled();
    assert(acceptDisabledUnderGpc, 'Accept analytics button must be disabled under GPC');
    await assertPageClean(page, monitors, 'gpc-client');
  } finally {
    await gpcCtx.close();
  }

  // 4b. Consent banner prior blocking, Reject persistence, and instant footer withdrawal
  qa.reset();
  qa.state.stripBrowserDefaultGpc = true;
  const consentCtx = await createQaContext(browser, { consent: null });
  try {
    const page = await consentCtx.newPage();
    const monitors = attachPageMonitors(page, qa.baseUrl);
    await page.goto(`${qa.baseUrl}/`, { waitUntil: 'networkidle' });
    await page.locator('#analytics-consent-banner').waitFor({ state: 'visible', timeout: 5000 });
    await page.locator('[data-header-utilities] [data-theme-toggle]').click();
    await page.waitForTimeout(150);
    assert(qa.captured.length === 0, 'Beacon fired before consent was granted');

    await page.locator('[data-consent-choice="denied"]').click();
    await page.locator('#analytics-consent-banner').waitFor({ state: 'hidden', timeout: 5000 });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(150);
    assert(
      !(await page.locator('#analytics-consent-banner').isVisible()),
      'Rejected consent banner reappeared on reload',
    );
    assert(qa.captured.length === 0, 'Beacon fired after user rejected consent');

    // Reopen via footer control -> Accept -> verify beacon -> Reopen -> Reject -> verify instant stop
    await page.locator('[data-consent-open]').first().click();
    await page.locator('#analytics-consent-banner').waitFor({ state: 'visible', timeout: 5000 });
    await page.locator('[data-consent-choice="granted"]').click();
    await page.waitForTimeout(200);
    const afterAcceptCount = qa.captured.length;
    assert(afterAcceptCount >= 1, 'Accepting from footer preferences did not activate beacon');

    await page.locator('[data-consent-open]').first().click();
    await page.locator('[data-consent-choice="denied"]').click();
    const utmAfterWithdraw = await page.evaluate(() => sessionStorage.getItem('tothedata_utm'));
    assert(utmAfterWithdraw === null, 'Withdrawal did not clear tothedata_utm from sessionStorage');
    await page.locator('[data-header-utilities] [data-theme-toggle]').click();
    await page.waitForTimeout(200);
    assert(
      qa.captured.length === afterAcceptCount,
      'Beacon continued firing after consent withdrawal without reload',
    );
    await assertPageClean(page, monitors, 'consent-lifecycle');
  } finally {
    await consentCtx.close();
  }

  qa.reset();
  qa.state.stripBrowserDefaultGpc = false;
  const gpcRes = await fetch(`${qa.baseUrl}/_v/e`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: qa.baseUrl,
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      'Sec-GPC': '1',
    },
    body: JSON.stringify({
      v: 1,
      event: 'page_view',
      path: '/',
      landing_path: '/',
      route_group: 'home',
      entity_id: 'home',
      action: 'load',
      label: 'home',
      vp: 'desktop',
      syn: 1,
    }),
  });
  assert(gpcRes.status === 204, `Direct Sec-GPC: 1 expected 204, got ${gpcRes.status}`);
  assert(qa.captured.length === 0, 'Direct Sec-GPC: 1 wrote a record; expected 0');
  assert(qa.suppressed.gpc === 1, `Expected suppressed.gpc === 1, got ${qa.suppressed.gpc}`);

  const missingOriginRes = await fetch(`${qa.baseUrl}/_v/e`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    },
    body: JSON.stringify({
      v: 1,
      event: 'page_view',
      path: '/',
      landing_path: '/',
      route_group: 'home',
      entity_id: 'home',
      action: 'load',
      label: 'home',
      vp: 'desktop',
      syn: 1,
    }),
  });
  assert(
    missingOriginRes.status === 403,
    `Missing Origin expected 403, got ${missingOriginRes.status}`,
  );
  assert(qa.captured.length === 0, 'Missing Origin wrote a record; expected 0');

  // 5. Owner opt-out suppression (tothedata_optout=1)
  qa.reset();
  qa.state.stripBrowserDefaultGpc = true;
  const optoutCtx = await createQaContext(browser, { optout: true });
  try {
    const page = await optoutCtx.newPage();
    const monitors = attachPageMonitors(page, qa.baseUrl);
    await page.goto(`${qa.baseUrl}/`, { waitUntil: 'networkidle' });
    await page.locator('[data-header-utilities] [data-theme-toggle]').click();
    await page.waitForTimeout(200);
    assert(
      monitors.beaconRequests.length === 0 && qa.captured.length === 0,
      'Owner opt-out emitted beacons; expected 0',
    );
    await assertPageClean(page, monitors, 'owner-optout');
  } finally {
    await optoutCtx.close();
  }

  // 6. Stateless attribution mode leaves zero tothedata_utm in sessionStorage & omits sid
  qa.reset();
  qa.state.stripBrowserDefaultGpc = true;
  const statelessCtx = await createQaContext(browser, { stateless: true });
  try {
    const page = await statelessCtx.newPage();
    const monitors = attachPageMonitors(page, qa.baseUrl);
    await page.goto(
      `${qa.baseUrl}/episodes/ep04-1987-zombie-permits/?utm_source=instagram&utm_medium=social&utm_campaign=ep04-1987-zombie-permits&utm_content=pinned_comment`,
      { waitUntil: 'networkidle' },
    );
    await page.waitForTimeout(200);
    const storedUtm = await page.evaluate(() => sessionStorage.getItem('tothedata_utm'));
    assert(storedUtm === null, `Stateless mode stored tothedata_utm: ${storedUtm}`);
    assert(qa.captured.length >= 1, 'Stateless mode failed to emit page_view');
    assert(
      qa.captured.every((item) => item.record.sid === undefined),
      'Stateless mode emitted sid field; expected omitted',
    );
    await assertPageClean(page, monitors, 'stateless-mode');
  } finally {
    await statelessCtx.close();
  }

  // 8. Regression: theme_toggle & ttcPlay motion toggle log the NEW state (not inverted)
  qa.reset();
  qa.state.stripBrowserDefaultGpc = true;
  const toggleCtx = await createQaContext(browser, { consent: 'granted' });
  try {
    const page = await toggleCtx.newPage();
    const monitors = attachPageMonitors(page, qa.baseUrl);
    await page.goto(`${qa.baseUrl}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
    assert(qa.captured.length >= 1, 'Toggle regression: initial page_view not received');

    const themeBtn = page.locator('[data-header-utilities] [data-theme-toggle]');
    await themeBtn.click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, {
      timeout: 5000,
    });
    await page.waitForTimeout(150);

    await themeBtn.click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, {
      timeout: 5000,
    });
    await page.waitForTimeout(150);

    // Jump to Card 02 (TTC Transit Delays) where the primary motion toggle lives
    await page.locator('.atlas-plate-ticks [data-atlas-jump="1"]').click();
    await page.waitForTimeout(250);

    const motionBtn = page.locator('[data-ttc-play]').first();
    await motionBtn.click();
    await page.waitForFunction(
      () => document.querySelector('[data-ttc-play]')?.getAttribute('data-state') === 'paused',
      null,
      { timeout: 5000 },
    );
    await page.waitForTimeout(150);

    await motionBtn.click();
    await page.waitForFunction(
      () => document.querySelector('[data-ttc-play]')?.getAttribute('data-state') === 'running',
      null,
      { timeout: 5000 },
    );
    await page.waitForTimeout(150);

    validateCapturedEntries(qa.captured);
    const themeEvents = qa.captured
      .map((item) => item.record)
      .filter((r) => r.event === 'theme_toggle');
    assert(
      themeEvents.length === 2 &&
        themeEvents[0].label === 'dark' &&
        themeEvents[1].label === 'light',
      `theme_toggle must log NEW theme [dark, light], got ${JSON.stringify(themeEvents.map((e) => e.label))}`,
    );

    const pulseEvents = qa.captured
      .map((item) => item.record)
      .filter((r) => r.event === 'carousel_step' && r.action === 'pulse_toggle');
    assert(
      pulseEvents.length === 2 &&
        pulseEvents[0].label === 'paused' &&
        pulseEvents[1].label === 'running',
      `ttcPlay toggle must log NEW state [paused, running], got ${JSON.stringify(pulseEvents.map((e) => e.label))}`,
    );
    await assertPageClean(page, monitors, 'toggle-state-regression');
  } finally {
    await toggleCtx.close();
  }

  // 9. Regression: cross-tab consent withdrawal via storage event stops beacons & clears tothedata_utm
  qa.reset();
  qa.state.stripBrowserDefaultGpc = true;
  const crossTabCtx = await createQaContext(browser, { consent: 'granted' });
  try {
    const page1 = await crossTabCtx.newPage();
    const monitors1 = attachPageMonitors(page1, qa.baseUrl);
    await page1.goto(
      `${qa.baseUrl}/episodes/ep04-1987-zombie-permits/?utm_source=instagram&utm_campaign=cross-tab-withdrawal`,
      { waitUntil: 'networkidle' },
    );
    await page1.waitForTimeout(250);
    assert(qa.captured.length >= 1, 'Cross-tab test: page1 did not emit initial beacon');
    const utmBefore = await page1.evaluate(() => sessionStorage.getItem('tothedata_utm'));
    assert(utmBefore !== null, 'Cross-tab test: page1 did not store tothedata_utm');

    const page2 = await crossTabCtx.newPage();
    const monitors2 = attachPageMonitors(page2, qa.baseUrl);
    await page2.goto(`${qa.baseUrl}/privacy/`, { waitUntil: 'networkidle' });
    await page2.waitForTimeout(200);
    await page2.evaluate(() => {
      localStorage.setItem('tothedata_consent', 'denied');
    });
    await page1.waitForTimeout(200);

    const utmAfter = await page1.evaluate(() => sessionStorage.getItem('tothedata_utm'));
    assert(
      utmAfter === null,
      `Cross-tab consent withdrawal did not clear sessionStorage.tothedata_utm on tab 1 (${utmAfter})`,
    );

    const countAfterWithdrawal = qa.captured.length;
    await page1.locator('[data-header-utilities] [data-theme-toggle]').click();
    await page1.waitForTimeout(200);
    assert(
      qa.captured.length === countAfterWithdrawal,
      `Tab 1 emitted beacon after cross-tab consent withdrawal (${qa.captured.length} > ${countAfterWithdrawal})`,
    );

    await assertPageClean(page1, monitors1, 'cross-tab-page1');
    await assertPageClean(page2, monitors2, 'cross-tab-page2');
  } finally {
    await crossTabCtx.close();
  }

  // 10. Regression: ConsentBanner page-level Escape dismissal & focus restoration on Escape and Close
  qa.reset();
  qa.state.stripBrowserDefaultGpc = true;
  const focusCtx = await createQaContext(browser, { consent: null });
  try {
    const page = await focusCtx.newPage();
    const monitors = attachPageMonitors(page, qa.baseUrl);
    await page.goto(`${qa.baseUrl}/privacy/`, { waitUntil: 'networkidle' });

    const banner = page.locator('#analytics-consent-banner');
    await banner.waitFor({ state: 'visible', timeout: 5000 });

    // Page-level Escape dismisses auto-opened banner
    await page.keyboard.press('Escape');
    await banner.waitFor({ state: 'hidden', timeout: 5000 });

    // Clicking "Manage analytics preferences" -> Escape closes and restores focus to trigger
    const manageBtn = page.getByRole('button', { name: 'Manage analytics preferences' });
    await manageBtn.click();
    await banner.waitFor({ state: 'visible', timeout: 5000 });
    const focusedTitleOnOpen = await page.evaluate(
      () => document.activeElement?.id === 'analytics-consent-title',
    );
    assert(focusedTitleOnOpen, 'Opening ConsentBanner manually did not focus heading');

    await page.keyboard.press('Escape');
    await banner.waitFor({ state: 'hidden', timeout: 5000 });
    const focusAfterEscape = await manageBtn.evaluate((el) => document.activeElement === el);
    assert(
      focusAfterEscape,
      'Pressing Escape on ConsentBanner did not restore focus to Manage analytics preferences button',
    );

    // Clicking "Manage analytics preferences" -> Close button closes and restores focus to trigger
    await manageBtn.click();
    await banner.waitFor({ state: 'visible', timeout: 5000 });
    await page.locator('[data-consent-close]').click();
    await banner.waitFor({ state: 'hidden', timeout: 5000 });
    const focusAfterClose = await manageBtn.evaluate((el) => document.activeElement === el);
    assert(
      focusAfterClose,
      'Clicking Close on ConsentBanner did not restore focus to Manage analytics preferences button',
    );

    assert(qa.captured.length === 0, 'Dismissing ConsentBanner unexpectedly emitted beacons');
    await assertPageClean(page, monitors, 'consent-focus-restore');
  } finally {
    await focusCtx.close();
  }

  // 11. Regression: percent-encoded 404 path never triggers 400; long diagram_zoom + full UTMs <= 512 B & 204
  qa.reset();
  qa.state.stripBrowserDefaultGpc = true;
  const payloadCtx = await createQaContext(browser, { consent: 'granted' });
  try {
    const page = await payloadCtx.newPage();
    const monitors = attachPageMonitors(page, qa.baseUrl);
    const brokenUrl = `${qa.baseUrl}/projects/broken%20encoded%20path%20404/`;
    await page.goto(brokenUrl, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);

    assert(
      monitors.beaconStatuses.length >= 1 && monitors.beaconStatuses.every((s) => s === 204),
      `Percent-encoded 404 path triggered non-204 collector status: ${JSON.stringify(monitors.beaconStatuses)}`,
    );
    assert(
      qa.captured.some(
        (item) => item.record.event === 'page_view' && !item.record.path.includes('%'),
      ),
      `Percent-encoded 404 path did not produce sanitized page_view: ${JSON.stringify(qa.captured.map((c) => c.record.path))}`,
    );
    // Filter only the intentional 404 document load before clean checks
    monitors.issues.splice(
      0,
      monitors.issues.length,
      ...monitors.issues.filter(
        (msg) =>
          msg !== `HTTP 404: ${brokenUrl}` &&
          !msg.includes('Failed to load resource: the server responded with a status of 404'),
      ),
    );
    await assertPageClean(page, monitors, 'percent-encoded-404');

    qa.reset();
    monitors.beaconStatuses.length = 0;
    const longUtmUrl =
      `${qa.baseUrl}/writing/multi-agent-build-week-4-lanes/` +
      '?utm_source=instagram_reels_long_source_name' +
      '&utm_medium=organic_social_media_channel' +
      '&utm_campaign=ep04-1987-zombie-permits-toronto-civic-data-receipt-campaign-2026' +
      '&utm_content=pinned_comment_link_in_bio_long_variant_string_for_trimming_test';
    await page.goto(longUtmUrl, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);

    await page.locator('[data-diagram-expand]').first().click();
    await page.locator('[data-diagram-dialog][open] [data-diagram-zoom-in]').first().click();
    await page.waitForTimeout(250);

    assert(
      monitors.beaconStatuses.length >= 2 && monitors.beaconStatuses.every((s) => s === 204),
      `Long diagram_zoom + full UTMs triggered non-204 collector status: ${JSON.stringify(monitors.beaconStatuses)}`,
    );
    validateCapturedEntries(qa.captured);
    const diagramZoomItems = qa.captured.filter((item) => item.record.event === 'diagram_zoom');
    assert(
      diagramZoomItems.length >= 1,
      `Expected diagram_zoom event(s), got ${JSON.stringify(qa.captured.map((c) => c.record.event))}`,
    );
    for (const item of diagramZoomItems) {
      assert(
        item.bytes <= MAX_BEACON_BYTES,
        `diagram_zoom payload ${item.bytes} B exceeds ${MAX_BEACON_BYTES} B`,
      );
    }
    await assertPageClean(page, monitors, 'long-diagram-zoom');
  } finally {
    await payloadCtx.close();
  }

  // 12. Regression: owner opt-out via tothedata_owner_ignore=1 suppresses auto-banner & disables Accept
  qa.reset();
  qa.state.stripBrowserDefaultGpc = true;
  const ownerIgnoreCtx = await createQaContext(browser, {
    consent: null,
    ownerIgnore: true,
  });
  try {
    const page = await ownerIgnoreCtx.newPage();
    const monitors = attachPageMonitors(page, qa.baseUrl);
    await page.goto(`${qa.baseUrl}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);

    const banner = page.locator('#analytics-consent-banner');
    assert(
      !(await banner.isVisible()),
      'tothedata_owner_ignore=1 failed to suppress auto-opening ConsentBanner',
    );
    assert(
      monitors.beaconRequests.length === 0 && qa.captured.length === 0,
      'tothedata_owner_ignore=1 emitted beacons on load',
    );

    await page.locator('[data-consent-open]').first().click();
    await banner.waitFor({ state: 'visible', timeout: 5000 });
    const statusText = (await page.locator('[data-consent-status]').textContent()) ?? '';
    assert(
      statusText.includes('Disabled by local owner opt-out.'),
      `Expected owner-disabled status message, got "${statusText}"`,
    );
    const acceptDisabled = await page.locator('[data-consent-choice="granted"]').isDisabled();
    assert(
      acceptDisabled,
      'Accept analytics button must be disabled under tothedata_owner_ignore=1',
    );

    await page.keyboard.press('Escape');
    await banner.waitFor({ state: 'hidden', timeout: 5000 });
    await page.locator('[data-header-utilities] [data-theme-toggle]').click();
    await page.waitForTimeout(200);
    assert(
      monitors.beaconRequests.length === 0 && qa.captured.length === 0,
      'tothedata_owner_ignore=1 emitted beacons after interaction',
    );
    await assertPageClean(page, monitors, 'owner-ignore');
  } finally {
    await ownerIgnoreCtx.close();
  }

  // 12. EasyPrivacy pattern-block resilience
  qa.reset();
  qa.state.stripBrowserDefaultGpc = true;
  const abCtx = await createQaContext(browser);
  try {
    const page = await abCtx.newPage();
    const monitors = attachPageMonitors(page, qa.baseUrl);
    let abortedBlockedPatternCount = 0;
    await page.route('**/*', (route) => {
      if (EASY_PRIVACY_BLOCK_RE.test(route.request().url())) {
        abortedBlockedPatternCount += 1;
        return route.abort('blockedbyclient');
      }
      return route.continue();
    });

    await page.goto(`${qa.baseUrl}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const probeBlocked = await page.evaluate(async () => {
      const blockedUrls = ['/analytics', '/collect', '/gtag/js', '/umami.js', '/plausible.js'];
      let blockedCount = 0;
      for (const u of blockedUrls) {
        try {
          await fetch(u);
        } catch {
          blockedCount += 1;
        }
      }
      return blockedCount;
    });

    assert(
      EASY_PRIVACY_BLOCK_RE.test('https://static.cloudflareinsights.com/beacon.min.js') &&
        EASY_PRIVACY_BLOCK_RE.test('https://cloud.umami.is/script.js'),
      'EasyPrivacy regex missing external analytics domains',
    );
    assert(
      probeBlocked === 5 && abortedBlockedPatternCount >= 5,
      `EasyPrivacy route simulation did not block probe URLs (blocked=${probeBlocked}, aborted=${abortedBlockedPatternCount})`,
    );
    assert(qa.captured.length >= 1, '/_v/e beacon was blocked under EasyPrivacy simulation');
    const csp = await page.evaluate(() => window.__qaCspViolations ?? []);
    assert(csp.length === 0, `EasyPrivacy check CSP violations: ${JSON.stringify(csp)}`);
    assert(monitors.beaconRequests.length >= 1, 'Expected /_v/e request under EasyPrivacy test');
  } finally {
    await abCtx.close();
  }

  return { homeJsDecodedBytes };
}

async function main() {
  const { exportNdjsonPath, scenario } = parseArgs(process.argv.slice(2));
  if (!existsSync(DIST_DIR)) {
    console.error(`Build output directory not found: ${DIST_DIR}. Run npm run build first.`);
    process.exit(1);
  }

  const qa = await startTelemetryServer();
  const executablePath = resolveBrowserExecutable();
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    let privacySummary = null;
    if (scenario === 'all') {
      privacySummary = await runPrivacyAndResilienceSuite(browser, qa);
    }

    const ep04Result = await runEp04FunnelScenario(browser, qa);

    if (exportNdjsonPath) {
      mkdirSync(dirname(exportNdjsonPath), { recursive: true });
      const ndjson = ep04Result.records.map((r) => JSON.stringify(r)).join('\n');
      writeFileSync(exportNdjsonPath, `${ndjson}\n`, 'utf8');
    }

    const summary = {
      scenario,
      browser: executablePath ?? 'playwright-default',
      ...(privacySummary ? { homeJsDecodedBytes: privacySummary.homeJsDecodedBytes } : {}),
      ep04EventsCaptured: ep04Result.records.length,
      maxPayloadBytes: ep04Result.maxPayloadBytes,
      cookies: 0,
      exportedNdjson: exportNdjsonPath,
    };
    console.log(`Telemetry QA passed: ${JSON.stringify(summary)}`);
  } finally {
    await browser.close();
    await new Promise((resolveClose) => qa.server.close(resolveClose));
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
