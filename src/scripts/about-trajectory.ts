/**
 * Spatial Civic Atlas: Interactive Career Path Chronograph Canvas (/about/)
 * Pure semantic CSS token reads (zero raw hexes), zero inline style mutations,
 * 60fps calm geodesic comet + synced timeline chronograph needle, dual-theme repaint.
 */

interface TrajectoryStop {
  id: string;
  city: string;
  region: string;
  coords: string;
  period: string;
  startYear: number;
  endYear: number;
  org: string;
  shortOrg: string;
  role: string;
  headlineMetric: string;
  headlineLabel: string;
  summary: string;
  highlights: string[];
  /** Normalized arc coordinates in [0..1] canvas plot space */
  nx: number;
  ny: number;
  colorKey: 'slate' | 'ochre' | 'teal' | 'accent';
}

interface TrajectoryPalette {
  well: string;
  card: string;
  ink: string;
  ink2: string;
  muted: string;
  rule: string;
  ruleStrong: string;
  accent: string;
  accentText: string;
  accentSoft: string;
  teal: string;
  ochre: string;
  slate: string;
  tooltipShadow: string;
}

interface TooltipSpec {
  x: number;
  y: number;
  title: string;
  lines: string[];
  accentColor: string;
}

interface HitBar {
  x: number;
  y: number;
  w: number;
  h: number;
  idx: number;
}

type ContentVisibilityEvent = Event & { skipped?: boolean };

const FONT_MONO = "'JetBrains Mono Variable', ui-monospace, SFMono-Regular, monospace";
const FONT_SANS = "'Plus Jakarta Sans Variable', system-ui, -apple-system, sans-serif";
const FONT_SERIF = "'Newsreader Variable', Georgia, serif";

const PULSE_CYCLE_SEC = 12;
const BREATH_CYCLE_SEC = 3.6;
const MIN_TICK_GAP_PX = 42;
const MIN_YEAR = 2017;
const MAX_YEAR = 2027;

/** Normalized quadratic Bezier control points for arcs 0->1, 1->2, 2->3 */
const ARC_CONTROLS: ReadonlyArray<{ nx: number; ny: number }> = [
  { nx: 0.22, ny: 0.36 },
  { nx: 0.52, ny: 0.32 },
  { nx: 0.74, ny: 0.28 },
];

const prefersReducedMedia = window.matchMedia('(prefers-reduced-motion: reduce)');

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

function readTrajectoryPalette(): TrajectoryPalette {
  const root = document.documentElement;
  const styles = window.getComputedStyle(root);
  const isDark = root.dataset.theme === 'dark';
  const pick = (prop: string, fallback: string): string => {
    const val = styles.getPropertyValue(prop).trim();
    return val.length > 0 ? val : fallback;
  };

  return {
    well: pick('--bg-surface', isDark ? 'rgb(16, 17, 21)' : 'rgb(236, 234, 226)'),
    card: pick('--bg-card', isDark ? 'rgb(21, 22, 26)' : 'rgb(255, 255, 255)'),
    ink: pick('--ink-primary', isDark ? 'rgb(244, 243, 238)' : 'rgb(17, 17, 17)'),
    ink2: pick('--ink-secondary', isDark ? 'rgb(201, 200, 192)' : 'rgb(59, 58, 54)'),
    muted: pick('--ink-muted', isDark ? 'rgb(154, 152, 144)' : 'rgb(89, 87, 81)'),
    rule: pick('--border-hairline', isDark ? 'rgb(38, 40, 48)' : 'rgb(218, 215, 206)'),
    ruleStrong: pick('--border-strong', isDark ? 'rgb(62, 66, 80)' : 'rgb(184, 180, 168)'),
    accent: pick('--accent-fill', isDark ? 'rgb(240, 113, 72)' : 'rgb(200, 67, 27)'),
    accentText: pick('--accent-primary', isDark ? 'rgb(245, 138, 103)' : 'rgb(169, 52, 18)'),
    accentSoft: pick('--accent-soft', isDark ? 'rgb(43, 26, 21)' : 'rgb(247, 230, 223)'),
    teal: pick('--viz-series-2', isDark ? 'rgb(45, 212, 191)' : 'rgb(15, 118, 110)'),
    ochre: pick('--viz-series-3', isDark ? 'rgb(245, 158, 11)' : 'rgb(154, 85, 7)'),
    slate: pick('--viz-series-4', isDark ? 'rgb(148, 163, 184)' : 'rgb(51, 65, 85)'),
    tooltipShadow: pick(
      '--canvas-tooltip-shadow',
      isDark ? 'rgba(0, 0, 0, 0.55)' : 'rgba(17, 17, 17, 0.14)',
    ),
  };
}

function withAlpha(color: string, alpha: number): string {
  const trimmed = color.trim();
  const rgbMatch = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${alpha.toFixed(3)})`;
  }
  const clean = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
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

function drawTooltip(
  ctx: CanvasRenderingContext2D,
  tip: TooltipSpec,
  palette: TrajectoryPalette,
  canvasW: number,
  canvasH: number,
): void {
  ctx.save();
  const compact = canvasW < 460;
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

  const boxW = Math.min(canvasW - 18, maxW + padX * 2 + 10);
  const boxH = padY * 2 + lineH + tip.lines.length * lineH + 2;

  let bx = tip.x + 24;
  let by = tip.y + 12;
  if (bx + boxW > canvasW - 10) bx = tip.x - boxW - 24;
  if (bx < 10) bx = 10;
  if (by + boxH > canvasH - 10) by = tip.y - boxH - 14;
  if (by < 10) by = 10;

  ctx.shadowColor = palette.tooltipShadow;
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  drawRoundedRect(ctx, bx, by, boxW, boxH, 5);
  ctx.fillStyle = palette.card;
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

function evalQuadBezier(
  ax: number,
  ay: number,
  cx: number,
  cy: number,
  bx: number,
  by: number,
  t: number,
): { x: number; y: number } {
  const inv = 1 - t;
  return {
    x: inv * inv * ax + 2 * inv * t * cx + t * t * bx,
    y: inv * inv * ay + 2 * inv * t * cy + t * t * by,
  };
}

function initAboutTrajectory(): void {
  const dataEl = document.getElementById('about-trajectory-data');
  const canvas = document.getElementById('about-trajectory-canvas');
  if (!dataEl?.textContent || !(canvas instanceof HTMLCanvasElement)) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let stops: TrajectoryStop[] = [];
  try {
    stops = JSON.parse(dataEl.textContent) as TrajectoryStop[];
  } catch {
    return;
  }
  if (stops.length === 0) return;

  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-stop-btn]'));
  const playBtn = document.querySelector<HTMLButtonElement>('[data-trajectory-play]');
  const playLabelEl = document.querySelector<HTMLElement>('[data-trajectory-play-label]');
  const statusEl = document.querySelector<HTMLElement>('[data-trajectory-status]');
  const cityEl = document.querySelector<HTMLElement>('[data-stop-city]');
  const periodEl = document.querySelector<HTMLElement>('[data-stop-period]');
  const orgEl = document.querySelector<HTMLElement>('[data-stop-org]');
  const roleEl = document.querySelector<HTMLElement>('[data-stop-role]');
  const metricValEl = document.querySelector<HTMLElement>('[data-stop-metric-val]');
  const metricLblEl = document.querySelector<HTMLElement>('[data-stop-metric-lbl]');
  const summaryEl = document.querySelector<HTMLElement>('[data-stop-summary]');
  const listEl = document.querySelector<HTMLUListElement>('[data-stop-highlights]');
  const card = canvas.closest<HTMLElement>('.atlas-page-card');

  let activeIndex = stops.length - 1;
  let hoveredIndex: number | null = null;
  let pointer: { x: number; y: number } | null = null;
  let palette = readTrajectoryPalette();
  let hitNodes: Array<{ x: number; y: number; r: number; idx: number }> = [];
  let hitBars: HitBar[] = [];

  let userPaused = isReducedMotionActive();
  let pulseT = 0.72;
  let elapsedSec = 0;

  let visible = true;
  let canvasSkipped = false;
  let cardSkipped = false;
  let docHidden = document.hidden;
  let rafId = 0;
  let lastTs = 0;

  const colorFor = (key: TrajectoryStop['colorKey']): string => {
    if (key === 'accent') return palette.accent;
    if (key === 'teal') return palette.teal;
    if (key === 'ochre') return palette.ochre;
    return palette.slate;
  };

  const syncPlayButton = (): void => {
    if (!playBtn) return;
    const isRunning = !userPaused;
    playBtn.dataset.state = isRunning ? 'running' : 'paused';
    playBtn.setAttribute(
      'aria-label',
      isRunning ? 'Pause career path animation' : 'Play career path animation',
    );
    if (playLabelEl) {
      playLabelEl.textContent = isRunning ? 'Pause' : 'Play';
    }
  };

  const syncPanel = (): void => {
    const stop = stops[activeIndex] ?? stops[0];
    if (!stop) return;

    buttons.forEach((btn, idx) => {
      btn.setAttribute('aria-pressed', idx === activeIndex ? 'true' : 'false');
    });

    if (statusEl) {
      statusEl.textContent = `Active stop: ${stop.city} · ${stop.org}`;
    }
    if (cityEl) cityEl.textContent = `${stop.city} · ${stop.coords}`;
    if (periodEl) periodEl.textContent = stop.period;
    if (orgEl) orgEl.textContent = stop.org;
    if (roleEl) roleEl.textContent = stop.role;
    if (metricValEl) metricValEl.textContent = stop.headlineMetric;
    if (metricLblEl) metricLblEl.textContent = stop.headlineLabel;
    if (summaryEl) summaryEl.textContent = stop.summary;
    if (listEl) {
      listEl.replaceChildren();
      for (const item of stop.highlights) {
        const li = document.createElement('li');
        li.textContent = item;
        listEl.appendChild(li);
      }
    }
  };

  const draw = (): void => {
    const { width: w, height: h } = sizeCanvasToBox(canvas, ctx);
    if (w <= 0 || h <= 0) return;

    const compact = w < 460;
    const padL = compact ? 16 : 26;
    const padR = compact ? 16 : 26;
    const padT = 28;
    const timelineH = compact ? 58 : 62;
    const plotW = Math.max(120, w - padL - padR);
    const plotH = Math.max(120, h - padT - timelineH - 8);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.card;
    ctx.fillRect(0, 0, w, h);

    // Subtle cartographic graticule
    ctx.strokeStyle = withAlpha(palette.rule, 0.72);
    ctx.lineWidth = 1;
    const cols = 6;
    const rows = 4;
    for (let c = 1; c < cols; c += 1) {
      const gx = padL + (c / cols) * plotW;
      ctx.beginPath();
      ctx.moveTo(gx, padT);
      ctx.lineTo(gx, padT + plotH);
      ctx.stroke();
    }
    for (let r = 1; r < rows; r += 1) {
      const gy = padT + (r / rows) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + plotW, gy);
      ctx.stroke();
    }

    // Top coordinate header (zero click/tab instructions)
    ctx.font = `500 ${compact ? 9.5 : 10.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.muted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('CAREER PATH · 2017–PRESENT', padL, 9);
    ctx.textAlign = 'right';
    ctx.fillText('4 CITIES', w - padR, 9);

    // Compute node coordinates
    const pts = stops.map((stop) => ({
      x: padL + stop.nx * plotW,
      y: padT + stop.ny * plotH,
      stop,
    }));

    const segCount = Math.max(1, pts.length - 1);
    const arcControls = Array.from({ length: segCount }, (_, idx) => {
      const a = pts[idx];
      const b = pts[idx + 1];
      const preset = ARC_CONTROLS[idx];
      if (preset) {
        return {
          x: padL + preset.nx * plotW,
          y: padT + preset.ny * plotH,
        };
      }
      return {
        x: ((a?.x ?? 0) + (b?.x ?? 0)) / 2,
        y: Math.min(a?.y ?? 0, b?.y ?? 0) - (compact ? 22 : 34),
      };
    });

    // Draw smooth geodesic connecting arcs
    for (let i = 0; i < segCount; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const ctrl = arcControls[i];
      if (!a || !b || !ctrl) continue;
      const isPast = i < activeIndex;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(ctrl.x, ctrl.y, b.x, b.y);
      ctx.strokeStyle = isPast ? withAlpha(palette.accent, 0.86) : palette.ruleStrong;
      ctx.lineWidth = isPast ? 2.1 : 1.45;
      if (!isPast) ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.restore();
    }

    // Traveling comet + alpha-faded arc trail across geodesic arcs 0->1->2->3
    const sampleJourney = (uRaw: number): { x: number; y: number } => {
      const u = Math.max(0, Math.min(segCount, uRaw));
      const segIdx = Math.min(segCount - 1, Math.floor(u));
      const localT = segIdx === segCount - 1 && u >= segCount ? 1 : u - segIdx;
      const a = pts[segIdx];
      const b = pts[segIdx + 1];
      const ctrl = arcControls[segIdx];
      if (!a || !b || !ctrl) return { x: padL, y: padT };
      return evalQuadBezier(a.x, a.y, ctrl.x, ctrl.y, b.x, b.y, localT);
    };

    const headU = pulseT * segCount;
    const trailLength = 0.42;
    const trailSteps = 18;
    const startU = Math.max(0, headU - trailLength);
    if (headU > startU) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let s = 0; s < trailSteps; s += 1) {
        const f0 = s / trailSteps;
        const f1 = (s + 1) / trailSteps;
        const p0 = sampleJourney(startU + (headU - startU) * f0);
        const p1 = sampleJourney(startU + (headU - startU) * f1);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.strokeStyle = withAlpha(palette.accent, 0.06 + f1 * f1 * 0.78);
        ctx.lineWidth = 1.4 + f1 * 1.6;
        ctx.stroke();
      }
      ctx.restore();
    }

    const comet = sampleJourney(headU);
    ctx.beginPath();
    ctx.arc(comet.x, comet.y, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(palette.accent, 0.22);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(comet.x, comet.y, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = palette.accent;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(comet.x, comet.y, 1.2, 0, Math.PI * 2);
    ctx.fillStyle = palette.card;
    ctx.fill();

    // Draw city nodes + non-overlapping labels
    const breath = userPaused
      ? 0.45
      : 0.5 + 0.5 * Math.sin((elapsedSec / BREATH_CYCLE_SEC) * Math.PI * 2);
    hitNodes = [];

    pts.forEach((pt, idx) => {
      const isSelected = idx === activeIndex;
      const isHovered = idx === hoveredIndex;
      const col = colorFor(pt.stop.colorKey);
      const r = isSelected ? 8.5 : isHovered ? 7.5 : 6;

      hitNodes.push({ x: pt.x, y: pt.y, r: 24, idx });

      if (isSelected) {
        const haloR = r + 5.5 + breath * 4;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, haloR, 0, Math.PI * 2);
        ctx.fillStyle = withAlpha(col, 0.14 + breath * 0.08);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, haloR + 2.5, 0, Math.PI * 2);
        ctx.strokeStyle = withAlpha(col, 0.2 + breath * 0.28);
        ctx.lineWidth = 1.25;
        ctx.stroke();
      } else if (isHovered) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r + 6, 0, Math.PI * 2);
        ctx.fillStyle = withAlpha(col, 0.14);
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? col : palette.card;
      ctx.fill();
      ctx.lineWidth = isSelected ? 2.4 : 2;
      ctx.strokeStyle = col;
      ctx.stroke();

      // Label placement: Mumbai below/left, Bengaluru above/center, Vancouver below/center, Toronto below/right
      const labelAbove = idx === 1;
      const lineGap = compact ? 13 : 15;
      const labelY = labelAbove ? pt.y - r - (compact ? 30 : 34) : pt.y + r + 10;

      ctx.font = `${isSelected ? 600 : 500} ${compact ? 11 : 12.5}px ${FONT_SERIF}`;
      ctx.fillStyle = isSelected ? palette.ink : palette.ink2;
      ctx.textAlign = idx === 0 ? 'left' : idx === pts.length - 1 ? 'right' : 'center';
      ctx.textBaseline = 'top';
      const labelX = idx === 0 ? pt.x - 4 : idx === pts.length - 1 ? pt.x + 4 : pt.x;
      ctx.fillText(pt.stop.city, labelX, labelY);

      ctx.font = `500 ${compact ? 8.5 : 9.5}px ${FONT_MONO}`;
      ctx.fillStyle = isSelected ? col : palette.muted;
      ctx.fillText(pt.stop.shortOrg, labelX, labelY + lineGap);
    });

    // Bottom chronological span bar (2017 -> Present)
    const barTop = padT + plotH + 10;
    const yrToX = (yr: number): number => padL + ((yr - MIN_YEAR) / (MAX_YEAR - MIN_YEAR)) * plotW;

    ctx.strokeStyle = palette.ruleStrong;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, barTop);
    ctx.lineTo(padL + plotW, barTop);
    ctx.stroke();

    const barH = 14;
    const barY = barTop + 11;
    hitBars = [];

    stops.forEach((stop, idx) => {
      const x0 = yrToX(stop.startYear);
      const x1 = yrToX(stop.endYear);
      const bw = Math.max(12, x1 - x0 - 3);
      const col = colorFor(stop.colorKey);
      const isSelected = idx === activeIndex;
      const isHovered = idx === hoveredIndex;

      hitBars.push({ x: x0, y: barY - 6, w: bw, h: barH + 12, idx });

      drawRoundedRect(ctx, x0, barY, bw, barH, 3);
      ctx.fillStyle = isSelected ? col : withAlpha(col, isHovered ? 0.56 : 0.34);
      ctx.fill();

      if (isSelected || isHovered) {
        ctx.strokeStyle = isSelected ? palette.ink : col;
        ctx.lineWidth = isSelected ? 1.25 : 1;
        ctx.stroke();
      }
    });

    // Synced vertical chronograph needle sweeping along the 2017-Present span bar
    const needleSeg = Math.min(segCount - 1, Math.floor(headU));
    const needleLocal = needleSeg === segCount - 1 && headU >= segCount ? 1 : headU - needleSeg;
    const segStartYr = stops[needleSeg]?.startYear ?? MIN_YEAR;
    const segEndYr =
      needleSeg === segCount - 1
        ? (stops[stops.length - 1]?.endYear ?? MAX_YEAR)
        : (stops[needleSeg + 1]?.startYear ?? MAX_YEAR);
    const needleYr = segStartYr + (segEndYr - segStartYr) * needleLocal;
    const needleX = yrToX(needleYr);

    ctx.save();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(needleX, barTop - 3);
    ctx.lineTo(needleX, barY + barH + 3);
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.moveTo(needleX, barTop - 7);
    ctx.lineTo(needleX + 3.5, barTop - 2);
    ctx.lineTo(needleX - 3.5, barTop - 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Year axis ticks over 2017..2027 with >= 42px horizontal gap guard
    ctx.font = `500 ${compact ? 8.5 : 9.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.muted;
    ctx.textBaseline = 'top';
    const ticks = compact
      ? [
          { yr: 2017, label: '2017' },
          { yr: 2021, label: '2021' },
          { yr: 2024, label: '2024' },
          { yr: 2027, label: 'Now' },
        ]
      : [
          { yr: 2017, label: '2017' },
          { yr: 2019, label: '2019' },
          { yr: 2021, label: '2021' },
          { yr: 2023, label: '2023' },
          { yr: 2025, label: '2025' },
          { yr: 2027, label: 'Present' },
        ];

    const lastTickX = yrToX(ticks[ticks.length - 1]?.yr ?? MAX_YEAR);
    let prevDrawnX = -Infinity;
    ticks.forEach((tick, idx) => {
      const tx = yrToX(tick.yr);
      const isFirst = idx === 0;
      const isLast = idx === ticks.length - 1;
      if (!isFirst && !isLast) {
        if (tx - prevDrawnX < MIN_TICK_GAP_PX || lastTickX - tx < MIN_TICK_GAP_PX) {
          return;
        }
      }
      ctx.textAlign = isFirst ? 'left' : isLast ? 'right' : 'center';
      ctx.fillText(tick.label, tx, barY + barH + 7);
      prevDrawnX = tx;
    });

    // Flowy cursor-following tooltip when hovering either a city node or a span bar
    if (hoveredIndex !== null && pointer !== null) {
      const hoveredStop = stops[hoveredIndex];
      if (hoveredStop) {
        drawTooltip(
          ctx,
          {
            x: pointer.x,
            y: pointer.y,
            title: `${hoveredStop.city} · ${hoveredStop.org}`,
            lines: [hoveredStop.role, `${hoveredStop.period} · ${hoveredStop.headlineMetric}`],
            accentColor: colorFor(hoveredStop.colorKey),
          },
          palette,
          w,
          h,
        );
      }
    }
  };

  const isSkipped = (): boolean => canvasSkipped || cardSkipped;
  const canAnimate = (): boolean => !userPaused && visible && !isSkipped() && !docHidden;

  const stopLoop = (): void => {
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
    elapsedSec += dt;
    pulseT = (pulseT + dt / PULSE_CYCLE_SEC) % 1;
    draw();
    rafId = window.requestAnimationFrame(tick);
  };

  const syncLoop = (): void => {
    if (canAnimate()) {
      if (rafId === 0) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    } else {
      stopLoop();
    }
  };

  const selectIndex = (idx: number): void => {
    if (idx < 0 || idx >= stops.length) return;
    activeIndex = idx;
    syncPanel();
    draw();
  };

  const togglePlay = (): void => {
    if (userPaused) {
      enableExplicitMotion();
      userPaused = false;
    } else {
      userPaused = true;
    }
    syncPlayButton();
    draw();
    syncLoop();
  };

  buttons.forEach((btn, idx) => {
    btn.addEventListener('click', () => selectIndex(idx));
  });

  if (playBtn) {
    playBtn.addEventListener('click', togglePlay);
  }

  const hitTest = (pt: { x: number; y: number }): number | null => {
    for (const node of hitNodes) {
      if (Math.hypot(pt.x - node.x, pt.y - node.y) <= node.r) {
        return node.idx;
      }
    }
    for (const bar of hitBars) {
      if (pt.x >= bar.x && pt.x <= bar.x + bar.w && pt.y >= bar.y && pt.y <= bar.y + bar.h) {
        return bar.idx;
      }
    }
    return null;
  };

  const onPointerMove = (ev: PointerEvent): void => {
    const pt = getCanvasPointer(canvas, ev);
    pointer = pt;
    const hit = hitTest(pt);
    const changed = hit !== hoveredIndex;
    hoveredIndex = hit;
    if (changed || hoveredIndex !== null) {
      draw();
    }
  };

  const onPointerLeave = (): void => {
    if (hoveredIndex !== null || pointer !== null) {
      hoveredIndex = null;
      pointer = null;
      draw();
    }
  };

  const onCanvasClick = (ev: MouseEvent): void => {
    const rect = canvas.getBoundingClientRect();
    const cw = canvas.clientWidth || rect.width;
    const ch = canvas.clientHeight || rect.height;
    if (rect.width <= 0 || rect.height <= 0) return;
    const pt = {
      x: ((ev.clientX - rect.left) / rect.width) * cw,
      y: ((ev.clientY - rect.top) / rect.height) * ch,
    };
    const hit = hitTest(pt);
    if (hit !== null) {
      selectIndex(hit);
    }
  };

  const onCanvasKeyDown = (ev: KeyboardEvent): void => {
    if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      selectIndex((activeIndex - 1 + stops.length) % stops.length);
    } else if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      selectIndex((activeIndex + 1) % stops.length);
    } else if (ev.key === ' ' || ev.key === 'Enter') {
      ev.preventDefault();
      togglePlay();
    }
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('click', onCanvasClick);
  canvas.addEventListener('keydown', onCanvasKeyDown);

  const resizeObserver = new ResizeObserver(() => draw());
  resizeObserver.observe(canvas);

  const themeObserver = new MutationObserver(() => {
    palette = readTrajectoryPalette();
    draw();
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  const observeTarget = card ?? canvas;
  const intersectionObserver =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            const entry = entries[entries.length - 1];
            if (!entry) return;
            visible = entry.isIntersecting;
            if (visible) draw();
            syncLoop();
          },
          { threshold: 0.01, rootMargin: '0px 40px 0px 40px' },
        )
      : null;
  intersectionObserver?.observe(observeTarget);

  const onCanvasContentVisibility = (ev: Event): void => {
    const cvEv = ev as ContentVisibilityEvent;
    canvasSkipped = Boolean(cvEv.skipped);
    if (!isSkipped()) draw();
    syncLoop();
  };

  const onCardContentVisibility = (ev: Event): void => {
    const cvEv = ev as ContentVisibilityEvent;
    cardSkipped = Boolean(cvEv.skipped);
    if (!isSkipped()) draw();
    syncLoop();
  };

  const onDocumentVisibility = (): void => {
    docHidden = document.hidden;
    if (!docHidden) draw();
    syncLoop();
  };

  const onReducedMotion = (ev: MediaQueryListEvent): void => {
    if (ev.matches && document.documentElement.dataset.motion !== 'on') {
      userPaused = true;
      syncPlayButton();
      draw();
    }
    syncLoop();
  };

  const cleanup = (): void => {
    stopLoop();
    resizeObserver.disconnect();
    themeObserver.disconnect();
    intersectionObserver?.disconnect();
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerleave', onPointerLeave);
    canvas.removeEventListener('click', onCanvasClick);
    canvas.removeEventListener('keydown', onCanvasKeyDown);
    canvas.removeEventListener('contentvisibilityautostatechange', onCanvasContentVisibility);
    if (card && card !== canvas) {
      card.removeEventListener('contentvisibilityautostatechange', onCardContentVisibility);
    }
    document.removeEventListener('visibilitychange', onDocumentVisibility);
    prefersReducedMedia.removeEventListener('change', onReducedMotion);
    window.removeEventListener('pagehide', onPageHide);
    window.removeEventListener('pageshow', onPageShow);
  };

  const onPageHide = (ev: PageTransitionEvent): void => {
    if (ev.persisted) {
      stopLoop();
      return;
    }
    cleanup();
  };

  const onPageShow = (ev: PageTransitionEvent): void => {
    if (ev.persisted) {
      docHidden = document.hidden;
      palette = readTrajectoryPalette();
      draw();
      syncLoop();
    }
  };

  canvas.addEventListener('contentvisibilityautostatechange', onCanvasContentVisibility);
  if (card && card !== canvas) {
    card.addEventListener('contentvisibilityautostatechange', onCardContentVisibility);
  }
  document.addEventListener('visibilitychange', onDocumentVisibility);
  prefersReducedMedia.addEventListener('change', onReducedMotion);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('pageshow', onPageShow);

  syncPlayButton();
  syncPanel();
  draw();
  syncLoop();
}

initAboutTrajectory();

export {};
