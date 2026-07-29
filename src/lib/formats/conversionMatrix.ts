// Relative rather than aliased: this module is also imported by
// `vite.config.ts` to generate the conversion landing pages, and the build
// config is resolved before the `@` alias exists.
import { FILE_FORMATS, type FileFormat } from '../../types/file';

export interface ConversionInfo {
  from: FileFormat;
  to: FileFormat;
  /** True when a round trip returns the original data (not the original text). */
  lossless: boolean;
  notes: string;
}

/**
 * What survives a cross-format conversion.
 *
 * Recorded here in Phase 2 so the Phase 4 conversion UI can warn *before* a
 * user converts, rather than after they notice something is missing.
 * "Lossless" refers to the data, never the formatting: comments, key order in
 * some parsers, and whitespace are lost by every conversion.
 */
export const CONVERSION_MATRIX: readonly ConversionInfo[] = [
  // --- From JSON ---
  {
    from: 'json',
    to: 'yaml',
    lossless: false,
    notes:
      'Integers beyond 2^53 lose precision, and there is no YAML spelling for Infinity or NaN.',
  },
  {
    from: 'json',
    to: 'xml',
    lossless: false,
    notes:
      'XML needs a single root element, and has no native array — repeated elements are an approximation.',
  },
  {
    from: 'json',
    to: 'csv',
    lossless: false,
    notes:
      'Only an array of flat objects converts cleanly; nested values are flattened or dropped.',
  },
  {
    from: 'json',
    to: 'markdown',
    lossless: false,
    notes: 'Produces a table for arrays of objects. Everything else becomes a fenced code block.',
  },

  // --- From YAML ---
  {
    from: 'yaml',
    to: 'json',
    lossless: true,
    notes: 'Anchors are expanded to their values and comments are dropped; the data is preserved.',
  },
  {
    from: 'yaml',
    to: 'xml',
    lossless: false,
    notes: 'Inherits every JSON-to-XML limitation, and anchors are expanded first.',
  },
  {
    from: 'yaml',
    to: 'csv',
    lossless: false,
    notes: 'Only a sequence of flat mappings converts cleanly.',
  },
  {
    from: 'yaml',
    to: 'markdown',
    lossless: false,
    notes: 'Produces a table for a sequence of flat mappings.',
  },

  // --- From XML ---
  {
    from: 'xml',
    to: 'json',
    lossless: false,
    notes:
      'Attributes and child elements collapse into one namespace (prefixed "@_"), and element order is not preserved.',
  },
  {
    from: 'xml',
    to: 'yaml',
    lossless: false,
    notes: 'Same limitations as XML to JSON.',
  },
  {
    from: 'xml',
    to: 'csv',
    lossless: false,
    notes: 'Only a flat list of repeated elements converts cleanly.',
  },
  {
    from: 'xml',
    to: 'markdown',
    lossless: false,
    notes: 'Produces a table for a flat list of repeated elements.',
  },

  // --- From CSV ---
  {
    from: 'csv',
    to: 'json',
    lossless: true,
    notes: 'Each row becomes an object keyed by the header. Types are inferred from the values.',
  },
  {
    from: 'csv',
    to: 'yaml',
    lossless: true,
    notes: 'Each row becomes a mapping in a sequence.',
  },
  {
    from: 'csv',
    to: 'xml',
    lossless: false,
    notes:
      'Rows are wrapped in a generated element name; headers that are not valid names are rewritten.',
  },
  {
    from: 'csv',
    to: 'markdown',
    lossless: true,
    notes: 'A clean table conversion. Pipes in cell values are escaped.',
  },

  // --- From Markdown ---
  {
    from: 'markdown',
    to: 'csv',
    lossless: false,
    notes: 'Converts the tables only — prose, headings and code blocks are not represented.',
  },
  {
    from: 'markdown',
    to: 'json',
    lossless: false,
    notes: 'Converts the tables to arrays of objects; the rest of the document is not represented.',
  },
  {
    from: 'markdown',
    to: 'yaml',
    lossless: false,
    notes: 'Converts the tables to sequences of mappings.',
  },
  {
    from: 'markdown',
    to: 'xml',
    lossless: false,
    notes: 'Converts the tables to repeated row elements.',
  },
];

export function getConversion(from: FileFormat, to: FileFormat): ConversionInfo | null {
  if (from === to) {
    return { from, to, lossless: true, notes: 'Same format — nothing changes.' };
  }
  return CONVERSION_MATRIX.find((entry) => entry.from === from && entry.to === to) ?? null;
}

export function canConvert(from: FileFormat, to: FileFormat): boolean {
  return getConversion(from, to) !== null;
}

/** Every format `from` can be converted to. */
export function conversionTargets(from: FileFormat): FileFormat[] {
  return FILE_FORMATS.filter((to) => to !== from && canConvert(from, to));
}
