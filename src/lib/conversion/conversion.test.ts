import { describe, expect, it } from 'vitest';
import { parse as parseYamlText } from 'yaml';
import {
  conversionTargetsFor,
  convert,
  DEFAULT_CONVERSION_OPTIONS,
  parseToIR,
  serialiseFromIR,
} from './conversionEngine';

const JSON_SOURCE = `{
  "users": [
    { "name": "Ada", "age": 36 },
    { "name": "Grace", "age": 45 }
  ]
}`;

const FLAT_JSON = '[{"name":"Ada","age":36},{"name":"Grace","age":45}]';

describe('conversionTargetsFor', () => {
  it('never offers a format as its own target', () => {
    for (const format of ['json', 'yaml', 'xml', 'csv', 'markdown'] as const) {
      expect(conversionTargetsFor(format)).not.toContain(format);
    }
  });

  it('offers every other format from JSON', () => {
    expect(conversionTargetsFor('json').sort()).toEqual(['csv', 'markdown', 'xml', 'yaml']);
  });
});

describe('convert', () => {
  it('round-trips JSON through YAML without losing data', () => {
    const toYaml = convert(JSON_SOURCE, 'json', 'yaml');
    expect(toYaml.success).toBe(true);

    const back = convert(toYaml.output as string, 'yaml', 'json');
    expect(JSON.parse(back.output as string)).toEqual(JSON.parse(JSON_SOURCE));
  });

  it('flattens a list of records into CSV', () => {
    const result = convert(FLAT_JSON, 'json', 'csv');

    expect(result.success).toBe(true);
    expect(result.output).toContain('name,age');
    expect(result.output).toContain('Ada,36');
  });

  it('writes a Markdown table from a list of records', () => {
    const result = convert(FLAT_JSON, 'json', 'markdown');

    expect(result.output).toContain('| name | age |');
    expect(result.output).toContain('| Ada | 36 |');
  });

  it('wraps a bare list in a single XML root and says so', () => {
    const result = convert(FLAT_JSON, 'json', 'xml');

    expect(result.success).toBe(true);
    expect(result.output).toContain('<root>');
    expect(result.output).toContain('<row>');
    expect(result.warnings.some((warning) => warning.type === 'structure')).toBe(true);
  });

  it('reads CSV back into a list of records', () => {
    const result = convert('name,age\nAda,36\n', 'csv', 'json');
    expect(JSON.parse(result.output as string)).toEqual([{ name: 'Ada', age: 36 }]);
  });

  it('converts YAML to CSV through the JSON hub', () => {
    const yaml = '- name: Ada\n  age: 36\n- name: Grace\n  age: 45\n';
    const result = convert(yaml, 'yaml', 'csv');

    expect(result.success).toBe(true);
    expect(result.output).toContain('Grace,45');
  });

  it('serialises a nested value into a CSV cell rather than dropping it', () => {
    const result = convert('[{"name":"Ada","tags":["x","y"]}]', 'json', 'csv');

    expect(result.success).toBe(true);
    expect(result.output).toContain('"[""x"",""y""]"');
    expect(result.warnings.some((warning) => warning.type === 'flattening')).toBe(true);
  });

  it('downgrades a lossless path to lossy when the data hits a limitation', () => {
    const result = convert('[{"a":{"b":1}}]', 'json', 'csv');

    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.lossReport.isLossless).toBe(false);
  });

  it('reports a parse failure without throwing', () => {
    const result = convert('{ not json', 'json', 'yaml');

    expect(result.success).toBe(false);
    expect(result.output).toBeNull();
    expect(result.errors).toHaveLength(1);
  });

  it('reports a shape that cannot become CSV', () => {
    const result = convert('{"a":1}', 'json', 'csv');

    expect(result.success).toBe(false);
    expect(result.errors[0]).toMatch(/list of records/i);
  });

  it('sorts keys when asked, so output diffs cleanly', () => {
    const result = convert('{"b":1,"a":2}', 'json', 'json', { sortKeys: true });
    expect(result.output?.indexOf('"a"')).toBeLessThan(result.output?.indexOf('"b"') as number);
  });

  it('omits nulls when asked and says it did', () => {
    const result = convert('{"a":1,"b":null}', 'json', 'json', { includeNulls: false });

    expect(result.output).not.toContain('"b"');
    expect(result.warnings.some((warning) => warning.type === 'null-handling')).toBe(true);
  });

  it('honours the indent option', () => {
    const result = convert('{"a":1}', 'json', 'json', { indent: 4 });
    expect(result.output).toContain('\n    "a"');
  });

  it('times each stage of the pipeline', () => {
    const result = convert(JSON_SOURCE, 'json', 'yaml');

    expect(result.performance.totalMs).toBeGreaterThanOrEqual(0);
    expect(result.performance.totalMs).toBeGreaterThanOrEqual(result.performance.parseMs);
  });
});

describe('parseToIR', () => {
  it('warns that YAML anchors are expanded away', () => {
    const yaml = 'base: &base\n  a: 1\nchild:\n  <<: *base\n';
    const { warnings } = parseToIR(yaml, 'yaml');

    expect(warnings.some((warning) => warning.message.includes('anchors'))).toBe(true);
  });

  it('rejects XML that is not well-formed', () => {
    expect(() => parseToIR('<a><b></a>', 'xml')).toThrow();
  });

  it('extracts the first Markdown table and warns about the rest', () => {
    const markdown = '| a |\n| --- |\n| 1 |\n\n| b |\n| --- |\n| 2 |\n';
    const { data, warnings } = parseToIR(markdown, 'markdown');

    expect(data).toEqual([{ a: '1' }]);
    expect(warnings.some((warning) => warning.message.includes('2 tables'))).toBe(true);
  });

  it('explains that Markdown without a table cannot convert', () => {
    expect(() => parseToIR('# Just prose\n', 'markdown')).toThrow(/no table/i);
  });
});

describe('serialiseFromIR', () => {
  it('escapes pipes so a cell cannot break out of a Markdown column', () => {
    const output = serialiseFromIR([{ text: 'a | b' }], 'markdown', DEFAULT_CONVERSION_OPTIONS, []);

    expect(output).toContain('a \\| b');
  });

  it('falls back to a fenced block for non-tabular Markdown output', () => {
    const warnings: { type: string; message: string }[] = [];
    const output = serialiseFromIR(
      { a: 1 },
      'markdown',
      DEFAULT_CONVERSION_OPTIONS,
      warnings as never,
    );

    expect(output).toContain('```json');
    expect(warnings).toHaveLength(1);
  });

  it('writes YAML that parses back to the same value', () => {
    const value = { list: [1, 2], nested: { flag: true } };
    const yaml = serialiseFromIR(value, 'yaml', DEFAULT_CONVERSION_OPTIONS, []);

    expect(parseYamlText(yaml)).toEqual(value);
  });
});
