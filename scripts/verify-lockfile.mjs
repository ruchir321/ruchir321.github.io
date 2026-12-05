import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ALLOWED_REGISTRY_PREFIX = 'https://registry.npmjs.org/';

// Keep exact name@version pins with resolved URL, integrity, optionality, and OS constraints
// only for reviewed transitive packages documented in docs/security/dependency-manifest.md.
// Execution remains blocked at install time by ignore-scripts=true in .npmrc.
const ALLOWED_INSTALL_SCRIPTS = new Map([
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
]);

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

function main() {
  const lockfilePath = resolve(process.cwd(), 'package-lock.json');
  const raw = readFileSync(lockfilePath, 'utf8');
  const lockfile = JSON.parse(raw);

  const errors = [];

  if (typeof lockfile.lockfileVersion !== 'number' || lockfile.lockfileVersion < 3) {
    errors.push(`Expected lockfileVersion >= 3, got ${String(lockfile.lockfileVersion)}`);
  }

  const packages = lockfile.packages;
  if (!packages || typeof packages !== 'object' || !Object.hasOwn(packages, '')) {
    errors.push('Lockfile is missing root packages[""] entry');
  }

  let checkedCount = 0;
  let bundledCount = 0;
  const flaggedInstallScripts = [];

  for (const [pkgPath, meta] of Object.entries(packages ?? {})) {
    if (pkgPath === '') {
      continue;
    }

    if (meta.link === true) {
      errors.push(`${pkgPath}: local/workspace symlinked package (link=true) is disallowed`);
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
        errors.push(`${pkgPath}: bundled dependency missing verified parent tarball`);
      }
    } else {
      if (typeof meta.resolved !== 'string' || !meta.resolved.startsWith(ALLOWED_REGISTRY_PREFIX)) {
        errors.push(`${pkgPath}: invalid resolved URL (${String(meta.resolved)})`);
      }

      if (typeof meta.integrity !== 'string' || !meta.integrity.startsWith('sha512-')) {
        errors.push(`${pkgPath}: missing sha512 integrity hash (${String(meta.integrity)})`);
      }
    }

    if (meta.hasInstallScript === true) {
      const realName =
        typeof meta.name === 'string' && meta.name.length > 0
          ? meta.name
          : pkgPath.replace(/^.*node_modules\//, '');
      const id = meta.version ? `${realName}@${meta.version}` : realName;
      flaggedInstallScripts.push(id);
      const allowed = ALLOWED_INSTALL_SCRIPTS.get(id);
      if (
        !allowed ||
        meta.resolved !== allowed.resolved ||
        meta.integrity !== allowed.integrity ||
        Boolean(meta.optional) !== allowed.optional ||
        !arraysEqual(meta.os, allowed.os)
      ) {
        errors.push(
          `${pkgPath} (${id}): hasInstallScript=true does not match pinned ALLOWED_INSTALL_SCRIPTS entry`,
        );
      }
    }
  }

  if (checkedCount === 0) {
    errors.push('Lockfile contains zero dependency entries');
  }

  if (errors.length > 0) {
    console.error(
      `Lockfile verification failed (${errors.length} issue(s) across ${checkedCount} packages):`,
    );
    for (const issue of errors) {
      console.error(`  - ${issue}`);
    }
    process.exit(1);
  }

  console.log(
    `Lockfile verification passed: lockfileVersion=${lockfile.lockfileVersion}, ${checkedCount} lockfile entries (${bundledCount} bundled in verified parent tarballs), ${flaggedInstallScripts.length} allowlisted install-script package(s).`,
  );
}

main();
