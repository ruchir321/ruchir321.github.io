/* global document, window, localStorage, fetch */
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);
const AXE_MIN_PATH = require.resolve('axe-core/axe.min.js');
const DIST_DIR = resolve(process.cwd(), 'dist');

const ROUTES = [
  '/',
  '/projects/',
  '/projects/ckan-mcp-server/',
  '/projects/world-bicycle-day/',
  '/projects/kidney-paired-donation/',
  '/resume/',
  '/writing/',
  '/writing/portfolio-architecture/',
  '/writing/designing-read-only-mcp-servers/',
  '/reading/',
  '/design-system/',
];

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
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
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.pdf': 'application/pdf',
  '.wasm': 'application/wasm',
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

    if (!filePath.startsWith(DIST_DIR)) {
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
    // 1. ThemeToggle persistence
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

    // Toggle back to dark to keep checks balanced
    await themeButton.click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, {
      timeout: 5000,
    });

    // 2. CommandPalette (Ctrl+K) + Pagefind search for CKAN
    await page.keyboard.press('Control+k');
    const dialog = page.locator('[role="dialog"]');
    await dialog.waitFor({ state: 'visible', timeout: 5000 });

    const searchInput = page.locator('#command-palette-input');
    await searchInput.fill('CKAN');

    const ckanResult = dialog.getByRole('button', { name: /CKAN MCP Server/i }).first();
    await ckanResult.waitFor({ state: 'visible', timeout: 10000 });

    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden', timeout: 5000 });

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

    // 4. DiagramZoom modal on flagship MDX case study (/projects/ckan-mcp-server/)
    await page.goto(`${baseUrl}/projects/ckan-mcp-server/`, { waitUntil: 'networkidle' });
    const flagshipExpand = page.getByRole('button', { name: /Expand diagram/i }).first();
    await flagshipExpand.scrollIntoViewIfNeeded();
    await flagshipExpand.waitFor({ state: 'visible', timeout: 5000 });
    await flagshipExpand.click();
    await dialog.waitFor({ state: 'visible', timeout: 5000 });
    await page.getByRole('button', { name: /Close expanded diagram/i }).click();
    await dialog.waitFor({ state: 'hidden', timeout: 5000 });

    // 5. DiagramZoom modal on /design-system/
    await page.goto(`${baseUrl}/design-system/`, { waitUntil: 'networkidle' });
    const expandButton = page.getByRole('button', { name: /Expand diagram/i }).first();
    await expandButton.waitFor({ state: 'visible', timeout: 5000 });
    await expandButton.click();
    await dialog.waitFor({ state: 'visible', timeout: 5000 });
    await page.getByRole('button', { name: /Close expanded diagram/i }).click();
    await dialog.waitFor({ state: 'hidden', timeout: 5000 });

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

    const matrix = await runAuditMatrix(browser, baseUrl, screenshotsDir);
    const interactiveFailures = await runInteractiveChecks(browser, baseUrl);
    const allFailures = [...matrix.failures, ...interactiveFailures];

    if (allFailures.length > 0) {
      console.error(`Browser QA failed (${allFailures.length} issue(s)):`);
      for (const failure of allFailures) {
        console.error(`  - ${failure}`);
      }
      process.exitCode = 1;
      return;
    }

    console.log(
      `Browser QA passed (${executablePath ?? 'playwright-default'}): ${matrix.checksCompleted} route/viewport/theme checks (axe WCAG 2.1 AA, CSP, console, overflow) + interactive ThemeToggle, CommandPalette/Pagefind, resume.md, and DiagramZoom checks.`,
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
