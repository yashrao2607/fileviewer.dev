import { jsonrepair } from 'jsonrepair';
import Papa from 'papaparse';
import { parse as parseYamlDocument } from 'yaml';
import { detectDelimiter, splitRecords } from '@/lib/validators/csv';
import type { FileFormat } from '@/types/file';
import { formatJSON, minifyJSON } from './json';
import { formatXML, toXML } from './xml';
import { formatYAML } from './yaml';

/** Formats with a real pretty-printer. Markdown and CSV are normalised instead. */
export const FORMATTABLE: readonly FileFormat[] = ['json', 'yaml', 'xml', 'csv'];

/** Formats that can be meaningfully compacted. */
export const MINIFIABLE: readonly FileFormat[] = ['json', 'yaml', 'xml'];

export function canFormatDocument(format: FileFormat): boolean {
  return FORMATTABLE.includes(format);
}

export function canMinifyDocument(format: FileFormat): boolean {
  return MINIFIABLE.includes(format);
}

/**
 * Normalise CSV: re-emit every record with a consistent delimiter and quoting.
 *
 * Fields are quoted only where the dialect requires it. Quoting everything, as
 * some tools do, changes the semantics for consumers that treat quoted digits
 * as text.
 */
export function formatCSV(content: string): string {
  const records = splitRecords(content);
  if (records.length === 0) return content;

  const delimiter = detectDelimiter(records.map((record) => record.text));
  const parsed = Papa.parse<string[]>(content, {
    delimiter,
    skipEmptyLines: 'greedy',
    header: false,
  });

  if (parsed.data.length === 0) return content;

  return `${Papa.unparse(parsed.data, { delimiter, newline: '\n', quotes: false })}\n`;
}

/** Pretty-print a document. Throws when the content cannot be parsed. */
export function formatDocumentContent(format: FileFormat, content: string, indent: number): string {
  switch (format) {
    case 'json':
      return formatJSON(content, indent);
    case 'yaml':
      return formatYAML(content, indent);
    case 'xml':
      return formatXML(content);
    case 'csv':
      return formatCSV(content);
    case 'markdown':
      // Reflowing Markdown is content editing, not code formatting — it would
      // rewrite the author's line breaks. Left untouched by design.
      return content;
  }
}

/** Collapse a document to its most compact equivalent form. */
export function minifyDocumentContent(format: FileFormat, content: string): string {
  switch (format) {
    case 'json':
      return minifyJSON(content);
    case 'yaml':
      // YAML has no minified form; the compact equivalent is single-line JSON.
      return JSON.stringify(parseYamlDocument(content));
    case 'xml':
      return minifyXML(content);
    case 'csv':
    case 'markdown':
      return content;
  }
}

/**
 * Strip insignificant whitespace and comments from XML.
 *
 * Whitespace between elements is dropped; whitespace *inside* an element with
 * text content is preserved, because there it is data.
 */
export function minifyXML(content: string): string {
  const withoutComments = content.replace(/<!--[\s\S]*?-->/g, '');

  return withoutComments
    .replace(/>\s+</g, '><')
    .replace(/^\s+|\s+$/g, '')
    .replace(/\s+(\/?)>/g, '$1>');
}

export interface RepairResult {
  repaired: string;
  /** Human-readable summary of what changed. Empty when nothing changed. */
  changes: string[];
}

/**
 * Best-effort repair of malformed JSON.
 *
 * `jsonrepair` does the fixing but reports nothing about what it did, so the
 * summary is derived by comparing the input to the output. Telling the user
 * "3 trailing commas removed" is what makes an automatic rewrite trustworthy.
 */
export function repairJSON(content: string): RepairResult {
  const repaired = jsonrepair(content);
  return { repaired, changes: summariseJsonRepair(content, repaired) };
}

function summariseJsonRepair(before: string, after: string): string[] {
  if (before === after) return [];

  const changes: string[] = [];

  const trailingCommas = (before.match(/,\s*[}\]]/g) ?? []).length;
  if (trailingCommas > 0) {
    changes.push(`Removed ${trailingCommas} trailing comma${trailingCommas === 1 ? '' : 's'}`);
  }

  // Single-quoted strings that are not inside a double-quoted string.
  const singleQuoted = (before.match(/(?<![\\"])'(?:[^'\\]|\\.)*'/g) ?? []).length;
  if (singleQuoted > 0) {
    changes.push(
      `Converted ${singleQuoted} single-quoted string${singleQuoted === 1 ? '' : 's'} to double quotes`,
    );
  }

  const unquotedKeys = (before.match(/[{,]\s*[A-Za-z_$][\w$]*\s*:/g) ?? []).length;
  if (unquotedKeys > 0) {
    changes.push(`Quoted ${unquotedKeys} bare key${unquotedKeys === 1 ? '' : 's'}`);
  }

  const comments = (before.match(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g) ?? []).length;
  if (comments > 0) {
    changes.push(`Removed ${comments} comment${comments === 1 ? '' : 's'}`);
  }

  const addedBraces = countOf(after, /[}\]]/g) - countOf(before, /[}\]]/g);
  if (addedBraces > 0) {
    changes.push(
      `Closed ${addedBraces} unterminated object${addedBraces === 1 ? '' : 's'} or array${addedBraces === 1 ? '' : 's'}`,
    );
  }

  if (changes.length === 0) changes.push('Normalised the document structure');

  return changes;
}

function countOf(value: string, pattern: RegExp): number {
  return (value.match(pattern) ?? []).length;
}

/** Repair dispatcher. Only JSON has a meaningful automatic repair. */
export function repairDocumentContent(format: FileFormat, content: string): RepairResult {
  if (format !== 'json') {
    return { repaired: content, changes: [] };
  }
  return repairJSON(content);
}

export function canRepairDocument(format: FileFormat): boolean {
  return format === 'json';
}

/** Re-export so callers have one import site for document transforms. */
export { toXML };
