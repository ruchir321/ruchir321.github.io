import type { BeaconCollector } from './consent-runtime';

const normPath = (raw: string): string => {
  const cleaned = raw
    .replace(/%[0-9a-f]{2}/gi, '')
    .replace(/[^a-zA-Z0-9/_.-]+|\.{2,}|\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '-')
    .replace(/\/+/g, '/')
    .replace(/^\/?|\/+$/g, '');
  return cleaned
    ? `/${/\.[a-z0-9]{1,6}$/i.test(cleaned) ? cleaned : `${cleaned}/`}`.slice(0, 128)
    : '/';
};

(() => {
  const D = document;
  const W = window as Window & { __ttdB?: number };
  const N = navigator as Navigator & { globalPrivacyControl?: boolean };
  const T = 'tothedata_';
  const CK = `${T}consent`;
  const UK = `${T}utm`;
  const OK = `${T}optout`;
  const IGK = `${T}owner_ignore`;
  if (W.__ttdB) return;
  W.__ttdB = 1;

  const path = normPath(location.pathname);
  const isDesignSystem = /^\/design-system(\/|\/index\.html)?$/.test(path);

  const lsGet = (k: string): string | null => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  };
  const lsSet = (k: string, v: string): void => {
    try {
      localStorage.setItem(k, v);
    } catch {
      // Ignore restricted storage contexts
    }
  };
  const ssRm = (k: string): void => {
    try {
      sessionStorage.removeItem(k);
    } catch {
      // Ignore restricted storage contexts
    }
  };

  const gpcOn = (): boolean => Boolean(N.globalPrivacyControl);
  const ownerOff = (): boolean => lsGet(OK) === '1' || lsGet(IGK) === '1';
  const consentVal = (): 'granted' | 'denied' | null => {
    const v = lsGet(CK);
    return v === 'granted' || v === 'denied' ? v : null;
  };
  const canSend = (): boolean => consentVal() === 'granted' && !gpcOn() && !ownerOff();

  let collector: BeaconCollector | null = null;
  let collectorPromise: Promise<BeaconCollector> | null = null;

  const deactivate = (): void => {
    collector?.deactivate();
    ssRm(UK);
  };

  const activate = (): void => {
    if (isDesignSystem || !canSend()) {
      deactivate();
      return;
    }
    const ctx = { path, canSend, normPath, utmKey: UK, prefix: T };
    if (collector) {
      collector.activate(ctx);
      return;
    }
    collectorPromise ??= import('./consent-runtime');
    void collectorPromise
      .then((mod) => {
        collector = mod;
        if (!isDesignSystem && canSend()) {
          mod.activate(ctx);
        } else {
          deactivate();
        }
      })
      .catch(() => {
        collectorPromise = null;
      });
  };

  // Consent banner controller (GDPR/ePrivacy, Quebec Law 25, PIPEDA, CCPA/GPC)
  const banner = D.getElementById('analytics-consent-banner');
  const statusEl = banner?.querySelector<HTMLElement>('[data-consent-status]');
  const acceptBtn = banner?.querySelector<HTMLButtonElement>('[data-consent-choice="granted"]');
  const titleEl = D.getElementById('analytics-consent-title');
  let lastTrigger: HTMLElement | null = null;

  const syncBannerUi = (): void => {
    const gpc = gpcOn();
    const own = ownerOff();
    const state = consentVal();
    if (acceptBtn) acceptBtn.disabled = gpc || own;
    if (statusEl) {
      statusEl.textContent = `Status: ${
        gpc
          ? 'Disabled by Global Privacy Control (GPC).'
          : own
            ? 'Disabled by local owner opt-out.'
            : state === 'granted'
              ? 'First-party analytics accepted.'
              : state === 'denied'
                ? 'Analytics rejected.'
                : 'Analytics off (default).'
      }`;
    }
  };

  const openBanner = (focusHeading = false, trigger: HTMLElement | null = null): void => {
    if (!banner) return;
    if (trigger) lastTrigger = trigger;
    syncBannerUi();
    banner.hidden = false;
    D.documentElement.dataset.consentBarOpen = 'true';
    if (focusHeading) titleEl?.focus();
  };

  const closeBanner = (restoreFocus = false): void => {
    if (!banner || banner.hidden) return;
    banner.hidden = true;
    delete D.documentElement.dataset.consentBarOpen;
    const target = lastTrigger;
    lastTrigger = null;
    if (restoreFocus && target?.isConnected) target.focus();
  };

  const resync = (reActivate = false): void => {
    syncBannerUi();
    if (!canSend()) {
      deactivate();
      if (consentVal() === 'denied' || ownerOff() || gpcOn()) closeBanner(false);
    } else {
      closeBanner(false);
      if (reActivate) activate();
    }
  };

  banner?.addEventListener('click', (event) => {
    const btn =
      event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button') : null;
    if (!btn) return;
    if (btn.hasAttribute('data-consent-close')) {
      closeBanner(true);
      return;
    }
    const choice = btn.dataset.consentChoice;
    if (choice === 'denied') {
      lsSet(CK, 'denied');
      deactivate();
      syncBannerUi();
      closeBanner(true);
    } else if (choice === 'granted' && !gpcOn() && !ownerOff()) {
      lsSet(CK, 'granted');
      syncBannerUi();
      closeBanner(true);
      activate();
    }
  });

  D.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && banner && !banner.hidden && !D.querySelector('dialog[open]')) {
      closeBanner(true);
    }
  });

  D.addEventListener('click', (event) => {
    const trigger =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>('[data-consent-open]')
        : null;
    if (trigger) openBanner(true, trigger);
  });

  W.addEventListener('storage', (event) => {
    if (event.key === null || event.key === CK || event.key === OK || event.key === IGK) {
      resync(false);
    }
  });

  W.addEventListener('pageshow', (event) => {
    if (event.persisted) resync(true);
  });

  syncBannerUi();
  if (gpcOn() || ownerOff()) {
    deactivate();
  } else if (consentVal() === 'granted') {
    activate();
  } else if (consentVal() === null && !isDesignSystem) {
    openBanner(false);
  }
})();
