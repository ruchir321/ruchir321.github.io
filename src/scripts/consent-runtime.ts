export interface BeaconContext {
  path: string;
  canSend: () => boolean;
  normPath: (raw: string) => string;
  utmKey: string;
  prefix: string;
}

export interface BeaconCollector {
  activate: (ctx: BeaconContext) => void;
  deactivate: () => void;
}

const sanitizeSlug = (value: string, maxLen = 64): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9_.:/-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen);

const pathSlug = (p: string): string =>
  p === '/' ? 'home' : (p.split('/').filter(Boolean).pop() ?? 'page');

const camelToSnake = (value: string): string =>
  value.replace(/[A-Z]/g, (match) => `_${match.toLowerCase()}`);

const classifyRouteGroup = (path: string): string => {
  const seg = path.split('/')[1] ?? '';
  if (!seg) return 'home';
  if (seg === 'writing' || seg === 'resume') return seg;
  if (seg === 'about' || /^\/projects(\/|\/index\.html)?$/.test(path)) return 'portfolio';
  if (seg === 'projects') return 'project_case_study';
  if (/^(atlas|wards|towers|episodes)$/.test(seg)) return 'civic_atlas';
  if (/^(privacy|terms|corrections|editorial-standards|methodology)$/.test(seg)) return 'legal';
  return 'other';
};

const extractExternalRefHost = (): string => {
  try {
    const parsed = new URL(document.referrer);
    const host = parsed.hostname.toLowerCase();
    if (
      parsed.origin !== location.origin &&
      !/^\d{1,3}(\.\d{1,3}){3}$/.test(host) &&
      !/[:[\]]/.test(host) &&
      /^[a-z0-9.-]+$/.test(host)
    ) {
      return host.slice(0, 64);
    }
  } catch {
    // Ignore malformed or missing referrer
  }
  return '';
};

const generateSid = (): string => {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    }
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(8);
      crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Ignore restricted crypto environments
  }
  return '';
};

const readSession = (key: string): string | null => {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
};

const encoder = new TextEncoder();
const utf8Len = (text: string): number => encoder.encode(text).length;

let active = false;
let bound = false;
let pvSent = false;
let syn = 0;
let activeCtx: BeaconContext | null = null;
let attribution: Record<string, string> = {};
let routeGroup = 'other';
let slug = 'page';
const refHost = extractExternalRefHost();

const sendEvent = (ev: string, ent: string, act: string, lbl = '', val?: number): void => {
  if (!active || !activeCtx || !activeCtx.canSend()) return;
  const payload: Record<string, string | number> = {
    v: 1,
    event: ev,
    path: activeCtx.path,
    ...attribution,
    route_group: routeGroup,
    entity_id: sanitizeSlug(ent) || slug,
    action: sanitizeSlug(act, 48) || 'interact',
    label: sanitizeSlug(lbl),
    vp: innerWidth < 640 ? 'mobile' : innerWidth < 1024 ? 'tablet' : 'desktop',
    syn,
    ...(val === undefined ? {} : { val: +val.toFixed(2) }),
    ...(refHost ? { ref_host: refHost } : {}),
  };

  let body = JSON.stringify(payload);
  if (utf8Len(body) > 512) {
    const trimOrder: Array<[string, string | undefined]> = [
      ['label', ''],
      ['utm_content', undefined],
      ['utm_campaign', undefined],
      ['entity_id', String(payload.entity_id).slice(0, 16) || 'item'],
      ['ref_host', undefined],
      ['landing_path', '/'],
    ];
    for (const [key, replacement] of trimOrder) {
      if (replacement === undefined) delete payload[key];
      else payload[key] = replacement;
      body = JSON.stringify(payload);
      if (utf8Len(body) <= 512) break;
    }
  }
  if (utf8Len(body) > 512) return;

  try {
    if (navigator.sendBeacon?.('/_v/e', body)) return;
  } catch {
    // Fall back to keepalive fetch
  }
  fetch('/_v/e', { method: 'POST', keepalive: true, body }).catch(() => {});
};

const bindTracking = (): void => {
  if (bound) return;
  bound = true;

  const AM = 'atlas-map';
  const CP = 'command-palette';
  const CS = 'carousel_step';
  const AI = 'atlas_interact';
  const PU = 'palette_use';
  const SP = 'select_plate';
  const LI = 'lab_interact';
  const WT = 'wards-table';

  document.addEventListener('click', (event) => {
    if (!active || !activeCtx) return;
    const el =
      event.target instanceof Element &&
      event.target.closest('button,[role="tab"],a[href],#toronto-map path');
    if (!el || el.closest('#analytics-consent-banner,[data-consent-open]')) return;
    const attr = (name: string) => el.getAttribute(name);
    const closest = (selector: string) => el.closest<HTMLElement>(selector);
    const currentPath = activeCtx.path;

    if (el.tagName === 'path') {
      sendEvent(AI, AM, 'ward_select', attr('data-ward') ?? el.id ?? 'ward');
      return;
    }

    const mdWrap = closest('[data-md-href]');
    if (mdWrap) {
      const href = attr('href') ?? '';
      const isLlms = href === '/llms.txt';
      const isBtn = el.tagName === 'BUTTON';
      sendEvent(
        'copy_markdown',
        isLlms ? 'llms-txt' : pathSlug(mdWrap.dataset.mdHref ?? currentPath),
        isBtn ? 'copy_btn' : isLlms ? 'open_llms' : 'open_md',
        isBtn ? 'markdown' : isLlms ? 'llms' : 'md',
      );
      return;
    }

    if (el.tagName === 'A') {
      const href = attr('href') ?? '';
      if (el.id === 'hero-ward-cta') {
        sendEvent(AI, AM, 'view_focus', 'ward_ledger_cta');
        return;
      }
      if (!href || href[0] === '#') return;
      if (href.startsWith('mailto:')) {
        sendEvent(
          'outbound_click',
          `email_${/tothedata/i.test(href) ? 'civic' : 'portfolio'}`,
          'click',
          'mailto',
        );
        return;
      }
      try {
        const parsed = new URL(href, location.origin);
        if (/\.pdf$/i.test(parsed.pathname)) {
          sendEvent(
            'file_download',
            /Resume_/i.test(parsed.pathname)
              ? 'resume_pdf'
              : /Ward-Data/i.test(parsed.pathname)
                ? 'ward_receipt_pdf'
                : pathSlug(parsed.pathname),
            'click',
            parsed.origin === location.origin ? 'self' : parsed.hostname,
          );
          return;
        }
        if (parsed.origin !== location.origin && parsed.protocol[0] === 'h') {
          const domain = parsed.hostname.replace(/^www\./, '');
          const match = domain.match(/github|linkedin|instagram|huggingface/);
          sendEvent(
            'outbound_click',
            match ? (match[0][1] === 'n' ? 'instagram_reel' : match[0]) : domain,
            'click',
            domain,
          );
        }
      } catch {
        // Ignore malformed URLs
      }
      return;
    }

    const ds = (el as HTMLElement).dataset;
    const keys = Object.keys(ds);
    if ('themeToggle' in ds) {
      queueMicrotask(() =>
        sendEvent(
          'theme_toggle',
          'theme',
          'switch',
          document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
        ),
      );
      return;
    }
    if ('commandPaletteOpen' in ds) {
      sendEvent(PU, CP, 'open', 'button');
      return;
    }
    if (closest('[data-palette-results]')) {
      sendEvent(PU, CP, 'select', closest('ul')?.getAttribute('aria-label') ?? 'item');
      return;
    }
    const diagramKey = keys.find((k) => /^diagram(?!Close)/.test(k));
    if (diagramKey) {
      sendEvent(
        'diagram_zoom',
        closest('figure')?.querySelector('span')?.textContent ?? slug,
        camelToSnake(diagramKey.slice(7))
          .replace(/^_/, '')
          .replace(/^zoom_reset$/, 'reset'),
        'diagram',
      );
      return;
    }
    if ('atlasJump' in ds) {
      sendEvent(CS, `plate-0${ds.atlasJump}`, SP, 'jump', +ds.atlasJump!);
      return;
    }
    if ('atlasPrev' in ds || 'atlasNext' in ds) {
      sendEvent(
        CS,
        `plate-0${document.querySelector<HTMLElement>('[data-active="true"]')?.dataset.index ?? 0}`,
        SP,
        'atlasPrev' in ds ? 'prev' : 'next',
      );
      return;
    }
    if ('ttcPlay' in ds || 'atlasMotionToggle' in ds || 'atlasPulseToggle' in ds) {
      const cardIdx = closest('[data-atlas-card]')?.dataset.index ?? '1';
      queueMicrotask(() =>
        sendEvent(
          CS,
          `plate-0${cardIdx}`,
          'pulse_toggle',
          ds.state === 'paused' ? 'paused' : 'running',
        ),
      );
      return;
    }
    const card = closest('[data-atlas-card]');
    if (card && keys[0]) {
      sendEvent(
        CS,
        `plate-0${card.dataset.index ?? 0}`,
        camelToSnake(keys[0]).replace(/_/g, '-'),
        ds[keys[0]] || 'toggle',
      );
      return;
    }
    if ('atlasLayer' in ds) {
      sendEvent(AI, AM, 'layer_switch', ds.atlasLayer);
      return;
    }
    if ('wardView' in ds) {
      sendEvent(AI, WT, 'view_focus', ds.wardView);
      return;
    }
    if ('sortCol' in ds) {
      sendEvent(
        AI,
        currentPath.includes('/towers') ? 'towers-table' : WT,
        'sort',
        closest('th')?.dataset.col ?? el.textContent ?? 'col',
      );
      return;
    }
    if (routeGroup === 'project_case_study' || 'stopBtn' in ds) {
      const lab = 'stopBtn' in ds ? 'about-trajectory' : slug;
      const labKey = keys.find((k) => !/^vt/.test(k));
      const act = labKey
        ? labKey === 'stopBtn'
          ? 'stop_select'
          : /Tab$/.test(labKey)
            ? 'tab_switch'
            : /Preset/.test(labKey)
              ? 'preset_select'
              : /Run$/.test(labKey)
                ? 'run_model'
                : /Play$/.test(labKey)
                  ? 'play_audio'
                  : camelToSnake(labKey)
        : attr('role') === 'tab'
          ? 'tab_switch'
          : 'control_click';
      if (labKey || closest('main')) {
        sendEvent(LI, lab, act, (labKey ? ds[labKey] : el.textContent) || act);
      }
    }
  });

  document.addEventListener('change', (event) => {
    if (!active) return;
    const target = event.target as HTMLInputElement | null;
    if (!target) return;
    if (target.id === 'atlas-carousel-slider') {
      const maxIdx = Math.max(1, document.querySelectorAll('[data-atlas-card]').length - 1);
      const idx = Math.min(maxIdx, Math.max(0, Math.round((+target.value / 1000) * maxIdx))) || 0;
      sendEvent(CS, `plate-0${idx}`, SP, 'slider', idx);
      return;
    }
    if (target.id === 'home-ward-select') {
      sendEvent(AI, AM, 'ward_select', `ward-${target.value.padStart(2, '0')}`);
      return;
    }
    if (target.id === 'ward-mobile-sort' || target.id === 'tower-mobile-sort') {
      sendEvent(AI, target.id[0] === 't' ? 'towers-table' : WT, 'sort', target.value);
      return;
    }
    if (
      routeGroup === 'project_case_study' &&
      (target.tagName === 'SELECT' || target.type === 'range')
    ) {
      const num = +target.value;
      sendEvent(
        LI,
        slug,
        'slider_commit',
        target.tagName === 'SELECT'
          ? target.value
          : target.name ||
              target.id ||
              sanitizeSlug(target.getAttribute('aria-label') ?? '') ||
              'slider',
        target.type === 'range' && Number.isFinite(num) ? num : undefined,
      );
    }
  });

  document.addEventListener('submit', (event) => {
    if (active && (event.target as Element)?.hasAttribute('data-ckan-ssrf-form')) {
      sendEvent(LI, 'ckan-mcp-server', 'ssrf_probe', 'gate_check');
    }
  });

  window.addEventListener(
    'keydown',
    (event) => {
      if (!active) return;
      const dlg = document.getElementById('command-palette-dialog') as HTMLDialogElement | null;
      const focused = document.activeElement as HTMLElement | null;
      const mod = event.metaKey || event.ctrlKey;
      if (mod && (event.key === 'k' || event.key === 'K')) {
        queueMicrotask(() => {
          if (dlg?.open) sendEvent(PU, CP, 'open', 'shortcut');
        });
      } else if (
        event.key === '/' &&
        !mod &&
        !event.altKey &&
        !dlg?.open &&
        !/INPUT|TEXTAREA|SELECT/.test(focused?.tagName ?? '') &&
        !focused?.isContentEditable
      ) {
        queueMicrotask(() => {
          if (dlg?.open) sendEvent(PU, CP, 'open', 'slash');
        });
      } else if (
        event.key === 'Enter' &&
        dlg?.open &&
        focused?.id === 'command-palette-input' &&
        dlg.querySelector(
          '[data-palette-results] :is(button,a,[role="option"]),#command-palette-results :is(button,a,[role="option"])',
        )
      ) {
        sendEvent(PU, CP, 'select', 'enter_key');
      }
    },
    true,
  );

  const mainEl = document.getElementById('main-content');
  if (
    mainEl &&
    /^(portfolio|project_case_study|writing|resume|civic_atlas)$/.test(routeGroup) &&
    'IntersectionObserver' in window
  ) {
    const observer = new IntersectionObserver((entries) => {
      if (!active) return;
      for (const entry of entries) {
        if (!entry.isIntersecting && entry.boundingClientRect.top >= 0) continue;
        observer.unobserve(entry.target);
        const pct = +(entry.target as HTMLElement).dataset.sm!;
        if (pct > 0) sendEvent('scroll_depth', slug, 'milestone', String(pct), pct);
      }
    });
    for (const pct of [25, 50, 75, 90]) {
      const marker = mainEl.appendChild(document.createElement('div'));
      marker.setAttribute('aria-hidden', 'true');
      marker.dataset.sm = String(pct);
      marker.className = `analytics-depth-sentinel analytics-depth-${pct}`;
      observer.observe(marker);
    }
  }
};

export const deactivate = (): void => {
  active = false;
};

export const activate = (ctx: BeaconContext): void => {
  activeCtx = ctx;
  if (!ctx.canSend()) {
    deactivate();
    return;
  }

  routeGroup = classifyRouteGroup(ctx.path);
  slug = pathSlug(ctx.path);
  syn = +(readSession(`${ctx.prefix}qa_syn`) === '1');
  const stateless = +(readSession(`${ctx.prefix}attr_mode`) === 'stateless');
  if (
    (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ||
      location.hostname.endsWith('.workers.dev') ||
      navigator.webdriver) &&
    !syn
  ) {
    return;
  }

  attribution = { landing_path: ctx.path };
  let hasFreshUtm = false;
  const params = new URLSearchParams(location.search);
  for (const key of ['source', 'medium', 'campaign', 'content']) {
    const val = sanitizeSlug(params.get(`utm_${key}`) ?? '', key[0] === 'c' ? 64 : 32).replace(
      /[.:/]/g,
      '-',
    );
    if (val) {
      attribution[`utm_${key}`] = val;
      hasFreshUtm = true;
    }
  }

  if (!stateless) {
    try {
      const stored = JSON.parse(sessionStorage.getItem(ctx.utmKey) || '0');
      if (!hasFreshUtm && typeof stored?.landing_path === 'string') {
        attribution = { ...stored, landing_path: ctx.normPath(stored.landing_path) };
      }
      const sid = /^[0-9a-f]{16}$/.test(stored?.sid) ? stored.sid : generateSid();
      if (sid) attribution.sid = sid;
      sessionStorage.setItem(ctx.utmKey, JSON.stringify(attribution));
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }

  active = true;
  bindTracking();
  if (!pvSent) {
    pvSent = true;
    sendEvent('page_view', slug, 'load', routeGroup);
  }
};
