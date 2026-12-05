import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const DIST_DIR = resolve(process.cwd(), 'dist');
const LOCAL_DENYLIST_PATH = resolve(process.cwd(), '.pii-denylist.local.json');

const SKIP_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.avif',
  '.gif',
  '.ico',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.eot',
  '.wasm',
  '.pf_fragment',
  '.pf_index',
  '.pf_meta',
]);

const CONTENT_EXTENSIONS = new Set(['.html', '.htm', '.md', '.txt', '.json', '.xml']);

// Generic structural detectors only. Never hardcode personal identifiers or private repo names
// inside a tracked file in a public repository. Supply personal denylist terms at runtime via
// the PII_DENYLIST_JSON env var (JSON string array) or a gitignored .pii-denylist.local.json.
const STRUCTURAL_RULES = [
  {
    label: 'north-american-phone-number',
    scope: 'content',
    pattern:
      /(?<![0-9A-Za-z_-])(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]\d{3}[-.\s]\d{4}(?![0-9A-Za-z_-])/,
  },
  {
    label: 'canadian-postal-code',
    scope: 'content',
    pattern:
      /(?<![#0-9A-Za-z_-])[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z][-\s]?\d[ABCEGHJ-NPRSTV-Z]\d(?![0-9A-Za-z_-])/,
  },
  {
    label: 'github-token',
    scope: 'all',
    pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
  },
  {
    label: 'google-api-key',
    scope: 'all',
    pattern: /\bAIza[0-9A-Za-z_-]{35}\b/,
  },
  {
    label: 'private-key-header',
    scope: 'all',
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  },
];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function loadRuntimeDenylist() {
  let rawTerms = [];
  if (process.env.PII_DENYLIST_JSON) {
    const parsed = JSON.parse(process.env.PII_DENYLIST_JSON);
    if (!Array.isArray(parsed)) {
      throw new Error('PII_DENYLIST_JSON must be a JSON array of strings');
    }
    rawTerms = rawTerms.concat(parsed);
  }
  if (existsSync(LOCAL_DENYLIST_PATH)) {
    const parsed = JSON.parse(readFileSync(LOCAL_DENYLIST_PATH, 'utf8'));
    if (!Array.isArray(parsed)) {
      throw new Error('.pii-denylist.local.json must be a JSON array of strings');
    }
    rawTerms = rawTerms.concat(parsed);
  }
  return rawTerms
    .filter((term) => typeof term === 'string' && term.trim().length > 0)
    .map((term, index) => ({
      label: `runtime-denylist-${index + 1}`,
      scope: 'all',
      pattern: new RegExp(escapeRegex(term.trim()), 'i'),
    }));
}

function normalizeText(content) {
  return content
    .replace(/&nbsp;|&#160;|&#xA0;|&#x20;/gi, ' ')
    .replace(/&ndash;|&mdash;|&#45;|&#x2D;/gi, '-')
    .replace(/&amp;/gi, '&');
}

function collectFiles(dir, out = { textFiles: [], pdfFiles: [] }) {
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      collectFiles(fullPath, out);
    } else if (stat.isFile()) {
      const ext = extname(entry).toLowerCase();
      if (ext === '.pdf') {
        out.pdfFiles.push(fullPath);
      } else if (!SKIP_EXTENSIONS.has(ext)) {
        out.textFiles.push(fullPath);
      }
    }
  }
  return out;
}

function main() {
  if (!existsSync(DIST_DIR)) {
    console.error(`Build output directory not found: ${DIST_DIR}`);
    process.exit(1);
  }

  const { textFiles, pdfFiles } = collectFiles(DIST_DIR);
  if (textFiles.length === 0) {
    console.error(`No scannable files found in ${DIST_DIR}`);
    process.exit(1);
  }

  const rules = [...STRUCTURAL_RULES, ...loadRuntimeDenylist()];
  const findings = [];

  if (pdfFiles.length > 0 && process.env.ALLOW_PUBLIC_PDFS !== '1') {
    for (const pdfPath of pdfFiles) {
      findings.push({
        file: pdfPath.slice(DIST_DIR.length + 1),
        rule: 'unvetted-pdf-in-dist (set ALLOW_PUBLIC_PDFS=1 only after verifying PDF redaction)',
      });
    }
  }

  for (const filePath of textFiles) {
    const ext = extname(filePath).toLowerCase();
    const isContentFile = CONTENT_EXTENSIONS.has(ext);
    const content = normalizeText(readFileSync(filePath, 'utf8'));
    for (const rule of rules) {
      if (rule.scope === 'content' && !isContentFile) {
        continue;
      }
      if (rule.pattern.test(content)) {
        findings.push({ file: filePath.slice(DIST_DIR.length + 1), rule: rule.label });
      }
    }
  }

  if (findings.length > 0) {
    console.error(`PII and secret scan failed (${findings.length} match(es)):`);
    for (const finding of findings) {
      console.error(`  - ${finding.file}: matched ${finding.rule}`);
    }
    process.exit(1);
  }

  console.log(
    `PII and secret scan passed across ${textFiles.length} text file(s) and ${pdfFiles.length} PDF file(s) in dist/.`,
  );
}

main();
