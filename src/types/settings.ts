import type { ViewMode } from './view';

export type ThemeMode = 'dark' | 'light' | 'system';
export type ResolvedTheme = 'dark' | 'light';

/** The persisted slice of user preferences. Actions live on the store. */
export interface Settings {
  theme: ThemeMode;
  /** Hex accent override; empty string means "use the theme default". */
  accentColor: string;
  /** Editor font size in px. Clamped to [12, 24]. */
  fontSize: number;
  /** Editor line height multiplier. Clamped to [1.2, 2.0]. */
  lineHeight: number;
  wordWrap: boolean;
  /** Indent width in spaces. */
  tabSize: 2 | 4;
  minimap: boolean;
  lineNumbers: boolean;
  /** User override; `null` means "follow the OS prefers-reduced-motion setting". */
  reducedMotion: boolean | null;
  autoDetectFormat: boolean;
  defaultView: ViewMode;
  sidebarWidth: number;
  sidebarCollapsed: boolean;
  /** Maximum accepted file size in megabytes. */
  maxFileSizeMb: number;
  /**
   * JSON Schema text applied to every JSON document. Empty disables schema
   * validation. Stored as text so an in-progress schema survives a reload.
   */
  jsonSchema: string;
}

export type SettingsKey = keyof Settings;
