import { parseBudgetFor, perfMonitor } from '@/lib/performance/budgets';
import { createId } from '@/lib/utils';
import { workerPool, workersSupported } from '@/lib/workers/workerPool';
import type { FileFormat, ParseResult } from '@/types/file';
import type { ParseRequest } from '@/workers/parse.worker';
import { getAnalysisContext } from './analysisContext';
import { analyzeDocument } from './analyzeDocument';

/**
 * Content at or above this size is analysed in a worker.
 *
 * Below it the structured clone of the content in and the parsed data out costs
 * more than the parse itself, and the round trip adds a frame of latency to
 * something that was already imperceptible.
 */
export const WORKER_PARSE_THRESHOLD_BYTES = 512 * 1024;

/** True when this document is large enough to be worth a worker. */
export function shouldAnalyzeInWorker(content: string): boolean {
  return workersSupported() && content.length >= WORKER_PARSE_THRESHOLD_BYTES;
}

/** A placeholder result for a document whose analysis is still running. */
export function pendingParseResult(format: FileFormat, content: string): ParseResult {
  return {
    data: null,
    errors: [],
    warnings: [],
    metadata: {
      lineCount: content.length === 0 ? 0 : content.split('\n').length,
      charCount: content.length,
      format,
      parseTime: 0,
    },
  };
}

/**
 * Analyse a document, in a worker when it is large enough to be worth it.
 *
 * Falls back to the main thread whenever workers are unavailable or the worker
 * fails: a file that cannot be analysed off-thread must still be readable, and
 * silently showing an unparsed document would be a worse outcome than a brief
 * freeze.
 */
export async function analyzeAsync(
  format: FileFormat,
  content: string,
  signal?: AbortSignal,
): Promise<ParseResult> {
  const budget = parseBudgetFor(content.length);

  if (!shouldAnalyzeInWorker(content)) {
    return perfMonitor.measure(budget, () =>
      analyzeDocument(format, content, getAnalysisContext()),
    );
  }

  const request: ParseRequest = { content, format, context: getAnalysisContext() };
  const started = performance.now();

  try {
    const result = await workerPool.execute<ParseResult>({
      id: createId(),
      kind: 'parse',
      payload: request,
      // The document is unreadable until this lands, so nothing outranks it.
      priority: 'high',
      ...(signal ? { signal } : {}),
    });

    perfMonitor.record(budget, performance.now() - started);
    return result;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;

    console.warn('[analysis] worker parse failed; analysing on the main thread.', error);
    return perfMonitor.measure(budget, () =>
      analyzeDocument(format, content, getAnalysisContext()),
    );
  }
}
