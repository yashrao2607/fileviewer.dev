import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '@/lib/constants';
import { useEditorStore } from '@/stores/editorStore';
import { useFileStore } from '@/stores/fileStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { StatusBar } from './StatusBar';

beforeEach(() => {
  useFileStore.setState({ tabs: [], activeTabId: null });
  useSettingsStore.setState({ ...DEFAULT_SETTINGS });
  useEditorStore.setState({
    cursorPosition: { line: 1, column: 1 },
    selection: { characters: 0, lines: 0 },
    isReadonly: true,
  });
});

describe('StatusBar', () => {
  it('renders nothing when no file is open', () => {
    const { container } = render(<StatusBar />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows format, size and a valid state for a good file', () => {
    useFileStore.getState().openFile({ name: 'data.json', content: '{"a": 1}' });
    render(<StatusBar />);

    expect(screen.getByText('JSON')).toBeInTheDocument();
    expect(screen.getByText('Valid')).toBeInTheDocument();
    expect(screen.getByText(/Ln 1, Col 1/)).toBeInTheDocument();
  });

  it('reports the error count for an invalid file', () => {
    useFileStore.getState().openFile({ name: 'bad.json', content: '{invalid' });
    render(<StatusBar />);

    expect(screen.getByText(/1 error/)).toBeInTheDocument();
    expect(screen.queryByText('Valid')).not.toBeInTheDocument();
  });

  it('pluralises the error count', () => {
    useFileStore.getState().openFile({ name: 'bad.json', content: '{invalid' });
    // Force a second diagnostic to verify the plural branch.
    const tab = useFileStore.getState().tabs[0];
    if (tab?.parseResult) {
      useFileStore.setState({
        tabs: [
          {
            ...tab,
            parseResult: {
              ...tab.parseResult,
              errors: [...tab.parseResult.errors, { ...tab.parseResult.errors[0] }] as never,
            },
          },
        ],
      });
    }

    render(<StatusBar />);
    expect(screen.getByText(/2 errors/)).toBeInTheDocument();
  });

  it('reflects the live cursor position', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{}' });
    useEditorStore.getState().setCursorPosition({ line: 12, column: 5 });

    render(<StatusBar />);
    expect(screen.getByText(/Ln 12, Col 5/)).toBeInTheDocument();
  });

  it('shows the selection size when there is one', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{}' });
    useEditorStore.getState().setSelection({ characters: 42, lines: 3 });

    render(<StatusBar />);
    expect(screen.getByText(/42 selected/)).toBeInTheDocument();
  });

  it('marks a modified file', () => {
    const id = useFileStore.getState().openFile({ name: 'a.json', content: '{"a":1}' });
    useFileStore.getState().updateContent(id, '{"a":2}');

    render(<StatusBar />);
    expect(screen.getByText(/Modified/)).toBeInTheDocument();
  });

  it('announces validation politely', () => {
    useFileStore.getState().openFile({ name: 'a.json', content: '{}' });
    const { container } = render(<StatusBar />);

    expect(container.querySelector('[aria-live="polite"]')).not.toBeNull();
  });
});
