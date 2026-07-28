import { useEffect, useMemo, useRef } from 'react';
import { searchAcrossViews } from '@/lib/search/searchEngine';
import { useActiveTab } from '@/stores/fileStore';
import { useSearchStore } from '@/stores/searchStore';
import { availableViews, useViewStore } from '@/stores/viewStore';

/** Debounce before searching, so typing does not re-scan on every keystroke. */
const SEARCH_DEBOUNCE_MS = 180;

/**
 * Keeps the search results in step with the query, the document and the
 * cross-view toggle.
 *
 * Runs once, mounted by the shell. Views read the results from the store
 * rather than searching themselves, which is what keeps a single match list
 * shared across the code, tree, table and preview.
 */
export function useCrossViewSearch(): void {
  const tab = useActiveTab();

  const isOpen = useSearchStore((state) => state.isOpen);
  const crossView = useSearchStore((state) => state.crossView);
  const query = useSearchStore((state) => state.query);
  const matchCase = useSearchStore((state) => state.matchCase);
  const regex = useSearchStore((state) => state.regex);
  const setResults = useSearchStore((state) => state.setResults);
  const setSearching = useSearchStore((state) => state.setSearching);

  const activeView = useViewStore((state) =>
    tab ? state.getActiveView(tab.id, tab.format) : 'code',
  );
  const secondaryView = useViewStore((state) =>
    tab ? (state.secondaryView[tab.id] ?? null) : null,
  );

  const views = useMemo(() => {
    if (!tab) return [];
    if (crossView) return availableViews(tab.format);
    // Scoped search still covers whatever is actually on screen.
    return secondaryView ? [activeView, secondaryView] : [activeView];
  }, [tab, crossView, activeView, secondaryView]);

  const viewsKey = views.join(',');
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (timerRef.current !== undefined) clearTimeout(timerRef.current);

    if (!isOpen || !tab || query.trim().length === 0) {
      setResults([], null);
      return;
    }

    setSearching(true);

    timerRef.current = setTimeout(() => {
      try {
        const results = searchAcrossViews({
          tab,
          options: { query, matchCase, regex },
          views: viewsKey.split(',') as ReturnType<typeof availableViews>,
        });
        setResults(results, null);
      } catch (error) {
        // An invalid regex is a normal state while one is being typed.
        setResults([], error instanceof Error ? error.message : 'Search failed');
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      if (timerRef.current !== undefined) clearTimeout(timerRef.current);
    };
  }, [isOpen, tab, query, matchCase, regex, viewsKey, setResults, setSearching]);
}
