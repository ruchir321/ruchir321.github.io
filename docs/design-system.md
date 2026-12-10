# Design system reference

## Source and theme pairing

- Canonical visual source of truth: `~/Documents/repositories/editorial-design-system` (`DESIGN.md`, `tokens/themes/bone-ochre.tokens.json`, `tokens/themes/charcoal-amber.tokens.json`, `adapters/web/surface-rules.md`).
- System name: **Editorial Bone & Ink**
- Default theme: **Bone Ochre (Light Mode)** (`:root` and `<html data-theme="light">`).
- Alternate theme: **Charcoal Amber (Dark Mode)** (`[data-theme='dark']`), persisted in `localStorage.getItem('theme')`.

Bone Ochre sets the default canvas on warm archival paper (`#FDFCFA`) with deep charcoal ink (`#0F0F0E`) and restrained ochre accent (`#8F5323`). Charcoal Amber flips to a dark archival charcoal canvas (`#0F0F0E`) with bone-chalk ink (`#F7F5F0`) and warm amber accent (`#D9935B`). Primary ink clears WCAG 2.1 AAA (`>= 7.0:1`), and secondary ink, muted ink, primary accent, and deep accent on wash clear WCAG 2.1 AA (`>= 4.5:1`) in both modes.

## Semantic color tokens

All color tokens live in `src/styles/tokens.css` and map into Tailwind CSS v4 `@theme inline` inside `src/styles/global.css`. Components inside `src/components/` and `src/layouts/` consume semantic token utilities only and hold zero raw hex color literals.

| Token                | Bone Ochre (Default) | Light Contrast            | Charcoal Amber (Dark) | Dark Contrast             | Usage                                        |
| -------------------- | -------------------- | ------------------------- | --------------------- | ------------------------- | -------------------------------------------- |
| `--bg-canvas`        | `#FDFCFA`            | Canvas base               | `#0F0F0E`             | Canvas base               | Primary archival paper background            |
| `--bg-surface`       | `#F3F0EA`            | Surface wash              | `#1A1917`             | Surface wash              | Code blocks and subtle recessed regions      |
| `--bg-elevated`      | `#FFFFFF`            | Elevated layer            | `#242320`             | Elevated layer            | Dialogs and elevated menus                   |
| `--ink-primary`      | `#0F0F0E`            | 18.70:1 vs canvas (AAA)   | `#F7F5F0`             | 17.60:1 vs canvas (AAA)   | Display headings and high-emphasis copy      |
| `--ink-secondary`    | `#45433E`            | 9.64:1 vs canvas (AAA)    | `#C6C2B9`             | 10.79:1 vs canvas (AAA)   | Body copy and MDX prose                      |
| `--ink-muted`        | `#66635C`            | 5.84:1 vs canvas (AA)     | `#979288`             | 6.19:1 vs canvas (AA)     | Running heads, dates, captions, metadata     |
| `--border-hairline`  | `#E2DCD0`            | 1px divider               | `#2B2925`             | 1px divider               | Hairline structural borders                  |
| `--border-strong`    | `#C7BFAF`            | Control outline           | `#423E38`             | Control outline           | Secondary buttons and interactive outlines   |
| `--rule-hairline`    | `#E2DCD0`            | 1px rule                  | `#2B2925`             | 1px rule                  | Row separators and quiet dividers            |
| `--rule-strong`      | `#1A1917`            | 2px rule                  | `#E6E1D8`             | 2px rule                  | Booktabs top/bottom rules and metric strips  |
| `--rule-accent`      | `#D5C0AB`            | Accent rule               | `#7A5334`             | Accent rule               | Focal row dividers and link underlines       |
| `--rule-accent-soft` | `#E4D2C1`            | Soft accent rule          | `#473120`             | Soft accent rule          | Secondary dividers inside focal accent wash  |
| `--accent-primary`   | `#8F5323`            | 5.97:1 vs canvas (AA)     | `#D9935B`             | 7.56:1 vs canvas (AAA)    | Italic headline turns, links, callout sliver |
| `--accent-deep`      | `#6E3E18`            | 7.50:1 on wash (AAA)      | `#E8AA79`             | 7.77:1 on wash (AAA)      | Hover states and focal wash labels           |
| `--accent-hover`     | `#6E3E18`            | 7.50:1 on wash (AAA)      | `#E8AA79`             | 7.77:1 on wash (AAA)      | Hover and pressed accent states              |
| `--accent-soft`      | `#F5EAE0`            | 16.19:1 primary ink (AAA) | `#2E2116`             | 14.33:1 primary ink (AAA) | Callout slivers, focal rows, text selection  |
| `--ink-on-accent`    | `#FDFCFA`            | 5.97:1 on accent (AA)     | `#0F0F0E`             | 7.56:1 on accent (AAA)    | Text rendered inside solid accent controls   |
| `--ring-focus`       | `#8F5323`            | 5.97:1 vs canvas (AA UI)  | `#D9935B`             | 7.56:1 vs canvas (AA UI)  | 2px keyboard focus-visible outline           |
| `--viz-focal`        | `#8F5323`            | 5.97:1 vs canvas (AA)     | `#D9935B`             | 7.56:1 vs canvas (AAA)    | Focal series in interactive data canvases    |
| `--viz-series-2`     | `#2B5B6C`            | 7.27:1 vs canvas (AAA)    | `#7AB3C4`             | 8.29:1 vs canvas (AAA)    | Secondary archival slate-teal data series    |
| `--viz-series-3`     | `#46613D`            | 6.74:1 vs canvas (AA)     | `#97B889`             | 8.71:1 vs canvas (AAA)    | Tertiary archival moss-olive data series     |
| `--viz-series-4`     | `#66635C`            | 5.84:1 vs canvas (AA)     | `#979288`             | 6.19:1 vs canvas (AA)     | Baseline or neutral comparative series       |
| `--viz-grid`         | `#E2DCD0`            | 1px chart grid            | `#2B2925`             | 1px chart grid            | Hairline chart axes and 3D wireframe guides  |

## Matte Paper + Floating Liquid Glass layer rule

The visual system separates surfaces into two layers:

- **Matte Paper layer (reading canvas):** `--bg-canvas`, `--bg-surface`, open booktabs rules, archival SVG grain, and editorial typography. Body copy, project grids, and long-form MDX prose stay matte so reading contrast stays crisp.
- **Floating Liquid Glass layer (ephemeral chrome only):** Applied strictly to detached floating surfaces that hover above scrolled content: the scrolled top navigation capsule, bottom floating `ChapterPill`, mobile navigation dropdown sheet, `CommandPalette`, and `DiagramZoom` dialogs.

| Token                    | Bone Ochre (Light)                                          | Charcoal Amber (Dark)                                  | Usage                                                             |
| ------------------------ | ----------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------- |
| `--glass-surface`        | `rgba(253, 252, 250, 0.76)`                                 | `rgba(26, 25, 23, 0.74)`                               | Detached header pill and floating `ChapterPill` (`.liquid-glass`) |
| `--glass-surface-strong` | `rgba(255, 254, 252, 0.86)`                                 | `rgba(34, 32, 29, 0.86)`                               | Modals (`CommandPalette`, `DiagramZoom`) and mobile nav sheet     |
| `--glass-border`         | `rgba(199, 191, 175, 0.56)`                                 | `rgba(247, 245, 240, 0.15)`                            | Outer translucent glass hairline                                  |
| `--glass-specular`       | `inset 0 1px 0` luminous white top rim + inner edge bevel   | `inset 0 1px 0` warm-bone top rim + inner dark bevel   | Glossy light-catching top rim on floating capsules and modals     |
| `--glass-shadow`         | Soft warm-charcoal ambient shadow (`0 12px 32px -10px ...`) | Deep ambient floating shadow (`0 16px 38px -10px ...`) | Soft floating elevation without heavy dark boxes                  |
| `--glass-backdrop`       | `rgba(15, 15, 14, 0.24)`                                    | `rgba(5, 5, 5, 0.56)`                                  | Frosted `::backdrop` veil behind native `<dialog>` overlays       |

`.liquid-glass` (`blur(20px) saturate(170%)`) and `.liquid-glass-strong` (`blur(22px) saturate(175%)`) automatically fall back to solid `var(--bg-elevated)` when `@supports not (backdrop-filter: blur(1px))` or `@media (prefers-reduced-transparency: reduce)` matches.

## Typography scale and paper surface

Fonts are self-hosted via `@fontsource-variable` packages so `font-src 'self'` stays strict under CSP.

- `--font-display`: `'Newsreader Variable', Georgia, serif` (roman via `@fontsource-variable/newsreader` and true variable italic via `@fontsource-variable/newsreader/wght-italic.css`) for display headings, italic accent turns (`<em>`), metric numerals, and blockquotes.
- `--font-sans`: `'Plus Jakarta Sans Variable', system-ui, sans-serif` for UI labels (`14px`) and body copy (`16px-17px`, line height `1.65-1.75`).
- `--font-mono`: `'JetBrains Mono Variable', ui-monospace, monospace` for tracked running heads (`0.12em`), dates, tabular numerals (`tabular-nums`), and code snippets.
- Archival grain: `BaseLayout.astro` mounts a CSP-safe inline `<svg class="paper-grain" aria-hidden="true">` `<feTurbulence>` filter with zero inline `style` attributes. Opacity stays at `0.03` in light mode, `0.04` in dark mode, and `display: none` in print media.

## Invariants, motion, and CSP compliance

- Spacing invariants: `--inset-focal: 14px` (horizontal inset padding on tinted `.focal-row` cells and outward-bleeding `EditorialRow focal={true}` rows so text stays flush with sibling rows while never touching the wash edge) and `--sliver-width: 3px` for callout slivers.
- Motion: `--ease-editorial: cubic-bezier(0.22, 1, 0.36, 1)`, `--duration-fast: 160ms`, `--duration-base: 220ms` for UI chrome and pure-CSS `@starting-style` native `<dialog>` transitions. Avoid `transition: all`. Interactive data and 3D specimen canvases (`src/utils/canvas/orbit-3d.ts`) may run user-controlled `requestAnimationFrame` loops with Pause/Play controls and automatic static-frame rendering under `@media (prefers-reduced-motion: reduce)`.
- View transitions and CSP: Astro 7 `security.csp` does not support `<ClientRouter />`. This site uses native CSS cross-document view transitions (`@view-transition { navigation: auto; }`) with static `data-vt-title` and `data-vt-metric` morph pairs plus a persistent `site-header-glass` header, progressive-enhancement `.scroll-reveal` via `@supports (animation-timeline: view())` on below-the-fold sections, and strict CSP script hashes in `astro.config.mjs` with zero `'unsafe-inline'` exceptions. Interactive canvases read live CSS custom properties via `getComputedStyle` (`src/utils/canvas/theme-tokens.ts`) with zero inline `style` attributes.

## Primitive usage rules

Zero-JS Astro primitives live in `src/components/primitives/`:

- `Container.astro`: Editorial width wrapper (`narrow` `44rem`, `default` `60rem`, `wide` `70rem`).
- `EditorialList.astro`: Open `booktabs` ruled ledger (`2px` `--rule-strong` top and bottom rules, optional `header` slot with `1.5px` rule, zero outer box borders).
- `EditorialRow.astro`: Single ruled row inside `EditorialList` supporting `meta` (tabular-nums mono column), `title`, `subtitle`, `description`, default slot, `trailing`, optional full-row `href`, and optional `focal={true}` (`--accent-soft` wash with `--inset-focal` horizontal padding and `--rule-accent` separator).
- `MetricStrip.astro`: Open ruled `<dl>` strip (`2px` top and `1.5px` bottom `--rule-strong` rules, Newsreader numerals with `tabular-nums`, mono uppercase labels, optional `accent` highlight per item).
- `Callout.astro`: Canonical `.callout-sliver` (`3px` solid left accent border on `--accent-soft` wash, zero four-sided box border or rounded frame).
- `SectionHeader.astro`: Tracked monospace eyebrow (`0.12em`), Newsreader heading (`h1 | h2 | h3`, supporting a `title` prop or `title` slot), optional description, and quiet underlined action link.
- `Divider.astro`: `hairline` (`1px` `--rule-hairline`) or `strong` (`2px` `--rule-strong`) horizontal rule with optional centered mono label.
- `Button.astro`: `primary | secondary | ghost` in `sm | md`. Renders `<a>` when `href` is passed and `<button>` otherwise, adding `rel="noopener noreferrer"` automatically for `target="_blank"`.

Verify live tokens and components at `/design-system/` (excluded from indexing and sitemap).
