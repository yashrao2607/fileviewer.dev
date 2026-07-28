import type { ValidationContext } from '@/lib/validators';

/**
 * Ambient inputs to document analysis.
 *
 * `fileStore` re-analyses a document on every content change, and that analysis
 * depends on a user setting (the JSON Schema). Importing `settingsStore` there
 * would create exactly the store-to-store dependency the architecture forbids,
 * so the value is mirrored here and kept in sync by `stores/coordination.ts`.
 */
let context: ValidationContext = {};

export function getAnalysisContext(): ValidationContext {
  return context;
}

export function setAnalysisContext(next: ValidationContext): void {
  context = next;
}

/** Test helper — restores the empty default. */
export function resetAnalysisContext(): void {
  context = {};
}
