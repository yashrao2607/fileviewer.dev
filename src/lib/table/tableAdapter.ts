import type { CsvData } from '@/lib/formats/csv';

export type InferredDataType = 'string' | 'number' | 'boolean' | 'date' | 'object' | 'unknown';

export interface TableColumn {
  id: string;
  header: string;
  dataType: InferredDataType;
  width: number;
  minWidth: number;
  maxWidth: number;
  align: 'left' | 'right' | 'center';
}

/** Rows sampled when inferring a column's type. */
const TYPE_SAMPLE_SIZE = 200;

/**
 * Coerce a parsed document into table rows.
 *
 * CSV arrives as `{ headers, rows }` from Papa Parse; JSON and YAML are
 * tabular only when they are an array of objects. Anything else has no
 * row/column reading, and saying so is better than inventing one.
 */
export function toRows(data: unknown): Record<string, unknown>[] {
  if (data === null || data === undefined) return [];

  // CSV parse result.
  if (typeof data === 'object' && !Array.isArray(data) && 'rows' in data && 'headers' in data) {
    const csv = data as CsvData;
    return Array.isArray(csv.rows) ? csv.rows : [];
  }

  if (Array.isArray(data)) {
    // An array of primitives is still tabular — as a single-column table.
    if (data.every((item) => item === null || typeof item !== 'object')) {
      return data.map((value) => ({ value }));
    }
    return data.filter((item): item is Record<string, unknown> => {
      return item !== null && typeof item === 'object' && !Array.isArray(item);
    });
  }

  // Look through single-key wrappers for the list inside.
  //
  // This is what an XML list is: the format requires one root element, so
  // `<rows><row/><row/></rows>` parses to `{ rows: { row: [...] } }`. Without
  // this, every XML document — the shape XML exports actually take — was
  // reported as non-tabular, so the table view refused it and XML-to-CSV failed
  // outright while the docs claimed a flat list of repeated elements converts.
  //
  // Restricted to a *single* key at each level, and to two levels, because that
  // is where the reading is unambiguous. An object with two keys gives no reason
  // to prefer one as the table, and guessing there would be worse than refusing.
  const unwrapped = unwrapSingleKey(data, 2);
  return unwrapped === undefined ? [] : toRows(unwrapped);
}

/** Descend through up to `depth` single-key objects, returning the array found. */
function unwrapSingleKey(value: unknown, depth: number): unknown {
  if (depth === 0 || value === null || typeof value !== 'object' || Array.isArray(value)) {
    return undefined;
  }

  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length !== 1) return undefined;

  const inner = entries[0]?.[1];
  if (Array.isArray(inner)) return inner;

  return unwrapSingleKey(inner, depth - 1);
}

/** Whether a document has a sensible table representation at all. */
export function isTabular(data: unknown): boolean {
  return toRows(data).length > 0;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}|$)/;
const BOOLEAN_WORDS = new Set(['true', 'false']);

/**
 * Infer a column's type from sampled values.
 *
 * Ordered most specific first, and every check requires *all* sampled values
 * to agree: one stray "N/A" in a numeric column makes it a string column,
 * which is correct — sorting it numerically would be a lie.
 */
export function inferColumnType(values: readonly unknown[]): InferredDataType {
  const present = values.filter((value) => value !== null && value !== undefined && value !== '');
  if (present.length === 0) return 'unknown';

  if (present.every((value) => typeof value === 'object')) return 'object';

  if (present.every((value) => typeof value === 'boolean')) return 'boolean';
  if (
    present.every(
      (value) => typeof value === 'string' && BOOLEAN_WORDS.has(value.trim().toLowerCase()),
    )
  ) {
    return 'boolean';
  }

  // Dates before numbers: "2024" alone is a number, but "2024-01-15" is not.
  if (present.every((value) => typeof value === 'string' && ISO_DATE.test(value.trim()))) {
    return 'date';
  }

  if (
    present.every((value) => {
      if (typeof value === 'number') return Number.isFinite(value);
      if (typeof value !== 'string') return false;
      const trimmed = value.trim();
      return trimmed.length > 0 && Number.isFinite(Number(trimmed));
    })
  ) {
    return 'number';
  }

  return 'string';
}

function defaultWidth(header: string, type: InferredDataType): number {
  if (type === 'boolean') return 90;
  if (type === 'number') return 120;
  if (type === 'date') return 170;
  // Roughly the header width, bounded so one long name cannot dominate.
  return Math.max(110, Math.min(header.length * 9 + 40, 320));
}

/**
 * Derive columns from the data.
 *
 * Keys are unioned across rows rather than taken from the first row: JSON
 * arrays routinely have optional fields, and a column that only appears
 * halfway down the file still needs to exist.
 */
export function detectColumns(
  rows: readonly Record<string, unknown>[],
  preferredOrder?: readonly string[],
): TableColumn[] {
  if (rows.length === 0) return [];

  const keys: string[] = [];
  const seen = new Set<string>();

  for (const key of preferredOrder ?? []) {
    if (!seen.has(key)) {
      seen.add(key);
      keys.push(key);
    }
  }

  for (const row of rows.slice(0, TYPE_SAMPLE_SIZE)) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        keys.push(key);
      }
    }
  }

  return keys.map((key) => {
    const sample = rows.slice(0, TYPE_SAMPLE_SIZE).map((row) => row[key]);
    const dataType = inferColumnType(sample);

    return {
      id: key,
      header: key,
      dataType,
      width: defaultWidth(key, dataType),
      minWidth: 60,
      maxWidth: 600,
      align: dataType === 'number' ? 'right' : 'left',
    };
  });
}

export interface TableStrategy {
  virtualize: boolean;
  paginate: boolean;
  /** Warn the user that the dataset is large enough to affect responsiveness. */
  warn: boolean;
  pageSize: number;
}

export const TABLE_THRESHOLDS = {
  virtualizeCells: 10_000,
  paginateCells: 500_000,
  warnCells: 10_000_000,
} as const;

/**
 * Choose rendering tactics from the dataset size.
 * Cells, not rows: 200 rows × 300 columns is as heavy as 60,000 × 1.
 */
export function determineTableStrategy(rowCount: number, columnCount: number): TableStrategy {
  const cells = rowCount * Math.max(1, columnCount);

  if (cells < TABLE_THRESHOLDS.virtualizeCells) {
    return { virtualize: false, paginate: false, warn: false, pageSize: rowCount };
  }
  if (cells < TABLE_THRESHOLDS.paginateCells) {
    return { virtualize: true, paginate: false, warn: false, pageSize: rowCount };
  }
  if (cells < TABLE_THRESHOLDS.warnCells) {
    return { virtualize: true, paginate: true, warn: false, pageSize: 1_000 };
  }
  return { virtualize: true, paginate: true, warn: true, pageSize: 500 };
}

/** Render a cell value as text, for display, copying and searching. */
export function cellToText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return Array.isArray(value) ? '[…]' : '{…}';
  return String(value);
}

/** Serialise rows to a delimited string, for copy-as-CSV/TSV. */
export function rowsToDelimited(
  rows: readonly Record<string, unknown>[],
  columns: readonly string[],
  delimiter: string,
): string {
  const escapeField = (value: unknown): string => {
    const text = value === null || value === undefined ? '' : String(value);
    // Quote only when the dialect requires it, so numbers stay numbers.
    return /["\n\r]/.test(text) || text.includes(delimiter)
      ? `"${text.replace(/"/g, '""')}"`
      : text;
  };

  const lines = [columns.join(delimiter)];
  for (const row of rows) {
    lines.push(columns.map((column) => escapeField(row[column])).join(delimiter));
  }
  return lines.join('\n');
}
