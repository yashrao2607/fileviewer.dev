/// <reference lib="webworker" />

import { analyzeDocument } from '@/lib/analysis/analyzeDocument';
import type { ValidationContext } from '@/lib/validators';
import type { FileFormat, ParseResult } from '@/types/file';
import { serveWorker } from './harness';

export interface ParseRequest {
  content: string;
  format: FileFormat;
  context?: ValidationContext;
}

/**
 * Parsing and validation, off the main thread.
 *
 * The same `analyzeDocument` pipeline the main thread uses — a worker that
 * parsed differently would produce diagnostics that disagree with the ones the
 * editor shows, which is worse than being slow.
 */
serveWorker<ParseRequest, ParseResult>(({ content, format, context }) =>
  analyzeDocument(format, content, context ?? {}),
);
