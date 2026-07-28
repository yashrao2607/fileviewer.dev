import Papa from 'papaparse';
import { type MarkdownHeading, parseMarkdown, slugify } from './markdown';

export interface TocItem {
  level: MarkdownHeading['level'];
  text: string;
  slug: string;
  line: number;
  /** Nested children, so the outline can be rendered as a tree. */
  children: TocItem[];
}

/**
 * Build a nested table of contents from a document's headings.
 *
 * Headings inside fenced code blocks are excluded — `parseMarkdown` already
 * distinguishes them, which a bare regex over the text cannot.
 */
export function generateToc(markdown: string): TocItem[] {
  const parsed = parseMarkdown(markdown);
  const headings = parsed.data?.headings ?? [];

  const root: TocItem[] = [];
  const stack: TocItem[] = [];

  // Slugs must be unique for anchor links; GitHub suffixes collisions.
  const slugCounts = new Map<string, number>();

  for (const heading of headings) {
    const base = slugify(heading.text);
    const seen = slugCounts.get(base) ?? 0;
    slugCounts.set(base, seen + 1);

    const item: TocItem = {
      level: heading.level,
      text: heading.text,
      slug: seen === 0 ? base : `${base}-${seen}`,
      line: heading.line,
      children: [],
    };

    // Unwind to the nearest heading shallower than this one.
    while (stack.length > 0 && (stack.at(-1) as TocItem).level >= item.level) {
      stack.pop();
    }

    const parent = stack.at(-1);
    if (parent) parent.children.push(item);
    else root.push(item);

    stack.push(item);
  }

  return root;
}

/** Render a table of contents as a Markdown nested list. */
export function tocToMarkdown(items: TocItem[], depth = 0): string {
  return items
    .flatMap((item) => [
      `${'  '.repeat(depth)}- [${item.text}](#${item.slug})`,
      ...(item.children.length > 0 ? [tocToMarkdown(item.children, depth + 1)] : []),
    ])
    .join('\n');
}

export interface MarkdownStats {
  wordCount: number;
  charCount: number;
  lineCount: number;
  headingCount: number;
  codeBlockCount: number;
  linkCount: number;
  imageCount: number;
  tableCount: number;
  /** Minutes, at 200 words per minute. */
  estimatedReadTime: number;
}

/** Document statistics, computed from the structural parse rather than regexes. */
export function analyzeMarkdown(markdown: string): MarkdownStats {
  const parsed = parseMarkdown(markdown);
  const data = parsed.data;

  const wordCount = data?.wordCount ?? 0;
  const body = data?.body ?? markdown;

  return {
    wordCount,
    charCount: markdown.length,
    lineCount: parsed.metadata.lineCount,
    headingCount: data?.headings.length ?? 0,
    codeBlockCount: data?.codeBlockCount ?? 0,
    linkCount: data?.linkCount ?? 0,
    imageCount: data?.imageCount ?? 0,
    tableCount: countTables(body),
    // Round up: "0 min read" is never useful.
    estimatedReadTime: Math.max(1, Math.ceil(wordCount / 200)),
  };
}

// GFM allows a single dash per column, so `| - | - |` is a valid separator.
const SEPARATOR_ROW = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

function countTables(body: string): number {
  const lines = body.split('\n');
  let count = 0;

  for (let i = 1; i < lines.length; i++) {
    const separator = lines[i] ?? '';
    const header = lines[i - 1] ?? '';
    // A table is a header row followed by a separator row.
    if (SEPARATOR_ROW.test(separator) && header.includes('|')) count++;
  }

  return count;
}

/** Split a Markdown table row into cells, handling escaped pipes. */
function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let current = '';

  for (let i = 0; i < trimmed.length; i++) {
    const char = trimmed[i];
    if (char === '\\' && trimmed[i + 1] === '|') {
      current += '|';
      i++;
      continue;
    }
    if (char === '|') {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }

  cells.push(current.trim());
  return cells;
}

export interface MarkdownTable {
  headers: string[];
  rows: string[][];
  /** 1-based line of the header row. */
  line: number;
}

/**
 * Extract every GFM table in the document.
 *
 * A table is only a table when a separator row follows the header, which is
 * what distinguishes it from prose that happens to contain pipes.
 */
export function extractTables(markdown: string): MarkdownTable[] {
  const parsed = parseMarkdown(markdown);
  const body = parsed.data?.body ?? markdown;
  const lines = body.split('\n');

  const tables: MarkdownTable[] = [];
  let index = 0;

  while (index < lines.length - 1) {
    const header = lines[index] ?? '';
    const separator = lines[index + 1] ?? '';

    if (!header.includes('|') || !SEPARATOR_ROW.test(separator)) {
      index++;
      continue;
    }

    const headers = splitTableRow(header);
    const rows: string[][] = [];
    let cursor = index + 2;

    while (cursor < lines.length) {
      const row = lines[cursor] ?? '';
      if (!row.includes('|') || row.trim().length === 0) break;
      rows.push(splitTableRow(row));
      cursor++;
    }

    tables.push({ headers, rows, line: index + 1 });
    index = cursor;
  }

  return tables;
}

/**
 * Convert the first Markdown table to CSV.
 * Returns null when the document has no table.
 */
export function mdTableToCsv(markdown: string, tableIndex = 0): string | null {
  const table = extractTables(markdown)[tableIndex];
  if (!table) return null;

  return `${Papa.unparse([table.headers, ...table.rows], { newline: '\n' })}\n`;
}

/** Convert the first Markdown table to an array of objects. */
export function mdTableToJson(markdown: string, tableIndex = 0): Record<string, string>[] | null {
  const table = extractTables(markdown)[tableIndex];
  if (!table) return null;

  return table.rows.map((row) => {
    const record: Record<string, string> = {};
    table.headers.forEach((header, index) => {
      const key = header.trim().length > 0 ? header : `column_${index + 1}`;
      record[key] = row[index] ?? '';
    });
    return record;
  });
}
