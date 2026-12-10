# Repository guide

Static portfolio for Ruchir Attri built with Astro 7, Tailwind CSS v4, native HTML `<dialog>` interactive controls, MDX, and Pagefind.

## Commands

Run all commands from the repository root with Node 24+:

- `npm run dev` - start local Astro dev server
- `npm run check` - run `astro check` and `tsc --noEmit`
- `npm run lint` - run ESLint flat config across source and scripts
- `npm run format:check` - verify Prettier formatting (`npm run format` to write)
- `npm run build` - build static site (`dist/`), generate Markdown/llms outputs, and index with Pagefind
- `npm run security:lockfile` - verify `package-lock.json` registry URLs, SHA-512 integrity, and install scripts
- `npm run security:audit` - run `npm audit --audit-level=moderate` and `npm audit signatures`
- `npm run security:pii` - scan `dist/` for PII, secrets, and unvetted PDFs
- `npm run qa:links` - verify internal links in `dist/**/*.html` and URLs in `dist/llms.txt`
- `npm run qa:browser` - run headless Chromium/Brave verification (console, CSP, overflow, axe-core WCAG 2.1 AA, islands)

## Structure

- `src/styles/tokens.css`, `src/styles/global.css` - semantic CSS custom properties and Tailwind `@theme inline`
- `src/layouts/BaseLayout.astro` - shared layout, strict CSP script hashing, JSON-LD, navigation, footer
- `src/components/primitives/` - zero-JS Astro UI primitives
- `src/components/interactive/` - zero-React Astro interactive controls (`ThemeToggle`, `CommandPalette`, `CopyMarkdownControl`, `DiagramZoom`, `ProjectPreviewDialog`) using native `<dialog>` and CSP-safe static ES modules
- `src/content/projects/` - Content Layer MDX collection (`src/content.config.ts`)
- `src/data/` - structured site metadata (`site.ts`), home page copy (`home.ts`), and resume (`resume.ts`)
- `scripts/` - dependency vetting, lockfile checks, PII scanning, agent Markdown generation, OG and resume PDF generation (`generate-og.mjs`, `generate-resume-pdf.mjs`), QA, and public repo audit

## Design system

- Editorial Bone & Ink: Bone Ochre light default (`data-theme="light"`) with Charcoal Amber dark toggle (`data-theme="dark"`).
- Canonical visual source of truth: `~/Documents/repositories/editorial-design-system` (reference: `docs/design-system.md`).
- Define colors only in `src/styles/tokens.css`. Use semantic token utilities (`bg-bg-canvas`, `text-ink-primary`, `border-rule-strong`, `var(--...)`) in `.astro` and `.tsx` components; keep zero raw hex colors in components.
- Use open `booktabs` rule primitives (`EditorialList`, `EditorialRow`, `MetricStrip`, `Callout` sliver, `SectionHeader`, `Divider`) and omit nested card frames, status dots, and decorative pill chips.
- Use self-hosted `@fontsource-variable` fonts (Newsreader roman + `wght-italic.css`, Plus Jakarta Sans, JetBrains Mono) and the CSP-safe inline SVG `.paper-grain` overlay with zero inline `style` attributes.
- Use native CSS transitions (`160ms`/`220ms`, never `transition: all`) and `@view-transition { navigation: auto; }` with `@media (prefers-reduced-motion: reduce)` support for UI chrome. Interactive data and 3D specimen canvases may run zero-dependency `requestAnimationFrame` loops with Pause/Play controls and reduced-motion static fallbacks. Do not add JS animation libraries or Astro `<ClientRouter />` (incompatible with Astro 7 CSP).
- Verify visual changes on `/design-system/` (excluded from sitemap and search indexing).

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
