# Repository guide

Static portfolio for Ruchir Attri built with Astro 7, Tailwind CSS v4, native HTML `<dialog>` interactive controls, zero-WASM WebGL2 interactive canvases, MDX, and Pagefind.

## Commands

Run all commands from the repository root with Node 24+:

- `npm run dev` - start local Astro dev server
- `npm run check` - run `astro check` and `tsc --noEmit`
- `npm run lint` - run ESLint flat config across source and scripts
- `npm run format:check` - verify Prettier formatting (`npm run format` to write)
- `npm run build` - build static site (`dist/`), generate Markdown/llms outputs, render OG PNGs, and index with Pagefind
- `npm run security:lockfile` - verify `package-lock.json` registry URLs, SHA-512 integrity, and install scripts
- `npm run security:audit` - run `npm audit --audit-level=moderate` and `npm audit signatures`
- `npm run security:pii` - scan `dist/` for PII, secrets, and unvetted PDFs
- `npm run qa:links` - verify internal links in `dist/**/*.html` and URLs in `dist/llms.txt`
- `npm run qa:browser` - run headless Chromium/Brave verification (console, CSP, overflow, axe-core WCAG 2.1 AA, WebGL/interactive islands)

## Structure

- `src/styles/tokens.css`, `src/styles/global.css` - semantic CSS custom properties and Tailwind `@theme inline`
- `src/layouts/BaseLayout.astro` - shared layout, strict CSP script hashing, JSON-LD, navigation, footer
- `src/components/primitives/` - zero-JS Astro UI primitives
- `src/components/interactive/` - zero-React Astro interactive controls (`TorontoPulseHero`, `DepthGalleryPlate`, `ThemeToggle`, `CommandPalette`, `CopyMarkdownControl`, `DiagramZoom`, and project labs) using native `<dialog>` and CSP-safe static ES modules
- `src/scripts/` - zero-WASM WebGL2 engines (`toronto-pulse-webgl.ts`, `depth-parallax-webgl.ts`)
- `src/content/projects/` - Content Layer MDX collection (`src/content.config.ts`)
- `src/data/` - structured site metadata (`site.ts`), home copy (`home.ts`), bespoke gallery plates (`plates.ts`), and resume (`resume.ts`)
- `public/assets/plates/` - bespoke `.webp` studio gallery plates and matching grayscale `*_depth.webp` displacement maps
- `scripts/` - dependency vetting, lockfile checks, PII scanning, agent Markdown generation, OG and resume PDF generation, QA, and public repo audit

## Design governance (two-tier model)

Separate **hard engineering invariants** (never break) from the **active visual direction** (documented in `design-workspace/DESIGN.md` and `design-workspace/design.tokens.json`, and intentionally evolvable when the owner requests a creative shift). Do not freeze past palettes or forbid creative layout compositions in this file.

### Hard invariants (always enforce)

- Define colors only in `src/styles/tokens.css`. Use semantic token utilities (`bg-bg-canvas`, `text-ink-primary`, `border-rule-strong`, `var(--...)`) in `.astro`, `.ts`, and `.css` components; keep zero raw hex colors in components.
- Meet WCAG 2.1 AA contrast across both dark and light themes (`npm run qa:browser` axe-core gate).
- Respect `@media (prefers-reduced-motion: reduce)` and provide a visible Pause/Play control for continuous auto-running motion (WCAG 2.2.2). Pause offscreen WebGL/canvas loops with `contentvisibilityautostatechange` and `IntersectionObserver`.
- Use self-hosted `@fontsource-variable` fonts (Newsreader roman + italic, Plus Jakarta Sans, JetBrains Mono) and keep zero external origin requests at runtime.
- Avoid JS animation frameworks or Astro `<ClientRouter />` (incompatible with Astro 7 strict CSP); use native CSS transitions, `@view-transition { navigation: auto; }`, and zero-dependency WebGL2/Canvas modules.
- Verify token and primitive changes on `/design-system/` (excluded from sitemap and search indexing).

### Active visual direction (evolvable, not dogma)

- Current palette: **Studio Obsidian & Daylight** (`data-theme="dark"` default `#090A0E` / `#F4F6FA` / `#6E9BFF` with `data-theme="light"` toggle `#F6F7FB` / `#0B0D14` / `#1D4ED8`). Bone Ochre is retired.
- Current creative direction: Lusion-inspired full-bleed kinetic studio showcase (`TorontoPulseHero` 3D civic topography + bespoke `.webp` / `*_depth.webp` 2.5D WebGL hover-parallax gallery plates on `/` and `/projects/`), paired with crisp high-legibility reading surfaces on case studies, writing, about, and resume pages.
- New pages should inherit `BaseLayout.astro` and semantic tokens from `src/styles/tokens.css` while remaining free to compose full-bleed stages, custom interactive specimens, and expressive layouts appropriate to the work.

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
