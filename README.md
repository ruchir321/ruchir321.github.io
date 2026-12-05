# ruchir321.github.io

Personal engineering portfolio for Ruchir Attri, built as a static Astro 7 site deployed to GitHub Pages.

## Architecture

- **Framework**: Astro 7 (`output: 'static'`) with Content Layer collections for projects (`src/content/projects/`) and writing (`src/content/writing/`).
- **Styling & Typography**: Tailwind CSS v4 via `@tailwindcss/vite` with self-hosted variable fonts (`Newsreader`, `Plus Jakarta Sans`, `JetBrains Mono`).
- **Search**: Static Pagefind index generated against `dist/` at build time.
- **Interactive islands**: React 19 with `@radix-ui/react-dialog` hydrated only where interactive controls are needed.
- **Redirects**: Legacy `/cv`, `/blog`, and `/books` paths redirect to `/resume`, `/writing`, and `/reading`.

## Commands

```bash
npm ci --ignore-scripts   # Install exact locked dependencies without running scripts
npm run dev               # Start local Astro dev server
npm run check             # Run astro check and tsc --noEmit
npm run lint              # Run ESLint across the repository
npm run format:check      # Check formatting with Prettier
npm run build             # Build static site and generate Pagefind index
npm run preview           # Preview the built site locally
npm run security:lockfile # Verify lockfile v3 registry URLs, sha512 hashes, and install scripts
npm run security:audit    # Run npm audit (>= moderate) and npm audit signatures
npm run security:pii      # Scan dist/ for redacted personal info and private repo names
```

## Security posture

- **Install hardening**: `.npmrc` enforces `ignore-scripts=true`, `min-release-age=7`, `save-exact=true`, `audit=true`, and `strict-ssl=true`.
- **Package vetting**: New dependencies are checked with `node scripts/vet-package.mjs <pkg[@version]>` and recorded in `docs/security/dependency-manifest.md`.
- **Runtime CSP**: Astro `security.csp` emits hashed Content Security Policy `<meta>` tags into built HTML.
- **CI and deployment**: GitHub Actions workflows pin every third-party action to a full commit SHA, start with `permissions: {}`, and grant least-privilege job scopes. Dependabot runs weekly with a 7-day cooldown.
