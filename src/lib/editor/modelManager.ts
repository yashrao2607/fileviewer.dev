import type { editor, Uri } from 'monaco-editor';
import { MAX_TABS } from '@/lib/constants';
import type { FileFormat } from '@/types/file';
import { modelUriFor } from './languageMap';

/**
 * Monaco model lifecycle.
 *
 * Every tab owns one model, which is what gives each file an independent undo
 * stack, folding state and scroll position that survive tab switches.
 * `@monaco-editor/react` creates models on demand from the `path` prop and —
 * with `keepCurrentModel` — never disposes them, so disposal is this module's
 * responsibility. Without it, closing tabs leaks a model (and its undo history)
 * for the lifetime of the page.
 */

type MonacoApi = {
  editor: Pick<typeof editor, 'getModel' | 'getModels'>;
  Uri: { parse: (value: string) => Uri };
};

/** tabId → the model URI currently in use for that tab. */
const tabUris = new Map<string, string>();

let monacoApi: MonacoApi | null = null;

/** Called once the Monaco namespace is available. */
export function registerMonaco(api: MonacoApi): void {
  monacoApi = api;
}

function findModel(uri: string): editor.ITextModel | null {
  if (!monacoApi) return null;
  try {
    return monacoApi.editor.getModel(monacoApi.Uri.parse(uri));
  } catch {
    return null;
  }
}

/**
 * Record the URI a tab is now using, disposing the model it used before.
 *
 * A tab's URI changes when its format is reassigned (the extension is part of
 * the URI), and the old model would otherwise linger with stale content.
 */
export function trackTabModel(tabId: string, format: FileFormat): string {
  const uri = modelUriFor(tabId, format);
  const previous = tabUris.get(tabId);

  if (previous && previous !== uri) {
    findModel(previous)?.dispose();
  }

  tabUris.set(tabId, uri);
  return uri;
}

export function getModelForTab(tabId: string): editor.ITextModel | null {
  const uri = tabUris.get(tabId);
  return uri ? findModel(uri) : null;
}

export function disposeModelForTab(tabId: string): void {
  const uri = tabUris.get(tabId);
  if (!uri) return;

  findModel(uri)?.dispose();
  tabUris.delete(tabId);
}

/**
 * Drop models for tabs that no longer exist.
 *
 * Driven by a store subscription rather than a component effect: a tab can be
 * closed from the palette, a shortcut or the sidebar, and the editor for it may
 * already have unmounted by then.
 */
export function reconcileModels(liveTabIds: readonly string[]): void {
  const live = new Set(liveTabIds);

  for (const tabId of [...tabUris.keys()]) {
    if (!live.has(tabId)) disposeModelForTab(tabId);
  }
}

/** Number of models this manager is tracking. Used by tests and diagnostics. */
export function trackedModelCount(): number {
  return tabUris.size;
}

/**
 * Safety net for the model cap. Tabs are already capped at {@link MAX_TABS};
 * this catches any model that escaped reconciliation.
 */
export function enforceModelLimit(): void {
  if (!monacoApi || tabUris.size <= MAX_TABS) return;

  const excess = tabUris.size - MAX_TABS;
  for (const tabId of [...tabUris.keys()].slice(0, excess)) {
    disposeModelForTab(tabId);
  }
}

/** Test helper — forgets every tracked model without touching Monaco. */
export function resetModelRegistry(): void {
  tabUris.clear();
  monacoApi = null;
}
