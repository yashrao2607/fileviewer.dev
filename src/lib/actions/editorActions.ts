import { copyToClipboard } from '@/lib/clipboard';
import { FORMATS } from '@/lib/constants';
import { downloadText, withExtension } from '@/lib/download';
import { CODEGEN_LABELS, type CodegenTarget, generateTypesFromJson } from '@/lib/formats/codegen';
import { inferJsonSchemaFromText } from '@/lib/formats/jsonSchema';
import {
  canFormatDocument,
  canMinifyDocument,
  canRepairDocument,
  formatDocumentContent,
  minifyDocumentContent,
  repairDocumentContent,
} from '@/lib/formats/transform';
import { getEditorStore } from '@/stores/editorStore';
import { getFileStore, selectActiveTab, useFileStore } from '@/stores/fileStore';
import { getSettings } from '@/stores/settingsStore';
import { toast } from '@/stores/toastStore';
import type { FileTab } from '@/types/file';

/**
 * Document-level actions shared by the toolbar, the command palette and the
 * keyboard shortcuts. Keeping them here means all three entry points behave
 * identically and there is one place to fix a bug.
 */

export function getActiveTab(): FileTab | null {
  return selectActiveTab(useFileStore.getState());
}

export function canFormat(tab: FileTab | null): boolean {
  return tab !== null && canFormatDocument(tab.format);
}

export function canMinify(tab: FileTab | null): boolean {
  return tab !== null && canMinifyDocument(tab.format);
}

export function canRepair(tab: FileTab | null): boolean {
  return tab !== null && canRepairDocument(tab.format);
}

/**
 * Replace the whole document through the editor's own edit stack.
 *
 * Going through `executeEdits` rather than `model.setValue` is what makes a
 * single Ctrl+Z undo the transform, and it keeps the cursor and folding state
 * that `setValue` would discard.
 */
function applyContent(tabId: string, next: string, label: string): void {
  const store = getEditorStore();
  const editor = store.editorRef;
  const model = editor?.getModel();

  if (editor && model) {
    const wasReadonly = store.isReadonly;
    if (wasReadonly) editor.updateOptions({ readOnly: false });

    editor.pushUndoStop();
    editor.executeEdits(label, [{ range: model.getFullModelRange(), text: next }]);
    editor.pushUndoStop();

    if (wasReadonly) editor.updateOptions({ readOnly: true });
  }

  getFileStore().updateContent(tabId, next);
}

/** Pretty-print the active document. */
export function formatDocument(): void {
  const tab = getActiveTab();
  if (!tab) return;

  if (!canFormat(tab)) {
    toast.info(`Formatting is not available for ${FORMATS[tab.format].label}.`);
    return;
  }

  const { tabSize } = getSettings();

  let formatted: string;
  try {
    formatted = formatDocumentContent(tab.format, tab.content, tabSize);
  } catch (error) {
    toast.error('Cannot format — the document has syntax errors.', {
      description: error instanceof Error ? error.message : undefined,
      action: { label: 'Show problems', onClick: () => getEditorStore().setErrorPanelOpen(true) },
    });
    return;
  }

  if (formatted === tab.content) {
    toast.info('Already formatted.');
    return;
  }

  applyContent(tab.id, formatted, 'format-document');
  toast.success('Formatted.');
}

/** Collapse the active document to its most compact form. */
export function minifyDocument(): void {
  const tab = getActiveTab();
  if (!tab) return;

  if (!canMinify(tab)) {
    toast.info(`${FORMATS[tab.format].label} has no compact form.`);
    return;
  }

  let minified: string;
  try {
    minified = minifyDocumentContent(tab.format, tab.content);
  } catch (error) {
    toast.error('Cannot minify — the document has syntax errors.', {
      description: error instanceof Error ? error.message : undefined,
    });
    return;
  }

  if (minified === tab.content) {
    toast.info('Already minified.');
    return;
  }

  const saved = tab.content.length - minified.length;
  applyContent(tab.id, minified, 'minify-document');
  toast.success(`Minified — ${saved.toLocaleString()} characters smaller.`);
}

/** Attempt to repair malformed JSON, reporting exactly what changed. */
export function repairDocument(): void {
  const tab = getActiveTab();
  if (!tab) return;

  if (!canRepair(tab)) {
    toast.info(`Auto-repair is only available for JSON.`);
    return;
  }

  let result: { repaired: string; changes: string[] };
  try {
    result = repairDocumentContent(tab.format, tab.content);
  } catch (error) {
    toast.error('Could not repair this document.', {
      description: error instanceof Error ? error.message : undefined,
    });
    return;
  }

  if (result.repaired === tab.content) {
    toast.info('Nothing to repair — the document is already valid.');
    return;
  }

  applyContent(tab.id, result.repaired, 'repair-document');
  toast.success('Repaired.', {
    description: result.changes.join(' · '),
    duration: 8000,
  });
}

/** Re-run analysis and report the outcome. */
export function validateDocument(): void {
  const tab = getActiveTab();
  if (!tab) return;

  // updateContent re-analyses; passing the current content refreshes diagnostics.
  getFileStore().updateContent(tab.id, tab.content);

  const refreshed = getActiveTab();
  const errors = refreshed?.parseResult?.errors ?? [];
  const warnings = refreshed?.parseResult?.warnings.filter((w) => w.type === 'warning') ?? [];

  if (errors.length === 0 && warnings.length === 0) {
    toast.success(`Valid ${FORMATS[tab.format].label}.`);
    return;
  }

  if (errors.length === 0) {
    toast.warning(`${warnings.length} warning${warnings.length === 1 ? '' : 's'}.`, {
      ...(warnings[0] ? { description: `Line ${warnings[0].line}: ${warnings[0].message}` } : {}),
      action: { label: 'Show problems', onClick: () => getEditorStore().setErrorPanelOpen(true) },
    });
    return;
  }

  const first = errors[0];
  toast.error(`${errors.length} error${errors.length === 1 ? '' : 's'} found.`, {
    ...(first ? { description: `Line ${first.line}: ${first.message}` } : {}),
    action: { label: 'Show problems', onClick: () => getEditorStore().setErrorPanelOpen(true) },
  });
}

/** Move the cursor and reveal a position in the editor. */
export function goToPosition(line: number, column: number): void {
  const editor = getEditorStore().editorRef;
  if (!editor) return;

  editor.revealLineInCenter(line);
  editor.setPosition({ lineNumber: line, column });
  editor.focus();
}

export async function copyContent(): Promise<void> {
  const tab = getActiveTab();
  if (!tab) return;

  const ok = await copyToClipboard(tab.content);
  if (ok) toast.success(`Copied ${tab.name} to the clipboard.`);
  else toast.error('Could not access the clipboard.');
}

/** Copy the formatted version without modifying the document. */
export async function copyFormatted(): Promise<void> {
  const tab = getActiveTab();
  if (!tab) return;

  let formatted = tab.content;
  if (canFormat(tab)) {
    try {
      formatted = formatDocumentContent(tab.format, tab.content, getSettings().tabSize);
    } catch {
      toast.error('Cannot format — the document has syntax errors.');
      return;
    }
  }

  const ok = await copyToClipboard(formatted);
  if (ok) toast.success('Copied the formatted document.');
  else toast.error('Could not access the clipboard.');
}

export function downloadActive(): void {
  const tab = getActiveTab();
  if (!tab) return;

  const mimeType = FORMATS[tab.format].mimeTypes[0] ?? 'text/plain';
  downloadText(tab.name, tab.content, mimeType);
  getFileStore().markClean(tab.id);
}

export function toggleReadonly(): void {
  const store = getEditorStore();
  store.toggleReadonly();
  toast.info(getEditorStore().isReadonly ? 'Read-only mode enabled.' : 'Editing enabled.');
}

/** Open Monaco's own find widget. */
export function triggerFind(): void {
  const editor = getEditorStore().editorRef;
  if (!editor) return;
  editor.focus();
  editor.getAction('actions.find')?.run();
}

export function triggerReplace(): void {
  const editor = getEditorStore().editorRef;
  if (!editor) return;
  editor.focus();
  editor.getAction('editor.action.startFindReplaceAction')?.run();
}

export function undoEdit(): void {
  const editor = getEditorStore().editorRef;
  editor?.trigger('toolbar', 'undo', null);
  editor?.focus();
}

export function redoEdit(): void {
  const editor = getEditorStore().editorRef;
  editor?.trigger('toolbar', 'redo', null);
  editor?.focus();
}

/** Jump to the next diagnostic, using Monaco's own marker navigation. */
export function goToNextProblem(): void {
  const editor = getEditorStore().editorRef;
  if (!editor) return;
  editor.focus();
  editor.getAction('editor.action.marker.next')?.run();
}

export function revertActive(): void {
  const tab = getActiveTab();
  if (!tab?.isDirty) return;

  applyContent(tab.id, tab.originalContent, 'revert');
  getFileStore().markClean(tab.id);
  toast.info('Reverted to the original content.');
}

/** Open the inferred JSON Schema for the active document in a new tab. */
export function generateSchemaTab(): void {
  const tab = getActiveTab();
  if (tab?.format !== 'json') {
    toast.info('Schema generation is only available for JSON.');
    return;
  }

  let schema: string;
  try {
    schema = inferJsonSchemaFromText(tab.content, tab.name);
  } catch (error) {
    toast.error('Cannot infer a schema — the document has syntax errors.', {
      description: error instanceof Error ? error.message : undefined,
    });
    return;
  }

  getFileStore().openFile({
    name: withExtension(tab.name, 'schema.json'),
    content: schema,
    format: 'json',
    formatConfidence: 1,
  });
  toast.success('Generated a JSON Schema from this document.');
}

/** Open generated type declarations for the active document in a new tab. */
export function generateTypesTab(target: CodegenTarget): void {
  const tab = getActiveTab();
  if (tab?.format !== 'json') {
    toast.info('Type generation is only available for JSON.');
    return;
  }

  const extensions: Record<CodegenTarget, string> = {
    typescript: 'ts',
    go: 'go',
    rust: 'rs',
    python: 'py',
  };

  let code: string;
  try {
    code = generateTypesFromJson(tab.content, target, rootNameFor(tab.name));
  } catch (error) {
    toast.error('Cannot generate types — the document has syntax errors.', {
      description: error instanceof Error ? error.message : undefined,
    });
    return;
  }

  // Generated code is not one of the five data formats, so it is offered as a
  // download rather than opened in a tab the viewer cannot render.
  downloadText(withExtension(tab.name, extensions[target]), code, 'text/plain');
  toast.success(`Generated ${CODEGEN_LABELS[target]} types.`, {
    description: 'Downloaded alongside your file.',
  });
}

/** Derive a type name from a filename: `user-list.json` -> `UserList`. */
function rootNameFor(filename: string): string {
  const stem = filename.replace(/\.[^.]+$/, '');
  const parts = stem.split(/[\s_\-.]+/).filter(Boolean);
  const name = parts.map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join('');
  return name.length > 0 ? name : 'Root';
}
