import { evaluateJsonPath, type JsonPathMatch } from '@/lib/formats/jsonPath';
import { rowsToDelimited, toRows } from '@/lib/table/tableAdapter';

export type FilterOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'not_contains'
  | 'greater_than'
  | 'less_than'
  | 'greater_than_or_equal'
  | 'less_than_or_equal'
  | 'between'
  | 'in'
  | 'not_in'
  | 'exists'
  | 'not_exists'
  | 'regex'
  | 'is_empty'
  | 'is_not_empty';

export interface FilterOperatorDescriptor {
  id: FilterOperator;
  label: string;
  /** How many value inputs the builder should show. */
  arity: 0 | 1 | 2;
}

export const FILTER_OPERATORS: FilterOperatorDescriptor[] = [
  { id: 'equals', label: 'equals', arity: 1 },
  { id: 'not_equals', label: 'does not equal', arity: 1 },
  { id: 'contains', label: 'contains', arity: 1 },
  { id: 'not_contains', label: 'does not contain', arity: 1 },
  { id: 'greater_than', label: 'is greater than', arity: 1 },
  { id: 'less_than', label: 'is less than', arity: 1 },
  { id: 'greater_than_or_equal', label: 'is at least', arity: 1 },
  { id: 'less_than_or_equal', label: 'is at most', arity: 1 },
  { id: 'between', label: 'is between', arity: 2 },
  { id: 'in', label: 'is one of', arity: 1 },
  { id: 'not_in', label: 'is not one of', arity: 1 },
  { id: 'exists', label: 'exists', arity: 0 },
  { id: 'not_exists', label: 'does not exist', arity: 0 },
  { id: 'regex', label: 'matches regex', arity: 1 },
  { id: 'is_empty', label: 'is empty', arity: 0 },
  { id: 'is_not_empty', label: 'is not empty', arity: 0 },
];

export interface QueryFilter {
  id: string;
  /** Dotted field path relative to each result, e.g. `user.age`. */
  field: string;
  operator: FilterOperator;
  value: string;
  /** Second operand, used by `between`. */
  value2?: string;
}

export interface QuerySort {
  field: string;
  direction: 'asc' | 'desc';
}

export interface Query {
  /** JSONPath selecting the rows to work on. */
  source: string;
  filters: QueryFilter[];
  /** Fields to keep in the output; empty means the whole value. */
  projections: string[];
  sort: QuerySort[];
  limit: number | null;
}

export const EMPTY_QUERY: Query = {
  source: '$',
  filters: [],
  projections: [],
  sort: [],
  limit: null,
};

export interface QueryResult {
  data: unknown[];
  /** Rows the JSONPath selected, before filtering. */
  total: number;
  /** Rows that survived the filters. */
  filtered: number;
  executionMs: number;
  path: string;
  error: string | null;
}

/**
 * Match ceiling for the query view.
 *
 * Higher than the editor-highlight default because a query answers "how many
 * of these match?", and a silently truncated count is a wrong answer.
 */
export const QUERY_MATCH_LIMIT = 50_000;

export const EMPTY_RESULT: QueryResult = {
  data: [],
  total: 0,
  filtered: 0,
  executionMs: 0,
  path: '$',
  error: null,
};

/** Read a dotted path out of a value: `a.b[0].c`. */
export function readField(value: unknown, field: string): unknown {
  const trimmed = field.trim();
  if (trimmed.length === 0 || trimmed === '@' || trimmed === '$') return value;

  const segments = trimmed
    .replace(/^[$@]\.?/, '')
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .filter((segment) => segment.length > 0);

  let current: unknown = value;
  for (const segment of segments) {
    if (current === null || current === undefined) return undefined;
    if (Array.isArray(current)) {
      const index = Number(segment);
      if (!Number.isInteger(index)) return undefined;
      current = current[index];
      continue;
    }
    if (typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[segment];
  }

  return current;
}

/**
 * Coerce a text operand for comparison against `sample`.
 *
 * The builder's value inputs are text boxes, so `"18"` has to become `18`
 * before `age > 18` can mean what the user intends — but only when the data on
 * the other side is actually a number, or `"9" > "10"` would compare as strings.
 */
function coerce(operand: string, sample: unknown): unknown {
  if (typeof sample === 'number') {
    const parsed = Number(operand);
    return Number.isNaN(parsed) ? operand : parsed;
  }
  if (typeof sample === 'boolean') return operand === 'true';
  if (sample === null && (operand === 'null' || operand === '')) return null;
  return operand;
}

function asText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return -1;
  if (b === null || b === undefined) return 1;

  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b);

  return asText(a).localeCompare(asText(b), undefined, { numeric: true, sensitivity: 'base' });
}

/** Split a comma-separated operand for the list operators. */
function splitList(operand: string): string[] {
  return operand
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

/** Evaluate one filter against one row. Never throws — a bad regex is `false`. */
export function matchesFilter(row: unknown, filter: QueryFilter): boolean {
  const actual = readField(row, filter.field);

  switch (filter.operator) {
    case 'exists':
      return actual !== undefined;
    case 'not_exists':
      return actual === undefined;
    case 'is_empty':
      return actual === null || actual === undefined || asText(actual).length === 0;
    case 'is_not_empty':
      return actual !== null && actual !== undefined && asText(actual).length > 0;
    case 'equals':
      return actual === coerce(filter.value, actual) || asText(actual) === filter.value;
    case 'not_equals':
      return !(actual === coerce(filter.value, actual) || asText(actual) === filter.value);
    case 'contains':
      return asText(actual).toLowerCase().includes(filter.value.toLowerCase());
    case 'not_contains':
      return !asText(actual).toLowerCase().includes(filter.value.toLowerCase());
    case 'greater_than':
      return compareValues(actual, coerce(filter.value, actual)) > 0;
    case 'less_than':
      return compareValues(actual, coerce(filter.value, actual)) < 0;
    case 'greater_than_or_equal':
      return compareValues(actual, coerce(filter.value, actual)) >= 0;
    case 'less_than_or_equal':
      return compareValues(actual, coerce(filter.value, actual)) <= 0;
    case 'between':
      return (
        compareValues(actual, coerce(filter.value, actual)) >= 0 &&
        compareValues(actual, coerce(filter.value2 ?? '', actual)) <= 0
      );
    case 'in':
      return splitList(filter.value).some((entry) => asText(actual) === entry);
    case 'not_in':
      return !splitList(filter.value).some((entry) => asText(actual) === entry);
    case 'regex':
      try {
        return new RegExp(filter.value).test(asText(actual));
      } catch {
        // An expression half-typed is not a match; the UI reports the error.
        return false;
      }
  }
}

/** Keep only the projected fields of each row. */
function project(row: unknown, fields: readonly string[]): unknown {
  if (fields.length === 0) return row;

  const result: Record<string, unknown> = {};
  for (const field of fields) {
    const value = readField(row, field);
    if (value !== undefined) result[field] = value;
  }
  return result;
}

/**
 * Run a query: JSONPath resolve → filter → sort → project → limit.
 *
 * Order matters. Filtering before sorting keeps the sort cheap, and projecting
 * before sorting would discard the fields the sort needs.
 */
export function runQuery(data: unknown, query: Query): QueryResult {
  const started = performance.now();

  const source = query.source.trim().length > 0 ? query.source.trim() : '$';
  const resolved = evaluateJsonPath(data, source, QUERY_MATCH_LIMIT);

  if (resolved.error) {
    return { ...EMPTY_RESULT, path: source, error: resolved.error };
  }

  // `$` selects the document itself; a list is what the pipeline works on.
  let rows: unknown[] = resolved.matches.map((match) => match.value);
  if (rows.length === 1 && Array.isArray(rows[0])) rows = rows[0] as unknown[];

  const total = rows.length;

  const active = query.filters.filter(
    (filter) =>
      filter.field.trim().length > 0 &&
      (filter.value.trim().length > 0 ||
        ['exists', 'not_exists', 'is_empty', 'is_not_empty'].includes(filter.operator)),
  );

  let output =
    active.length > 0 ? rows.filter((row) => active.every((f) => matchesFilter(row, f))) : rows;

  const filtered = output.length;

  const sorts = query.sort.filter((entry) => entry.field.trim().length > 0);
  if (sorts.length > 0) {
    output = [...output].sort((a, b) => {
      for (const entry of sorts) {
        const result = compareValues(readField(a, entry.field), readField(b, entry.field));
        if (result !== 0) return entry.direction === 'desc' ? -result : result;
      }
      return 0;
    });
  }

  const projections = query.projections.filter((field) => field.trim().length > 0);
  if (projections.length > 0) output = output.map((row) => project(row, projections));

  if (query.limit !== null && query.limit > 0) output = output.slice(0, query.limit);

  return {
    data: output,
    total,
    filtered,
    executionMs: performance.now() - started,
    path: source,
    error: null,
  };
}

/**
 * Field names available on the rows a JSONPath selects, for auto-complete.
 *
 * Sampling rather than scanning: after a few dozen rows the key set has
 * stabilised, and a 100k-row array would otherwise cost more than the query.
 */
export function suggestFields(data: unknown, source: string, sampleSize = 50): string[] {
  const resolved = evaluateJsonPath(data, source.trim().length > 0 ? source.trim() : '$');
  if (resolved.error) return [];

  let rows: unknown[] = resolved.matches.map((match) => match.value);
  if (rows.length === 1 && Array.isArray(rows[0])) rows = rows[0] as unknown[];

  const fields = new Set<string>();

  for (const row of rows.slice(0, sampleSize)) {
    if (row === null || typeof row !== 'object' || Array.isArray(row)) continue;
    for (const [key, value] of Object.entries(row as Record<string, unknown>)) {
      fields.add(key);
      // One level of nesting covers the common `user.name` case without
      // exploding the suggestion list on deeply nested documents.
      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        for (const nested of Object.keys(value as Record<string, unknown>)) {
          fields.add(`${key}.${nested}`);
        }
      }
    }
  }

  return [...fields].sort((a, b) => a.localeCompare(b));
}

/** JSONPath fragments to offer while the user is typing an expression. */
export function suggestPaths(data: unknown, expression: string): string[] {
  const trimmed = expression.trim();
  // Complete the segment being typed, so `$.us` suggests `$.users`.
  const lastDot = trimmed.lastIndexOf('.');
  const prefix = lastDot > 0 ? trimmed.slice(0, lastDot) : '$';
  const partial = lastDot > 0 ? trimmed.slice(lastDot + 1).toLowerCase() : '';

  return suggestFields(data, prefix, 30)
    .filter((field) => !field.includes('.') && field.toLowerCase().startsWith(partial))
    .slice(0, 12)
    .map((field) => `${prefix === '$' ? '$' : prefix}.${field}`);
}

/** Serialise results for the "Export as JSON" action. */
export function resultsToJson(result: QueryResult, indent = 2): string {
  return `${JSON.stringify(result.data, null, indent)}\n`;
}

/** Serialise results for the "Export as CSV" action. */
export function resultsToCsv(result: QueryResult): string {
  const rows = toRows(result.data);
  if (rows.length === 0) {
    throw new Error('These results are not tabular, so they cannot be written as CSV.');
  }
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  return rowsToDelimited(rows, columns, ',');
}

/**
 * Encode a query for sharing as a URL fragment.
 *
 * Base64 of the JSON, made URL-safe. The whole query travels in the link rather
 * than in a server-side record, which is the only option for an app that never
 * sends a file anywhere.
 */
export function encodeQuery(query: Query): string {
  const json = JSON.stringify(query);
  const base64 = btoa(unescape(encodeURIComponent(json)));
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeQuery(encoded: string): Query | null {
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const json = decodeURIComponent(escape(atob(padded)));
    const parsed = JSON.parse(json) as Partial<Query>;

    if (typeof parsed.source !== 'string') return null;

    return {
      source: parsed.source,
      filters: Array.isArray(parsed.filters) ? parsed.filters : [],
      projections: Array.isArray(parsed.projections) ? parsed.projections : [],
      sort: Array.isArray(parsed.sort) ? parsed.sort : [],
      limit: typeof parsed.limit === 'number' ? parsed.limit : null,
    };
  } catch {
    return null;
  }
}

export type { JsonPathMatch };
