import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { getAnalysisContext } from '@/lib/analysis/analysisContext';
import {
  analyzeAsync,
  pendingParseResult,
  shouldAnalyzeInWorker,
} from '@/lib/analysis/analyzeAsync';
import { analyzeDocument } from '@/lib/analysis/analyzeDocument';
import { MAX_TABS } from '@/lib/constants';
import { appEvents } from '@/lib/events/eventBus';
import { detectFormat } from '@/lib/formats/detectFormat';
import { createId } from '@/lib/utils';
import type { DetectedEncoding, FileFormat, FileTab, ParseResult } from '@/types/file';

export interface OpenFileInput {
  name: string;
  content: string;
  format?: FileFormat;
  formatConfidence?: number;
  path?: string;
  encoding?: DetectedEncoding;
  size?: number;
  /** Skip focusing the new tab (used when opening a batch). */
  background?: boolean;
}

interface FileStore {
  tabs: FileTab[];
  activeTabId: string | null;

  openFile: (input: OpenFileInput) => string;
  /**
   * Put back a previously saved session.
   *
   * Separate from `openFile` because these documents are not being opened —
   * they were already open, and re-running detection, id assignment and the
   * open event for each would produce new ids, a burst of events, and a
   * "file opened" toast for something the user never touched.
   */
  restoreTabs: (tabs: FileTab[], activeTabId: string | null) => void;
  closeTab: (id: string) => void;
  closeAllTabs: () => void;
  closeOtherTabs: (id: string) => void;
  setActiveTab: (id: string) => void;
  activateRelativeTab: (offset: number) => void;
  updateContent: (id: string, content: string) => void;
  setFormat: (id: string, format: FileFormat) => void;
  revertTab: (id: string) => void;
  markClean: (id: string) => void;
  reorderTabs: (fromIndex: number, toIndex: number) => void;
  /** Re-run analysis on every open tab, e.g. after the JSON Schema changes. */
  reanalyzeAll: () => void;
}

/**
 * Parse and validate a document.
 * Wraps `analyzeDocument` so every mutation in this store analyses identically,
 * with the same ambient context.
 */
function analyze(format: FileFormat, content: string): ParseResult {
  return analyzeDocument(format, content, getAnalysisContext());
}

/**
 * Analyse in the background, patching the tab when the result lands.
 *
 * The store's mutations stay synchronous — every caller and every selector
 * depends on that — so a large document gets a placeholder result immediately
 * and the real one a moment later. The generation guard drops a result whose
 * content has already been superseded by a newer keystroke.
 */
function analyzeInBackground(
  set: (updater: (state: FileStore) => Partial<FileStore>) => void,
  get: () => FileStore,
  tabId: string,
  format: FileFormat,
  content: string,
): void {
  void analyzeAsync(format, content).then((parseResult) => {
    const tab = get().tabs.find((entry) => entry.id === tabId);
    // The tab closed, or its content moved on while this was in flight.
    if (!tab || tab.content !== content || tab.format !== format) return;

    set((state) => ({
      tabs: state.tabs.map((entry) => (entry.id === tabId ? { ...entry, parseResult } : entry)),
    }));
  });
}

/** Byte length of a string, which is what the status bar should report. */
function byteLength(content: string): number {
  if (typeof TextEncoder === 'undefined') return content.length;
  return new TextEncoder().encode(content).length;
}

/**
 * Choose the tab to focus after `closedIndex` is removed: the tab that slides
 * into its place, or the new last tab. Mirrors editor conventions.
 */
function nextActiveId(remaining: FileTab[], closedIndex: number): string | null {
  if (remaining.length === 0) return null;
  const index = Math.min(closedIndex, remaining.length - 1);
  return remaining[index]?.id ?? null;
}

export const useFileStore = create<FileStore>()(
  subscribeWithSelector((set, get) => ({
    tabs: [],
    activeTabId: null,

    restoreTabs: (tabs, activeTabId) => {
      // Only into an empty workspace. A restore that landed on top of a file
      // the user had already opened in this session would be a surprise, and
      // the ids could collide.
      if (get().tabs.length > 0) return;
      set({ tabs: tabs.slice(0, MAX_TABS), activeTabId });
    },

    openFile: (input) => {
      const detection =
        input.format !== undefined
          ? { format: input.format, confidence: input.formatConfidence ?? 1 }
          : detectFormat(input.name, input.content);

      // Large documents are analysed off-thread; the tab appears immediately
      // with a placeholder rather than after a multi-second freeze.
      const deferAnalysis = shouldAnalyzeInWorker(input.content);
      const parseResult: ParseResult = deferAnalysis
        ? pendingParseResult(detection.format, input.content)
        : analyze(detection.format, input.content);
      const now = Date.now();

      const tab: FileTab = {
        id: createId(),
        name: input.name,
        ...(input.path !== undefined ? { path: input.path } : {}),
        format: detection.format,
        content: input.content,
        originalContent: input.content,
        isDirty: false,
        size: input.size ?? byteLength(input.content),
        ...(input.encoding !== undefined ? { encoding: input.encoding } : {}),
        formatConfidence: detection.confidence,
        parseResult,
        createdAt: now,
        updatedAt: now,
      };

      set((state) => {
        let tabs = [...state.tabs, tab];

        // Evict the oldest clean tab first so unsaved work is never discarded.
        if (tabs.length > MAX_TABS) {
          const evictable = tabs.find((t) => !t.isDirty && t.id !== tab.id) ?? tabs[0];
          if (evictable) tabs = tabs.filter((t) => t.id !== evictable.id);
        }

        return {
          tabs,
          activeTabId: input.background && state.activeTabId ? state.activeTabId : tab.id,
        };
      });

      if (deferAnalysis) analyzeInBackground(set, get, tab.id, tab.format, tab.content);

      appEvents.emit({
        type: 'file:loaded',
        tabId: tab.id,
        format: tab.format,
        size: tab.size,
        parseTime: parseResult.metadata.parseTime,
      });

      return tab.id;
    },

    closeTab: (id) => {
      const { tabs, activeTabId } = get();
      const index = tabs.findIndex((tab) => tab.id === id);
      if (index === -1) return;

      const remaining = tabs.filter((tab) => tab.id !== id);

      set({
        tabs: remaining,
        activeTabId: activeTabId === id ? nextActiveId(remaining, index) : activeTabId,
      });

      appEvents.emit({ type: 'file:closed', tabId: id });
    },

    closeAllTabs: () => {
      const ids = get().tabs.map((tab) => tab.id);
      set({ tabs: [], activeTabId: null });
      for (const id of ids) appEvents.emit({ type: 'file:closed', tabId: id });
    },

    closeOtherTabs: (id) => {
      const { tabs } = get();
      const keep = tabs.find((tab) => tab.id === id);
      if (!keep) return;

      for (const tab of tabs) {
        if (tab.id !== id) appEvents.emit({ type: 'file:closed', tabId: tab.id });
      }
      set({ tabs: [keep], activeTabId: id });
    },

    setActiveTab: (id) => {
      if (!get().tabs.some((tab) => tab.id === id)) return;
      set({ activeTabId: id });
    },

    activateRelativeTab: (offset) => {
      const { tabs, activeTabId } = get();
      if (tabs.length === 0) return;

      const current = tabs.findIndex((tab) => tab.id === activeTabId);
      const base = current === -1 ? 0 : current;
      // Wrap in both directions.
      const next = (((base + offset) % tabs.length) + tabs.length) % tabs.length;
      const target = tabs[next];
      if (target) set({ activeTabId: target.id });
    },

    updateContent: (id, content) => {
      const deferAnalysis = shouldAnalyzeInWorker(content);

      set((state) => ({
        tabs: state.tabs.map((tab) => {
          if (tab.id !== id) return tab;
          return {
            ...tab,
            content,
            isDirty: content !== tab.originalContent,
            size: byteLength(content),
            // Keep the previous result on screen while the new one computes:
            // clearing it would flash "no data" between keystrokes.
            parseResult: deferAnalysis ? tab.parseResult : analyze(tab.format, content),
            updatedAt: Date.now(),
          };
        }),
      }));

      if (deferAnalysis) {
        const tab = get().tabs.find((entry) => entry.id === id);
        if (tab) analyzeInBackground(set, get, id, tab.format, content);
      }
    },

    setFormat: (id, format) => {
      set((state) => ({
        tabs: state.tabs.map((tab) =>
          tab.id === id
            ? {
                ...tab,
                format,
                formatConfidence: 1,
                parseResult: analyze(format, tab.content),
                updatedAt: Date.now(),
              }
            : tab,
        ),
      }));
    },

    revertTab: (id) => {
      set((state) => ({
        tabs: state.tabs.map((tab) =>
          tab.id === id
            ? {
                ...tab,
                content: tab.originalContent,
                isDirty: false,
                size: byteLength(tab.originalContent),
                parseResult: analyze(tab.format, tab.originalContent),
                updatedAt: Date.now(),
              }
            : tab,
        ),
      }));
    },

    markClean: (id) => {
      set((state) => ({
        tabs: state.tabs.map((tab) =>
          tab.id === id ? { ...tab, originalContent: tab.content, isDirty: false } : tab,
        ),
      }));
    },

    reanalyzeAll: () => {
      set((state) => ({
        tabs: state.tabs.map((tab) => ({
          ...tab,
          parseResult: analyze(tab.format, tab.content),
        })),
      }));
    },

    reorderTabs: (fromIndex, toIndex) => {
      set((state) => {
        if (
          fromIndex === toIndex ||
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= state.tabs.length ||
          toIndex >= state.tabs.length
        ) {
          return state;
        }

        const tabs = [...state.tabs];
        const [moved] = tabs.splice(fromIndex, 1);
        if (moved) tabs.splice(toIndex, 0, moved);
        return { tabs };
      });
    },
  })),
);

/** The focused tab, or null. Derived rather than stored to avoid desync. */
export function selectActiveTab(state: {
  tabs: FileTab[];
  activeTabId: string | null;
}): FileTab | null {
  if (!state.activeTabId) return null;
  return state.tabs.find((tab) => tab.id === state.activeTabId) ?? null;
}

/** Hook form of {@link selectActiveTab}. */
export function useActiveTab(): FileTab | null {
  return useFileStore(selectActiveTab);
}

export const getFileStore = (): FileStore => useFileStore.getState();
