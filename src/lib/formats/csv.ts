import Papa from 'papaparse';
import type { ParseResult, ValidationError } from '@/types/file';
import { countLines } from './position';

export interface CsvData {
  /** Column headers, in document order. */
  headers: string[];
  /** Row objects keyed by header. */
  rows: Record<string, unknown>[];
  /** The delimiter Papa Parse settled on. */
  delimiter: string;
  rowCount: number;
  columnCount: number;
}

/**
 * Papa reports row indices 0-based and excluding the header line; the editor
 * needs 1-based absolute line numbers.
 */
function toValidationError(error: Papa.ParseError, hasHeader: boolean): ValidationError {
  const dataRow = error.row ?? 0;
  const line = dataRow + (hasHeader ? 2 : 1);

  return {
    // Only malformed quoting is a hard error. A ragged row is still renderable,
    // and Papa's `Delimiter` entry is advisory ("defaulted to ','") rather than
    // a failure — treating it as an error would suppress every later semantic
    // check on any file whose dialect could not be sniffed confidently.
    type: error.type === 'Quotes' ? 'error' : 'warning',
    message: error.message,
    line,
    column: 1,
    code: `csv.${error.code?.toLowerCase() ?? 'error'}`,
  };
}

export function parseCSV(content: string): ParseResult<CsvData> {
  const start = performance.now();

  const metadata = () => ({
    lineCount: countLines(content),
    charCount: content.length,
    format: 'csv' as const,
    parseTime: performance.now() - start,
  });

  if (content.trim().length === 0) {
    return { data: null, errors: [], warnings: [], metadata: metadata() };
  }

  const result = Papa.parse<Record<string, unknown>>(content, {
    header: true,
    skipEmptyLines: 'greedy',
    dynamicTyping: true,
    // Empty string lets Papa auto-detect , ; \t | from the first rows.
    delimiter: '',
    transformHeader: (header, index) => {
      const trimmed = header.trim();
      // Unnamed columns still need a stable key for the table view.
      return trimmed.length > 0 ? trimmed : `column_${index + 1}`;
    },
  });

  const diagnostics = result.errors.map((error) => toValidationError(error, true));
  const errors = diagnostics.filter((d) => d.type === 'error');
  const warnings = diagnostics.filter((d) => d.type !== 'error');

  const headers = result.meta.fields ?? [];
  const rows = result.data;

  return {
    data: {
      headers,
      rows,
      delimiter: result.meta.delimiter,
      rowCount: rows.length,
      columnCount: headers.length,
    },
    errors,
    warnings,
    metadata: metadata(),
  };
}

/** Serialise rows back to CSV (used by the export actions). */
export function toCSV(rows: unknown[], headers?: string[]): string {
  return Papa.unparse(rows, {
    ...(headers ? { columns: headers } : {}),
    newline: '\n',
  });
}
