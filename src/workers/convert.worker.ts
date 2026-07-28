/// <reference lib="webworker" />

import {
  type ConversionOptions,
  type ConversionResult,
  convert,
} from '@/lib/conversion/conversionEngine';
import type { FileFormat } from '@/types/file';
import { serveWorker } from './harness';

export interface ConvertRequest {
  content: string;
  sourceFormat: FileFormat;
  targetFormat: FileFormat;
  options?: Partial<ConversionOptions>;
}

/** Format conversion, off the main thread. */
serveWorker<ConvertRequest, ConversionResult>((request) =>
  convert(request.content, request.sourceFormat, request.targetFormat, request.options ?? {}),
);
