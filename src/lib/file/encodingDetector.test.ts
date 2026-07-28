import { describe, expect, it } from 'vitest';
import { detectEncoding, looksBinary, stripBom } from './encodingDetector';

/** Build an ArrayBuffer from raw byte values. */
function bytes(...values: number[]): ArrayBuffer {
  return new Uint8Array(values).buffer;
}

function utf8(text: string): ArrayBuffer {
  return new TextEncoder().encode(text).buffer as ArrayBuffer;
}

describe('detectEncoding', () => {
  it('detects a UTF-8 BOM and strips it', () => {
    const withBom = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('hello')]);
    const result = detectEncoding(withBom.buffer as ArrayBuffer);

    expect(result.encoding).toBe('utf-8');
    expect(result.confidence).toBe(100);
    expect(result.byteOrderMark).toBe(true);
    expect(result.decoded).toBe('hello');
  });

  it('detects a UTF-16LE BOM', () => {
    const result = detectEncoding(bytes(0xff, 0xfe, 0x68, 0x00, 0x69, 0x00));
    expect(result.encoding).toBe('utf-16le');
    expect(result.byteOrderMark).toBe(true);
    expect(result.decoded).toBe('hi');
  });

  it('detects a UTF-16BE BOM', () => {
    const result = detectEncoding(bytes(0xfe, 0xff, 0x00, 0x68, 0x00, 0x69));
    expect(result.encoding).toBe('utf-16be');
    expect(result.byteOrderMark).toBe(true);
  });

  it('accepts BOM-less UTF-8 with high confidence', () => {
    const result = detectEncoding(utf8('héllo wörld — ✓'));
    expect(result.encoding).toBe('utf-8');
    expect(result.confidence).toBe(95);
    expect(result.byteOrderMark).toBe(false);
    expect(result.decoded).toBe('héllo wörld — ✓');
  });

  it('falls back to latin-1 for invalid UTF-8', () => {
    // 0xE9 is "é" in latin-1 and an invalid lone lead byte in UTF-8.
    const result = detectEncoding(bytes(0x63, 0x61, 0x66, 0xe9));
    expect(result.encoding).toBe('latin-1');
    expect(result.confidence).toBe(60);
    expect(result.decoded).toBe('café');
  });

  it('handles an empty buffer', () => {
    const result = detectEncoding(new ArrayBuffer(0));
    expect(result.decoded).toBe('');
  });
});

describe('stripBom', () => {
  it('removes a leading U+FEFF', () => {
    expect(stripBom('﻿data')).toBe('data');
  });

  it('leaves other content untouched', () => {
    expect(stripBom('data')).toBe('data');
    expect(stripBom('')).toBe('');
  });
});

describe('looksBinary', () => {
  it('flags content containing NUL bytes', () => {
    expect(looksBinary(bytes(0x50, 0x4b, 0x03, 0x00, 0x04))).toBe(true);
  });

  it('does not flag plain text', () => {
    expect(looksBinary(utf8('{"a": 1}\n'))).toBe(false);
  });

  it('does not flag UTF-16, whose NUL bytes are legitimate', () => {
    expect(looksBinary(bytes(0xff, 0xfe, 0x68, 0x00, 0x69, 0x00))).toBe(false);
  });
});
