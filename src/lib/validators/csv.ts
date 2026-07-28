import type { ValidationError } from '@/types/file';

export const CSV_DELIMITERS = [',', ';', '\t', '|'] as const;

/**
 * Split a line on `delimiter`, respecting RFC 4180 quoting.
 * A naive `split()` breaks on any delimiter inside a quoted field, which is
 * exactly the case a column-count check needs to get right.
 */
export function splitRow(line: string, delimiter: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
        continue;
      }
      inQuotes = !inQuotes;
      continue;
    }

    if (!inQuotes && char === delimiter) {
      fields.push(current);
      current = '';
      continue;
    }

    current += char;
  }

  fields.push(current);
  return fields;
}

/** Pick the delimiter that yields the most consistent column count. */
export function detectDelimiter(lines: readonly string[]): string {
  let best = ',';
  let bestScore = -1;

  for (const delimiter of CSV_DELIMITERS) {
    const counts = lines.slice(0, 20).map((line) => splitRow(line, delimiter).length);
    const first = counts[0] ?? 1;
    if (first < 2) continue;

    const agreeing = counts.filter((count) => count === first).length;
    // Prefer agreement first, then the delimiter that finds more columns.
    const score = agreeing * 100 + first;
    if (score > bestScore) {
      bestScore = score;
      best = delimiter;
    }
  }

  return best;
}

/**
 * Rows are physical lines *unless* a quoted field spans a newline, which is
 * legal CSV. Tracking that is what stops multi-line cells being reported as
 * broken rows.
 */
export function splitRecords(content: string): { text: string; line: number }[] {
  const records: { text: string; line: number }[] = [];
  const lines = content.split('\n');

  let buffer = '';
  let startLine = 1;
  let openQuotes = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = (lines[i] ?? '').replace(/\r$/, '');
    if (buffer.length === 0) startLine = i + 1;

    buffer = buffer.length === 0 ? line : `${buffer}\n${line}`;
    openQuotes += (line.match(/"/g) ?? []).length;

    // An odd number of quotes means the record continues on the next line.
    if (openQuotes % 2 === 0) {
      if (buffer.trim().length > 0) records.push({ text: buffer, line: startLine });
      buffer = '';
      openQuotes = 0;
    }
  }

  if (buffer.trim().length > 0) records.push({ text: buffer, line: startLine });

  return records;
}

/** Maximum ragged-row reports before the rest are summarised. */
const MAX_ROW_ERRORS = 10;

/**
 * Structural CSV checks: a header, a consistent column count, and no
 * unterminated quotes.
 */
export function validateCsv(content: string): ValidationError[] {
  const errors: ValidationError[] = [];
  const records = splitRecords(content);

  if (records.length === 0) return errors;

  if (records.length === 1) {
    errors.push({
      type: 'warning',
      message: 'This file has a header row but no data rows.',
      line: records[0]?.line ?? 1,
      column: 1,
      code: 'csv.no-data',
    });
    return errors;
  }

  const delimiter = detectDelimiter(records.map((record) => record.text));
  const header = splitRow(records[0]?.text ?? '', delimiter);
  const expected = header.length;

  const blankHeaders = header.filter((name) => name.trim().length === 0).length;
  if (blankHeaders > 0) {
    errors.push({
      type: 'warning',
      message: `${blankHeaders} column${blankHeaders === 1 ? ' has' : 's have'} an empty header.`,
      line: records[0]?.line ?? 1,
      column: 1,
      code: 'csv.blank-header',
    });
  }

  const duplicates = new Set(
    header.filter((name, index) => name.trim().length > 0 && header.indexOf(name) !== index),
  );
  if (duplicates.size > 0) {
    errors.push({
      type: 'warning',
      message: `Duplicate column name${duplicates.size === 1 ? '' : 's'}: ${[...duplicates].join(', ')}.`,
      line: records[0]?.line ?? 1,
      column: 1,
      code: 'csv.duplicate-header',
    });
  }

  let ragged = 0;
  for (let i = 1; i < records.length; i++) {
    const record = records[i];
    if (!record) continue;

    const count = splitRow(record.text, delimiter).length;
    if (count === expected) continue;

    ragged++;
    if (ragged <= MAX_ROW_ERRORS) {
      errors.push({
        type: 'error',
        message: `Row has ${count} column${count === 1 ? '' : 's'}, but the header defines ${expected}.`,
        line: record.line,
        column: 1,
        code: 'csv.column-count',
      });
    }
  }

  if (ragged > MAX_ROW_ERRORS) {
    errors.push({
      type: 'info',
      message: `${ragged - MAX_ROW_ERRORS} further rows have a mismatched column count.`,
      line: 1,
      column: 1,
      code: 'csv.column-count-truncated',
    });
  }

  // An odd quote count over the whole document means a field is never closed.
  const quoteCount = (content.match(/"/g) ?? []).length;
  if (quoteCount % 2 !== 0) {
    errors.push({
      type: 'error',
      message: 'Unterminated quoted field — the number of double quotes is odd.',
      line: content.split('\n').length,
      column: 1,
      code: 'csv.unterminated-quote',
    });
  }

  return errors;
}
