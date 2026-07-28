/**
 * WASM acceleration hooks (plan 1.6.7).
 *
 * Architecture only in Phase 1: the loader defines the contract and always
 * resolves to the JavaScript implementation. When a WASM parser is adopted it
 * is registered here and everything upstream keeps working unchanged, because
 * every path falls back to JS on any failure.
 */

import { CHUNKED_READ_THRESHOLD_BYTES } from '@/lib/constants';

export type JsonParser = (text: string) => unknown;

let wasmSupport: boolean | null = null;

/** Feature-detect WebAssembly once, tolerating locked-down environments. */
export function isWasmSupported(): boolean {
  if (wasmSupport !== null) return wasmSupport;

  try {
    wasmSupport = typeof WebAssembly === 'object' && typeof WebAssembly.instantiate === 'function';
  } catch {
    wasmSupport = false;
  }

  return wasmSupport;
}

/** WASM only pays for itself once the payload is very large. */
export function shouldUseWasm(byteLength: number): boolean {
  return isWasmSupported() && byteLength >= CHUNKED_READ_THRESHOLD_BYTES;
}

/**
 * Resolve the JSON parser for a payload of the given size.
 * Currently always the native parser; the branch is kept so the call sites are
 * already written against the async contract.
 */
export async function loadJsonParser(byteLength: number): Promise<JsonParser> {
  if (shouldUseWasm(byteLength)) {
    // Reserved for a lazily imported simdjson-wasm build. Any failure here must
    // fall through to the native parser rather than surface to the user.
  }
  return JSON.parse;
}
