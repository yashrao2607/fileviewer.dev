import { beforeEach, describe, expect, it } from 'vitest';
import { useFileStore } from '@/stores/fileStore';
import type { FileTab } from '@/types/file';
import {
  searchAcrossViews,
  searchCode,
  searchPreview,
  searchTable,
  searchTreeView,
} from './searchEngine';

function makeTab(name: string, content: string): FileTab {
  useFileStore.setState({ tabs: [], activeTabId: null });
  const id = useFileStore.getState().openFile({ name, content });
  return useFileStore.getState().tabs.find((tab) => tab.id === id) as FileTab;
}

const OPTIONS = { query: 'title', matchCase: false, regex: false };

beforeEach(() => {
  useFileStore.setState({ tabs: [], activeTabId: null });
});

describe('searchCode', () => {
  const content = 'alpha beta\ngamma alpha\n';

  it('reports a line and column for every hit', () => {
    const results = searchCode(content, { ...OPTIONS, query: 'alpha' });

    expect(results).toHaveLength(2);
    expect(results[0]).toMatchObject({ view: 'code', line: 1, column: 1 });
    expect(results[1]).toMatchObject({ line: 2, column: 7 });
  });

  it('carries surrounding context for the results panel', () => {
    const results = searchCode(content, { ...OPTIONS, query: 'beta' });
    expect(results[0]?.contextBefore).toBe('alpha ');
    expect(results[0]?.matchText).toBe('beta');
  });

  it('finds several matches on one line', () => {
    expect(searchCode('aa aa aa', { ...OPTIONS, query: 'aa' })).toHaveLength(3);
  });

  it('honours match case', () => {
    expect(searchCode('Alpha', { ...OPTIONS, query: 'alpha', matchCase: true })).toHaveLength(0);
  });
});

describe('searchTreeView', () => {
  it('finds keys and values with their JSONPath', () => {
    const tab = makeTab('a.json', '{"store":{"title":"Dune"}}');
    const results = searchTreeView(tab.parseResult?.data, tab, { ...OPTIONS, query: 'Dune' });

    expect(results[0]).toMatchObject({ view: 'tree', path: '$.store.title' });
    expect(results[0]?.segments).toBeDefined();
  });

  it('returns nothing when the document did not parse', () => {
    expect(searchTreeView(null, makeTab('a.json', '{'), OPTIONS)).toEqual([]);
  });
});

describe('searchTable', () => {
  it('reports the row and column of each hit', () => {
    const tab = makeTab('a.csv', 'name,city\nAda,London\nGrace,Leeds\n');
    const results = searchTable(tab.parseResult?.data, { ...OPTIONS, query: 'Ada' });

    expect(results[0]).toMatchObject({ view: 'table', rowIndex: 0, columnId: 'name' });
    expect(results[0]?.path).toBe('Row 1 · name');
  });

  it('searches every column', () => {
    const tab = makeTab('a.csv', 'name,city\nAda,London\n');
    expect(searchTable(tab.parseResult?.data, { ...OPTIONS, query: 'London' })).toHaveLength(1);
  });

  it('returns nothing for a non-tabular document', () => {
    const tab = makeTab('a.json', '{"a":1}');
    expect(searchTable(tab.parseResult?.data, { ...OPTIONS, query: 'a' })).toEqual([]);
  });
});

describe('searchPreview', () => {
  const doc = ['# Setup', '', 'Install the API client.', '', '## Usage', '', 'Call the API.'].join(
    '\n',
  );

  it('attributes a match to the heading it falls under', () => {
    const results = searchPreview(doc, { ...OPTIONS, query: 'API' });

    expect(results).toHaveLength(2);
    expect(results[0]?.path).toBe('#setup');
    expect(results[1]?.path).toBe('#usage');
  });

  it('skips fenced-code delimiters, which are not prose', () => {
    const withCode = '```js\nconst api = 1;\n```\n';
    const results = searchPreview(withCode, { ...OPTIONS, query: '```' });
    expect(results).toHaveLength(0);
  });
});

describe('searchAcrossViews', () => {
  it('returns matches from every requested view', () => {
    const tab = makeTab('a.json', '{"title":"Dune"}');
    const results = searchAcrossViews({
      tab,
      options: { ...OPTIONS, query: 'title' },
      views: ['code', 'tree'],
    });

    const views = new Set(results.map((result) => result.view));
    expect(views.has('code')).toBe(true);
    expect(views.has('tree')).toBe(true);
  });

  it('respects the requested view list', () => {
    const tab = makeTab('a.json', '{"title":"Dune"}');
    const results = searchAcrossViews({
      tab,
      options: { ...OPTIONS, query: 'title' },
      views: ['code'],
    });

    expect(results.every((result) => result.view === 'code')).toBe(true);
  });

  it('returns nothing for an empty query', () => {
    const tab = makeTab('a.json', '{"a":1}');
    expect(
      searchAcrossViews({ tab, options: { ...OPTIONS, query: '  ' }, views: ['code'] }),
    ).toEqual([]);
  });

  // An exact hit is what the user meant far more often than a buried substring.
  it('ranks exact matches above partial ones', () => {
    const tab = makeTab('a.csv', 'name\nab\nabcdef\n');
    const results = searchAcrossViews({
      tab,
      options: { ...OPTIONS, query: 'ab' },
      views: ['table'],
    });

    expect(results[0]?.matchText).toBe('ab');
    expect(results[0]?.relevance).toBeGreaterThan(results[1]?.relevance ?? 0);
  });

  it('gives every result a unique id', () => {
    const tab = makeTab('a.json', '{"a":"a","b":"a"}');
    const results = searchAcrossViews({
      tab,
      options: { ...OPTIONS, query: 'a' },
      views: ['code', 'tree'],
    });

    expect(new Set(results.map((result) => result.id)).size).toBe(results.length);
  });

  it('produces a stable order for identical searches', () => {
    const tab = makeTab('a.json', '{"a":1,"b":2}');
    const run = () =>
      searchAcrossViews({ tab, options: { ...OPTIONS, query: 'a' }, views: ['code', 'tree'] }).map(
        (result) => result.id,
      );

    expect(run()).toEqual(run());
  });
});
