import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '@/lib/constants';
import type { ValidationError } from '@/types/file';
import { CSV_LANGUAGE_ID, csvTokenizer } from './csvLanguage';
import { MARKER_OWNER, toGlyphDecorations, toMarker, toMarkers } from './errorMarkers';
import { languageConfigurations } from './languageFeatures';
import { modelUriFor, monacoLanguageFor, tabIdFromUri } from './languageMap';
import { effectiveLanguage, getMonacoProfile, PROFILE_THRESHOLDS } from './largeFileStrategy';
import {
  disposeModelForTab,
  reconcileModels,
  registerMonaco,
  resetModelRegistry,
  trackedModelCount,
  trackTabModel,
} from './modelManager';
import { buildEditorOptions, buildModelOptions, buildUpdatableOptions } from './monacoOptions';

describe('languageMap', () => {
  it('maps each format to a Monaco language', () => {
    expect(monacoLanguageFor('json')).toBe('json');
    expect(monacoLanguageFor('yaml')).toBe('yaml');
    expect(monacoLanguageFor('xml')).toBe('xml');
    expect(monacoLanguageFor('markdown')).toBe('markdown');
    // Registered by us; Monaco ships no CSV language.
    expect(monacoLanguageFor('csv')).toBe(CSV_LANGUAGE_ID);
  });

  it('builds a model URI that encodes the tab and the format', () => {
    expect(modelUriFor('abc', 'json')).toBe('file:///abc.json');
    expect(modelUriFor('abc', 'markdown')).toBe('file:///abc.md');
  });

  it('round-trips the tab id out of a URI', () => {
    expect(tabIdFromUri(modelUriFor('tab-1', 'yaml'))).toBe('tab-1');
    expect(tabIdFromUri('not-a-model-uri')).toBeNull();
  });
});

describe('getMonacoProfile', () => {
  it('uses the full profile for small files', () => {
    const profile = getMonacoProfile(10_000, 200);
    expect(profile.name).toBe('full');
    expect(profile.syntaxHighlighting).toBe(true);
    expect(profile.validation).toBe(true);
    expect(profile.notice).toBeNull();
  });

  it('degrades to reduced on size alone', () => {
    expect(getMonacoProfile(PROFILE_THRESHOLDS.reducedBytes, 10).name).toBe('reduced');
  });

  it('degrades to reduced on line count alone', () => {
    // A 200 KB single-line blob is as costly to tokenize as a large file.
    expect(getMonacoProfile(1_000, PROFILE_THRESHOLDS.reducedLines).name).toBe('reduced');
  });

  it('degrades to minimal past the upper thresholds', () => {
    const profile = getMonacoProfile(PROFILE_THRESHOLDS.minimalBytes, 10);
    expect(profile.name).toBe('minimal');
    expect(profile.syntaxHighlighting).toBe(false);
    expect(profile.validation).toBe(false);
    expect(profile.notice).toBeTruthy();
  });

  it('drops to plaintext when highlighting is off', () => {
    const minimal = getMonacoProfile(50_000_000, 1);
    expect(effectiveLanguage('json', minimal)).toBe('plaintext');

    const full = getMonacoProfile(100, 1);
    expect(effectiveLanguage('json', full)).toBe('json');
  });
});

describe('buildEditorOptions', () => {
  const input = {
    settings: DEFAULT_SETTINGS,
    profile: getMonacoProfile(1000, 10),
    isReadonly: false,
    reducedMotion: false,
    ariaLabel: 'test.json, json document',
  };

  it('derives line height from font size', () => {
    const options = buildEditorOptions({
      ...input,
      settings: { ...DEFAULT_SETTINGS, fontSize: 20, lineHeight: 1.5 },
    });
    expect(options.lineHeight).toBe(30);
  });

  it('lets the profile veto a user preference but never the reverse', () => {
    const minimal = getMonacoProfile(50_000_000, 1);

    // Minimap on in settings, off in the profile -> off.
    const constrained = buildEditorOptions({
      ...input,
      settings: { ...DEFAULT_SETTINGS, minimap: true, wordWrap: true },
      profile: minimal,
    });
    expect(constrained.minimap?.enabled).toBe(false);
    expect(constrained.wordWrap).toBe('off');

    // Minimap off in settings, allowed by the profile -> still off.
    const preference = buildEditorOptions({
      ...input,
      settings: { ...DEFAULT_SETTINGS, minimap: false },
    });
    expect(preference.minimap?.enabled).toBe(false);
  });

  it('disables motion under prefers-reduced-motion', () => {
    const options = buildEditorOptions({ ...input, reducedMotion: true });
    expect(options.cursorBlinking).toBe('solid');
    expect(options.cursorSmoothCaretAnimation).toBe('off');
    expect(options.smoothScrolling).toBe(false);
  });

  it('stops auto-closing brackets while read-only', () => {
    expect(buildEditorOptions({ ...input, isReadonly: true }).autoClosingBrackets).toBe('never');
    expect(buildEditorOptions(input).autoClosingBrackets).toBe('languageDefined');
  });

  it('turns on bracket pair colourisation with bracket matching', () => {
    expect(buildEditorOptions(input).bracketPairColorization?.enabled).toBe(true);
    expect(
      buildEditorOptions({ ...input, profile: getMonacoProfile(50_000_000, 1) })
        .bracketPairColorization?.enabled,
    ).toBe(false);
  });

  it('never enables autocomplete — this is a viewer', () => {
    expect(buildEditorOptions(input).quickSuggestions).toBe(false);
  });

  it('lets Monaco observe its own container for resizes', () => {
    expect(buildEditorOptions(input).automaticLayout).toBe(true);
  });

  it('excludes model-owned keys from the updatable set', () => {
    const updatable = buildUpdatableOptions(input) as Record<string, unknown>;
    // These are model options; `editor.updateOptions` silently ignores them.
    expect(updatable.tabSize).toBeUndefined();
    expect(updatable.largeFileOptimizations).toBeUndefined();
    expect(updatable.fontSize).toBe(DEFAULT_SETTINGS.fontSize);
  });

  it('routes indentation through the model options', () => {
    expect(buildModelOptions(input).tabSize).toBe(DEFAULT_SETTINGS.tabSize);
    expect(buildModelOptions(input).insertSpaces).toBe(true);
  });
});

describe('errorMarkers', () => {
  const model = { getLineCount: () => 10, getLineMaxColumn: () => 40 };

  const diagnostic = (over: Partial<ValidationError> = {}): ValidationError => ({
    type: 'error',
    message: 'Something is wrong',
    line: 3,
    column: 5,
    ...over,
  });

  it('maps severity onto Monaco marker levels', () => {
    expect(toMarker(diagnostic({ type: 'error' }), 40).severity).toBe(8);
    expect(toMarker(diagnostic({ type: 'warning' }), 40).severity).toBe(4);
    expect(toMarker(diagnostic({ type: 'info' }), 40).severity).toBe(2);
  });

  it('spans the reported length', () => {
    const marker = toMarker(diagnostic({ length: 6 }), 40);
    expect(marker.startColumn).toBe(5);
    expect(marker.endColumn).toBe(11);
  });

  it('always spans at least one character', () => {
    const marker = toMarker(diagnostic({ length: 0 }), 40);
    expect(marker.endColumn).toBeGreaterThan(marker.startColumn);
  });

  it('clamps a span that would run past the end of the line', () => {
    const marker = toMarker(diagnostic({ column: 38, length: 100 }), 40);
    expect(marker.endColumn).toBeLessThanOrEqual(40);
  });

  it('clamps a line beyond the end of the document', () => {
    const markers = toMarkers([diagnostic({ line: 9999 })], model);
    expect(markers[0]?.startLineNumber).toBe(10);
  });

  it('carries the diagnostic code through for filtering', () => {
    expect(toMarker(diagnostic({ code: 'json.syntax' }), 40).code).toBe('json.syntax');
    expect(toMarker(diagnostic(), 40).code).toBeUndefined();
  });

  it('uses a namespaced marker owner', () => {
    expect(MARKER_OWNER).toBe('fileview');
  });
});

describe('toGlyphDecorations', () => {
  const diagnostic = (line: number, type: ValidationError['type']): ValidationError => ({
    type,
    message: `${type} on ${line}`,
    line,
    column: 1,
  });

  it('emits one glyph per affected line', () => {
    const decorations = toGlyphDecorations(
      [diagnostic(2, 'error'), diagnostic(2, 'warning'), diagnostic(5, 'warning')],
      10,
    );
    expect(decorations).toHaveLength(2);
  });

  it('shows the most severe diagnostic on a shared line', () => {
    const decorations = toGlyphDecorations([diagnostic(2, 'warning'), diagnostic(2, 'error')], 10);
    expect(decorations[0]?.options.glyphMarginClassName).toContain('error');
  });

  it('collects every message on the line into the hover', () => {
    const decorations = toGlyphDecorations([diagnostic(2, 'error'), diagnostic(2, 'warning')], 10);
    expect(decorations[0]?.options.glyphMarginHoverMessage).toHaveLength(2);
  });
});

describe('csv language definition', () => {
  it('tokenizes the header row separately from the data rows', () => {
    expect(csvTokenizer.tokenizer.root).toBeDefined();
    expect(csvTokenizer.tokenizer.data).toBeDefined();
  });

  it('treats a cell as the word unit', () => {
    const pattern = languageConfigurations.csv.wordPattern;
    expect(pattern).toBeDefined();
    expect('one,two'.match(pattern as RegExp)).toEqual(['one', 'two']);
  });
});

describe('languageConfigurations', () => {
  it('folds YAML and Markdown by indentation, not by brackets', () => {
    expect(languageConfigurations.yaml.folding?.offSide).toBe(true);
    expect(languageConfigurations.markdown.folding?.offSide).toBe(true);
    expect(languageConfigurations.json.folding?.offSide).toBe(false);
  });

  it('gives every format a comment style except CSV', () => {
    expect(languageConfigurations.json.comments).toBeDefined();
    expect(languageConfigurations.yaml.comments?.lineComment).toBe('#');
    expect(languageConfigurations.xml.comments?.blockComment).toEqual(['<!--', '-->']);
    expect(languageConfigurations.csv.comments).toBeUndefined();
  });

  it('does not auto-close Markdown emphasis markers', () => {
    // Auto-closing `*` would insert a stray asterisk in ordinary prose.
    const opens = languageConfigurations.markdown.autoClosingPairs?.map((pair) =>
      'open' in pair ? pair.open : pair[0],
    );
    expect(opens).not.toContain('*');
  });
});

describe('modelManager', () => {
  const disposals: string[] = [];

  function fakeMonaco() {
    const models = new Map<string, { dispose: () => void }>();
    return {
      models,
      api: {
        editor: {
          getModel: (uri: { toString: () => string }) => models.get(uri.toString()) ?? null,
          getModels: () => [...models.values()],
        },
        Uri: { parse: (value: string) => ({ toString: () => value }) },
      },
    };
  }

  beforeEach(() => {
    disposals.length = 0;
    resetModelRegistry();
  });

  it('tracks a URI per tab', () => {
    registerMonaco(fakeMonaco().api as never);

    expect(trackTabModel('t1', 'json')).toBe('file:///t1.json');
    expect(trackedModelCount()).toBe(1);
  });

  // Changing a tab's format changes its URI; the old model must not survive.
  it('disposes the previous model when a tab changes format', () => {
    const { models, api } = fakeMonaco();
    registerMonaco(api as never);

    const first = trackTabModel('t1', 'json');
    models.set(first, { dispose: () => disposals.push(first) });

    trackTabModel('t1', 'yaml');

    expect(disposals).toEqual([first]);
    expect(trackedModelCount()).toBe(1);
  });

  it('disposes the model when a tab closes', () => {
    const { models, api } = fakeMonaco();
    registerMonaco(api as never);

    const uri = trackTabModel('t1', 'json');
    models.set(uri, { dispose: () => disposals.push(uri) });

    disposeModelForTab('t1');

    expect(disposals).toEqual([uri]);
    expect(trackedModelCount()).toBe(0);
  });

  it('reconciles away models for tabs that no longer exist', () => {
    const { models, api } = fakeMonaco();
    registerMonaco(api as never);

    for (const id of ['a', 'b', 'c']) {
      const uri = trackTabModel(id, 'json');
      models.set(uri, { dispose: () => disposals.push(id) });
    }

    reconcileModels(['b']);

    expect(disposals.sort()).toEqual(['a', 'c']);
    expect(trackedModelCount()).toBe(1);
  });

  it('is inert before Monaco is registered', () => {
    resetModelRegistry();
    expect(() => {
      trackTabModel('t1', 'json');
      disposeModelForTab('t1');
      reconcileModels([]);
    }).not.toThrow();
  });

  it('survives a Monaco API that throws on an invalid URI', () => {
    registerMonaco({
      editor: {
        getModel: () => {
          throw new Error('bad uri');
        },
        getModels: () => [],
      },
      Uri: {
        parse: () => {
          throw new Error('bad uri');
        },
      },
    } as never);

    expect(() => trackTabModel('t1', 'json')).not.toThrow();
  });
});

describe('setModelMarkers integration shape', () => {
  it('produces markers Monaco will accept', () => {
    const model = { getLineCount: () => 5, getLineMaxColumn: () => 20 };
    const markers = toMarkers(
      [
        { type: 'error', message: 'a', line: 1, column: 1, length: 3 },
        { type: 'warning', message: 'b', line: 3, column: 2 },
      ],
      model,
    );

    for (const marker of markers) {
      expect(marker.startLineNumber).toBeGreaterThanOrEqual(1);
      expect(marker.startColumn).toBeGreaterThanOrEqual(1);
      expect(marker.endColumn).toBeGreaterThan(marker.startColumn);
      expect(marker.endLineNumber).toBe(marker.startLineNumber);
      expect(typeof marker.message).toBe('string');
    }

    expect(vi.isMockFunction(() => {})).toBe(false);
  });
});
