/**
 * Pure TypeScript port of ckan_mcp_server/documents.py:
 * - Okapi BM25 ranking (k1 = 1.5, b = 0.75, epsilon = 0.25) with overlap fallback
 * - 5-gate SSRF & redirect guard evaluator modeling is_safe_url, PublicAddressResolver,
 *   _request_with_redirects, _document_kind, and character caps (30k page / 60k crawl).
 */

import type { CkanDocChunk } from '../../data/labs/ckan-snapshots';

export const BM25_DEFAULTS = {
  k1: 1.5,
  b: 0.75,
  epsilon: 0.25,
  maxSectionChars: 1200,
} as const;

export const SSRF_LIMITS = {
  maxRedirects: 5,
  maxDownloadBytes: 10 * 1024 * 1024,
  maxPageChars: 30_000,
  maxCrawlChars: 60_000,
  allowedTextTypes: ['text/html', 'application/xhtml+xml', 'text/plain', 'text/markdown'] as const,
} as const;

const TOKEN_RE = /[\p{L}\p{N}_]+/gu;

export function tokenize(text: string): string[] {
  return text.toLowerCase().match(TOKEN_RE) ?? [];
}

export interface TermBreakdown {
  term: string;
  tf: number;
  df: number;
  rawIdf: number;
  effectiveIdf: number;
  clamped: boolean;
  contribution: number;
}

export interface RankedDocChunk {
  chunk: CkanDocChunk;
  score: number;
  docLength: number;
  matchedTerms: string[];
  termBreakdowns: TermBreakdown[];
}

export interface Bm25Result {
  queryTokens: string[];
  uniqueQueryTokens: string[];
  corpusSize: number;
  avgDocLength: number;
  averageIdf: number;
  idfFloor: number;
  usedOverlapFallback: boolean;
  termIdfTable: Array<{
    term: string;
    df: number;
    rawIdf: number;
    effectiveIdf: number;
    clamped: boolean;
  }>;
  ranked: RankedDocChunk[];
}

export function rankDocChunksBm25(
  chunks: readonly CkanDocChunk[],
  query: string,
  options?: { k1?: number; b?: number; epsilon?: number; topK?: number },
): Bm25Result {
  const k1 = options?.k1 ?? BM25_DEFAULTS.k1;
  const b = options?.b ?? BM25_DEFAULTS.b;
  const epsilon = options?.epsilon ?? BM25_DEFAULTS.epsilon;
  const topK = options?.topK ?? 5;

  const queryTokens = tokenize(query);
  const uniqueQueryTokens = Array.from(new Set(queryTokens));

  if (topK <= 0 || queryTokens.length === 0 || chunks.length === 0) {
    return {
      queryTokens,
      uniqueQueryTokens,
      corpusSize: chunks.length,
      avgDocLength: 0,
      averageIdf: 0,
      idfFloor: 0,
      usedOverlapFallback: false,
      termIdfTable: [],
      ranked: [],
    };
  }

  const tokenizedDocs: Array<{ chunk: CkanDocChunk; tokens: string[] }> = [];
  for (const chunk of chunks) {
    const tokens = tokenize(`${chunk.heading} ${chunk.text}`);
    if (tokens.length > 0) {
      tokenizedDocs.push({ chunk, tokens });
    }
  }

  const nDocs = tokenizedDocs.length;
  if (nDocs === 0) {
    return {
      queryTokens,
      uniqueQueryTokens,
      corpusSize: 0,
      avgDocLength: 0,
      averageIdf: 0,
      idfFloor: 0,
      usedOverlapFallback: false,
      termIdfTable: [],
      ranked: [],
    };
  }

  const totalTokens = tokenizedDocs.reduce((acc, doc) => acc + doc.tokens.length, 0);
  const avgDocLength = totalTokens / nDocs;

  const freqs: Map<string, number>[] = [];
  const df = new Map<string, number>();

  for (const doc of tokenizedDocs) {
    const tf = new Map<string, number>();
    for (const tok of doc.tokens) {
      tf.set(tok, (tf.get(tok) ?? 0) + 1);
    }
    freqs.push(tf);
    for (const term of tf.keys()) {
      df.set(term, (df.get(term) ?? 0) + 1);
    }
  }

  const rawIdfMap = new Map<string, number>();
  let idfSum = 0;
  for (const [term, docFreq] of df.entries()) {
    const val = Math.log(nDocs - docFreq + 0.5) - Math.log(docFreq + 0.5);
    rawIdfMap.set(term, val);
    idfSum += val;
  }

  const averageIdf = df.size > 0 ? idfSum / df.size : 0;
  const idfFloor = epsilon * averageIdf;

  const effectiveIdfMap = new Map<string, number>();
  for (const [term, rawVal] of rawIdfMap.entries()) {
    effectiveIdfMap.set(term, rawVal < 0 ? idfFloor : rawVal);
  }

  const termIdfTable = uniqueQueryTokens.map((term) => {
    const docFreq = df.get(term) ?? 0;
    const rawIdf = rawIdfMap.get(term) ?? 0;
    const effectiveIdf = effectiveIdfMap.get(term) ?? 0;
    return {
      term,
      df: docFreq,
      rawIdf,
      effectiveIdf,
      clamped: docFreq > 0 && rawIdf < 0,
    };
  });

  // Compute Okapi BM25 scores per document (matching rank_bm25.BM25Okapi 0.2.2)
  const rawScores: number[] = [];
  const perDocBreakdowns: TermBreakdown[][] = [];

  for (let i = 0; i < tokenizedDocs.length; i += 1) {
    const docLen = tokenizedDocs[i].tokens.length;
    const tfMap = freqs[i];
    const norm = k1 * (1 - b + (b * docLen) / avgDocLength);

    let score = 0;
    for (const qTok of queryTokens) {
      const tf = tfMap.get(qTok) ?? 0;
      const idf = effectiveIdfMap.get(qTok) ?? 0;
      score += (idf * tf * (k1 + 1)) / (tf + norm);
    }
    rawScores.push(score);

    const breakdowns: TermBreakdown[] = uniqueQueryTokens.map((term) => {
      const tf = tfMap.get(term) ?? 0;
      const docFreq = df.get(term) ?? 0;
      const rawIdf = rawIdfMap.get(term) ?? 0;
      const effectiveIdf = effectiveIdfMap.get(term) ?? 0;
      const occurrencesInQuery = queryTokens.filter((t) => t === term).length;
      const contribution =
        tf > 0 ? ((effectiveIdf * tf * (k1 + 1)) / (tf + norm)) * occurrencesInQuery : 0;
      return {
        term,
        tf,
        df: docFreq,
        rawIdf,
        effectiveIdf,
        clamped: docFreq > 0 && rawIdf < 0,
        contribution,
      };
    });
    perDocBreakdowns.push(breakdowns);
  }

  const maxScore = rawScores.reduce((acc, s) => (s > acc ? s : acc), -Infinity);
  const usedOverlapFallback = rawScores.length === 0 || maxScore <= 0;

  const qSet = new Set(queryTokens);
  const scoredDocs: RankedDocChunk[] = tokenizedDocs.map((doc, idx) => {
    const tfMap = freqs[idx];
    const matchedTerms = uniqueQueryTokens.filter((t) => (tfMap.get(t) ?? 0) > 0);
    if (usedOverlapFallback) {
      const overlapCount = doc.tokens.reduce((acc, tok) => acc + (qSet.has(tok) ? 1 : 0), 0);
      const overlapBreakdowns: TermBreakdown[] = uniqueQueryTokens.map((term) => {
        const tf = tfMap.get(term) ?? 0;
        const docFreq = df.get(term) ?? 0;
        const rawIdf = rawIdfMap.get(term) ?? 0;
        const effectiveIdf = effectiveIdfMap.get(term) ?? 0;
        return {
          term,
          tf,
          df: docFreq,
          rawIdf,
          effectiveIdf,
          clamped: docFreq > 0 && rawIdf < 0,
          contribution: tf,
        };
      });
      return {
        chunk: doc.chunk,
        score: overlapCount,
        docLength: doc.tokens.length,
        matchedTerms,
        termBreakdowns: overlapBreakdowns,
      };
    }

    return {
      chunk: doc.chunk,
      score: rawScores[idx],
      docLength: doc.tokens.length,
      matchedTerms,
      termBreakdowns: perDocBreakdowns[idx],
    };
  });

  const ranked = scoredDocs
    .filter((entry) => entry.score > 0)
    .sort((a, bEntry) => bEntry.score - a.score)
    .slice(0, topK);

  return {
    queryTokens,
    uniqueQueryTokens,
    corpusSize: nDocs,
    avgDocLength,
    averageIdf,
    idfFloor,
    usedOverlapFallback,
    termIdfTable,
    ranked,
  };
}

// --- SSRF & Redirect Guard Evaluator ---

export type GateStatus = 'pass' | 'block' | 'skip';

export interface SsrfGateResult {
  id: 'scheme-creds' | 'dns-global' | 'redirect-recheck' | 'mime-filter' | 'char-cap';
  label: string;
  guardName: string;
  status: GateStatus;
  detail: string;
}

export interface SsrfEvaluation {
  inputDisplay: string;
  verdict: 'PASS' | 'BLOCK';
  summary: string;
  blockedGate?: SsrfGateResult['id'];
  gates: SsrfGateResult[];
}

export interface SsrfPreset {
  id: string;
  shortLabel: string;
  url: string;
  redirectTarget?: string;
  simulatedMime?: string;
  simulatedChars?: number;
  expectedVerdict: 'PASS' | 'BLOCK';
  tag: string;
}

export const SSRF_PRESETS: readonly SsrfPreset[] = [
  {
    id: 'toronto-public',
    shortLabel: 'toronto.ca HTML',
    url: 'https://www.toronto.ca/community-people/housing-shelter/rental-housing-tenant-information/rentsafeto-for-tenants/',
    simulatedMime: 'text/html; charset=utf-8',
    simulatedChars: 18420,
    expectedVerdict: 'PASS',
    tag: 'Public HTTPS',
  },
  {
    id: 'aws-imds',
    shortLabel: '169.254.169.254 IMDS',
    url: 'http://169.254.169.254/latest/meta-data/',
    expectedVerdict: 'BLOCK',
    tag: 'Link-local IP',
  },
  {
    id: 'loopback',
    shortLabel: '127.0.0.1:8000/mcp',
    url: 'http://127.0.0.1:8000/mcp',
    expectedVerdict: 'BLOCK',
    tag: 'Loopback',
  },
  {
    id: 'file-scheme',
    shortLabel: 'file:///etc/passwd',
    url: 'file:///etc/passwd',
    expectedVerdict: 'BLOCK',
    tag: 'Bad scheme',
  },
  {
    id: 'embedded-creds',
    shortLabel: 'user:pass@open.toronto.ca',
    url: 'https://user:pass@open.toronto.ca/api',
    expectedVerdict: 'BLOCK',
    tag: 'Credentials',
  },
  {
    id: 'redirect-rfc1918',
    shortLabel: '302 -> 10.0.0.5',
    url: 'https://open.toronto.ca/redirect',
    redirectTarget: 'http://10.0.0.5/internal',
    expectedVerdict: 'BLOCK',
    tag: 'Hop-2 RFC1918',
  },
] as const;

interface IpCheckResult {
  isGlobal: boolean;
  classification: string;
  resolvedExample: string;
}

function parseIpv4(host: string): number[] | null {
  const parts = host.split('.');
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    nums.push(n);
  }
  return nums;
}

function classifyHostAddress(rawHost: string): IpCheckResult {
  const host = rawHost.toLowerCase().replace(/^\[|\]$/g, '');

  if (host === 'localhost' || host.endsWith('.localhost')) {
    return {
      isGlobal: false,
      classification: 'loopback (127.0.0.1 / ::1; not ip.is_global)',
      resolvedExample: '127.0.0.1',
    };
  }

  if (host.endsWith('.local') || host.endsWith('.internal')) {
    return {
      isGlobal: false,
      classification: 'non-public internal DNS suffix (not ip.is_global)',
      resolvedExample: '10.0.0.1',
    };
  }

  if (host === '::1' || host === '0:0:0:0:0:0:0:1') {
    return {
      isGlobal: false,
      classification: 'IPv6 loopback ::1 (not ip.is_global)',
      resolvedExample: '::1',
    };
  }

  if (host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) {
    return {
      isGlobal: false,
      classification: 'IPv6 link-local or unique-local range (not ip.is_global)',
      resolvedExample: host,
    };
  }

  const v4 = parseIpv4(host);
  if (v4) {
    const [a, b] = v4;
    if (a === 169 && b === 254) {
      return {
        isGlobal: false,
        classification: `link-local cloud metadata IP ${host} (169.254.0.0/16; not ip.is_global)`,
        resolvedExample: host,
      };
    }
    if (a === 127) {
      return {
        isGlobal: false,
        classification: `loopback address ${host} (127.0.0.0/8; not ip.is_global)`,
        resolvedExample: host,
      };
    }
    if (a === 10) {
      return {
        isGlobal: false,
        classification: `private RFC1918 address ${host} (10.0.0.0/8; not ip.is_global)`,
        resolvedExample: host,
      };
    }
    if (a === 172 && b >= 16 && b <= 31) {
      return {
        isGlobal: false,
        classification: `private RFC1918 address ${host} (172.16.0.0/12; not ip.is_global)`,
        resolvedExample: host,
      };
    }
    if (a === 192 && b === 168) {
      return {
        isGlobal: false,
        classification: `private RFC1918 address ${host} (192.168.0.0/16; not ip.is_global)`,
        resolvedExample: host,
      };
    }
    if (a === 100 && b >= 64 && b <= 127) {
      return {
        isGlobal: false,
        classification: `carrier-grade NAT address ${host} (100.64.0.0/10; not ip.is_global)`,
        resolvedExample: host,
      };
    }
    if (a === 0 || a >= 224) {
      return {
        isGlobal: false,
        classification: `reserved/multicast IP ${host} (ip.is_reserved or not ip.is_global)`,
        resolvedExample: host,
      };
    }
    return {
      isGlobal: true,
      classification: `globally routable IPv4 ${host} (ip.is_global == True)`,
      resolvedExample: host,
    };
  }

  return {
    isGlobal: true,
    classification: `public hostname "${host}" resolves to globally routable address (ip.is_global == True)`,
    resolvedExample: 'public IPv4/IPv6',
  };
}

function checkUrlSyntax(raw: string): { ok: true; parsed: URL } | { ok: false; reason: string } {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return { ok: false, reason: 'Malformed URI rejected by urlparse(url).' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      ok: false,
      reason: `Disallowed URI scheme "${parsed.protocol}" (only http: and https: pass is_safe_url).`,
    };
  }

  if (!parsed.hostname) {
    return { ok: false, reason: 'Missing hostname rejected by is_safe_url.' };
  }

  if (parsed.username !== '' || parsed.password !== '') {
    return {
      ok: false,
      reason:
        'Embedded credentials (username/password in authority) rejected by is_safe_url to prevent credential leaks and parser confusion.',
    };
  }

  if (parsed.port === '0') {
    return { ok: false, reason: 'Port 0 is rejected by is_safe_url.' };
  }

  return { ok: true, parsed };
}

function inferMimeFromUrl(
  url: URL,
  override?: string,
): { kind: 'html' | 'pdf' | null; mime: string } {
  if (override) {
    const media = override.split(';', 1)[0].trim().toLowerCase();
    if (media.includes('pdf')) return { kind: 'pdf', mime: override };
    if (
      SSRF_LIMITS.allowedTextTypes.includes(media as (typeof SSRF_LIMITS.allowedTextTypes)[number])
    ) {
      return { kind: 'html', mime: override };
    }
    return { kind: null, mime: override };
  }

  const lowerPath = url.pathname.toLowerCase();
  if (lowerPath.endsWith('.pdf')) {
    return { kind: 'pdf', mime: 'application/pdf' };
  }
  if (
    lowerPath.endsWith('.png') ||
    lowerPath.endsWith('.jpg') ||
    lowerPath.endsWith('.zip') ||
    lowerPath.endsWith('.exe')
  ) {
    const ext = lowerPath.slice(lowerPath.lastIndexOf('.') + 1);
    return { kind: null, mime: `application/octet-stream (.${ext})` };
  }
  return { kind: 'html', mime: 'text/html; charset=utf-8' };
}

export function evaluateSsrfPipeline(
  rawInput: string,
  options?: { redirectTarget?: string; simulatedMime?: string; simulatedChars?: number },
): SsrfEvaluation {
  const trimmed = rawInput.trim();

  // Allow user to enter "urlA -> 302 -> urlB" directly as custom text
  let primaryUrl = trimmed;
  let redirectTarget = options?.redirectTarget;
  if (!redirectTarget && trimmed.includes('->')) {
    const parts = trimmed.split('->').map((s) => s.trim());
    primaryUrl = parts[0];
    redirectTarget = parts[parts.length - 1];
  }

  const inputDisplay = redirectTarget ? `${primaryUrl} -> 302 -> ${redirectTarget}` : primaryUrl;

  const syntax = checkUrlSyntax(primaryUrl);
  if (!syntax.ok) {
    return {
      inputDisplay,
      verdict: 'BLOCK',
      blockedGate: 'scheme-creds',
      summary: `BLOCKED at Gate 1 (is_safe_url): ${syntax.reason}`,
      gates: [
        {
          id: 'scheme-creds',
          label: '1. Scheme & Creds',
          guardName: 'is_safe_url()',
          status: 'block',
          detail: syntax.reason,
        },
        {
          id: 'dns-global',
          label: '2. DNS Global IP',
          guardName: 'PublicAddressResolver',
          status: 'skip',
          detail: 'Skipped after Gate 1 refusal.',
        },
        {
          id: 'redirect-recheck',
          label: '3. Redirect Re-Check',
          guardName: '_request_with_redirects()',
          status: 'skip',
          detail: 'Skipped after Gate 1 refusal.',
        },
        {
          id: 'mime-filter',
          label: '4. MIME Filter',
          guardName: '_document_kind()',
          status: 'skip',
          detail: 'Skipped after Gate 1 refusal.',
        },
        {
          id: 'char-cap',
          label: '5. Char Cap',
          guardName: '30k / 60k budget',
          status: 'skip',
          detail: 'Skipped after Gate 1 refusal.',
        },
      ],
    };
  }

  const hop1Ip = classifyHostAddress(syntax.parsed.hostname);
  if (!hop1Ip.isGlobal) {
    return {
      inputDisplay,
      verdict: 'BLOCK',
      blockedGate: 'dns-global',
      summary: `BLOCKED at Gate 2 (PublicAddressResolver): Refused ${hop1Ip.classification}.`,
      gates: [
        {
          id: 'scheme-creds',
          label: '1. Scheme & Creds',
          guardName: 'is_safe_url()',
          status: 'pass',
          detail: `Scheme ${syntax.parsed.protocol} allowed; zero embedded credentials.`,
        },
        {
          id: 'dns-global',
          label: '2. DNS Global IP',
          guardName: 'PublicAddressResolver',
          status: 'block',
          detail: `DocumentSecurityError: ${hop1Ip.classification}. Socket connection aborted before TCP handshake.`,
        },
        {
          id: 'redirect-recheck',
          label: '3. Redirect Re-Check',
          guardName: '_request_with_redirects()',
          status: 'skip',
          detail: 'Skipped after Gate 2 refusal.',
        },
        {
          id: 'mime-filter',
          label: '4. MIME Filter',
          guardName: '_document_kind()',
          status: 'skip',
          detail: 'Skipped after Gate 2 refusal.',
        },
        {
          id: 'char-cap',
          label: '5. Char Cap',
          guardName: '30k / 60k budget',
          status: 'skip',
          detail: 'Skipped after Gate 2 refusal.',
        },
      ],
    };
  }

  let finalUrl = syntax.parsed;
  let redirectDetail =
    'allow_redirects=False enforced; 200 OK received on Hop 1 (0 of 5 max redirects used).';

  if (redirectTarget) {
    const hop2Syntax = checkUrlSyntax(redirectTarget);
    if (!hop2Syntax.ok) {
      return {
        inputDisplay,
        verdict: 'BLOCK',
        blockedGate: 'redirect-recheck',
        summary: `BLOCKED at Gate 3 (Hop 2 redirect): ${hop2Syntax.reason}`,
        gates: [
          {
            id: 'scheme-creds',
            label: '1. Scheme & Creds',
            guardName: 'is_safe_url()',
            status: 'pass',
            detail: `Hop 1 scheme ${syntax.parsed.protocol} allowed; zero credentials.`,
          },
          {
            id: 'dns-global',
            label: '2. DNS Global IP',
            guardName: 'PublicAddressResolver',
            status: 'pass',
            detail: `Hop 1 ${hop1Ip.classification}.`,
          },
          {
            id: 'redirect-recheck',
            label: '3. Redirect Re-Check',
            guardName: '_request_with_redirects()',
            status: 'block',
            detail: `Hop 2 Location "${redirectTarget}" rejected: ${hop2Syntax.reason}`,
          },
          {
            id: 'mime-filter',
            label: '4. MIME Filter',
            guardName: '_document_kind()',
            status: 'skip',
            detail: 'Skipped after Gate 3 redirect refusal.',
          },
          {
            id: 'char-cap',
            label: '5. Char Cap',
            guardName: '30k / 60k budget',
            status: 'skip',
            detail: 'Skipped after Gate 3 redirect refusal.',
          },
        ],
      };
    }

    const hop2Ip = classifyHostAddress(hop2Syntax.parsed.hostname);
    if (!hop2Ip.isGlobal) {
      return {
        inputDisplay,
        verdict: 'BLOCK',
        blockedGate: 'redirect-recheck',
        summary: `BLOCKED at Gate 3 (Hop 2 manual redirect re-check): ${hop2Ip.classification}.`,
        gates: [
          {
            id: 'scheme-creds',
            label: '1. Scheme & Creds',
            guardName: 'is_safe_url()',
            status: 'pass',
            detail: `Hop 1 (${syntax.parsed.hostname}) passed syntax and scheme validation.`,
          },
          {
            id: 'dns-global',
            label: '2. DNS Global IP',
            guardName: 'PublicAddressResolver',
            status: 'pass',
            detail: `Hop 1 ${hop1Ip.classification}.`,
          },
          {
            id: 'redirect-recheck',
            label: '3. Redirect Re-Check',
            guardName: '_request_with_redirects()',
            status: 'block',
            detail: `302 Location -> ${redirectTarget}. Manual redirect loop (allow_redirects=False) re-ran is_safe_url + PublicAddressResolver and blocked ${hop2Ip.classification}.`,
          },
          {
            id: 'mime-filter',
            label: '4. MIME Filter',
            guardName: '_document_kind()',
            status: 'skip',
            detail: 'Skipped after Gate 3 redirect refusal.',
          },
          {
            id: 'char-cap',
            label: '5. Char Cap',
            guardName: '30k / 60k budget',
            status: 'skip',
            detail: 'Skipped after Gate 3 redirect refusal.',
          },
        ],
      };
    }

    finalUrl = hop2Syntax.parsed;
    redirectDetail = `Hop 2 (${finalUrl.hostname}) re-validated as public before follow (1 of 5 max redirects used).`;
  }

  const mimeCheck = inferMimeFromUrl(finalUrl, options?.simulatedMime);
  if (!mimeCheck.kind) {
    return {
      inputDisplay,
      verdict: 'BLOCK',
      blockedGate: 'mime-filter',
      summary: `BLOCKED at Gate 4 (_document_kind): Unsupported Content-Type ${mimeCheck.mime}.`,
      gates: [
        {
          id: 'scheme-creds',
          label: '1. Scheme & Creds',
          guardName: 'is_safe_url()',
          status: 'pass',
          detail: `Scheme ${syntax.parsed.protocol} allowed; zero embedded credentials.`,
        },
        {
          id: 'dns-global',
          label: '2. DNS Global IP',
          guardName: 'PublicAddressResolver',
          status: 'pass',
          detail: hop1Ip.classification,
        },
        {
          id: 'redirect-recheck',
          label: '3. Redirect Re-Check',
          guardName: '_request_with_redirects()',
          status: 'pass',
          detail: redirectDetail,
        },
        {
          id: 'mime-filter',
          label: '4. MIME Filter',
          guardName: '_document_kind()',
          status: 'block',
          detail: `DocumentTypeError: "${mimeCheck.mime}" is outside accepted HTML/text/PDF types.`,
        },
        {
          id: 'char-cap',
          label: '5. Char Cap',
          guardName: '30k / 60k budget',
          status: 'skip',
          detail: 'Skipped after Gate 4 MIME refusal.',
        },
      ],
    };
  }

  const chars = options?.simulatedChars ?? 12_400;
  return {
    inputDisplay,
    verdict: 'PASS',
    summary: `PASS across all 5 guards: fetched ${mimeCheck.kind.toUpperCase()} (${mimeCheck.mime}) within 30,000-char page cap and 60,000-char crawl cap.`,
    gates: [
      {
        id: 'scheme-creds',
        label: '1. Scheme & Creds',
        guardName: 'is_safe_url()',
        status: 'pass',
        detail: `Scheme ${syntax.parsed.protocol} allowed; hostname "${syntax.parsed.hostname}" has no embedded credentials.`,
      },
      {
        id: 'dns-global',
        label: '2. DNS Global IP',
        guardName: 'PublicAddressResolver',
        status: 'pass',
        detail: hop1Ip.classification,
      },
      {
        id: 'redirect-recheck',
        label: '3. Redirect Re-Check',
        guardName: '_request_with_redirects()',
        status: 'pass',
        detail: redirectDetail,
      },
      {
        id: 'mime-filter',
        label: '4. MIME Filter',
        guardName: '_document_kind()',
        status: 'pass',
        detail: `Accepted "${mimeCheck.mime}" -> parsed as ${mimeCheck.kind.toUpperCase()} (stream capped at 10 MiB).`,
      },
      {
        id: 'char-cap',
        label: '5. Char Cap',
        guardName: '30k / 60k budget',
        status: 'pass',
        detail: `Output ${chars.toLocaleString('en-US')} / 30,000 page chars (crawl budget 60,000 chars); chunked at 1,200 chars for BM25.`,
      },
    ],
  };
}
