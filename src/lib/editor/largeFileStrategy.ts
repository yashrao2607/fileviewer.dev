export type QualityProfileName = 'full' | 'reduced' | 'minimal';

export interface MonacoQualityProfile {
  name: QualityProfileName;
  syntaxHighlighting: boolean;
  folding: boolean;
  bracketMatching: boolean;
  wordWrap: boolean;
  minimap: boolean;
  glyphMargin: boolean;
  occurrencesHighlight: boolean;
  hover: boolean;
  suggestOnTriggerCharacters: boolean;
  renderWhitespace: 'all' | 'selection' | 'boundary' | 'none';
  maxTokenizationLineLength: number;
  /** Only render the first N characters of a very long line. */
  stopRenderingLineAfter: number;
  largeFileOptimizations: boolean;
  /** Whether structural validation should run at all at this size. */
  validation: boolean;
  /** Shown to the user when the profile is not `full`. */
  notice: string | null;
}

/** Boundaries between profiles, exported so tests and the UI agree on them. */
export const PROFILE_THRESHOLDS = {
  reducedBytes: 500_000,
  reducedLines: 5_000,
  minimalBytes: 10_000_000,
  minimalLines: 50_000,
} as const;

const FULL: MonacoQualityProfile = {
  name: 'full',
  syntaxHighlighting: true,
  folding: true,
  bracketMatching: true,
  wordWrap: true,
  minimap: true,
  glyphMargin: true,
  occurrencesHighlight: true,
  hover: true,
  suggestOnTriggerCharacters: true,
  renderWhitespace: 'selection',
  maxTokenizationLineLength: 20_000,
  stopRenderingLineAfter: 10_000,
  largeFileOptimizations: false,
  validation: true,
  notice: null,
};

const REDUCED: MonacoQualityProfile = {
  name: 'reduced',
  syntaxHighlighting: true,
  folding: true,
  bracketMatching: true,
  wordWrap: false,
  minimap: false,
  glyphMargin: true,
  occurrencesHighlight: false,
  hover: true,
  suggestOnTriggerCharacters: false,
  renderWhitespace: 'none',
  maxTokenizationLineLength: 10_000,
  stopRenderingLineAfter: 5_000,
  largeFileOptimizations: true,
  validation: true,
  notice: 'Large file — minimap and word wrap are off to keep editing responsive.',
};

const MINIMAL: MonacoQualityProfile = {
  name: 'minimal',
  syntaxHighlighting: false,
  folding: false,
  bracketMatching: false,
  wordWrap: false,
  minimap: false,
  glyphMargin: false,
  occurrencesHighlight: false,
  hover: false,
  suggestOnTriggerCharacters: false,
  renderWhitespace: 'none',
  maxTokenizationLineLength: 1_000,
  stopRenderingLineAfter: 2_000,
  largeFileOptimizations: true,
  validation: false,
  notice:
    'Very large file — syntax highlighting and validation are off. Tree and Table views handle this size better.',
};

/**
 * Choose an editor quality profile for a document.
 *
 * Monaco degrades badly past a few megabytes, so features are dropped in tiers
 * rather than letting the editor become unresponsive. Both size *and* line
 * count matter: a 200 KB single-line JSON blob is as hard to tokenize as a
 * multi-megabyte file.
 */
export function getMonacoProfile(byteSize: number, lineCount: number): MonacoQualityProfile {
  if (byteSize >= PROFILE_THRESHOLDS.minimalBytes || lineCount >= PROFILE_THRESHOLDS.minimalLines) {
    return MINIMAL;
  }
  if (byteSize >= PROFILE_THRESHOLDS.reducedBytes || lineCount >= PROFILE_THRESHOLDS.reducedLines) {
    return REDUCED;
  }
  return FULL;
}

/**
 * The language Monaco should use for a document.
 * The minimal profile falls back to plaintext, which skips tokenization
 * entirely — the single biggest win on a very large file.
 */
export function effectiveLanguage(language: string, profile: MonacoQualityProfile): string {
  return profile.syntaxHighlighting ? language : 'plaintext';
}
