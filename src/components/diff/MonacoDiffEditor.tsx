import { useEffect, useRef } from 'react';
import { useMonacoThemeId } from '@/hooks/useCustomTheme';
import { useSettingsStore } from '@/stores/settingsStore';
import { monaco, setupMonaco } from '../editor/monacoSetup';

setupMonaco();

interface MonacoDiffEditorProps {
  original: string;
  modified: string;
  /** Monaco language id. */
  language: string;
  collapseUnchanged: boolean;
  contextLines: number;
  /** Bumping this steps to the next change; sign gives the direction. */
  navigateSignal: { direction: 1 | -1; nonce: number } | null;
}

/**
 * Monaco's diff editor.
 *
 * Created imperatively rather than through `@monaco-editor/react`, which wraps
 * the standalone editor only. The scroll sync, gutter indicators and inline
 * change navigation all come from Monaco itself — reimplementing them over two
 * plain editors would be strictly worse.
 */
export function MonacoDiffEditor({
  original,
  modified,
  language,
  collapseUnchanged,
  contextLines,
  navigateSignal,
}: MonacoDiffEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<monaco.editor.IStandaloneDiffEditor | null>(null);

  const themeId = useMonacoThemeId();
  const fontSize = useSettingsStore((state) => state.fontSize);
  const wordWrap = useSettingsStore((state) => state.wordWrap);

  // Created once; the settings below are applied through their own effect, so
  // changing the font size does not tear down and rebuild the editor.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `fontSize` and `wordWrap` seed the initial options and are reapplied on change below
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const editor = monaco.editor.createDiffEditor(container, {
      enableSplitViewResizing: true,
      renderSideBySide: true,
      renderIndicators: true,
      readOnly: true,
      originalEditable: false,
      // 'advanced' produces the smaller, more readable diffs; the legacy
      // algorithm splits edits that a reader would see as one change.
      diffAlgorithm: 'advanced',
      automaticLayout: true,
      scrollBeyondLastLine: false,
      minimap: { enabled: false },
      fontSize,
      fontFamily: 'var(--font-mono)',
      wordWrap: wordWrap ? 'on' : 'off',
    });

    editorRef.current = editor;

    return () => {
      const models = editor.getModel();
      editor.dispose();
      models?.original.dispose();
      models?.modified.dispose();
      editorRef.current = null;
    };
  }, []);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    const previous = editor.getModel();
    const originalModel = monaco.editor.createModel(original, language);
    const modifiedModel = monaco.editor.createModel(modified, language);
    editor.setModel({ original: originalModel, modified: modifiedModel });

    // Dispose only after the swap: disposing a model still attached to the
    // editor leaves it rendering a detached buffer.
    previous?.original.dispose();
    previous?.modified.dispose();
  }, [original, modified, language]);

  useEffect(() => {
    editorRef.current?.updateOptions({
      hideUnchangedRegions: {
        enabled: collapseUnchanged,
        contextLineCount: contextLines,
        minimumLineCount: Math.max(contextLines + 2, 5),
        revealLineCount: contextLines + 2,
      },
    });
  }, [collapseUnchanged, contextLines]);

  useEffect(() => {
    editorRef.current?.updateOptions({ fontSize, wordWrap: wordWrap ? 'on' : 'off' });
    // Themes are global to Monaco, not a per-editor option on the diff editor.
    monaco.editor.setTheme(themeId);
  }, [fontSize, wordWrap, themeId]);

  useEffect(() => {
    if (!navigateSignal) return;
    const editor = editorRef.current;
    if (!editor) return;

    // Monaco 0.5x has no diff navigator; the line changes are still exposed,
    // so navigation is a scroll to the next changed range, wrapping at the end.
    const changes = editor.getLineChanges() ?? [];
    if (changes.length === 0) return;

    const modifiedEditor = editor.getModifiedEditor();
    const currentLine = modifiedEditor.getPosition()?.lineNumber ?? 1;

    const target =
      navigateSignal.direction === 1
        ? (changes.find((change) => change.modifiedStartLineNumber > currentLine) ?? changes[0])
        : ([...changes].reverse().find((change) => change.modifiedStartLineNumber < currentLine) ??
          changes.at(-1));

    if (!target) return;
    const line = Math.max(1, target.modifiedStartLineNumber);
    modifiedEditor.setPosition({ lineNumber: line, column: 1 });
    modifiedEditor.revealLineInCenter(line);
  }, [navigateSignal]);

  return <div ref={containerRef} className="h-full w-full" data-testid="monaco-diff" />;
}
