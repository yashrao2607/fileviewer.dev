import { setAnalysisContext } from '@/lib/analysis/analysisContext';
import { reconcileModels } from '@/lib/editor/modelManager';
import { requestPersistence } from '@/lib/storage/durableStorage';
import { saveSession } from '@/lib/storage/session';
import { noteLocalChange } from '@/lib/sync/syncService';
import { onSchemaEngineReady } from '@/lib/validators/json';
import { useEditorStore } from './editorStore';
import { useFileStore } from './fileStore';
import { useSettingsStore } from './settingsStore';
import { useViewStore } from './viewStore';

/**
 * Cross-store coordination.
 *
 * Stores never import each other; they react through subscriptions registered
 * here. That keeps the dependency graph acyclic and makes every cross-cutting
 * rule visible in one file.
 *
 * Returns a teardown function so tests (and HMR) can unregister cleanly.
 */
export function initStoreCoordination(): () => void {
  const unsubscribers: Array<() => void> = [];

  // Switching tabs resets the cursor readout — a stale Ln/Col is misleading.
  unsubscribers.push(
    useFileStore.subscribe(
      (state) => state.activeTabId,
      () => {
        useEditorStore.getState().setCursorPosition({ line: 1, column: 1 });
        useEditorStore.getState().setSelection({ characters: 0, lines: 0 });
      },
    ),
  );

  // Closing a tab must not leave its view state behind: ids are unique, so a
  // stale entry is never reused, it just accumulates.
  unsubscribers.push(
    useFileStore.subscribe(
      (state) => state.tabs,
      (tabs, previous) => {
        const live = new Set(tabs.map((tab) => tab.id));
        for (const tab of previous) {
          if (!live.has(tab.id)) useViewStore.getState().clearTabState(tab.id);
        }
      },
    ),
  );

  // Editor-affecting settings are pushed straight to the live Monaco instance;
  // remounting it on every preference change would lose scroll and selection.
  unsubscribers.push(
    useSettingsStore.subscribe(
      (state) => ({
        fontSize: state.fontSize,
        lineHeight: state.lineHeight,
        wordWrap: state.wordWrap,
        tabSize: state.tabSize,
        minimap: state.minimap,
        lineNumbers: state.lineNumbers,
      }),
      (options) => {
        useEditorStore.getState().editorRef?.updateOptions({
          fontSize: options.fontSize,
          lineHeight: Math.round(options.fontSize * options.lineHeight),
          wordWrap: options.wordWrap ? 'on' : 'off',
          tabSize: options.tabSize,
          minimap: { enabled: options.minimap },
          lineNumbers: options.lineNumbers ? 'on' : 'off',
        });
      },
      {
        equalityFn: (a, b) =>
          a.fontSize === b.fontSize &&
          a.lineHeight === b.lineHeight &&
          a.wordWrap === b.wordWrap &&
          a.tabSize === b.tabSize &&
          a.minimap === b.minimap &&
          a.lineNumbers === b.lineNumbers,
      },
    ),
  );

  // Closing a tab must dispose its Monaco model. Driven from the store because
  // a tab can be closed from the palette or a shortcut while its editor is not
  // even mounted.
  unsubscribers.push(
    useFileStore.subscribe(
      (state) => state.tabs,
      (tabs) => reconcileModels(tabs.map((tab) => tab.id)),
    ),
  );

  // The JSON Schema is an input to validation, but `fileStore` must not import
  // `settingsStore`. Mirroring it into the analysis context keeps the stores
  // independent while re-validating everything the moment the schema changes.
  setAnalysisContext({ jsonSchema: useSettingsStore.getState().jsonSchema });
  unsubscribers.push(
    useSettingsStore.subscribe(
      (state) => state.jsonSchema,
      (jsonSchema) => {
        setAnalysisContext({ jsonSchema });
        useFileStore.getState().reanalyzeAll();
      },
    ),
  );

  // The schema engine is fetched on demand; re-analyse once it arrives so the
  // schema errors appear without the user touching anything.
  onSchemaEngineReady(() => useFileStore.getState().reanalyzeAll());
  unsubscribers.push(() => onSchemaEngineReady(null));

  /**
   * Ask for durable storage the first time someone opens a file.
   *
   * Not on load. Firefox shows a permission prompt, and a request that arrives
   * before the visitor has done anything is refused by reflex — and the refusal
   * is remembered, which costs the guarantee permanently. Opening a file is the
   * first act that implies an intention to come back, which is the moment the
   * request makes sense to the person answering it.
   *
   * Fires once. Nothing depends on the answer: a refusal leaves the data in
   * IndexedDB, which is still far more durable than where it used to live.
   */
  let persistenceAsked = false;
  unsubscribers.push(
    useFileStore.subscribe(
      (state) => state.tabs.length,
      (count) => {
        if (persistenceAsked || count === 0) return;
        persistenceAsked = true;
        void requestPersistence();
      },
    ),
  );

  /**
   * Keep the open documents, so closing the tab is not the same as losing them.
   *
   * Debounced rather than written on every keystroke: a document is orders of
   * magnitude larger than a preference, and serialising one on each character
   * would make typing in a large file stutter. Two seconds is long enough to
   * collapse a burst of typing and short enough that a browser closed abruptly
   * loses almost nothing.
   *
   * Local only. `fileview-session` is deliberately absent from the sync
   * allow-list and named in `NEVER_SYNCED`, because the whole product promise is
   * that a document does not leave the device it was opened on.
   */
  let sessionTimer: ReturnType<typeof setTimeout> | null = null;
  const scheduleSessionSave = () => {
    if (sessionTimer !== null) clearTimeout(sessionTimer);
    sessionTimer = setTimeout(() => {
      const { tabs, activeTabId } = useFileStore.getState();
      void saveSession(tabs, activeTabId);
    }, 2_000);
  };

  unsubscribers.push(useFileStore.subscribe(scheduleSessionSave));
  unsubscribers.push(() => {
    if (sessionTimer !== null) clearTimeout(sessionTimer);
    sessionTimer = null;
  });

  // A tab being closed by the browser is the case a debounce cannot cover, so
  // the pending write is forced out while the page still exists.
  if (typeof window !== 'undefined') {
    const flush = () => {
      const { tabs, activeTabId } = useFileStore.getState();
      void saveSession(tabs, activeTabId);
    };
    // `pagehide` fires where `beforeunload` does not on mobile Safari, which is
    // exactly where a tab is most likely to be discarded without warning.
    window.addEventListener('pagehide', flush);
    unsubscribers.push(() => window.removeEventListener('pagehide', flush));
  }

  /**
   * Tell sync that something it carries has changed.
   *
   * Subscribed here rather than inside each store, because a store reaching for
   * the sync layer would be a store importing something outside itself — and
   * because this keeps the full list of what triggers a sync visible in one
   * place, next to the allow-list that decides what a sync may contain.
   *
   * `noteLocalChange` returns immediately and does nothing when sync is off,
   * which is the default: a user who never opted in causes no request.
   */
  for (const store of [useSettingsStore, useViewStore]) {
    unsubscribers.push(store.subscribe(() => noteLocalChange()));
  }

  return () => {
    for (const unsubscribe of unsubscribers) unsubscribe();
    unsubscribers.length = 0;
  };
}
