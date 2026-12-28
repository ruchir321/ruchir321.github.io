/* global document */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { HOME_HERO, PROJECTS_PAGE, WRITING_PAGE } from '../src/data/home.ts';
import { SITE } from '../src/data/site.ts';
import { compareProjectPeriodsDesc, formatProjectPeriod } from '../src/utils/period.ts';
import { formatWritingDate } from '../src/utils/writing.ts';

const ROOT_DIR = process.cwd();
const DIST_DIR = resolve(ROOT_DIR, 'dist');
const OG_OUT_DIR = resolve(DIST_DIR, 'og');
const PROJECTS_DIR = resolve(ROOT_DIR, 'src/content/projects');
const WRITING_DIR = resolve(ROOT_DIR, 'src/content/writing');

const FONT_ASSETS = {
  '/fonts/newsreader.woff2': resolve(
    ROOT_DIR,
    'node_modules/@fontsource-variable/newsreader/files/newsreader-latin-wght-normal.woff2',
  ),
  '/fonts/plus-jakarta-sans.woff2': resolve(
    ROOT_DIR,
    'node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2',
  ),
  '/fonts/jetbrains-mono.woff2': resolve(
    ROOT_DIR,
    'node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2',
  ),
};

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

function unquote(raw) {
  const value = raw.trim();
  if (value.startsWith("'") && value.endsWith("'") && value.length >= 2) {
    return value.slice(1, -1).replace(/''/g, "'");
  }
  if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
    try {
      return JSON.parse(value);
    } catch {
      return value.slice(1, -1);
    }
  }
  return value;
}

function parseScalar(raw) {
  const value = raw.trim();
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (value === 'null' || value === '~') return null;
  if (/^-?\d+(?:\.\d+)?$/.test(value)) return Number(value);
  if (value === '[]') return [];
  if (value.startsWith('[') && value.endsWith(']')) {
    const inner = value.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(',').map((item) => parseScalar(item));
  }
  return unquote(value);
}

function parseFrontmatter(source) {
  const normalized = source.replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) {
    return {};
  }

  const lines = match[1].split('\n');
  const data = {};
  let currentKey = null;
  let currentObjectItem = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) {
      continue;
    }

    const indent = line.length - line.trimStart().length;
    const trimmed = line.trim();

    if (indent === 0) {
      currentObjectItem = null;
      const kv = trimmed.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
      if (!kv) {
        continue;
      }
      const [, key, rest] = kv;
      if (rest === '') {
        data[key] = [];
        currentKey = key;
      } else {
        data[key] = parseScalar(rest);
        currentKey = null;
      }
      continue;
    }

    if (currentKey && trimmed.startsWith('- ')) {
      const itemContent = trimmed.slice(2).trim();
      const objMatch = itemContent.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
      if (objMatch) {
        const obj = { [objMatch[1]]: parseScalar(objMatch[2]) };
        data[currentKey].push(obj);
        currentObjectItem = obj;
      } else {
        data[currentKey].push(parseScalar(itemContent));
        currentObjectItem = null;
      }
      continue;
    }

    if (currentKey && currentObjectItem && indent >= 4) {
      const nestedKv = trimmed.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
      if (nestedKv) {
        currentObjectItem[nestedKv[1]] = parseScalar(nestedKv[2]);
      }
    }
  }

  return data;
}

function collectContentFiles(dir, out = []) {
  if (!existsSync(dir)) {
    return out;
  }
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      collectContentFiles(fullPath, out);
    } else if (stat.isFile()) {
      const ext = extname(entry).toLowerCase();
      if (ext === '.md' || ext === '.mdx') {
        out.push(fullPath);
      }
    }
  }
  return out;
}

function loadCollection(baseDir) {
  return collectContentFiles(baseDir)
    .map((filePath) => {
      const rel = relative(baseDir, filePath).replace(/\\/g, '/');
      const id = rel.replace(/\.(md|mdx)$/i, '');
      const raw = readFileSync(filePath, 'utf8');
      return {
        id,
        data: parseFrontmatter(raw),
      };
    })
    .filter((entry) => entry.data.draft !== true);
}

function buildCardSpecs(projects, writing) {
  const flagshipCount = projects.filter((p) => p.data.tier === 'flagship').length;
  const labCount = projects.filter((p) => p.data.tier === 'lab').length;

  const cards = [
    {
      outPath: join(OG_OUT_DIR, 'default.png'),
      eyebrow: `Portfolio · ${SITE.location}`,
      topMeta: 'Data Science, BI, Risk Analytics & Applied AI',
      title: HOME_HERO.headline,
      subtitle: SITE.description,
      metaLine: 'BI & Forecasting · Risk & Governance · Applied AI · CIBC · Accenture',
      footerMeta: 'Projects · Writing · Resume',
    },
    {
      outPath: join(OG_OUT_DIR, 'projects.png'),
      eyebrow: `Portfolio · ${PROJECTS_PAGE.title}`,
      topMeta: `${flagshipCount} Flagship Case Studies · ${labCount} Archive & Core Builds`,
      title: 'Analytics, Risk & Applied AI Case Studies',
      subtitle: PROJECTS_PAGE.intro,
      metaLine: 'Data & BI · Risk & Governance · Forecasting · Applied AI',
      footerMeta: '/projects/',
    },
    {
      outPath: join(OG_OUT_DIR, 'about.png'),
      eyebrow: `About · ${SITE.location}`,
      topMeta: 'Analytics, Governance & Engineering Practice',
      title: `${SITE.name} | Data Science, BI, Risk Analytics & Applied AI`,
      subtitle:
        'Former Data Scientist at CIBC and ML Engineer at Accenture, UBC Sauder Master of Business Analytics, building auditable BI dashboards, risk models, and governed AI workflows.',
      metaLine: 'CIBC · Accenture · UBC Sauder · Toronto Open Data (2025)',
      footerMeta: '/about/',
    },
    {
      outPath: join(OG_OUT_DIR, 'writing.png'),
      eyebrow: `Writing · ${SITE.location}`,
      topMeta: `${writing.length} ${writing.length === 1 ? 'Article' : 'Articles'}`,
      title: 'Data Governance, AI Reliability & Field Notes',
      subtitle: WRITING_PAGE.intro,
      metaLine: 'Data Governance · Workflow Reliability · Auditable AI',
      footerMeta: '/writing/',
    },
    {
      outPath: join(OG_OUT_DIR, 'resume.png'),
      eyebrow: `Resume · ${SITE.location}`,
      topMeta: 'PDF & Markdown',
      title: `${SITE.name} | Data Science, BI, Risk Analytics & Applied AI`,
      subtitle:
        'Industry experience at CIBC and Accenture, UBC Sauder Master of Business Analytics, and auditable analytics, forecasting, and governed AI delivery.',
      metaLine: 'CIBC · Accenture · UBC Sauder MBAN',
      footerMeta: '/resume/',
    },
    {
      outPath: join(OG_OUT_DIR, 'atlas.png'),
      brandName: SITE.brandCivic,
      eyebrow: 'TOtheData · Toronto Civic Atlas',
      topMeta: '25 Wards · Locked CKAN Exports',
      title: 'Toronto 25-Ward Civic Atlas & Open-Data Receipts',
      subtitle:
        'Interactive 25-ward choropleth uniting 503,139 YTD 311 requests, 8,490 active short-term rentals, RentSafeTO medians, TTC operational delays, and 184,792 active building permits.',
      metaLine: '311 Requests · Short-Term Rentals · RentSafeTO · TTC · Building Permits',
      footerMeta: '/atlas/',
    },
    {
      outPath: join(OG_OUT_DIR, 'wards.png'),
      brandName: SITE.brandCivic,
      eyebrow: 'TOtheData · 25-Ward Ledger',
      topMeta: '503,139 311 Rows · 8,490 STRs',
      title: '25-Ward Civic Lookup',
      subtitle:
        'Merged ward-level receipt across 2026 YTD 311 requests, active short-term rentals, and deduplicated RentSafeTO 2023-2026 evaluations.',
      metaLine: 'W01 to W25 · 2021 Census Denominators · Open Government Licence - Toronto',
      footerMeta: '/wards/',
    },
    {
      outPath: join(OG_OUT_DIR, 'towers.png'),
      brandName: SITE.brandCivic,
      eyebrow: 'TOtheData · EP03 Registry Audit',
      topMeta: 'Dec 23, 2026 Snapshot · 57 Towers',
      title: 'Top 15 Condo STR Towers',
      subtitle:
        'Normalized Toronto condominium addresses ranked by active City-registered short-term rentals, led by 251 JARVIS ST (267 condo STRs).',
      metaLine: '8,490 Active STRs · 3,529 Condo Units · Legal Registered Floor',
      footerMeta: '/towers/',
    },
    {
      outPath: join(OG_OUT_DIR, 'episodes.png'),
      brandName: SITE.brandCivic,
      eyebrow: 'TOtheData · @to.the.data Archive',
      topMeta: 'EP01 to EP04 · Verified Receipts',
      title: 'Published Episodes & Open-Data Receipts',
      subtitle:
        'Published @to.the.data civic audits mapped to locked City of Toronto CKAN evidence receipts across permits, STRs, TTC delays, and 311 requests.',
      metaLine: 'EP04 Zombie Permits · EP03 Condo Hotels · EP02 TTC Delays · EP01 311',
      footerMeta: '/episodes/',
    },
    {
      outPath: join(OG_OUT_DIR, 'ep04.png'),
      brandName: SITE.brandCivic,
      eyebrow: 'TOtheData · EP04 Evidence Receipt',
      topMeta: '1,100,920 Permit Rows · 1987-2026',
      title: 'The 1987 Zombie Permit Tower',
      subtitle:
        '86,781 of 184,792 active Toronto building permits predate 2020 (46.96%), led by an unclosed 1987 residential addition permit open 39.69 years.',
      metaLine: '72.46% Inspection Status · 28.0d Unbiased Wait · 278,358 Dedup Units',
      footerMeta: '/episodes/ep04-1987-zombie-permits/',
    },
    {
      outPath: join(OG_OUT_DIR, 'methodology.png'),
      brandName: SITE.brandCivic,
      eyebrow: 'TOtheData · Methodology & Sources',
      topMeta: 'CKAN Slugs · Pull Timestamps',
      title: 'Methodology, Deduplication & Source Receipts',
      subtitle:
        'Exact City of Toronto Open Data CKAN exports, pull timestamps, address normalization, survivorship-bias corrections, and Open Government Licence attribution.',
      metaLine: '311 · TTC · Short-Term Rentals · Building Permits · RentSafeTO',
      footerMeta: '/methodology/',
    },
    {
      outPath: join(OG_OUT_DIR, 'civic-legal.png'),
      brandName: SITE.brandCivic,
      eyebrow: 'TOtheData · Governance & Policy',
      topMeta: 'PIPEDA · Quebec Law 25 · OGLT',
      title: 'Editorial Standards, Corrections, Privacy & Terms',
      subtitle:
        'Zero cookies, zero ad pixels, 24-hour 3-tier corrections ledger, non-partisan sponsor firewall, and Open Government Licence - Toronto preservation.',
      metaLine: 'contact@tothedata.org · Independent Civic Open-Data Project',
      footerMeta: '/privacy/',
    },
  ];

  for (const project of projects) {
    const isFlagship = project.data.tier === 'flagship';
    const domains = Array.isArray(project.data.domains) ? project.data.domains : [];
    const stack = Array.isArray(project.data.stack) ? project.data.stack : [];
    const periodLabel = project.data.periodStart
      ? formatProjectPeriod(
          String(project.data.periodStart),
          project.data.periodEnd ? String(project.data.periodEnd) : undefined,
        )
      : '';
    const primaryDomain = domains[0] ?? 'Engineering';

    cards.push({
      outPath: join(OG_OUT_DIR, 'projects', `${project.id}.png`),
      eyebrow: isFlagship ? 'Selected Case Study' : 'Earlier & Academic Work',
      topMeta: periodLabel,
      title: String(project.data.title ?? project.id),
      subtitle: String(project.data.summary ?? ''),
      metaLine: stack.slice(0, 5).map(String).join(' · '),
      footerMeta: `${primaryDomain} · /projects/${project.id}/`,
    });
  }

  for (const post of writing) {
    const tags = Array.isArray(post.data.tags) ? post.data.tags : [];
    const rawDate = post.data.publishedAt ? new Date(String(post.data.publishedAt)) : null;
    const dateLabel = rawDate && !Number.isNaN(rawDate.valueOf()) ? formatWritingDate(rawDate) : '';

    cards.push({
      outPath: join(OG_OUT_DIR, 'writing', `${post.id}.png`),
      eyebrow: 'Engineering Note',
      topMeta: dateLabel,
      title: String(post.data.title ?? post.id),
      subtitle: String(post.data.description ?? ''),
      metaLine: tags.slice(0, 5).map(String).join(' · '),
      footerMeta: `/writing/${post.id}/`,
    });
  }

  return cards;
}

const OG_TEMPLATE_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>OG Card Renderer</title>
    <style>
      @font-face {
        font-family: 'Newsreader Variable';
        src: url('/fonts/newsreader.woff2') format('woff2');
        font-weight: 200 800;
        font-style: normal;
        font-display: block;
      }
      @font-face {
        font-family: 'Plus Jakarta Sans Variable';
        src: url('/fonts/plus-jakarta-sans.woff2') format('woff2');
        font-weight: 200 800;
        font-style: normal;
        font-display: block;
      }
      @font-face {
        font-family: 'JetBrains Mono Variable';
        src: url('/fonts/jetbrains-mono.woff2') format('woff2');
        font-weight: 100 800;
        font-style: normal;
        font-display: block;
      }

      * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }

      html,
      body {
        width: 1200px;
        height: 630px;
        overflow: hidden;
        background: #F4F3EE;
        color: #111111;
        font-family: 'Plus Jakarta Sans Variable', system-ui, sans-serif;
        -webkit-font-smoothing: antialiased;
      }

      .canvas {
        width: 1200px;
        height: 630px;
        padding: 46px 64px;
        background: #F4F3EE;
        display: flex;
      }

      .sheet {
        width: 100%;
        height: 100%;
        border-top: 2px solid #111111;
        border-bottom: 2px solid #111111;
        padding: 26px 0;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }

      .top-bar {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 24px;
        padding-bottom: 18px;
        border-bottom: 1px solid #DAD7CE;
      }

      .eyebrow {
        color: #A93412;
        font-family: 'JetBrains Mono Variable', ui-monospace, monospace;
        font-size: 15px;
        font-weight: 500;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }

      .top-meta {
        font-family: 'JetBrains Mono Variable', ui-monospace, monospace;
        font-size: 15px;
        color: #595751;
        letter-spacing: 0.04em;
        font-variant-numeric: tabular-nums;
      }

      .content {
        margin-top: auto;
        margin-bottom: auto;
        padding: 20px 0;
      }

      .title {
        font-family: 'Newsreader Variable', Georgia, serif;
        font-size: 54px;
        font-weight: 500;
        line-height: 1.1;
        letter-spacing: -0.022em;
        color: #111111;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      .title.compact {
        font-size: 46px;
        line-height: 1.14;
      }

      .subtitle {
        margin-top: 20px;
        max-width: 960px;
        font-size: 22px;
        line-height: 1.48;
        color: #3B3A36;
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      .meta-line {
        margin-top: 24px;
        font-family: 'JetBrains Mono Variable', ui-monospace, monospace;
        font-size: 15px;
        line-height: 1.4;
        color: #595751;
        letter-spacing: 0.02em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .footer {
        padding-top: 18px;
        border-top: 1px solid #DAD7CE;
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 20px;
      }

      .brand {
        display: flex;
        align-items: baseline;
        gap: 12px;
      }

      .brand-name {
        font-family: 'Newsreader Variable', Georgia, serif;
        font-size: 22px;
        font-weight: 500;
        color: #111111;
        letter-spacing: -0.01em;
      }

      .brand-sep {
        color: #595751;
        font-size: 18px;
      }

      .brand-host {
        font-family: 'JetBrains Mono Variable', ui-monospace, monospace;
        font-size: 15px;
        color: #A93412;
      }

      .footer-meta {
        font-family: 'JetBrains Mono Variable', ui-monospace, monospace;
        font-size: 15px;
        color: #595751;
        max-width: 480px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    </style>
  </head>
  <body>
    <div class="canvas">
      <div class="sheet">
        <div class="top-bar">
          <div class="eyebrow" id="og-eyebrow"></div>
          <div class="top-meta" id="og-top-meta"></div>
        </div>

        <div class="content">
          <h1 class="title" id="og-title"></h1>
          <p class="subtitle" id="og-subtitle"></p>
          <p class="meta-line" id="og-meta-line"></p>
        </div>

        <div class="footer">
          <div class="brand">
            <span class="brand-name" id="og-brand-name"></span>
            <span class="brand-sep">&middot;</span>
            <span class="brand-host">tothedata.org</span>
          </div>
          <div class="footer-meta" id="og-footer-meta"></div>
        </div>
      </div>
    </div>
  </body>
</html>`;

function startLocalServer() {
  const server = createServer((req, res) => {
    const urlPath = (req.url ?? '/').split('?')[0];
    if (urlPath === '/' || urlPath === '/og.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(OG_TEMPLATE_HTML);
      return;
    }

    const fontPath = FONT_ASSETS[urlPath];
    if (fontPath && existsSync(fontPath)) {
      res.writeHead(200, { 'Content-Type': 'font/woff2' });
      res.end(readFileSync(fontPath));
      return;
    }

    res.writeHead(404);
    res.end('Not Found');
  });

  return new Promise((resolvePromise, rejectPromise) => {
    server.on('error', rejectPromise);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        rejectPromise(new Error('Failed to bind local OG renderer server'));
        return;
      }
      resolvePromise({ server, baseUrl: `http://127.0.0.1:${address.port}` });
    });
  });
}

async function main() {
  if (!existsSync(DIST_DIR)) {
    console.error(`Build output directory not found: ${DIST_DIR}. Run astro build first.`);
    process.exit(1);
  }

  const startedAt = Date.now();
  const projects = loadCollection(PROJECTS_DIR).sort((a, b) =>
    compareProjectPeriodsDesc(a.data, b.data),
  );
  const writing = loadCollection(WRITING_DIR).sort((a, b) => {
    const aTime = new Date(String(a.data.publishedAt ?? 0)).valueOf();
    const bTime = new Date(String(b.data.publishedAt ?? 0)).valueOf();
    return bTime - aTime;
  });

  const cards = buildCardSpecs(projects, writing);
  const { server, baseUrl } = await startLocalServer();
  const executablePath = resolveBrowserExecutable();

  let browser;
  try {
    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });

    const context = await browser.newContext({
      viewport: { width: 1200, height: 630 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate((brandName) => {
      const brandNameEl = document.getElementById('og-brand-name');
      if (brandNameEl) {
        brandNameEl.textContent = brandName;
      }
    }, SITE.name);

    for (const card of cards) {
      await page.evaluate(
        ({ payload, defaultBrand }) => {
          const brandNameEl = document.getElementById('og-brand-name');
          const eyebrowEl = document.getElementById('og-eyebrow');
          const topMetaEl = document.getElementById('og-top-meta');
          const titleEl = document.getElementById('og-title');
          const subtitleEl = document.getElementById('og-subtitle');
          const metaLineEl = document.getElementById('og-meta-line');
          const footerMetaEl = document.getElementById('og-footer-meta');

          if (brandNameEl) brandNameEl.textContent = payload.brandName ?? defaultBrand;
          if (eyebrowEl) eyebrowEl.textContent = payload.eyebrow;
          if (topMetaEl) topMetaEl.textContent = payload.topMeta;
          if (titleEl) {
            titleEl.textContent = payload.title;
            titleEl.classList.toggle('compact', payload.title.length > 40);
          }
          if (subtitleEl) subtitleEl.textContent = payload.subtitle;
          if (metaLineEl) metaLineEl.textContent = payload.metaLine;
          if (footerMetaEl) footerMetaEl.textContent = payload.footerMeta;
        },
        { payload: card, defaultBrand: SITE.name },
      );

      mkdirSync(dirname(card.outPath), { recursive: true });
      await page.screenshot({ path: card.outPath, type: 'png' });
    }

    await context.close();
    const elapsedMs = Date.now() - startedAt;
    console.log(
      `Generated ${cards.length} OG social preview PNGs in dist/og/ (${elapsedMs}ms, ${executablePath ?? 'playwright-default'}).`,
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
