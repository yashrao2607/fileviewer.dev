import type { CursorPosition } from '@/types/editor';

/**
 * Convert a 0-based character offset into a 1-based line/column pair.
 * Clamps out-of-range offsets rather than throwing — parser error offsets are
 * not always trustworthy across engines.
 */
export function positionToLineColumn(content: string, position: number): CursorPosition {
  const offset = Math.max(0, Math.min(position, content.length));

  let line = 1;
  let lineStart = 0;

  for (let i = 0; i < offset; i++) {
    if (content.charCodeAt(i) === 10 /* \n */) {
      line++;
      lineStart = i + 1;
    }
  }

  return { line, column: offset - lineStart + 1 };
}

/** Inverse of {@link positionToLineColumn}. */
export function lineColumnToPosition(content: string, line: number, column: number): number {
  const targetLine = Math.max(1, line);
  let currentLine = 1;
  let index = 0;

  while (currentLine < targetLine && index < content.length) {
    const next = content.indexOf('\n', index);
    if (next === -1) break;
    index = next + 1;
    currentLine++;
  }

  return Math.min(index + Math.max(1, column) - 1, content.length);
}

/** Length of the token starting at `position`, used to size error squiggles. */
export function tokenLengthAt(content: string, position: number): number {
  const rest = content.slice(Math.max(0, position));
  const match = /^[\w$."'-]+/.exec(rest);
  return match ? match[0].length : 1;
}

/** Count lines the way an editor does: an empty string is one line. */
export function countLines(content: string): number {
  if (content.length === 0) return 1;
  let count = 1;
  for (let i = 0; i < content.length; i++) {
    if (content.charCodeAt(i) === 10) count++;
  }
  return count;
}
