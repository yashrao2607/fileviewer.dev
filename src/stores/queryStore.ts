import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { EMPTY_QUERY, type Query } from '@/lib/query/queryEngine';
import { durableStorage } from '@/lib/storage/durableStorage';
import { createId } from '@/lib/utils';

export interface SavedQuery {
  id: string;
  name: string;
  query: Query;
  pinned: boolean;
  createdAt: number;
  lastRun: number | null;
  runCount: number;
}

export interface QueryHistoryEntry {
  id: string;
  expression: string;
  matchCount: number;
  executionMs: number;
  timestamp: number;
}

const MAX_HISTORY = 50;

interface QueryStore {
  /** The query the builder is currently editing. */
  draft: Query;
  /** Expression in the standalone JSONPath explorer. */
  explorerExpression: string;
  saved: SavedQuery[];
  history: QueryHistoryEntry[];

  setDraft: (patch: Partial<Query>) => void;
  replaceDraft: (query: Query) => void;
  resetDraft: () => void;
  setExplorerExpression: (expression: string) => void;

  saveQuery: (name: string) => string;
  loadQuery: (id: string) => void;
  deleteQuery: (id: string) => void;
  togglePin: (id: string) => void;

  recordRun: (entry: Omit<QueryHistoryEntry, 'id' | 'timestamp'>) => void;
  clearHistory: () => void;
}

/**
 * Saved queries and query history.
 *
 * A query is an expression the user wrote, not a fact about their data, so
 * persisting it leaks nothing about the files they opened — unlike conversion
 * history, which names them.
 */
export const useQueryStore = create<QueryStore>()(
  persist(
    (set, get) => ({
      draft: EMPTY_QUERY,
      explorerExpression: '$',
      saved: [],
      history: [],

      setDraft: (patch) => set((state) => ({ draft: { ...state.draft, ...patch } })),
      replaceDraft: (query) => set({ draft: query }),
      resetDraft: () => set({ draft: EMPTY_QUERY }),

      setExplorerExpression: (expression) => set({ explorerExpression: expression }),

      saveQuery: (name) => {
        const entry: SavedQuery = {
          id: createId(),
          name,
          query: get().draft,
          pinned: false,
          createdAt: Date.now(),
          lastRun: null,
          runCount: 0,
        };
        set((state) => ({ saved: [entry, ...state.saved] }));
        return entry.id;
      },

      loadQuery: (id) => {
        const entry = get().saved.find((query) => query.id === id);
        if (!entry) return;

        set((state) => ({
          draft: entry.query,
          saved: state.saved.map((query) =>
            query.id === id
              ? { ...query, lastRun: Date.now(), runCount: query.runCount + 1 }
              : query,
          ),
        }));
      },

      deleteQuery: (id) =>
        set((state) => ({ saved: state.saved.filter((query) => query.id !== id) })),

      togglePin: (id) =>
        set((state) => ({
          saved: state.saved.map((query) =>
            query.id === id ? { ...query, pinned: !query.pinned } : query,
          ),
        })),

      recordRun: (entry) =>
        set((state) => {
          // Re-running the same expression updates the entry rather than
          // filling the list with duplicates of whatever the user is iterating on.
          const rest = state.history.filter((item) => item.expression !== entry.expression);
          return {
            history: [{ ...entry, id: createId(), timestamp: Date.now() }, ...rest].slice(
              0,
              MAX_HISTORY,
            ),
          };
        }),

      clearHistory: () => set({ history: [] }),
    }),
    {
      name: 'fileview-queries',
      // IndexedDB rather than the localStorage default: Safari deletes
      // localStorage after seven days without a visit, which is what was
      // losing returning users their work. Reads migrate the old value.
      storage: createJSONStorage(() => durableStorage),
      version: 1,
      partialize: (state) => ({ saved: state.saved, history: state.history }),
    },
  ),
);

export const getQueryStore = (): QueryStore => useQueryStore.getState();

/** Pinned queries first, then most recently run. */
export function sortedQueries(saved: readonly SavedQuery[]): SavedQuery[] {
  return [...saved].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return (b.lastRun ?? b.createdAt) - (a.lastRun ?? a.createdAt);
  });
}
