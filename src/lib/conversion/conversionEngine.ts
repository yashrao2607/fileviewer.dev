import Papa from 'papaparse';
import { parse as parseYamlText, stringify as stringifyYaml } from 'yaml';
import { getConversion } from '@/lib/formats/conversionMatrix';
import { type CsvData, parseCSV } from '@/lib/formats/csv';
import { extractTables } from '@/lib/formats/markdownUtils';
import { parseXML, toXML, toXmlName } from '@/lib/formats/xml';
import { toRows } from '@/lib/table/tableAdapter';
import type { FileFormat } from '@/types/file';

export interface ConversionOptions {
  indent: number;
  sortKeys: boolean;
  includeNulls: boolean;
  rootElementName: string;
  /** Element name wrapping each row when converting a list to XML. */
  rowElementName: string;
}

export const DEFAULT_CONVERSION_OPTIONS: ConversionOptions = {
  indent: 2,
  sortKeys: false,
  includeNulls: true,
  rootElementName: 'root',
  rowElementName: 'row',
};

export type ConversionWarningType =
  | 'structure'
  | 'type-coercion'
  | 'null-handling'
  | 'flattening'
  | 'unsupported';

export interface ConversionWarning {
  type: ConversionWarningType;
  message: string;
  /** Where in the document, when it can be pinned down. */
  location?: string;
}

export interface LossReport {
  isLossless: boolean;
  /** What the target format cannot represent. */
  notes: string;
  lostItems: { path: string; detail: string }[];
}

export interface ConversionResult {
  success: boolean;
  output: string | null;
  warnings: ConversionWarning[];
  errors: string[];
  lossReport: LossReport;
  performance: { parseMs: number; transformMs: number; serializeMs: number; totalMs: number };
}

/** Every distinct object key in a structure, at any depth. */
function collectKeys(value: unknown, into = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, into);
    return into;
  }
  if (value === null || typeof value !== 'object') return into;

  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    into.add(key);
    collectKeys(nested, into);
  }
  return into;
}

/** Sort object keys recursively, so a converted file diffs cleanly. */
function sortDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortDeep);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, entry]) => [key, sortDeep(entry)]),
    );
  }
  return value;
}

function stripNulls(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripNulls);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, entry]) => entry !== null && entry !== undefined)
        .map(([key, entry]) => [key, stripNulls(entry)]),
    );
  }
  return value;
}

/**
 * Parse any supported format into the intermediate representation.
 *
 * Everything routes through plain JavaScript values. With five formats, direct
 * transformers would be twenty pairs; a hub is five readers and five writers,
 * and every pair behaves consistently because they share the middle.
 */
export function parseToIR(
  content: string,
  format: FileFormat,
): { data: unknown; warnings: ConversionWarning[] } {
  const warnings: ConversionWarning[] = [];

  switch (format) {
    case 'json':
      return { data: JSON.parse(content), warnings };

    case 'yaml': {
      const data = parseYamlText(content, { maxAliasCount: 100, merge: true });
      if (/(^|\s)&[A-Za-z0-9_]/.test(content)) {
        warnings.push({
          type: 'structure',
          message:
            'YAML anchors were expanded to their values; the references themselves are lost.',
        });
      }
      return { data, warnings };
    }

    case 'xml': {
      const result = parseXML(content);
      if (result.errors.length > 0) {
        throw new Error(result.errors[0]?.message ?? 'The XML is not well-formed.');
      }
      warnings.push({
        type: 'structure',
        message: 'XML attributes are folded into the same namespace as elements, prefixed "@_".',
      });
      return { data: result.data, warnings };
    }

    case 'csv': {
      const result = parseCSV(content);
      const csv = result.data as CsvData | null;
      if (!csv) throw new Error('The CSV has no rows to convert.');
      return { data: csv.rows, warnings };
    }

    case 'markdown': {
      const tables = extractTables(content);
      if (tables.length === 0) {
        throw new Error('This document has no table to convert. Only Markdown tables convert.');
      }
      if (tables.length > 1) {
        warnings.push({
          type: 'structure',
          message: `Only the first of ${tables.length} tables was converted.`,
        });
      }
      warnings.push({
        type: 'structure',
        message: 'Prose, headings and code blocks are not represented in the output.',
      });

      const table = tables[0] as (typeof tables)[number];
      const rows = table.rows.map((row) => {
        const record: Record<string, unknown> = {};
        table.headers.forEach((header, index) => {
          record[header.length > 0 ? header : `column_${index + 1}`] = row[index] ?? '';
        });
        return record;
      });
      return { data: rows, warnings };
    }
  }
}

/** Flatten one level of nesting so a record can become a CSV row. */
function flattenRecord(
  row: Record<string, unknown>,
  warnings: ConversionWarning[],
  rowIndex: number,
): Record<string, unknown> {
  const flat: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(row)) {
    if (value !== null && typeof value === 'object') {
      // A table cell holds one value; nesting is serialised rather than lost.
      flat[key] = JSON.stringify(value);
      warnings.push({
        type: 'flattening',
        message: `"${key}" holds a nested value; it was serialised as JSON text.`,
        location: `row ${rowIndex + 1}`,
      });
      continue;
    }
    flat[key] = value;
  }

  return flat;
}

/** Serialise the IR into the target format. */
export function serialiseFromIR(
  data: unknown,
  format: FileFormat,
  options: ConversionOptions,
  warnings: ConversionWarning[],
): string {
  switch (format) {
    case 'json':
      return `${JSON.stringify(data, null, options.indent)}\n`;

    case 'yaml':
      return stringifyYaml(data, { indent: options.indent, lineWidth: 0 });

    case 'xml': {
      // XML needs exactly one root, and a bare array has none.
      const wrapped = Array.isArray(data)
        ? { [options.rootElementName]: { [options.rowElementName]: data } }
        : data !== null && typeof data === 'object'
          ? { [options.rootElementName]: data }
          : { [options.rootElementName]: { value: data } };

      if (Array.isArray(data)) {
        warnings.push({
          type: 'structure',
          message: `The list was wrapped in <${options.rootElementName}> with each item as <${options.rowElementName}>.`,
        });
      }

      // A key from JSON, a CSV header or a table heading need not be a legal
      // element name. `toXML` rewrites those; report each, because a field
      // renamed without saying so fails validation somewhere the user is not.
      for (const key of collectKeys(wrapped)) {
        const safe = toXmlName(key);
        if (safe !== key) {
          warnings.push({
            type: 'structure',
            message: `"${key}" is not a valid XML element name and was written as <${safe}>.`,
          });
        }
      }

      return `${toXML(wrapped)}\n`;
    }

    case 'csv': {
      const rows = toRows(data);
      if (rows.length === 0) {
        throw new Error('CSV needs a list of records. This document has a different shape.');
      }

      const flattened = rows.map((row, index) => flattenRecord(row, warnings, index));
      const columns = [...new Set(flattened.flatMap((row) => Object.keys(row)))];

      return `${Papa.unparse(flattened, { columns, newline: '\n' })}\n`;
    }

    case 'markdown': {
      const rows = toRows(data);
      if (rows.length === 0) {
        // A non-tabular document still deserves a readable rendering.
        warnings.push({
          type: 'structure',
          message: 'The data is not tabular, so it was written as a fenced JSON block.',
        });
        return `\`\`\`json\n${JSON.stringify(data, null, options.indent)}\n\`\`\`\n`;
      }

      const flattened = rows.map((row, index) => flattenRecord(row, warnings, index));
      const columns = [...new Set(flattened.flatMap((row) => Object.keys(row)))];

      // Pipes inside a cell would end the column early.
      const cell = (value: unknown): string =>
        value === null || value === undefined ? '' : String(value).replace(/\|/g, '\\|');

      const lines = [
        `| ${columns.join(' | ')} |`,
        `| ${columns.map(() => '---').join(' | ')} |`,
        ...flattened.map((row) => `| ${columns.map((column) => cell(row[column])).join(' | ')} |`),
      ];

      return `${lines.join('\n')}\n`;
    }
  }
}

/** Formats that can be converted from `format`. */
export function conversionTargetsFor(format: FileFormat): FileFormat[] {
  return (['json', 'yaml', 'xml', 'csv', 'markdown'] as const).filter(
    (target) => target !== format && getConversion(format, target) !== null,
  );
}

/**
 * Convert a document between formats.
 *
 * Never throws: a failed conversion is a normal outcome the panel reports,
 * not an exception the caller has to guard.
 */
export function convert(
  content: string,
  sourceFormat: FileFormat,
  targetFormat: FileFormat,
  options: Partial<ConversionOptions> = {},
): ConversionResult {
  const settings = { ...DEFAULT_CONVERSION_OPTIONS, ...options };
  const started = performance.now();

  const info = getConversion(sourceFormat, targetFormat);
  const lossReport: LossReport = {
    isLossless: info?.lossless ?? false,
    notes: info?.notes ?? 'This conversion is not supported.',
    lostItems: [],
  };

  const failure = (message: string, parseMs = 0): ConversionResult => ({
    success: false,
    output: null,
    warnings: [],
    errors: [message],
    lossReport,
    performance: {
      parseMs,
      transformMs: 0,
      serializeMs: 0,
      totalMs: performance.now() - started,
    },
  });

  if (!info) return failure(`Cannot convert ${sourceFormat} to ${targetFormat}.`);

  let data: unknown;
  const warnings: ConversionWarning[] = [];
  let parseMs = 0;

  try {
    const parseStart = performance.now();
    const parsed = parseToIR(content, sourceFormat);
    parseMs = performance.now() - parseStart;
    data = parsed.data;
    warnings.push(...parsed.warnings);
  } catch (error) {
    return failure(
      error instanceof Error ? error.message : 'The source document could not be read.',
    );
  }

  const transformStart = performance.now();
  if (settings.sortKeys) data = sortDeep(data);
  if (!settings.includeNulls) {
    data = stripNulls(data);
    warnings.push({ type: 'null-handling', message: 'Null values were omitted from the output.' });
  }
  const transformMs = performance.now() - transformStart;

  try {
    const serialiseStart = performance.now();
    const output = serialiseFromIR(data, targetFormat, settings, warnings);
    const serializeMs = performance.now() - serialiseStart;

    return {
      success: true,
      output,
      warnings,
      errors: [],
      lossReport: {
        ...lossReport,
        // A conversion the matrix calls lossless still counts as lossy when
        // the actual data hit a limitation, so the badge cannot mislead.
        isLossless: lossReport.isLossless && warnings.length === 0,
      },
      performance: {
        parseMs,
        transformMs,
        serializeMs,
        totalMs: performance.now() - started,
      },
    };
  } catch (error) {
    return failure(
      error instanceof Error ? error.message : 'The output could not be written.',
      parseMs,
    );
  }
}
