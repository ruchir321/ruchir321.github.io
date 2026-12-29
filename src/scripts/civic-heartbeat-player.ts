export interface ModeStats {
  rawRows: number;
  zeroMinuteRows: number;
  zeroMinutePct: number;
  operational: {
    incidents: number;
    minutes: number;
    days: number;
    medianMin: number;
    meanMin: number;
    p90Min: number;
    maxMin: number;
  };
  diversions: {
    incidents: number;
    minutes: number;
    days: number;
    medianMin: number;
    meanMin: number;
    shareOfNonzeroIncidentsPct: number;
    shareOfNonzeroMinutesPct: number;
  };
  excludedTrauma: {
    incidents: number;
    minutes: number;
  };
  gtfsRouteCount: number;
  gtfsWeeklyTrips: number;
}

export interface TrackMatrix {
  totalIncidents: number;
  maxSlotCount: number;
  peakSlot: {
    day: string;
    dayIndex: number;
    hour: number;
    incidents: number;
    minutes: number;
  };
  quietestSlot: {
    day: string;
    dayIndex: number;
    hour: number;
    incidents: number;
    minutes: number;
  };
  counts: number[];
  norm: number[];
}

export interface CivicHeartbeatPayload {
  schemaVersion: string;
  issue: string;
  title: string;
  coverage: {
    windowStart: string;
    windowEnd: string;
    totalMonths: number;
    months2025: number;
    months2026Ytd: number;
  };
  systemSummary: {
    totalLoggedRows: number;
    totalZeroMinuteRows: number;
    totalZeroMinutePct: number;
    totalNonzeroRows: number;
    totalExcludedTraumaIncidents: number;
    totalExcludedTraumaMinutes: number;
    totalDiversionIncidents: number;
    totalDiversionMinutes: number;
    totalOperationalIncidents: number;
    totalOperationalMinutes: number;
    totalOperationalDays: number;
  };
  modes: {
    subway: ModeStats;
    streetcar: ModeStats;
    bus: ModeStats;
  };
  noOperator: {
    codes: string[];
    incidents: number;
    minutes: number;
    days: number;
    medianMin: number;
    meanMin: number;
    shareOfOperationalBusIncidentsPct: number;
  };
  diversionMultipliers: {
    subway: number;
    streetcar: number;
    bus: number;
  };
  days: string[];
  byDay: Array<{
    day: string;
    subway: number;
    streetcar: number;
    bus: number;
    noOperator: number;
  }>;
  tracks: {
    subway: TrackMatrix;
    streetcar: TrackMatrix;
    bus: TrackMatrix;
    noOperator: TrackMatrix;
  };
}

type TrackKey = 'bus' | 'streetcar' | 'subway';
type SpeedMode = 'chronograph' | '1x' | '0.5x';

type ContentVisibilityEvent = Event & { skipped?: boolean };

interface ThemeTokens {
  bgCanvas: string;
  bgCard: string;
  bgSurface: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  ruleHairline: string;
  ruleStrong: string;
  borderStrong: string;
  vizFocal: string;
  vizSeries2: string;
  vizSeries3: string;
  vizSeries4: string;
  vizGrid: string;
  tooltipShadow: string;
  fontMono: string;
  fontSans: string;
}

interface TooltipSpec {
  x: number;
  y: number;
  title: string;
  lines: string[];
  accentColor: string;
}

const SLOT_COUNT = 168;
const CHRONOGRAPH_SLOTS_PER_SEC = 0.55; // ~1.82s per hour slot (matches homepage Card 02)
const AUDIO_1X_SLOTS_PER_SEC = 4.0; // 250ms per hour slot (42s full week loop)
const AUDIO_HALF_SLOTS_PER_SEC = 2.0; // 500ms per hour slot
const NO_OP_DROPOUT_THRESHOLD = 0.35;

const SPEED_META: Record<
  SpeedMode,
  { slotsPerSec: number; buttonLabel: string; statusLabel: string; next: SpeedMode }
> = {
  chronograph: {
    slotsPerSec: CHRONOGRAPH_SLOTS_PER_SEC,
    buttonLabel: 'Speed: Chronograph',
    statusLabel: 'Chronograph sweep (0.55 hr/s)',
    next: '1x',
  },
  '1x': {
    slotsPerSec: AUDIO_1X_SLOTS_PER_SEC,
    buttonLabel: 'Speed: 1x Audio',
    statusLabel: 'Playing at 1x audio tempo',
    next: '0.5x',
  },
  '0.5x': {
    slotsPerSec: AUDIO_HALF_SLOTS_PER_SEC,
    buttonLabel: 'Speed: 0.5x Audio',
    statusLabel: 'Playing at 0.5x audio tempo',
    next: 'chronograph',
  },
};

function readThemeTokens(): ThemeTokens {
  const cs = window.getComputedStyle(document.documentElement);
  const token = (name: string): string => cs.getPropertyValue(name).trim();
  return {
    bgCanvas: token('--bg-canvas'),
    bgCard: token('--bg-card') || token('--bg-elevated'),
    bgSurface: token('--bg-surface'),
    inkPrimary: token('--ink-primary'),
    inkSecondary: token('--ink-secondary'),
    inkMuted: token('--ink-muted'),
    ruleHairline: token('--rule-hairline'),
    ruleStrong: token('--rule-strong'),
    borderStrong: token('--border-strong'),
    vizFocal: token('--viz-focal'),
    vizSeries2: token('--viz-series-2'),
    vizSeries3: token('--viz-series-3'),
    vizSeries4: token('--viz-series-4'),
    vizGrid: token('--viz-grid'),
    tooltipShadow: token('--canvas-tooltip-shadow'),
    fontMono: token('--font-mono') || 'monospace',
    fontSans: token('--font-sans') || 'sans-serif',
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function formatHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

function formatHour12(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h < 12 ? 'a.m.' : 'p.m.';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:00 ${suffix}`;
}

function formatSlotLabel(days: string[], slot: number): string {
  const safe = ((slot % SLOT_COUNT) + SLOT_COUNT) % SLOT_COUNT;
  const dayIndex = Math.floor(safe / 24) % 7;
  const hour = safe % 24;
  return `${days[dayIndex] ?? 'Mon'} ${formatHour(hour)}`;
}

function formatNumber(val: number): string {
  return val.toLocaleString('en-CA');
}

// Chronograph step-hold: smooth 250ms ease-out roll at each hour crossing, then hold exact verified integer
function easedStepHoldCount(arr: number[], pos: number): number {
  const cur = ((Math.floor(pos) % SLOT_COUNT) + SLOT_COUNT) % SLOT_COUNT;
  const prev = (cur + SLOT_COUNT - 1) % SLOT_COUNT;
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
}

function syncSliderVars(input: HTMLInputElement | null): void {
  if (!input) return;
  input.style.setProperty('--attr-min', input.min || '0');
  input.style.setProperty('--attr-max', input.max || '100');
  input.style.setProperty('--control-value', input.value || '0');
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
  canvasW: number,
  canvasH: number,
  tokens: ThemeTokens,
): void {
  ctx.save();
  const compact = canvasW < 480;
  const padX = compact ? 9 : 12;
  const padY = compact ? 7 : 9;
  const lineH = compact ? 14 : 16;
  const titleFont = `600 ${compact ? 10.5 : 11.5}px ${tokens.fontSans}`;
  const bodyFont = `500 ${compact ? 9.5 : 10.5}px ${tokens.fontMono}`;

  ctx.font = titleFont;
  let maxW = ctx.measureText(tip.title).width;
  ctx.font = bodyFont;
  for (const line of tip.lines) {
    maxW = Math.max(maxW, ctx.measureText(line).width);
  }

  const boxW = Math.min(canvasW - 20, maxW + padX * 2 + 10);
  const boxH = padY * 2 + lineH + tip.lines.length * lineH + 2;

  let bx = tip.x + 14;
  let by = tip.y - boxH / 2;
  if (bx + boxW > canvasW - 10) bx = tip.x - boxW - 14;
  if (bx < 10) bx = 10;
  if (by < 10) by = 10;
  if (by + boxH > canvasH - 10) by = canvasH - boxH - 10;

  ctx.shadowColor = tokens.tooltipShadow;
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  drawRoundedRect(ctx, bx, by, boxW, boxH, 5);
  ctx.fillStyle = tokens.bgCard;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 1;
  ctx.strokeStyle = tokens.borderStrong;
  ctx.stroke();

  ctx.fillStyle = tip.accentColor;
  ctx.fillRect(bx, by + 3, 3.5, boxH - 6);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = titleFont;
  ctx.fillStyle = tokens.inkPrimary;
  ctx.fillText(tip.title, bx + padX + 3, by + padY, boxW - padX * 2 - 4);

  ctx.font = bodyFont;
  ctx.fillStyle = tokens.inkSecondary;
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

class HeartbeatSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private trackGains: Record<TrackKey, GainNode | null> = {
    subway: null,
    streetcar: null,
    bus: null,
  };
  private breathBuffer: AudioBuffer | null = null;
  private muted = true;
  private volume = 0.75;

  public unlock(): void {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.12;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      const panMap: Record<TrackKey, number> = {
        subway: -0.25,
        streetcar: 0,
        bus: 0.25,
      };

      for (const track of ['subway', 'streetcar', 'bus'] as const) {
        const gain = this.ctx.createGain();
        gain.gain.value = 1;
        if (typeof this.ctx.createStereoPanner === 'function') {
          const panner = this.ctx.createStereoPanner();
          panner.pan.value = panMap[track];
          gain.connect(panner);
          panner.connect(this.compressor);
        } else {
          gain.connect(this.compressor);
        }
        this.trackGains[track] = gain;
      }

      // Deterministic soft noise buffer for bus driver-shortage breath rest
      const len = Math.floor(this.ctx.sampleRate * 0.06);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      let seed = 1337;
      for (let i = 0; i < len; i += 1) {
        seed = (seed * 16807) % 2147483647;
        const white = (seed / 2147483647) * 2 - 1;
        ch[i] = white * Math.sin((Math.PI * i) / len);
      }
      this.breathBuffer = buf;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public suspend(): void {
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyMasterGain();
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.applyMasterGain();
  }

  private applyMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this.muted ? 0 : this.volume;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.02);
  }

  public triggerSlot(
    data: CivicHeartbeatPayload,
    slot: number,
    activeTracks: Record<TrackKey, boolean>,
    includeDiversions: boolean,
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + 0.005;

    const subNorm = data.tracks.subway.norm[slot] ?? 0;
    const scNormRaw = data.tracks.streetcar.norm[slot] ?? 0;
    const busNormRaw = data.tracks.bus.norm[slot] ?? 0;
    const noOpNorm = data.tracks.noOperator.norm[slot] ?? 0;

    const scNorm = includeDiversions
      ? Math.min(1, scNormRaw * data.diversionMultipliers.streetcar)
      : scNormRaw;
    const busNorm = includeDiversions
      ? Math.min(1, busNormRaw * data.diversionMultipliers.bus)
      : busNormRaw;

    if (activeTracks.subway && subNorm > 0.01) {
      this.playSubway(now, subNorm);
    }
    if (activeTracks.streetcar && scNorm > 0.01) {
      this.playStreetcar(now, scNorm, includeDiversions);
    }
    if (activeTracks.bus && busNorm > 0.01) {
      if (noOpNorm >= NO_OP_DROPOUT_THRESHOLD) {
        this.playBusBreathRest(now, noOpNorm);
      } else {
        this.playBusPulse(now, busNorm, includeDiversions);
      }
    }
  }

  private playSubway(time: number, intensity: number): void {
    if (!this.ctx || !this.trackGains.subway) return;
    // Deep warm pulse: sine fundamental + soft fifth harmonic
    const baseFreq = 110 + intensity * 36.8;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(baseFreq, time);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(baseFreq * 1.5, time);

    const harmonicGain = this.ctx.createGain();
    harmonicGain.gain.value = 0.22;

    const peak = 0.08 + intensity * 0.24;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);

    osc1.connect(env);
    osc2.connect(harmonicGain);
    harmonicGain.connect(env);
    env.connect(this.trackGains.subway);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + 0.17);
    osc2.stop(time + 0.17);
  }

  private playStreetcar(time: number, intensity: number, includeDiversions: boolean): void {
    if (!this.ctx || !this.trackGains.streetcar) return;
    // Metallic rail chime: triangle + inharmonic bell overtone through bandpass
    const baseFreq = 493.88 + intensity * (includeDiversions ? 196 : 155);
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(baseFreq, time);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(baseFreq * 2.756, time);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.value = 0.18;

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(baseFreq * 1.6, time);
    filter.Q.value = 2.6;

    const peak = 0.06 + intensity * 0.2;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.155);

    osc1.connect(filter);
    osc2.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(env);
    env.connect(this.trackGains.streetcar);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + 0.165);
    osc2.stop(time + 0.165);
  }

  private playBusPulse(time: number, intensity: number, includeDiversions: boolean): void {
    if (!this.ctx || !this.trackGains.bus) return;
    // Percussive wood-bass pulse
    const baseFreq = 82.41 + intensity * (includeDiversions ? 32 : 24);
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * 1.35, time);
    osc.frequency.exponentialRampToValueAtTime(baseFreq, time + 0.045);

    const peak = 0.09 + intensity * 0.24;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);

    osc.connect(env);
    env.connect(this.trackGains.bus);

    osc.start(time);
    osc.stop(time + 0.14);
  }

  private playBusBreathRest(time: number, noOpIntensity: number): void {
    if (!this.ctx || !this.trackGains.bus || !this.breathBuffer) return;
    // Deliberate skipped beat + soft filtered breath cue for driver shortages
    const src = this.ctx.createBufferSource();
    src.buffer = this.breathBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, time);
    filter.Q.value = 1.8;

    const env = this.ctx.createGain();
    const peak = 0.035 + noOpIntensity * 0.055;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.trackGains.bus);

    src.start(time);
    src.stop(time + 0.06);
  }
}

export function initCivicHeartbeatPlayers(): void {
  const roots = document.querySelectorAll<HTMLElement>('[data-civic-heartbeat-player]');
  roots.forEach((root) => {
    if (root.dataset.playerInitialized === 'true') return;
    root.dataset.playerInitialized = 'true';
    void mountPlayer(root);
  });
}

async function mountPlayer(root: HTMLElement): Promise<void> {
  const dataUrl = root.dataset.dataUrl ?? '/data/civic-heartbeat/issue-01-ttc.json';
  const canvas = root.querySelector<HTMLCanvasElement>('[data-ch-canvas]');
  const playBtn = root.querySelector<HTMLButtonElement>('[data-ch-play]');
  const playLabel = root.querySelector<HTMLElement>('[data-ch-play-label]');
  const muteBtn = root.querySelector<HTMLButtonElement>('[data-ch-mute]');
  const muteLabel = root.querySelector<HTMLElement>('[data-ch-mute-label]');
  const volumeInput = root.querySelector<HTMLInputElement>('[data-ch-volume]');
  const speedBtn = root.querySelector<HTMLButtonElement>('[data-ch-speed]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-ch-reset]');
  const diversionsBtn = root.querySelector<HTMLButtonElement>('[data-ch-diversions]');
  const scrubber = root.querySelector<HTMLInputElement>('[data-ch-scrubber]');
  const slotTimeEl = root.querySelector<HTMLElement>('[data-ch-slot-time]');
  const slotSubwayEl = root.querySelector<HTMLElement>('[data-ch-slot-subway]');
  const slotStreetcarEl = root.querySelector<HTMLElement>('[data-ch-slot-streetcar]');
  const slotBusEl = root.querySelector<HTMLElement>('[data-ch-slot-bus]');
  const slotNoOpEl = root.querySelector<HTMLElement>('[data-ch-slot-noop]');
  const liveEl = root.querySelector<HTMLElement>('[data-ch-live]');
  const statusEl = root.querySelector<HTMLElement>('[data-ch-status]');
  const kpiDiversionNoteEl = root.querySelector<HTMLElement>('[data-ch-diversion-note]');

  if (!canvas || !playBtn || !muteBtn || !scrubber) return;
  const ctx2d = canvas.getContext('2d');
  if (!ctx2d) return;

  let data: CivicHeartbeatPayload;
  try {
    const resp = await fetch(dataUrl);
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    data = (await resp.json()) as CivicHeartbeatPayload;
  } catch {
    if (statusEl) {
      statusEl.textContent = 'Unable to load TTC delay dataset.';
    }
    return;
  }

  const synth = new HeartbeatSynth();
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let isReducedMotion = reducedMotionQuery.matches;

  let isPlaying = false;
  let isMuted = true;
  let volume = 0.75;
  let speedMode: SpeedMode = 'chronograph';
  let includeDiversions = false;
  let currentSlot = 0;
  let playPos = 0;
  let rafId: number | null = null;
  let reducedTimerId: number | null = null;
  let lastFrameMs = 0;
  let isVisible = true;
  let isSkipped = false;

  let hoveredSlot: number | null = null;
  let hoveredLane: TrackKey | null = null;
  let pointer = { x: 0, y: 0, active: false };
  let plotGeom = { padLeft: 78, padTop: 26, plotW: 300, plotH: 200, laneH: 66 };

  const isCanvasVisible = (): boolean => isVisible && !isSkipped;

  const trackMuted: Record<TrackKey, boolean> = {
    bus: false,
    streetcar: false,
    subway: false,
  };
  let soloTrack: TrackKey | null = null;

  const getActiveTracks = (): Record<TrackKey, boolean> => {
    if (soloTrack) {
      return {
        bus: soloTrack === 'bus',
        streetcar: soloTrack === 'streetcar',
        subway: soloTrack === 'subway',
      };
    }
    return {
      bus: !trackMuted.bus,
      streetcar: !trackMuted.streetcar,
      subway: !trackMuted.subway,
    };
  };

  const announce = (msg: string): void => {
    if (liveEl) {
      liveEl.textContent = msg;
    }
  };

  const updateStatusBadge = (): void => {
    if (!statusEl) return;
    if (isPlaying && isMuted) {
      statusEl.textContent = `${SPEED_META[speedMode].statusLabel} (muted)`;
    } else if (isPlaying) {
      statusEl.textContent = SPEED_META[speedMode].statusLabel;
    } else if (isReducedMotion) {
      statusEl.textContent = 'Static timeline (reduced motion active; scrub or press Play)';
    } else {
      statusEl.textContent = isMuted ? 'Paused · Muted by default' : 'Paused · Audio armed';
    }
  };

  const updateDiversionNote = (): void => {
    if (!kpiDiversionNoteEl) return;
    if (includeDiversions) {
      const scInc =
        data.modes.streetcar.operational.incidents + data.modes.streetcar.diversions.incidents;
      const busInc = data.modes.bus.operational.incidents + data.modes.bus.diversions.incidents;
      kpiDiversionNoteEl.textContent = `Diversions included (+${formatNumber(data.systemSummary.totalDiversionIncidents)} detour logs: Streetcar ${formatNumber(scInc)}, Bus ${formatNumber(busInc)}).`;
    } else {
      kpiDiversionNoteEl.textContent = `Standard operational delays only (${formatNumber(data.systemSummary.totalDiversionIncidents)} diversion detour logs separated).`;
    }
  };

  const updateSlotReadout = (announceNow: boolean, smoothRoll = false): void => {
    const inspectSlot = hoveredSlot ?? currentSlot;
    const label = formatSlotLabel(data.days, inspectSlot);
    const useRoll = smoothRoll && hoveredSlot === null && isPlaying && speedMode === 'chronograph';

    const busCount = useRoll
      ? easedStepHoldCount(data.tracks.bus.counts, playPos)
      : (data.tracks.bus.counts[inspectSlot] ?? 0);
    const scCount = useRoll
      ? easedStepHoldCount(data.tracks.streetcar.counts, playPos)
      : (data.tracks.streetcar.counts[inspectSlot] ?? 0);
    const subCount = useRoll
      ? easedStepHoldCount(data.tracks.subway.counts, playPos)
      : (data.tracks.subway.counts[inspectSlot] ?? 0);
    const noOpCount = useRoll
      ? easedStepHoldCount(data.tracks.noOperator.counts, playPos)
      : (data.tracks.noOperator.counts[inspectSlot] ?? 0);

    scrubber.value = String(currentSlot);
    scrubber.setAttribute('aria-valuetext', formatSlotLabel(data.days, currentSlot));
    syncSliderVars(scrubber);

    if (slotTimeEl) slotTimeEl.textContent = label;
    if (slotBusEl) slotBusEl.textContent = formatNumber(busCount);
    if (slotStreetcarEl) slotStreetcarEl.textContent = formatNumber(scCount);
    if (slotSubwayEl) slotSubwayEl.textContent = formatNumber(subCount);
    if (slotNoOpEl) slotNoOpEl.textContent = formatNumber(noOpCount);

    if (announceNow) {
      const curLabel = formatSlotLabel(data.days, currentSlot);
      const curBus = data.tracks.bus.counts[currentSlot] ?? 0;
      const curSc = data.tracks.streetcar.counts[currentSlot] ?? 0;
      const curSub = data.tracks.subway.counts[currentSlot] ?? 0;
      const curNoOp = data.tracks.noOperator.counts[currentSlot] ?? 0;
      announce(
        `${curLabel}: Bus ${curBus}, Streetcar ${curSc}, Subway ${curSub}, Driver shortage ${curNoOp}.`,
      );
    }
  };

  const drawCanvas = (): void => {
    if (!isCanvasVisible()) return;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(240, Math.round(rect.width));
    const cssH = Math.max(180, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    const tokens = readThemeTokens();
    const activeTracks = getActiveTracks();
    const compact = cssW < 520;

    // Background fill inside 6px tile
    ctx2d.fillStyle = tokens.bgCard;
    ctx2d.fillRect(0, 0, cssW, cssH);

    const padTop = 26;
    const padBottom = 10;
    const padLeft = compact ? 10 : 78;
    const padRight = 10;
    const plotW = Math.max(100, cssW - padLeft - padRight);
    const plotH = Math.max(120, cssH - padTop - padBottom);
    const laneH = plotH / 3;
    const slotW = plotW / SLOT_COUNT;

    plotGeom = { padLeft, padTop, plotW, plotH, laneH };

    // Day axis labels & vertical midnight rules
    ctx2d.font = `500 11px ${tokens.fontMono}`;
    ctx2d.textBaseline = 'middle';
    for (let d = 0; d < 7; d += 1) {
      const x = padLeft + ((d * 24) / SLOT_COUNT) * plotW;
      ctx2d.strokeStyle = tokens.vizGrid;
      ctx2d.lineWidth = 1;
      ctx2d.beginPath();
      ctx2d.moveTo(x, padTop);
      ctx2d.lineTo(x, padTop + plotH);
      ctx2d.stroke();

      ctx2d.fillStyle = tokens.inkMuted;
      ctx2d.textAlign = 'left';
      ctx2d.fillText(data.days[d] ?? '', x + 4, 13);
    }

    // Top strong border
    ctx2d.strokeStyle = tokens.ruleStrong;
    ctx2d.lineWidth = 1.5;
    ctx2d.beginPath();
    ctx2d.moveTo(padLeft, padTop);
    ctx2d.lineTo(padLeft + plotW, padTop);
    ctx2d.stroke();

    const lanes: Array<{
      key: TrackKey;
      label: string;
      color: string;
      norm: number[];
      divMult: number;
    }> = [
      {
        key: 'bus',
        label: 'Bus',
        color: tokens.vizFocal,
        norm: data.tracks.bus.norm,
        divMult: data.diversionMultipliers.bus,
      },
      {
        key: 'streetcar',
        label: 'Streetcar',
        color: tokens.vizSeries2,
        norm: data.tracks.streetcar.norm,
        divMult: data.diversionMultipliers.streetcar,
      },
      {
        key: 'subway',
        label: 'Subway',
        color: tokens.vizSeries4,
        norm: data.tracks.subway.norm,
        divMult: 1,
      },
    ];

    lanes.forEach((lane, laneIdx) => {
      const laneTop = padTop + laneIdx * laneH;
      const laneBottom = laneTop + laneH;
      const labelBandH = compact ? 16 : 6;
      const maxBarH = Math.max(16, laneH - labelBandH - 8);
      const isEnabled = activeTracks[lane.key];
      const isHovered = hoveredLane === lane.key;
      const laneFocusAlpha =
        hoveredLane !== null && isEnabled ? (isHovered ? 1 : 0.35) : isEnabled ? 0.92 : 0.2;

      // Horizontal lane divider
      ctx2d.strokeStyle = laneIdx === 2 ? tokens.ruleStrong : tokens.ruleHairline;
      ctx2d.lineWidth = laneIdx === 2 ? 1.5 : 1;
      ctx2d.beginPath();
      ctx2d.moveTo(padLeft, laneBottom);
      ctx2d.lineTo(padLeft + plotW, laneBottom);
      ctx2d.stroke();

      // Bars for each 168-hour slot
      ctx2d.save();
      ctx2d.globalAlpha = laneFocusAlpha;
      for (let i = 0; i < SLOT_COUNT; i += 1) {
        const val = lane.norm[i] ?? 0;
        const x = padLeft + i * slotW;
        const barW = Math.max(1, slotW - 0.5);

        if (val <= 0.005 && lane.key === 'subway') {
          // Hollow tick along baseline for zero-incident hours
          ctx2d.strokeStyle = lane.color;
          ctx2d.lineWidth = 1;
          ctx2d.strokeRect(x + 0.5, laneBottom - 4, Math.max(1, barW - 1), 3);
          continue;
        }

        const baseH = Math.max(1.5, val * maxBarH);
        ctx2d.fillStyle = lane.color;
        ctx2d.fillRect(x, laneBottom - baseH, barW, baseH);

        // Diversion overlay cap when Include Diversions is active
        if (includeDiversions && lane.divMult > 1) {
          const scaled = Math.min(1, val * lane.divMult);
          const totalH = Math.max(baseH, scaled * maxBarH);
          const capH = totalH - baseH;
          if (capH > 0.5) {
            ctx2d.save();
            ctx2d.globalAlpha = laneFocusAlpha * 0.42;
            ctx2d.fillStyle = lane.color;
            ctx2d.fillRect(x, laneBottom - totalH, barW, capH);
            ctx2d.restore();
          }
        }

        // Bus driver-shortage amber ochre notch marker
        if (lane.key === 'bus') {
          const noOp = data.tracks.noOperator.norm[i] ?? 0;
          if (noOp >= NO_OP_DROPOUT_THRESHOLD) {
            ctx2d.save();
            ctx2d.fillStyle = tokens.vizSeries3;
            const notchY = Math.max(laneTop + labelBandH, laneBottom - baseH - 4);
            ctx2d.fillRect(x, notchY, Math.max(2, barW), 3);
            ctx2d.restore();
          }
        }
      }
      ctx2d.restore();

      // Lane title: above lane baseline on narrow mobile (<520px) so "Streetcar" never clips;
      // right-aligned in generous left gutter on wider screens
      ctx2d.save();
      ctx2d.globalAlpha =
        hoveredLane !== null && isEnabled ? (isHovered ? 1 : 0.45) : isEnabled ? 1 : 0.4;
      ctx2d.font = `600 11px ${tokens.fontMono}`;
      if (compact) {
        const textW = ctx2d.measureText(lane.label).width;
        drawRoundedRect(ctx2d, padLeft + 4, laneTop + 3, textW + 10, 15, 3);
        ctx2d.fillStyle = tokens.bgCard;
        ctx2d.fill();
        ctx2d.fillStyle = lane.color;
        ctx2d.textAlign = 'left';
        ctx2d.textBaseline = 'middle';
        ctx2d.fillText(lane.label, padLeft + 9, laneTop + 10.5);
      } else {
        ctx2d.fillStyle = lane.color;
        ctx2d.textAlign = 'right';
        ctx2d.textBaseline = 'middle';
        ctx2d.fillText(lane.label, padLeft - 10, laneTop + laneH / 2);
      }
      ctx2d.restore();
    });

    // Hover slot hairline highlight
    if (hoveredSlot !== null) {
      const hoverX = padLeft + (hoveredSlot + 0.5) * slotW;
      ctx2d.save();
      ctx2d.strokeStyle = tokens.borderStrong;
      ctx2d.lineWidth = 1;
      ctx2d.setLineDash([3, 3]);
      ctx2d.beginPath();
      ctx2d.moveTo(hoverX, padTop);
      ctx2d.lineTo(hoverX, padTop + plotH);
      ctx2d.stroke();
      ctx2d.restore();
    }

    // Smooth continuous playhead (snaps cleanly to playPos during chronograph playback)
    const headPos = isPlaying && !isReducedMotion ? playPos : currentSlot + 0.5;
    const playX = padLeft + (headPos / SLOT_COUNT) * plotW;
    ctx2d.strokeStyle = tokens.ruleStrong;
    ctx2d.lineWidth = 1.75;
    ctx2d.beginPath();
    ctx2d.moveTo(playX, padTop - 4);
    ctx2d.lineTo(playX, padTop + plotH);
    ctx2d.stroke();

    // Small playhead cap triangle
    ctx2d.fillStyle = tokens.vizFocal;
    ctx2d.beginPath();
    ctx2d.moveTo(playX, padTop + 1);
    ctx2d.lineTo(playX - 4, padTop - 5);
    ctx2d.lineTo(playX + 4, padTop - 5);
    ctx2d.closePath();
    ctx2d.fill();

    // Flowy hover tooltip clamped inside canvas
    if (pointer.active && hoveredSlot !== null) {
      const s = hoveredSlot;
      const dayName = (data.days[Math.floor(s / 24) % 7] ?? 'Mon').toUpperCase();
      const hour = s % 24;
      const busC = data.tracks.bus.counts[s] ?? 0;
      const scC = data.tracks.streetcar.counts[s] ?? 0;
      const subC = data.tracks.subway.counts[s] ?? 0;
      const noOpC = data.tracks.noOperator.counts[s] ?? 0;

      const accent =
        hoveredLane === 'streetcar'
          ? tokens.vizSeries2
          : hoveredLane === 'subway'
            ? tokens.vizSeries4
            : tokens.vizFocal;

      const lines = [
        `Bus: ${formatNumber(busC)} delays`,
        `Streetcar: ${formatNumber(scC)} delays`,
        `Subway: ${formatNumber(subC)} delays`,
        `Driver shortage: ${formatNumber(noOpC)}`,
      ];
      if (includeDiversions) {
        lines.push('Diversions overlay: ON');
      }

      drawTooltip(
        ctx2d,
        {
          x: pointer.x,
          y: pointer.y,
          title: `${dayName} · ${formatHour(hour)} (${formatHour12(hour)})`,
          lines,
          accentColor: accent,
        },
        cssW,
        cssH,
        tokens,
      );
    }
  };

  const stopLoops = (): void => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (reducedTimerId !== null) {
      window.clearInterval(reducedTimerId);
      reducedTimerId = null;
    }
  };

  const stepDiscreteSlot = (): void => {
    currentSlot = (currentSlot + 1) % SLOT_COUNT;
    playPos = currentSlot;
    synth.triggerSlot(data, currentSlot, getActiveTracks(), includeDiversions);
    const isDayBoundary = currentSlot % 24 === 0;
    updateSlotReadout(isDayBoundary, false);
    if (isCanvasVisible()) {
      drawCanvas();
    }
  };

  const startLoop = (): void => {
    stopLoops();
    const rate = SPEED_META[speedMode].slotsPerSec;

    if (isReducedMotion) {
      const stepMs = Math.round(1000 / rate);
      reducedTimerId = window.setInterval(() => {
        if (!isPlaying) return;
        stepDiscreteSlot();
      }, stepMs);
      return;
    }

    lastFrameMs = performance.now();
    const tick = (now: number): void => {
      if (!isPlaying) return;
      const dt = Math.min(0.1, Math.max(0, (now - lastFrameMs) / 1000));
      lastFrameMs = now;

      const curRate = SPEED_META[speedMode].slotsPerSec;
      const prevSlot = Math.floor(playPos) % SLOT_COUNT;
      playPos = (playPos + dt * curRate) % SLOT_COUNT;
      const nextSlot = Math.floor(playPos) % SLOT_COUNT;

      if (nextSlot !== prevSlot) {
        currentSlot = nextSlot;
        synth.triggerSlot(data, currentSlot, getActiveTracks(), includeDiversions);
        const isDayBoundary = currentSlot % 24 === 0;
        updateSlotReadout(isDayBoundary, true);
      } else if (speedMode === 'chronograph') {
        updateSlotReadout(false, true);
      }

      if (isCanvasVisible()) {
        drawCanvas();
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
  };

  const setPlaying = (nextPlaying: boolean): void => {
    isPlaying = nextPlaying;
    playBtn.setAttribute('aria-pressed', String(isPlaying));
    if (playLabel) {
      playLabel.textContent = isPlaying ? 'Pause' : 'Play Weekly Sweep';
    }
    if (isPlaying) {
      synth.unlock();
      synth.triggerSlot(data, currentSlot, getActiveTracks(), includeDiversions);
      startLoop();
    } else {
      stopLoops();
      updateSlotReadout(true, false);
    }
    updateStatusBadge();
    drawCanvas();
  };

  const setMuted = (nextMuted: boolean): void => {
    isMuted = nextMuted;
    synth.setMuted(isMuted);
    muteBtn.setAttribute('aria-pressed', String(isMuted));
    if (muteLabel) {
      muteLabel.textContent = isMuted ? 'Unmute audio' : 'Mute audio';
    }
    if (!isMuted) {
      synth.unlock();
    }
    updateStatusBadge();
  };

  const syncTrackButtons = (): void => {
    for (const track of ['bus', 'streetcar', 'subway'] as const) {
      const soloBtn = root.querySelector<HTMLButtonElement>(`[data-ch-track-solo="${track}"]`);
      const tMuteBtn = root.querySelector<HTMLButtonElement>(`[data-ch-track-mute="${track}"]`);
      if (soloBtn) {
        const isSolo = soloTrack === track;
        soloBtn.setAttribute('aria-pressed', String(isSolo));
      }
      if (tMuteBtn) {
        const isTMuted = trackMuted[track];
        tMuteBtn.setAttribute('aria-pressed', String(isTMuted));
        tMuteBtn.classList.toggle('line-through', isTMuted);
      }
    }
    drawCanvas();
  };

  const resolveCanvasPointer = (ev: PointerEvent | MouseEvent): { x: number; y: number } => {
    const rect = canvas.getBoundingClientRect();
    const cw = canvas.clientWidth || rect.width;
    const ch = canvas.clientHeight || rect.height;
    if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
    return {
      x: ((ev.clientX - rect.left) / rect.width) * cw,
      y: ((ev.clientY - rect.top) / rect.height) * ch,
    };
  };

  const hitTestSlotAndLane = (
    x: number,
    y: number,
  ): { slot: number | null; lane: TrackKey | null } => {
    const { padLeft, padTop, plotW, plotH, laneH } = plotGeom;
    if (x < padLeft || x > padLeft + plotW || y < padTop || y > padTop + plotH) {
      return { slot: null, lane: null };
    }
    const frac = clamp((x - padLeft) / plotW, 0, 0.9999);
    const slot = clamp(Math.floor(frac * SLOT_COUNT), 0, SLOT_COUNT - 1);
    const laneIdx = clamp(Math.floor((y - padTop) / laneH), 0, 2);
    const laneOrder: TrackKey[] = ['bus', 'streetcar', 'subway'];
    return { slot, lane: laneOrder[laneIdx] ?? 'bus' };
  };

  canvas.addEventListener('pointermove', (ev) => {
    const pt = resolveCanvasPointer(ev);
    const hit = hitTestSlotAndLane(pt.x, pt.y);
    pointer = { x: pt.x, y: pt.y, active: hit.slot !== null };
    hoveredSlot = hit.slot;
    hoveredLane = hit.lane;
    updateSlotReadout(false, false);
    drawCanvas();
  });

  canvas.addEventListener('pointerleave', () => {
    pointer = { x: 0, y: 0, active: false };
    hoveredSlot = null;
    hoveredLane = null;
    updateSlotReadout(false, false);
    drawCanvas();
  });

  canvas.addEventListener('click', (ev) => {
    const pt = resolveCanvasPointer(ev);
    const hit = hitTestSlotAndLane(pt.x, pt.y);
    if (hit.slot === null) return;
    currentSlot = hit.slot;
    playPos = hit.slot;
    if (!isMuted && isPlaying) {
      synth.triggerSlot(data, currentSlot, getActiveTracks(), includeDiversions);
    }
    updateSlotReadout(true, false);
    drawCanvas();
  });

  // Event listeners
  playBtn.addEventListener('click', () => {
    setPlaying(!isPlaying);
  });

  muteBtn.addEventListener('click', () => {
    setMuted(!isMuted);
    announce(isMuted ? 'Audio muted.' : 'Audio unmuted.');
  });

  if (volumeInput) {
    syncSliderVars(volumeInput);
    volumeInput.addEventListener('input', () => {
      syncSliderVars(volumeInput);
      const val = Number(volumeInput.value) / 100;
      volume = Number.isFinite(val) ? Math.max(0, Math.min(1, val)) : 0.75;
      synth.setVolume(volume);
      if (volume === 0 && !isMuted) {
        setMuted(true);
      } else if (volume > 0 && isMuted) {
        setMuted(false);
      }
    });
  }

  if (speedBtn) {
    speedBtn.addEventListener('click', () => {
      speedMode = SPEED_META[speedMode].next;
      speedBtn.setAttribute('aria-pressed', String(speedMode !== 'chronograph'));
      speedBtn.textContent = SPEED_META[speedMode].buttonLabel;
      if (isPlaying && isReducedMotion) {
        startLoop();
      }
      updateStatusBadge();
      announce(`Playback tempo set to ${SPEED_META[speedMode].buttonLabel}.`);
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      currentSlot = 0;
      playPos = 0;
      setPlaying(false);
      updateSlotReadout(true, false);
      drawCanvas();
    });
  }

  if (diversionsBtn) {
    diversionsBtn.addEventListener('click', () => {
      includeDiversions = !includeDiversions;
      diversionsBtn.setAttribute('aria-pressed', String(includeDiversions));
      updateDiversionNote();
      drawCanvas();
      announce(
        includeDiversions
          ? 'Diversions included in streetcar and bus layers.'
          : 'Diversions separated from streetcar and bus layers.',
      );
    });
  }

  for (const track of ['bus', 'streetcar', 'subway'] as const) {
    const soloBtn = root.querySelector<HTMLButtonElement>(`[data-ch-track-solo="${track}"]`);
    const tMuteBtn = root.querySelector<HTMLButtonElement>(`[data-ch-track-mute="${track}"]`);
    soloBtn?.addEventListener('click', () => {
      soloTrack = soloTrack === track ? null : track;
      syncTrackButtons();
      announce(soloTrack ? `Soloed ${track} track.` : 'Cleared track solo.');
    });
    tMuteBtn?.addEventListener('click', () => {
      trackMuted[track] = !trackMuted[track];
      if (soloTrack === track && trackMuted[track]) {
        soloTrack = null;
      }
      syncTrackButtons();
      announce(trackMuted[track] ? `Muted ${track} track.` : `Unmuted ${track} track.`);
    });
  }

  scrubber.addEventListener('input', () => {
    const nextSlot = Number(scrubber.value);
    if (!Number.isFinite(nextSlot)) return;
    currentSlot = Math.max(0, Math.min(SLOT_COUNT - 1, Math.round(nextSlot)));
    playPos = currentSlot;
    updateSlotReadout(true, false);
    drawCanvas();
  });

  // Theme change reactivity (Light <-> Dark)
  const themeObserver = new MutationObserver(() => {
    drawCanvas();
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  // Responsive canvas redraw
  if (typeof ResizeObserver === 'function') {
    const resizeObserver = new ResizeObserver(() => {
      drawCanvas();
    });
    resizeObserver.observe(canvas);
  } else {
    globalThis.addEventListener('resize', drawCanvas);
  }

  // Reduced motion listener
  reducedMotionQuery.addEventListener('change', (ev) => {
    isReducedMotion = ev.matches;
    if (isPlaying) {
      startLoop();
    }
    updateStatusBadge();
    drawCanvas();
  });

  // Offscreen canvas visibility gating (skip canvas repaints without stopping Web Audio playback)
  let intersectionObserver: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        const wasVisible = isCanvasVisible();
        isVisible = entry.isIntersecting;
        if (!wasVisible && isCanvasVisible()) {
          drawCanvas();
        }
      },
      { threshold: 0 },
    );
    intersectionObserver.observe(canvas);
  }

  const onContentVisibilityChange = (ev: Event): void => {
    const cvEv = ev as ContentVisibilityEvent;
    const wasVisible = isCanvasVisible();
    isSkipped = Boolean(cvEv.skipped);
    if (!wasVisible && isCanvasVisible()) {
      drawCanvas();
    }
  };
  canvas.addEventListener('contentvisibilityautostatechange', onContentVisibilityChange);

  // Auto-pause on tab hide / page unload
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && isPlaying) {
      setPlaying(false);
      synth.suspend();
    }
  });
  window.addEventListener('pagehide', (ev) => {
    stopLoops();
    synth.suspend();
    if (!ev.persisted) {
      intersectionObserver?.disconnect();
      intersectionObserver = null;
      canvas.removeEventListener('contentvisibilityautostatechange', onContentVisibilityChange);
    }
  });

  // Initial render
  setMuted(true);
  updateDiversionNote();
  updateSlotReadout(false, false);
  updateStatusBadge();
  syncTrackButtons();
  drawCanvas();
  root.dataset.playerReady = 'true';
}
