import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { EP04 } from '../src/data/ep04.ts';
import { RESUME } from '../src/data/resume.ts';
import { SITE } from '../src/data/site.ts';
import { compareProjectPeriodsDesc, formatProjectPeriod } from '../src/utils/period.ts';

const ROOT_DIR = process.cwd();
const DIST_DIR = resolve(ROOT_DIR, 'dist');
const PROJECTS_DIR = resolve(ROOT_DIR, 'src/content/projects');
const WRITING_DIR = resolve(ROOT_DIR, 'src/content/writing');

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
    return { data: {}, body: normalized.trim() };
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

  return { data, body: match[2].trim() };
}

function extractJsxAttr(attrs, name) {
  const pattern = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`);
  const match = attrs.match(pattern);
  return match ? (match[1] ?? match[2] ?? '') : '';
}

function cleanMdxChunk(text) {
  let out = text;

  // Strip JSX comments
  out = out.replace(/\{\/\*[\s\S]*?\*\/\}/g, '');

  // Strip top-level import/export statements
  out = out.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
  out = out.replace(/^\s*import\s+['"][^'"]+['"];?\s*$/gm, '');
  out = out.replace(/^\s*export\s+(?:default\s+|const\s+|let\s+|var\s+|function\s+).*$/gm, '');

  // Convert DiagramZoom blocks into readable Markdown summary
  out = out.replace(/<DiagramZoom\b([^>]*)>[\s\S]*?<\/DiagramZoom>/g, (_full, attrs) => {
    const title = extractJsxAttr(attrs, 'title');
    const caption = extractJsxAttr(attrs, 'caption');
    const parts = [];
    if (title) parts.push(`**Diagram: ${title}**`);
    if (caption) parts.push(caption);
    return parts.join('\n\n');
  });

  // Convert Callout blocks into Markdown blockquotes
  out = out.replace(/<Callout\b([^>]*)>([\s\S]*?)<\/Callout>/g, (_full, attrs, inner) => {
    const title = extractJsxAttr(attrs, 'title');
    const bodyLines = inner
      .trim()
      .split('\n')
      .map((line) => `> ${line.trim()}`.trimEnd());
    return title ? [`> **${title}**`, ...bodyLines].join('\n') : bodyLines.join('\n');
  });

  // Convert interactive browser labs into concise plain-Markdown notes
  out = out.replace(
    /<ColorizationLab\b[^>]*\/>/g,
    '> **Interactive browser lab:** Client-side TensorFlow.js sandbox comparing clean-room CIE LAB Pix2Pix + MobileNetV2 and Baseline Custom CNN models across six held-out CC0 nature test samples at 256x256, with hover pixel LAB/Delta E inspection, a 3D rotating L*a*b* chrominance cloud, and dual-model side-by-side comparison (WebGL2/CPU, zero backend, view-only).',
  );
  out = out.replace(
    /<ColorizationArchitectureDiagram\b[^>]*\/>/g,
    '> **Interactive architecture diagram:** Four-stage walkthrough tracing MobileNetV2 U-Net skip tensors (128x128x96 down to 8x8x320), five-stage decoder upsampling to 256x256x2 tanh (a*, b*), the 30x30 conditional PatchGAN discriminator (L_cGAN + 100 * L_L1), and untouched L* luminance reconstruction.',
  );
  out = out.replace(
    /<KpdOptimizationLab\b[^>]*\/>/g,
    '> **Interactive browser lab:** Two-tab Kidney Paired Donation workbench with a live client-side Hopcroft-Karp bipartite solver and 2-way/3-way paired exchange cycle animator (toggling original vs. clinically corrected ABO/Rh compatibility) plus an interactive 3D rotating surface over all 121 verified 5-trial cell means (peaking at 79.2 mean matches at 100/100 and 87 single-trial matches at 95/100).',
  );
  out = out.replace(
    /<CkanMcpLab\b[^>]*\/>/g,
    '> **Interactive browser lab:** Three-tab CKAN MCP workbench featuring a 4-stage protocol trace (discover, inspect, query, ground with full=false vs. full=true payload compaction and filters vs. q comparison), a live client-side Okapi BM25 document grounding playground over verified Toronto Open Data snapshots, and a 5-gate SSRF and redirect guard tester.',
  );
  out = out.replace(
    /<BettingAgainstBetaLab\b[^>]*\/>/g,
    '> **Interactive browser lab:** Three-tab empirical asset pricing workbench plotting the CAPM Security Market Line and Fama-French 3-factor alphas across Q1-Q5 and BAB, a 1930-2023 historical factor-regime explorer powered by real Kenneth French monthly factors, and an analytical leverage-constraint (psi) and BAB weight simulator.',
  );
  out = out.replace(
    /<FreightFlowLab\b[^>]*\/>/g,
    '> **Interactive browser lab:** Two-tab Canadian marine freight explorer with a 93-month seasonal decomposition and residual shock scrubber (plus 6-month Holt-Winters forecast) and an interactive 4x12 marine corridor seasonality heatmap toggling absolute dollars vs. row-normalized seasonal index alongside US vs. Rest-of-World multimodal shares.',
  );
  out = out.replace(
    /<TorontoCyclingLab\b[^>]*\/>/g,
    '> **Interactive browser lab:** Three-tab Toronto cycling workbench featuring an explainable Laplace-smoothed Naive Bayes theft risk scorer (17 police divisions, 24-hour scrubber, 7 premises types, 3-bar factor attribution), a 25-ward infrastructure gap explorer, and the 2015-2028 Holt ridership forecast with cleaned top-10 stolen brands.',
  );
  out = out.replace(/<AnalyticsLabChart\b([^>]*)\/>/g, (_full, attrs) => {
    const variant = extractJsxAttr(attrs, 'variant');
    if (variant === 'hr') {
      return '> **Interactive browser chart:** 22-month Canadian retail voluntary turnover trend (Jan 2018 to Oct 2019, August peaks at 7.07% and 7.47%) and four performance/turnover employee cohorts alongside the r = 0.0158 turnover-to-EBITDA correlation.';
    }
    if (variant === 'sec10k') {
      return '> **Interactive browser chart:** Word2Vec cosine-similarity neighbor explorer for SIC 59 2020 SEC 10-K disclosures (merchandise, marijuana, customer) and top 2008 financial-crisis stock drawdowns.';
    }
    if (variant === 'socialbuzz') {
      return '> **Interactive browser chart:** SocialBuzz top-10 content categories sortable by popularity score, reaction count, and negative-to-positive sentiment ratio, paired with top RFM-333 creators across 400 scored users.';
    }
    return '> **Interactive browser chart:** Verified data exploration chart built from repository outputs.';
  });

  // Convert collapsible case-study technical drawers into clean Markdown subsections
  out = out.replace(
    /<details\b[^>]*class=["'][^"']*cs-tech-drawer[^"']*["'][^>]*>\s*<summary>([\s\S]*?)<\/summary>\s*<div\b[^>]*class=["'][^"']*cs-tech-drawer-body[^"']*["'][^>]*>([\s\S]*?)<\/div>\s*<\/details>/g,
    (_full, summaryRaw, bodyRaw) => {
      const summary = summaryRaw.replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
      return `### ${summary}\n\n${bodyRaw.trim()}`;
    },
  );

  // Convert Divider JSX tags into Markdown rules
  out = out.replace(/<Divider\b[^>]*\/>/g, '---');

  // Remove inline SVG blocks
  out = out.replace(/<svg\b[\s\S]*?<\/svg>/g, '');

  // Remove self-closing custom JSX components and unwrap container JSX tags
  out = out.replace(/<[A-Z][A-Za-z0-9.]*\b[^>]*\/>/g, '');
  out = out.replace(/<[A-Z][A-Za-z0-9.]*\b[^>]*>/g, '');
  out = out.replace(/<\/[A-Z][A-Za-z0-9.]*>/g, '');

  return out;
}

function cleanMdxBody(body) {
  // Split on fenced code blocks so code examples remain untouched
  const segments = body.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/g);
  const cleaned = segments
    .map((segment, index) => (index % 2 === 1 ? segment : cleanMdxChunk(segment)))
    .join('');

  return cleaned.replace(/\n{3,}/g, '\n\n').trim();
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
      const { data, body } = parseFrontmatter(raw);
      return {
        id,
        data,
        body: cleanMdxBody(body),
      };
    })
    .filter((entry) => entry.data.draft !== true);
}

function renderResumeMarkdown() {
  const lines = [
    `# ${RESUME.basics.name} - Resume`,
    '',
    `> ${RESUME.basics.label} | ${RESUME.basics.location}`,
    ...(RESUME.basics.subtitle ? ['', `_${RESUME.basics.subtitle}_`] : []),
    '',
    RESUME.basics.summary,
    '',
    `- Website: ${RESUME.basics.url}`,
    `- Email: ${RESUME.basics.email}`,
    ...RESUME.basics.profiles.map((p) => `- ${p.network}: ${p.url}`),
    '',
  ];

  if (Array.isArray(RESUME.careerHighlights) && RESUME.careerHighlights.length > 0) {
    lines.push('## Career Highlights', '');
    for (const item of RESUME.careerHighlights) {
      lines.push(`- **${item.lead}**: ${item.text}`);
    }
    lines.push('');
  }

  lines.push('## Selected Technical Projects', '');

  for (const project of RESUME.projects) {
    const period =
      project.startDate === project.endDate
        ? project.startDate
        : `${project.startDate} to ${project.endDate}`;
    lines.push(`### ${project.name}`);
    lines.push(`*${period}${project.url ? ` | ${project.url}` : ''}*`);
    lines.push('');
    lines.push(project.summary);
    lines.push('');
    for (const item of project.highlights) {
      lines.push(`- ${item}`);
    }
    lines.push('');
  }

  lines.push('## Experience', '');
  for (const role of RESUME.work) {
    lines.push(`### ${role.position}, ${role.organization}`);
    lines.push(`*${role.startDate} to ${role.endDate} | ${role.location}*`);
    lines.push('');
    lines.push(role.summary);
    lines.push('');
    for (const item of role.highlights) {
      lines.push(`- ${item}`);
    }
    lines.push('');
  }

  lines.push('## Education', '');
  for (const edu of RESUME.education) {
    const degreeLabel = edu.degree.toLowerCase().includes(edu.area.toLowerCase())
      ? edu.degree
      : `${edu.degree}, ${edu.area}`;
    lines.push(`### ${degreeLabel}`);
    lines.push(
      `*${edu.institution} (${edu.location}) | ${edu.startDate} to ${edu.endDate}${edu.gpa ? ` | GPA ${edu.gpa}` : ''}*`,
    );
    if (edu.courses.length > 0) {
      lines.push('');
      lines.push(`Coursework: ${edu.courses.join(', ')}`);
    }
    lines.push('');
  }

  lines.push('## Technical Skills', '');
  for (const group of RESUME.skills) {
    lines.push(`- **${group.name}**: ${group.keywords.join(', ')}`);
  }
  lines.push('');

  if (RESUME.languages.length > 0) {
    lines.push('## Languages', '');
    for (const lang of RESUME.languages) {
      lines.push(`- ${lang.language}: ${lang.fluency}`);
    }
    lines.push('');
  }

  return `${lines.join('\n').trim()}\n`;
}

function renderProjectMarkdown(project) {
  const { data, body, id } = project;
  const pageUrl = `${SITE.url}/projects/${id}/`;
  const lines = [
    `# ${data.title}`,
    '',
    `> ${data.summary}`,
    '',
    `- URL: ${pageUrl}`,
    `- Tier: ${data.tier ?? 'project'}`,
    `- Period: ${formatProjectPeriod(String(data.periodStart ?? ''), data.periodEnd != null ? String(data.periodEnd) : undefined)}`,
  ];

  if (data.role) {
    lines.push(`- Role: ${data.role}`);
  }
  if (Array.isArray(data.stack) && data.stack.length > 0) {
    lines.push(`- Stack: ${data.stack.join(', ')}`);
  }
  if (Array.isArray(data.domains) && data.domains.length > 0) {
    lines.push(`- Domains: ${data.domains.join(', ')}`);
  }
  if (data.repoUrl) {
    lines.push(`- Repository: ${data.repoUrl}`);
  }
  if (data.demoUrl) {
    lines.push(`- Demo: ${data.demoUrl}`);
  }

  if (Array.isArray(data.metrics) && data.metrics.length > 0) {
    lines.push('', '## Key Metrics', '');
    for (const metric of data.metrics) {
      const ctx = metric.context ? ` (${metric.context})` : '';
      lines.push(`- **${metric.label}**: ${metric.value}${ctx}`);
    }
  }

  if (data.architectureSummary) {
    lines.push('', '## Architecture Summary', '', data.architectureSummary);
  }

  if (data.agentEvalNotes) {
    lines.push('', '## Evaluation Notes', '', data.agentEvalNotes);
  }

  if (body) {
    lines.push('', body);
  }

  return `${lines.join('\n').trim()}\n`;
}

function renderWritingMarkdown(post) {
  const { data, body, id } = post;
  const pageUrl = `${SITE.url}/writing/${id}/`;
  const lines = [`# ${data.title}`, '', `> ${data.description ?? ''}`, '', `- URL: ${pageUrl}`];
  if (data.publishedAt) {
    lines.push(`- Published: ${String(data.publishedAt).slice(0, 10)}`);
  }
  if (Array.isArray(data.tags) && data.tags.length > 0) {
    lines.push(`- Tags: ${data.tags.join(', ')}`);
  }
  if (body) {
    lines.push('', body);
  }
  return `${lines.join('\n').trim()}\n`;
}

function renderCivicAtlasOverviewMarkdown() {
  return [
    '# TOtheData: Toronto Civic Atlas',
    '',
    '> Independent Toronto civic open-data project auditing City of Toronto CKAN exports under the Open Government Licence - Toronto.',
    '',
    `- Interactive 25-Ward Atlas: ${SITE.url}/atlas/`,
    `- 25-Ward Civic Lookup: ${SITE.url}/wards/ (503,139 YTD 311 requests, 8,490 active short-term rentals, 3,612 deduplicated RentSafeTO buildings)`,
    `- Top 15 Condo STR Towers: ${SITE.url}/towers/ (led by 251 JARVIS ST with 267 strict condo STRs)`,
    `- Published Episodes Archive: ${SITE.url}/episodes/`,
    `- EP04 (${EP04.title}): ${SITE.url}/episodes/${EP04.slug}/ — ${EP04.summary}`,
    `- Methodology & Source Timestamps: ${SITE.url}/methodology/`,
    `- Machine-Readable Receipts: ${SITE.url}/data/toronto-civic-data.json and ${SITE.url}/data/ep04-building-permits.json`,
    '',
  ].join('\n');
}

function renderLlmsTxt(projects, writing) {
  const lines = [
    `# ${SITE.name} (${SITE.brandCivic})`,
    '',
    `> ${RESUME.basics.label} | ${SITE.description}`,
    '',
    `Role: ${RESUME.basics.label} | Location: ${SITE.location} | Email: ${SITE.email} | Civic Desk: ${SITE.civicEmail} | Website: ${SITE.url}/`,
    '',
    '## Core',
    '',
    `- [About](${SITE.url}/about/): Background across CIBC, Accenture, UBC Sauder MBAN, and Toronto civic open-data engineering.`,
    `- [Resume](${SITE.url}/resume.md): Work experience, education, technical skills, and project highlights.`,
    `- [RSS feed](${SITE.url}/rss.xml): Syndication feed of flagship case studies, engineering field notes, and EP04 civic audits.`,
    `- [Full site context](${SITE.url}/llms-full.txt): Single-file plain Markdown export of bio, resume, Civic Atlas, writing, and published projects.`,
    '',
    '## Toronto Civic Atlas (TOtheData)',
    '',
    `- [Toronto 25-Ward Civic Atlas](${SITE.url}/atlas/): Interactive 25-ward choropleth uniting 311 requests, short-term rentals, RentSafeTO scores, TTC delays, and permits.`,
    `- [25-Ward Civic Lookup](${SITE.url}/wards/): Full 25-ward table merging 503,139 YTD 311 requests, 8,490 active STRs, and ward-aggregated RentSafeTO medians.`,
    `- [Top 15 Condo STR Towers](${SITE.url}/towers/): Toronto condominium addresses ranked by active City-registered short-term rentals (Dec 23, 2026 snapshot).`,
    `- [Civic Data Episodes](${SITE.url}/episodes/): Published @to.the.data video audits linked to locked CKAN receipts.`,
    `- [EP04: ${EP04.title}](${SITE.url}/episodes/${EP04.slug}/): ${EP04.summary}`,
    `- [Methodology & Data Sources](${SITE.url}/methodology/): Locked CKAN dataset slugs, pull timestamps, deduplication rules, and OGLT attribution.`,
    '',
    '## Writing & Field Notes',
    '',
    `- [Field Notes Index](${SITE.url}/writing/): Audited engineering notes on data governance and AI reliability.`,
    ...writing.map(
      (post) => `- [${post.data.title}](${SITE.url}/writing/${post.id}/): ${post.data.description}`,
    ),
    '',
    '## Projects',
    '',
    ...projects.map(
      (project) =>
        `- [${project.data.title}](${SITE.url}/projects/${project.id}.md): ${project.data.summary}`,
    ),
    '',
  ];

  return `${lines.join('\n').trim()}\n`;
}

function renderLlmsFullTxt(resumeMd, civicMd, writingMdList, projectsMd) {
  const sections = [
    `# ${SITE.name} (${SITE.brandCivic}) - Full Site Export`,
    '',
    `> ${SITE.description}`,
    '',
    `- Website: ${SITE.url}/`,
    `- About: ${SITE.url}/about/`,
    `- Location: ${SITE.location}`,
    `- Email: ${SITE.email}`,
    `- Civic Desk: ${SITE.civicEmail}`,
    ...SITE.socials.filter((s) => s.href.startsWith('http')).map((s) => `- ${s.label}: ${s.href}`),
    '',
    '---',
    '',
    resumeMd.trim(),
    '',
    '---',
    '',
    civicMd.trim(),
    '',
    '---',
    '',
    '# Writing & Field Notes',
    '',
    ...writingMdList.flatMap((md, idx) =>
      idx < writingMdList.length - 1 ? [md.trim(), '', '---', ''] : [md.trim(), ''],
    ),
    '',
    '---',
    '',
    '# Projects',
    '',
    ...projectsMd.flatMap((md, idx) =>
      idx < projectsMd.length - 1 ? [md.trim(), '', '---', ''] : [md.trim(), ''],
    ),
  ];

  return `${sections.join('\n').trim()}\n`;
}

function writeOutput(filePath, content) {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, content, 'utf8');
}

function main() {
  if (!existsSync(DIST_DIR)) {
    console.error(`Build output directory not found: ${DIST_DIR}. Run astro build first.`);
    process.exit(1);
  }

  const projects = loadCollection(PROJECTS_DIR).sort((a, b) =>
    compareProjectPeriodsDesc(a.data, b.data),
  );
  const writing = loadCollection(WRITING_DIR).sort((a, b) => {
    const aTime = new Date(String(a.data.publishedAt ?? 0)).valueOf();
    const bTime = new Date(String(b.data.publishedAt ?? 0)).valueOf();
    return bTime - aTime;
  });

  const resumeMd = renderResumeMarkdown();
  const civicMd = renderCivicAtlasOverviewMarkdown();

  writeOutput(join(DIST_DIR, 'resume.md'), resumeMd);

  const projectMarkdownList = [];
  for (const project of projects) {
    const md = renderProjectMarkdown(project);
    projectMarkdownList.push(md);
    writeOutput(join(DIST_DIR, 'projects', `${project.id}.md`), md);
  }

  const writingMarkdownList = writing.map((post) => renderWritingMarkdown(post));

  const llmsTxt = renderLlmsTxt(projects, writing);
  const llmsFullTxt = renderLlmsFullTxt(
    resumeMd,
    civicMd,
    writingMarkdownList,
    projectMarkdownList,
  );

  writeOutput(join(DIST_DIR, 'llms.txt'), llmsTxt);
  writeOutput(join(DIST_DIR, 'llms-full.txt'), llmsFullTxt);

  console.log(
    `Generated agent outputs in dist/: llms.txt, llms-full.txt, resume.md, ${projects.length} project .md file(s), ${writing.length} writing note(s) indexed.`,
  );
}

main();
