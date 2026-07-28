import { describe, expect, it } from 'vitest';
import type { Breakpoint } from '@/hooks/useResponsive';
import {
  adaptiveFontSize,
  CANVAS_DPR_SCALE,
  MOBILE_EDITOR_OPTIONS,
  OVERSCAN,
  TOUCH_TARGET_MIN_PX,
  visibilityFor,
} from './adaptiveUI';

const BREAKPOINTS: Breakpoint[] = ['mobile', 'tablet', 'desktop'];

describe('adaptive settings', () => {
  it('uses the platform minimum touch target', () => {
    expect(TOUCH_TARGET_MIN_PX).toBe(44);
  });

  it('overscans least on the weakest device', () => {
    expect(OVERSCAN.mobile).toBeLessThan(OVERSCAN.tablet);
    expect(OVERSCAN.tablet).toBeLessThan(OVERSCAN.desktop);
  });

  it('scales canvas resolution down on small screens only', () => {
    expect(CANVAS_DPR_SCALE.mobile).toBeLessThan(1);
    expect(CANVAS_DPR_SCALE.desktop).toBe(1);
    for (const breakpoint of BREAKPOINTS) {
      expect(CANVAS_DPR_SCALE[breakpoint]).toBeGreaterThan(0);
    }
  });

  it('hides the chrome a phone has no room for', () => {
    const mobile = visibilityFor('mobile');

    expect(mobile.statusBar).toBe(false);
    expect(mobile.minimap).toBe(false);
    expect(mobile.splitView).toBe(false);
  });

  it('keeps everything on a desktop', () => {
    const desktop = visibilityFor('desktop');
    for (const value of Object.values(desktop)) expect(value).toBe(true);
  });

  it('never turns something on that a smaller screen already had off', () => {
    // Visibility must be monotonic, or a resize would surprise the user by
    // hiding something that was visible at a narrower width.
    const mobile = visibilityFor('mobile');
    const tablet = visibilityFor('tablet');

    for (const key of Object.keys(mobile) as (keyof typeof mobile)[]) {
      if (mobile[key]) expect(tablet[key], key).toBe(true);
    }
  });

  it('enlarges the editor font on a phone and leaves it alone elsewhere', () => {
    expect(adaptiveFontSize(13, 'mobile')).toBeGreaterThan(13);
    expect(adaptiveFontSize(13, 'desktop')).toBe(13);
  });

  it('turns off only the editor features that cost per-keystroke work', () => {
    expect(MOBILE_EDITOR_OPTIONS.minimap).toEqual({ enabled: false });
    expect(MOBILE_EDITOR_OPTIONS.folding).toBe(false);
    expect(MOBILE_EDITOR_OPTIONS.occurrencesHighlight).toBe('off');
    // Monaco takes a string here, not a boolean; a boolean is silently ignored.
    expect(MOBILE_EDITOR_OPTIONS.hover).toEqual({ enabled: 'off' });
  });

  it('keeps the scrollbar visible on touch, where there is no hover', () => {
    expect(MOBILE_EDITOR_OPTIONS.scrollbar?.verticalScrollbarSize).toBeGreaterThanOrEqual(12);
  });
});
