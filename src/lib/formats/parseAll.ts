import { SYNC_PARSE_LIMIT_BYTES } from '@/lib/constants';
import type { FileFormat, ParseResult } from '@/types/file';
import { parseCSV } from './csv';
import { parseJSON } from './json';
import { parseMarkdown } from './markdown';
import { countLines } from './position';
import { parseXML } from './xml';
import { parseYAML } from './yaml';

/**
 * Single entry point for parsing.
 *
 * Phase 1 parses synchronously; the size guard keeps the main thread responsive
 * until Phase 5 moves large payloads onto a Web Worker. The guard returns a
 * well-formed `ParseResult` (never throws) so the UI has one code path.
 */
export function parseFormat(format: FileFormat, content: string): ParseResult {
  switch (format) {
    case 'json':
      return parseJSON(content);
    case 'yaml':
      return parseYAML(content);
    case 'xml':
      return parseXML(content);
    case 'csv':
      return parseCSV(content) as ParseResult;
    case 'markdown':
      return parseMarkdown(content) as ParseResult;
  }
}

/** True when `content` is small enough to parse on the main thread. */
export function canParseSynchronously(content: string): boolean {
  return content.length <= SYNC_PARSE_LIMIT_BYTES;
}

/**
 * Parse when it is cheap to do so, otherwise return a "deferred" result that
 * still carries accurate metadata. Phase 5 replaces the deferred branch with a
 * worker round-trip; callers do not change.
 */
export function parseFormatSafely(format: FileFormat, content: string): ParseResult {
  if (canParseSynchronously(content)) {
    return parseFormat(format, content);
  }

  return {
    data: null,
    errors: [],
    warnings: [
      {
        type: 'info',
        message:
          'File is large — structural parsing is deferred. Syntax highlighting is unaffected.',
        line: 1,
        column: 1,
        code: 'parse.deferred',
      },
    ],
    metadata: {
      lineCount: countLines(content),
      charCount: content.length,
      format,
      parseTime: 0,
    },
  };
}
