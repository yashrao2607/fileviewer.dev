import { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';

import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
import JsonWorker from 'monaco-editor/languages/features/json/json.worker?worker';
import { registerMonacoThemeApplier } from '@/hooks/useCustomTheme';
import { CSV_LANGUAGE_ID, csvLanguageRegistration, csvTokenizer } from '@/lib/editor/csvLanguage';
import { languageConfigurations } from '@/lib/editor/languageFeatures';
import { registerMonaco } from '@/lib/editor/modelManager';
import { CUSTOM_MONACO_THEME_ID, toMonacoTheme } from '@/lib/themes/themeEngine';
import { MONACO_THEME_IDS, MONACO_THEMES } from '@/styles/monaco-themes';
import type { FileFormat } from '@/types/file';

/**
 * Monaco bootstrap.
 *
 * Monaco is bundled from node_modules rather than fetched from a CDN: the app
 * keeps working offline, no third-party origin is needed in the CSP, and the
 * version is pinned by the lockfile.
 *
 * The package entry point is used deliberately. Monaco registers its languages
 * through lazy loaders, so the ~80 registrations cost only their stubs; a
 * language's tokenizer is fetched the first time a model uses it. The whole
 * module lands in its own chunk (see `manualChunks` in vite.config.ts) and is
 * imported lazily by `EditorView`, so the empty state never downloads it.
 */

let initialised = false;

/**
 * Monaco reads `globalThis.MonacoEnvironment` to construct its workers.
 * Vite's `?worker` imports give us bundled, same-origin worker constructors,
 * which satisfies the `worker-src 'self' blob:` CSP directive.
 */
function installWorkerEnvironment(): void {
  const environment: monaco.Environment = {
    getWorker(_workerId: string, label: string) {
      // JSON is the only language service bundled; every other model uses the
      // generic editor worker for diffing and basic text operations.
      if (label === 'json') return new JsonWorker();
      return new EditorWorker();
    },
  };

  (globalThis as typeof globalThis & { MonacoEnvironment?: monaco.Environment }).MonacoEnvironment =
    environment;
}

/** Register the CSV language, which Monaco does not ship. */
function registerCsvLanguage(): void {
  const alreadyRegistered = monaco.languages
    .getLanguages()
    .some((language) => language.id === CSV_LANGUAGE_ID);
  if (alreadyRegistered) return;

  monaco.languages.register(csvLanguageRegistration);
  monaco.languages.setMonarchTokensProvider(CSV_LANGUAGE_ID, csvTokenizer);
}

/**
 * Apply per-format editor behaviour: folding strategy, bracket pairs,
 * auto-closing, comment toggling and indentation rules.
 */
function applyLanguageConfigurations(): void {
  for (const [format, configuration] of Object.entries(languageConfigurations)) {
    const languageId =
      format === 'csv'
        ? CSV_LANGUAGE_ID
        : (format as Exclude<FileFormat, 'csv'>) === 'markdown'
          ? 'markdown'
          : format;

    monaco.languages.setLanguageConfiguration(languageId, configuration);
  }
}

/**
 * Register themes, languages and diagnostics, then hand our bundled Monaco to
 * `@monaco-editor/react`. Idempotent — safe to call from every editor mount.
 */
export function setupMonaco(): typeof monaco {
  if (initialised) return monaco;

  installWorkerEnvironment();

  monaco.editor.defineTheme(MONACO_THEME_IDS.dark, MONACO_THEMES.dark);
  monaco.editor.defineTheme(MONACO_THEME_IDS.light, MONACO_THEMES.light);

  registerCsvLanguage();
  applyLanguageConfigurations();

  // Monaco's own JSON diagnostics are disabled: our parser reports richer,
  // format-consistent errors, and two sets of squiggles on the same line would
  // duplicate every message. Schema *requests* are off regardless — fetching a
  // remote schema would turn opening a local file into a network call.
  monaco.json.jsonDefaults.setDiagnosticsOptions({
    validate: false,
    allowComments: true,
    enableSchemaRequest: false,
    schemas: [],
  });

  loader.config({ monaco });
  registerMonaco(monaco);

  // Custom themes reach Monaco through a callback rather than an import, so
  // the theming layer never pulls the editor into the app shell's chunk.
  registerMonacoThemeApplier((theme) => {
    monaco.editor.defineTheme(CUSTOM_MONACO_THEME_ID, toMonacoTheme(theme));
    monaco.editor.setTheme(CUSTOM_MONACO_THEME_ID);
  });

  initialised = true;
  return monaco;
}

export { monaco };
