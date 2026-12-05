import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, posix, resolve } from 'node:path';

const DIST_DIR = resolve(process.cwd(), 'dist');
const SITE_ORIGIN = 'https://ruchir321.github.io';

// Sibling GitHub Pages project sites hosted under the same origin from separate repositories.
const SIBLING_GH_PAGES_PREFIXES = ['/world-bicycle-day/', '/freight-flow/'];

const REQUIRED_FILES = [
  'llms.txt',
  'llms-full.txt',
  'resume.md',
  'reading.md',
  'pagefind/pagefind.js',
  'assets/pdf/Resume_Ruchir_Attri.pdf',
];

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

  if (!candidate.startsWith(DIST_DIR)) {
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

function extractLlmsUrls(llmsContent) {
  const urls = [];
  const urlRegex = /https:\/\/ruchir321\.github\.io[^\s)"'<>]*/g;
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
  }

  const llmsPath = join(DIST_DIR, 'llms.txt');
  let checkedLlmsUrls = 0;
  if (existsSync(llmsPath)) {
    const llmsContent = readFileSync(llmsPath, 'utf8');
    const urls = extractLlmsUrls(llmsContent);
    if (urls.length === 0) {
      errors.push('llms.txt: contains zero https://ruchir321.github.io URLs');
    }
    for (const url of urls) {
      const targetPath = url.slice(SITE_ORIGIN.length) || '/';
      checkedLlmsUrls += 1;
      if (!resolveDistTarget(targetPath)) {
        errors.push(`llms.txt: URL does not map to a file in dist/ -> ${url}`);
      }
    }
  }

  // Also ensure every link target in dist/projects/*.md or writing/*.md directory exists when referenced
  if (errors.length > 0) {
    console.error(`Link QA failed (${errors.length} issue(s)):`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `Link QA passed: verified ${checkedHtmlLinks} internal HTML link(s) across ${htmlFiles.length} HTML file(s) and ${checkedLlmsUrls} URL(s) in llms.txt.`,
  );
}

main();
