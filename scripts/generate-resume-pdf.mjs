import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { URL } from 'node:url';
import { RESUME } from '../src/data/resume.ts';

const ROOT_DIR = process.cwd();
const DEFAULT_OUTPUT_PATH = resolve(ROOT_DIR, 'public/assets/pdf/Resume_Ruchir_Attri.pdf');

const MONTHS = {
  '01': 'January',
  '02': 'February',
  '03': 'March',
  '04': 'April',
  '05': 'May',
  '06': 'June',
  '07': 'July',
  '08': 'August',
  '09': 'September',
  10: 'October',
  11: 'November',
  12: 'December',
};

const SHORT_MONTHS = {
  '01': 'Jan',
  '02': 'Feb',
  '03': 'Mar',
  '04': 'Apr',
  '05': 'May',
  '06': 'Jun',
  '07': 'Jul',
  '08': 'Aug',
  '09': 'Sep',
  10: 'Oct',
  11: 'Nov',
  12: 'Dec',
};

const TYPST_BOXED_SKILLS = new Set([
  'scikit-learn',
  'Gradient-Boosted Trees',
  'Hybrid Retrieval-Augmented Generation (RAG)',
  'Cross-Encoder Reranking',
  'Conformalized Quantile Regression (CQR)',
]);

const MARGIN_PRESETS = {
  compact: 'left=12.7mm,right=12.7mm,top=12.7mm,bottom=12.7mm',
  standard: 'left=15mm,right=15mm,top=13.5mm,bottom=13.5mm',
  wide: 'left=19mm,right=19mm,top=16mm,bottom=16mm',
};

const LATEX_REPLACEMENTS = {
  '\\': '\\textbackslash{}',
  '&': '\\&',
  '%': '\\%',
  $: '\\$',
  '#': '\\#',
  _: '\\_',
  '{': '\\{',
  '}': '\\}',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
};

const EMAIL_LOCAL_RE = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const HOST_LABEL_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;

function latexEscape(value) {
  return String(value ?? '')
    .trim()
    .split('')
    .map((ch) => LATEX_REPLACEMENTS[ch] ?? ch)
    .join('');
}

function visibleUrl(uri) {
  let clean = String(uri ?? '').trim();
  for (const prefix of ['https://www.', 'http://www.', 'https://', 'http://']) {
    if (clean.toLowerCase().startsWith(prefix)) {
      clean = clean.slice(prefix.length);
      break;
    }
  }
  return clean.replace(/\/+$/, '') || String(uri ?? '').trim();
}

function validateDomain(host) {
  if (!host || host.length > 253) {
    throw new Error(`Invalid resume hyperlink hostname: ${host}`);
  }
  const labels = host.replace(/\.$/, '').split('.');
  if (labels.some((label) => !HOST_LABEL_RE.test(label))) {
    throw new Error(`Invalid resume hyperlink hostname: ${host}`);
  }
  return host;
}

function hyperlinkTarget(value, { email = false } = {}) {
  const str = String(value ?? '');
  if (
    !str ||
    str.length > 2048 ||
    str.includes('\\') ||
    [...str].some((ch) => {
      const code = ch.charCodeAt(0);
      return /\s/.test(ch) || code < 32 || (code >= 127 && code <= 159);
    })
  ) {
    throw new Error('Invalid resume hyperlink');
  }

  if (email) {
    const atParts = str.split('@');
    if (str.length > 254 || atParts.length !== 2) {
      throw new Error('Invalid resume email address');
    }
    const [local, domain] = atParts;
    if (local.length > 64 || !EMAIL_LOCAL_RE.test(local)) {
      throw new Error('Invalid resume email address');
    }
    return `mailto:${local}@${validateDomain(domain)}`;
  }

  if (/[{}<>"`^]/.test(str) || /%(?![0-9a-fA-F]{2})/.test(str)) {
    throw new Error('Invalid resume hyperlink characters');
  }

  let parsed;
  try {
    parsed = new URL(str);
  } catch {
    throw new Error('Resume links require an absolute HTTP or HTTPS URL');
  }

  if (
    (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
    !parsed.hostname ||
    parsed.username ||
    parsed.password
  ) {
    throw new Error('Invalid resume hyperlink authority');
  }

  validateDomain(parsed.hostname);
  return str;
}

function texHyperlink(value, { email = false } = {}) {
  const uri = hyperlinkTarget(value, { email });
  const escapes = {
    '%': '\\%',
    '#': '\\#',
    '&': '\\&',
    _: '\\_',
    $: '\\$',
    '~': '\\string~',
  };
  return uri
    .split('')
    .map((ch) => escapes[ch] ?? ch)
    .join('');
}

function formatDate(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return '';
  if (trimmed.length === 7 && trimmed[4] === '-') {
    const [year, month] = trimmed.split('-');
    return `${MONTHS[month] ?? month} ${year}`;
  }
  return trimmed;
}

function parseGpa(gpaText) {
  if (!gpaText) return { gpa: '', gpaScale: '' };
  const parts = String(gpaText)
    .split('/')
    .map((part) => part.trim());
  if (parts.length === 2) {
    return { gpa: parts[0], gpaScale: parts[1] };
  }
  return { gpa: String(gpaText).trim(), gpaScale: '' };
}

function normalizeEndDate(endDate) {
  const trimmed = String(endDate ?? '').trim();
  if (!trimmed || /^present$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

const PORTFOLIO_SOURCE_REF = [
  {
    type: 'user_confirmation',
    note: 'Verified career profile data for public portfolio resume',
  },
];

function makeFieldIds(keys) {
  return Object.fromEntries(keys.map((key) => [key, randomUUID()]));
}

function makeItem(text, order, extra = {}) {
  return {
    item_id: randomUUID(),
    text,
    order,
    included: true,
    state: 'base',
    evidence_ids: ['portfolio_source'],
    source_references: PORTFOLIO_SOURCE_REF,
    ...extra,
  };
}

/**
 * Project sanitized public portfolio resume data into the validated JobResumeV1 schema
 * consumed by the XeLaTeX resume renderer (no phone number, street address, or postal code).
 */
export function buildPortfolioJobResume(
  resumeData = RESUME,
  { fontSize = 10, margins = 'standard' } = {},
) {
  if (![9, 10, 11].includes(fontSize)) {
    throw new Error('Resume presentation font_size must be 9, 10, or 11');
  }
  if (!MARGIN_PRESETS[margins]) {
    throw new Error('Resume presentation margins must be compact, standard, or wide');
  }

  const { basics, work, education, skills, projects } = resumeData;
  const sourceHash = createHash('sha256').update(JSON.stringify(resumeData)).digest('hex');

  const identityFields = [
    makeItem(basics.name.toUpperCase(), 0, { label: 'name' }),
    makeItem(basics.location, 1, { label: 'location' }),
    makeItem(basics.email, 2, { label: 'email' }),
    ...basics.profiles.map((profile, idx) =>
      makeItem(profile.url, idx + 3, { label: profile.network.toLowerCase() }),
    ),
    makeItem(basics.url, basics.profiles.length + 3, { label: 'portfolio' }),
  ];

  // Follow ResumeLayoutPolicy (projects-first caps lead projects at 3).
  const pdfProjects = projects.filter((project) => project.includeInPdf !== false).slice(0, 3);

  const sections = [
    {
      item_id: randomUUID(),
      kind: 'identity',
      title: 'Identity',
      order: 0,
      included: true,
      state: 'base',
      evidence_ids: ['portfolio_identity'],
      source_references: PORTFOLIO_SOURCE_REF,
      content: { fields: identityFields },
    },
    {
      item_id: randomUUID(),
      kind: 'summary',
      title: 'Professional Summary',
      order: 1,
      included: true,
      state: 'base',
      evidence_ids: ['portfolio_summary'],
      source_references: PORTFOLIO_SOURCE_REF,
      content: {
        paragraphs: [makeItem(basics.summary, 0)],
      },
    },
    {
      item_id: randomUUID(),
      kind: 'competencies',
      title: 'Core Competencies',
      order: 2,
      included: true,
      state: 'base',
      evidence_ids: ['portfolio_skills'],
      source_references: PORTFOLIO_SOURCE_REF,
      content: {
        groups: skills.map((group, groupIdx) => ({
          item_id: randomUUID(),
          name: group.name,
          order: groupIdx,
          included: true,
          state: 'base',
          evidence_ids: ['portfolio_skills'],
          source_references: PORTFOLIO_SOURCE_REF,
          skills: group.keywords.map((kw, kwIdx) => makeItem(kw, kwIdx)),
        })),
      },
    },
    {
      item_id: randomUUID(),
      kind: 'projects',
      title: 'Technical Projects',
      order: 3,
      included: true,
      state: 'base',
      evidence_ids: ['portfolio_projects'],
      source_references: PORTFOLIO_SOURCE_REF,
      content: {
        entries: pdfProjects.map((project, projIdx) => ({
          item_id: randomUUID(),
          name: project.name,
          link: '',
          organization: '',
          location: '',
          start_date: project.startDate,
          end_date: normalizeEndDate(project.endDate),
          field_ids: makeFieldIds([
            'name',
            'link',
            'organization',
            'location',
            'start_date',
            'end_date',
          ]),
          order: projIdx,
          included: true,
          state: 'base',
          evidence_ids: ['portfolio_projects'],
          source_references: PORTFOLIO_SOURCE_REF,
          bullets: project.highlights
            .slice(0, 4)
            .map((bullet, bulletIdx) => makeItem(bullet, bulletIdx)),
        })),
      },
    },
    {
      item_id: randomUUID(),
      kind: 'employment',
      title: 'Professional Experience',
      order: 4,
      included: true,
      state: 'base',
      evidence_ids: ['portfolio_work'],
      source_references: PORTFOLIO_SOURCE_REF,
      content: {
        entries: work.map((role, roleIdx) => ({
          item_id: randomUUID(),
          company: role.organization,
          title: role.position,
          location: role.location,
          start_date: role.startDate,
          end_date: normalizeEndDate(role.endDate),
          summary: '',
          field_ids: makeFieldIds([
            'company',
            'title',
            'location',
            'start_date',
            'end_date',
            'summary',
          ]),
          order: roleIdx,
          included: true,
          state: 'base',
          evidence_ids: ['portfolio_work'],
          source_references: PORTFOLIO_SOURCE_REF,
          bullets: role.highlights.map((bullet, bulletIdx) => makeItem(bullet, bulletIdx)),
        })),
      },
    },
    {
      item_id: randomUUID(),
      kind: 'education',
      title: 'Education',
      order: 5,
      included: true,
      state: 'base',
      evidence_ids: ['portfolio_education'],
      source_references: PORTFOLIO_SOURCE_REF,
      content: {
        entries: education.map((edu, eduIdx) => {
          const { gpa, gpaScale } = parseGpa(edu.gpa);
          return {
            item_id: randomUUID(),
            degree: edu.degree,
            school: edu.institution,
            location: edu.location,
            gpa,
            gpa_scale: gpaScale,
            start_date: edu.startDate,
            end_date: normalizeEndDate(edu.endDate),
            field_ids: makeFieldIds([
              'school',
              'degree',
              'location',
              'start_date',
              'end_date',
              'gpa',
              'gpa_scale',
            ]),
            order: eduIdx,
            included: true,
            state: 'base',
            evidence_ids: ['portfolio_education'],
            source_references: PORTFOLIO_SOURCE_REF,
            achievements: [],
            coursework: edu.courses.map((course, courseIdx) => makeItem(course, courseIdx)),
          };
        }),
      },
    },
  ];

  return {
    schema_version: 1,
    resume_id: 'portfolio-public-resume',
    job_id: 'portfolio-public',
    canonical_posting_identity: 'urn:portfolio:public-resume',
    job_description_hash: sourceHash,
    career_profile_version: 'portfolio-v1',
    career_profile_source_hash: sourceHash,
    metadata: {
      name: basics.name,
      target_job_title: basics.label,
    },
    presentation: {
      schema_version: 1,
      template: 'canonical',
      font_size: fontSize,
      margins,
    },
    sections,
    inference: {
      prompt_name: 'portfolio/deterministic',
      prompt_version: 0,
      generated_at: new Date().toISOString(),
    },
    analysis_issues: [],
  };
}

function ordered(items) {
  return [...(items ?? [])].sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
}

function renderBullets(items) {
  const visible = ordered(items).filter(
    (item) => item.included !== false && String(item.text ?? '').trim().length > 0,
  );
  if (visible.length === 0) return '';
  return [
    '\\begin{itemize}',
    ...visible.map((item) => `\\item ${latexEscape(item.text)}`),
    '\\end{itemize}',
  ].join('\n');
}

function renderEntry(entry, { project = false, allowPresent = true } = {}) {
  if (entry.included === false) return '';

  let leftKeys;
  if (project) {
    leftKeys = ['name'];
  } else if ('school' in entry) {
    leftKeys = ['degree'];
  } else {
    leftKeys = ['company'];
  }

  const left = leftKeys
    .filter((key) => Boolean(entry[key]))
    .map((key) => latexEscape(entry[key]))
    .join(' | ');

  const rawStart = String(entry.start_date ?? '').trim();
  const rawEnd = String(entry.end_date ?? '').trim();
  const start = formatDate(rawStart);
  let end = rawStart && rawStart === rawEnd ? '' : formatDate(rawEnd);
  if (!end && !rawEnd) {
    end = start && allowPresent ? 'Present' : '';
  }
  const right = [start, end].filter(Boolean).join(' -- ');

  let lines = [`\\noindent\\textbf{${left}}\\hfill ${right}\\\\`];

  if ('school' in entry) {
    lines[0] = `${lines[0].replace(/\\\\$/, '')}\\\\*`;
    if (entry.school || entry.location) {
      lines.push(
        `\\noindent ${latexEscape(entry.school)}\\hfill ${latexEscape(entry.location)}\\\\*`,
      );
    }
  } else if (!project) {
    lines = [`\\noindent\\textbf{${left}}\\hfill ${right}\\\\*`];
    if (entry.title || entry.location) {
      lines.push(
        `\\noindent\\textbf{${latexEscape(entry.title)}}\\hfill ${latexEscape(entry.location)}\\\\*`,
      );
    }
  } else {
    const details = ['organization', 'location', 'degree']
      .filter((key) => Boolean(entry[key]))
      .map((key) => latexEscape(entry[key]))
      .join(' | ');
    if (details) {
      lines.push(`${details}\\\\`);
    }
  }

  if ('school' in entry && entry.gpa && entry.gpa_scale) {
    lines.push(`GPA: ${latexEscape(entry.gpa)} / ${latexEscape(entry.gpa_scale)}\\\\`);
  }

  lines[lines.length - 1] = `${lines[lines.length - 1].replace(/\\\\\*?$/, '')}\\par\\nobreak`;

  if (entry.summary) {
    lines.push(`${latexEscape(entry.summary)}\\par`);
  }

  for (const list of [renderBullets(entry.bullets), renderBullets(entry.achievements)]) {
    if (list) lines.push(list);
  }

  const courses = ordered(entry.coursework).filter((item) => item.included !== false);
  if (courses.length > 0) {
    lines.push(
      `\\textbf{Coursework:} ${courses.map((item) => latexEscape(item.text)).join(', ')}\\par`,
    );
  }

  return lines.join('\n');
}

function renderIdentityField(item) {
  const text = String(item.text ?? '');
  const label = String(item.label ?? '')
    .trim()
    .toLowerCase();
  if (['linkedin', 'github', 'portfolio', 'website', 'url'].includes(label) && text) {
    return `\\href{${texHyperlink(text)}}{${latexEscape(visibleUrl(text))}}`;
  }
  if (label === 'email' && text) {
    return `\\href{${texHyperlink(text, { email: true })}}{${latexEscape(text)}}`;
  }
  return latexEscape(text);
}

function getIdentityName(sections) {
  const identity = sections.find((section) => section.kind === 'identity');
  if (!identity) return 'Applicant';
  const fields = ordered(identity.content?.fields);
  const nameField = fields.find((field) => field.label === 'name');
  return String(nameField?.text || fields[0]?.text || 'Applicant');
}

/**
 * Emit deterministic ATS-safe US Letter XeLaTeX matching the resume curator layout contract.
 */
export function renderJobResumeLatex(jobResume) {
  const presentation = jobResume.presentation ?? {};
  const fontSize = Number(presentation.font_size ?? 10);
  if (![9, 10, 11].includes(fontSize)) {
    throw new Error('Resume presentation font_size must be 9, 10, or 11');
  }
  const marginSpec = MARGIN_PRESETS[String(presentation.margins ?? 'standard')];
  if (!marginSpec) {
    throw new Error('Resume presentation margins must be compact, standard, or wide');
  }

  const renderedSections = [];
  for (const section of ordered(jobResume.sections)) {
    if (section.included === false) continue;
    const content = section.content ?? {};
    const kind = section.kind;
    let body = '';

    if (kind === 'identity') {
      const fields = ordered(content.fields).filter((item) => item.included !== false);
      const lines = fields.filter((item) => Boolean(item.text)).map(renderIdentityField);
      if (lines.length > 0) {
        renderedSections.push(
          `\\begin{center}\\textbf{\\Large ${lines[0]}}\\\\${lines.slice(1).join(' | ')}\\end{center}`,
        );
      }
      continue;
    }

    if (kind === 'summary') {
      body = ordered(content.paragraphs)
        .filter((item) => item.included !== false && String(item.text ?? '').trim().length > 0)
        .map((item) => `${latexEscape(item.text)}\\par`)
        .join('\n');
    } else if (kind === 'competencies') {
      const rows = [];
      for (const group of ordered(content.groups)) {
        if (group.included === false) continue;
        const skillText = ordered(group.skills)
          .filter((skill) => skill.included !== false)
          .map((skill) => latexEscape(skill.text))
          .join(', ');
        rows.push(`\\textbf{${latexEscape(group.name)}}: ${skillText}\\par`);
      }
      body = rows.join('\n');
    } else if (['employment', 'projects', 'education'].includes(kind)) {
      body = ordered(content.entries)
        .map((entry) =>
          renderEntry(entry, {
            project: kind === 'projects',
            allowPresent: kind !== 'education',
          }),
        )
        .filter(Boolean)
        .join('\n\\par\\addvspace{2mm}\n');
    } else if (kind === 'links') {
      body = ordered(content.links)
        .filter((link) => link.included !== false)
        .map((link) => `${latexEscape(link.label)}: ${latexEscape(link.url)}`)
        .join(' | ');
    }

    if (body) {
      renderedSections.push(`\\section*{${latexEscape(section.title)}}\n${body}`);
    }
  }

  const author = latexEscape(getIdentityName(jobResume.sections));
  const leading = Number((fontSize * 1.2).toFixed(4));

  return [
    '\\documentclass[10pt,letterpaper]{article}',
    `\\usepackage[letterpaper,${marginSpec}]{geometry}`,
    '\\usepackage{fontspec,enumitem,hyperref}',
    '\\setmainfont[Ligatures=NoCommon]{Liberation Serif}',
    `\\hypersetup{hidelinks,pdftitle={Resume},pdfauthor={${author}}}`,
    '\\pagestyle{empty}',
    '\\setlength{\\parindent}{0pt}',
    '\\hyphenpenalty=10000',
    '\\exhyphenpenalty=10000',
    '\\emergencystretch=3em',
    '\\setlist[itemize]{leftmargin=4.2mm,itemsep=0pt,topsep=0pt,partopsep=0pt,before=\\raggedright}',
    '\\makeatletter',
    '\\renewcommand\\section{\\@startsection{section}{1}{0pt}{2.5mm}{1mm}{\\normalfont\\Large\\bfseries}}',
    '\\makeatother',
    '\\begin{document}',
    `\\fontsize{${fontSize}pt}{${leading}pt}\\selectfont`,
    renderedSections.join('\n'),
    '\\end{document}',
    '',
  ].join('\n');
}

function which(command) {
  const res = spawnSync('which', [command], { encoding: 'utf8' });
  if (res.status === 0 && res.stdout.trim()) {
    return res.stdout.trim();
  }
  return null;
}

function resolveTypstBinary() {
  const fromPath = which('typst');
  if (fromPath) return fromPath;
  const candidates = [
    join(process.env.HOME || '', '.local', 'bin', 'typst'),
    '/home/local-wsl/.local/bin/typst',
  ];
  for (const candidate of candidates) {
    if (candidate && existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function typstEscape(value) {
  return String(value ?? '')
    .trim()
    .replace(/[\\#*_@$<>[\]`~]/g, (ch) => `\\${ch}`);
}

function typstStringEscape(value) {
  return String(value ?? '')
    .trim()
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"');
}

function formatShortDate(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return '';
  if (/^present$/i.test(trimmed)) return 'Present';
  if (trimmed.length === 7 && trimmed[4] === '-') {
    const [year, month] = trimmed.split('-');
    return `${SHORT_MONTHS[month] ?? month} ${year}`;
  }
  return trimmed;
}

function formatShortPeriod(startDate, endDate) {
  const start = formatShortDate(startDate);
  const rawEnd = String(endDate ?? '').trim();
  if (!rawEnd || rawEnd === startDate) {
    return start;
  }
  const end = formatShortDate(rawEnd);
  return end ? `${start} - ${end}` : start;
}

function formatTypstBullet(text) {
  const trimmed = String(text ?? '').trim();
  const leadMatch = trimmed.match(/^([^:]{2,48}):\s+(.+)$/);
  if (leadMatch) {
    return `- *${typstEscape(leadMatch[1])}:* ${typstEscape(leadMatch[2])}`;
  }
  return `- ${typstEscape(trimmed)}`;
}

function formatTypstDegree(degree) {
  const trimmed = String(degree ?? '').trim();
  if (/^BTech\.\s+in\s+Electronics\s*&\s*Telecommunication\s+Engineering$/i.test(trimmed)) {
    return 'B.Tech. Electronics & Telecommunication';
  }
  return trimmed;
}

function formatTypstSkillToken(skill) {
  const escaped = typstEscape(skill);
  if (TYPST_BOXED_SKILLS.has(skill)) {
    return `#box[${escaped}]`;
  }
  return escaped;
}

/**
 * Emit deterministic 1-page US Letter Typst source (v4.1 airy_sans) synced directly
 * from sanitized public portfolio RESUME data (zero phone number, zero employer targets).
 */
export function renderPortfolioTypst(resumeData = RESUME) {
  const {
    basics,
    careerHighlights = [],
    skills = [],
    work = [],
    projects = [],
    education = [],
  } = resumeData;

  const docTitle = `${basics.name} - ${basics.label}`;
  const docAuthor = basics.name.toUpperCase();
  const subtitle = basics.subtitle || basics.label;

  const emailTarget = hyperlinkTarget(basics.email, { email: true });
  const websiteTarget = hyperlinkTarget(basics.url);
  const contactParts = [
    typstEscape(basics.location),
    `#link("${typstStringEscape(emailTarget)}")[${typstEscape(basics.email)}]`,
    `#link("${typstStringEscape(websiteTarget)}")[${typstEscape(visibleUrl(basics.url))}]`,
  ];

  for (const profile of basics.profiles ?? []) {
    if (!profile.url) continue;
    const target = hyperlinkTarget(profile.url);
    contactParts.push(
      `#link("${typstStringEscape(target)}")[${typstEscape(visibleUrl(profile.url))}]`,
    );
  }

  const lines = [
    `#set document(title: "${typstStringEscape(docTitle)}", author: "${typstStringEscape(docAuthor)}")`,
    '#set page(paper: "us-letter", margin: (left: 14mm, right: 14mm, top: 13mm, bottom: 12mm))',
    '#set text(font: "Liberation Sans", size: 9.5pt, hyphenate: false, ligatures: false, fill: rgb("#111111"))',
    '#set par(leading: 5.6pt, spacing: 5.2pt, first-line-indent: 0pt, justify: false)',
    '#set list(indent: 2pt, body-indent: 4.5pt, spacing: 4.8pt, tight: true, marker: [•])',
    '#show list: set block(above: 3.2pt, below: 3.2pt)',
    '#show regex("[A-Za-z0-9]+(?:,[0-9]+)*(?:-[A-Za-z0-9]+)+"): box',
    '#show heading.where(level: 1): it => block(',
    '  above: 10.0pt,',
    '  below: 4.6pt,',
    '  sticky: true,',
    '  stack(',
    '    dir: ttb,',
    '    spacing: 2.3pt,',
    '    text(size: 10.3pt, weight: "bold", fill: rgb("#0f2942"), upper(it.body)),',
    '    line(length: 100%, stroke: 0.6pt + rgb("#0f2942")),',
    '  ),',
    ')',
    '',
    '#block(width: 100%, above: 0pt, below: 4.5pt)[',
    '  #align(center)[',
    `    #text(size: 14.5pt, weight: "bold", fill: rgb("#0f2942"))[${typstEscape(docAuthor)}] \\`,
    `    #text(size: 9.1pt, weight: "semibold", fill: rgb("#334155"))[${typstEscape(subtitle)}] \\`,
    `    #text(size: 8.7pt)[${contactParts.join(' | ')}]`,
    '  ]',
    ']',
  ];

  if (careerHighlights.length > 0) {
    lines.push('', '= Career Highlights', '');
    for (const item of careerHighlights) {
      lines.push(`- *${typstEscape(item.lead)}:* ${typstEscape(item.text)}`);
    }
  }

  if (skills.length > 0) {
    lines.push('', '= Core Technical Stack', '');
    skills.forEach((group, idx) => {
      const suffix = idx < skills.length - 1 ? ' \\' : '';
      const kwList = group.keywords.map(formatTypstSkillToken).join(', ');
      lines.push(`*${typstEscape(group.name)}:* ${kwList}${suffix}`);
    });
  }

  if (work.length > 0) {
    lines.push('', '= Professional Experience', '');
    for (const role of work) {
      const period = formatShortPeriod(role.startDate, role.endDate);
      lines.push('#block(breakable: false, width: 100%, above: 2.2pt, below: 6.5pt)[');
      lines.push(
        `  *${typstEscape(role.organization)}* | _${typstEscape(role.position)}_ #h(1fr) ${typstEscape(period)}`,
      );
      for (const bullet of role.highlights ?? []) {
        lines.push(`  ${formatTypstBullet(bullet)}`);
      }
      lines.push(']');
    }
  }

  const pdfProjects = projects.filter((project) => project.includeInPdf !== false);
  if (pdfProjects.length > 0) {
    lines.push('', '= Technical Projects', '');
    for (const project of pdfProjects) {
      const period = formatShortPeriod(project.startDate, project.endDate);
      lines.push('#block(breakable: false, width: 100%, above: 2.2pt, below: 6.5pt)[');
      lines.push(`  *${typstEscape(project.name)}* #h(1fr) ${typstEscape(period)}`);
      for (const bullet of project.highlights ?? []) {
        lines.push(`  ${formatTypstBullet(bullet)}`);
      }
      lines.push(']');
    }
  }

  if (education.length > 0) {
    lines.push('', '= Education', '');
    education.forEach((edu, idx) => {
      const isLast = idx === education.length - 1;
      const above = isLast ? '1pt' : '1.5pt';
      const below = isLast ? '1pt' : '4.5pt';
      const period = formatShortPeriod(edu.startDate, edu.endDate);
      const gpaSegment = edu.gpa ? ` | GPA: ${typstEscape(edu.gpa)}` : '';
      const rightSegment = [period, edu.location].filter(Boolean).map(typstEscape).join(' | ');
      lines.push(`#block(breakable: false, width: 100%, above: ${above}, below: ${below})[`);
      lines.push(
        `  *${typstEscape(formatTypstDegree(edu.degree))}*, _${typstEscape(edu.institution)}_${gpaSegment} #h(1fr) ${rightSegment}`,
      );
      lines.push(']');
    });
  }

  return `${lines.join('\n')}\n`;
}

function compileWithLocalTypst(typstSource, outputPath) {
  const typstBin = resolveTypstBinary();
  if (!typstBin) {
    throw new Error(
      'Typst compiler not found. Install typst (e.g. ~/.local/bin/typst) or pass --engine tex.',
    );
  }

  const staging = mkdtempSync(join(tmpdir(), 'portfolio-resume-typst-'));
  try {
    const typFile = join(staging, 'resume.typ');
    const renderedPdf = join(staging, 'resume.pdf');
    writeFileSync(typFile, typstSource, 'utf8');

    const res = spawnSync(typstBin, ['compile', typFile, renderedPdf], {
      cwd: staging,
      encoding: 'utf8',
      timeout: 120_000,
    });

    if (res.status !== 0 || !existsSync(renderedPdf)) {
      throw new Error(
        `Typst compilation failed (exit ${res.status}):\n${res.stderr || res.stdout}`,
      );
    }

    mkdirSync(dirname(outputPath), { recursive: true });
    const tempOut = `${outputPath}.tmp-${process.pid}`;
    copyFileSync(renderedPdf, tempOut);
    renameSync(tempOut, outputPath);
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

function compileWithCurator(curatorDir, jobResume, outputPath) {
  const curatorRoot = resolve(curatorDir);
  const venvPython = join(curatorRoot, '.venv', 'bin', 'python');
  const pythonBin = existsSync(venvPython) ? venvPython : which('python3');
  if (!pythonBin) {
    throw new Error(`No Python interpreter found for curator at ${curatorRoot}`);
  }

  const staging = mkdtempSync(join(tmpdir(), 'portfolio-resume-curator-'));
  try {
    const jsonPath = join(staging, 'portfolio_resume.json');
    writeFileSync(jsonPath, `${JSON.stringify(jobResume, null, 2)}\n`, 'utf8');

    const pyCode = [
      'import json, sys',
      'from pathlib import Path',
      'from leads.materials import job_resume_renderer, resume_quality',
      'payload = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))',
      'out_dir = sys.argv[2]',
      'pdf_path, tex_path = job_resume_renderer.render_job_resume(payload, out_dir, filename="Resume_Ruchir_Attri")',
      'expected_urls = [',
      '    f["text"]',
      '    for s in payload.get("sections", []) if s.get("kind") == "identity"',
      '    for f in s.get("content", {}).get("fields", [])',
      '    if str(f.get("label", "")).lower() in {"github", "linkedin", "portfolio", "website", "url"} and f.get("text")',
      ']',
      'prose = resume_quality.audit_resume(payload)',
      'pdf_findings = resume_quality.check_pdf_ats_extraction(pdf_path, expected_urls=expected_urls)',
      'all_findings = [',
      '    {"severity": f.severity, "code": f.code, "message": f.message}',
      '    for f in (*prose, *pdf_findings)',
      ']',
      'print(json.dumps({"pdf_path": pdf_path, "tex_path": tex_path, "findings": all_findings}))',
    ].join('\n');

    const env = {
      ...process.env,
      PYTHONPATH: join(curatorRoot, 'src'),
      PYTHON_DOTENV_DISABLED: '1',
      UV_NO_ENV_FILE: '1',
    };

    const result = spawnSync(pythonBin, ['-c', pyCode, jsonPath, staging], {
      cwd: curatorRoot,
      env,
      encoding: 'utf8',
      timeout: 120_000,
    });

    if (result.status !== 0) {
      throw new Error(
        `Resume curator rendering failed (exit ${result.status}): ${result.stderr || result.stdout}`,
      );
    }

    const parsed = JSON.parse(result.stdout.trim().split('\n').at(-1));
    const highFindings = (parsed.findings ?? []).filter((f) => f.severity === 'high');
    if (highFindings.length > 0) {
      throw new Error(
        `Resume curator quality gate rejected output: ${JSON.stringify(highFindings)}`,
      );
    }

    mkdirSync(dirname(outputPath), { recursive: true });
    const tempOut = `${outputPath}.tmp-${process.pid}`;
    copyFileSync(parsed.pdf_path, tempOut);
    renameSync(tempOut, outputPath);
    return parsed.findings ?? [];
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

function compileWithLocalTex(texSource, outputPath) {
  const xelatex = which('xelatex');
  const tectonic = which('tectonic');
  if (!xelatex && !tectonic) {
    throw new Error(
      'No LaTeX compiler (xelatex or tectonic) found locally. Install texlive-xetex + fonts-liberation2, or pass --curator-dir <path> / --emit-tex <path>.',
    );
  }

  const staging = mkdtempSync(join(tmpdir(), 'portfolio-resume-tex-'));
  try {
    const texFile = join(staging, 'resume.tex');
    writeFileSync(texFile, texSource, 'utf8');

    const cmd = xelatex || tectonic;
    const args = xelatex
      ? ['-no-shell-escape', '-interaction=nonstopmode', '-halt-on-error', 'resume.tex']
      : ['-X', 'compile', '--untrusted', '--only-cached', 'resume.tex'];

    const res = spawnSync(cmd, args, {
      cwd: staging,
      encoding: 'utf8',
      timeout: 120_000,
      env: {
        PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin',
        LANG: 'C.UTF-8',
        HOME: staging,
        XDG_CACHE_HOME: process.env.XDG_CACHE_HOME || join(process.env.HOME || '', '.cache'),
        TMPDIR: staging,
        openin_any: 'p',
        openout_any: 'p',
        shell_escape: 'f',
      },
    });

    const renderedPdf = join(staging, 'resume.pdf');
    if (res.status !== 0 || !existsSync(renderedPdf)) {
      const logPath = join(staging, 'resume.log');
      const logTail = existsSync(logPath)
        ? readFileSync(logPath, 'utf8').slice(-1500)
        : res.stderr || res.stdout;
      throw new Error(`LaTeX compilation failed:\n${logTail}`);
    }

    mkdirSync(dirname(outputPath), { recursive: true });
    const tempOut = `${outputPath}.tmp-${process.pid}`;
    copyFileSync(renderedPdf, tempOut);
    renameSync(tempOut, outputPath);
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

function parseArgs(argv) {
  const opts = {
    outputPath: DEFAULT_OUTPUT_PATH,
    curatorDir: process.env.RESUME_CURATOR_DIR || '',
    engine: 'typst',
    emitJson: '',
    emitTex: '',
    emitTyp: '',
    fontSize: 10,
    margins: 'standard',
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--output' && argv[i + 1]) {
      opts.outputPath = resolve(ROOT_DIR, argv[++i]);
    } else if (arg === '--curator-dir' && argv[i + 1]) {
      opts.curatorDir = argv[++i];
    } else if (arg === '--engine' && argv[i + 1]) {
      opts.engine = argv[++i];
    } else if (arg === '--emit-json' && argv[i + 1]) {
      opts.emitJson = argv[++i];
    } else if (arg === '--emit-tex' && argv[i + 1]) {
      opts.emitTex = argv[++i];
    } else if (arg === '--emit-typ' && argv[i + 1]) {
      opts.emitTyp = argv[++i];
    } else if (arg === '--font-size' && argv[i + 1]) {
      opts.fontSize = Number.parseInt(argv[++i], 10);
    } else if (arg === '--margins' && argv[i + 1]) {
      opts.margins = argv[++i];
    } else {
      throw new Error(`Unrecognized argument: ${arg}`);
    }
  }

  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const typstSource = renderPortfolioTypst(RESUME);

  if (opts.emitTyp) {
    if (opts.emitTyp === '-') {
      process.stdout.write(typstSource);
    } else {
      mkdirSync(dirname(resolve(ROOT_DIR, opts.emitTyp)), { recursive: true });
      writeFileSync(resolve(ROOT_DIR, opts.emitTyp), typstSource, 'utf8');
    }
  }

  if (opts.emitJson || opts.emitTex || opts.curatorDir || opts.engine === 'tex') {
    const jobResume = buildPortfolioJobResume(RESUME, {
      fontSize: opts.fontSize,
      margins: opts.margins,
    });

    if (opts.emitJson) {
      const jsonOut = `${JSON.stringify(jobResume, null, 2)}\n`;
      if (opts.emitJson === '-') {
        process.stdout.write(jsonOut);
      } else {
        mkdirSync(dirname(resolve(ROOT_DIR, opts.emitJson)), { recursive: true });
        writeFileSync(resolve(ROOT_DIR, opts.emitJson), jsonOut, 'utf8');
      }
    }

    const texSource = renderJobResumeLatex(jobResume);
    if (opts.emitTex) {
      if (opts.emitTex === '-') {
        process.stdout.write(texSource);
      } else {
        mkdirSync(dirname(resolve(ROOT_DIR, opts.emitTex)), { recursive: true });
        writeFileSync(resolve(ROOT_DIR, opts.emitTex), texSource, 'utf8');
      }
    }

    if (opts.emitJson || opts.emitTex || opts.emitTyp) {
      return;
    }

    if (opts.curatorDir) {
      const findings = compileWithCurator(opts.curatorDir, jobResume, opts.outputPath);
      console.log(
        `Generated sanitized public resume PDF via resume curator at ${opts.outputPath} (${findings.length} quality note(s)).`,
      );
      return;
    }

    compileWithLocalTex(texSource, opts.outputPath);
    console.log(`Generated sanitized public resume PDF via LaTeX at ${opts.outputPath}.`);
    return;
  }

  if (opts.emitTyp) {
    return;
  }

  compileWithLocalTypst(typstSource, opts.outputPath);
  console.log(`Generated sanitized public resume PDF via Typst at ${opts.outputPath}.`);
}

main();
