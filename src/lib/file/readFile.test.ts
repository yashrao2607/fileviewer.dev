import { describe, expect, it, vi } from 'vitest';
import { FileReadError, readFileAsText } from './readFile';

/** Build a File from raw bytes so encodings can be exercised precisely. */
function fileFromBytes(name: string, bytes: number[]): File {
  return new File([new Uint8Array(bytes)], name);
}

function textFile(name: string, content: string): File {
  return new File([new TextEncoder().encode(content)], name);
}

describe('readFileAsText', () => {
  it('returns empty content for an empty file without reading it', async () => {
    const result = await readFileAsText(new File([], 'empty.json'));

    expect(result.content).toBe('');
    expect(result.byteLength).toBe(0);
    expect(result.encoding).toBe('utf-8');
  });

  it('decodes UTF-8 text', async () => {
    const result = await readFileAsText(textFile('a.json', '{"a": "héllo ✓"}'));

    expect(result.content).toBe('{"a": "héllo ✓"}');
    expect(result.encoding).toBe('utf-8');
    expect(result.byteOrderMark).toBe(false);
  });

  it('strips a UTF-8 byte-order mark', async () => {
    const bytes = [0xef, 0xbb, 0xbf, ...new TextEncoder().encode('{"a":1}')];
    const result = await readFileAsText(fileFromBytes('bom.json', bytes));

    expect(result.content).toBe('{"a":1}');
    expect(result.byteOrderMark).toBe(true);
  });

  it('decodes UTF-16LE via its BOM', async () => {
    const result = await readFileAsText(
      fileFromBytes('utf16.json', [0xff, 0xfe, 0x68, 0x00, 0x69, 0x00]),
    );

    expect(result.encoding).toBe('utf-16le');
    expect(result.content).toBe('hi');
  });

  it('falls back to a legacy encoding for invalid UTF-8', async () => {
    const result = await readFileAsText(fileFromBytes('latin.csv', [0x63, 0x61, 0x66, 0xe9]));

    expect(result.encoding).toBe('latin-1');
    expect(result.content).toBe('café');
  });

  it('rejects binary content before decoding it', async () => {
    const file = fileFromBytes('image.json', [0x50, 0x4b, 0x03, 0x04, 0x00, 0x01, 0x02]);

    await expect(readFileAsText(file)).rejects.toThrow(FileReadError);
    await expect(readFileAsText(file)).rejects.toMatchObject({ code: 'binary' });
  });

  it('reports progress ending at 100', async () => {
    const onProgress = vi.fn();
    await readFileAsText(textFile('a.json', '{"a":1}'), { onProgress });

    expect(onProgress).toHaveBeenCalled();
    const reported = onProgress.mock.calls.map(([value]) => value as number);
    expect(reported.at(-1)).toBe(100);
    // Progress must be monotonic — a bar that jumps backwards reads as a bug.
    for (let i = 1; i < reported.length; i++) {
      expect(reported[i]).toBeGreaterThanOrEqual(reported[i - 1] as number);
    }
  });

  it('rejects with an abort code when the signal fires first', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      readFileAsText(textFile('a.json', '{"a":1}'), { signal: controller.signal }),
    ).rejects.toMatchObject({ code: 'aborted' });
  });

  it('preserves the byte length of multi-byte content', async () => {
    // '✓' is three bytes; the reported size must be bytes, not characters.
    const result = await readFileAsText(textFile('a.md', '✓✓'));

    expect(result.content).toHaveLength(2);
    expect(result.byteLength).toBe(6);
  });
});
