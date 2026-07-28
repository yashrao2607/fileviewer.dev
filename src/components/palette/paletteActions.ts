import {
  AlignLeft,
  Braces,
  ChartColumnBig,
  ChartNoAxesColumn,
  CheckCircle2,
  CircleAlert,
  Clipboard,
  Code2,
  Columns2,
  Copy,
  Download,
  Eye,
  FileCode2,
  FileJson,
  FolderOpen,
  GitBranch,
  Globe,
  Keyboard,
  Layers,
  ListChecks,
  Lock,
  Minimize2,
  Moon,
  Palette,
  PanelLeft,
  Redo2,
  Replace,
  RotateCcw,
  Rows2,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Shuffle,
  Spline,
  Table2,
  Undo2,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import {
  canFormat,
  canMinify,
  canRepair,
  copyContent,
  copyFormatted,
  downloadActive,
  formatDocument,
  generateSchemaTab,
  generateTypesTab,
  getActiveTab,
  goToNextProblem,
  minifyDocument,
  redoEdit,
  repairDocument,
  revertActive,
  toggleReadonly,
  triggerFind,
  triggerReplace,
  undoEdit,
  validateDocument,
} from '@/lib/actions/editorActions';
import { CODEGEN_LABELS, CODEGEN_TARGETS } from '@/lib/formats/codegen';
import { SAMPLE_FILES } from '@/lib/samples';
import { getEditorStore } from '@/stores/editorStore';
import { getFileStore } from '@/stores/fileStore';
import { getSearchStore } from '@/stores/searchStore';
import { getSettings } from '@/stores/settingsStore';
import { getUiStore } from '@/stores/uiStore';
import { getViewStore, isViewAvailable, rememberFormatPreference } from '@/stores/viewStore';
import type { PaletteAction } from '@/types/palette';
import type { ViewMode } from '@/types/view';

/**
 * Every command in the palette.
 *
 * Actions are plain data so the palette, the toolbar and the shortcut registry
 * can all reference the same behaviour. `enabled` is a predicate rather than a
 * boolean because it is evaluated each time the palette opens.
 */
export interface PaletteActionContext {
  /** Opens the hidden `<input type="file">` owned by the shell. */
  openFilePicker: () => void;
  loadSample: (sampleId: string) => void;
}

function switchView(view: ViewMode): void {
  const tab = getActiveTab();
  if (!tab || !isViewAvailable(view, tab.format)) return;
  getViewStore().setActiveView(tab.id, view);
  rememberFormatPreference(tab.format, view);
}

export function buildPaletteActions(context: PaletteActionContext): PaletteAction[] {
  const hasTab = () => getActiveTab() !== null;

  const fileActions: PaletteAction[] = [
    {
      id: 'open-file',
      label: 'Open file…',
      description: 'Browse for a JSON, YAML, XML, CSV or Markdown file',
      group: 'File',
      icon: FolderOpen,
      shortcut: 'mod+o',
      keywords: ['browse', 'upload', 'import'],
      run: context.openFilePicker,
    },
    {
      id: 'open-url',
      label: 'Open from URL…',
      description: 'Load a raw file from GitHub or a Gist',
      group: 'File',
      icon: Globe,
      keywords: ['fetch', 'remote', 'github', 'raw'],
      run: () => getUiStore().setDialog('open-url'),
    },
    {
      id: 'paste-content',
      label: 'Paste content…',
      description: 'Open text from your clipboard',
      group: 'File',
      icon: Clipboard,
      keywords: ['clipboard', 'text'],
      run: () => getUiStore().setDialog('paste'),
    },
    {
      id: 'close-tab',
      label: 'Close file',
      group: 'File',
      icon: X,
      shortcut: 'mod+w',
      enabled: hasTab,
      run: () => {
        const { activeTabId, closeTab } = getFileStore();
        if (activeTabId) closeTab(activeTabId);
      },
    },
    {
      id: 'close-all',
      label: 'Close all files',
      group: 'File',
      icon: XCircle,
      enabled: hasTab,
      run: () => getFileStore().closeAllTabs(),
    },
  ];

  const sampleActions: PaletteAction[] = SAMPLE_FILES.map((sample) => ({
    id: `sample-${sample.id}`,
    label: `Open sample: ${sample.name}`,
    description: sample.description,
    group: 'File',
    icon: FileJson,
    keywords: ['sample', 'example', 'demo', sample.format],
    run: () => context.loadSample(sample.id),
  }));

  const editorActions: PaletteAction[] = [
    {
      id: 'format-document',
      label: 'Format document',
      description: 'Pretty-print with the current indent setting',
      group: 'Editor',
      icon: AlignLeft,
      shortcut: 'alt+shift+f',
      keywords: ['beautify', 'prettify', 'indent'],
      enabled: () => canFormat(getActiveTab()),
      run: formatDocument,
    },
    {
      id: 'validate',
      label: 'Validate document',
      group: 'Editor',
      icon: CheckCircle2,
      shortcut: 'mod+shift+v',
      keywords: ['check', 'lint', 'errors'],
      enabled: hasTab,
      run: validateDocument,
    },
    {
      id: 'toggle-readonly',
      label: 'Toggle read-only',
      group: 'Editor',
      icon: Lock,
      shortcut: 'mod+shift+e',
      keywords: ['edit', 'lock', 'write'],
      enabled: hasTab,
      run: toggleReadonly,
    },
    {
      id: 'repair',
      label: 'Auto-repair document',
      description: 'Fix trailing commas, bare keys and unclosed brackets',
      group: 'Editor',
      icon: Wrench,
      shortcut: 'mod+alt+r',
      keywords: ['fix', 'broken', 'json'],
      enabled: () => canRepair(getActiveTab()),
      run: repairDocument,
    },
    {
      id: 'minify',
      label: 'Minify document',
      description: 'Collapse to the most compact equivalent form',
      group: 'Editor',
      icon: Minimize2,
      shortcut: 'mod+alt+m',
      keywords: ['compact', 'compress', 'single line'],
      enabled: () => canMinify(getActiveTab()),
      run: minifyDocument,
    },
    {
      id: 'undo',
      label: 'Undo',
      group: 'Editor',
      icon: Undo2,
      shortcut: 'mod+z',
      enabled: hasTab,
      run: undoEdit,
    },
    {
      id: 'redo',
      label: 'Redo',
      group: 'Editor',
      icon: Redo2,
      shortcut: 'mod+shift+z',
      enabled: hasTab,
      run: redoEdit,
    },
    {
      id: 'next-problem',
      label: 'Go to next problem',
      group: 'Editor',
      icon: CircleAlert,
      shortcut: 'f8',
      keywords: ['error', 'warning', 'diagnostic'],
      enabled: hasTab,
      run: goToNextProblem,
    },
    {
      id: 'toggle-problems',
      label: 'Toggle problems panel',
      group: 'Editor',
      icon: ListChecks,
      shortcut: 'mod+alt+p',
      keywords: ['errors', 'warnings', 'diagnostics'],
      enabled: hasTab,
      run: () => getEditorStore().toggleErrorPanel(),
    },
    {
      id: 'find',
      label: 'Find in file',
      group: 'Editor',
      icon: Search,
      shortcut: 'mod+f',
      enabled: hasTab,
      run: triggerFind,
    },
    {
      id: 'replace',
      label: 'Find and replace',
      group: 'Editor',
      icon: Replace,
      shortcut: 'mod+alt+f',
      enabled: hasTab,
      run: triggerReplace,
    },
    {
      id: 'revert',
      label: 'Revert changes',
      description: 'Restore the content the file had when it was opened',
      group: 'Editor',
      icon: Undo2,
      enabled: () => getActiveTab()?.isDirty === true,
      run: revertActive,
    },
  ];

  const viewActions: PaletteAction[] = [
    {
      id: 'view-code',
      label: 'Code view',
      group: 'View',
      icon: Code2,
      shortcut: 'mod+1',
      enabled: hasTab,
      run: () => switchView('code'),
    },
    {
      id: 'view-tree',
      label: 'Tree view',
      group: 'View',
      icon: GitBranch,
      shortcut: 'mod+2',
      enabled: () => isViewAvailable('tree', getActiveTab()?.format ?? null),
      run: () => switchView('tree'),
    },
    {
      id: 'view-table',
      label: 'Table view',
      group: 'View',
      icon: Table2,
      shortcut: 'mod+3',
      enabled: () => isViewAvailable('table', getActiveTab()?.format ?? null),
      run: () => switchView('table'),
    },
    {
      id: 'view-preview',
      label: 'Preview',
      group: 'View',
      icon: Eye,
      shortcut: 'mod+4',
      enabled: () => isViewAvailable('preview', getActiveTab()?.format ?? null),
      run: () => switchView('preview'),
    },
    {
      id: 'view-graph',
      label: 'Graph view',
      description: 'See the document as an interactive node-link diagram',
      group: 'View',
      icon: Spline,
      shortcut: 'mod+5',
      keywords: ['nodes', 'edges', 'visualise', 'diagram'],
      enabled: () => isViewAvailable('graph', getActiveTab()?.format ?? null),
      run: () => switchView('graph'),
    },
    {
      id: 'view-diff',
      label: 'Diff view',
      description: 'Compare this file with another open file',
      group: 'View',
      icon: Share2,
      shortcut: 'mod+6',
      keywords: ['compare', 'changes', 'patch'],
      enabled: () => isViewAvailable('diff', getActiveTab()?.format ?? null),
      run: () => switchView('diff'),
    },
    {
      id: 'view-schema',
      label: 'Schema view',
      description: 'Validate this document against a JSON Schema',
      group: 'View',
      icon: ShieldCheck,
      shortcut: 'mod+7',
      keywords: ['validate', 'json schema', 'ajv'],
      enabled: () => isViewAvailable('schema', getActiveTab()?.format ?? null),
      run: () => switchView('schema'),
    },
    {
      id: 'view-query',
      label: 'Query view',
      description: 'Build JSONPath queries and preview the results',
      group: 'View',
      icon: ListChecks,
      shortcut: 'mod+8',
      keywords: ['jsonpath', 'filter', 'search', 'select'],
      enabled: () => isViewAvailable('query', getActiveTab()?.format ?? null),
      run: () => switchView('query'),
    },
    {
      id: 'view-chart',
      label: 'Chart view',
      description: 'Plot the numeric columns of a list of records',
      group: 'View',
      icon: ChartColumnBig,
      shortcut: 'mod+9',
      keywords: ['graph', 'plot', 'bar', 'line', 'pie', 'visualise'],
      enabled: () => isViewAvailable('chart', getActiveTab()?.format ?? null),
      run: () => switchView('chart'),
    },
    {
      id: 'open-usage',
      label: 'Your usage',
      description: 'Statistics counted on this device, never sent anywhere',
      group: 'View',
      icon: ChartNoAxesColumn,
      keywords: ['analytics', 'stats', 'privacy'],
      run: () => getUiStore().setDialog('usage'),
    },
    {
      id: 'open-themes',
      label: 'Themes',
      description: 'Pick a theme, or build and share your own',
      group: 'View',
      icon: Palette,
      keywords: ['colour', 'color', 'appearance', 'custom'],
      run: () => getUiStore().setDialog('themes'),
    },
    {
      id: 'toggle-split',
      label: 'Toggle split view',
      description: 'Show two representations of this file side by side',
      group: 'View',
      icon: Columns2,
      shortcut: 'mod+backslash',
      keywords: ['side by side', 'compare', 'pane'],
      enabled: hasTab,
      run: () => {
        const tab = getActiveTab();
        if (tab) getViewStore().toggleSecondaryView(tab.id, tab.format);
      },
    },
    {
      id: 'toggle-split-orientation',
      label: 'Toggle split orientation',
      group: 'View',
      icon: Rows2,
      keywords: ['vertical', 'horizontal', 'stack'],
      enabled: hasTab,
      run: () => getViewStore().toggleSplitMode(),
    },
    {
      id: 'search-view',
      label: 'Search this view',
      group: 'View',
      icon: Search,
      shortcut: 'mod+f',
      enabled: hasTab,
      run: () => getSearchStore().open(false),
    },
    {
      id: 'search-all-views',
      label: 'Search across all views',
      description: 'Find matches in the code, tree, table and preview at once',
      group: 'View',
      icon: Layers,
      shortcut: 'mod+shift+f',
      keywords: ['find', 'cross view', 'everywhere'],
      enabled: hasTab,
      run: () => getSearchStore().open(true),
    },
    {
      id: 'toggle-sidebar',
      label: 'Toggle sidebar',
      group: 'View',
      icon: PanelLeft,
      shortcut: 'mod+b',
      run: () => getSettings().toggleSidebar(),
    },
    {
      id: 'toggle-theme',
      label: 'Toggle dark mode',
      group: 'View',
      icon: Moon,
      shortcut: 'mod+shift+l',
      keywords: ['theme', 'light', 'dark', 'appearance'],
      run: () => getSettings().toggleTheme(),
    },
    {
      id: 'toggle-word-wrap',
      label: 'Toggle word wrap',
      group: 'View',
      icon: AlignLeft,
      keywords: ['wrap', 'lines'],
      run: () => {
        const settings = getSettings();
        settings.updateSetting('wordWrap', !settings.wordWrap);
      },
    },
    {
      id: 'toggle-minimap',
      label: 'Toggle minimap',
      group: 'View',
      icon: PanelLeft,
      run: () => {
        const settings = getSettings();
        settings.updateSetting('minimap', !settings.minimap);
      },
    },
  ];

  const exportActions: PaletteAction[] = [
    {
      id: 'copy-content',
      label: 'Copy file to clipboard',
      group: 'Export',
      icon: Copy,
      shortcut: 'mod+shift+c',
      enabled: hasTab,
      run: () => void copyContent(),
    },
    {
      id: 'copy-formatted',
      label: 'Copy formatted to clipboard',
      description: 'Copy a beautified copy without changing the document',
      group: 'Export',
      icon: Copy,
      enabled: () => canFormat(getActiveTab()),
      run: () => void copyFormatted(),
    },
    {
      id: 'convert-format',
      label: 'Convert format',
      description: 'Convert this file to another format with a loss report',
      group: 'Export',
      icon: Shuffle,
      shortcut: 'mod+shift+k',
      keywords: ['transform', 'json', 'yaml', 'xml', 'csv', 'markdown'],
      enabled: hasTab,
      run: () => getUiStore().setDialog('convert'),
    },
    {
      id: 'download',
      label: 'Download file',
      group: 'Export',
      icon: Download,
      shortcut: 'mod+s',
      keywords: ['save', 'export'],
      enabled: hasTab,
      run: downloadActive,
    },
    {
      id: 'generate-schema',
      label: 'Generate JSON Schema',
      description: 'Infer a draft 2020-12 schema and open it in a new tab',
      group: 'Export',
      icon: Braces,
      keywords: ['schema', 'infer', 'validate'],
      enabled: () => getActiveTab()?.format === 'json',
      run: generateSchemaTab,
    },
    ...CODEGEN_TARGETS.map<PaletteAction>((target) => ({
      id: `generate-types-${target}`,
      label: `Generate ${CODEGEN_LABELS[target]} types`,
      description: 'Infer type declarations from this JSON and download them',
      group: 'Export' as const,
      icon: FileCode2,
      keywords: ['codegen', 'types', 'interface', target],
      enabled: () => getActiveTab()?.format === 'json',
      run: () => generateTypesTab(target),
    })),
  ];

  const settingsActions: PaletteAction[] = [
    {
      id: 'open-settings',
      label: 'Settings',
      group: 'Settings',
      icon: Settings,
      shortcut: 'mod+,',
      keywords: ['preferences', 'options', 'config'],
      run: () => getUiStore().setDialog('settings'),
    },
    {
      id: 'keyboard-shortcuts',
      label: 'Keyboard shortcuts',
      group: 'Settings',
      icon: Keyboard,
      shortcut: 'mod+/',
      keywords: ['keys', 'bindings', 'help'],
      run: () => getUiStore().setDialog('shortcuts'),
    },
    {
      id: 'increase-font',
      label: 'Increase editor font size',
      group: 'Settings',
      icon: Settings,
      run: () => {
        const settings = getSettings();
        settings.updateSetting('fontSize', settings.fontSize + 1);
      },
    },
    {
      id: 'decrease-font',
      label: 'Decrease editor font size',
      group: 'Settings',
      icon: Settings,
      run: () => {
        const settings = getSettings();
        settings.updateSetting('fontSize', settings.fontSize - 1);
      },
    },
    {
      id: 'reset-settings',
      label: 'Reset all settings',
      description: 'Restore every preference to its default',
      group: 'Settings',
      icon: RotateCcw,
      run: () => getSettings().resetAll(),
    },
  ];

  return [
    ...fileActions,
    ...sampleActions,
    ...editorActions,
    ...viewActions,
    ...exportActions,
    ...settingsActions,
  ];
}

/** Actions currently applicable, evaluated fresh each time the palette opens. */
export function enabledActions(actions: PaletteAction[]): PaletteAction[] {
  return actions.filter((action) => action.enabled?.() !== false);
}

/** Focus the editor after an action runs, when one is mounted. */
export function refocusEditor(): void {
  getEditorStore().editorRef?.focus();
}
