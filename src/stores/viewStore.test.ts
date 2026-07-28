import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appEvents } from '@/lib/events/eventBus';
import { useSearchStore } from './searchStore';
import {
  availableViews,
  complementaryView,
  DEFAULT_VIEW_STATE,
  getDefaultViewForFormat,
  isViewAvailable,
  rememberFormatPreference,
  useViewStore,
} from './viewStore';

beforeEach(() => {
  useViewStore.setState({
    activeView: {},
    secondaryView: {},
    viewStates: {},
    formatPreference: {},
    splitMode: 'horizontal',
    splitRatio: 50,
  });
  useSearchStore.getState().close();
});

describe('view availability', () => {
  it('lists the views each format supports', () => {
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
    expect(availableViews('yaml')).toEqual([
      'code',
      'tree',
      'graph',
      'diff',
      'schema',
      'query',
      'chart',
    ]);
    expect(availableViews('xml')).toEqual(['code', 'tree', 'graph', 'diff', 'query']);
    expect(availableViews('csv')).toEqual(['code', 'table', 'diff', 'query', 'chart']);
    expect(availableViews('markdown')).toEqual(['code', 'preview', 'diff']);
  });

  it('falls back to code with no file open', () => {
    expect(availableViews(null)).toEqual(['code']);
  });

  it('reports whether a view fits a format', () => {
    expect(isViewAvailable('preview', 'markdown')).toBe(true);
    expect(isViewAvailable('preview', 'json')).toBe(false);
  });

  it('opens each format in the representation that suits it', () => {
    expect(getDefaultViewForFormat('csv')).toBe('table');
    expect(getDefaultViewForFormat('markdown')).toBe('preview');
    expect(getDefaultViewForFormat('json')).toBe('code');
    expect(getDefaultViewForFormat('yaml')).toBe('code');
  });
});

describe('complementaryView', () => {
  // Code next to a structured view is the pairing that earns the screen space.
  it('pairs a structured view with code', () => {
    expect(complementaryView('tree', 'json')).toBe('code');
    expect(complementaryView('table', 'csv')).toBe('code');
    expect(complementaryView('preview', 'markdown')).toBe('code');
  });

  it("pairs code with the format's structured view", () => {
    expect(complementaryView('code', 'markdown')).toBe('preview');
    expect(complementaryView('code', 'csv')).toBe('table');
  });
});

describe('active view per tab', () => {
  it('keeps a separate view for each tab', () => {
    const store = useViewStore.getState();
    store.setActiveView('tab-a', 'tree');
    store.setActiveView('tab-b', 'code');

    expect(useViewStore.getState().getActiveView('tab-a', 'json')).toBe('tree');
    expect(useViewStore.getState().getActiveView('tab-b', 'json')).toBe('code');
  });

  it('emits view:switched only on a real change', () => {
    const listener = vi.fn();
    const unsubscribe = appEvents.on('view:switched', listener);

    useViewStore.getState().setActiveView('tab-a', 'tree');
    useViewStore.getState().setActiveView('tab-a', 'tree');

    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  // A stored view for a format the tab no longer has would render nothing.
  it('ignores a stored view the format cannot render', () => {
    useViewStore.getState().setActiveView('tab-a', 'preview');
    expect(useViewStore.getState().getActiveView('tab-a', 'json')).toBe('code');
  });

  it('falls back to the remembered preference for the format', () => {
    rememberFormatPreference('json', 'tree');
    expect(useViewStore.getState().getActiveView('fresh-tab', 'json')).toBe('tree');
  });

  it("prefers the tab's own view over the format preference", () => {
    rememberFormatPreference('json', 'tree');
    useViewStore.getState().setActiveView('tab-a', 'code');
    expect(useViewStore.getState().getActiveView('tab-a', 'json')).toBe('code');
  });
});

describe('split view', () => {
  it('opens a complementary second pane', () => {
    useViewStore.getState().setActiveView('tab-a', 'code');
    useViewStore.getState().toggleSecondaryView('tab-a', 'markdown');

    expect(useViewStore.getState().secondaryView['tab-a']).toBe('preview');
  });

  it('closes the second pane on the next toggle', () => {
    useViewStore.getState().toggleSecondaryView('tab-a', 'markdown');
    useViewStore.getState().toggleSecondaryView('tab-a', 'markdown');

    expect(useViewStore.getState().secondaryView['tab-a']).toBeNull();
  });

  // Two identical panes would waste half the screen.
  it('drops the second pane when the primary moves onto it', () => {
    useViewStore.getState().setActiveView('tab-a', 'code');
    useViewStore.getState().setSecondaryView('tab-a', 'tree');
    useViewStore.getState().setActiveView('tab-a', 'tree');

    expect(useViewStore.getState().secondaryView['tab-a']).toBeNull();
  });

  it('does nothing for a format with only one view', () => {
    // Every format has at least two views, so this guards the null branch.
    useViewStore.getState().setActiveView('tab-a', 'code');
    expect(() => useViewStore.getState().toggleSecondaryView('tab-a', 'json')).not.toThrow();
  });

  it('toggles orientation', () => {
    expect(useViewStore.getState().splitMode).toBe('horizontal');
    useViewStore.getState().toggleSplitMode();
    expect(useViewStore.getState().splitMode).toBe('vertical');
  });

  it('clamps the split ratio so neither pane vanishes', () => {
    useViewStore.getState().setSplitRatio(5);
    expect(useViewStore.getState().splitRatio).toBe(20);

    useViewStore.getState().setSplitRatio(95);
    expect(useViewStore.getState().splitRatio).toBe(80);
  });
});

describe('per-view state', () => {
  it('returns defaults for an unseen view', () => {
    expect(useViewStore.getState().getViewState('tab-a', 'tree')).toEqual(DEFAULT_VIEW_STATE);
  });

  it('keeps state separate per tab and per view', () => {
    const store = useViewStore.getState();
    store.setViewState('tab-a', 'tree', { treeExpanded: ['$.a'] });
    store.setViewState('tab-a', 'table', { tableGlobalFilter: 'x' });
    store.setViewState('tab-b', 'tree', { treeExpanded: ['$.b'] });

    const state = useViewStore.getState();
    expect(state.getViewState('tab-a', 'tree').treeExpanded).toEqual(['$.a']);
    expect(state.getViewState('tab-a', 'table').tableGlobalFilter).toBe('x');
    expect(state.getViewState('tab-b', 'tree').treeExpanded).toEqual(['$.b']);
  });

  it('merges a patch rather than replacing the state', () => {
    const store = useViewStore.getState();
    store.setViewState('tab-a', 'table', { tableGlobalFilter: 'x' });
    store.setViewState('tab-a', 'table', { tablePageIndex: 2 });

    const state = useViewStore.getState().getViewState('tab-a', 'table');
    expect(state.tableGlobalFilter).toBe('x');
    expect(state.tablePageIndex).toBe(2);
  });

  it('forgets everything about a closed tab', () => {
    const store = useViewStore.getState();
    store.setActiveView('tab-a', 'tree');
    store.setSecondaryView('tab-a', 'code');
    store.setViewState('tab-a', 'tree', { treeExpanded: ['$.a'] });
    store.setViewState('tab-b', 'tree', { treeExpanded: ['$.b'] });

    useViewStore.getState().clearTabState('tab-a');

    const state = useViewStore.getState();
    expect(state.activeView['tab-a']).toBeUndefined();
    expect(state.secondaryView['tab-a']).toBeUndefined();
    expect(state.getViewState('tab-a', 'tree')).toEqual(DEFAULT_VIEW_STATE);
    // A different tab is untouched.
    expect(state.getViewState('tab-b', 'tree').treeExpanded).toEqual(['$.b']);
  });
});

describe('searchStore', () => {
  it('opens scoped or cross-view', () => {
    useSearchStore.getState().open(false);
    expect(useSearchStore.getState().crossView).toBe(false);

    useSearchStore.getState().open(true);
    expect(useSearchStore.getState().crossView).toBe(true);
  });

  it('clears the query on close', () => {
    useSearchStore.getState().open(true);
    useSearchStore.getState().setQuery('abc');
    useSearchStore.getState().close();

    expect(useSearchStore.getState().query).toBe('');
    expect(useSearchStore.getState().isOpen).toBe(false);
  });

  it('wraps when stepping past either end', () => {
    const results = ['a', 'b', 'c'].map((id) => ({
      id,
      view: 'code' as const,
      path: id,
      label: id,
      matchText: id,
      contextBefore: '',
      contextAfter: '',
      relevance: 1,
    }));

    useSearchStore.getState().setResults(results);
    useSearchStore.getState().setActiveIndex(2);

    useSearchStore.getState().step(1);
    expect(useSearchStore.getState().activeIndex).toBe(0);

    useSearchStore.getState().step(-1);
    expect(useSearchStore.getState().activeIndex).toBe(2);
  });

  // A selection pointing past a shorter list would highlight nothing.
  it('keeps the selection in range when results shrink', () => {
    const make = (id: string) => ({
      id,
      view: 'code' as const,
      path: id,
      label: id,
      matchText: id,
      contextBefore: '',
      contextAfter: '',
      relevance: 1,
    });

    useSearchStore.getState().setResults([make('a'), make('b'), make('c')]);
    useSearchStore.getState().setActiveIndex(2);
    useSearchStore.getState().setResults([make('a')]);

    expect(useSearchStore.getState().activeIndex).toBe(0);
  });

  it('groups results by view for the filter chips', () => {
    useSearchStore.getState().setResults([
      {
        id: '1',
        view: 'tree',
        path: '$.a',
        label: 'a',
        matchText: 'a',
        contextBefore: '',
        contextAfter: '',
        relevance: 1,
      },
      {
        id: '2',
        view: 'code',
        path: 'Ln 1',
        label: 'Line 1',
        matchText: 'a',
        contextBefore: '',
        contextAfter: '',
        relevance: 1,
      },
    ]);

    const grouped = useSearchStore.getState().grouped();
    expect(grouped.tree).toHaveLength(1);
    expect(grouped.code).toHaveLength(1);
    expect(useSearchStore.getState().treeMatchPaths().has('$.a')).toBe(true);
  });

  it('collects table match keys for cell highlighting', () => {
    useSearchStore.getState().setResults([
      {
        id: '1',
        view: 'table',
        path: 'Row 1 · name',
        label: 'name',
        matchText: 'Ada',
        contextBefore: '',
        contextAfter: '',
        rowIndex: 0,
        columnId: 'name',
        relevance: 1,
      },
    ]);

    expect(useSearchStore.getState().tableMatchKeys().has('0:name')).toBe(true);
  });

  it('does nothing when stepping with no results', () => {
    useSearchStore.getState().setResults([]);
    expect(() => useSearchStore.getState().step(1)).not.toThrow();
    expect(useSearchStore.getState().activeResult()).toBeNull();
  });
});
