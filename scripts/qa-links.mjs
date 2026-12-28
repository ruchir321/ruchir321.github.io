import { Buffer } from 'node:buffer';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, posix, resolve, sep } from 'node:path';

const DIST_DIR = resolve(process.cwd(), 'dist');
const SITE_ORIGIN = 'https://tothedata.org';

// Sibling GitHub Pages project sites hosted under ruchir321.github.io from separate repositories.
const SIBLING_GH_PAGES_PREFIXES = [
  '/world-bicycle-day/',
  '/freight-flow/',
  '/Betting-Against-Beta/',
];

const REQUIRED_FILES = [
  '_headers',
  '_redirects',
  'llms.txt',
  'llms-full.txt',
  'resume.md',
  'rss.xml',
  'sitemap-index.xml',
  'sitemap-0.xml',
  'site.webmanifest',
  'favicon.ico',
  'favicon-48x48.png',
  'favicon-96x96.png',
  'favicon-192x192.png',
  'apple-touch-icon.png',
  'scripts/theme-init.js',
  'og/default.png',
  'og/atlas.png',
  'og/ep04.png',
  'pagefind/pagefind.js',
  'assets/brand/ruchir-attri-toronto-portrait.jpeg',
  'assets/pdf/Resume_Ruchir_Attri.pdf',
  'data/toronto-civic-data.json',
  'data/toronto-wards-map.json',
  'data/ep04-building-permits.json',
  'downloads/2026-Toronto-25-Ward-Data-Receipt.pdf',
];

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function collectHtmlFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      collectHtmlFiles(fullPath, out);
    } else if (stat.isFile() && extname(entry).toLowerCase() === '.html') {
      out.push(fullPath);
    }
  }
  return out;
}

function resolveDistTarget(urlPath) {
  const cleaned = urlPath.split('#')[0].split('?')[0];
  if (!cleaned) {
    return true;
  }

  let normalized;
  try {
    normalized = decodeURIComponent(cleaned);
  } catch {
    normalized = cleaned;
  }

  const rel = normalized.replace(/^\/+/, '');
  const candidate = resolve(DIST_DIR, rel);

  if (candidate !== DIST_DIR && !candidate.startsWith(`${DIST_DIR}${sep}`)) {
    return false;
  }

  if (normalized.endsWith('/')) {
    return existsSync(join(candidate, 'index.html'));
  }

  if (existsSync(candidate) && statSync(candidate).isFile()) {
    return true;
  }

  if (existsSync(join(candidate, 'index.html'))) {
    return true;
  }

  if (existsSync(`${candidate}.html`)) {
    return true;
  }

  return false;
}

function normalizeInternalTarget(rawUrl, htmlRelPath) {
  const trimmed = rawUrl.trim();
  if (
    !trimmed ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('javascript:')
  ) {
    return null;
  }

  if (trimmed.startsWith(`${SITE_ORIGIN}/`) || trimmed === SITE_ORIGIN) {
    const targetPath = trimmed.slice(SITE_ORIGIN.length) || '/';
    if (
      SIBLING_GH_PAGES_PREFIXES.some(
        (prefix) => targetPath === prefix || targetPath.startsWith(prefix),
      )
    ) {
      return null;
    }
    return targetPath;
  }

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('//')) {
    return null;
  }

  if (trimmed.startsWith('/')) {
    return trimmed;
  }

  const baseDir = posix.dirname(`/${htmlRelPath.replace(/\\/g, '/')}`);
  return posix.resolve(baseDir, trimmed);
}

function extractHtmlLinks(html) {
  const stripped = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, '');

  const links = [];
  const attrRegex = /\b(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  let match = attrRegex.exec(stripped);
  while (match !== null) {
    links.push(match[1] ?? match[2] ?? '');
    match = attrRegex.exec(stripped);
  }
  return links;
}

function resolveDistFilePath(urlPath) {
  const cleaned = urlPath.split('#')[0].split('?')[0];
  if (!cleaned) {
    return null;
  }

  let normalized;
  try {
    normalized = decodeURIComponent(cleaned);
  } catch {
    normalized = cleaned;
  }

  const rel = normalized.replace(/^\/+/, '');
  const candidate = resolve(DIST_DIR, rel);
  if (candidate !== DIST_DIR && !candidate.startsWith(`${DIST_DIR}${sep}`)) {
    return null;
  }

  if (existsSync(candidate) && statSync(candidate).isFile()) {
    return candidate;
  }
  return null;
}

function isValidPngFile(filePath) {
  const stat = statSync(filePath);
  if (stat.size < PNG_MAGIC.length) {
    return false;
  }
  const head = readFileSync(filePath).subarray(0, PNG_MAGIC.length);
  return head.equals(PNG_MAGIC);
}

function extractMetaUrlEntries(html) {
  const entries = [];
  const metaRegex = /<meta\b[^>]*>/gi;
  let match = metaRegex.exec(html);
  while (match !== null) {
    const tag = match[0];
    const keyMatch = tag.match(/\b(?:property|name)\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const contentMatch = tag.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (keyMatch && contentMatch) {
      const key = (keyMatch[1] ?? keyMatch[2] ?? '').toLowerCase();
      const content = (contentMatch[1] ?? contentMatch[2] ?? '').trim();
      if (key === 'og:image' || key === 'twitter:image' || key === 'og:url') {
        entries.push({ key, content });
      }
    }
    match = metaRegex.exec(html);
  }
  return entries;
}

function extractXmlTagValues(xml, tagName) {
  const values = [];
  const regex = new RegExp(`<${tagName}>([^<]+)</${tagName}>`, 'gi');
  let match = regex.exec(xml);
  while (match !== null) {
    values.push(match[1].trim());
    match = regex.exec(xml);
  }
  return values;
}

function extractLlmsUrls(llmsContent) {
  const urls = [];
  const urlRegex = /https:\/\/tothedata\.org[^\s)"'<>]*/g;
  let match = urlRegex.exec(llmsContent);
  while (match !== null) {
    const cleaned = match[0].replace(/[.,;:]+$/, '');
    urls.push(cleaned);
    match = urlRegex.exec(llmsContent);
  }
  return urls;
}

function main() {
  if (!existsSync(DIST_DIR)) {
    console.error(`Build output directory not found: ${DIST_DIR}`);
    process.exit(1);
  }

  const errors = [];

  for (const relPath of REQUIRED_FILES) {
    const fullPath = join(DIST_DIR, relPath);
    if (!existsSync(fullPath)) {
      errors.push(`Missing required build artifact: dist/${relPath}`);
    } else if (statSync(fullPath).size === 0) {
      errors.push(`Required build artifact is empty: dist/${relPath}`);
    }
  }

  const htmlFiles = collectHtmlFiles(DIST_DIR);
  let checkedHtmlLinks = 0;
  let checkedMetaUrls = 0;

  for (const filePath of htmlFiles) {
    const relPath = filePath.slice(DIST_DIR.length + 1);
    const html = readFileSync(filePath, 'utf8');
    const links = extractHtmlLinks(html);

    for (const rawLink of links) {
      const targetPath = normalizeInternalTarget(rawLink, relPath);
      if (!targetPath) {
        continue;
      }
      checkedHtmlLinks += 1;
      if (!resolveDistTarget(targetPath)) {
        errors.push(`${relPath}: broken internal link "${rawLink}" (resolved "${targetPath}")`);
      }
    }

    const metaEntries = extractMetaUrlEntries(html);
    for (const { key, content } of metaEntries) {
      checkedMetaUrls += 1;
      if (!content.startsWith(`${SITE_ORIGIN}/`) && content !== SITE_ORIGIN) {
        errors.push(`${relPath}: ${key} must be an absolute ${SITE_ORIGIN} URL (got "${content}")`);
        continue;
      }
      const targetPath = content.slice(SITE_ORIGIN.length) || '/';
      if (key === 'og:url') {
        if (!resolveDistTarget(targetPath)) {
          errors.push(`${relPath}: ${key} target does not exist in dist/ -> ${content}`);
        }
      } else {
        const assetFile = resolveDistFilePath(targetPath);
        if (!assetFile) {
          errors.push(`${relPath}: ${key} asset missing in dist/ -> ${content}`);
        } else if (extname(assetFile).toLowerCase() === '.png' && !isValidPngFile(assetFile)) {
          errors.push(`${relPath}: ${key} is not a valid PNG file -> ${content}`);
        }
      }
    }
  }

  const rssPath = join(DIST_DIR, 'rss.xml');
  let checkedRssLinks = 0;
  if (existsSync(rssPath)) {
    const rssXml = readFileSync(rssPath, 'utf8');
    const rssLinks = extractXmlTagValues(rssXml, 'link').filter(
      (value) => value.startsWith(`${SITE_ORIGIN}/`) || value === SITE_ORIGIN,
    );
    if (rssLinks.length < 2) {
      errors.push(`rss.xml: expected channel and item links under ${SITE_ORIGIN}`);
    }
    for (const link of rssLinks) {
      const targetPath = link.slice(SITE_ORIGIN.length) || '/';
      checkedRssLinks += 1;
      if (!resolveDistTarget(targetPath)) {
        errors.push(`rss.xml: link target missing in dist/ -> ${link}`);
      }
    }
  }

  const sitemapPath = join(DIST_DIR, 'sitemap-0.xml');
  let checkedSitemapUrls = 0;
  if (existsSync(sitemapPath)) {
    const sitemapXml = readFileSync(sitemapPath, 'utf8');
    const locs = extractXmlTagValues(sitemapXml, 'loc');
    if (locs.length === 0) {
      errors.push('sitemap-0.xml: contains zero <loc> entries');
    }
    for (const loc of locs) {
      if (loc.includes('/design-system/') || loc.endsWith('/privacy/') || loc.endsWith('/terms/')) {
        errors.push(`sitemap-0.xml: excluded route must not appear in sitemap -> ${loc}`);
      }
      if (!loc.startsWith(`${SITE_ORIGIN}/`) && loc !== SITE_ORIGIN) {
        errors.push(`sitemap-0.xml: unexpected origin -> ${loc}`);
        continue;
      }
      const targetPath = loc.slice(SITE_ORIGIN.length) || '/';
      checkedSitemapUrls += 1;
      if (!resolveDistTarget(targetPath)) {
        errors.push(`sitemap-0.xml: <loc> target missing in dist/ -> ${loc}`);
      }
    }
  }

  const llmsPath = join(DIST_DIR, 'llms.txt');
  let checkedLlmsUrls = 0;
  if (existsSync(llmsPath)) {
    const llmsContent = readFileSync(llmsPath, 'utf8');
    const urls = extractLlmsUrls(llmsContent);
    if (urls.length === 0) {
      errors.push('llms.txt: contains zero https://tothedata.org URLs');
    }
    for (const url of urls) {
      const targetPath = url.slice(SITE_ORIGIN.length) || '/';
      checkedLlmsUrls += 1;
      if (!resolveDistTarget(targetPath)) {
        errors.push(`llms.txt: URL does not map to a file in dist/ -> ${url}`);
      }
    }
  }

  if (errors.length > 0) {
    console.error(`Link QA failed (${errors.length} issue(s)):`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `Link QA passed: verified ${checkedHtmlLinks} internal HTML link(s), ${checkedMetaUrls} OG/Twitter meta URL(s) across ${htmlFiles.length} HTML file(s), ${checkedLlmsUrls} llms.txt URL(s), ${checkedRssLinks} RSS link(s), and ${checkedSitemapUrls} sitemap URL(s).`,
  );
}

main();
