import { formatPath, type PathSegment } from '@/lib/path/pathFormatter';
import type { FileFormat } from '@/types/file';
import { childCountOf, entriesOf, nodeTypeOf, XML_ATTRIBUTE_PREFIX } from './treeAdapter';

export interface TreeSearchOptions {
  query: string;
  matchCase: boolean;
  regex: boolean;
  matchKeys: boolean;
  matchValues: boolean;
}

export interface TreeSearchResult {
  /** Canonical JSONPath of the matching node. */
  path: string;
  label: string;
  segments: PathSegment[];
  matchField: 'key' | 'value';
  /** Text that matched, trimmed for display. */
  matchText: string;
  depth: number;
}

/** Cap the walk so a broad query on a huge document cannot lock the UI. */
export const MAX_TREE_SEARCH_RESULTS = 1000;

/** Compile the query once; an invalid regex becomes "no matches", not a crash. */
function buildMatcher(options: TreeSearchOptions): ((value: string) => boolean) | null {
  const query = options.query.trim();
  if (query.length === 0) return null;

  if (options.regex) {
    try {
      const pattern = new RegExp(query, options.matchCase ? '' : 'i');
      return (value) => pattern.test(value);
    } catch {
      return null;
    }
  }

  if (options.matchCase) return (value) => value.includes(query);

  const lowered = query.toLowerCase();
  return (value) => value.toLowerCase().includes(lowered);
}

function previewOf(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  const text = typeof value === 'string' ? value : String(value);
  return text.length > 120 ? `${text.slice(0, 120)}…` : text;
}

/**
 * Search the whole document, not just the expanded rows.
 *
 * Searching only what is visible would mean a match hides inside a collapsed
 * branch — the opposite of what search is for. The caller expands the
 * ancestors of whichever result it navigates to.
 */
export function searchTree(
  data: unknown,
  format: FileFormat,
  options: TreeSearchOptions,
): TreeSearchResult[] {
  const matches = buildMatcher(options);
  if (!matches) return [];

  const results: TreeSearchResult[] = [];

  type Frame = {
    value: unknown;
    entries: [string, unknown][];
    index: number;
    depth: number;
    segments: PathSegment[];
  };
  const stack: Frame[] = [
    { value: data, entries: entriesOf(data), index: 0, depth: 0, segments: [] },
  ];

  while (stack.length > 0 && results.length < MAX_TREE_SEARCH_RESULTS) {
    const frame = stack.at(-1) as Frame;

    if (frame.index >= frame.entries.length) {
      stack.pop();
      continue;
    }

    const [label, value] = frame.entries[frame.index] as [string, unknown];
    frame.index++;

    const isIndex = Array.isArray(frame.value);
    const isAttribute = format === 'xml' && label.startsWith(XML_ATTRIBUTE_PREFIX);

    const segment: PathSegment = isIndex
      ? { type: 'index', value: Number(label) }
      : isAttribute
        ? { type: 'attribute', value: label.slice(XML_ATTRIBUTE_PREFIX.length) }
        : { type: 'key', value: label };

    const segments = [...frame.segments, segment];
    const path = formatPath(segments, 'jsonpath');
    const displayLabel = isAttribute ? `@${label.slice(XML_ATTRIBUTE_PREFIX.length)}` : label;

    // Array indices are positions, not names — matching "1" against every
    // index in a long array is noise, so keys only match on real names.
    if (options.matchKeys && !isIndex && matches(displayLabel)) {
      results.push({
        path,
        label: displayLabel,
        segments,
        matchField: 'key',
        matchText: displayLabel,
        depth: frame.depth,
      });
    }

    const type = nodeTypeOf(value);
    const isLeaf = type !== 'object' && type !== 'array';

    if (options.matchValues && isLeaf && matches(previewOf(value))) {
      results.push({
        path,
        label: displayLabel,
        segments,
        matchField: 'value',
        matchText: previewOf(value),
        depth: frame.depth,
      });
    }

    if (!isLeaf && childCountOf(value) > 0) {
      stack.push({
        value,
        entries: entriesOf(value),
        index: 0,
        depth: frame.depth + 1,
        segments,
      });
    }
  }

  return results;
}

/** Character ranges of `query` inside `text`, for highlight rendering. */
export function matchRanges(
  text: string,
  query: string,
  options: { matchCase: boolean; regex: boolean },
): [number, number][] {
  const trimmed = query.trim();
  if (trimmed.length === 0) return [];

  const ranges: [number, number][] = [];

  if (options.regex) {
    try {
      const pattern = new RegExp(trimmed, options.matchCase ? 'g' : 'gi');
      let match = pattern.exec(text);
      while (match !== null) {
        // A zero-width match would loop forever.
        if (match[0].length === 0) {
          pattern.lastIndex++;
        } else {
          ranges.push([match.index, match.index + match[0].length]);
        }
        match = pattern.exec(text);
      }
      return ranges;
    } catch {
      return [];
    }
  }

  const haystack = options.matchCase ? text : text.toLowerCase();
  const needle = options.matchCase ? trimmed : trimmed.toLowerCase();

  let from = haystack.indexOf(needle);
  while (from !== -1) {
    ranges.push([from, from + needle.length]);
    from = haystack.indexOf(needle, from + needle.length);
  }

  return ranges;
}

/** Split text into matched/unmatched runs for rendering. */
export function highlightRuns(
  text: string,
  query: string,
  options: { matchCase: boolean; regex: boolean },
): { text: string; matched: boolean; start: number }[] {
  const ranges = matchRanges(text, query, options);
  if (ranges.length === 0) return [{ text, matched: false, start: 0 }];

  const runs: { text: string; matched: boolean; start: number }[] = [];
  let cursor = 0;

  for (const [start, end] of ranges) {
    if (start > cursor) {
      runs.push({ text: text.slice(cursor, start), matched: false, start: cursor });
    }
    runs.push({ text: text.slice(start, end), matched: true, start });
    cursor = end;
  }

  if (cursor < text.length) {
    runs.push({ text: text.slice(cursor), matched: false, start: cursor });
  }

  return runs;
}
