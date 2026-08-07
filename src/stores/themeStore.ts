import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { durableStorage } from '@/lib/storage/durableStorage';
import { BUILT_IN_IDS, BUILT_IN_THEMES, defaultThemeFor } from '@/lib/themes/builtInThemes';
import { applyTheme, type Theme, type ThemeColors } from '@/lib/themes/themeEngine';
import { createId } from '@/lib/utils';
import type { ResolvedTheme } from '@/types/settings';

/** Custom themes kept in localStorage before the oldest is dropped. */
export const MAX_CUSTOM_THEMES = 20;

interface ThemeStore {
  /** Id of the applied theme; null means follow the light/dark setting. */
  activeThemeId: string | null;
  customThemes: Theme[];
  /** A theme opened from a share link, applied but not yet saved. */
  previewTheme: Theme | null;

  setActiveTheme: (id: string | null) => void;
  saveTheme: (theme: Theme) => string;
  deleteTheme: (id: string) => void;
  setPreviewTheme: (theme: Theme | null) => void;
  /** Persist the previewed share-link theme into the library. */
  keepPreviewTheme: () => string | null;
  resetToDefault: () => void;
  allThemes: () => Theme[];
  findTheme: (id: string | null) => Theme | null;
}

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set, get) => ({
      activeThemeId: null,
      customThemes: [],
      previewTheme: null,

      setActiveTheme: (id) => set({ activeThemeId: id, previewTheme: null }),

      saveTheme: (theme) => {
        const existing = get().customThemes.find((entry) => entry.id === theme.id);
        const id = existing ? theme.id : createId();
        const stored: Theme = { ...theme, id, createdAt: theme.createdAt ?? Date.now() };

        set((state) => ({
          customThemes: existing
            ? state.customThemes.map((entry) => (entry.id === id ? stored : entry))
            : // Newest first, oldest evicted — the list is a working set, not an archive.
              [stored, ...state.customThemes].slice(0, MAX_CUSTOM_THEMES),
          activeThemeId: id,
          previewTheme: null,
        }));

        return id;
      },

      deleteTheme: (id) =>
        set((state) => ({
          customThemes: state.customThemes.filter((theme) => theme.id !== id),
          // Deleting the applied theme must fall back, not leave a dangling id.
          activeThemeId: state.activeThemeId === id ? null : state.activeThemeId,
        })),

      setPreviewTheme: (theme) => set({ previewTheme: theme }),

      keepPreviewTheme: () => {
        const preview = get().previewTheme;
        if (!preview) return null;
        return get().saveTheme({ ...preview, id: createId() });
      },

      resetToDefault: () => set({ activeThemeId: null, previewTheme: null }),

      allThemes: () => [...BUILT_IN_THEMES, ...get().customThemes],

      findTheme: (id) => {
        if (!id) return null;
        return (
          get()
            .allThemes()
            .find((theme) => theme.id === id) ?? null
        );
      },
    }),
    {
      name: 'fileview-themes',
      // IndexedDB rather than the localStorage default: Safari deletes
      // localStorage after seven days without a visit, which is what was
      // losing returning users their work. Reads migrate the old value.
      storage: createJSONStorage(() => durableStorage),
      version: 1,
      // A share-link preview belongs to the visit, not to the browser profile.
      partialize: (state) => ({
        activeThemeId: state.activeThemeId,
        customThemes: state.customThemes,
      }),
    },
  ),
);

export const getThemeStore = (): ThemeStore => useThemeStore.getState();

/** Whether a theme id refers to something the user can edit or delete. */
export function isCustomTheme(id: string): boolean {
  return !BUILT_IN_IDS.has(id);
}

/**
 * The theme that should currently be painted.
 *
 * A share-link preview wins over the saved selection so a shared link shows its
 * theme immediately; with neither, the light/dark setting picks a built-in.
 */
export function effectiveTheme(state: ThemeStore, resolved: ResolvedTheme): Theme {
  return state.previewTheme ?? state.findTheme(state.activeThemeId) ?? defaultThemeFor(resolved);
}

/** A blank custom theme seeded from the current one, for the editor. */
export function draftFrom(theme: Theme): Theme {
  return {
    ...theme,
    id: createId(),
    name: `${theme.name} copy`,
    author: 'You',
    colors: { ...theme.colors } as ThemeColors,
    createdAt: Date.now(),
  };
}

export { applyTheme };
