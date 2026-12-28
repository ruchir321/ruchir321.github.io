import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, extname, join, relative, resolve } from 'node:path';
import { inflateRawSync, inflateSync } from 'node:zlib';

const DIST_DIR = resolve(process.cwd(), 'dist');
const WORKER_OUTPUT_DIRS = [
  resolve(process.cwd(), 'workers/beacon/.cloudflare/output/v1'),
  resolve(process.cwd(), 'workers/redirect/.cloudflare/output/v1'),
];
const LOCAL_DENYLIST_PATH = resolve(process.cwd(), '.pii-denylist.local.json');

const ALLOWED_PUBLIC_PDFS = new Set([
  'assets/pdf/Resume_Ruchir_Attri.pdf',
  'downloads/2026-Toronto-25-Ward-Data-Receipt.pdf',
]);

const SKIP_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.avif',
  '.gif',
  '.ico',
  '.mp4',
  '.webm',
  '.glb',
  '.ktx2',
  '.exr',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.eot',
  '.wasm',
  '.bin',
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

function hexToUtf16String(hex) {
  const clean = hex.replace(/\s+/g, '');
  if (!clean) return '';
  if (clean.length % 4 === 0) {
    let out = '';
    for (let i = 0; i < clean.length; i += 4) {
      const codeUnit = Number.parseInt(clean.slice(i, i + 4), 16);
      if (Number.isFinite(codeUnit)) {
        out += String.fromCharCode(codeUnit);
      }
    }
    return out;
  }
  let out = '';
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const byte = Number.parseInt(clean.slice(i, i + 2), 16);
    if (Number.isFinite(byte)) {
      out += String.fromCharCode(byte);
    }
  }
  return out;
}

function parseCMap(text) {
  const map = new Map();

  const bfcharBlocks = text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g);
  for (const block of bfcharBlocks) {
    const pairs = block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g);
    for (const pair of pairs) {
      const src = pair[1].toUpperCase();
      const dst = hexToUtf16String(pair[2]);
      if (dst) {
        map.set(src, dst);
      }
    }
  }

  const bfrangeBlocks = text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g);
  for (const block of bfrangeBlocks) {
    const lines = block[1].split(/\r?\n/);
    for (const line of lines) {
      const rangeSimple = line.match(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/);
      if (rangeSimple) {
        const width = rangeSimple[1].length;
        const start = Number.parseInt(rangeSimple[1], 16);
        const end = Number.parseInt(rangeSimple[2], 16);
        const dstBase = Number.parseInt(rangeSimple[3], 16);
        if (Number.isFinite(start) && Number.isFinite(end) && end - start <= 1024) {
          for (let code = start; code <= end; code += 1) {
            const key = code.toString(16).toUpperCase().padStart(width, '0');
            const dstHex = (dstBase + (code - start))
              .toString(16)
              .toUpperCase()
              .padStart(rangeSimple[3].length, '0');
            map.set(key, hexToUtf16String(dstHex));
          }
        }
        continue;
      }

      const rangeArray = line.match(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*\[([^\]]+)\]/);
      if (rangeArray) {
        const width = rangeArray[1].length;
        const start = Number.parseInt(rangeArray[1], 16);
        const entries = [...rangeArray[3].matchAll(/<([0-9A-Fa-f]+)>/g)];
        for (let idx = 0; idx < entries.length; idx += 1) {
          const key = (start + idx).toString(16).toUpperCase().padStart(width, '0');
          map.set(key, hexToUtf16String(entries[idx][1]));
        }
      }
    }
  }

  return map;
}

function unescapePdfLiteral(raw) {
  return raw
    .replace(/\\([nrtbf()\\])/g, (_, ch) => {
      switch (ch) {
        case 'n':
          return '\n';
        case 'r':
          return '\r';
        case 't':
          return '\t';
        case 'b':
          return '\b';
        case 'f':
          return '\f';
        default:
          return ch;
      }
    })
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(Number.parseInt(oct, 8)));
}

function decodeHexToken(hex, cmap) {
  const clean = hex.replace(/\s+/g, '').toUpperCase();
  if (!clean) return '';
  if (cmap && cmap.size > 0) {
    const sampleKey = cmap.keys().next().value;
    const step = sampleKey ? sampleKey.length : 4;
    if (clean.length % step === 0) {
      let decoded = '';
      let hits = 0;
      for (let i = 0; i < clean.length; i += step) {
        const chunk = clean.slice(i, i + step);
        const mapped = cmap.get(chunk);
        if (mapped !== undefined) {
          decoded += mapped;
          hits += 1;
        }
      }
      if (hits > 0) {
        return decoded;
      }
    }
  }
  return hexToUtf16String(clean);
}

function extractPdfText(pdfBuffer) {
  const rawLatin1 = pdfBuffer.toString('latin1');
  const objects = new Map();
  const objRegex = /(\d+)\s+\d+\s+obj\b([\s\S]*?)endobj/g;

  for (const match of rawLatin1.matchAll(objRegex)) {
    const objId = Number.parseInt(match[1], 10);
    const body = match[2];
    const startOffset = (match.index ?? 0) + match[0].indexOf(body);
    objects.set(objId, { body, startOffset });
  }

  const decompressedStreams = new Map();
  const cmapsByObjId = new Map();
  const mergedCMap = new Map();

  for (const [objId, obj] of objects.entries()) {
    const streamPos = obj.body.indexOf('stream');
    const endStreamPos = obj.body.lastIndexOf('endstream');
    if (streamPos === -1 || endStreamPos === -1 || endStreamPos <= streamPos) {
      continue;
    }

    let dataStart = streamPos + 6;
    if (obj.body[dataStart] === '\r' && obj.body[dataStart + 1] === '\n') {
      dataStart += 2;
    } else if (obj.body[dataStart] === '\n' || obj.body[dataStart] === '\r') {
      dataStart += 1;
    }

    const sliceStart = obj.startOffset + dataStart;
    const sliceEnd = obj.startOffset + endStreamPos;
    const streamBytes = pdfBuffer.subarray(sliceStart, sliceEnd);

    let decodedBuf = streamBytes;
    if (/\/FlateDecode\b/.test(obj.body.slice(0, streamPos))) {
      try {
        decodedBuf = inflateSync(streamBytes);
      } catch {
        try {
          decodedBuf = inflateRawSync(streamBytes);
        } catch {
          decodedBuf = streamBytes;
        }
      }
    }

    const text = decodedBuf.toString('latin1');
    decompressedStreams.set(objId, text);

    if (
      text.includes('begincmap') ||
      text.includes('beginbfchar') ||
      text.includes('beginbfrange')
    ) {
      const cmap = parseCMap(text);
      cmapsByObjId.set(objId, cmap);
      for (const [k, v] of cmap.entries()) {
        if (!mergedCMap.has(k)) {
          mergedCMap.set(k, v);
        }
      }
    }
  }

  // Map font resource names (e.g., /F1 -> Font obj -> /ToUnicode obj)
  const fontObjToCMap = new Map();
  for (const [objId, obj] of objects.entries()) {
    const toUnicodeMatch = obj.body.match(/\/ToUnicode\s+(\d+)\s+\d+\s+R/);
    if (toUnicodeMatch) {
      const cmapObjId = Number.parseInt(toUnicodeMatch[1], 10);
      const cmap = cmapsByObjId.get(cmapObjId);
      if (cmap) {
        fontObjToCMap.set(objId, cmap);
      }
    }
  }

  const fontNameToCMap = new Map();
  for (const obj of objects.values()) {
    for (const refMatch of obj.body.matchAll(/\/(F\d+)\s+(\d+)\s+\d+\s+R/g)) {
      const fontName = refMatch[1];
      const fontObjId = Number.parseInt(refMatch[2], 10);
      const cmap = fontObjToCMap.get(fontObjId);
      if (cmap) {
        fontNameToCMap.set(fontName, cmap);
      }
    }
  }

  const extractedParts = [];

  // Extract URIs and Info/metadata literal strings outside streams
  for (const uriMatch of rawLatin1.matchAll(/\/URI\s*\(([^)]+)\)/g)) {
    extractedParts.push(unescapePdfLiteral(uriMatch[1]));
  }

  // Parse text operations from content streams, grouping glyphs inside each BT...ET block.
  for (const streamText of decompressedStreams.values()) {
    if (streamText.includes('begincmap')) {
      continue;
    }
    if (!streamText.includes('BT') && !streamText.includes('Tj') && !streamText.includes('TJ')) {
      continue;
    }

    let activeCMap = mergedCMap;
    const btBlocks = [...streamText.matchAll(/BT\b([\s\S]*?)\bET\b/g)];
    const blocks = btBlocks.length > 0 ? btBlocks.map((m) => m[1]) : [streamText];

    const tokenRegex =
      /\/(F\d+)\s+[\d.]+\s+Tf|\[((?:[^\]\\]|\\.)*)\]\s*TJ|\(((?:[^)\\]|\\.)*)\)\s*Tj|<([0-9A-Fa-f\s]+)>\s*Tj/g;

    for (const block of blocks) {
      let blockText = '';
      for (const token of block.matchAll(tokenRegex)) {
        if (token[1]) {
          activeCMap = fontNameToCMap.get(token[1]) ?? mergedCMap;
        } else if (token[2] !== undefined) {
          for (const item of token[2].matchAll(
            /\(((?:[^)\\]|\\.)*)\)|<([0-9A-Fa-f\s]+)>|(-?\d+(?:\.\d+)?)/g,
          )) {
            if (item[1] !== undefined) {
              blockText += unescapePdfLiteral(item[1]);
            } else if (item[2] !== undefined) {
              blockText += decodeHexToken(item[2], activeCMap);
            } else if (item[3] !== undefined && Number.parseFloat(item[3]) < -120) {
              blockText += ' ';
            }
          }
        } else if (token[3] !== undefined) {
          blockText += unescapePdfLiteral(token[3]);
        } else if (token[4] !== undefined) {
          blockText += decodeHexToken(token[4], activeCMap);
        }
      }
      if (blockText.trim()) {
        extractedParts.push(blockText);
      }
    }
  }

  // Fallback ASCII scan of raw uncompressed text outside binary blobs
  const asciiRuns = rawLatin1.match(/[A-Za-z0-9@._/:+-]{6,}/g) ?? [];

  return {
    decodedText: extractedParts.join('\n'),
    fallbackText: asciiRuns.join(' '),
  };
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

function hasNonEmptyAccountId(value) {
  if (!value || typeof value !== 'object') {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasNonEmptyAccountId(item));
  }
  for (const [key, entry] of Object.entries(value)) {
    if (key === 'accountId' || key === 'account_id') {
      if (typeof entry === 'string' && entry.trim().length > 0) {
        return true;
      }
      if (typeof entry === 'number' && Number.isFinite(entry)) {
        return true;
      }
    }
    if (entry && typeof entry === 'object' && hasNonEmptyAccountId(entry)) {
      return true;
    }
  }
  return false;
}

function scanWorkerOutputDirs(rules, findings) {
  let scannedCount = 0;

  for (const workerOutDir of WORKER_OUTPUT_DIRS) {
    if (!existsSync(workerOutDir)) {
      continue;
    }
    const { textFiles } = collectFiles(workerOutDir);
    for (const filePath of textFiles) {
      const ext = extname(filePath).toLowerCase();
      if (ext !== '.js' && ext !== '.json') {
        continue;
      }
      scannedCount += 1;
      const relPath = relative(process.cwd(), filePath).replace(/\\/g, '/');
      const rawContent = readFileSync(filePath, 'utf8');
      const normalized = normalizeText(rawContent);
      const isContentFile = CONTENT_EXTENSIONS.has(ext);

      for (const rule of rules) {
        if (rule.scope === 'content' && !isContentFile) {
          continue;
        }
        if (rule.pattern.test(normalized)) {
          findings.push({ file: relPath, rule: rule.label });
        }
      }

      if (basename(filePath) === 'config.json' || ext === '.json') {
        try {
          const parsed = JSON.parse(rawContent);
          if (hasNonEmptyAccountId(parsed)) {
            findings.push({
              file: relPath,
              rule: 'prebuilt-worker-config-accountId (accountId must not be embedded in prebuilt artifacts)',
            });
          }
        } catch {
          findings.push({
            file: relPath,
            rule: 'invalid-json-in-worker-output',
          });
        }
      }
    }
  }

  return scannedCount;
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

  for (const pdfPath of pdfFiles) {
    const relPath = relative(DIST_DIR, pdfPath).replace(/\\/g, '/');
    const isAllowlisted = ALLOWED_PUBLIC_PDFS.has(relPath);
    if (!isAllowlisted && process.env.ALLOW_PUBLIC_PDFS !== '1') {
      findings.push({
        file: relPath,
        rule: 'unvetted-pdf-in-dist (allowlist path or set ALLOW_PUBLIC_PDFS=1 only after verifying PDF redaction)',
      });
      continue;
    }

    const pdfBuffer = readFileSync(pdfPath);
    const { decodedText, fallbackText } = extractPdfText(pdfBuffer);
    const normalizedDecoded = normalizeText(decodedText);
    if (normalizedDecoded.trim().length < 40) {
      findings.push({
        file: relPath,
        rule: 'pdf-text-extraction-empty (refusing to pass unscanned PDF)',
      });
      continue;
    }

    const extracted = `${normalizedDecoded}\n${normalizeText(fallbackText)}`;
    for (const rule of rules) {
      if (rule.pattern.test(extracted)) {
        findings.push({ file: relPath, rule: `pdf:${rule.label}` });
      }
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
        findings.push({
          file: relative(DIST_DIR, filePath).replace(/\\/g, '/'),
          rule: rule.label,
        });
      }
    }
  }

  const workerFilesScanned = scanWorkerOutputDirs(rules, findings);

  if (findings.length > 0) {
    console.error(`PII and secret scan failed (${findings.length} match(es)):`);
    for (const finding of findings) {
      console.error(`  - ${finding.file}: matched ${finding.rule}`);
    }
    process.exit(1);
  }

  const workerSummary =
    workerFilesScanned > 0 ? ` and ${workerFilesScanned} prebuilt worker file(s)` : '';
  console.log(
    `PII and secret scan passed across ${textFiles.length} text file(s), ${pdfFiles.length} scanned PDF file(s)${workerSummary}.`,
  );
}

main();
