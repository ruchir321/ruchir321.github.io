/* global document, window, localStorage, fetch, performance, PerformanceObserver, URL */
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

function discoverCivicHeartbeatRoutes() {
  const chDistDir = join(DIST_DIR, 'civic-heartbeat');
  if (!existsSync(chDistDir)) {
    return [];
  }
  const routes = [];
  for (const entry of readdirSync(chDistDir)) {
    const fullPath = join(chDistDir, entry);
    if (statSync(fullPath).isDirectory() && existsSync(join(fullPath, 'index.html'))) {
      routes.push(`/civic-heartbeat/${entry}/`);
    }
  }
  return routes.sort();
}

const ROUTES = [
  '/',
  '/projects/',
  ...DIAGRAM_ROUTES,
  '/projects/image-colorization-gan/',
  '/writing/',
  ...discoverWritingRoutes(),
  '/civic-heartbeat/',
  ...discoverCivicHeartbeatRoutes(),
  '/resume/',
  '/design-system/',
];

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
];

const THEMES = ['dark', 'light'];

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
    } else {
      console.error(`Unrecognized argument: ${arg}`);
      process.exit(1);
    }
  }
  return { screenshotsDir };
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

function startStaticServer() {
  const axeSource = readFileSync(AXE_MIN_PATH, 'utf8');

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
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(readFileSync(filePath));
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

async function runAxeCheck(page, baseUrl, label, failures) {
  const hasAxe = await page.evaluate(() => Boolean(window.axe));
  if (!hasAxe) {
    // Load axe-core from same-origin ('self') so strict CSP remains enforced
    await page.addScriptTag({ url: `${baseUrl}/__qa__/axe.min.js` });
  }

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

    if (metrics.jsDecodedBytes > 25 * 1024) {
      failures.push(
        `perf/home: decoded JS budget exceeded (${metrics.jsDecodedBytes} B > 25600 B)`,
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

async function runAuditMatrix(browser, baseUrl, screenshotsDir) {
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
        if (selectedTheme === 'light') {
          localStorage.setItem('theme', 'light');
        } else {
          localStorage.removeItem('theme');
        }
      }, theme);

      for (const route of ROUTES) {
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

          // Load axe-core from same-origin ('self') so strict CSP remains enforced
          await page.addScriptTag({ url: `${baseUrl}/__qa__/axe.min.js` });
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
    // 1. ThemeToggle persistence (Obsidian Cobalt dark default -> light -> reload -> dark)
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    const initialTheme = await page.evaluate(() => document.documentElement.dataset.theme);
    if (initialTheme !== 'dark') {
      failures.push(`interactive/theme: expected initial dark theme, got "${initialTheme}"`);
    }

    const themeButton = page.locator('[data-header-utilities] [data-theme-toggle]');
    await themeButton.waitFor({ state: 'visible', timeout: 5000 });
    await themeButton.click();

    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, {
      timeout: 5000,
    });

    await page.reload({ waitUntil: 'networkidle' });
    const persistedTheme = await page.evaluate(() => document.documentElement.dataset.theme);
    if (persistedTheme !== 'light') {
      failures.push(
        `interactive/theme: light theme did not persist across reload (got "${persistedTheme}")`,
      );
    }

    // Toggle back to dark default
    await themeButton.click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, {
      timeout: 5000,
    });

    // 1a. HeroSpecimenDeck Tinder-style drag-and-flick physics (CSP-safe WAAPI)
    const heroDeck = page.locator('[data-hero-deck]');
    const heroStack = page.locator('[data-hero-stack]');
    await heroStack.scrollIntoViewIfNeeded();
    await heroStack.waitFor({ state: 'visible', timeout: 5000 });
    const initialDeckIndex = await heroDeck.getAttribute('data-active-index');
    const stackBox = await heroStack.boundingBox();
    if (!stackBox) {
      failures.push('interactive/hero-deck: boundingBox unavailable');
    } else {
      const startX = stackBox.x + stackBox.width * 0.72;
      const startY = stackBox.y + stackBox.height * 0.45;
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX - 160, startY + 8, { steps: 12 });
      await page.mouse.up();
      await page.waitForFunction(
        () => document.querySelector('[data-hero-deck]')?.getAttribute('data-active-index') === '1',
        null,
        { timeout: 5000 },
      );
      const afterDragIndex = await heroDeck.getAttribute('data-active-index');
      if (initialDeckIndex !== '0' || afterDragIndex !== '1') {
        failures.push(
          `interactive/hero-deck: expected drag to advance index 0 -> 1 (got ${initialDeckIndex} -> ${afterDragIndex})`,
        );
      }
      // Wait for fly-out animation to complete cleanly
      await page.waitForTimeout(380);
    }

    // 1b. Floating Liquid-Glass scrolled navbar, ChapterPill reveal + axe, and unique view-transition-name check
    await page.evaluate(() => window.scrollTo(0, 520));
    await page.waitForFunction(
      () =>
        document.querySelector('[data-site-header]')?.getAttribute('data-scrolled') === 'true' &&
        document.querySelector('[data-chapter-pill]')?.getAttribute('data-visible') === 'true',
      null,
      { timeout: 5000 },
    );
    await runAxeCheck(page, baseUrl, 'interactive/home-scrolled-glass', failures);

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

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForFunction(
      () => document.querySelector('[data-site-header]')?.getAttribute('data-scrolled') === 'false',
      null,
      { timeout: 5000 },
    );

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

    const ckanResult = dialog.getByRole('button', { name: /CKAN MCP Server/i }).first();
    await ckanResult.waitFor({ state: 'visible', timeout: 10000 });

    // WCAG 2.1 A/AA axe check while CommandPalette is open with search results rendered
    await runAxeCheck(page, baseUrl, 'interactive/command-palette-open', failures);

    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden', timeout: 5000 });

    // 2b. Projects domain filter tabs
    await page.goto(`${baseUrl}/projects/`, { waitUntil: 'networkidle' });
    const allCardCount = await page.locator('[data-project-card]:not(.hidden)').count();
    await page.locator('[data-filter-btn="featured"]').click();
    const featuredCardCount = await page.locator('[data-project-card]:not(.hidden)').count();
    if (allCardCount < 7 || featuredCardCount < 1 || featuredCardCount >= allCardCount) {
      failures.push(
        `interactive/projects-filter: unexpected counts (all=${allCardCount}, featured=${featuredCardCount})`,
      );
    }
    await page.locator('[data-filter-btn="all"]').click();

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
        // Verify sticky TOC anchor click clears both sticky site header and sticky TOC bar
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
            const toc = document.querySelector('[data-toc-nav]');
            const heading = slug ? document.getElementById(slug) : null;
            const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
            const tocBottom = toc ? toc.getBoundingClientRect().bottom : 0;
            const stickyBottom = Math.max(headerBottom, tocBottom);
            const headingTop = heading ? heading.getBoundingClientRect().top : -1;
            return {
              found: Boolean(heading),
              headingTop: Math.round(headingTop),
              stickyBottom: Math.round(stickyBottom),
            };
          }, targetSlug);
          if (!tocClearance.found || tocClearance.headingTop < tocClearance.stickyBottom - 1) {
            failures.push(
              `interactive/sticky-toc(${route}): heading "${targetSlug}" obscured behind sticky chrome (headingTop=${tocClearance.headingTop}, stickyBottom=${tocClearance.stickyBottom})`,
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

    // 7. /projects/ Interactive Labs filter + URL sync + column border stability
    await page.goto(`${baseUrl}/projects/`, { waitUntil: 'networkidle' });
    const interactiveFilterBtn = page.locator('[data-filter-btn="interactive"]');
    await interactiveFilterBtn.waitFor({ state: 'visible', timeout: 5000 });
    await interactiveFilterBtn.click();
    const visibleCardsAfterFilter = await page.locator('[data-project-card]:not(.hidden)').count();
    if (visibleCardsAfterFilter < 6) {
      failures.push(
        `interactive/projects-filter: expected >= 6 interactive lab cards, got ${visibleCardsAfterFilter}`,
      );
    }
    if (!page.url().includes('category=interactive')) {
      failures.push(
        `interactive/projects-filter: expected URL sync with category=interactive, got ${page.url()}`,
      );
    }

    // 8. Smoke-test embedded interactive labs across published project case studies
    const labChecks = [
      { route: '/projects/kidney-paired-donation/', selector: '#kpd-lab' },
      { route: '/projects/ckan-mcp-server/', selector: '#ckan-lab' },
      { route: '/projects/betting-against-beta/', selector: '#bab-lab' },
      { route: '/projects/freight-flow/', selector: '#freight-lab' },
      { route: '/projects/world-bicycle-day/', selector: '#cycling-lab' },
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
      }
      await runAxeCheck(page, baseUrl, `interactive${check.route}`, failures);
    }

    // 9. Civic Heartbeat RSS + interactive Web Audio / Canvas instrument smoke check
    const chRssFetch = await page.evaluate(async () => {
      const response = await fetch('/civic-heartbeat/rss.xml');
      const text = await response.text();
      return {
        status: response.status,
        hasRssRoot: text.includes('<rss') && text.includes('<channel>'),
        itemCount: (text.match(/<item>/g) ?? []).length,
      };
    });
    if (chRssFetch.status !== 200 || !chRssFetch.hasRssRoot || chRssFetch.itemCount < 1) {
      failures.push(
        `interactive/civic-heartbeat-rss: expected HTTP 200 RSS feed with items, got HTTP ${chRssFetch.status} (hasRssRoot=${chRssFetch.hasRssRoot}, items=${chRssFetch.itemCount})`,
      );
    }

    const chRoutes = discoverCivicHeartbeatRoutes();
    if (chRoutes.length > 0) {
      await page.goto(`${baseUrl}${chRoutes[0]}`, { waitUntil: 'networkidle' });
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
    }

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

    // 1. Mobile nav Escape closes drawer and returns focus to <summary>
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

async function runMobileTouchSwipeCheck(browser, baseUrl) {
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

  const dispatchTouchSwipe = async (cdp, fromX, fromY, toX, toY, steps = 10) => {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: Math.round(fromX), y: Math.round(fromY), id: 1 }],
    });
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const x = Math.round(fromX + (toX - fromX) * t);
      const y = Math.round(fromY + (toY - fromY) * t);
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y, id: 1 }],
      });
      await page.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
  };

  try {
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });

    const heroDeck = page.locator('[data-hero-deck]');
    const heroStack = page.locator('[data-hero-stack]');
    await heroStack.scrollIntoViewIfNeeded();
    await heroStack.waitFor({ state: 'visible', timeout: 5000 });

    // Verify mobile enterprise-ml stacked SVG is visible and desktop variant is hidden
    const svgCheck = await page.evaluate(() => {
      const card0 = document.querySelector('#hero-card-0');
      const svgs = Array.from(card0?.querySelectorAll('svg.hp-specimen') ?? []);
      const visible = svgs.filter((svg) => {
        const rect = svg.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      return {
        visibleCount: visible.length,
        viewBox: visible[0]?.getAttribute('viewBox') ?? '',
      };
    });
    if (svgCheck.visibleCount !== 1 || svgCheck.viewBox !== '0 0 320 176') {
      failures.push(
        `mobile-touch/enterprise-svg: expected single 320x176 mobile SVG plate, got ${JSON.stringify(svgCheck)}`,
      );
    }

    const box = await heroStack.boundingBox();
    if (!box) {
      failures.push('mobile-touch/hero-deck: boundingBox unavailable');
    } else {
      const cdp = await context.newCDPSession(page);
      const initialIdx = await heroDeck.getAttribute('data-active-index');
      const y = box.y + box.height * 0.48;

      // Swipe left 160px: expect 0 -> 1
      await dispatchTouchSwipe(
        cdp,
        box.x + box.width * 0.78,
        y,
        box.x + box.width * 0.78 - 160,
        y + 6,
        10,
      );
      await page.waitForFunction(
        () => document.querySelector('[data-hero-deck]')?.getAttribute('data-active-index') === '1',
        null,
        { timeout: 5000 },
      );
      const afterLeftIdx = await heroDeck.getAttribute('data-active-index');
      if (initialIdx !== '0' || afterLeftIdx !== '1') {
        failures.push(
          `mobile-touch/hero-deck: expected left swipe 0 -> 1, got ${initialIdx} -> ${afterLeftIdx}`,
        );
      }

      // Wait for fly-out animation to settle before swiping back
      await page.waitForTimeout(420);

      // Swipe right 160px: expect 1 -> 0
      await dispatchTouchSwipe(
        cdp,
        box.x + box.width * 0.22,
        y,
        box.x + box.width * 0.22 + 160,
        y + 4,
        10,
      );
      await page.waitForFunction(
        () => document.querySelector('[data-hero-deck]')?.getAttribute('data-active-index') === '0',
        null,
        { timeout: 5000 },
      );
      const afterRightIdx = await heroDeck.getAttribute('data-active-index');
      if (afterRightIdx !== '0') {
        failures.push(`mobile-touch/hero-deck: expected right swipe 1 -> 0, got ${afterRightIdx}`);
      }
      await page.waitForTimeout(420);
      await cdp.detach();
    }

    // Verify scrolled mobile header pins flush to top: 0 with zero top gap
    await page.evaluate(() => window.scrollTo(0, 420));
    await page.waitForFunction(
      () => document.querySelector('[data-site-header]')?.getAttribute('data-scrolled') === 'true',
      null,
      { timeout: 5000 },
    );
    const headerState = await page.evaluate(() => {
      const header = document.querySelector('[data-site-header]');
      const bar = document.querySelector('[data-site-header-bar]');
      const headerRect = header ? header.getBoundingClientRect() : { top: -1, width: 0 };
      const barStyle = bar ? window.getComputedStyle(bar) : null;
      return {
        top: Math.round(headerRect.top),
        width: Math.round(headerRect.width),
        clientWidth: document.documentElement.clientWidth,
        borderRadius: barStyle?.borderTopLeftRadius ?? '',
      };
    });
    if (
      headerState.top !== 0 ||
      headerState.width < headerState.clientWidth - 1 ||
      headerState.borderRadius !== '0px'
    ) {
      failures.push(
        `mobile-touch/scrolled-header: expected flush full-width header at top=0, got ${JSON.stringify(headerState)}`,
      );
    }

    const cspViolations = await collectCspViolations(page);
    for (const csp of cspViolations) {
      failures.push(
        `mobile-touch: CSP violation (${csp.effectiveDirective || csp.directive}) blocked "${csp.blockedURI}"`,
      );
    }

    for (const issue of runtimeIssues) {
      failures.push(`mobile-touch: ${issue}`);
    }
  } catch (err) {
    failures.push(`mobile-touch: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    await context.close();
  }

  return failures;
}

async function main() {
  const { screenshotsDir } = parseArgs(process.argv.slice(2));

  if (!existsSync(DIST_DIR)) {
    console.error(`Build output directory not found: ${DIST_DIR}. Run npm run build first.`);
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

    const perf = await measureHomeLabPerformance(browser, baseUrl);
    const matrix = await runAuditMatrix(browser, baseUrl, screenshotsDir);
    const interactiveFailures = await runInteractiveChecks(browser, baseUrl);
    const mobileInteractiveFailures = await runMobileInteractiveChecks(browser, baseUrl);
    const mobileTouchFailures = await runMobileTouchSwipeCheck(browser, baseUrl);
    const allFailures = [
      ...perf.failures,
      ...matrix.failures,
      ...interactiveFailures,
      ...mobileInteractiveFailures,
      ...mobileTouchFailures,
    ];

    if (perf.metrics) {
      const jsKb = (perf.metrics.jsDecodedBytes / 1024).toFixed(1);
      console.log(
        `Lab performance (/ desktop dark): FCP=${perf.metrics.fcpMs ?? 'n/a'}ms, LCP=${perf.metrics.lcpMs ?? 'n/a'}ms, CLS=${perf.metrics.cls}, DOMContentLoaded=${perf.metrics.domContentLoadedMs ?? 'n/a'}ms, JS=${jsKb} KB decoded (${perf.metrics.jsDecodedBytes} B), requests=${perf.metrics.requestCount} (${perf.metrics.externalOriginCount} external origins).`,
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
      `Browser QA passed (${executablePath ?? 'playwright-default'}): ${matrix.checksCompleted} route/viewport/theme checks (1440x900 + 375x812, axe WCAG 2.1 AA, CSP, console, viewport + inner-container overflow) + desktop/mobile interactive ThemeToggle, CommandPalette/Pagefind, sticky TOC clearance, resume.md, all ${DIAGRAM_ROUTES.length} DiagramZoom SVGs, and lab performance checks.`,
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
