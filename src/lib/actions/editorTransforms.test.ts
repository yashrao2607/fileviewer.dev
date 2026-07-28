import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '@/lib/constants';
import { useEditorStore } from '@/stores/editorStore';
import { useFileStore } from '@/stores/fileStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useToastStore } from '@/stores/toastStore';
import {
  canMinify,
  canRepair,
  copyFormatted,
  generateSchemaTab,
  generateTypesTab,
  getActiveTab,
  goToNextProblem,
  minifyDocument,
  redoEdit,
  repairDocument,
  undoEdit,
  validateDocument,
} from './editorActions';

beforeEach(() => {
  useFileStore.setState({ tabs: [], activeTabId: null });
  useSettingsStore.setState({ ...DEFAULT_SETTINGS });
  useToastStore.setState({ toasts: [] });
  useEditorStore.setState({ editorRef: null, isReadonly: true, errorPanelOpen: false });
});

const messages = () => useToastStore.getState().toasts.map((toast) => toast.message);

describe('minifyDocument', () => {
  it('collapses JSON and reports the saving', () => {
    const id = useFileStore.getState().openFile({
      name: 'a.json',
      content: '{\n  "a": 1\n}\n',
    });

    minifyDocument();

    expect(useFileStore.getState().tabs.find((t) => t.id === id)?.content).toBe('{"a":1}');
    expect(messages().some((m) => /minified/i.test(m))).toBe(true);
  });

  it('declines for formats with no compact form', () => {
    useFileStore.getState().openFile({ name: 'a.csv', content: 'a,b\n1,2\n' });
    minifyDocument();

    expect(messages().some((m) => /no compact form/i.test(m))).toBe(true);
  });

  it('says nothing changed when already minified', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });
    minifyDocument();

    expect(messages()).toContain('Already minified.');
  });

  it('refuses a document with syntax errors', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{"a":' });
    minifyDocument();

    expect(messages().some((m) => /syntax errors/i.test(m))).toBe(true);
  });

  it('is a no-op with no file open', () => {
    expect(() => minifyDocument()).not.toThrow();
    expect(messages()).toHaveLength(0);
  });
});

describe('repairDocument', () => {
  it('repairs broken JSON and lists what changed', () => {
    const id = useFileStore.getState().openFile({ name: 'a.json', content: '{"a": 1,}' });

    repairDocument();

    const repaired = useFileStore.getState().tabs.find((t) => t.id === id)?.content ?? '';
    expect(JSON.parse(repaired)).toEqual({ a: 1 });

    const toast = useToastStore.getState().toasts.at(-1);
    expect(toast?.message).toBe('Repaired.');
    expect(toast?.description).toMatch(/trailing comma/i);
  });

  it('reports when there is nothing to repair', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });
    repairDocument();

    expect(messages().some((m) => /nothing to repair/i.test(m))).toBe(true);
  });

  it('is offered only for JSON', () => {
    useFileStore.getState().openFile({ name: 'a.yaml', content: 'a: 1' });
    repairDocument();

    expect(messages().some((m) => /only available for JSON/i.test(m))).toBe(true);
  });
});

describe('transform availability', () => {
  it('reports which transforms apply to which formats', () => {
    const open = (name: string, content: string) => {
      useFileStore.setState({ tabs: [], activeTabId: null });
      useFileStore.getState().openFile({ name, content });
      return getActiveTab();
    };

    expect(canMinify(open('a.json', '{"a":1}'))).toBe(true);
    expect(canMinify(open('a.csv', 'a\n1\n'))).toBe(false);
    expect(canRepair(open('a.json', '{"a":1}'))).toBe(true);
    expect(canRepair(open('a.yaml', 'a: 1'))).toBe(false);
    expect(canMinify(null)).toBe(false);
    expect(canRepair(null)).toBe(false);
  });
});

describe('validateDocument outcomes', () => {
  it('reports warnings separately from errors', () => {
    // Duplicate keys parse fine, so this exercises the warning-only branch.
    useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1,"a":2}' });
    validateDocument();

    const toast = useToastStore.getState().toasts.at(-1);
    expect(toast?.type).toBe('warning');
    expect(toast?.message).toMatch(/warning/);
  });

  it('opens the problems panel from the toast action', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{invalid' });
    validateDocument();

    useToastStore.getState().toasts.at(-1)?.action?.onClick();
    expect(useEditorStore.getState().errorPanelOpen).toBe(true);
  });
});

describe('copyFormatted', () => {
  it('copies a beautified copy without touching the document', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });

    const id = useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });
    await copyFormatted();

    expect(writeText).toHaveBeenCalledWith('{\n  "a": 1\n}\n');
    expect(useFileStore.getState().tabs.find((t) => t.id === id)?.content).toBe('{"a":1}');
    vi.unstubAllGlobals();
  });

  it('refuses when the document will not parse', async () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });

    useFileStore.getState().openFile({ name: 'a.json', content: '{"a":' });
    await copyFormatted();

    expect(messages().some((m) => /syntax errors/i.test(m))).toBe(true);
    vi.unstubAllGlobals();
  });
});

describe('generation actions', () => {
  it('opens an inferred schema in a new tab', () => {
    useFileStore.getState().openFile({ name: 'data.json', content: '{"a":1}' });
    generateSchemaTab();

    const schemaTab = useFileStore.getState().tabs.find((t) => t.name.includes('schema'));
    expect(schemaTab).toBeDefined();
    expect(JSON.parse(schemaTab?.content ?? '{}').$schema).toContain('json-schema.org');
  });

  it('refuses schema generation for non-JSON', () => {
    useFileStore.getState().openFile({ name: 'a.yaml', content: 'a: 1' });
    generateSchemaTab();

    expect(messages().some((m) => /only available for JSON/i.test(m))).toBe(true);
  });

  it('refuses schema generation for invalid JSON', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{"a":' });
    generateSchemaTab();

    expect(messages().some((m) => /syntax errors/i.test(m))).toBe(true);
  });

  it('downloads generated types', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    useFileStore.getState().openFile({ name: 'user-list.json', content: '{"a":1}' });
    generateTypesTab('typescript');

    expect(click).toHaveBeenCalled();
    expect(messages().some((m) => /TypeScript/i.test(m))).toBe(true);
  });

  it('refuses type generation for non-JSON', () => {
    useFileStore.getState().openFile({ name: 'a.csv', content: 'a\n1\n' });
    generateTypesTab('go');

    expect(messages().some((m) => /only available for JSON/i.test(m))).toBe(true);
  });

  it('refuses type generation for invalid JSON', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{"a":' });
    generateTypesTab('rust');

    expect(messages().some((m) => /syntax errors/i.test(m))).toBe(true);
  });
});

describe('undo and redo', () => {
  it('triggers the editor commands', () => {
    const trigger = vi.fn();
    const focus = vi.fn();
    useEditorStore.setState({ editorRef: { trigger, focus } as never });

    undoEdit();
    redoEdit();

    expect(trigger).toHaveBeenCalledWith('toolbar', 'undo', null);
    expect(trigger).toHaveBeenCalledWith('toolbar', 'redo', null);
    expect(focus).toHaveBeenCalledTimes(2);
  });

  it('is inert with no editor mounted', () => {
    useEditorStore.setState({ editorRef: null });
    expect(() => {
      undoEdit();
      redoEdit();
      goToNextProblem();
    }).not.toThrow();
  });

  it('delegates next-problem to Monaco marker navigation', () => {
    const run = vi.fn();
    useEditorStore.setState({
      editorRef: { getAction: vi.fn(() => ({ run })), focus: vi.fn() } as never,
    });

    goToNextProblem();
    expect(run).toHaveBeenCalled();
  });
});
