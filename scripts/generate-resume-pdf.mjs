/* global document */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { RESUME } from '../src/data/resume.ts';

const ROOT_DIR = process.cwd();
const OUTPUT_PATH = resolve(ROOT_DIR, 'public/assets/pdf/Resume_Ruchir_Attri.pdf');
const TOKENS_CSS_PATH = resolve(ROOT_DIR, 'src/styles/tokens.css');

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

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPeriod(startDate, endDate) {
  if (!endDate || startDate === endDate) {
    return startDate;
  }
  return `${startDate} to ${endDate}`;
}

function formatDisplayUrl(url) {
  return String(url)
    .replace(/^https?:\/\/(www\.)?/i, '')
    .replace(/\/$/, '');
}

function renderResumeHtml(tokensCss) {
  const { basics, work, education, skills, projects } = RESUME;

  const contactItems = [
    { text: basics.location },
    { text: basics.email, href: `mailto:${basics.email}` },
    ...basics.profiles.map((profile) => ({
      text: formatDisplayUrl(profile.url),
      href: profile.url,
    })),
    { text: formatDisplayUrl(basics.url), href: basics.url },
  ];

  const contactHtml = contactItems
    .map((item) =>
      item.href
        ? `<a href="${escapeHtml(item.href)}">${escapeHtml(item.text)}</a>`
        : `<span>${escapeHtml(item.text)}</span>`,
    )
    .join('<span class="sep">&middot;</span>');

  const workHtml = work
    .map(
      (role) => `
      <article class="entry">
        <div class="entry-head">
          <div class="entry-title-group">
            <h3>${escapeHtml(role.position)}</h3>
            <span class="org">${escapeHtml(role.organization)}</span>
          </div>
          <div class="entry-meta">
            <span>${escapeHtml(formatPeriod(role.startDate, role.endDate))}</span>
            <span class="meta-sep">|</span>
            <span>${escapeHtml(role.location)}</span>
          </div>
        </div>
        <ul class="bullets">
          ${role.highlights.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
        </ul>
      </article>`,
    )
    .join('');

  const projectsHtml = projects
    .map(
      (project) => `
      <article class="entry compact">
        <div class="entry-head">
          <div class="entry-title-group">
            <h3>${escapeHtml(project.name)}</h3>
            ${
              project.url
                ? `<a class="inline-link" href="${escapeHtml(project.url)}">${escapeHtml(formatDisplayUrl(project.url))}</a>`
                : ''
            }
          </div>
          <div class="entry-meta">
            <span>${escapeHtml(formatPeriod(project.startDate, project.endDate))}</span>
          </div>
        </div>
        <ul class="bullets">
          ${project.highlights.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
        </ul>
      </article>`,
    )
    .join('');

  const educationHtml = education
    .map((edu) => {
      const degreeLabel = edu.degree.toLowerCase().includes(edu.area.toLowerCase())
        ? edu.degree
        : `${edu.degree}, ${edu.area}`;
      return `
      <article class="entry compact">
        <div class="entry-head">
          <div class="entry-title-group">
            <h3>${escapeHtml(degreeLabel)}</h3>
            <span class="org">${escapeHtml(edu.institution)}</span>
          </div>
          <div class="entry-meta">
            <span>${escapeHtml(formatPeriod(edu.startDate, edu.endDate))}</span>
            ${edu.gpa ? `<span class="meta-sep">|</span><span>GPA ${escapeHtml(edu.gpa)}</span>` : ''}
          </div>
        </div>
        ${
          edu.courses.length > 0
            ? `<p class="coursework"><strong>Coursework:</strong> ${escapeHtml(edu.courses.join(', '))}</p>`
            : ''
        }
      </article>`;
    })
    .join('');

  const skillsHtml = skills
    .map(
      (group) => `
      <div class="skill-row">
        <dt>${escapeHtml(group.name)}</dt>
        <dd>${escapeHtml(group.keywords.join(', '))}</dd>
      </div>`,
    )
    .join('');

  return `<!doctype html>
<html lang="en" data-theme="light">
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(basics.name)} - Resume</title>
    <style>
      @font-face {
        font-family: 'Newsreader Variable';
        src: url('/fonts/newsreader.woff2') format('woff2');
        font-weight: 200 800;
        font-style: normal;
        font-display: swap;
      }
      @font-face {
        font-family: 'Plus Jakarta Sans Variable';
        src: url('/fonts/plus-jakarta-sans.woff2') format('woff2');
        font-weight: 200 800;
        font-style: normal;
        font-display: swap;
      }
      @font-face {
        font-family: 'JetBrains Mono Variable';
        src: url('/fonts/jetbrains-mono.woff2') format('woff2');
        font-weight: 100 800;
        font-style: normal;
        font-display: swap;
      }

      ${tokensCss}

      @page {
        size: Letter;
        margin: 0.42in 0.48in;
      }

      * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }

      html,
      body {
        background: var(--bg-elevated);
        color: var(--ink-primary);
        font-family: var(--font-sans);
        font-size: 9.2pt;
        line-height: 1.38;
        -webkit-font-smoothing: antialiased;
      }

      a {
        color: var(--accent-primary);
        text-decoration: none;
      }

      .page {
        width: 100%;
      }

      header {
        border-bottom: 1.25px solid var(--border-strong);
        padding-bottom: 9pt;
        margin-bottom: 10pt;
      }

      .name-row {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12pt;
      }

      h1 {
        font-family: var(--font-display);
        font-size: 21pt;
        font-weight: 500;
        letter-spacing: -0.02em;
        line-height: 1.08;
        color: var(--ink-primary);
      }

      .role-label {
        font-family: var(--font-mono);
        font-size: 8.2pt;
        text-transform: uppercase;
        letter-spacing: 0.07em;
        color: var(--accent-primary);
      }

      .contact {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4.5pt;
        margin-top: 4pt;
        font-family: var(--font-mono);
        font-size: 7.7pt;
        color: var(--ink-secondary);
      }

      .contact .sep {
        color: var(--border-strong);
      }

      .summary {
        margin-top: 6pt;
        color: var(--ink-secondary);
        font-size: 8.9pt;
        line-height: 1.42;
      }

      section {
        margin-bottom: 9.5pt;
      }

      section:last-child {
        margin-bottom: 0;
      }

      h2 {
        font-family: var(--font-mono);
        font-size: 7.8pt;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: var(--accent-primary);
        border-bottom: 0.75px solid var(--border-hairline);
        padding-bottom: 2.5pt;
        margin-bottom: 6pt;
      }

      .entry {
        margin-bottom: 7pt;
        break-inside: avoid;
      }

      .entry.compact {
        margin-bottom: 5.5pt;
      }

      .entry:last-child {
        margin-bottom: 0;
      }

      .entry-head {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8pt;
      }

      .entry-title-group {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 5pt;
      }

      h3 {
        font-family: var(--font-display);
        font-size: 10.6pt;
        font-weight: 600;
        color: var(--ink-primary);
      }

      .org {
        font-size: 8.8pt;
        font-weight: 500;
        color: var(--ink-secondary);
      }

      .inline-link {
        font-family: var(--font-mono);
        font-size: 7.4pt;
        color: var(--accent-primary);
      }

      .entry-meta {
        flex-shrink: 0;
        white-space: nowrap;
        font-family: var(--font-mono);
        font-size: 7.4pt;
        color: var(--ink-muted);
      }

      .meta-sep {
        margin: 0 3pt;
        color: var(--border-strong);
      }

      .bullets {
        margin-top: 2.5pt;
        padding-left: 12pt;
        color: var(--ink-secondary);
      }

      .bullets li {
        margin-bottom: 2pt;
        font-size: 8.65pt;
        line-height: 1.36;
      }

      .bullets li:last-child {
        margin-bottom: 0;
      }

      .coursework {
        margin-top: 2pt;
        font-size: 8.2pt;
        color: var(--ink-muted);
      }

      .coursework strong {
        color: var(--ink-secondary);
        font-weight: 600;
      }

      .skills-list {
        display: grid;
        grid-template-columns: 1fr;
        gap: 3.5pt;
      }

      .skill-row {
        display: grid;
        grid-template-columns: 112pt 1fr;
        gap: 8pt;
        align-items: baseline;
      }

      .skill-row dt {
        font-family: var(--font-mono);
        font-size: 7.6pt;
        font-weight: 600;
        color: var(--ink-primary);
      }

      .skill-row dd {
        font-size: 8.5pt;
        color: var(--ink-secondary);
      }
    </style>
  </head>
  <body>
    <main class="page">
      <header>
        <div class="name-row">
          <h1>${escapeHtml(basics.name)}</h1>
          <span class="role-label">${escapeHtml(basics.label)}</span>
        </div>
        <div class="contact">${contactHtml}</div>
        <p class="summary">${escapeHtml(basics.summary)}</p>
      </header>

      <section>
        <h2>Experience</h2>
        ${workHtml}
      </section>

      <section>
        <h2>Technical Projects</h2>
        ${projectsHtml}
      </section>

      <section>
        <h2>Education</h2>
        ${educationHtml}
      </section>

      <section>
        <h2>Technical Skills</h2>
        <dl class="skills-list">
          ${skillsHtml}
        </dl>
      </section>
    </main>
  </body>
</html>`;
}

function startLocalServer(html) {
  const server = createServer((req, res) => {
    const urlPath = (req.url ?? '/').split('?')[0];
    if (urlPath === '/' || urlPath === '/resume.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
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
        rejectPromise(new Error('Failed to bind resume PDF preview server'));
        return;
      }
      resolvePromise({ server, baseUrl: `http://127.0.0.1:${address.port}` });
    });
  });
}

async function main() {
  const tokensCss = readFileSync(TOKENS_CSS_PATH, 'utf8');
  const html = renderResumeHtml(tokensCss);
  const { server, baseUrl } = await startLocalServer(html);
  const executablePath = resolveBrowserExecutable();

  let browser;
  try {
    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });
    const page = await browser.newPage();
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);

    mkdirSync(dirname(OUTPUT_PATH), { recursive: true });
    await page.pdf({
      path: OUTPUT_PATH,
      format: 'Letter',
      printBackground: true,
      preferCSSPageSize: true,
    });

    console.log(`Generated sanitized public resume PDF at ${OUTPUT_PATH}.`);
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
