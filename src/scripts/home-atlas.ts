interface WardGapRecord {
  wardNum: string;
  name: string;
  thefts: number;
  racks: number;
  theftsPerRack: number;
  gapScore: number;
}

interface RidershipPoint {
  year: number;
  trips: number;
  kind: 'observed' | 'forecast';
  lowerCi?: number;
  upperCi?: number;
}

interface FreightForecastPoint {
  date: string;
  horizon: number;
  point: number;
  lo80: number;
  hi80: number;
  lo95: number;
  hi95: number;
}

interface BabPortfolioSummary {
  shortLabel: string;
  label: string;
  isBab: boolean;
  excess: { meanExact: number; sharpeMonthly: number };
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

type CkanScenarioId = 'rentsafe' | 'str';

interface CkanCompactScenario {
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
  filterVsQ: {
    filtersTotal: number;
    wardOnlyTotal?: number;
    fullTextTotal: number;
  };
}

interface RetailTurnoverPoint {
  label: string;
  year: number;
  month: number;
  meanVoluntaryTurnover: number;
}

interface RetailCohortRecord {
  id: string;
  label: string;
  count: number;
  rule: string;
  detail: string;
}

interface AtlasPayload {
  ttc: TtcPayload;
  bikes: {
    wards: WardGapRecord[];
    theftsByHour: number[];
    ridership: RidershipPoint[];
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
  kpd?: {
    gridSizes: number[];
    surfaceMeans: number[][];
    surfaceMin: number;
    surfaceMax: number;
    peakMean: { patientIdx: number; donorIdx: number; meanMatches: number };
    peakTrial: { patientIdx: number; donorIdx: number; singleTrialMatches: number };
  };
  ckan: Record<CkanScenarioId, CkanCompactScenario>;
}

interface TtcTrackPayload {
  counts: number[];
  norm: number[];
  max: number;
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

interface ThemePalette {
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
  kpdRamp: [string, string, string, string, string, string];
  weekendShade: string;
  tooltipShadow: string;
}

interface TooltipSpec {
  x: number;
  y: number;
  title: string;
  lines: string[];
  accentColor: string;
}

interface CanvasRegistryEntry {
  draw: () => void;
}

const TWO_PI = Math.PI * 2;
const START_ANGLE = -Math.PI / 2;
const FONT_MONO = "'JetBrains Mono Variable', ui-monospace, SFMono-Regular, monospace";
const FONT_SANS = "'Plus Jakarta Sans Variable', system-ui, -apple-system, sans-serif";
const FONT_SERIF = "'Newsreader Variable', Georgia, serif";

const prefersReducedMedia = window.matchMedia('(prefers-reduced-motion: reduce)');

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function circularDist(a: number, b: number, n: number): number {
  const diff = Math.abs(a - b) % n;
  return Math.min(diff, n - diff);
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
    kpdRamp: [
      pick('--kpd-0', isDark ? 'rgb(26, 28, 34)' : 'rgb(231, 229, 220)'),
      pick('--kpd-1', isDark ? 'rgb(26, 47, 46)' : 'rgb(204, 224, 220)'),
      pick('--kpd-2', isDark ? 'rgb(25, 73, 69)' : 'rgb(155, 200, 193)'),
      pick('--kpd-3', isDark ? 'rgb(23, 106, 99)' : 'rgb(99, 171, 162)'),
      pick('--kpd-4', isDark ? 'rgb(25, 148, 136)' : 'rgb(44, 140, 131)'),
      pick('--kpd-5', isDark ? 'rgb(45, 212, 191)' : 'rgb(15, 104, 96)'),
    ],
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

interface CanvasLoopLifecycleOptions {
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

  const intersectionObserver =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            const entry = entries[entries.length - 1];
            if (!entry) return;
            visible = entry.isIntersecting;
            sync();
          },
          { threshold: options.threshold },
        )
      : null;
  intersectionObserver?.observe(options.canvas);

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
  const rad = Math.min(r, w / 2, h / 2);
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
  ctx.fillText(tip.title, bx + padX + 3, by + padY);

  ctx.font = bodyFont;
  ctx.fillStyle = palette.ink2;
  for (let i = 0; i < tip.lines.length; i += 1) {
    ctx.fillText(tip.lines[i] ?? '', bx + padX + 3, by + padY + lineH + 3 + i * lineH);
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

function formatHourLabel(days: string[], slot: number): string {
  const s = ((slot % 168) + 168) % 168;
  const dayName = days[Math.floor(s / 24)] ?? 'Mon';
  const hour = String(s % 24).padStart(2, '0');
  return `${dayName.toUpperCase()} · ${hour}:00`;
}

// ============================================================================
// THEME REPAINT OBSERVER (Syncs all 7 canvases instantly with site ThemeToggle)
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
// 3D CAROUSEL + SILKY CONTINUOUS RANGE SLIDER + DIRECT PADDING DRAG
// ============================================================================

function initCarousel(): void {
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
  const titleEl = document.querySelector<HTMLElement>('[data-atlas-active-title]');
  const metaEl = document.querySelector<HTMLElement>('[data-atlas-active-meta]');

  if (!track || cards.length === 0) return;

  let activeIndex = 0;
  let isScrubbing = false;
  let isAnimating = false;
  let targetScrollLeft = 0;
  let lerpRaf = 0;
  let glideRaf = 0;
  let scrollSyncRaf = 0;

  const getMaxScroll = (): number => Math.max(1, track.scrollWidth - track.clientWidth);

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
    if (card && titleEl && metaEl) {
      titleEl.textContent = card.dataset.title ?? '';
      metaEl.textContent = card.dataset.meta ?? '';
    }
    if (slider && card) {
      const num = String(clamped + 1).padStart(2, '0');
      const total = String(cards.length).padStart(2, '0');
      slider.setAttribute(
        'aria-valuetext',
        `Plate ${num} of ${total}: ${card.dataset.title ?? ''}`,
      );
    }
  };

  const syncSliderFromScroll = (): void => {
    if (!slider || isScrubbing || isAnimating) return;
    const ratio = clamp(track.scrollLeft / getMaxScroll(), 0, 1);
    slider.value = String(Math.round(ratio * 1000));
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
        }
      }
    };

    glideRaf = window.requestAnimationFrame(step);
  };

  const scrollToCard = (index: number, instant = false, fromSlider = false): void => {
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
      }
      return;
    }
    if (slider && fromSlider) {
      slider.value = String(Math.round((left / getMaxScroll()) * 1000));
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
      beginSliderScrub();
    });

    slider.addEventListener('input', () => {
      if (!isScrubbing) {
        beginSliderScrub();
      }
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
    btn.addEventListener('click', () => {
      const idx = Number.parseInt(btn.dataset.atlasJump ?? '0', 10);
      if (!Number.isNaN(idx)) {
        scrollToCard(idx);
      }
    });
  });

  if (prevBtn) {
    prevBtn.addEventListener('click', () => scrollToCard(activeIndex - 1));
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => scrollToCard(activeIndex + 1));
  }

  // Click-and-drag directly on empty card padding (never blocks canvas hover or controls)
  let dragActive = false;
  let dragStartX = 0;
  let dragStartScroll = 0;
  let dragPointerId = -1;

  track.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || ev.pointerType === 'touch') return;
    const el = ev.target as HTMLElement | null;
    if (el?.closest('canvas, button, a, input, summary, details')) {
      return;
    }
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

  // Keyboard navigation across carousel (wrapping cleanly; ignores open dialogs & inputs)
  window.addEventListener('keydown', (ev) => {
    if (document.querySelector('dialog[open]')) return;
    const target = ev.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.id === 'atlas-canvas-pulse' ||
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

  setActiveUi(0);
  syncSliderFromScroll();
}

// ============================================================================
// CANVAS 1: Concentric Radial Toronto Weekly Civic Pulse
// ============================================================================

function initRadialPulseCanvas(ttc: TtcPayload, wards: WardGapRecord[]): void {
  const rawCanvas = document.getElementById('atlas-canvas-pulse');
  if (!(rawCanvas instanceof HTMLCanvasElement)) return;
  const ctx = rawCanvas.getContext('2d');
  if (!ctx) return;

  const maxLogThefts = Math.max(...wards.map((w) => Math.log1p(w.thefts)), 1);

  const slotEl = document.getElementById('atlas-pulse-slot');
  const stateEl = document.getElementById('atlas-pulse-state');
  const busEl = document.getElementById('atlas-pulse-bus');
  const tramEl = document.getElementById('atlas-pulse-streetcar');
  const subEl = document.getElementById('atlas-pulse-subway');
  const noopEl = document.getElementById('atlas-pulse-noop');
  const wardBoxEl = document.getElementById('atlas-pulse-ward-box');
  const wardNameEl = document.getElementById('atlas-pulse-ward-name');
  const wardRatioEl = document.getElementById('atlas-pulse-ward-ratio');
  const wardMetaEl = document.getElementById('atlas-pulse-ward-meta');
  const toggleBtn = document.querySelector<HTMLButtonElement>('[data-atlas-pulse-toggle]');
  const toggleLabel = document.querySelector<HTMLElement>('[data-atlas-pulse-label]');

  let sweepSlot = 65; // Wed 17:00 peak
  let hoveredSlot: number | null = null;
  let hoveredWardIdx: number | null = null;
  let hoverRing: 'none' | 'ttc' | 'ward' = 'none';
  let paused = isReducedMotionActive();
  let userPaused = false;

  let width = 560;
  let height = 440;
  let cx = 280;
  let cy = 220;
  let radius = 190;

  const wardSeverity = (ratio: number): 'high' | 'mid' | 'low' =>
    ratio >= 25 ? 'high' : ratio >= 5 ? 'mid' : 'low';

  const wardColor = (ratio: number): string => {
    const sev = wardSeverity(ratio);
    if (sev === 'high') return palette.accent;
    if (sev === 'mid') return palette.ochre;
    return palette.teal;
  };

  const syncUi = (): void => {
    if (toggleBtn) {
      toggleBtn.dataset.state = paused ? 'paused' : 'running';
      toggleBtn.setAttribute('aria-pressed', String(paused));
      toggleBtn.setAttribute(
        'aria-label',
        paused ? 'Play radial weekly sweep' : 'Pause radial weekly sweep',
      );
    }
    if (toggleLabel) toggleLabel.textContent = paused ? 'Play' : 'Pause';
  };

  const updateReadout = (slot: number, wardIdx: number): void => {
    const s = ((slot % 168) + 168) % 168;
    if (slotEl) slotEl.textContent = formatHourLabel(ttc.days, s);
    if (stateEl) {
      stateEl.textContent =
        hoverRing === 'ward'
          ? 'Inspecting ward ring'
          : hoverRing === 'ttc'
            ? 'Inspecting TTC hour'
            : paused
              ? 'Paused'
              : 'Live weekly sweep';
    }
    if (busEl) busEl.textContent = (ttc.tracks.bus.counts[s] ?? 0).toLocaleString('en-US');
    if (tramEl) tramEl.textContent = (ttc.tracks.streetcar.counts[s] ?? 0).toLocaleString('en-US');
    if (subEl) subEl.textContent = (ttc.tracks.subway.counts[s] ?? 0).toLocaleString('en-US');
    if (noopEl) noopEl.textContent = (ttc.tracks.noOperator.counts[s] ?? 0).toLocaleString('en-US');

    const w = wards[wardIdx] ?? wards[0];
    if (w) {
      if (wardBoxEl) wardBoxEl.dataset.severity = wardSeverity(w.theftsPerRack);
      if (wardNameEl) wardNameEl.textContent = `Ward ${w.wardNum} · ${w.name}`;
      if (wardRatioEl) {
        wardRatioEl.textContent =
          w.racks === 0 ? '0 racks' : `${w.theftsPerRack.toFixed(2)} / rack`;
      }
      if (wardMetaEl) {
        wardMetaEl.textContent = `${w.thefts.toLocaleString('en-US')} thefts · ${w.racks.toLocaleString('en-US')} municipal racks`;
      }
    }
  };

  const drawRibbon = (
    norms: number[],
    baseR: number,
    spanR: number,
    strokeColor: string,
    fillColor: string,
  ): void => {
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
    ctx.lineWidth = 1.3;
    ctx.stroke();
  };

  const draw = (): void => {
    const dims = sizeCanvasToBox(rawCanvas, ctx);
    if (dims.width === 0) return;
    width = dims.width;
    height = dims.height;
    cx = width * 0.5;
    cy = height * 0.505;
    radius = Math.min(width, height) * 0.445;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = palette.well;
    ctx.fillRect(0, 0, width, height);

    const activeSlot =
      hoveredSlot !== null ? hoveredSlot : ((Math.floor(sweepSlot) % 168) + 168) % 168;
    const activeWardIdx =
      hoveredWardIdx !== null
        ? hoveredWardIdx
        : Math.floor((activeSlot / 168) * wards.length) % wards.length;

    const rCore = radius * 0.21;
    const rSubBase = radius * 0.238;
    const rSubSpan = radius * 0.112;
    const rStrBase = radius * 0.378;
    const rStrSpan = radius * 0.112;
    const rBusBase = radius * 0.525;
    const rBusSpan = radius * 0.185;
    const rNoopSpan = radius * 0.05;
    const rDayLabel = radius * 0.762;
    const rWardInner = radius * 0.818;
    const rWardSpan = radius * 0.125;

    // Concentric guide rings
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 0.9;
    for (const frac of [0.21, 0.355, 0.5, 0.715, 0.818, 0.948]) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * frac, 0, TWO_PI);
      ctx.stroke();
    }

    // 7 day sectors & labels
    for (let d = 0; d < 7; d += 1) {
      const da = START_ANGLE + (d / 7) * TWO_PI;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(da) * rCore, cy + Math.sin(da) * rCore);
      ctx.lineTo(cx + Math.cos(da) * (radius * 0.73), cy + Math.sin(da) * (radius * 0.73));
      ctx.strokeStyle = palette.ruleStrong;
      ctx.lineWidth = 0.75;
      ctx.stroke();

      const la = START_ANGLE + ((d + 0.5) / 7) * TWO_PI;
      ctx.font = `600 ${Math.max(8.5, Math.min(10.5, radius * 0.044))}px ${FONT_MONO}`;
      ctx.fillStyle =
        Math.floor(activeSlot / 24) === d && hoverRing !== 'ward' ? palette.ink : palette.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        (ttc.days[d] ?? '').toUpperCase(),
        cx + Math.cos(la) * rDayLabel,
        cy + Math.sin(la) * rDayLabel,
      );
    }

    // Subway inner ribbon
    drawRibbon(
      ttc.tracks.subway.norm,
      rSubBase,
      rSubSpan,
      palette.slate,
      withAlpha(palette.slate, 0.17),
    );
    for (let i = 0; i < 168; i += 2) {
      const n = ttc.tracks.subway.norm[i] ?? 0;
      const a = START_ANGLE + (i / 168) * TWO_PI;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rSubBase, cy + Math.sin(a) * rSubBase);
      ctx.lineTo(
        cx + Math.cos(a) * (rSubBase + n * rSubSpan),
        cy + Math.sin(a) * (rSubBase + n * rSubSpan),
      );
      ctx.strokeStyle = withAlpha(palette.slate, 0.45);
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }

    // Streetcar mid ribbon
    drawRibbon(
      ttc.tracks.streetcar.norm,
      rStrBase,
      rStrSpan,
      palette.teal,
      withAlpha(palette.teal, 0.16),
    );

    // Bus outer radial spokes + no-operator ochre ticks
    drawRibbon(
      ttc.tracks.bus.norm,
      rBusBase,
      rBusSpan,
      withAlpha(palette.accent, 0.4),
      withAlpha(palette.accent, 0.1),
    );
    const spokeW = clamp((TWO_PI * rBusBase) / 340, 1.3, 2.3);
    for (let i = 0; i < 168; i += 1) {
      const n = ttc.tracks.bus.norm[i] ?? 0;
      const a = START_ANGLE + (i / 168) * TWO_PI;
      const rEnd = rBusBase + n * rBusSpan;
      const isCurrent = i === activeSlot && hoverRing !== 'ward';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rBusBase, cy + Math.sin(a) * rBusBase);
      ctx.lineTo(cx + Math.cos(a) * rEnd, cy + Math.sin(a) * rEnd);
      ctx.strokeStyle = isCurrent ? palette.ink : palette.accent;
      ctx.lineWidth = isCurrent ? spokeW + 1.1 : spokeW;
      ctx.lineCap = 'round';
      ctx.stroke();

      const noopN = ttc.tracks.noOperator.norm[i] ?? 0;
      if (noopN > 0.15) {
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

    // Outer 25-ward ring (suppress adjacent static ticks within 1 slot of active ward to avoid label crowding)
    const stepA = TWO_PI / wards.length;
    const gapA = 0.025;
    for (let w = 0; w < wards.length; w += 1) {
      const ward = wards[w];
      if (!ward) continue;
      const a0 = START_ANGLE + w * stepA + gapA * 0.5;
      const a1 = START_ANGLE + (w + 1) * stepA - gapA * 0.5;
      const normTheft = Math.log1p(ward.thefts) / maxLogThefts;
      const isSel = w === activeWardIdx;
      const rOut = rWardInner + (0.28 + normTheft * 0.72) * rWardSpan + (isSel ? 3.5 : 0);

      ctx.beginPath();
      ctx.arc(cx, cy, rOut, a0, a1);
      ctx.arc(cx, cy, rWardInner, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = wardColor(ward.theftsPerRack);
      ctx.globalAlpha = isSel ? 0.96 : hoverRing === 'ward' ? 0.42 : 0.76;
      ctx.fill();
      ctx.globalAlpha = 1;

      if (isSel) {
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      const showStaticTick = w % 3 === 0 && circularDist(w, activeWardIdx, wards.length) > 1;
      if (isSel || showStaticTick) {
        const midA = (a0 + a1) * 0.5;
        const rText = rWardInner + rWardSpan + Math.max(12, radius * 0.058);
        ctx.font = `${isSel ? '600' : '400'} ${Math.max(8, Math.min(9.5, radius * 0.04))}px ${FONT_MONO}`;
        ctx.fillStyle = isSel ? palette.ink : palette.muted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`W${ward.wardNum}`, cx + Math.cos(midA) * rText, cy + Math.sin(midA) * rText);
      }
    }

    // Active crosshair needle & nodes
    const activeAngle = START_ANGLE + (activeSlot / 168) * TWO_PI;
    if (hoverRing !== 'ward') {
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(activeAngle) * rCore, cy + Math.sin(activeAngle) * rCore);
      ctx.lineTo(
        cx + Math.cos(activeAngle) * (radius * 0.73),
        cy + Math.sin(activeAngle) * (radius * 0.73),
      );
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      const pts = [
        { r: rSubBase + (ttc.tracks.subway.norm[activeSlot] ?? 0) * rSubSpan, col: palette.slate },
        {
          r: rStrBase + (ttc.tracks.streetcar.norm[activeSlot] ?? 0) * rStrSpan,
          col: palette.teal,
        },
        { r: rBusBase + (ttc.tracks.bus.norm[activeSlot] ?? 0) * rBusSpan, col: palette.accent },
      ];
      for (const pt of pts) {
        ctx.beginPath();
        ctx.arc(
          cx + Math.cos(activeAngle) * pt.r,
          cy + Math.sin(activeAngle) * pt.r,
          3.8,
          0,
          TWO_PI,
        );
        ctx.fillStyle = palette.surface;
        ctx.fill();
        ctx.strokeStyle = pt.col;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Center aperture readout
    ctx.beginPath();
    ctx.arc(cx, cy, rCore, 0, TWO_PI);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = palette.ruleStrong;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (hoverRing === 'ward') {
      const w = wards[activeWardIdx];
      if (w) {
        ctx.font = `600 ${clamp(rCore * 0.19, 8.5, 11)}px ${FONT_MONO}`;
        ctx.fillStyle = wardColor(w.theftsPerRack);
        ctx.fillText(`WARD ${w.wardNum}`, cx, cy - rCore * 0.36);

        ctx.font = `500 ${clamp(rCore * 0.44, 16, 25)}px ${FONT_SERIF}`;
        ctx.fillStyle = palette.ink;
        ctx.fillText(w.thefts.toLocaleString('en-US'), cx, cy + rCore * 0.04);

        ctx.font = `400 ${clamp(rCore * 0.17, 8, 10)}px ${FONT_MONO}`;
        ctx.fillStyle = palette.muted;
        ctx.fillText(`${w.racks} racks`, cx, cy + rCore * 0.42);
      }
    } else {
      const total =
        (ttc.tracks.bus.counts[activeSlot] ?? 0) +
        (ttc.tracks.streetcar.counts[activeSlot] ?? 0) +
        (ttc.tracks.subway.counts[activeSlot] ?? 0);
      ctx.font = `600 ${clamp(rCore * 0.17, 8, 10.5)}px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.fillText(formatHourLabel(ttc.days, activeSlot), cx, cy - rCore * 0.36);

      ctx.font = `500 ${clamp(rCore * 0.45, 16, 26)}px ${FONT_SERIF}`;
      ctx.fillStyle = palette.ink;
      ctx.fillText(total.toLocaleString('en-US'), cx, cy + rCore * 0.04);

      ctx.font = `400 ${clamp(rCore * 0.16, 7.5, 9.5)}px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.fillText('delays / hr', cx, cy + rCore * 0.42);
    }

    updateReadout(activeSlot, activeWardIdx);
  };

  const handlePointer = (ev: PointerEvent): void => {
    const pt = getCanvasPointer(rawCanvas, ev);
    const x = pt.x - cx;
    const y = pt.y - cy;
    const dist = Math.hypot(x, y);
    if (dist < radius * 0.18 || dist > radius * 1.05) {
      if (hoverRing !== 'none') {
        hoverRing = 'none';
        hoveredSlot = null;
        hoveredWardIdx = null;
        draw();
      }
      return;
    }
    let angle = Math.atan2(y, x) - START_ANGLE;
    if (angle < 0) angle += TWO_PI;
    const frac = (angle % TWO_PI) / TWO_PI;

    if (dist >= radius * 0.78) {
      hoverRing = 'ward';
      hoveredWardIdx = Math.min(wards.length - 1, Math.floor(frac * wards.length));
      hoveredSlot = Math.floor(frac * 168) % 168;
    } else {
      hoverRing = 'ttc';
      hoveredSlot = Math.floor(frac * 168) % 168;
      hoveredWardIdx = Math.floor(frac * wards.length) % wards.length;
    }
    draw();
  };

  rawCanvas.addEventListener('pointermove', (ev) => handlePointer(ev));
  rawCanvas.addEventListener('pointerdown', (ev) => handlePointer(ev));
  rawCanvas.addEventListener('pointerleave', () => {
    hoverRing = 'none';
    hoveredSlot = null;
    hoveredWardIdx = null;
    draw();
  });

  rawCanvas.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
      ev.preventDefault();
      const delta = ev.key === 'ArrowRight' ? 1 : -1;
      sweepSlot = (((Math.floor(sweepSlot) + delta) % 168) + 168) % 168;
      hoveredSlot = sweepSlot;
      hoverRing = 'ttc';
      draw();
    }
  });

  const loop = createCanvasLoopLifecycle({
    canvas: rawCanvas,
    initialVisible: true,
    threshold: 0.05,
    isPaused: () => paused,
    onReducedMotionChange: (reduced) => {
      if (reduced) {
        paused = true;
        syncUi();
        draw();
      } else if (!userPaused && paused) {
        paused = false;
        syncUi();
        draw();
      }
    },
    onFrame: (dt) => {
      if (hoverRing === 'none') {
        sweepSlot = (sweepSlot + dt * 5.6) % 168;
        draw();
      }
    },
    onDraw: draw,
  });

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      paused = !paused;
      userPaused = paused;
      if (!paused) enableExplicitMotion();
      syncUi();
      draw();
      loop.sync();
    });
  }

  canvasRegistry.push({ draw });
  syncUi();
  draw();
  loop.sync();
}

// ============================================================================
// CANVAS 2: Toronto Civic Heartbeat — 3-Track 168-Hour Live Waveform
// ============================================================================

function initTtcCanvas(ttc: TtcPayload): void {
  const rawCanvas = document.getElementById('atlas-canvas-ttc');
  if (!(rawCanvas instanceof HTMLCanvasElement)) return;
  const ctx = rawCanvas.getContext('2d');
  if (!ctx) return;

  const modeBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-ttc-mode]'));
  const scaleBtn = document.querySelector<HTMLButtonElement>('[data-ttc-scale]');
  const playBtn = document.querySelector<HTMLButtonElement>('[data-ttc-play]');
  const statusEl = document.querySelector<HTMLElement>('[data-ttc-status]');

  let activeMode: 'all' | 'bus' | 'streetcar' | 'subway' = 'all';
  let rawScale = false;
  let paused = isReducedMotionActive();
  let userPaused = false;
  let playSlot = 65;
  let pointer = { x: 0, y: 0, active: false };

  const syncPlayBtn = (): void => {
    if (!playBtn) return;
    playBtn.dataset.state = paused ? 'paused' : 'running';
    playBtn.setAttribute('aria-pressed', String(paused));
    playBtn.setAttribute(
      'aria-label',
      paused ? 'Play TTC weekly playhead' : 'Pause TTC weekly playhead',
    );
    playBtn.textContent = paused ? 'Play' : 'Pause';
  };

  const draw = (): void => {
    const { width: w, height: h } = sizeCanvasToBox(rawCanvas, ctx);
    if (w === 0) return;

    const compact = w < 520;
    const padL = compact ? 14 : 96;
    const padR = compact ? 14 : 26;
    const padT = compact ? 28 : 34;
    const padB = compact ? 28 : 34;
    const plotW = Math.max(80, w - padL - padR);
    const plotH = Math.max(80, h - padT - padB);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.well;
    ctx.fillRect(0, 0, w, h);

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
        sub: '80,121 ops',
        color: palette.accent,
        counts: ttc.tracks.bus.counts,
        norm: ttc.tracks.bus.norm,
        peakSlot: 65,
        peakNote: 'Wed 17:00 · 975',
      },
      {
        id: 'streetcar' as const,
        label: 'Streetcar',
        sub: '13,177 ops',
        color: palette.teal,
        counts: ttc.tracks.streetcar.counts,
        norm: ttc.tracks.streetcar.norm,
        peakSlot: 136,
        peakNote: 'Sat 16:00 · 131',
      },
      {
        id: 'subway' as const,
        label: 'Subway',
        sub: '10,582 ops',
        color: palette.slate,
        counts: ttc.tracks.subway.counts,
        norm: ttc.tracks.subway.norm,
        peakSlot: 152,
        peakNote: 'Sun 08:00 · 220',
      },
    ];

    const lanes = activeMode === 'all' ? allLanes : allLanes.filter((l) => l.id === activeMode);
    const laneGap = lanes.length > 1 ? (compact ? 12 : 20) : 0;
    const laneH = (plotH - laneGap * (lanes.length - 1)) / lanes.length;
    const globalMax = 975;

    let activeSlot = ((Math.floor(playSlot) % 168) + 168) % 168;
    if (pointer.active && pointer.x >= padL && pointer.x <= padL + plotW) {
      activeSlot = Math.round(clamp((pointer.x - padL) / plotW, 0, 1) * 167);
    }

    lanes.forEach((lane, li) => {
      const baseY = padT + (li + 1) * laneH + li * laneGap;
      const topY = baseY - laneH;
      const denom = rawScale
        ? globalMax
        : lane.id === 'bus'
          ? 975
          : lane.id === 'streetcar'
            ? 131
            : 220;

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
        ctx.font = `400 10px ${FONT_MONO}`;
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

      // No-operator ticks on Bus baseline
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

      // Peak marker with subtle backdrop pill so crossing the playhead never obscures text
      if (!compact) {
        const px = padL + (lane.peakSlot / 167) * plotW;
        const pv = rawScale
          ? (lane.counts[lane.peakSlot] ?? 0) / denom
          : (lane.norm[lane.peakSlot] ?? 0);
        const py = baseY - pv * laneH * 0.84;
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, TWO_PI);
        ctx.fillStyle = lane.color;
        ctx.fill();

        const rightAlign = lane.peakSlot > 110;
        ctx.font = `500 10px ${FONT_MONO}`;
        const tw = ctx.measureText(lane.peakNote).width;
        const tx = rightAlign ? px - 10 : px + 10;
        const ty = Math.max(topY + 14, py - 3);
        const bx = rightAlign ? tx - tw - 4 : tx - 4;
        ctx.fillStyle = withAlpha(palette.well, 0.88);
        ctx.fillRect(bx, ty - 12, tw + 8, 14);

        ctx.textAlign = rightAlign ? 'right' : 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = palette.ink;
        ctx.fillText(lane.peakNote, tx, ty);
      }
    });

    // Crosshair & nodes
    const playX = padL + (activeSlot / 167) * plotW;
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
      const denom = rawScale
        ? globalMax
        : lane.id === 'bus'
          ? 975
          : lane.id === 'streetcar'
            ? 131
            : 220;
      const v = rawScale ? (lane.counts[activeSlot] ?? 0) / denom : (lane.norm[activeSlot] ?? 0);
      const py = baseY - v * laneH * 0.84;
      ctx.beginPath();
      ctx.arc(playX, py, 4.6, 0, TWO_PI);
      ctx.fillStyle = palette.surface;
      ctx.fill();
      ctx.strokeStyle = lane.color;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    });

    const bCnt = ttc.tracks.bus.counts[activeSlot] ?? 0;
    const scCnt = ttc.tracks.streetcar.counts[activeSlot] ?? 0;
    const subCnt = ttc.tracks.subway.counts[activeSlot] ?? 0;
    const noopCnt = ttc.tracks.noOperator.counts[activeSlot] ?? 0;
    const slotLabel = formatHourLabel(ttc.days, activeSlot);

    // Top live readout banner (compact-safe with zero right-edge clipping)
    ctx.font = `600 ${compact ? 9.2 : 11}px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = palette.ink;
    const readoutText = compact
      ? `${slotLabel.replace(' · ', ' ')} · Bus ${bCnt} · Tram ${scCnt} · Sub ${subCnt}`
      : `${slotLabel}  ·  Bus ${bCnt}  ·  Streetcar ${scCnt}  ·  Subway ${subCnt}`;
    ctx.fillText(readoutText, padL, 8, w - padL - padR);

    if (pointer.active) {
      if (statusEl) {
        statusEl.textContent = `${slotLabel} · Bus: ${bCnt} (${noopCnt} no-operator) · Streetcar: ${scCnt} · Subway: ${subCnt}`;
      }
      drawTooltip(
        ctx,
        {
          x: playX,
          y: clamp(pointer.y, padT + 20, padT + plotH - 20),
          title: `${slotLabel} (22-mo sum)`,
          lines: [
            `Bus ops:       ${String(bCnt).padStart(4)} delays`,
            `No-operator:   ${String(noopCnt).padStart(4)} bus drops`,
            `Streetcar ops: ${String(scCnt).padStart(4)} delays`,
            `Subway ops:    ${String(subCnt).padStart(4)} delays`,
          ],
          accentColor: palette.accent,
        },
        w,
        h,
      );
    }
  };

  const loop = createCanvasLoopLifecycle({
    canvas: rawCanvas,
    initialVisible: false,
    threshold: 0.08,
    isPaused: () => paused,
    onReducedMotionChange: (reduced) => {
      if (reduced) {
        paused = true;
        syncPlayBtn();
        draw();
      } else if (!userPaused && paused) {
        paused = false;
        syncPlayBtn();
        draw();
      }
    },
    onFrame: (dt) => {
      if (!pointer.active) {
        playSlot = (playSlot + dt * 7.5) % 168;
        draw();
      }
    },
    onDraw: draw,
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
      scaleBtn.setAttribute('aria-pressed', rawScale ? 'true' : 'false');
      scaleBtn.textContent = rawScale ? 'Normalized' : 'Raw counts';
      draw();
    });
  }

  if (playBtn) {
    playBtn.addEventListener('click', () => {
      paused = !paused;
      userPaused = paused;
      if (!paused) enableExplicitMotion();
      syncPlayBtn();
      draw();
      loop.sync();
    });
  }

  rawCanvas.addEventListener('pointermove', (ev) => {
    const pt = getCanvasPointer(rawCanvas, ev);
    pointer = { x: pt.x, y: pt.y, active: true };
    draw();
  });
  rawCanvas.addEventListener('pointerleave', () => {
    pointer.active = false;
    draw();
  });

  canvasRegistry.push({ draw });
  syncPlayBtn();
  draw();
  loop.sync();
}

// ============================================================================
// CANVAS 3: Toronto on Two Wheels (25-Ward Theft vs Racks + 2015–2028 Forecast)
// ============================================================================

function initBikesCanvas(bikes: AtlasPayload['bikes']): void {
  const rawCanvas = document.getElementById('atlas-canvas-bikes');
  if (!(rawCanvas instanceof HTMLCanvasElement)) return;
  const ctx = rawCanvas.getContext('2d');
  if (!ctx) return;

  const { wards, theftsByHour, ridership } = bikes;
  const viewBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-bikes-view]'));
  const statusEl = document.querySelector<HTMLElement>('[data-bikes-status]');

  let view: 'wards' | 'forecast' = 'wards';
  let pointer = { x: 0, y: 0, active: false };

  const drawWardsView = (w: number, h: number): void => {
    const compact = w < 560;
    const padL = compact ? 44 : 66;
    const padT = 36;
    const padB = 42;
    const rightPanelW = compact ? 0 : Math.min(248, w * 0.28);
    const gap = compact ? 0 : 28;
    const padR = 20;
    const plotW = Math.max(120, w - padL - padR - rightPanelW - gap);
    const plotH = Math.max(100, h - padT - padB);

    const maxLogX = Math.log10(5000);
    const maxLogY = Math.log10(10500);
    const mapX = (racks: number): number => padL + (Math.log10(racks + 1) / maxLogX) * plotW;
    const mapY = (thefts: number): number =>
      padT + plotH - (Math.log10(thefts + 1) / maxLogY) * plotH;

    // Header
    ctx.font = `600 ${compact ? 10 : 11.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact
        ? '25 Wards · Bike Thefts vs Racks'
        : 'Where Bike Thefts Outpace City Racks (25 Toronto Wards)',
      compact ? 12 : padL,
      10,
      w - 24,
    );

    // Grid X (racks)
    const xTicks = [0, 10, 100, 1000, 4000];
    ctx.font = `500 9.5px ${FONT_MONO}`;
    for (const r of xTicks) {
      const gx = mapX(r);
      ctx.strokeStyle = palette.rule;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(gx, padT);
      ctx.lineTo(gx, padT + plotH);
      ctx.stroke();

      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(r >= 1000 ? `${r / 1000}k` : String(r), gx, padT + plotH + 7);
    }
    ctx.fillStyle = palette.muted;
    ctx.textAlign = 'center';
    ctx.fillText('Municipal bike racks (log scale)', padL + plotW * 0.5, padT + plotH + 23);

    // Grid Y (thefts)
    const yTicks = [100, 500, 2000, 8000];
    for (const t of yTicks) {
      const gy = mapY(t);
      ctx.strokeStyle = palette.rule;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + plotW, gy);
      ctx.stroke();

      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(t >= 1000 ? `${t / 1000}k` : String(t), padL - 8, gy);
    }

    // Reference parity diagonal (2 thefts per rack)
    ctx.strokeStyle = palette.ruleStrong;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(mapX(50), mapY(100));
    ctx.lineTo(mapX(4000), mapY(8000));
    ctx.stroke();
    ctx.setLineDash([]);

    // Plot wards & find hovered ward
    let hovered: { ward: WardGapRecord; x: number; y: number } | null = null;
    let bestDist = 28;
    const plotted = wards.map((ward) => {
      const px = mapX(ward.racks);
      const py = mapY(ward.thefts);
      const col =
        ward.theftsPerRack >= 20
          ? palette.accent
          : ward.theftsPerRack >= 5
            ? palette.ochre
            : palette.teal;
      const rad = clamp(5.5 + Math.log1p(ward.thefts) * 0.72, 6, 12.5);
      return { ward, px, py, col, rad };
    });

    if (pointer.active) {
      for (const item of plotted) {
        const d = Math.hypot(pointer.x - item.px, pointer.y - item.py);
        if (d < bestDist) {
          bestDist = d;
          hovered = { ward: item.ward, x: item.px, y: item.py };
        }
      }
    }

    // Draw all ward bubbles first so callout labels always sit cleanly above dots
    for (const item of plotted) {
      const isHov = hovered?.ward.wardNum === item.ward.wardNum;
      ctx.beginPath();
      ctx.arc(item.px, item.py, isHov ? item.rad + 2.5 : item.rad, 0, TWO_PI);
      ctx.fillStyle = withAlpha(item.col, isHov ? 0.95 : 0.78);
      ctx.fill();
      ctx.strokeStyle = isHov ? palette.ink : palette.surface;
      ctx.lineWidth = isHov ? 2 : 1.3;
      ctx.stroke();
    }

    // Non-overlapping outlier callouts with crisp leader lines (desktop & tablet)
    if (!compact) {
      const calloutConfig: Record<
        string,
        { label: string; dx: number; dy: number; align: CanvasTextAlign }
      > = {
        '24': { label: 'W24 Scarborough (0 racks)', dx: 6, dy: -74, align: 'left' },
        '02': { label: 'W02 Etobicoke Ctr', dx: 18, dy: -32, align: 'left' },
        '13': { label: 'W13 Toronto Centre', dx: -30, dy: -16, align: 'right' },
        '10': { label: 'W10 Spadina', dx: -26, dy: 24, align: 'right' },
      };

      ctx.font = `500 9.5px ${FONT_MONO}`;
      ctx.textBaseline = 'middle';

      for (const item of plotted) {
        const cfg = calloutConfig[item.ward.wardNum];
        if (!cfg) continue;

        const lx = clamp(item.px + cfg.dx, padL + 4, padL + plotW - 4);
        const ly = clamp(item.py + cfg.dy, padT + 10, padT + plotH - 12);

        // Short hairline leader line from bubble perimeter to label anchor
        const angle = Math.atan2(ly - item.py, lx - item.px);
        const sx = item.px + Math.cos(angle) * (item.rad + 2);
        const sy = item.py + Math.sin(angle) * (item.rad + 2);
        const ex = cfg.align === 'right' ? lx + 3 : lx - 3;

        ctx.strokeStyle = palette.ruleStrong;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ly);
        ctx.stroke();

        // Subtle pill backdrop so labels never collide with gridlines
        const tw = ctx.measureText(cfg.label).width;
        const bx = cfg.align === 'right' ? lx - tw - 3 : lx - 3;
        ctx.fillStyle = withAlpha(palette.well, 0.9);
        ctx.fillRect(bx, ly - 7, tw + 6, 14);

        ctx.textAlign = cfg.align;
        ctx.fillStyle = palette.ink;
        ctx.fillText(cfg.label, lx, ly);
      }
    }

    // Right sub-panel: 24-Hour Theft Clock Bars (desktop)
    if (!compact && rightPanelW > 140) {
      const rx = padL + plotW + gap;
      const maxH = Math.max(...theftsByHour);

      ctx.strokeStyle = palette.rule;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rx - gap * 0.5, padT - 4);
      ctx.lineTo(rx - gap * 0.5, padT + plotH + 14);
      ctx.stroke();

      ctx.font = `600 10.5px ${FONT_MONO}`;
      ctx.fillStyle = palette.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('24h Theft Profile (Peak 18:00)', rx, 10);

      const barGap = 2.5;
      const barW = (rightPanelW - barGap * 23) / 24;
      const barBaseY = padT + plotH * 0.72;
      const barMaxH = plotH * 0.58;

      let hovHour: number | null = null;
      for (let hr = 0; hr < 24; hr += 1) {
        const cnt = theftsByHour[hr] ?? 0;
        const bx = rx + hr * (barW + barGap);
        const bh = (cnt / maxH) * barMaxH;
        const by = barBaseY - bh;
        if (
          pointer.active &&
          pointer.x >= bx - 1 &&
          pointer.x <= bx + barW + 1 &&
          pointer.y >= padT &&
          pointer.y <= barBaseY + 14
        ) {
          hovHour = hr;
        }
        const isPeak = hr === 18;
        ctx.fillStyle =
          hovHour === hr
            ? palette.ink
            : isPeak
              ? palette.accent
              : cnt >= 2000
                ? palette.ochre
                : withAlpha(palette.slate, 0.55);
        ctx.fillRect(bx, by, barW, bh);

        if (hr % 6 === 0) {
          ctx.font = `500 9px ${FONT_MONO}`;
          ctx.fillStyle = palette.muted;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(`${String(hr).padStart(2, '0')}h`, bx + barW * 0.5, barBaseY + 6);
        }
      }

      // Legend callout below bars
      const ly = barBaseY + 34;
      ctx.font = `500 9.5px ${FONT_MONO}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = palette.accentText;
      ctx.fillText('● High deficit (>=20/rack)', rx, ly);
      ctx.fillStyle = palette.ochre;
      ctx.fillText('● Mid deficit (5–19/rack)', rx, ly + 17);
      ctx.fillStyle = palette.teal;
      ctx.fillText('● Core served (<5/rack)', rx, ly + 34);

      if (hovHour !== null) {
        const c = theftsByHour[hovHour] ?? 0;
        drawTooltip(
          ctx,
          {
            x: rx + hovHour * (barW + barGap),
            y: barBaseY - (c / maxH) * barMaxH,
            title: `Hour ${String(hovHour).padStart(2, '0')}:00`,
            lines: [
              `Logged thefts: ${c.toLocaleString('en-US')}`,
              hovHour === 18 ? 'City-wide daily peak' : '1975–2026 TPS archive',
            ],
            accentColor: palette.accent,
          },
          w,
          h,
        );
      }
    }

    if (hovered) {
      const hWard = hovered.ward;
      const hx = hovered.x;
      const hy = hovered.y;
      if (statusEl) {
        statusEl.textContent = `Ward ${hWard.wardNum} (${hWard.name}): ${hWard.thefts.toLocaleString('en-US')} thefts vs ${hWard.racks.toLocaleString('en-US')} racks (${hWard.racks === 0 ? '0 racks' : `${hWard.theftsPerRack.toFixed(1)} thefts/rack`})`;
      }
      drawTooltip(
        ctx,
        {
          x: hx,
          y: hy,
          title: `Ward ${hWard.wardNum} · ${hWard.name}`,
          lines: [
            `Bike thefts:  ${hWard.thefts.toLocaleString('en-US')}`,
            `Bike racks:   ${hWard.racks.toLocaleString('en-US')}`,
            `Thefts/rack:  ${hWard.racks === 0 ? '∞ (0 racks)' : hWard.theftsPerRack.toFixed(2)}`,
            `Gap score:    ${hWard.gapScore.toFixed(2)}`,
          ],
          accentColor: hWard.theftsPerRack >= 20 ? palette.accent : palette.teal,
        },
        w,
        h,
      );
    }
  };

  const drawForecastView = (w: number, h: number): void => {
    const compact = w < 520;
    const padL = compact ? 44 : 68;
    const padR = compact ? 20 : 34;
    const padT = 36;
    const padB = 42;
    const plotW = Math.max(100, w - padL - padR);
    const plotH = Math.max(100, h - padT - padB);
    const maxTrips = 11_500_000;

    const mapX = (idx: number): number => padL + (idx / (ridership.length - 1)) * plotW;
    const mapY = (trips: number): number => padT + plotH - (trips / maxTrips) * plotH;

    ctx.font = `600 ${compact ? 10 : 11.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact
        ? 'Bike Share · 2015–2028 Holt Forecast'
        : 'Bike Share Toronto Annual Ridership · 2015–2025 Observed + 2026–2028 Holt Forecast',
      compact ? 12 : padL,
      10,
      w - 24,
    );

    // Y grid
    for (const m of [0, 2, 4, 6, 8, 10]) {
      const gy = mapY(m * 1_000_000);
      ctx.strokeStyle = palette.rule;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + plotW, gy);
      ctx.stroke();

      ctx.font = `500 10px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(m === 0 ? '0' : `${m}M`, padL - 10, gy);
    }

    // Forecast zone shade (2025..2028)
    const splitIdx = ridership.findIndex((p) => p.year === 2025);
    const splitX = mapX(splitIdx);
    ctx.fillStyle = withAlpha(palette.accent, palette.isDark ? 0.1 : 0.06);
    ctx.fillRect(splitX, padT, padL + plotW - splitX, plotH);

    // 95% CI polygon
    const fcPts = ridership.slice(splitIdx);
    ctx.beginPath();
    fcPts.forEach((pt, i) => {
      const x = mapX(splitIdx + i);
      const y = mapY(pt.upperCi ?? pt.trips);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    for (let i = fcPts.length - 1; i >= 0; i -= 1) {
      const pt = fcPts[i];
      if (!pt) continue;
      ctx.lineTo(mapX(splitIdx + i), mapY(pt.lowerCi ?? pt.trips));
    }
    ctx.closePath();
    ctx.fillStyle = withAlpha(palette.accent, palette.isDark ? 0.24 : 0.18);
    ctx.fill();

    // Observed area + line
    ctx.beginPath();
    ctx.moveTo(mapX(0), padT + plotH);
    for (let i = 0; i <= splitIdx; i += 1) {
      const pt = ridership[i];
      if (pt) ctx.lineTo(mapX(i), mapY(pt.trips));
    }
    ctx.lineTo(mapX(splitIdx), padT + plotH);
    ctx.closePath();
    ctx.fillStyle = withAlpha(palette.teal, palette.isDark ? 0.18 : 0.13);
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i <= splitIdx; i += 1) {
      const pt = ridership[i];
      if (!pt) continue;
      const x = mapX(i);
      const y = mapY(pt.trips);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = palette.teal;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Forecast dashed line
    ctx.beginPath();
    fcPts.forEach((pt, i) => {
      const x = mapX(splitIdx + i);
      const y = mapY(pt.trips);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active hovered year
    let hovIdx: number | null = null;
    if (pointer.active && pointer.x >= padL - 10 && pointer.x <= padL + plotW + 10) {
      const frac = clamp((pointer.x - padL) / plotW, 0, 1);
      hovIdx = Math.round(frac * (ridership.length - 1));
    }

    // X ticks + nodes
    ridership.forEach((pt, i) => {
      const x = mapX(i);
      const y = mapY(pt.trips);
      const isFc = pt.kind === 'forecast';
      const isHov = hovIdx === i;

      if (!compact || i % 2 === 0 || i === ridership.length - 1) {
        ctx.font = `500 9.5px ${FONT_MONO}`;
        ctx.fillStyle = isFc ? palette.accentText : palette.muted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(isFc ? `${pt.year}f` : String(pt.year), x, padT + plotH + 8);
      }

      ctx.beginPath();
      ctx.arc(x, y, isHov ? 6 : 4, 0, TWO_PI);
      ctx.fillStyle = isFc ? palette.surface : palette.teal;
      ctx.fill();
      ctx.strokeStyle = isFc ? palette.accent : palette.surface;
      ctx.lineWidth = isHov ? 2.5 : 1.8;
      ctx.stroke();
    });

    // End annotation
    const lastPt = ridership[ridership.length - 1];
    if (lastPt) {
      ctx.font = `600 10.5px ${FONT_MONO}`;
      ctx.fillStyle = palette.accentText;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('2028f: 10.14M trips', mapX(ridership.length - 1) - 6, mapY(lastPt.trips) - 10);
    }

    if (hovIdx !== null) {
      const pt = ridership[hovIdx];
      if (pt) {
        const hx = mapX(hovIdx);
        const hy = mapY(pt.trips);
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(hx, padT);
        ctx.lineTo(hx, padT + plotH);
        ctx.stroke();
        ctx.setLineDash([]);

        const lines = [
          `Trips: ${(pt.trips / 1_000_000).toFixed(2)}M (${pt.trips.toLocaleString('en-US')})`,
          `Type:  ${pt.kind === 'forecast' ? 'Holt linear forecast' : 'TPA observed total'}`,
        ];
        if (pt.lowerCi && pt.upperCi) {
          lines.push(
            `95% CI: ${(pt.lowerCi / 1_000_000).toFixed(2)}M – ${(pt.upperCi / 1_000_000).toFixed(2)}M`,
          );
        }
        if (statusEl) {
          statusEl.textContent = `${pt.year}: ${(pt.trips / 1_000_000).toFixed(2)}M annual Bike Share trips (${pt.kind})`;
        }
        drawTooltip(
          ctx,
          {
            x: hx,
            y: hy,
            title: `Bike Share Toronto · ${pt.year}`,
            lines,
            accentColor: pt.kind === 'forecast' ? palette.accent : palette.teal,
          },
          w,
          h,
        );
      }
    }
  };

  const draw = (): void => {
    const { width: w, height: h } = sizeCanvasToBox(rawCanvas, ctx);
    if (w === 0) return;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.well;
    ctx.fillRect(0, 0, w, h);

    if (view === 'wards') {
      drawWardsView(w, h);
    } else {
      drawForecastView(w, h);
    }
  };

  viewBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.bikesView as 'wards' | 'forecast' | undefined;
      if (!next) return;
      view = next;
      viewBtns.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      draw();
    });
  });

  rawCanvas.addEventListener('pointermove', (ev) => {
    const pt = getCanvasPointer(rawCanvas, ev);
    pointer = { x: pt.x, y: pt.y, active: true };
    draw();
  });
  rawCanvas.addEventListener('pointerleave', () => {
    pointer.active = false;
    draw();
  });

  new ResizeObserver(() => draw()).observe(rawCanvas);
  canvasRegistry.push({ draw });
  draw();
}

// ============================================================================
// CANVAS 4: Canadian Marine Freight Flow (93 obs + 12-mo trend + 6-mo fan)
// ============================================================================

function initFreightCanvas(freight: AtlasPayload['freight']): void {
  const rawCanvas = document.getElementById('atlas-canvas-freight');
  if (!(rawCanvas instanceof HTMLCanvasElement)) return;
  const ctx = rawCanvas.getContext('2d');
  if (!ctx) return;

  const {
    dates,
    total,
    imp: impArr,
    exp: expArr,
    net: netArr,
    trend: trendArr,
    residual: resArr,
    forecast,
  } = freight;
  const shockBtns = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-freight-shock]'),
  );
  const statusEl = document.querySelector<HTMLElement>('[data-freight-status]');

  let shockMode: 'all' | 'peak-2020' | 'strike-2023' = 'all';
  let pointer = { x: 0, y: 0, active: false };

  const totalSlots = total.length + forecast.length; // 99

  const draw = (): void => {
    const { width: w, height: h } = sizeCanvasToBox(rawCanvas, ctx);
    if (w === 0) return;

    const compact = w < 520;
    const padL = compact ? 44 : 66;
    const padR = compact ? 20 : 38;
    const padT = 36;
    const padB = 40;
    const plotW = Math.max(100, w - padL - padR);
    const plotH = Math.max(100, h - padT - padB);
    const minVal = 300;
    const maxVal = 720;

    const mapX = (idx: number): number => padL + (idx / (totalSlots - 1)) * plotW;
    const mapY = (val: number): number =>
      padT + plotH - ((val - minVal) / (maxVal - minVal)) * plotH;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.well;
    ctx.fillRect(0, 0, w, h);

    // Header + compact right legend
    ctx.font = `600 ${compact ? 9.5 : 11}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact
        ? '4-Port Containers (k) · 6-Mo Forecast'
        : 'Canadian 4-Port Containers (thousands) · 12-Mo Trend & 6-Mo Capacity Forecast',
      compact ? 12 : padL,
      10,
      w - 24,
    );

    if (!compact) {
      ctx.font = `500 9.5px ${FONT_MONO}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillStyle = palette.accentText;
      ctx.fillText('--- 6-Mo Forecast Range', padL + plotW, 11);
      ctx.fillStyle = palette.teal;
      ctx.fillText('━━ 12-Mo Trend', padL + plotW - 160, 11);
    }

    // Horizontal grid
    for (const v of [350, 450, 550, 650]) {
      const gy = mapY(v);
      ctx.strokeStyle = palette.rule;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + plotW, gy);
      ctx.stroke();

      ctx.font = `500 9.5px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${v}k`, padL - 9, gy);
    }

    // Shock highlight bands
    if (shockMode === 'peak-2020') {
      const x0 = mapX(39);
      const x1 = mapX(53);
      ctx.fillStyle = withAlpha(palette.teal, palette.isDark ? 0.16 : 0.11);
      ctx.fillRect(x0, padT, x1 - x0, plotH);
    } else if (shockMode === 'strike-2023') {
      const x0 = mapX(74);
      const x1 = mapX(83);
      ctx.fillStyle = withAlpha(palette.accent, palette.isDark ? 0.18 : 0.11);
      ctx.fillRect(x0, padT, x1 - x0, plotH);
    }

    // Year ticks
    for (let yr = 2017; yr <= 2025; yr += 1) {
      const idx = yr === 2025 ? 96 : dates.indexOf(`${yr}-01`);
      if (idx < 0) continue;
      const gx = mapX(idx);
      ctx.strokeStyle = palette.rule;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(gx, padT);
      ctx.lineTo(gx, padT + plotH);
      ctx.stroke();

      if (!compact || yr % 2 === 1) {
        ctx.font = `500 9.5px ${FONT_MONO}`;
        ctx.fillStyle = yr === 2025 ? palette.accentText : palette.muted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(String(yr), gx, padT + plotH + 8);
      }
    }

    const lastObsIdx = total.length - 1;
    const lastObsVal = total[lastObsIdx] ?? 529.2;

    // 95% Forecast Fan
    ctx.beginPath();
    ctx.moveTo(mapX(lastObsIdx), mapY(lastObsVal));
    forecast.forEach((f, i) => ctx.lineTo(mapX(lastObsIdx + 1 + i), mapY(f.hi95)));
    for (let i = forecast.length - 1; i >= 0; i -= 1) {
      const f = forecast[i];
      if (f) ctx.lineTo(mapX(lastObsIdx + 1 + i), mapY(f.lo95));
    }
    ctx.closePath();
    ctx.fillStyle = withAlpha(palette.accent, palette.isDark ? 0.18 : 0.13);
    ctx.fill();

    // 80% Forecast Fan
    ctx.beginPath();
    ctx.moveTo(mapX(lastObsIdx), mapY(lastObsVal));
    forecast.forEach((f, i) => ctx.lineTo(mapX(lastObsIdx + 1 + i), mapY(f.hi80)));
    for (let i = forecast.length - 1; i >= 0; i -= 1) {
      const f = forecast[i];
      if (f) ctx.lineTo(mapX(lastObsIdx + 1 + i), mapY(f.lo80));
    }
    ctx.closePath();
    ctx.fillStyle = withAlpha(palette.accent, palette.isDark ? 0.3 : 0.22);
    ctx.fill();

    // Observed TEU line
    ctx.beginPath();
    total.forEach((val, i) => {
      const x = mapX(i);
      const y = mapY(val);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = withAlpha(palette.slate, palette.isDark ? 0.85 : 0.72);
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 12-Month centered trend line
    ctx.beginPath();
    let startedTrend = false;
    trendArr.forEach((val, i) => {
      if (val === null) return;
      const x = mapX(i);
      const y = mapY(val);
      if (!startedTrend) {
        ctx.moveTo(x, y);
        startedTrend = true;
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.strokeStyle = palette.teal;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // 6-Month point forecast line
    ctx.beginPath();
    ctx.moveTo(mapX(lastObsIdx), mapY(lastObsVal));
    forecast.forEach((f, i) => ctx.lineTo(mapX(lastObsIdx + 1 + i), mapY(f.point)));
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Shock pin markers
    const pins = [
      { idx: 45, val: 681.8, label: 'Oct 2020 · 681.8k', col: palette.teal, above: true },
      { idx: 78, val: 419.4, label: 'Jul 2023 Strike · 419.4k', col: palette.accent, above: false },
    ];
    for (const pin of pins) {
      const px = mapX(pin.idx);
      const py = mapY(pin.val);
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, TWO_PI);
      ctx.fillStyle = pin.col;
      ctx.fill();
      ctx.strokeStyle = palette.surface;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      if (!compact) {
        ctx.font = `600 10px ${FONT_MONO}`;
        ctx.fillStyle = palette.ink;
        ctx.textAlign = pin.idx > 65 ? 'right' : 'left';
        ctx.textBaseline = pin.above ? 'bottom' : 'top';
        ctx.fillText(pin.label, pin.idx > 65 ? px - 8 : px + 8, pin.above ? py - 7 : py + 8);
      }
    }

    // Hover crosshair
    if (pointer.active && pointer.x >= padL && pointer.x <= padL + plotW) {
      const idx = Math.round(clamp((pointer.x - padL) / plotW, 0, 1) * (totalSlots - 1));
      const hx = mapX(idx);
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, padT);
      ctx.lineTo(hx, padT + plotH);
      ctx.stroke();
      ctx.setLineDash([]);

      if (idx < total.length) {
        const date = dates[idx] ?? '';
        const tot = total[idx] ?? 0;
        const imp = impArr[idx] ?? 0;
        const exp = expArr[idx] ?? 0;
        const net = netArr[idx] ?? 0;
        const trend = trendArr[idx];
        const res = resArr[idx];

        const hy = mapY(tot);
        ctx.beginPath();
        ctx.arc(hx, hy, 5, 0, TWO_PI);
        ctx.fillStyle = palette.surface;
        ctx.fill();
        ctx.strokeStyle = palette.teal;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        if (statusEl) {
          statusEl.textContent = `${date}: ${tot.toFixed(1)}k TEUs (Import ${imp.toFixed(1)}k / Export ${exp.toFixed(1)}k${res !== null && res !== undefined ? ` · Residual ${res >= 0 ? '+' : ''}${res.toFixed(1)}k` : ''})`;
        }
        drawTooltip(
          ctx,
          {
            x: hx,
            y: hy,
            title: `${date} · Observed 4-Port TEUs`,
            lines: [
              `Total:   ${tot.toFixed(1)}k TEUs`,
              `Imp/Exp: ${imp.toFixed(1)}k / ${exp.toFixed(1)}k (net ${net >= 0 ? '+' : ''}${net.toFixed(1)}k)`,
              `Trend:   ${trend !== null && trend !== undefined ? `${trend.toFixed(1)}k` : 'edge window'}`,
              `Shock:   ${res !== null && res !== undefined ? `${res >= 0 ? '+' : ''}${res.toFixed(1)}k residual` : 'n/a'}`,
            ],
            accentColor: palette.teal,
          },
          w,
          h,
        );
      } else {
        const f = forecast[idx - total.length];
        if (f) {
          const hy = mapY(f.point);
          ctx.beginPath();
          ctx.arc(hx, hy, 5, 0, TWO_PI);
          ctx.fillStyle = palette.surface;
          ctx.fill();
          ctx.strokeStyle = palette.accent;
          ctx.lineWidth = 2.2;
          ctx.stroke();

          if (statusEl) {
            statusEl.textContent = `${f.date} (+${f.horizon} mo forecast): ${f.point.toFixed(1)}k containers · 80% range [${f.lo80.toFixed(0)}k, ${f.hi80.toFixed(0)}k]`;
          }
          drawTooltip(
            ctx,
            {
              x: hx,
              y: hy,
              title: `${f.date} · +${f.horizon} Mo Forecast`,
              lines: [
                `Point:     ${f.point.toFixed(1)}k containers`,
                `80% range: ${f.lo80.toFixed(1)}k – ${f.hi80.toFixed(1)}k`,
                `95% range: ${f.lo95.toFixed(1)}k – ${f.hi95.toFixed(1)}k`,
              ],
              accentColor: palette.accent,
            },
            w,
            h,
          );
        }
      }
    }
  };

  shockBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = btn.dataset.freightShock as 'all' | 'peak-2020' | 'strike-2023' | undefined;
      if (!s) return;
      shockMode = s;
      shockBtns.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      if (statusEl) {
        statusEl.textContent =
          s === 'peak-2020'
            ? 'Highlighted: Oct 2020 pandemic import surge peak (681.8k TEUs, +64.15k residual shock).'
            : s === 'strike-2023'
              ? 'Highlighted: Jul 2023 13-day BC port strike trough (419.4k TEUs, -74.03k residual shock).'
              : 'Hover any month to inspect total TEUs, imports vs exports, residual shock, and forecast intervals.';
      }
      draw();
    });
  });

  rawCanvas.addEventListener('pointermove', (ev) => {
    const pt = getCanvasPointer(rawCanvas, ev);
    pointer = { x: pt.x, y: pt.y, active: true };
    draw();
  });
  rawCanvas.addEventListener('pointerleave', () => {
    pointer.active = false;
    draw();
  });

  new ResizeObserver(() => draw()).observe(rawCanvas);
  canvasRegistry.push({ draw });
  draw();
}

// ============================================================================
// CANVAS 5: Betting Against Beta (Empirical vs CAPM SML + FF3 Quintile Alphas)
// ============================================================================

function initBabCanvas(bab: AtlasPayload['bab']): void {
  const rawCanvas = document.getElementById('atlas-canvas-bab');
  if (!(rawCanvas instanceof HTMLCanvasElement)) return;
  const ctx = rawCanvas.getContext('2d');
  if (!ctx) return;

  const { mktRfMean, oos, portfolios } = bab;
  const viewBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-bab-view]'));
  const statusEl = document.querySelector<HTMLElement>('[data-bab-status]');

  let view: 'sml' | 'alphas' = 'sml';
  let pointer = { x: 0, y: 0, active: false };

  const quintiles = portfolios.filter((p) => !p.isBab);
  const meanB = quintiles.reduce((a, p) => a + p.capm.beta, 0) / quintiles.length;
  const meanR = quintiles.reduce((a, p) => a + p.excess.meanExact, 0) / quintiles.length;
  const empSlope =
    quintiles.reduce((a, p) => a + (p.capm.beta - meanB) * (p.excess.meanExact - meanR), 0) /
    quintiles.reduce((a, p) => a + (p.capm.beta - meanB) ** 2, 0);
  const empIntercept = meanR - empSlope * meanB;

  const drawOosInset = (x: number, y: number, boxW: number, boxH: number): void => {
    drawRoundedRect(ctx, x, y, boxW, boxH, 6);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = palette.ruleStrong;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `600 10px ${FONT_MONO}`;
    ctx.fillStyle = palette.accentText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('2024–2026 LIVE TRACKER (34 MO)', x + 12, y + 10);

    const rows = [
      {
        label: 'Canada (pre-cost)',
        val: `+${oos.canAnn.toFixed(2)}%/yr`,
        sub: `Market-adj +${oos.canAlpha.toFixed(2)}%`,
        pct: 1,
        col: palette.teal,
      },
      {
        label: 'Global (pre-cost)',
        val: `+${oos.globalAnn.toFixed(2)}%/yr`,
        sub: `Risk-adj ratio ${oos.globalSharpe.toFixed(2)}`,
        pct: oos.globalAnn / 20,
        col: palette.slate,
      },
      {
        label: 'U.S. (pre-cost)',
        val: `+${oos.usaAnn.toFixed(2)}%/yr`,
        sub: `Market-adj +${oos.usaAlpha.toFixed(2)}%`,
        pct: oos.usaAnn / 20,
        col: palette.accent,
      },
    ];

    let ry = y + 32;
    const innerW = boxW - 24;
    for (const r of rows) {
      ctx.font = `600 10.5px ${FONT_SANS}`;
      ctx.fillStyle = palette.ink;
      ctx.textAlign = 'left';
      ctx.fillText(r.label, x + 12, ry);

      ctx.font = `600 10.5px ${FONT_MONO}`;
      ctx.fillStyle = r.col;
      ctx.textAlign = 'right';
      ctx.fillText(r.val, x + boxW - 12, ry);

      ctx.fillStyle = palette.well;
      ctx.fillRect(x + 12, ry + 17, innerW, 6);
      ctx.fillStyle = r.col;
      ctx.fillRect(x + 12, ry + 17, Math.max(8, innerW * r.pct), 6);

      ctx.font = `400 9px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'left';
      ctx.fillText(r.sub, x + 12, ry + 27);
      ry += 48;
    }
  };

  const drawSmlView = (w: number, h: number): void => {
    const compact = w < 620;
    const padL = compact ? 46 : 66;
    const padT = 36;
    const padB = 42;
    const oosW = compact ? 0 : Math.min(238, w * 0.27);
    const gap = compact ? 0 : 22;
    const padR = 20;
    const plotW = Math.max(120, w - padL - padR - oosW - gap);
    const plotH = Math.max(100, h - padT - padB);

    const bMin = -0.35;
    const bMax = 2.28;
    const rMin = 0.0;
    const rMax = 0.0165;
    const mapX = (b: number): number => padL + ((b - bMin) / (bMax - bMin)) * plotW;
    const mapY = (r: number): number => padT + plotH - ((r - rMin) / (rMax - rMin)) * plotH;

    ctx.font = `600 ${compact ? 10 : 11.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact
        ? 'Risk vs. Return · Real Slope vs Theory'
        : 'Risk vs. Return · Real Market Slope vs. Textbook Finance Theory',
      compact ? 12 : padL,
      10,
      w - 24,
    );

    // Grid
    for (const r of [0, 0.004, 0.008, 0.012, 0.016]) {
      const gy = mapY(r);
      ctx.strokeStyle = palette.rule;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + plotW, gy);
      ctx.stroke();
      ctx.font = `500 9.5px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${(r * 100).toFixed(1)}%`, padL - 8, gy);
    }

    for (const b of [0, 0.5, 1.0, 1.5, 2.0]) {
      const gx = mapX(b);
      ctx.strokeStyle = b === 0 ? palette.ruleStrong : palette.rule;
      ctx.lineWidth = b === 0 ? 1.1 : 0.8;
      ctx.beginPath();
      ctx.moveTo(gx, padT);
      ctx.lineTo(gx, padT + plotH);
      ctx.stroke();
      ctx.font = `500 9.5px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(`β=${b.toFixed(1)}`, gx, padT + plotH + 8);
    }

    // Theoretical CAPM SML
    const mktMean = mktRfMean;
    ctx.beginPath();
    ctx.moveTo(mapX(0), mapY(0));
    ctx.lineTo(mapX(2.2), mapY(2.2 * mktMean));
    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Flattened Empirical SML
    ctx.beginPath();
    ctx.moveTo(mapX(0), mapY(empIntercept));
    ctx.lineTo(mapX(2.2), mapY(empIntercept + 2.2 * empSlope));
    ctx.strokeStyle = palette.teal;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Non-overlapping line legend tucked cleanly in top-left of plot (zero collision with P5!)
    ctx.font = `600 9.5px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const legX = padL + 10;
    const legY1 = padT + 14;
    const legY2 = padT + 30;

    ctx.strokeStyle = palette.teal;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(legX, legY1);
    ctx.lineTo(legX + 18, legY1);
    ctx.stroke();
    ctx.fillStyle = palette.teal;
    ctx.fillText('Empirical SML (flat)', legX + 24, legY1);

    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(legX, legY2);
    ctx.lineTo(legX + 18, legY2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = palette.muted;
    ctx.fillText('CAPM SML prediction', legX + 24, legY2);

    // Portfolios: compute hover hit first, then render
    let hoveredIdx: number | null = null;
    let hoveredPos: { x: number; y: number } | null = null;
    let bestD = 34;

    portfolios.forEach((p, idx) => {
      const px = mapX(p.capm.beta);
      const py = mapY(p.excess.meanExact);
      if (pointer.active) {
        const d = Math.hypot(pointer.x - px, pointer.y - py);
        if (d < bestD) {
          bestD = d;
          hoveredIdx = idx;
          hoveredPos = { x: px, y: py };
        }
      }
    });

    portfolios.forEach((p, idx) => {
      const px = mapX(p.capm.beta);
      const py = mapY(p.excess.meanExact);
      const isHov = hoveredIdx === idx;
      const rad = p.isBab ? 8.5 : 6.8;

      // Vertical alpha gap segment for P1..P5
      if (!p.isBab) {
        const capmY = mapY(p.capm.beta * mktMean);
        ctx.strokeStyle = withAlpha(p.capm.alpha >= 0 ? palette.teal : palette.accent, 0.45);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, capmY);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(px, py, isHov ? rad + 2 : rad, 0, TWO_PI);
      ctx.fillStyle = p.isBab ? palette.accent : palette.surface;
      ctx.fill();
      ctx.strokeStyle = p.isBab ? palette.ink : palette.teal;
      ctx.lineWidth = isHov ? 2.6 : 2.1;
      ctx.stroke();

      // Place P4 cleanly to the left of its dot in the open gap between Empirical and CAPM SML lines
      const isP4 = p.shortLabel === 'P4';
      ctx.font = `600 10px ${FONT_MONO}`;
      if (isP4) {
        const lx = px - rad - 7;
        const ly = py + 2;
        const tw = ctx.measureText(p.shortLabel).width;
        ctx.fillStyle = withAlpha(palette.well, 0.9);
        ctx.fillRect(lx - tw - 3, ly - 7, tw + 6, 14);
        ctx.fillStyle = palette.ink;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.shortLabel, lx, ly);
      } else {
        ctx.fillStyle = p.isBab ? palette.accentText : palette.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(p.shortLabel, px, py - rad - 5);
      }
    });

    if (!compact && oosW > 140) {
      drawOosInset(padL + plotW + gap, padT + 14, oosW, 186);
    }

    if (hoveredIdx !== null && hoveredPos !== null) {
      const p = portfolios[hoveredIdx];
      const pos = hoveredPos as { x: number; y: number };
      if (p) {
        if (statusEl) {
          statusEl.textContent = `${p.label}: Market risk (beta) ${p.capm.beta.toFixed(2)} · Mean ${(p.excess.meanExact * 100).toFixed(2)}%/mo · Excess return ${(p.ff3.alpha * 100).toFixed(3)}%/mo (t=${p.ff3.alphaT.toFixed(2)})`;
        }
        drawTooltip(
          ctx,
          {
            x: pos.x,
            y: pos.y,
            title: p.label,
            lines: [
              `Excess mean: ${(p.excess.meanExact * 100).toFixed(3)}% / mo`,
              `CAPM beta:   ${p.capm.beta.toFixed(3)} (R² ${p.capm.r2Pct.toFixed(1)}%)`,
              `FF3 alpha:   ${p.ff3.alpha >= 0 ? '+' : ''}${(p.ff3.alpha * 100).toFixed(3)}% (t=${p.ff3.alphaT.toFixed(2)})`,
              `Sharpe (mo): ${p.excess.sharpeMonthly.toFixed(3)}`,
            ],
            accentColor: p.isBab ? palette.accent : palette.teal,
          },
          w,
          h,
        );
      }
    }
  };

  const drawAlphasView = (w: number, h: number): void => {
    const compact = w < 620;
    const padL = compact ? 48 : 76;
    const padT = 38;
    const padB = 42;
    const oosW = compact ? 0 : Math.min(238, w * 0.27);
    const gap = compact ? 0 : 22;
    const padR = 20;
    const plotW = Math.max(120, w - padL - padR - oosW - gap);
    const plotH = Math.max(100, h - padT - padB);

    const minA = -0.32;
    const maxA = 0.72;
    const mapY = (pct: number): number => padT + plotH - ((pct - minA) / (maxA - minA)) * plotH;
    const zeroY = mapY(0);

    ctx.font = `600 ${compact ? 10 : 11.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact
        ? 'Monthly Excess Return · Low-Risk to High-Risk'
        : 'Monthly Risk-Adjusted Excess Return (%/mo) · Low-Risk (P1) to High-Risk (P5)',
      compact ? 12 : padL,
      10,
      w - 24,
    );

    for (const v of [-0.2, 0, 0.2, 0.4, 0.6]) {
      const gy = mapY(v);
      ctx.strokeStyle = v === 0 ? palette.ruleStrong : palette.rule;
      ctx.lineWidth = v === 0 ? 1.3 : 0.8;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + plotW, gy);
      ctx.stroke();

      ctx.font = `500 9.5px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${v >= 0 ? '+' : ''}${v.toFixed(1)}%`, padL - 9, gy);
    }

    const stepW = plotW / portfolios.length;
    const barW = Math.min(58, stepW * 0.56);
    let hovIdx: number | null = null;

    portfolios.forEach((p, idx) => {
      const pct = p.ff3.alpha * 100;
      const cx = padL + (idx + 0.5) * stepW;
      const bx = cx - barW / 2;
      const by = pct >= 0 ? mapY(pct) : zeroY;
      const bh = Math.abs(mapY(pct) - zeroY);

      if (
        pointer.active &&
        pointer.x >= bx - 6 &&
        pointer.x <= bx + barW + 6 &&
        pointer.y >= padT &&
        pointer.y <= padT + plotH
      ) {
        hovIdx = idx;
      }

      const col = p.isBab ? palette.accent : pct >= 0 ? palette.teal : palette.ochre;
      ctx.fillStyle = hovIdx === idx ? col : withAlpha(col, 0.82);
      drawRoundedRect(ctx, bx, by, barW, Math.max(3, bh), 3);
      ctx.fill();

      if (hovIdx === idx) {
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Value label
      ctx.font = `600 10px ${FONT_MONO}`;
      ctx.fillStyle = palette.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = pct >= 0 ? 'bottom' : 'top';
      ctx.fillText(`${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`, cx, pct >= 0 ? by - 5 : by + bh + 5);

      // X axis label
      ctx.font = `600 10.5px ${FONT_MONO}`;
      ctx.fillStyle = p.isBab ? palette.accentText : palette.ink2;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(p.shortLabel, cx, padT + plotH + 10);
    });

    if (!compact && oosW > 140) {
      drawOosInset(padL + plotW + gap, padT + 14, oosW, 186);
    }

    if (hovIdx !== null) {
      const p = portfolios[hovIdx];
      if (p) {
        const cx = padL + (hovIdx + 0.5) * stepW;
        const pct = p.ff3.alpha * 100;
        if (statusEl) {
          statusEl.textContent = `${p.label}: Excess return ${pct >= 0 ? '+' : ''}${pct.toFixed(3)}%/mo (t=${p.ff3.alphaT.toFixed(2)}) · Market beta ${p.ff3.betaMkt.toFixed(2)}`;
        }
        drawTooltip(
          ctx,
          {
            x: cx,
            y: mapY(pct),
            title: `${p.label} · FF3 Regression`,
            lines: [
              `Alpha:    ${pct >= 0 ? '+' : ''}${pct.toFixed(3)}%/mo (t=${p.ff3.alphaT.toFixed(2)})`,
              `β Market: ${p.ff3.betaMkt.toFixed(3)}`,
              `β SMB:    ${p.ff3.betaSmb.toFixed(3)}`,
              `β HML:    ${p.ff3.betaHml.toFixed(3)} · R² ${p.ff3.r2Pct.toFixed(1)}%`,
            ],
            accentColor: p.isBab ? palette.accent : palette.teal,
          },
          w,
          h,
        );
      }
    }
  };

  const draw = (): void => {
    const { width: w, height: h } = sizeCanvasToBox(rawCanvas, ctx);
    if (w === 0) return;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.well;
    ctx.fillRect(0, 0, w, h);

    if (view === 'sml') {
      drawSmlView(w, h);
    } else {
      drawAlphasView(w, h);
    }
  };

  viewBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.babView as 'sml' | 'alphas' | undefined;
      if (!next) return;
      view = next;
      viewBtns.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      draw();
    });
  });

  rawCanvas.addEventListener('pointermove', (ev) => {
    const pt = getCanvasPointer(rawCanvas, ev);
    pointer = { x: pt.x, y: pt.y, active: true };
    draw();
  });
  rawCanvas.addEventListener('pointerleave', () => {
    pointer.active = false;
    draw();
  });

  new ResizeObserver(() => draw()).observe(rawCanvas);
  canvasRegistry.push({ draw });
  draw();
}

// ============================================================================
// CANVAS 6: Kidney Paired Donation MILP (11x11 Surface + Marginal-Gain Curve)
// ============================================================================

function initKpdCanvas(kpd: NonNullable<AtlasPayload['kpd']>): void {
  const rawCanvas = document.getElementById('atlas-canvas-kpd');
  if (!(rawCanvas instanceof HTMLCanvasElement)) return;
  const ctx = rawCanvas.getContext('2d');
  if (!ctx) return;

  const { gridSizes, surfaceMeans, surfaceMin, surfaceMax, peakMean, peakTrial } = kpd;
  const sliceBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-kpd-slice]'));
  const statusEl = document.querySelector<HTMLElement>('[data-kpd-status]');

  let sliceAxis: 'donors' | 'patients' = 'donors';
  let selectedP: number = peakTrial.patientIdx; // P = 100
  let selectedD: number = peakTrial.donorIdx; // D = 95
  let pointer = { x: 0, y: 0, active: false };

  const draw = (): void => {
    const { width: w, height: h } = sizeCanvasToBox(rawCanvas, ctx);
    if (w === 0) return;

    const compact = w < 620;
    const padL = compact ? 42 : 58;
    const padT = 34;
    const padB = 42;
    const padR = 20;
    const rightW = compact ? 0 : Math.min(320, w * 0.36);
    const gap = compact ? 0 : 32;
    const gridW = Math.max(180, w - padL - padR - rightW - gap);
    const gridH = Math.max(160, h - padT - padB);
    const cellGap = 2.5;
    const cellW = (gridW - cellGap * 10) / 11;
    const cellH = (gridH - cellGap * 10) / 11;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.well;
    ctx.fillRect(0, 0, w, h);

    ctx.font = `600 ${compact ? 10 : 11}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact
        ? '11×11 MILP Surface (605 Runs)'
        : '11×11 MILP Match Surface (5-Trial Means · 605 Runs)',
      compact ? 12 : padL,
      10,
      w - 24,
    );

    if (!compact) {
      ctx.font = `500 8.5px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('Patients ↑', padL - 6, padT - 4);
    }

    // Hit test grid
    let hoveredCell: { pIdx: number; dIdx: number; cx: number; cy: number } | null = null;
    if (
      pointer.active &&
      pointer.x >= padL &&
      pointer.x <= padL + gridW &&
      pointer.y >= padT &&
      pointer.y <= padT + gridH
    ) {
      const dIdx = clamp(Math.floor((pointer.x - padL) / (cellW + cellGap)), 0, 10);
      const rowFromTop = clamp(Math.floor((pointer.y - padT) / (cellH + cellGap)), 0, 10);
      const pIdx = 10 - rowFromTop;
      selectedP = pIdx;
      selectedD = dIdx;
      hoveredCell = {
        pIdx,
        dIdx,
        cx: padL + dIdx * (cellW + cellGap) + cellW * 0.5,
        cy: padT + rowFromTop * (cellH + cellGap) + cellH * 0.5,
      };
    }

    // Draw 11x11 cells
    for (let pIdx = 0; pIdx < 11; pIdx += 1) {
      const rowFromTop = 10 - pIdx;
      const y = padT + rowFromTop * (cellH + cellGap);

      // Y-axis patient labels
      if (!compact || pIdx % 2 === 0) {
        ctx.font = `500 9.5px ${FONT_MONO}`;
        ctx.fillStyle = pIdx === selectedP ? palette.accentText : palette.muted;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(gridSizes[pIdx]), padL - 8, y + cellH * 0.5);
      }

      for (let dIdx = 0; dIdx < 11; dIdx += 1) {
        const x = padL + dIdx * (cellW + cellGap);
        const val = surfaceMeans[pIdx]?.[dIdx] ?? 0;
        const norm = (val - surfaceMin) / (surfaceMax - surfaceMin);
        const bucket = clamp(Math.floor(norm * 6), 0, 5);
        const isSel = pIdx === selectedP && dIdx === selectedD;
        const isOnSlice =
          (sliceAxis === 'donors' && pIdx === selectedP) ||
          (sliceAxis === 'patients' && dIdx === selectedD);
        const isPeakTrial = pIdx === peakTrial.patientIdx && dIdx === peakTrial.donorIdx;

        ctx.fillStyle = palette.kpdRamp[bucket] ?? palette.teal;
        ctx.globalAlpha = isSel || isOnSlice ? 1 : 0.84;
        ctx.fillRect(x, y, cellW, cellH);
        ctx.globalAlpha = 1;

        if (isSel) {
          ctx.strokeStyle = palette.accent;
          ctx.lineWidth = 2.2;
          ctx.strokeRect(x + 1, y + 1, cellW - 2, cellH - 2);
        } else if (isPeakTrial) {
          ctx.strokeStyle = palette.ink;
          ctx.lineWidth = 1.4;
          ctx.strokeRect(x + 0.7, y + 0.7, cellW - 1.4, cellH - 1.4);
        }

        if (cellW >= 26 && cellH >= 18) {
          const numSize = cellW >= 34 ? 9 : 7.8;
          ctx.font = `${isSel ? '600' : '500'} ${numSize}px ${FONT_MONO}`;
          ctx.fillStyle = palette.isDark
            ? bucket >= 4
              ? palette.bg
              : palette.ink
            : bucket >= 4
              ? palette.surface
              : palette.ink;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(val.toFixed(1), x + cellW * 0.5, y + cellH * 0.5);
        }
      }
    }

    // X-axis donor labels
    for (let dIdx = 0; dIdx < 11; dIdx += 1) {
      if (compact && dIdx % 2 !== 0) continue;
      const x = padL + dIdx * (cellW + cellGap) + cellW * 0.5;
      ctx.font = `500 9.5px ${FONT_MONO}`;
      ctx.fillStyle = dIdx === selectedD ? palette.accentText : palette.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(String(gridSizes[dIdx]), x, padT + gridH + 7);
    }

    ctx.font = `500 9.5px ${FONT_MONO}`;
    ctx.fillStyle = palette.muted;
    ctx.textAlign = 'center';
    ctx.fillText('Donors in registry pool', padL + gridW * 0.5, padT + gridH + 22);

    // Right panel: Live Cross-Section & Marginal Gain Curve
    if (!compact && rightW > 180) {
      const rx = padL + gridW + gap;
      const fixedCount = sliceAxis === 'donors' ? gridSizes[selectedP] : gridSizes[selectedD];
      const series = gridSizes.map((sz, i) => ({
        size: sz,
        val:
          sliceAxis === 'donors'
            ? (surfaceMeans[selectedP]?.[i] ?? 0)
            : (surfaceMeans[i]?.[selectedD] ?? 0),
      }));

      ctx.font = `600 10.5px ${FONT_MONO}`;
      ctx.fillStyle = palette.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(
        sliceAxis === 'donors'
          ? `Fixed Patients = ${fixedCount} · Varying Donors`
          : `Fixed Donors = ${fixedCount} · Varying Patients`,
        rx,
        10,
      );

      const topH = gridH * 0.52;
      const botTop = padT + topH + 34;
      const botH = gridH - topH - 34;

      const mapSX = (i: number): number => rx + 26 + (i / 10) * (rightW - 34);
      const mapSY = (v: number): number => padT + topH - ((v - 30) / 55) * topH;

      // Top curve: Total Matches
      for (const tick of [40, 60, 80]) {
        const ty = mapSY(tick);
        ctx.strokeStyle = palette.rule;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(rx + 24, ty);
        ctx.lineTo(rx + rightW - 4, ty);
        ctx.stroke();

        ctx.font = `500 9px ${FONT_MONO}`;
        ctx.fillStyle = palette.muted;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(tick), rx + 20, ty);
      }

      ctx.beginPath();
      series.forEach((pt, i) => {
        const x = mapSX(i);
        const y = mapSY(pt.val);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = palette.teal;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      const activeIdx = sliceAxis === 'donors' ? selectedD : selectedP;
      series.forEach((pt, i) => {
        const x = mapSX(i);
        const y = mapSY(pt.val);
        const isCur = i === activeIdx;
        ctx.beginPath();
        ctx.arc(x, y, isCur ? 5 : 3, 0, TWO_PI);
        ctx.fillStyle = isCur ? palette.accent : palette.surface;
        ctx.fill();
        ctx.strokeStyle = isCur ? palette.ink : palette.teal;
        ctx.lineWidth = isCur ? 2 : 1.5;
        ctx.stroke();
      });

      // Bottom chart: Marginal Gain per +5 participants (with 0 baseline & pool-size X ticks)
      ctx.font = `600 9.5px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('Marginal Gain (Δ matches per +5 pool)', rx + 24, botTop - 18);

      const zeroY = botTop + botH * 0.7;
      ctx.strokeStyle = palette.ruleStrong;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rx + 24, zeroY);
      ctx.lineTo(rx + rightW - 4, zeroY);
      ctx.stroke();

      ctx.font = `500 8.5px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('0', rx + 20, zeroY);

      const barW = ((rightW - 34) / 10) * 0.62;
      for (let i = 1; i < series.length; i += 1) {
        const delta = (series[i]?.val ?? 0) - (series[i - 1]?.val ?? 0);
        const cx = mapSX(i);
        const scaledH = clamp((delta / 10) * (botH * 0.62), -botH * 0.24, botH * 0.62);
        const by = delta >= 0 ? zeroY - scaledH : zeroY;
        ctx.fillStyle =
          i === activeIdx ? palette.accent : delta >= 0 ? palette.teal : palette.ochre;
        ctx.fillRect(cx - barW * 0.5, by, barW, Math.max(2, Math.abs(scaledH)));

        if (i === 1 || i === 4 || i === 7 || i === 10) {
          ctx.font = `500 8.5px ${FONT_MONO}`;
          ctx.fillStyle = i === activeIdx ? palette.accentText : palette.muted;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(String(gridSizes[i]), cx, padT + gridH + 7);
        }
      }
    }

    const dVal = gridSizes[selectedD] ?? 95;
    const pVal = gridSizes[selectedP] ?? 100;
    const meanVal = surfaceMeans[selectedP]?.[selectedD] ?? 78.8;
    const eff = (meanVal / Math.min(dVal, pVal)) * 100;
    const ratio = (dVal / pVal).toFixed(2);

    if (statusEl) {
      statusEl.textContent = `Pool ${dVal} donors × ${pVal} patients (ratio ${ratio}) · 5-trial mean: ${meanVal.toFixed(1)} matches (${eff.toFixed(1)}% of min pool)`;
    }

    if (hoveredCell) {
      const isPeakT =
        hoveredCell.pIdx === peakTrial.patientIdx && hoveredCell.dIdx === peakTrial.donorIdx;
      const isPeakM =
        hoveredCell.pIdx === peakMean.patientIdx && hoveredCell.dIdx === peakMean.donorIdx;
      const lines = [
        `Ratio D/P:   ${ratio}`,
        `5-trial avg: ${meanVal.toFixed(1)} matches`,
        `Efficiency:  ${eff.toFixed(1)}% of min(${dVal}, ${pVal})`,
      ];
      if (isPeakT) lines.push('Peak single trial: 87 matches');
      if (isPeakM) lines.push('Highest 5-trial cell mean');

      drawTooltip(
        ctx,
        {
          x: hoveredCell.cx,
          y: hoveredCell.cy,
          title: `${dVal} Donors × ${pVal} Patients`,
          lines,
          accentColor: isPeakT || isPeakM ? palette.accent : palette.teal,
        },
        w,
        h,
      );
    }
  };

  sliceBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.kpdSlice as 'donors' | 'patients' | undefined;
      if (!next) return;
      sliceAxis = next;
      sliceBtns.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      draw();
    });
  });

  rawCanvas.addEventListener('pointermove', (ev) => {
    const pt = getCanvasPointer(rawCanvas, ev);
    pointer = { x: pt.x, y: pt.y, active: true };
    draw();
  });
  rawCanvas.addEventListener('pointerleave', () => {
    pointer.active = false;
    draw();
  });

  new ResizeObserver(() => draw()).observe(rawCanvas);
  canvasRegistry.push({ draw });
  draw();
}

// ============================================================================
// CANVAS 7: CKAN MCP Server & Agentic Systems (Animated Tool Chain + Bars)
// ============================================================================

function initCkanCanvas(ckan: AtlasPayload['ckan']): void {
  const rawCanvas = document.getElementById('atlas-canvas-ckan');
  if (!(rawCanvas instanceof HTMLCanvasElement)) return;
  const ctx = rawCanvas.getContext('2d');
  if (!ctx) return;

  const scenBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-ckan-scenario]'));
  const playBtn = document.querySelector<HTMLButtonElement>('[data-ckan-play]');
  const statusEl = document.querySelector<HTMLElement>('[data-ckan-status]');
  const summaryEl = document.querySelector<HTMLElement>('[data-ckan-summary]');

  let scenarioId: CkanScenarioId = 'rentsafe';
  let paused = isReducedMotionActive();
  let userPaused = false;
  let phase = 0;
  let pointer = { x: 0, y: 0, active: false };

  const syncPlayBtn = (): void => {
    if (!playBtn) return;
    playBtn.dataset.state = paused ? 'paused' : 'running';
    playBtn.setAttribute('aria-pressed', String(paused));
    playBtn.setAttribute('aria-label', paused ? 'Play MCP packet flow' : 'Pause MCP packet flow');
    playBtn.textContent = paused ? 'Play' : 'Pause';
  };

  const draw = (): void => {
    const { width: w, height: h } = sizeCanvasToBox(rawCanvas, ctx);
    if (w === 0) return;

    const sc = ckan[scenarioId];
    const compact = w < 600;
    const padX = compact ? 12 : 24;
    const padY = 12;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.well;
    ctx.fillRect(0, 0, w, h);

    let activeTip: TooltipSpec | null = null;

    // ---- TOP SECTION: Live Animated Read-Only MCP Tool Chain ----
    const topH = compact ? 124 : 158;
    ctx.font = `600 ${compact ? 9.5 : 11}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact
        ? `MCP Tool Chain · ${sc.id === 'rentsafe' ? 'RentSafeTO' : 'STR'} (${sc.totalRecords.toLocaleString('en-US')})`
        : `Read-Only MCP Tool Chain · ${sc.label} (${sc.totalRecords.toLocaleString('en-US')} rows · ${sc.schemaFieldCount} fields)`,
      padX,
      padY,
      w - padX * 2,
    );

    const stages = [
      {
        title: 'Discover',
        tool: 'package_search',
        stat: `${sc.searchHitCount} hits`,
        tip: [
          `Query: "${sc.searchQuery}"`,
          `Returns ${sc.searchHitCount} ranked catalog packages`,
          'Annotations: readOnlyHint=true',
        ],
      },
      {
        title: 'Inspect',
        tool: 'dataset_schema',
        stat: `${sc.schemaFieldCount} cols`,
        tip: [
          `Resource: ${sc.datastoreResourceName.slice(0, 32)}`,
          `Exposes ${sc.schemaFieldCount} exact column names & types`,
          'Prevents blind full-text q errors',
        ],
      },
      {
        title: 'Query',
        tool: 'datastore_search',
        stat:
          sc.id === 'rentsafe'
            ? `${sc.filterVsQ.filtersTotal} exact`
            : `${sc.totalRecords.toLocaleString('en-US')} rows`,
        tip: [
          'Structured filters JSON over DataStore',
          sc.id === 'rentsafe'
            ? `Exact filters: ${sc.filterVsQ.filtersTotal} rows vs q: 0 rows`
            : 'Targets snake_case ward_name & property_type',
        ],
      },
      {
        title: 'Ground',
        tool: 'search_docs',
        stat: `${sc.docChunkCount} BM25`,
        tip: [
          'PublicAddressResolver SSRF DNS guard',
          `${sc.docChunkCount} indexed bylaw & program chunks`,
          'Pure-Python BM25 (30k char page cap)',
        ],
      },
    ];

    const boxGap = compact ? 8 : 28;
    const nodeW = (w - padX * 2 - boxGap * 3) / 4;
    const nodeH = compact ? 62 : 82;
    const nodeY = padY + 24;

    // Edges + animated packets
    for (let i = 0; i < stages.length - 1; i += 1) {
      const x1 = padX + i * (nodeW + boxGap) + nodeW;
      const x2 = x1 + boxGap;
      const yMid = nodeY + nodeH * 0.5;

      ctx.strokeStyle = palette.ruleStrong;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, yMid);
      ctx.lineTo(x2, yMid);
      ctx.stroke();

      // Animated data packet
      const localP = (phase + i * 0.25) % 1;
      const px = x1 + localP * (x2 - x1);
      ctx.beginPath();
      ctx.arc(px, yMid, 4.2, 0, TWO_PI);
      ctx.fillStyle = palette.accent;
      ctx.fill();
      ctx.strokeStyle = palette.surface;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Draw stage boxes
    stages.forEach((st, i) => {
      const nx = padX + i * (nodeW + boxGap);
      const isHov =
        pointer.active &&
        pointer.x >= nx &&
        pointer.x <= nx + nodeW &&
        pointer.y >= nodeY &&
        pointer.y <= nodeY + nodeH;
      const isPulse = Math.floor(phase * 4) % 4 === i;

      drawRoundedRect(ctx, nx, nodeY, nodeW, nodeH, 7);
      ctx.fillStyle = isHov ? palette.accentSoft : palette.surface;
      ctx.fill();
      ctx.strokeStyle = isHov || isPulse ? palette.accent : palette.ruleStrong;
      ctx.lineWidth = isHov || isPulse ? 1.8 : 1.1;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `600 ${compact ? 10 : 12.5}px ${FONT_SANS}`;
      ctx.fillStyle = palette.ink;
      ctx.fillText(st.title, nx + (compact ? 7 : 10), nodeY + (compact ? 8 : 12), nodeW - 14);

      if (!compact) {
        ctx.font = `500 9.5px ${FONT_MONO}`;
        ctx.fillStyle = palette.muted;
        ctx.fillText(st.tool, nx + 10, nodeY + 32, nodeW - 18);
      }

      ctx.font = `600 ${compact ? 9 : 10.5}px ${FONT_MONO}`;
      ctx.fillStyle = palette.teal;
      ctx.fillText(st.stat, nx + (compact ? 7 : 10), nodeY + (compact ? 36 : 55), nodeW - 14);

      if (isHov) {
        if (statusEl) {
          statusEl.textContent = `${st.title} (${st.tool}): ${st.tip[0]}`;
        }
        activeTip = {
          x: nx + nodeW * 0.5,
          y: nodeY + nodeH,
          title: `${st.title} · ${st.tool}`,
          lines: st.tip,
          accentColor: palette.accent,
        };
      }
    });

    // Companion Agentic Platform strip right under tool chain
    const bannerY = nodeY + nodeH + 11;
    const bannerH = compact ? 22 : 26;
    drawRoundedRect(ctx, padX, bannerY, w - padX * 2, bannerH, 5);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `600 ${compact ? 8.5 : 10}px ${FONT_MONO}`;
    ctx.fillStyle = palette.accentText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      compact
        ? 'Agentic: 9,400+ → 860+ roles · 18 pkgs · 2,000+ evals'
        : 'Companion Agentic Job-Search Platform · 9,400+ postings → 860+ target roles · 18-pkg 4-layer DAG · 2,000+ offline eval runs',
      padX + 10,
      bannerY + bannerH * 0.5,
      w - padX * 2 - 20,
    );

    // ---- BOTTOM SECTION: Compaction + Structured filters vs q ----
    const botTop = Math.max(topH + 12, bannerY + bannerH + 12);
    const botH = Math.max(108, h - botTop - 10);
    const splitGap = compact ? 12 : 22;
    const panelW = compact ? w - padX * 2 : (w - padX * 2 - splitGap) * 0.5;

    // Left Card: Payload Compaction
    drawRoundedRect(ctx, padX, botTop, panelW, botH, 7);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1;
    ctx.stroke();

    const savePct = Math.round((1 - sc.compactPayloadChars / sc.rawPayloadChars) * 100);
    if (summaryEl) {
      summaryEl.textContent = `-${savePct}% smaller metadata · 8 read-only tools`;
    }
    ctx.font = `600 ${compact ? 10 : 11}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      `City Portal Metadata Trimmed (-${savePct}% smaller)`,
      padX + 14,
      botTop + 11,
      panelW - 28,
    );

    const barMaxW = panelW - 28;
    const compactW = Math.max(24, (sc.compactPayloadChars / sc.rawPayloadChars) * barMaxW);
    const barH = compact ? 18 : 26;
    const row1Y = botTop + (compact ? 38 : 48);
    const row2Y = row1Y + barH + (compact ? 22 : 34);

    // Raw bar
    ctx.font = `500 ${compact ? 9 : 9.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.muted;
    ctx.fillText(
      compact
        ? `Raw city export · ${sc.rawPayloadChars.toLocaleString('en-US')} chars (+${sc.rawPackageExtraFieldCount} fields)`
        : `Raw city portal export · ${sc.rawPayloadChars.toLocaleString('en-US')} chars (+${sc.rawPackageExtraFieldCount} unused fields)`,
      padX + 14,
      row1Y - 14,
      barMaxW,
    );
    ctx.fillStyle = withAlpha(palette.slate, palette.isDark ? 0.45 : 0.35);
    drawRoundedRect(ctx, padX + 14, row1Y, barMaxW, barH, 4);
    ctx.fill();

    // Compact bar
    ctx.fillStyle = palette.teal;
    ctx.fillText(
      `Cleaned read-only summary · ${sc.compactPayloadChars.toLocaleString('en-US')} chars`,
      padX + 14,
      row2Y - 14,
      barMaxW,
    );
    drawRoundedRect(ctx, padX + 14, row2Y, compactW, barH, 4);
    ctx.fill();

    if (compact) {
      ctx.font = `600 9px ${FONT_MONO}`;
      ctx.fillStyle = palette.accentText;
      ctx.fillText(
        sc.id === 'rentsafe'
          ? 'Exact filters: 52 rows · keyword: 0'
          : 'Exact filters avoid 0-row keyword misses',
        padX + 14,
        row2Y + barH + 10,
        barMaxW,
      );
    } else {
      const savedChars = sc.rawPayloadChars - sc.compactPayloadChars;
      const metaY = Math.min(botTop + botH - 22, row2Y + barH + 18);
      ctx.strokeStyle = palette.rule;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX + 14, metaY - 9);
      ctx.lineTo(padX + panelW - 14, metaY - 9);
      ctx.stroke();

      ctx.font = `500 9.5px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(
        `Trimmed ${savedChars.toLocaleString('en-US')} chars · ${sc.rawPackageExtraFieldCount} unused fields removed · Read-only lock`,
        padX + 14,
        metaY,
        barMaxW,
      );
    }

    if (
      pointer.active &&
      pointer.x >= padX &&
      pointer.x <= padX + panelW &&
      pointer.y >= botTop &&
      pointer.y <= botTop + botH
    ) {
      activeTip = {
        x: pointer.x,
        y: pointer.y,
        title: `Payload Compaction · ${sc.label}`,
        lines: [
          `Raw CKAN JSON:  ${sc.rawPayloadChars.toLocaleString('en-US')} chars`,
          `MCP Compact:    ${sc.compactPayloadChars.toLocaleString('en-US')} chars`,
          `Context saved:  ${savePct}% fewer tokens`,
          `Strips ${sc.rawPackageExtraFieldCount} extraneous CKAN metadata keys`,
        ],
        accentColor: palette.teal,
      };
    }

    // Right Card: Structured filters vs full-text q (desktop & wide tablet)
    if (!compact) {
      const rx = padX + panelW + splitGap;
      drawRoundedRect(ctx, rx, botTop, panelW, botH, 7);
      ctx.fillStyle = palette.surface;
      ctx.fill();
      ctx.strokeStyle = palette.rule;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = `600 11px ${FONT_MONO}`;
      ctx.fillStyle = palette.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('Exact Column Filter vs. Plain Text Search', rx + 14, botTop + 11);

      const qBars =
        sc.id === 'rentsafe'
          ? [
              {
                label: 'filters={"PROPERTY TYPE":"PRIVATE","WARDNAME":"Spadina-Fort York"}',
                val: sc.filterVsQ.filtersTotal,
                max: 120,
                note: '52 exact',
                col: palette.teal,
              },
              {
                label: 'q="Spadina-Fort York" (ward only)',
                val: sc.filterVsQ.wardOnlyTotal ?? 118,
                max: 120,
                note: '118 noisy',
                col: palette.ochre,
              },
              {
                label: 'q="PRIVATE Spadina-Fort York" (multi-col)',
                val: sc.filterVsQ.fullTextTotal,
                max: 120,
                note: '0 false-zero',
                col: palette.accent,
              },
            ]
          : [
              {
                label: 'filters={"ward_name":"University-Rosedale","property_type":"Apartment"}',
                val: sc.filterVsQ.filtersTotal,
                max: sc.totalRecords,
                note: 'Schema-verified',
                col: palette.teal,
              },
              {
                label: 'q="Apartment University-Rosedale" (multi-col)',
                val: sc.filterVsQ.fullTextTotal,
                max: sc.totalRecords,
                note: '0 false-zero',
                col: palette.accent,
              },
            ];

      const qInnerW = panelW - 28;
      const rightLabelReserve = 114;
      const barTrackW = Math.max(80, qInnerW - rightLabelReserve);
      const qStep = (botH - 46) / qBars.length;

      qBars.forEach((qb, idx) => {
        const qy = botTop + 40 + idx * qStep;
        ctx.font = `500 9.2px ${FONT_MONO}`;
        ctx.fillStyle = palette.muted;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const trunc = qb.label.length > 48 ? `${qb.label.slice(0, 47)}…` : qb.label;
        ctx.fillText(trunc, rx + 14, qy, qInnerW);

        const trackY = qy + 15;
        const bw = qb.val === 0 ? 6 : Math.max(14, (qb.val / qb.max) * barTrackW);
        ctx.fillStyle = palette.well;
        drawRoundedRect(ctx, rx + 14, trackY, barTrackW, 16, 3);
        ctx.fill();

        ctx.fillStyle = qb.col;
        drawRoundedRect(ctx, rx + 14, trackY, bw, 16, 3);
        ctx.fill();

        ctx.font = `600 9.5px ${FONT_MONO}`;
        ctx.fillStyle = qb.col;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(qb.note, rx + panelW - 14, trackY + 8);
      });

      if (
        pointer.active &&
        pointer.x >= rx &&
        pointer.x <= rx + panelW &&
        pointer.y >= botTop &&
        pointer.y <= botTop + botH
      ) {
        activeTip = {
          x: pointer.x,
          y: pointer.y,
          title: 'Why Plain Text Search Misses Multi-Column Queries',
          lines:
            sc.id === 'rentsafe'
              ? [
                  'q="PRIVATE Spadina-Fort York" -> 0 rows',
                  'q="Spadina-Fort York" -> 118 mixed rows',
                  'Exact filters JSON -> 52 verified rows',
                  'Schema inspection prevents silent zeros',
                ]
              : [
                  'q="Apartment University-Rosedale" -> 0 rows',
                  'Schema reveals snake_case column names',
                  'Structured filters avoid false-zero q hits',
                ],
          accentColor: palette.accent,
        };
      }
    }

    if (activeTip) {
      drawTooltip(ctx, activeTip, w, h);
    }
  };

  const loop = createCanvasLoopLifecycle({
    canvas: rawCanvas,
    initialVisible: false,
    threshold: 0.08,
    isPaused: () => paused,
    onReducedMotionChange: (reduced) => {
      if (reduced) {
        paused = true;
        syncPlayBtn();
        draw();
      } else if (!userPaused && paused) {
        paused = false;
        syncPlayBtn();
        draw();
      }
    },
    onFrame: (dt) => {
      phase = (phase + dt * 0.42) % 1;
      draw();
    },
    onDraw: draw,
  });

  scenBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.ckanScenario as CkanScenarioId | undefined;
      if (!next) return;
      scenarioId = next;
      scenBtns.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      draw();
    });
  });

  if (playBtn) {
    playBtn.addEventListener('click', () => {
      paused = !paused;
      userPaused = paused;
      if (!paused) enableExplicitMotion();
      syncPlayBtn();
      draw();
      loop.sync();
    });
  }

  rawCanvas.addEventListener('pointermove', (ev) => {
    const pt = getCanvasPointer(rawCanvas, ev);
    pointer = { x: pt.x, y: pt.y, active: true };
    draw();
  });
  rawCanvas.addEventListener('pointerleave', () => {
    pointer.active = false;
    draw();
  });

  canvasRegistry.push({ draw });
  syncPlayBtn();
  draw();
  loop.sync();
}

// ============================================================================
// CANVAS 8 (Option B Plate 04): Canadian Retail Turnover & Store Profit BI
// ============================================================================

function initRetailCanvas(retail: NonNullable<AtlasPayload['retail']>): void {
  const rawCanvas = document.getElementById('atlas-canvas-retail');
  if (!(rawCanvas instanceof HTMLCanvasElement)) return;
  const ctx = rawCanvas.getContext('2d');
  if (!ctx) return;

  const { counts, turnoverEbitdaPearsonR, monthlyTurnover, cohorts } = retail;
  const viewBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-retail-view]'));
  const statusEl = document.querySelector<HTMLElement>('[data-retail-status]');

  let view: 'trend' | 'cohorts' = 'trend';
  let pointer = { x: 0, y: 0, active: false };

  const meanTurnover =
    monthlyTurnover.reduce((acc, row) => acc + row.meanVoluntaryTurnover, 0) /
    Math.max(1, monthlyTurnover.length);

  const drawTrendView = (w: number, h: number): void => {
    const compact = w < 620;
    const padL = compact ? 44 : 62;
    const padR = compact ? 18 : 28;
    const padT = 40;
    const padB = 42;
    const plotW = Math.max(120, w - padL - padR);
    const plotH = Math.max(100, h - padT - padB);

    const minY = 0;
    const maxY = 8.5;
    const mapX = (idx: number): number =>
      padL + (idx / Math.max(1, monthlyTurnover.length - 1)) * plotW;
    const mapY = (val: number): number => padT + plotH - ((val - minY) / (maxY - minY)) * plotH;

    // Header
    ctx.font = `600 ${compact ? 10 : 11.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact
        ? 'Monthly Voluntary Turnover (%) · 591 Stores'
        : 'Monthly Voluntary Turnover Rate (%) · 591 Canadian Stores (Aug Peaks Highlighted)',
      compact ? 12 : padL,
      10,
      w - 24,
    );

    // Zero-baseline horizontal grid
    for (const v of [0, 2, 4, 6, 8]) {
      const gy = mapY(v);
      ctx.strokeStyle = v === 0 ? palette.ruleStrong : palette.rule;
      ctx.lineWidth = v === 0 ? 1.2 : 0.8;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + plotW, gy);
      ctx.stroke();

      ctx.font = `500 9.5px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${v}%`, padL - 8, gy);
    }

    // 22-month average dashed line
    const avgY = mapY(meanTurnover);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = palette.slate;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(padL, avgY);
    ctx.lineTo(padL + plotW, avgY);
    ctx.stroke();
    ctx.restore();

    ctx.font = `500 9px ${FONT_MONO}`;
    ctx.fillStyle = palette.muted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`22-mo avg ${meanTurnover.toFixed(2)}%`, padL + plotW, avgY - 4);

    // Area fill under curve
    ctx.beginPath();
    monthlyTurnover.forEach((pt, idx) => {
      const x = mapX(idx);
      const y = mapY(pt.meanVoluntaryTurnover);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.lineTo(mapX(monthlyTurnover.length - 1), mapY(0));
    ctx.lineTo(mapX(0), mapY(0));
    ctx.closePath();
    ctx.fillStyle = withAlpha(palette.teal, palette.isDark ? 0.18 : 0.12);
    ctx.fill();

    // Line stroke
    ctx.beginPath();
    monthlyTurnover.forEach((pt, idx) => {
      const x = mapX(idx);
      const y = mapY(pt.meanVoluntaryTurnover);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = palette.teal;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Points + August seasonal peak callouts
    let hoveredIdx: number | null = null;
    if (
      pointer.active &&
      pointer.x >= padL - 10 &&
      pointer.x <= padL + plotW + 10 &&
      pointer.y >= padT - 10 &&
      pointer.y <= padT + plotH + 10
    ) {
      let bestDist = Number.POSITIVE_INFINITY;
      monthlyTurnover.forEach((_, idx) => {
        const d = Math.abs(pointer.x - mapX(idx));
        if (d < bestDist) {
          bestDist = d;
          hoveredIdx = idx;
        }
      });
    }

    monthlyTurnover.forEach((pt, idx) => {
      const x = mapX(idx);
      const y = mapY(pt.meanVoluntaryTurnover);
      const isAug = pt.month === 8;
      const isHov = hoveredIdx === idx;

      ctx.beginPath();
      ctx.arc(x, y, isHov ? 6 : isAug ? 4.8 : 3, 0, TWO_PI);
      ctx.fillStyle = isAug ? palette.accent : palette.teal;
      ctx.fill();
      if (isAug || isHov) {
        ctx.strokeStyle = palette.surface;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      if (isAug && !compact) {
        ctx.font = `600 9.5px ${FONT_MONO}`;
        ctx.fillStyle = palette.accentText;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`Aug ${pt.year}: ${pt.meanVoluntaryTurnover.toFixed(2)}%`, x, y - 8);
      }

      // X-axis ticks every 3 months (or 6 on compact)
      const step = compact ? 5 : 3;
      if (idx % step === 0 || idx === monthlyTurnover.length - 1) {
        ctx.font = `500 9px ${FONT_MONO}`;
        ctx.fillStyle = palette.muted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(pt.label, x, padT + plotH + 9);
      }
    });

    // Near-zero profit correlation insight pill (bottom-left inside plot above zero)
    if (!compact) {
      const badgeW = 248;
      const badgeH = 38;
      const bx = padL + 12;
      const by = padT + plotH - badgeH - 12;
      drawRoundedRect(ctx, bx, by, badgeW, badgeH, 6);
      ctx.fillStyle = palette.surface;
      ctx.fill();
      ctx.strokeStyle = palette.ruleStrong;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = `600 9.5px ${FONT_MONO}`;
      ctx.fillStyle = palette.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(
        `Turnover vs. Store Profit: r = ${turnoverEbitdaPearsonR.toFixed(4)}`,
        bx + 10,
        by + 7,
      );
      ctx.font = `400 8.8px ${FONT_SANS}`;
      ctx.fillStyle = palette.muted;
      ctx.fillText('Near-zero profit link · target Aug retention', bx + 10, by + 21);
    }

    if (hoveredIdx !== null) {
      const pt = monthlyTurnover[hoveredIdx];
      if (pt) {
        const hx = mapX(hoveredIdx);
        const hy = mapY(pt.meanVoluntaryTurnover);
        const delta = pt.meanVoluntaryTurnover - meanTurnover;
        if (statusEl) {
          statusEl.textContent = `${pt.label}: ${pt.meanVoluntaryTurnover.toFixed(2)}% voluntary turnover (${delta >= 0 ? '+' : ''}${delta.toFixed(2)} pts vs 22-mo avg) across ${counts.uniqueStores} stores.`;
        }
        drawTooltip(
          ctx,
          {
            x: hx,
            y: hy,
            title: `${pt.label}${pt.month === 8 ? ' · August Peak' : ''}`,
            lines: [
              `Voluntary turnover: ${pt.meanVoluntaryTurnover.toFixed(2)}%`,
              `Vs. 22-mo average:  ${delta >= 0 ? '+' : ''}${delta.toFixed(2)} pts`,
              `Profit correlation: r = ${turnoverEbitdaPearsonR.toFixed(4)}`,
            ],
            accentColor: pt.month === 8 ? palette.accent : palette.teal,
          },
          w,
          h,
        );
      }
    }
  };

  const drawCohortsView = (w: number, h: number): void => {
    const compact = w < 620;
    const padL = compact ? 102 : 148;
    const padR = compact ? 22 : 84;
    const padT = 44;
    const padB = 34;
    const plotW = Math.max(100, w - padL - padR);
    const plotH = Math.max(100, h - padT - padB);
    const maxCount = 2000;

    ctx.font = `600 ${compact ? 10 : 11.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact
        ? 'Employee Cohorts (8,798 records)'
        : 'Employee Rating & Turnover Cohorts (8,798 Records · 591 Stores)',
      compact ? 12 : 20,
      10,
      w - 24,
    );

    const paletteByCohort = [palette.slate, palette.ochre, palette.accent, palette.teal];
    const rowStep = plotH / cohorts.length;
    const barH = Math.min(34, rowStep * 0.56);
    let hovIdx: number | null = null;

    // Vertical gridlines
    for (const v of [0, 500, 1000, 1500, 2000]) {
      const gx = padL + (v / maxCount) * plotW;
      ctx.strokeStyle = v === 0 ? palette.ruleStrong : palette.rule;
      ctx.lineWidth = v === 0 ? 1.2 : 0.8;
      ctx.beginPath();
      ctx.moveTo(gx, padT);
      ctx.lineTo(gx, padT + plotH);
      ctx.stroke();

      ctx.font = `500 9px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(v.toLocaleString('en-US'), gx, padT + plotH + 8);
    }

    cohorts.forEach((c, idx) => {
      const cy = padT + (idx + 0.5) * rowStep;
      const by = cy - barH / 2;
      const bw = Math.max(10, (c.count / maxCount) * plotW);
      const col = paletteByCohort[idx] ?? palette.teal;

      if (
        pointer.active &&
        pointer.x >= padL - 90 &&
        pointer.x <= padL + plotW + 60 &&
        pointer.y >= by - 6 &&
        pointer.y <= by + barH + 6
      ) {
        hovIdx = idx;
      }

      ctx.font = `600 ${compact ? 10 : 11}px ${FONT_SANS}`;
      ctx.fillStyle = hovIdx === idx ? palette.ink : palette.ink2;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const displayLabel = c.id === 'best' ? 'Top-Rated Exits' : c.label;
      ctx.fillText(displayLabel, padL - 12, cy);

      ctx.fillStyle = hovIdx === idx ? col : withAlpha(col, 0.84);
      drawRoundedRect(ctx, padL, by, bw, barH, 4);
      ctx.fill();

      ctx.font = `600 10px ${FONT_MONO}`;
      ctx.fillStyle = palette.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${c.count.toLocaleString('en-US')}`, padL + bw + 8, cy);
    });

    if (hovIdx !== null) {
      const c = cohorts[hovIdx];
      if (c) {
        const cy = padT + (hovIdx + 0.5) * rowStep;
        if (statusEl) {
          statusEl.textContent = `${c.label} (${c.count.toLocaleString('en-US')} employees): ${c.detail}`;
        }
        drawTooltip(
          ctx,
          {
            x: padL + (c.count / maxCount) * plotW,
            y: cy,
            title: `${c.label} Cohort`,
            lines: [`Count: ${c.count.toLocaleString('en-US')} associates`, c.detail],
            accentColor: paletteByCohort[hovIdx] ?? palette.teal,
          },
          w,
          h,
        );
      }
    }
  };

  const draw = (): void => {
    const { width: w, height: h } = sizeCanvasToBox(rawCanvas, ctx);
    if (w < 40 || h < 40) return;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.well;
    ctx.fillRect(0, 0, w, h);
    if (view === 'trend') {
      drawTrendView(w, h);
    } else {
      drawCohortsView(w, h);
    }
  };

  viewBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.retailView as 'trend' | 'cohorts' | undefined;
      if (!next) return;
      view = next;
      viewBtns.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      if (statusEl) {
        statusEl.textContent =
          next === 'trend'
            ? 'Hover any month to inspect voluntary turnover spikes (Aug 7.47%) vs. store profit (r = 0.0158).'
            : 'Hover any cohort bar to inspect employee rating and early-departure patterns (241 top-rated exits vs. 155 retained).';
      }
      draw();
    });
  });

  rawCanvas.addEventListener('pointermove', (ev) => {
    const pt = getCanvasPointer(rawCanvas, ev);
    pointer = { x: pt.x, y: pt.y, active: true };
    draw();
  });
  rawCanvas.addEventListener('pointerleave', () => {
    pointer.active = false;
    draw();
  });

  new ResizeObserver(() => draw()).observe(rawCanvas);
  canvasRegistry.push({ draw });
  draw();
}

// ============================================================================
// BOOTSTRAP
// ============================================================================

function initHomeAtlas(): void {
  initThemeRepaintObserver();
  initCarousel();

  const dataEl = document.getElementById('atlas-data');
  let data: AtlasPayload | null = null;
  if (dataEl?.textContent) {
    try {
      data = JSON.parse(dataEl.textContent) as AtlasPayload;
    } catch {
      data = null;
    }
  }
  if (!data) return;

  initRadialPulseCanvas(data.ttc, data.bikes.wards);
  initTtcCanvas(data.ttc);
  initBikesCanvas(data.bikes);
  initFreightCanvas(data.freight);
  initBabCanvas(data.bab);
  if (data.retail) initRetailCanvas(data.retail);
  if (data.kpd) initKpdCanvas(data.kpd);
  initCkanCanvas(data.ckan);
}

initHomeAtlas();
