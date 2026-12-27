# Design system reference

## Governance and active direction

Visual governance separates hard engineering invariants (semantic tokens defined only in `src/styles/tokens.css`, WCAG 2.1 AA contrast across both modes, strict CSP, reduced-motion compliance with Pause/Play controls, zero external origins, self-hosted fonts) from the active evolvable visual direction documented in `design-workspace/DESIGN.md` and `design-workspace/design.tokens.json`.

- Active palette: **Spatial Civic Atlas** (Bone Ochre and glowing neon AI plates are retired).
- Default theme: **Warm Archival Paper (Light Mode)** (`:root` and `<html data-theme="light">`).
- Alternate theme: **Civic Charcoal (Dark Mode)** (`[data-theme='dark']`), persisted in `localStorage.getItem('theme')`.
- Flagship interaction: 3D perspective horizontal exhibition carousel (`view(inline)` scroll-driven animation) with a continuous range scrubber and 7 full-panel live HTML5 Canvas instruments (`src/styles/home-atlas.css`, `src/scripts/home-atlas.ts`).

Primary and secondary ink clear WCAG 2.1 AAA (`>= 7.0:1`), and muted ink, primary accent text, deep accent on wash, and all four data-series tokens clear WCAG 2.1 AA (`>= 4.5:1`) in both modes.

## Semantic color tokens

All color tokens live in `src/styles/tokens.css` and map into Tailwind CSS v4 `@theme inline` inside `src/styles/global.css`. Components inside `src/components/`, `src/layouts/`, `src/pages/`, and `src/scripts/` consume semantic tokens only and hold zero raw hex color literals.

| Token                                   | Warm Archival Paper (Default) | Light Contrast             | Civic Charcoal (Dark) | Dark Contrast             | Usage                                              |
| --------------------------------------- | ----------------------------- | -------------------------- | --------------------- | ------------------------- | -------------------------------------------------- |
| `--bg-canvas`                           | `#F4F3EE`                     | Canvas base                | `#0D0E10`             | Canvas base               | Primary page canvas                                |
| `--bg-surface`                          | `#ECEAE2`                     | Surface well               | `#101115`             | Surface well              | Recessed interactive canvas wells and code blocks  |
| `--bg-elevated` / `--bg-card`           | `#FFFFFF`                     | Elevated card              | `#15161A`             | Elevated card             | Exhibition cards, footer band, dialogs             |
| `--ink-primary`                         | `#111111`                     | 17.00:1 vs canvas (AAA)    | `#F4F3EE`             | 17.38:1 vs canvas (AAA)   | Display headings and primary copy                  |
| `--ink-secondary`                       | `#3B3A36`                     | 10.25:1 vs canvas (AAA)    | `#C9C8C0`             | 11.50:1 vs canvas (AAA)   | Body copy and MDX prose                            |
| `--ink-muted`                           | `#595751`                     | 6.50:1 vs canvas (AA)      | `#9A9890`             | 6.68:1 vs canvas (AA)     | Running heads, dates, captions, chart axes         |
| `--border-hairline` / `--rule-hairline` | `#DAD7CE`                     | 1px divider                | `#262830`             | 1px divider               | Hairline dividers and chart gridlines              |
| `--border-strong`                       | `#B8B4A8`                     | Control outline            | `#3E4250`             | Control outline           | Secondary buttons, slider track, control outlines  |
| `--rule-strong`                         | `#111111`                     | 2px rule                   | `#E4E3DC`             | 2px rule                  | Structural booktabs rules and dividers             |
| `--rule-accent`                         | `#D98D73`                     | Accent rule                | `#8F4831`             | Accent rule               | Focal row dividers and link underlines             |
| `--accent-primary`                      | `#A93412`                     | 5.93:1 vs canvas (AA)      | `#F58A67`             | 8.01:1 vs canvas (AAA)    | Links, focal text labels, active indicators        |
| `--accent-fill`                         | `#C8431B`                     | 4.91:1 with white ink (AA) | `#F07148`             | 6.59:1 with dark ink (AA) | Solid CTA fills, active pills, slider thumb        |
| `--accent-deep` / `--accent-hover`      | `#85270B`                     | 7.36:1 on wash (AAA)       | `#F8A487`             | 8.44:1 on wash (AAA)      | Hover states and focal wash labels                 |
| `--accent-soft`                         | `#F7E6DF`                     | 14.5:1 primary ink (AAA)   | `#2B1A15`             | 14.1:1 primary ink (AAA)  | Callout slivers, focal rows, text selection        |
| `--ink-on-accent`                       | `#FFFFFF`                     | 4.91:1 on fill (AA)        | `#0D0E10`             | 6.59:1 on fill (AA)       | Text rendered inside solid accent controls         |
| `--viz-focal`                           | `#A93412`                     | 5.93:1 vs canvas (AA)      | `#F07148`             | 6.59:1 vs canvas (AA)     | Primary data series (TTC Bus, BAB, shocks)         |
| `--viz-series-2`                        | `#0F766E`                     | 4.93:1 vs canvas (AA)      | `#2DD4BF`             | 10.37:1 vs canvas (AAA)   | Civic teal series (Streetcar, observed trend, KPD) |
| `--viz-series-3`                        | `#9A5507`                     | 5.14:1 vs canvas (AA)      | `#F59E0B`             | 8.99:1 vs canvas (AAA)    | Amber ochre series (No-operator, mid-deficit)      |
| `--viz-series-4`                        | `#334155`                     | 9.32:1 vs canvas (AAA)     | `#94A3B8`             | 7.53:1 vs canvas (AAA)    | Slate series (Subway, comparative baselines)       |
| `--viz-grid`                            | `#DAD7CE`                     | 1px chart grid             | `#262830`             | 1px chart grid            | Hairline chart axes and reference grids            |

## Matte surfaces and floating glass chrome

- **Matte reading and chart canvas:** `--bg-canvas`, `--bg-surface`, `--bg-card`, open rules, and Newsreader editorial typography keep case studies, writing, about, resume, and interactive charts crisp and legible.
- **Floating glass chrome:** Applied to detached overlays and floating UI chrome: scrolled sticky header, mobile navigation sheet, `CommandPalette`, and `DiagramZoom`. Automatically falls back to solid `var(--bg-elevated)` when `@supports not (backdrop-filter: blur(1px))` or `@media (prefers-reduced-transparency: reduce)` matches.

## Typography and motion invariants

Fonts are self-hosted via `@fontsource-variable` packages so `font-src 'self'` stays strict under CSP:

- `--font-display`: `'Newsreader Variable', Georgia, 'Times New Roman', serif` (roman and variable italic) for display headlines, plate titles, and editorial headings.
- `--font-sans`: `'Plus Jakarta Sans Variable', system-ui, -apple-system, sans-serif` for UI labels and long-form prose.
- `--font-mono`: `'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, monospace` for telemetry, dates, chart axes, and tabular numerals (`tabular-nums`).
- Motion accessibility: Continuous animations pause automatically under `@media (prefers-reduced-motion: reduce)` and offscreen (`IntersectionObserver`), expose visible Pause/Play controls outside any `:focus-within` pause selector (WCAG 2.2.2), and support explicit `Play` opt-in (`:root[data-motion='on']`).
- Container widths (`src/components/primitives/Container.astro`): `narrow` (`44rem`), `default` (`74rem`), `wide` (`88rem`), and `full` (`100%` edge-to-edge).

Verify live tokens and components at `/design-system/` (excluded from indexing and sitemap).
