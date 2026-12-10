import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { RESUME } from '../src/data/resume.ts';
import { SITE } from '../src/data/site.ts';
import { compareProjectPeriodsDesc, formatProjectPeriod } from '../src/utils/period.ts';

const ROOT_DIR = process.cwd();
const DIST_DIR = resolve(ROOT_DIR, 'dist');
const PROJECTS_DIR = resolve(ROOT_DIR, 'src/content/projects');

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

  // Convert ColorizationLab interactive sandbox into a concise plain-Markdown note
  out = out.replace(
    /<ColorizationLab\b[^>]*\/>/g,
    '> **Interactive browser lab:** Client-side TensorFlow.js sandbox comparing clean-room CIE LAB Pix2Pix + MobileNetV2 and Baseline Custom CNN models across six held-out CC0 nature test samples at 256x256 (WebGL2/CPU, zero backend, view-only).',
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
    '',
    RESUME.basics.summary,
    '',
    `- Website: ${RESUME.basics.url}`,
    `- Email: ${RESUME.basics.email}`,
    ...RESUME.basics.profiles.map((p) => `- ${p.network}: ${p.url}`),
    '',
    '## Selected Technical Projects',
    '',
  ];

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

function renderLlmsTxt(projects) {
  const lines = [
    `# ${SITE.name}`,
    '',
    `> ${SITE.description}`,
    '',
    `Location: ${SITE.location} | Email: ${SITE.email} | Website: ${SITE.url}/`,
    '',
    '## Core',
    '',
    `- [Resume](${SITE.url}/resume.md): Work experience, education, technical skills, and project highlights.`,
    `- [RSS feed](${SITE.url}/rss.xml): Syndication feed of flagship project case studies.`,
    `- [Full site context](${SITE.url}/llms-full.txt): Single-file plain Markdown export of bio, resume, and published projects.`,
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

function renderLlmsFullTxt(resumeMd, projectsMd) {
  const sections = [
    `# ${SITE.name} - Full Site Export`,
    '',
    `> ${SITE.description}`,
    '',
    `- Website: ${SITE.url}/`,
    `- Location: ${SITE.location}`,
    `- Email: ${SITE.email}`,
    ...SITE.socials.filter((s) => s.href.startsWith('http')).map((s) => `- ${s.label}: ${s.href}`),
    '',
    '---',
    '',
    resumeMd.trim(),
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

  const resumeMd = renderResumeMarkdown();

  writeOutput(join(DIST_DIR, 'resume.md'), resumeMd);

  const projectMarkdownList = [];
  for (const project of projects) {
    const md = renderProjectMarkdown(project);
    projectMarkdownList.push(md);
    writeOutput(join(DIST_DIR, 'projects', `${project.id}.md`), md);
  }

  const llmsTxt = renderLlmsTxt(projects);
  const llmsFullTxt = renderLlmsFullTxt(resumeMd, projectMarkdownList);

  writeOutput(join(DIST_DIR, 'llms.txt'), llmsTxt);
  writeOutput(join(DIST_DIR, 'llms-full.txt'), llmsFullTxt);

  console.log(
    `Generated agent outputs in dist/: llms.txt, llms-full.txt, resume.md, ${projects.length} project .md file(s).`,
  );
}

main();
