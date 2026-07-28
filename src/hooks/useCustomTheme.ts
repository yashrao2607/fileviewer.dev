import { useEffect, useMemo } from 'react';
import { perfMonitor } from '@/lib/performance/budgets';
import { BUILT_IN_IDS } from '@/lib/themes/builtInThemes';
import { applyTheme, CUSTOM_MONACO_THEME_ID, type Theme } from '@/lib/themes/themeEngine';
import { themeFromLocation } from '@/lib/themes/themeIO';
import { effectiveTheme, useThemeStore } from '@/stores/themeStore';
import { MONACO_THEME_IDS } from '@/styles/monaco-themes';
import { useTheme } from './useTheme';

/** Registered by the editor so a custom theme reaches Monaco too. */
type MonacoApplier = (theme: Theme) => void;

let monacoApplier: MonacoApplier | null = null;
let lastApplied: Theme | null = null;

/**
 * Let the editor receive theme changes without this hook importing Monaco.
 *
 * A static import here would pull the editor's 4 MB chunk into the app shell,
 * which is the one thing the whole code-splitting strategy exists to prevent.
 * The editor registers itself when it mounts and replays the current theme.
 */
export function registerMonacoThemeApplier(applier: MonacoApplier | null): void {
  monacoApplier = applier;
  if (applier && lastApplied) applier(lastApplied);
}

/**
 * Apply the active theme to the document and to Monaco.
 *
 * Mounted once, by the app shell. Writing CSS custom properties on `<html>` is
 * what makes one hook restyle every surface — chrome, graph canvas, diff rows —
 * without any of them subscribing to a theme.
 */
export function useCustomTheme(): Theme {
  const { resolvedTheme } = useTheme();

  const activeThemeId = useThemeStore((state) => state.activeThemeId);
  const customThemes = useThemeStore((state) => state.customThemes);
  const previewTheme = useThemeStore((state) => state.previewTheme);
  const setPreviewTheme = useThemeStore((state) => state.setPreviewTheme);

  // Read from the store's own state so the resolution rules live in one place,
  // with the reactive inputs listed as dependencies.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `activeThemeId` and `customThemes` are what make `getState()` return something new
  const theme = useMemo(
    () => effectiveTheme(useThemeStore.getState(), resolvedTheme),
    [activeThemeId, customThemes, previewTheme, resolvedTheme],
  );

  // A shared link applies its theme for the visit; the user chooses whether to
  // keep it. Read once on mount — a later navigation cannot change the query.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const shared = themeFromLocation(window.location.search);
    if (shared) setPreviewTheme(shared);
  }, [setPreviewTheme]);

  useEffect(() => {
    perfMonitor.start('themeSwitch');
    applyTheme(theme);
    lastApplied = theme;
    monacoApplier?.(theme);
    perfMonitor.end('themeSwitch');
  }, [theme]);

  return theme;
}

/**
 * The Monaco theme id every editor instance should use.
 *
 * Each editor sets its own theme on mount, and Monaco's theme is global — so
 * one editor naming a built-in id would undo a custom theme for all of them.
 * This is the single answer to "which theme am I on".
 */
export function useMonacoThemeId(): string {
  const { resolvedTheme } = useTheme();
  const activeThemeId = useThemeStore((state) => state.activeThemeId);
  const previewTheme = useThemeStore((state) => state.previewTheme);

  const isCustom =
    previewTheme !== null || (activeThemeId !== null && !BUILT_IN_IDS.has(activeThemeId));
  return isCustom ? CUSTOM_MONACO_THEME_ID : MONACO_THEME_IDS[resolvedTheme];
}
