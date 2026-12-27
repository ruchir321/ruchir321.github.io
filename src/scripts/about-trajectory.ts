/**
 * Spatial Civic Atlas — Interactive Career Trajectory & Geographic Arc Canvas (/about/)
 * Pure semantic CSS token reads (zero raw hexes), zero inline style mutations, dual-theme repaint.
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
  /** Normalized map/arc coordinates in [0..1] canvas plot space */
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
  accentSoft: string;
  teal: string;
  ochre: string;
  slate: string;
}

const FONT_MONO = "'JetBrains Mono Variable', ui-monospace, SFMono-Regular, monospace";
const FONT_SANS = "'Plus Jakarta Sans Variable', system-ui, -apple-system, sans-serif";
const FONT_SERIF = "'Newsreader Variable', Georgia, serif";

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
    accentSoft: pick('--accent-soft', isDark ? 'rgb(43, 26, 21)' : 'rgb(247, 230, 223)'),
    teal: pick('--viz-series-2', isDark ? 'rgb(45, 212, 191)' : 'rgb(15, 118, 110)'),
    ochre: pick('--viz-series-3', isDark ? 'rgb(245, 158, 11)' : 'rgb(154, 85, 7)'),
    slate: pick('--viz-series-4', isDark ? 'rgb(148, 163, 184)' : 'rgb(51, 65, 85)'),
  };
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
  const cityEl = document.querySelector<HTMLElement>('[data-stop-city]');
  const periodEl = document.querySelector<HTMLElement>('[data-stop-period]');
  const orgEl = document.querySelector<HTMLElement>('[data-stop-org]');
  const roleEl = document.querySelector<HTMLElement>('[data-stop-role]');
  const metricValEl = document.querySelector<HTMLElement>('[data-stop-metric-val]');
  const metricLblEl = document.querySelector<HTMLElement>('[data-stop-metric-lbl]');
  const summaryEl = document.querySelector<HTMLElement>('[data-stop-summary]');
  const listEl = document.querySelector<HTMLUListElement>('[data-stop-highlights]');

  let activeIndex = stops.length - 1;
  let hoveredIndex: number | null = null;
  let palette = readTrajectoryPalette();
  let hitNodes: Array<{ x: number; y: number; r: number; idx: number }> = [];

  const colorFor = (key: TrajectoryStop['colorKey']): string => {
    if (key === 'accent') return palette.accent;
    if (key === 'teal') return palette.teal;
    if (key === 'ochre') return palette.ochre;
    return palette.slate;
  };

  const syncPanel = (): void => {
    const stop = stops[activeIndex] ?? stops[0];
    if (!stop) return;

    buttons.forEach((btn, idx) => {
      btn.setAttribute('aria-pressed', idx === activeIndex ? 'true' : 'false');
    });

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
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width));
    const h = Math.max(220, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const compact = w < 460;
    const padL = compact ? 18 : 28;
    const padR = compact ? 18 : 28;
    const padT = 26;
    const timelineH = 66;
    const plotW = w - padL - padR;
    const plotH = h - padT - timelineH - 12;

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

    // Top coordinate header
    ctx.font = `500 ${compact ? 9.5 : 10.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.muted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('CAREER ARC · 2017–2026', padL, 8);
    ctx.textAlign = 'right';
    ctx.fillText(compact ? 'CLICK ANY NODE' : '4 CITIES · CLICK OR USE TABS', w - padR, 8);

    // Compute node coordinates
    const pts = stops.map((stop) => ({
      x: padL + stop.nx * plotW,
      y: padT + stop.ny * plotH,
      stop,
    }));

    // Draw smooth geodesic connecting arcs
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      if (!a || !b) continue;
      const mx = (a.x + b.x) / 2;
      const my = Math.min(a.y, b.y) - (compact ? 22 : 34);
      const isPast = i < activeIndex;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(mx, my, b.x, b.y);
      ctx.strokeStyle = isPast ? palette.accent : palette.ruleStrong;
      ctx.lineWidth = isPast ? 2.2 : 1.5;
      if (!isPast) ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.restore();
    }

    // Draw nodes and labels
    hitNodes = [];
    pts.forEach((pt, idx) => {
      const isSelected = idx === activeIndex;
      const isHovered = idx === hoveredIndex;
      const col = colorFor(pt.stop.colorKey);
      const r = isSelected ? 9 : isHovered ? 7.5 : 6;

      hitNodes.push({ x: pt.x, y: pt.y, r: 22, idx });

      if (isSelected || isHovered) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r + 7, 0, Math.PI * 2);
        ctx.fillStyle = withAlpha(col, isSelected ? 0.2 : 0.12);
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? col : palette.card;
      ctx.fill();
      ctx.lineWidth = isSelected ? 2.5 : 2;
      ctx.strokeStyle = col;
      ctx.stroke();

      // Place labels away from incoming/outgoing arcs: valleys (Mumbai, Vancouver) + right crest (Toronto) below, middle crest (Bengaluru) above
      const labelAbove = idx === 1;
      const lineGap = compact ? 13 : 15;
      const labelY = labelAbove ? pt.y - r - (compact ? 32 : 36) : pt.y + r + 12;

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

    // Bottom chronological span bar (2017 -> 2026)
    const barTop = padT + plotH + 14;
    const minYr = 2017;
    const maxYr = 2027;
    const yrToX = (yr: number): number => padL + ((yr - minYr) / (maxYr - minYr)) * plotW;

    ctx.strokeStyle = palette.ruleStrong;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, barTop);
    ctx.lineTo(padL + plotW, barTop);
    ctx.stroke();

    const barH = 14;
    const barY = barTop + 12;

    stops.forEach((stop, idx) => {
      const x0 = yrToX(stop.startYear);
      const x1 = yrToX(stop.endYear);
      const bw = Math.max(12, x1 - x0 - 3);
      const col = colorFor(stop.colorKey);
      const isSelected = idx === activeIndex;

      ctx.fillStyle = isSelected ? col : withAlpha(col, 0.32);
      ctx.fillRect(x0, barY, bw, barH);

      if (isSelected) {
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.25;
        ctx.strokeRect(x0, barY, bw, barH);
      }
    });

    // Year axis ticks
    ctx.font = `500 ${compact ? 8.5 : 9.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.muted;
    ctx.textBaseline = 'top';
    const years = compact ? [2017, 2021, 2024, 2026] : [2017, 2019, 2021, 2023, 2024, 2026];
    years.forEach((yr, idx) => {
      const tx = yrToX(yr);
      ctx.textAlign = idx === 0 ? 'left' : idx === years.length - 1 ? 'right' : 'center';
      ctx.fillText(String(yr), tx, barY + barH + 7);
    });

    // Subtle status hint
    ctx.font = `500 9px ${FONT_SANS}`;
    ctx.fillStyle = palette.muted;
  };

  const selectIndex = (idx: number): void => {
    if (idx < 0 || idx >= stops.length) return;
    activeIndex = idx;
    syncPanel();
    draw();
  };

  buttons.forEach((btn, idx) => {
    btn.addEventListener('click', () => selectIndex(idx));
  });

  const hitTest = (ev: PointerEvent): number | null => {
    const rect = canvas.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    for (const node of hitNodes) {
      if (Math.hypot(x - node.x, y - node.y) <= node.r) {
        return node.idx;
      }
    }
    return null;
  };

  canvas.addEventListener('pointermove', (ev) => {
    const hit = hitTest(ev);
    if (hit !== hoveredIndex) {
      hoveredIndex = hit;
      draw();
    }
  });

  canvas.addEventListener('pointerleave', () => {
    if (hoveredIndex !== null) {
      hoveredIndex = null;
      draw();
    }
  });

  canvas.addEventListener('click', (ev) => {
    const hit = hitTest(ev);
    if (hit !== null) {
      selectIndex(hit);
    }
  });

  new ResizeObserver(() => draw()).observe(canvas);
  new MutationObserver(() => {
    palette = readTrajectoryPalette();
    draw();
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  syncPanel();
  draw();
}

initAboutTrajectory();

export {};
