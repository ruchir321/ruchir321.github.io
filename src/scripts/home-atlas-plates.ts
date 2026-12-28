import type {
  AtlasPayload,
  AtlasRuntimeContext,
  BabPortfolioSummary,
  CkanScenarioId,
  PremisesRecord,
  TooltipSpec,
  WardGapRecord,
} from './home-atlas';

// ============================================================================
// CARD 03: Marine Trade Flow — Trade Geometry (Default) + 4-Port Disruptions
// ============================================================================

function initFreightCanvas(freight: AtlasPayload['freight'], rt: AtlasRuntimeContext): void {
  const rawCanvas = document.getElementById('atlas-canvas-freight');
  if (!(rawCanvas instanceof HTMLCanvasElement)) return;
  const ctx = rawCanvas.getContext('2d');
  if (!ctx) return;

  const {
    clamp,
    withAlpha,
    drawRoundedRect,
    drawTooltip,
    getCanvasPointer,
    sizeCanvasToBox,
    FONT_MONO,
    FONT_SANS,
    MONTH_NAMES,
    TWO_PI,
  } = rt;

  const {
    dates,
    total,
    imp: impArr,
    exp: expArr,
    net: netArr,
    trend: trendArr,
    residual: resArr,
    forecast,
    multimodal,
    marineHeatmap,
    heatmap: legacyHeatmap,
    meta,
  } = freight;
  const heatmap = marineHeatmap ?? legacyHeatmap;

  const viewBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-freight-view]'));
  const shockGroup = document.querySelector<HTMLElement>('[data-freight-shock-group]');
  const shockBtns = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-freight-shock]'),
  );
  const statusEl = document.querySelector<HTMLElement>('[data-freight-status]');

  let view: 'geometry' | 'ports' = 'geometry';
  let shockMode: 'all' | 'peak-2020' | 'strike-2023' = 'all';
  let pointer = { x: 0, y: 0, active: false };
  const totalSlots = total.length + forecast.length;

  const syncShockVisibility = (): void => {
    if (shockGroup) {
      shockGroup.hidden = view !== 'ports';
    }
  };

  const plainModeLabel = (mode: string): string => {
    if (mode === 'Marine') return 'Ocean';
    if (mode === 'Road') return 'Truck';
    if (mode === 'Other') return 'Pipeline/Other';
    return mode;
  };

  const modeColor = (mode: string): string => {
    const palette = rt.getPalette();
    if (mode === 'Marine') return palette.teal;
    if (mode === 'Road') return palette.accent;
    if (mode === 'Air') return palette.ochre;
    if (mode === 'Rail') return palette.slate;
    return withAlpha(palette.muted, 0.72);
  };

  const drawGeometryView = (w: number, h: number): void => {
    const palette = rt.getPalette();
    const compact = w < 620;
    const padX = compact ? 12 : 20;
    const padTop = 10;
    let activeTip: TooltipSpec | null = null;

    // Top 3 crisp KPI cards inside canvas
    const ytdPct = meta?.tradeYtdYoyPct ?? 13.95;
    const latestB = ((meta?.latestMarineValueM ?? 36200.5) / 1000).toFixed(1);
    const ratio = meta?.marineRowUsRatio ?? 5.87;
    const rowT = ((meta?.marineRowTotalM ?? 2484678.4) / 1_000_000).toFixed(2);
    const usB = ((meta?.marineUsTotalM ?? 423509.3) / 1000).toFixed(1);
    const railK = (meta?.intermodalLatestTeuK ?? 353.4).toFixed(1);
    const westPct = (meta?.intermodalWesternSharePct ?? 57.9).toFixed(1);

    const kpis = [
      {
        title: compact ? '2026 Ocean' : '2026 Ocean Trade',
        val: `+${ytdPct.toFixed(2)}%`,
        sub: `Oct 2026: $${latestB}B`,
        col: palette.teal,
      },
      {
        title: compact ? 'Overseas Sea' : 'Overseas vs. U.S. Sea Share',
        val: `${ratio.toFixed(2)}x`,
        sub: `$${rowT}T vs. $${usB}B`,
        col: palette.accent,
      },
      {
        title: 'Rail Containers',
        val: `${railK}k`,
        sub: `${westPct}% Western · Sep 2026`,
        col: palette.slate,
      },
    ];

    const kpiGap = compact ? 6 : 12;
    const kpiH = compact ? 48 : 54;
    const kpiW = (w - padX * 2 - kpiGap * 2) / 3;

    kpis.forEach((k, i) => {
      const kx = padX + i * (kpiW + kpiGap);
      drawRoundedRect(ctx, kx, padTop, kpiW, kpiH, 6);
      ctx.fillStyle = palette.surface;
      ctx.fill();
      ctx.strokeStyle = palette.rule;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = k.col;
      ctx.fillRect(kx, padTop + 4, 3, kpiH - 8);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `600 ${compact ? 8 : 9.2}px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.fillText(k.title, kx + 9, padTop + 6, kpiW - 14);

      ctx.font = `700 ${compact ? 12.5 : 15}px ${FONT_MONO}`;
      ctx.fillStyle = k.col;
      ctx.fillText(k.val, kx + 9, padTop + (compact ? 18 : 20), kpiW - 14);

      ctx.font = `500 ${compact ? 7.8 : 9}px ${FONT_MONO}`;
      ctx.fillStyle = palette.ink2;
      ctx.fillText(k.sub, kx + 9, padTop + (compact ? 34 : 38), kpiW - 14);
    });

    // Main split body: Left 54% (Mode Share), Right 46% (12-Month Ocean Seasonality)
    const bodyTop = padTop + kpiH + (compact ? 8 : 12);
    const bodyH = Math.max(120, h - bodyTop - 10);
    const splitGap = compact ? 8 : 16;

    const leftX = padX;
    const leftY = bodyTop;
    const leftW = compact ? w - padX * 2 : (w - padX * 2 - splitGap) * 0.54;
    const leftH = compact ? bodyH * 0.46 : bodyH;

    const rightX = compact ? padX : leftX + leftW + splitGap;
    const rightY = compact ? leftY + leftH + splitGap : bodyTop;
    const rightW = compact ? w - padX * 2 : w - padX * 2 - leftW - splitGap;
    const rightH = compact ? bodyH - leftH - splitGap : bodyH;

    // ---- LEFT PANEL: Horizontal 100%-stacked mode-share bars ----
    drawRoundedRect(ctx, leftX, leftY, leftW, leftH, 7);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `600 ${compact ? 9.2 : 10.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact
        ? 'Transport Mode Share · Overseas vs. U.S.'
        : 'How Goods Move: Overseas vs. United States (2017–2026)',
      leftX + 12,
      leftY + 10,
      leftW - 24,
    );

    const rows = multimodal
      ? [
          {
            title: 'Rest of World',
            totalStr: `$${(multimodal.row.totalM / 1_000_000).toFixed(2)}T`,
            modes: multimodal.row.byMode,
          },
          {
            title: 'United States',
            totalStr: `$${(multimodal.us.totalM / 1_000_000).toFixed(2)}T`,
            modes: multimodal.us.byMode,
          },
        ]
      : [];

    const barPadX = 12;
    const barW = leftW - barPadX * 2;
    const barH = compact ? 22 : clamp(leftH * 0.16, 26, 36);
    const firstBarY = leftY + (compact ? 42 : 56);
    const barGapY = compact ? barH + 26 : Math.min(82, (leftH - 102) * 0.52);

    rows.forEach((row, rIdx) => {
      const by = firstBarY + rIdx * barGapY;
      ctx.font = `600 ${compact ? 9.5 : 11}px ${FONT_SANS}`;
      ctx.fillStyle = palette.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(row.title, leftX + barPadX, by - 5);

      ctx.font = `600 ${compact ? 9 : 10}px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'right';
      ctx.fillText(`${row.totalStr} total`, leftX + leftW - barPadX, by - 5);

      let cursorX = leftX + barPadX;
      row.modes.forEach((seg, sIdx) => {
        const segW = Math.max(2, (seg.sharePct / 100) * barW);
        const isHov =
          pointer.active &&
          pointer.x >= cursorX &&
          pointer.x <= cursorX + segW &&
          pointer.y >= by &&
          pointer.y <= by + barH;

        ctx.fillStyle = modeColor(seg.mode);
        ctx.globalAlpha = isHov ? 1 : 0.88;
        ctx.fillRect(
          cursorX,
          by,
          Math.max(1, segW - (sIdx < row.modes.length - 1 ? 1.5 : 0)),
          barH,
        );
        ctx.globalAlpha = 1;

        if (isHov) {
          ctx.strokeStyle = palette.ink;
          ctx.lineWidth = 1.6;
          ctx.strokeRect(cursorX + 0.5, by + 0.5, Math.max(1, segW - 1), barH - 1);
          const pName = plainModeLabel(seg.mode);
          if (statusEl) {
            statusEl.textContent = `${row.title} (${pName}): ${seg.sharePct.toFixed(1)}% · Total $${(seg.totalM / 1000).toFixed(1)}B CAD (Exports $${(seg.exportM / 1000).toFixed(1)}B / Imports $${(seg.importM / 1000).toFixed(1)}B).`;
          }
          activeTip = {
            x: pointer.x,
            y: pointer.y,
            title: `${row.title} · ${pName}`,
            lines: [
              `Mode share: ${seg.sharePct.toFixed(1)}%`,
              `Total CAD:  $${(seg.totalM / 1000).toFixed(1)}B`,
              `Exports:    $${(seg.exportM / 1000).toFixed(1)}B`,
              `Imports:    $${(seg.importM / 1000).toFixed(1)}B`,
            ],
            accentColor: modeColor(seg.mode),
          };
        }

        if (segW >= 42) {
          ctx.font = `600 ${compact ? 8.5 : 9.5}px ${FONT_MONO}`;
          ctx.fillStyle = palette.isDark && seg.mode !== 'Rail' ? palette.bg : palette.surface;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const lbl =
            segW >= 82
              ? `${plainModeLabel(seg.mode)} ${seg.sharePct.toFixed(1)}%`
              : `${seg.sharePct.toFixed(0)}%`;
          ctx.fillText(lbl, cursorX + segW * 0.5, by + barH * 0.5);
        }

        cursorX += segW;
      });
    });

    // Mode legend at bottom of left panel
    const legendItems = [
      { label: 'Ocean', col: palette.teal },
      { label: 'Truck', col: palette.accent },
      { label: 'Air', col: palette.ochre },
      { label: 'Rail', col: palette.slate },
      { label: 'Pipeline/Other', col: withAlpha(palette.muted, 0.72) },
    ];
    const legY = leftY + leftH - (compact ? 14 : 20);
    let lx = leftX + barPadX;
    ctx.font = `500 ${compact ? 8.2 : 9.2}px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const item of legendItems) {
      const itemW = ctx.measureText(item.label).width + 20;
      if (lx + itemW > leftX + leftW - 8) break;
      ctx.fillStyle = item.col;
      ctx.fillRect(lx, legY - 4, 8, 8);
      ctx.fillStyle = palette.ink2;
      ctx.fillText(item.label, lx + 12, legY);
      lx += itemW + 6;
    }

    // ---- RIGHT PANEL: 12-Month Ocean Trade Seasonality Curve ----
    drawRoundedRect(ctx, rightX, rightY, rightW, rightH, 7);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `600 ${compact ? 9.2 : 10.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact ? '12-Mo Ocean Seasonality ($B)' : '12-Month Ocean Trade Seasonality (CAD $B/mo)',
      rightX + 12,
      rightY + 10,
      rightW - 24,
    );

    const fromRow = heatmap?.find((c) => c.shortName === 'From RoW')?.byMonthM ?? [];
    const toRow = heatmap?.find((c) => c.shortName === 'To RoW')?.byMonthM ?? [];
    const toUs = heatmap?.find((c) => c.shortName === 'To US')?.byMonthM ?? [];
    const fromUs = heatmap?.find((c) => c.shortName === 'From US')?.byMonthM ?? [];
    const usCombined = Array.from({ length: 12 }, (_, m) => (toUs[m] ?? 0) + (fromUs[m] ?? 0));

    const rPadL = 38;
    const rPadR = 14;
    const rPadT = compact ? 28 : 34;
    const rPadB = compact ? 26 : 44;
    const rPlotW = Math.max(80, rightW - rPadL - rPadR);
    const rPlotH = Math.max(54, rightH - rPadT - rPadB);
    const maxB = 15; // CAD billions

    const mapMX = (m: number): number => rightX + rPadL + (m / 11) * rPlotW;
    const mapMY = (valM: number): number => rightY + rPadT + rPlotH - (valM / 1000 / maxB) * rPlotH;

    // Shaded Feb winter dip & Aug-Oct fall peak
    const febX = mapMX(1);
    const colW = rPlotW / 11;
    ctx.fillStyle = withAlpha(palette.slate, palette.isDark ? 0.14 : 0.08);
    ctx.fillRect(febX - colW * 0.42, rightY + rPadT, colW * 0.84, rPlotH);

    const augX = mapMX(7) - colW * 0.35;
    const octX = mapMX(9) + colW * 0.35;
    ctx.fillStyle = withAlpha(palette.teal, palette.isDark ? 0.14 : 0.08);
    ctx.fillRect(augX, rightY + rPadT, octX - augX, rPlotH);

    // Y gridlines ($0, $5B, $10B, $15B)
    for (const bTick of [0, 5, 10, 15]) {
      const gy = mapMY(bTick * 1000);
      ctx.strokeStyle = bTick === 0 ? palette.ruleStrong : palette.rule;
      ctx.lineWidth = bTick === 0 ? 1 : 0.7;
      ctx.beginPath();
      ctx.moveTo(rightX + rPadL, gy);
      ctx.lineTo(rightX + rPadL + rPlotW, gy);
      ctx.stroke();

      ctx.font = `500 8.5px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(bTick === 0 ? '$0' : `$${bTick}B`, rightX + rPadL - 5, gy);
    }

    // Annotations for Feb dip & Aug-Oct peak
    if (!compact) {
      ctx.font = `600 8.5px ${FONT_MONO}`;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'center';
      ctx.fillStyle = palette.slate;
      ctx.fillText('Feb dip', febX, rightY + rPadT + 3);
      ctx.fillStyle = palette.teal;
      ctx.fillText('Aug–Oct peak', (augX + octX) * 0.5, rightY + rPadT + 3);
    }

    const seasonSeries = [
      { id: 0, name: 'Overseas Imports', vals: fromRow, col: palette.teal },
      { id: 1, name: 'Overseas Exports', vals: toRow, col: palette.accent },
      { id: 2, name: 'U.S. Ocean', vals: usCombined, col: palette.slate },
    ];

    const isSeasonHover =
      pointer.active &&
      pointer.x >= rightX + rPadL - 6 &&
      pointer.x <= rightX + rPadL + rPlotW + 6 &&
      pointer.y >= rightY + rPadT - 6 &&
      pointer.y <= rightY + rPadT + rPlotH + 10;

    let hoveredMIdx: number | null = null;
    let focusedSeries: number | null = null;
    if (isSeasonHover) {
      hoveredMIdx = clamp(Math.round(((pointer.x - (rightX + rPadL)) / rPlotW) * 11), 0, 11);
      let bestDist = Number.POSITIVE_INFINITY;
      for (const s of seasonSeries) {
        const val = s.vals[hoveredMIdx] ?? 0;
        const dist = Math.abs(pointer.y - mapMY(val));
        if (dist < bestDist) {
          bestDist = dist;
          focusedSeries = s.id;
        }
      }
    }

    const drawSeries = (vals: number[], col: string, lineWidth: number, alpha: number): void => {
      if (vals.length === 0) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      vals.forEach((v, m) => {
        const x = mapMX(m);
        const y = mapMY(v);
        if (m === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = col;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
      ctx.restore();
    };

    for (const s of seasonSeries) {
      if (focusedSeries !== null && s.id === focusedSeries) continue;
      drawSeries(
        s.vals,
        s.col,
        focusedSeries === null ? 2.1 : 1.6,
        focusedSeries === null ? 1 : 0.45,
      );
    }
    if (focusedSeries !== null) {
      const focused = seasonSeries[focusedSeries];
      if (focused) {
        drawSeries(focused.vals, focused.col, 2.8, 1);
      }
    }

    // X month ticks
    for (let m = 0; m < 12; m += 1) {
      if (compact && m % 2 !== 0 && m !== 1 && m !== 9) continue;
      ctx.font = `500 8.5px ${FONT_MONO}`;
      ctx.fillStyle = m === 1 || (m >= 7 && m <= 9) ? palette.ink : palette.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(MONTH_NAMES[m] ?? '', mapMX(m), rightY + rPadT + rPlotH + 5);
    }

    // Series legend at bottom of right panel
    if (!compact) {
      const sLegY = rightY + rightH - 13;
      const sItems = [
        { label: 'Overseas Imports ($12.2B)', col: palette.teal },
        { label: 'Overseas Exports ($8.8B)', col: palette.accent },
        { label: 'U.S. Ocean ($3.6B)', col: palette.slate },
      ];
      let sx = rightX + 12;
      ctx.font = `500 8.3px ${FONT_MONO}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (const s of sItems) {
        const sw = ctx.measureText(s.label).width + 16;
        if (sx + sw > rightX + rightW - 6) break;
        ctx.fillStyle = s.col;
        ctx.fillRect(sx, sLegY - 2, 8, 3);
        ctx.fillStyle = palette.ink2;
        ctx.fillText(s.label, sx + 11, sLegY);
        sx += sw + 6;
      }
    }

    // Hover interaction on seasonality chart
    if (hoveredMIdx !== null && focusedSeries !== null) {
      const mIdx = hoveredMIdx;
      const hx = mapMX(mIdx);
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, rightY + rPadT);
      ctx.lineTo(hx, rightY + rPadT + rPlotH);
      ctx.stroke();
      ctx.setLineDash([]);

      const focused = seasonSeries[focusedSeries] ?? seasonSeries[0];
      const otherSeries = seasonSeries.filter((s) => s.id !== focused?.id);

      for (const s of otherSeries) {
        const py = mapMY(s.vals[mIdx] ?? 0);
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(hx, py, 3.2, 0, TWO_PI);
        ctx.fillStyle = palette.surface;
        ctx.fill();
        ctx.strokeStyle = s.col;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      if (focused) {
        const fy = mapMY(focused.vals[mIdx] ?? 0);
        // Subtle outer halo
        ctx.beginPath();
        ctx.arc(hx, fy, 10, 0, TWO_PI);
        ctx.fillStyle = withAlpha(focused.col, palette.isDark ? 0.28 : 0.2);
        ctx.fill();

        // Bold ringed marker
        ctx.beginPath();
        ctx.arc(hx, fy, 6, 0, TWO_PI);
        ctx.fillStyle = focused.col;
        ctx.fill();
        ctx.strokeStyle = palette.surface;
        ctx.lineWidth = 2;
        ctx.stroke();

        const impVal = fromRow[mIdx] ?? 0;
        const expVal = toRow[mIdx] ?? 0;
        const usVal = usCombined[mIdx] ?? 0;
        const mName = MONTH_NAMES[mIdx] ?? '';
        if (statusEl) {
          statusEl.textContent = `${mName} average ocean trade (${focused.name}): Overseas imports $${(impVal / 1000).toFixed(2)}B · Overseas exports $${(expVal / 1000).toFixed(2)}B · U.S. ocean $${(usVal / 1000).toFixed(2)}B CAD.`;
        }
        const focusedVal = focused.vals[mIdx] ?? 0;
        activeTip = {
          x: pointer.x,
          y: pointer.y,
          title: `${mName} · ${focused.name}`,
          lines: [
            `▸ ${focused.name}: $${(focusedVal / 1000).toFixed(2)}B`,
            ...otherSeries.map((s) => `  ${s.name}: $${((s.vals[mIdx] ?? 0) / 1000).toFixed(2)}B`),
            mIdx === 1
              ? 'Annual winter trough'
              : mIdx >= 7 && mIdx <= 9
                ? 'Peak fall shipping window'
                : '2017–2026 monthly avg',
          ],
          accentColor: focused.col,
        };
      }
    }

    if (activeTip) {
      drawTooltip(ctx, activeTip, w, h);
    }
  };

  const drawPortsView = (w: number, h: number): void => {
    const palette = rt.getPalette();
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

    ctx.font = `600 ${compact ? 9.5 : 11}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact
        ? '4-Port Containers (k) · 6-Mo Forecast'
        : 'Canadian 4-Port Containers (thousands) · 12-Mo Trend & 6-Mo Forecast',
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

    // Wide forecast range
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

    // Likely forecast range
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

    // Observed monthly container volume line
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

    // 12-Month centered trend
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
      { idx: 45, val: 681.8, label: 'Oct 2020 Surge (681.8k)', col: palette.teal, above: true },
      {
        idx: 78,
        val: 419.4,
        label: 'Jul 2023 B.C. Strike (419.4k)',
        col: palette.accent,
        above: false,
      },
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
        ctx.font = `600 9.5px ${FONT_MONO}`;
        ctx.fillStyle = palette.ink;
        ctx.textAlign = pin.idx > 65 ? 'right' : 'left';
        ctx.textBaseline = pin.above ? 'bottom' : 'top';
        ctx.fillText(pin.label, pin.idx > 65 ? px - 8 : px + 8, pin.above ? py - 7 : py + 8);
      }
    }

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
          statusEl.textContent = `${date}: ${tot.toFixed(1)}k containers (Import ${imp.toFixed(1)}k / Export ${exp.toFixed(1)}k${res !== null && res !== undefined ? ` · ${res >= 0 ? '+' : ''}${res.toFixed(1)}k vs. seasonal norm` : ''})`;
        }
        drawTooltip(
          ctx,
          {
            x: pointer.x,
            y: pointer.y,
            title: `${date} · 4-Port Containers`,
            lines: [
              `Total:   ${tot.toFixed(1)}k containers`,
              `Imp/Exp: ${imp.toFixed(1)}k / ${exp.toFixed(1)}k (net ${net >= 0 ? '+' : ''}${net.toFixed(1)}k)`,
              `Trend:   ${trend !== null && trend !== undefined ? `${trend.toFixed(1)}k` : 'edge window'}`,
              `vs. seasonal norm: ${res !== null && res !== undefined ? `${res >= 0 ? '+' : ''}${res.toFixed(1)}k` : 'n/a'}`,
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
            statusEl.textContent = `${f.date} (+${f.horizon} mo forecast): ${f.point.toFixed(1)}k containers · Likely range ${f.lo80.toFixed(0)}k–${f.hi80.toFixed(0)}k`;
          }
          drawTooltip(
            ctx,
            {
              x: pointer.x,
              y: pointer.y,
              title: `${f.date} · +${f.horizon} Mo Forecast`,
              lines: [
                `Forecast:     ${f.point.toFixed(1)}k containers`,
                `Likely range: ${f.lo80.toFixed(1)}k – ${f.hi80.toFixed(1)}k`,
                `Wide range:   ${f.lo95.toFixed(1)}k – ${f.hi95.toFixed(1)}k`,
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

  const draw = (): void => {
    const palette = rt.getPalette();
    const { width: w, height: h } = sizeCanvasToBox(rawCanvas, ctx);
    if (w === 0) return;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.well;
    ctx.fillRect(0, 0, w, h);

    if (view === 'geometry') {
      drawGeometryView(w, h);
    } else {
      drawPortsView(w, h);
    }
  };

  viewBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.freightView as 'geometry' | 'ports' | undefined;
      if (!next) return;
      view = next;
      viewBtns.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      syncShockVisibility();
      if (statusEl) {
        statusEl.textContent =
          view === 'geometry'
            ? 'Hover any mode bar or seasonality month to compare overseas vs. U.S. shipping corridors.'
            : 'Hover any month to inspect container volume, imports vs. exports, seasonal shocks, and forecast ranges.';
      }
      draw();
    });
  });

  shockBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = btn.dataset.freightShock as 'all' | 'peak-2020' | 'strike-2023' | undefined;
      if (!s) return;
      shockMode = s;
      shockBtns.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      if (statusEl) {
        statusEl.textContent =
          s === 'peak-2020'
            ? 'Highlighted: Oct 2020 pandemic import surge (681.8k containers, +64.2k vs. seasonal norm).'
            : s === 'strike-2023'
              ? 'Highlighted: Jul 2023 13-day B.C. port strike (419.4k containers, -74.0k vs. seasonal norm).'
              : 'Hover any month to inspect container volume, imports vs. exports, seasonal shocks, and forecast ranges.';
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
  rt.registerCanvas({ draw });
  syncShockVisibility();
  draw();
}

// ============================================================================
// CARD 04: Civic AI / Open Data Assistant (5-Step Plain-English Trace + Proof)
// ============================================================================

function initCkanCanvas(ckan: AtlasPayload['ckan'], rt: AtlasRuntimeContext): void {
  const rawCanvas = document.getElementById('atlas-canvas-ckan');
  if (!(rawCanvas instanceof HTMLCanvasElement)) return;
  const ctx = rawCanvas.getContext('2d');
  if (!ctx) return;

  const {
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
    FONT_MONO,
    FONT_SANS,
    TWO_PI,
  } = rt;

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
    playBtn.setAttribute(
      'aria-label',
      paused ? 'Play civic lookup trace' : 'Pause civic lookup trace',
    );
    playBtn.textContent = paused ? 'Play' : 'Pause';
  };

  const draw = (): void => {
    const palette = rt.getPalette();
    const { width: w, height: h } = sizeCanvasToBox(rawCanvas, ctx);
    if (w === 0) return;

    const sc = ckan[scenarioId];
    const compact = w < 600;
    const padX = compact ? 12 : 22;
    const padY = 12;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.well;
    ctx.fillRect(0, 0, w, h);

    let activeTip: TooltipSpec | null = null;

    // ---- 1. Top Plain-English Citizen Question Ribbon ----
    const questionText =
      sc.id === 'rentsafe'
        ? '"How many private apartment buildings were inspected in Spadina-Fort York, and what are the tenant notice rules?"'
        : '"Which registered short-term rental apartments are in University-Rosedale, and how are hosts inspected?"';

    ctx.font = `500 ${compact ? 10 : 11.5}px ${FONT_SANS}`;
    const tagW = compact ? 58 : 74;
    const qLines = wrapCanvasText(ctx, questionText, w - padX * 2 - tagW - 26).slice(0, 2);
    const ribbonH = Math.max(compact ? 36 : 38, qLines.length * (compact ? 13 : 15) + 14);

    drawRoundedRect(ctx, padX, padY, w - padX * 2, ribbonH, 6);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = palette.ruleStrong;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Accent tag pill
    drawRoundedRect(ctx, padX + 8, padY + (ribbonH - 20) * 0.5, tagW, 20, 4);
    ctx.fillStyle = palette.accentSoft;
    ctx.fill();
    ctx.font = `700 ${compact ? 8 : 9}px ${FONT_MONO}`;
    ctx.fillStyle = palette.accentText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('QUESTION', padX + 8 + tagW * 0.5, padY + ribbonH * 0.5);

    ctx.font = `500 ${compact ? 9.8 : 11.2}px ${FONT_SANS}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const qStartY = padY + (ribbonH - qLines.length * (compact ? 13 : 15)) * 0.5;
    qLines.forEach((line, idx) => {
      ctx.fillText(line, padX + tagW + 18, qStartY + idx * (compact ? 13 : 15));
    });

    // ---- 2. Middle 5-Step Plain-English Chain-of-Thought Trace (8.0s cycle) ----
    const exactVerified =
      sc.filtersCountVerified !== false && sc.filterVsQ.filtersCountVerified !== false;
    const stages = [
      {
        step: '01',
        title: 'Ask',
        stat: 'Plain English',
        tip: [
          'Citizen asks a question in everyday words',
          'No database code or city jargon required',
          'Assistant plans read-only verification steps',
        ],
      },
      {
        step: '02',
        title: 'Find City File',
        stat: `${sc.searchHitCount} files`,
        tip: [
          `Searches City of Toronto catalog for "${sc.searchQuery}"`,
          `Finds ${sc.searchHitCount} relevant public datasets`,
          'Strictly read-only access to public records',
        ],
      },
      {
        step: '03',
        title: 'Check Columns',
        stat: `${sc.schemaFieldCount} columns`,
        tip: [
          `Reads exact table headers (${sc.schemaFieldCount} columns)`,
          'Confirms exact ward & building type column names',
          'Avoids guessing column spelling blindly',
        ],
      },
      {
        step: '04',
        title: 'Filter Exact Rows',
        stat: exactVerified
          ? `${sc.filterVsQ.filtersTotal} exact`
          : `${sc.totalRecords.toLocaleString('en-US')} active`,
        tip: exactVerified
          ? [
              'Filters by exact Ward + Property Type columns',
              `Returns ${sc.filterVsQ.filtersTotal} verified apartment inspections`,
              'Prevents 0-row errors from plain keyword search',
            ]
          : [
              'Filters by exact Ward + Property Type columns',
              `Checks ${sc.totalRecords.toLocaleString('en-US')} active registry rows`,
              'Avoids silent 0-row keyword misses',
            ],
      },
      {
        step: '05',
        title: 'Cite Bylaw Rules',
        stat: `${sc.docChunkCount} rules`,
        tip: [
          `Checks ${sc.docChunkCount} official Toronto bylaw excerpts`,
          'Only fetches public city web pages',
          'Returns answer with direct source links',
        ],
      },
    ];

    const traceTop = padY + ribbonH + (compact ? 10 : 14);
    const boxGap = compact ? 6 : 18;
    const nodeW = (w - padX * 2 - boxGap * (stages.length - 1)) / stages.length;
    const nodeH = compact ? 64 : 78;
    const activeStageIdx = Math.floor(phase * stages.length) % stages.length;

    // Edges + animated dot traveling across the active connector
    for (let i = 0; i < stages.length - 1; i += 1) {
      const x1 = padX + i * (nodeW + boxGap) + nodeW;
      const x2 = x1 + boxGap;
      const yMid = traceTop + nodeH * 0.5;

      ctx.strokeStyle = i < activeStageIdx ? palette.teal : palette.ruleStrong;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, yMid);
      ctx.lineTo(x2, yMid);
      ctx.stroke();

      if (i === activeStageIdx) {
        const localP = (phase * stages.length) % 1;
        const px = x1 + localP * (x2 - x1);
        ctx.beginPath();
        ctx.arc(px, yMid, 4, 0, TWO_PI);
        ctx.fillStyle = palette.accent;
        ctx.fill();
        ctx.strokeStyle = palette.surface;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    stages.forEach((st, i) => {
      const nx = padX + i * (nodeW + boxGap);
      const isHov =
        pointer.active &&
        pointer.x >= nx &&
        pointer.x <= nx + nodeW &&
        pointer.y >= traceTop &&
        pointer.y <= traceTop + nodeH;
      const isPulse = activeStageIdx === i;

      drawRoundedRect(ctx, nx, traceTop, nodeW, nodeH, 6);
      ctx.fillStyle = isHov ? palette.accentSoft : palette.surface;
      ctx.fill();
      ctx.strokeStyle = isHov || isPulse ? palette.accent : palette.ruleStrong;
      ctx.lineWidth = isHov || isPulse ? 1.8 : 1.05;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `700 ${compact ? 8.5 : 9.5}px ${FONT_MONO}`;
      ctx.fillStyle = isPulse ? palette.accentText : palette.muted;
      ctx.fillText(st.step, nx + (compact ? 6 : 10), traceTop + (compact ? 6 : 9));

      ctx.font = `600 ${compact ? 9.5 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = palette.ink;
      ctx.fillText(
        st.title,
        nx + (compact ? 6 : 10),
        traceTop + (compact ? 19 : 25),
        nodeW - (compact ? 10 : 16),
      );

      ctx.font = `600 ${compact ? 8.2 : 9.8}px ${FONT_MONO}`;
      ctx.fillStyle = palette.teal;
      ctx.fillText(
        st.stat,
        nx + (compact ? 6 : 10),
        traceTop + (compact ? 42 : 52),
        nodeW - (compact ? 10 : 16),
      );

      if (isHov) {
        if (statusEl) {
          statusEl.textContent = `Step ${st.step} (${st.title}): ${st.tip[0]}`;
        }
        activeTip = {
          x: pointer.x,
          y: pointer.y,
          title: `Step ${st.step} · ${st.title}`,
          lines: st.tip,
          accentColor: palette.accent,
        };
      }
    });

    // ---- 3. Bottom Two Side-by-Side Proof Panels ----
    const botTop = traceTop + nodeH + (compact ? 10 : 14);
    const botH = Math.max(108, h - botTop - 10);
    const splitGap = compact ? 10 : 18;
    const panelW = compact ? w - padX * 2 : (w - padX * 2 - splitGap) * 0.5;

    // Left Card: Trimming City File Clutter
    drawRoundedRect(ctx, padX, botTop, panelW, botH, 7);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1;
    ctx.stroke();

    const savePct = Math.round((1 - sc.compactPayloadChars / sc.rawPayloadChars) * 100);
    if (summaryEl) {
      summaryEl.textContent = `-${savePct}% smaller city files · 8 read-only tools`;
    }

    ctx.font = `600 ${compact ? 9.8 : 11}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`Trimming City File Clutter (-${savePct}%)`, padX + 14, botTop + 9, panelW - 28);

    const barMaxW = panelW - 28;
    const compactW = Math.max(24, (sc.compactPayloadChars / sc.rawPayloadChars) * barMaxW);
    const footY = botTop + botH - 12;
    const avail = Math.max(44, footY - (botTop + 26) - 6);
    const barH = clamp(Math.floor((avail - 30) / 2), 10, 15);
    const rowGap = Math.max(18, Math.floor((avail - barH * 2) * 0.55));
    const row1Y = botTop + 38;
    const row2Y = row1Y + barH + rowGap;

    ctx.font = `500 ${compact ? 8.8 : 9.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.muted;
    ctx.fillText(
      `Original city file · ${sc.rawPayloadChars.toLocaleString('en-US')} characters`,
      padX + 14,
      row1Y - 12,
      barMaxW,
    );
    ctx.fillStyle = withAlpha(palette.slate, palette.isDark ? 0.45 : 0.35);
    drawRoundedRect(ctx, padX + 14, row1Y, barMaxW, barH, 4);
    ctx.fill();

    ctx.fillStyle = palette.teal;
    ctx.fillText(
      `Cleaned summary for AI · ${sc.compactPayloadChars.toLocaleString('en-US')} characters`,
      padX + 14,
      row2Y - 12,
      barMaxW,
    );
    drawRoundedRect(ctx, padX + 14, row2Y, compactW, barH, 4);
    ctx.fill();

    const savedChars = sc.rawPayloadChars - sc.compactPayloadChars;
    ctx.font = `500 ${compact ? 8.5 : 9.2}px ${FONT_MONO}`;
    ctx.fillStyle = palette.muted;
    ctx.textBaseline = 'bottom';
    ctx.fillText(
      compact
        ? `Removed ${sc.rawPackageExtraFieldCount} unused fields · Read-only`
        : `Trimmed ${savedChars.toLocaleString('en-US')} chars · ${sc.rawPackageExtraFieldCount} unused portal fields removed`,
      padX + 14,
      footY,
      barMaxW,
    );
    ctx.textBaseline = 'top';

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
        title: `Trimming City File Clutter · ${sc.label}`,
        lines: [
          `Original city file:     ${sc.rawPayloadChars.toLocaleString('en-US')} chars`,
          `Cleaned summary for AI: ${sc.compactPayloadChars.toLocaleString('en-US')} chars`,
          `Space saved:            ${savePct}% smaller`,
          `Drops ${sc.rawPackageExtraFieldCount} unused portal fields automatically`,
        ],
        accentColor: palette.teal,
      };
    }

    // Right Card: Why Exact Column Lookup Beats Keyword Search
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
      ctx.fillText(
        'Why Exact Column Lookup Beats Keyword Search',
        rx + 14,
        botTop + 9,
        panelW - 28,
      );

      const qBars = exactVerified
        ? [
            {
              label: 'Exact filter: Private apartments in ward',
              val: sc.filterVsQ.filtersTotal,
              max: 120,
              note: `${sc.filterVsQ.filtersTotal} verified`,
              col: palette.teal,
            },
            {
              label: 'Broad ward keyword',
              val: sc.filterVsQ.wardOnlyTotal ?? 118,
              max: 120,
              note: `${sc.filterVsQ.wardOnlyTotal ?? 118} mixed`,
              col: palette.ochre,
            },
            {
              label: 'Combined keyword search',
              val: sc.filterVsQ.fullTextTotal,
              max: 120,
              note: '0 missed',
              col: palette.accent,
            },
          ]
        : [
            {
              label: 'Exact column filter (ward + apartment type)',
              val: 1,
              max: 1,
              note: `Verified match (${sc.totalRecords.toLocaleString('en-US')} active)`,
              col: palette.teal,
            },
            {
              label: 'Combined keyword search',
              val: sc.filterVsQ.fullTextTotal,
              max: 1,
              note: '0 missed',
              col: palette.accent,
            },
          ];

      const qInnerW = panelW - 28;
      const rightLabelReserve = exactVerified ? 92 : 186;
      const barTrackW = Math.max(74, qInnerW - rightLabelReserve);
      const qTop = botTop + 26;
      const qAvail = Math.max(54, botH - 32);
      const qStep = qAvail / qBars.length;
      const qBarH = clamp(Math.floor(qStep - 15), 8, 12);

      qBars.forEach((qb, idx) => {
        const qy = qTop + idx * qStep;
        ctx.font = `500 9.4px ${FONT_SANS}`;
        ctx.fillStyle = palette.ink2;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(qb.label, rx + 14, qy, qInnerW);

        const trackY = qy + 12;
        const bw = qb.val === 0 ? 6 : Math.max(18, (qb.val / qb.max) * barTrackW);
        ctx.fillStyle = palette.well;
        drawRoundedRect(ctx, rx + 14, trackY, barTrackW, qBarH, 3);
        ctx.fill();

        ctx.fillStyle = qb.col;
        drawRoundedRect(ctx, rx + 14, trackY, bw, qBarH, 3);
        ctx.fill();

        ctx.font = `600 9.2px ${FONT_MONO}`;
        ctx.fillStyle = qb.col;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(qb.note, rx + panelW - 14, trackY + qBarH * 0.5);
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
          title: 'Exact Column Lookup vs. Keyword Search',
          lines: exactVerified
            ? [
                'Combined keyword search:  0 rows (missed)',
                'Broad ward keyword only:  118 mixed rows',
                'Exact column filter:      52 verified rows',
                'Reading column names first prevents silent zeros',
              ]
            : [
                'Combined keyword search:  0 rows (missed)',
                'Exact column filter:      Verified column match',
                `Full registry size:       ${sc.totalRecords.toLocaleString('en-US')} active listings`,
                'Reading column names first prevents silent zeros',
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
      phase = (phase + dt * 0.125) % 1;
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

  rt.registerCanvas({ draw });
  syncPlayBtn();
  draw();
  loop.sync();
}

// ============================================================================
// CARD 05: Retail BI — Split-Stage Executive Scorecard (Default) + All Groups
// ============================================================================

function initRetailCanvas(
  retail: NonNullable<AtlasPayload['retail']>,
  rt: AtlasRuntimeContext,
): void {
  const rawCanvas = document.getElementById('atlas-canvas-retail');
  if (!(rawCanvas instanceof HTMLCanvasElement)) return;
  const ctx = rawCanvas.getContext('2d');
  if (!ctx) return;

  const {
    clamp,
    withAlpha,
    drawRoundedRect,
    wrapCanvasText,
    drawTooltip,
    getCanvasPointer,
    sizeCanvasToBox,
    FONT_MONO,
    FONT_SANS,
    TWO_PI,
  } = rt;

  const { counts, turnoverEbitdaPearsonR, monthlyTurnover, cohorts } = retail;
  const viewBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-retail-view]'));
  const statusEl = document.querySelector<HTMLElement>('[data-retail-status]');

  let view: 'scorecard' | 'cohorts' = 'scorecard';
  let pointer = { x: 0, y: 0, active: false };

  const meanTurnover =
    monthlyTurnover.reduce((acc, row) => acc + row.meanVoluntaryTurnover, 0) /
    Math.max(1, monthlyTurnover.length);

  const bestCohort = cohorts.find((c) => c.id === 'best');
  const retainedCohort = cohorts.find((c) => c.id === 'retained_best');
  const topLeftCount = bestCohort?.count ?? 241;
  const topStayedCount = retainedCohort?.count ?? 155;
  const topTotalCount = topLeftCount + topStayedCount;
  const topLeftPct = (topLeftCount / Math.max(1, topTotalCount)) * 100;
  const topStayedPct = 100 - topLeftPct;

  const drawScorecardView = (w: number, h: number): void => {
    const palette = rt.getPalette();
    const compact = w < 620;
    const padX = compact ? 12 : 18;
    const padY = 12;
    const splitGap = compact ? 10 : 16;

    const leftX = padX;
    const leftY = padY;
    const leftW = compact ? w - padX * 2 : (w - padX * 2 - splitGap) * 0.58;
    const leftH = compact ? h * 0.52 - padY : h - padY * 2;

    const rightX = compact ? padX : leftX + leftW + splitGap;
    const rightY = compact ? leftY + leftH + splitGap : padY;
    const rightW = compact ? w - padX * 2 : w - padX * 2 - leftW - splitGap;
    const rightH = compact ? h - rightY - padY : h - padY * 2;

    let activeTip: TooltipSpec | null = null;

    // ---- LEFT STAGE: 22-Month Voluntary Staff Departure Trend ----
    drawRoundedRect(ctx, leftX, leftY, leftW, leftH, 7);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1;
    ctx.stroke();

    const tPadL = compact ? 38 : 46;
    const tPadR = 16;
    const tPadT = 34;
    const tPadB = 34;
    const plotW = Math.max(100, leftW - tPadL - tPadR);
    const plotH = Math.max(60, leftH - tPadT - tPadB);

    ctx.font = `600 ${compact ? 9.5 : 10.8}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact
        ? 'Monthly Staff Departures (%) · 591 Stores'
        : 'Monthly Voluntary Staff Departures (%) · 591 Stores',
      leftX + 12,
      leftY + 10,
      leftW - 24,
    );

    const minY = 0;
    const maxY = 8.8;
    const mapX = (idx: number): number =>
      leftX + tPadL + (idx / Math.max(1, monthlyTurnover.length - 1)) * plotW;
    const mapY = (val: number): number =>
      leftY + tPadT + plotH - ((val - minY) / (maxY - minY)) * plotH;

    // Shaded August bands behind Aug 2018 & Aug 2019
    const stepX = plotW / Math.max(1, monthlyTurnover.length - 1);
    monthlyTurnover.forEach((pt, idx) => {
      if (pt.month === 8) {
        const ax = mapX(idx);
        ctx.fillStyle = withAlpha(palette.accent, palette.isDark ? 0.16 : 0.11);
        ctx.fillRect(ax - stepX * 0.45, leftY + tPadT, stepX * 0.9, plotH);
      }
    });

    // Horizontal gridlines
    for (const v of [0, 2, 4, 6, 8]) {
      const gy = mapY(v);
      ctx.strokeStyle = v === 0 ? palette.ruleStrong : palette.rule;
      ctx.lineWidth = v === 0 ? 1.1 : 0.75;
      ctx.beginPath();
      ctx.moveTo(leftX + tPadL, gy);
      ctx.lineTo(leftX + tPadL + plotW, gy);
      ctx.stroke();

      ctx.font = `500 9px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${v}%`, leftX + tPadL - 6, gy);
    }

    // 22-month average dashed line
    const avgY = mapY(meanTurnover);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = palette.slate;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(leftX + tPadL, avgY);
    ctx.lineTo(leftX + tPadL + plotW, avgY);
    ctx.stroke();
    ctx.restore();

    // Area fill + curve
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

    // Hover detection on left trend
    let hoveredIdx: number | null = null;
    if (
      pointer.active &&
      pointer.x >= leftX + tPadL - 8 &&
      pointer.x <= leftX + tPadL + plotW + 8 &&
      pointer.y >= leftY + tPadT - 8 &&
      pointer.y <= leftY + tPadT + plotH + 8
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
      ctx.arc(x, y, isHov ? 5.6 : isAug ? 4.6 : 2.8, 0, TWO_PI);
      ctx.fillStyle = isAug ? palette.accent : palette.teal;
      ctx.fill();
      if (isAug || isHov) {
        ctx.strokeStyle = palette.surface;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      if (isAug) {
        ctx.font = `600 ${compact ? 8.2 : 9.2}px ${FONT_MONO}`;
        ctx.fillStyle = palette.accentText;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`Aug ${pt.year}: ${pt.meanVoluntaryTurnover.toFixed(2)}%`, x, y - 7);
      }

      const tickStep = compact ? 5 : 4;
      const isLast = idx === monthlyTurnover.length - 1;
      const showRegularTick = idx % tickStep === 0 && monthlyTurnover.length - 1 - idx >= 2;
      if (showRegularTick || isLast) {
        ctx.font = `500 8.5px ${FONT_MONO}`;
        ctx.fillStyle = palette.muted;
        ctx.textAlign = idx === 0 ? 'left' : isLast ? 'right' : 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(pt.label, x, leftY + tPadT + plotH + 7);
      }
    });

    // Left-aligned average label drawn after markers in open whitespace above Jan-Apr 2018
    const avgLabel = `Avg: ${meanTurnover.toFixed(2)}%`;
    ctx.font = `600 8.5px ${FONT_MONO}`;
    const avgLabelW = ctx.measureText(avgLabel).width;
    drawRoundedRect(ctx, leftX + tPadL + 2, avgY - 17, avgLabelW + 10, 14, 3);
    ctx.fillStyle = withAlpha(palette.surface, 0.94);
    ctx.fill();
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = palette.ink2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(avgLabel, leftX + tPadL + 7, avgY - 5);

    if (hoveredIdx !== null) {
      const pt = monthlyTurnover[hoveredIdx];
      if (pt) {
        const delta = pt.meanVoluntaryTurnover - meanTurnover;
        if (statusEl) {
          statusEl.textContent = `${pt.label}: ${pt.meanVoluntaryTurnover.toFixed(2)}% voluntary departures (${delta >= 0 ? '+' : ''}${delta.toFixed(2)} pts vs. 22-month avg) across ${counts.uniqueStores} stores.`;
        }
        activeTip = {
          x: pointer.x,
          y: pointer.y,
          title: `${pt.label}${pt.month === 8 ? ' · August Peak' : ''}`,
          lines: [
            `Staff departures: ${pt.meanVoluntaryTurnover.toFixed(2)}%`,
            `Vs. 22-month avg: ${delta >= 0 ? '+' : ''}${delta.toFixed(2)} pts`,
            `Store profit link: +${turnoverEbitdaPearsonR.toFixed(3)} (near zero)`,
          ],
          accentColor: pt.month === 8 ? palette.accent : palette.teal,
        };
      }
    }

    // ---- RIGHT STACK: Card 1 (Profit Gauge) & Card 2 (Top-Rated Retention Gap) ----
    const cardGap = compact ? 8 : 12;
    const rCard1X = rightX;
    const rCard1Y = rightY;
    const rCard1W = compact ? (rightW - cardGap) * 0.5 : rightW;
    const rCard1H = compact ? rightH : (rightH - cardGap) * 0.5;

    const rCard2X = compact ? rightX + rCard1W + cardGap : rightX;
    const rCard2Y = compact ? rightY : rightY + rCard1H + cardGap;
    const rCard2W = compact ? rightW - rCard1W - cardGap : rightW;
    const rCard2H = compact ? rightH : rightH - rCard1H - cardGap;

    // Right Top Card: Does Turnover Move Store Profit?
    const hovCard1 =
      pointer.active &&
      pointer.x >= rCard1X &&
      pointer.x <= rCard1X + rCard1W &&
      pointer.y >= rCard1Y &&
      pointer.y <= rCard1Y + rCard1H;

    drawRoundedRect(ctx, rCard1X, rCard1Y, rCard1W, rCard1H, 7);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = hovCard1 ? palette.accent : palette.rule;
    ctx.lineWidth = hovCard1 ? 1.5 : 1;
    ctx.stroke();

    const cPad = compact ? 10 : 14;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `600 ${compact ? 9 : 10.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.fillText(
      compact ? 'Turnover vs. Profit?' : 'Does Turnover Move Store Profit?',
      rCard1X + cPad,
      rCard1Y + 10,
      rCard1W - cPad * 2,
    );

    const gaugeX = rCard1X + cPad;
    const gaugeW = Math.max(60, rCard1W - cPad * 2);
    const gaugeY = rCard1Y + (compact ? 42 : Math.max(46, rCard1H * 0.34));
    const gaugeH = 8;

    drawRoundedRect(ctx, gaugeX, gaugeY, gaugeW, gaugeH, 4);
    ctx.fillStyle = palette.well;
    ctx.fill();

    // Center zero tick
    const zeroX = gaugeX + gaugeW * 0.5;
    ctx.strokeStyle = palette.ruleStrong;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(zeroX, gaugeY - 5);
    ctx.lineTo(zeroX, gaugeY + gaugeH + 5);
    ctx.stroke();

    // Terracotta diamond pin at +0.016
    const pinFrac = (turnoverEbitdaPearsonR + 1) / 2;
    const pinX = gaugeX + clamp(pinFrac, 0, 1) * gaugeW;
    const pinY = gaugeY + gaugeH * 0.5;
    ctx.save();
    ctx.translate(pinX, pinY);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(-5.5, -5.5, 11, 11);
    ctx.strokeStyle = palette.surface;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-5.5, -5.5, 11, 11);
    ctx.restore();

    // Pin value badge
    ctx.font = `700 ${compact ? 9 : 10}px ${FONT_MONO}`;
    ctx.fillStyle = palette.accentText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`+${turnoverEbitdaPearsonR.toFixed(3)}`, pinX, gaugeY - 7);

    // Scale labels (-1.0, 0.0 No link, +1.0)
    ctx.font = `500 ${compact ? 7.8 : 8.8}px ${FONT_MONO}`;
    ctx.fillStyle = palette.muted;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('-1.0', gaugeX, gaugeY + gaugeH + 6);
    ctx.textAlign = 'center';
    ctx.fillText('0.0 No link', zeroX, gaugeY + gaugeH + 6);
    ctx.textAlign = 'right';
    ctx.fillText('+1.0', gaugeX + gaugeW, gaugeY + gaugeH + 6);

    // Dynamically wrapped caption
    const capY = gaugeY + gaugeH + (compact ? 22 : 25);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `600 ${compact ? 9.5 : 11}px ${FONT_SANS}`;
    ctx.fillStyle = palette.ink;
    ctx.fillText('Near-zero profit link', rCard1X + cPad, capY, rCard1W - cPad * 2);

    ctx.font = `400 ${compact ? 8.6 : 10}px ${FONT_SANS}`;
    ctx.fillStyle = palette.ink2;
    const capLines = wrapCanvasText(
      ctx,
      'Blanket raises barely move profit; focus on August.',
      rCard1W - cPad * 2,
    );
    capLines.forEach((line, idx) => {
      const ly = capY + 16 + idx * (compact ? 11.5 : 13.5);
      if (ly + 11 <= rCard1Y + rCard1H - 4) {
        ctx.fillText(line, rCard1X + cPad, ly);
      }
    });

    if (hovCard1) {
      if (statusEl) {
        statusEl.textContent = `Store profit vs. turnover link: +${turnoverEbitdaPearsonR.toFixed(3)} across 13,002 store-months (near zero). Focus retention on August peaks.`;
      }
      activeTip = {
        x: pointer.x,
        y: pointer.y,
        title: 'Store Profit vs. Staff Turnover',
        lines: [
          `Measured link: +${turnoverEbitdaPearsonR.toFixed(3)} (scale -1 to +1)`,
          `Sample: ${counts.storeMonthObservations.toLocaleString('en-US')} store-months (${counts.uniqueStores} stores)`,
          'Across-the-board raises barely move store profit',
        ],
        accentColor: palette.accent,
      };
    }

    // Right Bottom Card: Top-Rated Staff Retention Gap (396)
    const hovCard2 =
      pointer.active &&
      pointer.x >= rCard2X &&
      pointer.x <= rCard2X + rCard2W &&
      pointer.y >= rCard2Y &&
      pointer.y <= rCard2Y + rCard2H;

    drawRoundedRect(ctx, rCard2X, rCard2Y, rCard2W, rCard2H, 7);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = hovCard2 ? palette.accent : palette.rule;
    ctx.lineWidth = hovCard2 ? 1.5 : 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `600 ${compact ? 9 : 10.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.fillText(
      compact
        ? `Top-Rated Gap (${topTotalCount})`
        : `Top-Rated Staff Retention Gap (${topTotalCount})`,
      rCard2X + cPad,
      rCard2Y + 10,
      rCard2W - cPad * 2,
    );

    const sBarX = rCard2X + cPad;
    const sBarW = Math.max(60, rCard2W - cPad * 2);
    const sBarY = rCard2Y + (compact ? 36 : Math.max(40, rCard2H * 0.28));
    const sBarH = compact ? 22 : 28;
    const leftSegW = (topLeftPct / 100) * sBarW;
    const rightSegW = sBarW - leftSegW;

    // Left Early (Terracotta)
    ctx.fillStyle = palette.accent;
    ctx.fillRect(sBarX, sBarY, Math.max(2, leftSegW - 1.5), sBarH);
    // Stayed (Teal)
    ctx.fillStyle = palette.teal;
    ctx.fillRect(sBarX + leftSegW, sBarY, Math.max(2, rightSegW), sBarH);

    ctx.font = `700 ${compact ? 8.5 : 9.8}px ${FONT_MONO}`;
    ctx.fillStyle = palette.isDark ? palette.bg : palette.surface;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (leftSegW >= 40) {
      ctx.fillText(`${topLeftPct.toFixed(1)}%`, sBarX + leftSegW * 0.5, sBarY + sBarH * 0.5);
    }
    if (rightSegW >= 36) {
      ctx.fillText(
        `${topStayedPct.toFixed(1)}%`,
        sBarX + leftSegW + rightSegW * 0.5,
        sBarY + sBarH * 0.5,
      );
    }

    // Labels directly beneath split bar
    const lblY = sBarY + sBarH + 7;
    ctx.font = `600 ${compact ? 8 : 9.2}px ${FONT_MONO}`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = palette.accentText;
    ctx.fillText(
      `${topLeftCount} Left Early · ${topLeftPct.toFixed(1)}%`,
      sBarX,
      lblY,
      sBarW * 0.6,
    );
    ctx.textAlign = 'right';
    ctx.fillStyle = palette.teal;
    ctx.fillText(
      `${topStayedCount} Stayed · ${topStayedPct.toFixed(1)}%`,
      sBarX + sBarW,
      lblY,
      sBarW * 0.48,
    );

    // Wrapped takeaway
    const takeY = lblY + (compact ? 16 : 20);
    ctx.textAlign = 'left';
    ctx.font = `500 ${compact ? 8.6 : 10}px ${FONT_SANS}`;
    ctx.fillStyle = palette.ink2;
    const takeLines = wrapCanvasText(
      ctx,
      '1.55x more top performers exited early than stayed.',
      rCard2W - cPad * 2,
    );
    takeLines.forEach((line, idx) => {
      const ly = takeY + idx * (compact ? 11.5 : 13.5);
      if (ly + 11 <= rCard2Y + rCard2H - 4) {
        ctx.fillText(line, rCard2X + cPad, ly);
      }
    });

    if (hovCard2) {
      if (statusEl) {
        statusEl.textContent = `Top-rated retention gap: ${topLeftCount} left early (${topLeftPct.toFixed(1)}%) vs. ${topStayedCount} stayed (${topStayedPct.toFixed(1)}%) — 1.55x more top performers exited early.`;
      }
      activeTip = {
        x: pointer.x,
        y: pointer.y,
        title: `Top-Rated Employees (${topTotalCount} Tracked)`,
        lines: [
          `Left early: ${topLeftCount} (${topLeftPct.toFixed(1)}%)`,
          `Stayed:     ${topStayedCount} (${topStayedPct.toFixed(1)}%)`,
          '1.55x more top performers left early than stayed',
        ],
        accentColor: palette.accent,
      };
    }

    if (activeTip) {
      drawTooltip(ctx, activeTip, w, h);
    }
  };

  const drawCohortsView = (w: number, h: number): void => {
    const palette = rt.getPalette();
    const compact = w < 620;
    const padL = compact ? 132 : 196;
    const padR = compact ? 42 : 90;
    const padT = 46;
    const padB = 52;
    const plotW = Math.max(90, w - padL - padR);
    const plotH = Math.max(100, h - padT - padB);
    const maxCount = 2000;

    ctx.font = `600 ${compact ? 10 : 11.5}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact
        ? `All Employee Groups (${counts.employeeRecords.toLocaleString('en-US')})`
        : `All Employee Groups (${counts.employeeRecords.toLocaleString('en-US')} Records · ${counts.uniqueStores} Stores)`,
      compact ? 12 : 20,
      10,
      w - 24,
    );

    const plainNames: Record<string, string> = {
      average: 'Mid-Band Staff',
      worst: 'Low-Rated High-Turnover',
      best: 'Top-Rated Early Exits',
      retained_best: 'Top-Rated Who Stayed',
    };
    const paletteByCohort = [palette.slate, palette.ochre, palette.accent, palette.teal];
    const rowStep = plotH / cohorts.length;
    const barH = Math.min(34, rowStep * 0.56);
    let hovIdx: number | null = null;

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
        pointer.x >= padL - 120 &&
        pointer.x <= padL + plotW + 60 &&
        pointer.y >= by - 6 &&
        pointer.y <= by + barH + 6
      ) {
        hovIdx = idx;
      }

      const displayLabel = plainNames[c.id] ?? c.label;
      ctx.font = `600 ${compact ? 9.5 : 11}px ${FONT_SANS}`;
      ctx.fillStyle = hovIdx === idx ? palette.ink : palette.ink2;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(displayLabel, padL - 12, cy);

      ctx.fillStyle = hovIdx === idx ? col : withAlpha(col, 0.86);
      drawRoundedRect(ctx, padL, by, bw, barH, 4);
      ctx.fill();

      ctx.font = `600 10px ${FONT_MONO}`;
      ctx.fillStyle = palette.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.count.toLocaleString('en-US'), padL + bw + 8, cy);
    });

    // Bottom highlight pill: 60.9% of top-rated staff left early
    const pillText = '60.9% of top-rated staff left early (241 exited vs. 155 stayed)';
    ctx.font = `600 ${compact ? 8.8 : 9.8}px ${FONT_MONO}`;
    const pillW = Math.min(w - 28, ctx.measureText(pillText).width + 22);
    const pillX = clamp(padL, 14, w - pillW - 14);
    const pillY = h - 26;
    drawRoundedRect(ctx, pillX, pillY, pillW, 20, 4);
    ctx.fillStyle = palette.accentSoft;
    ctx.fill();
    ctx.fillStyle = palette.accentText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, pillX + pillW * 0.5, pillY + 10, pillW - 10);

    if (hovIdx !== null) {
      const c = cohorts[hovIdx];
      if (c) {
        const displayLabel = plainNames[c.id] ?? c.label;
        if (statusEl) {
          statusEl.textContent = `${displayLabel} (${c.count.toLocaleString('en-US')} staff): ${c.detail}`;
        }
        drawTooltip(
          ctx,
          {
            x: pointer.x,
            y: pointer.y,
            title: displayLabel,
            lines: [`Headcount: ${c.count.toLocaleString('en-US')} employees`, c.detail],
            accentColor: paletteByCohort[hovIdx] ?? palette.teal,
          },
          w,
          h,
        );
      }
    }
  };

  const draw = (): void => {
    const palette = rt.getPalette();
    const { width: w, height: h } = sizeCanvasToBox(rawCanvas, ctx);
    if (w < 40 || h < 40) return;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.well;
    ctx.fillRect(0, 0, w, h);
    if (view === 'scorecard') {
      drawScorecardView(w, h);
    } else {
      drawCohortsView(w, h);
    }
  };

  viewBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const rawNext = btn.dataset.retailView;
      if (!rawNext) return;
      view = rawNext === 'cohorts' ? 'cohorts' : 'scorecard';
      viewBtns.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      if (statusEl) {
        statusEl.textContent =
          view === 'scorecard'
            ? 'Hover any month or scorecard panel to inspect August departure peaks, near-zero profit link (+0.016), and top-rated exits.'
            : 'Hover any employee group to inspect rating and early-departure patterns (60.9% of top-rated staff left early).';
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
  rt.registerCanvas({ draw });
  draw();
}

// ============================================================================
// CARD 06: Toronto Bike Thefts & Bike Share (Wards + Ridership & Premises)
// ============================================================================

function initBikesCanvas(bikes: AtlasPayload['bikes'], rt: AtlasRuntimeContext): void {
  const rawCanvas = document.getElementById('atlas-canvas-bikes');
  if (!(rawCanvas instanceof HTMLCanvasElement)) return;
  const ctx = rawCanvas.getContext('2d');
  if (!ctx) return;

  const {
    clamp,
    withAlpha,
    drawRoundedRect,
    drawTooltip,
    getCanvasPointer,
    sizeCanvasToBox,
    formatClockHour12,
    FONT_MONO,
    FONT_SANS,
    TWO_PI,
  } = rt;

  const { wards, theftsByHour, ridership } = bikes;
  const premises: PremisesRecord[] =
    bikes.premises && bikes.premises.length > 0
      ? bikes.premises
      : [
          { name: 'Outside', thefts: 11750 },
          { name: 'Apartment', thefts: 9818 },
          { name: 'House', thefts: 5668 },
          { name: 'Other', thefts: 5162 },
          { name: 'Commercial', thefts: 4969 },
          { name: 'Educational', thefts: 1755 },
          { name: 'Transit', thefts: 847 },
        ];
  const totalPremisesThefts = premises.reduce((acc, p) => acc + p.thefts, 0) || 39969;

  const viewBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-bikes-view]'));
  const statusEl = document.querySelector<HTMLElement>('[data-bikes-status]');

  let view: 'wards' | 'ridership' = 'wards';
  let pointer = { x: 0, y: 0, active: false };

  const drawWardsView = (w: number, h: number): void => {
    const palette = rt.getPalette();
    const compact = w < 560;
    const padL = compact ? 52 : 76;
    const padT = 36;
    const padB = 42;
    const rightPanelW = compact ? 0 : Math.min(256, w * 0.29);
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
        ? '25 Wards · Bike Thefts vs. Public Racks'
        : 'Where Bike Thefts Outpace Public Racks (25 Toronto Wards)',
      compact ? 12 : padL,
      10,
      w - 24,
    );

    // Rotated Y-axis label
    ctx.save();
    ctx.translate(15, padT + plotH * 0.5);
    ctx.rotate(-Math.PI / 2);
    ctx.font = `500 9.5px ${FONT_MONO}`;
    ctx.fillStyle = palette.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Recorded thefts (log)', 0, 0);
    ctx.restore();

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
    ctx.fillText('Public bike racks (log scale)', padL + plotW * 0.5, padT + plotH + 23);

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

    // Reference parity diagonal (2 thefts/rack) + direct inline label
    const dX1 = mapX(50);
    const dY1 = mapY(100);
    const dX2 = mapX(4000);
    const dY2 = mapY(8000);
    ctx.strokeStyle = palette.ruleStrong;
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(dX1, dY1);
    ctx.lineTo(dX2, dY2);
    ctx.stroke();
    ctx.setLineDash([]);

    const diagMidX = dX1 + (dX2 - dX1) * 0.36;
    const diagMidY = dY1 + (dY2 - dY1) * 0.36;
    ctx.font = `600 9px ${FONT_MONO}`;
    const diagLabel = '2 thefts/rack';
    const dlW = ctx.measureText(diagLabel).width;
    ctx.fillStyle = withAlpha(palette.well, 0.92);
    ctx.fillRect(diagMidX - dlW * 0.5 - 4, diagMidY + 5, dlW + 8, 14);
    ctx.fillStyle = palette.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(diagLabel, diagMidX, diagMidY + 7);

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

    if (!compact) {
      const calloutConfig: Record<
        string,
        { label: string; dx: number; dy: number; align: CanvasTextAlign }
      > = {
        '24': { label: 'W24 Scarborough (0 racks)', dx: 6, dy: -74, align: 'left' },
        '02': { label: 'W02 Etobicoke Ctr', dx: 18, dy: -32, align: 'left' },
        '13': { label: 'W13 Toronto Centre', dx: -30, dy: -16, align: 'right' },
        '10': { label: 'W10 Spadina', dx: 8, dy: 52, align: 'right' },
      };

      ctx.font = `500 9.5px ${FONT_MONO}`;
      ctx.textBaseline = 'middle';

      for (const item of plotted) {
        const cfg = calloutConfig[item.ward.wardNum];
        if (!cfg) continue;

        const lx = clamp(item.px + cfg.dx, padL + 4, padL + plotW - 6);
        const ly = clamp(item.py + cfg.dy, padT + 10, padT + plotH - 12);
        const tw = ctx.measureText(cfg.label).width;
        const bx = cfg.align === 'right' ? lx - tw - 3 : lx - 3;
        const isW10 = item.ward.wardNum === '10';
        const ex = isW10
          ? clamp(item.px + 4, bx + 6, lx - 2)
          : cfg.align === 'right'
            ? lx + 3
            : lx - 3;
        const ey = isW10 ? ly - 7 : ly;
        const angle = Math.atan2(ey - item.py, ex - item.px);
        const sx = item.px + Math.cos(angle) * (item.rad + 2);
        const sy = item.py + Math.sin(angle) * (item.rad + 2);

        ctx.strokeStyle = palette.ruleStrong;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.fillStyle = withAlpha(palette.well, 0.9);
        ctx.fillRect(bx, ly - 7, tw + 6, 14);

        ctx.textAlign = cfg.align;
        ctx.fillStyle = palette.ink;
        ctx.fillText(cfg.label, lx, ly);
      }
    }

    // Right sub-panel: Thefts by Time of Day (Peak 6 p.m.)
    if (!compact && rightPanelW > 140) {
      const rx = padL + plotW + gap;
      const maxH = Math.max(...theftsByHour);

      ctx.strokeStyle = palette.rule;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rx - gap * 0.5, padT - 4);
      ctx.lineTo(rx - gap * 0.5, padT + plotH + 14);
      ctx.stroke();

      ctx.font = `600 10.2px ${FONT_MONO}`;
      ctx.fillStyle = palette.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('Thefts by Time of Day (Peak 6 p.m.)', rx, 10, rightPanelW + 10);

      const barGap = 2.5;
      const barW = (rightPanelW - barGap * 23) / 24;
      const barBaseY = padT + plotH * 0.72;
      const barMaxH = plotH * 0.58;

      let hovHour: number | null = null;
      const hourTicks: Record<number, string> = { 0: '12a', 6: '6a', 12: '12p', 18: '6p' };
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

        if (hourTicks[hr]) {
          ctx.font = `500 9px ${FONT_MONO}`;
          ctx.fillStyle = hr === 18 ? palette.accentText : palette.muted;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(hourTicks[hr], bx + barW * 0.5, barBaseY + 6);
        }
      }

      // Plain-English deficit legend
      const ly = barBaseY + 32;
      ctx.font = `500 9.4px ${FONT_MONO}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = palette.accentText;
      ctx.fillText('● Severe gap >=20/rack', rx, ly);
      ctx.fillStyle = palette.ochre;
      ctx.fillText('● Moderate 5–19/rack', rx, ly + 17);
      ctx.fillStyle = palette.teal;
      ctx.fillText('● Better covered <5/rack', rx, ly + 34);

      if (hovHour !== null) {
        const c = theftsByHour[hovHour] ?? 0;
        drawTooltip(
          ctx,
          {
            x: pointer.x,
            y: pointer.y,
            title: `Time of Day · ${formatClockHour12(hovHour)}`,
            lines: [
              `Recorded thefts: ${c.toLocaleString('en-US')}`,
              hovHour === 18 ? 'City-wide daily peak hour' : 'Toronto police bike theft archive',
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
      const statusTag =
        hWard.theftsPerRack >= 20
          ? 'Severe rack gap'
          : hWard.theftsPerRack >= 5
            ? 'Moderate rack gap'
            : 'Better covered';
      if (statusEl) {
        statusEl.textContent = `Ward ${hWard.wardNum} (${hWard.name}): ${hWard.thefts.toLocaleString('en-US')} thefts vs. ${hWard.racks.toLocaleString('en-US')} public racks (${hWard.racks === 0 ? '0 racks' : `${hWard.theftsPerRack.toFixed(1)} thefts/rack`}) · ${statusTag}.`;
      }
      drawTooltip(
        ctx,
        {
          x: pointer.x,
          y: pointer.y,
          title: `Ward ${hWard.wardNum} · ${hWard.name}`,
          lines: [
            `Recorded thefts:   ${hWard.thefts.toLocaleString('en-US')}`,
            `Public bike racks: ${hWard.racks.toLocaleString('en-US')}`,
            `Thefts per rack:   ${hWard.racks === 0 ? 'No public racks' : hWard.theftsPerRack.toFixed(1)}`,
            `Coverage status:   ${statusTag}`,
          ],
          accentColor: hWard.theftsPerRack >= 20 ? palette.accent : palette.teal,
        },
        w,
        h,
      );
    }
  };

  const drawRidershipView = (w: number, h: number): void => {
    const palette = rt.getPalette();
    const compact = w < 620;
    const padX = compact ? 12 : 18;
    const padY = 12;
    const splitGap = compact ? 10 : 16;

    const leftX = padX;
    const leftY = padY;
    const leftW = compact ? w - padX * 2 : (w - padX * 2 - splitGap) * 0.56;
    const leftH = compact ? h * 0.54 - padY : h - padY * 2;

    const rightX = compact ? padX : leftX + leftW + splitGap;
    const rightY = compact ? leftY + leftH + splitGap : padY;
    const rightW = compact ? w - padX * 2 : w - padX * 2 - leftW - splitGap;
    const rightH = compact ? h - rightY - padY : h - padY * 2;

    let activeTip: TooltipSpec | null = null;

    // ---- LEFT PANEL: Upper Ridership (2015-2028) + Lower Annual Net Rides Added ----
    drawRoundedRect(ctx, leftX, leftY, leftW, leftH, 7);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1;
    ctx.stroke();

    const lPadL = compact ? 38 : 48;
    const lPadR = 16;
    const lPlotW = Math.max(100, leftW - lPadL - lPadR);

    ctx.font = `600 ${compact ? 9.4 : 10.6}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact
        ? 'Bike Share Growth (2015–2028 · 11.7x)'
        : 'Bike Share Growth · 2015–2025 Observed (11.7x) + 2026–2028 Forecast',
      leftX + 12,
      leftY + 10,
      leftW - 24,
    );

    const upperTop = leftY + 30;
    const upperH = compact ? leftH * 0.44 : leftH * 0.52;
    const lowerTop = upperTop + upperH + (compact ? 22 : 28);
    const lowerH = Math.max(36, leftY + leftH - lowerTop - 22);

    const maxTrips = 11_600_000;
    const mapX = (idx: number): number =>
      leftX + lPadL + (idx / Math.max(1, ridership.length - 1)) * lPlotW;
    const mapY = (trips: number): number => upperTop + upperH - (trips / maxTrips) * upperH;

    // Upper Y grid
    for (const m of [0, 3, 6, 9, 11]) {
      const gy = mapY(m * 1_000_000);
      ctx.strokeStyle = m === 0 ? palette.ruleStrong : palette.rule;
      ctx.lineWidth = m === 0 ? 1 : 0.7;
      ctx.beginPath();
      ctx.moveTo(leftX + lPadL, gy);
      ctx.lineTo(leftX + lPadL + lPlotW, gy);
      ctx.stroke();

      if (m !== 11) {
        ctx.font = `500 8.5px ${FONT_MONO}`;
        ctx.fillStyle = palette.muted;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(m === 0 ? '0' : `${m}M`, leftX + lPadL - 6, gy);
      }
    }

    const splitIdx = ridership.findIndex((p) => p.year === 2025);
    const splitX = mapX(splitIdx >= 0 ? splitIdx : ridership.length - 1);
    ctx.fillStyle = withAlpha(palette.accent, palette.isDark ? 0.1 : 0.06);
    ctx.fillRect(splitX, upperTop, leftX + lPadL + lPlotW - splitX, upperH);

    // Likely range (80% CI) polygon
    const fcPts = splitIdx >= 0 ? ridership.slice(splitIdx) : [];
    if (fcPts.length > 1) {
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
      ctx.fillStyle = withAlpha(palette.accent, palette.isDark ? 0.25 : 0.18);
      ctx.fill();
    }

    // Observed fill & line
    if (splitIdx >= 0) {
      ctx.beginPath();
      ctx.moveTo(mapX(0), upperTop + upperH);
      for (let i = 0; i <= splitIdx; i += 1) {
        const pt = ridership[i];
        if (pt) ctx.lineTo(mapX(i), mapY(pt.trips));
      }
      ctx.lineTo(mapX(splitIdx), upperTop + upperH);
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
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }

    // Forecast dashed line
    if (fcPts.length > 1) {
      ctx.beginPath();
      fcPts.forEach((pt, i) => {
        const x = mapX(splitIdx + i);
        const y = mapY(pt.trips);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // End annotation
    const lastPt = ridership[ridership.length - 1];
    if (lastPt && !compact) {
      ctx.font = `600 9.2px ${FONT_MONO}`;
      ctx.fillStyle = palette.accentText;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('2028 est.: 10.14M (9.30M–10.97M)', mapX(ridership.length - 1), upperTop + 12);
    }

    // Hover on upper chart
    let hovRideIdx: number | null = null;
    if (
      pointer.active &&
      pointer.x >= leftX + lPadL - 6 &&
      pointer.x <= leftX + lPadL + lPlotW + 6 &&
      pointer.y >= upperTop - 6 &&
      pointer.y <= upperTop + upperH + 6
    ) {
      const frac = clamp((pointer.x - (leftX + lPadL)) / lPlotW, 0, 1);
      hovRideIdx = Math.round(frac * (ridership.length - 1));
    }

    ridership.forEach((pt, i) => {
      const x = mapX(i);
      const y = mapY(pt.trips);
      const isFc = pt.kind === 'forecast';
      const isHov = hovRideIdx === i;
      ctx.beginPath();
      ctx.arc(x, y, isHov ? 5.2 : 3.2, 0, TWO_PI);
      ctx.fillStyle = isFc ? palette.surface : palette.teal;
      ctx.fill();
      ctx.strokeStyle = isFc ? palette.accent : palette.surface;
      ctx.lineWidth = isHov ? 2.2 : 1.5;
      ctx.stroke();
    });

    if (hovRideIdx !== null) {
      const pt = ridership[hovRideIdx];
      if (pt) {
        const hx = mapX(hovRideIdx);
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(hx, upperTop);
        ctx.lineTo(hx, upperTop + upperH);
        ctx.stroke();
        ctx.setLineDash([]);

        const lines = [
          `Trips: ${(pt.trips / 1_000_000).toFixed(2)}M (${pt.trips.toLocaleString('en-US')})`,
          `Source: ${pt.kind === 'forecast' ? 'Trend projection' : 'Observed annual rides'}`,
        ];
        if (pt.lowerCi && pt.upperCi) {
          lines.push(
            `Likely range (80% CI): ${(pt.lowerCi / 1_000_000).toFixed(2)}M – ${(pt.upperCi / 1_000_000).toFixed(2)}M`,
          );
        }
        if (statusEl) {
          statusEl.textContent = `${pt.year}: ${(pt.trips / 1_000_000).toFixed(2)}M Bike Share rides (${pt.kind === 'forecast' ? 'projected' : 'observed'}).`;
        }
        activeTip = {
          x: pointer.x,
          y: pointer.y,
          title: `Bike Share Toronto · ${pt.year}`,
          lines,
          accentColor: pt.kind === 'forecast' ? palette.accent : palette.teal,
        };
      }
    }

    // ---- LEFT LOWER: Annual Net Rides Added (+M/yr) aligned on same X-axis ----
    ctx.font = `600 8.8px ${FONT_MONO}`;
    ctx.fillStyle = palette.muted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Annual Net Rides Added (+M/yr)', leftX + lPadL, lowerTop - 4);

    if (!compact) {
      ctx.fillStyle = palette.accentText;
      ctx.textAlign = 'right';
      ctx.fillText('+1M+/yr post-2021 surge', mapX(10) + 6, lowerTop - 4);
    }

    ctx.strokeStyle = palette.ruleStrong;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(leftX + lPadL, lowerTop + lowerH);
    ctx.lineTo(leftX + lPadL + lPlotW, lowerTop + lowerH);
    ctx.stroke();

    const maxNet = 1_350_000;
    const netBarW = Math.max(8, (lPlotW / Math.max(1, ridership.length - 1)) * 0.56);
    for (let i = 1; i <= splitIdx; i += 1) {
      const cur = ridership[i];
      const prev = ridership[i - 1];
      if (!cur || !prev) continue;
      const netAdd = cur.trips - prev.trips;
      const cx = mapX(i);
      const bh = clamp((netAdd / maxNet) * lowerH, 3, lowerH);
      const bx = cx - netBarW * 0.5;
      const by = lowerTop + lowerH - bh;
      const isSurge = netAdd >= 1_000_000;

      const isHovBar =
        pointer.active &&
        pointer.x >= bx - 2 &&
        pointer.x <= bx + netBarW + 2 &&
        pointer.y >= lowerTop - 4 &&
        pointer.y <= lowerTop + lowerH + 6;

      ctx.fillStyle = isHovBar
        ? palette.ink
        : isSurge
          ? palette.accent
          : withAlpha(palette.teal, 0.78);
      ctx.fillRect(bx, by, netBarW, bh);

      if (isHovBar) {
        const netM = (netAdd / 1_000_000).toFixed(2);
        if (statusEl) {
          statusEl.textContent = `${cur.year}: +${netM}M new Bike Share rides added over ${prev.year}.`;
        }
        activeTip = {
          x: pointer.x,
          y: pointer.y,
          title: `${cur.year} · Net New Rides`,
          lines: [
            `Added rides: +${netM}M (+${netAdd.toLocaleString('en-US')})`,
            `Year total:  ${(cur.trips / 1_000_000).toFixed(2)}M rides`,
            isSurge ? 'Part of +1M+/yr post-2021 surge' : 'Year-over-year growth',
          ],
          accentColor: isSurge ? palette.accent : palette.teal,
        };
      }
    }

    // Aligned year ticks beneath lower chart
    ridership.forEach((pt, i) => {
      if (compact && i % 3 !== 0 && i !== ridership.length - 1) return;
      if (!compact && i % 2 !== 0 && i !== ridership.length - 1) return;
      ctx.font = `500 8.5px ${FONT_MONO}`;
      ctx.fillStyle = pt.kind === 'forecast' ? palette.accentText : palette.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(
        pt.kind === 'forecast' ? `${pt.year}f` : String(pt.year),
        mapX(i),
        lowerTop + lowerH + 5,
      );
    });

    // ---- RIGHT PANEL: Where Bikes Are Stolen (39,969) ----
    drawRoundedRect(ctx, rightX, rightY, rightW, rightH, 7);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `600 ${compact ? 9.4 : 10.6}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      `Where Bikes Are Stolen (${totalPremisesThefts.toLocaleString('en-US')})`,
      rightX + 12,
      rightY + 10,
      rightW - 24,
    );

    const pPadL = compact ? 76 : 92;
    const pPadR = compact ? 40 : 48;
    const pTop = rightY + 32;
    const pPillH = 22;
    const pBot = rightY + rightH - pPillH - 12;
    const pAvailH = Math.max(70, pBot - pTop);
    const pTrackW = Math.max(60, rightW - pPadL - pPadR);
    const maxP = Math.max(...premises.map((p) => p.thefts), 1);
    const rowStep = pAvailH / premises.length;
    const barH = clamp(rowStep * 0.58, 9, 20);

    premises.forEach((item, idx) => {
      const cy = pTop + (idx + 0.5) * rowStep;
      const by = cy - barH * 0.5;
      const bw = Math.max(4, (item.thefts / maxP) * pTrackW);
      const pct = Math.round((item.thefts / totalPremisesThefts) * 100);
      const isTop2 = idx < 2;

      const isHov =
        pointer.active &&
        pointer.x >= rightX + 8 &&
        pointer.x <= rightX + rightW - 8 &&
        pointer.y >= by - 3 &&
        pointer.y <= by + barH + 3;

      ctx.font = `600 ${compact ? 8.8 : 10}px ${FONT_SANS}`;
      ctx.fillStyle = isHov ? palette.ink : palette.ink2;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.name, rightX + pPadL - 8, cy);

      ctx.fillStyle = palette.well;
      drawRoundedRect(ctx, rightX + pPadL, by, pTrackW, barH, 3);
      ctx.fill();

      const col = isTop2 ? palette.accent : idx < 5 ? palette.teal : palette.slate;
      ctx.fillStyle = isHov ? col : withAlpha(col, 0.85);
      drawRoundedRect(ctx, rightX + pPadL, by, bw, barH, 3);
      ctx.fill();

      ctx.font = `600 ${compact ? 8.5 : 9.4}px ${FONT_MONO}`;
      ctx.fillStyle = isTop2 ? palette.accentText : palette.ink2;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${pct}%`, rightX + pPadL + bw + 6, cy);

      if (isHov) {
        const exactPct = ((item.thefts / totalPremisesThefts) * 100).toFixed(1);
        if (statusEl) {
          statusEl.textContent = `${item.name}: ${item.thefts.toLocaleString('en-US')} recorded bike thefts (${exactPct}% of ${totalPremisesThefts.toLocaleString('en-US')}).`;
        }
        activeTip = {
          x: pointer.x,
          y: pointer.y,
          title: `Stolen Location · ${item.name}`,
          lines: [
            `Recorded thefts: ${item.thefts.toLocaleString('en-US')}`,
            `Share of total:  ${exactPct}%`,
            isTop2 ? 'Top theft location (54% combined)' : 'City police theft records',
          ],
          accentColor: col,
        };
      }
    });

    // Bottom highlight pill
    const pillY = rightY + rightH - pPillH - 8;
    drawRoundedRect(ctx, rightX + 10, pillY, rightW - 20, pPillH, 4);
    ctx.fillStyle = palette.accentSoft;
    ctx.fill();
    ctx.font = `600 ${compact ? 8.2 : 9.2}px ${FONT_MONO}`;
    ctx.fillStyle = palette.accentText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      '54% stolen outside or in apartments · 1.0% recovered',
      rightX + rightW * 0.5,
      pillY + pPillH * 0.5,
      rightW - 28,
    );

    if (activeTip) {
      drawTooltip(ctx, activeTip, w, h);
    }
  };

  const draw = (): void => {
    const palette = rt.getPalette();
    const { width: w, height: h } = sizeCanvasToBox(rawCanvas, ctx);
    if (w === 0) return;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.well;
    ctx.fillRect(0, 0, w, h);

    if (view === 'wards') {
      drawWardsView(w, h);
    } else {
      drawRidershipView(w, h);
    }
  };

  viewBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.bikesView;
      if (!next) return;
      view = next === 'wards' ? 'wards' : 'ridership';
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
  rt.registerCanvas({ draw });
  draw();
}

// ============================================================================
// CARD 07: Low-Risk Equity Monitor (5 Risk Groups G1..G5 + Extra Return)
// ============================================================================

function initBabCanvas(bab: AtlasPayload['bab'], rt: AtlasRuntimeContext): void {
  const rawCanvas = document.getElementById('atlas-canvas-bab');
  if (!(rawCanvas instanceof HTMLCanvasElement)) return;
  const ctx = rawCanvas.getContext('2d');
  if (!ctx) return;

  const {
    clamp,
    withAlpha,
    drawRoundedRect,
    drawTooltip,
    getCanvasPointer,
    sizeCanvasToBox,
    FONT_MONO,
    FONT_SANS,
    TWO_PI,
  } = rt;

  const { mktRfMean, oos, portfolios } = bab;
  const viewBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-bab-view]'));
  const statusEl = document.querySelector<HTMLElement>('[data-bab-status]');

  let view: 'sml' | 'alphas' = 'sml';
  let pointer = { x: 0, y: 0, active: false };

  const quintiles = portfolios.filter((p) => !p.isBab);
  const strategyPortfolio = portfolios.find((p) => p.isBab) ?? null;

  const groupCode = (p: BabPortfolioSummary, idx: number): string => {
    if (p.isBab) return 'Strategy';
    return `G${idx + 1}`;
  };

  const groupName = (p: BabPortfolioSummary, idx: number): string => {
    if (p.isBab) return 'Low-Risk Strategy';
    const labels = [
      'G1 (Safest)',
      'G2 (Low Swing)',
      'G3 (Mid Swing)',
      'G4 (High Swing)',
      'G5 (Riskiest)',
    ];
    return labels[idx] ?? `G${idx + 1}`;
  };

  const meanB = quintiles.reduce((a, p) => a + p.capm.beta, 0) / Math.max(1, quintiles.length);
  const meanR =
    quintiles.reduce((a, p) => a + p.excess.meanExact, 0) / Math.max(1, quintiles.length);
  const empSlope =
    quintiles.reduce((a, p) => a + (p.capm.beta - meanB) * (p.excess.meanExact - meanR), 0) /
    Math.max(
      1e-9,
      quintiles.reduce((a, p) => a + (p.capm.beta - meanB) ** 2, 0),
    );
  const empIntercept = meanR - empSlope * meanB;

  const drawOosInset = (x: number, y: number, boxW: number, boxH: number): TooltipSpec | null => {
    const palette = rt.getPalette();
    const isBoxHov =
      pointer.active &&
      pointer.x >= x &&
      pointer.x <= x + boxW &&
      pointer.y >= y &&
      pointer.y <= y + boxH;

    drawRoundedRect(ctx, x, y, boxW, boxH, 6);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = isBoxHov ? palette.accent : palette.ruleStrong;
    ctx.lineWidth = isBoxHov ? 1.4 : 1;
    ctx.stroke();

    ctx.font = `700 9.5px ${FONT_MONO}`;
    ctx.fillStyle = palette.accentText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('2024 TO 2026 LIVE · BEFORE FEES', x + 12, y + 10, boxW - 24);

    const rows = [
      {
        label: 'Canadian Stocks',
        val: `+${oos.canAnn.toFixed(2)}%/yr`,
        sub: `+${oos.canAlpha.toFixed(2)}%/yr over market`,
        pct: 1,
        col: palette.teal,
        lines: [
          `Annualized return: +${oos.canAnn.toFixed(2)}%/yr`,
          `Over market: +${oos.canAlpha.toFixed(2)}%/yr`,
          '2024–2026 live out-of-sample · before fees',
        ],
      },
      {
        label: 'Global Developed',
        val: `+${oos.globalAnn.toFixed(2)}%/yr`,
        sub: `${oos.globalSharpe.toFixed(2)} return/risk`,
        pct: clamp(oos.globalAnn / 20, 0.08, 1),
        col: palette.slate,
        lines: [
          `Annualized return: +${oos.globalAnn.toFixed(2)}%/yr`,
          `Return / risk: ${oos.globalSharpe.toFixed(2)}`,
          '2024–2026 live out-of-sample · before fees',
        ],
      },
      {
        label: 'U.S. Stocks',
        val: `+${oos.usaAnn.toFixed(2)}%/yr`,
        sub: `+${oos.usaAlpha.toFixed(2)}%/yr over market`,
        pct: clamp(oos.usaAnn / 20, 0.08, 1),
        col: palette.accent,
        lines: [
          `Annualized return: +${oos.usaAnn.toFixed(2)}%/yr`,
          `Over market: +${oos.usaAlpha.toFixed(2)}%/yr`,
          '2024–2026 live out-of-sample · before fees',
        ],
      },
    ];

    let insetTip: TooltipSpec | null = null;
    let ry = y + 30;
    const innerW = boxW - 24;
    for (const r of rows) {
      const isRowHov = isBoxHov && pointer.y >= ry - 4 && pointer.y <= ry + 38;
      if (isRowHov) {
        drawRoundedRect(ctx, x + 6, ry - 4, boxW - 12, 41, 4);
        ctx.fillStyle = withAlpha(r.col, palette.isDark ? 0.14 : 0.08);
        ctx.fill();
        if (statusEl) {
          statusEl.textContent = `2024–2026 Live (${r.label}): ${r.val} (${r.sub}), before fees.`;
        }
        insetTip = {
          x: pointer.x,
          y: pointer.y,
          title: `2024–2026 Live · ${r.label}`,
          lines: r.lines,
          accentColor: r.col,
        };
      }

      ctx.font = `600 10.5px ${FONT_SANS}`;
      ctx.fillStyle = palette.ink;
      ctx.textAlign = 'left';
      ctx.fillText(r.label, x + 12, ry);

      ctx.font = `600 10.2px ${FONT_MONO}`;
      ctx.fillStyle = r.col;
      ctx.textAlign = 'right';
      ctx.fillText(r.val, x + boxW - 12, ry);

      ctx.fillStyle = palette.well;
      ctx.fillRect(x + 12, ry + 16, innerW, 5.5);
      ctx.fillStyle = r.col;
      ctx.fillRect(x + 12, ry + 16, Math.max(8, innerW * r.pct), 5.5);

      ctx.font = `500 8.8px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'left';
      ctx.fillText(r.sub, x + 12, ry + 25, innerW);
      ry += 44;
    }

    // Bottom anchor: 96-Yr U.S. Edge
    const anchorY = y + boxH - 30;
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 12, anchorY - 6);
    ctx.lineTo(x + boxW - 12, anchorY - 6);
    ctx.stroke();

    const fullEdge = oos.usa96AnnAlpha ?? oos.usaFullAlphaAnn ?? 8.51;
    const fullSharpe = oos.usa96Sharpe ?? oos.usaFullSharpe ?? 0.7;
    ctx.font = `600 8.8px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      `96-Yr U.S. Edge: +${fullEdge.toFixed(2)}%/yr · ${fullSharpe.toFixed(2)} return/risk`,
      x + 12,
      anchorY + 2,
      boxW - 24,
    );

    if (isBoxHov && insetTip === null) {
      if (statusEl) {
        statusEl.textContent = `2024–2026 live out-of-sample (before fees): Canada +${oos.canAnn.toFixed(2)}%/yr, Global +${oos.globalAnn.toFixed(2)}%/yr, U.S. +${oos.usaAnn.toFixed(2)}%/yr · 96-Yr U.S. Edge +${fullEdge.toFixed(2)}%/yr.`;
      }
      insetTip = {
        x: pointer.x,
        y: pointer.y,
        title: '2024–2026 Live & 96-Yr U.S. Edge',
        lines: [
          `Canadian Stocks: +${oos.canAnn.toFixed(2)}%/yr`,
          `Global Developed: +${oos.globalAnn.toFixed(2)}%/yr`,
          `U.S. Stocks: +${oos.usaAnn.toFixed(2)}%/yr`,
          `96-Yr U.S. Edge: +${fullEdge.toFixed(2)}%/yr (${fullSharpe.toFixed(2)} return/risk)`,
        ],
        accentColor: palette.accent,
      };
    }

    return insetTip;
  };

  const drawRiskReturnView = (w: number, h: number): void => {
    const palette = rt.getPalette();
    const compact = w < 640;
    const padL = compact ? 48 : 66;
    const padT = 36;
    const padB = compact ? 54 : 62;
    const oosW = compact ? 0 : Math.min(252, w * 0.28);
    const gap = compact ? 0 : 20;
    const padR = 20;
    const plotW = Math.max(120, w - padL - padR - oosW - gap);
    const plotH = Math.max(100, h - padT - padB);

    // X-axis strictly 0.25 to 2.25 (zero extrapolation to 0, zero stranded strategy dot)
    const bMin = 0.25;
    const bMax = 2.25;
    const rMin = 0.0;
    const rMax = 0.0165;
    const mapX = (b: number): number => padL + ((b - bMin) / (bMax - bMin)) * plotW;
    const mapY = (r: number): number => padT + plotH - ((r - rMin) / (rMax - rMin)) * plotH;

    ctx.font = `600 ${compact ? 9.8 : 11.2}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact
        ? 'Risk vs. Return · Safest (G1) to Riskiest (G5)'
        : 'Risk vs. Return Across 5 Stock Risk Groups · Safest (G1) to Riskiest (G5)',
      compact ? 12 : padL,
      10,
      w - 24,
    );

    // Y grid
    for (const r of [0, 0.004, 0.008, 0.012, 0.016]) {
      const gy = mapY(r);
      ctx.strokeStyle = r === 0 ? palette.ruleStrong : palette.rule;
      ctx.lineWidth = r === 0 ? 1.1 : 0.8;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + plotW, gy);
      ctx.stroke();

      ctx.font = `500 9.2px ${FONT_MONO}`;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${(r * 100).toFixed(1)}%`, padL - 8, gy);
    }

    // X grid (0.5x, 1.0x, 1.5x, 2.0x)
    for (const b of [0.5, 1.0, 1.5, 2.0]) {
      const gx = mapX(b);
      ctx.strokeStyle = b === 1.0 ? palette.ruleStrong : palette.rule;
      ctx.lineWidth = b === 1.0 ? 1.05 : 0.8;
      ctx.beginPath();
      ctx.moveTo(gx, padT);
      ctx.lineTo(gx, padT + plotH);
      ctx.stroke();

      ctx.font = `500 9.2px ${FONT_MONO}`;
      ctx.fillStyle = b === 1.0 ? palette.ink : palette.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(`${b.toFixed(1)}x`, gx, padT + plotH + 6);
    }

    ctx.font = `500 9px ${FONT_MONO}`;
    ctx.fillStyle = palette.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(
      'Market Swing Level (1.0x = Market Average)',
      padL + plotW * 0.5,
      padT + plotH + 21,
    );

    // Textbook Prediction (dashed) from 0.35x to 2.15x
    ctx.beginPath();
    ctx.moveTo(mapX(0.35), mapY(0.35 * mktRfMean));
    ctx.lineTo(mapX(2.15), mapY(2.15 * mktRfMean));
    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Actual Market Slope (Flatter) strictly from G1 (0.46x) to G5 (2.08x)
    const g1Beta = quintiles[0]?.capm.beta ?? 0.461;
    const g5Beta = quintiles[quintiles.length - 1]?.capm.beta ?? 2.084;
    ctx.beginPath();
    ctx.moveTo(mapX(g1Beta), mapY(empIntercept + g1Beta * empSlope));
    ctx.lineTo(mapX(g5Beta), mapY(empIntercept + g5Beta * empSlope));
    ctx.strokeStyle = palette.teal;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Non-overlapping top-left line legend
    ctx.font = `600 9.2px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const legX = padL + 10;
    const legY1 = padT + 14;
    const legY2 = padT + 30;

    ctx.strokeStyle = palette.teal;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(legX, legY1);
    ctx.lineTo(legX + 18, legY1);
    ctx.stroke();
    ctx.fillStyle = palette.teal;
    ctx.fillText('Actual Market Slope (Flatter)', legX + 24, legY1);

    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(legX, legY2);
    ctx.lineTo(legX + 18, legY2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = palette.muted;
    ctx.fillText('Textbook Prediction', legX + 24, legY2);

    // Hit test G1..G5
    let hoveredIdx: number | null = null;
    let bestD = 34;

    quintiles.forEach((p, idx) => {
      const px = mapX(p.capm.beta);
      const py = mapY(p.excess.meanExact);
      if (pointer.active) {
        const d = Math.hypot(pointer.x - px, pointer.y - py);
        if (d < bestD) {
          bestD = d;
          hoveredIdx = idx;
        }
      }
    });

    quintiles.forEach((p, idx) => {
      const px = mapX(p.capm.beta);
      const py = mapY(p.excess.meanExact);
      const isHov = hoveredIdx === idx;
      const isG1 = idx === 0;
      const isG5 = idx === quintiles.length - 1;
      const rad = isG1 || isG5 ? 7.4 : 6.4;

      // Vertical gap segment from dot to textbook prediction line
      const predY = mapY(p.capm.beta * mktRfMean);
      ctx.strokeStyle = withAlpha(isG1 ? palette.teal : palette.accent, isG1 ? 0.72 : 0.42);
      ctx.lineWidth = isG1 ? 2 : 1.3;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, predY);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(px, py, isHov ? rad + 2 : rad, 0, TWO_PI);
      ctx.fillStyle = isG1 ? palette.teal : isG5 ? palette.accent : palette.surface;
      ctx.fill();
      ctx.strokeStyle = isG1 || isG5 ? palette.surface : palette.teal;
      ctx.lineWidth = isHov ? 2.6 : 2;
      ctx.stroke();

      const code = groupCode(p, idx);
      ctx.font = `700 9.8px ${FONT_MONO}`;
      if (idx === 3) {
        ctx.fillStyle = palette.ink;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(code, px - rad - 7, py + 2);
      } else {
        ctx.fillStyle = isG1 ? palette.teal : isG5 ? palette.accentText : palette.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(code, px, py - rad - 5);
      }
    });

    // Crisp padded callout pills on G1 & G5 positioned in clear open whitespace (zero line crossings)
    if (!compact && plotW >= 420) {
      const g1 = quintiles[0];
      if (g1) {
        const px = mapX(g1.capm.beta);
        const predY = mapY(g1.capm.beta * mktRfMean);
        const surplusPct = ((g1.excess.meanExact - g1.capm.beta * mktRfMean) * 100).toFixed(2);
        const g1Text = `G1 (Safest) · +${surplusPct}%/mo above textbook`;

        ctx.font = `600 9px ${FONT_MONO}`;
        const pillW = Math.ceil(ctx.measureText(g1Text).width + 16);
        const pillH = 20;
        const pillX = clamp(px + 12, padL + 6, padL + plotW - pillW - 6);
        const pillY = clamp(predY + 6, padT + 46, padT + plotH - pillH - 10);

        ctx.strokeStyle = palette.teal;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, predY);
        ctx.lineTo(pillX, pillY + pillH * 0.5);
        ctx.stroke();

        drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 4);
        ctx.fillStyle = palette.surface;
        ctx.fill();
        ctx.strokeStyle = palette.teal;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = palette.teal;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(g1Text, pillX + 8, pillY + pillH * 0.5);
      }

      const g5 = quintiles[quintiles.length - 1];
      if (g5) {
        const px = mapX(g5.capm.beta);
        const py = mapY(g5.excess.meanExact);
        const g5Line1 = 'G5 (Riskiest): 3.6x more volatile,';
        const g5Line2 = 'half the risk-adjusted return';

        ctx.font = `600 8.8px ${FONT_SANS}`;
        const w1 = ctx.measureText(g5Line1).width;
        ctx.font = `500 8.8px ${FONT_SANS}`;
        const w2 = ctx.measureText(g5Line2).width;
        const pillW = Math.ceil(Math.max(w1, w2) + 18);
        const pillH = 32;
        const pillRight = Math.min(padL + plotW - 6, px - 22);
        const pillX = Math.max(padL + 10, pillRight - pillW);
        const pillY = padT + 8;

        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pillX + pillW, pillY + pillH * 0.5);
        ctx.lineTo(px - 10, py - 2);
        ctx.stroke();

        drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 4);
        ctx.fillStyle = palette.surface;
        ctx.fill();
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = `600 8.8px ${FONT_SANS}`;
        ctx.fillStyle = palette.accentText;
        ctx.fillText(g5Line1, pillX + 9, pillY + 5);
        ctx.font = `500 8.8px ${FONT_SANS}`;
        ctx.fillStyle = palette.ink2;
        ctx.fillText(g5Line2, pillX + 9, pillY + 17);
      }
    }

    // Bottom takeaway strip
    const stripY = h - 22;
    const stripW = compact ? w - 24 : plotW;
    drawRoundedRect(ctx, compact ? 12 : padL, stripY - 2, stripW, 20, 4);
    ctx.fillStyle = palette.tealSoft;
    ctx.fill();
    ctx.font = `600 ${compact ? 8.3 : 9.3}px ${FONT_MONO}`;
    ctx.fillStyle = palette.teal;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      'Calm stocks (G1) delivered 1.9x the risk-adjusted return of volatile stocks (G5) from 1930 to 2023.',
      (compact ? 12 : padL) + stripW * 0.5,
      stripY + 8,
      stripW - 14,
    );

    let oosTip: TooltipSpec | null = null;
    if (!compact && oosW > 140) {
      oosTip = drawOosInset(padL + plotW + gap, padT + 8, oosW, Math.min(212, plotH + 14));
    }

    if (hoveredIdx !== null) {
      const p = quintiles[hoveredIdx];
      if (p) {
        const gName = groupName(p, hoveredIdx);
        const surplusPct = (p.excess.meanExact - p.capm.beta * mktRfMean) * 100;
        if (statusEl) {
          statusEl.textContent = `${gName}: ${p.capm.beta.toFixed(2)}x market swing · ${(p.excess.meanExact * 100).toFixed(2)}%/mo return · Extra return after risk ${p.ff3.alpha >= 0 ? '+' : ''}${(p.ff3.alpha * 100).toFixed(2)}%/mo.`;
        }
        drawTooltip(
          ctx,
          {
            x: pointer.x,
            y: pointer.y,
            title: gName,
            lines: [
              `Market swing level: ${p.capm.beta.toFixed(2)}x market`,
              `Avg monthly return: ${(p.excess.meanExact * 100).toFixed(2)}% / mo`,
              `Vs. textbook line:  ${surplusPct >= 0 ? '+' : ''}${surplusPct.toFixed(2)}% / mo`,
              `Return per risk:    ${p.excess.sharpeMonthly.toFixed(3)} / mo`,
            ],
            accentColor: hoveredIdx === 0 ? palette.teal : palette.accent,
          },
          w,
          h,
        );
      }
    } else if (oosTip) {
      drawTooltip(ctx, oosTip, w, h);
    }
  };

  const drawAlphasView = (w: number, h: number): void => {
    const palette = rt.getPalette();
    const compact = w < 640;
    const padL = compact ? 48 : 72;
    const padT = 38;
    const padB = 46;
    const oosW = compact ? 0 : Math.min(252, w * 0.28);
    const gap = compact ? 0 : 20;
    const padR = 20;
    const plotW = Math.max(120, w - padL - padR - oosW - gap);
    const plotH = Math.max(100, h - padT - padB);

    const minA = -0.32;
    const maxA = 0.72;
    const mapY = (pct: number): number => padT + plotH - ((pct - minA) / (maxA - minA)) * plotH;
    const zeroY = mapY(0);

    ctx.font = `600 ${compact ? 9.8 : 11.2}px ${FONT_MONO}`;
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      compact
        ? 'Extra Monthly Return · G1–G5 + Strategy'
        : 'Extra Monthly Return After Risk · Safest (G1) to Riskiest (G5) + Low-Risk Strategy',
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

    const ordered = strategyPortfolio ? [...quintiles, strategyPortfolio] : [...quintiles];
    // Reserve extra gap between G5 (index 4) and Low-Risk Strategy (index 5) for vertical dashed divider
    const dividerGap = strategyPortfolio ? (compact ? 14 : 24) : 0;
    const slotW = (plotW - dividerGap) / Math.max(1, ordered.length);
    const barW = Math.min(54, slotW * 0.58);
    let hovIdx: number | null = null;

    const getCenterX = (idx: number): number =>
      padL +
      (idx + 0.5) * slotW +
      (strategyPortfolio && idx === ordered.length - 1 ? dividerGap : 0);

    // Draw crisp vertical dashed divider before Low-Risk Strategy
    if (strategyPortfolio) {
      const divX = padL + quintiles.length * slotW + dividerGap * 0.5;
      ctx.strokeStyle = palette.ruleStrong;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(divX, padT + 4);
      ctx.lineTo(divX, padT + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ordered.forEach((p, idx) => {
      const pct = p.ff3.alpha * 100;
      const cx = getCenterX(idx);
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
      ctx.fillStyle = hovIdx === idx ? col : withAlpha(col, 0.85);
      drawRoundedRect(ctx, bx, by, barW, Math.max(3, bh), 3);
      ctx.fill();

      if (hovIdx === idx) {
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Value label
      ctx.font = `600 ${compact ? 9 : 10}px ${FONT_MONO}`;
      ctx.fillStyle = p.isBab ? palette.accentText : palette.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = pct >= 0 ? 'bottom' : 'top';
      const valTxt = p.isBab
        ? `+${pct.toFixed(2)}%/mo`
        : `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`;
      ctx.fillText(valTxt, cx, pct >= 0 ? by - 5 : by + bh + 5);

      // X axis label
      ctx.font = `600 ${compact ? 9 : 10}px ${FONT_MONO}`;
      ctx.fillStyle = p.isBab ? palette.accentText : palette.ink2;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const xLabel = p.isBab ? (compact ? 'Strategy' : 'Low-Risk Strategy') : groupCode(p, idx);
      ctx.fillText(xLabel, cx, padT + plotH + 9);
      if (!p.isBab && (idx === 0 || idx === 4)) {
        ctx.font = `500 8px ${FONT_MONO}`;
        ctx.fillStyle = palette.muted;
        ctx.fillText(idx === 0 ? 'Safest' : 'Riskiest', cx, padT + plotH + 22);
      }
    });

    let oosTip: TooltipSpec | null = null;
    if (!compact && oosW > 140) {
      oosTip = drawOosInset(padL + plotW + gap, padT + 8, oosW, Math.min(212, plotH + 14));
    }

    if (hovIdx !== null) {
      const p = ordered[hovIdx];
      if (p) {
        const pct = p.ff3.alpha * 100;
        const gName = groupName(p, hovIdx);
        if (statusEl) {
          statusEl.textContent = `${gName}: ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%/mo extra return after adjusting for risk (statistical strength t = ${p.ff3.alphaT.toFixed(2)}).`;
        }
        drawTooltip(
          ctx,
          {
            x: pointer.x,
            y: pointer.y,
            title: `${gName} · Risk-Adjusted Return`,
            lines: [
              `Extra return:  ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}% / mo`,
              `Confidence:    t-stat ${p.ff3.alphaT.toFixed(2)}`,
              `Market swing:  ${p.capm.beta.toFixed(2)}x market`,
              `Return / risk: ${p.excess.sharpeMonthly.toFixed(3)} / mo`,
            ],
            accentColor: p.isBab ? palette.accent : palette.teal,
          },
          w,
          h,
        );
      }
    } else if (oosTip) {
      drawTooltip(ctx, oosTip, w, h);
    }
  };

  const draw = (): void => {
    const palette = rt.getPalette();
    const { width: w, height: h } = sizeCanvasToBox(rawCanvas, ctx);
    if (w === 0) return;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.well;
    ctx.fillRect(0, 0, w, h);

    if (view === 'sml') {
      drawRiskReturnView(w, h);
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
  rt.registerCanvas({ draw });
  draw();
}

// ============================================================================
// LAZY ENTRYPOINT FOR CARDS 03-07
// ============================================================================

export function initSecondaryPlates(payload: AtlasPayload, rt: AtlasRuntimeContext): void {
  initFreightCanvas(payload.freight, rt);
  initCkanCanvas(payload.ckan, rt);
  if (payload.retail) initRetailCanvas(payload.retail, rt);
  initBikesCanvas(payload.bikes, rt);
  initBabCanvas(payload.bab, rt);
}
