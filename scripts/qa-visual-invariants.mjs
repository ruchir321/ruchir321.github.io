/* global document, window, performance, PerformanceObserver */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, relative, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const ROOT_DIR = process.cwd();
const SRC_DIR = resolve(ROOT_DIR, 'src');
const DIST_DIR = resolve(ROOT_DIR, 'dist');
const TOKENS_CSS_REL = 'src/styles/tokens.css';

// Explicitly verified historical academic project title allowed to mention "Risk Analytics".
const VERIFIED_HISTORICAL_RISK_PHRASES = ['Retail Annual Filing & Crisis Risk Analytics'];

const PULSATION_DURATION_MS = 2500;
const PULSATION_INTERVAL_MS = 100;
const MAX_ANIMATION_CLS = 0.02;
const MAX_TOTAL_CLS = 0.05;
const CONCURRENCY = 4;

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
};

function parseArgs(argv) {
  const routePrefixes = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--route') {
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
  return { routePrefixes };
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

function walkFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      walkFiles(fullPath, out);
    } else if (stat.isFile()) {
      out.push(fullPath);
    }
  }
  return out;
}

function discoverDistRoutes() {
  const routes = [];
  const files = walkFiles(DIST_DIR);
  for (const filePath of files) {
    const rel = relative(DIST_DIR, filePath).replace(/\\/g, '/');
    if (rel === 'index.html') {
      routes.push('/');
    } else if (rel.endsWith('/index.html')) {
      const route = `/${rel.slice(0, -'index.html'.length)}`;
      routes.push(route);
    }
  }
  return routes.sort((a, b) => {
    if (a === '/') return -1;
    if (b === '/') return 1;
    return a.localeCompare(b);
  });
}

function stripVerifiedHistoricalRiskPhrases(text) {
  let cleaned = text;
  for (const phrase of VERIFIED_HISTORICAL_RISK_PHRASES) {
    cleaned = cleaned.replaceAll(phrase, '');
  }
  return cleaned;
}

function snippetAround(text, regex) {
  const match = regex.exec(text);
  if (!match) return '';
  const start = Math.max(0, match.index - 35);
  const end = Math.min(text.length, match.index + match[0].length + 35);
  return text.slice(start, end).replace(/\s+/g, ' ').trim();
}

// Check (d): Zero raw hex literals outside src/styles/tokens.css across all .astro, .ts, and .css files.
function checkRawHexLiterals() {
  const failures = [];
  const sourceFiles = walkFiles(SRC_DIR).filter((filePath) => {
    const ext = extname(filePath).toLowerCase();
    if (ext !== '.astro' && ext !== '.ts' && ext !== '.css') {
      return false;
    }
    const rel = relative(ROOT_DIR, filePath).replace(/\\/g, '/');
    return rel !== TOKENS_CSS_REL;
  });

  const hexRegex =
    /(?<![&A-Za-z0-9_-])#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![A-Za-z0-9_-])/g;

  for (const filePath of sourceFiles) {
    const rel = relative(ROOT_DIR, filePath).replace(/\\/g, '/');
    const lines = readFileSync(filePath, 'utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      // Strip SVG url(#id) and anchor href="...#id" fragments before testing for hex color literals
      const sanitized = lines[i]
        .replace(/url\(\s*['"]?#[A-Za-z0-9_-]+['"]?\s*\)/g, '')
        .replace(/\bhref\s*=\s*(?:"[^"]*#[^"]*"|'[^']*#[^']*')/g, '');
      const matches = sanitized.match(hexRegex);
      if (matches && matches.length > 0) {
        failures.push(
          `[raw-hex] ${rel}:${i + 1} contains raw hex literal(s) ${matches.join(', ')}: ${lines[i].trim().slice(0, 100)}`,
        );
      }
    }
  }

  return { failures, filesScanned: sourceFiles.length };
}

// Static agent-output positioning check for dist/llms.txt, dist/llms-full.txt, dist/resume.md
function checkAgentOutputsPositioning() {
  const failures = [];
  const targets = [
    { rel: 'llms.txt', requireRole: true },
    { rel: 'llms-full.txt', requireRole: true },
    { rel: 'resume.md', requireRole: true },
  ];

  for (const target of targets) {
    const fullPath = join(DIST_DIR, target.rel);
    if (!existsSync(fullPath)) {
      failures.push(`[agent-positioning] missing dist/${target.rel}`);
      continue;
    }
    const raw = readFileSync(fullPath, 'utf8');
    if (target.requireRole && !raw.includes('Data Scientist & AI Engineer')) {
      failures.push(
        `[agent-positioning] dist/${target.rel} missing locked "Data Scientist & AI Engineer" positioning`,
      );
    }
    const cleaned = stripVerifiedHistoricalRiskPhrases(raw);
    const riskRe = /\brisk analytics\b/i;
    if (riskRe.test(cleaned)) {
      failures.push(
        `[stale-framing] dist/${target.rel} contains stale "Risk Analytics": "...${snippetAround(cleaned, riskRe)}..."`,
      );
    }
  }

  return failures;
}

function startStaticServer() {
  const server = createServer((req, res) => {
    const urlPath = (req.url ?? '/').split('?')[0];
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
    const body = readFileSync(filePath);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': String(body.length),
    });
    res.end(body);
  });

  return new Promise((resolvePromise, rejectPromise) => {
    server.on('error', rejectPromise);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        rejectPromise(new Error('Failed to bind local visual-invariant server'));
        return;
      }
      resolvePromise({ server, baseUrl: `http://127.0.0.1:${address.port}` });
    });
  });
}

async function auditRouteInvariants(browser, baseUrl, route) {
  const failures = [];
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });

  await context.addInitScript(() => {
    window.__qaInvariantCls = 0;
    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            window.__qaInvariantCls += entry.value;
          }
        }
      });
      observer.observe({ type: 'layout-shift', buffered: true });
    } catch {
      // Ignore if PerformanceObserver for layout-shift is unavailable
    }
  });

  const page = await context.newPage();

  try {
    await page.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(200);

    // On homepage, jump to Card 02 (live TTC chronograph sweep) so animation pulsation & live status are actively exercised.
    if (route === '/') {
      const jumpBtn = page.locator('.atlas-plate-ticks [data-atlas-jump="1"]');
      if ((await jumpBtn.count()) > 0) {
        await jumpBtn.click();
        await page.waitForFunction(
          () =>
            document.querySelector('[data-atlas-counter]')?.textContent?.trim() === '02 / 08' &&
            document.querySelector('[data-atlas-track]')?.getAttribute('data-scrubbing') ===
              'false',
          null,
          { timeout: 5000 },
        );
        await page.waitForTimeout(200);
      }
    }

    // Check (a): Zero ellipsis truncation on live status bars (scrollWidth <= clientWidth + 1)
    const statusAudit = await page.evaluate(() => {
      const selectors = [
        '.atlas-stage-status',
        '[role="status"]:not(.sr-only)',
        '[data-ch-status]',
        '[data-hr-status]',
        '[data-sec-w2v-status]',
        '[data-sb-cat-status]',
        '[data-freight-cell-status]',
        '[data-cycling-rid-status]',
        '[data-colorize-status]',
      ];
      const seen = new Set();
      const offenders = [];
      let checked = 0;

      for (const el of document.querySelectorAll(selectors.join(', '))) {
        if (seen.has(el)) continue;
        seen.add(el);
        if (el.classList.contains('sr-only')) continue;
        if (el.closest('[hidden]') || el.closest('dialog:not([open])')) continue;
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        if (el.clientWidth === 0 || el.clientHeight === 0) continue;

        checked += 1;
        if (el.scrollWidth > el.clientWidth + 1) {
          offenders.push({
            selector: el.className
              ? `.${String(el.className).trim().split(/\s+/).join('.')}`
              : el.tagName.toLowerCase(),
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
            text: (el.textContent ?? '').trim().slice(0, 80),
          });
        }
      }
      return { checked, offenders };
    });

    for (const offender of statusAudit.offenders) {
      failures.push(
        `[status-truncation] ${route} (${offender.selector}): scrollWidth=${offender.scrollWidth} > clientWidth=${offender.clientWidth} ("${offender.text}")`,
      );
    }

    // Check (b): Zero animation height pulsation across 2.5 seconds (minH === maxH) + CLS < 0.02 during window
    const pulsationAudit = await page.evaluate(
      async ({ durationMs, intervalMs }) => {
        const clsBeforeWindow = window.__qaInvariantCls ?? 0;
        const selectors = [
          '[data-atlas-card]',
          '.atlas-track',
          '.atlas-carousel-stage',
          '.atlas-sev-strip',
          '[data-project-card]',
          '[data-civic-heartbeat-player]',
          '[id$="-lab"]',
          '[data-colorization-lab]',
          '.about-portrait-plate',
          '.atlas-page-card',
          'main',
        ];
        const elements = [];
        const seen = new Set();
        for (const el of document.querySelectorAll(selectors.join(', '))) {
          if (seen.has(el)) continue;
          seen.add(el);
          if (el.closest('[hidden]') || el.closest('dialog:not([open])')) continue;
          const style = window.getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden') continue;
          if (el.offsetHeight === 0) continue;
          elements.push({
            el,
            label:
              el.getAttribute('data-title') ||
              (el.id ? `#${el.id}` : null) ||
              (el.className
                ? `${el.tagName.toLowerCase()}.${String(el.className).trim().split(/\s+/).slice(0, 2).join('.')}`
                : el.tagName.toLowerCase()),
            minH: el.offsetHeight,
            maxH: el.offsetHeight,
          });
        }

        const start = performance.now();
        let samples = 1;
        while (performance.now() - start < durationMs) {
          await new Promise((r) => window.setTimeout(r, intervalMs));
          samples += 1;
          for (const item of elements) {
            const h = item.el.offsetHeight;
            if (h < item.minH) item.minH = h;
            if (h > item.maxH) item.maxH = h;
          }
        }

        const pulsators = elements
          .filter((item) => item.minH !== item.maxH)
          .map((item) => ({
            label: item.label,
            minH: item.minH,
            maxH: item.maxH,
            delta: item.maxH - item.minH,
          }));

        const totalCls = Number((window.__qaInvariantCls ?? 0).toFixed(4));
        const windowCls = Number(Math.max(0, totalCls - clsBeforeWindow).toFixed(4));

        return {
          samples,
          trackedCount: elements.length,
          pulsators,
          totalCls,
          windowCls,
        };
      },
      { durationMs: PULSATION_DURATION_MS, intervalMs: PULSATION_INTERVAL_MS },
    );

    for (const p of pulsationAudit.pulsators) {
      failures.push(
        `[height-pulsation] ${route} (${p.label}): offsetHeight changed across ${PULSATION_DURATION_MS}ms (minH=${p.minH}, maxH=${p.maxH}, delta=${p.delta}px)`,
      );
    }
    if (pulsationAudit.windowCls >= MAX_ANIMATION_CLS) {
      failures.push(
        `[cls-animation] ${route}: 2.5s window CLS=${pulsationAudit.windowCls} >= ${MAX_ANIMATION_CLS}`,
      );
    }
    if (pulsationAudit.totalCls >= MAX_TOTAL_CLS) {
      failures.push(
        `[cls-total] ${route}: total load CLS=${pulsationAudit.totalCls} >= ${MAX_TOTAL_CLS}`,
      );
    }

    // Re-check live status truncation on homepage after the 2.5s live sweep window
    if (route === '/') {
      const liveStatusOffenders = await page.evaluate(() => {
        const offenders = [];
        for (const el of document.querySelectorAll('.atlas-stage-status')) {
          if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
            offenders.push({
              scrollWidth: el.scrollWidth,
              clientWidth: el.clientWidth,
              text: (el.textContent ?? '').trim().slice(0, 80),
            });
          }
        }
        return offenders;
      });
      for (const offender of liveStatusOffenders) {
        failures.push(
          `[status-truncation-live] ${route} (.atlas-stage-status): scrollWidth=${offender.scrollWidth} > clientWidth=${offender.clientWidth} ("${offender.text}")`,
        );
      }
    }

    // Check (c): Optical mat-board ribbon symmetry audit (card outer-to-inner left, right, and bottom spacing consistency)
    const ribbonAudit = await page.evaluate(() => {
      const issues = [];
      let cardsAudited = 0;

      const parsePx = (value) => {
        const num = Number.parseFloat(value);
        return Number.isFinite(num) ? num : 0;
      };

      // 1. Homepage exhibition cards (.atlas-card)
      for (const card of document.querySelectorAll('.atlas-card')) {
        cardsAudited += 1;
        const title = card.getAttribute('data-title') || `card-${card.getAttribute('data-index')}`;
        const style = window.getComputedStyle(card);
        const padLeft = parsePx(style.paddingLeft);
        const padRight = parsePx(style.paddingRight);
        const padBottom = parsePx(style.paddingBottom);

        if (Math.abs(padLeft - padRight) > 1 || Math.abs(padLeft - padBottom) > 2) {
          issues.push(
            `${title}: asymmetric card padding (left=${padLeft}px, right=${padRight}px, bottom=${padBottom}px)`,
          );
        }

        // Measure transform-invariant outer-to-inner optical ribbon via offset geometry
        const children = Array.from(card.children).filter((child) => {
          const cs = window.getComputedStyle(child);
          return cs.display !== 'none' && cs.visibility !== 'hidden' && child.offsetHeight > 0;
        });

        if (children.length > 0) {
          const cardRectOrigin = card.getBoundingClientRect();
          const cardOffsetParentSame = children[0].offsetParent === card;

          if (cardOffsetParentSame) {
            const first = children[0];
            const last = children[children.length - 1];
            const leftGap = first.offsetLeft;
            const rightGap = card.clientWidth - (first.offsetLeft + first.offsetWidth);
            const bottomGap = card.clientHeight - (last.offsetTop + last.offsetHeight);

            if (Math.abs(leftGap - rightGap) > 2) {
              issues.push(
                `${title}: outer-to-inner horizontal ribbon mismatch (left=${leftGap}px, right=${rightGap}px)`,
              );
            }
            if (Math.abs(leftGap - bottomGap) > 3) {
              issues.push(
                `${title}: outer-to-inner bottom ribbon mismatch (left=${leftGap}px, bottom=${bottomGap}px)`,
              );
            }
          } else if (card.getAttribute('data-active') === 'true' && cardRectOrigin.width > 0) {
            const borderLeft = parsePx(style.borderLeftWidth);
            const borderRight = parsePx(style.borderRightWidth);
            const borderBottom = parsePx(style.borderBottomWidth);
            const firstRect = children[0].getBoundingClientRect();
            const lastRect = children[children.length - 1].getBoundingClientRect();
            const leftGap = Math.round(firstRect.left - cardRectOrigin.left - borderLeft);
            const rightGap = Math.round(cardRectOrigin.right - borderRight - firstRect.right);
            const bottomGap = Math.round(cardRectOrigin.bottom - borderBottom - lastRect.bottom);

            if (Math.abs(leftGap - rightGap) > 2) {
              issues.push(
                `${title}: active outer-to-inner horizontal ribbon mismatch (left=${leftGap}px, right=${rightGap}px)`,
              );
            }
            if (Math.abs(leftGap - bottomGap) > 3) {
              issues.push(
                `${title}: active outer-to-inner bottom ribbon mismatch (left=${leftGap}px, bottom=${bottomGap}px)`,
              );
            }
          }
        }

        // Verify nested wells (.atlas-stage-well, .atlas-pillars-well) maintain symmetric padding
        for (const well of card.querySelectorAll('.atlas-stage-well, .atlas-pillars-well')) {
          const ws = window.getComputedStyle(well);
          const wLeft = parsePx(ws.paddingLeft);
          const wRight = parsePx(ws.paddingRight);
          const wBottom = parsePx(ws.paddingBottom);
          if (Math.abs(wLeft - wRight) > 1 || Math.abs(wLeft - wBottom) > 2) {
            issues.push(
              `${title} (${well.className}): asymmetric well padding (left=${wLeft}px, right=${wRight}px, bottom=${wBottom}px)`,
            );
          }
        }
      }

      // 2. Editorial mat-board cards on interior pages
      for (const matCard of document.querySelectorAll(
        '.atlas-page-card, .project-plate-card, .about-portrait-plate, [data-mat-card]',
      )) {
        if (matCard.closest('[hidden]') || matCard.closest('dialog:not([open])')) continue;
        const style = window.getComputedStyle(matCard);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        cardsAudited += 1;
        const padLeft = parsePx(style.paddingLeft);
        const padRight = parsePx(style.paddingRight);
        const padTop = parsePx(style.paddingTop);
        const padBottom = parsePx(style.paddingBottom);
        const isDividedAccordion =
          matCard.classList.contains('atlas-page-card') && padTop === 0 && padBottom === 0;

        if (Math.abs(padLeft - padRight) > 1) {
          issues.push(
            `${matCard.className.trim().split(/\s+/)[0]}: asymmetric left/right padding (left=${padLeft}px, right=${padRight}px)`,
          );
        }
        if (!isDividedAccordion && padLeft > 0 && Math.abs(padLeft - padBottom) > 6) {
          issues.push(
            `${matCard.className.trim().split(/\s+/)[0]}: unbalanced bottom padding (left=${padLeft}px, bottom=${padBottom}px)`,
          );
        }
      }

      return { cardsAudited, issues };
    });

    for (const issue of ribbonAudit.issues) {
      failures.push(`[ribbon-symmetry] ${route}: ${issue}`);
    }

    // Check (e): Zero leaked internal labels (\bplate\b in visible body text) or stale "Risk Analytics" framing
    const copyPayload = await page.evaluate(() => {
      const metaContents = [];
      for (const meta of document.querySelectorAll(
        'meta[name="description"], meta[property="og:title"], meta[property="og:description"], meta[name="twitter:title"], meta[name="twitter:description"]',
      )) {
        const content = meta.getAttribute('content');
        if (content) metaContents.push(content);
      }

      const jsonLdBlocks = [];
      for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
        if (script.textContent) jsonLdBlocks.push(script.textContent);
      }

      const imgAlts = [];
      for (const img of document.querySelectorAll('img[alt]')) {
        const alt = img.getAttribute('alt');
        if (alt) imgAlts.push(alt);
      }

      return {
        bodyText: document.body ? document.body.innerText : '',
        title: document.title || '',
        metaText: metaContents.join(' | '),
        jsonLdText: jsonLdBlocks.join(' | '),
        altText: imgAlts.join(' | '),
      };
    });

    const plateRe = /\bplate\b/i;
    if (plateRe.test(copyPayload.bodyText)) {
      failures.push(
        `[leaked-label] ${route}: visible body text contains "plate": "...${snippetAround(copyPayload.bodyText, plateRe)}..."`,
      );
    }

    const riskRe = /\brisk analytics\b/i;
    const riskSurfaces = [
      ['body', copyPayload.bodyText],
      ['title', copyPayload.title],
      ['meta', copyPayload.metaText],
      ['json-ld', copyPayload.jsonLdText],
      ['img-alt', copyPayload.altText],
    ];
    for (const [surfaceName, rawText] of riskSurfaces) {
      const cleaned = stripVerifiedHistoricalRiskPhrases(rawText);
      if (riskRe.test(cleaned)) {
        failures.push(
          `[stale-framing] ${route} (${surfaceName}): contains stale "Risk Analytics": "...${snippetAround(cleaned, riskRe)}..."`,
        );
      }
    }

    return {
      failures,
      stats: {
        statusChecked: statusAudit.checked,
        pulsationTracked: pulsationAudit.trackedCount,
        windowCls: pulsationAudit.windowCls,
        totalCls: pulsationAudit.totalCls,
        cardsAudited: ribbonAudit.cardsAudited,
      },
    };
  } catch (err) {
    failures.push(`[runtime] ${route}: ${err instanceof Error ? err.message : String(err)}`);
    return { failures, stats: null };
  } finally {
    await page.close();
    await context.close();
  }
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function runNext() {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      results[current] = await worker(items[current]);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => runNext());
  await Promise.all(workers);
  return results;
}

async function main() {
  const startedAt = Date.now();
  const { routePrefixes } = parseArgs(process.argv.slice(2));

  if (!existsSync(DIST_DIR)) {
    console.error(`Build output directory not found: ${DIST_DIR}. Run npm run build first.`);
    process.exit(1);
  }

  const allRoutes = discoverDistRoutes();
  const isTargeted = routePrefixes.length > 0;
  const targetRoutes = isTargeted
    ? allRoutes.filter((route) => routePrefixes.some((prefix) => routeMatchesPrefix(route, prefix)))
    : allRoutes;

  if (isTargeted && targetRoutes.length === 0) {
    console.error(
      `No built routes matched --route ${routePrefixes.join(', ')}. Available routes:\n  ${allRoutes.join('\n  ')}`,
    );
    process.exit(1);
  }

  // Static checks: (d) zero raw hex outside tokens.css + agent-output positioning
  const hexAudit = checkRawHexLiterals();
  const agentFailures = checkAgentOutputsPositioning();
  const failures = [...hexAudit.failures, ...agentFailures];

  const executablePath = resolveBrowserExecutable();
  const { server, baseUrl } = await startStaticServer();

  let browser;
  let totalStatusChecked = 0;
  let totalCardsAudited = 0;
  let maxWindowCls = 0;
  let maxTotalCls = 0;

  try {
    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });

    // Run homepage solo so its live 60fps TTC chronograph sweep has zero background tab contention
    const otherRoutes = targetRoutes.filter((r) => r !== '/');
    const routeResults = [];
    if (targetRoutes.includes('/')) {
      routeResults.push(await auditRouteInvariants(browser, baseUrl, '/'));
    }
    if (otherRoutes.length > 0) {
      const batchResults = await runPool(otherRoutes, CONCURRENCY, (route) =>
        auditRouteInvariants(browser, baseUrl, route),
      );
      routeResults.push(...batchResults);
    }

    for (const res of routeResults) {
      failures.push(...res.failures);
      if (res.stats) {
        totalStatusChecked += res.stats.statusChecked;
        totalCardsAudited += res.stats.cardsAudited;
        if (res.stats.windowCls > maxWindowCls) {
          maxWindowCls = res.stats.windowCls;
        }
        if (res.stats.totalCls > maxTotalCls) {
          maxTotalCls = res.stats.totalCls;
        }
      }
    }
  } finally {
    if (browser) {
      await browser.close();
    }
    await new Promise((resolveClose) => server.close(resolveClose));
  }

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);

  if (failures.length > 0) {
    console.error(`Visual invariants QA failed (${failures.length} issue(s), ${elapsedSec}s):`);
    for (const failure of failures) {
      console.error(`  - ${failure}`);
    }
    process.exit(1);
  }

  console.log(
    `Visual invariants QA passed (${elapsedSec}s): ${targetRoutes.length} route(s), ${totalStatusChecked} live status line(s) (zero ellipsis truncation), 2.5s height-pulsation check (max window CLS=${maxWindowCls.toFixed(4)} < ${MAX_ANIMATION_CLS}, max load CLS=${maxTotalCls.toFixed(4)} < ${MAX_TOTAL_CLS}), ${totalCardsAudited} mat-board card(s) verified, ${hexAudit.filesScanned} source file(s) scanned (zero raw hex outside ${TOKENS_CSS_REL}), zero leaked "plate" labels, zero stale "Risk Analytics" framing.`,
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
