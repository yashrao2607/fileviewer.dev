import { create } from 'zustand';
import {
  type ConversionOptions,
  DEFAULT_CONVERSION_OPTIONS,
} from '@/lib/conversion/conversionEngine';
import { createId } from '@/lib/utils';
import type { FileFormat } from '@/types/file';

export interface ConversionHistoryEntry {
  id: string;
  sourceFile: string;
  sourceFormat: FileFormat;
  targetFormat: FileFormat;
  wasLossless: boolean;
  warningCount: number;
  durationMs: number;
  succeeded: boolean;
  timestamp: number;
}

/** History depth. Fifty covers a working session without bloating memory. */
const MAX_HISTORY = 50;

interface ConversionStore {
  targetFormat: FileFormat;
  options: ConversionOptions;
  history: ConversionHistoryEntry[];

  setTargetFormat: (format: FileFormat) => void;
  setOptions: (patch: Partial<ConversionOptions>) => void;
  resetOptions: () => void;
  recordConversion: (entry: Omit<ConversionHistoryEntry, 'id' | 'timestamp'>) => void;
  clearHistory: () => void;
}

/**
 * Conversion settings and history.
 *
 * History is memory-only by design: an entry names a file the user converted,
 * and writing that to localStorage would leave a record of their filenames on
 * disk — which is exactly the trade this app exists to avoid.
 */
export const useConversionStore = create<ConversionStore>()((set) => ({
  targetFormat: 'json',
  options: DEFAULT_CONVERSION_OPTIONS,
  history: [],

  setTargetFormat: (format) => set({ targetFormat: format }),

  setOptions: (patch) => set((state) => ({ options: { ...state.options, ...patch } })),

  resetOptions: () => set({ options: DEFAULT_CONVERSION_OPTIONS }),

  recordConversion: (entry) =>
    set((state) => ({
      history: [{ ...entry, id: createId(), timestamp: Date.now() }, ...state.history].slice(
        0,
        MAX_HISTORY,
      ),
    })),

  clearHistory: () => set({ history: [] }),
}));

export const getConversionStore = (): ConversionStore => useConversionStore.getState();
