import { describe, expect, it } from 'vitest';
import { JSONPATH_REFERENCE, QUERY_PRESETS } from './jsonpathReference';
import {
  decodeQuery,
  EMPTY_QUERY,
  encodeQuery,
  matchesFilter,
  type Query,
  type QueryFilter,
  readField,
  resultsToCsv,
  resultsToJson,
  runQuery,
  suggestFields,
  suggestPaths,
} from './queryEngine';

const DATA = {
  users: [
    { name: 'Ada', age: 36, status: 'active', address: { city: 'London' } },
    { name: 'Grace', age: 45, status: 'active', address: { city: 'New York' } },
    { name: 'Alan', age: 17, status: 'inactive', address: { city: 'London' } },
  ],
};

const query = (patch: Partial<Query>): Query => ({ ...EMPTY_QUERY, ...patch });
const filter = (patch: Partial<QueryFilter>): QueryFilter => ({
  id: 'f',
  field: 'age',
  operator: 'equals',
  value: '',
  ...patch,
});

describe('readField', () => {
  it('walks a dotted path', () => {
    expect(readField(DATA, 'users.0.name')).toBe('Ada');
  });

  it('accepts bracket indices', () => {
    expect(readField(DATA, 'users[1].age')).toBe(45);
  });

  it('returns the value itself for an empty or self path', () => {
    expect(readField(42, '')).toBe(42);
    expect(readField(42, '@')).toBe(42);
  });

  it('returns undefined rather than throwing on a missing branch', () => {
    expect(readField(DATA, 'users.0.missing.deeper')).toBeUndefined();
  });
});

describe('matchesFilter', () => {
  const row = { name: 'Ada', age: 36, tags: [], note: '', missing: null };

  it('compares numbers numerically, not as text', () => {
    expect(matchesFilter(row, filter({ operator: 'greater_than', value: '9' }))).toBe(true);
    expect(matchesFilter(row, filter({ operator: 'less_than', value: '9' }))).toBe(false);
  });

  it('supports equality on strings and numbers alike', () => {
    expect(matchesFilter(row, filter({ field: 'name', value: 'Ada' }))).toBe(true);
    expect(matchesFilter(row, filter({ value: '36' }))).toBe(true);
    expect(matchesFilter(row, filter({ operator: 'not_equals', value: '36' }))).toBe(false);
  });

  it('matches substrings case-insensitively', () => {
    expect(matchesFilter(row, filter({ field: 'name', operator: 'contains', value: 'ad' }))).toBe(
      true,
    );
  });

  it('handles between as an inclusive range', () => {
    expect(matchesFilter(row, filter({ operator: 'between', value: '30', value2: '40' }))).toBe(
      true,
    );
    expect(matchesFilter(row, filter({ operator: 'between', value: '40', value2: '50' }))).toBe(
      false,
    );
  });

  it('handles list membership', () => {
    expect(matchesFilter(row, filter({ field: 'name', operator: 'in', value: 'Ada, Grace' }))).toBe(
      true,
    );
    expect(
      matchesFilter(row, filter({ field: 'name', operator: 'not_in', value: 'Ada, Grace' })),
    ).toBe(false);
  });

  it('distinguishes existence from emptiness', () => {
    expect(matchesFilter(row, filter({ field: 'note', operator: 'exists' }))).toBe(true);
    expect(matchesFilter(row, filter({ field: 'note', operator: 'is_empty' }))).toBe(true);
    expect(matchesFilter(row, filter({ field: 'nope', operator: 'not_exists' }))).toBe(true);
  });

  it('treats an unparseable regex as no match rather than an error', () => {
    expect(matchesFilter(row, filter({ field: 'name', operator: 'regex', value: '[' }))).toBe(
      false,
    );
    expect(matchesFilter(row, filter({ field: 'name', operator: 'regex', value: '^A' }))).toBe(
      true,
    );
  });
});

describe('runQuery', () => {
  it('selects rows with a JSONPath', () => {
    const result = runQuery(DATA, query({ source: '$.users[*]' }));

    expect(result.total).toBe(3);
    expect(result.data).toHaveLength(3);
    expect(result.error).toBeNull();
  });

  it('unwraps a single array match so the pipeline works on its items', () => {
    expect(runQuery(DATA, query({ source: '$.users' })).total).toBe(3);
  });

  it('applies every filter, not just the first', () => {
    const result = runQuery(
      DATA,
      query({
        source: '$.users[*]',
        filters: [
          filter({ id: 'a', operator: 'greater_than', value: '18' }),
          filter({ id: 'b', field: 'status', value: 'active' }),
        ],
      }),
    );

    expect(result.filtered).toBe(2);
  });

  it('ignores a filter whose field has not been chosen yet', () => {
    const result = runQuery(
      DATA,
      query({ source: '$.users[*]', filters: [filter({ field: '', value: 'x' })] }),
    );

    expect(result.filtered).toBe(3);
  });

  it('sorts by a nested field in both directions', () => {
    const ascending = runQuery(
      DATA,
      query({ source: '$.users[*]', sort: [{ field: 'age', direction: 'asc' }] }),
    );
    const descending = runQuery(
      DATA,
      query({ source: '$.users[*]', sort: [{ field: 'age', direction: 'desc' }] }),
    );

    expect((ascending.data[0] as { name: string }).name).toBe('Alan');
    expect((descending.data[0] as { name: string }).name).toBe('Grace');
  });

  it('projects only the requested fields', () => {
    const result = runQuery(DATA, query({ source: '$.users[*]', projections: ['name'] }));
    expect(result.data[0]).toEqual({ name: 'Ada' });
  });

  it('sorts before projecting, so a sort field need not be kept', () => {
    const result = runQuery(
      DATA,
      query({
        source: '$.users[*]',
        projections: ['name'],
        sort: [{ field: 'age', direction: 'desc' }],
      }),
    );

    expect(result.data[0]).toEqual({ name: 'Grace' });
  });

  it('limits the output without changing the reported totals', () => {
    const result = runQuery(DATA, query({ source: '$.users[*]', limit: 1 }));

    expect(result.data).toHaveLength(1);
    expect(result.total).toBe(3);
    expect(result.filtered).toBe(3);
  });

  it('reports an invalid expression instead of throwing', () => {
    const result = runQuery(DATA, query({ source: '$.users[?(' }));

    expect(result.error).not.toBeNull();
    expect(result.data).toHaveLength(0);
  });

  it('supports JSONPath filter expressions', () => {
    const result = runQuery(DATA, query({ source: '$.users[?(@.age > 18)]' }));
    expect(result.total).toBe(2);
  });

  it('stays linear over 10k items', () => {
    const large = { items: Array.from({ length: 10_000 }, (_, index) => ({ index })) };
    const result = runQuery(
      large,
      query({
        source: '$.items[*]',
        filters: [filter({ field: 'index', operator: 'greater_than', value: '5000' })],
      }),
    );

    expect(result.filtered).toBe(4999);

    // A generous bound on purpose. The regression worth catching is an
    // accidentally quadratic filter or sort, which on 10k items is ~10^8
    // operations and takes tens of seconds. A tight wall-clock threshold would
    // instead be measuring the machine — and fails outright under coverage
    // instrumentation, which slows everything by roughly 4x.
    expect(result.executionMs).toBeLessThan(15_000);
  });
});

describe('suggestions', () => {
  it('offers the fields present on the selected rows, including one nesting level', () => {
    const fields = suggestFields(DATA, '$.users[*]');

    expect(fields).toContain('name');
    expect(fields).toContain('address.city');
  });

  it('completes the segment being typed', () => {
    expect(suggestPaths(DATA, '$.us')).toContain('$.users');
  });

  it('returns nothing for an expression that does not parse', () => {
    expect(suggestFields(DATA, '$.[?(')).toEqual([]);
  });
});

describe('exports', () => {
  it('writes results as pretty JSON ending in a newline', () => {
    const result = runQuery(DATA, query({ source: '$.users[*]', limit: 1 }));
    const json = resultsToJson(result);

    expect(json.endsWith('\n')).toBe(true);
    expect(JSON.parse(json)).toHaveLength(1);
  });

  it('writes tabular results as CSV', () => {
    const result = runQuery(DATA, query({ source: '$.users[*]', projections: ['name', 'age'] }));
    const csv = resultsToCsv(result);

    expect(csv.split('\n')[0]).toBe('name,age');
    expect(csv).toContain('Grace,45');
  });

  it('writes a scalar result as a single-column CSV', () => {
    const csv = resultsToCsv(runQuery(DATA, query({ source: '$.users[0].name' })));
    expect(csv).toContain('Ada');
  });

  it('refuses to write an empty result as CSV', () => {
    expect(() => resultsToCsv(runQuery(DATA, query({ source: '$.nothing' })))).toThrow();
  });
});

describe('query links', () => {
  it('survives a round trip through the URL encoding', () => {
    const original = query({
      source: "$.users[?(@.city == 'São Paulo')]",
      filters: [filter({ value: '30' })],
      sort: [{ field: 'age', direction: 'desc' }],
      limit: 10,
    });

    expect(decodeQuery(encodeQuery(original))).toEqual(original);
  });

  it('produces a URL-safe string', () => {
    expect(encodeQuery(query({ source: '$..*' }))).not.toMatch(/[+/=]/);
  });

  it('rejects a corrupted link rather than half-applying it', () => {
    expect(decodeQuery('not-base64!!')).toBeNull();
  });
});

describe('jsonpath reference', () => {
  it('gives every entry a syntax, a description and an example', () => {
    for (const section of JSONPATH_REFERENCE) {
      expect(section.entries.length).toBeGreaterThan(0);
      for (const entry of section.entries) {
        expect(entry.syntax.length).toBeGreaterThan(0);
        expect(entry.description.length).toBeGreaterThan(0);
        expect(entry.example.startsWith('$')).toBe(true);
      }
    }
  });

  it('ships presets that actually evaluate', () => {
    for (const preset of QUERY_PRESETS) {
      expect(runQuery(DATA, query({ source: preset.expression })).error).toBeNull();
    }
  });
});
