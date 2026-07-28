import Fuse, { type FuseResultMatch, type IFuseOptions } from 'fuse.js';

/**
 * Shared fuzzy-search configuration for the command palette.
 *
 * `includeMatches` gives us the character ranges needed to highlight the
 * matched substring, and `ignoreLocation` stops Fuse from penalising matches
 * that occur late in a long filename.
 */
export const FUZZY_OPTIONS = {
  includeScore: true,
  includeMatches: true,
  ignoreLocation: true,
  threshold: 0.4,
  minMatchCharLength: 1,
} as const satisfies IFuseOptions<unknown>;

export interface FuzzyMatch<T> {
  item: T;
  /** Lower is better. 0 is an exact match. */
  score: number;
  /** Character indices in the primary key that matched. */
  indices: number[];
}

/** Flatten Fuse's `[start, end]` ranges into a set of character indices. */
function flattenIndices(matches: readonly FuseResultMatch[] | undefined, key: string): number[] {
  const match = matches?.find((m) => m.key === key) ?? matches?.[0];
  if (!match) return [];

  const indices: number[] = [];
  for (const [start, end] of match.indices) {
    for (let i = start; i <= end; i++) indices.push(i);
  }
  return indices;
}

export interface FuzzySearchConfig<T> {
  /** Weighted keys, highest weight first. The first key drives highlighting. */
  keys: { name: string; weight: number }[];
  /** Optional secondary ranking applied to equally-scored items. */
  tieBreak?: (a: T, b: T) => number;
  limit?: number;
}

/**
 * Rank `items` against `query`.
 *
 * Exact and prefix matches are promoted above fuzzy hits, because in a command
 * palette typing the first letters of a known command must win outright.
 */
export function fuzzySearch<T>(
  items: T[],
  query: string,
  config: FuzzySearchConfig<T>,
): FuzzyMatch<T>[] {
  const trimmed = query.trim();
  const limit = config.limit ?? 20;
  const primaryKey = config.keys[0]?.name ?? '';

  if (trimmed.length === 0) {
    const sorted = config.tieBreak ? [...items].sort(config.tieBreak) : items;
    return sorted.slice(0, limit).map((item) => ({ item, score: 0, indices: [] }));
  }

  const fuse = new Fuse(items, { ...FUZZY_OPTIONS, keys: config.keys });
  const results = fuse.search(trimmed, { limit: limit * 3 });

  const lowerQuery = trimmed.toLowerCase();

  const scored = results.map((result) => {
    const raw = getPath(result.item, primaryKey);
    const text = typeof raw === 'string' ? raw.toLowerCase() : '';

    // Boost by match quality tier: exact < prefix < substring < fuzzy.
    let bonus = 0;
    if (text === lowerQuery) bonus = -1;
    else if (text.startsWith(lowerQuery)) bonus = -0.5;
    else if (text.includes(lowerQuery)) bonus = -0.25;

    return {
      item: result.item,
      score: (result.score ?? 1) + bonus,
      indices: flattenIndices(result.matches, primaryKey),
    };
  });

  scored.sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;
    return config.tieBreak ? config.tieBreak(a.item, b.item) : 0;
  });

  return scored.slice(0, limit);
}

/** Resolve a dotted path (`meta.name`) on an unknown object. */
function getPath(target: unknown, path: string): unknown {
  if (path.length === 0) return undefined;

  return path.split('.').reduce<unknown>((value, segment) => {
    if (value !== null && typeof value === 'object' && segment in value) {
      return (value as Record<string, unknown>)[segment];
    }
    return undefined;
  }, target);
}

export interface HighlightSegment {
  text: string;
  matched: boolean;
  /** Character offset of this run in the source string — a stable React key. */
  start: number;
}

/**
 * Split `text` into matched / unmatched runs for highlight rendering.
 * Returns whole segments rather than per-character spans to keep the DOM small.
 */
export function highlightSegments(text: string, indices: number[]): HighlightSegment[] {
  if (indices.length === 0) return [{ text, matched: false, start: 0 }];

  const matchedSet = new Set(indices);
  const segments: HighlightSegment[] = [];

  let current = '';
  let start = 0;
  let currentMatched = matchedSet.has(0);

  for (let i = 0; i < text.length; i++) {
    const matched = matchedSet.has(i);
    if (matched !== currentMatched && current.length > 0) {
      segments.push({ text: current, matched: currentMatched, start });
      current = '';
      start = i;
    }
    currentMatched = matched;
    current += text[i];
  }

  if (current.length > 0) segments.push({ text: current, matched: currentMatched, start });

  return segments;
}
