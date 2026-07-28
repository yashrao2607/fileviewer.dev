import { ALLOWED_FETCH_HOSTS, URL_FETCH_TIMEOUT_MS } from '@/lib/constants';
import { formatFileSize } from '@/lib/fileSize';
import { stripBom } from './encodingDetector';

export type UrlFetchErrorCode =
  | 'invalid-url'
  | 'blocked-scheme'
  | 'blocked-host'
  | 'timeout'
  | 'network'
  | 'http-error'
  | 'too-large';

export class UrlFetchError extends Error {
  constructor(
    message: string,
    readonly code: UrlFetchErrorCode,
  ) {
    super(message);
    this.name = 'UrlFetchError';
  }
}

export interface UrlFetchResult {
  content: string;
  /** Filename derived from the URL path. */
  name: string;
  url: string;
  contentType: string | null;
  byteLength: number;
}

/**
 * Validate a user-supplied URL.
 *
 * Only https is accepted (http would be blocked by mixed-content rules anyway),
 * and only hosts on the allow-list — an unrestricted client-side fetcher is an
 * SSRF-flavoured abuse vector and a CORS dead end for most origins.
 */
export function validateFetchUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new UrlFetchError('That does not look like a valid URL.', 'invalid-url');
  }

  if (url.protocol !== 'https:') {
    throw new UrlFetchError('Only https:// URLs can be loaded.', 'blocked-scheme');
  }

  const allowed = (ALLOWED_FETCH_HOSTS as readonly string[]).includes(url.hostname);
  if (!allowed) {
    throw new UrlFetchError(
      `${url.hostname} is not on the allow-list. Supported: ${ALLOWED_FETCH_HOSTS.join(', ')}.`,
      'blocked-host',
    );
  }

  return url;
}

/** Turn `https://host/a/b/data.json?x=1` into `data.json`. */
export function filenameFromUrl(url: URL): string {
  const last = url.pathname.split('/').filter(Boolean).pop();
  return last && last.length > 0 ? decodeURIComponent(last) : url.hostname;
}

/**
 * Fetch a text file over HTTPS with a timeout and a hard size ceiling.
 * The ceiling is enforced while streaming so an oversized response is aborted
 * rather than buffered.
 */
export async function fetchTextFromUrl(
  input: string,
  options: { maxBytes: number; signal?: AbortSignal } = { maxBytes: 50 * 1024 * 1024 },
): Promise<UrlFetchResult> {
  const url = validateFetchUrl(input);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), URL_FETCH_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { Accept: 'text/plain, application/json, text/*, */*;q=0.5' },
    });

    if (!response.ok) {
      throw new UrlFetchError(
        `Server responded ${response.status} ${response.statusText || ''}`.trim(),
        'http-error',
      );
    }

    const declaredLength = Number(response.headers.get('content-length') ?? '0');
    if (declaredLength > options.maxBytes) {
      controller.abort();
      throw new UrlFetchError(
        `Remote file is ${formatFileSize(declaredLength)} — over the ${formatFileSize(
          options.maxBytes,
        )} limit.`,
        'too-large',
      );
    }

    const buffer = await readCapped(response, options.maxBytes, controller);
    const content = stripBom(new TextDecoder('utf-8').decode(buffer));

    return {
      content,
      name: filenameFromUrl(url),
      url: url.toString(),
      contentType: response.headers.get('content-type'),
      byteLength: buffer.byteLength,
    };
  } catch (error) {
    if (error instanceof UrlFetchError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new UrlFetchError(
        `Request timed out after ${URL_FETCH_TIMEOUT_MS / 1000}s.`,
        'timeout',
      );
    }
    // A CORS rejection surfaces as an opaque TypeError; say something useful.
    throw new UrlFetchError(
      'Could not reach that URL. It may be offline or blocked by CORS.',
      'network',
    );
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
}

/** Drain a response body, aborting as soon as it exceeds `maxBytes`. */
async function readCapped(
  response: Response,
  maxBytes: number,
  controller: AbortController,
): Promise<Uint8Array> {
  if (!response.body) {
    const buffer = new Uint8Array(await response.arrayBuffer());
    if (buffer.byteLength > maxBytes) {
      throw new UrlFetchError(
        `Remote file is ${formatFileSize(buffer.byteLength)} — over the ${formatFileSize(
          maxBytes,
        )} limit.`,
        'too-large',
      );
    }
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;

    total += value.byteLength;
    if (total > maxBytes) {
      controller.abort();
      throw new UrlFetchError(
        `Remote file exceeds the ${formatFileSize(maxBytes)} limit.`,
        'too-large',
      );
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}
