const c = (s: string, m = 64) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9_.:/-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, m);
const sl = (p: string) => (p === '/' ? 'home' : (p.split('/').filter(Boolean).pop() ?? 'page'));

(() => {
  const D = document;
  const W = window as Window & { __ttdB?: number };
  const N = navigator as Navigator & { globalPrivacyControl?: boolean };
  const H = location;
  const T = 'tothedata_';
  const CK = `${T}consent`;
  const UK = `${T}utm`;
  if (W.__ttdB) return;
  W.__ttdB = 1;

  const rp = H.pathname.replace(/\/+$/, '');
  const path = !rp ? '/' : /\.[a-z0-9]{1,6}$/i.test(rp) ? rp : `${rp}/`;
  const isDesignSystem = path === '/design-system/';

  const lsGet = (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  };
  const lsSet = (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* */
    }
  };
  const ssGet = (k: string) => {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  };
  const ssRm = (k: string) => {
    try {
      sessionStorage.removeItem(k);
    } catch {
      /* */
    }
  };

  const gpcOn = () => Boolean(N.globalPrivacyControl);
  const consentVal = () => {
    const v = lsGet(CK);
    return v === 'granted' || v === 'denied' ? v : null;
  };

  const seg = path.split('/')[1] ?? '';
  const grp =
    (
      {
        '': 'home',
        resume: 'resume',
        about: 'portfolio',
        writing: 'writing',
        privacy: 'legal',
        terms: 'legal',
        '404.html': 'other',
      } as Record<string, string>
    )[seg] ??
    (path === '/projects/'
      ? 'portfolio'
      : seg === 'projects'
        ? 'project_case_study'
        : 'civic_atlas');

  let active = false;
  let bound = false;
  let pvSent = false;
  let syn = 0;
  let a: Record<string, string> = { landing_path: path };
  let ref = '';
  try {
    const r = new URL(D.referrer);
    if (r.origin !== H.origin) ref = r.hostname.slice(0, 64);
  } catch {
    /* */
  }

  const slug = sl(path);
  const E = (ev: string, ent: string, act: string, lbl = '', val?: number) => {
    if (!active || gpcOn()) return;
    const b = JSON.stringify({
      v: 1,
      event: ev,
      path,
      ...a,
      route_group: grp,
      entity_id: c(ent) || slug,
      action: c(act, 48) || 'interact',
      label: c(lbl),
      vp: innerWidth < 640 ? 'mobile' : innerWidth < 1024 ? 'tablet' : 'desktop',
      syn,
      ...(val === undefined ? {} : { val: +val.toFixed(2) }),
      ...(ref ? { ref_host: ref } : {}),
    });
    if (b.length <= 512 && !N.sendBeacon?.('/_v/e', b))
      fetch('/_v/e', { method: 'POST', keepalive: true, body: b }).catch(() => {});
  };

  const bindTracking = () => {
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
    const kb = (s: string) => s.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);

    D.addEventListener('click', (e) => {
      if (!active) return;
      const el =
        e.target instanceof Element &&
        e.target.closest('button,[role="tab"],a[href],#toronto-map path');
      if (!el || el.closest('#analytics-consent-banner,[data-consent-open]')) return;
      const A = (s: string) => el.getAttribute(s);
      const C = (s: string) => el.closest<HTMLElement>(s);

      if (el.tagName === 'path') return E(AI, AM, 'ward_select', A('data-ward') ?? el.id ?? 'ward');

      const cm = C('[data-md-href]');
      if (cm) {
        const hr = A('href') ?? '';
        const ll = hr === '/llms.txt';
        return E(
          'copy_markdown',
          ll ? 'llms-txt' : sl(cm.dataset.mdHref ?? path),
          el.tagName === 'BUTTON' ? 'copy_btn' : ll ? 'open_llms' : 'open_md',
          el.tagName === 'BUTTON' ? 'markdown' : ll ? 'llms' : 'md',
        );
      }

      if (el.tagName === 'A') {
        const hr = A('href') ?? '';
        if (el.id === 'hero-ward-cta') return E(AI, AM, 'view_focus', 'ward_ledger_cta');
        if (!hr || hr[0] === '#') return;
        if (hr.startsWith('mailto:'))
          return E(
            'outbound_click',
            `email_${/tothedata/i.test(hr) ? 'civic' : 'portfolio'}`,
            'click',
            'mailto',
          );
        try {
          const x = new URL(hr, H.origin);
          if (/\.pdf$/i.test(x.pathname))
            return E(
              'file_download',
              /Resume_/i.test(x.pathname)
                ? 'resume_pdf'
                : /Ward-Data/i.test(x.pathname)
                  ? 'ward_receipt_pdf'
                  : sl(x.pathname),
              'click',
              x.origin === H.origin ? 'self' : x.hostname,
            );
          if (x.origin !== H.origin && x.protocol[0] === 'h') {
            const d = x.hostname.replace(/^www\./, '');
            const m = d.match(/github|linkedin|instagram|huggingface/);
            return E(
              'outbound_click',
              m ? (m[0][1] === 'n' ? 'instagram_reel' : m[0]) : d,
              'click',
              d,
            );
          }
        } catch {
          /* */
        }
        return;
      }

      const ds = (el as HTMLElement).dataset;
      const ks = Object.keys(ds);
      if ('themeToggle' in ds)
        return E(
          'theme_toggle',
          'theme',
          'switch',
          D.documentElement.dataset.theme === 'dark' ? 'light' : 'dark',
        );
      if ('commandPaletteOpen' in ds) return E(PU, CP, 'open', 'button');
      if (C('[data-palette-results]'))
        return E(PU, CP, 'select', C('ul')?.getAttribute('aria-label') ?? 'item');
      const dk = ks.find((k) => /^diagram(?!Close)/.test(k));
      if (dk)
        return E(
          'diagram_zoom',
          C('figure')?.querySelector('span')?.textContent ?? slug,
          kb(dk.slice(7))
            .replace(/^_/, '')
            .replace(/^zoom_reset$/, 'reset'),
          'diagram',
        );
      if ('atlasJump' in ds) return E(CS, `plate-0${ds.atlasJump}`, SP, 'jump', +ds.atlasJump!);
      if ('atlasPrev' in ds || 'atlasNext' in ds)
        return E(
          CS,
          `plate-0${D.querySelector<HTMLElement>('[data-active="true"]')?.dataset.index ?? 0}`,
          SP,
          'atlasPrev' in ds ? 'prev' : 'next',
        );
      if ('atlasPulseToggle' in ds)
        return E(CS, 'plate-00', 'pulse_toggle', ds.state === 'running' ? 'paused' : 'running');
      const card = C('[data-atlas-card]');
      if (card && ks[0])
        return E(
          CS,
          `plate-0${card.dataset.index ?? 0}`,
          kb(ks[0]).replace(/_/g, '-'),
          ds[ks[0]] || 'toggle',
        );
      if ('atlasLayer' in ds) return E(AI, AM, 'layer_switch', ds.atlasLayer);
      if ('wardView' in ds) return E(AI, WT, 'view_focus', ds.wardView);
      if ('sortCol' in ds)
        return E(
          AI,
          path.includes('/towers') ? 'towers-table' : WT,
          'sort',
          C('th')?.dataset.col ?? el.textContent ?? 'col',
        );
      if (grp === 'project_case_study' || 'stopBtn' in ds) {
        const lab = 'stopBtn' in ds ? 'about-trajectory' : slug;
        const lk = ks.find((k) => !/^vt/.test(k));
        const act = lk
          ? lk === 'stopBtn'
            ? 'stop_select'
            : /Tab$/.test(lk)
              ? 'tab_switch'
              : /Preset/.test(lk)
                ? 'preset_select'
                : /Run$/.test(lk)
                  ? 'run_model'
                  : /Play$/.test(lk)
                    ? 'play_audio'
                    : kb(lk)
          : A('role') === 'tab'
            ? 'tab_switch'
            : 'control_click';
        if (lk || C('main')) E(LI, lab, act, (lk ? ds[lk] : el.textContent) || act);
      }
    });

    D.addEventListener('change', (e) => {
      if (!active) return;
      const t = e.target as HTMLInputElement | null;
      if (!t) return;
      if (t.id === 'atlas-carousel-slider') {
        const idx = Math.min(6, Math.max(0, Math.round((+t.value / 1000) * 6))) || 0;
        return E(CS, `plate-0${idx}`, SP, 'slider', idx);
      }
      if (t.id === 'home-ward-select')
        return E(AI, AM, 'ward_select', `ward-${t.value.padStart(2, '0')}`);
      if (t.id === 'ward-mobile-sort' || t.id === 'tower-mobile-sort')
        return E(AI, t.id[0] === 't' ? 'towers-table' : WT, 'sort', t.value);
      if (grp === 'project_case_study' && (t.tagName === 'SELECT' || t.type === 'range')) {
        const n = +t.value;
        E(
          LI,
          slug,
          'slider_commit',
          t.tagName === 'SELECT' ? t.value : t.name || 'slider',
          t.type === 'range' && Number.isFinite(n) ? n : undefined,
        );
      }
    });

    D.addEventListener('submit', (e) => {
      if (active && (e.target as Element)?.hasAttribute('data-ckan-ssrf-form'))
        E(LI, 'ckan-mcp-server', 'ssrf_probe', 'gate_check');
    });

    W.addEventListener('keydown', (e) => {
      if (!active) return;
      const dlg = D.getElementById('command-palette-dialog') as HTMLDialogElement | null;
      const x = D.activeElement as HTMLElement | null;
      const m = e.metaKey || e.ctrlKey;
      if (m && (e.key === 'k' || e.key === 'K')) E(PU, CP, 'open', 'shortcut');
      else if (
        e.key === '/' &&
        !m &&
        !e.altKey &&
        !dlg?.open &&
        !/INPUT|TEXTAREA|SELECT/.test(x?.tagName ?? '') &&
        !x?.isContentEditable
      )
        E(PU, CP, 'open', 'slash');
      else if (e.key === 'Enter' && dlg?.open && x?.id === 'command-palette-input')
        E(PU, CP, 'select', 'enter_key');
    });

    const mn = D.getElementById('main-content');
    if (
      mn &&
      /^(portfolio|project_case_study|writing|resume|civic_atlas)$/.test(grp) &&
      'IntersectionObserver' in W
    ) {
      if (getComputedStyle(mn).position === 'static') mn.style.position = 'relative';
      const o = new IntersectionObserver((es) => {
        if (!active) return;
        for (const en of es) {
          if (!en.isIntersecting) continue;
          o.unobserve(en.target);
          const pct = +(en.target as HTMLElement).dataset.sm!;
          if (pct > 0) E('scroll_depth', slug, 'milestone', String(pct), pct);
        }
      });
      for (const pct of [25, 50, 75, 90]) {
        const m = mn.appendChild(D.createElement('div'));
        m.setAttribute('aria-hidden', 'true');
        m.dataset.sm = String(pct);
        m.style.cssText = `position:absolute;top:${pct}%;height:0;pointer-events:none`;
        o.observe(m);
      }
    }
  };

  const deactivate = () => {
    active = false;
    ssRm(UK);
  };

  const activate = () => {
    if (isDesignSystem || gpcOn()) return deactivate();
    if (
      lsGet(`${T}optout`) === '1' ||
      lsGet(`${T}owner_ignore`) === '1' ||
      consentVal() !== 'granted'
    )
      return deactivate();

    syn = +(ssGet(`${T}qa_syn`) === '1');
    const sls = +(ssGet(`${T}attr_mode`) === 'stateless');
    if (
      (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(H.hostname) ||
        H.hostname.endsWith('.workers.dev') ||
        N.webdriver) &&
      !syn
    )
      return;

    a = { landing_path: path };
    let u = 0;
    const q = new URLSearchParams(H.search);
    for (const k of ['source', 'medium', 'campaign', 'content']) {
      const v = c(q.get(`utm_${k}`) ?? '', k[0] === 'c' ? 64 : 32).replace(/[.:/]/g, '-');
      if (v) {
        a[`utm_${k}`] = v;
        u = 1;
      }
    }
    if (!sls) {
      try {
        const p = JSON.parse(sessionStorage.getItem(UK) || '0');
        if (!u && p?.landing_path) a = p;
        a.sid = /^[0-9a-f]{16}$/.test(p?.sid)
          ? p.sid
          : crypto.randomUUID().replace(/-/g, '').slice(0, 16);
        sessionStorage.setItem(UK, JSON.stringify(a));
      } catch {
        /* */
      }
    }

    active = true;
    bindTracking();
    if (!pvSent) {
      pvSent = true;
      E('page_view', slug, 'load', grp);
    }
  };

  // Consent banner controller (GDPR/ePrivacy, Quebec Law 25, PIPEDA, CCPA/GPC)
  const banner = D.getElementById('analytics-consent-banner');
  const statusEl = banner?.querySelector<HTMLElement>('[data-consent-status]');
  const acceptBtn = banner?.querySelector<HTMLButtonElement>('[data-consent-choice="granted"]');
  const titleEl = D.getElementById('analytics-consent-title');

  const syncBannerUi = () => {
    const gpc = gpcOn();
    const state = consentVal();
    if (acceptBtn) acceptBtn.disabled = gpc;
    if (statusEl) {
      statusEl.textContent = gpc
        ? 'Status: Disabled by Global Privacy Control (GPC).'
        : state === 'granted'
          ? 'Status: First-party analytics accepted.'
          : state === 'denied'
            ? 'Status: Analytics rejected.'
            : 'Status: Analytics off (default).';
    }
  };

  const openBanner = (focusHeading = false) => {
    if (!banner) return;
    syncBannerUi();
    banner.hidden = false;
    if (focusHeading) titleEl?.focus();
  };

  const closeBanner = () => {
    if (banner) banner.hidden = true;
  };

  banner?.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('button') : null;
    if (!btn) return;
    if (btn.hasAttribute('data-consent-close')) return closeBanner();
    const choice = btn.dataset.consentChoice;
    if (choice === 'denied') {
      lsSet(CK, 'denied');
      deactivate();
      syncBannerUi();
      closeBanner();
    } else if (choice === 'granted' && !gpcOn()) {
      lsSet(CK, 'granted');
      syncBannerUi();
      closeBanner();
      activate();
    }
  });

  banner?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeBanner();
  });

  D.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('[data-consent-open]')) {
      openBanner(true);
    }
  });

  syncBannerUi();
  if (gpcOn()) {
    deactivate();
  } else if (consentVal() === 'granted') {
    activate();
  } else if (consentVal() === null && !isDesignSystem) {
    openBanner(false);
  }
})();
