import { describe, expect, it } from 'vitest';
import type { PathSegment } from '@/lib/path/pathFormatter';
import { formatPath, notationsFor, PATH_FORMATTERS, parseJsonPath } from '@/lib/path/pathFormatter';
import type { TreeNode } from './treeAdapter';
import {
  ancestorIds,
  childCountOf,
  entriesOf,
  flattenTree,
  formatNodeValue,
  nodeTypeOf,
  pathsToDepth,
  rootNode,
  VALUE_PREVIEW_LIMIT,
} from './treeAdapter';
import { highlightRuns, matchRanges, searchTree } from './treeSearch';

const SAMPLE = {
  store: {
    name: 'Corner Shop',
    open: true,
    rating: 4.5,
    closed: null,
    books: [
      { title: 'Dune', price: 9.99 },
      { title: 'Neuromancer', price: 12.5 },
    ],
    'odd key': 'needs quoting',
  },
};

describe('pathFormatter', () => {
  const segments: PathSegment[] = [
    { type: 'key', value: 'store' },
    { type: 'key', value: 'books' },
    { type: 'index', value: 0 },
    { type: 'key', value: 'title' },
  ];

  it('renders each notation', () => {
    expect(formatPath(segments, 'dot')).toBe('store.books[0].title');
    expect(formatPath(segments, 'bracket')).toBe('["store"]["books"][0]["title"]');
    expect(formatPath(segments, 'jsonpath')).toBe('$.store.books[0].title');
  });

  it('quotes keys that are not bare identifiers', () => {
    const odd: PathSegment[] = [{ type: 'key', value: 'odd key' }];
    expect(formatPath(odd, 'dot')).toBe('["odd key"]');
    expect(formatPath(odd, 'jsonpath')).toBe('$["odd key"]');
  });

  it('escapes a key containing a quote', () => {
    const tricky: PathSegment[] = [{ type: 'key', value: 'say "hi"' }];
    expect(formatPath(tricky, 'jsonpath')).toBe('$["say \\"hi\\""]');
  });

  it('renders XPath with 1-based positions and @ attributes', () => {
    const xml: PathSegment[] = [
      { type: 'key', value: 'catalog' },
      { type: 'key', value: 'book' },
      { type: 'index', value: 1 },
      { type: 'attribute', value: 'id' },
    ];
    expect(formatPath(xml, 'xpath')).toBe('/catalog/book[2]/@id');
  });

  it('renders the document root for an empty path', () => {
    expect(formatPath([], 'xpath')).toBe('/');
    expect(formatPath([], 'jsonpath')).toBe('$');
  });

  // Offering XPath for JSON would produce a path that resolves nowhere.
  it('offers XPath only for XML', () => {
    expect(notationsFor('xml').map((entry) => entry.id)).toContain('xpath');
    expect(notationsFor('json').map((entry) => entry.id)).not.toContain('xpath');
  });

  it('round-trips a JSONPath back to segments', () => {
    const path = formatPath(segments, 'jsonpath');
    expect(parseJsonPath(path)).toEqual(segments);
  });

  it('round-trips a quoted key', () => {
    const odd: PathSegment[] = [{ type: 'key', value: 'odd key' }];
    expect(parseJsonPath(formatPath(odd, 'jsonpath'))).toEqual(odd);
  });

  it('describes every notation', () => {
    for (const formatter of Object.values(PATH_FORMATTERS)) {
      expect(formatter.name.length).toBeGreaterThan(0);
      expect(formatter.description.length).toBeGreaterThan(0);
    }
  });
});

describe('treeAdapter primitives', () => {
  it('classifies every value kind', () => {
    expect(nodeTypeOf({})).toBe('object');
    expect(nodeTypeOf([])).toBe('array');
    expect(nodeTypeOf('a')).toBe('string');
    expect(nodeTypeOf(1)).toBe('number');
    expect(nodeTypeOf(true)).toBe('boolean');
    expect(nodeTypeOf(null)).toBe('null');
    expect(nodeTypeOf(undefined)).toBe('null');
  });

  it('counts children of containers only', () => {
    expect(childCountOf({ a: 1, b: 2 })).toBe(2);
    expect(childCountOf([1, 2, 3])).toBe(3);
    expect(childCountOf('string')).toBe(0);
  });

  it('lists array entries by index', () => {
    expect(entriesOf(['a', 'b'])).toEqual([
      ['0', 'a'],
      ['1', 'b'],
    ]);
  });

  it('describes the document root', () => {
    const root = rootNode(SAMPLE, 'json');
    expect(root.id).toBe('$');
    expect(root.type).toBe('object');
    expect(root.isExpandable).toBe(true);
  });
});

describe('flattenTree', () => {
  it('shows only the top level when nothing is expanded', () => {
    const rows = flattenTree(SAMPLE, new Set(), 'json');
    expect(rows.map((row) => row.label)).toEqual(['store']);
    expect(rows[0]?.childCount).toBe(6);
  });

  it('reveals children of expanded nodes', () => {
    const rows = flattenTree(SAMPLE, new Set(['$.store']), 'json');
    expect(rows.map((row) => row.label)).toEqual([
      'store',
      'name',
      'open',
      'rating',
      'closed',
      'books',
      'odd key',
    ]);
  });

  // The whole point of the lazy flattener: a collapsed branch costs nothing.
  it('does not walk into collapsed branches', () => {
    const rows = flattenTree(SAMPLE, new Set(['$.store']), 'json');
    expect(rows.some((row) => row.label === 'title')).toBe(false);
  });

  it('numbers array children by index', () => {
    const rows = flattenTree(SAMPLE, new Set(['$.store', '$.store.books']), 'json');
    const indices = rows.filter((row) => row.depth === 2).map((row) => row.label);
    expect(indices).toEqual(['0', '1']);
  });

  it('assigns a canonical id to every node', () => {
    const rows = flattenTree(SAMPLE, new Set(['$.store', '$.store.books']), 'json');
    expect(rows.map((row) => row.id)).toContain('$.store.books[0]');
    expect(rows.map((row) => row.id)).toContain('$["odd key"]'.replace('$', '$.store'));
  });

  it('tracks depth for indentation', () => {
    const rows = flattenTree(SAMPLE, new Set(['$.store', '$.store.books']), 'json');
    expect(rows.find((row) => row.label === 'store')?.depth).toBe(0);
    expect(rows.find((row) => row.label === 'books')?.depth).toBe(1);
    expect(rows.find((row) => row.label === '0')?.depth).toBe(2);
  });

  it('marks empty containers as not expandable', () => {
    const rows = flattenTree({ empty: {}, none: [] }, new Set(), 'json');
    expect(rows.every((row) => row.isExpandable === false)).toBe(true);
  });

  it('handles a primitive document', () => {
    expect(flattenTree('just a string', new Set(), 'json')).toEqual([]);
  });

  it('handles a null document', () => {
    expect(flattenTree(null, new Set(), 'json')).toEqual([]);
  });

  it('caps the number of rows produced', () => {
    const wide = Array.from({ length: 5_000 }, (_, index) => ({ index }));
    const rows = flattenTree(wide, new Set(), 'json', { maxNodes: 100 });
    expect(rows).toHaveLength(100);
  });

  it('includes the root when asked', () => {
    const rows = flattenTree(SAMPLE, new Set(['$']), 'json', { includeRoot: true });
    expect(rows[0]?.id).toBe('$');
    expect(rows).toHaveLength(2);
  });

  it('marks XML attributes and labels them with @', () => {
    const xml = { catalog: { '@_updated': '2026-01-14', book: { title: 'Dune' } } };
    const rows = flattenTree(xml, new Set(['$.catalog']), 'xml');

    const attribute = rows.find((row) => row.label === '@updated');
    expect(attribute).toBeDefined();
    expect(attribute?.isAttribute).toBe(true);
    expect(formatPath(attribute?.segments ?? [], 'xpath')).toBe('/catalog/@updated');
  });
});

describe('pathsToDepth', () => {
  it('expands exactly the requested number of levels', () => {
    const oneLevel = pathsToDepth(SAMPLE, 'json', 1);
    expect(oneLevel.has('$.store')).toBe(true);
    expect(oneLevel.has('$.store.books')).toBe(false);

    const twoLevels = pathsToDepth(SAMPLE, 'json', 2);
    expect(twoLevels.has('$.store.books')).toBe(true);
  });

  it('returns just the root at depth zero', () => {
    expect([...pathsToDepth(SAMPLE, 'json', 0)]).toEqual(['$']);
  });

  it('respects the limit on a very wide document', () => {
    const wide = Object.fromEntries(
      Array.from({ length: 5_000 }, (_, index) => [`key${index}`, { nested: index }]),
    );
    expect(pathsToDepth(wide, 'json', 5, 50).size).toBeLessThanOrEqual(51);
  });
});

describe('ancestorIds', () => {
  it('lists every ancestor of a deep path', () => {
    const segments = parseJsonPath('$.store.books[0].title');
    expect(ancestorIds(segments)).toEqual(['$', '$.store', '$.store.books', '$.store.books[0]']);
  });
});

describe('formatNodeValue', () => {
  const node = (over: Partial<TreeNode>): TreeNode => ({
    id: '$',
    label: 'x',
    segments: [],
    type: 'string',
    value: '',
    depth: 0,
    childCount: 0,
    isExpandable: false,
    isAttribute: false,
    ...over,
  });

  it('quotes strings and marks other primitives plainly', () => {
    expect(formatNodeValue(node({ type: 'string', value: 'hi' }))).toBe('"hi"');
    expect(formatNodeValue(node({ type: 'number', value: 42 }))).toBe('42');
    expect(formatNodeValue(node({ type: 'boolean', value: true }))).toBe('true');
    expect(formatNodeValue(node({ type: 'null', value: null }))).toBe('null');
  });

  it('truncates a long string but keeps the quotes', () => {
    const long = 'x'.repeat(VALUE_PREVIEW_LIMIT + 50);
    const rendered = formatNodeValue(node({ type: 'string', value: long }));

    expect(rendered.length).toBeLessThan(long.length);
    expect(rendered.endsWith('…"')).toBe(true);
  });

  it('distinguishes empty containers from populated ones', () => {
    expect(formatNodeValue(node({ type: 'object', childCount: 0 }))).toBe('{}');
    expect(formatNodeValue(node({ type: 'object', childCount: 3 }))).toBe('{…}');
    expect(formatNodeValue(node({ type: 'array', childCount: 0 }))).toBe('[]');
    expect(formatNodeValue(node({ type: 'array', childCount: 3 }))).toBe('[…]');
  });
});

describe('searchTree', () => {
  const options = { query: '', matchCase: false, regex: false, matchKeys: true, matchValues: true };

  it('finds matching keys', () => {
    const results = searchTree(SAMPLE, 'json', { ...options, query: 'title' });
    expect(results.every((result) => result.matchField === 'key')).toBe(true);
    expect(results).toHaveLength(2);
  });

  it('finds matching values', () => {
    const results = searchTree(SAMPLE, 'json', { ...options, query: 'Dune' });
    expect(results[0]?.matchField).toBe('value');
    expect(results[0]?.path).toBe('$.store.books[0].title');
  });

  // Searching only what is expanded would hide matches inside collapsed nodes.
  it('searches collapsed branches too', () => {
    const results = searchTree(SAMPLE, 'json', { ...options, query: 'Neuromancer' });
    expect(results).toHaveLength(1);
  });

  it('honours match case', () => {
    expect(searchTree(SAMPLE, 'json', { ...options, query: 'dune' })).toHaveLength(1);
    expect(searchTree(SAMPLE, 'json', { ...options, query: 'dune', matchCase: true })).toHaveLength(
      0,
    );
  });

  it('supports regular expressions', () => {
    const results = searchTree(SAMPLE, 'json', {
      ...options,
      query: '^Neuro',
      regex: true,
    });
    expect(results).toHaveLength(1);
  });

  it('returns nothing for an invalid regex rather than throwing', () => {
    expect(() =>
      searchTree(SAMPLE, 'json', { ...options, query: '[unclosed', regex: true }),
    ).not.toThrow();
    expect(searchTree(SAMPLE, 'json', { ...options, query: '[unclosed', regex: true })).toEqual([]);
  });

  it('can restrict to keys or values', () => {
    const keysOnly = searchTree(SAMPLE, 'json', {
      ...options,
      query: 'name',
      matchValues: false,
    });
    expect(keysOnly.every((result) => result.matchField === 'key')).toBe(true);
  });

  // Matching "1" against every index in a long array is noise, not a result.
  it('does not match array indices as keys', () => {
    const results = searchTree({ items: ['a', 'b'] }, 'json', { ...options, query: '1' });
    expect(results.every((result) => result.matchField !== 'key')).toBe(true);
  });

  it('returns nothing for an empty query', () => {
    expect(searchTree(SAMPLE, 'json', options)).toEqual([]);
  });

  it('carries segments so the tree can expand ancestors', () => {
    const results = searchTree(SAMPLE, 'json', { ...options, query: 'Dune' });
    expect(results[0]?.segments.map((segment) => segment.value)).toEqual([
      'store',
      'books',
      0,
      'title',
    ]);
  });
});

describe('matchRanges and highlightRuns', () => {
  it('locates every occurrence', () => {
    expect(matchRanges('abcabc', 'bc', { matchCase: false, regex: false })).toEqual([
      [1, 3],
      [4, 6],
    ]);
  });

  it('is case-insensitive by default', () => {
    expect(matchRanges('ABC', 'abc', { matchCase: false, regex: false })).toEqual([[0, 3]]);
    expect(matchRanges('ABC', 'abc', { matchCase: true, regex: false })).toEqual([]);
  });

  it('supports regex matching', () => {
    expect(matchRanges('a1b2', '\\d', { matchCase: false, regex: true })).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  // A zero-width pattern would otherwise loop forever.
  it('does not hang on a zero-width regex', () => {
    expect(() => matchRanges('abc', 'x*', { matchCase: false, regex: true })).not.toThrow();
  });

  it('splits text into matched and unmatched runs', () => {
    const runs = highlightRuns('hello world', 'world', { matchCase: false, regex: false });
    expect(runs).toEqual([
      { text: 'hello ', matched: false, start: 0 },
      { text: 'world', matched: true, start: 6 },
    ]);
  });

  it('reconstructs the original text', () => {
    const runs = highlightRuns('abcabc', 'b', { matchCase: false, regex: false });
    expect(runs.map((run) => run.text).join('')).toBe('abcabc');
  });

  it('returns a single run when nothing matches', () => {
    expect(highlightRuns('abc', 'zzz', { matchCase: false, regex: false })).toEqual([
      { text: 'abc', matched: false, start: 0 },
    ]);
  });
});
