import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ALLOWED_REGISTRY_PREFIX = 'https://registry.npmjs.org/';

// Keep exact name@version pins with resolved URL, integrity, optionality, and OS constraints
// scoped per lockfile only for reviewed transitive packages documented in
// docs/security/dependency-manifest.md.
// Execution remains blocked at install time by ignore-scripts=true (.npmrc / --ignore-scripts).
const LOCKFILE_TARGETS = [
  {
    relativePath: 'package-lock.json',
    allowedInstallScripts: new Map([
      [
        'fsevents@2.3.3',
        {
          resolved: 'https://registry.npmjs.org/fsevents/-/fsevents-2.3.3.tgz',
          integrity:
            'sha512-5xoDfX+fL7faATnagmWPpbFtwh/R77WmMMqqHGS65C3vvB0YHrgF+B1YmZ3441tMj5n63k0212XNoJwzlhffQw==',
          optional: true,
          os: ['darwin'],
        },
      ],
    ]),
  },
  {
    relativePath: 'tools/cf-cli/package-lock.json',
    allowedInstallScripts: new Map([
      [
        'workerd@1.20261217.1',
        {
          resolved: 'https://registry.npmjs.org/workerd/-/workerd-1.20261217.1.tgz',
          integrity:
            'sha512-J39scuU5NNaULJ3AeKl3zziWCGkP/hnKg3z5qUtukfPp/3rZoQpOyrDkc9y7FAEOPKvkP5t5A2bWP7WimtyNhg==',
          optional: false,
          os: undefined,
        },
      ],
    ]),
  },
];

function findEnclosingPackagePath(pkgPath, packages) {
  const parts = pkgPath.split('/node_modules/');
  while (parts.length > 1) {
    parts.pop();
    const parentPath = parts.join('/node_modules/');
    if (Object.hasOwn(packages, parentPath)) {
      return parentPath;
    }
  }
  return null;
}

function arraysEqual(a, b) {
  return (
    Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i])
  );
}

function osMatches(actual, expected) {
  if (expected === undefined) {
    return actual === undefined;
  }
  return arraysEqual(actual, expected);
}

function verifyLockfile(target) {
  const { relativePath, allowedInstallScripts } = target;
  const lockfilePath = resolve(process.cwd(), relativePath);
  const raw = readFileSync(lockfilePath, 'utf8');
  const lockfile = JSON.parse(raw);

  const errors = [];

  if (typeof lockfile.lockfileVersion !== 'number' || lockfile.lockfileVersion < 3) {
    errors.push(
      `${relativePath}: Expected lockfileVersion >= 3, got ${String(lockfile.lockfileVersion)}`,
    );
  }

  const packages = lockfile.packages;
  if (!packages || typeof packages !== 'object' || !Object.hasOwn(packages, '')) {
    errors.push(`${relativePath}: Lockfile is missing root packages[""] entry`);
  }

  let checkedCount = 0;
  let bundledCount = 0;
  const flaggedInstallScripts = [];

  for (const [pkgPath, meta] of Object.entries(packages ?? {})) {
    if (pkgPath === '') {
      continue;
    }

    if (meta.link === true) {
      errors.push(
        `${relativePath}: ${pkgPath}: local/workspace symlinked package (link=true) is disallowed`,
      );
      continue;
    }

    checkedCount += 1;

    if (meta.inBundle === true) {
      bundledCount += 1;
      const parentPath = findEnclosingPackagePath(pkgPath, packages);
      const parentMeta = parentPath ? packages[parentPath] : null;
      if (
        !parentMeta ||
        typeof parentMeta.resolved !== 'string' ||
        !parentMeta.resolved.startsWith(ALLOWED_REGISTRY_PREFIX) ||
        typeof parentMeta.integrity !== 'string' ||
        !parentMeta.integrity.startsWith('sha512-')
      ) {
        errors.push(
          `${relativePath}: ${pkgPath}: bundled dependency missing verified parent tarball`,
        );
      }
    } else {
      if (typeof meta.resolved !== 'string' || !meta.resolved.startsWith(ALLOWED_REGISTRY_PREFIX)) {
        errors.push(`${relativePath}: ${pkgPath}: invalid resolved URL (${String(meta.resolved)})`);
      }

      if (typeof meta.integrity !== 'string' || !meta.integrity.startsWith('sha512-')) {
        errors.push(
          `${relativePath}: ${pkgPath}: missing sha512 integrity hash (${String(meta.integrity)})`,
        );
      }
    }

    if (meta.hasInstallScript === true) {
      const realName =
        typeof meta.name === 'string' && meta.name.length > 0
          ? meta.name
          : pkgPath.replace(/^.*node_modules\//, '');
      const id = meta.version ? `${realName}@${meta.version}` : realName;
      flaggedInstallScripts.push(id);
      const allowed = allowedInstallScripts.get(id);
      if (
        !allowed ||
        meta.resolved !== allowed.resolved ||
        meta.integrity !== allowed.integrity ||
        Boolean(meta.optional) !== allowed.optional ||
        !osMatches(meta.os, allowed.os)
      ) {
        errors.push(
          `${relativePath}: ${pkgPath} (${id}): hasInstallScript=true does not match pinned allowlist entry`,
        );
      }
    }
  }

  if (checkedCount === 0) {
    errors.push(`${relativePath}: Lockfile contains zero dependency entries`);
  }

  return {
    relativePath,
    lockfileVersion: lockfile.lockfileVersion,
    checkedCount,
    bundledCount,
    flaggedInstallScripts,
    errors,
  };
}

function main() {
  const results = LOCKFILE_TARGETS.map((target) => verifyLockfile(target));
  const errors = results.flatMap((result) => result.errors);
  const totalChecked = results.reduce((sum, result) => sum + result.checkedCount, 0);

  if (errors.length > 0) {
    console.error(
      `Lockfile verification failed (${errors.length} issue(s) across ${totalChecked} packages in ${results.length} lockfiles):`,
    );
    for (const issue of errors) {
      console.error(`  - ${issue}`);
    }
    process.exit(1);
  }

  for (const result of results) {
    console.log(
      `Lockfile verification passed (${result.relativePath}): lockfileVersion=${result.lockfileVersion}, ${result.checkedCount} lockfile entries (${result.bundledCount} bundled in verified parent tarballs), ${result.flaggedInstallScripts.length} allowlisted install-script package(s).`,
    );
  }
}

main();
