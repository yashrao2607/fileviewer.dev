import { describe, expect, it } from 'vitest';
import { CODEGEN_TARGETS, generateTypes, generateTypesFromJson } from './codegen';
import { canConvert, conversionTargets, getConversion } from './conversionMatrix';
import { inferShape, isNullable, mergeShapes, withoutNull } from './inferShape';
import { evaluateJsonPath, isValidJsonPath, toDottedPath } from './jsonPath';
import { inferJsonSchema, inferJsonSchemaFromText, JSON_SCHEMA_DIALECT } from './jsonSchema';
import {
  analyzeMarkdown,
  extractTables,
  generateToc,
  mdTableToCsv,
  mdTableToJson,
  tocToMarkdown,
} from './markdownUtils';
import {
  canFormatDocument,
  canMinifyDocument,
  canRepairDocument,
  formatCSV,
  formatDocumentContent,
  minifyDocumentContent,
  minifyXML,
  repairJSON,
} from './transform';

describe('inferShape', () => {
  it('distinguishes integers from floats', () => {
    expect(inferShape(1).kind).toBe('integer');
    expect(inferShape(1.5).kind).toBe('number');
  });

  it('detects common string formats', () => {
    expect(inferShape('2024-01-15')).toEqual({ kind: 'string', format: 'date' });
    expect(inferShape('2024-01-15T10:00:00Z')).toEqual({ kind: 'string', format: 'date-time' });
    expect(inferShape('https://example.com')).toEqual({ kind: 'string', format: 'uri' });
    expect(inferShape('a@b.co')).toEqual({ kind: 'string', format: 'email' });
    expect(inferShape('plain')).toEqual({ kind: 'string', format: null });
  });

  // Trusting element 0 would miss fields that only appear in later records.
  it('unifies an array of records with sparse fields', () => {
    const shape = inferShape([{ a: 1, b: 2 }, { a: 3 }]);
    expect(shape.kind).toBe('array');

    const items = shape.kind === 'array' ? shape.items : null;
    expect(items?.kind).toBe('object');
    if (items?.kind === 'object') {
      expect(items.fields.get('a')?.required).toBe(true);
      expect(items.fields.get('b')?.required).toBe(false);
    }
  });

  it('widens integer and number to number rather than a union', () => {
    expect(mergeShapes(inferShape(1), inferShape(1.5)).kind).toBe('number');
  });

  it('treats null unified with a type as nullable', () => {
    const merged = mergeShapes(inferShape('a'), inferShape(null));
    expect(isNullable(merged)).toBe(true);
    expect(withoutNull(merged).kind).toBe('string');
  });

  it('stops recursing on pathological nesting', () => {
    let deep: unknown = 1;
    for (let i = 0; i < 60; i++) deep = { nested: deep };
    expect(() => inferShape(deep)).not.toThrow();
  });
});

describe('inferJsonSchema', () => {
  it('emits a draft 2020-12 schema', () => {
    expect(inferJsonSchema({ a: 1 }).$schema).toBe(JSON_SCHEMA_DIALECT);
  });

  it('marks present keys as required', () => {
    const schema = inferJsonSchema({ name: 'a', age: 1 }) as Record<string, unknown>;
    expect(schema.type).toBe('object');
    expect(schema.required).toEqual(['name', 'age']);
  });

  it('carries the detected string format through', () => {
    const schema = inferJsonSchema({ when: '2024-01-15' }) as {
      properties: { when: { format?: string } };
    };
    expect(schema.properties.when.format).toBe('date');
  });

  it('expresses a nullable field as a type array', () => {
    const schema = inferJsonSchema([{ a: 'x' }, { a: null }]) as {
      items: { properties: { a: { type: unknown } } };
    };
    expect(schema.items.properties.a.type).toEqual(['string', 'null']);
  });

  it('produces a schema that is itself valid JSON', () => {
    const text = inferJsonSchemaFromText('{"a":[1,2,3]}');
    expect(() => JSON.parse(text)).not.toThrow();
  });
});

describe('codegen', () => {
  const sample = JSON.stringify({
    id: 1,
    name: 'Ada',
    active: true,
    score: 1.5,
    tags: ['x'],
    profile: { email: 'a@b.co', bio: null },
  });

  it.each(CODEGEN_TARGETS)('generates non-empty %s output', (target) => {
    const code = generateTypesFromJson(sample, target, 'User');
    expect(code.trim().length).toBeGreaterThan(0);
  });

  it('hoists nested objects into their own TypeScript interfaces', () => {
    const code = generateTypesFromJson(sample, 'typescript', 'User');

    expect(code).toContain('export interface User {');
    // The nested object must be its own declaration, not an inline literal.
    expect(code).toMatch(/export interface UserProfile \{/);
    expect(code).toContain('profile: UserProfile;');
  });

  it('maps primitives to the right TypeScript types', () => {
    const code = generateTypesFromJson(sample, 'typescript', 'User');
    expect(code).toContain('id: number;');
    expect(code).toContain('name: string;');
    expect(code).toContain('active: boolean;');
    expect(code).toContain('tags: string[];');
  });

  it('emits Go struct tags matching the JSON keys', () => {
    const code = generateTypesFromJson('{"user_name":"a"}', 'go', 'User');
    expect(code).toContain('package main');
    expect(code).toContain('`json:"user_name"`');
    expect(code).toContain('UserName string');
  });

  it('renames Rust fields to snake_case and keeps serde in sync', () => {
    const code = generateTypesFromJson('{"userName":"a"}', 'rust', 'User');
    expect(code).toContain('use serde::');
    expect(code).toContain('#[serde(rename = "userName")]');
    expect(code).toContain('pub user_name: String,');
  });

  it('emits a Python dataclass with typing imports', () => {
    const code = generateTypesFromJson('{"a":1,"b":"x"}', 'python', 'Row');
    expect(code).toContain('from dataclasses import dataclass');
    expect(code).toContain('@dataclass');
    expect(code).toContain('a: int');
  });

  it('names the element type when the root is an array', () => {
    const code = generateTypesFromJson('[{"a":1}]', 'typescript', 'Item');
    expect(code).toContain('export interface Item {');
    expect(code).toContain('export type ItemList = Item[];');
  });

  it('quotes property names that are not identifiers', () => {
    const code = generateTypesFromJson('{"with space": 1}', 'typescript', 'Odd');
    expect(code).toContain('"with space"');
  });

  it('handles an empty object without emitting a broken type', () => {
    const code = generateTypes({}, 'typescript', 'Empty');
    expect(code).toContain('Record<string, unknown>');
  });

  it('marks fields absent from some records as optional', () => {
    const code = generateTypesFromJson('[{"a":1,"b":2},{"a":3}]', 'typescript', 'Row');
    expect(code).toContain('b?: number;');
  });
});

describe('evaluateJsonPath', () => {
  const data = {
    store: {
      book: [
        { title: 'A', price: 10 },
        { title: 'B', price: 20 },
      ],
    },
  };

  it('returns every match with its path', () => {
    const result = evaluateJsonPath(data, '$.store.book[*].title');

    expect(result.error).toBeNull();
    expect(result.matches.map((match) => match.value)).toEqual(['A', 'B']);
    expect(result.matches[0]?.pointer).toBe('store.book[0].title');
  });

  it('supports filter expressions', () => {
    const result = evaluateJsonPath(data, '$.store.book[?(@.price > 15)].title');
    expect(result.matches.map((match) => match.value)).toEqual(['B']);
  });

  it('reports a malformed expression instead of throwing', () => {
    const result = evaluateJsonPath(data, '$..[?(');
    expect(result.matches).toHaveLength(0);
    expect(result.error).toBeTruthy();
  });

  it('tolerates a half-typed expression, which is the normal state', () => {
    // jsonpath-plus is lenient by design; an incomplete path must not throw
    // while the user is still typing it.
    expect(() => evaluateJsonPath(data, '$.store.book[')).not.toThrow();
  });

  it('returns nothing for an empty expression', () => {
    expect(evaluateJsonPath(data, '   ')).toEqual({ matches: [], error: null });
  });

  it('explains that there is nothing to query when parsing failed', () => {
    expect(evaluateJsonPath(null, '$.a').error).toBeTruthy();
  });

  it('converts bracket paths to the dotted form developers paste', () => {
    expect(toDottedPath("$['a']['b'][0]")).toBe('a.b[0]');
    expect(toDottedPath("$['with space']")).toBe('["with space"]');
  });

  it('validates expressions', () => {
    expect(isValidJsonPath('$.a.b')).toBe(true);
    expect(isValidJsonPath('')).toBe(false);
  });
});

describe('markdown utilities', () => {
  const doc = [
    '# Title',
    '',
    'Some prose with a [link](https://example.com).',
    '',
    '## Section A',
    '',
    '### Nested',
    '',
    '## Section B',
    '',
    '| a | b |',
    '| - | - |',
    '| 1 | 2 |',
    '| 3 | 4 |',
    '',
    '```js',
    '# not a heading',
    '```',
  ].join('\n');

  it('builds a nested outline', () => {
    const toc = generateToc(doc);

    expect(toc).toHaveLength(1);
    expect(toc[0]?.text).toBe('Title');
    expect(toc[0]?.children.map((child) => child.text)).toEqual(['Section A', 'Section B']);
    expect(toc[0]?.children[0]?.children[0]?.text).toBe('Nested');
  });

  it('excludes headings inside fenced code', () => {
    const flat = tocToMarkdown(generateToc(doc));
    expect(flat).not.toContain('not a heading');
  });

  it('de-duplicates anchor slugs', () => {
    const toc = generateToc('# Dup\n\n# Dup\n');
    expect(toc.map((item) => item.slug)).toEqual(['dup', 'dup-1']);
  });

  it('renders the outline as a nested Markdown list', () => {
    const markdown = tocToMarkdown(generateToc(doc));
    expect(markdown).toContain('- [Title](#title)');
    expect(markdown).toContain('  - [Section A](#section-a)');
  });

  it('reports document statistics', () => {
    const stats = analyzeMarkdown(doc);

    expect(stats.headingCount).toBe(4);
    expect(stats.linkCount).toBe(1);
    expect(stats.tableCount).toBe(1);
    expect(stats.codeBlockCount).toBe(1);
    expect(stats.estimatedReadTime).toBeGreaterThanOrEqual(1);
  });

  it('extracts a table with its header and rows', () => {
    const tables = extractTables(doc);

    expect(tables).toHaveLength(1);
    expect(tables[0]?.headers).toEqual(['a', 'b']);
    expect(tables[0]?.rows).toEqual([
      ['1', '2'],
      ['3', '4'],
    ]);
  });

  it('does not treat prose containing pipes as a table', () => {
    expect(extractTables('a | b is not a table\n\njust prose\n')).toHaveLength(0);
  });

  it('handles escaped pipes inside cells', () => {
    const tables = extractTables('| a | b |\n| - | - |\n| x \\| y | 2 |\n');
    expect(tables[0]?.rows[0]?.[0]).toBe('x | y');
  });

  it('converts a table to CSV', () => {
    expect(mdTableToCsv(doc)).toBe('a,b\n1,2\n3,4\n');
  });

  it('converts a table to JSON records', () => {
    expect(mdTableToJson(doc)).toEqual([
      { a: '1', b: '2' },
      { a: '3', b: '4' },
    ]);
  });

  it('returns null when the document has no table', () => {
    expect(mdTableToCsv('# just a heading')).toBeNull();
    expect(mdTableToJson('# just a heading')).toBeNull();
  });
});

describe('transform', () => {
  it('knows which formats it can act on', () => {
    expect(canFormatDocument('json')).toBe(true);
    expect(canFormatDocument('markdown')).toBe(false);
    expect(canMinifyDocument('json')).toBe(true);
    expect(canMinifyDocument('csv')).toBe(false);
    expect(canRepairDocument('json')).toBe(true);
    expect(canRepairDocument('yaml')).toBe(false);
  });

  it('formats each format with the requested indent', () => {
    expect(formatDocumentContent('json', '{"a":1}', 2)).toBe('{\n  "a": 1\n}\n');
    expect(formatDocumentContent('yaml', 'a:   1', 2)).toContain('a: 1');
    expect(formatDocumentContent('xml', '<a><b>1</b></a>', 2)).toContain('<b>1</b>');
    // Markdown is returned untouched by design.
    expect(formatDocumentContent('markdown', '#  hi', 2)).toBe('#  hi');
  });

  it('normalises CSV quoting and delimiters', () => {
    const formatted = formatCSV('a;b\n1;2\n');
    expect(formatted).toBe('a;b\n1;2\n');
  });

  it('preserves quoting only where CSV requires it', () => {
    expect(formatCSV('a,b\n"x,y",2\n')).toBe('a,b\n"x,y",2\n');
  });

  it('minifies JSON, YAML and XML', () => {
    expect(minifyDocumentContent('json', '{\n  "a": 1\n}')).toBe('{"a":1}');
    expect(minifyDocumentContent('yaml', 'a: 1\n')).toBe('{"a":1}');
    expect(minifyDocumentContent('xml', '<a>\n  <b>1</b>\n</a>')).toBe('<a><b>1</b></a>');
  });

  it('leaves CSV and Markdown alone when minifying', () => {
    expect(minifyDocumentContent('csv', 'a,b\n1,2\n')).toBe('a,b\n1,2\n');
    expect(minifyDocumentContent('markdown', '# hi\n')).toBe('# hi\n');
  });

  it('strips XML comments but keeps text content intact', () => {
    expect(minifyXML('<a><!-- note --><b>hello world</b></a>')).toBe('<a><b>hello world</b></a>');
  });
});

describe('repairJSON', () => {
  it('removes trailing commas and says so', () => {
    const result = repairJSON('{"a": 1,}');

    expect(JSON.parse(result.repaired)).toEqual({ a: 1 });
    expect(result.changes.join(' ')).toMatch(/trailing comma/i);
  });

  it('converts single quotes and reports the change', () => {
    const result = repairJSON("{'a': 'b'}");

    expect(JSON.parse(result.repaired)).toEqual({ a: 'b' });
    expect(result.changes.join(' ')).toMatch(/single-quoted/i);
  });

  it('quotes bare keys', () => {
    const result = repairJSON('{a: 1}');

    expect(JSON.parse(result.repaired)).toEqual({ a: 1 });
    expect(result.changes.join(' ')).toMatch(/bare key/i);
  });

  it('strips comments', () => {
    const result = repairJSON('{"a": 1} // trailing note');
    expect(result.changes.join(' ')).toMatch(/comment/i);
  });

  it('closes an unterminated object', () => {
    const result = repairJSON('{"a": 1');
    expect(JSON.parse(result.repaired)).toEqual({ a: 1 });
  });

  it('reports no changes when the input is already valid', () => {
    expect(repairJSON('{"a":1}').changes).toHaveLength(0);
  });
});

describe('conversionMatrix', () => {
  it('describes every cross-format pair the app offers', () => {
    for (const from of ['json', 'yaml', 'xml', 'csv', 'markdown'] as const) {
      for (const to of conversionTargets(from)) {
        const info = getConversion(from, to);
        expect(info).not.toBeNull();
        expect(info?.notes.length).toBeGreaterThan(10);
      }
    }
  });

  it('treats a same-format conversion as a no-op', () => {
    expect(getConversion('json', 'json')?.lossless).toBe(true);
  });

  it('marks the round trips that preserve data', () => {
    expect(getConversion('yaml', 'json')?.lossless).toBe(true);
    expect(getConversion('csv', 'json')?.lossless).toBe(true);
    expect(getConversion('json', 'csv')?.lossless).toBe(false);
    expect(getConversion('xml', 'json')?.lossless).toBe(false);
  });

  it('reports convertibility', () => {
    expect(canConvert('json', 'yaml')).toBe(true);
    expect(conversionTargets('json')).not.toContain('json');
  });
});
