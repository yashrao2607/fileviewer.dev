import { describe, expect, it } from 'vitest';
import {
  detectFormat,
  detectFromContent,
  formatForExtension,
  getExtension,
  isDangerousExtension,
  isSupportedExtension,
  looksLikeHtml,
} from './detectFormat';

describe('getExtension', () => {
  it('returns the lower-cased extension', () => {
    expect(getExtension('data.JSON')).toBe('json');
    expect(getExtension('archive.tar.gz')).toBe('gz');
  });

  it('returns an empty string when there is no extension', () => {
    expect(getExtension('README')).toBe('');
    expect(getExtension('trailing.')).toBe('');
  });

  it('does not treat a dotfile as an extension', () => {
    expect(getExtension('.gitignore')).toBe('');
  });

  it('ignores directories in the path', () => {
    expect(getExtension('/home/user/data.yaml')).toBe('yaml');
    expect(getExtension('C:\\Users\\me\\config.yml')).toBe('yml');
  });
});

describe('formatForExtension', () => {
  it.each([
    ['json', 'json'],
    ['geojson', 'json'],
    ['yml', 'yaml'],
    ['yaml', 'yaml'],
    ['xml', 'xml'],
    ['rss', 'xml'],
    ['csv', 'csv'],
    ['tsv', 'csv'],
    ['md', 'markdown'],
    ['markdown', 'markdown'],
  ])('maps .%s to %s', (extension, expected) => {
    expect(formatForExtension(extension)).toBe(expected);
  });

  it('tolerates a leading dot', () => {
    expect(formatForExtension('.json')).toBe('json');
  });

  it('returns null for unknown extensions', () => {
    expect(formatForExtension('pdf')).toBeNull();
  });
});

describe('isSupportedExtension / isDangerousExtension', () => {
  it('accepts every supported data format', () => {
    expect(isSupportedExtension('a.json')).toBe(true);
    expect(isSupportedExtension('a.csv')).toBe(true);
  });

  it('rejects unknown formats', () => {
    expect(isSupportedExtension('a.pdf')).toBe(false);
  });

  it('flags script-bearing extensions', () => {
    for (const name of ['x.html', 'x.svg', 'x.js', 'x.exe', 'x.ps1']) {
      expect(isDangerousExtension(name)).toBe(true);
    }
    expect(isDangerousExtension('x.json')).toBe(false);
  });
});

describe('detectFromContent', () => {
  it('is certain about valid JSON', () => {
    const result = detectFromContent('{"a": 1}');
    expect(result?.format).toBe('json');
    expect(result?.confidence).toBe(1);
  });

  it('still guesses JSON for JSON-shaped but invalid content', () => {
    const result = detectFromContent('{"a": 1,}');
    expect(result?.format).toBe('json');
    expect(result?.confidence).toBeLessThan(1);
  });

  it('recognises an XML declaration', () => {
    const result = detectFromContent('<?xml version="1.0"?>\n<root/>');
    expect(result?.format).toBe('xml');
    expect(result?.confidence).toBeGreaterThan(0.9);
  });

  it('recognises a YAML document marker', () => {
    expect(detectFromContent('---\nname: test\n')?.format).toBe('yaml');
  });

  it('recognises key: value YAML without a marker', () => {
    const yaml = 'name: fileview\nversion: 1.0\nfeatures:\n  - fast\n  - private\n';
    expect(detectFromContent(yaml)?.format).toBe('yaml');
  });

  it('recognises CSV by consistent delimiter counts', () => {
    const csv = 'a,b,c\n1,2,3\n4,5,6\n';
    const result = detectFromContent(csv);
    expect(result?.format).toBe('csv');
  });

  it('recognises tab-separated data', () => {
    const tsv = 'a\tb\tc\n1\t2\t3\n4\t5\t6\n';
    expect(detectFromContent(tsv)?.format).toBe('csv');
  });

  it('does not call prose CSV just because it has commas', () => {
    const prose = 'Hello, world. This is a sentence.\nAnd another one entirely.\n';
    expect(detectFromContent(prose)?.format).not.toBe('csv');
  });

  it('recognises Markdown by its syntax', () => {
    const md = '# Title\n\nSome **bold** text and a [link](https://example.com).\n';
    expect(detectFromContent(md)?.format).toBe('markdown');
  });

  it('returns null for empty content', () => {
    expect(detectFromContent('   \n  ')).toBeNull();
  });
});

describe('detectFormat', () => {
  it('agrees with itself when extension and content match', () => {
    const result = detectFormat('data.json', '{"a":1}');
    expect(result.format).toBe('json');
    expect(result.method).toBe('both');
    expect(result.confidence).toBeGreaterThanOrEqual(0.95);
  });

  it('lets near-certain content override a wrong extension', () => {
    const result = detectFormat('data.csv', '{"a":1}');
    expect(result.format).toBe('json');
    expect(result.conflict).toEqual({ fromExtension: 'csv', fromContent: 'json' });
  });

  it('keeps the extension when content is only a weak signal', () => {
    const result = detectFormat('notes.md', 'title: something\nauthor: someone\n');
    expect(result.format).toBe('markdown');
    expect(result.method).toBe('extension');
    expect(result.conflict?.fromContent).toBe('yaml');
  });

  it('falls back to content when there is no extension', () => {
    const result = detectFormat('data', '{"a":1}');
    expect(result.format).toBe('json');
    expect(result.method).toBe('content');
  });

  it('uses the extension for an empty file', () => {
    const result = detectFormat('empty.yaml', '');
    expect(result.format).toBe('yaml');
    expect(result.method).toBe('extension');
  });

  it('degrades to markdown when nothing matches', () => {
    const result = detectFormat('mystery', 'zzzz');
    expect(result.method).toBe('fallback');
    expect(result.confidence).toBeLessThan(0.5);
  });

  it.each([
    ['config.yaml', 'server:\n  port: 8080\n', 'yaml'],
    ['feed.xml', '<?xml version="1.0"?><rss/>', 'xml'],
    ['rows.csv', 'id,name\n1,a\n2,b\n', 'csv'],
    ['doc.md', '# Heading\n\ntext\n', 'markdown'],
    ['pkg.json', '{"name":"x"}', 'json'],
  ])('detects %s as %s', (name, content, expected) => {
    expect(detectFormat(name, content).format).toBe(expected);
  });
});

describe('looksLikeHtml', () => {
  it('detects a full HTML document', () => {
    expect(looksLikeHtml('<!DOCTYPE html><html><body></body></html>')).toBe(true);
  });

  it('detects an embedded script tag', () => {
    expect(looksLikeHtml('<div><script>alert(1)</script></div>')).toBe(true);
  });

  it('does not flag ordinary XML', () => {
    expect(looksLikeHtml('<?xml version="1.0"?><catalog><book/></catalog>')).toBe(false);
  });
});
