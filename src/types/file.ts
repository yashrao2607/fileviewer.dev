/**
 * Core file domain types.
 *
 * These describe everything the app knows about an opened file: its detected
 * format and encoding, its raw text, and the result of parsing it.
 */

/** The five formats fileviewer.dev understands. */
export const FILE_FORMATS = ['json', 'yaml', 'xml', 'csv', 'markdown'] as const;

export type FileFormat = (typeof FILE_FORMATS)[number];

export type DetectedEncoding = 'utf-8' | 'utf-16le' | 'utf-16be' | 'latin-1' | 'windows-1252';

export interface EncodingResult {
  encoding: DetectedEncoding;
  /** 0-100. 100 means a byte-order mark proved the encoding. */
  confidence: number;
  decoded: string;
  byteOrderMark: boolean;
}

export type DetectionMethod = 'extension' | 'content' | 'both' | 'fallback';

export interface DetectionResult {
  format: FileFormat;
  /** 0-1 — how sure we are. Below `LOW_CONFIDENCE` the UI offers a format picker. */
  confidence: number;
  method: DetectionMethod;
  /** Set when the extension and the content disagree, so the UI can warn. */
  conflict?: {
    fromExtension: FileFormat;
    fromContent: FileFormat;
  };
}

export type ValidationSeverity = 'error' | 'warning' | 'info';

export interface ValidationError {
  type: ValidationSeverity;
  message: string;
  /** 1-based line number. */
  line: number;
  /** 1-based column number. */
  column: number;
  /** 0-based character offset into the source. */
  position?: number;
  /** Length of the offending span, for squiggle rendering. */
  length?: number;
  /** Stable code for i18n / filtering, e.g. `json.syntax`. */
  code?: string;
}

export interface ParseMetadata {
  lineCount: number;
  charCount: number;
  format: FileFormat;
  /** Milliseconds spent parsing. */
  parseTime: number;
  /** True when the content was auto-repaired to produce `data`. */
  repaired?: boolean;
}

export interface ParseResult<T = unknown> {
  data: T | null;
  errors: ValidationError[];
  warnings: ValidationError[];
  metadata: ParseMetadata;
}

export interface FileTab {
  /** Stable unique id (crypto.randomUUID). */
  id: string;
  name: string;
  /** Origin path or URL, when the source exposed one. */
  path?: string;
  format: FileFormat;
  content: string;
  /** Content as first loaded — used for dirty detection and revert. */
  originalContent: string;
  isDirty: boolean;
  /** Size in bytes of the decoded content. */
  size: number;
  encoding?: DetectedEncoding;
  /** Confidence of the format detection that produced `format`. */
  formatConfidence: number;
  parseResult?: ParseResult;
  createdAt: number;
  updatedAt: number;
}

export type FileSource =
  | { type: 'drag-drop'; file: File }
  | { type: 'browse'; file: File }
  | { type: 'paste'; content: string; name?: string; format?: FileFormat }
  | { type: 'url'; url: string }
  | { type: 'sample'; sampleId: string };

/** Human-facing metadata for a format, used by badges, icons and pickers. */
export interface FormatDescriptor {
  id: FileFormat;
  label: string;
  extensions: string[];
  mimeTypes: string[];
  /** Monaco language id used in Phase 1. */
  monacoLanguage: string;
  /** Tailwind-safe CSS custom property name for the accent colour. */
  colorVar: string;
}
