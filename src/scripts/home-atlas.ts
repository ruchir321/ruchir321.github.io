export interface WardGapRecord {
  wardNum: string;
  name: string;
  thefts: number;
  racks: number;
  theftsPerRack: number;
  gapScore: number;
}

export interface PremisesRecord {
  name: string;
  thefts: number;
}

export interface RidershipPoint {
  year: number;
  trips: number;
  kind: 'observed' | 'forecast';
  lowerCi?: number;
  upperCi?: number;
}

export interface FreightForecastPoint {
  date: string;
  horizon: number;
  point: number;
  lo80: number;
  hi80: number;
  lo95: number;
  hi95: number;
}

export interface FreightModeShare {
  mode: string;
  exportM: number;
  importM: number;
  totalM: number;
  sharePct: number;
}

export interface FreightCorridorSeasonality {
  name: string;
  shortName: string;
  meanMonthlyM: number;
  totalM: number;
  sharePct: number;
  byMonthM: number[];
  seasonalIndexPct?: number[];
}

export interface FreightMultimodal {
  us: { label: string; totalM: number; byMode: FreightModeShare[] };
  row: { label: string; totalM: number; byMode: FreightModeShare[] };
}

export interface FreightMetaPayload {
  tradeYtdYoyPct?: number;
  latestMarineDate?: string;
  latestMarineValueM?: number;
  marineRowUsRatio?: number;
  marineRowTotalM?: number;
  marineUsTotalM?: number;
  intermodalLatestTeuK?: number;
  intermodalWesternSharePct?: number;
  intermodalDateEnd?: string;
}

export interface BabPortfolioSummary {
  shortLabel: string;
  label: string;
  isBab: boolean;
  excess: { meanExact: number; sharpeMonthly: number; sd?: number };
  capm: { beta: number; alpha: number; r2Pct: number };
  ff3: {
    alpha: number;
    alphaT: number;
    betaMkt: number;
    betaSmb: number;
    betaHml: number;
    r2Pct: number;
  };
}

export type CkanScenarioId = 'rentsafe' | 'str';

export interface CkanCompactScenario {
  id: CkanScenarioId;
  label: string;
  totalRecords: number;
  schemaFieldCount: number;
  searchQuery: string;
  searchHitCount: number;
  datastoreResourceName: string;
  rawPayloadChars: number;
  compactPayloadChars: number;
  rawPackageExtraFieldCount: number;
  docChunkCount: number;
  filtersCountVerified?: boolean;
  filterVsQ: {
    filtersTotal: number;
    filtersCountVerified?: boolean;
    wardOnlyTotal?: number;
    fullTextTotal: number;
  };
}

export interface RetailTurnoverPoint {
  label: string;
  year: number;
  month: number;
  meanVoluntaryTurnover: number;
}

export interface RetailCohortRecord {
  id: string;
  label: string;
  count: number;
  rule: string;
  detail: string;
}

interface TtcQuantiles {
  p50: number;
  p75: number;
  p90: number;
}

interface TtcTrackPayload {
  counts: number[];
  norm: number[];
  max: number;
  quantiles?: TtcQuantiles;
}

interface TtcPayload {
  days: string[];
  totalOperationalIncidents: number;
  tracks: {
    subway: TtcTrackPayload;
    streetcar: TtcTrackPayload;
    bus: TtcTrackPayload;
    noOperator: TtcTrackPayload;
  };
}

export interface AtlasPayload {
  ttc: TtcPayload;
  bikes: {
    wards: WardGapRecord[];
    theftsByHour: number[];
    ridership: RidershipPoint[];
    premises?: PremisesRecord[];
  };
  freight: {
    dates: string[];
    total: number[];
    imp: number[];
    exp: number[];
    net: number[];
    trend: Array<number | null>;
    residual: Array<number | null>;
    forecast: FreightForecastPoint[];
    multimodal?: FreightMultimodal;
    marineHeatmap?: FreightCorridorSeasonality[];
    heatmap?: FreightCorridorSeasonality[];
    meta?: FreightMetaPayload;
  };
  bab: {
    mktRfMean: number;
    oos: {
      canAnn: number;
      canAlpha: number;
      globalAnn: number;
      globalSharpe: number;
      usaAnn: number;
      usaAlpha: number;
      usa96AnnAlpha?: number;
      usa96Sharpe?: number;
      usaFullAlphaAnn?: number;
      usaFullSharpe?: number;
    };
    portfolios: BabPortfolioSummary[];
  };
  retail?: {
    counts: {
      uniqueStores: number;
      storeMonthObservations: number;
      months: number;
      employeeRecords: number;
    };
    turnoverEbitdaPearsonR: number;
    monthlyTurnover: RetailTurnoverPoint[];
    cohorts: RetailCohortRecord[];
  };
  ckan: Record<CkanScenarioId, CkanCompactScenario>;
}

export interface ThemePalette {
  isDark: boolean;
  bg: string;
  surface: string;
  well: string;
  ink: string;
  ink2: string;
  muted: string;
  rule: string;
  ruleStrong: string;
  accent: string;
  accentText: string;
  accentSoft: string;
  teal: string;
  tealSoft: string;
  slate: string;
  slateSoft: string;
  ochre: string;
  ochreSoft: string;
  sevLowInk: string;
  sevLowFill: string;
  sevLowSoft: string;
  sevModInk: string;
  sevModFill: string;
  sevModSoft: string;
  sevHighInk: string;
  sevHighFill: string;
  sevHighSoft: string;
  sevPeakInk: string;
  sevPeakFill: string;
  sevPeakSoft: string;
  weekendShade: string;
  tooltipShadow: string;
}

type SeverityLevel = 'low' | 'mod' | 'high' | 'peak';

interface SeverityClassification {
  level: SeverityLevel;
  rank: number;
  badge: string;
  bars: number;
  ink: string;
  fill: string;
  soft: string;
}

export interface TooltipSpec {
  x: number;
  y: number;
  title: string;
  lines: string[];
  accentColor: string;
}

export interface CanvasRegistryEntry {
  draw: () => void;
}

export interface AtlasRuntimeContext {
  getPalette: () => ThemePalette;
  registerCanvas: (entry: CanvasRegistryEntry) => void;
  clamp: (v: number, lo: number, hi: number) => number;
  withAlpha: (color: string, alpha: number) => string;
  drawRoundedRect: (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ) => void;
  wrapCanvasText: (ctx: CanvasRenderingContext2D, text: string, maxWidth: number) => string[];
  drawTooltip: (
    ctx: CanvasRenderingContext2D,
    tip: TooltipSpec,
    canvasW: number,
    canvasH: number,
  ) => void;
  getCanvasPointer: (canvas: HTMLCanvasElement, ev: PointerEvent) => { x: number; y: number };
  sizeCanvasToBox: (
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
  ) => { width: number; height: number };
  createCanvasLoopLifecycle: (options: CanvasLoopLifecycleOptions) => { sync: () => void };
  isReducedMotionActive: () => boolean;
  enableExplicitMotion: () => void;
  formatClockHour12: (hour: number) => string;
  FONT_MONO: string;
  FONT_SANS: string;
  FONT_SERIF: string;
  MONTH_NAMES: readonly string[];
  TWO_PI: number;
}

const TWO_PI = Math.PI * 2;
const START_ANGLE = -Math.PI / 2;
const FONT_MONO = "'JetBrains Mono Variable', ui-monospace, SFMono-Regular, monospace";
const FONT_SANS = "'Plus Jakarta Sans Variable', system-ui, -apple-system, sans-serif";
const FONT_SERIF = "'Newsreader Variable', Georgia, serif";
const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const prefersReducedMedia = window.matchMedia('(prefers-reduced-motion: reduce)');

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function withAlpha(color: string, alpha: number): string {
  const trimmed = color.trim();
  const rgbMatch = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${alpha.toFixed(3)})`;
  }
  const clean = trimmed.replace(/^#/, '');
  if (clean.length === 6) {
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
    }
  }
  return trimmed;
}

function readPalette(): ThemePalette {
  const root = document.documentElement;
  const styles = window.getComputedStyle(root);
  const pick = (prop: string, fallback: string): string => {
    const val = styles.getPropertyValue(prop).trim();
    return val.length > 0 ? val : fallback;
  };
  const pickAny = (props: string[], fallback: string): string => {
    for (const prop of props) {
      const val = styles.getPropertyValue(prop).trim();
      if (val.length > 0) return val;
    }
    return fallback;
  };
  const isDark = root.dataset.theme === 'dark';

  return {
    isDark,
    bg: pick('--bg-canvas', isDark ? 'rgb(13, 14, 16)' : 'rgb(244, 243, 238)'),
    surface: pick('--bg-card', isDark ? 'rgb(21, 22, 26)' : 'rgb(255, 255, 255)'),
    well: pick('--bg-surface', isDark ? 'rgb(16, 17, 21)' : 'rgb(236, 234, 226)'),
    ink: pick('--ink-primary', isDark ? 'rgb(244, 243, 238)' : 'rgb(17, 17, 17)'),
    ink2: pick('--ink-secondary', isDark ? 'rgb(201, 200, 192)' : 'rgb(59, 58, 54)'),
    muted: pick('--ink-muted', isDark ? 'rgb(154, 152, 144)' : 'rgb(89, 87, 81)'),
    rule: pick('--border-hairline', isDark ? 'rgb(38, 40, 48)' : 'rgb(218, 215, 206)'),
    ruleStrong: pick('--border-strong', isDark ? 'rgb(62, 66, 80)' : 'rgb(184, 180, 168)'),
    accent: pick('--accent-fill', isDark ? 'rgb(240, 113, 72)' : 'rgb(200, 67, 27)'),
    accentText: pick('--accent-primary', isDark ? 'rgb(245, 138, 103)' : 'rgb(169, 52, 18)'),
    accentSoft: pick('--accent-soft', isDark ? 'rgb(43, 26, 21)' : 'rgb(247, 230, 223)'),
    teal: pick('--viz-series-2', isDark ? 'rgb(45, 212, 191)' : 'rgb(15, 118, 110)'),
    tealSoft: pick('--viz-teal-soft', isDark ? 'rgb(18, 41, 38)' : 'rgb(223, 238, 236)'),
    slate: pick('--viz-series-4', isDark ? 'rgb(148, 163, 184)' : 'rgb(51, 65, 85)'),
    slateSoft: pick('--viz-slate-soft', isDark ? 'rgb(30, 36, 48)' : 'rgb(226, 232, 240)'),
    ochre: pick('--viz-series-3', isDark ? 'rgb(245, 158, 11)' : 'rgb(154, 85, 7)'),
    ochreSoft: pick('--viz-ochre-soft', isDark ? 'rgb(43, 33, 16)' : 'rgb(245, 234, 216)'),
    sevLowInk: pickAny(
      ['--sev-low-ink', '--severity-low-ink'],
      isDark ? 'rgb(45, 212, 191)' : 'rgb(15, 118, 110)',
    ),
    sevLowFill: pickAny(
      ['--sev-low-fill', '--severity-low-fill'],
      isDark ? 'rgb(45, 212, 191)' : 'rgb(15, 118, 110)',
    ),
    sevLowSoft: pickAny(
      ['--sev-low-soft', '--severity-low-soft'],
      isDark ? 'rgb(18, 41, 38)' : 'rgb(223, 238, 236)',
    ),
    sevModInk: pickAny(
      ['--sev-mod-ink', '--severity-mod-ink'],
      isDark ? 'rgb(148, 163, 184)' : 'rgb(51, 65, 85)',
    ),
    sevModFill: pickAny(
      ['--sev-mod-fill', '--severity-mod-fill'],
      isDark ? 'rgb(148, 163, 184)' : 'rgb(71, 85, 105)',
    ),
    sevModSoft: pickAny(
      ['--sev-mod-soft', '--severity-mod-soft'],
      isDark ? 'rgb(30, 36, 48)' : 'rgb(226, 232, 240)',
    ),
    sevHighInk: pickAny(
      ['--sev-high-ink', '--severity-high-ink'],
      isDark ? 'rgb(245, 158, 11)' : 'rgb(154, 85, 7)',
    ),
    sevHighFill: pickAny(
      ['--sev-high-fill', '--severity-high-fill'],
      isDark ? 'rgb(245, 158, 11)' : 'rgb(180, 101, 12)',
    ),
    sevHighSoft: pickAny(
      ['--sev-high-soft', '--severity-high-soft'],
      isDark ? 'rgb(43, 33, 16)' : 'rgb(245, 234, 216)',
    ),
    sevPeakInk: pickAny(
      ['--sev-peak-ink', '--severity-peak-ink'],
      isDark ? 'rgb(245, 138, 103)' : 'rgb(169, 52, 18)',
    ),
    sevPeakFill: pickAny(
      ['--sev-peak-fill', '--severity-peak-fill'],
      isDark ? 'rgb(240, 113, 72)' : 'rgb(200, 67, 27)',
    ),
    sevPeakSoft: pickAny(
      ['--sev-peak-soft', '--severity-peak-soft'],
      isDark ? 'rgb(43, 26, 21)' : 'rgb(247, 230, 223)',
    ),
    weekendShade: pick(
      '--canvas-weekend-shade',
      isDark ? 'rgba(148, 163, 184, 0.07)' : 'rgba(51, 65, 85, 0.055)',
    ),
    tooltipShadow: pick(
      '--canvas-tooltip-shadow',
      isDark ? 'rgba(0, 0, 0, 0.55)' : 'rgba(17, 17, 17, 0.14)',
    ),
  };
}

let palette: ThemePalette = readPalette();
const canvasRegistry: CanvasRegistryEntry[] = [];

function enableExplicitMotion(): void {
  document.documentElement.dataset.motion = 'on';
  try {
    window.localStorage.setItem('atlas-motion', 'on');
  } catch {
    // Ignore restricted storage contexts
  }
}

function isReducedMotionActive(): boolean {
  return prefersReducedMedia.matches && document.documentElement.dataset.motion !== 'on';
}

type ContentVisibilityEvent = Event & { skipped?: boolean };

export interface CanvasLoopLifecycleOptions {
  canvas: HTMLCanvasElement;
  initialVisible: boolean;
  threshold: number;
  isPaused: () => boolean;
  onReducedMotionChange: (reduced: boolean) => void;
  onFrame: (dt: number) => void;
  onDraw: () => void;
}

function createCanvasLoopLifecycle(options: CanvasLoopLifecycleOptions): {
  sync: () => void;
} {
  const card = options.canvas.closest<HTMLElement>('.atlas-card');
  let visible = options.initialVisible;
  let canvasSkipped = false;
  let cardSkipped = false;
  let docHidden = document.hidden;
  let rafId = 0;
  let lastTs = 0;

  const isSkipped = (): boolean => canvasSkipped || cardSkipped;
  const canAnimate = (): boolean => !options.isPaused() && visible && !isSkipped() && !docHidden;

  const stop = (): void => {
    if (rafId !== 0) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTs = 0;
  };

  const tick = (ts: number): void => {
    if (!canAnimate()) {
      rafId = 0;
      lastTs = 0;
      return;
    }
    if (lastTs === 0) lastTs = ts;
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    options.onFrame(dt);
    rafId = window.requestAnimationFrame(tick);
  };

  const sync = (): void => {
    if (canAnimate()) {
      if (rafId === 0) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    } else {
      stop();
    }
  };

  const resizeObserver = new ResizeObserver(() => options.onDraw());
  resizeObserver.observe(options.canvas);

  const observeTarget = card ?? options.canvas;
  const intersectionObserver =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            const entry = entries[entries.length - 1];
            if (!entry) return;
            visible = entry.isIntersecting;
            sync();
          },
          { threshold: 0.01, rootMargin: '0px 80px 0px 80px' },
        )
      : null;
  intersectionObserver?.observe(observeTarget);

  const onCanvasContentVisibility = (ev: Event): void => {
    const cvEv = ev as ContentVisibilityEvent;
    canvasSkipped = Boolean(cvEv.skipped);
    if (!isSkipped()) {
      options.onDraw();
    }
    sync();
  };

  const onCardContentVisibility = (ev: Event): void => {
    const cvEv = ev as ContentVisibilityEvent;
    cardSkipped = Boolean(cvEv.skipped);
    if (!isSkipped()) {
      options.onDraw();
    }
    sync();
  };

  const onDocumentVisibility = (): void => {
    docHidden = document.hidden;
    if (!docHidden) {
      options.onDraw();
    }
    sync();
  };

  const onReducedMotion = (ev: MediaQueryListEvent): void => {
    options.onReducedMotionChange(ev.matches);
    sync();
  };

  const cleanup = (): void => {
    stop();
    resizeObserver.disconnect();
    intersectionObserver?.disconnect();
    options.canvas.removeEventListener(
      'contentvisibilityautostatechange',
      onCanvasContentVisibility,
    );
    if (card && card !== options.canvas) {
      card.removeEventListener('contentvisibilityautostatechange', onCardContentVisibility);
    }
    document.removeEventListener('visibilitychange', onDocumentVisibility);
    prefersReducedMedia.removeEventListener('change', onReducedMotion);
    window.removeEventListener('pagehide', onPageHide);
    window.removeEventListener('pageshow', onPageShow);
  };

  const onPageHide = (ev: PageTransitionEvent): void => {
    if (ev.persisted) {
      stop();
      return;
    }
    cleanup();
  };

  const onPageShow = (ev: PageTransitionEvent): void => {
    if (ev.persisted) {
      docHidden = document.hidden;
      options.onDraw();
      sync();
    }
  };

  options.canvas.addEventListener('contentvisibilityautostatechange', onCanvasContentVisibility);
  if (card && card !== options.canvas) {
    card.addEventListener('contentvisibilityautostatechange', onCardContentVisibility);
  }
  document.addEventListener('visibilitychange', onDocumentVisibility);
  prefersReducedMedia.addEventListener('change', onReducedMotion);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('pageshow', onPageShow);

  return { sync };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  if (maxWidth <= 20) return [text];
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawTooltip(
  ctx: CanvasRenderingContext2D,
  tip: TooltipSpec,
  canvasW: number,
  canvasH: number,
): void {
  ctx.save();
  const compact = canvasW < 480;
  const padX = compact ? 9 : 12;
  const padY = compact ? 7 : 9;
  const lineH = compact ? 14 : 16;
  const titleFont = `600 ${compact ? 10.5 : 11.5}px ${FONT_SANS}`;
  const bodyFont = `500 ${compact ? 9.5 : 10.5}px ${FONT_MONO}`;

  ctx.font = titleFont;
  let maxW = ctx.measureText(tip.title).width;
  ctx.font = bodyFont;
  for (const line of tip.lines) {
    maxW = Math.max(maxW, ctx.measureText(line).width);
  }

  const boxW = Math.min(canvasW - 16, maxW + padX * 2 + 8);
  const boxH = padY * 2 + lineH + tip.lines.length * lineH + 2;

  let bx = tip.x + 14;
  let by = tip.y - boxH / 2;
  if (bx + boxW > canvasW - 10) bx = tip.x - boxW - 14;
  if (bx < 10) bx = 10;
  if (by < 10) by = 10;
  if (by + boxH > canvasH - 10) by = canvasH - boxH - 10;

  ctx.shadowColor = palette.tooltipShadow;
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  drawRoundedRect(ctx, bx, by, boxW, boxH, 5);
  ctx.fillStyle = palette.surface;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 1;
  ctx.strokeStyle = palette.ruleStrong;
  ctx.stroke();

  ctx.fillStyle = tip.accentColor;
  ctx.fillRect(bx, by + 3, 3.5, boxH - 6);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = titleFont;
  ctx.fillStyle = palette.ink;
  ctx.fillText(tip.title, bx + padX + 3, by + padY, boxW - padX * 2 - 4);

  ctx.font = bodyFont;
  ctx.fillStyle = palette.ink2;
  for (let i = 0; i < tip.lines.length; i += 1) {
    ctx.fillText(
      tip.lines[i] ?? '',
      bx + padX + 3,
      by + padY + lineH + 3 + i * lineH,
      boxW - padX * 2 - 4,
    );
  }
  ctx.restore();
}

function getCanvasPointer(canvas: HTMLCanvasElement, ev: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const cw = canvas.clientWidth || rect.width;
  const ch = canvas.clientHeight || rect.height;
  if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
  return {
    x: ((ev.clientX - rect.left) / rect.width) * cw,
    y: ((ev.clientY - rect.top) / rect.height) * ch,
  };
}

function sizeCanvasToBox(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
): { width: number; height: number } {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width <= 4 || height <= 4) {
    return { width: 0, height: 0 };
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.round(width * dpr);
  const targetH = Math.round(height * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { width, height };
}

function formatHour12(days: string[], slot: number): string {
  const s = ((slot % 168) + 168) % 168;
  const dayName = (days[Math.floor(s / 24)] ?? 'Mon').toUpperCase();
  const h = s % 24;
  const suffix = h < 12 ? 'a.m.' : 'p.m.';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${dayName} · ${h12}:00 ${suffix}`;
}

function formatClockHour12(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h < 12 ? 'a.m.' : 'p.m.';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:00 ${suffix}`;
}

function computeQuantiles(counts: number[]): TtcQuantiles {
  if (counts.length === 0) return { p50: 0, p75: 0, p90: 0 };
  const sorted = [...counts].sort((a, b) => a - b);
  const pickQ = (q: number): number => {
    const idx = clamp(Math.floor((sorted.length - 1) * q), 0, sorted.length - 1);
    return sorted[idx] ?? 0;
  };
  return { p50: pickQ(0.5), p75: pickQ(0.75), p90: pickQ(0.9) };
}

function classifySeverity(count: number, quantiles: TtcQuantiles): SeverityClassification {
  if (count <= quantiles.p50) {
    return {
      level: 'low',
      rank: 1,
      badge: '○ LOW',
      bars: 1,
      ink: palette.sevLowInk,
      fill: palette.sevLowFill,
      soft: palette.sevLowSoft,
    };
  }
  if (count <= quantiles.p75) {
    return {
      level: 'mod',
      rank: 2,
      badge: '▪ MOD',
      bars: 2,
      ink: palette.sevModInk,
      fill: palette.sevModFill,
      soft: palette.sevModSoft,
    };
  }
  if (count <= quantiles.p90) {
    return {
      level: 'high',
      rank: 3,
      badge: '▲ HIGH',
      bars: 3,
      ink: palette.sevHighInk,
      fill: palette.sevHighFill,
      soft: palette.sevHighSoft,
    };
  }
  return {
    level: 'peak',
    rank: 4,
    badge: '◆ PEAK',
    bars: 4,
    ink: palette.sevPeakInk,
    fill: palette.sevPeakFill,
    soft: palette.sevPeakSoft,
  };
}

// ============================================================================
// THEME REPAINT OBSERVER (Syncs all canvases instantly with site ThemeToggle)
// ============================================================================

function initThemeRepaintObserver(): void {
  const root = document.documentElement;
  palette = readPalette();

  const observer = new MutationObserver(() => {
    palette = readPalette();
    for (const entry of canvasRegistry) {
      entry.draw();
    }
  });
  observer.observe(root, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
}

// ============================================================================
// 3D CAROUSEL + SILKY CONTINUOUS CIRCULAR RANGE SLIDER + DIRECT PADDING DRAG
// ============================================================================

function initCarousel(onNavigate: () => void): void {
  const track = document.querySelector<HTMLElement>('[data-atlas-track]');
  const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-atlas-card]'));
  const slides = cards.map((card) => card.closest<HTMLElement>('[data-atlas-slide]') ?? card);
  const slider = document.getElementById('atlas-carousel-slider') as HTMLInputElement | null;
  const tickBtns = Array.from(
    document.querySelectorAll<HTMLButtonElement>('.atlas-plate-ticks [data-atlas-jump]'),
  );
  const allJumpBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-atlas-jump]'));
  const prevBtn = document.querySelector<HTMLButtonElement>('[data-atlas-prev]');
  const nextBtn = document.querySelector<HTMLButtonElement>('[data-atlas-next]');
  const counterEl = document.querySelector<HTMLElement>('[data-atlas-counter]');
  const activeNameEl = document.querySelector<HTMLElement>('[data-atlas-active-name]');
  const liveEl = document.querySelector<HTMLElement>('[data-atlas-live]');

  if (!track || cards.length === 0) return;

  let activeIndex = 0;
  let isScrubbing = false;
  let dragActive = false;
  let isAnimating = false;
  let targetScrollLeft = 0;
  let lerpRaf = 0;
  let glideRaf = 0;
  let scrollSyncRaf = 0;

  track.dataset.scrubbing = 'false';

  const getMaxScroll = (): number => Math.max(1, track.scrollWidth - track.clientWidth);

  const syncTrackHeight = (idx = activeIndex): void => {
    if (window.innerWidth > 900) {
      if (track.style.height) {
        track.style.height = '';
      }
      return;
    }
    if (isScrubbing || dragActive) return;
    const card = cards[idx];
    if (!card) return;
    const h = Math.ceil(card.offsetHeight + 24);
    if (h > 100) {
      track.style.height = `${h}px`;
    }
  };

  const syncSliderProgress = (): void => {
    if (!slider) return;
    slider.style.setProperty('--attr-min', slider.min || '0');
    slider.style.setProperty('--attr-max', slider.max || '1000');
    slider.style.setProperty('--control-value', slider.value || '0');
  };

  const cancelGlide = (): void => {
    if (glideRaf !== 0) {
      window.cancelAnimationFrame(glideRaf);
      glideRaf = 0;
    }
    if (isAnimating) {
      isAnimating = false;
      if (!isScrubbing) {
        track.dataset.scrubbing = 'false';
      }
    }
  };

  const getCardCenterScroll = (index: number): number => {
    const slide = slides[index];
    if (!slide) return 0;
    const centered = slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2;
    return clamp(centered, 0, getMaxScroll());
  };

  const detectClosestCard = (scrollPos = track.scrollLeft): number => {
    const viewCenter = scrollPos + track.clientWidth * 0.5;
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < slides.length; i += 1) {
      const s = slides[i];
      if (!s) continue;
      const center = s.offsetLeft + s.offsetWidth * 0.5;
      const dist = Math.abs(center - viewCenter);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const setActiveUi = (index: number): void => {
    const clamped = clamp(index, 0, cards.length - 1);
    activeIndex = clamped;

    cards.forEach((card, i) => {
      card.dataset.active = i === clamped ? 'true' : 'false';
    });

    tickBtns.forEach((btn, i) => {
      if (i === clamped) {
        btn.setAttribute('aria-current', 'true');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    const card = cards[clamped];
    const num = String(clamped + 1).padStart(2, '0');
    const total = String(cards.length).padStart(2, '0');
    const title = card?.dataset.title ?? '';

    if (counterEl) {
      counterEl.textContent = `${num} / ${total}`;
    }
    if (activeNameEl) {
      const shortLabel =
        tickBtns[clamped]?.querySelector('.atlas-plate-name')?.textContent?.trim() ??
        card?.dataset.title ??
        '';
      activeNameEl.textContent = shortLabel;
    }
    if (liveEl) {
      liveEl.textContent = `${num} of ${total}: ${title}`;
    }
    if (slider) {
      slider.setAttribute('aria-valuetext', `${num} of ${total}: ${title}`);
    }

    syncTrackHeight(clamped);
  };

  const syncSliderFromScroll = (): void => {
    if (!slider || isScrubbing || isAnimating) return;
    const ratio = clamp(track.scrollLeft / getMaxScroll(), 0, 1);
    slider.value = String(Math.round(ratio * 1000));
    syncSliderProgress();
  };

  const animateTrackTo = (
    targetLeft: number,
    targetIdx: number,
    cardSpan: number,
    syncSlider = true,
  ): void => {
    cancelGlide();
    const startLeft = track.scrollLeft;
    const delta = targetLeft - startLeft;
    if (Math.abs(delta) < 1) {
      track.scrollLeft = targetLeft;
      track.dataset.scrubbing = 'false';
      setActiveUi(targetIdx);
      if (slider) {
        slider.value = String(Math.round((targetLeft / getMaxScroll()) * 1000));
        syncSliderProgress();
      }
      return;
    }

    const duration = clamp(460 + Math.min(cardSpan, 4) * 55, 480, 700);
    const startTime = window.performance.now();
    isAnimating = true;
    track.dataset.scrubbing = 'true';

    const easeOutQuint = (t: number): number => 1 - (1 - t) ** 5;

    const step = (now: number): void => {
      const progress = clamp((now - startTime) / duration, 0, 1);
      const current = startLeft + delta * easeOutQuint(progress);
      track.scrollLeft = current;

      if (slider && syncSlider) {
        slider.value = String(Math.round((current / getMaxScroll()) * 1000));
        syncSliderProgress();
      }

      if (progress < 1) {
        glideRaf = window.requestAnimationFrame(step);
      } else {
        track.scrollLeft = targetLeft;
        glideRaf = 0;
        isAnimating = false;
        track.dataset.scrubbing = 'false';
        setActiveUi(targetIdx);
        if (slider) {
          slider.value = String(Math.round((targetLeft / getMaxScroll()) * 1000));
          syncSliderProgress();
        }
      }
    };

    glideRaf = window.requestAnimationFrame(step);
  };

  const scrollToCard = (index: number, instant = false, fromSlider = false): void => {
    onNavigate();
    const wrapped = ((index % cards.length) + cards.length) % cards.length;
    const prevIdx = activeIndex;
    if (lerpRaf !== 0) {
      window.cancelAnimationFrame(lerpRaf);
      lerpRaf = 0;
    }
    isScrubbing = false;
    if (!instant) {
      enableExplicitMotion();
    }
    const left = getCardCenterScroll(wrapped);
    setActiveUi(wrapped);
    if (instant) {
      cancelGlide();
      track.dataset.scrubbing = 'false';
      track.scrollLeft = left;
      if (slider) {
        slider.value = String(Math.round((left / getMaxScroll()) * 1000));
        syncSliderProgress();
      }
      return;
    }
    if (slider && fromSlider) {
      slider.value = String(Math.round((left / getMaxScroll()) * 1000));
      syncSliderProgress();
    }
    animateTrackTo(left, wrapped, Math.max(1, Math.abs(wrapped - prevIdx)), !fromSlider);
  };

  const stepScrubLerp = (): void => {
    const diff = targetScrollLeft - track.scrollLeft;
    if (Math.abs(diff) < 0.6) {
      track.scrollLeft = targetScrollLeft;
      lerpRaf = 0;
    } else {
      track.scrollLeft += diff * 0.24;
      lerpRaf = window.requestAnimationFrame(stepScrubLerp);
    }
    const closest = detectClosestCard(track.scrollLeft);
    if (closest !== activeIndex) {
      setActiveUi(closest);
    }
  };

  const beginSliderScrub = (): void => {
    onNavigate();
    enableExplicitMotion();
    cancelGlide();
    if (isScrubbing) return;
    isScrubbing = true;
    track.dataset.scrubbing = 'true';
    targetScrollLeft = track.scrollLeft;
  };

  const endSliderScrub = (): void => {
    if (!isScrubbing) return;
    isScrubbing = false;
    if (lerpRaf !== 0) {
      window.cancelAnimationFrame(lerpRaf);
      lerpRaf = 0;
    }
    const nearest = detectClosestCard(targetScrollLeft);
    scrollToCard(nearest, false, true);
  };

  if (slider) {
    slider.addEventListener('pointerdown', () => {
      onNavigate();
      beginSliderScrub();
    });

    slider.addEventListener('input', () => {
      onNavigate();
      if (!isScrubbing) {
        beginSliderScrub();
      }
      syncSliderProgress();
      const ratio = clamp(Number(slider.value) / 1000, 0, 1);
      targetScrollLeft = ratio * getMaxScroll();
      if (lerpRaf === 0) {
        lerpRaf = window.requestAnimationFrame(stepScrubLerp);
      }
    });

    slider.addEventListener('pointerup', endSliderScrub);
    slider.addEventListener('pointercancel', endSliderScrub);
    slider.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        scrollToCard(activeIndex + 1);
      } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowDown') {
        ev.preventDefault();
        scrollToCard(activeIndex - 1);
      } else if (ev.key === 'Home') {
        ev.preventDefault();
        scrollToCard(0);
      } else if (ev.key === 'End') {
        ev.preventDefault();
        scrollToCard(cards.length - 1);
      }
    });
    slider.addEventListener('change', () => {
      onNavigate();
      if (isScrubbing) {
        endSliderScrub();
      } else {
        const ratio = clamp(Number(slider.value) / 1000, 0, 1);
        const nearest = detectClosestCard(ratio * getMaxScroll());
        scrollToCard(nearest, false, true);
      }
    });
  }

  track.addEventListener(
    'scroll',
    () => {
      if (track.scrollLeft > 2) {
        onNavigate();
      }
      if (isAnimating || scrollSyncRaf !== 0) return;
      scrollSyncRaf = window.requestAnimationFrame(() => {
        scrollSyncRaf = 0;
        if (isAnimating) return;
        const closest = detectClosestCard(track.scrollLeft);
        if (closest !== activeIndex) {
          setActiveUi(closest);
        }
        syncSliderFromScroll();
      });
    },
    { passive: true },
  );

  allJumpBtns.forEach((btn) => {
    btn.addEventListener('pointerenter', () => onNavigate(), { once: true });
    btn.addEventListener('focus', () => onNavigate(), { once: true });
    btn.addEventListener('click', () => {
      onNavigate();
      const idx = Number.parseInt(btn.dataset.atlasJump ?? '0', 10);
      if (!Number.isNaN(idx)) {
        scrollToCard(idx);
      }
    });
  });

  if (prevBtn) {
    prevBtn.addEventListener('pointerenter', () => onNavigate(), { once: true });
    prevBtn.addEventListener('focus', () => onNavigate(), { once: true });
    prevBtn.addEventListener('click', () => scrollToCard(activeIndex - 1));
  }

  if (nextBtn) {
    nextBtn.addEventListener('pointerenter', () => onNavigate(), { once: true });
    nextBtn.addEventListener('focus', () => onNavigate(), { once: true });
    nextBtn.addEventListener('click', () => scrollToCard(activeIndex + 1));
  }

  // Click-and-drag directly on card surface (never blocks canvas hover or controls; never selects text)
  let dragStartX = 0;
  let dragStartScroll = 0;
  let dragPointerId = -1;

  track.addEventListener('pointerdown', (ev) => {
    onNavigate();
    if (ev.button !== 0 || ev.pointerType === 'touch') return;
    if (ev.offsetY > track.clientHeight) return;
    const el = ev.target as HTMLElement | null;
    if (el?.closest('canvas, button, a, input, summary, details')) {
      return;
    }
    ev.preventDefault();
    window.getSelection()?.removeAllRanges();
    enableExplicitMotion();
    cancelGlide();
    dragActive = true;
    dragPointerId = ev.pointerId;
    dragStartX = ev.clientX;
    dragStartScroll = track.scrollLeft;
    track.dataset.scrubbing = 'true';
    track.setPointerCapture(ev.pointerId);
  });

  track.addEventListener('pointermove', (ev) => {
    if (!dragActive || ev.pointerId !== dragPointerId) return;
    const dx = ev.clientX - dragStartX;
    track.scrollLeft = clamp(dragStartScroll - dx, 0, getMaxScroll());
    syncSliderFromScroll();
  });

  const endTrackDrag = (ev: PointerEvent): void => {
    if (!dragActive || ev.pointerId !== dragPointerId) return;
    dragActive = false;
    if (track.hasPointerCapture(ev.pointerId)) {
      track.releasePointerCapture(ev.pointerId);
    }
    const nearest = detectClosestCard(track.scrollLeft);
    track.dataset.scrubbing = 'false';
    scrollToCard(nearest);
  };

  track.addEventListener('pointerup', endTrackDrag);
  track.addEventListener('pointercancel', endTrackDrag);

  // Keyboard navigation across carousel (wrapping cleanly; ignores open dialogs, inputs, and focused canvases)
  window.addEventListener('keydown', (ev) => {
    if (document.querySelector('dialog[open]')) return;
    const target = ev.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.tagName === 'CANVAS' ||
        target.id === 'atlas-canvas-ttc' ||
        target.isContentEditable)
    ) {
      return;
    }
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;

    if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      scrollToCard(activeIndex + 1);
    } else if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      scrollToCard(activeIndex - 1);
    } else if (ev.key === 'Home') {
      ev.preventDefault();
      scrollToCard(0);
    } else if (ev.key === 'End') {
      ev.preventDefault();
      scrollToCard(cards.length - 1);
    }
  });

  // Dynamic track height sync so short editorial cards (01 & 08) never leave vertical void above footer
  const cardResizeObserver = new ResizeObserver(() => {
    syncTrackHeight(activeIndex);
  });
  cards.forEach((card) => cardResizeObserver.observe(card));

  track.querySelectorAll<HTMLDetailsElement>('details').forEach((detailsEl) => {
    detailsEl.addEventListener('toggle', () => {
      syncTrackHeight(activeIndex);
      window.requestAnimationFrame(() => syncTrackHeight(activeIndex));
    });
  });

  window.addEventListener('resize', () => {
    syncTrackHeight(activeIndex);
  });

  if (document.fonts?.ready) {
    void document.fonts.ready.then(() => {
      syncTrackHeight(activeIndex);
    });
  }

  setActiveUi(0);
  syncSliderFromScroll();
  syncSliderProgress();
}

// ============================================================================
// CARD 02: Unified TTC Transit Delays — Radial Clock (Default) + Weekly Timeline
// ============================================================================

function initTtcCanvas(ttc: TtcPayload): void {
  const rawCanvas = document.getElementById('atlas-canvas-ttc');
  if (!(rawCanvas instanceof HTMLCanvasElement)) return;
  const ctx = rawCanvas.getContext('2d');
  if (!ctx) return;

  const viewBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-ttc-view]'));
  const modeBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-ttc-mode]'));
  const scaleBtn = document.querySelector<HTMLButtonElement>('[data-ttc-scale]');
  const playBtn = document.querySelector<HTMLButtonElement>('[data-ttc-play]');
  const ttcBody = document.querySelector<HTMLElement>('[data-ttc-body]');
  const playLabel = playBtn?.querySelector<HTMLElement>('[data-ttc-play-label]') ?? null;
  const statusEl = document.querySelector<HTMLElement>('[data-ttc-status]');

  const slotLabelEl = document.getElementById('ttc-slot-label');
  const slotStateEl = document.getElementById('ttc-slot-state');
  const readoutCards = {
    bus: document.getElementById('ttc-readout-bus'),
    streetcar: document.getElementById('ttc-readout-streetcar'),
    subway: document.getElementById('ttc-readout-subway'),
  };

  const quantiles = {
    bus: ttc.tracks.bus.quantiles ?? computeQuantiles(ttc.tracks.bus.counts),
    streetcar: ttc.tracks.streetcar.quantiles ?? computeQuantiles(ttc.tracks.streetcar.counts),
    subway: ttc.tracks.subway.quantiles ?? computeQuantiles(ttc.tracks.subway.counts),
  };

  let viewMode: 'radial' | 'timeline' = 'radial';
  let activeMode: 'all' | 'bus' | 'streetcar' | 'subway' = 'all';
  let rawScale = false;
  let paused = isReducedMotionActive();
  let userPaused = false;
  let playSlot = 65; // Wed 5:00 p.m.
  let lockedSlot: number | null = null;
  let hoveredSlot: number | null = null;
  let pointer = { x: 0, y: 0, active: false };

  let radialCx = 280;
  let radialCy = 200;
  let radialR = 160;
  let timelinePlot = { padL: 96, plotW: 400, padT: 34, plotH: 260 };

  const syncScaleBtn = (): void => {
    if (!scaleBtn) return;
    const isRadial = viewMode === 'radial';
    scaleBtn.hidden = isRadial;
    scaleBtn.disabled = isRadial;
    scaleBtn.setAttribute('aria-pressed', rawScale ? 'true' : 'false');
    scaleBtn.textContent = rawScale ? 'Compare peak timing' : 'Actual delay counts';
  };

  const syncPlayBtn = (): void => {
    if (!playBtn) return;
    playBtn.dataset.state = paused ? 'paused' : 'running';
    playBtn.setAttribute('aria-pressed', String(paused));
    playBtn.setAttribute(
      'aria-label',
      paused ? 'Play weekly transit delay sweep' : 'Pause weekly transit delay sweep',
    );
    const labelText = paused ? 'Play' : 'Pause';
    if (playLabel) {
      playLabel.textContent = labelText;
    } else {
      playBtn.textContent = labelText;
    }
  };

  const interpTrack = (arr: number[], pos: number): number => {
    const s0 = ((Math.floor(pos) % 168) + 168) % 168;
    const s1 = (s0 + 1) % 168;
    const f = pos - Math.floor(pos);
    const v0 = arr[s0] ?? 0;
    const v1 = arr[s1] ?? 0;
    return v0 + (v1 - v0) * f;
  };

  // Chronograph step-hold: smooth 250ms ease-out roll at each hour crossing, then hold exact verified integer for ~1.57s
  const easedStepHoldCount = (arr: number[], pos: number): number => {
    const cur = ((Math.floor(pos) % 168) + 168) % 168;
    const prev = (cur + 167) % 168;
    const frac = pos - Math.floor(pos);
    const rollWindow = 0.14;
    if (frac >= rollWindow) {
      return arr[cur] ?? 0;
    }
    const u = frac / rollWindow;
    const eased = 1 - (1 - u) ** 3;
    const vPrev = arr[prev] ?? 0;
    const vCur = arr[cur] ?? 0;
    return Math.round(vPrev + (vCur - vPrev) * eased);
  };

  const syncDomReadout = (
    slot: number,
    continuousSlot: number,
    busSev: SeverityClassification,
    tramSev: SeverityClassification,
    subSev: SeverityClassification,
  ): void => {
    const s = ((slot % 168) + 168) % 168;
    const isLivePlay = hoveredSlot === null && lockedSlot === null && !paused;
    const label = formatHour12(ttc.days, s);
    if (slotLabelEl) slotLabelEl.textContent = label;
    if (slotStateEl) {
      slotStateEl.textContent =
        lockedSlot !== null
          ? 'Locked · Click to resume'
          : hoveredSlot !== null
            ? 'Inspecting hour'
            : paused
              ? 'Paused'
              : 'Live weekly sweep';
    }

    const entries: Array<{
      el: HTMLElement | null;
      count: number;
      sev: SeverityClassification;
    }> = [
      {
        el: readoutCards.bus,
        count: isLivePlay
          ? easedStepHoldCount(ttc.tracks.bus.counts, continuousSlot)
          : (ttc.tracks.bus.counts[s] ?? 0),
        sev: busSev,
      },
      {
        el: readoutCards.streetcar,
        count: isLivePlay
          ? easedStepHoldCount(ttc.tracks.streetcar.counts, continuousSlot)
          : (ttc.tracks.streetcar.counts[s] ?? 0),
        sev: tramSev,
      },
      {
        el: readoutCards.subway,
        count: isLivePlay
          ? easedStepHoldCount(ttc.tracks.subway.counts, continuousSlot)
          : (ttc.tracks.subway.counts[s] ?? 0),
        sev: subSev,
      },
    ];

    for (const item of entries) {
      if (!item.el) continue;
      item.el.dataset.severity = item.sev.level;
      const countEl = item.el.querySelector<HTMLElement>('[data-ttc-count]');
      if (countEl) countEl.textContent = item.count.toLocaleString('en-US');
      const badgeEl = item.el.querySelector<HTMLElement>('[data-ttc-badge]');
      if (badgeEl) badgeEl.textContent = item.sev.badge;
      const segs = item.el.querySelectorAll<HTMLElement>(
        '.atlas-sev-meter .atlas-sev-seg, [data-ttc-meter] .atlas-sev-seg',
      );
      segs.forEach((seg, idx) => {
        seg.classList.toggle('is-on', idx < item.sev.bars);
      });
    }
  };

  const drawRibbon = (
    norms: number[],
    cx: number,
    cy: number,
    baseR: number,
    spanR: number,
    strokeColor: string,
    fillColor: string,
    alphaMul: number,
  ): void => {
    ctx.save();
    ctx.globalAlpha = alphaMul;
    ctx.beginPath();
    for (let i = 0; i < 168; i += 1) {
      const a = START_ANGLE + (i / 168) * TWO_PI;
      const r = baseR + (norms[i] ?? 0) * spanR;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  };

  const drawRadialView = (
    w: number,
    h: number,
    activeSlot: number,
    continuousSlot: number,
    busSev: SeverityClassification,
    tramSev: SeverityClassification,
    subSev: SeverityClassification,
  ): void => {
    const compact = w < 460;
    const splitCompact = w >= 460 && w < 660;
    const cx = splitCompact ? w * 0.56 : w * 0.5;
    const cy = h * 0.51;
    const radius = Math.min(w * (compact ? 0.43 : splitCompact ? 0.39 : 0.37), h * 0.435);
    radialCx = cx;
    radialCy = cy;
    radialR = radius;

    const rCore = radius * 0.27;
    const rSubBase = radius * 0.31;
    const rSubSpan = radius * 0.16;
    const rStrBase = radius * 0.5;
    const rStrSpan = radius * 0.16;
    const rBusBase = radius * 0.69;
    const rBusSpan = radius * 0.23;
    const rNoopSpan = radius * 0.065;
    const rDayLabel = radius * 1.015;

    const busAlpha = activeMode === 'all' || activeMode === 'bus' ? 1 : 0.18;
    const tramAlpha = activeMode === 'all' || activeMode === 'streetcar' ? 1 : 0.18;
    const subAlpha = activeMode === 'all' || activeMode === 'subway' ? 1 : 0.18;

    // Concentric guide rings
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 0.85;
    for (const frac of [0.27, 0.475, 0.665, 0.925]) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * frac, 0, TWO_PI);
      ctx.stroke();
    }

    // 7 midnight radial spokes & day labels
    for (let d = 0; d < 7; d += 1) {
      const da = START_ANGLE + (d / 7) * TWO_PI;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(da) * rCore, cy + Math.sin(da) * rCore);
      ctx.lineTo(cx + Math.cos(da) * (radius * 0.94), cy + Math.sin(da) * (radius * 0.94));
      ctx.strokeStyle = d === 5 || d === 0 ? palette.ruleStrong : palette.rule;
      ctx.lineWidth = d === 5 ? 1.05 : 0.75;
      ctx.stroke();

      const la = START_ANGLE + ((d + 0.5) / 7) * TWO_PI;
      const isCurDay = Math.floor(activeSlot / 24) === d;
      ctx.font = `${isCurDay ? '700' : '600'} ${clamp(radius * 0.064, 9, 11.5)}px ${FONT_MONO}`;
      ctx.fillStyle = isCurDay ? palette.ink : d >= 5 ? palette.accentText : palette.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        (ttc.days[d] ?? '').toUpperCase(),
        cx + Math.cos(la) * rDayLabel,
        cy + Math.sin(la) * rDayLabel,
      );
    }

    // Inner ring: Subway
    drawRibbon(
      ttc.tracks.subway.norm,
      cx,
      cy,
      rSubBase,
      rSubSpan,
      palette.slate,
      withAlpha(palette.slate, palette.isDark ? 0.24 : 0.18),
      subAlpha,
    );

    // Middle ring: Streetcar
    drawRibbon(
      ttc.tracks.streetcar.norm,
      cx,
      cy,
      rStrBase,
      rStrSpan,
      palette.teal,
      withAlpha(palette.teal, palette.isDark ? 0.22 : 0.16),
      tramAlpha,
    );

    // Outer ring: Bus + radial spokes + driver-shortage ochre ticks
    drawRibbon(
      ttc.tracks.bus.norm,
      cx,
      cy,
      rBusBase,
      rBusSpan,
      withAlpha(palette.accent, 0.45),
      withAlpha(palette.accent, palette.isDark ? 0.15 : 0.11),
      busAlpha,
    );
    ctx.save();
    ctx.globalAlpha = busAlpha;
    const spokeW = clamp((TWO_PI * rBusBase) / 330, 1.3, 2.3);
    for (let i = 0; i < 168; i += 1) {
      const n = ttc.tracks.bus.norm[i] ?? 0;
      const a = START_ANGLE + (i / 168) * TWO_PI;
      const rEnd = rBusBase + n * rBusSpan;
      const isCurrent = i === activeSlot;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rBusBase, cy + Math.sin(a) * rBusBase);
      ctx.lineTo(cx + Math.cos(a) * rEnd, cy + Math.sin(a) * rEnd);
      ctx.strokeStyle = isCurrent ? palette.ink : palette.accent;
      ctx.lineWidth = isCurrent ? spokeW + 1.1 : spokeW;
      ctx.lineCap = 'round';
      ctx.stroke();

      const noopN = ttc.tracks.noOperator.norm[i] ?? 0;
      if (noopN > 0.18) {
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rBusBase, cy + Math.sin(a) * rBusBase);
        ctx.lineTo(
          cx + Math.cos(a) * (rBusBase + noopN * rNoopSpan),
          cy + Math.sin(a) * (rBusBase + noopN * rNoopSpan),
        );
        ctx.strokeStyle = palette.ochre;
        ctx.lineWidth = Math.max(1.1, spokeW * 0.78);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Sunday 8 a.m. (slot 152) Subway peak marker & crisp non-overlapping callout
    const sunSlot = 152;
    const sunAngle = START_ANGLE + (sunSlot / 168) * TWO_PI;
    const sunR = rSubBase + (ttc.tracks.subway.norm[sunSlot] ?? 1) * rSubSpan;
    const sunX = cx + Math.cos(sunAngle) * sunR;
    const sunY = cy + Math.sin(sunAngle) * sunR;

    if (activeMode === 'all' || activeMode === 'subway') {
      ctx.save();
      // Diamond marker on Subway ring
      ctx.translate(sunX, sunY);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = palette.sevPeakFill;
      ctx.fillRect(-4, -4, 8, 8);
      ctx.strokeStyle = palette.surface;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-4, -4, 8, 8);
      ctx.restore();

      const hideStaticCallout = pointer.active && pointer.x < cx && pointer.y < cy;
      if (!compact && !hideStaticCallout) {
        const boxW = splitCompact ? 136 : 166;
        const boxH = 38;
        const bx = splitCompact
          ? 10
          : clamp(cx - radius - boxW - 14, 14, Math.max(14, cx - radius * 0.9 - boxW));
        const by = splitCompact ? 10 : clamp(cy - radius * 0.88, 14, h - boxH - 14);
        const anchorX = bx + boxW;
        const anchorY = by + boxH * 0.5;

        ctx.strokeStyle = palette.sevPeakInk;
        ctx.lineWidth = 1.1;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.moveTo(sunX - 5, sunY - 3);
        ctx.lineTo(anchorX + 6, anchorY);
        ctx.lineTo(anchorX, anchorY);
        ctx.stroke();
        ctx.setLineDash([]);

        drawRoundedRect(ctx, bx, by, boxW, boxH, 5);
        ctx.fillStyle = palette.surface;
        ctx.fill();
        ctx.strokeStyle = palette.sevPeakFill;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = `700 ${splitCompact ? 8.8 : 9.5}px ${FONT_MONO}`;
        ctx.fillStyle = palette.sevPeakInk;
        ctx.fillText('◆ SUN 8 A.M. · 220', bx + 8, by + 6);
        ctx.font = `500 ${splitCompact ? 8.4 : 9}px ${FONT_SANS}`;
        ctx.fillStyle = palette.ink2;
        ctx.fillText('Subway opening peak', bx + 8, by + 20);
      }
    }

    // Active radial sweep arm + severity-colored ring dots
    const activeAngle = START_ANGLE + (continuousSlot / 168) * TWO_PI;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(activeAngle) * rCore, cy + Math.sin(activeAngle) * rCore);
    ctx.lineTo(
      cx + Math.cos(activeAngle) * (radius * 0.94),
      cy + Math.sin(activeAngle) * (radius * 0.94),
    );
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 1.1;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    const ringDots = [
      {
        r: rSubBase + interpTrack(ttc.tracks.subway.norm, continuousSlot) * rSubSpan,
        col: subSev.fill,
        alpha: subAlpha,
      },
      {
        r: rStrBase + interpTrack(ttc.tracks.streetcar.norm, continuousSlot) * rStrSpan,
        col: tramSev.fill,
        alpha: tramAlpha,
      },
      {
        r: rBusBase + interpTrack(ttc.tracks.bus.norm, continuousSlot) * rBusSpan,
        col: busSev.fill,
        alpha: busAlpha,
      },
    ];
    for (const pt of ringDots) {
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(activeAngle) * pt.r, cy + Math.sin(activeAngle) * pt.r, 4.6, 0, TWO_PI);
      ctx.fillStyle = pt.col;
      ctx.fill();
      ctx.strokeStyle = palette.surface;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Center aperture
    ctx.beginPath();
    ctx.arc(cx, cy, rCore, 0, TWO_PI);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = palette.ruleStrong;
    ctx.lineWidth = 1.15;
    ctx.stroke();

    const isLivePlay = hoveredSlot === null && lockedSlot === null && !paused;
    const bCnt = isLivePlay
      ? easedStepHoldCount(ttc.tracks.bus.counts, continuousSlot)
      : (ttc.tracks.bus.counts[activeSlot] ?? 0);
    const scCnt = isLivePlay
      ? easedStepHoldCount(ttc.tracks.streetcar.counts, continuousSlot)
      : (ttc.tracks.streetcar.counts[activeSlot] ?? 0);
    const subCnt = isLivePlay
      ? easedStepHoldCount(ttc.tracks.subway.counts, continuousSlot)
      : (ttc.tracks.subway.counts[activeSlot] ?? 0);
    const totalCount =
      activeMode === 'bus'
        ? bCnt
        : activeMode === 'streetcar'
          ? scCnt
          : activeMode === 'subway'
            ? subCnt
            : bCnt + scCnt + subCnt;

    const activeSevs =
      activeMode === 'bus'
        ? [busSev]
        : activeMode === 'streetcar'
          ? [tramSev]
          : activeMode === 'subway'
            ? [subSev]
            : [busSev, tramSev, subSev];
    const highestSev = activeSevs.reduce((best, cur) => (cur.rank > best.rank ? cur : best));

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${clamp(rCore * 0.16, 8, 10.5)}px ${FONT_MONO}`;
    ctx.fillStyle = palette.muted;
    ctx.fillText(formatHour12(ttc.days, activeSlot), cx, cy - rCore * 0.37, rCore * 1.65);

    ctx.font = `500 ${clamp(rCore * 0.45, 16, 28)}px ${FONT_SERIF}`;
    ctx.fillStyle = highestSev.rank >= 3 ? highestSev.ink : palette.ink;
    ctx.fillText(totalCount.toLocaleString('en-US'), cx, cy + rCore * 0.02);

    ctx.font = `500 ${compact ? 9.5 : 10}px ${FONT_MONO}`;
    ctx.fillStyle = palette.muted;
    const subCaption = activeMode === 'all' ? 'delays/hr · 22 mo' : `${activeMode} · 22 mo`;
    ctx.fillText(subCaption, cx, cy + rCore * 0.42, rCore * 1.62);

    // Compact corner ring guide (top-right on desktop)
    if (!compact) {
      const gx = w - 16;
      const gy = 14;
      ctx.font = `500 9.5px ${FONT_MONO}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillStyle = palette.muted;
      ctx.fillText('Outer: Bus · Mid: Streetcar · Inner: Subway', gx, gy);
    }
  };

  const drawTimelineView = (
    w: number,
    h: number,
    activeSlot: number,
    continuousSlot: number,
    busSev: SeverityClassification,
    tramSev: SeverityClassification,
    subSev: SeverityClassification,
  ): void => {
    const compact = w < 520;
    const padL = compact ? 14 : 110;
    const padR = compact ? 14 : 26;
    const padT = compact ? 28 : 34;
    const padB = compact ? 28 : 34;
    const plotW = Math.max(80, w - padL - padR);
    const plotH = Math.max(80, h - padT - padB);
    timelinePlot = { padL, plotW, padT, plotH };

    // Weekend shade
    const satX = padL + (120 / 167) * plotW;
    ctx.fillStyle = palette.weekendShade;
    ctx.fillRect(satX, padT, padL + plotW - satX, plotH);

    // Day dividers
    ctx.font = `500 ${compact ? 9 : 10.5}px ${FONT_MONO}`;
    ctx.textBaseline = 'top';
    for (let d = 0; d < 7; d += 1) {
      const dx = padL + ((d * 24) / 167) * plotW;
      ctx.strokeStyle = d === 5 ? palette.ruleStrong : palette.rule;
      ctx.lineWidth = d === 5 ? 1.1 : 0.8;
      ctx.beginPath();
      ctx.moveTo(dx, padT);
      ctx.lineTo(dx, padT + plotH);
      ctx.stroke();

      ctx.fillStyle = d >= 5 ? palette.accentText : palette.muted;
      ctx.textAlign = 'center';
      ctx.fillText(ttc.days[d] ?? '', dx + (12 / 167) * plotW, padT + plotH + 8);
    }

    const allLanes = [
      {
        id: 'bus' as const,
        label: 'Bus',
        sub: '80,121 delays',
        color: palette.accent,
        sev: busSev,
        counts: ttc.tracks.bus.counts,
        norm: ttc.tracks.bus.norm,
        max: ttc.tracks.bus.max || 975,
        peakSlot: 65,
        peakNote: 'Wed 5 p.m. · 975',
      },
      {
        id: 'streetcar' as const,
        label: 'Streetcar',
        sub: '13,177 delays',
        color: palette.teal,
        sev: tramSev,
        counts: ttc.tracks.streetcar.counts,
        norm: ttc.tracks.streetcar.norm,
        max: ttc.tracks.streetcar.max || 131,
        peakSlot: 136,
        peakNote: 'Sat 4 p.m. · 131',
      },
      {
        id: 'subway' as const,
        label: 'Subway',
        sub: '10,582 delays',
        color: palette.slate,
        sev: subSev,
        counts: ttc.tracks.subway.counts,
        norm: ttc.tracks.subway.norm,
        max: ttc.tracks.subway.max || 220,
        peakSlot: 152,
        peakNote: 'Sun 8 a.m. · 220',
      },
    ];

    const lanes = activeMode === 'all' ? allLanes : allLanes.filter((l) => l.id === activeMode);
    const laneGap = lanes.length > 1 ? (compact ? 12 : 20) : 0;
    const laneH = (plotH - laneGap * (lanes.length - 1)) / lanes.length;
    const globalMax = ttc.tracks.bus.max || 975;

    // Pass 1: Lane baselines, labels, waveforms, and driver-shortage ticks
    lanes.forEach((lane, li) => {
      const baseY = padT + (li + 1) * laneH + li * laneGap;
      const topY = baseY - laneH;
      const denom = rawScale ? globalMax : lane.max;

      ctx.strokeStyle = palette.ruleStrong;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, baseY);
      ctx.lineTo(padL + plotW, baseY);
      ctx.stroke();

      // Label
      ctx.textAlign = compact ? 'left' : 'right';
      ctx.textBaseline = 'bottom';
      ctx.font = `600 ${compact ? 10.5 : 12.5}px ${FONT_SANS}`;
      ctx.fillStyle = lane.color;
      ctx.fillText(
        lane.label,
        compact ? padL + 4 : padL - 14,
        compact ? topY + 13 : baseY - laneH * 0.44,
      );
      if (!compact) {
        ctx.font = `400 9.5px ${FONT_MONO}`;
        ctx.fillStyle = palette.muted;
        ctx.fillText(lane.sub, padL - 14, baseY - laneH * 0.44 + 14);
      }

      // Area fill
      ctx.beginPath();
      ctx.moveTo(padL, baseY);
      for (let i = 0; i < 168; i += 1) {
        const x = padL + (i / 167) * plotW;
        const v = rawScale ? (lane.counts[i] ?? 0) / denom : (lane.norm[i] ?? 0);
        ctx.lineTo(x, baseY - v * laneH * 0.84);
      }
      ctx.lineTo(padL + plotW, baseY);
      ctx.closePath();
      ctx.fillStyle = withAlpha(lane.color, palette.isDark ? 0.22 : 0.16);
      ctx.fill();

      // Waveform line
      ctx.beginPath();
      for (let i = 0; i < 168; i += 1) {
        const x = padL + (i / 167) * plotW;
        const v = rawScale ? (lane.counts[i] ?? 0) / denom : (lane.norm[i] ?? 0);
        const y = baseY - v * laneH * 0.84;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = lane.color;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Driver-shortage ticks on Bus baseline
      if (lane.id === 'bus') {
        ctx.strokeStyle = palette.ochre;
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 168; i += 2) {
          const noop = ttc.tracks.noOperator.norm[i] ?? 0;
          if (noop > 0.3) {
            const x = padL + (i / 167) * plotW;
            ctx.beginPath();
            ctx.moveTo(x, baseY);
            ctx.lineTo(x, baseY - noop * 11);
            ctx.stroke();
          }
        }
      }
    });

    // Pass 2: Active playhead crosshair & severity-colored dots (drawn BEFORE peak pill backdrops)
    const timelinePos = clamp(continuousSlot, 0, 167);
    const playX = padL + (timelinePos / 167) * plotW;
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(playX, padT - 4);
    ctx.lineTo(playX, padT + plotH);
    ctx.stroke();
    ctx.setLineDash([]);

    lanes.forEach((lane, li) => {
      const baseY = padT + (li + 1) * laneH + li * laneGap;
      const denom = rawScale ? globalMax : lane.max;
      const v = rawScale
        ? interpTrack(lane.counts, timelinePos) / denom
        : interpTrack(lane.norm, timelinePos);
      const py = baseY - v * laneH * 0.84;
      ctx.beginPath();
      ctx.arc(playX, py, 4.8, 0, TWO_PI);
      ctx.fillStyle = lane.sev.fill;
      ctx.fill();
      ctx.strokeStyle = palette.surface;
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Pass 3: Peak markers & rounded pill backdrops (mask the dashed playhead cleanly)
    if (!compact) {
      lanes.forEach((lane, li) => {
        const baseY = padT + (li + 1) * laneH + li * laneGap;
        const topY = baseY - laneH;
        const denom = rawScale ? globalMax : lane.max;
        const px = padL + (lane.peakSlot / 167) * plotW;
        const pv = rawScale
          ? (lane.counts[lane.peakSlot] ?? 0) / denom
          : (lane.norm[lane.peakSlot] ?? 0);
        const py = baseY - pv * laneH * 0.84;

        if (lane.id === 'subway') {
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = palette.sevPeakFill;
          ctx.fillRect(-3.8, -3.8, 7.6, 7.6);
          ctx.restore();

          const tooltipCollision =
            pointer.active && pointer.x > padL + plotW * 0.45 && pointer.y > topY - 24;
          if (!tooltipCollision) {
            const boxW = 204;
            const boxH = 34;
            const bx = clamp(px - boxW - 22, padL + 8, padL + plotW - boxW - 8);
            const by = clamp(py - 10, topY + 2, baseY - boxH - 4);

            ctx.strokeStyle = palette.sevPeakInk;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(px - 6, py);
            ctx.lineTo(bx + boxW + 10, py);
            ctx.lineTo(bx + boxW, by + boxH * 0.5);
            ctx.stroke();

            drawRoundedRect(ctx, bx, by, boxW, boxH, 4);
            ctx.fillStyle = palette.surface;
            ctx.fill();
            ctx.strokeStyle = palette.sevPeakFill;
            ctx.lineWidth = 1.1;
            ctx.stroke();

            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.font = `700 9px ${FONT_MONO}`;
            ctx.fillStyle = palette.sevPeakInk;
            ctx.fillText('◆ SUN 8 A.M. PEAK · 220 DELAYS', bx + 8, by + 5);
            ctx.font = `500 8.5px ${FONT_SANS}`;
            ctx.fillStyle = palette.ink2;
            ctx.fillText('Sunday subway opening hour', bx + 8, by + 18);
          }
        } else {
          if (Math.abs(playX - px) > 5) {
            ctx.beginPath();
            ctx.arc(px, py, 3.6, 0, TWO_PI);
            ctx.fillStyle = lane.color;
            ctx.fill();
          }

          const rightAlign = lane.peakSlot > 110;
          ctx.font = `500 9.5px ${FONT_MONO}`;
          const tw = ctx.measureText(lane.peakNote).width;
          const pillW = Math.ceil(tw + 12);
          const pillH = 16;
          const pillX = rightAlign ? px - 10 - pillW : px + 10;
          const pillY = clamp(py - pillH - 1, topY + 1, baseY - pillH - 2);

          drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 4);
          ctx.fillStyle = withAlpha(palette.well, 0.92);
          ctx.fill();
          ctx.strokeStyle = palette.rule;
          ctx.lineWidth = 0.85;
          ctx.stroke();

          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = palette.ink;
          ctx.fillText(lane.peakNote, pillX + pillW * 0.5, pillY + pillH * 0.5);
        }
      });
    }

    const isLivePlay = hoveredSlot === null && lockedSlot === null && !paused;
    const bCnt = isLivePlay
      ? easedStepHoldCount(ttc.tracks.bus.counts, continuousSlot)
      : (ttc.tracks.bus.counts[activeSlot] ?? 0);
    const scCnt = isLivePlay
      ? easedStepHoldCount(ttc.tracks.streetcar.counts, continuousSlot)
      : (ttc.tracks.streetcar.counts[activeSlot] ?? 0);
    const subCnt = isLivePlay
      ? easedStepHoldCount(ttc.tracks.subway.counts, continuousSlot)
      : (ttc.tracks.subway.counts[activeSlot] ?? 0);
    const slotLabel = formatHour12(ttc.days, activeSlot);

    ctx.font = `600 ${compact ? 9.2 : 11}px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = palette.ink;
    const readoutText = compact
      ? `${slotLabel.replace(' · ', ' ')} · Bus ${bCnt} · Tram ${scCnt} · Sub ${subCnt}`
      : `${slotLabel}  ·  Bus ${bCnt}  ·  Streetcar ${scCnt}  ·  Subway ${subCnt}`;
    ctx.fillText(readoutText, padL, 8, w - padL - padR);
  };

  const resolveSlotFromPointer = (x: number, y: number): number | null => {
    if (viewMode === 'radial') {
      const dx = x - radialCx;
      const dy = y - radialCy;
      const dist = Math.hypot(dx, dy);
      if (dist < radialR * 0.24 || dist > radialR * 1.12) return null;
      let angle = Math.atan2(dy, dx) - START_ANGLE;
      if (angle < 0) angle += TWO_PI;
      return Math.floor(((angle % TWO_PI) / TWO_PI) * 168) % 168;
    }
    const { padL, plotW } = timelinePlot;
    if (x < padL || x > padL + plotW) return null;
    return Math.round(clamp((x - padL) / plotW, 0, 1) * 167);
  };

  const draw = (): void => {
    const { width: w, height: h } = sizeCanvasToBox(rawCanvas, ctx);
    if (w === 0) return;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.well;
    ctx.fillRect(0, 0, w, h);

    const continuousSlot =
      hoveredSlot !== null ? hoveredSlot : lockedSlot !== null ? lockedSlot : playSlot;
    const activeSlot = ((Math.floor(continuousSlot) % 168) + 168) % 168;
    const isLivePlay = hoveredSlot === null && lockedSlot === null && !paused;

    const bCnt = isLivePlay
      ? Math.round(interpTrack(ttc.tracks.bus.counts, continuousSlot))
      : (ttc.tracks.bus.counts[activeSlot] ?? 0);
    const scCnt = isLivePlay
      ? Math.round(interpTrack(ttc.tracks.streetcar.counts, continuousSlot))
      : (ttc.tracks.streetcar.counts[activeSlot] ?? 0);
    const subCnt = isLivePlay
      ? Math.round(interpTrack(ttc.tracks.subway.counts, continuousSlot))
      : (ttc.tracks.subway.counts[activeSlot] ?? 0);
    const noopCnt = ttc.tracks.noOperator.counts[activeSlot] ?? 0;

    const busSev = classifySeverity(bCnt, quantiles.bus);
    const tramSev = classifySeverity(scCnt, quantiles.streetcar);
    const subSev = classifySeverity(subCnt, quantiles.subway);

    if (viewMode === 'radial') {
      drawRadialView(w, h, activeSlot, continuousSlot, busSev, tramSev, subSev);
    } else {
      drawTimelineView(w, h, activeSlot, continuousSlot, busSev, tramSev, subSev);
    }

    syncDomReadout(activeSlot, continuousSlot, busSev, tramSev, subSev);

    const slotLabel = formatHour12(ttc.days, activeSlot);
    if (statusEl) {
      statusEl.textContent = `${slotLabel} · Bus ${bCnt} (${noopCnt} driver-shortage) · Streetcar ${scCnt} · Subway ${subCnt}`;
    }

    if (pointer.active && hoveredSlot !== null) {
      drawTooltip(
        ctx,
        {
          x: pointer.x,
          y: pointer.y,
          title: `${slotLabel} (22-mo total)`,
          lines: [
            `Bus:        ${String(bCnt).padStart(4)} delays (${busSev.badge})`,
            `Driver-shortage bus delays: ${noopCnt}`,
            `Streetcar:  ${String(scCnt).padStart(4)} delays (${tramSev.badge})`,
            `Subway:     ${String(subCnt).padStart(4)} delays (${subSev.badge})`,
          ],
          accentColor: busSev.rank >= subSev.rank ? busSev.fill : subSev.fill,
        },
        w,
        h,
      );
    }
  };

  const loop = createCanvasLoopLifecycle({
    canvas: rawCanvas,
    initialVisible: false,
    threshold: 0.05,
    isPaused: () => paused || lockedSlot !== null,
    onReducedMotionChange: (reduced) => {
      if (reduced) {
        paused = true;
        syncPlayBtn();
        draw();
      } else if (!userPaused && lockedSlot === null && paused) {
        paused = false;
        syncPlayBtn();
        draw();
      }
    },
    onFrame: (dt) => {
      if (hoveredSlot === null && lockedSlot === null) {
        playSlot = (playSlot + dt * 0.55) % 168;
        draw();
      }
    },
    onDraw: draw,
  });

  viewBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.ttcView as 'radial' | 'timeline' | undefined;
      if (!next) return;
      viewMode = next;
      if (ttcBody) {
        ttcBody.dataset.view = next;
      }
      viewBtns.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      syncScaleBtn();
      window.requestAnimationFrame(() => draw());
    });
  });

  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.ttcMode as 'all' | 'bus' | 'streetcar' | 'subway' | undefined;
      if (!m) return;
      activeMode = m;
      modeBtns.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      draw();
    });
  });

  if (scaleBtn) {
    scaleBtn.addEventListener('click', () => {
      rawScale = !rawScale;
      syncScaleBtn();
      draw();
    });
  }

  if (playBtn) {
    playBtn.addEventListener('click', () => {
      if (paused || lockedSlot !== null) {
        lockedSlot = null;
        paused = false;
        userPaused = false;
        enableExplicitMotion();
      } else {
        paused = true;
        userPaused = true;
      }
      syncPlayBtn();
      draw();
      loop.sync();
    });
  }

  rawCanvas.addEventListener('pointermove', (ev) => {
    const pt = getCanvasPointer(rawCanvas, ev);
    pointer = { x: pt.x, y: pt.y, active: true };
    hoveredSlot = resolveSlotFromPointer(pt.x, pt.y);
    draw();
  });

  rawCanvas.addEventListener('pointerleave', () => {
    pointer.active = false;
    hoveredSlot = null;
    draw();
  });

  rawCanvas.addEventListener('click', (ev) => {
    const pt = getCanvasPointer(rawCanvas, ev);
    const clickedSlot = resolveSlotFromPointer(pt.x, pt.y);
    if (lockedSlot !== null) {
      lockedSlot = null;
      paused = false;
      userPaused = false;
      enableExplicitMotion();
    } else if (clickedSlot !== null) {
      lockedSlot = clickedSlot;
      playSlot = clickedSlot;
      paused = true;
      userPaused = true;
    }
    syncPlayBtn();
    draw();
    loop.sync();
  });

  rawCanvas.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
      ev.preventDefault();
      ev.stopPropagation();
      const step = (ev.shiftKey ? 24 : 1) * (ev.key === 'ArrowRight' ? 1 : -1);
      const base = lockedSlot !== null ? lockedSlot : Math.floor(playSlot);
      const next = (((base + step) % 168) + 168) % 168;
      lockedSlot = next;
      playSlot = next;
      paused = true;
      userPaused = true;
      syncPlayBtn();
      draw();
      loop.sync();
    } else if (ev.key === ' ' || ev.key === 'Enter') {
      ev.preventDefault();
      if (paused || lockedSlot !== null) {
        lockedSlot = null;
        paused = false;
        userPaused = false;
        enableExplicitMotion();
      } else {
        paused = true;
        userPaused = true;
      }
      syncPlayBtn();
      draw();
      loop.sync();
    }
  });

  canvasRegistry.push({ draw });
  syncScaleBtn();
  syncPlayBtn();
  draw();
  loop.sync();
}

// ============================================================================
// BOOTSTRAP (Eager Card 01 + Card 02, Lazy-Split Cards 03-07 on First Navigation)
// ============================================================================

function initHomeAtlas(): void {
  initThemeRepaintObserver();

  const dataEl = document.getElementById('atlas-data');
  let data: AtlasPayload | null = null;
  if (dataEl?.textContent) {
    try {
      data = JSON.parse(dataEl.textContent) as AtlasPayload;
    } catch {
      data = null;
    }
  }

  const runtimeCtx: AtlasRuntimeContext = {
    getPalette: () => palette,
    registerCanvas: (entry) => {
      canvasRegistry.push(entry);
    },
    clamp,
    withAlpha,
    drawRoundedRect,
    wrapCanvasText,
    drawTooltip,
    getCanvasPointer,
    sizeCanvasToBox,
    createCanvasLoopLifecycle,
    isReducedMotionActive,
    enableExplicitMotion,
    formatClockHour12,
    FONT_MONO,
    FONT_SANS,
    FONT_SERIF,
    MONTH_NAMES,
    TWO_PI,
  };

  let secondaryPlatesPromise: Promise<void> | null = null;
  const ensureSecondaryPlates = (): Promise<void> => {
    if (secondaryPlatesPromise) return secondaryPlatesPromise;
    secondaryPlatesPromise = import('./home-atlas-plates')
      .then(({ initSecondaryPlates }) => {
        if (data) {
          initSecondaryPlates(data, runtimeCtx);
        }
        document.documentElement.dataset.atlasPlatesLoaded = 'true';
        (window as Window & { __atlasPlatesReady?: boolean }).__atlasPlatesReady = true;
      })
      .catch((err) => {
        secondaryPlatesPromise = null;
        console.error('Failed to load secondary atlas plates:', err);
      });
    return secondaryPlatesPromise;
  };

  initCarousel(() => {
    void ensureSecondaryPlates();
  });

  if (!data) return;

  initTtcCanvas(data.ttc);
}

initHomeAtlas();
