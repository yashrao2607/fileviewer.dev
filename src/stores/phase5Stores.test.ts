import { beforeEach, describe, expect, it } from 'vitest';
import { analytics, summarise } from '@/lib/analytics/localAnalytics';
import { makeLicence } from '@/lib/premium/tiers';
import { defaultThemeFor } from '@/lib/themes/builtInThemes';
import { BUILT_IN_DARK_ID, BUILT_IN_LIGHT_ID } from '@/lib/themes/themeEngine';
import { usePremiumStore } from './premiumStore';
import {
  draftFrom,
  effectiveTheme,
  isCustomTheme,
  MAX_CUSTOM_THEMES,
  useThemeStore,
} from './themeStore';

beforeEach(() => {
  localStorage.clear();
  useThemeStore.setState({ activeThemeId: null, customThemes: [], previewTheme: null });
  usePremiumStore.setState({ tier: 'free', licenceKey: null, analyticsEnabled: false });
  analytics.setEnabled(false);
});

describe('themeStore', () => {
  it('starts on no custom theme, following the light/dark setting', () => {
    const state = useThemeStore.getState();

    expect(state.activeThemeId).toBeNull();
    expect(effectiveTheme(state, 'dark').id).toBe(BUILT_IN_DARK_ID);
    expect(effectiveTheme(state, 'light').id).toBe(BUILT_IN_LIGHT_ID);
  });

  it('saves a theme, applies it, and gives it a fresh id', () => {
    const draft = draftFrom(defaultThemeFor('dark'));
    const id = useThemeStore.getState().saveTheme(draft);

    const state = useThemeStore.getState();
    expect(state.customThemes).toHaveLength(1);
    expect(state.activeThemeId).toBe(id);
    expect(id).not.toBe(defaultThemeFor('dark').id);
  });

  it('updates a saved theme in place rather than duplicating it', () => {
    const id = useThemeStore.getState().saveTheme(draftFrom(defaultThemeFor('dark')));
    const saved = useThemeStore.getState().customThemes[0];
    if (!saved) throw new Error('expected a saved theme');

    useThemeStore.getState().saveTheme({ ...saved, name: 'Renamed' });

    expect(useThemeStore.getState().customThemes).toHaveLength(1);
    expect(useThemeStore.getState().customThemes[0]?.name).toBe('Renamed');
    expect(useThemeStore.getState().activeThemeId).toBe(id);
  });

  it('evicts the oldest theme past the ceiling', () => {
    for (let index = 0; index < MAX_CUSTOM_THEMES + 3; index++) {
      const draft = draftFrom(defaultThemeFor('dark'));
      useThemeStore.getState().saveTheme({ ...draft, name: `Theme ${index}` });
    }

    const themes = useThemeStore.getState().customThemes;
    expect(themes).toHaveLength(MAX_CUSTOM_THEMES);
    expect(themes.some((theme) => theme.name === 'Theme 0')).toBe(false);
  });

  it('falls back when the applied theme is deleted', () => {
    const id = useThemeStore.getState().saveTheme(draftFrom(defaultThemeFor('dark')));
    useThemeStore.getState().deleteTheme(id);

    expect(useThemeStore.getState().activeThemeId).toBeNull();
    expect(effectiveTheme(useThemeStore.getState(), 'dark').id).toBe(BUILT_IN_DARK_ID);
  });

  it('lets a shared preview win until it is kept or discarded', () => {
    const shared = { ...defaultThemeFor('light'), id: 'shared', name: 'Shared' };
    useThemeStore.getState().setPreviewTheme(shared);

    expect(effectiveTheme(useThemeStore.getState(), 'dark').name).toBe('Shared');

    const id = useThemeStore.getState().keepPreviewTheme();
    expect(id).not.toBeNull();
    expect(useThemeStore.getState().previewTheme).toBeNull();
    expect(useThemeStore.getState().customThemes).toHaveLength(1);
  });

  it('discards a preview on reset', () => {
    useThemeStore.getState().setPreviewTheme(defaultThemeFor('light'));
    useThemeStore.getState().resetToDefault();

    expect(useThemeStore.getState().previewTheme).toBeNull();
    expect(useThemeStore.getState().activeThemeId).toBeNull();
  });

  it('keeps nothing when there is no preview', () => {
    expect(useThemeStore.getState().keepPreviewTheme()).toBeNull();
  });

  it('knows which themes the user may edit', () => {
    expect(isCustomTheme(BUILT_IN_DARK_ID)).toBe(false);
    expect(isCustomTheme('something-else')).toBe(true);
  });

  it('finds a theme by id, built-in or custom', () => {
    const id = useThemeStore.getState().saveTheme(draftFrom(defaultThemeFor('dark')));

    expect(useThemeStore.getState().findTheme(id)).not.toBeNull();
    expect(useThemeStore.getState().findTheme(BUILT_IN_LIGHT_ID)?.kind).toBe('light');
    expect(useThemeStore.getState().findTheme(null)).toBeNull();
    expect(useThemeStore.getState().findTheme('nope')).toBeNull();
  });

  it('names a duplicate so it is distinguishable from its source', () => {
    const draft = draftFrom(defaultThemeFor('dark'));
    expect(draft.name).toContain('copy');
    expect(draft.author).toBe('You');
  });
});

describe('premiumStore', () => {
  it('starts on the free tier with analytics off', () => {
    const state = usePremiumStore.getState();

    expect(state.tier).toBe('free');
    // Local-only or not, counting is something the user opts into.
    expect(state.analyticsEnabled).toBe(false);
  });

  it('activates a valid licence', () => {
    const accepted = usePremiumStore.getState().activate(makeLicence('pro', 'ABCD1234'));

    expect(accepted).toBe(true);
    expect(usePremiumStore.getState().tier).toBe('pro');
  });

  it('refuses a malformed key without changing the tier', () => {
    expect(usePremiumStore.getState().activate('not-a-key')).toBe(false);
    expect(usePremiumStore.getState().tier).toBe('free');
    expect(usePremiumStore.getState().licenceKey).toBeNull();
  });

  it('returns to free when the licence is removed', () => {
    usePremiumStore.getState().activate(makeLicence('team', 'ZZZZ9999'));
    usePremiumStore.getState().deactivate();

    expect(usePremiumStore.getState().tier).toBe('free');
    expect(usePremiumStore.getState().licenceKey).toBeNull();
  });

  it('answers feature and limit questions for the active tier', () => {
    expect(usePremiumStore.getState().can('batchConversion')).toBe(false);

    usePremiumStore.getState().activate(makeLicence('pro', 'ABCD1234'));
    expect(usePremiumStore.getState().can('batchConversion')).toBe(true);
    expect(usePremiumStore.getState().limit('maxFileSize')).toBeGreaterThan(50);
  });
});

describe('analytics collection', () => {
  it('records nothing while disabled', async () => {
    analytics.setEnabled(false);
    analytics.track('file_opened', { format: 'json' });

    // Nothing was batched, so a flush has nothing to write.
    await expect(analytics.flush()).resolves.toBeUndefined();
  });

  it('drops anything batched when it is switched off', async () => {
    analytics.setEnabled(true);
    analytics.track('file_opened', { format: 'json' });
    analytics.setEnabled(false);

    await expect(analytics.flush()).resolves.toBeUndefined();
    expect(analytics.isEnabled()).toBe(false);
  });

  it('summarises an empty history without inventing numbers', () => {
    const stats = summarise([]);

    expect(stats.filesOpened).toBe(0);
    expect(stats.firstSeen).toBeNull();
    expect(stats.activeDays).toBe(0);
  });
});
