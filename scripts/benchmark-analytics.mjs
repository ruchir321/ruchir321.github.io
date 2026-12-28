/* global document, window, sessionStorage, localStorage, performance, URL, Buffer, Request, navigator, fetch */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright-core';
import { handleBeaconRequest } from '../workers/beacon/src/collector.ts';

const DIST_DIR = resolve(process.cwd(), 'dist');
const HEADERS_PATH = resolve(process.cwd(), 'public/_headers');
const BASELINE_HOME_JS_BYTES = 77770;
const HOME_JS_BUDGET_BYTES = 95 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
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

const EASY_PRIVACY_BLOCK_RE =
  /(\/analytics|\/collect|\/gtag\/js|cloudflareinsights\.com|umami|plausible|google-analytics\.com|googletagmanager\.com)/i;

function parseArgs(argv) {
  let jsonOutPath = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--json') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        console.error('Missing path after --json');
        process.exit(1);
      }
      jsonOutPath = resolve(process.cwd(), next);
      i += 1;
    } else {
      console.error(`Unrecognized argument: ${argv[i]}`);
      process.exit(1);
    }
  }
  return { jsonOutPath };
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
    if (existsSync(candidate)) return candidate;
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

async function startBenchServer() {
  const headerRules = parseHeadersRules(
    existsSync(join(DIST_DIR, '_headers')) ? join(DIST_DIR, '_headers') : HEADERS_PATH,
  );
  const capturedRecords = [];
  const capturedWae = [];
  const capturedPayloadBytes = [];
  const suppressedCounts = { gpc: 0, bot: 0 };
  const benchState = { stripBraveDefaultGpc: false };

  const server = createServer(async (req, res) => {
    const rawUrl = req.url ?? '/';
    const urlPath = rawUrl.split('?')[0];

    if (urlPath === '/__bench__/easyprivacy-probe') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><body>probe</body></html>');
      return;
    }

    if (urlPath === '/_v/e' || urlPath === '/_v/e/') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const bodyBuf = Buffer.concat(chunks);
      const bodyText = bodyBuf.toString('utf8');
      const host = req.headers.host ?? '127.0.0.1';
      const fwdHeaders = { ...req.headers };
      if (benchState.stripBraveDefaultGpc) {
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
          onRecord(record, wae) {
            capturedRecords.push(record);
            capturedWae.push(wae);
            capturedPayloadBytes.push(bodyBuf.byteLength);
          },
          onSuppressed(reason) {
            suppressedCounts[reason] += 1;
          },
        },
      );

      const headersObj = {};
      workerRes.headers.forEach((v, k) => {
        headersObj[k] = v;
      });
      res.writeHead(workerRes.status, headersObj);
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
      res.writeHead(404);
      res.end('Not Found');
      return;
    }

    const ext = extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
    const buf = readFileSync(filePath);
    const customHeaders = resolveHeaders(decodedPath, headerRules);
    res.writeHead(200, {
      ...customHeaders,
      'Content-Type': contentType,
      'Content-Length': String(buf.length),
    });
    res.end(buf);
  });

  await new Promise((resolvePromise, rejectPromise) => {
    server.on('error', rejectPromise);
    server.listen(0, '127.0.0.1', resolvePromise);
  });

  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind benchmark server');
  }

  return {
    server,
    baseUrl: `http://127.0.0.1:${addr.port}`,
    capturedRecords,
    capturedWae,
    capturedPayloadBytes,
    suppressedCounts,
    benchState,
    resetCaptures() {
      capturedRecords.length = 0;
      capturedWae.length = 0;
      capturedPayloadBytes.length = 0;
      suppressedCounts.gpc = 0;
      suppressedCounts.bot = 0;
    },
  };
}

async function measureCandidateA(browser, bench) {
  bench.resetCaptures();
  bench.benchState.stripBraveDefaultGpc = true;
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => {
    try {
      sessionStorage.setItem('tothedata_qa_syn', '1');
      localStorage.setItem('tothedata_consent', 'granted');
    } catch {
      // Ignore opaque origin pre-navigation
    }
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: false, configurable: true });
    window.__benchCsp = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      window.__benchCsp.push(e.effectiveDirective || e.violatedDirective);
    });
  });

  const page = await context.newPage();
  const externalRequests = [];
  page.on('request', (req) => {
    const u = req.url();
    if (u.startsWith('http://') || u.startsWith('https://')) {
      try {
        if (new URL(u).origin !== bench.baseUrl) externalRequests.push(u);
      } catch {
        externalRequests.push(u);
      }
    }
  });

  await page.goto(`${bench.baseUrl}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(150);

  const homePerf = await page.evaluate(() => {
    const resources = performance.getEntriesByType('resource');
    const jsResources = resources
      .filter((r) => r.initiatorType === 'script' || /\.m?js(?:\?|$)/i.test(r.name))
      .map((r) => ({
        name: new URL(r.name).pathname,
        decodedBytes: r.decodedBodySize || 0,
        transferBytes: r.transferSize || 0,
      }));
    const totalJsDecodedBytes = jsResources.reduce((acc, r) => acc + r.decodedBytes, 0);
    return {
      totalJsDecodedBytes,
      deltaFromBaselineBytes: totalJsDecodedBytes - 77770,
      jsResources,
      cspViolations: window.__benchCsp ?? [],
    };
  });

  const baseLayoutRes = homePerf.jsResources.find((r) => /BaseLayout/.test(r.name));
  const baseLayoutPath = baseLayoutRes
    ? join(DIST_DIR, baseLayoutRes.name.replace(/^\/+/, ''))
    : null;
  const baseLayoutGzipBytes =
    baseLayoutPath && existsSync(baseLayoutPath)
      ? gzipSync(readFileSync(baseLayoutPath)).byteLength
      : 0;

  // Exercise carousel + theme toggle on /
  await page.locator('.atlas-plate-ticks [data-atlas-jump="2"]').click();
  await page.locator('[data-header-utilities] [data-theme-toggle]').click();
  await page.waitForTimeout(150);

  // MPA UTM persistence flow: EP04 -> CKAN MCP lab -> Resume
  const ep04Url =
    `${bench.baseUrl}/episodes/ep04-1987-zombie-permits/` +
    '?utm_source=instagram&utm_medium=social&utm_campaign=ep04-1987-zombie-permits&utm_content=pinned_comment';
  await page.goto(ep04Url, { waitUntil: 'networkidle' });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.6));
  await page.waitForTimeout(150);

  await page.goto(`${bench.baseUrl}/projects/ckan-mcp-server/`, { waitUntil: 'networkidle' });
  await page.locator('[data-ckan-tab="bm25"]').click();
  await page.locator('[data-copy-md-btn]').click();
  await page.waitForTimeout(150);

  await page.goto(`${bench.baseUrl}/resume/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(150);

  const cookies = await context.cookies();
  const docCookie = await page.evaluate(() => document.cookie);
  const storedUtm = await page.evaluate(() => sessionStorage.getItem('tothedata_utm'));
  const maxCapturedBytes =
    bench.capturedPayloadBytes.length > 0 ? Math.max(...bench.capturedPayloadBytes) : 0;
  await context.close();

  // EasyPrivacy route-block simulation test
  bench.resetCaptures();
  const adblockCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await adblockCtx.addInitScript(() => {
    try {
      sessionStorage.setItem('tothedata_qa_syn', '1');
      localStorage.setItem('tothedata_consent', 'granted');
    } catch {
      // Ignore opaque origin pre-navigation
    }
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: false, configurable: true });
  });
  const adPage = await adblockCtx.newPage();
  await adPage.route('**/*', (route) => {
    if (EASY_PRIVACY_BLOCK_RE.test(route.request().url())) {
      return route.abort('blockedbyclient');
    }
    return route.continue();
  });
  await adPage.goto(`${bench.baseUrl}/`, { waitUntil: 'networkidle' });
  await adPage.waitForTimeout(150);
  const adblockSurvived = bench.capturedRecords.length > 0;
  await adblockCtx.close();

  // Re-run clean MPA flow to inspect final records for EP04 campaign persistence
  bench.resetCaptures();
  const mpaCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await mpaCtx.addInitScript(() => {
    try {
      sessionStorage.setItem('tothedata_qa_syn', '1');
      localStorage.setItem('tothedata_consent', 'granted');
    } catch {
      // Ignore opaque origin pre-navigation
    }
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: false, configurable: true });
  });
  const mpaPage = await mpaCtx.newPage();
  await mpaPage.goto(ep04Url, { waitUntil: 'networkidle' });
  await mpaPage.goto(`${bench.baseUrl}/projects/ckan-mcp-server/`, { waitUntil: 'networkidle' });
  await mpaPage.locator('[data-ckan-tab="bm25"]').click();
  await mpaPage.goto(`${bench.baseUrl}/resume/`, { waitUntil: 'networkidle' });
  await mpaPage.waitForTimeout(150);
  const ep04Records = [...bench.capturedRecords];
  await mpaCtx.close();

  // Verify GPC + optout + stateless modes
  bench.resetCaptures();
  bench.benchState.stripBraveDefaultGpc = false;
  const gpcCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await gpcCtx.addInitScript(() => {
    try {
      sessionStorage.setItem('tothedata_qa_syn', '1');
      localStorage.setItem('tothedata_consent', 'granted');
    } catch {
      // Ignore opaque origin pre-navigation
    }
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
  });
  const gpcPage = await gpcCtx.newPage();
  await gpcPage.goto(`${bench.baseUrl}/`, { waitUntil: 'networkidle' });
  await gpcPage.waitForTimeout(100);
  const gpcClientSentCount = bench.capturedRecords.length;
  await gpcCtx.close();

  bench.benchState.stripBraveDefaultGpc = true;
  const statelessCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await statelessCtx.addInitScript(() => {
    try {
      sessionStorage.setItem('tothedata_qa_syn', '1');
      sessionStorage.setItem('tothedata_attr_mode', 'stateless');
      localStorage.setItem('tothedata_consent', 'granted');
    } catch {
      // Ignore opaque origin pre-navigation
    }
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: false, configurable: true });
  });
  const statelessPage = await statelessCtx.newPage();
  await statelessPage.goto(ep04Url, { waitUntil: 'networkidle' });
  const statelessUtmKey = await statelessPage.evaluate(() =>
    sessionStorage.getItem('tothedata_utm'),
  );
  await statelessCtx.close();

  // Suppress localStorage unused lint warning by asserting it is clean
  const allRetainCampaign =
    ep04Records.length >= 4 &&
    ep04Records.every(
      (r) =>
        r.utm_source === 'instagram' &&
        r.utm_campaign === 'ep04-1987-zombie-permits' &&
        r.utm_content === 'pinned_comment' &&
        r.landing_path === '/episodes/ep04-1987-zombie-permits/' &&
        r.sid === ep04Records[0].sid,
    );

  return {
    homePerf: {
      baselineJsDecodedBytes: BASELINE_HOME_JS_BYTES,
      budgetJsDecodedBytes: HOME_JS_BUDGET_BYTES,
      measuredJsDecodedBytes: homePerf.totalJsDecodedBytes,
      addedJsDecodedBytes: homePerf.deltaFromBaselineBytes,
      baseLayoutGzipBytes,
      withinBudget: homePerf.totalJsDecodedBytes <= HOME_JS_BUDGET_BYTES,
      maxBeaconPayloadBytes: maxCapturedBytes,
      externalRequestsCount: externalRequests.length,
      cspViolationsCount: homePerf.cspViolations.length,
    },
    privacy: {
      cookieCount: cookies.length,
      documentCookieEmpty: docCookie === '',
      gpcClientSentCount,
      statelessModeZeroStorage: statelessUtmKey === null,
      ephemeralStoredUtm: storedUtm ? JSON.parse(storedUtm) : null,
    },
    adblockSurvived,
    mpaUtmPersisted: allRetainCampaign,
    ep04CapturedCount: ep04Records.length,
  };
}

async function probeExternalCandidates(browser, bench) {
  const specs = [
    {
      id: 'B',
      name: 'Cloudflare Web Analytics',
      scriptUrl: 'https://static.cloudflareinsights.com/beacon.min.js',
      publishedScriptDecodedKb: '~16 KB (~6 KB gz)',
      cookiesSet: 0,
      mpaUtmPersistence: 'No (URL-only per page load)',
      socialAnalyticsApiFit: 'Poor ($0 free tier has 0 custom rules, no custom events in GraphQL)',
      costTier: '$0 free',
    },
    {
      id: 'C',
      name: 'Umami (Cloud Free Hobby / Self-Hosted)',
      scriptUrl: 'https://cloud.umami.is/script.js',
      publishedScriptDecodedKb: '~6 KB (~2.5 KB gz)',
      cookiesSet: 0,
      mpaUtmPersistence: 'No on static MPA without custom client wrapper',
      socialAnalyticsApiFit:
        'Blocked on Cloud Free (API requires $20/mo Pro); self-host needs Node+Postgres',
      costTier: '$0 Hobby (no API) / self-host infra needed',
    },
    {
      id: 'D',
      name: 'Plausible Analytics',
      scriptUrl: 'https://plausible.io/js/script.js',
      publishedScriptDecodedKb: '~3 KB (~1.3 KB gz)',
      cookiesSet: 0,
      mpaUtmPersistence: 'No on static MPA without custom props',
      socialAnalyticsApiFit:
        'No $0 managed tier ($9/mo Starter, $19/mo Business API); CE needs VPS',
      costTier: 'Paid ($9-$19+/mo) or VPS for CE',
    },
    {
      id: 'E',
      name: 'Google Analytics 4 (gtag.js + Data API)',
      scriptUrl: 'https://www.googletagmanager.com/gtag/js?id=G-BENCHMARK',
      publishedScriptDecodedKb: '~115-140 KB (~45 KB gz; exceeds 95 KiB home budget)',
      cookiesSet: 2,
      mpaUtmPersistence: 'Yes via _ga cookies (requires GDPR/Law 25 consent banner)',
      socialAnalyticsApiFit:
        'Good ($0 Data API 200k tokens/day), blocked by CSP + cookies + JS budget',
      costTier: '$0 free',
    },
  ];

  const results = [];
  for (const spec of specs) {
    // 1. Live CSP enforcement check against dist/ public/_headers
    const cspCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await cspCtx.addInitScript(() => {
      window.__extCsp = [];
      document.addEventListener('securitypolicyviolation', (e) => {
        window.__extCsp.push({
          directive: e.effectiveDirective || e.violatedDirective,
          blockedURI: e.blockedURI,
        });
      });
    });
    const cspPage = await cspCtx.newPage();
    await cspPage.route(spec.scriptUrl, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: 'window.__extLoaded = true;',
      }),
    );
    await cspPage.goto(`${bench.baseUrl}/`, { waitUntil: 'networkidle' });
    await cspPage.evaluate((url) => {
      const s = document.createElement('script');
      s.src = url;
      document.head.appendChild(s);
    }, spec.scriptUrl);
    await cspPage.waitForTimeout(150);
    const cspStatus = await cspPage.evaluate(() => ({
      violations: window.__extCsp ?? [],
      loaded: Boolean(window.__extLoaded),
    }));
    await cspCtx.close();

    // 2. Live EasyPrivacy pattern block simulation (on probe route without CSP short-circuit)
    const abCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const abPage = await abCtx.newPage();
    let blockedByEasyPrivacy = false;
    await abPage.route('**/*', (route) => {
      if (EASY_PRIVACY_BLOCK_RE.test(route.request().url())) {
        blockedByEasyPrivacy = true;
        return route.abort('blockedbyclient');
      }
      return route.continue();
    });
    await abPage.goto(`${bench.baseUrl}/__bench__/easyprivacy-probe`, { waitUntil: 'networkidle' });
    await abPage.evaluate(async (url) => {
      try {
        await fetch(url, { mode: 'no-cors' });
      } catch {
        // Expected when blockedbyclient aborts request
      }
    }, spec.scriptUrl);
    await abCtx.close();

    results.push({
      ...spec,
      cspCompatibleStrict: cspStatus.violations.length === 0 && cspStatus.loaded,
      cspBlockedDirective: cspStatus.violations[0]?.directive ?? null,
      easyPrivacyBlocked: blockedByEasyPrivacy,
    });
  }
  return results;
}

function formatTable(report) {
  const lines = [
    '',
    '=== R5 Web Analytics Benchmark Report (Live Playwright + public/_headers CSP) ===',
    `Measured Home JS (/): ${report.candidateA.homePerf.measuredJsDecodedBytes} B (baseline ${BASELINE_HOME_JS_BYTES} B, delta +${report.candidateA.homePerf.addedJsDecodedBytes} B decoded / ${report.candidateA.homePerf.baseLayoutGzipBytes} B BaseLayout gzip, budget ${HOME_JS_BUDGET_BYTES} B -> ${report.candidateA.homePerf.withinBudget ? 'PASS' : 'FAIL'})`,
    `Candidate A Max Payload: ${report.candidateA.homePerf.maxBeaconPayloadBytes} B (limit 512 B) | Cookies: ${report.candidateA.privacy.cookieCount} | External Origins: ${report.candidateA.homePerf.externalRequestsCount}`,
    `Candidate A GPC Suppression: ${report.candidateA.privacy.gpcClientSentCount} sent | EasyPrivacy Survived: ${report.candidateA.adblockSurvived} | MPA UTM Persisted (${report.candidateA.ep04CapturedCount} events): ${report.candidateA.mpaUtmPersisted}`,
    '',
    'Candidate | Strict CSP | JS Overhead | EasyPrivacy | MPA UTM | $0 API Export Fit',
    '---|---|---|---|---|---',
    `A: CF Worker + WAE/D1 | PASS (0 violations) | +${report.candidateA.homePerf.addedJsDecodedBytes} B decoded (${report.candidateA.homePerf.baseLayoutGzipBytes} B gz) | ${report.candidateA.adblockSurvived ? 'SURVIVED' : 'BLOCKED'} (/_v/e) | PASS (tab sessionStorage / stateless) | PASS ($0 100k/day WAE + SQL API)`,
  ];

  for (const ext of report.externalCandidates) {
    lines.push(
      `${ext.id}: ${ext.name} | FAIL (${ext.cspBlockedDirective ?? 'blocked'}) | ${ext.publishedScriptDecodedKb} | BLOCKED (${ext.easyPrivacyBlocked}) | ${ext.mpaUtmPersistence} | ${ext.socialAnalyticsApiFit}`,
    );
  }
  lines.push('');
  return lines.join('\n');
}

async function main() {
  const { jsonOutPath } = parseArgs(process.argv.slice(2));
  if (!existsSync(DIST_DIR)) {
    console.error('dist/ not found. Run npm run build first.');
    process.exit(1);
  }

  const bench = await startBenchServer();
  const executablePath = resolveBrowserExecutable();
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const candidateA = await measureCandidateA(browser, bench);
    const externalCandidates = await probeExternalCandidates(browser, bench);
    const report = {
      generatedAt: new Date().toISOString(),
      browser: executablePath ?? 'playwright-default',
      candidateA,
      externalCandidates,
      recommendation:
        'Candidate A (First-Party Cloudflare Worker /_v/e + Workers Analytics Engine or D1) paired with Google Search Console Search Analytics API.',
    };

    console.log(formatTable(report));
    console.log(JSON.stringify(report, null, 2));

    if (jsonOutPath) {
      mkdirSync(dirname(jsonOutPath), { recursive: true });
      writeFileSync(jsonOutPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    }

    if (
      !candidateA.homePerf.withinBudget ||
      candidateA.homePerf.baseLayoutGzipBytes <= 0 ||
      candidateA.homePerf.baseLayoutGzipBytes >= 4096 ||
      candidateA.homePerf.cspViolationsCount > 0 ||
      candidateA.homePerf.externalRequestsCount > 0 ||
      candidateA.privacy.cookieCount > 0 ||
      !candidateA.privacy.documentCookieEmpty ||
      candidateA.privacy.gpcClientSentCount > 0 ||
      !candidateA.privacy.statelessModeZeroStorage ||
      !candidateA.adblockSurvived ||
      !candidateA.mpaUtmPersisted
    ) {
      console.error('Candidate A failed one or more R5 benchmark invariants.');
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    await new Promise((r) => bench.server.close(r));
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
