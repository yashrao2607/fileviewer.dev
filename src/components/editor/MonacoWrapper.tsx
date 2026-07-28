import Editor, { type OnMount } from '@monaco-editor/react';
import type { editor } from 'monaco-editor';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useMonacoThemeId } from '@/hooks/useCustomTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { useReducedMotion } from '@/hooks/useTheme';
import { allDiagnostics } from '@/lib/analysis/analyzeDocument';
import { PARSE_DEBOUNCE_MS } from '@/lib/constants';
import { MARKER_OWNER, toGlyphDecorations, toMarkers } from '@/lib/editor/errorMarkers';
import { monacoLanguageFor } from '@/lib/editor/languageMap';
import { effectiveLanguage, getMonacoProfile } from '@/lib/editor/largeFileStrategy';
import { trackTabModel } from '@/lib/editor/modelManager';
import {
  buildEditorOptions,
  buildModelOptions,
  buildUpdatableOptions,
} from '@/lib/editor/monacoOptions';
import { adaptiveFontSize, MOBILE_EDITOR_OPTIONS } from '@/lib/responsive/adaptiveUI';
import { debounce } from '@/lib/utils';
import { useEditorStore } from '@/stores/editorStore';
import { useFileStore } from '@/stores/fileStore';
import { useSettingsStore } from '@/stores/settingsStore';
import type { FileTab } from '@/types/file';
import { monaco, setupMonaco } from './monacoSetup';

// Run once at module load so workers, themes and languages exist before mount.
setupMonaco();

function EditorSkeleton() {
  return (
    <div className="flex h-full items-center justify-center bg-surface" aria-hidden="true">
      <div className="flex flex-col items-center gap-2 text-tertiary">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-subtle border-t-accent" />
        <span className="text-xs">Loading editor…</span>
      </div>
    </div>
  );
}

/**
 * Monaco host.
 *
 * Each tab owns one model, keyed by a URI that encodes the tab id and format.
 * That is what preserves undo history, folding state and scroll position when
 * the user switches tabs and comes back; `modelManager` disposes the model when
 * the tab closes.
 */
export function MonacoWrapper({ tab }: { tab: FileTab }) {
  const themeId = useMonacoThemeId();
  const reducedMotion = useReducedMotion();
  const { breakpoint } = useResponsive();

  const updateContent = useFileStore((state) => state.updateContent);
  const setEditorRef = useEditorStore((state) => state.setEditorRef);
  const setCursorPosition = useEditorStore((state) => state.setCursorPosition);
  const setSelection = useEditorStore((state) => state.setSelection);
  const setStatus = useEditorStore((state) => state.setStatus);
  const setUndoRedo = useEditorStore((state) => state.setUndoRedo);
  const setQualityProfile = useEditorStore((state) => state.setQualityProfile);
  const isReadonly = useEditorStore((state) => state.isReadonly);

  // `useShallow` is required, not stylistic: a selector that builds a fresh
  // object would return a new reference on every store read, and Zustand v5's
  // useSyncExternalStore treats that as a change — an infinite render loop.
  const settings = useSettingsStore(
    useShallow((state) => ({
      fontSize: state.fontSize,
      lineHeight: state.lineHeight,
      wordWrap: state.wordWrap,
      tabSize: state.tabSize,
      minimap: state.minimap,
      lineNumbers: state.lineNumbers,
    })),
  );

  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const glyphsRef = useRef<editor.IEditorDecorationsCollection | null>(null);
  /**
   * Monaco mounts asynchronously, after the first render. Effects that talk to
   * the instance must depend on this, or they run once against a null ref and
   * never again — which silently drops the diagnostics for the initial file.
   */
  const [isMounted, setIsMounted] = useState(false);
  const tabIdRef = useRef(tab.id);
  tabIdRef.current = tab.id;

  const lineCount = tab.parseResult?.metadata.lineCount ?? 1;
  const profile = useMemo(() => getMonacoProfile(tab.size, lineCount), [tab.size, lineCount]);

  useEffect(() => setQualityProfile(profile.name), [profile.name, setQualityProfile]);

  const modelPath = useMemo(() => trackTabModel(tab.id, tab.format), [tab.id, tab.format]);
  const language = effectiveLanguage(monacoLanguageFor(tab.format), profile);

  const optionInput = useMemo(
    () => ({
      settings,
      profile,
      isReadonly,
      reducedMotion,
      ariaLabel: `${tab.name}, ${tab.format} document`,
    }),
    [settings, profile, isReadonly, reducedMotion, tab.name, tab.format],
  );

  const options = useMemo(() => {
    const base = buildEditorOptions(optionInput);
    // Only ever removes work, never adds it: the minimap, folding and
    // occurrence highlighting each cost real per-keystroke time on a phone,
    // and none of them is usable without a pointer anyway.
    if (breakpoint !== 'mobile') return base;

    return {
      ...base,
      ...MOBILE_EDITOR_OPTIONS,
      fontSize: adaptiveFontSize(settings.fontSize, breakpoint),
    };
  }, [optionInput, breakpoint, settings.fontSize]);

  // Re-parsing on every keystroke is wasteful on large files; the editor stays
  // authoritative for text and the store catches up after a short pause.
  const commitContent = useMemo(
    () =>
      debounce((value: string) => {
        updateContent(tabIdRef.current, value);
      }, PARSE_DEBOUNCE_MS),
    [updateContent],
  );

  useEffect(() => commitContent.cancel, [commitContent]);

  const handleMount = useCallback<OnMount>(
    (instance) => {
      editorRef.current = instance;
      glyphsRef.current = instance.createDecorationsCollection([]);
      setEditorRef(instance);
      setStatus('ready');
      setIsMounted(true);

      instance.onDidChangeCursorPosition((event) => {
        setCursorPosition({ line: event.position.lineNumber, column: event.position.column });
      });

      instance.onDidChangeCursorSelection(() => {
        const model = instance.getModel();
        const selections = instance.getSelections();
        if (!model || !selections) {
          setSelection({ characters: 0, lines: 0 });
          return;
        }

        let characters = 0;
        let lines = 0;
        for (const selection of selections) {
          if (selection.isEmpty()) continue;
          characters += model.getValueLengthInRange(selection);
          lines += selection.endLineNumber - selection.startLineNumber + 1;
        }
        setSelection({ characters, lines });
      });

      instance.onDidChangeModelContent(() => {
        const model = instance.getModel();
        if (!model) return;
        // `canUndo`/`canRedo` are not exposed; the alternative version id
        // differing from the initial one is Monaco's own dirty check.
        setUndoRedo({
          canUndo: model.canUndo(),
          canRedo: model.canRedo(),
        });
      });
    },
    [setCursorPosition, setEditorRef, setSelection, setStatus, setUndoRedo],
  );

  // --- Diagnostics -> markers + glyph decorations --------------------------
  // biome-ignore lint/correctness/useExhaustiveDependencies: `isMounted` is a trigger, not a read — without it this runs once against a null ref and the first file never gets markers
  useEffect(() => {
    const instance = editorRef.current;
    const model = instance?.getModel();
    if (!instance || !model) return;

    const diagnostics = allDiagnostics(tab.parseResult);

    monaco.editor.setModelMarkers(model, MARKER_OWNER, toMarkers(diagnostics, model));
    glyphsRef.current?.set(
      profile.glyphMargin ? toGlyphDecorations(diagnostics, model.getLineCount()) : [],
    );
  }, [tab.parseResult, profile.glyphMargin, isMounted]);

  // --- Push option changes without remounting ------------------------------
  // biome-ignore lint/correctness/useExhaustiveDependencies: `isMounted` is a trigger, not a read — see the diagnostics effect above
  useEffect(() => {
    editorRef.current?.updateOptions(buildUpdatableOptions(optionInput));
    // Indentation is a model option; `editor.updateOptions` would ignore it.
    editorRef.current?.getModel()?.updateOptions(buildModelOptions(optionInput));
  }, [optionInput, isMounted]);

  // The editor instance is disposed with the component; drop the shared ref so
  // nothing calls into a torn-down editor. Models deliberately survive.
  useEffect(() => {
    return () => {
      if (useEditorStore.getState().editorRef === editorRef.current) {
        setEditorRef(null);
      }
      glyphsRef.current = null;
      editorRef.current = null;
      setIsMounted(false);
    };
  }, [setEditorRef]);

  return (
    <div className="editor-container h-full min-h-0 w-full">
      <Editor
        // `path` gives every tab its own model, preserving undo/scroll per file.
        path={modelPath}
        language={language}
        defaultValue={tab.content}
        theme={themeId}
        options={options}
        // Models outlive the component so undo history survives tab switches;
        // `modelManager` owns disposal.
        keepCurrentModel
        loading={<EditorSkeleton />}
        onMount={handleMount}
        onChange={(value) => commitContent(value ?? '')}
      />
    </div>
  );
}
