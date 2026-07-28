/// <reference lib="webworker" />

import { computeDiff, type DiffResult } from '@/lib/diff/diffEngine';
import { serveWorker } from './harness';

export interface DiffRequest {
  left: string;
  right: string;
}

/**
 * Line and word diffing, off the main thread.
 *
 * Myers on two 1 MB files is comfortably past a frame budget, and the result is
 * plain data, so the structured clone back is cheap relative to the work.
 */
serveWorker<DiffRequest, DiffResult>(({ left, right }) => computeDiff(left, right));
