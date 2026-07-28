import { beforeAll, describe, expect, it } from 'vitest';
import { parseFormat } from '@/lib/formats/parseAll';
import { detectDelimiter, splitRecords, splitRow, validateCsv } from './csv';
import { validateDocument } from './index';
import { findDuplicateKeys, locatePointer, validateJson, whenSchemaEngineReady } from './json';
import { checkSingleRoot, checkTagBalance, scanTags, validateXml } from './xml';
import { checkYamlAnchors, checkYamlIndentation } from './yaml';

describe('findDuplicateKeys', () => {
  it('flags a key repeated in the same object', () => {
    const errors = findDuplicateKeys('{\n  "a": 1,\n  "a": 2\n}');

    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toContain('"a"');
    expect(errors[0]?.line).toBe(3);
    expect(errors[0]?.code).toBe('json.duplicate-key');
  });

  // The whole point of scope tracking: sibling objects may reuse a key.
  it('does not flag the same key in sibling objects', () => {
    expect(findDuplicateKeys('[{"name": 1}, {"name": 2}]')).toHaveLength(0);
  });

  it('does not flag the same key at different nesting levels', () => {
    expect(findDuplicateKeys('{"a": {"a": 1}}')).toHaveLength(0);
  });

  it('ignores keys that appear inside string values', () => {
    expect(findDuplicateKeys('{"a": "\\"a\\": 2"}')).toHaveLength(0);
  });

  it('ignores strings inside arrays that look like keys', () => {
    expect(findDuplicateKeys('{"list": ["a", "a"]}')).toHaveLength(0);
  });

  it('handles escaped quotes without losing track of the string', () => {
    expect(findDuplicateKeys('{"a\\"b": 1, "c": 2}')).toHaveLength(0);
  });

  it('finds several duplicates in one object', () => {
    const errors = findDuplicateKeys('{"a":1,"b":2,"a":3,"b":4}');
    expect(errors).toHaveLength(2);
  });
});

describe('locatePointer', () => {
  it('finds the offset of a nested key', () => {
    const content = '{"outer": {"inner": 1}}';
    expect(content.slice(locatePointer(content, '/outer/inner'), 0)).toBe('');
    expect(locatePointer(content, '/outer/inner')).toBe(content.indexOf('"inner"'));
  });

  it('returns the document start for the root pointer', () => {
    expect(locatePointer('{"a":1}', '')).toBe(0);
  });
});

describe('validateJson with a schema', () => {
  // Ajv is code-split; every assertion here needs it resolved first.
  beforeAll(async () => {
    await whenSchemaEngineReady();
  });

  const schema = JSON.stringify({
    type: 'object',
    required: ['name'],
    properties: { name: { type: 'string' }, age: { type: 'integer' } },
  });

  it('accepts data that matches', () => {
    const content = '{"name":"a","age":1}';
    const errors = validateJson(content, JSON.parse(content), { schemaText: schema });
    expect(errors).toHaveLength(0);
  });

  it('reports a missing required property', () => {
    const content = '{"age":1}';
    const errors = validateJson(content, JSON.parse(content), { schemaText: schema });

    expect(errors.some((e) => e.code === 'json.schema')).toBe(true);
    expect(errors[0]?.message).toMatch(/name/);
  });

  it('reports a type mismatch and anchors it at the offending key', () => {
    const content = '{"name": 42}';
    const errors = validateJson(content, JSON.parse(content), { schemaText: schema });

    const schemaError = errors.find((e) => e.code === 'json.schema');
    expect(schemaError).toBeDefined();
    expect(schemaError?.line).toBe(1);
  });

  it('warns rather than throwing when the schema itself is not JSON', () => {
    const errors = validateJson('{}', {}, { schemaText: '{not json' });
    expect(errors[0]?.code).toBe('json.schema-invalid');
  });

  it('warns when the schema is JSON but not a valid schema', () => {
    const errors = validateJson('{}', {}, { schemaText: '{"type": "nonsense"}' });
    expect(errors.some((e) => e.code === 'json.schema-invalid')).toBe(true);
  });

  it('skips schema validation when none is configured', () => {
    expect(validateJson('{"a":1}', { a: 1 }, {})).toHaveLength(0);
  });

  it('validates string formats', () => {
    const formatSchema = JSON.stringify({
      type: 'object',
      properties: { email: { type: 'string', format: 'email' } },
    });
    const content = '{"email": "not-an-email"}';

    const errors = validateJson(content, JSON.parse(content), { schemaText: formatSchema });
    expect(errors.some((e) => e.code === 'json.schema')).toBe(true);
  });
});

describe('checkYamlIndentation', () => {
  it('accepts a consistent two-space file', () => {
    expect(checkYamlIndentation('a:\n  b: 1\n  c: 2\n')).toHaveLength(0);
  });

  it('flags a file mixing two- and four-space steps', () => {
    const errors = checkYamlIndentation('a:\n  b: 1\nc:\n    d: 2\n');
    expect(errors.some((e) => e.code === 'yaml.mixed-indent')).toBe(true);
  });

  it('rejects tab indentation outright', () => {
    const errors = checkYamlIndentation('a:\n\tb: 1\n');
    expect(errors.some((e) => e.code === 'yaml.tab-indent')).toBe(true);
  });

  it('ignores indentation inside comments', () => {
    expect(checkYamlIndentation('a: 1\n#     deeply indented comment\nb: 2\n')).toHaveLength(0);
  });
});

describe('checkYamlAnchors', () => {
  it('accepts an alias defined by an earlier anchor', () => {
    const errors = checkYamlAnchors('base: &b\n  a: 1\nuse: *b\n');
    expect(errors.filter((e) => e.type === 'error')).toHaveLength(0);
  });

  it('flags an alias with no anchor', () => {
    const errors = checkYamlAnchors('use: *missing\n');
    expect(errors.some((e) => e.code === 'yaml.dangling-alias')).toBe(true);
  });

  it('flags an alias that appears before its anchor', () => {
    const errors = checkYamlAnchors('use: *b\nbase: &b\n  a: 1\n');
    expect(errors.some((e) => e.code === 'yaml.dangling-alias')).toBe(true);
  });

  it('notes an anchor that is never used', () => {
    const errors = checkYamlAnchors('base: &unused\n  a: 1\n');
    expect(errors.some((e) => e.code === 'yaml.unused-anchor')).toBe(true);
  });

  it('does not treat an asterisk inside a quoted string as an alias', () => {
    const errors = checkYamlAnchors('note: "see *elsewhere for details"\n');
    expect(errors.filter((e) => e.type === 'error')).toHaveLength(0);
  });
});

describe('scanTags', () => {
  it('skips comments, CDATA, declarations and doctypes', () => {
    const xml = [
      '<?xml version="1.0"?>',
      '<!DOCTYPE root>',
      '<root>',
      '  <!-- <fake> -->',
      '  <![CDATA[ <alsoFake> ]]>',
      '  <real/>',
      '</root>',
    ].join('\n');

    expect(scanTags(xml).map((tag) => tag.name)).toEqual(['root', 'real', 'root']);
  });
});

describe('checkTagBalance', () => {
  it('accepts a well-formed document', () => {
    expect(checkTagBalance('<a><b>1</b><c/></a>')).toHaveLength(0);
  });

  it('reports a mismatched closing tag', () => {
    const errors = checkTagBalance('<a><b>1</c></a>');
    expect(errors[0]?.code).toBe('xml.mismatched-tag');
    expect(errors[0]?.message).toContain('</b>');
  });

  it('reports an unclosed tag', () => {
    const errors = checkTagBalance('<a><b>1</a>');
    expect(
      errors.some((e) => e.code === 'xml.mismatched-tag' || e.code === 'xml.unclosed-tag'),
    ).toBe(true);
  });

  it('reports a closing tag with no opener', () => {
    const errors = checkTagBalance('</a>');
    expect(errors[0]?.code).toBe('xml.unexpected-close');
  });

  it('does not require void HTML elements to close', () => {
    expect(checkTagBalance('<div><br><img src="x"></div>')).toHaveLength(0);
  });

  it('gives each error a real line number', () => {
    const errors = checkTagBalance('<a>\n<b>\n</c>\n</a>');
    expect(errors[0]?.line).toBe(3);
  });
});

describe('checkSingleRoot', () => {
  it('accepts one root', () => {
    expect(checkSingleRoot('<a><b/></a>')).toHaveLength(0);
  });

  it('reports a second root element', () => {
    const errors = checkSingleRoot('<a/><b/>');
    expect(errors[0]?.code).toBe('xml.multiple-roots');
  });
});

describe('CSV row splitting', () => {
  it('respects quoted delimiters', () => {
    expect(splitRow('a,"b,c",d', ',')).toEqual(['a', 'b,c', 'd']);
  });

  it('unescapes doubled quotes', () => {
    expect(splitRow('a,"say ""hi""",c', ',')).toEqual(['a', 'say "hi"', 'c']);
  });

  it('keeps a record together when a quoted field spans lines', () => {
    const records = splitRecords('a,b\n"multi\nline",2\n');
    expect(records).toHaveLength(2);
    expect(records[1]?.text).toBe('"multi\nline",2');
    expect(records[1]?.line).toBe(2);
  });

  it('detects the delimiter that gives consistent columns', () => {
    expect(detectDelimiter(['a;b;c', '1;2;3'])).toBe(';');
    expect(detectDelimiter(['a\tb', '1\t2'])).toBe('\t');
  });
});

describe('validateCsv', () => {
  it('accepts a rectangular file', () => {
    expect(validateCsv('a,b\n1,2\n3,4\n')).toHaveLength(0);
  });

  it('reports a row with too few columns', () => {
    const errors = validateCsv('a,b,c\n1,2\n');
    expect(errors[0]?.code).toBe('csv.column-count');
    expect(errors[0]?.line).toBe(2);
  });

  it('does not flag a multi-line quoted cell as ragged', () => {
    expect(validateCsv('a,b\n"multi\nline",2\n')).toHaveLength(0);
  });

  it('warns about a header-only file', () => {
    expect(validateCsv('a,b,c\n')[0]?.code).toBe('csv.no-data');
  });

  it('warns about duplicate column names', () => {
    const errors = validateCsv('a,a\n1,2\n');
    expect(errors.some((e) => e.code === 'csv.duplicate-header')).toBe(true);
  });

  it('warns about blank column names', () => {
    const errors = validateCsv('a,,c\n1,2,3\n');
    expect(errors.some((e) => e.code === 'csv.blank-header')).toBe(true);
  });

  it('reports an unterminated quote', () => {
    const errors = validateCsv('a,b\n"open,2\n');
    expect(errors.some((e) => e.code === 'csv.unterminated-quote')).toBe(true);
  });

  it('summarises rather than listing hundreds of ragged rows', () => {
    const rows = Array.from({ length: 40 }, () => '1').join('\n');
    const errors = validateCsv(`a,b\n${rows}\n`);

    expect(errors.filter((e) => e.code === 'csv.column-count').length).toBeLessThanOrEqual(10);
    expect(errors.some((e) => e.code === 'csv.column-count-truncated')).toBe(true);
  });
});

describe('validateDocument dispatch', () => {
  const analyse = (format: Parameters<typeof validateDocument>[0], content: string) =>
    validateDocument(format, content, parseFormat(format, content));

  it('routes each format to its validator', () => {
    expect(analyse('json', '{"a":1,"a":2}').some((e) => e.code === 'json.duplicate-key')).toBe(
      true,
    );
    // A dangling alias is already caught by the YAML parser, so the dispatch
    // test uses a document that parses cleanly but is still worth flagging.
    expect(
      analyse('yaml', 'a:\n  b: 1\nc:\n    d: 2\n').some((e) => e.code === 'yaml.mixed-indent'),
    ).toBe(true);
    expect(analyse('csv', 'a,b\n1\n').some((e) => e.code === 'csv.column-count')).toBe(true);
    expect(analyse('markdown', '# hi')).toHaveLength(0);
  });

  it('skips validation when the document does not parse', () => {
    // Cascading structural complaints about unparseable text help nobody.
    expect(analyse('json', '{invalid')).toHaveLength(0);
  });

  it('skips empty documents', () => {
    expect(analyse('json', '   ')).toHaveLength(0);
  });

  it('validates XML structure once it parses', () => {
    expect(validateXml('<a><b/></a>')).toHaveLength(0);
  });
});
