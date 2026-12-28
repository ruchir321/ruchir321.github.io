/* global document, window, localStorage, fetch, performance, PerformanceObserver, URL, HTMLCanvasElement, SVGElement, Navigator */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);
const AXE_MIN_PATH = require.resolve('axe-core/axe.min.js');
const DIST_DIR = resolve(process.cwd(), 'dist');

const DIAGRAM_ROUTES = [
  '/projects/ckan-mcp-server/',
  '/projects/agentic-job-search-platform/',
  '/projects/world-bicycle-day/',
  '/projects/kidney-paired-donation/',
  '/projects/betting-against-beta/',
  '/projects/freight-flow/',
  '/writing/multi-agent-build-week-4-lanes/',
];

function discoverWritingRoutes() {
  const writingDistDir = join(DIST_DIR, 'writing');
  if (!existsSync(writingDistDir)) {
    return [];
  }
  const routes = [];
  for (const entry of readdirSync(writingDistDir)) {
    const fullPath = join(writingDistDir, entry);
    if (statSync(fullPath).isDirectory() && existsSync(join(fullPath, 'index.html'))) {
      routes.push(`/writing/${entry}/`);
    }
  }
  return routes.sort();
}

const CIVIC_ROUTES = [
  '/atlas/',
  '/wards/',
  '/towers/',
  '/episodes/',
  '/episodes/ep04-1987-zombie-permits/',
  '/methodology/',
  '/corrections/',
  '/editorial-standards/',
  '/privacy/',
  '/terms/',
];

const ROUTES = Array.from(
  new Set([
    '/',
    '/projects/',
    '/about/',
    ...DIAGRAM_ROUTES,
    '/projects/image-colorization-gan/',
    '/projects/civic-heartbeat-ttc/',
    '/projects/gpt-from-scratch/',
    '/projects/canada-renewable-energy/',
    '/projects/google-hackathon-thelook/',
    '/writing/',
    ...discoverWritingRoutes(),
    '/resume/',
    ...CIVIC_ROUTES,
    '/design-system/',
  ]),
);

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
];

const THEMES = ['light', 'dark'];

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
  '.avif': 'image/avif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.glb': 'model/gltf-binary',
  '.ktx2': 'image/ktx2',
  '.exr': 'image/x-exr',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.pdf': 'application/pdf',
  '.wasm': 'application/wasm',
  '.bin': 'application/octet-stream',
  '.pf_fragment': 'application/octet-stream',
  '.pf_index': 'application/octet-stream',
  '.pf_meta': 'application/octet-stream',
  '.pagefind': 'application/octet-stream',
};

function parseArgs(argv) {
  let screenshotsDir = null;
  const routePrefixes = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--screenshots') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        console.error('Missing directory path after --screenshots');
        process.exit(1);
      }
      screenshotsDir = resolve(process.cwd(), next);
      i += 1;
    } else if (arg === '--route') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        console.error('Missing route prefix after --route');
        process.exit(1);
      }
      routePrefixes.push(next);
      i += 1;
    } else if (arg.startsWith('--route=')) {
      const value = arg.slice('--route='.length);
      if (!value) {
        console.error('Missing route prefix after --route=');
        process.exit(1);
      }
      routePrefixes.push(value);
    } else {
      console.error(`Unrecognized argument: ${arg}`);
      process.exit(1);
    }
  }
  return { screenshotsDir, routePrefixes };
}

function routeMatchesPrefix(route, rawPrefix) {
  const normalized = rawPrefix.startsWith('/') ? rawPrefix : `/${rawPrefix}`;
  if (normalized === '/') {
    return route === '/';
  }
  if (route === normalized || route.startsWith(normalized)) {
    return true;
  }
  if (normalized.endsWith('/') && route === normalized.slice(0, -1)) {
    return true;
  }
  if (!normalized.endsWith('/') && route === `${normalized}/`) {
    return true;
  }
  return false;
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

function parseCloudflareHeadersFile(headersPath) {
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

function resolveResponseHeaders(urlPath, headerRules) {
  const map = new Map();
  for (const rule of headerRules) {
    if (!rule.pattern.test(urlPath)) continue;
    for (const op of rule.ops) {
      if ('remove' in op) {
        map.delete(op.remove);
      } else {
        const key = op.name.toLowerCase();
        const existing = map.get(key);
        if (existing) {
          existing.values.push(op.value);
        } else {
          map.set(key, { name: op.name, values: [op.value] });
        }
      }
    }
  }
  const out = {};
  for (const { name, values } of map.values()) {
    out[name] = values.length === 1 ? values[0] : values;
  }
  return out;
}

function startStaticServer() {
  const axeSource = readFileSync(AXE_MIN_PATH, 'utf8');
  const headerRules = parseCloudflareHeadersFile(join(DIST_DIR, '_headers'));

  const server = createServer((req, res) => {
    const rawUrl = req.url ?? '/';
    const urlPath = rawUrl.split('?')[0];

    if (urlPath === '/__qa__/axe.min.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end(axeSource);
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
    const customHeaders = resolveResponseHeaders(decodedPath, headerRules);
    const rangeHeader = req.headers.range;
    if (rangeHeader) {
      const match = rangeHeader.match(/^bytes=(\d*)-(\d*)$/);
      if (match) {
        const total = fileBuf.length;
        const startStr = match[1];
        const endStr = match[2];
        let start = -1;
        let end = -1;

        if (startStr === '' && endStr !== '') {
          // RFC 9110 suffix-byte-range-spec: last N bytes
          const suffixLength = Number.parseInt(endStr, 10);
          if (Number.isFinite(suffixLength) && suffixLength > 0 && total > 0) {
            start = Math.max(0, total - suffixLength);
            end = total - 1;
          }
        } else if (startStr !== '') {
          const parsedStart = Number.parseInt(startStr, 10);
          const parsedEnd = endStr !== '' ? Number.parseInt(endStr, 10) : total - 1;
          if (
            Number.isFinite(parsedStart) &&
            Number.isFinite(parsedEnd) &&
            parsedStart >= 0 &&
            parsedStart < total &&
            parsedStart <= parsedEnd
          ) {
            start = parsedStart;
            end = Math.min(parsedEnd, total - 1);
          }
        }

        if (start >= 0 && end >= start && end < total) {
          const chunk = fileBuf.subarray(start, end + 1);
          res.writeHead(206, {
            ...customHeaders,
            'Content-Type': contentType,
            'Content-Range': `bytes ${start}-${end}/${total}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': String(chunk.length),
          });
          res.end(chunk);
          return;
        }
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        res.end();
        return;
      }
    }
    res.writeHead(200, {
      ...customHeaders,
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Content-Length': String(fileBuf.length),
    });
    res.end(fileBuf);
  });

  return new Promise((resolvePromise, rejectPromise) => {
    server.on('error', rejectPromise);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        rejectPromise(new Error('Failed to bind local QA server'));
        return;
      }
      resolvePromise({ server, baseUrl: `http://127.0.0.1:${address.port}` });
    });
  });
}

function attachPageMonitors(page) {
  const issues = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      issues.push(`console.error: ${msg.text()}`);
    }
  });

  page.on('pageerror', (err) => {
    issues.push(`pageerror: ${err.message}`);
  });

  page.on('response', (response) => {
    if (response.status() >= 400) {
      issues.push(`HTTP ${response.status()}: ${response.url()}`);
    }
  });

  return issues;
}

async function collectCspViolations(page) {
  return page.evaluate(() => {
    return window.__qaCspViolations ?? [];
  });
}

async function ensureAxeLoaded(page, baseUrl) {
  const hasAxe = await page.evaluate(() => Boolean(window.axe));
  if (hasAxe) return;
  await page.evaluate(async (axeUrl) => {
    const policy =
      window.trustedTypes && typeof window.trustedTypes.createPolicy === 'function'
        ? window.trustedTypes.createPolicy('qa-axe-loader', {
            createScriptURL: (u) => u,
          })
        : null;
    await new Promise((resolvePromise, rejectPromise) => {
      const script = document.createElement('script');
      script.src = policy ? policy.createScriptURL(axeUrl) : axeUrl;
      script.onload = () => resolvePromise();
      script.onerror = () => rejectPromise(new Error(`Failed to load ${axeUrl}`));
      document.head.appendChild(script);
    });
  }, `${baseUrl}/__qa__/axe.min.js`);
}

async function runAxeCheck(page, baseUrl, label, failures) {
  await ensureAxeLoaded(page, baseUrl);

  const axeResults = await page.evaluate(async () => {
    return window.axe.run(document, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
      },
    });
  });

  for (const violation of axeResults.violations) {
    const targets = violation.nodes
      .slice(0, 3)
      .map((node) => node.target.join(' '))
      .join('; ');
    failures.push(
      `${label}: axe [${violation.impact}] ${violation.id} - ${violation.help} (${targets})`,
    );
  }
}

async function measureHomeLabPerformance(browser, baseUrl) {
  const failures = [];
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });

  await context.addInitScript(() => {
    window.__qaPerf = { lcp: null, cls: 0 };
    try {
      const lcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        if (entries.length > 0) {
          window.__qaPerf.lcp = entries[entries.length - 1].startTime;
        }
      });
      lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
    } catch {
      // Ignore if LCP PerformanceObserver is unavailable
    }
    try {
      const clsObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            window.__qaPerf.cls += entry.value;
          }
        }
      });
      clsObserver.observe({ type: 'layout-shift', buffered: true });
    } catch {
      // Ignore if layout-shift PerformanceObserver is unavailable
    }
  });

  const page = await context.newPage();
  const requestUrls = [];
  const externalRequests = [];

  page.on('request', (request) => {
    const url = request.url();
    requestUrls.push(url);
    if (url.startsWith('http://') || url.startsWith('https://')) {
      try {
        if (new URL(url).origin !== baseUrl) {
          externalRequests.push(url);
        }
      } catch {
        externalRequests.push(url);
      }
    }
  });

  try {
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);

    const metrics = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      const paints = performance.getEntriesByType('paint');
      const fcpEntry = paints.find((entry) => entry.name === 'first-contentful-paint');
      const resources = performance.getEntriesByType('resource');
      const jsDecodedBytes = resources
        .filter((res) => res.initiatorType === 'script' || /\.m?js(?:\?|$)/i.test(res.name))
        .reduce((sum, res) => sum + (res.decodedBodySize || 0), 0);

      return {
        fcpMs: fcpEntry ? Number(fcpEntry.startTime.toFixed(1)) : null,
        lcpMs:
          window.__qaPerf && window.__qaPerf.lcp !== null
            ? Number(window.__qaPerf.lcp.toFixed(1))
            : null,
        cls: window.__qaPerf ? Number(window.__qaPerf.cls.toFixed(4)) : 0,
        domContentLoadedMs: nav ? Number(nav.domContentLoadedEventEnd.toFixed(1)) : null,
        jsDecodedBytes,
      };
    });

    if (externalRequests.length > 0) {
      failures.push(
        `perf/home: detected ${externalRequests.length} external origin request(s): ${externalRequests.join(', ')}`,
      );
    }

    if (metrics.jsDecodedBytes > 95 * 1024) {
      failures.push(
        `perf/home: decoded JS budget exceeded (${metrics.jsDecodedBytes} B > 97280 B)`,
      );
    }

    return {
      failures,
      metrics: {
        ...metrics,
        requestCount: requestUrls.length,
        externalOriginCount: externalRequests.length,
      },
    };
  } catch (err) {
    failures.push(`perf/home: ${err instanceof Error ? err.message : String(err)}`);
    return { failures, metrics: null };
  } finally {
    await context.close();
  }
}

function slugForRoute(route) {
  if (route === '/') return 'home';
  return route.replace(/^\/|\/$/g, '').replace(/\//g, '-');
}

async function runAuditMatrix(browser, baseUrl, screenshotsDir, routes = ROUTES) {
  const failures = [];
  let checksCompleted = 0;

  for (const theme of THEMES) {
    for (const viewport of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
      });

      await context.addInitScript((selectedTheme) => {
        window.__qaCspViolations = [];
        document.addEventListener('securitypolicyviolation', (event) => {
          window.__qaCspViolations.push({
            directive: event.violatedDirective,
            effectiveDirective: event.effectiveDirective,
            blockedURI: event.blockedURI,
            sourceFile: event.sourceFile,
            lineNumber: event.lineNumber,
          });
        });
        if (selectedTheme === 'dark') {
          localStorage.setItem('theme', 'dark');
        } else {
          localStorage.removeItem('theme');
        }
      }, theme);

      for (const route of routes) {
        const label = `${route} [${viewport.name}, ${theme}]`;
        const page = await context.newPage();
        const runtimeIssues = attachPageMonitors(page);

        try {
          await page.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle' });

          const appliedTheme = await page.evaluate(() => document.documentElement.dataset.theme);
          if (appliedTheme !== theme) {
            failures.push(`${label}: expected data-theme="${theme}", got "${appliedTheme}"`);
          }

          const overflow = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
          }));
          if (overflow.scrollWidth > overflow.innerWidth + 1) {
            failures.push(
              `${label}: horizontal overflow detected (scrollWidth=${overflow.scrollWidth}, innerWidth=${overflow.innerWidth})`,
            );
          }

          const innerOverflow = await page.evaluate(() => {
            const viewportWidth = window.innerWidth;
            const selectors = [
              'main h1',
              'main h2',
              'main h3',
              'main p',
              'main figure',
              'main table',
              'main pre',
              'main section',
              'main article',
            ];
            const offenders = [];
            for (const el of document.querySelectorAll(selectors.join(', '))) {
              if (el.closest('dialog:not([open])')) continue;
              const style = window.getComputedStyle(el);
              if (style.display === 'none' || style.visibility === 'hidden') continue;
              const rect = el.getBoundingClientRect();
              if (rect.width === 0 || rect.height === 0) continue;

              let insideScrollContainer = false;
              let parent = el.parentElement;
              while (parent && parent !== document.body) {
                const parentStyle = window.getComputedStyle(parent);
                if (parentStyle.overflowX === 'auto' || parentStyle.overflowX === 'scroll') {
                  insideScrollContainer = true;
                  break;
                }
                parent = parent.parentElement;
              }
              if (insideScrollContainer) continue;

              if (rect.right > viewportWidth + 1.5) {
                offenders.push({
                  tag: el.tagName.toLowerCase(),
                  id: el.id || null,
                  right: Math.round(rect.right),
                  viewportWidth,
                  text: (el.textContent ?? '').trim().slice(0, 40),
                });
              }
            }
            return offenders.slice(0, 5);
          });
          if (innerOverflow.length > 0) {
            failures.push(
              `${label}: inner-container right-edge overflow detected (${JSON.stringify(innerOverflow)})`,
            );
          }

          const visibleStatusDots = await page.evaluate(() => {
            let visible = 0;
            for (const el of document.querySelectorAll('.status-dot-pulse')) {
              const style = window.getComputedStyle(el);
              const rect = el.getBoundingClientRect();
              if (
                style.display !== 'none' &&
                style.visibility !== 'hidden' &&
                Number.parseFloat(style.opacity) > 0 &&
                rect.width > 0 &&
                rect.height > 0
              ) {
                visible += 1;
              }
            }
            return visible;
          });
          if (visibleStatusDots > 0) {
            failures.push(
              `${label}: found ${visibleStatusDots} visible .status-dot-pulse element(s)`,
            );
          }

          // Load axe-core from same-origin ('self') so strict CSP + Trusted Types remain enforced
          await ensureAxeLoaded(page, baseUrl);
          const axeResults = await page.evaluate(async () => {
            return window.axe.run(document, {
              runOnly: {
                type: 'tag',
                values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
              },
            });
          });

          for (const violation of axeResults.violations) {
            const targets = violation.nodes
              .slice(0, 3)
              .map((node) => node.target.join(' '))
              .join('; ');
            failures.push(
              `${label}: axe [${violation.impact}] ${violation.id} - ${violation.help} (${targets})`,
            );
          }

          const cspViolations = await collectCspViolations(page);
          for (const csp of cspViolations) {
            failures.push(
              `${label}: CSP violation (${csp.effectiveDirective || csp.directive}) blocked "${csp.blockedURI}"`,
            );
          }

          for (const issue of runtimeIssues) {
            failures.push(`${label}: ${issue}`);
          }

          if (screenshotsDir) {
            const fileName = `${slugForRoute(route)}-${viewport.name}-${theme}.png`;
            await page.screenshot({
              path: join(screenshotsDir, fileName),
              fullPage: true,
            });
          }

          checksCompleted += 1;
        } catch (err) {
          failures.push(`${label}: ${err instanceof Error ? err.message : String(err)}`);
        } finally {
          await page.close();
        }
      }

      await context.close();
    }
  }

  return { failures, checksCompleted };
}

async function assertStickyHeaderHeight(page, route, failures) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForFunction(
    () => document.querySelector('[data-site-header]')?.getAttribute('data-scrolled') === 'false',
    null,
    { timeout: 5000 },
  );
  const topHeight = await page.evaluate(() => {
    const header = document.querySelector('[data-site-header]');
    return header ? Math.round(header.getBoundingClientRect().height) : -1;
  });
  if (topHeight <= 0 || topHeight > 56) {
    failures.push(
      `interactive/sticky-header(${route}, scrollY=0): expected height <= 56px, got ${topHeight}px`,
    );
  }

  const canScroll = await page.evaluate(
    () => document.documentElement.scrollHeight > window.innerHeight + 32,
  );
  if (!canScroll) {
    return;
  }

  await page.evaluate(() => window.scrollTo(0, 600));
  await page.waitForFunction(
    () => document.querySelector('[data-site-header]')?.getAttribute('data-scrolled') === 'true',
    null,
    { timeout: 5000 },
  );
  const scrolledHeight = await page.evaluate(() => {
    const header = document.querySelector('[data-site-header]');
    return header ? Math.round(header.getBoundingClientRect().height) : -1;
  });
  if (scrolledHeight <= 0 || scrolledHeight > 56) {
    failures.push(
      `interactive/sticky-header(${route}, scrollY=600): expected height <= 56px, got ${scrolledHeight}px`,
    );
  }

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForFunction(
    () => document.querySelector('[data-site-header]')?.getAttribute('data-scrolled') === 'false',
    null,
    { timeout: 5000 },
  );
}

async function checkHomeFooterFlush(page, label, failures) {
  const flushState = await page.evaluate(() => {
    const footer = document.querySelector('[data-site-footer]');
    if (!footer) return { found: false, blankBelowFooterPx: 9999 };
    const rect = footer.getBoundingClientRect();
    const docHeight = Math.max(
      document.documentElement.scrollHeight,
      document.body.scrollHeight,
      window.innerHeight,
    );
    const footerBottom = rect.bottom + window.scrollY;
    return {
      found: true,
      blankBelowFooterPx: Math.round(docHeight - footerBottom),
      docHeight: Math.round(docHeight),
      footerBottom: Math.round(footerBottom),
    };
  });
  if (!flushState.found || flushState.blankBelowFooterPx > 1) {
    failures.push(
      `${label}: footer not flush with bottom of document (${JSON.stringify(flushState)})`,
    );
  }
}

async function checkVisibleHomeNavLink(page, label, failures) {
  const navHome = await page.evaluate(() => {
    const links = Array.from(document.querySelectorAll('header nav a[href="/"]'));
    for (const link of links) {
      const style = window.getComputedStyle(link);
      const rect = link.getBoundingClientRect();
      if (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        Number.parseFloat(style.opacity) > 0 &&
        rect.width > 0 &&
        rect.height > 0
      ) {
        return {
          ok: /home/i.test((link.textContent ?? '').trim()),
          text: (link.textContent ?? '').trim(),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        };
      }
    }
    return { ok: false, count: links.length };
  });
  if (!navHome.ok) {
    failures.push(`${label}: visible Home nav link missing (${JSON.stringify(navHome)})`);
  }
}

async function runInteractiveChecks(browser, baseUrl) {
  const failures = [];
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });

  await context.addInitScript(() => {
    window.__qaCspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__qaCspViolations.push({
        directive: event.violatedDirective,
        effectiveDirective: event.effectiveDirective,
        blockedURI: event.blockedURI,
      });
    });
  });

  const page = await context.newPage();
  const runtimeIssues = attachPageMonitors(page);

  try {
    // 1. ThemeToggle persistence (Spatial Civic Atlas light default -> dark -> reload -> light)
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    const initialTheme = await page.evaluate(() => document.documentElement.dataset.theme);
    if (initialTheme !== 'light') {
      failures.push(`interactive/theme: expected initial light theme, got "${initialTheme}"`);
    }

    const themeButton = page.locator('[data-header-utilities] [data-theme-toggle]');
    await themeButton.waitFor({ state: 'visible', timeout: 5000 });
    await themeButton.click();

    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, {
      timeout: 5000,
    });

    await page.reload({ waitUntil: 'networkidle' });
    const persistedTheme = await page.evaluate(() => document.documentElement.dataset.theme);
    if (persistedTheme !== 'dark') {
      failures.push(
        `interactive/theme: dark theme did not persist across reload (got "${persistedTheme}")`,
      );
    }

    // Verify dual-theme canvas repaint in dark mode on Card 02 (#atlas-canvas-ttc) & footer flush
    await checkHomeFooterFlush(page, 'interactive/home-footer-dark', failures);
    await page.locator('.atlas-plate-ticks [data-atlas-jump="1"]').click();
    await page.waitForTimeout(350);
    const darkCanvasPainted = await page.evaluate(() => {
      const canvas = document.getElementById('atlas-canvas-ttc');
      if (!(canvas instanceof HTMLCanvasElement)) return { ok: false, reason: 'missing' };
      const ctx = canvas.getContext('2d');
      if (!ctx) return { ok: false, reason: 'no-ctx' };
      const px = ctx.getImageData(4, 4, 1, 1).data;
      return { ok: px[0] < 45 && px[1] < 45 && px[2] < 45 && px[3] === 255, rgba: Array.from(px) };
    });
    if (!darkCanvasPainted.ok) {
      failures.push(
        `interactive/home-atlas-theme: TTC canvas did not repaint to dark well (${JSON.stringify(darkCanvasPainted)})`,
      );
    }

    // Toggle back to light default and return to Card 01
    await themeButton.click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, {
      timeout: 5000,
    });
    await page.locator('.atlas-plate-ticks [data-atlas-jump="0"]').click();
    await page.waitForFunction(
      () =>
        document.querySelector('[data-atlas-counter]')?.textContent?.trim() === '01 / 08' &&
        document.querySelector('[data-atlas-track]')?.getAttribute('data-scrubbing') === 'false',
      null,
      { timeout: 5000 },
    );

    // 1a-pre. Visible Home nav link, footer flush in light mode, social SVG icons on Card 01 & footer, circular slider thumb
    await checkVisibleHomeNavLink(page, 'interactive/desktop-home-nav', failures);
    await checkHomeFooterFlush(page, 'interactive/home-footer-light', failures);

    const socialSvgAudit = await page.evaluate(() => {
      const checkScope = (rootSelector) => {
        const root = document.querySelector(rootSelector);
        if (!root) return { ok: false, reason: `missing ${rootSelector}` };
        const targets = [
          { name: 'email', sel: 'a[href^="mailto:"] svg' },
          { name: 'github', sel: 'a[href*="github.com"] svg' },
          { name: 'linkedin', sel: 'a[href*="linkedin.com"] svg' },
        ];
        const results = targets.map((t) => {
          const svg = root.querySelector(t.sel);
          if (!svg) return { name: t.name, ok: false, reason: 'missing-svg' };
          const rect = svg.getBoundingClientRect();
          const shapes = svg.querySelectorAll('path, circle, rect, line, polyline, polygon').length;
          return {
            name: t.name,
            ok: rect.width >= 12 && rect.height >= 12 && shapes >= 1,
            w: Math.round(rect.width),
            h: Math.round(rect.height),
            shapes,
          };
        });
        return { ok: results.every((r) => r.ok), results };
      };
      return {
        card01: checkScope('[data-atlas-card][data-index="0"]'),
        footer: checkScope('[data-site-footer]'),
      };
    });
    if (!socialSvgAudit.card01.ok || !socialSvgAudit.footer.ok) {
      failures.push(
        `interactive/social-icons: missing or zero-size inline SVG icons (${JSON.stringify(socialSvgAudit)})`,
      );
    }

    const sliderThumbAudit = await page.evaluate(() => {
      const slider = document.getElementById('atlas-carousel-slider');
      if (!slider) return { ok: false, reason: 'missing-slider' };

      const matchingRules = [];
      const visitRules = (ruleList) => {
        if (!ruleList) return;
        for (const rule of Array.from(ruleList)) {
          if (
            'selectorText' in rule &&
            typeof rule.selectorText === 'string' &&
            /atlas-slider[^\s,]*::-webkit-slider-thumb/i.test(rule.selectorText) &&
            !/:(?:hover|active|focus)/i.test(rule.selectorText)
          ) {
            matchingRules.push(rule);
          }
          if ('cssRules' in rule && rule.cssRules) {
            visitRules(rule.cssRules);
          }
        }
      };

      for (const sheet of Array.from(document.styleSheets)) {
        try {
          visitRules(sheet.cssRules);
        } catch {
          // Ignore cross-origin stylesheets
        }
      }

      let cssWidth = '';
      let cssHeight = '';
      let cssBorderRadius = '';
      let matchedSelector = null;
      for (const rule of matchingRules) {
        matchedSelector = matchedSelector ?? rule.selectorText;
        const st = rule.style;
        if (!cssWidth && st.width) cssWidth = st.width.trim();
        if (!cssHeight && st.height) cssHeight = st.height.trim();
        if (!cssBorderRadius) {
          cssBorderRadius = (st.borderRadius || st.borderTopLeftRadius || '').trim();
        }
      }

      const thumbSizeVar = window
        .getComputedStyle(slider)
        .getPropertyValue('--slider-thumb-size')
        .trim();
      const thumbSizePx = Number.parseFloat(thumbSizeVar);
      const thumbSizeOk = Number.isFinite(thumbSizePx) && thumbSizePx >= 20;

      const isCircularRadius = /^50%(?:\s+50%)*$/.test(cssBorderRadius);
      const widthNum = Number.parseFloat(cssWidth);
      const heightNum = Number.parseFloat(cssHeight);
      const dimsOk =
        (cssWidth.includes('--slider-thumb-size') && cssHeight.includes('--slider-thumb-size')) ||
        (Number.isFinite(widthNum) &&
          Number.isFinite(heightNum) &&
          widthNum >= 20 &&
          Math.abs(widthNum - heightNum) <= 1);

      const controlVal = slider.style.getPropertyValue('--control-value').trim();
      return {
        ok:
          matchingRules.length > 0 &&
          isCircularRadius &&
          dimsOk &&
          thumbSizeOk &&
          controlVal.length > 0,
        selector: matchedSelector,
        width: cssWidth,
        height: cssHeight,
        borderRadius: cssBorderRadius,
        thumbSizeVar,
        controlVal,
      };
    });
    if (!sliderThumbAudit.ok) {
      failures.push(
        `interactive/home-atlas-slider: expected circular slider thumb with synced --control-value (${JSON.stringify(sliderThumbAudit)})`,
      );
    }

    // 1b. Spatial Civic Atlas 3D Carousel: 8 cards, 6 painted canvases (Cards 02-07), editorial Cards 01 & 08
    await page.waitForFunction(
      () => document.documentElement.dataset.atlasPlatesLoaded === 'true',
      null,
      { timeout: 5000 },
    );
    const atlasState = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('[data-atlas-card]'));
      const expectedCanvasIds = [
        'atlas-canvas-ttc',
        'atlas-canvas-freight',
        'atlas-canvas-ckan',
        'atlas-canvas-retail',
        'atlas-canvas-bikes',
        'atlas-canvas-bab',
      ];
      const canvases = expectedCanvasIds.map((id, i) => {
        const card = cards[i + 1];
        const c = card?.querySelector(`#${id}`);
        if (!(c instanceof HTMLCanvasElement)) return { id, ok: false, reason: 'missing' };
        const rect = c.getBoundingClientRect();
        return {
          id,
          ok: rect.width > 120 && rect.height > 120 && c.width > 0 && c.height > 0,
          w: Math.round(rect.width),
          h: Math.round(rect.height),
        };
      });
      const card0Rect = cards[0]?.getBoundingClientRect() ?? { width: 0, height: 0 };
      const card7Rect = cards[7]?.getBoundingClientRect() ?? { width: 0, height: 0 };
      const editorialOk =
        Boolean(cards[0] && !cards[0].querySelector('canvas')) &&
        Boolean(cards[7] && !cards[7].querySelector('canvas')) &&
        card0Rect.width > 200 &&
        card0Rect.height > 160 &&
        card7Rect.width > 200 &&
        card7Rect.height > 160;
      return {
        cardCount: cards.length,
        canvases,
        editorialOk,
        card0H: Math.round(card0Rect.height),
        card7H: Math.round(card7Rect.height),
      };
    });
    if (
      atlasState.cardCount !== 8 ||
      atlasState.canvases.some((c) => !c.ok) ||
      !atlasState.editorialOk
    ) {
      failures.push(
        `interactive/home-atlas: expected 8 cards, 6 painted canvases (02-07), and editorial Cards 01 & 08 (${JSON.stringify(atlasState)})`,
      );
    }

    // Exercise Card 02 (Unified TTC Transit Delays): view toggle + Pause/Play motion toggle
    await page.locator('.atlas-plate-ticks [data-atlas-jump="1"]').click();
    await page.waitForFunction(
      () => document.querySelector('[data-atlas-counter]')?.textContent?.trim() === '02 / 08',
      null,
      { timeout: 5000 },
    );
    await page.locator('[data-ttc-view="timeline"]').click();
    const ttcTimelinePressed = await page
      .locator('[data-ttc-view="timeline"]')
      .getAttribute('aria-pressed');
    if (ttcTimelinePressed !== 'true') {
      failures.push('interactive/home-atlas: Card 02 TTC timeline view toggle failed');
    }
    await page.locator('[data-ttc-view="radial"]').click();

    const ttcPlayBtn = page.locator('[data-ttc-play]');
    const beforeTtcLabel = (await ttcPlayBtn.textContent())?.trim() ?? '';
    await ttcPlayBtn.click();
    const afterTtcLabel = (await ttcPlayBtn.textContent())?.trim() ?? '';
    if (beforeTtcLabel !== 'Pause' || afterTtcLabel !== 'Play') {
      failures.push(
        `interactive/home-atlas: expected Pause -> Play toggle on Card 02 [data-ttc-play], got "${beforeTtcLabel}" -> "${afterTtcLabel}"`,
      );
    }
    await ttcPlayBtn.click();

    // Exercise Card 03 (Marine Trade Flow): Geometry -> 4-Port Disruptions -> Geometry
    await page.locator('.atlas-plate-ticks [data-atlas-jump="2"]').click();
    await page.waitForFunction(
      () => document.querySelector('[data-atlas-counter]')?.textContent?.trim() === '03 / 08',
      null,
      { timeout: 5000 },
    );
    await page.locator('[data-freight-view="ports"]').click();
    const portsPressed = await page
      .locator('[data-freight-view="ports"]')
      .getAttribute('aria-pressed');
    const shockVisible = await page.locator('[data-freight-shock-group]').isVisible();
    if (portsPressed !== 'true' || !shockVisible) {
      failures.push(
        `interactive/home-atlas: Card 03 Marine Trade ports view toggle failed (pressed=${portsPressed}, shockVisible=${shockVisible})`,
      );
    }
    await page.locator('[data-freight-view="geometry"]').click();

    // Exercise Card 04 (Civic AI / Open Data Assistant): RentSafeTO -> STR -> RentSafeTO
    await page.locator('.atlas-plate-ticks [data-atlas-jump="3"]').click();
    await page.waitForFunction(
      () => document.querySelector('[data-atlas-counter]')?.textContent?.trim() === '04 / 08',
      null,
      { timeout: 5000 },
    );
    await page.locator('[data-ckan-scenario="str"]').click();
    const strPressed = await page
      .locator('[data-ckan-scenario="str"]')
      .getAttribute('aria-pressed');
    if (strPressed !== 'true') {
      failures.push('interactive/home-atlas: Card 04 STR scenario toggle failed');
    }
    const strSummary = (await page.locator('[data-ckan-summary]').textContent()) ?? '';
    if (!strSummary.includes('-63%')) {
      failures.push(`interactive/home-atlas: Card 04 STR summary did not update ("${strSummary}")`);
    }
    await page.locator('[data-ckan-scenario="rentsafe"]').click();

    // Exercise Card 05 (Retail BI): Scorecard -> Cohorts -> Scorecard
    await page.locator('.atlas-plate-ticks [data-atlas-jump="4"]').click();
    await page.waitForFunction(
      () => document.querySelector('[data-atlas-counter]')?.textContent?.trim() === '05 / 08',
      null,
      { timeout: 5000 },
    );
    await page.locator('[data-retail-view="cohorts"]').click();
    const cohortsPressed = await page
      .locator('[data-retail-view="cohorts"]')
      .getAttribute('aria-pressed');
    if (cohortsPressed !== 'true') {
      failures.push('interactive/home-atlas: Card 05 Retail Cohorts view toggle failed');
    }
    await page.locator('[data-retail-view="scorecard"]').click();

    // Exercise Card 06 (Toronto Bike Thefts & Bike Share): Wards -> Ridership -> Wards
    await page.locator('.atlas-plate-ticks [data-atlas-jump="5"]').click();
    await page.waitForFunction(
      () => document.querySelector('[data-atlas-counter]')?.textContent?.trim() === '06 / 08',
      null,
      { timeout: 5000 },
    );
    await page.locator('[data-bikes-view="ridership"]').click();
    const ridershipPressed = await page
      .locator('[data-bikes-view="ridership"]')
      .getAttribute('aria-pressed');
    if (ridershipPressed !== 'true') {
      failures.push('interactive/home-atlas: Card 06 Ridership view toggle failed');
    }
    await page.locator('[data-bikes-view="wards"]').click();

    // Exercise Card 07 (Low-Risk Equity Monitor): Risk vs. Return -> Extra Return -> Risk vs. Return
    await page.locator('.atlas-plate-ticks [data-atlas-jump="6"]').click();
    await page.waitForFunction(
      () => document.querySelector('[data-atlas-counter]')?.textContent?.trim() === '07 / 08',
      null,
      { timeout: 5000 },
    );
    await page.locator('[data-bab-view="alphas"]').click();
    const alphasPressed = await page
      .locator('[data-bab-view="alphas"]')
      .getAttribute('aria-pressed');
    if (alphasPressed !== 'true') {
      failures.push('interactive/home-atlas: Card 07 Equity alphas view toggle failed');
    }
    await page.locator('[data-bab-view="sml"]').click();

    // Exercise continuous range slider scrubbing to Plate 08 (08 / 08) and verify centered geometry
    await page.locator('.atlas-plate-ticks [data-atlas-jump="0"]').click();
    await page.waitForFunction(
      () =>
        document.querySelector('[data-atlas-counter]')?.textContent?.trim() === '01 / 08' &&
        document.querySelector('[data-atlas-track]')?.getAttribute('data-scrubbing') === 'false',
      null,
      { timeout: 5000 },
    );
    await page.locator('#atlas-carousel-slider').fill('1000');
    await page.locator('#atlas-carousel-slider').dispatchEvent('input');
    await page.locator('#atlas-carousel-slider').dispatchEvent('change');
    await page.waitForFunction(
      () =>
        document.querySelector('[data-atlas-counter]')?.textContent?.trim() === '08 / 08' &&
        (document.querySelector('[data-atlas-live]')?.textContent ?? '').includes('08 of 08'),
      null,
      { timeout: 5000 },
    );

    await page.waitForFunction(
      () =>
        document.querySelector('[data-atlas-track]')?.getAttribute('data-scrubbing') === 'false',
      null,
      { timeout: 5000 },
    );
    await page.waitForTimeout(150);
    const deskCard8Center = await page.evaluate(() => {
      const track = document.querySelector('[data-atlas-track]');
      const card = document.querySelectorAll('[data-atlas-card]')[7];
      if (!track || !card) return { ok: false };
      const tr = track.getBoundingClientRect();
      const cr = card.getBoundingClientRect();
      const leftGap = Math.round(cr.left - tr.left);
      const rightGap = Math.round(tr.right - cr.right);
      return {
        ok: Math.abs(leftGap - rightGap) <= 4 && cr.left >= tr.left - 1 && cr.right <= tr.right + 1,
        leftGap,
        rightGap,
      };
    });
    if (!deskCard8Center.ok) {
      failures.push(
        `interactive/home-atlas-center(desktop): Card 08 off-center (${JSON.stringify(deskCard8Center)})`,
      );
    }

    // Jump back to Card 01 and verify slider ArrowRight/ArrowLeft smooth glide
    await page.locator('.atlas-plate-ticks [data-atlas-jump="0"]').click();
    await page.waitForFunction(
      () =>
        document.querySelector('[data-atlas-counter]')?.textContent?.trim() === '01 / 08' &&
        document.querySelector('[data-atlas-track]')?.getAttribute('data-scrubbing') === 'false',
      null,
      { timeout: 5000 },
    );

    const sliderEl = page.locator('#atlas-carousel-slider');
    await sliderEl.focus();
    await page.waitForTimeout(820);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(140);
    const midFlightLeft = await page.evaluate(
      () => document.querySelector('[data-atlas-track]')?.scrollLeft ?? 0,
    );
    await page.waitForTimeout(650);
    const settledLeft = await page.evaluate(
      () => document.querySelector('[data-atlas-track]')?.scrollLeft ?? 0,
    );
    if (!(midFlightLeft > 10 && midFlightLeft < settledLeft - 20)) {
      failures.push(
        `interactive/home-atlas-glide: ArrowRight did not animate smoothly (midFlightLeft=${Math.round(midFlightLeft)}, settledLeft=${Math.round(settledLeft)})`,
      );
    }
    await page.waitForFunction(
      () => document.querySelector('[data-atlas-counter]')?.textContent?.trim() === '02 / 08',
      null,
      { timeout: 5000 },
    );
    await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(
      () => document.querySelector('[data-atlas-counter]')?.textContent?.trim() === '01 / 08',
      null,
      { timeout: 5000 },
    );

    // 1a. Sticky header height <= 56px at scrollY=0 (and scrollY=600 when scrollable), scrolled-header axe, and unique view-transition-name check
    await assertStickyHeaderHeight(page, '/', failures);

    const homeCanScroll = await page.evaluate(
      () => document.documentElement.scrollHeight > window.innerHeight + 32,
    );
    if (homeCanScroll) {
      await page.evaluate(() => window.scrollTo(0, 520));
      await page.waitForFunction(
        () =>
          document.querySelector('[data-site-header]')?.getAttribute('data-scrolled') === 'true',
        null,
        { timeout: 5000 },
      );
      await runAxeCheck(page, baseUrl, 'interactive/home-scrolled-header', failures);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForFunction(
        () =>
          document.querySelector('[data-site-header]')?.getAttribute('data-scrolled') === 'false',
        null,
        { timeout: 5000 },
      );
    }

    const dupVtHome = await page.evaluate(() => {
      const seen = new Set();
      const dups = [];
      for (const el of document.querySelectorAll(
        '[data-site-header-bar], [data-vt-title], [data-vt-metric]',
      )) {
        const name = window.getComputedStyle(el).viewTransitionName;
        if (name && name !== 'none') {
          if (seen.has(name)) dups.push(name);
          seen.add(name);
        }
      }
      return dups;
    });
    if (dupVtHome.length > 0) {
      failures.push(
        `interactive/view-transitions(/): duplicate view-transition-name: ${dupVtHome.join(', ')}`,
      );
    }

    // 2. CommandPalette (Ctrl+K), hover DOM stability, arrow nav, + Pagefind search for CKAN
    await page.keyboard.press('Control+k');
    const dialog = page.locator('dialog[open]').first();
    await dialog.waitFor({ state: 'visible', timeout: 5000 });

    const hoverStable = await page.evaluate(() => {
      const buttons = Array.from(
        document.querySelectorAll('#command-palette-dialog [data-palette-results] button'),
      );
      if (buttons.length < 2) return false;
      const target = buttons[1];
      target.dispatchEvent(new window.MouseEvent('mouseenter', { bubbles: false }));
      return target.isConnected && target.getAttribute('aria-current') === 'true';
    });
    if (!hoverStable) {
      failures.push(
        'interactive/command-palette: hover mouseenter replaced DOM node or failed to toggle active item',
      );
    }

    const searchInput = page.locator('#command-palette-input');
    await searchInput.fill('CKAN');

    const ckanResult = dialog
      .getByRole('button', { name: /Toronto Open Data AI Assistant/i })
      .first();
    await ckanResult.waitFor({ state: 'visible', timeout: 10000 });

    // WCAG 2.1 A/AA axe check while CommandPalette is open with search results rendered
    await runAxeCheck(page, baseUrl, 'interactive/command-palette-open', failures);

    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden', timeout: 5000 });

    // 2b. Projects category filtering (All -> Featured -> All) verifying real computed visibility (not just class)
    await page.goto(`${baseUrl}/projects/`, { waitUntil: 'networkidle' });
    const countVisibleProjects = async () =>
      page.evaluate(
        () =>
          Array.from(document.querySelectorAll('[data-project-card]')).filter(
            (el) => window.getComputedStyle(el).display !== 'none',
          ).length,
      );
    const allCardCount = await countVisibleProjects();
    await page.locator('[data-filter-btn="featured"]').click();
    const featuredCardCount = await countVisibleProjects();
    await page.locator('[data-filter-btn="all"]').click();
    const restoredCardCount = await countVisibleProjects();
    if (
      allCardCount < 7 ||
      featuredCardCount < 1 ||
      featuredCardCount >= allCardCount ||
      restoredCardCount !== allCardCount
    ) {
      failures.push(
        `interactive/projects-filter: unexpected computed visible counts (all=${allCardCount}, featured=${featuredCardCount}, restored=${restoredCardCount})`,
      );
    }

    const headingLeadIssues = await page.evaluate(() => {
      const issues = [];
      for (const card of document.querySelectorAll('[data-project-card]:not(.hidden)')) {
        const h2 = card.querySelector('h2');
        const metric = card.querySelector('[data-vt-metric]');
        if (!h2 || !metric) continue;
        const h2Rect = h2.getBoundingClientRect();
        const metricRect = metric.getBoundingClientRect();
        if (h2Rect.top >= metricRect.top) {
          issues.push({
            title: (h2.textContent ?? '').trim().slice(0, 40),
            h2Top: Math.round(h2Rect.top),
            metricTop: Math.round(metricRect.top),
          });
        }
      }
      return issues;
    });
    if (headingLeadIssues.length > 0) {
      failures.push(
        `interactive/projects-hierarchy: h2 does not lead above [data-vt-metric] (${JSON.stringify(headingLeadIssues)})`,
      );
    }

    // 2c. Project detail .prose-editorial start Y <= 420px on 1440x900 desktop (+ sticky header height on /projects/world-bicycle-day/)
    const proseStartRoutes = [
      '/projects/world-bicycle-day/',
      '/projects/civic-heartbeat-ttc/',
      '/projects/agentic-job-search-platform/',
    ];
    for (const detailRoute of proseStartRoutes) {
      await page.goto(`${baseUrl}${detailRoute}`, { waitUntil: 'networkidle' });
      const proseTop = await page.evaluate(() => {
        const prose = document.querySelector('.prose-editorial');
        return prose ? Math.round(prose.getBoundingClientRect().top) : -1;
      });
      if (proseTop < 0 || proseTop > 420) {
        failures.push(
          `interactive/prose-start(${detailRoute}): expected .prose-editorial y <= 420px at 1440x900, got ${proseTop}px`,
        );
      }
      if (detailRoute === '/projects/world-bicycle-day/') {
        await assertStickyHeaderHeight(page, detailRoute, failures);
      }
    }

    // 2d. /about/ portrait photo + interactive career trajectory canvas check
    await page.goto(`${baseUrl}/about/`, { waitUntil: 'networkidle' });
    const aboutState = await page.evaluate(() => {
      const img = document.querySelector('.about-portrait-img');
      const canvas = document.getElementById('about-trajectory-canvas');
      const imgRect = img ? img.getBoundingClientRect() : { width: 0, height: 0 };
      const canvasRect = canvas ? canvas.getBoundingClientRect() : { width: 0, height: 0 };
      return {
        imgComplete: Boolean(img && 'complete' in img && img.complete),
        imgNaturalWidth: img && 'naturalWidth' in img ? img.naturalWidth : 0,
        imgWidth: Math.round(imgRect.width),
        canvasPainted:
          canvas instanceof HTMLCanvasElement &&
          canvas.width > 0 &&
          canvas.height > 0 &&
          canvasRect.width > 200,
      };
    });
    if (
      !aboutState.imgComplete ||
      aboutState.imgNaturalWidth < 200 ||
      aboutState.imgWidth < 180 ||
      !aboutState.canvasPainted
    ) {
      failures.push(
        `interactive/about: portrait or trajectory canvas invalid (${JSON.stringify(aboutState)})`,
      );
    }

    await page.locator('[data-stop-btn="bengaluru"]').click();
    await page.waitForFunction(
      () => document.querySelector('[data-stop-org]')?.textContent?.trim() === 'Accenture',
      null,
      { timeout: 5000 },
    );

    // 3. Resume Markdown endpoint + CopyMarkdownControl
    await page.goto(`${baseUrl}/resume/`, { waitUntil: 'networkidle' });
    const copyControl = page.locator('[data-copy-markdown-control]');
    await copyControl.waitFor({ state: 'visible', timeout: 5000 });

    const resumeFetch = await page.evaluate(async () => {
      const response = await fetch('/resume.md');
      const text = await response.text();
      return { status: response.status, length: text.trim().length, head: text.slice(0, 60) };
    });

    if (resumeFetch.status !== 200 || resumeFetch.length === 0) {
      failures.push(
        `interactive/resume.md: expected HTTP 200 non-empty Markdown, got HTTP ${resumeFetch.status} (${resumeFetch.length} chars)`,
      );
    }

    const pdfFetch = await page.evaluate(async () => {
      const response = await fetch('/assets/pdf/Resume_Ruchir_Attri.pdf');
      const buf = await response.arrayBuffer();
      return {
        status: response.status,
        contentType: response.headers.get('content-type') ?? '',
        bytes: buf.byteLength,
      };
    });

    if (
      pdfFetch.status !== 200 ||
      !pdfFetch.contentType.includes('application/pdf') ||
      pdfFetch.bytes < 1000
    ) {
      failures.push(
        `interactive/resume.pdf: expected HTTP 200 PDF, got HTTP ${pdfFetch.status} (${pdfFetch.contentType}, ${pdfFetch.bytes} bytes)`,
      );
    }

    const rssFetch = await page.evaluate(async () => {
      const response = await fetch('/rss.xml');
      const text = await response.text();
      return {
        status: response.status,
        contentType: response.headers.get('content-type') ?? '',
        hasRssRoot: text.includes('<rss') && text.includes('<channel>'),
        itemCount: (text.match(/<item>/g) ?? []).length,
      };
    });

    if (rssFetch.status !== 200 || !rssFetch.hasRssRoot || rssFetch.itemCount < 1) {
      failures.push(
        `interactive/rss.xml: expected HTTP 200 RSS feed with items, got HTTP ${rssFetch.status} (hasRssRoot=${rssFetch.hasRssRoot}, items=${rssFetch.itemCount})`,
      );
    }

    const ogFetch = await page.evaluate(async () => {
      const response = await fetch('/og/default.png');
      const buf = await response.arrayBuffer();
      return {
        status: response.status,
        contentType: response.headers.get('content-type') ?? '',
        bytes: buf.byteLength,
      };
    });

    if (
      ogFetch.status !== 200 ||
      !ogFetch.contentType.includes('image/png') ||
      ogFetch.bytes < 5000
    ) {
      failures.push(
        `interactive/og-default: expected HTTP 200 PNG, got HTTP ${ogFetch.status} (${ogFetch.contentType}, ${ogFetch.bytes} bytes)`,
      );
    }

    // 4. DiagramZoom modal + axe check + inline SVG integrity across all 6 diagram project pages
    for (const route of DIAGRAM_ROUTES) {
      await page.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle' });
      const diagramFigure = page.locator('[data-diagram-zoom]').first();
      await diagramFigure.scrollIntoViewIfNeeded();
      await diagramFigure.waitFor({ state: 'visible', timeout: 5000 });

      const svgMetrics = await page.evaluate(() => {
        const svg = document.querySelector('[data-diagram-zoom] svg[role="img"]');
        if (!svg) {
          return { found: false, width: 0, height: 0, invalidChildCount: 0, titleCount: 0 };
        }
        const rect = svg.getBoundingClientRect();
        return {
          found: true,
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          invalidChildCount: svg.querySelectorAll('p, ol').length,
          titleCount: svg.querySelectorAll('title').length,
        };
      });

      if (
        !svgMetrics.found ||
        svgMetrics.width < 250 ||
        svgMetrics.height < 100 ||
        svgMetrics.invalidChildCount > 0 ||
        svgMetrics.titleCount < 1
      ) {
        failures.push(
          `interactive/diagram(${route}): invalid inline SVG inside DiagramZoom (found=${svgMetrics.found}, width=${svgMetrics.width}, height=${svgMetrics.height}, invalidPOrOl=${svgMetrics.invalidChildCount}, titleCount=${svgMetrics.titleCount})`,
        );
      }

      if (route === '/projects/ckan-mcp-server/') {
        // Verify static inline TOC anchor click clears the sticky site header
        const tocLinks = page.locator('[data-toc-nav] [data-toc-link]');
        if ((await tocLinks.count()) >= 2) {
          const secondTocLink = tocLinks.nth(1);
          const targetSlug = await secondTocLink.getAttribute('data-toc-link');
          await secondTocLink.click();
          await page.waitForTimeout(150);
          const tocClearance = await page.evaluate((slug) => {
            const header =
              document.querySelector('[data-site-header-bar]') ??
              document.querySelector('[data-site-header]');
            const heading = slug ? document.getElementById(slug) : null;
            const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
            const headingTop = heading ? heading.getBoundingClientRect().top : -1;
            return {
              found: Boolean(heading),
              headingTop: Math.round(headingTop),
              headerBottom: Math.round(headerBottom),
            };
          }, targetSlug);
          if (!tocClearance.found || tocClearance.headingTop < tocClearance.headerBottom - 1) {
            failures.push(
              `interactive/toc-clearance(${route}): heading "${targetSlug}" obscured behind sticky site header (headingTop=${tocClearance.headingTop}, headerBottom=${tocClearance.headerBottom})`,
            );
          }
        }

        const flagshipExpand = page.getByRole('button', { name: /Expand diagram/i }).first();
        await flagshipExpand.waitFor({ state: 'visible', timeout: 5000 });
        await flagshipExpand.click();
        await dialog.waitFor({ state: 'visible', timeout: 5000 });

        // WCAG 2.1 A/AA axe check while DiagramZoom dialog is open
        await runAxeCheck(page, baseUrl, 'interactive/diagram-zoom-open', failures);

        await page.getByRole('button', { name: /Close expanded diagram/i }).click();
        await dialog.waitFor({ state: 'hidden', timeout: 5000 });
      }
    }

    // 5. DiagramZoom modal on /design-system/
    await page.goto(`${baseUrl}/design-system/`, { waitUntil: 'networkidle' });
    const expandButton = page.getByRole('button', { name: /Expand diagram/i }).first();
    await expandButton.waitFor({ state: 'visible', timeout: 5000 });
    await expandButton.click();
    await dialog.waitFor({ state: 'visible', timeout: 5000 });
    await page.getByRole('button', { name: /Close expanded diagram/i }).click();
    await dialog.waitFor({ state: 'hidden', timeout: 5000 });

    // 6. Client-side ColorizationLab on /projects/image-colorization-gan/
    const modelRequestsBeforeClick = [];
    const trackModelRequest = (request) => {
      if (request.url().includes('/models/colorization/')) {
        modelRequestsBeforeClick.push(request.url());
      }
    };
    page.on('request', trackModelRequest);
    await page.goto(`${baseUrl}/projects/image-colorization-gan/`, { waitUntil: 'networkidle' });
    page.off('request', trackModelRequest);

    if (modelRequestsBeforeClick.length > 0) {
      failures.push(
        `interactive/colorization-lab: weights fetched before opt-in click (${modelRequestsBeforeClick.join(', ')})`,
      );
    }

    const colorizeLab = page.locator('[data-colorization-lab]');
    await colorizeLab.scrollIntoViewIfNeeded();
    await colorizeLab.waitFor({ state: 'visible', timeout: 5000 });

    await page.locator('[data-colorize-run]').click();
    await page.waitForFunction(
      () => {
        const el = document.querySelector('[data-colorization-lab]');
        return el?.getAttribute('data-lab-ready') === 'true';
      },
      null,
      { timeout: 60000 },
    );

    const ganStats = await page.evaluate(() => {
      const el = document.querySelector('[data-colorization-lab]');
      return {
        model: document.querySelector('[data-metric-model]')?.textContent?.trim() ?? '',
        psnr: document.querySelector('[data-metric-psnr]')?.textContent?.trim() ?? '',
        mse: document.querySelector('[data-metric-mse]')?.textContent?.trim() ?? '',
        meanChroma: Number(el?.getAttribute('data-lab-mean-chroma') ?? '0'),
      };
    });

    if (
      !ganStats.model.includes('Pix2Pix') ||
      !ganStats.psnr.includes('dB') ||
      !Number.isFinite(ganStats.meanChroma) ||
      ganStats.meanChroma < 2.0
    ) {
      failures.push(
        `interactive/colorization-lab(pix2pix): invalid inference metrics (${JSON.stringify(ganStats)})`,
      );
    }

    // Switch to Baseline CNN and verify second model executes cleanly
    await page.locator('[data-colorize-model="baseline-cnn"]').click();
    await page.waitForFunction(
      () => {
        const modelText = document.querySelector('[data-metric-model]')?.textContent?.trim() ?? '';
        const statusText =
          document.querySelector('[data-colorize-status]')?.textContent?.trim() ?? '';
        return modelText.includes('Baseline CNN') && statusText.startsWith('Ready');
      },
      null,
      { timeout: 60000 },
    );

    await page.locator('[data-compare-mode="pred-gt"]').click();
    await runAxeCheck(page, baseUrl, 'interactive/colorization-lab-active', failures);

    // 7. /projects/ domain filter + URL sync
    await page.goto(`${baseUrl}/projects/`, { waitUntil: 'networkidle' });
    const biFilterBtn = page.locator('[data-filter-btn="bi"]');
    await biFilterBtn.waitFor({ state: 'visible', timeout: 5000 });
    await biFilterBtn.click();
    const visibleCardsAfterFilter = await page.locator('[data-project-card]:not(.hidden)').count();
    if (visibleCardsAfterFilter !== 6) {
      failures.push(
        `interactive/projects-filter: expected 6 Data & BI cards, got ${visibleCardsAfterFilter}`,
      );
    }
    if (!page.url().includes('category=bi')) {
      failures.push(
        `interactive/projects-filter: expected URL sync with category=bi, got ${page.url()}`,
      );
    }

    // 8. Smoke-test embedded interactive labs across published project case studies
    const labChecks = [
      { route: '/projects/kidney-paired-donation/', selector: '#kpd-lab' },
      { route: '/projects/ckan-mcp-server/', selector: '#ckan-lab' },
      { route: '/projects/betting-against-beta/', selector: '#bab-lab' },
      { route: '/projects/freight-flow/', selector: '#freight-lab' },
      { route: '/projects/world-bicycle-day/', selector: '#cycling-lab' },
      { route: '/projects/canada-renewable-energy/', selector: '#energy-lab' },
    ];
    for (const check of labChecks) {
      await page.goto(`${baseUrl}${check.route}`, { waitUntil: 'networkidle' });
      const labEl = page.locator(check.selector).first();
      await labEl.scrollIntoViewIfNeeded();
      await labEl.waitFor({ state: 'visible', timeout: 5000 });
      const tabButtons = labEl.locator('[role="tab"]');
      const tabCount = await tabButtons.count();
      if (tabCount > 1) {
        await tabButtons.nth(1).click();
        // Allow 160ms editorial color transition to settle before axe samples computed colors
        await page.waitForTimeout(220);
      }
      await runAxeCheck(page, baseUrl, `interactive${check.route}`, failures);
    }

    // 9. Civic Heartbeat interactive Web Audio / Canvas instrument smoke check on /projects/civic-heartbeat-ttc/
    await page.goto(`${baseUrl}/projects/civic-heartbeat-ttc/`, { waitUntil: 'networkidle' });
    const chPlayer = page.locator('[data-civic-heartbeat-player]').first();
    await chPlayer.scrollIntoViewIfNeeded();
    await chPlayer.waitFor({ state: 'visible', timeout: 5000 });
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-civic-heartbeat-player]')
          ?.getAttribute('data-player-ready') === 'true',
      null,
      { timeout: 10000 },
    );

    const initialPlayerState = await page.evaluate(() => {
      const playBtn = document.querySelector('[data-ch-play]');
      const muteBtn = document.querySelector('[data-ch-mute]');
      const canvas = document.querySelector('[data-ch-canvas]');
      const rect = canvas ? canvas.getBoundingClientRect() : { width: 0, height: 0 };
      return {
        playPressed: playBtn?.getAttribute('aria-pressed') ?? '',
        mutePressed: muteBtn?.getAttribute('aria-pressed') ?? '',
        canvasWidth: Math.round(rect.width),
        canvasHeight: Math.round(rect.height),
      };
    });

    if (
      initialPlayerState.playPressed !== 'false' ||
      initialPlayerState.mutePressed !== 'true' ||
      initialPlayerState.canvasWidth < 200 ||
      initialPlayerState.canvasHeight < 120
    ) {
      failures.push(
        `interactive/civic-heartbeat-player: invalid initial paused/muted/canvas state (${JSON.stringify(initialPlayerState)})`,
      );
    }

    // Exercise controls: Include Diversions toggle, track Solo/Mute, and 168-hour scrubber
    await page.locator('[data-ch-diversions]').click();
    const divPressed = await page.locator('[data-ch-diversions]').getAttribute('aria-pressed');
    if (divPressed !== 'true') {
      failures.push(`interactive/civic-heartbeat-player: diversions toggle failed`);
    }

    await page.locator('[data-ch-track-mute="subway"]').click();
    const subMuted = await page
      .locator('[data-ch-track-mute="subway"]')
      .getAttribute('aria-pressed');
    if (subMuted !== 'true') {
      failures.push(`interactive/civic-heartbeat-player: subway mute toggle failed`);
    }
    await page.locator('[data-ch-track-mute="subway"]').click();

    await page.locator('[data-ch-scrubber]').fill('65');
    await page.locator('[data-ch-scrubber]').dispatchEvent('input');
    const liveText = await page.locator('[data-ch-live]').textContent();
    if (!liveText || !liveText.includes('Wed')) {
      failures.push(
        `interactive/civic-heartbeat-player: scrubber failed to update live readout (got "${liveText}")`,
      );
    }

    await runAxeCheck(page, baseUrl, 'interactive/civic-heartbeat-player-active', failures);

    const cspViolations = await collectCspViolations(page);
    for (const csp of cspViolations) {
      failures.push(
        `interactive: CSP violation (${csp.effectiveDirective || csp.directive}) blocked "${csp.blockedURI}"`,
      );
    }

    for (const issue of runtimeIssues) {
      failures.push(`interactive: ${issue}`);
    }
  } catch (err) {
    failures.push(`interactive: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    await context.close();
  }

  return failures;
}

async function runReducedMotionChecks(browser, baseUrl) {
  const failures = [];
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });

  const page = await context.newPage();
  const runtimeIssues = attachPageMonitors(page);

  try {
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    const initialReduced = await page.evaluate(() => {
      const btn = document.querySelector('[data-ttc-play]');
      return {
        state: btn?.getAttribute('data-state') ?? '',
        label: btn?.textContent?.trim() ?? '',
        motionAttr: document.documentElement.dataset.motion ?? '',
      };
    });
    if (
      initialReduced.state !== 'paused' ||
      initialReduced.label !== 'Play' ||
      initialReduced.motionAttr !== ''
    ) {
      failures.push(
        `reduced-motion/home-atlas: expected initial paused state with "Play" label on [data-ttc-play], got ${JSON.stringify(initialReduced)}`,
      );
    }

    // Explicit Play opt-in on Card 02 MUST enable motion even under OS prefers-reduced-motion: reduce
    const ttcPlayBtn = page.locator('[data-ttc-play]');
    await ttcPlayBtn.scrollIntoViewIfNeeded();
    await ttcPlayBtn.click();
    await page.waitForTimeout(200);
    const optedIn = await page.evaluate(() => {
      const btn = document.querySelector('[data-ttc-play]');
      return {
        state: btn?.getAttribute('data-state') ?? '',
        label: btn?.textContent?.trim() ?? '',
        motionAttr: document.documentElement.dataset.motion ?? '',
      };
    });
    if (optedIn.state !== 'running' || optedIn.label !== 'Pause' || optedIn.motionAttr !== 'on') {
      failures.push(
        `reduced-motion/home-atlas: explicit Play opt-in did not activate motion (${JSON.stringify(optedIn)})`,
      );
    }

    // Opt-in MUST persist across navigation (/ -> /projects/ -> /) and page reload so 3D carousel never drops out
    await page.goto(`${baseUrl}/projects/`, { waitUntil: 'networkidle' });
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    await page.reload({ waitUntil: 'networkidle' });
    const persistedMotion = await page.evaluate(() => {
      const card1 = document.querySelectorAll('[data-atlas-card]')[1];
      return {
        motionAttr: document.documentElement.dataset.motion ?? '',
        card1Transform: card1 ? window.getComputedStyle(card1).transform : '',
      };
    });
    if (
      persistedMotion.motionAttr !== 'on' ||
      !persistedMotion.card1Transform ||
      persistedMotion.card1Transform === 'none'
    ) {
      failures.push(
        `reduced-motion/home-atlas-persist: motion opt-in or 3D perspective lost after nav/reload (${JSON.stringify(persistedMotion)})`,
      );
    }

    for (const issue of runtimeIssues) {
      failures.push(`reduced-motion: ${issue}`);
    }
  } catch (err) {
    failures.push(`reduced-motion: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    await context.close();
  }

  return failures;
}

async function runMobileInteractiveChecks(browser, baseUrl) {
  const failures = [];
  const context = await browser.newContext({
    viewport: { width: 375, height: 812 },
  });

  await context.addInitScript(() => {
    window.__qaCspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__qaCspViolations.push({
        directive: event.violatedDirective,
        effectiveDirective: event.effectiveDirective,
        blockedURI: event.blockedURI,
      });
    });
  });

  const page = await context.newPage();
  const runtimeIssues = attachPageMonitors(page);

  try {
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });

    const mobileSummary = page.locator('[data-mobile-nav] > summary');
    await mobileSummary.waitFor({ state: 'visible', timeout: 5000 });

    // 1. Mobile carousel centering check on Card 02 & Card 07 (zero right-edge clipping)
    for (const cardIdx of [1, 6]) {
      await page.locator(`.atlas-plate-ticks [data-atlas-jump="${cardIdx}"]`).click();
      await page.waitForTimeout(800);
      const mobCenter = await page.evaluate((idx) => {
        const track = document.querySelector('[data-atlas-track]');
        const card = document.querySelectorAll('[data-atlas-card]')[idx];
        if (!track || !card) return { ok: false, idx };
        const tr = track.getBoundingClientRect();
        const cr = card.getBoundingClientRect();
        const leftGap = Math.round(cr.left - tr.left);
        const rightGap = Math.round(tr.right - cr.right);
        return {
          idx,
          ok:
            Math.abs(leftGap - rightGap) <= 4 && cr.left >= tr.left - 1 && cr.right <= tr.right + 1,
          leftGap,
          rightGap,
        };
      }, cardIdx);
      if (!mobCenter.ok) {
        failures.push(`mobile/home-atlas-center: card off-center (${JSON.stringify(mobCenter)})`);
      }
    }
    await page.locator('.atlas-plate-ticks [data-atlas-jump="0"]').click();
    await page.waitForTimeout(500);

    // 2. Mobile nav Escape closes drawer and returns focus to <summary>
    await mobileSummary.click();
    const firstMobileLink = page.locator('[data-mobile-nav] nav a').first();
    await firstMobileLink.waitFor({ state: 'visible', timeout: 5000 });
    await firstMobileLink.focus();
    await page.keyboard.press('Escape');

    const navAfterEscape = await page.evaluate(() => {
      const details = document.querySelector('[data-mobile-nav]');
      const summary = details?.querySelector('summary');
      return {
        isOpen: Boolean(details?.hasAttribute('open')),
        focusRestored: document.activeElement === summary,
      };
    });
    if (navAfterEscape.isOpen || !navAfterEscape.focusRestored) {
      failures.push(
        `mobile/nav-escape: expected closed drawer and summary focus (${JSON.stringify(navAfterEscape)})`,
      );
    }

    // 2. Mobile CommandPalette opens visibly (rect.width > 0), closes cleanly, unlocks scroll, and restores focus
    await mobileSummary.click();
    const mobilePaletteBtn = page.locator('[data-mobile-utilities] [data-command-palette-open]');
    await mobilePaletteBtn.waitFor({ state: 'visible', timeout: 5000 });
    await mobilePaletteBtn.click();

    const dialog = page.locator('#command-palette-dialog[open]');
    await dialog.waitFor({ state: 'visible', timeout: 5000 });

    const openState = await page.evaluate(() => {
      const el = document.getElementById('command-palette-dialog');
      const rect = el ? el.getBoundingClientRect() : { width: 0, height: 0, right: 0 };
      const mobileNav = document.querySelector('[data-mobile-nav]');
      return {
        isOpen: Boolean(el?.hasAttribute('open')),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        right: Math.round(rect.right),
        innerWidth: window.innerWidth,
        scrollLocked: document.documentElement.classList.contains('overflow-hidden'),
        mobileNavOpen: Boolean(mobileNav?.hasAttribute('open')),
      };
    });

    if (
      !openState.isOpen ||
      openState.width <= 0 ||
      openState.height <= 0 ||
      openState.right > openState.innerWidth + 1 ||
      !openState.scrollLocked ||
      openState.mobileNavOpen
    ) {
      failures.push(
        `mobile/command-palette-open: invalid dialog state at 375x812 (${JSON.stringify(openState)})`,
      );
    }

    await runAxeCheck(page, baseUrl, 'mobile/command-palette-open', failures);

    const closeBtn = page.locator('#command-palette-dialog [data-palette-close]');
    await closeBtn.click();
    await dialog.waitFor({ state: 'hidden', timeout: 5000 });
    await page.waitForFunction(
      () => !document.documentElement.classList.contains('overflow-hidden'),
      null,
      { timeout: 5000 },
    );

    const closedState = await page.evaluate(() => {
      const el = document.getElementById('command-palette-dialog');
      const summary = document.querySelector('[data-mobile-nav] > summary');
      return {
        isOpen: Boolean(el?.hasAttribute('open')),
        scrollLocked: document.documentElement.classList.contains('overflow-hidden'),
        focusRestored: document.activeElement === summary,
      };
    });

    if (closedState.isOpen || closedState.scrollLocked || !closedState.focusRestored) {
      failures.push(
        `mobile/command-palette-close: expected closed dialog, unlocked scroll, and summary focus (${JSON.stringify(closedState)})`,
      );
    }

    const cspViolations = await collectCspViolations(page);
    for (const csp of cspViolations) {
      failures.push(
        `mobile-interactive: CSP violation (${csp.effectiveDirective || csp.directive}) blocked "${csp.blockedURI}"`,
      );
    }

    for (const issue of runtimeIssues) {
      failures.push(`mobile-interactive: ${issue}`);
    }
  } catch (err) {
    failures.push(`mobile-interactive: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    await context.close();
  }

  return failures;
}

async function runMobileScrolledHeaderCheck(browser, baseUrl) {
  const failures = [];
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  await context.addInitScript(() => {
    window.__qaCspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__qaCspViolations.push({
        directive: event.violatedDirective,
        effectiveDirective: event.effectiveDirective,
        blockedURI: event.blockedURI,
      });
    });
  });

  const page = await context.newPage();
  const runtimeIssues = attachPageMonitors(page);

  try {
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    const homeCanScroll = await page.evaluate(
      () => document.documentElement.scrollHeight > window.innerHeight + 32,
    );
    if (!homeCanScroll) {
      await page.goto(`${baseUrl}/projects/`, { waitUntil: 'networkidle' });
    }

    // Verify scrolled mobile header pins flush to top: 0 with zero top gap and <= 56px height
    await page.evaluate(() => window.scrollTo(0, 420));
    await page.waitForFunction(
      () => document.querySelector('[data-site-header]')?.getAttribute('data-scrolled') === 'true',
      null,
      { timeout: 5000 },
    );
    const headerState = await page.evaluate(() => {
      const header = document.querySelector('[data-site-header]');
      const bar = document.querySelector('[data-site-header-bar]');
      const headerRect = header
        ? header.getBoundingClientRect()
        : { top: -1, width: 0, height: -1 };
      const barStyle = bar ? window.getComputedStyle(bar) : null;
      return {
        top: Math.round(headerRect.top),
        width: Math.round(headerRect.width),
        height: Math.round(headerRect.height),
        clientWidth: document.documentElement.clientWidth,
        borderRadius: barStyle?.borderTopLeftRadius ?? '',
      };
    });
    if (
      headerState.top !== 0 ||
      headerState.width < headerState.clientWidth - 1 ||
      headerState.height <= 0 ||
      headerState.height > 56 ||
      headerState.borderRadius !== '0px'
    ) {
      failures.push(
        `mobile-scrolled-header: expected flush full-width header <= 56px at top=0, got ${JSON.stringify(headerState)}`,
      );
    }

    const cspViolations = await collectCspViolations(page);
    for (const csp of cspViolations) {
      failures.push(
        `mobile-scrolled-header: CSP violation (${csp.effectiveDirective || csp.directive}) blocked "${csp.blockedURI}"`,
      );
    }

    for (const issue of runtimeIssues) {
      failures.push(`mobile-scrolled-header: ${issue}`);
    }
  } catch (err) {
    failures.push(`mobile-scrolled-header: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    await context.close();
  }

  return failures;
}

async function runCivicInteractiveChecks(browser, baseUrl) {
  const failures = [];
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });

  await context.addInitScript(() => {
    window.__qaCspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__qaCspViolations.push({
        directive: event.violatedDirective,
        effectiveDirective: event.effectiveDirective,
        blockedURI: event.blockedURI,
      });
    });
  });

  const page = await context.newPage();
  const runtimeIssues = attachPageMonitors(page);

  try {
    // 1. /atlas/ choropleth, layer switching, ward selector, footer email & OGLT
    await page.goto(`${baseUrl}/atlas/`, { waitUntil: 'networkidle' });
    await page.waitForFunction(
      () => document.querySelectorAll('#toronto-map .ward-poly').length === 25,
      null,
      { timeout: 5000 },
    );

    const atlasChecks = await page.evaluate(() => ({
      wardCount: document.querySelectorAll('#toronto-map .ward-poly').length,
      miniTowers: document.querySelectorAll('#home-tower-list .civic-tower-mini-row').length,
      footerText: document.querySelector('[data-site-footer]')?.textContent ?? '',
    }));
    if (atlasChecks.wardCount !== 25) {
      failures.push(`civic/atlas: expected 25 ward polygons, got ${atlasChecks.wardCount}`);
    }
    if (atlasChecks.miniTowers !== 6) {
      failures.push(`civic/atlas: expected 6 preview towers, got ${atlasChecks.miniTowers}`);
    }
    if (!atlasChecks.footerText.includes('contact@tothedata.org')) {
      failures.push('civic/atlas: civic footer missing contact@tothedata.org');
    }
    if (
      !atlasChecks.footerText.includes(
        'Contains information licensed under the Open Government Licence - Toronto.',
      )
    ) {
      failures.push('civic/atlas: civic footer missing verbatim OGLT attribution');
    }

    await page.locator('[data-atlas-layer="str"]').click();
    const strHigh = (await page.locator('#atlas-legend-high').textContent()) ?? '';
    if (strHigh.trim() !== '2,555') {
      failures.push(`civic/atlas: STR layer legend expected 2,555, got "${strHigh}"`);
    }

    await page.locator('#home-ward-select').selectOption('10');
    const ward10Name = (await page.locator('#atlas-d-name').textContent()) ?? '';
    if (!ward10Name.includes('Spadina-Fort York')) {
      failures.push(`civic/atlas: selecting Ward 10 did not update dossier ("${ward10Name}")`);
    }

    // Keyboard activation on a ward polygon must retain focus inside the choropleth map
    const mapFocusState = await page.evaluate(() => {
      const target = document.querySelector('#toronto-map .ward-poly[data-ward="11"]');
      if (!(target instanceof SVGElement)) return { ok: false, reason: 'missing ward 11 path' };
      target.focus();
      target.dispatchEvent(
        new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      );
      const active = document.activeElement;
      return {
        ok:
          active instanceof SVGElement &&
          active.getAttribute('data-ward') === '11' &&
          active.getAttribute('aria-pressed') === 'true',
        activeTag: active?.tagName ?? 'null',
        activeWard: active?.getAttribute('data-ward') ?? null,
      };
    });
    if (!mapFocusState.ok) {
      failures.push(
        `civic/atlas: keyboard Enter on Ward 11 lost focus (${JSON.stringify(mapFocusState)})`,
      );
    }

    // 2. /wards/?ward=14 spotlight, filter, and column focus
    await page.goto(`${baseUrl}/wards/?ward=14`, { waitUntil: 'networkidle' });
    await page.waitForFunction(
      () => document.querySelectorAll('#ward-table tbody tr').length === 25,
      null,
      { timeout: 5000 },
    );
    const spotlightHidden = await page.locator('#ward-spotlight').isHidden();
    if (spotlightHidden) {
      failures.push('civic/wards: ?ward=14 did not open ward spotlight');
    }
    await page.locator('#ward-search').fill('Spadina');
    const visibleWards = await page.evaluate(
      () =>
        Array.from(document.querySelectorAll('#ward-table tbody tr')).filter((r) => !r.hidden)
          .length,
    );
    if (visibleWards !== 1) {
      failures.push(`civic/wards: filter "Spadina" expected 1 visible row, got ${visibleWards}`);
    }

    // 3. /towers/ 15 rows and filter
    await page.goto(`${baseUrl}/towers/`, { waitUntil: 'networkidle' });
    await page.waitForFunction(
      () => document.querySelectorAll('#tower-table tbody tr').length === 15,
      null,
      { timeout: 5000 },
    );
    const firstTower = (await page.locator('#tower-table tbody tr th').first().textContent()) ?? '';
    if (!firstTower.includes('251 JARVIS ST')) {
      failures.push(`civic/towers: expected #1 tower 251 JARVIS ST, got "${firstTower}"`);
    }

    // 4. /episodes/ & EP04 receipt + cross-links
    await page.goto(`${baseUrl}/episodes/`, { waitUntil: 'networkidle' });
    const epLinksOk = await page.evaluate(() => {
      const ep04Link = document.querySelector('a[href="/episodes/ep04-1987-zombie-permits/"]');
      const ttcLink = document.querySelector('a[href="/projects/civic-heartbeat-ttc/"]');
      const igEp04 = document.querySelector(
        'a[href="https://www.instagram.com/reel/DhYzpiUy_n0/"]',
      );
      return Boolean(ep04Link && ttcLink && igEp04);
    });
    if (!epLinksOk) {
      failures.push(
        'civic/episodes: missing EP04 receipt link, Reel DhYzpiUy_n0, or TTC cross-link',
      );
    }

    // 5. Scoped PDF HTTP headers (Resume inline vs 25-Ward receipt attachment) & Resume zero download attr
    const pdfHeaders = await page.evaluate(async () => {
      const resumeRes = await fetch('/assets/pdf/Resume_Ruchir_Attri.pdf', { method: 'GET' });
      const receiptRes = await fetch('/downloads/2026-Toronto-25-Ward-Data-Receipt.pdf', {
        method: 'GET',
      });
      return {
        resumeStatus: resumeRes.status,
        resumeDisp: resumeRes.headers.get('content-disposition'),
        resumeCsp: resumeRes.headers.get('content-security-policy'),
        receiptStatus: receiptRes.status,
        receiptDisp: receiptRes.headers.get('content-disposition'),
        receiptCsp: receiptRes.headers.get('content-security-policy'),
      };
    });
    const expectedPdfCsp = "default-src 'self'; base-uri 'none'; frame-ancestors 'none'";
    if (
      pdfHeaders.resumeStatus !== 200 ||
      pdfHeaders.resumeDisp !== 'inline' ||
      pdfHeaders.resumeCsp !== expectedPdfCsp
    ) {
      failures.push(
        `civic/pdf: Resume PDF expected 200 + inline + PDF CSP, got ${JSON.stringify(pdfHeaders)}`,
      );
    }
    if (
      pdfHeaders.receiptStatus !== 200 ||
      pdfHeaders.receiptDisp !== 'attachment; filename="2026-Toronto-25-Ward-Data-Receipt.pdf"' ||
      pdfHeaders.receiptCsp !== expectedPdfCsp
    ) {
      failures.push(
        `civic/pdf: 25-Ward PDF expected 200 + attachment filename + PDF CSP, got ${JSON.stringify(pdfHeaders)}`,
      );
    }

    await page.goto(`${baseUrl}/resume/`, { waitUntil: 'networkidle' });
    const resumePdfAttrs = await page.evaluate(() => {
      const links = Array.from(
        document.querySelectorAll('a[href="/assets/pdf/Resume_Ruchir_Attri.pdf"]'),
      );
      return {
        count: links.length,
        anyDownload: links.some((a) => a.hasAttribute('download')),
      };
    });
    if (resumePdfAttrs.count === 0 || resumePdfAttrs.anyDownload) {
      failures.push(
        `civic/resume-pdf: Resume PDF links must exist with zero download attr (${JSON.stringify(resumePdfAttrs)})`,
      );
    }

    const cspViolations = await collectCspViolations(page);
    for (const csp of cspViolations) {
      failures.push(
        `civic/interactive: CSP violation (${csp.effectiveDirective || csp.directive}) blocked "${csp.blockedURI}"`,
      );
    }
    for (const issue of runtimeIssues) {
      failures.push(`civic/interactive: ${issue}`);
    }
  } catch (err) {
    failures.push(`civic/interactive: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    await context.close();
  }

  return failures;
}

async function runConsentBannerAuditChecks(browser, baseUrl) {
  const failures = [];
  const consentRoutes = ['/', '/privacy/'];

  for (const theme of THEMES) {
    for (const viewport of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
      });

      await context.addInitScript((selectedTheme) => {
        Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', {
          get: () => false,
          configurable: true,
        });
        window.__qaCspViolations = [];
        document.addEventListener('securitypolicyviolation', (event) => {
          window.__qaCspViolations.push({
            directive: event.violatedDirective,
            effectiveDirective: event.effectiveDirective,
            blockedURI: event.blockedURI,
          });
        });
        localStorage.removeItem('tothedata_consent');
        localStorage.removeItem('tothedata_optout');
        localStorage.removeItem('tothedata_owner_ignore');
        if (selectedTheme === 'dark') {
          localStorage.setItem('theme', 'dark');
        } else {
          localStorage.removeItem('theme');
        }
      }, theme);

      try {
        for (const route of consentRoutes) {
          const label = `consent-banner ${route} [${viewport.name}, ${theme}]`;
          const page = await context.newPage();
          const runtimeIssues = attachPageMonitors(page);

          try {
            await page.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle' });

            const banner = page.locator('#analytics-consent-banner');
            await banner.waitFor({ state: 'visible', timeout: 5000 });
            const bannerVisible = await page.evaluate(() => {
              const el = document.getElementById('analytics-consent-banner');
              return Boolean(el && !el.hidden);
            });
            if (!bannerVisible) {
              failures.push(`${label}: expected #analytics-consent-banner to be visible (!hidden)`);
            }

            await runAxeCheck(page, baseUrl, label, failures);

            await page.keyboard.press('Escape');
            await banner.waitFor({ state: 'hidden', timeout: 5000 });

            const trigger =
              route === '/privacy/'
                ? page.getByRole('button', { name: 'Manage analytics preferences' })
                : page.locator('[data-consent-open]').first();
            await trigger.scrollIntoViewIfNeeded();
            await trigger.click();
            await banner.waitFor({ state: 'visible', timeout: 5000 });

            await page.keyboard.press('Escape');
            await banner.waitFor({ state: 'hidden', timeout: 5000 });

            const focusRestored = await trigger.evaluate((el) => document.activeElement === el);
            if (!focusRestored) {
              const activeTag = await page.evaluate(() => {
                const active = document.activeElement;
                return active ? `${active.tagName.toLowerCase()}#${active.id}` : 'null';
              });
              failures.push(
                `${label}: Escape did not restore focus to trigger button (activeElement=${activeTag})`,
              );
            }

            const cspViolations = await collectCspViolations(page);
            for (const csp of cspViolations) {
              failures.push(
                `${label}: CSP violation (${csp.effectiveDirective || csp.directive}) blocked "${csp.blockedURI}"`,
              );
            }

            for (const issue of runtimeIssues) {
              failures.push(`${label}: ${issue}`);
            }
          } catch (err) {
            failures.push(`${label}: ${err instanceof Error ? err.message : String(err)}`);
          } finally {
            await page.close();
          }
        }
      } finally {
        await context.close();
      }
    }
  }

  return failures;
}

async function runTabletHomeChecks(browser, baseUrl) {
  const failures = [];
  for (const theme of THEMES) {
    const label = `/ [tablet-768x1024, ${theme}]`;
    const context = await browser.newContext({
      viewport: { width: 768, height: 1024 },
    });

    await context.addInitScript((selectedTheme) => {
      window.__qaCspViolations = [];
      document.addEventListener('securitypolicyviolation', (event) => {
        window.__qaCspViolations.push({
          directive: event.violatedDirective,
          effectiveDirective: event.effectiveDirective,
          blockedURI: event.blockedURI,
        });
      });
      if (selectedTheme === 'dark') {
        localStorage.setItem('theme', 'dark');
      } else {
        localStorage.removeItem('theme');
      }
    }, theme);

    const page = await context.newPage();
    const runtimeIssues = attachPageMonitors(page);

    try {
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });

      const appliedTheme = await page.evaluate(() => document.documentElement.dataset.theme);
      if (appliedTheme !== theme) {
        failures.push(`${label}: expected data-theme="${theme}", got "${appliedTheme}"`);
      }

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      if (overflow.scrollWidth > overflow.innerWidth + 1) {
        failures.push(
          `${label}: horizontal overflow detected (scrollWidth=${overflow.scrollWidth}, innerWidth=${overflow.innerWidth})`,
        );
      }

      await checkVisibleHomeNavLink(page, label, failures);
      await checkHomeFooterFlush(page, label, failures);

      const tabletCanvasState = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('[data-atlas-card]'));
        const ids = [
          'atlas-canvas-ttc',
          'atlas-canvas-freight',
          'atlas-canvas-ckan',
          'atlas-canvas-retail',
          'atlas-canvas-bikes',
          'atlas-canvas-bab',
        ];
        const canvases = ids.map((id) => {
          const c = document.getElementById(id);
          if (!(c instanceof HTMLCanvasElement)) return { id, ok: false };
          const r = c.getBoundingClientRect();
          return { id, ok: r.width > 120 && r.height > 120 && c.width > 0 && c.height > 0 };
        });
        return { cardCount: cards.length, canvases };
      });
      if (tabletCanvasState.cardCount !== 8 || tabletCanvasState.canvases.some((c) => !c.ok)) {
        failures.push(
          `${label}: invalid tablet deck/canvases (${JSON.stringify(tabletCanvasState)})`,
        );
      }

      await runAxeCheck(page, baseUrl, label, failures);

      const cspViolations = await collectCspViolations(page);
      for (const csp of cspViolations) {
        failures.push(
          `${label}: CSP violation (${csp.effectiveDirective || csp.directive}) blocked "${csp.blockedURI}"`,
        );
      }
      for (const issue of runtimeIssues) {
        failures.push(`${label}: ${issue}`);
      }
    } catch (err) {
      failures.push(`${label}: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      await page.close();
      await context.close();
    }
  }
  return failures;
}

async function main() {
  const startedAt = Date.now();
  const { screenshotsDir, routePrefixes } = parseArgs(process.argv.slice(2));

  if (!existsSync(DIST_DIR)) {
    console.error(`Build output directory not found: ${DIST_DIR}. Run npm run build first.`);
    process.exit(1);
  }

  const isTargeted = routePrefixes.length > 0;
  const targetRoutes = isTargeted
    ? ROUTES.filter((route) => routePrefixes.some((prefix) => routeMatchesPrefix(route, prefix)))
    : ROUTES;

  if (isTargeted && targetRoutes.length === 0) {
    console.error(
      `No routes matched --route ${routePrefixes.join(', ')}. Available routes:\n  ${ROUTES.join('\n  ')}`,
    );
    process.exit(1);
  }

  if (screenshotsDir) {
    mkdirSync(screenshotsDir, { recursive: true });
  }

  const executablePath = resolveBrowserExecutable();
  const { server, baseUrl } = await startStaticServer();

  let browser;
  try {
    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });

    if (isTargeted) {
      const perf = targetRoutes.includes('/')
        ? await measureHomeLabPerformance(browser, baseUrl)
        : { failures: [], metrics: null };
      const matrix = await runAuditMatrix(browser, baseUrl, screenshotsDir, targetRoutes);
      const allFailures = [...perf.failures, ...matrix.failures];

      if (perf.metrics) {
        const jsKb = (perf.metrics.jsDecodedBytes / 1024).toFixed(1);
        console.log(
          `Lab performance (/ desktop light): FCP=${perf.metrics.fcpMs ?? 'n/a'}ms, LCP=${perf.metrics.lcpMs ?? 'n/a'}ms, CLS=${perf.metrics.cls}, DOMContentLoaded=${perf.metrics.domContentLoadedMs ?? 'n/a'}ms, JS=${jsKb} KB decoded (${perf.metrics.jsDecodedBytes} B), requests=${perf.metrics.requestCount} (${perf.metrics.externalOriginCount} external origins).`,
        );
      }

      const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
      if (allFailures.length > 0) {
        console.error(
          `Targeted browser QA failed for --route ${routePrefixes.join(', ')} (${allFailures.length} issue(s), ${elapsedSec}s):`,
        );
        for (const failure of allFailures) {
          console.error(`  - ${failure}`);
        }
        process.exitCode = 1;
        return;
      }

      console.log(
        `Targeted browser QA passed (${executablePath ?? 'playwright-default'}, ${elapsedSec}s): ${matrix.checksCompleted} route/viewport/theme checks across ${targetRoutes.length} route(s) [${targetRoutes.join(', ')}] (1440x900 + 375x812, axe WCAG 2.1 AA, CSP, console, viewport + inner-container overflow). Run bare \`npm run qa:browser\` for the full interactive gate.`,
      );
      return;
    }

    const perf = await measureHomeLabPerformance(browser, baseUrl);
    const matrix = await runAuditMatrix(browser, baseUrl, screenshotsDir, ROUTES);
    const interactiveFailures = await runInteractiveChecks(browser, baseUrl);
    const civicInteractiveFailures = await runCivicInteractiveChecks(browser, baseUrl);
    const reducedMotionFailures = await runReducedMotionChecks(browser, baseUrl);
    const mobileInteractiveFailures = await runMobileInteractiveChecks(browser, baseUrl);
    const mobileHeaderFailures = await runMobileScrolledHeaderCheck(browser, baseUrl);
    const tabletHomeFailures = await runTabletHomeChecks(browser, baseUrl);
    const consentBannerFailures = await runConsentBannerAuditChecks(browser, baseUrl);
    const allFailures = [
      ...perf.failures,
      ...matrix.failures,
      ...interactiveFailures,
      ...civicInteractiveFailures,
      ...reducedMotionFailures,
      ...mobileInteractiveFailures,
      ...mobileHeaderFailures,
      ...tabletHomeFailures,
      ...consentBannerFailures,
    ];

    if (perf.metrics) {
      const jsKb = (perf.metrics.jsDecodedBytes / 1024).toFixed(1);
      console.log(
        `Lab performance (/ desktop light): FCP=${perf.metrics.fcpMs ?? 'n/a'}ms, LCP=${perf.metrics.lcpMs ?? 'n/a'}ms, CLS=${perf.metrics.cls}, DOMContentLoaded=${perf.metrics.domContentLoadedMs ?? 'n/a'}ms, JS=${jsKb} KB decoded (${perf.metrics.jsDecodedBytes} B), requests=${perf.metrics.requestCount} (${perf.metrics.externalOriginCount} external origins).`,
      );
    }

    if (allFailures.length > 0) {
      console.error(`Browser QA failed (${allFailures.length} issue(s)):`);
      for (const failure of allFailures) {
        console.error(`  - ${failure}`);
      }
      process.exitCode = 1;
      return;
    }

    console.log(
      `Browser QA passed (${executablePath ?? 'playwright-default'}): ${matrix.checksCompleted} route/viewport/theme checks (1440x900 + 375x812, axe WCAG 2.1 AA, CSP, console, viewport + inner-container overflow) + desktop/mobile interactive ThemeToggle, CommandPalette/Pagefind, inline TOC clearance, editorial regression guards, resume.md, all ${DIAGRAM_ROUTES.length} DiagramZoom SVGs, and lab performance checks.`,
    );
  } finally {
    if (browser) {
      await browser.close();
    }
    await new Promise((resolveClose) => server.close(resolveClose));
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
