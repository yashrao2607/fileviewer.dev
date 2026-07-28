import { describe, expect, it, vi } from 'vitest';
import { withExtension } from './download';
import { formatCount, formatDuration, formatFileSize, megabytesToBytes } from './fileSize';
import { fuzzySearch, highlightSegments } from './fuzzySearch';
import { isTypingTarget, matchesShortcut, normalizeEventKey, parseShortcut } from './keyboard';
import {
  clamp,
  createId,
  debounce,
  escapeRegExp,
  formatShortcut,
  isMacPlatform,
  truncateMiddle,
} from './utils';

describe('clamp', () => {
  it('constrains to the range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
  });

  it('returns the minimum for NaN rather than propagating it', () => {
    expect(clamp(Number.NaN, 2, 8)).toBe(2);
  });
});

describe('debounce', () => {
  it('runs once after the quiet period', () => {
    vi.useFakeTimers();
    const spy = vi.fn();
    const debounced = debounce(spy, 100);

    debounced('a');
    debounced('b');
    debounced('c');
    expect(spy).not.toHaveBeenCalled();

    vi.advanceTimersByTime(100);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith('c');
    vi.useRealTimers();
  });

  it('can be cancelled', () => {
    vi.useFakeTimers();
    const spy = vi.fn();
    const debounced = debounce(spy, 100);

    debounced();
    debounced.cancel();
    vi.advanceTimersByTime(500);

    expect(spy).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});

describe('createId', () => {
  it('produces unique values', () => {
    const ids = new Set(Array.from({ length: 500 }, createId));
    expect(ids.size).toBe(500);
  });
});

describe('truncateMiddle', () => {
  it('leaves short strings alone', () => {
    expect(truncateMiddle('short.json', 20)).toBe('short.json');
  });

  it('elides the middle and keeps both ends', () => {
    const result = truncateMiddle('a-very-long-file-name-indeed.json', 20);
    expect(result).toHaveLength(20);
    expect(result).toContain('…');
    expect(result.endsWith('json')).toBe(true);
  });
});

describe('escapeRegExp', () => {
  it('escapes regex metacharacters', () => {
    expect(new RegExp(escapeRegExp('a.b*c')).test('a.b*c')).toBe(true);
    expect(new RegExp(escapeRegExp('a.b*c')).test('axbxc')).toBe(false);
  });
});

describe('formatFileSize', () => {
  it.each([
    [0, '0 B'],
    [512, '512 B'],
    [1024, '1 KB'],
    [1536, '1.5 KB'],
    [1024 * 1024, '1 MB'],
    [1024 * 1024 * 1024, '1 GB'],
  ])('formats %i bytes as %s', (bytes, expected) => {
    expect(formatFileSize(bytes, 'en-US')).toBe(expected);
  });

  it('drops the decimal above 100 units', () => {
    expect(formatFileSize(150 * 1024, 'en-US')).toBe('150 KB');
  });

  it('handles invalid input', () => {
    expect(formatFileSize(-1)).toBe('—');
    expect(formatFileSize(Number.NaN)).toBe('—');
  });
});

describe('formatCount / formatDuration / megabytesToBytes', () => {
  it('groups counts by locale', () => {
    expect(formatCount(1234567, 'en-US')).toBe('1,234,567');
  });

  it('formats durations', () => {
    expect(formatDuration(0.4)).toBe('<1 ms');
    expect(formatDuration(42, 'en-US')).toBe('42 ms');
    expect(formatDuration(1500, 'en-US')).toBe('1.5 s');
    expect(formatDuration(-1)).toBe('—');
  });

  it('converts megabytes to bytes', () => {
    expect(megabytesToBytes(50)).toBe(52_428_800);
  });
});

describe('withExtension', () => {
  it('replaces an existing extension', () => {
    expect(withExtension('data.json', 'yaml')).toBe('data.yaml');
  });

  it('appends when there is none', () => {
    expect(withExtension('data', 'json')).toBe('data.json');
  });
});

describe('parseShortcut', () => {
  it('parses modifiers and the key', () => {
    const parsed = parseShortcut('ctrl+shift+f');
    expect(parsed).toMatchObject({ ctrl: true, shift: true, alt: false, key: 'f' });
  });

  it('resolves mod to ctrl on non-Apple platforms', () => {
    const parsed = parseShortcut('mod+k');
    expect(parsed.usesMod).toBe(true);
    // jsdom reports a Linux-like platform, so mod resolves to Ctrl.
    expect(parsed.ctrl || parsed.meta).toBe(true);
  });
});

describe('normalizeEventKey / matchesShortcut', () => {
  const event = (init: Partial<KeyboardEventInit> & { key: string; code?: string }) =>
    new KeyboardEvent('keydown', { code: '', ...init });

  it('normalises digits through the physical key code', () => {
    expect(normalizeEventKey(event({ key: '!', code: 'Digit1' }))).toBe('1');
  });

  it('lower-cases letters', () => {
    expect(normalizeEventKey(event({ key: 'K', code: 'KeyK' }))).toBe('k');
  });

  it('matches only when every modifier agrees', () => {
    const shortcut = parseShortcut('ctrl+k');
    expect(matchesShortcut(event({ key: 'k', ctrlKey: true }), shortcut)).toBe(true);
    expect(matchesShortcut(event({ key: 'k' }), shortcut)).toBe(false);
    expect(matchesShortcut(event({ key: 'k', ctrlKey: true, shiftKey: true }), shortcut)).toBe(
      false,
    );
  });
});

describe('isTypingTarget', () => {
  it('recognises form fields', () => {
    expect(isTypingTarget(document.createElement('input'))).toBe(true);
    expect(isTypingTarget(document.createElement('textarea'))).toBe(true);
    expect(isTypingTarget(document.createElement('div'))).toBe(false);
  });

  it('recognises the Monaco editor surface', () => {
    const editor = document.createElement('div');
    editor.className = 'monaco-editor';
    const child = document.createElement('span');
    editor.appendChild(child);
    document.body.appendChild(editor);

    expect(isTypingTarget(child)).toBe(true);
    document.body.removeChild(editor);
  });

  it('returns false for null', () => {
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe('fuzzySearch', () => {
  const items = [
    { label: 'Open file', keywords: 'browse upload' },
    { label: 'Format document', keywords: 'beautify prettify' },
    { label: 'Toggle dark mode', keywords: 'theme appearance' },
    { label: 'Close file', keywords: '' },
  ];

  const config = {
    keys: [
      { name: 'label', weight: 0.7 },
      { name: 'keywords', weight: 0.3 },
    ],
  };

  it('returns everything, unranked, for an empty query', () => {
    expect(fuzzySearch(items, '', config)).toHaveLength(items.length);
  });

  it('ranks a prefix match first', () => {
    const results = fuzzySearch(items, 'open', config);
    expect(results[0]?.item.label).toBe('Open file');
  });

  it('matches on keywords the label does not contain', () => {
    const results = fuzzySearch(items, 'beautify', config);
    expect(results[0]?.item.label).toBe('Format document');
  });

  it('returns match indices for highlighting', () => {
    const results = fuzzySearch(items, 'open', config);
    expect(results[0]?.indices.length).toBeGreaterThan(0);
  });

  it('returns nothing for a query that matches nothing', () => {
    expect(fuzzySearch(items, 'zzzzqqqq', config)).toHaveLength(0);
  });
});

describe('highlightSegments', () => {
  it('returns one unmatched segment when there are no indices', () => {
    expect(highlightSegments('hello', [])).toEqual([{ text: 'hello', matched: false, start: 0 }]);
  });

  it('splits into matched and unmatched runs', () => {
    const segments = highlightSegments('hello', [0, 1]);
    expect(segments).toEqual([
      { text: 'he', matched: true, start: 0 },
      { text: 'llo', matched: false, start: 2 },
    ]);
  });

  it('reports the source offset of each run, so React keys stay stable', () => {
    const segments = highlightSegments('command palette', [0, 1, 2, 8, 9]);
    for (const segment of segments) {
      expect('command palette'.slice(segment.start, segment.start + segment.text.length)).toBe(
        segment.text,
      );
    }
  });

  it('reconstructs the original text', () => {
    const segments = highlightSegments('command palette', [0, 1, 2, 8, 9]);
    expect(segments.map((s) => s.text).join('')).toBe('command palette');
  });
});

describe('formatShortcut', () => {
  it('renders named modifiers and keys', () => {
    // jsdom reports a non-Apple platform, so `mod` resolves to Ctrl.
    expect(formatShortcut('mod')).toBe('Ctrl');
    expect(formatShortcut('shift')).toBe('Shift');
    expect(formatShortcut('alt')).toBe('Alt');
    expect(formatShortcut('ctrl')).toBe('Ctrl');
    expect(formatShortcut('meta')).toBe('Win');
  });

  it('renders symbolic keys', () => {
    expect(formatShortcut('enter')).toBe('↵');
    expect(formatShortcut('escape')).toBe('Esc');
    expect(formatShortcut('arrowup')).toBe('↑');
    expect(formatShortcut('arrowdown')).toBe('↓');
    expect(formatShortcut('backspace')).toBe('⌫');
  });

  it('upper-cases single characters and passes longer keys through', () => {
    expect(formatShortcut('k')).toBe('K');
    expect(formatShortcut('F5')).toBe('F5');
  });

  it('joins a combination', () => {
    expect(formatShortcut('mod+shift+f')).toBe('Ctrl+Shift+F');
  });
});

describe('isMacPlatform', () => {
  it('detects an Apple platform from the user agent', () => {
    vi.stubGlobal('navigator', {
      platform: 'MacIntel',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    });
    expect(isMacPlatform()).toBe(true);
    vi.unstubAllGlobals();
  });

  it('returns false elsewhere', () => {
    vi.stubGlobal('navigator', { platform: 'Win32', userAgent: 'Mozilla/5.0 (Windows NT 10.0)' });
    expect(isMacPlatform()).toBe(false);
    vi.unstubAllGlobals();
  });

  it('prefers userAgentData when the engine exposes it', () => {
    vi.stubGlobal('navigator', {
      userAgentData: { platform: 'macOS' },
      platform: '',
      userAgent: 'Mozilla/5.0',
    });
    expect(isMacPlatform()).toBe(true);
    vi.unstubAllGlobals();
  });
});

describe('createId fallbacks', () => {
  it('uses getRandomValues when randomUUID is unavailable', () => {
    const original = globalThis.crypto;
    vi.stubGlobal('crypto', {
      getRandomValues: (array: Uint8Array) => {
        for (let i = 0; i < array.length; i++) array[i] = i;
        return array;
      },
    });

    const id = createId();
    expect(id).toMatch(/^[0-9a-f]{32}$/);

    vi.stubGlobal('crypto', original);
  });

  it('falls back to Math.random when no crypto is present', () => {
    const original = globalThis.crypto;
    vi.stubGlobal('crypto', undefined);

    expect(createId()).toMatch(/^id-/);

    vi.stubGlobal('crypto', original);
  });
});

describe('truncateMiddle edge cases', () => {
  it('handles a max length equal to the input length', () => {
    expect(truncateMiddle('abcdef', 6)).toBe('abcdef');
  });

  it('produces exactly maxLength characters when truncating', () => {
    for (const max of [5, 8, 11, 20]) {
      expect(truncateMiddle('a'.repeat(60), max)).toHaveLength(max);
    }
  });
});

describe('normalizeEventKey special keys', () => {
  it('maps the space bar to a readable name', () => {
    const event = new KeyboardEvent('keydown', { key: ' ', code: 'Space' });
    expect(normalizeEventKey(event)).toBe('space');
  });

  it('lower-cases named keys', () => {
    const event = new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight' });
    expect(normalizeEventKey(event)).toBe('arrowright');
  });
});

describe('isTypingTarget opt-out', () => {
  it('honours the data-shortcuts="off" escape hatch', () => {
    const region = document.createElement('div');
    region.setAttribute('data-shortcuts', 'off');
    const child = document.createElement('span');
    region.appendChild(child);
    document.body.appendChild(region);

    expect(isTypingTarget(child)).toBe(true);
    document.body.removeChild(region);
  });

  it('recognises a contenteditable host and its descendants', () => {
    const host = document.createElement('div');
    host.setAttribute('contenteditable', 'true');
    const child = document.createElement('span');
    host.appendChild(child);
    document.body.appendChild(host);

    expect(isTypingTarget(host)).toBe(true);
    expect(isTypingTarget(child)).toBe(true);
    document.body.removeChild(host);
  });

  it('ignores a non-element target', () => {
    expect(isTypingTarget(document)).toBe(false);
  });
});
