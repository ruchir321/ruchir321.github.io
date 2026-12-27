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
    bgCanvas: read('--bg-canvas', isDark ? 'rgb(13, 14, 16)' : 'rgb(244, 243, 238)'),
    bgSurface: read('--bg-surface', isDark ? 'rgb(16, 17, 21)' : 'rgb(236, 234, 226)'),
    bgElevated: read('--bg-elevated', isDark ? 'rgb(21, 22, 26)' : 'rgb(255, 255, 255)'),
    inkPrimary: read('--ink-primary', isDark ? 'rgb(244, 243, 238)' : 'rgb(17, 17, 17)'),
    inkSecondary: read('--ink-secondary', isDark ? 'rgb(201, 200, 192)' : 'rgb(59, 58, 54)'),
    inkMuted: read('--ink-muted', isDark ? 'rgb(154, 152, 144)' : 'rgb(89, 87, 81)'),
    ruleHairline: read('--rule-hairline', isDark ? 'rgb(38, 40, 48)' : 'rgb(218, 215, 206)'),
    ruleStrong: read('--rule-strong', isDark ? 'rgb(228, 227, 220)' : 'rgb(17, 17, 17)'),
    accentPrimary: read('--accent-primary', isDark ? 'rgb(245, 138, 103)' : 'rgb(169, 52, 18)'),
    accentDeep: read('--accent-deep', isDark ? 'rgb(248, 164, 135)' : 'rgb(133, 39, 11)'),
    accentSoft: read('--accent-soft', isDark ? 'rgb(43, 26, 21)' : 'rgb(247, 230, 223)'),
    vizFocal: read('--viz-focal', isDark ? 'rgb(240, 113, 72)' : 'rgb(169, 52, 18)'),
    vizSeries2: read('--viz-series-2', isDark ? 'rgb(45, 212, 191)' : 'rgb(15, 118, 110)'),
    vizSeries3: read('--viz-series-3', isDark ? 'rgb(245, 158, 11)' : 'rgb(154, 85, 7)'),
    vizSeries4: read('--viz-series-4', isDark ? 'rgb(148, 163, 184)' : 'rgb(51, 65, 85)'),
    vizGrid: read('--viz-grid', isDark ? 'rgb(38, 40, 48)' : 'rgb(218, 215, 206)'),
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
