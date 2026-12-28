# Dependency Manifest

All direct dependencies are pinned to exact versions in `package.json`, installed under `.npmrc` (`ignore-scripts=true`, `min-release-age=7`, `save-exact=true`, `audit=true`, `strict-ssl=true`), and verified via `scripts/vet-package.mjs` and `scripts/verify-lockfile.mjs`.

## Direct runtime and build dependencies

| Package                                  | Version  | Published  | License    | SLSA provenance | Install scripts | Justification                                                          |
| ---------------------------------------- | -------- | ---------- | ---------- | --------------- | --------------- | ---------------------------------------------------------------------- |
| `astro`                                  | `7.4.13` | 2026-11-18 | MIT        | SLSA            | none            | Static site generator with native CSP and Content Layer                |
| `@astrojs/mdx`                           | `8.1.6`  | 2026-11-13 | MIT        | SLSA            | none            | Authoring format for project case studies                              |
| `@astrojs/sitemap`                       | `3.7.6`  | 2026-11-18 | MIT        | SLSA            | none            | Static sitemap generation with `/design-system/` excluded              |
| `@astrojs/rss`                           | `4.0.19` | 2026-06-30 | MIT        | SLSA            | none            | RSS feed generation for flagship project entries                       |
| `tailwindcss`                            | `4.3.5`  | 2026-11-06 | MIT        | SLSA            | none            | CSS utility compiler for design tokens and layout                      |
| `@tailwindcss/vite`                      | `4.3.5`  | 2026-11-06 | MIT        | SLSA            | none            | Vite integration for Tailwind CSS v4                                   |
| `@fontsource-variable/newsreader`        | `5.3.0`  | 2026-07-19 | OFL-1.1    | SLSA            | none            | Self-hosted variable serif display typeface                            |
| `@fontsource-variable/plus-jakarta-sans` | `5.3.0`  | 2026-07-19 | OFL-1.1    | SLSA            | none            | Self-hosted variable UI and body sans typeface                         |
| `@fontsource-variable/jetbrains-mono`    | `5.3.0`  | 2026-07-19 | OFL-1.1    | SLSA            | none            | Self-hosted variable monospace typeface for code and metadata          |
| `@tensorflow/tfjs-core`                  | `4.22.0` | 2024-10-21 | Apache-2.0 | none            | none            | Lazy-loaded client-side tensor runtime for CIE LAB colorization lab    |
| `@tensorflow/tfjs-converter`             | `4.22.0` | 2024-10-21 | Apache-2.0 | none            | none            | Lazy-loaded TF.js GraphModel loader for quantized colorization weights |
| `@tensorflow/tfjs-backend-webgl`         | `4.22.0` | 2024-10-21 | Apache-2.0 | none            | none            | Lazy-loaded WebGL2 GPU inference backend (zero WASM / zero CSP change) |
| `@tensorflow/tfjs-backend-cpu`           | `4.22.0` | 2024-10-21 | Apache-2.0 | none            | none            | Lazy-loaded CPU fallback backend when WebGL2 is unavailable            |

## Direct development dependencies

| Package                 | Version   | Published  | License    | SLSA provenance | Install scripts | Justification                                                   |
| ----------------------- | --------- | ---------- | ---------- | --------------- | --------------- | --------------------------------------------------------------- |
| `@astrojs/check`        | `0.9.12`  | 2026-10-21 | MIT        | SLSA            | none            | Type and template diagnostics via `astro check`                 |
| `pagefind`              | `1.6.0`   | 2026-11-01 | MIT        | SLSA            | none            | Static full-text search index built from `dist/`                |
| `typescript`            | `6.0.3`   | 2026-04-16 | Apache-2.0 | none            | none            | Strict static type checking                                     |
| `eslint`                | `10.16.0` | 2026-11-27 | MIT        | none            | none            | Flat-config JavaScript and TypeScript linter                    |
| `@eslint/js`            | `10.0.1`  | 2026-02-06 | MIT        | none            | none            | Recommended ESLint core ruleset                                 |
| `typescript-eslint`     | `8.74.0`  | 2026-11-23 | MIT        | SLSA            | none            | TypeScript parser and rules for ESLint flat config              |
| `eslint-plugin-astro`   | `3.2.3`   | 2026-11-28 | MIT        | SLSA            | none            | Astro component linting rules                                   |
| `prettier`              | `3.10.1`  | 2026-11-12 | MIT        | none            | none            | Code formatting enforcement                                     |
| `prettier-plugin-astro` | `1.1.2`   | 2026-10-23 | MIT        | none            | none            | Astro file formatting support                                   |
| `playwright-core`       | `1.65.1`  | 2026-11-13 | Apache-2.0 | SLSA            | none            | Headless browser automation for QA against local Chromium/Brave |
| `axe-core`              | `4.14.1`  | 2026-11-16 | MPL-2.0    | SLSA            | none            | Automated WCAG 2.1 AA accessibility checks in browser QA        |

## Isolated CI deployment tooling (`tools/cf-cli`)

`tools/cf-cli/package.json` and `tools/cf-cli/package-lock.json` pin the Cloudflare deployment CLI separately from the root site dependencies. The toolset is not installed into the repository working tree; CI copies both manifests into `${RUNNER_TEMP}/cf-cli` and installs with `npm ci --ignore-scripts --no-audit --no-fund --strict-ssl=true`. `scripts/verify-lockfile.mjs` audits `tools/cf-cli/package-lock.json` alongside the root `package-lock.json`.

| Package | Version | Published  | License           | SLSA provenance | Install scripts | Justification                                                                |
| ------- | ------- | ---------- | ----------------- | --------------- | --------------- | ---------------------------------------------------------------------------- |
| `cf`    | `1.2.0` | 2026-12-18 | MIT OR Apache-2.0 | SLSA            | none            | Cloudflare Workers CLI for dry-run validation and live Worker/asset delivery |

## Omitted packages

- `@astrojs/react`, `react`, `react-dom`, `@radix-ui/react-dialog`: removed and replaced with native HTML `<dialog>` elements and static ES modules inside `src/components/interactive/`, cutting initial decoded JS per page from ~256 KB to under 10 KB.
- `motion`: omitted because native CSS transitions and View Transitions cover motion needs with zero extra runtime dependency.
- `satori` and `@resvg/resvg-js`: omitted because Open Graph image capture uses Playwright via `scripts/generate-og.mjs`, avoiding native WASM/N-API image rendering dependencies in the site bundle.

## Transitive lockfile notes

- **Root lockfile `hasInstallScript: true` (`fsevents@2.3.3`)**: `fsevents@2.3.3` is the sole entry in root `package-lock.json` with `hasInstallScript: true`. It is an optional macOS-only file watcher (`os: ["darwin"]`, `optional: true`) pulled transitively by Vite/Chokidar. It is never installed on Linux and its script execution is blocked on all platforms by `ignore-scripts=true` in `.npmrc`. It is allowlisted by exact version, tarball URL, SHA-512 integrity, optionality, and OS constraint inside the root `package-lock.json` scope of `scripts/verify-lockfile.mjs`.
- **Isolated `tools/cf-cli` lockfile `hasInstallScript: true` (`workerd@1.20261217.1`)**: `workerd@1.20261217.1` (published 2026-12-18, Apache-2.0, SLSA provenance) is the sole entry in `tools/cf-cli/package-lock.json` with `hasInstallScript: true` (`postinstall`). It is pulled transitively by `cf@1.2.0` via `miniflare@5.20261217.1` and `@cloudflare/runtime-types@1.0.8`. Its `postinstall` script never runs because CI installs into `${RUNNER_TEMP}/cf-cli` with `npm ci --ignore-scripts --no-audit --no-fund --strict-ssl=true`. It is allowlisted by exact version, tarball URL, and SHA-512 integrity strictly inside the `tools/cf-cli/package-lock.json` scope of `scripts/verify-lockfile.mjs` and remains rejected in root `package-lock.json`.
- **Security patch override (`cross-spawn@7.1.2`)**: `eslint@10.16.0` depends on `cross-spawn@^7.0.6`. Under `min-release-age=7`, npm initially resolved `cross-spawn@7.0.6`, which carries three critical Windows command-injection advisories (`GHSA-ghv9-86vm-4v8m`, `GHSA-m6qr-m48x-3xhh`, `GHSA-w3gc-668g-rf8f`). We pinned `"overrides": { "cross-spawn": "7.1.2" }` (the official `7x` fix published 2026-11-29 by maintainer `satazor`, MIT, zero install scripts).
- **Security patch override (`css-what@8.1.0`)**: `astro@7.4.13` -> `svgo` -> `css-select` depends on `css-what`. Prior versions (`<8.1.0`) carry three moderate advisories (`GHSA-4x64-245j-54h4`, `GHSA-2xp8-p559-r942`, `GHSA-9j36-46c5-8qff`). We pinned `"overrides": { "css-what": "8.1.0" }` (published 2026-12-02, BSD-2-Clause, SLSA provenance, zero install scripts, vetted via `scripts/vet-package.mjs`).
- **Security patch override (`domutils@4.1.2`)**: `astro@7.4.13` -> `svgo` -> `css-select` depends on `domutils`. Prior versions (`<=4.0.2`) carry six moderate/high DoS advisories (`GHSA-42h4-gpjh-8xhf`, `GHSA-qx47-vpjg-465w`, `GHSA-f3vc-4w2g-4762`, `GHSA-5pwf-qwq7-cwxj`, `GHSA-pvqx-4ghw-x6gp`, `GHSA-67qx-9g9r-35qr`). We pinned `"overrides": { "domutils": "4.1.2" }` (published 2026-12-04, BSD-2-Clause, SLSA provenance, zero install scripts, vetted via `scripts/vet-package.mjs`).
- **Build-time-only `LGPL-3.0-or-later` (`@img/sharp-libvips-*@1.3.4`)**: Astro 7's built-in image optimization pipeline pulls prebuilt `libvips` binaries (`@img/sharp-libvips-*`) under `LGPL-3.0-or-later` for static build-time AVIF/WebP conversion only; none of those binaries ship to `dist/`. Strong-copyleft licenses (`GPL-*`, `AGPL-*`) remain strictly denied in `dependency-review`.
