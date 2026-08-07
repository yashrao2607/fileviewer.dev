import { create } from 'zustand';
import { createJSONStorage, persist, subscribeWithSelector } from 'zustand/middleware';
import { DEFAULT_SETTINGS, SETTINGS_BOUNDS, STORAGE_KEYS } from '@/lib/constants';
import { durableStorage } from '@/lib/storage/durableStorage';
import { clamp } from '@/lib/utils';
import type { Settings, SettingsKey } from '@/types/settings';

interface SettingsActions {
  updateSetting: <K extends SettingsKey>(key: K, value: Settings[K]) => void;
  updateSettings: (partial: Partial<Settings>) => void;
  toggleTheme: () => void;
  toggleSidebar: () => void;
  resetAll: () => void;
}

export type SettingsStore = Settings & SettingsActions;

/**
 * Clamp numeric settings on the way in.
 *
 * Values arrive from the UI, from the command palette and from persisted
 * storage that a user may have hand-edited, so validation lives in the store
 * rather than at each call site.
 */
function sanitize(partial: Partial<Settings>): Partial<Settings> {
  const next: Partial<Settings> = { ...partial };

  if (next.fontSize !== undefined) {
    next.fontSize = Math.round(
      clamp(next.fontSize, SETTINGS_BOUNDS.fontSize.min, SETTINGS_BOUNDS.fontSize.max),
    );
  }
  if (next.lineHeight !== undefined) {
    next.lineHeight = clamp(
      next.lineHeight,
      SETTINGS_BOUNDS.lineHeight.min,
      SETTINGS_BOUNDS.lineHeight.max,
    );
  }
  if (next.sidebarWidth !== undefined) {
    next.sidebarWidth = Math.round(
      clamp(next.sidebarWidth, SETTINGS_BOUNDS.sidebarWidth.min, SETTINGS_BOUNDS.sidebarWidth.max),
    );
  }
  if (next.maxFileSizeMb !== undefined) {
    next.maxFileSizeMb = Math.round(
      clamp(
        next.maxFileSizeMb,
        SETTINGS_BOUNDS.maxFileSizeMb.min,
        SETTINGS_BOUNDS.maxFileSizeMb.max,
      ),
    );
  }
  if (next.tabSize !== undefined) {
    next.tabSize = next.tabSize === 4 ? 4 : 2;
  }

  return next;
}

/** Key-correlated assignment — `value` must match the type `key` declares. */
function assign<K extends SettingsKey>(
  target: Partial<Settings>,
  key: K,
  value: Settings[K],
): void {
  target[key] = value;
}

export const useSettingsStore = create<SettingsStore>()(
  subscribeWithSelector(
    persist(
      (set, get) => ({
        ...DEFAULT_SETTINGS,

        updateSetting: (key, value) => {
          set(sanitize({ [key]: value } as Partial<Settings>) as Partial<SettingsStore>);
        },

        updateSettings: (partial) => {
          set(sanitize(partial) as Partial<SettingsStore>);
        },

        // Cycles through the two explicit modes; 'system' resolves to its
        // opposite so the first toggle always visibly changes something.
        toggleTheme: () => {
          const current = get().theme;
          if (current === 'system') {
            const systemIsDark =
              typeof window !== 'undefined' &&
              window.matchMedia?.('(prefers-color-scheme: dark)').matches;
            set({ theme: systemIsDark ? 'light' : 'dark' });
            return;
          }
          set({ theme: current === 'dark' ? 'light' : 'dark' });
        },

        toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),

        resetAll: () => set({ ...DEFAULT_SETTINGS }),
      }),
      {
        name: STORAGE_KEYS.settings,
        // IndexedDB rather than the localStorage default: Safari deletes
        // localStorage after seven days without a visit, which is what was
        // losing returning users their work. Reads migrate the old value.
        storage: createJSONStorage(() => durableStorage),
        version: 1,
        // Persist data only — never the action functions.
        partialize: (state) => {
          const persisted: Partial<Settings> = {};
          for (const key of Object.keys(DEFAULT_SETTINGS) as SettingsKey[]) {
            // Copying key-by-key keeps the write type-safe: each assignment is
            // narrowed to that key's own value type.
            assign(persisted, key, state[key]);
          }
          return persisted as Settings;
        },
        // Unknown or removed keys from an older build must not leak through.
        merge: (persisted, current) => ({
          ...current,
          ...sanitize((persisted ?? {}) as Partial<Settings>),
        }),
      },
    ),
  ),
);

/** Non-reactive read, for use outside React (event handlers, actions). */
export const getSettings = (): SettingsStore => useSettingsStore.getState();
