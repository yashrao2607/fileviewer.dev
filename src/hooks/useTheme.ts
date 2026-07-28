import { useEffect, useState } from 'react';
import { useSettingsStore } from '@/stores/settingsStore';
import type { ResolvedTheme, ThemeMode } from '@/types/settings';

const DARK_QUERY = '(prefers-color-scheme: dark)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Read the OS colour-scheme preference. Safe during SSR and in tests. */
export function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  return mode === 'system' ? getSystemTheme() : mode;
}

/**
 * Subscribe to a media query.
 * Falls back to the deprecated `addListener` API for older Safari.
 */
function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const mediaQuery = window.matchMedia(query);
    const handler = (event: MediaQueryListEvent) => setMatches(event.matches);

    setMatches(mediaQuery.matches);

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handler);
      return () => mediaQuery.removeEventListener('change', handler);
    }

    mediaQuery.addListener(handler);
    return () => mediaQuery.removeListener(handler);
  }, [query]);

  return matches;
}

/**
 * The active theme plus controls.
 *
 * `resolvedTheme` is what is actually painted; `theme` is the user's stored
 * preference, which may be `'system'`.
 */
export function useTheme(): {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  systemTheme: ResolvedTheme;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
} {
  const theme = useSettingsStore((state) => state.theme);
  const updateSetting = useSettingsStore((state) => state.updateSetting);
  const toggleTheme = useSettingsStore((state) => state.toggleTheme);

  const systemPrefersDark = useMediaQuery(DARK_QUERY);
  const systemTheme: ResolvedTheme = systemPrefersDark ? 'dark' : 'light';
  const resolvedTheme: ResolvedTheme = theme === 'system' ? systemTheme : theme;

  return {
    theme,
    resolvedTheme,
    systemTheme,
    setTheme: (mode) => updateSetting('theme', mode),
    toggleTheme,
  };
}

/**
 * Whether motion should be suppressed.
 * The in-app setting wins; `null` defers to the OS preference.
 */
export function useReducedMotion(): boolean {
  const override = useSettingsStore((state) => state.reducedMotion);
  const systemPrefers = useMediaQuery(REDUCED_MOTION_QUERY);
  return override ?? systemPrefers;
}
