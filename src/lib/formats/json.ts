import { jsonrepair } from 'jsonrepair';
import type { ParseResult, ValidationError } from '@/types/file';
import { countLines, positionToLineColumn, tokenLengthAt } from './position';

/**
 * Extract a character offset from a `JSON.parse` SyntaxError.
 *
 * Engines phrase this differently:
 *   V8      "Unexpected token } in JSON at position 42"
 *   V8 ≥20  "Expected ',' or '}' after property value in JSON at position 42 (line 3 column 5)"
 *   Spider  "JSON.parse: unexpected character at line 3 column 5 of the JSON data"
 *   JSC     "JSON Parse error: Expected '}'"
 */
function locateJsonError(message: string, content: string): ValidationError {
  const lineColumn = /line\s+(\d+)\s+column\s+(\d+)/i.exec(message);
  if (lineColumn) {
    const line = Number(lineColumn[1]);
    const column = Number(lineColumn[2]);
    return {
      type: 'error',
      message: cleanMessage(message),
      line,
      column,
      code: 'json.syntax',
      length: 1,
    };
  }

  const positionMatch = /position\s+(\d+)/i.exec(message);
  if (positionMatch) {
    const position = Number(positionMatch[1]);
    const { line, column } = positionToLineColumn(content, position);
    return {
      type: 'error',
      message: cleanMessage(message),
      line,
      column,
      position,
      length: tokenLengthAt(content, position),
      code: 'json.syntax',
    };
  }

  // No location information at all — point at the start of the document.
  return {
    type: 'error',
    message: cleanMessage(message),
    line: 1,
    column: 1,
    position: 0,
    length: 1,
    code: 'json.syntax',
  };
}

/** Drop the engine's positional suffix; the UI shows line/column separately. */
function cleanMessage(message: string): string {
  return message
    .replace(/^JSON\.parse:\s*/i, '')
    .replace(/^JSON Parse error:\s*/i, '')
    .replace(/\s*in JSON at position \d+.*$/i, '')
    .replace(/\s*at line \d+ column \d+ of the JSON data\.?$/i, '')
    .trim();
}

export function parseJSON(content: string): ParseResult {
  const start = performance.now();
  const warnings: ValidationError[] = [];

  const metadata = (repaired?: boolean) => ({
    lineCount: countLines(content),
    charCount: content.length,
    format: 'json' as const,
    parseTime: performance.now() - start,
    ...(repaired !== undefined ? { repaired } : {}),
  });

  if (content.trim().length === 0) {
    return { data: null, errors: [], warnings: [], metadata: metadata() };
  }

  try {
    return { data: JSON.parse(content), errors: [], warnings, metadata: metadata() };
  } catch (error) {
    const syntaxError = locateJsonError(
      error instanceof Error ? error.message : String(error),
      content,
    );

    // Best-effort recovery so downstream views can still show something.
    let data: unknown = null;
    let repaired = false;
    try {
      data = JSON.parse(jsonrepair(content));
      repaired = true;
      warnings.push({
        type: 'warning',
        message: 'Content was auto-repaired for preview — review before trusting the parsed data.',
        line: 1,
        column: 1,
        code: 'json.repaired',
      });
    } catch {
      // Unrepairable — errors alone describe the failure.
    }

    return { data, errors: [syntaxError], warnings, metadata: metadata(repaired) };
  }
}

/** Pretty-print, preserving the caller's indent preference. */
export function formatJSON(content: string, indent: number): string {
  return `${JSON.stringify(JSON.parse(content), null, indent)}\n`;
}

/** Collapse to a single line. */
export function minifyJSON(content: string): string {
  return JSON.stringify(JSON.parse(content));
}
