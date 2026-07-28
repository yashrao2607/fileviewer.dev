import type { LucideIcon } from 'lucide-react';

export type PaletteGroup = 'File' | 'Recent' | 'Editor' | 'View' | 'Export' | 'Settings';

export interface PaletteAction {
  id: string;
  label: string;
  description?: string;
  group: PaletteGroup;
  icon?: LucideIcon;
  /** Display-only shortcut hint, e.g. `mod+k`. Rendered platform-aware. */
  shortcut?: string;
  /** Extra terms that should match this action during fuzzy search. */
  keywords?: string[];
  /** Hidden from the list when this returns false. */
  enabled?: () => boolean;
  run: () => void | Promise<void>;
}

export interface PaletteResult {
  id: string;
  type: 'file' | 'action' | 'recent';
  label: string;
  description?: string;
  group: PaletteGroup;
  icon?: LucideIcon;
  shortcut?: string;
  /** Character indices in `label` that matched the query, for highlighting. */
  matchedIndices?: number[];
  run: () => void | Promise<void>;
}

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  description?: string;
  /** Milliseconds before auto-dismiss. `0` keeps it until dismissed. */
  duration: number;
  action?: ToastAction;
  createdAt: number;
}
