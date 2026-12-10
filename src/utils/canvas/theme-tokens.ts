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
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

  return {
    bgCanvas: read('--bg-canvas', isDark ? '#0f0f0e' : '#fdfcfa'),
    bgSurface: read('--bg-surface', isDark ? '#1a1917' : '#f3f0ea'),
    bgElevated: read('--bg-elevated', isDark ? '#242320' : '#ffffff'),
    inkPrimary: read('--ink-primary', isDark ? '#f7f5f0' : '#0f0f0e'),
    inkSecondary: read('--ink-secondary', isDark ? '#c6c2b9' : '#45433e'),
    inkMuted: read('--ink-muted', isDark ? '#979288' : '#66635c'),
    ruleHairline: read('--rule-hairline', isDark ? '#2b2925' : '#e2dcd0'),
    ruleStrong: read('--rule-strong', isDark ? '#e6e1d8' : '#1a1917'),
    accentPrimary: read('--accent-primary', isDark ? '#d9935b' : '#8f5323'),
    accentDeep: read('--accent-deep', isDark ? '#e8aa79' : '#6e3e18'),
    accentSoft: read('--accent-soft', isDark ? '#2e2116' : '#f5eae0'),
    vizFocal: read('--viz-focal', isDark ? '#d9935b' : '#8f5323'),
    vizSeries2: read('--viz-series-2', isDark ? '#7ab3c4' : '#2b5b6c'),
    vizSeries3: read('--viz-series-3', isDark ? '#97b889' : '#46613d'),
    vizSeries4: read('--viz-series-4', isDark ? '#979288' : '#66635c'),
    vizGrid: read('--viz-grid', isDark ? '#2b2925' : '#e2dcd0'),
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
