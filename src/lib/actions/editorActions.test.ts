import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '@/lib/constants';
import { useEditorStore } from '@/stores/editorStore';
import { useFileStore } from '@/stores/fileStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useToastStore } from '@/stores/toastStore';
import {
  canFormat,
  copyContent,
  downloadActive,
  formatDocument,
  getActiveTab,
  revertActive,
  toggleReadonly,
  validateDocument,
} from './editorActions';

beforeEach(() => {
  useFileStore.setState({ tabs: [], activeTabId: null });
  useSettingsStore.setState({ ...DEFAULT_SETTINGS });
  useToastStore.setState({ toasts: [] });
  useEditorStore.setState({ editorRef: null, isReadonly: true });
});

const messages = () => useToastStore.getState().toasts.map((toast) => toast.message);

describe('getActiveTab', () => {
  it('returns null with no open file', () => {
    expect(getActiveTab()).toBeNull();
  });

  it('returns the focused tab', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{}' });
    expect(getActiveTab()?.name).toBe('a.json');
  });
});

describe('canFormat', () => {
  it('is true only for the formats with a pretty-printer', () => {
    const open = (name: string, content: string) => {
      useFileStore.setState({ tabs: [], activeTabId: null });
      useFileStore.getState().openFile({ name, content });
      return getActiveTab();
    };

    expect(canFormat(open('a.json', '{"a":1}'))).toBe(true);
    expect(canFormat(open('a.yaml', 'a: 1'))).toBe(true);
    expect(canFormat(open('a.xml', '<a/>'))).toBe(true);
    // CSV normalises its delimiter and quoting, which counts as formatting.
    expect(canFormat(open('a.csv', 'a,b\n1,2\n'))).toBe(true);
    // Reflowing Markdown would rewrite the author's own line breaks.
    expect(canFormat(open('a.md', '# hi'))).toBe(false);
    expect(canFormat(null)).toBe(false);
  });
});

describe('formatDocument', () => {
  it('pretty-prints JSON using the current indent setting', () => {
    const id = useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });
    useSettingsStore.getState().updateSetting('tabSize', 4);

    formatDocument();

    const tab = useFileStore.getState().tabs.find((t) => t.id === id);
    expect(tab?.content).toBe('{\n    "a": 1\n}\n');
  });

  it('refuses to format a document with syntax errors', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{"a":' });
    formatDocument();

    expect(messages().some((m) => /syntax errors/i.test(m))).toBe(true);
  });

  it('says so when the document is already formatted', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{\n  "a": 1\n}\n' });
    formatDocument();

    expect(messages()).toContain('Already formatted.');
  });

  it('declines for formats without a formatter', () => {
    useFileStore.getState().openFile({ name: 'a.md', content: '# hi' });
    formatDocument();

    expect(messages().some((m) => /not available/i.test(m))).toBe(true);
  });

  it('does nothing when no file is open', () => {
    expect(() => formatDocument()).not.toThrow();
    expect(messages()).toHaveLength(0);
  });
});

describe('validateDocument', () => {
  it('confirms a valid document', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });
    validateDocument();

    expect(messages()).toContain('Valid JSON.');
  });

  it('reports the error count and the first location', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{invalid' });
    validateDocument();

    const toast = useToastStore.getState().toasts.at(-1);
    expect(toast?.message).toMatch(/1 error/);
    expect(toast?.description).toMatch(/^Line \d+:/);
    expect(toast?.action?.label).toBe('Show problems');
  });
});

describe('toggleReadonly', () => {
  it('flips the flag and announces the new state', () => {
    expect(useEditorStore.getState().isReadonly).toBe(true);

    toggleReadonly();
    expect(useEditorStore.getState().isReadonly).toBe(false);

    toggleReadonly();
    expect(useEditorStore.getState().isReadonly).toBe(true);
    expect(messages()).toHaveLength(2);
  });
});

describe('revertActive', () => {
  it('restores the original content', () => {
    const id = useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });
    useFileStore.getState().updateContent(id, '{"a":2}');

    revertActive();

    expect(useFileStore.getState().tabs[0]?.content).toBe('{"a":1}');
    expect(useFileStore.getState().tabs[0]?.isDirty).toBe(false);
  });

  it('is a no-op for an unmodified file', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });
    revertActive();

    expect(messages()).toHaveLength(0);
  });
});

describe('copyContent', () => {
  it('copies the active file and confirms', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });

    useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });
    await copyContent();

    expect(writeText).toHaveBeenCalledWith('{"a":1}');
    expect(messages().some((m) => m.includes('a.json'))).toBe(true);
    vi.unstubAllGlobals();
  });
});

describe('downloadActive', () => {
  it('downloads the file and marks it clean', () => {
    const click = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(click);

    const id = useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });
    useFileStore.getState().updateContent(id, '{"a":2}');
    expect(useFileStore.getState().tabs[0]?.isDirty).toBe(true);

    downloadActive();

    expect(click).toHaveBeenCalled();
    expect(useFileStore.getState().tabs[0]?.isDirty).toBe(false);
  });
});

describe('editor-bound actions', () => {
  /** Minimal stand-in for the Monaco API surface these actions touch. */
  function fakeEditor() {
    const model = {
      getFullModelRange: () => ({
        startLineNumber: 1,
        startColumn: 1,
        endLineNumber: 1,
        endColumn: 1,
      }),
    };
    return {
      getModel: () => model,
      pushUndoStop: vi.fn(),
      executeEdits: vi.fn(),
      updateOptions: vi.fn(),
      revealLineInCenter: vi.fn(),
      setPosition: vi.fn(),
      focus: vi.fn(),
      getAction: vi.fn(() => ({ run: vi.fn() })),
    };
  }

  it('writes a format through the editor edit stack so one undo reverts it', () => {
    const editor = fakeEditor();
    useEditorStore.setState({ editorRef: editor as never, isReadonly: true });
    useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });

    formatDocument();

    expect(editor.executeEdits).toHaveBeenCalledWith('format-document', expect.any(Array));
    expect(editor.pushUndoStop).toHaveBeenCalledTimes(2);
    // Read-only mode is lifted for the edit and restored afterwards.
    expect(editor.updateOptions).toHaveBeenNthCalledWith(1, { readOnly: false });
    expect(editor.updateOptions).toHaveBeenLastCalledWith({ readOnly: true });
  });

  it('pushes reverted content back into the editor', () => {
    const editor = fakeEditor();
    const id = useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });
    useFileStore.getState().updateContent(id, '{"a":2}');
    useEditorStore.setState({ editorRef: editor as never });

    revertActive();

    expect(editor.executeEdits).toHaveBeenCalledWith('revert', [
      expect.objectContaining({ text: '{"a":1}' }),
    ]);
  });

  it('goToPosition reveals and focuses the target line', async () => {
    const editor = fakeEditor();
    useEditorStore.setState({ editorRef: editor as never });
    const { goToPosition } = await import('./editorActions');

    goToPosition(7, 3);

    expect(editor.revealLineInCenter).toHaveBeenCalledWith(7);
    expect(editor.setPosition).toHaveBeenCalledWith({ lineNumber: 7, column: 3 });
    expect(editor.focus).toHaveBeenCalled();
  });

  it('delegates find and replace to Monaco actions', async () => {
    const editor = fakeEditor();
    useEditorStore.setState({ editorRef: editor as never });
    const { triggerFind, triggerReplace } = await import('./editorActions');

    triggerFind();
    triggerReplace();

    expect(editor.getAction).toHaveBeenCalledWith('actions.find');
    expect(editor.getAction).toHaveBeenCalledWith('editor.action.startFindReplaceAction');
  });

  it('is inert when no editor is mounted', async () => {
    useEditorStore.setState({ editorRef: null });
    const { goToPosition, triggerFind, triggerReplace } = await import('./editorActions');

    expect(() => {
      goToPosition(1, 1);
      triggerFind();
      triggerReplace();
    }).not.toThrow();
  });

  it('does nothing for actions that need an open file when none is open', async () => {
    const { copyContent: copy } = await import('./editorActions');

    await expect(copy()).resolves.toBeUndefined();
    validateDocument();
    downloadActive();
    expect(messages()).toHaveLength(0);
  });
});
