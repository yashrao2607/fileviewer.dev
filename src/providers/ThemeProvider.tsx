import { type ReactNode, useEffect } from 'react';
import { useReducedMotion, useTheme } from '@/hooks/useTheme';
import { appEvents } from '@/lib/events/eventBus';
import { useSettingsStore } from '@/stores/settingsStore';

/**
 * Applies the resolved theme to the document.
 *
 * The first paint is already correct thanks to `public/theme-bootstrap.js`;
 * this provider keeps <html> in sync afterwards and removes the boot flag that
 * suppresses the theme cross-fade.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useTheme();
  const reducedMotion = useReducedMotion();
  const accentColor = useSettingsStore((state) => state.accentColor);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(resolvedTheme);
    root.style.colorScheme = resolvedTheme;

    const themeColor = resolvedTheme === 'dark' ? '#0d0d0f' : '#f5f5f7';
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      meta.setAttribute('content', themeColor);
    }

    appEvents.emit({ type: 'theme:changed', theme: resolvedTheme });
  }, [resolvedTheme]);

  // Expose the motion preference to CSS so non-React surfaces honour it too.
  useEffect(() => {
    document.documentElement.setAttribute('data-reduced-motion', String(reducedMotion));
  }, [reducedMotion]);

  // A user accent overrides the theme default; an empty value restores it.
  useEffect(() => {
    const root = document.documentElement;
    if (accentColor) {
      root.style.setProperty('--accent-primary', accentColor);
    } else {
      root.style.removeProperty('--accent-primary');
    }
  }, [accentColor]);

  // Drop the boot flag once, after the first frame, so subsequent theme
  // changes animate but the initial paint does not.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      document.documentElement.removeAttribute('data-theme-booting');
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return children;
}
