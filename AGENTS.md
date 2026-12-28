# Repository guide

Static portfolio for Ruchir Attri built with Astro 7, Tailwind CSS v4, native HTML `<dialog>` interactive controls, live HTML5 Canvas civic and ML instruments, MDX, and Pagefind.

## Commands

Run all commands from the repository root with Node 24+:

- `npm run dev` - start local Astro dev server
- `npm run check` - run `astro check` and `tsc --noEmit`
- `npm run lint` - run ESLint flat config across source and scripts
- `npm run format:check` - verify Prettier formatting (`npm run format` to write)
- `npm run build` - build static site (`dist/`), generate Markdown/llms outputs, render OG PNGs, and index with Pagefind
- `npm run build:gh-redirect` - build GitHub Pages canonical redirect stub for `ruchir321.github.io`
- `npm run build:redirect-worker` - build the `tothedata-redirect` Cloudflare Worker bundle
- `npm run build:beacon-worker` - build the `tothedata-beacon` first-party telemetry Worker bundle
- `npm run security:lockfile` - verify `package-lock.json` registry URLs, SHA-512 integrity, and install scripts
- `npm run security:audit` - run `npm audit --audit-level=moderate` and `npm audit signatures`
- `npm run security:pii` - scan `dist/` for PII, secrets, and unvetted PDFs
- `npm run qa:links` - verify internal links in `dist/**/*.html` and URLs in `dist/llms.txt`
- `npm run qa:browser` - run headless Chromium/Brave verification (console, CSP, overflow, axe-core WCAG 2.1 AA, WebGL/interactive islands)
- `npm run qa:telemetry` - run headless telemetry, consent, GPC, and EasyPrivacy verification (`scripts/qa-telemetry.mjs`)
- `npm run test:workers` - run unit and regression tests for redirect, beacon, and GitHub Pages redirect workers

## Structure

- `src/styles/tokens.css`, `src/styles/global.css`, `src/styles/home-atlas.css` - semantic CSS custom properties, Tailwind `@theme inline`, and 3D exhibition carousel styles
- `src/layouts/BaseLayout.astro` - shared layout, strict CSP script hashing, JSON-LD, navigation, footer
- `src/components/primitives/` - zero-JS Astro UI primitives
- `src/components/interactive/` - zero-React Astro interactive controls (`ThemeToggle`, `CommandPalette`, `ConsentBanner`, `CopyMarkdownControl`, `DiagramZoom`, and project labs) using native `<dialog>` and CSP-safe static ES modules
- `src/scripts/` - interactive canvas and client telemetry modules (`home-atlas.ts`, `civic-heartbeat-player.ts`, `analytics-beacon.ts`, `consent-runtime.ts`)
- `workers/beacon/` - first-party Cloudflare Worker (`tothedata-beacon`) handling opt-in `POST /_v/e` events into Workers Analytics Engine (`tothedata_web_events`)
- `src/content/projects/` - Content Layer MDX collection (`src/content.config.ts`)
- `src/data/` - structured site metadata (`site.ts`), home copy (`home.ts`), interactive lab snapshots (`labs/`), and resume (`resume.ts`)
- `scripts/` - dependency vetting, lockfile checks, PII scanning, agent Markdown generation, OG and resume PDF generation, QA, and public repo audit

## Design governance (two-tier model)

Separate **hard engineering invariants** (never break) from the **active visual direction** (documented in `design-workspace/DESIGN.md` and `design-workspace/design.tokens.json`, and intentionally evolvable when the owner requests a creative shift). Do not freeze past palettes or forbid creative layout compositions in this file.

### Hard invariants (always enforce)

- Define colors only in `src/styles/tokens.css`. Use semantic token utilities (`bg-bg-canvas`, `text-ink-primary`, `border-rule-strong`, `var(--...)`) in `.astro`, `.ts`, and `.css` components; keep zero raw hex colors in components.
- Meet WCAG 2.1 AA contrast across both dark and light themes (`npm run qa:browser` axe-core gate).
- Respect `@media (prefers-reduced-motion: reduce)` and provide a visible Pause/Play control for continuous auto-running motion (WCAG 2.2.2). Pause offscreen WebGL/canvas loops with `contentvisibilityautostatechange` and `IntersectionObserver`.
- Use self-hosted `@fontsource-variable` fonts (Newsreader roman + italic, Plus Jakarta Sans, JetBrains Mono) and keep zero external origin requests at runtime on load; the only allowed runtime telemetry endpoint is the bounded first-party opt-in `POST /_v/e` beacon (default-off until explicit consent, unconditionally suppressed under GPC).
- Avoid JS animation frameworks or Astro `<ClientRouter />` (incompatible with Astro 7 strict CSP); use native CSS transitions, `@view-transition { navigation: auto; }`, and zero-dependency WebGL2/Canvas modules.
- Verify token and primitive changes on `/design-system/` (excluded from sitemap and search indexing).

### Active visual direction (evolvable, not dogma)

- Current palette: **Spatial Civic Atlas** (`data-theme="light"` warm archival paper default `#F4F3EE` / `#FFFFFF` / `#111111` / `#C8431B` fill / `#A93412` text accent with `data-theme="dark"` civic charcoal toggle `#0D0E10` / `#15161A` / `#F4F3EE` / `#F07148` fill / `#F58A67` text accent, plus civic teal `#0F766E`/`#2DD4BF`, amber ochre `#9A5507`/`#F59E0B`, and slate `#334155`/`#94A3B8` data tokens). Bone Ochre and glowing neon AI plates are retired.
- Current creative direction: Full-viewport 3D perspective horizontal exhibition carousel (`view(inline)` scroll-driven animation) with a silky continuous `<input type="range">` scrubber and 7 oversized live HTML5 Canvas instruments on `/`, paired with crisp open-rule editorial reading surfaces across `/projects/`, `/projects/[id]/`, `/about/`, `/writing/`, `/resume/`, and `/design-system/`.
- New pages should inherit `BaseLayout.astro` and semantic tokens from `src/styles/tokens.css` while remaining free to compose bespoke interactive instruments and expressive layouts appropriate to the work.

## Security and dependencies

- Keep `.npmrc` intact (`ignore-scripts=true`, `min-release-age=7`, `save-exact=true`, `audit=true`, `strict-ssl=true`).
- Vet every new dependency with `node scripts/vet-package.mjs <pkg@version>` before installing, then document it in `docs/security/dependency-manifest.md` and run `npm run security:lockfile` and `npm run security:audit`.
- Maintain strict CSP in `astro.config.mjs`: never add `'unsafe-inline'` or `'unsafe-eval'`. Hash any inline `<script is:inline>` with `Astro.csp?.insertScriptHash(...)`.
- Never commit `.env` files, personal phone numbers, street addresses, postal codes, or private repository names. Keep `scripts/audit-repos.mjs` public-only (`visibility === "PUBLIC"`).
- Pin all GitHub Actions in `.github/workflows/` by full commit SHA.

## Agent outputs

- `scripts/generate-agent-outputs.mjs` builds `dist/llms.txt`, `dist/llms-full.txt`, `dist/resume.md`, and `dist/projects/<id>.md` while excluding `draft: true` entries.
- Keep `src/data/` and `src/content/` as the single source of truth; do not hand-edit files in `dist/`.
- Never fabricate personal facts, reading lists, project metrics, or bio claims. Every personal entry in `src/data/` and `src/content/` must come directly from verified owner-provided sources.
