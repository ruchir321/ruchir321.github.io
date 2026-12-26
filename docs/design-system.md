# Design system reference

## Governance and active direction

Visual governance separates hard engineering invariants (semantic tokens defined only in `src/styles/tokens.css`, WCAG 2.1 AA contrast across both modes, strict CSP, reduced-motion compliance with Pause/Play controls, zero external origins, self-hosted fonts) from the active evolvable visual direction documented in `design-workspace/DESIGN.md` and `design-workspace/design.tokens.json`.

- Active palette: **Studio Obsidian & Daylight** (Bone Ochre is retired).
- Default theme: **Studio Obsidian (Dark Mode)** (`:root` and `<html data-theme="dark">`).
- Alternate theme: **Studio Daylight (Light Mode)** (`[data-theme='light']`), persisted in `localStorage.getItem('theme')`.
- Kinetic benchmark: `lusion.co` (full-bleed WebGL2 3D Toronto civic transit topography hero + bespoke `.webp` / `*_depth.webp` 2.5D WebGL hover-parallax gallery plates).

Primary ink clears WCAG 2.1 AAA (`>= 7.0:1`), and secondary ink, muted ink, primary accent, and deep accent on wash clear WCAG 2.1 AA (`>= 4.5:1`) in both modes.

## Semantic color tokens

All color tokens live in `src/styles/tokens.css` and map into Tailwind CSS v4 `@theme inline` inside `src/styles/global.css`. Components inside `src/components/`, `src/layouts/`, and `src/scripts/` consume semantic tokens only and hold zero raw hex color literals.

| Token                | Studio Obsidian (Default) | Dark Contrast             | Studio Daylight (Light) | Light Contrast            | Usage                                          |
| -------------------- | ------------------------- | ------------------------- | ----------------------- | ------------------------- | ---------------------------------------------- |
| `--bg-canvas`        | `#090A0E`                 | Canvas base               | `#F6F7FB`               | Canvas base               | Primary studio background                      |
| `--bg-surface`       | `#12141B`                 | Surface wash              | `#ECEFF6`               | Surface wash              | Code blocks, plate wells, and recessed regions |
| `--bg-elevated`      | `#1A1D27`                 | Elevated layer            | `#FFFFFF`               | Elevated layer            | Dialogs and elevated menus                     |
| `--ink-primary`      | `#F4F6FA`                 | 18.29:1 vs canvas (AAA)   | `#0B0D14`               | 18.13:1 vs canvas (AAA)   | Display headings and high-emphasis copy        |
| `--ink-secondary`    | `#B8C0D0`                 | 10.82:1 vs canvas (AAA)   | `#3B4254`               | 9.37:1 vs canvas (AAA)    | Body copy and MDX prose                        |
| `--ink-muted`        | `#8892A6`                 | 6.32:1 vs canvas (AA)     | `#596277`               | 5.71:1 vs canvas (AA)     | Running heads, dates, captions, metadata       |
| `--border-hairline`  | `#232735`                 | 1px divider               | `#DCE1EE`               | 1px divider               | Hairline structural borders                    |
| `--border-strong`    | `#394055`                 | Control outline           | `#B6C0D6`               | Control outline           | Secondary buttons and interactive outlines     |
| `--rule-hairline`    | `#232735`                 | 1px rule                  | `#DCE1EE`               | 1px rule                  | Row separators and quiet dividers              |
| `--rule-strong`      | `#E4E8F2`                 | 2px rule                  | `#0B0D14`               | 2px rule                  | Structural rules and metric strips             |
| `--rule-accent`      | `#35518F`                 | Accent rule               | `#93B4F5`               | Accent rule               | Focal row dividers and link underlines         |
| `--rule-accent-soft` | `#1E2E52`                 | Soft accent rule          | `#C7D8FC`               | Soft accent rule          | Secondary dividers inside focal accent wash    |
| `--accent-primary`   | `#6E9BFF`                 | 7.34:1 vs canvas (AAA)    | `#1D4ED8`               | 6.26:1 vs canvas (AA)     | Links, focal accents, callout sliver           |
| `--accent-deep`      | `#93B5FF`                 | 8.11:1 on wash (AAA)      | `#1E3A8A`               | 8.67:1 on wash (AAA)      | Hover states and focal wash labels             |
| `--accent-hover`     | `#93B5FF`                 | 9.70:1 vs canvas (AAA)    | `#1E40AF`               | 8.01:1 vs canvas (AAA)    | Hover and pressed accent states                |
| `--accent-soft`      | `#141E36`                 | 15.30:1 primary ink (AAA) | `#E3EBFE`               | 16.25:1 primary ink (AAA) | Callout slivers, focal rows, text selection    |
| `--ink-on-accent`    | `#090A0E`                 | 7.34:1 on accent (AAA)    | `#F6F7FB`               | 6.26:1 on accent (AA)     | Text rendered inside solid accent controls     |
| `--ring-focus`       | `#6E9BFF`                 | 7.34:1 vs canvas (AA UI)  | `#1D4ED8`               | 6.26:1 vs canvas (AA UI)  | 2px keyboard focus-visible outline             |
| `--viz-focal`        | `#6E9BFF`                 | 7.34:1 vs canvas (AAA)    | `#1D4ED8`               | 6.26:1 vs canvas (AA)     | Focal series in interactive data canvases      |
| `--viz-series-2`     | `#38BDF8`                 | 9.24:1 vs canvas (AAA)    | `#0369A1`               | 5.54:1 vs canvas (AA)     | Secondary cyan corridor data series            |
| `--viz-series-3`     | `#4ADE80`                 | 11.35:1 vs canvas (AAA)   | `#166534`               | 6.66:1 vs canvas (AA)     | Tertiary emerald data series                   |
| `--viz-series-4`     | `#94A3B8`                 | 7.72:1 vs canvas (AAA)    | `#596277`               | 5.71:1 vs canvas (AA)     | Baseline or neutral comparative series         |
| `--viz-grid`         | `#232735`                 | 1px chart grid            | `#DCE1EE`               | 1px chart grid            | Hairline chart axes and 3D wireframe guides    |

## Matte reading surfaces + floating glass chrome

- **Studio reading canvas:** `--bg-canvas`, `--bg-surface`, open rules, and editorial typography keep case studies, writing, about, and resume pages high-legibility.
- **Floating glass chrome:** Applied to detached overlays and floating UI chrome: scrolled sticky header, mobile navigation sheet, `CommandPalette`, `DiagramZoom`, and gallery plate badges.

| Token                    | Studio Obsidian (Dark)                                  | Studio Daylight (Light)                                   | Usage                                                         |
| ------------------------ | ------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------- |
| `--glass-surface`        | `rgba(12, 14, 20, 0.72)`                                | `rgba(246, 247, 251, 0.78)`                               | Scrolled header chrome (`.liquid-glass`)                      |
| `--glass-surface-strong` | `rgba(18, 20, 27, 0.88)`                                | `rgba(255, 255, 255, 0.90)`                               | Modals (`CommandPalette`, `DiagramZoom`) and mobile nav sheet |
| `--glass-border`         | `rgba(244, 246, 250, 0.12)`                             | `rgba(182, 192, 214, 0.56)`                               | Outer translucent glass hairline                              |
| `--glass-specular`       | `inset 0 1px 0` studio-white top rim + inner dark bevel | `inset 0 1px 0` luminous white top rim + inner edge bevel | Top specular rim on floating surfaces and modals              |
| `--glass-shadow`         | Deep ambient shadow (`0 18px 42px -12px ...`)           | Soft studio shadow (`0 14px 36px -10px ...`)              | Floating elevation shadow                                     |
| `--glass-backdrop`       | `rgba(4, 5, 8, 0.64)`                                   | `rgba(11, 13, 20, 0.28)`                                  | Frosted `::backdrop` veil behind native `<dialog>` overlays   |

`.liquid-glass` and `.liquid-glass-strong` automatically fall back to solid `var(--bg-elevated)` when `@supports not (backdrop-filter: blur(1px))` or `@media (prefers-reduced-transparency: reduce)` matches.

## Typography and WebGL motion invariants

Fonts are self-hosted via `@fontsource-variable` packages so `font-src 'self'` stays strict under CSP:

- `--font-sans`: `'Plus Jakarta Sans Variable', system-ui, sans-serif` for sculptural display headings, UI labels, and body copy.
- `--font-display`: `'Newsreader Variable', Georgia, serif` (roman and variable italic) for editorial titles, metric numerals, and blockquotes.
- `--font-mono`: `'JetBrains Mono Variable', ui-monospace, monospace` for telemetry, dates, tabular numerals (`tabular-nums`), and code snippets.
- Motion and WebGL2: Continuous motion (`TorontoPulseHero`) renders with zero WASM/framework dependencies, reads live CSS custom properties via `getComputedStyle`, exposes a visible Pause/Play toggle (WCAG 2.2.2), pauses automatically under `@media (prefers-reduced-motion: reduce)` and when offscreen (`contentvisibilityautostatechange` + `IntersectionObserver`), and falls back cleanly to Canvas 2D. Hover-parallax gallery plates (`DepthGalleryPlate`) share one lazy WebGL2 context and disable automatically on coarse pointers and reduced motion.
- Container widths (`src/components/primitives/Container.astro`): `narrow` (`44rem`), `default` (`74rem`), `wide` (`88rem`), and `full` (`100%` edge-to-edge).

Verify live tokens and components at `/design-system/` (excluded from indexing and sitemap).
