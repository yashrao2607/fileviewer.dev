import { beforeEach, describe, expect, it } from 'vitest';

import {
  generateSchema,
  parseDataForSchema,
  pointerToJsonPath,
  resetSchemaEngineCache,
  toDiagnostics,
  validateAgainstSchema,
} from './schemaEngine';

const DATA = `{
  "name": "Ada",
  "age": 36,
  "email": "ada@example.com"
}`;

const SCHEMA = JSON.stringify({
  type: 'object',
  properties: {
    name: { type: 'string' },
    age: { type: 'number' },
    email: { type: 'string', format: 'email' },
  },
  required: ['name', 'age'],
});

beforeEach(() => {
  resetSchemaEngineCache();
});

describe('pointerToJsonPath', () => {
  it('turns a JSON Pointer into a JSONPath', () => {
    expect(pointerToJsonPath('/users/0/age')).toBe('$.users[0].age');
  });

  it('quotes segments that are not identifiers', () => {
    expect(pointerToJsonPath('/first name')).toBe("$['first name']");
  });

  it('unescapes the pointer escapes', () => {
    expect(pointerToJsonPath('/a~1b')).toBe("$['a/b']");
  });

  it('maps the document root to $', () => {
    expect(pointerToJsonPath('')).toBe('$');
    expect(pointerToJsonPath('/')).toBe('$');
  });
});

describe('parseDataForSchema', () => {
  it('reads JSON and YAML', () => {
    expect(parseDataForSchema('{"a":1}', 'json')).toEqual({ a: 1 });
    expect(parseDataForSchema('a: 1\n', 'yaml')).toEqual({ a: 1 });
  });

  it('refuses formats the engine cannot validate', () => {
    expect(() => parseDataForSchema('a,b\n1,2', 'csv')).toThrow(/CSV/);
  });
});

describe('validateAgainstSchema', () => {
  it('passes a document that matches', async () => {
    const result = await validateAgainstSchema({
      content: DATA,
      format: 'json',
      schemaText: SCHEMA,
    });

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.fatal).toBeNull();
  });

  it('reports a type mismatch with its path, keyword and line', async () => {
    const content = '{\n  "name": "Ada",\n  "age": "thirty-six"\n}';
    const result = await validateAgainstSchema({ content, format: 'json', schemaText: SCHEMA });

    expect(result.valid).toBe(false);
    const error = result.errors[0];
    expect(error?.keyword).toBe('type');
    expect(error?.path).toBe('$.age');
    expect(error?.line).toBe(3);
  });

  it('names the property a required check is missing', async () => {
    const result = await validateAgainstSchema({
      content: '{"name":"Ada"}',
      format: 'json',
      schemaText: SCHEMA,
    });

    expect(result.errors[0]?.message).toContain('age');
    expect(result.summary.errorCategories.required).toBe(1);
  });

  it('counts errors per keyword for the summary', async () => {
    const content = '{"name":1,"age":"x"}';
    const result = await validateAgainstSchema({ content, format: 'json', schemaText: SCHEMA });

    expect(result.summary.errorCategories.type).toBe(2);
    expect(result.summary.totalErrors).toBe(2);
  });

  it('validates YAML through the same path', async () => {
    const result = await validateAgainstSchema({
      content: 'name: Ada\nage: not a number\n',
      format: 'yaml',
      schemaText: SCHEMA,
    });

    expect(result.valid).toBe(false);
  });

  it('reports an unparseable schema as fatal, not as a document error', async () => {
    const result = await validateAgainstSchema({
      content: DATA,
      format: 'json',
      schemaText: '{ not json',
    });

    expect(result.fatal).toMatch(/not valid JSON/i);
    expect(result.errors).toHaveLength(0);
  });

  it('reports an unparseable document as fatal', async () => {
    const result = await validateAgainstSchema({
      content: '{ broken',
      format: 'json',
      schemaText: SCHEMA,
    });

    expect(result.fatal).toMatch(/could not be parsed/i);
  });

  it('reports a schema Ajv refuses to compile', async () => {
    const result = await validateAgainstSchema({
      content: DATA,
      format: 'json',
      schemaText: '{"type": "not-a-type"}',
    });

    expect(result.fatal).not.toBeNull();
  });

  it('treats an empty schema as nothing to check', async () => {
    const result = await validateAgainstSchema({
      content: DATA,
      format: 'json',
      schemaText: '  ',
    });

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('uses pre-parsed data when the caller already has it', async () => {
    const result = await validateAgainstSchema({
      content: DATA,
      format: 'json',
      schemaText: SCHEMA,
      data: { name: 'Ada', age: 36 },
    });

    expect(result.valid).toBe(true);
  });

  it('caps a runaway error count and says how many were hidden', async () => {
    const items = Array.from({ length: 300 }, () => 'x');
    const result = await validateAgainstSchema({
      content: JSON.stringify(items),
      format: 'json',
      schemaText: JSON.stringify({ type: 'array', items: { type: 'number' } }),
    });

    expect(result.errors.length).toBeLessThanOrEqual(201);
    expect(result.errors.at(-1)?.keyword).toBe('truncated');
    expect(result.summary.totalWarnings).toBe(1);
  });
});

describe('toDiagnostics', () => {
  it('produces editor diagnostics carrying the keyword and path', async () => {
    const result = await validateAgainstSchema({
      content: '{"name":1}',
      format: 'json',
      schemaText: SCHEMA,
    });

    const diagnostics = toDiagnostics(result.errors);
    expect(diagnostics.every((diagnostic) => diagnostic.type === 'error')).toBe(true);
    expect(diagnostics.every((diagnostic) => diagnostic.code?.startsWith('schema.'))).toBe(true);
    expect(diagnostics.some((diagnostic) => diagnostic.message.includes('$.name'))).toBe(true);
  });
});

describe('generateSchema', () => {
  it('infers types, required keys and string formats', () => {
    const schema = JSON.parse(generateSchema(JSON.parse(DATA), 'sample.json')) as {
      title: string;
      required: string[];
      properties: Record<string, { type: string; format?: string }>;
    };

    expect(schema.title).toBe('sample.json');
    expect(schema.properties.name?.type).toBe('string');
    expect(schema.properties.age?.type).toBe('integer');
    expect(schema.properties.email?.format).toBe('email');
    expect(schema.required.sort()).toEqual(['age', 'email', 'name']);
  });

  it('generates a schema its own data then satisfies', async () => {
    const data = JSON.parse(DATA);
    const result = await validateAgainstSchema({
      content: DATA,
      format: 'json',
      schemaText: generateSchema(data),
    });

    expect(result.valid).toBe(true);
    expect(result.fatal).toBeNull();
  });
});
