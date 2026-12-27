(() => {
  try {
    const saved =
      window.localStorage.getItem('theme') ??
      window.localStorage.getItem('v11-theme') ??
      window.localStorage.getItem('tothedata-theme');
    if (saved === 'dark' || saved === 'night') {
      document.documentElement.dataset.theme = 'dark';
    }
    if (window.localStorage.getItem('atlas-motion') === 'on') {
      document.documentElement.dataset.motion = 'on';
    }
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
})();
