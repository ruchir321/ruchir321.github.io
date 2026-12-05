/* global document */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { SITE } from '../src/data/site.ts';

const ROOT_DIR = process.cwd();
const DIST_DIR = resolve(ROOT_DIR, 'dist');
const OG_OUT_DIR = resolve(DIST_DIR, 'og');
const PROJECTS_DIR = resolve(ROOT_DIR, 'src/content/projects');
const WRITING_DIR = resolve(ROOT_DIR, 'src/content/writing');
const READING_PATH = resolve(ROOT_DIR, 'src/data/reading.json');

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

function formatDate(value, length) {
  if (!value) return '';
  return String(value).slice(0, length);
}

function buildCardSpecs(projects, writing, readingData) {
  const flagshipCount = projects.filter((p) => p.data.tier === 'flagship').length;
  const labCount = projects.filter((p) => p.data.tier === 'lab').length;
  const totalBooks = readingData.shelves.reduce((count, shelf) => count + shelf.items.length, 0);

  const cards = [
    {
      outPath: join(OG_OUT_DIR, 'default.png'),
      eyebrow: `Portfolio · ${SITE.location}`,
      topMeta: 'AI & ML Engineer',
      title: 'Building agentic AI systems and production ML pipelines.',
      subtitle:
        'Portfolio of Ruchir Attri covering agentic LLM workflows, read-only MCP servers, NLP pipelines, and production data systems.',
      tags: ['Agentic Systems', 'MCP', 'NLP', 'MLOps'],
      footerMeta: 'Projects · Resume · Writing',
    },
    {
      outPath: join(OG_OUT_DIR, 'projects.png'),
      eyebrow: 'Archive · Projects',
      topMeta: `${flagshipCount} Flagship · ${labCount} Lab`,
      title: 'Projects & Engineering Case Studies',
      subtitle:
        'Production AI systems, Model Context Protocol tooling, operations research models, and focused lab builds.',
      tags: ['Case Studies', 'Open Data', 'Applied ML', 'Optimization'],
      footerMeta: '/projects/',
    },
    {
      outPath: join(OG_OUT_DIR, 'resume.png'),
      eyebrow: `Resume · ${SITE.location}`,
      topMeta: 'PDF & Markdown',
      title: `${SITE.name} | AI & Machine Learning Engineer`,
      subtitle:
        'Experience across Accenture and CIBC, UBC Sauder Master of Business Analytics, and production AI system delivery.',
      tags: ['Accenture', 'CIBC', 'UBC Sauder MBAN'],
      footerMeta: '/resume/',
    },
    {
      outPath: join(OG_OUT_DIR, 'writing.png'),
      eyebrow: 'Essays & Notes',
      topMeta: `${writing.length} Published`,
      title: 'Technical Writing',
      subtitle:
        'Engineering tradeoffs on agentic systems, read-only MCP design, evaluation harnesses, and static web security.',
      tags: ['MCP', 'Static Sites', 'Security', 'Agentic Web'],
      footerMeta: '/writing/',
    },
    {
      outPath: join(OG_OUT_DIR, 'reading.png'),
      eyebrow: 'Curated Library',
      topMeta: `${totalBooks} Titles`,
      title: 'Reading Shelf',
      subtitle:
        'Selected technical books and essays covering systems engineering, machine learning, and analytical nonfiction.',
      tags: ['Systems Engineering', 'Machine Learning', 'Reference'],
      footerMeta: `Updated ${readingData.updatedAt}`,
    },
  ];

  for (const project of projects) {
    const isFlagship = project.data.tier === 'flagship';
    const domains = Array.isArray(project.data.domains) ? project.data.domains : [];
    const stack = Array.isArray(project.data.stack) ? project.data.stack : [];
    const dateLabel = formatDate(project.data.date, 7);
    const primaryDomain = domains[0] ?? 'Engineering';

    cards.push({
      outPath: join(OG_OUT_DIR, 'projects', `${project.id}.png`),
      eyebrow: isFlagship ? 'Flagship Case Study' : 'Engineering Lab',
      topMeta: dateLabel,
      title: String(project.data.title ?? project.id),
      subtitle: String(project.data.summary ?? ''),
      tags: stack.slice(0, 4).map(String),
      footerMeta: `${primaryDomain} · /projects/${project.id}/`,
    });
  }

  for (const post of writing) {
    const tags = Array.isArray(post.data.tags) ? post.data.tags : [];
    const dateLabel = formatDate(post.data.publishedAt, 10);

    cards.push({
      outPath: join(OG_OUT_DIR, 'writing', `${post.id}.png`),
      eyebrow: 'Writing · Essay',
      topMeta: dateLabel,
      title: String(post.data.title ?? post.id),
      subtitle: String(post.data.description ?? ''),
      tags: tags.slice(0, 4).map(String),
      footerMeta: `Published ${dateLabel}`,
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
        background: #0f0f0e;
        color: #f7f5f0;
        font-family: 'Plus Jakarta Sans Variable', system-ui, sans-serif;
        -webkit-font-smoothing: antialiased;
      }

      .canvas {
        width: 1200px;
        height: 630px;
        padding: 34px;
        background:
          radial-gradient(circle at 88% 12%, rgba(217, 147, 91, 0.11), transparent 44%),
          #0f0f0e;
        display: flex;
      }

      .frame {
        position: relative;
        width: 100%;
        height: 100%;
        background: #1a1917;
        border: 1px solid #2b2925;
        border-radius: 14px;
        padding: 46px 56px 38px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        overflow: hidden;
      }

      .frame::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 3px;
        background: linear-gradient(90deg, #d9935b 0%, rgba(217, 147, 91, 0.25) 55%, transparent 100%);
      }

      .top-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 20px;
      }

      .eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        padding: 7px 14px;
        border-radius: 9999px;
        background: #2e2116;
        border: 1px solid rgba(217, 147, 91, 0.32);
        color: #d9935b;
        font-family: 'JetBrains Mono Variable', ui-monospace, monospace;
        font-size: 14px;
        font-weight: 500;
        letter-spacing: 0.09em;
        text-transform: uppercase;
      }

      .eyebrow-dot {
        width: 7px;
        height: 7px;
        border-radius: 9999px;
        background: #d9935b;
      }

      .top-meta {
        font-family: 'JetBrains Mono Variable', ui-monospace, monospace;
        font-size: 14px;
        color: #979288;
        letter-spacing: 0.04em;
      }

      .content {
        margin-top: auto;
        margin-bottom: auto;
        padding: 18px 0;
      }

      .title {
        font-family: 'Newsreader Variable', Georgia, serif;
        font-size: 54px;
        font-weight: 500;
        line-height: 1.1;
        letter-spacing: -0.022em;
        color: #f7f5f0;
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
        max-width: 940px;
        font-size: 22px;
        line-height: 1.48;
        color: #c6c2b9;
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      .tags {
        margin-top: 24px;
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }

      .tag {
        padding: 6px 12px;
        border-radius: 6px;
        background: #242320;
        border: 1px solid #2b2925;
        color: #c6c2b9;
        font-family: 'JetBrains Mono Variable', ui-monospace, monospace;
        font-size: 13px;
        letter-spacing: 0.02em;
      }

      .footer {
        padding-top: 20px;
        border-top: 1px solid #2b2925;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 20px;
      }

      .brand {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .brand-name {
        font-family: 'Newsreader Variable', Georgia, serif;
        font-size: 21px;
        font-weight: 500;
        color: #f7f5f0;
        letter-spacing: -0.01em;
      }

      .brand-sep {
        color: #979288;
        font-size: 18px;
      }

      .brand-host {
        font-family: 'JetBrains Mono Variable', ui-monospace, monospace;
        font-size: 15px;
        color: #d9935b;
      }

      .footer-meta {
        font-family: 'JetBrains Mono Variable', ui-monospace, monospace;
        font-size: 14px;
        color: #979288;
        max-width: 460px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    </style>
  </head>
  <body>
    <div class="canvas">
      <div class="frame">
        <div class="top-bar">
          <div class="eyebrow">
            <span class="eyebrow-dot" aria-hidden="true"></span>
            <span id="og-eyebrow"></span>
          </div>
          <div class="top-meta" id="og-top-meta"></div>
        </div>

        <div class="content">
          <h1 class="title" id="og-title"></h1>
          <p class="subtitle" id="og-subtitle"></p>
          <div class="tags" id="og-tags"></div>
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
  const readingData = JSON.parse(readFileSync(READING_PATH, 'utf8'));
  const projects = loadCollection(PROJECTS_DIR).sort((a, b) => {
    const orderDiff = (a.data.order ?? 100) - (b.data.order ?? 100);
    if (orderDiff !== 0) return orderDiff;
    return Date.parse(String(b.data.date ?? 0)) - Date.parse(String(a.data.date ?? 0));
  });
  const writing = loadCollection(WRITING_DIR).sort(
    (a, b) =>
      Date.parse(String(b.data.publishedAt ?? 0)) - Date.parse(String(a.data.publishedAt ?? 0)),
  );

  const cards = buildCardSpecs(projects, writing, readingData);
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
        const tagsEl = document.getElementById('og-tags');
        const footerMetaEl = document.getElementById('og-footer-meta');

        if (eyebrowEl) eyebrowEl.textContent = payload.eyebrow;
        if (topMetaEl) topMetaEl.textContent = payload.topMeta;
        if (titleEl) {
          titleEl.textContent = payload.title;
          titleEl.classList.toggle('compact', payload.title.length > 40);
        }
        if (subtitleEl) subtitleEl.textContent = payload.subtitle;
        if (footerMetaEl) footerMetaEl.textContent = payload.footerMeta;

        if (tagsEl) {
          tagsEl.textContent = '';
          for (const tag of payload.tags) {
            const span = document.createElement('span');
            span.className = 'tag';
            span.textContent = tag;
            tagsEl.appendChild(span);
          }
        }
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
