import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchTextFromUrl, filenameFromUrl, UrlFetchError, validateFetchUrl } from './fetchUrl';

describe('validateFetchUrl', () => {
  it('accepts an allow-listed https host', () => {
    const url = validateFetchUrl('https://raw.githubusercontent.com/u/r/main/a.json');
    expect(url.hostname).toBe('raw.githubusercontent.com');
  });

  it('rejects malformed input', () => {
    expect(() => validateFetchUrl('not a url')).toThrow(UrlFetchError);
    try {
      validateFetchUrl('not a url');
    } catch (error) {
      expect((error as UrlFetchError).code).toBe('invalid-url');
    }
  });

  it('rejects non-https schemes', () => {
    for (const input of [
      'http://raw.githubusercontent.com/a.json',
      'file:///etc/passwd',
      'javascript:alert(1)',
    ]) {
      expect(() => validateFetchUrl(input)).toThrow(UrlFetchError);
    }
  });

  it('rejects hosts that are not on the allow-list', () => {
    expect(() => validateFetchUrl('https://evil.example.com/a.json')).toThrow(UrlFetchError);
    try {
      validateFetchUrl('https://evil.example.com/a.json');
    } catch (error) {
      expect((error as UrlFetchError).code).toBe('blocked-host');
    }
  });

  it('is not fooled by a lookalike host', () => {
    expect(() => validateFetchUrl('https://raw.githubusercontent.com.evil.example/a.json')).toThrow(
      UrlFetchError,
    );
  });
});

describe('filenameFromUrl', () => {
  it('takes the last path segment', () => {
    const url = new URL('https://raw.githubusercontent.com/u/r/main/data.json?ref=x');
    expect(filenameFromUrl(url)).toBe('data.json');
  });

  it('decodes percent-encoded names', () => {
    const url = new URL('https://raw.githubusercontent.com/u/r/my%20file.yaml');
    expect(filenameFromUrl(url)).toBe('my file.yaml');
  });

  it('falls back to the hostname for a bare origin', () => {
    expect(filenameFromUrl(new URL('https://raw.githubusercontent.com/'))).toBe(
      'raw.githubusercontent.com',
    );
  });
});

describe('fetchTextFromUrl', () => {
  const URL_OK = 'https://raw.githubusercontent.com/u/r/main/data.json';

  function mockFetch(response: Response) {
    return vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the body, a filename and the byte length', async () => {
    mockFetch(
      new Response('{"a":1}', {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const result = await fetchTextFromUrl(URL_OK, { maxBytes: 1024 });

    expect(result.content).toBe('{"a":1}');
    expect(result.name).toBe('data.json');
    expect(result.byteLength).toBe(7);
    expect(result.contentType).toContain('application/json');
  });

  it('strips a byte-order mark from the response', async () => {
    const body = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('{"a":1}')]);
    mockFetch(new Response(body, { status: 200 }));

    const result = await fetchTextFromUrl(URL_OK, { maxBytes: 1024 });
    expect(result.content).toBe('{"a":1}');
  });

  it('surfaces an HTTP error status', async () => {
    mockFetch(new Response('nope', { status: 404, statusText: 'Not Found' }));

    await expect(fetchTextFromUrl(URL_OK, { maxBytes: 1024 })).rejects.toMatchObject({
      code: 'http-error',
    });
  });

  it('rejects before downloading when content-length exceeds the cap', async () => {
    mockFetch(
      new Response('{"a":1}', {
        status: 200,
        headers: { 'content-length': '99999999' },
      }),
    );

    await expect(fetchTextFromUrl(URL_OK, { maxBytes: 1024 })).rejects.toMatchObject({
      code: 'too-large',
    });
  });

  it('rejects a body that exceeds the cap while streaming', async () => {
    // No content-length header, so the ceiling can only be enforced mid-stream.
    mockFetch(new Response('x'.repeat(5000), { status: 200 }));

    await expect(fetchTextFromUrl(URL_OK, { maxBytes: 100 })).rejects.toMatchObject({
      code: 'too-large',
    });
  });

  it('reports a network failure without leaking the raw error', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(fetchTextFromUrl(URL_OK, { maxBytes: 1024 })).rejects.toMatchObject({
      code: 'network',
    });
  });

  it('never issues a request for a blocked host', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await expect(
      fetchTextFromUrl('https://evil.example.com/a.json', { maxBytes: 1024 }),
    ).rejects.toMatchObject({ code: 'blocked-host' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('sends no credentials or referrer', async () => {
    const fetchSpy = mockFetch(new Response('{}', { status: 200 }));
    await fetchTextFromUrl(URL_OK, { maxBytes: 1024 });

    const init = fetchSpy.mock.calls[0]?.[1];
    expect(init?.credentials).toBe('omit');
    expect(init?.referrerPolicy).toBe('no-referrer');
  });
});
