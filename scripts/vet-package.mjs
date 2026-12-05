import { execFileSync } from 'node:child_process';

const MIN_AGE_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const ALLOWED_LICENSES = new Set([
  'MIT',
  'Apache-2.0',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'BSD-3-Clause-Clear',
  '0BSD',
  'CC0-1.0',
  'CC-BY-4.0',
  'BlueOak-1.0.0',
  'Unlicense',
  'OFL-1.1',
  'MPL-2.0',
  'Python-2.0',
  'Zlib',
]);

const LIFECYCLE_SCRIPTS = [
  'preinstall',
  'install',
  'postinstall',
  'preprepare',
  'prepare',
  'postprepare',
];

function parseArgs(argv) {
  let allowRecent = false;
  const specs = [];
  for (const arg of argv) {
    if (arg === '--allow-recent') {
      allowRecent = true;
    } else if (arg.startsWith('-')) {
      console.error(`Unrecognized flag: ${arg}`);
      process.exit(1);
    } else {
      specs.push(arg);
    }
  }
  return { allowRecent, specs };
}

function npmViewJson(spec, field) {
  const args = field ? ['view', spec, field, '--json'] : ['view', spec, '--json'];
  const raw = execFileSync('npm', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
  return raw ? JSON.parse(raw) : null;
}

function isAllowedLicense(license) {
  if (typeof license !== 'string' || !license.trim()) {
    return false;
  }
  const tokens = license
    .replace(/[()]/g, ' ')
    .split(/\s+(?:OR|AND|WITH)\s+/i)
    .map((token) => token.trim())
    .filter(Boolean);
  return tokens.length > 0 && tokens.every((token) => ALLOWED_LICENSES.has(token));
}

function getRepoUrl(repository) {
  if (!repository) {
    return 'none';
  }
  if (typeof repository === 'string') {
    return repository;
  }
  return repository.url || 'none';
}

function getMaintainers(maintainers) {
  if (!Array.isArray(maintainers) || maintainers.length === 0) {
    return 'none';
  }
  const names = maintainers.map((entry) => {
    if (typeof entry === 'string') {
      return entry.split(' ')[0];
    }
    return entry.name || entry.email || 'unknown';
  });
  return names.length <= 3
    ? names.join(', ')
    : `${names.slice(0, 3).join(', ')} (+${names.length - 3})`;
}

function vetSpec(spec, allowRecent) {
  const rawMeta = npmViewJson(spec);
  const meta = Array.isArray(rawMeta) ? rawMeta.at(-1) : rawMeta;
  if (!meta || !meta.name || !meta.version) {
    throw new Error(`Could not resolve metadata for ${spec}`);
  }

  let timeMap = meta.time;
  if (!timeMap || !timeMap[meta.version]) {
    timeMap = npmViewJson(meta.name, 'time');
  }

  const publishedIso = timeMap?.[meta.version] ?? null;
  const parsedMs = publishedIso ? Date.parse(publishedIso) : Number.NaN;
  const ageDays = Number.isFinite(parsedMs)
    ? Math.floor((Date.now() - parsedMs) / MS_PER_DAY)
    : null;

  const license =
    typeof meta.license === 'string'
      ? meta.license
      : typeof meta.license?.type === 'string'
        ? meta.license.type
        : 'UNKNOWN';

  const hasProvenance = Boolean(meta.dist?.attestations?.provenance);
  const scripts = meta.scripts ?? {};
  const foundScripts = LIFECYCLE_SCRIPTS.filter((name) => Boolean(scripts[name]));

  const failures = [];
  if (ageDays === null) {
    failures.push('missing or invalid publish timestamp');
  } else if (ageDays < MIN_AGE_DAYS && !allowRecent) {
    failures.push(`age ${ageDays}d < ${MIN_AGE_DAYS}d`);
  }
  if (meta.deprecated) {
    failures.push(`deprecated: ${String(meta.deprecated)}`);
  }
  if (!isAllowedLicense(license)) {
    failures.push(`disallowed license: ${license}`);
  }
  if (foundScripts.length > 0) {
    failures.push(`lifecycle scripts: ${foundScripts.join(', ')}`);
  }
  if (meta.gypfile === true) {
    failures.push('declares gypfile=true (implicit native build)');
  }

  return {
    package: `${meta.name}@${meta.version}`,
    published: publishedIso ? publishedIso.slice(0, 10) : 'unknown',
    ageDays: ageDays === null ? '?' : `${ageDays}d`,
    license,
    provenance: hasProvenance ? 'SLSA' : 'none',
    installScripts: foundScripts.length > 0 ? foundScripts.join(',') : 'none',
    maintainers: getMaintainers(meta.maintainers),
    repository: getRepoUrl(meta.repository),
    status: failures.length === 0 ? 'PASS' : `FAIL (${failures.join('; ')})`,
    failed: failures.length > 0,
  };
}

function main() {
  const { allowRecent, specs } = parseArgs(process.argv.slice(2));
  if (specs.length === 0) {
    console.error('Usage: node scripts/vet-package.mjs [--allow-recent] <pkg[@version]> [...]');
    process.exit(1);
  }

  const rows = [];
  let hasFailures = false;

  for (const spec of specs) {
    try {
      const result = vetSpec(spec, allowRecent);
      rows.push(result);
      if (result.failed) {
        hasFailures = true;
      }
    } catch (error) {
      hasFailures = true;
      rows.push({
        package: spec,
        published: 'error',
        ageDays: '?',
        license: '?',
        provenance: '?',
        installScripts: '?',
        maintainers: '?',
        repository: '?',
        status: `FAIL (${error instanceof Error ? error.message : String(error)})`,
      });
    }
  }

  const displayRows = rows.map(({ failed: _failed, ...rest }) => rest);
  console.table(displayRows);

  if (hasFailures) {
    process.exit(1);
  }
}

main();
