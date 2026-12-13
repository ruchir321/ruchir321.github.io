# Portfolio Redesign Specification: Tactile Editorial Specimen (Stages 1 to 3)

Status: Implementation-ready specification
Target repository: `/home/local-wsl/Documents/repositories/ruchir321.github.io`
Primary audience: Applied ML and AI Engineering hiring managers (enterprise scale and production systems first)
Visual direction: Tactile Editorial Specimen (Museum Stone light default + Obsidian Cobalt dark toggle)

---

## 0. Current-state audit summary

The current repository runs on Astro 7.4.13, Tailwind CSS v4.3.5 (`@tailwindcss/vite`), MDX, Pagefind, and zero React. It enforces strict CSP in `astro.config.mjs` (`default-src 'self'`, `font-src 'self'`, `assetsInlineLimit: 0`, zero `'unsafe-inline'`, zero `'unsafe-eval'`, and SHA-256 script hashing via `Astro.csp?.insertScriptHash`).

Key findings from auditing the codebase:

- **Theme coupling:** `src/styles/tokens.css` defines the Bone Ochre / Charcoal Amber palette (`#FDFCFA` / `#0F0F0E`, ochre `#8F5323` / amber `#D9935B`). Raw theme hexes also appear in four non-CSS places that must be updated together: `SITE.themeColor` in `src/data/site.ts`, the inline `themeInitScript` in `src/layouts/BaseLayout.astro` (which alters its SHA-256 hash), `THEME_COLORS` in `src/components/interactive/ThemeToggle.astro`, and the OG renderer in `scripts/generate-og.mjs`.
- **Routes:** Five top-level navigation destinations exist (`/` Home, `/projects/` Projects Index, `/writing/` Writing, `/civic-heartbeat/` Civic Heartbeat, `/resume/` Resume) plus dynamic detail routes (`/projects/[id]/`, `/writing/[slug]/`, `/civic-heartbeat/[slug]/`) and the excluded QA route (`/design-system/`).
- **Content inventory:** `src/content/projects/` holds 10 MDX files: 7 published (`draft: false`) and 3 drafts (`draft: true`: `hr-analytics-canada-retail`, `sec-10k-text-analytics`, `socialbuzz-marketing-capstone`). `scripts/generate-agent-outputs.mjs` and all pages filter out `draft: true`.
- **Interactive labs:** Seven project-lab components exist in `src/components/interactive/` (`CkanMcpLab`, `TorontoCyclingLab`, `FreightFlowLab`, `ColorizationLab`, `KpdOptimizationLab`, `BettingAgainstBetaLab`, `AnalyticsLabChart`) plus `CivicHeartbeatPlayer` for Civic Heartbeat. Six published projects have interactive labs; `agentic-job-search-platform` currently has only a static `<AgenticPlatformDiagram />` inside `<DiagramZoom />`.
- **Hero density gap:** The current home hero places a static portrait and 3-row text ledger on the right. Replacing that static block with a rotating 4-card Tactile Editorial Specimen deck gives a hiring manager enterprise ML credentials, agentic systems architecture, civic MCP tooling, and live client-side ML labs in the first viewport within five seconds.

---

## 1. First-viewport content contract & rotating 4-card hero deck

### 1.1 Viewport budget and grid geometry

- **Desktop (`1440x900`, `lg` >= `1024px`):** Container width `max-w-[74rem]` (expanded from `70rem` on `wide` to give the 2-column hero breathing room while preserving reading measure on prose routes). Two-column CSS grid: `grid-cols-1 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]`, vertical alignment `items-center`, minimum hero height `min-h-[min(37rem,calc(100svh-7.5rem))]`, gap `gap-8 lg:gap-12`.
- **Mobile (`375x812`):** Single-column stack. Left column identity + primary CTA appear first above the fold; the 4-card specimen deck sits directly underneath with full horizontal swipe/flick support and `min-h-11` (`44px`) prev/next/dot tap targets.
- **Above-the-fold rule:** At `1440x900`, the header (`64px`), complete left-column value proposition + CTAs, and complete right-column 4-card deck (header caption, stacked card, and single navigation control bar) fit inside `900px` with zero vertical clipping.

### 1.2 Left column content contract (Enterprise ML first)

1. **Availability status line:** Small `7px` signal emerald dot (`--status-positive`, `#059669` light / `#10B981` dark) paired with monospace uppercase text (`--status-positive-text`, `#057A55` light / `#34D399` dark): `Toronto, ON · Open to AI & ML roles across Canada`.
2. **Display title (`<h1>`):** Newsreader Variable (`font-display`), tight tracking (`-0.03em`), line-height `1.04`, size `text-4xl sm:text-[3.1rem] lg:text-[3.5rem]`:
   - Line 1: `Ruchir Attri` (with electric cobalt terminal period `.` in `text-accent-primary`).
3. **Role subheading (`<p>`):** Plus Jakarta Sans (`text-lg sm:text-xl font-medium tracking-[-0.015em] text-ink-primary`):
   - `AI, ML & Data Systems Engineer`
4. **Concise enterprise-first positioning pitch (max 42 words, 3 lines at desktop):**
   - `Former Machine Learning Engineer at Accenture (+60% NLP sensitive-data accuracy, ~$3K/mo AWS savings) and Data Scientist at CIBC (14M client records, SHAP classifiers). UBC Sauder MBAN graduate shipping auditable multi-agent workflows, MCP tool servers, and production ML pipelines.`
5. **Action row (single horizontal flex row, `min-h-11` touch targets):**
   - Primary solid cobalt button (`variant="primary"`): `Explore projects ->` (`/projects/`)
   - Secondary hairline button (`variant="secondary"`): `Resume PDF` (`/assets/pdf/Resume_Ruchir_Attri.pdf`, `download="Resume_Ruchir_Attri.pdf"`)
   - Inline text links (`text-sm`, hairline underline): `Email` (`mailto:ruchir.attri99@gmail.com`), `GitHub` (`https://github.com/ruchir321`), `LinkedIn` (`https://www.linkedin.com/in/ruchirattri/`).

### 1.3 Right column: Rotating 4-card specimen deck (`HeroSpecimenDeck.astro`)

**What is stripped from `astra-2-tactile-editorial.html`:**

- Remove the `Mode` (Model / Notes) segmented bar.
- Remove the `Depth` (L1 / L2 / L3) segmented bar.
- Remove the `Provenance / X-Ray` switch.
- Remove the card-flip button and per-card footer sub-controls (sliders/toggles inside the hero card).

**Single clean interaction contract:**

- **One control strip above or below the stack:** Counter (`01 / 04` in `font-mono tabular-nums`), four interactive tab dots (`role="tablist"` with `aria-selected`, `aria-label="Specimen 1: Enterprise ML Track Record"`, etc.), and compact circular Previous / Next arrow buttons (`min-h-11 min-w-11` mobile, `h-9 w-9` desktop).
- **Direct pointer drag/flick on the active card:** Horizontal pointer drag (`touch-action: pan-y`) snaps to next/previous card when drag exceeds `52px` or quick flick exceeds `22px` in `< 200ms`. No auto-advance timer (prevents distraction while reading metrics and satisfies WCAG 2.2.2).
- **Keyboard support:** Left/Right arrow keys and Home/End cycle cards when focus is inside the deck region.
- **CSP-safe animation:** Card transitions use CSS classes + `data-active-index="0|1|2|3"` + `data-transition="next|prev"` and Web Animations API (`element.animate(...)`) gated behind `!window.matchMedia('(prefers-reduced-motion: reduce)').matches`. Zero inline `style="..."` attributes are written to the DOM (for drag feedback, apply discrete state classes `data-drag-dir="left|right|none"` or CSS custom properties only if CSP-verified; safest approach under strict `style-src 'self'` is discrete drag-tilt classes `data-drag="left"` / `data-drag="right"` with smooth CSS transitions, avoiding inline `element.style.transform` completely).

**Physical specimen card stack visual anatomy:**

- Outer stage (`relative`) renders two decorative stacked backdrop layers behind the active card via `::before` and `::after` pseudo-elements:
  - Back layer 2 (`::before`): electric cobalt plate (`--stack-plate-cobalt`: `#1E40AF` light / `#274690` dark), rotated `2.4deg`, `translate(6px, 2px)`.
  - Back layer 1 (`::after`): cool stone card edge (`--stack-plate-paper`: `#E7E8EC` light / `#171C28` dark), rotated `-1.8deg`, `translate(-3px, 2px)`.
- Active foreground card (`bg-bg-elevated`, `border border-border-strong`, `rounded-[12px]`, `--card-shadow`):
  - **Card Header (`52px`, bottom hairline rule):** Left monospace specimen index (`SPECIMEN 01 / 04` + domain tag), right verified proof badge (emerald text for awards/live status or cobalt for production metrics).
  - **Card Body (2-part split):**
    - Upper graphic plate (`min-h-[148px]`, subtle dot-grid background via CSS `radial-gradient` in `global.css`, zero inline styles): Bespoke inline SVG schematic tailored to the card (100% token-colored via `var(--accent-primary)`, `var(--ink-primary)`, `var(--viz-series-2)`, `var(--rule-hairline)`).
    - Lower structured readout: Newsreader card title (`text-xl sm:text-2xl`), 2-to-3 verified proof metrics in a tight 2-column or 3-column tabular ledger, and a 1-sentence factual summary.
  - **Card Footer (`48px`, top hairline rule):** Left concise stack/credential line (`font-mono text-xs text-ink-muted`), right direct action link (`Open case study ->` or `View full resume ->`).

### 1.4 Verified 4-card deck content specification

| Card       | Index     | Title                                    | Graphic Plate SVG Motif                                                                                                                                             | Verified Headline Metrics                                                                                           | Summary & Destination Link                                                                                                                                                                                                                                 |
| ---------- | --------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Card 1** | `01 / 04` | **Enterprise ML & Data Track Record**    | Split dual-column ledger schematic: Accenture NLP pipeline block (`spaCy + BERT -> Governance`) + CIBC 14M CIW join (`10+ tables -> SHAP`) + UBC Sauder crest rule. | `+60%` NLP accuracy (Accenture) · `~$3K/mo` AWS savings · `14M` client records (CIBC) · `3.8 / 4.0` UBC Sauder MBAN | Former ML Engineer at Accenture (2 yrs, 8-person team Scrum Master, +50% velocity) and Data Scientist at CIBC (250+ feature SHAP credit classifiers). Link: `Full resume ->` (`/resume/`)                                                                  |
| **Card 2** | `02 / 04` | **Agentic Job-Search & Resume Platform** | 4-layer stacked isometric DAG plate (`L1..L4`, 18 Python packages, Telegram human review gate arrow).                                                               | `9,400+ -> 860+` roles screened · `4-layer DAG` (18 pkgs) · `2,000+` offline eval runs                              | Self-hosted multi-agent career platform across 40+ alert senders and 230+ employer boards (10 ATS providers) with Telegram approval gates and provenance-grounded resume edits. Link: `Case study & DAG lab ->` (`/projects/agentic-job-search-platform/`) |
| **Card 3** | `03 / 04` | **CKAN MCP Server**                      | Architectural isometric Toronto civic grid + CN Tower silhouette with 3 callout nodes (`CKAN API`, `8 Read-Only Tools`, `BM25 + SSRF`).                             | `Honorable Mention` Toronto Open Data Awards · `8` read-only default tools · `78` offline pytest tests              | FastMCP 3.4+ server giving plain-language LLM access to City of Toronto open data with PublicAddressResolver SSRF defense and pure-Python BM25 grounding. Link: `Case study & MCP lab ->` (`/projects/ckan-mcp-server/`)                                   |
| **Card 4** | `04 / 04` | **Pix2Pix LAB GAN & Interactive Labs**   | Split grayscale `L*` to CIE `LAB` colorized landscape plate with U-Net 5-layer skip arc + WebGL2 badge.                                                             | `26.87 dB` PSNR (`0.0107` MSE) · `~61 ms` avg inference · `7` browser-native labs                                   | IRJET Vol. 8 Issue 10 published MobileNetV2 Pix2Pix GAN running live in-browser via TensorFlow.js WebGL2, alongside 6 other interactive ML, OR, finance, and civic labs. Link: `Launch LAB sandbox ->` (`/projects/image-colorization-gan/`)               |

---

## 2. Design system tokens & page-by-page layout specification

### 2.1 Tactile Editorial Specimen color tokens (`src/styles/tokens.css`)

All raw hex colors live exclusively in `src/styles/tokens.css` (plus the four synced meta/script constants listed in Section 4). All contrast ratios below were verified programmatically against WCAG 2.1 formulas.

| Token                    | Light: Museum Stone (`data-theme="light"`)                                   | Verified Light Contrast                      | Dark: Obsidian Cobalt (`data-theme="dark"`)                             | Verified Dark Contrast                      | Semantic Role                                          |
| ------------------------ | ---------------------------------------------------------------------------- | -------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------ |
| `--bg-canvas`            | `#F5F5F2`                                                                    | Base canvas                                  | `#0D1017`                                                               | Base canvas                                 | Primary matte reading surface                          |
| `--bg-surface`           | `#ECECE7`                                                                    | Subtle recessed                              | `#151923`                                                               | Subtle recessed                             | Code blocks, inactive segments, dot-grid plate base    |
| `--bg-elevated`          | `#FDFDFB`                                                                    | Specimen card                                | `#1C2230`                                                               | Specimen card                               | Foreground specimen cards, dialogs, menus              |
| `--ink-primary`          | `#0E1015`                                                                    | `17.42:1` vs canvas (AAA)                    | `#F3F4F6`                                                               | `17.29:1` vs canvas (AAA)                   | Display headings, primary card titles, strong prose    |
| `--ink-secondary`        | `#3B4049`                                                                    | `9.54:1` vs canvas (AAA)                     | `#C5CAD4`                                                               | `11.57:1` vs canvas (AAA)                   | Body copy, MDX prose, card summaries                   |
| `--ink-muted`            | `#555B66`                                                                    | `6.25:1` vs canvas (AA)                      | `#8E96A5`                                                               | `6.39:1` vs canvas (AA)                     | Running heads, dates, captions, stack metadata         |
| `--border-hairline`      | `#D6D8DC`                                                                    | 1px divider                                  | `#262D3D`                                                               | 1px divider                                 | Card borders, subtle internal rules                    |
| `--border-strong`        | `#B2B6BE`                                                                    | Control outline                              | `#3C465E`                                                               | Control outline                             | Active card border, secondary buttons, hover borders   |
| `--rule-hairline`        | `#D6D8DC`                                                                    | 1px rule                                     | `#262D3D`                                                               | 1px rule                                    | Row dividers and quiet booktabs rules                  |
| `--rule-strong`          | `#0E1015`                                                                    | 2px rule                                     | `#E5E7EB`                                                               | 2px rule                                    | Section headers, booktabs top/bottom borders           |
| `--rule-accent`          | `#A5B8F0`                                                                    | Accent rule                                  | `#2F4C93`                                                               | Accent rule                                 | Focal underlines and accent dividers                   |
| `--rule-accent-soft`     | `#CAD7F8`                                                                    | Soft accent rule                             | `#1F315E`                                                               | Soft accent rule                            | Secondary divider inside cobalt wash                   |
| `--accent-primary`       | `#1E40AF`                                                                    | `7.99:1` vs canvas (AAA)                     | `#6B9BFF`                                                               | `7.03:1` vs canvas (AAA)                    | Primary CTA, links, focal metrics, SVG primary strokes |
| `--accent-deep`          | `#17328A`                                                                    | `10.34:1` vs canvas / `9.71:1` on wash (AAA) | `#93B8FF`                                                               | `9.55:1` vs canvas / `7.76:1` on wash (AAA) | Hover states, high-contrast labels on `--accent-soft`  |
| `--accent-hover`         | `#17328A`                                                                    | `10.34:1` vs canvas (AAA)                    | `#93B8FF`                                                               | `9.55:1` vs canvas (AAA)                    | Interactive hover/active state                         |
| `--accent-soft`          | `#E8EEFC`                                                                    | `16.37:1` primary ink (AAA)                  | `#162344`                                                               | `14.05:1` primary ink (AAA)                 | Active tab wash, callout sliver fill, selection        |
| `--ink-on-accent`        | `#FDFDFB`                                                                    | `8.56:1` on accent (AAA)                     | `#0D1017`                                                               | `7.03:1` on accent (AAA)                    | Text inside solid `--accent-primary` controls          |
| `--ring-focus`           | `#1E40AF`                                                                    | `7.99:1` vs canvas                           | `#6B9BFF`                                                               | `7.03:1` vs canvas                          | 2px keyboard `:focus-visible` outline                  |
| `--status-positive`      | `#059669`                                                                    | `3.45:1` non-text UI (AA)                    | `#10B981`                                                               | `> 6.0:1` non-text UI                       | Availability dot, live-lab indicator stroke            |
| `--status-positive-text` | `#057A55`                                                                    | `4.90:1` vs canvas / `4.76:1` on wash (AA)   | `#34D399`                                                               | `9.90:1` vs canvas / `8.02:1` on wash (AAA) | Verified/award/live text labels                        |
| `--status-positive-soft` | `#E6F5EF`                                                                    | Positive wash                                | `#102922`                                                               | Positive wash                               | Subtle badge/callout wash for verified status          |
| `--viz-focal`            | `#1E40AF`                                                                    | `7.99:1` vs canvas (AAA)                     | `#6B9BFF`                                                               | `7.03:1` vs canvas (AAA)                    | Primary data series in interactive labs                |
| `--viz-series-2`         | `#057A55`                                                                    | `4.90:1` vs canvas (AA)                      | `#34D399`                                                               | `9.90:1` vs canvas (AAA)                    | Secondary emerald series in charts/labs                |
| `--viz-series-3`         | `#7C3AED`                                                                    | `5.22:1` vs canvas (AA)                      | `#C4B5FD`                                                               | `10.31:1` vs canvas (AAA)                   | Tertiary violet series in multi-series labs            |
| `--viz-series-4`         | `#555B66`                                                                    | `6.25:1` vs canvas (AA)                      | `#8E96A5`                                                               | `6.39:1` vs canvas (AA)                     | Baseline / neutral comparative series                  |
| `--viz-grid`             | `#D6D8DC`                                                                    | 1px chart grid                               | `#262D3D`                                                               | 1px chart grid                              | Chart axes, dot-grid plates, 3D wireframes             |
| `--stack-plate-cobalt`   | `#1E40AF`                                                                    | Decorative back card                         | `#274690`                                                               | Decorative back card                        | Rotated back card 2 in HeroSpecimenDeck                |
| `--stack-plate-paper`    | `#E7E8EC`                                                                    | Decorative mid card                          | `#171C28`                                                               | Decorative mid card                         | Rotated back card 1 in HeroSpecimenDeck                |
| `--card-shadow`          | `0 4px 8px rgba(14, 16, 21, 0.06), 0 18px 30px -12px rgba(14, 16, 21, 0.14)` | Elevation                                    | `0 6px 14px rgba(0, 0, 0, 0.36), 0 20px 36px -12px rgba(0, 0, 0, 0.54)` | Elevation                                   | Tactile specimen card lift                             |
| `--glass-surface`        | `rgba(245, 245, 242, 0.78)`                                                  | Floating chrome                              | `rgba(21, 25, 35, 0.76)`                                                | Floating chrome                             | Scrolled header capsule, `ChapterPill`                 |
| `--glass-surface-strong` | `rgba(253, 253, 251, 0.88)`                                                  | Modal chrome                                 | `rgba(28, 34, 48, 0.88)`                                                | Modal chrome                                | `CommandPalette`, `DiagramZoom`, mobile menu           |
| `--glass-border`         | `rgba(178, 182, 190, 0.56)`                                                  | Glass rim                                    | `rgba(243, 244, 246, 0.14)`                                             | Glass rim                                   | Floating glass hairline                                |
| `--glass-backdrop`       | `rgba(14, 16, 21, 0.28)`                                                     | Dialog backdrop                              | `rgba(5, 7, 11, 0.62)`                                                  | Dialog backdrop                             | Native `<dialog>::backdrop` veil                       |

**Typography & surface invariants (unchanged font stack, updated usage):**

- `--font-display`: `'Newsreader Variable', Georgia, serif` (self-hosted roman + italic)
- `--font-sans`: `'Plus Jakarta Sans Variable', system-ui, sans-serif`
- `--font-mono`: `'JetBrains Mono Variable', ui-monospace, monospace`
- `.paper-grain` inline SVG noise overlay stays mounted in `BaseLayout.astro` (opacity `0.025` light, `0.035` dark, `display: none` on coarse pointers and print).
- New `.specimen-dot-grid` CSS utility in `src/styles/global.css` (`background-image: radial-gradient(var(--viz-grid) 0.9px, transparent 0.9px); background-size: 14px 14px;`) provides the archival graph-paper ground inside hero and project specimen SVG plates with zero inline styles.

### 2.2 Shared shell (`BaseLayout.astro`)

- **Header:** Preserves the matte-at-top to Liquid Glass floating capsule on scroll (`data-scrolled="true"`). Left brand mark pairs a compact `28px` inline geometric `RA` monogram SVG (stroke/fill `currentColor`) with `Ruchir Attri` in `font-display`. Center-right navigation keeps the 5 links (`Home`, `Projects`, `Writing`, `Civic Heartbeat`, `Resume`) with cobalt active underline. Far-right utilities keep `CommandPalette` (`Cmd/Ctrl+K`) and `ThemeToggle`.
- **Footer:** Clean hairline top rule, `Ruchir Attri` + `Toronto, ON`, external links (`GitHub`, `LinkedIn`, `Email`), and agent/feed endpoints (`/llms.txt`, `/rss.xml`, `/civic-heartbeat/rss.xml`).
- **View transitions:** Keep `@view-transition { navigation: auto; }` and extend `[data-vt-title]` / `[data-vt-metric]` selectors in `src/styles/global.css` so all published projects morph smoothly into their detail pages.

### 2.3 Page-by-page layout & component specification

#### Route 1: Home (`/`, `src/pages/index.astro`, `containerSize="wide"`)

1. **Hero (`#hero`):** Two-column Tactile Editorial Specimen hero (Section 1.2 + `<HeroSpecimenDeck />`). Fits inside `1440x900` first viewport.
2. **Section `01 · Selected Work` (`#selected-work`):** `SectionHeader` linking to `All 7 projects ->` (`/projects/`). Renders a 3-column desktop grid (`grid-cols-1 md:grid-cols-3 gap-5`) of `<ProjectSpecimenCard />` components for the 3 featured flagship projects (`ckan-mcp-server`, `agentic-job-search-platform`, `world-bicycle-day`), each displaying its bespoke miniature SVG motif, verified headline metric, period, interactive lab indicator, concise summary, and `Case study ->` link.
3. **Section `02 · Experience & Education` (`#background`):** Open `booktabs` `EditorialList` / `EditorialRow` layout separated into `Experience` (CIBC, Accenture) and `Education` (UBC Sauder MBAN, University of Mumbai BTech), linking to `Full resume ->` (`/resume/`).
4. **Section `03 · Recent Writing & Civic Heartbeat` (compact 2-column editorial ledger, `#dispatches`):** Surfaces the latest published Writing article (`Why More AI Coding Agents Do Not Automatically Move Faster`) and latest Civic Heartbeat issue (`Three Pulses, One Commute`) side by side above a hairline rule so hiring managers discover technical writing and civic data journalism without leaving the home page.
5. **Closing Contact Callout (`#contact`):** Left cobalt sliver (`border-l-[3px] border-l-accent-primary bg-accent-soft`), direct `Email Ruchir` primary CTA + `LinkedIn` and `GitHub` links.
6. **Floating navigation:** `<ChapterPill />` (`Intro`, `Selected work`, `Background`, `Dispatches`, `Contact`).

#### Route 2: Projects Index (`/projects/`, `src/pages/projects/index.astro`, `containerSize="wide"`)

1. **Page header:** Newsreader `<h1>` (`Projects`), concise intro from `PROJECTS_PAGE.intro`, and a compact right-aligned telemetry summary (`7 published case studies · 7 interactive browser labs` once `AgenticDagLab` lands).
2. **Progressive-enhancement filter bar (`data-project-filters`):** Preserves URL-synced `?category=` filtering (`All`, `Featured`, `Interactive Labs`, `AI & Agents`, `Civic & Data`, `ML & Research`) styled as crisp hairline tabs with cobalt bottom active indicator and tabular counts.
3. **Specimen Card Grid (`data-project-grid`):** Transitions from plain bordered text cells to a responsive 2-column desktop grid (`grid-cols-1 md:grid-cols-2 gap-5`) of `<ProjectSpecimenCard />` tiles:
   - Tactile card surface (`bg-bg-elevated border border-border-hairline rounded-[10px]`, subtle hover lift `-translate-y-0.5` + `border-accent-primary` transition in `160ms`).
   - Top header row: Period (`font-mono`) + status badge (`Interactive Lab` in `--status-positive-text` on `--status-positive-soft`, `Live Demo` in `--accent-deep`, `Featured` in `--ink-muted`).
   - Miniature SVG Specimen Plate (`h-28` on `.specimen-dot-grid` with hairline border) rendering the project's bespoke inline SVG motif from `<ProjectMotif id={project.id} />`.
   - Verified headline metric (`data-vt-metric`, Newsreader tabular numeral in `--accent-primary` + uppercase monospace label).
   - Title (`data-vt-title`), 2-line summary, top 5 stack items (`font-mono text-xs`), and footer action (`Case study ->` + optional `Live Lab` anchor `/projects/<id>/#lab`).
   - **Draft handling:** `draft: true` projects remain excluded from the build (`getCollection('projects', ({ data }) => !data.draft)`), while `<ProjectMotif />` and the matrix below define all 10 entries so any un-drafted project renders cleanly on day one.

#### Route 3: Project Detail (`/projects/[id]/`, `src/pages/projects/[id].astro`, `containerSize="default"`)

1. **Back link & header:** `<- Back to projects`, `<h1>` (`data-vt-title`), monospace metadata line (`period · role · stack`), summary paragraph, and action row (`View repository`, `Open live demo` / `Read paper (PDF)`, `CopyMarkdownControl`).
2. **Sticky on-page Jump-to bar (`data-toc-nav`):** IntersectionObserver-driven active heading indicator in electric cobalt.
3. **Specimen Metric Strip (`<MetricStrip />`):** Open `booktabs` 3-column metric bar (`2px` `--rule-strong` top/bottom) carrying `data-vt-metric`.
4. **Architecture & Evaluation Callouts:** Left-sliver `<Callout />` blocks (`architectureSummary` in cobalt sliver, `agentEvalNotes` in emerald sliver).
5. **Interactive Lab & Architecture Diagram Zone:** All 7 published projects render their interactive browser lab (`#lab` anchor target) inside a `2px` `--rule-strong` framed specimen workbench with zero raw hexes and full dark/light token responsiveness, paired with `<DiagramZoom />` where present.
6. **MDX Editorial Prose (`.prose-editorial`):** `65ch` measure, `booktabs` tables with `.focal-row` cobalt wash, semantic Prism syntax tokens mapped to `--accent-primary` / `--accent-deep` / `--ink-primary`.
7. **Adjacent Project Footer Navigation:** Newer / Earlier project links separated by a `2px` `--rule-strong` rule.

#### Route 4: Civic Heartbeat (`/civic-heartbeat/` & `/civic-heartbeat/[slug]/`)

- **Index (`/civic-heartbeat/`, `containerSize="default"`):** Page header with `RSS Feed` link (`/civic-heartbeat/rss.xml`), followed by an `EditorialList` of issues (`Issue 01 · Dec 12, 2026`, tags, reading time, and an inline emerald `Web Audio Instrument` indicator when `entry.data.instrument !== 'none'`).
- **Issue Detail (`/civic-heartbeat/[slug]/`, `containerSize="default"`):** Keeps the editorial publication header (`Toronto Civic Heartbeat · Issue 01 · 2025-01-01 to 2026-10-31`), sticky Jump-to TOC, `<CivicHeartbeatPlayer />` (canvas colors updated via `getComputedStyle` to read the new Museum Stone / Obsidian Cobalt `--viz-*` tokens so Subway, Streetcar, and Bus lanes stay high-contrast in both themes), `Divider`, `.prose-editorial` body with full data tables, and adjacent issue links.

#### Route 5: Writing (`/writing/` & `/writing/[slug]/`)

- **Index (`/writing/`, `containerSize="default"`):** Clean editorial header (`Writing`, `WRITING_PAGE.intro`), `EditorialList` of published essays with publication date, topic tags, summary, and reading time.
- **Article Detail (`/writing/[slug]/`, `containerSize="default"`):** `<- Back to writing`, Newsreader `<h1>`, metadata line (`published · updated · readingTime · tags`), sticky Jump-to TOC, `Divider`, `.prose-editorial` long-form prose (`65ch`), and adjacent article links. Add `<CopyMarkdownControl />` only if Markdown generation is extended to writing in a future stage; otherwise keep the chrome minimal and reading-focused.

#### Route 6: Resume (`/resume/`, `containerSize="default"`)

- **Header:** Full-width resume masthead (`AI, ML & Data Systems Engineer · Toronto, ON`, `Ruchir Attri`, summary paragraph), primary `Download PDF` cobalt button (`/assets/pdf/Resume_Ruchir_Attri.pdf`), inline contact links (`Email`, `GitHub`, `LinkedIn`), and print-hidden `Letter PDF · Toronto, ON` note.
- **Sticky/compact Jump-to bar:** `01 Experience`, `02 Selected projects`, `03 Technical skills`, `04 Education`.
- **Four `booktabs` sections:** `EditorialList` / `EditorialRow` ledgers for Experience (CIBC, Accenture), Selected Projects (3 lead builds expanded + native `<details>` disclosure for the 6 earlier projects with Case Study and external links), Technical Skills (4 grouped rows), and Education (UBC Sauder MBAN, University of Mumbai BTech).
- **Bottom agent-format bar:** `Plain-text & agent formats` + `<CopyMarkdownControl mdHref="/resume.md" />`.
- **Print stylesheet (`@media print`):** Preserves clean black-on-white output hiding header, footer, `.paper-grain`, and `[data-print-hide]` controls.

---

## 3. Granular 10-project card & interactability matrix

All 10 MDX entries in `src/content/projects/` are mapped below. Every metric is taken verbatim from its MDX frontmatter or `src/data/resume.ts`. Inline SVG motifs live in a single zero-JS Astro component `src/components/primitives/ProjectMotif.astro` (`viewBox="0 0 320 112"`, `aria-hidden="true"`, token colors only).

| #   | Project ID & Title                                                           | Status / Tier                                | Bespoke Miniature SVG Motif (`320x112`)                                                                                                                         | Verified Headline Metric                                                                       | Card Affordance                                                                                                                           | Deep Lab Interactability on Detail Page                                                                                                                                                                                                                                                                  |
| --- | ---------------------------------------------------------------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `ckan-mcp-server`: **CKAN MCP Server**                                       | Published · Flagship · Featured (`order: 1`) | Isometric Toronto civic block grid with CN Tower spire, 3 dashed protocol callout arcs (`CKAN`, `8 Tools`, `BM25`), and cobalt shield node.                     | `Honorable Mention` (Toronto Open Data Awards; `8 read-only tools`; `78` offline pytest tests) | `Interactive Lab` emerald badge + `Featured` label; `data-vt-title` / `data-vt-metric`; `Case study ->` + `Lab` jump.                     | **Existing `CkanMcpLab.astro`:** 3-tab WAI-ARIA workbench: (1) 4-stage MCP protocol trace across captured Toronto Open Data scenarios with payload savings bar, (2) live client-side Okapi BM25 grounding over `toronto.ca` bylaw chunks, (3) 5-gate SSRF & redirect guard tester.                       |
| 2   | `agentic-job-search-platform`: **Agentic Job-Search & Resume Platform**      | Published · Flagship · Featured (`order: 2`) | Four stacked horizontal isometric layer slabs (`L1` to `L4`, 18 package ticks) connected by downward acyclic arrows and a right-side Telegram human-gate loop.  | `9,400+ -> 860+` Roles Screened (`4-layer DAG`, `18` Python packages, `2,000+` eval runs)      | `Interactive Lab` emerald badge (after Stage 3) + `Featured` label; `data-vt-title` / `data-vt-metric`; `Case study ->` + `DAG Lab` jump. | **NEW `AgenticDagLab.astro` (detailed in Section 3.1):** Interactive 4-layer DAG & human-in-the-loop walkthrough replacing static-only view (keeps `<DiagramZoom><AgenticPlatformDiagram /></DiagramZoom>`).                                                                                             |
| 3   | `world-bicycle-day`: **Toronto on Two Wheels**                               | Published · Flagship · Featured (`order: 3`) | 25-ward faceted grid map silhouette paired with a dual-line ridership forecast curve (`665K -> 7.8M -> 10.14M`) and emerald anomaly markers.                    | `39,969` Theft Records (`17,137` parking assets; `10.14M` trips 2028 forecast)                 | `Interactive Lab` emerald badge + `Featured` label; `data-vt-title` / `data-vt-metric`; `Case study ->`.                                  | **Existing `TorontoCyclingLab.astro`:** 3-tab civic analytics lab: (1) Laplace-smoothed Naive Bayes theft risk scorer across 17 police divisions, 4 hour buckets, and 7 premises types, (2) 25-ward theft-to-parking infrastructure gap scrubber, (3) Holt 2028 ridership forecast with confidence band. |
| 4   | `freight-flow`: **Canadian Marine Freight Flow Analytics**                   | Published · Flagship (`order: 4`)            | Split seasonal bar chart (`+35.1k` Oct vs `-68.1k` Feb) beside a 93-month TEU sparkline marking the `681.8k` peak and `419.4k` Jul 2023 BC strike trough.       | `93 months` Coverage (`51,237.9k` cumulative TEUs; `4.82%` MAPE 6-mo forecast)                 | `Interactive Lab` emerald badge; `data-vt-title` / `data-vt-metric`; `Case study ->`.                                                     | **Existing `FreightFlowLab.astro`:** Interactive 93-month STL decomposition + 6-month Holt-Winters forecast cursor with shock presets (including Jul 2023 BC port strike), 4x12 marine corridor seasonality heatmap, and multimodal share breakdown.                                                     |
| 5   | `image-colorization-gan`: **Colorization of Black and White Images**         | Published · Lab (`order: 5`)                 | Split-frame mountain-and-lake vector scene: left half monochrome `L*` stipple, right half cobalt/emerald/amber CIE `LAB` chroma with 5-layer U-Net arc overlay. | `26.87 dB` Best LAB GAN (`0.0107` MSE; `~61 ms` avg inference; IRJET V8 I10)                   | `Interactive Lab` emerald badge; `data-vt-title` / `data-vt-metric`; `Case study ->`.                                                     | **Existing `ColorizationLab.astro`:** Live client-side TensorFlow.js (WebGL2 + CPU fallback) inference workbench comparing Pix2Pix MobileNetV2 (LAB) and 231,682-param Baseline CNN across 6 held-out CC0 landscapes with before/after split scrubber.                                                   |
| 6   | `kidney-paired-donation`: **Kidney Paired Donation Optimization**            | Published · Lab (`order: 6`)                 | Bipartite donor-patient matching graph on left connected by cobalt augmenting-path edges to a 3-node directed exchange cycle (`A -> B -> C -> A`) on right.     | `605` MILP Runs (`87` peak compatible matches at `0.95` donor-to-patient ratio)                | `Interactive Lab` emerald badge; `data-vt-title` / `data-vt-metric`; `Case study ->`.                                                     | **Existing `KpdOptimizationLab.astro`:** 2-tab OR workbench: (1) Live deterministic bipartite augmenting-path & 2-way/3-way cycle exchange graph solver over ABO/Rh and tissue compatibility matrices, (2) interactive 3D 11x11 response surface canvas across 121 verified cell means (605 runs).       |
| 7   | `betting-against-beta`: **Betting Against Beta & Factor Replication**        | Published · Lab (`order: 7`)                 | Security Market Line plot: dashed theoretical CAPM line vs flatter empirical cobalt SML passing through 5 quintile dots (`Q1..Q5`) with emerald alpha arrow.    | `0.50%` Monthly Mean (`0.0059` FF3 alpha, `t = 5.208`, `2,981,527` stock-months)               | `Interactive Lab` emerald badge; `data-vt-title` / `data-vt-metric`; `Case study ->`.                                                     | **Existing `BettingAgainstBetaLab.astro`:** 3-tab asset-pricing workbench: (1) Empirical SML & 5-quintile CAPM/FF3 toggle, (2) 1930 to 2023 FF3 factor attribution and regime breakdown, (3) Frazzini-Pedersen leverage-constraint and weighting simulator.                                              |
| 8   | `hr-analytics-canada-retail`: **CanadaRetail HR & Store Turnover Analysis**  | **Draft (`draft: true`)** · Lab (`order: 7`) | 22-month dual-peak seasonal wave marking August turnover spikes (`7.07%` 2018, `7.47%` 2019) next to a compact 4-quadrant cohort scatter.                       | `591` Retail Stores (`13,002` store-months; `8,798` employees; `r = 0.016`)                    | Excluded from production until `draft: false`. When published: `Interactive Lab` badge + `Case study ->`.                                 | **Existing `AnalyticsLabChart.astro` (`variant="hr"`):** 2-tab specimen: (1) interactive 22-month voluntary turnover curve with crosshair readout, (2) performance vs turnover cohort comparison.                                                                                                        |
| 9   | `sec-10k-text-analytics`: **SEC 10-K Industry Text Analytics**               | **Draft (`draft: true`)** · Lab (`order: 8`) | Document filing lines radiating into a 6-node Word2Vec cosine-similarity constellation anchored on `SIC 59` retail terms.                                       | `68 SIC groups` Filtered (`387` SIC 59 firms; `27-yr` panel / `7` 2020 10-K filings)           | Excluded from production until `draft: false`. When published: `Interactive Lab` badge + `Case study ->`.                                 | **Existing `AnalyticsLabChart.astro` (`variant="sec10k"`):** Interactive Word2Vec nearest-neighbor cosine similarity explorer + 2008 crisis price-drop inspection across SIC 59 firms.                                                                                                                   |
| 10  | `socialbuzz-marketing-capstone`: **SocialBuzz Content & Reaction Analytics** | **Draft (`draft: true`)** · Lab (`order: 9`) | Horizontal ranked popularity bars for top 5 content categories (`animals` leading at `74,965`) beside a 3x3 RFM tier matrix glyph.                              | `24,573` Cleaned Reactions (`16` categories; `400` RFM-scored users, `21` RFM-333)             | Excluded from production until `draft: false`. When published: `Interactive Lab` badge + `Case study ->`.                                 | **Existing `AnalyticsLabChart.astro` (`variant="socialbuzz"`):** Interactive category popularity & sentiment ratio explorer alongside RFM influencer rankings.                                                                                                                                           |

### 3.1 New interactive lab spec: `AgenticDagLab.astro` (4-layer DAG walkthrough)

`agentic-job-search-platform` is the only published flagship project without an interactive lab. Stage 3 adds `src/components/interactive/AgenticDagLab.astro`, embedded directly in `src/content/projects/agentic-job-search-platform.mdx` and added to `INTERACTIVE_LAB_IDS` in `src/data/home.ts`.

**Architecture & strict fact grounding (zero fabricated package names or metrics):**

- **Container:** Framed by `2px` `--rule-strong` top and bottom rules (`id="agentic-dag-lab"`, `data-agentic-dag-lab=""`, `data-pagefind-ignore=""`).
- **Top WAI-ARIA tablist (2 focused views):**
  1. **Tab 1: `1. 4-Layer Dependency DAG (18 Packages)`**
     - Interactive vertical 4-layer SVG schematic (`Layer 01` through `Layer 04`, showing the strict acyclic dependency direction and the 19 circular dependencies eliminated).
     - Clicking or keyboard-selecting any layer (`L1` through `L4` buttons with `aria-pressed`) highlights that layer in electric cobalt, dims non-adjacent layers, and updates a structured readout panel sourced strictly from verified project facts:
       - **Layer 01: Core Contracts & Provenance Store:** Strict Pydantic v2 owner config, SQLite leased worker queue and discovery store, provenance-locked master career profile (`provenance_version = 2`), and Unix domain socket credential boundary (isolating model API keys, read-only mail OAuth tokens, and bot tokens from web/worker containers).
       - **Layer 02: Intake, Inference Boundary & Sandboxed Builders:** 40+ alert senders and 230+ employer boards across 10 ATS providers (`9,400+` postings collected), shared 3-provider LLM failover boundary (Anthropic, Gemini, Claude CLI with cooldowns and file-locked spend caps), and Linux Landlock + `RLIMIT_*` sandboxed XeLaTeX/Tectonic PDF compilation with `pypdf` verification.
       - **Layer 03: Fixed-Role Agents & Quality Gates:** Relevance Judge (`proceed` / `reject` against role-family policies, narrowing to `860+` target roles), Item-Level Resume Curator (cites verified career evidence IDs and exact substrings from `J1..J120`), Application Q&A Drafter & Answer Memory (abstains on personal/legal/compensation fields), deterministic prose/ATS validators, and progressive 2-page US Letter layout repair.
       - **Layer 04: Human Review, Observability & Offline Evals (+1 Eval Package):** Telegram operator bot pause/approval gates (240-second inline Q&A replies, bounded 5-to-10-minute attended browser handoffs for CAPTCHA/2FA), local FastAPI review UI, Langfuse prompt traces, Prometheus/Grafana alerts, read-only FastMCP stdio query server, and the 18th package: offline evaluation harness (`2,000+` scrubbed runs, paired baselines, 2-run release canaries, 48h guards).
  2. **Tab 2: `2. Provenance & Human-Gate Trace`**
     - Interactive 5-step pipeline stepper (`1. Intake & Triage` -> `2. Relevance Judge` -> `3. Telegram Escalation` -> `4. Provenance-Locked Curation` -> `5. Landlock PDF & Verification`) with Prev/Next and step buttons.
     - Displays a verified, anonymized decision trace showing the exact guardrail checked at each stage (e.g., `J1..J120` exact-substring match check, `provenance_version = 2` career ID citation check, 1-retry deterministic prose/ATS check, and `pypdf` layout/hyperlink check) plus what happens on failure (abstain or pause in Telegram; zero fabricated claims merged).
- **CSP & accessibility compliance:** Zero React, zero inline `style` attributes, zero external assets; state toggling uses `classList`, `hidden`, `aria-selected`, `aria-pressed`, and `aria-live="polite"` status readouts inside a standard Astro `<script>` module.

---

## 4. Astro 7 CSP-safe implementation checklist

### Stage 1: Design system tokens, shell, and theme sync

- [ ] Update `src/styles/tokens.css` with the Museum Stone (Light) and Obsidian Cobalt (Dark) tokens from Section 2.1, including `--status-positive`, `--status-positive-text`, `--status-positive-soft`, `--stack-plate-cobalt`, `--stack-plate-paper`, and `--card-shadow`.
- [ ] Expose all new tokens inside `@theme inline` in `src/styles/global.css`, add `.specimen-dot-grid`, update `.paper-grain` opacity, and expand `[data-vt-title]` / `[data-vt-metric]` view-transition selectors as needed.
- [ ] Sync raw theme-color meta constants in all four non-CSS locations:
  - `SITE.themeColor` in `src/data/site.ts` -> `'#F5F5F2'`
  - `themeInitScript` in `src/layouts/BaseLayout.astro` -> dark `#0D1017` (SHA-256 hash auto-recomputes via `createHash('sha256')` and registers with `Astro.csp?.insertScriptHash`)
  - `THEME_COLORS` in `src/components/interactive/ThemeToggle.astro` -> `{ light: '#F5F5F2', dark: '#0D1017' }`
  - OG template palette in `scripts/generate-og.mjs` -> Museum Stone `#F5F5F2`, Deep Carbon `#0E1015`, Electric Cobalt `#1E40AF`.
- [ ] Update `src/components/primitives/Container.astro` (`wide`: `max-w-[74rem]`) and add the inline `RA` monogram SVG in `src/layouts/BaseLayout.astro` header.
- [ ] Update `src/pages/design-system.astro` and `docs/design-system.md` to document and visually verify all new tokens in both light and dark modes.

### Stage 2: Hero 4-card specimen deck & Projects Index specimen cards

- [ ] Create `src/data/hero-deck.ts` containing the 4 verified specimen cards (Card 1 Enterprise ML, Card 2 Agentic Platform, Card 3 CKAN MCP Server, Card 4 Pix2Pix LAB GAN & Interactive Labs) with zero unverified claims.
- [ ] Build `src/components/interactive/HeroSpecimenDeck.astro` with:
  - Single navigation strip (counter `01 / 04`, 4 tab dots, Prev/Next buttons) + horizontal pointer drag/flick + Left/Right keyboard navigation.
  - Zero inline `style="..."` attributes (use `data-active-index`, CSS classes, and WAAPI `element.animate()` gated on `prefers-reduced-motion: reduce`).
- [ ] Create `src/components/primitives/ProjectMotif.astro` housing all 10 bespoke inline SVG motifs (`viewBox="0 0 320 112"`, semantic `var(--...)` strokes/fills only).
- [ ] Create `src/components/primitives/ProjectSpecimenCard.astro` and wire it into `src/pages/index.astro` (`01 · Selected Work`) and `src/pages/projects/index.astro` (updating the filter script so card visibility toggles cleanly without stale `border-r`/`border-b` cell classes).
- [ ] Add the compact `03 · Dispatches` (Writing + Civic Heartbeat) section to `src/pages/index.astro` and update `homeChapters` for `<ChapterPill />`.

### Stage 3: `AgenticDagLab.astro`, lab token audit, and full QA verification

- [ ] Build `src/components/interactive/AgenticDagLab.astro` (4-layer DAG explorer + 5-step Provenance & Human-Gate trace), embed it in `src/content/projects/agentic-job-search-platform.mdx`, and add `'agentic-job-search-platform'` to `INTERACTIVE_LAB_IDS` in `src/data/home.ts`.
- [ ] Audit all 7 existing interactive labs (`CkanMcpLab`, `TorontoCyclingLab`, `FreightFlowLab`, `ColorizationLab`, `KpdOptimizationLab`, `BettingAgainstBetaLab`, `AnalyticsLabChart`) plus `CivicHeartbeatPlayer` to verify they consume only semantic CSS variables (`var(--accent-primary)`, `var(--viz-*)`, `getComputedStyle`) with zero hardcoded ochre/amber hexes and zero inline `style` attributes.
- [ ] Confirm `astro.config.mjs` CSP directives remain untouched (`default-src 'self'`, `font-src 'self'`, `assetsInlineLimit: 0`, zero `'unsafe-inline'`, zero `'unsafe-eval'`, zero `<ClientRouter />`, zero new npm dependencies).
- [ ] Run the full repository verification suite and resolve any failures before shipping:
  1. `npm run check` (`astro check && tsc --noEmit`)
  2. `npm run lint`
  3. `npm run format:check`
  4. `npm run build` (static build + `llms.txt`/`llms-full.txt`/`resume.md`/`projects/*.md` + OG PNGs + Pagefind index)
  5. `npm run security:lockfile` and `npm run security:audit`
  6. `npm run security:pii`
  7. `npm run qa:links`
  8. `npm run qa:browser` (desktop `1440x900` + mobile `375x812`, light + dark themes, zero console/CSP errors, zero horizontal overflow, axe-core WCAG 2.1 AA pass across all routes including `/design-system/`).

---

Authored by: Hermes Agent coder (gemini-4-neon)
