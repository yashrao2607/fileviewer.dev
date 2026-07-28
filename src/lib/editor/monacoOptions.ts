import type { editor } from 'monaco-editor';
import type { Settings } from '@/types/settings';
import type { MonacoQualityProfile } from './largeFileStrategy';

export interface EditorOptionInput {
  settings: Pick<
    Settings,
    'fontSize' | 'lineHeight' | 'wordWrap' | 'tabSize' | 'minimap' | 'lineNumbers'
  >;
  profile: MonacoQualityProfile;
  isReadonly: boolean;
  reducedMotion: boolean;
  /** Announced to screen readers as the editor's accessible name. */
  ariaLabel: string;
}

/**
 * Build Monaco's construction options.
 *
 * The user's settings are the baseline; the quality profile can only ever
 * *remove* work, never add it, so a large file cannot be made expensive by a
 * preference. Motion-sensitive options are disabled outright under
 * `prefers-reduced-motion`.
 */
export function buildEditorOptions(
  input: EditorOptionInput,
): editor.IStandaloneEditorConstructionOptions {
  const { settings, profile, isReadonly, reducedMotion, ariaLabel } = input;

  return {
    // --- Core editing ---
    fontSize: settings.fontSize,
    lineHeight: Math.round(settings.fontSize * settings.lineHeight),
    fontFamily: "'JetBrains Mono', 'Fira Code', ui-monospace, monospace",
    fontLigatures: true,
    tabSize: settings.tabSize,
    insertSpaces: true,
    detectIndentation: true,
    trimAutoWhitespace: true,

    // --- Display ---
    wordWrap: settings.wordWrap && profile.wordWrap ? 'on' : 'off',
    wrappingStrategy: 'advanced',
    lineNumbers: settings.lineNumbers ? 'on' : 'off',
    lineNumbersMinChars: 3,
    glyphMargin: profile.glyphMargin,
    folding: profile.folding,
    foldingHighlight: profile.folding,
    foldingMaximumRegions: 5_000,
    unfoldOnClickAfterEndOfLine: true,
    showFoldingControls: 'mouseover',

    // --- Auto-closing (per-language pairs come from languageFeatures.ts) ---
    autoClosingBrackets: isReadonly ? 'never' : 'languageDefined',
    autoClosingQuotes: isReadonly ? 'never' : 'languageDefined',
    autoClosingDelete: 'auto',
    autoClosingOvertype: 'auto',
    autoSurround: 'languageDefined',
    autoIndent: 'advanced',

    // --- Minimap ---
    minimap: {
      enabled: settings.minimap && profile.minimap,
      scale: 1,
      showSlider: 'mouseover',
      // Blocks instead of glyphs: far cheaper to paint and just as useful.
      renderCharacters: false,
      maxColumn: 80,
    },

    // --- Scrollbar ---
    scrollbar: {
      vertical: 'visible',
      horizontal: 'visible',
      verticalScrollbarSize: 10,
      horizontalScrollbarSize: 10,
      useShadows: false,
      scrollByPage: false,
      alwaysConsumeMouseWheel: false,
    },
    scrollBeyondLastLine: false,

    // --- Cursor ---
    cursorStyle: 'line',
    cursorWidth: 2,
    cursorBlinking: reducedMotion ? 'solid' : 'smooth',
    cursorSmoothCaretAnimation: reducedMotion ? 'off' : 'on',
    smoothScrolling: !reducedMotion,

    // --- Selection ---
    selectionHighlight: profile.occurrencesHighlight,
    occurrencesHighlight: profile.occurrencesHighlight ? 'singleFile' : 'off',
    multiCursorModifier: 'alt',
    roundedSelection: true,

    // --- Brackets ---
    matchBrackets: profile.bracketMatching ? 'always' : 'never',
    bracketPairColorization: {
      enabled: profile.bracketMatching,
      independentColorPoolPerBracketType: true,
    },
    guides: {
      indentation: profile.syntaxHighlighting,
      bracketPairs: profile.bracketMatching ? 'active' : false,
      highlightActiveIndentation: profile.syntaxHighlighting,
    },

    // --- Accessibility ---
    accessibilitySupport: 'auto',
    ariaLabel,
    screenReaderAnnounceInlineSuggestion: false,

    // --- Suggestions: this is a viewer, not an IDE ---
    quickSuggestions: false,
    suggestOnTriggerCharacters: profile.suggestOnTriggerCharacters,
    suggest: { showKeywords: false, showSnippets: false, showWords: false },
    parameterHints: { enabled: false },
    hover: { enabled: profile.hover ? 'on' : 'off', delay: 200 },
    codeLens: false,
    inlineSuggest: { enabled: false },

    // --- Performance ---
    largeFileOptimizations: profile.largeFileOptimizations,
    stopRenderingLineAfter: profile.stopRenderingLineAfter,
    // Only compute decorations for the editable/visible range on big documents.
    renderValidationDecorations: 'on',
    renderWhitespace: profile.renderWhitespace,
    renderControlCharacters: true,
    renderLineHighlight: 'all',
    colorDecorators: profile.syntaxHighlighting,

    // --- Chrome ---
    readOnly: isReadonly,
    // The banner explains read-only mode; Monaco's own tooltip would duplicate it.
    readOnlyMessage: { value: 'Read-only mode is on. Toggle it in the toolbar to edit.' },
    padding: { top: 10, bottom: 10 },
    overviewRulerLanes: 3,
    overviewRulerBorder: false,
    hideCursorInOverviewRuler: true,
    extraEditorClassName: 'fileview-monaco',
    // Keeps hovers and the find widget from being clipped by our panes.
    fixedOverflowWidgets: true,
    contextmenu: true,
    // Monaco 0.5x implements this with a ResizeObserver on the container, not a
    // polling timer. Turning it off means the editor keeps whatever height the
    // container happened to have at creation — which, inside a flex column that
    // settles a frame later, is often zero.
    automaticLayout: true,
    stickyScroll: { enabled: false },
  };
}

/**
 * Options that live on the *model*, not the editor.
 *
 * Monaco splits them deliberately: indentation belongs to the document, so it
 * has to be pushed with `model.updateOptions`. Passing them to
 * `editor.updateOptions` silently does nothing.
 */
export function buildModelOptions(input: EditorOptionInput): {
  tabSize: number;
  insertSpaces: boolean;
  trimAutoWhitespace: boolean;
} {
  return {
    tabSize: input.settings.tabSize,
    insertSpaces: true,
    trimAutoWhitespace: true,
  };
}

/**
 * The subset of options that can be pushed onto a live editor.
 * `updateOptions` ignores construction-only and model-owned keys, so this is
 * just the set worth recomputing when settings or the profile change.
 */
export function buildUpdatableOptions(input: EditorOptionInput): editor.IEditorOptions {
  const full = buildEditorOptions(input);
  const {
    fontSize,
    lineHeight,
    wordWrap,
    minimap,
    lineNumbers,
    glyphMargin,
    folding,
    readOnly,
    renderWhitespace,
    cursorBlinking,
    cursorSmoothCaretAnimation,
    smoothScrolling,
    matchBrackets,
    bracketPairColorization,
    guides,
    occurrencesHighlight,
    selectionHighlight,
    hover,
    stopRenderingLineAfter,
    ariaLabel,
  } = full;

  return {
    fontSize,
    lineHeight,
    wordWrap,
    minimap,
    lineNumbers,
    glyphMargin,
    folding,
    readOnly,
    renderWhitespace,
    cursorBlinking,
    cursorSmoothCaretAnimation,
    smoothScrolling,
    matchBrackets,
    bracketPairColorization,
    guides,
    occurrencesHighlight,
    selectionHighlight,
    hover,
    stopRenderingLineAfter,
    ariaLabel,
  };
}
