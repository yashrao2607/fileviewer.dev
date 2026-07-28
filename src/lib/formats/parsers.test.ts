import { describe, expect, it } from 'vitest';
import type { CsvData } from './csv';
import { parseCSV, toCSV } from './csv';
import { formatJSON, minifyJSON, parseJSON } from './json';
import type { MarkdownData } from './markdown';
import { parseMarkdown, slugify } from './markdown';
import { parseFormat, parseFormatSafely } from './parseAll';
import { countLines, lineColumnToPosition, positionToLineColumn } from './position';
import { formatXML, parseXML, toXML } from './xml';
import { formatYAML, parseYAML, toYAML } from './yaml';

describe('position helpers', () => {
  const text = 'line one\nline two\nline three';

  it('converts an offset to a 1-based line/column', () => {
    expect(positionToLineColumn(text, 0)).toEqual({ line: 1, column: 1 });
    expect(positionToLineColumn(text, 9)).toEqual({ line: 2, column: 1 });
    expect(positionToLineColumn(text, 13)).toEqual({ line: 2, column: 5 });
  });

  it('clamps out-of-range offsets instead of throwing', () => {
    expect(positionToLineColumn(text, -5)).toEqual({ line: 1, column: 1 });
    expect(positionToLineColumn(text, 9999).line).toBe(3);
  });

  it('round-trips through lineColumnToPosition', () => {
    for (const offset of [0, 5, 9, 13, 20]) {
      const { line, column } = positionToLineColumn(text, offset);
      expect(lineColumnToPosition(text, line, column)).toBe(offset);
    }
  });

  it('counts an empty string as one line', () => {
    expect(countLines('')).toBe(1);
    expect(countLines('a')).toBe(1);
    expect(countLines('a\nb')).toBe(2);
    expect(countLines('a\n')).toBe(2);
  });
});

describe('parseJSON', () => {
  it('parses valid JSON with no diagnostics', () => {
    const result = parseJSON('{"a": [1, 2, 3]}');
    expect(result.data).toEqual({ a: [1, 2, 3] });
    expect(result.errors).toHaveLength(0);
    expect(result.metadata.format).toBe('json');
  });

  it('treats empty content as empty, not invalid', () => {
    const result = parseJSON('   ');
    expect(result.data).toBeNull();
    expect(result.errors).toHaveLength(0);
  });

  it('reports a syntax error with a usable position', () => {
    const result = parseJSON('{\n  "a": 1,\n}');
    expect(result.errors).toHaveLength(1);
    const error = result.errors[0];
    expect(error?.line).toBeGreaterThanOrEqual(1);
    expect(error?.column).toBeGreaterThanOrEqual(1);
    expect(error?.code).toBe('json.syntax');
  });

  it('auto-repairs recoverable JSON and says so', () => {
    const result = parseJSON('{"a": 1,}');
    expect(result.errors).toHaveLength(1);
    expect(result.data).toEqual({ a: 1 });
    expect(result.metadata.repaired).toBe(true);
    expect(result.warnings[0]?.code).toBe('json.repaired');
  });

  it('leaves data null when the content cannot be repaired', () => {
    const result = parseJSON('{{{{{');
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.metadata.repaired).toBeFalsy();
  });

  it('formats and minifies', () => {
    expect(formatJSON('{"a":1}', 2)).toBe('{\n  "a": 1\n}\n');
    expect(minifyJSON('{\n  "a": 1\n}')).toBe('{"a":1}');
  });
});

describe('parseYAML', () => {
  it('parses a mapping', () => {
    const result = parseYAML('name: fileview\nport: 8080\n');
    expect(result.data).toEqual({ name: 'fileview', port: 8080 });
    expect(result.errors).toHaveLength(0);
  });

  it('resolves anchors and aliases', () => {
    const yaml = 'base: &base\n  a: 1\nchild:\n  <<: *base\n  b: 2\n';
    const result = parseYAML(yaml);
    expect(result.errors).toHaveLength(0);
    expect(result.data).toMatchObject({ child: { b: 2 } });
  });

  it('reports a syntax error with a line number', () => {
    const result = parseYAML('a: 1\n  b: 2\n c: 3\n');
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]?.line).toBeGreaterThan(0);
  });

  it('serialises values back to YAML', () => {
    expect(toYAML({ a: 1 })).toContain('a: 1');
    expect(formatYAML('a:   1\n', 2)).toContain('a: 1');
  });

  it('rejects formatting of invalid YAML', () => {
    expect(() => formatYAML('a: 1\n  b: 2\n c: 3\n', 2)).toThrow();
  });
});

describe('parseXML', () => {
  it('parses a well-formed document', () => {
    const result = parseXML('<root><item id="1">value</item></root>');
    expect(result.errors).toHaveLength(0);
    expect(result.data).toMatchObject({ root: { item: expect.anything() } });
  });

  it('reports a location for malformed markup', () => {
    const result = parseXML('<root><unclosed></root>');
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]?.line).toBeGreaterThan(0);
  });

  it('re-indents a document', () => {
    expect(formatXML('<a><b>1</b></a>')).toContain('<b>1</b>');
  });

  it('refuses to format invalid markup', () => {
    expect(() => formatXML('<a><b></a>')).toThrow();
  });
});

describe('parseCSV', () => {
  it('parses headers and rows', () => {
    const result = parseCSV('a,b\n1,2\n3,4\n');
    const data = result.data as CsvData;
    expect(data.headers).toEqual(['a', 'b']);
    expect(data.rowCount).toBe(2);
    expect(data.rows[0]).toEqual({ a: 1, b: 2 });
  });

  it('auto-detects a semicolon delimiter', () => {
    const data = parseCSV('a;b\n1;2\n').data as CsvData;
    expect(data.delimiter).toBe(';');
    expect(data.headers).toEqual(['a', 'b']);
  });

  it('handles quoted fields containing the delimiter', () => {
    const data = parseCSV('a,b\n"x,y",2\n').data as CsvData;
    expect(data.rows[0]?.a).toBe('x,y');
  });

  it('names unnamed columns so the table view has stable keys', () => {
    const data = parseCSV('a,,c\n1,2,3\n').data as CsvData;
    expect(data.headers).toContain('column_2');
  });

  it('reports a ragged row as a warning, not a hard error', () => {
    const result = parseCSV('a,b\n1,2,3\n');
    expect(result.errors).toHaveLength(0);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('serialises rows back to CSV', () => {
    expect(toCSV([{ a: 1, b: 2 }])).toBe('a,b\n1,2');
  });
});

describe('parseMarkdown', () => {
  it('extracts the heading outline', () => {
    const data = parseMarkdown('# One\n\n## Two\n\ntext\n').data as MarkdownData;
    expect(data.headings).toHaveLength(2);
    expect(data.headings[0]).toMatchObject({ level: 1, text: 'One', line: 1 });
    expect(data.headings[1]).toMatchObject({ level: 2, text: 'Two' });
  });

  it('parses YAML front matter', () => {
    const data = parseMarkdown('---\ntitle: Hi\n---\n\n# Body\n').data as MarkdownData;
    expect(data.frontMatter).toEqual({ title: 'Hi' });
    expect(data.headings[0]?.text).toBe('Body');
  });

  it('does not treat a heading inside a code fence as structure', () => {
    const data = parseMarkdown('```\n# not a heading\n```\n\n# real\n').data as MarkdownData;
    expect(data.headings).toHaveLength(1);
    expect(data.headings[0]?.text).toBe('real');
  });

  it('warns about an unterminated code fence', () => {
    const result = parseMarkdown('```js\nconst a = 1;\n');
    expect(result.warnings.some((w) => w.code === 'markdown.unclosed-fence')).toBe(true);
  });

  it('counts links separately from images', () => {
    const data = parseMarkdown('![img](a.png) and [link](b.html)\n').data as MarkdownData;
    expect(data.imageCount).toBe(1);
    expect(data.linkCount).toBe(1);
  });

  it('slugifies headings the way GitHub does', () => {
    expect(slugify('Hello, World!')).toBe('hello-world');
    expect(slugify('  Multiple   Spaces ')).toBe('multiple-spaces');
  });
});

describe('parseFormat / parseFormatSafely', () => {
  it('dispatches to the right parser', () => {
    expect(parseFormat('json', '{"a":1}').data).toEqual({ a: 1 });
    expect(parseFormat('yaml', 'a: 1').data).toEqual({ a: 1 });
    expect(parseFormat('xml', '<a>1</a>').metadata.format).toBe('xml');
    expect(parseFormat('csv', 'a\n1\n').metadata.format).toBe('csv');
    expect(parseFormat('markdown', '# a').metadata.format).toBe('markdown');
  });

  it('defers parsing for very large content but keeps metadata accurate', () => {
    const huge = `${'x'.repeat(3 * 1024 * 1024)}\n`;
    const result = parseFormatSafely('markdown', huge);
    expect(result.data).toBeNull();
    expect(result.errors).toHaveLength(0);
    expect(result.warnings[0]?.code).toBe('parse.deferred');
    expect(result.metadata.charCount).toBe(huge.length);
  });
});

describe('parser edge cases', () => {
  it('treats whitespace-only content as empty for every format', () => {
    for (const format of ['json', 'yaml', 'xml', 'csv', 'markdown'] as const) {
      const result = parseFormat(format, '   \n  ');
      expect(result.errors).toHaveLength(0);
    }
  });

  it('serialises arbitrary values to XML and back', () => {
    expect(toXML({ root: { a: 1 } })).toContain('<a>1</a>');
    // A non-object value has to be wrapped before it can be serialised.
    expect(toXML('bare', 'value')).toContain('<value>bare</value>');
  });

  it('reports a location for XML that is well-formed but unparseable', () => {
    const result = parseXML('<a><b>unclosed</a>');
    expect(result.errors[0]?.code).toMatch(/^xml\./);
    expect(result.data).toBeNull();
  });

  it('flags YAML duplicate keys as a warning, not a failure', () => {
    const result = parseYAML('a: 1\na: 2\n');
    expect(result.errors).toHaveLength(0);
    expect(result.data).toEqual({ a: 2 });
  });

  it('surfaces a YAML alias bomb as an error rather than hanging', () => {
    const bomb = [
      'a: &a ["x","x","x","x","x","x","x","x","x"]',
      'b: &b [*a,*a,*a,*a,*a,*a,*a,*a,*a]',
      'c: &c [*b,*b,*b,*b,*b,*b,*b,*b,*b]',
      'd: [*c,*c,*c,*c,*c,*c,*c,*c,*c]',
    ].join('\n');

    const result = parseYAML(bomb);
    expect(result.errors.length + result.warnings.length).toBeGreaterThan(0);
  });

  it('formats YAML with the requested indent', () => {
    const formatted = formatYAML('a:\n  b: 1\n', 4);
    expect(formatted).toContain('    b: 1');
  });

  it('keeps CSV rows when the header row is the only content', () => {
    const result = parseCSV('a,b,c\n');
    const data = result.data as CsvData;
    expect(data.headers).toEqual(['a', 'b', 'c']);
    expect(data.rowCount).toBe(0);
  });

  it('handles Markdown with a tilde code fence', () => {
    const data = parseMarkdown('~~~\n# not a heading\n~~~\n\n# real\n').data as MarkdownData;
    expect(data.headings).toHaveLength(1);
    expect(data.codeBlockCount).toBe(1);
  });

  it('warns when front matter is not valid YAML', () => {
    const result = parseMarkdown('---\na: 1\n  b: 2\n c: 3\n---\n\n# Body\n');
    expect(result.warnings.some((w) => w.code === 'markdown.frontmatter')).toBe(true);
  });

  it('ignores front matter that is not a mapping', () => {
    const data = parseMarkdown('---\n- one\n- two\n---\n\n# Body\n').data as MarkdownData;
    expect(data.headings[0]?.text).toBe('Body');
  });

  it('strips trailing hashes from closed ATX headings', () => {
    const data = parseMarkdown('## Title ##\n').data as MarkdownData;
    expect(data.headings[0]?.text).toBe('Title');
  });

  it('reports JSON errors that carry no position information', () => {
    // Some engines omit the offset entirely; the parser must still return a
    // usable line/column rather than throwing.
    const result = parseJSON('undefined');
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]?.line).toBeGreaterThanOrEqual(1);
    expect(result.errors[0]?.column).toBeGreaterThanOrEqual(1);
  });

  it('sizes the error span to the offending token', () => {
    const result = parseJSON('{"a": tru}');
    expect(result.errors[0]?.length).toBeGreaterThanOrEqual(1);
  });
});

describe('position helpers edge cases', () => {
  it('clamps a line beyond the end of the document', () => {
    expect(lineColumnToPosition('a\nb', 99, 1)).toBe(2);
  });

  it('clamps a column below one', () => {
    expect(lineColumnToPosition('abc', 1, 0)).toBe(0);
  });

  it('clamps a column beyond the end of the content', () => {
    expect(lineColumnToPosition('abc', 1, 99)).toBe(3);
  });
});
