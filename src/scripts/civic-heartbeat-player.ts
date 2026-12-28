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

type TrackKey = 'subway' | 'streetcar' | 'bus';

type ContentVisibilityEvent = Event & { skipped?: boolean };

interface ThemeTokens {
  bgCanvas: string;
  bgSurface: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  ruleHairline: string;
  ruleStrong: string;
  vizFocal: string;
  vizSeries2: string;
  vizSeries3: string;
  vizGrid: string;
  fontMono: string;
}

const SLOT_COUNT = 168;
const BASE_SLOT_MS = 250; // 42.0 seconds per 168-hour week at 1x
const NO_OP_DROPOUT_THRESHOLD = 0.35;

function readThemeTokens(): ThemeTokens {
  const cs = window.getComputedStyle(document.documentElement);
  const token = (name: string): string => cs.getPropertyValue(name).trim();
  return {
    bgCanvas: token('--bg-canvas'),
    bgSurface: token('--bg-surface'),
    inkPrimary: token('--ink-primary'),
    inkSecondary: token('--ink-secondary'),
    inkMuted: token('--ink-muted'),
    ruleHairline: token('--rule-hairline'),
    ruleStrong: token('--rule-strong'),
    vizFocal: token('--viz-focal'),
    vizSeries2: token('--viz-series-2'),
    vizSeries3: token('--viz-series-3'),
    vizGrid: token('--viz-grid'),
    fontMono: token('--font-mono') || 'monospace',
  };
}

function formatHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

function formatSlotLabel(days: string[], slot: number): string {
  const dayIndex = Math.floor(slot / 24) % 7;
  const hour = slot % 24;
  return `${days[dayIndex] ?? 'Mon'} ${formatHour(hour)}`;
}

function formatNumber(val: number): string {
  return val.toLocaleString('en-CA');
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

      // Deterministic soft noise buffer for bus no-operator breath rest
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
    // Deliberate skipped beat + soft filtered breath cue for no_operator_available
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
      statusEl.textContent = 'Unable to load TTC heartbeat dataset.';
    }
    return;
  }

  const synth = new HeartbeatSynth();
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let isReducedMotion = reducedMotionQuery.matches;

  let isPlaying = false;
  let isMuted = true;
  let volume = 0.75;
  let halfSpeed = false;
  let includeDiversions = false;
  let currentSlot = 0;
  let rafId: number | null = null;
  let reducedTimerId: number | null = null;
  let lastStepMs = 0;
  let isVisible = true;
  let isSkipped = false;

  const isCanvasVisible = (): boolean => isVisible && !isSkipped;

  const trackMuted: Record<TrackKey, boolean> = {
    subway: false,
    streetcar: false,
    bus: false,
  };
  let soloTrack: TrackKey | null = null;

  const getActiveTracks = (): Record<TrackKey, boolean> => {
    if (soloTrack) {
      return {
        subway: soloTrack === 'subway',
        streetcar: soloTrack === 'streetcar',
        bus: soloTrack === 'bus',
      };
    }
    return {
      subway: !trackMuted.subway,
      streetcar: !trackMuted.streetcar,
      bus: !trackMuted.bus,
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
      statusEl.textContent = 'Playing visually (muted: activate Unmute to hear Web Audio)';
    } else if (isPlaying) {
      statusEl.textContent = halfSpeed ? 'Playing at 0.5x speed' : 'Playing Mon to Sun loop';
    } else if (isReducedMotion) {
      statusEl.textContent = 'Static spectrogram (reduced motion active; scrub or press Play)';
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

  const updateSlotReadout = (announceNow: boolean): void => {
    const label = formatSlotLabel(data.days, currentSlot);
    const subCount = data.tracks.subway.counts[currentSlot] ?? 0;
    const scCount = data.tracks.streetcar.counts[currentSlot] ?? 0;
    const busCount = data.tracks.bus.counts[currentSlot] ?? 0;
    const noOpCount = data.tracks.noOperator.counts[currentSlot] ?? 0;

    scrubber.value = String(currentSlot);
    scrubber.setAttribute('aria-valuetext', label);

    if (slotTimeEl) slotTimeEl.textContent = label;
    if (slotSubwayEl) slotSubwayEl.textContent = formatNumber(subCount);
    if (slotStreetcarEl) slotStreetcarEl.textContent = formatNumber(scCount);
    if (slotBusEl) slotBusEl.textContent = formatNumber(busCount);
    if (slotNoOpEl) slotNoOpEl.textContent = formatNumber(noOpCount);

    if (announceNow) {
      announce(
        `${label}: Subway ${subCount}, Streetcar ${scCount}, Bus ${busCount}, No Operator ${noOpCount}.`,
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

    // Background fill
    ctx2d.fillStyle = tokens.bgCanvas;
    ctx2d.fillRect(0, 0, cssW, cssH);

    const padTop = 24;
    const padBottom = 10;
    const padLeft = cssW < 480 ? 52 : 72;
    const padRight = 10;
    const plotW = Math.max(100, cssW - padLeft - padRight);
    const plotH = Math.max(100, cssH - padTop - padBottom);
    const laneH = plotH / 3;
    const slotW = plotW / SLOT_COUNT;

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
      ctx2d.fillText(data.days[d] ?? '', x + 4, 12);
    }

    // Top strong border & lane dividers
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
        key: 'subway',
        label: 'Subway',
        color: tokens.vizFocal,
        norm: data.tracks.subway.norm,
        divMult: 1,
      },
      {
        key: 'streetcar',
        label: 'Streetcar',
        color: tokens.vizSeries2,
        norm: data.tracks.streetcar.norm,
        divMult: data.diversionMultipliers.streetcar,
      },
      {
        key: 'bus',
        label: 'Bus',
        color: tokens.vizSeries3,
        norm: data.tracks.bus.norm,
        divMult: data.diversionMultipliers.bus,
      },
    ];

    lanes.forEach((lane, laneIdx) => {
      const laneTop = padTop + laneIdx * laneH;
      const laneBottom = laneTop + laneH;
      const maxBarH = laneH - 12;
      const isEnabled = activeTracks[lane.key];

      // Horizontal lane divider
      ctx2d.strokeStyle = laneIdx === 2 ? tokens.ruleStrong : tokens.ruleHairline;
      ctx2d.lineWidth = laneIdx === 2 ? 1.5 : 1;
      ctx2d.beginPath();
      ctx2d.moveTo(padLeft, laneBottom);
      ctx2d.lineTo(padLeft + plotW, laneBottom);
      ctx2d.stroke();

      // Left lane label
      ctx2d.save();
      ctx2d.globalAlpha = isEnabled ? 1 : 0.4;
      ctx2d.fillStyle = tokens.inkPrimary;
      ctx2d.font = `500 11px ${tokens.fontMono}`;
      ctx2d.textAlign = 'right';
      ctx2d.textBaseline = 'middle';
      ctx2d.fillText(lane.label, padLeft - 8, laneTop + laneH / 2);
      ctx2d.restore();

      // Bars for each 168-hour slot
      ctx2d.save();
      ctx2d.globalAlpha = isEnabled ? 0.9 : 0.2;
      for (let i = 0; i < SLOT_COUNT; i += 1) {
        const val = lane.norm[i] ?? 0;
        const x = padLeft + i * slotW;
        const barW = Math.max(1, slotW - 0.5);

        if (val <= 0.005 && lane.key === 'subway') {
          // Faint hollow tick along baseline for zero-incident hours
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
            ctx2d.globalAlpha = isEnabled ? 0.38 : 0.1;
            ctx2d.fillStyle = lane.color;
            ctx2d.fillRect(x, laneBottom - totalH, barW, capH);
            ctx2d.restore();
          }
        }

        // Bus no-operator dropout open notch marker
        if (lane.key === 'bus') {
          const noOp = data.tracks.noOperator.norm[i] ?? 0;
          if (noOp >= NO_OP_DROPOUT_THRESHOLD) {
            ctx2d.save();
            ctx2d.fillStyle = tokens.bgCanvas;
            ctx2d.strokeStyle = tokens.inkPrimary;
            ctx2d.lineWidth = 1;
            const notchY = laneBottom - baseH - 4;
            ctx2d.fillRect(x, Math.max(laneTop + 2, notchY), Math.max(2, barW), 3);
            ctx2d.strokeRect(x, Math.max(laneTop + 2, notchY), Math.max(2, barW), 3);
            ctx2d.restore();
          }
        }
      }
      ctx2d.restore();
    });

    // Crisp vertical playhead
    const playX = padLeft + (currentSlot + 0.5) * slotW;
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

  const advanceSlot = (): void => {
    currentSlot = (currentSlot + 1) % SLOT_COUNT;
    synth.triggerSlot(data, currentSlot, getActiveTracks(), includeDiversions);
    // Throttle aria-live announcements to day boundaries during playback
    const isDayBoundary = currentSlot % 24 === 0;
    updateSlotReadout(isDayBoundary);
    if (isCanvasVisible()) {
      drawCanvas();
    }
  };

  const startLoop = (): void => {
    stopLoops();
    const stepMs = halfSpeed ? BASE_SLOT_MS * 2 : BASE_SLOT_MS;

    if (isReducedMotion) {
      reducedTimerId = window.setInterval(() => {
        if (!isPlaying) return;
        advanceSlot();
      }, stepMs);
      return;
    }

    lastStepMs = performance.now();
    const tick = (now: number): void => {
      if (!isPlaying) return;
      const interval = halfSpeed ? BASE_SLOT_MS * 2 : BASE_SLOT_MS;
      if (now - lastStepMs >= interval) {
        lastStepMs = now;
        advanceSlot();
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
  };

  const setPlaying = (nextPlaying: boolean): void => {
    isPlaying = nextPlaying;
    playBtn.setAttribute('aria-pressed', String(isPlaying));
    if (playLabel) {
      playLabel.textContent = isPlaying ? 'Pause' : 'Play Civic Heartbeat';
    }
    if (isPlaying) {
      synth.unlock();
      synth.triggerSlot(data, currentSlot, getActiveTracks(), includeDiversions);
      startLoop();
    } else {
      stopLoops();
      updateSlotReadout(true);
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
    for (const track of ['subway', 'streetcar', 'bus'] as const) {
      const soloBtn = root.querySelector<HTMLButtonElement>(`[data-ch-track-solo="${track}"]`);
      const tMuteBtn = root.querySelector<HTMLButtonElement>(`[data-ch-track-mute="${track}"]`);
      if (soloBtn) {
        const isSolo = soloTrack === track;
        soloBtn.setAttribute('aria-pressed', String(isSolo));
        soloBtn.classList.toggle('bg-accent-primary', isSolo);
        soloBtn.classList.toggle('text-ink-on-accent', isSolo);
        soloBtn.classList.toggle('border-accent-primary', isSolo);
      }
      if (tMuteBtn) {
        const isTMuted = trackMuted[track];
        tMuteBtn.setAttribute('aria-pressed', String(isTMuted));
        tMuteBtn.classList.toggle('bg-bg-surface', isTMuted);
        tMuteBtn.classList.toggle('text-ink-muted', isTMuted);
        tMuteBtn.classList.toggle('line-through', isTMuted);
      }
    }
    drawCanvas();
  };

  // Event listeners
  playBtn.addEventListener('click', () => {
    setPlaying(!isPlaying);
  });

  muteBtn.addEventListener('click', () => {
    setMuted(!isMuted);
    announce(isMuted ? 'Audio muted.' : 'Audio unmuted.');
  });

  if (volumeInput) {
    volumeInput.addEventListener('input', () => {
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
      halfSpeed = !halfSpeed;
      speedBtn.setAttribute('aria-pressed', String(halfSpeed));
      speedBtn.textContent = halfSpeed ? 'Speed: 0.5x' : 'Speed: 1x';
      if (isPlaying && isReducedMotion) {
        startLoop();
      }
      updateStatusBadge();
      announce(halfSpeed ? 'Playback speed set to 0.5x.' : 'Playback speed set to 1x.');
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      currentSlot = 0;
      setPlaying(false);
      updateSlotReadout(true);
      drawCanvas();
    });
  }

  if (diversionsBtn) {
    diversionsBtn.addEventListener('click', () => {
      includeDiversions = !includeDiversions;
      diversionsBtn.setAttribute('aria-pressed', String(includeDiversions));
      diversionsBtn.classList.toggle('bg-accent-soft', includeDiversions);
      diversionsBtn.classList.toggle('border-accent-primary', includeDiversions);
      diversionsBtn.classList.toggle('text-accent-deep', includeDiversions);
      updateDiversionNote();
      drawCanvas();
      announce(
        includeDiversions
          ? 'Diversions included in streetcar and bus layers.'
          : 'Diversions separated from streetcar and bus layers.',
      );
    });
  }

  for (const track of ['subway', 'streetcar', 'bus'] as const) {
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
    updateSlotReadout(true);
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
  updateSlotReadout(false);
  updateStatusBadge();
  syncTrackButtons();
  drawCanvas();
  root.dataset.playerReady = 'true';
}
