export interface EditorialPalette {
  bgCanvas: string;
  bgSurface: string;
  bgElevated: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  ruleHairline: string;
  ruleStrong: string;
  accentPrimary: string;
  accentDeep: string;
  accentSoft: string;
  vizFocal: string;
  vizSeries2: string;
  vizSeries3: string;
  vizSeries4: string;
  vizGrid: string;
  isDark: boolean;
}

export function readEditorialPalette(): EditorialPalette {
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string): string =>
    styles.getPropertyValue(name).trim() || fallback;
  const isDark = document.documentElement.getAttribute('data-theme') !== 'light';

  return {
    bgCanvas: read('--bg-canvas', isDark ? '#090a0e' : '#f6f7fb'),
    bgSurface: read('--bg-surface', isDark ? '#12141b' : '#eceff6'),
    bgElevated: read('--bg-elevated', isDark ? '#1a1d27' : '#ffffff'),
    inkPrimary: read('--ink-primary', isDark ? '#f4f6fa' : '#0b0d14'),
    inkSecondary: read('--ink-secondary', isDark ? '#b8c0d0' : '#3b4254'),
    inkMuted: read('--ink-muted', isDark ? '#8892a6' : '#596277'),
    ruleHairline: read('--rule-hairline', isDark ? '#232735' : '#dce1ee'),
    ruleStrong: read('--rule-strong', isDark ? '#e4e8f2' : '#0b0d14'),
    accentPrimary: read('--accent-primary', isDark ? '#6e9bff' : '#1d4ed8'),
    accentDeep: read('--accent-deep', isDark ? '#93b5ff' : '#1e3a8a'),
    accentSoft: read('--accent-soft', isDark ? '#141e36' : '#e3ebfe'),
    vizFocal: read('--viz-focal', isDark ? '#6e9bff' : '#1d4ed8'),
    vizSeries2: read('--viz-series-2', isDark ? '#38bdf8' : '#0369a1'),
    vizSeries3: read('--viz-series-3', isDark ? '#4ade80' : '#166534'),
    vizSeries4: read('--viz-series-4', isDark ? '#94a3b8' : '#596277'),
    vizGrid: read('--viz-grid', isDark ? '#232735' : '#dce1ee'),
    isDark,
  };
}

export function observeThemeChanges(onChange: (palette: EditorialPalette) => void): () => void {
  const observer = new MutationObserver(() => {
    onChange(readEditorialPalette());
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  return () => observer.disconnect();
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function observeReducedMotion(onChange: (reduced: boolean) => void): () => void {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const handler = (event: MediaQueryListEvent) => onChange(event.matches);
  mq.addEventListener('change', handler);
  return () => mq.removeEventListener('change', handler);
}
