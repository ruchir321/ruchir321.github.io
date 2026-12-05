# Design system reference

## Source and variant selection

- Figma source: `https://www.figma.com/design/lfioBr5IcZ92HDJfsWwoq0`
- Selected variant: **Variant C (Editorial Bone & Ochre Ink)**
- Default theme: **Dark Mode** (`:root` and `<html data-theme="dark">`), with **Light Mode** available via `[data-theme='light']` and persisted in `localStorage.getItem('theme')`.

Variant C pairs deep charcoal-ink dark surfaces (`#0F0F0E`) and warm bone light surfaces (`#FDFCFA`) with ochre accents (`#D9935B` in dark, `#8F5323` in light). Every text and interactive foreground token clears WCAG 2.1 AA, and primary and secondary ink tokens clear WCAG 2.1 AAA in both modes.

## Semantic color tokens

All tokens live in `src/styles/tokens.css` and are mapped into Tailwind CSS v4 `@theme inline` inside `src/styles/global.css`. Components inside `src/components/` and `src/pages/` reference semantic token utilities only and contain no raw hex color values (except documentation labels on `/design-system/`).

| Token               | Dark (Default) | Dark Contrast               | Light     | Light Contrast              | Usage                                        |
| ------------------- | -------------- | --------------------------- | --------- | --------------------------- | -------------------------------------------- |
| `--bg-canvas`       | `#0F0F0E`      | Base                        | `#FDFCFA` | Base                        | Primary page background                      |
| `--bg-surface`      | `#1A1917`      | 1.14:1 vs canvas            | `#F3F0EA` | 1.11:1 vs canvas            | Secondary panels, metric cards, code blocks  |
| `--bg-elevated`     | `#242320`      | 1.29:1 vs canvas            | `#FFFFFF` | 1.03:1 vs canvas            | Primary cards, controls, menus               |
| `--ink-primary`     | `#F7F5F0`      | 17.60:1 vs canvas (AAA)     | `#0F0F0E` | 18.70:1 vs canvas (AAA)     | Display headings and high-emphasis copy      |
| `--ink-secondary`   | `#C6C2B9`      | 10.79:1 vs canvas (AAA)     | `#45433E` | 9.64:1 vs canvas (AAA)      | Body copy and MDX prose                      |
| `--ink-muted`       | `#979288`      | 6.19:1 vs canvas (AA)       | `#66635C` | 5.84:1 vs canvas (AA)       | Metadata, dates, eyebrows                    |
| `--border-hairline` | `#2B2925`      | 1px divider                 | `#E5DFD5` | 1px divider                 | Hairline borders and rules                   |
| `--border-strong`   | `#423E38`      | Control outline             | `#C7BFAF` | Control outline             | Secondary buttons and interactive borders    |
| `--accent-primary`  | `#D9935B`      | 7.56:1 vs canvas (AAA)      | `#8F5323` | 5.97:1 vs canvas (AA)       | Primary buttons, links, active nav indicator |
| `--accent-hover`    | `#E6AA78`      | 9.48:1 vs canvas (AAA)      | `#724018` | 8.32:1 vs canvas (AAA)      | Hover and pressed accent states              |
| `--accent-soft`     | `#2E2116`      | 6.15:1 with accent ink (AA) | `#F5EAE0` | 5.17:1 with accent ink (AA) | Accent badges, callouts, selection fill      |
| `--ink-on-accent`   | `#0F0F0E`      | 7.56:1 on accent (AAA)      | `#FDFCFA` | 5.97:1 on accent (AA)       | Text inside solid accent controls            |
| `--ring-focus`      | `#D9935B`      | 7.56:1 vs canvas (AA UI)    | `#8F5323` | 5.97:1 vs canvas (AA UI)    | 2px keyboard focus-visible outline           |

## Typography scale

Fonts are self-hosted via `@fontsource-variable` packages so `font-src 'self'` remains strict under CSP.

- `--font-display`: `'Newsreader Variable', Georgia, serif` for H1 (`36px-48px`), H2 (`24px-28px`), H3 (`20px`), and blockquotes.
- `--font-sans`: `'Plus Jakarta Sans Variable', system-ui, sans-serif` for UI labels (`14px`) and body copy (`16px-17px`, line height `1.65-1.75`).
- `--font-mono`: `'JetBrains Mono Variable', ui-monospace, monospace` for micro-labels (`11px-12px` uppercase), dates, tabular numbers (`tabular-nums`), and code snippets.

## Radii, motion, and CSP compliance

- Radii: `--radius-sm: 6px`, `--radius-md: 10px`, `--radius-lg: 14px`, `--radius-pill: 9999px`.
- Motion: `--ease-editorial: cubic-bezier(0.22, 1, 0.36, 1)`, `--duration-fast: 160ms`, `--duration-base: 260ms`. Under `@media (prefers-reduced-motion: reduce)`, durations collapse to `0ms` and transitions/animations disable.
- View transitions and CSP: Astro 7 `security.csp` explicitly does not support `<ClientRouter />` (see Astro 7 config docs). This site uses browser-native CSS cross-document view transitions (`@view-transition { navigation: auto; }`) combined with native CSS transitions. No JavaScript motion library is installed, and `astro.config.mjs` keeps strict CSP hashes with no `'unsafe-inline'`.

## Primitive usage rules

All primitives live in `src/components/primitives/`:

- `Container.astro`: Editorial width wrapper (`narrow` `44rem`, `default` `60rem`, `wide` `70rem`).
- `Button.astro`: `primary | secondary | ghost` in `sm | md`. Renders `<a>` when `href` is passed and `<button>` otherwise, adding `rel="noopener noreferrer"` automatically for `target="_blank"`.
- `Badge.astro`: `default | accent | outline` monospace micro-label pills.
- `Card.astro`: `surface | elevated` bordered containers; switches to an interactive hoverable `<a>` when `href` is provided.
- `Callout.astro`: `note | metric | warning` editorial callouts with a 2px left accent border.
- `SectionHeader.astro`: Monospace eyebrow, Newsreader heading (`h1 | h2 | h3`), optional description, and optional right-aligned link.
- `MetricStrip.astro`: Semantic `<dl>` wrapping `<div><dt>` + `<dd>` pairs in a responsive 2-column or 3-column grid.
- `Divider.astro`: 1px hairline `<hr>` or labeled separator.

Verify live tokens and components at `/design-system/` (excluded from indexing and sitemap).
