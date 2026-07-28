import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, MAX_TABS, SETTINGS_BOUNDS } from '@/lib/constants';
import { appEvents } from '@/lib/events/eventBus';
import { initStoreCoordination } from './coordination';
import { useEditorStore } from './editorStore';
import { useFileStore } from './fileStore';
import { useSettingsStore } from './settingsStore';
import { useToastStore } from './toastStore';
import { useUiStore } from './uiStore';
import {
  availableViews,
  getDefaultViewForFormat,
  isViewAvailable,
  useViewStore,
} from './viewStore';

function resetStores() {
  useFileStore.setState({ tabs: [], activeTabId: null });
  useSettingsStore.setState({ ...DEFAULT_SETTINGS });
  useToastStore.setState({ toasts: [] });
  useUiStore.setState({ paletteOpen: false, openDialog: null, isLoading: false, loadProgress: 0 });
  useViewStore.setState({
    activeView: {},
    secondaryView: {},
    viewStates: {},
    formatPreference: {},
  });
  useEditorStore.setState({
    editorRef: null,
    cursorPosition: { line: 1, column: 1 },
    selection: { characters: 0, lines: 0 },
    isReadonly: true,
  });
}

beforeEach(resetStores);

describe('fileStore', () => {
  it('opens a file and makes it active', () => {
    const id = useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });

    const { tabs, activeTabId } = useFileStore.getState();
    expect(tabs).toHaveLength(1);
    expect(activeTabId).toBe(id);
    expect(tabs[0]?.format).toBe('json');
    expect(tabs[0]?.isDirty).toBe(false);
    expect(tabs[0]?.parseResult?.data).toEqual({ a: 1 });
  });

  it('computes the byte size, not the character count', () => {
    useFileStore.getState().openFile({ name: 'a.md', content: '✓' });
    // U+2713 is three bytes in UTF-8.
    expect(useFileStore.getState().tabs[0]?.size).toBe(3);
  });

  it('respects an explicit format over detection', () => {
    useFileStore.getState().openFile({ name: 'a.txt', content: 'a,b\n1,2\n', format: 'markdown' });
    expect(useFileStore.getState().tabs[0]?.format).toBe('markdown');
  });

  it('opens in the background without stealing focus', () => {
    const first = useFileStore.getState().openFile({ name: 'a.json', content: '{}' });
    useFileStore.getState().openFile({ name: 'b.json', content: '{}', background: true });

    expect(useFileStore.getState().activeTabId).toBe(first);
    expect(useFileStore.getState().tabs).toHaveLength(2);
  });

  it('marks a tab dirty when the content diverges, and clean when it returns', () => {
    const id = useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });

    useFileStore.getState().updateContent(id, '{"a":2}');
    expect(useFileStore.getState().tabs[0]?.isDirty).toBe(true);

    useFileStore.getState().updateContent(id, '{"a":1}');
    expect(useFileStore.getState().tabs[0]?.isDirty).toBe(false);
  });

  it('re-parses on content change', () => {
    const id = useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });
    useFileStore.getState().updateContent(id, '{invalid');

    expect(useFileStore.getState().tabs[0]?.parseResult?.errors.length).toBeGreaterThan(0);
  });

  it('reverts to the original content', () => {
    const id = useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });
    useFileStore.getState().updateContent(id, '{"a":9}');
    useFileStore.getState().revertTab(id);

    expect(useFileStore.getState().tabs[0]?.content).toBe('{"a":1}');
    expect(useFileStore.getState().tabs[0]?.isDirty).toBe(false);
  });

  it('markClean adopts the current content as the baseline', () => {
    const id = useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });
    useFileStore.getState().updateContent(id, '{"a":9}');
    useFileStore.getState().markClean(id);

    expect(useFileStore.getState().tabs[0]?.isDirty).toBe(false);
    expect(useFileStore.getState().tabs[0]?.originalContent).toBe('{"a":9}');
  });

  it('activates the tab that slides into the closed slot', () => {
    const store = useFileStore.getState();
    store.openFile({ name: 'a.json', content: '{}' });
    const second = store.openFile({ name: 'b.json', content: '{}' });
    const third = store.openFile({ name: 'c.json', content: '{}' });

    useFileStore.getState().setActiveTab(second);
    useFileStore.getState().closeTab(second);

    expect(useFileStore.getState().activeTabId).toBe(third);
  });

  it('activates the new last tab when the final tab is closed', () => {
    const store = useFileStore.getState();
    const first = store.openFile({ name: 'a.json', content: '{}' });
    const second = store.openFile({ name: 'b.json', content: '{}' });

    useFileStore.getState().closeTab(second);
    expect(useFileStore.getState().activeTabId).toBe(first);
  });

  it('clears the active tab when the last file closes', () => {
    const id = useFileStore.getState().openFile({ name: 'a.json', content: '{}' });
    useFileStore.getState().closeTab(id);

    expect(useFileStore.getState().tabs).toHaveLength(0);
    expect(useFileStore.getState().activeTabId).toBeNull();
  });

  it('ignores a close for an unknown id', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{}' });
    useFileStore.getState().closeTab('does-not-exist');
    expect(useFileStore.getState().tabs).toHaveLength(1);
  });

  it('wraps when cycling tabs in either direction', () => {
    const store = useFileStore.getState();
    const first = store.openFile({ name: 'a.json', content: '{}' });
    const second = store.openFile({ name: 'b.json', content: '{}' });

    useFileStore.getState().setActiveTab(second);
    useFileStore.getState().activateRelativeTab(1);
    expect(useFileStore.getState().activeTabId).toBe(first);

    useFileStore.getState().activateRelativeTab(-1);
    expect(useFileStore.getState().activeTabId).toBe(second);
  });

  it('reorders tabs', () => {
    const store = useFileStore.getState();
    store.openFile({ name: 'a.json', content: '{}' });
    store.openFile({ name: 'b.json', content: '{}' });
    store.openFile({ name: 'c.json', content: '{}' });

    useFileStore.getState().reorderTabs(0, 2);
    expect(useFileStore.getState().tabs.map((t) => t.name)).toEqual(['b.json', 'c.json', 'a.json']);
  });

  it('ignores out-of-range reorder indices', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{}' });
    useFileStore.getState().reorderTabs(0, 5);
    expect(useFileStore.getState().tabs).toHaveLength(1);
  });

  it('closes every other tab', () => {
    const store = useFileStore.getState();
    store.openFile({ name: 'a.json', content: '{}' });
    const keep = store.openFile({ name: 'b.json', content: '{}' });

    useFileStore.getState().closeOtherTabs(keep);
    expect(useFileStore.getState().tabs).toHaveLength(1);
    expect(useFileStore.getState().activeTabId).toBe(keep);
  });

  it('evicts a clean tab rather than a dirty one at the tab cap', () => {
    const store = useFileStore.getState();
    const first = store.openFile({ name: 'keep.json', content: '{"a":1}' });
    useFileStore.getState().updateContent(first, '{"a":2}');

    for (let i = 0; i < MAX_TABS; i++) {
      useFileStore.getState().openFile({ name: `f${i}.json`, content: '{}' });
    }

    const names = useFileStore.getState().tabs.map((tab) => tab.name);
    expect(useFileStore.getState().tabs).toHaveLength(MAX_TABS);
    expect(names).toContain('keep.json');
  });

  it('re-parses when the format is changed manually', () => {
    const id = useFileStore.getState().openFile({ name: 'a.txt', content: 'a: 1' });
    useFileStore.getState().setFormat(id, 'yaml');

    const tab = useFileStore.getState().tabs[0];
    expect(tab?.format).toBe('yaml');
    expect(tab?.formatConfidence).toBe(1);
    expect(tab?.parseResult?.data).toEqual({ a: 1 });
  });

  it('emits file:loaded and file:closed', () => {
    const listener = vi.fn();
    const unsubscribe = appEvents.subscribe(listener);

    const id = useFileStore.getState().openFile({ name: 'a.json', content: '{}' });
    useFileStore.getState().closeTab(id);

    const types = listener.mock.calls.map(([event]) => event.type);
    expect(types).toContain('file:loaded');
    expect(types).toContain('file:closed');
    unsubscribe();
  });
});

describe('settingsStore', () => {
  it('starts from the documented defaults', () => {
    expect(useSettingsStore.getState().theme).toBe(DEFAULT_SETTINGS.theme);
    expect(useSettingsStore.getState().fontSize).toBe(DEFAULT_SETTINGS.fontSize);
  });

  it('clamps out-of-range numeric settings', () => {
    const { updateSetting } = useSettingsStore.getState();

    updateSetting('fontSize', 999);
    expect(useSettingsStore.getState().fontSize).toBe(SETTINGS_BOUNDS.fontSize.max);

    updateSetting('fontSize', 1);
    expect(useSettingsStore.getState().fontSize).toBe(SETTINGS_BOUNDS.fontSize.min);

    updateSetting('sidebarWidth', 10_000);
    expect(useSettingsStore.getState().sidebarWidth).toBe(SETTINGS_BOUNDS.sidebarWidth.max);
  });

  it('coerces an invalid tab size to 2', () => {
    useSettingsStore.getState().updateSetting('tabSize', 7 as unknown as 2);
    expect(useSettingsStore.getState().tabSize).toBe(2);
  });

  it('toggles between dark and light', () => {
    useSettingsStore.setState({ theme: 'dark' });
    useSettingsStore.getState().toggleTheme();
    expect(useSettingsStore.getState().theme).toBe('light');

    useSettingsStore.getState().toggleTheme();
    expect(useSettingsStore.getState().theme).toBe('dark');
  });

  it('resolves system to an explicit mode on first toggle', () => {
    useSettingsStore.setState({ theme: 'system' });
    useSettingsStore.getState().toggleTheme();
    expect(['dark', 'light']).toContain(useSettingsStore.getState().theme);
    expect(useSettingsStore.getState().theme).not.toBe('system');
  });

  it('toggles the sidebar', () => {
    const before = useSettingsStore.getState().sidebarCollapsed;
    useSettingsStore.getState().toggleSidebar();
    expect(useSettingsStore.getState().sidebarCollapsed).toBe(!before);
  });

  it('resets every value', () => {
    useSettingsStore.getState().updateSettings({ fontSize: 20, wordWrap: true });
    useSettingsStore.getState().resetAll();
    expect(useSettingsStore.getState().fontSize).toBe(DEFAULT_SETTINGS.fontSize);
    expect(useSettingsStore.getState().wordWrap).toBe(DEFAULT_SETTINGS.wordWrap);
  });
});

describe('toastStore', () => {
  it('adds and dismisses a toast', () => {
    const id = useToastStore.getState().addToast({ type: 'error', message: 'Boom' });
    expect(useToastStore.getState().toasts).toHaveLength(1);

    useToastStore.getState().dismissToast(id);
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });

  it('keeps errors on screen but expires successes', () => {
    vi.useFakeTimers();

    useToastStore.getState().addToast({ type: 'error', message: 'stays' });
    useToastStore.getState().addToast({ type: 'success', message: 'goes' });

    vi.advanceTimersByTime(5000);

    const remaining = useToastStore.getState().toasts;
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.message).toBe('stays');
    vi.useRealTimers();
  });

  it('caps the stack', () => {
    for (let i = 0; i < 10; i++) {
      useToastStore.getState().addToast({ type: 'error', message: `m${i}` });
    }
    expect(useToastStore.getState().toasts.length).toBeLessThanOrEqual(4);
  });
});

describe('uiStore', () => {
  it('closes a dialog when the palette opens', () => {
    useUiStore.getState().setDialog('settings');
    useUiStore.getState().setPaletteOpen(true);

    expect(useUiStore.getState().openDialog).toBeNull();
    expect(useUiStore.getState().paletteOpen).toBe(true);
  });

  it('closes the palette when a dialog opens', () => {
    useUiStore.getState().setPaletteOpen(true);
    useUiStore.getState().setDialog('paste');

    expect(useUiStore.getState().paletteOpen).toBe(false);
  });

  it('closeOverlays clears both', () => {
    useUiStore.getState().setDialog('settings');
    useUiStore.getState().closeOverlays();
    expect(useUiStore.getState().openDialog).toBeNull();
    expect(useUiStore.getState().paletteOpen).toBe(false);
  });
});

describe('viewStore', () => {
  it('offers every view the format supports', () => {
    expect(availableViews('json')).toEqual([
      'code',
      'tree',
      'table',
      'graph',
      'diff',
      'schema',
      'query',
      'chart',
    ]);
    expect(availableViews('csv')).toEqual(['code', 'table', 'diff', 'query', 'chart']);
    expect(availableViews('markdown')).toEqual(['code', 'preview', 'diff']);
    expect(isViewAvailable('tree', 'json')).toBe(true);
    expect(isViewAvailable('tree', 'csv')).toBe(false);
  });

  it('opens each format in the representation that suits it', () => {
    expect(getDefaultViewForFormat('csv')).toBe('table');
    expect(getDefaultViewForFormat('markdown')).toBe('preview');
    expect(getDefaultViewForFormat('json')).toBe('code');
  });

  it('emits view:switched only on a real change', () => {
    const listener = vi.fn();
    const unsubscribe = appEvents.on('view:switched', listener);

    useViewStore.getState().setActiveView('tab-1', 'tree');
    expect(listener).toHaveBeenCalledTimes(1);

    // Setting the same view again is not a switch.
    useViewStore.getState().setActiveView('tab-1', 'tree');
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});

describe('store coordination', () => {
  it('resets the cursor when the active tab changes', () => {
    const teardown = initStoreCoordination();

    useFileStore.getState().openFile({ name: 'a.json', content: '{}' });
    useEditorStore.getState().setCursorPosition({ line: 42, column: 7 });

    useFileStore.getState().openFile({ name: 'b.json', content: '{}' });

    expect(useEditorStore.getState().cursorPosition).toEqual({ line: 1, column: 1 });
    teardown();
  });

  it('stops reacting after teardown', () => {
    const teardown = initStoreCoordination();
    teardown();

    useFileStore.getState().openFile({ name: 'a.json', content: '{}' });
    useEditorStore.getState().setCursorPosition({ line: 42, column: 7 });
    useFileStore.getState().openFile({ name: 'b.json', content: '{}' });

    expect(useEditorStore.getState().cursorPosition).toEqual({ line: 42, column: 7 });
  });
});

describe('editorStore', () => {
  it('toggles read-only', () => {
    const before = useEditorStore.getState().isReadonly;
    useEditorStore.getState().toggleReadonly();
    expect(useEditorStore.getState().isReadonly).toBe(!before);
  });

  it('resets transient state', () => {
    useEditorStore.getState().setCursorPosition({ line: 9, column: 9 });
    useEditorStore.getState().setSelection({ characters: 10, lines: 2 });
    useEditorStore.getState().reset();

    expect(useEditorStore.getState().cursorPosition).toEqual({ line: 1, column: 1 });
    expect(useEditorStore.getState().selection).toEqual({ characters: 0, lines: 0 });
  });
});

describe('eventBus', () => {
  it('isolates a throwing listener from the others', () => {
    const good = vi.fn();
    const unsubscribeBad = appEvents.subscribe(() => {
      throw new Error('listener failure');
    });
    const unsubscribeGood = appEvents.subscribe(good);

    expect(() => appEvents.emit({ type: 'palette:opened' })).not.toThrow();
    expect(good).toHaveBeenCalled();

    unsubscribeBad();
    unsubscribeGood();
  });

  it('unsubscribes cleanly', () => {
    const listener = vi.fn();
    const unsubscribe = appEvents.subscribe(listener);
    unsubscribe();

    appEvents.emit({ type: 'palette:opened' });
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('uiStore loading state', () => {
  it('tracks a labelled load and clears it on completion', () => {
    useUiStore.getState().setLoading(true, 'big.json');
    expect(useUiStore.getState().isLoading).toBe(true);
    expect(useUiStore.getState().loadingLabel).toBe('big.json');

    useUiStore.getState().setProgress(42);
    expect(useUiStore.getState().loadProgress).toBe(42);

    useUiStore.getState().setLoading(false);
    expect(useUiStore.getState().isLoading).toBe(false);
    expect(useUiStore.getState().loadingLabel).toBeNull();
    expect(useUiStore.getState().loadProgress).toBe(0);
  });

  it('togglePalette flips the flag', () => {
    expect(useUiStore.getState().paletteOpen).toBe(false);
    useUiStore.getState().togglePalette();
    expect(useUiStore.getState().paletteOpen).toBe(true);
    useUiStore.getState().togglePalette();
    expect(useUiStore.getState().paletteOpen).toBe(false);
  });

  it('emits palette:opened only when it actually opens', () => {
    const listener = vi.fn();
    const unsubscribe = appEvents.on('palette:opened', listener);

    useUiStore.getState().setPaletteOpen(true);
    useUiStore.getState().setPaletteOpen(true);
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
  });
});

describe('editorStore editor bridge', () => {
  it('pushes the read-only flag to the live editor', () => {
    const updateOptions = vi.fn();
    useEditorStore.setState({
      editorRef: { updateOptions } as never,
    });

    useEditorStore.getState().setReadonly(false);
    expect(updateOptions).toHaveBeenCalledWith({ readOnly: false });

    useEditorStore.getState().toggleReadonly();
    expect(updateOptions).toHaveBeenLastCalledWith({ readOnly: true });
  });

  it('tracks the mounted instance and readiness', () => {
    const instance = { updateOptions: vi.fn() } as never;
    useEditorStore.getState().setEditorRef(instance);
    expect(useEditorStore.getState().editorRef).toBe(instance);

    useEditorStore.getState().setMonacoReady(true);
    useEditorStore.getState().setStatus('ready');
    expect(useEditorStore.getState().monacoReady).toBe(true);
    expect(useEditorStore.getState().status).toBe('ready');

    useEditorStore.getState().setEditorRef(null);
    expect(useEditorStore.getState().editorRef).toBeNull();
  });
});

describe('store coordination — editor options', () => {
  it('pushes changed editor settings to the live Monaco instance', () => {
    const updateOptions = vi.fn();
    useEditorStore.setState({ editorRef: { updateOptions } as never });

    const teardown = initStoreCoordination();
    useSettingsStore.getState().updateSetting('fontSize', 18);

    expect(updateOptions).toHaveBeenCalledWith(
      expect.objectContaining({ fontSize: 18, lineHeight: expect.any(Number) }),
    );

    teardown();
  });

  it('does not touch the editor when an unrelated setting changes', () => {
    const updateOptions = vi.fn();
    useEditorStore.setState({ editorRef: { updateOptions } as never });

    const teardown = initStoreCoordination();
    useSettingsStore.getState().updateSetting('sidebarWidth', 320);

    expect(updateOptions).not.toHaveBeenCalled();
    teardown();
  });

  it('maps word wrap and line numbers onto Monaco option values', () => {
    const updateOptions = vi.fn();
    useEditorStore.setState({ editorRef: { updateOptions } as never });

    const teardown = initStoreCoordination();
    useSettingsStore.getState().updateSettings({ wordWrap: true, lineNumbers: false });

    expect(updateOptions).toHaveBeenCalledWith(
      expect.objectContaining({ wordWrap: 'on', lineNumbers: 'off' }),
    );
    teardown();
  });

  it('survives settings changes with no editor mounted', () => {
    useEditorStore.setState({ editorRef: null });
    const teardown = initStoreCoordination();

    expect(() => useSettingsStore.getState().updateSetting('fontSize', 20)).not.toThrow();
    teardown();
  });
});
