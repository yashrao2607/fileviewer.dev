import Editor, { type OnMount } from '@monaco-editor/react';
import type { editor } from 'monaco-editor';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useMonacoThemeId } from '@/hooks/useCustomTheme';
import { toGlyphDecorations, toMarkers } from '@/lib/editor/errorMarkers';
import { type SchemaValidationError, toDiagnostics } from '@/lib/schema/schemaEngine';
import { useSettingsStore } from '@/stores/settingsStore';
import { monaco, setupMonaco } from '../editor/monacoSetup';

setupMonaco();

/** Marker owner kept apart from the parser's, so the two never overwrite. */
const SCHEMA_MARKER_OWNER = 'fileview-schema';

interface SchemaDataPaneProps {
  content: string;
  language: string;
  errors: readonly SchemaValidationError[];
  /** Bumped by the results panel to reveal a specific error. */
  reveal: { line: number; column: number; nonce: number } | null;
}

/**
 * The data document, annotated with schema errors.
 *
 * Schema failures are shown as Monaco markers rather than as a list beside the
 * text, for the same reason parse errors are: a squiggle under the offending
 * value, a hover with the reason, and F8 to walk them is the interaction
 * developers already know.
 */
export function SchemaDataPane({ content, language, errors, reveal }: SchemaDataPaneProps) {
  const themeId = useMonacoThemeId();
  const fontSize = useSettingsStore((state) => state.fontSize);

  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const glyphsRef = useRef<editor.IEditorDecorationsCollection | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  const handleMount = useCallback<OnMount>((instance) => {
    editorRef.current = instance;
    glyphsRef.current = instance.createDecorationsCollection([]);
    setIsMounted(true);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `isMounted` is a trigger, not a read — Monaco mounts after the first render, and without it the first set of errors never reaches the editor
  useEffect(() => {
    const instance = editorRef.current;
    const model = instance?.getModel();
    if (!instance || !model) return;

    const diagnostics = toDiagnostics(errors);
    monaco.editor.setModelMarkers(model, SCHEMA_MARKER_OWNER, toMarkers(diagnostics, model));
    glyphsRef.current?.set(toGlyphDecorations(diagnostics, model.getLineCount()));

    return () => {
      monaco.editor.setModelMarkers(model, SCHEMA_MARKER_OWNER, []);
    };
  }, [errors, isMounted]);

  useEffect(() => {
    if (!reveal) return;
    const instance = editorRef.current;
    if (!instance) return;

    instance.setPosition({ lineNumber: reveal.line, column: reveal.column });
    instance.revealLineInCenter(reveal.line);
    instance.focus();
  }, [reveal]);

  return (
    <Editor
      value={content}
      language={language}
      theme={themeId}
      onMount={handleMount}
      loading={
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-subtle border-t-accent" />
      }
      options={{
        readOnly: true,
        domReadOnly: true,
        fontSize,
        fontFamily: 'var(--font-mono)',
        minimap: { enabled: false },
        glyphMargin: true,
        scrollBeyondLastLine: false,
        automaticLayout: true,
        lineNumbersMinChars: 3,
        scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
      }}
    />
  );
}
