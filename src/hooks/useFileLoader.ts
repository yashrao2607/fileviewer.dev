import { useCallback, useEffect, useRef } from 'react';
import { PROGRESS_THRESHOLD_BYTES } from '@/lib/constants';
import { appEvents } from '@/lib/events/eventBus';
import { fetchTextFromUrl, UrlFetchError } from '@/lib/file/fetchUrl';
import { FileReadError, readFileAsText } from '@/lib/file/readFile';
import { formatFileSize, megabytesToBytes } from '@/lib/fileSize';
import { detectFormat, isDangerousExtension, looksLikeHtml } from '@/lib/formats/detectFormat';
import { getSample } from '@/lib/samples';
import { useFileStore } from '@/stores/fileStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { toast } from '@/stores/toastStore';
import { useUiStore } from '@/stores/uiStore';
import type { DetectedEncoding, FileFormat } from '@/types/file';

export interface FileLoaderApi {
  loadFromFile: (file: File) => Promise<string | null>;
  loadFromFiles: (files: File[]) => Promise<void>;
  loadFromUrl: (url: string) => Promise<string | null>;
  loadFromText: (content: string, name?: string, format?: FileFormat) => string | null;
  loadSample: (sampleId: string) => string | null;
  cancel: () => void;
}

interface OpenDetectedInput {
  name: string;
  content: string;
  size: number;
  encoding?: DetectedEncoding;
  path?: string;
}

/**
 * The single entry point for getting content into the app.
 *
 * Every source funnels through the same guards — size limit, extension safety,
 * binary sniffing, format detection — so no path can bypass them.
 */
export function useFileLoader(): FileLoaderApi {
  const openFile = useFileStore((state) => state.openFile);
  const maxFileSizeMb = useSettingsStore((state) => state.maxFileSizeMb);
  const setDialog = useUiStore((state) => state.setDialog);
  const setLoading = useUiStore((state) => state.setLoading);
  const setProgress = useUiStore((state) => state.setProgress);

  const abortRef = useRef<AbortController | null>(null);

  // A pending read must not outlive the component that started it.
  useEffect(() => () => abortRef.current?.abort(), []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
  }, [setLoading]);

  const guardSize = useCallback(
    (bytes: number, label: string): boolean => {
      const maxBytes = megabytesToBytes(maxFileSizeMb);
      if (bytes <= maxBytes) return true;

      toast.warning(`${label} is too large (${formatFileSize(bytes)}).`, {
        description: `The current limit is ${formatFileSize(maxBytes)}.`,
        action: { label: 'Change limit', onClick: () => setDialog('settings') },
      });
      appEvents.emit({ type: 'file:error', reason: 'too-large' });
      return false;
    },
    [maxFileSizeMb, setDialog],
  );

  /** Detect the format, warn about anything surprising, then open a tab. */
  const openDetected = useCallback(
    (input: OpenDetectedInput): string => {
      const detection = detectFormat(input.name, input.content);

      if (detection.format === 'xml' && looksLikeHtml(input.content)) {
        toast.warning(`${input.name} looks like HTML.`, {
          description: 'It is shown as inert markup and is never rendered as a page.',
        });
      }

      if (detection.conflict) {
        toast.info(`${input.name} was opened as ${detection.format.toUpperCase()}.`, {
          description: `The extension suggests ${detection.conflict.fromExtension.toUpperCase()}, but the content disagrees.`,
        });
      }

      return openFile({
        name: input.name,
        content: input.content,
        format: detection.format,
        formatConfidence: detection.confidence,
        size: input.size,
        ...(input.encoding !== undefined ? { encoding: input.encoding } : {}),
        ...(input.path !== undefined ? { path: input.path } : {}),
      });
    },
    [openFile],
  );

  const loadFromFile = useCallback(
    async (file: File): Promise<string | null> => {
      // Executable payloads are refused before a single byte is read.
      if (isDangerousExtension(file.name)) {
        toast.error(`${file.name} is not a supported data file.`, {
          description: 'Supported formats: JSON, YAML, XML, CSV, Markdown.',
        });
        appEvents.emit({ type: 'file:error', reason: 'dangerous-extension' });
        return null;
      }

      if (!guardSize(file.size, file.name)) return null;

      const controller = new AbortController();
      abortRef.current = controller;

      const showProgress = file.size >= PROGRESS_THRESHOLD_BYTES;
      if (showProgress) setLoading(true, file.name);

      try {
        const result = await readFileAsText(file, {
          signal: controller.signal,
          ...(showProgress ? { onProgress: setProgress } : {}),
        });

        if (result.content.trim().length === 0) {
          toast.info(`${file.name} is empty.`, {
            description: 'Opened anyway — start typing or paste content.',
          });
        }

        return openDetected({
          name: file.name,
          content: result.content,
          encoding: result.encoding,
          size: result.byteLength,
        });
      } catch (error) {
        if (error instanceof FileReadError) {
          if (error.code === 'aborted') return null;
          toast.error(error.message);
        } else {
          toast.error(`Could not open ${file.name}.`, {
            description: error instanceof Error ? error.message : undefined,
          });
        }
        appEvents.emit({ type: 'file:error', reason: 'read-failed' });
        return null;
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        if (showProgress) setLoading(false);
      }
    },
    [guardSize, openDetected, setLoading, setProgress],
  );

  const loadFromFiles = useCallback(
    async (files: File[]): Promise<void> => {
      // Sequential rather than parallel: several large reads at once exhaust
      // memory on modest machines, and tab order should follow drop order.
      for (const file of files) {
        await loadFromFile(file);
      }
    },
    [loadFromFile],
  );

  const loadFromUrl = useCallback(
    async (url: string): Promise<string | null> => {
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true, url);

      try {
        const result = await fetchTextFromUrl(url, {
          maxBytes: megabytesToBytes(maxFileSizeMb),
          signal: controller.signal,
        });

        return openDetected({
          name: result.name,
          content: result.content,
          size: result.byteLength,
          path: result.url,
        });
      } catch (error) {
        toast.error(error instanceof UrlFetchError ? error.message : 'Could not load that URL.');
        appEvents.emit({ type: 'file:error', reason: 'url-fetch' });
        return null;
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setLoading(false);
      }
    },
    [maxFileSizeMb, openDetected, setLoading],
  );

  const loadFromText = useCallback(
    (content: string, name?: string, format?: FileFormat): string | null => {
      if (content.trim().length === 0) {
        toast.warning('Nothing to open — the pasted content is empty.');
        return null;
      }

      const detection = format ? { format, confidence: 1 } : detectFormat(name ?? '', content);
      const extension = detection.format === 'markdown' ? 'md' : detection.format;

      return openFile({
        name: name ?? `pasted.${extension}`,
        content,
        format: detection.format,
        formatConfidence: detection.confidence,
      });
    },
    [openFile],
  );

  const loadSample = useCallback(
    (sampleId: string): string | null => {
      const sample = getSample(sampleId);
      if (!sample) {
        toast.error('That sample is no longer available.');
        return null;
      }

      return openFile({
        name: sample.name,
        content: sample.content,
        format: sample.format,
        formatConfidence: 1,
      });
    },
    [openFile],
  );

  return { loadFromFile, loadFromFiles, loadFromUrl, loadFromText, loadSample, cancel };
}
