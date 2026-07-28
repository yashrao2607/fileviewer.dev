import { useCallback } from 'react';
import {
  copyContent,
  downloadActive,
  formatDocument,
  getActiveTab,
  goToNextProblem,
  minifyDocument,
  repairDocument,
  toggleReadonly,
  triggerFind,
  triggerReplace,
  validateDocument,
} from '@/lib/actions/editorActions';
import { useEditorStore } from '@/stores/editorStore';
import { selectActiveTab, useFileStore } from '@/stores/fileStore';
import { useSearchStore } from '@/stores/searchStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUiStore } from '@/stores/uiStore';
import { isViewAvailable, rememberFormatPreference, useViewStore } from '@/stores/viewStore';
import type { ViewMode } from '@/types/view';
import { useKeyboard } from './useKeyboard';

/**
 * Documentation for the shortcuts registered below.
 * `ShortcutsDialog` renders this, so the help screen cannot go stale.
 */
export interface ShortcutReferenceEntry {
  binding: string;
  description: string;
  group: 'General' | 'Files' | 'Editor' | 'View' | 'Search';
}

export const SHORTCUT_REFERENCE: ShortcutReferenceEntry[] = [
  { binding: 'mod+k', description: 'Command palette', group: 'General' },
  { binding: 'mod+o', description: 'Open file', group: 'General' },
  { binding: 'mod+s', description: 'Download file', group: 'General' },
  { binding: 'mod+,', description: 'Settings', group: 'General' },
  { binding: 'mod+/', description: 'Keyboard shortcuts', group: 'General' },
  { binding: 'escape', description: 'Close overlay', group: 'General' },

  { binding: 'mod+w', description: 'Close file', group: 'Files' },
  { binding: 'mod+shift+w', description: 'Close all files', group: 'Files' },
  { binding: 'mod+alt+arrowright', description: 'Next file', group: 'Files' },
  { binding: 'mod+alt+arrowleft', description: 'Previous file', group: 'Files' },

  // Shift+Alt+F matches VS Code; mod+shift+f belongs to search.
  { binding: 'alt+shift+f', description: 'Format document', group: 'Editor' },
  { binding: 'mod+shift+v', description: 'Validate document', group: 'Editor' },
  { binding: 'mod+shift+c', description: 'Copy file contents', group: 'Editor' },
  { binding: 'mod+shift+e', description: 'Toggle read-only', group: 'Editor' },
  // Alt rather than Shift: Ctrl+Shift+R is the browser's hard reload.
  { binding: 'mod+alt+r', description: 'Auto-repair JSON', group: 'Editor' },
  { binding: 'mod+alt+m', description: 'Minify document', group: 'Editor' },
  { binding: 'mod+alt+f', description: 'Find and replace', group: 'Editor' },
  { binding: 'f8', description: 'Go to next problem', group: 'Editor' },
  { binding: 'mod+alt+p', description: 'Toggle problems panel', group: 'Editor' },

  { binding: 'mod+1', description: 'Code view', group: 'View' },
  { binding: 'mod+2', description: 'Tree view', group: 'View' },
  { binding: 'mod+3', description: 'Table view', group: 'View' },
  { binding: 'mod+4', description: 'Preview', group: 'View' },
  { binding: 'mod+5', description: 'Graph view', group: 'View' },
  { binding: 'mod+6', description: 'Diff view', group: 'View' },
  { binding: 'mod+7', description: 'Schema view', group: 'View' },
  { binding: 'mod+8', description: 'Query view', group: 'View' },
  { binding: 'mod+9', description: 'Chart view', group: 'View' },
  { binding: 'mod+shift+k', description: 'Convert format', group: 'Files' },
  { binding: 'mod+b', description: 'Toggle sidebar', group: 'View' },
  { binding: 'mod+shift+l', description: 'Toggle theme', group: 'View' },
  { binding: 'mod+backslash', description: 'Toggle split view', group: 'View' },
  {
    binding: 'mod+f',
    description: 'Find in the editor, or search the active view',
    group: 'Search',
  },
  { binding: 'mod+shift+f', description: 'Search every view', group: 'Search' },
  { binding: 'f3', description: 'Next match', group: 'Search' },
  { binding: 'shift+f3', description: 'Previous match', group: 'Search' },
];

/**
 * Registers every application-level shortcut.
 *
 * Mounted once by `AppShell`. Bindings that must work while the editor has
 * focus use the `global` scope; the rest are suppressed while typing so they
 * never steal a keystroke from Monaco.
 */
export function useGlobalShortcuts({ onBrowse }: { onBrowse: () => void }): void {
  const togglePalette = useUiStore((state) => state.togglePalette);
  const setDialog = useUiStore((state) => state.setDialog);
  const closeOverlays = useUiStore((state) => state.closeOverlays);

  const closeTab = useFileStore((state) => state.closeTab);
  const closeAllTabs = useFileStore((state) => state.closeAllTabs);
  const activateRelativeTab = useFileStore((state) => state.activateRelativeTab);

  const toggleSidebar = useSettingsStore((state) => state.toggleSidebar);
  const toggleTheme = useSettingsStore((state) => state.toggleTheme);
  const toggleErrorPanel = useEditorStore((state) => state.toggleErrorPanel);
  const setActiveView = useViewStore((state) => state.setActiveView);
  const toggleSecondaryView = useViewStore((state) => state.toggleSecondaryView);

  const openSearch = useSearchStore((state) => state.open);
  const stepSearch = useSearchStore((state) => state.step);

  const switchView = useCallback(
    (view: ViewMode) => {
      const tab = getActiveTab();
      if (!tab || !isViewAvailable(view, tab.format)) return;
      setActiveView(tab.id, view);
      rememberFormatPreference(tab.format, view);
    },
    [setActiveView],
  );

  // --- General ------------------------------------------------------------
  useKeyboard('mod+k', togglePalette, { scope: 'global' });
  useKeyboard('mod+o', onBrowse, { scope: 'global' });
  useKeyboard('mod+s', downloadActive, { scope: 'global' });
  useKeyboard('mod+,', () => setDialog('settings'), { scope: 'global' });
  useKeyboard('mod+/', () => setDialog('shortcuts'), { scope: 'global' });

  // Escape must not be swallowed: Radix already closes the focused overlay, and
  // this covers overlays that lost focus for any reason.
  useKeyboard('escape', closeOverlays, { scope: 'global', preventDefault: false });

  // --- Files --------------------------------------------------------------
  useKeyboard(
    'mod+w',
    () => {
      const { activeTabId } = useFileStore.getState();
      if (activeTabId) closeTab(activeTabId);
    },
    { scope: 'global' },
  );
  useKeyboard('mod+shift+w', closeAllTabs, { scope: 'global' });
  useKeyboard(
    'mod+shift+k',
    () => {
      if (getActiveTab()) setDialog('convert');
    },
    { scope: 'global' },
  );
  useKeyboard('mod+alt+arrowright', () => activateRelativeTab(1), { scope: 'global' });
  useKeyboard('mod+alt+arrowleft', () => activateRelativeTab(-1), { scope: 'global' });

  // --- Editor -------------------------------------------------------------
  useKeyboard('alt+shift+f', formatDocument, { scope: 'global' });
  useKeyboard('mod+shift+v', validateDocument, { scope: 'global' });
  useKeyboard('mod+shift+c', () => void copyContent(), { scope: 'global' });
  useKeyboard('mod+shift+e', toggleReadonly, { scope: 'global' });
  useKeyboard('mod+alt+r', repairDocument, { scope: 'global' });
  useKeyboard('mod+alt+m', minifyDocument, { scope: 'global' });
  useKeyboard(
    'mod+f',
    (event) => {
      // Inside the editor, Monaco's own find widget is the better tool — it
      // scrolls, highlights and supports replace. Everywhere else, ours.
      const tab = selectActiveTab(useFileStore.getState());
      const primary = tab ? useViewStore.getState().getActiveView(tab.id, tab.format) : 'code';
      if (primary === 'code' && !event.shiftKey) triggerFind();
      else openSearch(false);
    },
    { scope: 'global' },
  );
  useKeyboard('mod+shift+f', () => openSearch(true), { scope: 'global' });
  useKeyboard('f3', () => stepSearch(1), { scope: 'global' });
  useKeyboard('shift+f3', () => stepSearch(-1), { scope: 'global' });
  useKeyboard('mod+alt+f', triggerReplace, { scope: 'global' });
  useKeyboard('f8', goToNextProblem, { scope: 'global' });
  useKeyboard('mod+alt+p', toggleErrorPanel, { scope: 'global' });

  // --- View ---------------------------------------------------------------
  useKeyboard('mod+1', () => switchView('code'), { scope: 'global' });
  useKeyboard('mod+2', () => switchView('tree'), { scope: 'global' });
  useKeyboard('mod+3', () => switchView('table'), { scope: 'global' });
  useKeyboard('mod+4', () => switchView('preview'), { scope: 'global' });
  useKeyboard('mod+5', () => switchView('graph'), { scope: 'global' });
  useKeyboard('mod+6', () => switchView('diff'), { scope: 'global' });
  useKeyboard('mod+7', () => switchView('schema'), { scope: 'global' });
  useKeyboard('mod+8', () => switchView('query'), { scope: 'global' });
  useKeyboard('mod+9', () => switchView('chart'), { scope: 'global' });
  useKeyboard('mod+b', toggleSidebar, { scope: 'global' });
  useKeyboard('mod+shift+l', toggleTheme, { scope: 'global' });
  useKeyboard(
    'mod+backslash',
    () => {
      const tab = getActiveTab();
      if (tab) toggleSecondaryView(tab.id, tab.format);
    },
    { scope: 'global' },
  );
}
