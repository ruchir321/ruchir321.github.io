import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const ROOT_DIR = process.cwd();
const DIST_DIR = resolve(ROOT_DIR, 'dist');
const OUT_DIR = resolve(ROOT_DIR, 'dist-gh-pages');
const TARGET_ORIGIN = 'https://tothedata.org';

const SIBLING_PREFIXES = ['/freight-flow/', '/world-bicycle-day/', '/Betting-Against-Beta/'];

function collectHtmlRoutes(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      collectHtmlRoutes(fullPath, out);
    } else if (stat.isFile() && entry === 'index.html') {
      const relDir = relative(DIST_DIR, dir).replace(/\\/g, '/');
      if (relDir === 'design-system' || relDir.startsWith('design-system/')) {
        continue;
      }
      const route = relDir === '' ? '/' : `/${relDir}/`;
      if (SIBLING_PREFIXES.some((prefix) => route === prefix || route.startsWith(prefix))) {
        continue;
      }
      out.push(route);
    }
  }
  return out.sort();
}

function escapeHtmlAttr(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function renderStubHtml(route, isNotFound = false) {
  const canonicalUrl = `${TARGET_ORIGIN}${route}`;
  const escapedUrl = escapeHtmlAttr(canonicalUrl);
  const title = isNotFound
    ? 'Redirecting to tothedata.org'
    : `Moved permanently to ${canonicalUrl}`;
  const headRedirectTags = isNotFound
    ? `    <meta name="robots" content="noindex, follow" />
    <script src="/redirect.js"></script>`
    : `    <link rel="canonical" href="${escapedUrl}" />
    <script src="/redirect.js"></script>
    <noscript>
      <meta http-equiv="refresh" content="0; url=${escapedUrl}" />
    </noscript>`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <title>${escapeHtmlAttr(title)}</title>
${headRedirectTags}
  </head>
  <body>
    <main>
      <h1>Site moved to tothedata.org</h1>
      <p>
        This portfolio and Toronto Civic Atlas now live at
        <a href="${escapedUrl}">${escapedUrl}</a>.
      </p>
    </main>
  </body>
</html>
`;
}

const REDIRECT_JS = `(() => {
  const TARGET_ORIGIN = '${TARGET_ORIGIN}';
  const SIBLING_PREFIXES = ['/freight-flow/', '/world-bicycle-day/', '/Betting-Against-Beta/'];
  const path = window.location.pathname || '/';
  const normalized = path.endsWith('/') ? path : path + '/';
  if (SIBLING_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
    return;
  }
  const destination = TARGET_ORIGIN + path + window.location.search + window.location.hash;
  window.location.replace(destination);
})();
`;

function main() {
  if (!existsSync(DIST_DIR)) {
    console.error(`Build output directory not found: ${DIST_DIR}. Run npm run build first.`);
    process.exit(1);
  }

  rmSync(OUT_DIR, { recursive: true, force: true });
  mkdirSync(OUT_DIR, { recursive: true });

  writeFileSync(join(OUT_DIR, '.nojekyll'), '', 'utf8');
  writeFileSync(
    join(OUT_DIR, 'robots.txt'),
    `User-agent: *\nAllow: /\n\nSitemap: ${TARGET_ORIGIN}/sitemap-index.xml\n`,
    'utf8',
  );
  writeFileSync(join(OUT_DIR, 'redirect.js'), REDIRECT_JS, 'utf8');
  writeFileSync(join(OUT_DIR, '404.html'), renderStubHtml('/', true), 'utf8');

  const routes = collectHtmlRoutes(DIST_DIR);
  for (const route of routes) {
    const outPath =
      route === '/'
        ? join(OUT_DIR, 'index.html')
        : join(OUT_DIR, route.replace(/^\/|\/$/g, ''), 'index.html');
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, renderStubHtml(route, false), 'utf8');
  }

  console.log(
    `Built GitHub Pages canonical redirect stub in dist-gh-pages/ (${routes.length} route stubs + 404.html, cname: null).`,
  );
}

main();
