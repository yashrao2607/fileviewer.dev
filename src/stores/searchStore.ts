import { create } from 'zustand';
import type { CrossViewSearchResult } from '@/lib/search/searchEngine';
import type { SearchableView } from '@/types/view';

interface SearchStore {
  /** Whether the search bar is showing. */
  isOpen: boolean;
  /** Whether results span every view, or only the active one. */
  crossView: boolean;
  query: string;
  matchCase: boolean;
  regex: boolean;
  results: CrossViewSearchResult[];
  activeIndex: number;
  /** True while a search is in flight (large documents are debounced). */
  isSearching: boolean;
  /** Set when a regex fails to compile, so the bar can say why. */
  error: string | null;

  open: (crossView: boolean) => void;
  close: () => void;
  setQuery: (query: string) => void;
  setMatchCase: (value: boolean) => void;
  setRegex: (value: boolean) => void;
  setResults: (results: CrossViewSearchResult[], error?: string | null) => void;
  setSearching: (value: boolean) => void;
  setActiveIndex: (index: number) => void;
  step: (delta: number) => void;
  reset: () => void;

  /**
   * The currently highlighted result, if any.
   *
   * Safe inside a selector: it returns an element of `results`, so the
   * reference is stable between renders.
   */
  activeResult: () => CrossViewSearchResult | null;

  /*
   * The helpers below build a new collection on every call. Zustand compares
   * selector output with Object.is, so calling one inside `useStore(...)` makes
   * every store read look like a change and the component re-renders forever.
   * Select `results` and derive with `useMemo` instead — `selectMatchedTreePaths`
   * and `selectMatchedTableCells` exist for exactly that.
   */
  /** Tree node paths that matched — used to tint rows. */
  treeMatchPaths: () => Set<string>;
  /** `${rowIndex}:${columnId}` keys that matched, for the table. */
  tableMatchKeys: () => Set<string>;
  /** Results grouped by view, for the panel's filter chips. */
  grouped: () => Record<SearchableView, CrossViewSearchResult[]>;
}

const EMPTY_GROUPS = (): Record<SearchableView, CrossViewSearchResult[]> => ({
  code: [],
  tree: [],
  table: [],
  preview: [],
});

export const useSearchStore = create<SearchStore>()((set, get) => ({
  isOpen: false,
  crossView: false,
  query: '',
  matchCase: false,
  regex: false,
  results: [],
  activeIndex: 0,
  isSearching: false,
  error: null,

  open: (crossView) => set({ isOpen: true, crossView }),

  close: () =>
    set({ isOpen: false, query: '', results: [], activeIndex: 0, error: null, isSearching: false }),

  setQuery: (query) => set({ query, activeIndex: 0 }),
  setMatchCase: (matchCase) => set({ matchCase, activeIndex: 0 }),
  setRegex: (regex) => set({ regex, activeIndex: 0 }),

  setResults: (results, error = null) =>
    set((state) => ({
      results,
      error,
      isSearching: false,
      // Keep the selection in range rather than pointing past the new list.
      activeIndex: Math.min(state.activeIndex, Math.max(0, results.length - 1)),
    })),

  setSearching: (isSearching) => set({ isSearching }),

  setActiveIndex: (index) => {
    const { results } = get();
    if (results.length === 0) return;
    set({ activeIndex: Math.min(Math.max(0, index), results.length - 1) });
  },

  step: (delta) => {
    const { results, activeIndex } = get();
    if (results.length === 0) return;
    // Wrap: stepping past the last match returns to the first.
    const next = (((activeIndex + delta) % results.length) + results.length) % results.length;
    set({ activeIndex: next });
  },

  reset: () => set({ query: '', results: [], activeIndex: 0, error: null }),

  activeResult: () => {
    const { results, activeIndex } = get();
    return results[activeIndex] ?? null;
  },

  treeMatchPaths: () => {
    const paths = new Set<string>();
    for (const result of get().results) {
      if (result.view === 'tree') paths.add(result.path);
    }
    return paths;
  },

  tableMatchKeys: () => {
    const keys = new Set<string>();
    for (const result of get().results) {
      if (result.view === 'table' && result.rowIndex !== undefined && result.columnId) {
        keys.add(`${result.rowIndex}:${result.columnId}`);
      }
    }
    return keys;
  },

  grouped: () => {
    const groups = EMPTY_GROUPS();
    for (const result of get().results) {
      groups[result.view]?.push(result);
    }
    return groups;
  },
}));

export const getSearchStore = (): SearchStore => useSearchStore.getState();

/**
 * Derivations for components.
 *
 * Pure functions of the results array, so a component can select `results`
 * (a stable reference) and memoise the collection itself.
 */
export function selectMatchedTreePaths(results: readonly CrossViewSearchResult[]): Set<string> {
  const paths = new Set<string>();
  for (const result of results) {
    if (result.view === 'tree') paths.add(result.path);
  }
  return paths;
}

export function selectMatchedTableCells(results: readonly CrossViewSearchResult[]): Set<string> {
  const keys = new Set<string>();
  for (const result of results) {
    if (result.view === 'table' && result.rowIndex !== undefined && result.columnId) {
      keys.add(`${result.rowIndex}:${result.columnId}`);
    }
  }
  return keys;
}
