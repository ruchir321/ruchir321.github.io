# Web analytics and unified campaign integration plan

**Branch scope:** Merged on `main` (owner policy decisions applied, consent banner and `privacy.astro` updated, and production beacon Worker configured).

This document records the architecture, compliance review, event taxonomy, unified campaign schema, and live prototype benchmark comparing five `$0`-eligible web analytics options for `tothedata.org` (`ruchir321.github.io`) paired with the local Instagram analytics desk.

## 1. Hosting topology and security constraints

`ruchir321.github.io` builds a static Astro 7.4.13 multi-page site (`output: 'static'`, `site: 'https://tothedata.org'`) and deploys through three Cloudflare Workers (`tothedata-web`, `tothedata-redirect`, `tothedata-beacon`) plus a GitHub Pages canonical redirect stub:

- **Primary origin (`tothedata.org`):** `tothedata-web` (`cloudflare.config.ts`) serves `dist/` via Cloudflare Workers Static Assets (`htmlHandling: 'auto-trailing-slash'`, `notFoundHandling: '404-page'`, observability logs/traces at `headSamplingRate: 0.1`).
- **Shortlink and apex redirector (`www.tothedata.org`, `go.tothedata.org`):** `tothedata-redirect` (`workers/redirect/src/router.ts`) issues 301 redirects for `www` and 302 redirects for 28 slugs in `SHORTLINK_MAP` (`/ig`, `/ep01-ig` through `/ep04-sub`, `/pdf`, and legal pages) with `Cache-Control: no-store`.
- **First-party telemetry collector (`tothedata.org/_v/e*`):** `tothedata-beacon` (`workers/beacon/cloudflare.config.ts`) attaches via a Cloudflare Zone Route (`pattern: 'tothedata.org/_v/e*'`, `zone: 'tothedata.org'`, deliberately omitting `domains` so it never collides with `tothedata-web`'s Custom Domain) and writes validated events to Workers Analytics Engine dataset `tothedata_web_events` with invocation logs disabled (`invocationLogs: false`, `redactQueryString: true`, `traces.enabled: false`).
- **GitHub Pages stub (`ruchir321.github.io`):** `scripts/build-gh-pages-redirect.mjs` redirects portfolio routes to `https://tothedata.org/*` while preserving `window.location.search + window.location.hash`.

Every HTML response enforces strict CSP across two complementary layers:

- **Document `<meta>` CSP (`astro.config.mjs`):** Astro generates per-page SHA hashes for bundled scripts alongside `default-src 'self'; base-uri 'self'; object-src 'none'; form-action 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'`.
- **Edge HTTP CSP and security headers (`public/_headers`):** `Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'`, paired with `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Cross-Origin-Resource-Policy: same-origin`.
- Zero `'unsafe-inline'`, zero `'unsafe-eval'`, zero `<ClientRouter />` (navigation uses native CSS `@view-transition { navigation: auto; }`), and zero runtime requests to external origins.
- `scripts/qa-browser.mjs` fails the build on any external origin request on `/` or when decoded JS on `/` exceeds `95 KiB` (`97,280 B`; baseline before this integration was `77,770 B`).

A same-origin first-party beacon endpoint (`POST /_v/e`) handled by `tothedata-beacon` on Zone Route `tothedata.org/_v/e*` satisfies `script-src 'self'` and `connect-src 'self'` with zero external requests and zero third-party scripts, while writing validated records to Workers Analytics Engine (`tothedata_web_events`).

If collection is ever moved to a dedicated owned subdomain (for example `https://collect.tothedata.org`), CSP relaxation is strictly bounded to `connect-src 'self' https://collect.tothedata.org` (never relaxing `script-src`, never using `*`), and `workers/beacon/src/collector.ts` enforces explicit `https://` `ALLOWED_ORIGINS` allowlisting, rejects `Sec-Fetch-Site: cross-site` (`403`), rejects wildcard entries, emits `Access-Control-Allow-Origin: <matched origin>` with `Vary: Origin` and `Cross-Origin-Resource-Policy: same-site`, and omits `Access-Control-Allow-Credentials`.

## 2. Privacy, consent, and Global Privacy Control analysis

### Regulatory requirements

- **ePrivacy Directive Art. 5(3) and CNIL exemption (EU/EEA):** Storing or reading identifiers in browser cookies or Web Storage (`localStorage` or `sessionStorage`) normally requires prior opt-in consent. France's CNIL permits an opt-out exemption for strictly first-party, non-cross-site audience measurement when data is anonymized, retention is bounded (CNIL recommends 13 months for cookies and 25 months for raw data), and users can opt out easily.
- **PIPEDA and Quebec Law 25 (Canada):** Quebec's Law 25 requires default-off opt-in consent before activating technologies capable of identifying, locating, or profiling an individual, and does not grant a blanket audience measurement exemption matching CNIL. `src/pages/privacy.astro` discloses zero tracking cookies, zero ad pixels, zero third-party fingerprinting scripts, strictly necessary `localStorage` limited to theme, motion, and `tothedata_consent`, and opt-in first-party aggregated analytics (`sid`, `landing_path`, `ref_host`) with 3-month retention in Cloudflare Workers Analytics Engine and invocation logs disabled.
- **Global Privacy Control (GPC):** Under US state privacy laws (CCPA/CPRA, CPA) and browser privacy tools such as Brave Shields, `navigator.globalPrivacyControl === true` and HTTP header `Sec-GPC: 1` express a machine-readable opt-out signal.

### Opt-in consent banner and attribution implementation

Per owner Decision 2, `src/components/interactive/ConsentBanner.astro` and `src/scripts/analytics-beacon.ts` implement a strict default-off opt-in consent model compliant with GDPR/ePrivacy (EDPB Cookie Banner Taskforce), Quebec Law 25 Section 8.1, PIPEDA, and CCPA/CPRA GPC:

- **Default-off prior blocking:** Zero beacons (`POST /_v/e`) fire and zero `tothedata_utm` entries are written to `sessionStorage` until a visitor clicks **Accept analytics**.
- **First-layer visual symmetry:** **Reject analytics** and **Accept analytics** sit side-by-side with identical size, contrast, border, and typography. Dismissing with **Close** or `Escape` keeps analytics off.
- **Easy withdrawal:** Persistent **Analytics preferences** buttons in both site footers (`BaseLayout.astro`) and on `src/pages/privacy.astro` reopen the controls at any time; clicking **Reject analytics** clears `tothedata_utm` from `sessionStorage` and halts all subsequent events immediately without reload.
- **Strictly necessary local storage:** `localStorage` stores only theme, motion, and `tothedata_consent` (`granted` or `denied`). Zero tracking cookies are set.
- **Dual attribution support:** When consent is granted, default tab mode stores `{ utm_source, utm_medium, utm_campaign, utm_content, landing_path, sid }` (`sid` is a 16-character random hex string) in tab-scoped `sessionStorage` (`tothedata_utm`), discarded when the tab closes. Setting `sessionStorage.setItem('tothedata_attr_mode', 'stateless')` omits `sid` and writes zero `sessionStorage`.

Both `analytics-beacon.ts` and `workers/beacon/src/collector.ts` honor opt-out signals unconditionally:

- Client stops before creating storage or emitting requests if `navigator.globalPrivacyControl === true`, `localStorage.getItem('tothedata_optout') === '1'`, or `localStorage.getItem('tothedata_owner_ignore') === '1'`.
- Worker collector inspects `Sec-GPC: 1` and returns `204 No Content` with zero writes to Analytics Engine or D1.
- Raw IP addresses, raw `User-Agent` strings, email addresses, and non-allowlisted query strings are never stored, and `tothedata-beacon` disables Workers invocation logs (`invocationLogs: false`, `redactQueryString: true`, `traces.enabled: false`). Maximum spatial and device granularity is Cloudflare's two-letter `request.cf.country` code and three viewport buckets (`mobile`, `tablet`, `desktop`).

## 3. Ad-blockers, telemetry boundaries, and Google Search Console

### Ad-blocker reality and honest boundaries

Technical visitors frequently run uBlock Origin, Brave Shields, Pi-hole, or Firefox Enhanced Tracking Protection. Filter lists such as EasyPrivacy block URLs matching `/analytics`, `/collect`, `/gtag/js`, `cloudflareinsights.com`, `umami`, and `plausible`. Routing same-origin collection through `/_v/e` avoids naive rule-list pattern matches, while honoring `navigator.globalPrivacyControl` and `Sec-GPC: 1` respects user-initiated privacy signals (including Brave's default GPC setting observed during live testing).

What web analytics can report accurately:

- Aggregate route popularity, landing pages, and UTM campaign performance (`ep01` through `ep04`, placement discriminators via `utm_content`).
- Interactive usage across the 3D exhibition carousel, 10 project labs, 25-ward Civic Atlas, Command Palette, Copy as Markdown, Diagram Zoom, Theme Toggle, and scroll-depth milestones.
- Resume PDF clicks, 25-Ward PDF clicks, outbound GitHub/LinkedIn/Instagram clicks, and coarse country/viewport distributions.

What web analytics cannot reveal:

- Individual visitor identity (name, email, employer resolution, or social profile).
- Cross-device or multi-day unique visitor counts (by design, without persistent identifiers).
- Visitors running strict JS blockers or GPC suppression.
- Direct fetches of non-HTML assets (`/assets/pdf/*.pdf`, `/downloads/*.pdf`, `/llms.txt`, `/llms-full.txt`, `/resume.md`, `/projects/*.md`), which execute zero client JS and are observable only through shortlink redirects (`go.tothedata.org/pdf`) or Cloudflare edge logs.

### Pre-click discovery via Google Search Console (GSC)

On-site beacons only fire after a page loads. Pairing them with the Google Search Console Search Analytics API (`$0`; `1,200` QPM per site/user, `40,000` QPM and `30,000,000` QPD per GCP project) adds zero-JS, blocker-immune search impressions, clicks, CTR, and average search position per `page` and `query`. Incremental daily pulls per `metric_date` keep queries small and stay well inside GSC short-term (10-minute) and long-term (1-day) load quotas.

## 4. Event taxonomy and UTM convention (R3)

### Minimal PII-free payload schema (`v: 1`, `<= 512 B`)

`analytics-beacon.ts` sends compact JSON payloads (`max 406 B` observed in live benchmark) via `navigator.sendBeacon('/_v/e', ...)` with `fetch('/_v/e', { method: 'POST', keepalive: true })` fallback. `workers/beacon/src/collector.ts` enforces strict key allowlisting, rejects payloads over `512` UTF-8 bytes (`413`), rejects non-`POST` methods (`405`), rejects cross-origin requests (`403`), and rejects email, IPv4, or query-string patterns (`400`).

| Field                                                     | Constraints                                | Purpose                                                                                                                                                                           |
| --------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `v`                                                       | `1`                                        | Schema version                                                                                                                                                                    |
| `event`                                                   | 11-value enum                              | `page_view`, `carousel_step`, `lab_interact`, `atlas_interact`, `palette_use`, `copy_markdown`, `diagram_zoom`, `outbound_click`, `file_download`, `scroll_depth`, `theme_toggle` |
| `path`, `landing_path`                                    | `/...`, max 128 chars, no query/hash       | Current normalized route and tab landing route                                                                                                                                    |
| `route_group`                                             | 8-value enum                               | `home`, `portfolio`, `project_case_study`, `writing`, `resume`, `civic_atlas`, `legal`, `other` (`/design-system/` excluded)                                                      |
| `entity_id`, `action`, `label`                            | Bounded slugs (64 / 48 / 64 chars)         | Target component/item, interaction verb, target bucket                                                                                                                            |
| `val`                                                     | Optional finite number                     | Carousel plate index (`0..6`), scroll milestone (`25`, `50`, `75`, `90`), committed range slider value                                                                            |
| `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` | Sanitized `[a-z0-9_-]` (32/32/64/64 chars) | Campaign attribution                                                                                                                                                              |
| `ref_host`                                                | External hostname only (max 64 chars)      | Stripped of path and query; omitted on same-origin navigation                                                                                                                     |
| `sid`                                                     | Optional 16-char hex                       | Ephemeral tab ID; omitted in strict stateless mode                                                                                                                                |
| `vp`, `syn`                                               | `mobile\|tablet\|desktop`, `0\|1`          | Viewport bucket and synthetic QA flag                                                                                                                                             |

### Control coverage and privacy filters

- **3D carousel (`/`):** `#atlas-carousel-slider` (`change`), `[data-atlas-jump]`, `[data-atlas-prev]`, `[data-atlas-next]`, `[data-atlas-pulse-toggle]`, and card toggles inside `[data-atlas-card]` emit `carousel_step`.
- **Interactive labs and trajectory (`/projects/*`, `/about/`):** Tab buttons, run/play triggers, preset buttons, `[data-ckan-ssrf-form]` submit, `[data-stop-btn]`, `<select>`, and `<input type="range">` (`change` only) emit `lab_interact`. Free-text inputs (`[data-ckan-bm25-input]`, SSRF URL field) are never logged.
- **Civic Atlas and ledgers (`/atlas/`, `/wards/`, `/towers/`):** `[data-atlas-layer]`, `#home-ward-select`, `#toronto-map path`, `#hero-ward-cta`, `[data-ward-view]`, and `[data-sort-col]` emit `atlas_interact`. `#ward-search` and `#tower-search` are ignored.
- **Global controls (`BaseLayout.astro`):** Command Palette opens (`[data-command-palette-open]`, `Ctrl/Cmd+K`, `/`) and selections (`[data-palette-results]`, `Enter`) emit `palette_use` without ever capturing `#command-palette-input` search text. Copy Markdown (`[data-copy-md-btn]`, `.md`, `/llms.txt`), Diagram Zoom, Theme Toggle, `.pdf` downloads, external links, and `mailto:` (bucketed to `email_civic` or `email_portfolio`) map cleanly to their R3 events.
- **Scroll depth:** Zero-height `position: absolute; pointer-events: none` markers at `25%`, `50%`, `75%`, and `90%` inside `#main-content` trigger `IntersectionObserver` milestones once per threshold on content routes.
- **Bot, owner, and QA filtering:** Client ignores `localhost`, `127.0.0.1`, `*.workers.dev`, and `navigator.webdriver === true` unless `sessionStorage.tothedata_qa_syn === '1'` is set. Worker filters bot/headless `User-Agent` strings (`bot|crawler|spider|headlesschrome|playwright|lighthouse|curl|python|wget|fetch|http-client`) with `204` unless `ALLOW_SYNTHETIC === '1'` and `syn === 1`.
- **Instagram referrer stripping and `utm_content`:** Instagram's in-app WebView strips `Referer` and `document.referrer`. Every `go.tothedata.org` link in `SHORTLINK_MAP` already appends explicit `utm_source`, `utm_medium`, and `utm_campaign`. In ephemeral tab mode, `tothedata_utm` carries those parameters across internal Astro MPA clicks (for example `/episodes/ep04-1987-zombie-permits/` to `/projects/ckan-mcp-server/` to `/resume/`). The 28 existing slugs in `workers/redirect/src/router.ts` stay unchanged to keep `npm run test:workers` green; after owner approval, `tothedata-redirect` can forward an allowlisted `utm_content` query parameter or add placement-specific slugs (`bio_link`, `pinned_comment`, `story_sticker`, `reel_caption`).

## 5. Unified campaign schema and pipeline (R4)

The local Instagram analytics desk tracks Instagram episode performance (`'EP01'`, `'EP02'`, `'EP03 v4'`, `'EP04'`) in normalized campaign tables. Milestone 2 adds six SQLite tables to an isolated local analytics store at `America/Toronto` `metric_date` grain with zero visitor PII:

- `campaign_registry`: maps `campaign_id` and `utm_campaign` (for example `ep04-1987-zombie-permits`) to the normalized episode ID (`EP04`) and `target_path` (`/episodes/ep04-1987-zombie-permits/`).
- `web_daily_metrics`: deterministic full-day rollups keyed by `(metric_date, source_provider, utm_source, utm_medium, utm_campaign, utm_content, landing_path)`. `sessions` counts distinct `sid` values (falling back to `pageviews` in stateless mode). `engaged_sessions` counts sessions with `>= 2` pageviews, `scroll_depth >= 50`, or `>= 1` interaction/conversion event. Clicking `resume_pdf` increments both `resume_clicks` and `pdf_downloads`; other PDFs increment `pdf_downloads` only; `email_portfolio` and `/resume/` conversion CTAs increment `resume_clicks` only.
- `web_event_rollups`: route- and event-level counts keyed by `(metric_date, utm_campaign, utm_source, route_path, event_name, entity_id, action)`.
- `shortlink_daily_clicks`: `go.tothedata.org` redirect counts per `metric_date` and `slug`.
- `gsc_daily_metrics`: Search Console `clicks`, `impressions`, `ctr`, and `position` per `metric_date`, `page_path`, `query`, `country`, and `device`.
- `web_sync_runs`: records `source_provider` and canonical sorted `batch_hash` (SHA-256) with a partial unique index (`WHERE status = 'ok'`) so repeated batch imports return `skipped_duplicate` cleanly without double-counting.

The local Instagram analytics desk joins active episode metrics, shortlink clicks, GSC search telemetry, and web funnel metrics per campaign across normalized campaign tables into a unified campaigns API view and dashboard tab.

## 6. Candidate comparison and observed benchmark results (R5)

`scripts/benchmark-analytics.mjs` ran in headless Brave (`/usr/bin/brave-browser`) against the production static build (`dist/`) under `public/_headers` strict CSP and a same-origin `POST /_v/e` loopback collector (`workers/beacon/src/collector.ts`).

| Candidate                                        | Strict CSP (`public/_headers`)                                                     | JS / network overhead                                                                                         | EasyPrivacy simulation                     | MPA UTM persistence                                                                           | `$0` API fit for local analytics desk                                                                                                     |
| ------------------------------------------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **A: First-party CF Worker (`/\_v/e`) + WAE/D1** | **Pass** (`0` violations)                                                          | `+13,475 B` decoded (`1,590 B` `BaseLayout` gzip); `91,245 B` total `/` JS (`<= 97,280 B`); max event `406 B` | **Survived** (`/_v/e` delivered)           | **Pass** (`5` events across 3 MPA pages kept `ep04-1987-zombie-permits` + `sid`, `0` cookies) | **Pass** (`$0` Workers Free: `100k` WAE writes/day + `10k` SQL API queries/day; or D1 `5M` reads / `100k` writes/day)                     |
| **B: Cloudflare Web Analytics**                  | **Fail** (`script-src-elem` blocked `static.cloudflareinsights.com/beacon.min.js`) | `~16 KB` decoded (`~6 KB` gz)                                                                                 | **Blocked** (`net::ERR_BLOCKED_BY_CLIENT`) | **No** (URL-only per page load)                                                               | **Poor** (`$0` free tier has `0` custom rules and no custom events in GraphQL API)                                                        |
| **C: Umami (Cloud Hobby / Self-Hosted)**         | **Fail** (`script-src-elem` blocked `cloud.umami.is/script.js`)                    | `~6 KB` decoded (`~2.5 KB` gz)                                                                                | **Blocked** (`net::ERR_BLOCKED_BY_CLIENT`) | **No** on static MPA without custom client wrapper                                            | **Blocked on Cloud Free** (`$0` Hobby `100k` events/mo excludes API; API needs `$20/mo` Pro; self-host requires external Node + Postgres) |
| **D: Plausible Analytics**                       | **Fail** (`script-src-elem` blocked `plausible.io/js/script.js`)                   | `~3 KB` decoded (`~1.3 KB` gz)                                                                                | **Blocked** (`net::ERR_BLOCKED_BY_CLIENT`) | **No** on static MPA without custom props                                                     | **No `$0` managed tier** (`$9/mo` Starter, `$19/mo` Business for Stats API; CE requires VPS for ClickHouse + Postgres)                    |
| **E: GA4 (`gtag.js` + Data API)**                | **Fail** (`script-src-elem` blocked `googletagmanager.com/gtag/js`)                | `~115-140 KB` decoded (`~45 KB` gz; breaches `95 KiB` `/` JS budget)                                          | **Blocked** (`net::ERR_BLOCKED_BY_CLIENT`) | **Yes** via `_ga` cookies (forces consent banner)                                             | **Good API (`200k` tokens/day)**, but fails CSP, cookies, and JS budget                                                                   |

### Primary source verification notes

- **Cloudflare Workers Analytics Engine:** Workers Free includes `100,000` data points written/day (3-month retention, up to 20 blobs, 20 doubles, and 1 index up to 96 bytes per point) and `10,000` HTTP SQL API queries/day at `https://api.cloudflare.com/client/v4/accounts/<account_id>/analytics_engine/sql`.
- **Cloudflare Web Analytics:** Free tier sets rules limit to `0` and provides no custom behavioral event tracking.
- **Umami:** Cloud Hobby (`$0`, 1 site, `100,000` events/month, 6-month retention) omits API access, which begins on the `$20/mo` Pro plan.
- **Plausible:** Managed service has no free plan beyond a 30-day trial (Starter `$9/mo`, Business Stats API `$19/mo`).
- **Google Search Console:** Search Analytics API allows `1,200` QPM per site/user and `40,000` QPM / `30,000,000` QPD per GCP project (`25,000` rows/request, `50,000` rows/day per search type).

### Recommendation

Adopt **Candidate A (first-party Cloudflare Worker `/_v/e` backed by Workers Analytics Engine or D1)** paired with **Google Search Console Search Analytics API** and `go.tothedata.org` redirect logs. It is the only `$0` option that preserves strict CSP (`0` violations), maintains `0` external origin requests on `/`, keeps `/` JS under `95 KiB` (`91,245 B`), survives EasyPrivacy URL blocks while honoring GPC and explicit opt-in consent, supports all R3 interactive events, and exports campaign-keyed data directly into the local Instagram analytics desk.

Note on bundle size: splitting the default-off consent controller (`analytics-beacon.ts`, `1,590 B` gzipped in `BaseLayout`) from the lazy-loaded runtime (`consent-runtime.ts`, dynamically imported only after opt-in) keeps total opted-in `/` JS at `91,245 B` (`+13,475 B` decoded vs baseline; `6,035 B` below the `97,280 B` budget).

## 7. Approved owner policy choices

The owner finalized all five policy choices for production rollout:

1. **External-request invariant:** Allow relaxation strictly for owned first-party collectors with hardened origin allowlisting (`ALLOWED_ORIGINS` `https://` only, zero wildcard `*`, `Sec-Fetch-Site: cross-site` rejected, zero `script-src` relaxation, zero credentials). Primary endpoint `tothedata.org/_v/e` stays same-origin (`connect-src 'self'`).
2. **Consent and storage posture:** Ship an explicit default-off opt-in consent banner compliant with GDPR/ePrivacy, Quebec Law 25, PIPEDA, and CCPA/CPRA GPC (equal-prominence Accept/Reject buttons, prior blocking, persistent footer and `/privacy/` withdrawal controls, zero tracking cookies, `src/pages/privacy.astro` updated).
3. **Infrastructure model:** First-party Cloudflare Worker (`tothedata-beacon` on Zone Route `tothedata.org/_v/e*`) + Workers Analytics Engine (`tothedata_web_events`) with invocation logs disabled.
4. **Budget tier:** Strictly `$0` free tier only (`WAE` / `D1` / `GSC`).
5. **Visitor-detail and GPC boundaries:** Confirmed coarse two-letter country (`request.cf.country`) + viewport bucket limits and unconditional GPC suppression (`navigator.globalPrivacyControl` and `Sec-GPC: 1`).
