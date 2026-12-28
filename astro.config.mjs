import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { URL } from 'node:url';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

const LONG_WASM_PROBE_RE =
  /new WebAssembly\.Instance\(\s*new WebAssembly\.Module\(\s*new Uint8Array\(\[[^\]]+\]\)\s*\)\s*,\s*\{\s*\}\s*\)\.exports/g;

/**
 * Removes long@4.0.0's optional inline WebAssembly probe bundled in TF.js so
 * long uses its pure-JS fallback directly without triggering strict CSP
 * script-src wasm-eval violations.
 */
function stripLongWasmProbe() {
  return {
    name: 'strip-long-wasm-probe',
    transform(code, id) {
      if (!id.includes('@tensorflow/tfjs') && !id.includes('/long/')) {
        return null;
      }
      if (!code.includes('new WebAssembly.Instance')) {
        return null;
      }
      const next = code.replace(LONG_WASM_PROBE_RE, 'null');
      return next === code ? null : { code: next, map: null };
    },
  };
}

function gitLastMod(filePath) {
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cI', '--', filePath], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return out || undefined;
  } catch {
    return undefined;
  }
}

function frontmatterLastMod(filePath) {
  try {
    const raw = readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
    const match = raw.match(/^---\n([\s\S]*?)\n---/);
    if (!match) return undefined;
    const fm = match[1];
    const dateMatch =
      fm.match(/^updatedAt:\s*['"]?([^\s'"#]+)['"]?/m) ??
      fm.match(/^publishedAt:\s*['"]?([^\s'"#]+)['"]?/m);
    if (!dateMatch) return undefined;
    const value = dateMatch[1];
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value;
    return Number.isNaN(Date.parse(iso)) ? undefined : iso;
  } catch {
    return undefined;
  }
}

function latestIso(candidates) {
  let bestIso;
  let bestMs = -Infinity;
  for (const iso of candidates) {
    if (!iso) continue;
    const ms = Date.parse(iso);
    if (!Number.isNaN(ms) && ms > bestMs) {
      bestMs = ms;
      bestIso = iso;
    }
  }
  return bestIso;
}

function isShallowGitRepo() {
  try {
    const out = execFileSync('git', ['rev-parse', '--is-shallow-repository'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return out === 'true';
  } catch {
    return false;
  }
}

function buildRouteLastModMap() {
  const map = new Map();
  const shallow = isShallowGitRepo();

  const staticRouteSources = {
    '/': [
      'src/pages/index.astro',
      'src/data/home.ts',
      'public/data/civic-heartbeat/issue-01-ttc.json',
    ],
    '/about/': ['src/pages/about.astro'],
    '/atlas/': ['src/pages/atlas.astro', 'public/data/toronto-civic-data.json'],
    '/wards/': ['src/pages/wards.astro', 'public/data/toronto-civic-data.json'],
    '/towers/': ['src/pages/towers.astro', 'public/data/toronto-civic-data.json'],
    '/episodes/': ['src/pages/episodes/index.astro', 'src/data/ep04.ts'],
    '/episodes/ep04-1987-zombie-permits/': [
      'src/pages/episodes/ep04-1987-zombie-permits.astro',
      'src/data/ep04.ts',
      'src/pages/data/ep04-building-permits.json.ts',
    ],
    '/projects/': ['src/pages/projects/index.astro', 'src/data/home.ts'],
    '/writing/': ['src/pages/writing/index.astro', 'src/data/home.ts'],
    '/resume/': ['src/pages/resume.astro', 'src/data/resume.ts'],
    '/methodology/': ['src/pages/methodology.astro'],
    '/corrections/': ['src/pages/corrections.astro'],
    '/editorial-standards/': ['src/pages/editorial-standards.astro'],
    '/privacy/': ['src/pages/privacy.astro'],
    '/terms/': ['src/pages/terms.astro'],
  };

  for (const [route, files] of Object.entries(staticRouteSources)) {
    const lastmod = latestIso(files.map((filePath) => gitLastMod(filePath)));
    if (lastmod) {
      map.set(route, lastmod);
    }
  }

  const contentCollections = [
    { dir: 'src/content/projects', prefix: '/projects/' },
    { dir: 'src/content/writing', prefix: '/writing/' },
  ];

  for (const { dir, prefix } of contentCollections) {
    if (!existsSync(dir)) continue;
    for (const entry of readdirSync(dir).sort()) {
      if (!/\.(mdx|md)$/i.test(entry)) continue;
      const id = entry.replace(/\.(mdx|md)$/i, '');
      const filePath = `${dir}/${entry}`;
      const fmIso = frontmatterLastMod(filePath);
      const gitIso = gitLastMod(filePath);
      const extraIso =
        id === 'civic-heartbeat-ttc'
          ? gitLastMod('public/data/civic-heartbeat/issue-01-ttc.json')
          : undefined;
      const lastmod = shallow
        ? (fmIso ?? latestIso([gitIso, extraIso]))
        : latestIso([gitIso, fmIso, extraIso]);
      if (lastmod) {
        map.set(`${prefix}${id}/`, lastmod);
      }
    }
  }

  return map;
}

const ROUTE_LASTMOD = buildRouteLastModMap();

export default defineConfig({
  output: 'static',
  site: 'https://tothedata.org',
  build: {
    inlineStylesheets: 'never',
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "form-action 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
      ],
    },
  },
  markdown: {
    syntaxHighlight: 'prism',
  },
  integrations: [
    mdx(),
    sitemap({
      filter: (page) =>
        !page.endsWith('/design-system/') &&
        !page.endsWith('/privacy/') &&
        !page.endsWith('/terms/'),
      serialize(item) {
        let pathname;
        try {
          pathname = new URL(item.url).pathname;
        } catch {
          pathname = item.url;
        }
        const normalized = pathname.endsWith('/') ? pathname : `${pathname}/`;
        const lastmod = ROUTE_LASTMOD.get(normalized);
        return lastmod ? { ...item, lastmod } : item;
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss(), stripLongWasmProbe()],
    build: {
      // Prevent Vite from inlining tiny font subsets as data: URIs under strict font-src 'self'.
      assetsInlineLimit: 0,
    },
  },
});
