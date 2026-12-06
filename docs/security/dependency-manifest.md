# Dependency Manifest

All direct dependencies are pinned to exact versions in `package.json`, installed under `.npmrc` (`ignore-scripts=true`, `min-release-age=7`, `save-exact=true`, `audit=true`, `strict-ssl=true`), and verified via `scripts/vet-package.mjs` and `scripts/verify-lockfile.mjs`.

## Direct runtime and build dependencies

| Package                                  | Version  | Published  | License | SLSA provenance | Install scripts | Justification                                                    |
| ---------------------------------------- | -------- | ---------- | ------- | --------------- | --------------- | ---------------------------------------------------------------- |
| `astro`                                  | `7.4.13` | 2026-11-18 | MIT     | SLSA            | none            | Static site generator with native CSP and Content Layer          |
| `@astrojs/react`                         | `7.1.9`  | 2026-11-13 | MIT     | SLSA            | none            | Island hydration for interactive UI primitives                   |
| `@astrojs/mdx`                           | `8.1.6`  | 2026-11-13 | MIT     | SLSA            | none            | Authoring format for project case studies                        |
| `@astrojs/sitemap`                       | `3.7.6`  | 2026-11-18 | MIT     | SLSA            | none            | Static sitemap generation with `/design-system/` excluded        |
| `@astrojs/rss`                           | `4.0.19` | 2026-06-30 | MIT     | SLSA            | none            | RSS feed generation for flagship project entries                 |
| `tailwindcss`                            | `4.3.5`  | 2026-11-06 | MIT     | SLSA            | none            | CSS utility compiler for design tokens and layout                |
| `@tailwindcss/vite`                      | `4.3.5`  | 2026-11-06 | MIT     | SLSA            | none            | Vite integration for Tailwind CSS v4                             |
| `react`                                  | `19.3.1` | 2026-10-14 | MIT     | SLSA            | none            | Runtime for accessible dialog and search islands                 |
| `react-dom`                              | `19.3.1` | 2026-10-14 | MIT     | SLSA            | none            | DOM renderer for React islands                                   |
| `@radix-ui/react-dialog`                 | `1.3.1`  | 2026-10-12 | MIT     | SLSA            | none            | Accessible keyboard-managed dialog primitive for command palette |
| `@fontsource-variable/newsreader`        | `5.3.0`  | 2026-07-19 | OFL-1.1 | SLSA            | none            | Self-hosted variable serif display typeface                      |
| `@fontsource-variable/plus-jakarta-sans` | `5.3.0`  | 2026-07-19 | OFL-1.1 | SLSA            | none            | Self-hosted variable UI and body sans typeface                   |
| `@fontsource-variable/jetbrains-mono`    | `5.3.0`  | 2026-07-19 | OFL-1.1 | SLSA            | none            | Self-hosted variable monospace typeface for code and metadata    |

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
| `prettier-plugin-astro` | `1.1.2`   | 2026-10-23 | MIT        | SLSA            | none            | Astro file formatting support                                   |
| `@types/react`          | `19.3.3`  | 2026-11-25 | MIT        | none            | none            | TypeScript declarations for React 19                            |
| `@types/react-dom`      | `19.3.0`  | 2026-09-09 | MIT        | none            | none            | TypeScript declarations for React DOM 19                        |
| `playwright-core`       | `1.65.1`  | 2026-11-13 | Apache-2.0 | SLSA            | none            | Headless browser automation for QA against local Chromium/Brave |
| `axe-core`              | `4.14.1`  | 2026-11-16 | MPL-2.0    | SLSA            | none            | Automated WCAG 2.1 AA accessibility checks in browser QA        |

## Omitted packages

- `motion`: omitted because native CSS transitions and View Transitions cover motion needs with zero extra runtime dependency.
- `satori` and `@resvg/resvg-js`: omitted because Open Graph image capture uses Playwright via `scripts/generate-og.mjs`, avoiding native WASM/N-API image rendering dependencies in the site bundle.

## Transitive lockfile notes

- **Lockfile entries**: `557` non-root entries in `package-lock.json` (`lockfileVersion: 3`), including `6` optional bundled dependencies inside `@tailwindcss/oxide-wasm32-wasi`'s verified tarball (`inBundle: true`). On Linux, `447` packages are installed and every one passes `npm audit signatures` (`184` with verified attestations).
- **Transitive `hasInstallScript: true`**: `fsevents@2.3.3` is the sole lockfile entry with `hasInstallScript: true`. It is an optional macOS-only file watcher (`os: ["darwin"]`, `optional: true`) pulled transitively by Vite/Chokidar. It is never installed on Linux and its script execution is blocked on all platforms by `ignore-scripts=true` in `.npmrc`. It is allowlisted by exact version (`fsevents@2.3.3`) in `scripts/verify-lockfile.mjs`.
- **Security patch override (`cross-spawn@7.1.2`)**: `eslint@10.16.0` depends on `cross-spawn@^7.0.6`. Under `min-release-age=7`, npm initially resolved `cross-spawn@7.0.6`, which carries three critical Windows command-injection advisories (`GHSA-ghv9-86vm-4v8m`, `GHSA-m6qr-m48x-3xhh`, `GHSA-w3gc-668g-rf8f`). We pinned `"overrides": { "cross-spawn": "7.1.2" }` (the official `7x` fix published 2026-11-29 by maintainer `satazor`, MIT, zero install scripts) using a one-time `--min-release-age=6` lockfile update while keeping `.npmrc` at `min-release-age=7`.
- **Low-severity dev-only advisory (`minimatch@11.0.9`)**: `eslint` and `typescript-eslint` pull `minimatch@11.0.9` (`GHSA-3924-r96c-gp9w`, low severity). The fix (`11.0.10`, published 2026-11-30) is held back by the 7-day release cooldown and will be updated by Dependabot once the cooldown elapses.
- **Build-time-only `LGPL-3.0-or-later` (`@img/sharp-libvips-*@1.3.4`)**: Astro 7's built-in image optimization pipeline pulls prebuilt `libvips` binaries (`@img/sharp-libvips-*`) under `LGPL-3.0-or-later` for static build-time AVIF/WebP conversion only; none of those binaries ship to `dist/`. Strong-copyleft licenses (`GPL-*`, `AGPL-*`) remain strictly denied in `dependency-review`.
