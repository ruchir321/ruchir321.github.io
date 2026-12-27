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
    const fileBuf = readFileSync(filePath);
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

    if (metrics.jsDecodedBytes > 45 * 1024) {
      failures.push(
        `perf/home: decoded JS budget exceeded (${metrics.jsDecodedBytes} B > 46080 B)`,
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
    // 1. ThemeToggle persistence (Studio Obsidian dark default -> light -> reload -> dark)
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

    // 1b. Custom WebGL2/Canvas 3D Toronto Civic Transit Pulse Hero + mode switching + WCAG Pause/Play
    const pulseHeroState = await page.evaluate(() => {
      const hero = document.querySelector('[data-toronto-pulse-hero]');
      const canvas = document.querySelector('[data-pulse-canvas]');
      const rect = canvas ? canvas.getBoundingClientRect() : { width: 0, height: 0 };
      return {
        found: Boolean(hero),
        renderer: hero?.getAttribute('data-pulse-renderer') ?? '',
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
    });
    if (
      !pulseHeroState.found ||
      (pulseHeroState.renderer !== 'webgl2' && pulseHeroState.renderer !== 'canvas2d') ||
      pulseHeroState.width < 800 ||
      pulseHeroState.height < 400
    ) {
      failures.push(
        `interactive/toronto-pulse-hero: invalid hero canvas state (${JSON.stringify(pulseHeroState)})`,
      );
    }

    await page.locator('[data-pulse-mode="subway"]').click();
    const subwayStat = await page.locator('[data-pulse-stat]').textContent();
    if (!subwayStat || !subwayStat.includes('TTC Subway')) {
      failures.push(
        `interactive/toronto-pulse-hero: subway mode switch did not update telemetry (got "${subwayStat}")`,
      );
    }
    await page.locator('[data-pulse-mode="all"]').click();

    const motionBtn = page.locator('[data-pulse-motion-toggle]');
    const beforeMotionText = (await motionBtn.textContent())?.trim() ?? '';
    const roleBeforePause = await page.evaluate(() => {
      const host = document.querySelector('[data-kinetic-role]');
      const textEl = document.querySelector('[data-kinetic-role-text]');
      const line = document.querySelector('.hero-role-line');
      return {
        found: Boolean(host && textEl),
        phase: host?.getAttribute('data-phase') ?? '',
        text: textEl?.textContent?.trim() ?? '',
        height: line ? Math.round(line.getBoundingClientRect().height) : 0,
      };
    });
    await motionBtn.click();
    const afterMotionText = (await motionBtn.textContent())?.trim() ?? '';
    const rolePaused = await page.evaluate(() => {
      const host = document.querySelector('[data-kinetic-role]');
      const textEl = document.querySelector('[data-kinetic-role-text]');
      const line = document.querySelector('.hero-role-line');
      return {
        phase: host?.getAttribute('data-phase') ?? '',
        text: textEl?.textContent?.trim() ?? '',
        height: line ? Math.round(line.getBoundingClientRect().height) : 0,
      };
    });
    if (beforeMotionText === afterMotionText) {
      failures.push(
        `interactive/toronto-pulse-hero: motion toggle did not flip state ("${beforeMotionText}" -> "${afterMotionText}")`,
      );
    }
    const verifiedTitles = new Set([
      'AI, ML & Data Systems Engineer',
      'Applied ML Engineer',
      'Multi-Agent Systems Architect',
      'Civic Data Engineer',
    ]);
    if (
      !roleBeforePause.found ||
      rolePaused.phase !== 'paused' ||
      !verifiedTitles.has(rolePaused.text) ||
      rolePaused.height !== roleBeforePause.height
    ) {
      failures.push(
        `interactive/toronto-pulse-hero: invalid kinetic role pause state (before=${JSON.stringify(roleBeforePause)}, paused=${JSON.stringify(rolePaused)})`,
      );
    }
    await motionBtn.click();
    const roleResumedPhase = await page.evaluate(
      () => document.querySelector('[data-kinetic-role]')?.getAttribute('data-phase') ?? '',
    );
    if (roleResumedPhase !== 'hold') {
      failures.push(
        `interactive/toronto-pulse-hero: expected kinetic role to resume in "hold" phase, got "${roleResumedPhase}"`,
      );
    }

    // Verify stable sr-only role exposure, offscreen caret pause, and WebGL context restore
    const roleA11yAndRecovery = await page.evaluate(() => {
      const line = document.querySelector('.hero-role-line');
      const srOnly = line?.querySelector('.sr-only')?.textContent?.trim() ?? '';
      const activeHidden =
        document.querySelector('[data-kinetic-role]')?.getAttribute('aria-hidden') ?? '';
      const canvas = document.querySelector('[data-pulse-canvas]');
      canvas?.dispatchEvent(new window.Event('webglcontextlost', { cancelable: true }));
      const lostPhase =
        document.querySelector('[data-kinetic-role]')?.getAttribute('data-phase') ?? '';
      canvas?.dispatchEvent(new window.Event('webglcontextrestored'));
      const restoredPhase =
        document.querySelector('[data-kinetic-role]')?.getAttribute('data-phase') ?? '';
      return { srOnly, activeHidden, lostPhase, restoredPhase };
    });
    if (
      !verifiedTitles.has(roleA11yAndRecovery.srOnly) ||
      roleA11yAndRecovery.activeHidden !== 'true' ||
      roleA11yAndRecovery.lostPhase !== 'paused' ||
      roleA11yAndRecovery.restoredPhase !== 'hold'
    ) {
      failures.push(
        `interactive/toronto-pulse-hero: invalid sr-only or WebGL context recovery (${JSON.stringify(roleA11yAndRecovery)})`,
      );
    }

    await page.evaluate(() => window.scrollTo(0, 2200));
    await page.waitForFunction(
      () => document.querySelector('[data-kinetic-role]')?.getAttribute('data-phase') === 'paused',
      null,
      { timeout: 5000 },
    );
    const offscreenCaretAnims = await page.evaluate(() => {
      const textEl = document.querySelector('[data-kinetic-role-text]');
      if (!textEl) return -1;
      return textEl.getAnimations({ subtree: true }).filter((a) => a.playState === 'running')
        .length;
    });
    if (offscreenCaretAnims !== 0) {
      failures.push(
        `interactive/toronto-pulse-hero: expected 0 running caret animations offscreen, got ${offscreenCaretAnims}`,
      );
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForFunction(
      () => document.querySelector('[data-kinetic-role]')?.getAttribute('data-phase') === 'hold',
      null,
      { timeout: 5000 },
    );

    // 1c. Bespoke Lusion-style 2.5D Depth Gallery Plates (.webp + *_depth.webp) eager load (no scroll required) + HTTP 206 Range checks
    const eagerLoadedBeforeScroll = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll('[data-depth-plate] img'));
      return {
        total: imgs.length,
        eagerAttrCount: imgs.filter((i) => i.getAttribute('loading') === 'eager').length,
        loadedCount: imgs.filter((i) => i.complete && i.naturalWidth >= 800).length,
      };
    });
    if (
      eagerLoadedBeforeScroll.total < 6 ||
      eagerLoadedBeforeScroll.eagerAttrCount < 6 ||
      eagerLoadedBeforeScroll.loadedCount < 6
    ) {
      failures.push(
        `interactive/depth-gallery-plates: expected all 6 homepage plates eagerly loaded before scroll (${JSON.stringify(eagerLoadedBeforeScroll)})`,
      );
    }
    const platesState = await page.evaluate(async () => {
      const plates = Array.from(document.querySelectorAll('[data-depth-plate]'));
      const imgs = plates.map((p) => p.querySelector('img'));
      await Promise.all(
        imgs.map(
          (img) =>
            new Promise((resolveImg) => {
              if (!img || img.complete) {
                resolveImg();
                return;
              }
              img.addEventListener('load', () => resolveImg(), { once: true });
              img.addEventListener('error', () => resolveImg(), { once: true });
              window.setTimeout(resolveImg, 4000);
            }),
        ),
      );
      const colorUrl = plates[0]?.getAttribute('data-color-src') ?? '';
      const depthUrl = plates[0]?.getAttribute('data-depth-src') ?? '';
      const depthResp = depthUrl ? await fetch(depthUrl) : null;
      const rangeHead = colorUrl
        ? await fetch(colorUrl, { headers: { Range: 'bytes=0-15' } })
        : null;
      const rangeTail = colorUrl
        ? await fetch(colorUrl, { headers: { Range: 'bytes=-16' } })
        : null;
      return {
        count: plates.length,
        loadedCount: imgs.filter((i) => i && i.complete && i.naturalWidth >= 800).length,
        depthStatus: depthResp ? depthResp.status : 0,
        rangeHeadStatus: rangeHead ? rangeHead.status : 0,
        rangeHeadLen: rangeHead ? (await rangeHead.arrayBuffer()).byteLength : 0,
        rangeTailStatus: rangeTail ? rangeTail.status : 0,
        rangeTailLen: rangeTail ? (await rangeTail.arrayBuffer()).byteLength : 0,
        rangeTailHeader: rangeTail ? (rangeTail.headers.get('content-range') ?? '') : '',
      };
    });
    if (
      platesState.count < 6 ||
      platesState.loadedCount < 6 ||
      platesState.depthStatus !== 200 ||
      platesState.rangeHeadStatus !== 206 ||
      platesState.rangeHeadLen !== 16 ||
      platesState.rangeTailStatus !== 206 ||
      platesState.rangeTailLen !== 16 ||
      platesState.rangeTailHeader.startsWith('bytes 0-')
    ) {
      failures.push(
        `interactive/depth-gallery-plates: invalid bespoke plate or HTTP 206 range state (${JSON.stringify(platesState)})`,
      );
    }

    const firstPlate = page.locator('[data-depth-plate]').first();
    const secondPlate = page.locator('[data-depth-plate]').nth(1);
    await firstPlate.scrollIntoViewIfNeeded();
    await firstPlate.hover();
    await page.waitForFunction(
      () =>
        document
          .querySelectorAll('[data-depth-plate] [data-depth-canvas-host]')[0]
          ?.getAttribute('data-active') === 'true',
      null,
      { timeout: 5000 },
    );
    // Rapid switch to second plate must deactivate first and activate second cleanly
    await secondPlate.hover();
    await page.waitForFunction(
      () => {
        const hosts = document.querySelectorAll('[data-depth-plate] [data-depth-canvas-host]');
        return (
          hosts[0]?.getAttribute('data-active') === 'false' &&
          hosts[1]?.getAttribute('data-active') === 'true'
        );
      },
      null,
      { timeout: 5000 },
    );
    await page.mouse.move(10, 10);
    await page.waitForFunction(
      () =>
        document
          .querySelectorAll('[data-depth-plate] [data-depth-canvas-host]')[1]
          ?.getAttribute('data-active') === 'false',
      null,
      { timeout: 5000 },
    );

    // 1a. Sticky header height <= 56px at scrollY=0 and scrollY=600, scrolled-header axe, and unique view-transition-name check
    await assertStickyHeaderHeight(page, '/', failures);

    await page.evaluate(() => window.scrollTo(0, 520));
    await page.waitForFunction(
      () => document.querySelector('[data-site-header]')?.getAttribute('data-scrolled') === 'true',
      null,
      { timeout: 5000 },
    );
    await runAxeCheck(page, baseUrl, 'interactive/home-scrolled-header', failures);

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

    // 2b. Projects eager plate load + category filtering (All -> Featured -> All) and title-over-metric hierarchy
    await page.goto(`${baseUrl}/projects/`, { waitUntil: 'networkidle' });
    const projectsEagerPlates = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll('[data-depth-plate] img'));
      return {
        total: imgs.length,
        eagerAttrCount: imgs.filter((i) => i.getAttribute('loading') === 'eager').length,
        loadedCount: imgs.filter((i) => i.complete && i.naturalWidth >= 800).length,
      };
    });
    if (
      projectsEagerPlates.total < 6 ||
      projectsEagerPlates.eagerAttrCount < 6 ||
      projectsEagerPlates.loadedCount < 6
    ) {
      failures.push(
        `interactive/projects-plates: expected all 6 flagship plates eagerly loaded before scroll (${JSON.stringify(projectsEagerPlates)})`,
      );
    }
    const allCardCount = await page.locator('[data-project-card]:not(.hidden)').count();
    await page.locator('[data-filter-btn="featured"]').click();
    const featuredCardCount = await page.locator('[data-project-card]:not(.hidden)').count();
    await page.locator('[data-filter-btn="all"]').click();
    const restoredCardCount = await page.locator('[data-project-card]:not(.hidden)').count();
    if (
      allCardCount < 7 ||
      featuredCardCount < 1 ||
      featuredCardCount >= allCardCount ||
      restoredCardCount !== allCardCount
    ) {
      failures.push(
        `interactive/projects-filter: unexpected counts (all=${allCardCount}, featured=${featuredCardCount}, restored=${restoredCardCount})`,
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
    const analyticsFilterBtn = page.locator('[data-filter-btn="analytics"]');
    await analyticsFilterBtn.waitFor({ state: 'visible', timeout: 5000 });
    await analyticsFilterBtn.click();
    const visibleCardsAfterFilter = await page.locator('[data-project-card]:not(.hidden)').count();
    if (visibleCardsAfterFilter < 4) {
      failures.push(
        `interactive/projects-filter: expected >= 4 analytics cards, got ${visibleCardsAfterFilter}`,
      );
    }
    if (!page.url().includes('category=analytics')) {
      failures.push(
        `interactive/projects-filter: expected URL sync with category=analytics, got ${page.url()}`,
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
    const heroState = await page.evaluate(() => {
      const hero = document.querySelector('[data-toronto-pulse-hero]');
      const btn = document.querySelector('[data-pulse-motion-toggle]');
      const roleHost = document.querySelector('[data-kinetic-role]');
      const roleText = document.querySelector('[data-kinetic-role-text]');
      return {
        motion: hero?.getAttribute('data-pulse-motion') ?? '',
        label: btn?.textContent?.trim() ?? '',
        rolePhase: roleHost?.getAttribute('data-phase') ?? '',
        roleText: roleText?.textContent?.trim() ?? '',
      };
    });
    if (
      heroState.motion !== 'paused' ||
      heroState.label !== 'Play motion' ||
      heroState.rolePhase !== 'paused' ||
      heroState.roleText !== 'AI, ML & Data Systems Engineer'
    ) {
      failures.push(
        `reduced-motion/hero: expected paused hero with "Play motion" and static role, got ${JSON.stringify(heroState)}`,
      );
    }

    // Hovering a depth plate under reduced motion must NOT activate WebGL canvas
    const firstPlate = page.locator('[data-depth-plate]').first();
    await firstPlate.scrollIntoViewIfNeeded();
    await firstPlate.hover();
    await page.waitForTimeout(200);
    const plateActive = await page.evaluate(
      () =>
        document
          .querySelector('[data-depth-plate] [data-depth-canvas-host]')
          ?.getAttribute('data-active') ?? '',
    );
    if (plateActive !== 'false') {
      failures.push(
        `reduced-motion/depth-plate: expected data-active="false" under reduced motion, got "${plateActive}"`,
      );
    }

    // Dynamic prefers-reduced-motion toggle: disabling reduced motion enables depth parallax, re-enabling deactivates it
    await page.mouse.move(10, 10);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await firstPlate.hover();
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-depth-plate] [data-depth-canvas-host]')
          ?.getAttribute('data-active') === 'true',
      null,
      { timeout: 5000 },
    );
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-depth-plate] [data-depth-canvas-host]')
          ?.getAttribute('data-active') === 'false',
      null,
      { timeout: 5000 },
    );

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
    const reducedMotionFailures = await runReducedMotionChecks(browser, baseUrl);
    const mobileInteractiveFailures = await runMobileInteractiveChecks(browser, baseUrl);
    const mobileHeaderFailures = await runMobileScrolledHeaderCheck(browser, baseUrl);
    const allFailures = [
      ...perf.failures,
      ...matrix.failures,
      ...interactiveFailures,
      ...reducedMotionFailures,
      ...mobileInteractiveFailures,
      ...mobileHeaderFailures,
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
