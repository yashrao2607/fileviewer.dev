import { CHUNKED_READ_THRESHOLD_BYTES, READ_CHUNK_SIZE_BYTES, SNIFF_BYTES } from '@/lib/constants';
import type { DetectedEncoding } from '@/types/file';
import { detectEncoding, looksBinary, stripBom } from './encodingDetector';

export interface ReadResult {
  content: string;
  encoding: DetectedEncoding;
  byteOrderMark: boolean;
  /** Size in bytes of the source blob. */
  byteLength: number;
}

export type ProgressCallback = (percent: number) => void;

export class FileReadError extends Error {
  constructor(
    message: string,
    readonly code: 'read-failed' | 'aborted' | 'binary' | 'empty' | 'too-large' = 'read-failed',
  ) {
    super(message);
    this.name = 'FileReadError';
  }
}

/** Read a Blob slice as an ArrayBuffer, with abort support. */
function readSlice(blob: Blob, signal?: AbortSignal): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new FileReadError('Read cancelled', 'aborted'));
      return;
    }

    const reader = new FileReader();

    const onAbort = () => {
      reader.abort();
      reject(new FileReadError('Read cancelled', 'aborted'));
    };

    reader.onload = () => {
      signal?.removeEventListener('abort', onAbort);
      resolve(reader.result as ArrayBuffer);
    };
    reader.onerror = () => {
      signal?.removeEventListener('abort', onAbort);
      reject(
        new FileReadError(
          'Could not read the file. It may be locked by another application.',
          'read-failed',
        ),
      );
    };

    signal?.addEventListener('abort', onAbort, { once: true });
    reader.readAsArrayBuffer(blob);
  });
}

/**
 * Read a file into text, detecting its encoding.
 *
 * Small files are read in one pass with real `onprogress` reporting. Files at
 * or above {@link CHUNKED_READ_THRESHOLD_BYTES} are read in slices so memory
 * stays bounded and progress is exact rather than simulated.
 */
export async function readFileAsText(
  file: File,
  options: { onProgress?: ProgressCallback; signal?: AbortSignal } = {},
): Promise<ReadResult> {
  const { onProgress, signal } = options;

  if (file.size === 0) {
    return { content: '', encoding: 'utf-8', byteOrderMark: false, byteLength: 0 };
  }

  // Sniff the head before committing to a full read: binary files are rejected
  // cheaply instead of after decoding hundreds of megabytes.
  const head = await readSlice(file.slice(0, Math.min(SNIFF_BYTES, file.size)), signal);
  if (looksBinary(head)) {
    throw new FileReadError(
      'This looks like a binary file, not text. Supported: JSON, YAML, XML, CSV, Markdown.',
      'binary',
    );
  }

  onProgress?.(file.size <= SNIFF_BYTES ? 90 : 5);

  if (file.size < CHUNKED_READ_THRESHOLD_BYTES) {
    const buffer = await readWithProgress(file, onProgress, signal);
    const detected = detectEncoding(buffer);
    onProgress?.(100);
    return {
      content: stripBom(detected.decoded),
      encoding: detected.encoding,
      byteOrderMark: detected.byteOrderMark,
      byteLength: file.size,
    };
  }

  return readChunked(file, onProgress, signal);
}

/** Single-pass read with native progress events. */
function readWithProgress(
  file: File,
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new FileReadError('Read cancelled', 'aborted'));
      return;
    }

    const reader = new FileReader();
    // Some platforms never report lengthComputable; a slow tick keeps the UI
    // honest ("something is happening") without faking completion.
    let ticker: ReturnType<typeof setInterval> | undefined;
    let simulated = 5;

    const cleanup = () => {
      if (ticker !== undefined) clearInterval(ticker);
      ticker = undefined;
      signal?.removeEventListener('abort', onAbort);
    };

    const onAbort = () => {
      cleanup();
      reader.abort();
      reject(new FileReadError('Read cancelled', 'aborted'));
    };

    reader.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        if (ticker !== undefined) {
          clearInterval(ticker);
          ticker = undefined;
        }
        onProgress?.(Math.min(90, Math.round((event.loaded / event.total) * 90)));
      } else if (ticker === undefined && onProgress) {
        // Asymptotic approach to 90% — never claims to have finished.
        ticker = setInterval(() => {
          simulated += (90 - simulated) * 0.15;
          onProgress(Math.round(simulated));
        }, 120);
      }
    };

    reader.onload = () => {
      cleanup();
      onProgress?.(95);
      resolve(reader.result as ArrayBuffer);
    };

    reader.onerror = () => {
      cleanup();
      reject(
        new FileReadError(
          'Could not read the file. It may be locked by another application.',
          'read-failed',
        ),
      );
    };

    signal?.addEventListener('abort', onAbort, { once: true });
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Slice-by-slice read with a streaming decoder.
 *
 * `TextDecoder({ stream: true })` carries partial multi-byte sequences across
 * chunk boundaries, so slicing never corrupts characters.
 */
async function readChunked(
  file: File,
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<ReadResult> {
  const firstChunk = await readSlice(file.slice(0, Math.min(4, file.size)), signal);
  const probe = detectEncoding(firstChunk);
  const encoding = probe.byteOrderMark ? probe.encoding : 'utf-8';
  const bomOffset = probe.byteOrderMark ? (encoding === 'utf-8' ? 3 : 2) : 0;

  const decoder = new TextDecoder(encoding, { fatal: false });
  const parts: string[] = [];

  for (let offset = bomOffset; offset < file.size; offset += READ_CHUNK_SIZE_BYTES) {
    if (signal?.aborted) throw new FileReadError('Read cancelled', 'aborted');

    const end = Math.min(offset + READ_CHUNK_SIZE_BYTES, file.size);
    const buffer = await readSlice(file.slice(offset, end), signal);
    parts.push(decoder.decode(buffer, { stream: end < file.size }));
    onProgress?.(Math.min(95, Math.round((end / file.size) * 95)));
  }

  onProgress?.(100);

  return {
    content: stripBom(parts.join('')),
    encoding,
    byteOrderMark: probe.byteOrderMark,
    byteLength: file.size,
  };
}
