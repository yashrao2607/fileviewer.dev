import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyToClipboard, readFromClipboard } from './clipboard';
import { downloadAs, downloadText, withExtension } from './download';
import { detectFormat } from './formats/detectFormat';
import { parseFormat } from './formats/parseAll';
import { getSample, SAMPLE_FILES } from './samples';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('copyToClipboard', () => {
  it('uses the async clipboard API when available', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });

    await expect(copyToClipboard('hello')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('hello');
  });

  it('falls back to execCommand when the API rejects', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const execCommand = vi.fn().mockReturnValue(true);
    vi.stubGlobal('document', Object.assign(document, { execCommand }));

    await expect(copyToClipboard('hello')).resolves.toBe(true);
    expect(execCommand).toHaveBeenCalledWith('copy');
  });

  it('leaves no textarea behind after the fallback path', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: undefined });
    vi.stubGlobal('document', Object.assign(document, { execCommand: () => true }));

    await copyToClipboard('hello');
    expect(document.querySelectorAll('textarea')).toHaveLength(0);
  });
});

describe('readFromClipboard', () => {
  it('returns the clipboard text', async () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { readText: vi.fn().mockResolvedValue('pasted') },
    });

    await expect(readFromClipboard()).resolves.toBe('pasted');
  });

  it('returns null when the read is denied', async () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { readText: vi.fn().mockRejectedValue(new Error('denied')) },
    });

    await expect(readFromClipboard()).resolves.toBeNull();
  });
});

describe('downloadText', () => {
  it('creates a blob URL, clicks a link and cleans up', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const createObjectURL = vi.fn(() => 'blob:x');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }));

    downloadText('data.json', '{"a":1}', 'application/json');

    expect(createObjectURL).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    // The anchor must not linger in the document.
    expect(document.querySelectorAll('a[download]')).toHaveLength(0);
  });

  it('derives the extension from the target format', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe('data.yaml');
    });
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL() {} }),
    );

    downloadAs('data.json', 'a: 1', 'yaml');
    expect(click).toHaveBeenCalled();
  });
});

describe('withExtension', () => {
  it('handles names with dots in the middle', () => {
    expect(withExtension('my.data.file.json', 'yaml')).toBe('my.data.file.yaml');
  });
});

describe('sample files', () => {
  it('exposes one sample per supported format', () => {
    const formats = new Set(SAMPLE_FILES.map((sample) => sample.format));
    expect(formats).toEqual(new Set(['json', 'yaml', 'xml', 'csv', 'markdown']));
  });

  it('has unique ids', () => {
    const ids = SAMPLE_FILES.map((sample) => sample.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('looks up a sample by id and returns undefined otherwise', () => {
    expect(getSample('sample-json')?.name).toBe('package.json');
    expect(getSample('nope')).toBeUndefined();
  });

  // A broken sample would greet every first-time visitor with an error.
  it.each(SAMPLE_FILES)('$name parses cleanly and is detected as $format', (sample) => {
    expect(detectFormat(sample.name, sample.content).format).toBe(sample.format);

    const result = parseFormat(sample.format, sample.content);
    expect(result.errors).toHaveLength(0);
  });
});
