import { parseMarkdown } from '@/lib/formats/markdown';
import type { PathSegment } from '@/lib/path/pathFormatter';
import { toRows } from '@/lib/table/tableAdapter';
import { matchRanges, searchTree, type TreeSearchOptions } from '@/lib/tree/treeSearch';
import type { FileTab } from '@/types/file';
import type { SearchableView, ViewMode } from '@/types/view';

export interface SearchOptions {
  query: string;
  matchCase: boolean;
  regex: boolean;
}

export interface CrossViewSearchResult {
  /** Stable identity, so navigation survives a re-search. */
  id: string;
  view: SearchableView;
  /** Human-readable location: a JSONPath, `Ln 4`, `row 12 · price`, a heading. */
  path: string;
  label: string;
  matchText: string;
  contextBefore: string;
  contextAfter: string;
  /** Code view only. */
  line?: number;
  column?: number;
  /** Tree view only — lets the tree expand ancestors. */
  segments?: PathSegment[];
  /** Table view only. */
  rowIndex?: number;
  columnId?: string;
  /** 0–1; higher sorts first. */
  relevance: number;
}

/** Per-view caps. A three-letter query on a large file matches everything. */
const LIMITS = { code: 300, tree: 300, table: 300, preview: 200 } as const;

/** Characters of surrounding text kept for the result preview. */
const CONTEXT = 32;

function contextAround(text: string, start: number, end: number) {
  return {
    contextBefore: text.slice(Math.max(0, start - CONTEXT), start),
    matchText: text.slice(start, end),
    contextAfter: text.slice(end, Math.min(text.length, end + CONTEXT)),
  };
}

/**
 * Rank a match.
 *
 * A whole-cell or whole-key hit is what the user meant far more often than a
 * substring buried in a paragraph, so exactness outranks position.
 */
function relevanceOf(matchText: string, haystack: string, query: string): number {
  const normalized = haystack.trim().toLowerCase();
  const needle = query.trim().toLowerCase();

  if (normalized === needle) return 1;
  if (normalized.startsWith(needle)) return 0.8;
  if (matchText.length >= needle.length) return 0.6;
  return 0.4;
}

/** Search the raw document text, reported as code-view line/column hits. */
export function searchCode(content: string, options: SearchOptions): CrossViewSearchResult[] {
  const results: CrossViewSearchResult[] = [];
  const lines = content.split('\n');

  for (let index = 0; index < lines.length && results.length < LIMITS.code; index++) {
    const line = lines[index] ?? '';
    const ranges = matchRanges(line, options.query, options);

    for (const [start, end] of ranges) {
      if (results.length >= LIMITS.code) break;
      const context = contextAround(line, start, end);

      results.push({
        id: `code:${index + 1}:${start}`,
        view: 'code',
        path: `Ln ${index + 1}, Col ${start + 1}`,
        label: `Line ${index + 1}`,
        line: index + 1,
        column: start + 1,
        relevance: relevanceOf(context.matchText, line, options.query),
        ...context,
      });
    }
  }

  return results;
}

/** Search the parsed structure, reported as tree-view path hits. */
export function searchTreeView(
  data: unknown,
  tab: FileTab,
  options: SearchOptions,
): CrossViewSearchResult[] {
  if (data === null || data === undefined) return [];

  const treeOptions: TreeSearchOptions = {
    query: options.query,
    matchCase: options.matchCase,
    regex: options.regex,
    matchKeys: true,
    matchValues: true,
  };

  return searchTree(data, tab.format, treeOptions)
    .slice(0, LIMITS.tree)
    .map((result, index) => {
      const ranges = matchRanges(result.matchText, options.query, options);
      const [start, end] = ranges[0] ?? [0, result.matchText.length];
      const context = contextAround(result.matchText, start, end);

      return {
        id: `tree:${result.path}:${result.matchField}:${index}`,
        view: 'tree' as const,
        path: result.path,
        label: result.label,
        segments: result.segments,
        relevance: relevanceOf(context.matchText, result.matchText, options.query),
        ...context,
      };
    });
}

/** Search tabular data, reported as row/column hits. */
export function searchTable(data: unknown, options: SearchOptions): CrossViewSearchResult[] {
  const rows = toRows(data);
  if (rows.length === 0) return [];

  const results: CrossViewSearchResult[] = [];

  for (let rowIndex = 0; rowIndex < rows.length && results.length < LIMITS.table; rowIndex++) {
    const row = rows[rowIndex] as Record<string, unknown>;

    for (const [columnId, value] of Object.entries(row)) {
      if (results.length >= LIMITS.table) break;
      if (value === null || value === undefined) continue;

      const text = typeof value === 'string' ? value : String(value);
      const ranges = matchRanges(text, options.query, options);
      if (ranges.length === 0) continue;

      const [start, end] = ranges[0] as [number, number];
      const context = contextAround(text, start, end);

      results.push({
        id: `table:${rowIndex}:${columnId}`,
        view: 'table',
        path: `Row ${rowIndex + 1} · ${columnId}`,
        label: columnId,
        rowIndex,
        columnId,
        relevance: relevanceOf(context.matchText, text, options.query),
        ...context,
      });
    }
  }

  return results;
}

/**
 * Search rendered Markdown prose.
 *
 * Matches are located in the source text and attributed to the heading they
 * fall under, which is the anchor the preview can actually scroll to.
 */
export function searchPreview(content: string, options: SearchOptions): CrossViewSearchResult[] {
  const parsed = parseMarkdown(content);
  const headings = parsed.data?.headings ?? [];
  const lines = content.split('\n');
  const results: CrossViewSearchResult[] = [];

  const headingFor = (line: number): { text: string; slug: string } | null => {
    let current: { text: string; slug: string } | null = null;
    for (const heading of headings) {
      if (heading.line <= line) current = { text: heading.text, slug: heading.slug };
      else break;
    }
    return current;
  };

  for (let index = 0; index < lines.length && results.length < LIMITS.preview; index++) {
    const line = lines[index] ?? '';
    // Fenced-code delimiters and table separators are not prose.
    if (/^\s*(```|~~~|\|?\s*:?-{2,})/.test(line)) continue;

    const ranges = matchRanges(line, options.query, options);
    for (const [start, end] of ranges) {
      if (results.length >= LIMITS.preview) break;

      const heading = headingFor(index + 1);
      const context = contextAround(line, start, end);

      results.push({
        id: `preview:${index + 1}:${start}`,
        view: 'preview',
        path: heading ? `#${heading.slug}` : `Ln ${index + 1}`,
        label: heading?.text ?? 'Document',
        line: index + 1,
        relevance: relevanceOf(context.matchText, line, options.query),
        ...context,
      });
    }
  }

  return results;
}

export interface CrossViewSearchInput {
  tab: FileTab;
  options: SearchOptions;
  /** Views to include; defaults to every view the format supports. */
  views: readonly ViewMode[];
}

/**
 * Search every applicable representation of one document.
 *
 * The same text can be found in several views at once — a JSON key appears in
 * the code *and* in the tree — so results carry their view and the panel
 * groups them rather than pretending there is one canonical location.
 */
export function searchAcrossViews(input: CrossViewSearchInput): CrossViewSearchResult[] {
  const { tab, options, views } = input;
  if (options.query.trim().length === 0) return [];

  const data = tab.parseResult?.data ?? null;
  const results: CrossViewSearchResult[] = [];

  if (views.includes('code')) results.push(...searchCode(tab.content, options));
  if (views.includes('tree')) results.push(...searchTreeView(data, tab, options));
  if (views.includes('table')) results.push(...searchTable(data, options));
  if (views.includes('preview')) results.push(...searchPreview(tab.content, options));

  // Stable order: relevance first, then a deterministic tiebreak so the list
  // does not reshuffle between identical searches.
  return results.sort((a, b) => b.relevance - a.relevance || a.id.localeCompare(b.id));
}
