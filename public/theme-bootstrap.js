/**
 * Theme bootstrap — runs before first paint.
 *
 * Reads the settings persisted by the Zustand `settingsStore` (key
 * `fileview-settings`) and applies the resolved theme class to <html>, so the
 * document never flashes the wrong palette. Deliberately dependency-free and
 * failure-tolerant: any error falls back to the system preference.
 *
 * Keep the storage key in sync with `src/lib/constants.ts` (STORAGE_KEYS.settings).
 */
(() => {
  const STORAGE_KEY = 'fileview-settings';
  const root = document.documentElement;

  const systemTheme = () =>
    window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

  const storedTheme = () => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return 'system';

      const parsed = JSON.parse(raw);
      // zustand/persist envelope: { state: {...}, version: n }
      const state = parsed?.state ?? parsed;
      const theme = state?.theme;

      return theme === 'dark' || theme === 'light' || theme === 'system' ? theme : 'system';
    } catch {
      // Corrupt or unavailable storage — fall back to the system preference.
      return 'system';
    }
  };

  const theme = storedTheme();
  const resolved = theme === 'system' ? systemTheme() : theme;

  root.classList.remove('dark', 'light');
  root.classList.add(resolved);
  root.style.colorScheme = resolved;

  // Suppress theme transitions until the app mounts, so first paint does not
  // cross-fade. Removed by ThemeProvider on the first animation frame.
  root.setAttribute('data-theme-booting', '');

  // Promote the preloaded webfont CSS to a real stylesheet. Doing it here
  // rather than with an inline `onload` keeps the CSP free of 'unsafe-inline',
  // and keeps first paint independent of a third-party server.
  const fontLink = document.querySelector('link[data-font-stylesheet]');
  if (fontLink) {
    const apply = () => {
      fontLink.rel = 'stylesheet';
    };
    // If the preload already finished, `load` will not fire again.
    if (fontLink.sheet) apply();
    else fontLink.addEventListener('load', apply, { once: true });
  }
})();
