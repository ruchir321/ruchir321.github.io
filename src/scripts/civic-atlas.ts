/**
 * Interactive client module for TOtheData Toronto Civic Atlas routes:
 * - /atlas/  (25-ward choropleth SVG + flowy tooltip + live ward dossier + top condo towers preview)
 * - /wards/  (25-ward searchable, sortable, column-focusable table + ward spotlight)
 * - /towers/ (Top 15 condo STR towers searchable, sortable table with SVG bars)
 * - /episodes/ep04-1987-zombie-permits/ (sortable permit and ward tables + permit type filter)
 *
 * Strictly zero innerHTML/eval sinks (document.createElement / createElementNS / textContent only).
 */

interface WardSr311 {
  raw_requests: number;
  requests_per_10k: number;
  rank_per_10k: number;
  top_category: string;
  top_category_count: number;
  standout_category: string;
  standout_lift: number;
}

interface WardStr {
  active_total: number;
  condo_count: number;
  city_share_pct: number;
  rank?: number;
}

interface WardRentSafe {
  evaluated_buildings: number;
  confirmed_units: number;
  median_score: number;
}

interface WardRecord {
  ward_number: number;
  ward_name: string;
  population_2021: number;
  sr_311: WardSr311;
  str: WardStr;
  rentsafe: WardRentSafe;
}

interface TowerRecord {
  rank: number;
  address: string;
  ward_number: number;
  ward_name: string;
  postal_code_fsa: string;
  condominium_registrations: number;
  all_registrations_at_address: number;
  pct_of_city: number;
}

interface CivicDataPayload {
  wards: WardRecord[];
  top_15_condo_towers: TowerRecord[];
}

interface WardGeom {
  d: string;
  cx: number;
  cy: number;
}

interface WardsMapPayload {
  wards: Record<string, WardGeom>;
}

type AtlasLayer = 'sr311' | 'str' | 'rentsafe';

const SVG_NS = 'http://www.w3.org/2000/svg';
const LABEL_OFFSETS: Record<number, { cx: number; cy: number }> = {
  9: { cx: 319, cy: 326 },
  10: { cx: 384, cy: 386 },
  11: { cx: 373, cy: 331 },
  12: { cx: 354, cy: 293 },
  13: { cx: 408, cy: 348 },
  14: { cx: 447, cy: 324 },
};
const collator = new Intl.Collator('en-CA', { numeric: true, sensitivity: 'base' });
const intFmt = new Intl.NumberFormat('en-CA');
const dec1Fmt = new Intl.NumberFormat('en-CA', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const dec2Fmt = new Intl.NumberFormat('en-CA', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function createCell(
  tag: 'th' | 'td',
  text: string | null,
  options?: {
    className?: string;
    scope?: string;
    label?: string;
    value?: string | number;
  },
): HTMLTableCellElement {
  const el = document.createElement(tag);
  if (options?.className) el.className = options.className;
  if (options?.scope) el.setAttribute('scope', options.scope);
  if (options?.label) el.dataset.label = options.label;
  if (options?.value !== undefined) el.dataset.value = String(options.value);
  if (text !== null) el.textContent = text;
  return el;
}

function createSvgBar(
  value: number,
  maxValue: number,
  fillClass: string,
  svgClass: string,
): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 8');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', svgClass);

  const track = document.createElementNS(SVG_NS, 'rect');
  track.setAttribute('x', '0');
  track.setAttribute('y', '0');
  track.setAttribute('width', '100');
  track.setAttribute('height', '8');
  track.setAttribute('rx', '1.5');
  track.setAttribute('class', 'civic-bar-track');

  const pct = Math.max(4, Math.min(100, Math.round((value / Math.max(maxValue, 1)) * 100)));
  const fill = document.createElementNS(SVG_NS, 'rect');
  fill.setAttribute('x', '0');
  fill.setAttribute('y', '0');
  fill.setAttribute('width', String(pct));
  fill.setAttribute('height', '8');
  fill.setAttribute('rx', '1.5');
  fill.setAttribute('class', fillClass);

  svg.append(track, fill);
  return svg;
}

function updateCount(
  tbody: HTMLTableSectionElement,
  countEl: HTMLElement | null,
  noun: string,
): number {
  const rows = Array.from(tbody.rows);
  const visible = rows.filter((r) => !r.hidden).length;
  if (countEl) {
    countEl.textContent = `Showing ${visible} of ${rows.length} ${noun}`;
  }
  return visible;
}

function applyFilter(
  input: HTMLInputElement,
  tbody: HTMLTableSectionElement,
  countEl: HTMLElement | null,
  statusEl: HTMLElement | null,
  noun: string,
): void {
  const query = input.value.trim().toLowerCase();
  for (const row of Array.from(tbody.rows)) {
    const hay = row.dataset.searchText ?? (row.textContent ?? '').toLowerCase();
    row.hidden = query !== '' && !hay.includes(query);
  }
  const visible = updateCount(tbody, countEl, noun);
  if (statusEl) {
    statusEl.textContent =
      query === ''
        ? `Showing all ${visible} ${noun}.`
        : `Filtered to ${visible} ${noun} matching "${input.value.trim()}".`;
  }
}

function setupSortableTable(
  table: HTMLTableElement,
  statusEl: HTMLElement | null,
  mobileSortSelect: HTMLSelectElement | null,
): (button: HTMLButtonElement, forcedDirection?: 'ascending' | 'descending') => void {
  const tbody = table.tBodies[0];
  const headRow = table.tHead?.rows[0];
  if (!tbody || !headRow) {
    return () => {};
  }

  function syncMobileSort(colIndex: number, direction: 'ascending' | 'descending'): void {
    if (!mobileSortSelect) return;
    const key = `${colIndex}:${direction}`;
    for (const opt of Array.from(mobileSortSelect.options)) {
      if (opt.value === key) {
        mobileSortSelect.value = key;
        return;
      }
    }
  }

  function sortBy(button: HTMLButtonElement, forcedDirection?: 'ascending' | 'descending'): void {
    const th = button.closest('th');
    if (!th || !tbody || !headRow) return;
    const current = th.getAttribute('aria-sort');
    const defaultDir = th.dataset.defaultSort === 'descending' ? 'descending' : 'ascending';
    const direction: 'ascending' | 'descending' =
      forcedDirection ??
      (current === 'ascending'
        ? 'descending'
        : current === 'descending'
          ? 'ascending'
          : defaultDir);

    for (const header of Array.from(headRow.cells)) {
      header.removeAttribute('aria-sort');
    }
    th.setAttribute('aria-sort', direction);

    const colIndex = th.cellIndex;
    const type = th.dataset.type ?? 'string';
    const factor = direction === 'ascending' ? 1 : -1;
    const rows = Array.from(tbody.rows);

    const keyed = rows.map((row) => {
      const cell = row.cells[colIndex];
      const raw = cell?.dataset.value ?? (cell?.textContent ?? '').trim();
      return {
        row,
        num: Number(raw),
        str: raw,
      };
    });

    keyed.sort((a, b) =>
      type === 'number' ? factor * (a.num - b.num) : factor * collator.compare(a.str, b.str),
    );

    for (const item of keyed) {
      tbody.append(item.row);
    }
    syncMobileSort(colIndex, direction);

    if (statusEl) {
      statusEl.textContent = `Sorted by ${(button.textContent ?? '').trim()}, ${direction}, ${keyed.length} rows.`;
    }
  }

  const sortButtons = headRow.querySelectorAll<HTMLButtonElement>('button[data-sort-col]');
  for (const button of sortButtons) {
    button.addEventListener('click', () => sortBy(button));
  }

  if (mobileSortSelect) {
    mobileSortSelect.addEventListener('change', () => {
      const [colStr, dir] = mobileSortSelect.value.split(':');
      const colIdx = Number(colStr);
      const th = headRow.cells[colIdx];
      const btn = th?.querySelector<HTMLButtonElement>('button[data-sort-col]');
      if (btn && (dir === 'ascending' || dir === 'descending')) {
        sortBy(btn, dir);
      }
    });
  }

  return sortBy;
}

function choroplethStep(value: number, breaks: readonly [number, number, number, number]): number {
  for (let i = 0; i < breaks.length; i += 1) {
    if (value <= breaks[i]) return i + 1;
  }
  return breaks.length + 1;
}

function setRectWidth(id: string, pct: number): void {
  const rect = document.getElementById(id);
  if (rect) {
    rect.setAttribute('width', String(Math.max(3, Math.min(100, Math.round(pct)))));
  }
}

function initCivicAtlas(
  atlasMapEl: SVGSVGElement,
  homeWardSelect: HTMLSelectElement,
  data: CivicDataPayload,
  mapGeo: WardsMapPayload | undefined,
): void {
  const readoutEl = document.getElementById('atlas-hover-readout');
  const rampEl = document.getElementById('atlas-legend-ramp');
  const lowEl = document.getElementById('atlas-legend-low');
  const highEl = document.getElementById('atlas-legend-high');
  const heroCta = document.getElementById('hero-ward-cta');
  const homeTowerList = document.getElementById('home-tower-list');
  const stageEl = atlasMapEl.closest<HTMLElement>('.civic-map-stage');
  const tooltipEl = document.getElementById('atlas-map-tooltip');
  const tipKickerEl = document.getElementById('atlas-tip-kicker');
  const tipNameEl = document.getElementById('atlas-tip-name');
  const tipMetricEl = document.getElementById('atlas-tip-metric');

  let activeLayer: AtlasLayer = 'sr311';
  let selectedWard = 14;
  let hoveredWard: number | null = null;

  const wardByNum = new Map<number, WardRecord>();
  const strRankByWard = new Map<number, number>();
  const rentRankByWard = new Map<number, number>();

  for (const w of data.wards) {
    wardByNum.set(w.ward_number, w);
    if (typeof w.str.rank === 'number') {
      strRankByWard.set(w.ward_number, w.str.rank);
    } else {
      const higherStr = data.wards.filter((o) => o.str.active_total > w.str.active_total).length;
      strRankByWard.set(w.ward_number, higherStr + 1);
    }
    const higherRent = data.wards.filter(
      (o) => o.rentsafe.median_score > w.rentsafe.median_score,
    ).length;
    rentRankByWard.set(w.ward_number, higherRent + 1);
  }

  const LAYER_META: Record<
    AtlasLayer,
    {
      get: (w: WardRecord) => number;
      fmt: (v: number) => string;
      breaks: readonly [number, number, number, number];
      lowLabel: string;
      highLabel: string;
      rankOf: (w: WardRecord) => number;
    }
  > = {
    sr311: {
      get: (w) => w.sr_311.requests_per_10k,
      fmt: (v) => `${dec1Fmt.format(v)} / 10k`,
      breaks: [1500, 1850, 2200, 2550],
      lowLabel: '1,145',
      highLabel: '2,934',
      rankOf: (w) => w.sr_311.rank_per_10k,
    },
    str: {
      get: (w) => w.str.active_total,
      fmt: (v) => `${intFmt.format(v)} STRs`,
      breaks: [85, 130, 200, 400],
      lowLabel: '66',
      highLabel: '2,555',
      rankOf: (w) => strRankByWard.get(w.ward_number) ?? 0,
    },
    rentsafe: {
      get: (w) => w.rentsafe.median_score,
      fmt: (v) => `${dec1Fmt.format(v)}%`,
      breaks: [89.5, 91.5, 92.5, 94.5],
      lowLabel: '86%',
      highLabel: '96%',
      rankOf: (w) => rentRankByWard.get(w.ward_number) ?? 0,
    },
  };

  if (homeWardSelect.options.length !== data.wards.length) {
    const selectFrag = document.createDocumentFragment();
    for (const w of data.wards) {
      const opt = document.createElement('option');
      opt.value = String(w.ward_number);
      opt.textContent = `W${String(w.ward_number).padStart(2, '0')} ${w.ward_name}`;
      selectFrag.append(opt);
    }
    homeWardSelect.replaceChildren(selectFrag);
  }

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isReducedMotion = (): boolean =>
    reducedMotionQuery.matches && document.documentElement.dataset.motion !== 'on';

  let tipTargetX = 0;
  let tipTargetY = 0;
  let tipCurrentX = 0;
  let tipCurrentY = 0;
  let tipVisible = false;
  let tipCompact = false;
  let tipRafId: number | null = null;

  const pathByWard = new Map<number, SVGPathElement>();
  const labelByWard = new Map<number, SVGTextElement>();
  const geomByWard = new Map<number, { d: string; cx: number; cy: number }>();
  let polyGroup: SVGGElement | null = null;
  let labelGroup: SVGGElement | null = null;
  let haloPath: SVGPathElement | null = null;

  function stopTipRaf(): void {
    if (tipRafId !== null) {
      window.cancelAnimationFrame(tipRafId);
      tipRafId = null;
    }
  }

  function applyTipTransform(): void {
    if (!tooltipEl) return;
    if (tipCompact) {
      tooltipEl.style.transform = '';
      return;
    }
    tooltipEl.style.transform = `translate3d(${tipCurrentX.toFixed(1)}px, ${tipCurrentY.toFixed(1)}px, 0)`;
  }

  function stepTipRaf(): void {
    tipRafId = null;
    if (!tipVisible || tipCompact || !tooltipEl) return;
    const dx = tipTargetX - tipCurrentX;
    const dy = tipTargetY - tipCurrentY;
    if (Math.hypot(dx, dy) < 0.4) {
      tipCurrentX = tipTargetX;
      tipCurrentY = tipTargetY;
      applyTipTransform();
      return;
    }
    tipCurrentX += dx * 0.24;
    tipCurrentY += dy * 0.24;
    applyTipTransform();
    tipRafId = window.requestAnimationFrame(stepTipRaf);
  }

  function clampTooltipTarget(rawX: number, rawY: number): { x: number; y: number } {
    if (!stageEl || !tooltipEl) return { x: rawX, y: rawY };
    const pad = 8;
    const stageWidth = stageEl.clientWidth;
    const stageHeight = stageEl.clientHeight;
    const tipWidth = tooltipEl.offsetWidth || 180;
    const tipHeight = tooltipEl.offsetHeight || 68;

    let x = rawX + 14;
    if (x + tipWidth + pad > stageWidth) {
      x = rawX - tipWidth - 14;
    }
    x = Math.max(pad, Math.min(Math.max(pad, stageWidth - tipWidth - pad), x));

    let y = rawY - tipHeight - 12;
    if (y < pad) {
      y = rawY + 16;
    }
    y = Math.max(pad, Math.min(Math.max(pad, stageHeight - tipHeight - pad), y));
    return { x, y };
  }

  function projectWardToStage(wardNumber: number): { x: number; y: number } {
    const geom = geomByWard.get(wardNumber);
    if (!geom || !stageEl) return { x: 24, y: 24 };
    const stageRect = stageEl.getBoundingClientRect();
    const svgRect = atlasMapEl.getBoundingClientRect();
    const vb = atlasMapEl.viewBox.baseVal;
    const vbWidth = vb.width || 648;
    const vbHeight = vb.height || 472;
    const scale = Math.min(svgRect.width / vbWidth, svgRect.height / vbHeight);
    const renderedW = vbWidth * scale;
    const renderedH = vbHeight * scale;
    const offsetX = svgRect.left - stageRect.left + (svgRect.width - renderedW) / 2;
    const offsetY = svgRect.top - stageRect.top + (svgRect.height - renderedH) / 2;
    return {
      x: offsetX + (geom.cx - vb.x) * scale,
      y: offsetY + (geom.cy - vb.y) * scale,
    };
  }

  function setTooltipContent(w: WardRecord): void {
    if (!tooltipEl) return;
    const meta = LAYER_META[activeLayer];
    const rank = meta.rankOf(w);
    tooltipEl.dataset.layer = activeLayer;
    if (tipKickerEl) {
      tipKickerEl.textContent = `W${String(w.ward_number).padStart(2, '0')} \u00B7 #${rank} of 25`;
    }
    if (tipNameEl) {
      tipNameEl.textContent = w.ward_name;
    }
    if (tipMetricEl) {
      tipMetricEl.textContent = meta.fmt(meta.get(w));
    }
  }

  function showTooltip(
    w: WardRecord,
    pos: { x: number; y: number } | null,
    compact: boolean,
    snap: boolean,
  ): void {
    if (!tooltipEl) return;
    hoveredWard = w.ward_number;
    setTooltipContent(w);
    tipCompact = compact;
    tooltipEl.classList.toggle('is-compact', compact);
    tooltipEl.hidden = false;

    if (compact || !pos) {
      stopTipRaf();
      tooltipEl.style.transform = '';
      tipVisible = true;
      return;
    }

    const clamped = clampTooltipTarget(pos.x, pos.y);
    tipTargetX = clamped.x;
    tipTargetY = clamped.y;

    if (!tipVisible || snap || isReducedMotion()) {
      stopTipRaf();
      tipCurrentX = tipTargetX;
      tipCurrentY = tipTargetY;
      tipVisible = true;
      applyTipTransform();
    } else {
      tipVisible = true;
      if (tipRafId === null) {
        tipRafId = window.requestAnimationFrame(stepTipRaf);
      }
    }
  }

  function hideTooltip(): void {
    stopTipRaf();
    tipVisible = false;
    hoveredWard = null;
    if (tooltipEl) {
      tooltipEl.hidden = true;
    }
  }

  function restoreReadout(): void {
    const w = wardByNum.get(selectedWard) ?? data.wards[0];
    if (!w || !readoutEl) return;
    const meta = LAYER_META[activeLayer];
    readoutEl.textContent = `Selected: W${String(w.ward_number).padStart(2, '0')} ${w.ward_name} (${meta.fmt(meta.get(w))})`;
  }

  function renderLegend(): void {
    const meta = LAYER_META[activeLayer];
    if (lowEl) lowEl.textContent = meta.lowLabel;
    if (highEl) highEl.textContent = meta.highLabel;
    if (rampEl) {
      rampEl.dataset.layer = activeLayer;
      const w = wardByNum.get(selectedWard) ?? data.wards[0];
      const activeStep = w ? choroplethStep(meta.get(w), meta.breaks) : 5;
      const cells = rampEl.querySelectorAll<HTMLElement>('.civic-legend-cell[data-step]');
      for (const cell of cells) {
        cell.classList.toggle('is-active', Number(cell.dataset.step) === activeStep);
      }
    }
  }

  function buildMapOnce(): void {
    if (!mapGeo?.wards || polyGroup) return;
    atlasMapEl.replaceChildren();

    polyGroup = document.createElementNS(SVG_NS, 'g');
    polyGroup.setAttribute('class', 'civic-ward-group');
    labelGroup = document.createElementNS(SVG_NS, 'g');
    labelGroup.setAttribute('class', 'civic-label-group');

    haloPath = document.createElementNS(SVG_NS, 'path');
    haloPath.setAttribute('class', 'ward-poly-halo');
    haloPath.setAttribute('aria-hidden', 'true');
    haloPath.setAttribute('pointer-events', 'none');

    for (const w of data.wards) {
      const rawGeom = mapGeo.wards[String(w.ward_number)];
      if (!rawGeom) continue;

      const offset = LABEL_OFFSETS[w.ward_number];
      const cx = offset ? offset.cx : rawGeom.cx;
      const cy = offset ? offset.cy : rawGeom.cy;
      geomByWard.set(w.ward_number, { d: rawGeom.d, cx, cy });

      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', rawGeom.d);
      path.dataset.ward = String(w.ward_number);
      path.setAttribute('tabindex', '0');
      path.setAttribute('role', 'button');

      path.addEventListener('pointerenter', (event: PointerEvent) => {
        const meta = LAYER_META[activeLayer];
        if (readoutEl) {
          readoutEl.textContent = `Hover: W${String(w.ward_number).padStart(2, '0')} ${w.ward_name} (${meta.fmt(meta.get(w))})`;
        }
        const compact = event.pointerType === 'touch' || window.innerWidth <= 640;
        if (compact || !stageEl) {
          showTooltip(w, null, true, true);
        } else {
          const stageRect = stageEl.getBoundingClientRect();
          showTooltip(
            w,
            { x: event.clientX - stageRect.left, y: event.clientY - stageRect.top },
            false,
            !tipVisible,
          );
        }
      });

      path.addEventListener('pointermove', (event: PointerEvent) => {
        if (event.pointerType === 'touch' || window.innerWidth <= 640 || !stageEl) return;
        const stageRect = stageEl.getBoundingClientRect();
        showTooltip(
          w,
          { x: event.clientX - stageRect.left, y: event.clientY - stageRect.top },
          false,
          false,
        );
      });

      path.addEventListener('focus', () => {
        const meta = LAYER_META[activeLayer];
        if (readoutEl) {
          readoutEl.textContent = `Focused: W${String(w.ward_number).padStart(2, '0')} ${w.ward_name} (${meta.fmt(meta.get(w))})`;
        }
        const compact = window.innerWidth <= 640;
        showTooltip(w, compact ? null : projectWardToStage(w.ward_number), compact, true);
      });

      path.addEventListener('blur', () => {
        queueMicrotask(() => {
          if (!(
            document.activeElement instanceof Element && atlasMapEl.contains(document.activeElement)
          )) {
            hideTooltip();
            restoreReadout();
          }
        });
      });

      const onSelect = (isTouchClick: boolean) => {
        selectedWard = w.ward_number;
        syncAtlas();
        if (isTouchClick || window.innerWidth <= 640) {
          showTooltip(w, null, true, true);
        }
      };

      path.addEventListener('click', () => onSelect(false));
      path.addEventListener('keydown', (event: KeyboardEvent) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(false);
        } else if (event.key === 'Escape') {
          hideTooltip();
        }
      });

      polyGroup.append(path);
      pathByWard.set(w.ward_number, path);

      const lbl = document.createElementNS(SVG_NS, 'text');
      lbl.setAttribute('x', String(cx));
      lbl.setAttribute('y', String(cy));
      lbl.setAttribute('class', 'ward-label');
      lbl.textContent = String(w.ward_number).padStart(2, '0');
      labelGroup.append(lbl);
      labelByWard.set(w.ward_number, lbl);
    }

    polyGroup.append(haloPath);
    atlasMapEl.append(polyGroup, labelGroup);
  }

  function updateMap(): void {
    buildMapOnce();
    if (!polyGroup || !labelGroup) return;

    const hadFocusInMap =
      document.activeElement instanceof Element && atlasMapEl.contains(document.activeElement);
    const meta = LAYER_META[activeLayer];
    atlasMapEl.dataset.layer = activeLayer;

    let selectedPathEl: SVGPathElement | null = null;
    let selectedLabelEl: SVGTextElement | null = null;

    for (const w of data.wards) {
      const path = pathByWard.get(w.ward_number);
      const lbl = labelByWard.get(w.ward_number);
      if (!path || !lbl) continue;

      const isSel = w.ward_number === selectedWard;
      const step = choroplethStep(meta.get(w), meta.breaks);

      path.setAttribute(
        'class',
        isSel ? `ward-poly step-${step} is-selected` : `ward-poly step-${step}`,
      );
      path.setAttribute('aria-pressed', String(isSel));
      path.setAttribute(
        'aria-label',
        `Ward ${w.ward_number} ${w.ward_name}: ${meta.fmt(meta.get(w))}`,
      );
      lbl.setAttribute('class', isSel ? 'ward-label is-selected' : 'ward-label');

      if (isSel) {
        selectedPathEl = path;
        selectedLabelEl = lbl;
      }
    }

    const selectedGeom = geomByWard.get(selectedWard);
    if (selectedPathEl && haloPath && selectedGeom) {
      haloPath.setAttribute('d', selectedGeom.d);
      polyGroup.append(selectedPathEl, haloPath);
    }
    if (selectedLabelEl) {
      labelGroup.append(selectedLabelEl);
    }

    if (hadFocusInMap && selectedPathEl) {
      selectedPathEl.focus({ preventScroll: true });
    }
  }

  function renderDossier(): void {
    const w = wardByNum.get(selectedWard) ?? data.wards[0];
    if (!w) return;
    homeWardSelect.value = String(w.ward_number);

    const padCode = String(w.ward_number).padStart(2, '0');
    const setText = (id: string, value: string) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };

    setText('atlas-d-code', `Ward ${padCode} \u00B7 #${w.sr_311.rank_per_10k} of 25 on 311 Rate`);
    setText('atlas-d-name', w.ward_name);
    setText(
      'atlas-d-pop',
      `${intFmt.format(w.population_2021)} residents (2021 Census) \u00B7 ${intFmt.format(w.sr_311.raw_requests)} requests in 2026`,
    );
    setText('atlas-d-311', dec1Fmt.format(w.sr_311.requests_per_10k));
    setRectWidth('atlas-bar-311', (w.sr_311.requests_per_10k / 2934.1) * 100);
    setText(
      'atlas-d-311-note',
      `Top issue: ${w.sr_311.top_category} (${dec2Fmt.format(w.sr_311.standout_lift)}x city avg: ${w.sr_311.standout_category})`,
    );
    setText('atlas-d-str', intFmt.format(w.str.active_total));
    setRectWidth('atlas-bar-str', (w.str.active_total / 2555) * 100);
    setText(
      'atlas-d-str-note',
      `${intFmt.format(w.str.condo_count)} condo units \u00B7 ${dec2Fmt.format(w.str.city_share_pct)}% of registered Toronto STRs`,
    );
    setText('atlas-d-rent', `${dec1Fmt.format(w.rentsafe.median_score)}%`);
    setRectWidth('atlas-bar-rent', w.rentsafe.median_score);
    setText(
      'atlas-d-rent-note',
      `${intFmt.format(w.rentsafe.evaluated_buildings)} apartment buildings (${intFmt.format(w.rentsafe.confirmed_units)} units) \u00B7 Ward median only`,
    );

    if (heroCta) {
      heroCta.setAttribute('href', `/wards/?ward=${w.ward_number}`);
      heroCta.textContent = `Compare Ward ${w.ward_number} with all 25 wards \u2192`;
    }
    restoreReadout();
  }

  function syncAtlas(): void {
    renderLegend();
    updateMap();
    renderDossier();
    if (tipVisible && hoveredWard !== null) {
      const hovered = wardByNum.get(hoveredWard);
      if (hovered) setTooltipContent(hovered);
    }
  }

  const layerButtons = document.querySelectorAll<HTMLButtonElement>('[data-atlas-layer]');
  for (const btn of layerButtons) {
    btn.addEventListener('click', () => {
      const layer = btn.dataset.atlasLayer;
      if (layer === 'sr311' || layer === 'str' || layer === 'rentsafe') {
        activeLayer = layer;
        for (const other of layerButtons) {
          other.setAttribute('aria-pressed', String(other === btn));
        }
        syncAtlas();
      }
    });
  }

  homeWardSelect.addEventListener('change', () => {
    selectedWard = Number(homeWardSelect.value) || 14;
    syncAtlas();
  });

  atlasMapEl.addEventListener('pointerleave', (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    hideTooltip();
    restoreReadout();
  });

  document.addEventListener('pointerdown', (event: PointerEvent) => {
    if (tipVisible && event.target instanceof Node && !atlasMapEl.contains(event.target)) {
      hideTooltip();
    }
  });

  document.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'Escape' && tipVisible) {
      hideTooltip();
    }
  });

  if (homeTowerList && homeTowerList.children.length !== 6) {
    const frag = document.createDocumentFragment();
    for (const t of data.top_15_condo_towers.slice(0, 6)) {
      const row = document.createElement('div');
      row.className = 'civic-tower-mini-row';
      const addr = document.createElement('span');
      addr.className = 'civic-tower-mini-addr';
      addr.textContent = t.address;
      const bar = createSvgBar(
        t.condominium_registrations,
        267,
        t.rank === 1 ? 'civic-bar-fill--accent' : 'civic-bar-fill--slate',
        'civic-inline-bar',
      );
      const num = document.createElement('span');
      num.className = 'civic-tower-mini-num';
      num.textContent = `${t.condominium_registrations} condo`;
      row.append(addr, bar, num);
      frag.append(row);
    }
    homeTowerList.replaceChildren(frag);
  }

  syncAtlas();
}

function initWardsPage(wardTable: HTMLTableElement, data: CivicDataPayload): void {
  const wardBody = wardTable.tBodies[0];
  if (!wardBody) return;

  const wardSearch = document.getElementById('ward-search') as HTMLInputElement | null;
  const wardMobileSort = document.getElementById('ward-mobile-sort') as HTMLSelectElement | null;
  const wardCountEl = document.getElementById('ward-count');
  const wardStatusEl = document.getElementById('ward-status');
  const spotlight = document.getElementById('ward-spotlight');
  const spotlightTitle = document.getElementById('spotlight-title');
  const spotlightGrid = document.getElementById('spotlight-grid');
  const spotlightClose = document.getElementById('spotlight-close');
  const sortBy = setupSortableTable(wardTable, wardStatusEl, wardMobileSort);

  const wardByNum = new Map<number, WardRecord>();
  const rowByNum = new Map<number, HTMLTableRowElement>();

  function selectWard(wardNumber: number | null, scrollToSpotlight: boolean): void {
    const ward = wardNumber !== null ? wardByNum.get(wardNumber) : undefined;
    for (const row of Array.from(wardBody.rows)) {
      row.classList.remove('is-focal');
    }
    if (!ward || !spotlight || !spotlightGrid) {
      if (spotlight) spotlight.hidden = true;
      return;
    }
    const row = rowByNum.get(ward.ward_number);
    if (row) row.classList.add('is-focal');
    if (spotlightTitle) {
      spotlightTitle.textContent = `Ward ${String(ward.ward_number).padStart(2, '0')}: ${ward.ward_name}`;
    }

    const stats = [
      { label: '2021 Census Population', value: intFmt.format(ward.population_2021) },
      {
        label: '311 Rate (Rank)',
        value: `${dec1Fmt.format(ward.sr_311.requests_per_10k)} / 10k (#${ward.sr_311.rank_per_10k} of 25)`,
      },
      {
        label: 'Top 311 Category',
        value: `${ward.sr_311.top_category} (${intFmt.format(ward.sr_311.top_category_count)})`,
      },
      {
        label: 'Most Unusual 311 Issue',
        value: `${ward.sr_311.standout_category} (${dec2Fmt.format(ward.sr_311.standout_lift)}x city avg)`,
      },
      {
        label: 'Active STRs (Condo)',
        value: `${intFmt.format(ward.str.active_total)} (${intFmt.format(ward.str.condo_count)} condo, ${dec2Fmt.format(ward.str.city_share_pct)}% city share)`,
      },
      {
        label: 'RentSafeTO Ward Median',
        value: `${dec1Fmt.format(ward.rentsafe.median_score)}% across ${intFmt.format(ward.rentsafe.evaluated_buildings)} buildings (${intFmt.format(ward.rentsafe.confirmed_units)} units)`,
      },
    ];

    const frag = document.createDocumentFragment();
    for (const stat of stats) {
      const wrapper = document.createElement('div');
      wrapper.className = 'atlas-well-tile p-3';
      const dt = document.createElement('dt');
      dt.className = 'civic-kpi-label';
      dt.textContent = stat.label;
      const dd = document.createElement('dd');
      dd.className = 'mt-1 text-sm font-medium text-ink-primary';
      dd.textContent = stat.value;
      wrapper.append(dt, dd);
      frag.append(wrapper);
    }
    spotlightGrid.replaceChildren(frag);
    spotlight.hidden = false;

    if (scrollToSpotlight) {
      spotlight.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  const existingSsrRows = Array.from(
    wardBody.querySelectorAll<HTMLTableRowElement>('tr[data-ward-number]'),
  );
  if (existingSsrRows.length === data.wards.length) {
    for (const w of data.wards) {
      wardByNum.set(w.ward_number, w);
    }
    for (const tr of existingSsrRows) {
      const wardNumber = Number(tr.dataset.wardNumber);
      if (Number.isInteger(wardNumber) && wardByNum.has(wardNumber)) {
        rowByNum.set(wardNumber, tr);
        const trigger = tr.querySelector<HTMLButtonElement>('.civic-ward-trigger');
        if (trigger) {
          trigger.addEventListener('click', () => selectWard(wardNumber, true));
        }
      }
    }
  } else {
    const fragment = document.createDocumentFragment();
    for (const w of data.wards) {
      wardByNum.set(w.ward_number, w);
      const tr = document.createElement('tr');
      tr.dataset.wardNumber = String(w.ward_number);
      tr.dataset.searchText =
        `ward ${w.ward_number} ${w.ward_name} ${w.sr_311.top_category} ${w.sr_311.standout_category}`.toLowerCase();

      const th = document.createElement('th');
      th.setAttribute('scope', 'row');
      th.dataset.value = String(w.ward_number);
      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'civic-ward-trigger';
      const code = document.createElement('span');
      code.className = 'civic-ward-code';
      code.textContent = `W${String(w.ward_number).padStart(2, '0')}`;
      const nameSpan = document.createElement('span');
      nameSpan.className = 'civic-ward-name';
      nameSpan.textContent = w.ward_name;
      trigger.append(code, nameSpan);
      trigger.addEventListener('click', () => selectWard(w.ward_number, true));
      th.append(trigger);

      tr.append(
        th,
        createCell('td', dec1Fmt.format(w.sr_311.requests_per_10k), {
          className: 'num col-311',
          label: '311 / 10k',
          value: w.sr_311.requests_per_10k,
        }),
        createCell('td', `#${w.sr_311.rank_per_10k}`, {
          className: 'num col-311',
          label: '311 Rank',
          value: w.sr_311.rank_per_10k,
        }),
        createCell('td', intFmt.format(w.sr_311.raw_requests), {
          className: 'num col-311',
          label: '311 Total',
          value: w.sr_311.raw_requests,
        }),
        createCell('td', w.sr_311.top_category, {
          className: 'col-311',
          label: 'Top 311',
          value: w.sr_311.top_category,
        }),
        createCell('td', intFmt.format(w.str.active_total), {
          className: 'num col-str',
          label: 'Active STRs',
          value: w.str.active_total,
        }),
        createCell('td', intFmt.format(w.str.condo_count), {
          className: 'num col-str',
          label: 'Condo STRs',
          value: w.str.condo_count,
        }),
        createCell('td', `${dec2Fmt.format(w.str.city_share_pct)}%`, {
          className: 'num col-str',
          label: 'City STR %',
          value: w.str.city_share_pct,
        }),
        createCell('td', intFmt.format(w.rentsafe.evaluated_buildings), {
          className: 'num col-rentsafe',
          label: 'RentSafe Bldgs',
          value: w.rentsafe.evaluated_buildings,
        }),
        createCell('td', `${dec1Fmt.format(w.rentsafe.median_score)}%`, {
          className: 'num col-rentsafe',
          label: 'RentSafe Med.',
          value: w.rentsafe.median_score,
        }),
      );

      rowByNum.set(w.ward_number, tr);
      fragment.append(tr);
    }

    wardBody.replaceChildren(fragment);
  }
  updateCount(wardBody, wardCountEl, 'wards');

  if (spotlightClose) {
    spotlightClose.addEventListener('click', () => selectWard(null, false));
  }

  if (wardSearch) {
    wardSearch.addEventListener('input', () =>
      applyFilter(wardSearch, wardBody, wardCountEl, wardStatusEl, 'wards'),
    );
  }

  const viewButtons = document.querySelectorAll<HTMLButtonElement>('[data-ward-view]');
  for (const btn of viewButtons) {
    btn.addEventListener('click', () => {
      const nextView = btn.dataset.wardView ?? 'all';
      wardTable.dataset.view = nextView;
      for (const other of viewButtons) {
        other.setAttribute('aria-pressed', String(other === btn));
      }
    });
  }

  const params = new URLSearchParams(window.location.search);
  const wardParam = Number(params.get('ward'));
  if (Number.isInteger(wardParam) && wardByNum.has(wardParam)) {
    selectWard(wardParam, false);
  }
  const viewParam = params.get('view');
  if (viewParam && ['all', 'sr311', 'str', 'rentsafe'].includes(viewParam)) {
    wardTable.dataset.view = viewParam;
    for (const btn of viewButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.wardView === viewParam));
    }
  }
  const sortParam = params.get('sort');
  if (sortParam === 'rentsafe') {
    const rentBtn = wardTable.querySelector<HTMLButtonElement>(
      'th[data-col="rentsafe-median"] > button',
    );
    if (rentBtn) sortBy(rentBtn, 'ascending');
  } else if (sortParam === '311') {
    const srBtn = wardTable.querySelector<HTMLButtonElement>('th[data-col="sr311-rate"] > button');
    if (srBtn) sortBy(srBtn, 'descending');
  } else if (sortParam === 'str') {
    const strBtn = wardTable.querySelector<HTMLButtonElement>('th[data-col="str-total"] > button');
    if (strBtn) sortBy(strBtn, 'descending');
  }
}

function initTowersPage(towerTable: HTMLTableElement, data: CivicDataPayload): void {
  const towerBody = towerTable.tBodies[0];
  if (!towerBody) return;

  const towerSearch = document.getElementById('tower-search') as HTMLInputElement | null;
  const towerMobileSort = document.getElementById('tower-mobile-sort') as HTMLSelectElement | null;
  const towerCountEl = document.getElementById('tower-count');
  const towerStatusEl = document.getElementById('tower-status');
  setupSortableTable(towerTable, towerStatusEl, towerMobileSort);

  const existingTowerRows = towerBody.querySelectorAll('tr[data-tower-rank]');
  if (existingTowerRows.length !== data.top_15_condo_towers.length) {
    const maxCondo = Math.max(
      ...data.top_15_condo_towers.map((t) => t.condominium_registrations),
      1,
    );

    const fragment = document.createDocumentFragment();
    for (const t of data.top_15_condo_towers) {
      const tr = document.createElement('tr');
      tr.dataset.towerRank = String(t.rank);
      tr.dataset.searchText =
        `${t.rank} ${t.address} ward ${t.ward_number} ${t.ward_name} ${t.postal_code_fsa}`.toLowerCase();

      const condoCell = createCell('td', null, {
        className: 'num',
        label: 'Condo STRs',
        value: t.condominium_registrations,
      });
      const barWrap = document.createElement('span');
      barWrap.className = 'civic-tower-bar-cell';
      const countText = document.createElement('span');
      countText.textContent = intFmt.format(t.condominium_registrations);
      barWrap.append(
        createSvgBar(
          t.condominium_registrations,
          maxCondo,
          t.rank === 1 ? 'civic-bar-fill--accent' : 'civic-bar-fill--slate',
          'civic-tower-bar-svg',
        ),
        countText,
      );
      condoCell.append(barWrap);

      tr.append(
        createCell('th', t.address, { scope: 'row', value: t.address }),
        createCell('td', `#${t.rank}`, { className: 'num', label: 'Rank', value: t.rank }),
        createCell('td', `W${String(t.ward_number).padStart(2, '0')} ${t.ward_name}`, {
          label: 'Ward',
          value: t.ward_name,
        }),
        createCell('td', t.postal_code_fsa, {
          className: 'num',
          label: 'Postal FSA',
          value: t.postal_code_fsa,
        }),
        condoCell,
        createCell('td', intFmt.format(t.all_registrations_at_address), {
          className: 'num',
          label: 'All STRs',
          value: t.all_registrations_at_address,
        }),
        createCell('td', `${dec2Fmt.format(t.pct_of_city)}%`, {
          className: 'num',
          label: '% of City',
          value: t.pct_of_city,
        }),
      );

      fragment.append(tr);
    }
    towerBody.replaceChildren(fragment);
  }
  updateCount(towerBody, towerCountEl, 'towers');

  if (towerSearch) {
    towerSearch.addEventListener('input', () =>
      applyFilter(towerSearch, towerBody, towerCountEl, towerStatusEl, 'towers'),
    );
  }
}

function initEp04Page(): void {
  const oldestTable = document.getElementById('ep04-oldest-table') as HTMLTableElement | null;
  const wardsTable = document.getElementById('ep04-wards-table') as HTMLTableElement | null;
  if (!oldestTable && !wardsTable) return;

  if (oldestTable) {
    const oldestStatus = document.getElementById('ep04-oldest-status');
    const oldestCount = document.getElementById('ep04-oldest-count');
    setupSortableTable(oldestTable, oldestStatus, null);

    const tbody = oldestTable.tBodies[0];
    const filterButtons = document.querySelectorAll<HTMLButtonElement>('[data-ep04-permit-filter]');
    if (tbody && filterButtons.length > 0) {
      const applyPermitFilter = (group: string, activeBtn: HTMLButtonElement): void => {
        const rows = Array.from(
          tbody.querySelectorAll<HTMLTableRowElement>('tr[data-permit-group]'),
        );
        let visible = 0;
        for (const row of rows) {
          const matches = group === 'all' || row.dataset.permitGroup === group;
          row.hidden = !matches;
          if (matches) visible += 1;
        }
        for (const btn of filterButtons) {
          btn.setAttribute('aria-pressed', String(btn === activeBtn));
        }
        if (oldestCount) {
          oldestCount.textContent = `Showing ${visible} of ${rows.length} permits`;
        }
        if (oldestStatus) {
          const label = (activeBtn.textContent ?? group).trim();
          oldestStatus.textContent =
            group === 'all'
              ? `Showing all ${visible} permits.`
              : `Filtered to ${visible} permits in ${label}.`;
        }
      };

      for (const btn of filterButtons) {
        btn.addEventListener('click', () => {
          const group = btn.dataset.ep04PermitFilter ?? 'all';
          applyPermitFilter(group, btn);
        });
      }
    }
  }

  if (wardsTable) {
    const wardsStatus = document.getElementById('ep04-wards-status');
    setupSortableTable(wardsTable, wardsStatus, null);
  }
}

export function bootstrapCivicAtlas(): void {
  initEp04Page();

  const atlasMapEl = document.getElementById('toronto-map') as SVGSVGElement | null;
  const homeWardSelect = document.getElementById('home-ward-select') as HTMLSelectElement | null;
  const wardTable = document.getElementById('ward-table') as HTMLTableElement | null;
  const towerTable = document.getElementById('tower-table') as HTMLTableElement | null;

  if (!atlasMapEl && !homeWardSelect && !wardTable && !towerTable) {
    return;
  }

  const civicDataPromise = fetch('/data/toronto-civic-data.json', {
    credentials: 'same-origin',
  }).then((res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json() as Promise<CivicDataPayload>;
  });

  const wardsMapPromise = atlasMapEl
    ? fetch('/data/toronto-wards-map.json', { credentials: 'same-origin' }).then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<WardsMapPayload>;
      })
    : Promise.resolve(undefined);

  void Promise.all([civicDataPromise, wardsMapPromise])
    .then(([data, mapGeo]) => {
      if (atlasMapEl && homeWardSelect) {
        initCivicAtlas(atlasMapEl, homeWardSelect, data, mapGeo);
      }
      if (wardTable) {
        initWardsPage(wardTable, data);
      }
      if (towerTable) {
        initTowersPage(towerTable, data);
      }
      const dataStatusEl = document.getElementById('data-load-status');
      if (dataStatusEl) {
        dataStatusEl.textContent = `Loaded ${data.wards.length} wards and ${data.top_15_condo_towers.length} top condo STR towers.`;
      }
    })
    .catch(() => {
      const dataStatusEl = document.getElementById('data-load-status');
      if (dataStatusEl) {
        dataStatusEl.textContent =
          'Unable to load JSON data right now. Download the 25-Ward PDF receipt for offline figures.';
      }
    });
}
