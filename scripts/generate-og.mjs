/* global document */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { CIVIC_HEARTBEAT_PAGE, HOME_HERO, PROJECTS_PAGE, WRITING_PAGE } from '../src/data/home.ts';
import { SITE } from '../src/data/site.ts';
import { compareProjectPeriodsDesc, formatProjectPeriod } from '../src/utils/period.ts';
import { formatWritingDate } from '../src/utils/writing.ts';

const ROOT_DIR = process.cwd();
const DIST_DIR = resolve(ROOT_DIR, 'dist');
const OG_OUT_DIR = resolve(DIST_DIR, 'og');
const PROJECTS_DIR = resolve(ROOT_DIR, 'src/content/projects');
const WRITING_DIR = resolve(ROOT_DIR, 'src/content/writing');
const CIVIC_HEARTBEAT_DIR = resolve(ROOT_DIR, 'src/content/civic-heartbeat');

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

function buildCardSpecs(projects, writing, civicHeartbeat) {
  const flagshipCount = projects.filter((p) => p.data.tier === 'flagship').length;
  const labCount = projects.filter((p) => p.data.tier === 'lab').length;

  const cards = [
    {
      outPath: join(OG_OUT_DIR, 'default.png'),
      eyebrow: `Portfolio · ${SITE.location}`,
      topMeta: 'AI Engineering & Applied ML',
      title: HOME_HERO.headline,
      subtitle: SITE.description,
      metaLine: 'Agentic Systems · Model Context Protocol · NLP · Data Systems',
      footerMeta: 'Projects · Writing · Civic Heartbeat · Resume',
    },
    {
      outPath: join(OG_OUT_DIR, 'projects.png'),
      eyebrow: `Portfolio · ${PROJECTS_PAGE.title}`,
      topMeta: `${flagshipCount} Featured Builds · ${labCount} Earlier & Academic`,
      title: 'Projects & Engineering Case Studies',
      subtitle: PROJECTS_PAGE.intro,
      metaLine: 'Agentic Systems · Civic Open Data · Applied ML · Optimization',
      footerMeta: '/projects/',
    },
    {
      outPath: join(OG_OUT_DIR, 'writing.png'),
      eyebrow: `Writing · ${SITE.location}`,
      topMeta: `${writing.length} ${writing.length === 1 ? 'Article' : 'Articles'}`,
      title: 'Engineering Notes & Architecture Writeups',
      subtitle: WRITING_PAGE.intro,
      metaLine: 'Multi-Agent Systems · Production ML · Software Architecture',
      footerMeta: '/writing/',
    },
    {
      outPath: join(OG_OUT_DIR, 'civic-heartbeat.png'),
      eyebrow: `Toronto Civic Heartbeat · ${SITE.location}`,
      topMeta: `${civicHeartbeat.length} ${civicHeartbeat.length === 1 ? 'Issue' : 'Issues'}`,
      title: 'Toronto Civic Heartbeat',
      subtitle: CIVIC_HEARTBEAT_PAGE.intro,
      metaLine: 'Web Audio Sonification · Toronto Open Data · Reproducible Pipelines',
      footerMeta: '/civic-heartbeat/',
    },
    {
      outPath: join(OG_OUT_DIR, 'resume.png'),
      eyebrow: `Resume · ${SITE.location}`,
      topMeta: 'PDF & Markdown',
      title: `${SITE.name} | AI, ML & Data Systems Engineer`,
      subtitle:
        'Experience across Accenture and CIBC, UBC Sauder Master of Business Analytics, and production AI system delivery.',
      metaLine: 'Accenture · CIBC · UBC Sauder MBAN',
      footerMeta: '/resume/',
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

  for (const issue of civicHeartbeat) {
    const tags = Array.isArray(issue.data.tags) ? issue.data.tags : [];
    const issueNum = issue.data.issueNumber
      ? `Issue ${String(issue.data.issueNumber).padStart(2, '0')}`
      : 'Issue';
    const rawDate = issue.data.publishedAt ? new Date(String(issue.data.publishedAt)) : null;
    const dateLabel = rawDate && !Number.isNaN(rawDate.valueOf()) ? formatWritingDate(rawDate) : '';

    cards.push({
      outPath: join(OG_OUT_DIR, 'civic-heartbeat', `${issue.id}.png`),
      eyebrow: `Toronto Civic Heartbeat · ${issueNum}`,
      topMeta: dateLabel,
      title: String(issue.data.title ?? issue.id),
      subtitle: String(issue.data.description ?? ''),
      metaLine: tags.slice(0, 5).map(String).join(' · '),
      footerMeta: `/civic-heartbeat/${issue.id}/`,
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
        background: #FDFCFA;
        color: #0F0F0E;
        font-family: 'Plus Jakarta Sans Variable', system-ui, sans-serif;
        -webkit-font-smoothing: antialiased;
      }

      .canvas {
        width: 1200px;
        height: 630px;
        padding: 46px 64px;
        background: #FDFCFA;
        display: flex;
      }

      .sheet {
        width: 100%;
        height: 100%;
        border-top: 2px solid #1A1917;
        border-bottom: 2px solid #1A1917;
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
        border-bottom: 1px solid #E2DCD0;
      }

      .eyebrow {
        color: #8F5323;
        font-family: 'JetBrains Mono Variable', ui-monospace, monospace;
        font-size: 15px;
        font-weight: 500;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }

      .top-meta {
        font-family: 'JetBrains Mono Variable', ui-monospace, monospace;
        font-size: 15px;
        color: #66635C;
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
        color: #0F0F0E;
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
        color: #45433E;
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
        color: #66635C;
        letter-spacing: 0.02em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .footer {
        padding-top: 18px;
        border-top: 1px solid #E2DCD0;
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
        color: #0F0F0E;
        letter-spacing: -0.01em;
      }

      .brand-sep {
        color: #66635C;
        font-size: 18px;
      }

      .brand-host {
        font-family: 'JetBrains Mono Variable', ui-monospace, monospace;
        font-size: 15px;
        color: #8F5323;
      }

      .footer-meta {
        font-family: 'JetBrains Mono Variable', ui-monospace, monospace;
        font-size: 15px;
        color: #66635C;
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
            <span class="brand-host">ruchir321.github.io</span>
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
  const civicHeartbeat = loadCollection(CIVIC_HEARTBEAT_DIR).sort((a, b) => {
    const aTime = new Date(String(a.data.publishedAt ?? 0)).valueOf();
    const bTime = new Date(String(b.data.publishedAt ?? 0)).valueOf();
    return bTime - aTime;
  });

  const cards = buildCardSpecs(projects, writing, civicHeartbeat);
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
      await page.evaluate((payload) => {
        const eyebrowEl = document.getElementById('og-eyebrow');
        const topMetaEl = document.getElementById('og-top-meta');
        const titleEl = document.getElementById('og-title');
        const subtitleEl = document.getElementById('og-subtitle');
        const metaLineEl = document.getElementById('og-meta-line');
        const footerMetaEl = document.getElementById('og-footer-meta');

        if (eyebrowEl) eyebrowEl.textContent = payload.eyebrow;
        if (topMetaEl) topMetaEl.textContent = payload.topMeta;
        if (titleEl) {
          titleEl.textContent = payload.title;
          titleEl.classList.toggle('compact', payload.title.length > 40);
        }
        if (subtitleEl) subtitleEl.textContent = payload.subtitle;
        if (metaLineEl) metaLineEl.textContent = payload.metaLine;
        if (footerMetaEl) footerMetaEl.textContent = payload.footerMeta;
      }, card);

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
