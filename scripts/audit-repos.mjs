import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const DEFAULT_LOCAL_DENYLIST = resolve(process.cwd(), '.repo-denylist.local.json');

function parseArgs(argv) {
  let scanDir = resolve(process.cwd(), '..');
  let outPath = null;
  let denylistPath = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dir') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        console.error('Missing path after --dir');
        process.exit(1);
      }
      scanDir = resolve(process.cwd(), next);
      i += 1;
    } else if (arg === '--out') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        console.error('Missing path after --out');
        process.exit(1);
      }
      outPath = resolve(process.cwd(), next);
      i += 1;
    } else if (arg === '--denylist') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        console.error('Missing path after --denylist');
        process.exit(1);
      }
      denylistPath = resolve(process.cwd(), next);
      i += 1;
    } else {
      console.error(`Unrecognized argument: ${arg}`);
      process.exit(1);
    }
  }

  return { scanDir, outPath, denylistPath };
}

function loadDenylist(denylistPath) {
  const entries = new Set();
  const paths = [];
  if (denylistPath) {
    paths.push(denylistPath);
  }
  if (existsSync(DEFAULT_LOCAL_DENYLIST)) {
    paths.push(DEFAULT_LOCAL_DENYLIST);
  }

  for (const filePath of paths) {
    if (!existsSync(filePath)) {
      console.error(`Denylist file not found: ${filePath}`);
      process.exit(1);
    }
    const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
    if (!Array.isArray(parsed)) {
      console.error(`Denylist file must contain a JSON array of strings: ${filePath}`);
      process.exit(1);
    }
    for (const item of parsed) {
      if (typeof item === 'string' && item.trim()) {
        entries.add(item.trim().toLowerCase());
      }
    }
  }

  return entries;
}

function parseGitHubNwo(remoteUrl) {
  const trimmed = remoteUrl.trim();
  const sshMatch = trimmed.match(
    /^git@github\.com:([A-Za-z0-9][A-Za-z0-9_.-]*)\/([A-Za-z0-9][A-Za-z0-9_.-]*?)(?:\.git)?$/i,
  );
  if (sshMatch) {
    return `${sshMatch[1]}/${sshMatch[2]}`;
  }
  const httpsMatch = trimmed.match(
    /^https?:\/\/(?:[^@]+@)?github\.com\/([A-Za-z0-9][A-Za-z0-9_.-]*)\/([A-Za-z0-9][A-Za-z0-9_.-]*?)(?:\.git)?\/?$/i,
  );
  if (httpsMatch) {
    return `${httpsMatch[1]}/${httpsMatch[2]}`;
  }
  return null;
}

function runCommand(command, args) {
  try {
    return execFileSync(command, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

function isUnmodifiedFork(nwo) {
  const raw = runCommand('gh', ['api', `repos/${nwo}`]);
  if (!raw) {
    return true;
  }
  try {
    const repo = JSON.parse(raw);
    const parentFull = repo.parent?.full_name;
    const parentBranch = repo.parent?.default_branch;
    const forkOwner = repo.owner?.login;
    const forkBranch = repo.default_branch;
    if (!parentFull || !parentBranch || !forkOwner || !forkBranch) {
      return true;
    }
    const compareRaw = runCommand('gh', [
      'api',
      `repos/${parentFull}/compare/${parentBranch}...${forkOwner}:${forkBranch}`,
      '--jq',
      '.ahead_by',
    ]);
    const aheadBy = Number.parseInt(compareRaw ?? '0', 10);
    return !Number.isFinite(aheadBy) || aheadBy <= 0;
  } catch {
    return true;
  }
}

function escapeCell(value) {
  return String(value ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim();
}

function formatMarkdownTable(repos) {
  const lines = [
    '# Public Repository Audit',
    '',
    `Generated: ${new Date().toISOString().slice(0, 10)} (${repos.length} public ${repos.length === 1 ? 'repository' : 'repositories'})`,
    '',
    '| Repository | Language | Stars | Last Push | Description | Homepage |',
    '| --- | --- | ---: | --- | --- | --- |',
  ];

  for (const repo of repos) {
    const nameLink = `[${escapeCell(repo.nameWithOwner)}](${repo.url})`;
    const language = escapeCell(repo.primaryLanguage?.name || '-');
    const stars = Number.isFinite(repo.stargazerCount) ? String(repo.stargazerCount) : '0';
    const pushed = repo.pushedAt ? String(repo.pushedAt).slice(0, 10) : '-';
    const description = escapeCell(repo.description || '-');
    const homepage = repo.homepageUrl ? `[link](${repo.homepageUrl})` : '-';
    lines.push(
      `| ${nameLink} | ${language} | ${stars} | ${pushed} | ${description} | ${homepage} |`,
    );
  }

  return `${lines.join('\n')}\n`;
}

function main() {
  const { scanDir, outPath, denylistPath } = parseArgs(process.argv.slice(2));
  if (!existsSync(scanDir) || !statSync(scanDir).isDirectory()) {
    console.error(`Scan directory not found: ${scanDir}`);
    process.exit(1);
  }

  const denylist = loadDenylist(denylistPath);
  const seenNwo = new Set();
  const publicRepos = [];

  for (const entry of readdirSync(scanDir)) {
    const candidateDir = join(scanDir, entry);
    let stat;
    try {
      stat = statSync(candidateDir);
    } catch {
      continue;
    }
    if (!stat.isDirectory() || !existsSync(join(candidateDir, '.git'))) {
      continue;
    }

    const remoteUrl = runCommand('git', ['-C', candidateDir, 'remote', 'get-url', 'origin']);
    if (!remoteUrl) {
      continue;
    }

    const nwo = parseGitHubNwo(remoteUrl);
    if (!nwo) {
      continue;
    }

    const nwoLower = nwo.toLowerCase();
    const repoNameLower = nwoLower.split('/')[1] ?? '';
    if (seenNwo.has(nwoLower) || denylist.has(nwoLower) || denylist.has(repoNameLower)) {
      continue;
    }
    seenNwo.add(nwoLower);

    const viewRaw = runCommand('gh', [
      'repo',
      'view',
      nwo,
      '--json',
      'visibility,nameWithOwner,url,description,pushedAt,stargazerCount,primaryLanguage,isFork,homepageUrl',
    ]);
    if (!viewRaw) {
      continue;
    }

    let meta;
    try {
      meta = JSON.parse(viewRaw);
    } catch {
      continue;
    }

    if (meta.visibility !== 'PUBLIC') {
      continue;
    }

    if (meta.isFork === true && isUnmodifiedFork(meta.nameWithOwner)) {
      continue;
    }

    publicRepos.push(meta);
  }

  publicRepos.sort(
    (a, b) => Date.parse(String(b.pushedAt ?? 0)) - Date.parse(String(a.pushedAt ?? 0)),
  );

  const markdown = formatMarkdownTable(publicRepos);
  if (outPath) {
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, markdown, 'utf8');
    console.log(`Wrote public repository audit (${publicRepos.length} repos) to ${outPath}.`);
  } else {
    process.stdout.write(markdown);
  }
}

main();
