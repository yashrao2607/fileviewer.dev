import type { DetectedEncoding, EncodingResult } from '@/types/file';

/**
 * Detect the text encoding of a byte buffer and decode it.
 *
 * Order of evidence, strongest first:
 *   1. Byte-order mark — conclusive.
 *   2. Strict UTF-8 decode — rejects invalid sequences, so a clean pass is
 *      strong evidence (statistically, non-UTF-8 bytes fail quickly).
 *   3. Latin-1 — never fails, so it is the terminal fallback.
 */
export function detectEncoding(buffer: ArrayBuffer): EncodingResult {
  const bytes = new Uint8Array(buffer);

  // 1. Byte-order marks.
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return {
      encoding: 'utf-8',
      confidence: 100,
      decoded: decode('utf-8', buffer.slice(3)),
      byteOrderMark: true,
    };
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return {
      encoding: 'utf-16be',
      confidence: 100,
      decoded: decode('utf-16be', buffer.slice(2)),
      byteOrderMark: true,
    };
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return {
      encoding: 'utf-16le',
      confidence: 100,
      decoded: decode('utf-16le', buffer.slice(2)),
      byteOrderMark: true,
    };
  }

  // 2. Strict UTF-8.
  try {
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    return { encoding: 'utf-8', confidence: 95, decoded, byteOrderMark: false };
  } catch {
    // Not valid UTF-8 — fall through.
  }

  // 3. Latin-1 (windows-1252 superset in practice).
  return {
    encoding: 'latin-1',
    confidence: 60,
    decoded: decode('latin-1', buffer),
    byteOrderMark: false,
  };
}

/**
 * Our encoding names mapped to WHATWG decoder labels.
 *
 * `latin-1` is *not* a valid label — the spec spells it `latin1`, and every
 * ISO-8859-1 label is an alias of windows-1252, which is what browsers actually
 * decode with. Passing the wrong label throws, and the resulting fallback would
 * silently produce replacement characters.
 */
const DECODER_LABELS: Record<DetectedEncoding, string> = {
  'utf-8': 'utf-8',
  'utf-16le': 'utf-16le',
  'utf-16be': 'utf-16be',
  'latin-1': 'windows-1252',
  'windows-1252': 'windows-1252',
};

/**
 * Decode with a graceful fallback: some engines ship without full ICU and do
 * not implement every legacy label, and a viewer must never hard-fail on an
 * exotic encoding.
 */
function decode(encoding: DetectedEncoding, buffer: ArrayBuffer): string {
  try {
    return new TextDecoder(DECODER_LABELS[encoding]).decode(buffer);
  } catch {
    return new TextDecoder('utf-8').decode(buffer);
  }
}

/**
 * Strip a leading BOM from an already-decoded string. `FileReader.readAsText`
 * usually removes it, but pasted and fetched content may still carry U+FEFF.
 */
export function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/**
 * Heuristic binary check: a NUL byte in the first sample is the standard
 * signal that a file is not text. Prevents rendering megabytes of mojibake.
 */
export function looksBinary(buffer: ArrayBuffer, sampleBytes = 8192): boolean {
  const bytes = new Uint8Array(buffer, 0, Math.min(sampleBytes, buffer.byteLength));
  // UTF-16 legitimately contains NUL bytes; a BOM rules out the binary verdict.
  if (bytes.length >= 2) {
    const isUtf16Bom =
      (bytes[0] === 0xfe && bytes[1] === 0xff) || (bytes[0] === 0xff && bytes[1] === 0xfe);
    if (isUtf16Bom) return false;
  }
  return bytes.includes(0);
}
