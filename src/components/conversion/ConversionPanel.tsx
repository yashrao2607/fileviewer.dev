import { ArrowRight, Download, ExternalLink, TriangleAlert } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FORMATS } from '@/lib/constants';
import {
  type ConversionResult,
  conversionTargetsFor,
  convert,
} from '@/lib/conversion/conversionEngine';
import { downloadAs, withExtension } from '@/lib/download';
import { monacoLanguageFor } from '@/lib/editor/languageMap';
import { perfMonitor } from '@/lib/performance/budgets';
import { createId } from '@/lib/utils';
import { workerPool, workersSupported } from '@/lib/workers/workerPool';
import { useConversionStore } from '@/stores/conversionStore';
import { useFileStore } from '@/stores/fileStore';
import { useToastStore } from '@/stores/toastStore';
import type { FileFormat, FileTab } from '@/types/file';
import type { ConvertRequest } from '@/workers/convert.worker';
import { CodePane } from '../editor/CodePane';
import { Button } from '../ui/Button';
import { LossBadge } from './LossBadge';

/** Above this size, conversion waits for an explicit click. */
const AUTO_PREVIEW_LIMIT_BYTES = 512 * 1024;

/** Above this, conversion runs in a worker rather than blocking the frame. */
const WORKER_LIMIT_BYTES = 256 * 1024;

export function ConversionPanel({ tab, onClose }: { tab: FileTab; onClose: () => void }) {
  const targetFormat = useConversionStore((state) => state.targetFormat);
  const setTargetFormat = useConversionStore((state) => state.setTargetFormat);
  const options = useConversionStore((state) => state.options);
  const setOptions = useConversionStore((state) => state.setOptions);
  const recordConversion = useConversionStore((state) => state.recordConversion);

  const openFile = useFileStore((state) => state.openFile);
  const showToast = useToastStore((state) => state.addToast);

  const [result, setResult] = useState<ConversionResult | null>(null);
  const [isConverting, setIsConverting] = useState(false);

  const targets = useMemo(() => conversionTargetsFor(tab.format), [tab.format]);

  // Keep the target valid: switching from JSON to a CSV tab can leave the
  // dropdown pointing at the tab's own format, which is not a conversion.
  useEffect(() => {
    if (!targets.includes(targetFormat) && targets[0]) setTargetFormat(targets[0]);
  }, [targets, targetFormat, setTargetFormat]);

  const runConversion = useCallback(() => {
    if (!targets.includes(targetFormat)) return;

    setIsConverting(true);

    const finish = (outcome: ConversionResult) => {
      setResult(outcome);
      setIsConverting(false);
      perfMonitor.record('conversion', outcome.performance.totalMs);

      recordConversion({
        sourceFile: tab.name,
        sourceFormat: tab.format,
        targetFormat,
        wasLossless: outcome.lossReport.isLossless,
        warningCount: outcome.warnings.length,
        durationMs: outcome.performance.totalMs,
        succeeded: outcome.success,
      });
    };

    const inline = () => {
      // Yield a frame so the button's disabled state paints before the work.
      requestAnimationFrame(() => finish(convert(tab.content, tab.format, targetFormat, options)));
    };

    if (tab.content.length < WORKER_LIMIT_BYTES || !workersSupported()) {
      inline();
      return;
    }

    const request: ConvertRequest = {
      content: tab.content,
      sourceFormat: tab.format,
      targetFormat,
      options,
    };

    workerPool
      .execute<ConversionResult>({ id: createId(), kind: 'convert', payload: request })
      .then(finish)
      .catch((error) => {
        // A worker failure must not leave the panel stuck on "Converting…".
        console.warn('[conversion] worker failed; converting on the main thread.', error);
        inline();
      });
  }, [options, recordConversion, tab.content, tab.format, tab.name, targetFormat, targets]);

  /**
   * Small documents preview as options change; large ones do not.
   * Re-serialising a 5 MB file on every keystroke in the indent box is the
   * kind of thing that makes a UI feel broken.
   */
  useEffect(() => {
    if (tab.size > AUTO_PREVIEW_LIMIT_BYTES) return;
    if (!targets.includes(targetFormat)) return;
    runConversion();
  }, [runConversion, tab.size, targetFormat, targets]);

  const openInNewTab = () => {
    if (!result?.output) return;
    openFile({
      name: withExtension(tab.name, FORMATS[targetFormat].extensions[0] ?? 'txt'),
      content: result.output,
      format: targetFormat,
    });
    showToast({ type: 'success', message: 'Converted file opened in a new tab.' });
    onClose();
  };

  const download = () => {
    if (!result?.output) return;
    downloadAs(tab.name, result.output, targetFormat);
  };

  if (targets.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center">
        <p className="max-w-sm text-sm text-secondary">
          {FORMATS[tab.format].label} files have no conversion targets.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-subtle bg-elevated/40 px-4 py-2.5">
        <span className="rounded-md border border-subtle bg-surface px-2 py-1 text-xs font-medium text-primary">
          {FORMATS[tab.format].label}
        </span>
        <ArrowRight className="h-4 w-4 text-tertiary" aria-hidden="true" />

        <label className="sr-only" htmlFor="conversion-target">
          Target format
        </label>
        <select
          id="conversion-target"
          value={targetFormat}
          onChange={(event) => setTargetFormat(event.target.value as FileFormat)}
          className="h-8 rounded-md border border-subtle bg-surface px-2 text-xs text-primary outline-none focus-visible:border-accent"
        >
          {targets.map((format) => (
            <option key={format} value={format}>
              {FORMATS[format].label}
            </option>
          ))}
        </select>

        <Button size="sm" variant="primary" onClick={runConversion} disabled={isConverting}>
          {isConverting ? 'Converting…' : 'Convert'}
        </Button>

        <div className="ml-auto flex flex-wrap items-center gap-3 text-xs text-secondary">
          <label className="flex items-center gap-1.5">
            Indent
            <input
              type="number"
              min={0}
              max={8}
              value={options.indent}
              onChange={(event) => setOptions({ indent: Number(event.target.value) })}
              className="h-7 w-12 rounded border border-subtle bg-surface px-1.5 text-xs text-primary outline-none focus-visible:border-accent"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={options.sortKeys}
              onChange={(event) => setOptions({ sortKeys: event.target.checked })}
              className="accent-[var(--accent-primary)]"
            />
            Sort keys
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={options.includeNulls}
              onChange={(event) => setOptions({ includeNulls: event.target.checked })}
              className="accent-[var(--accent-primary)]"
            />
            Keep nulls
          </label>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <section className="flex min-h-0 min-w-0 flex-1 flex-col border-subtle md:border-r">
          <h3 className="border-b border-subtle bg-elevated/20 px-3 py-1.5 text-xs text-tertiary">
            Source ({FORMATS[tab.format].label})
          </h3>
          <div className="min-h-0 flex-1">
            <CodePane value={tab.content} language={monacoLanguageFor(tab.format)} />
          </div>
        </section>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          <h3 className="flex items-center justify-between gap-2 border-b border-subtle bg-elevated/20 px-3 py-1.5 text-xs text-tertiary">
            <span>Output ({FORMATS[targetFormat].label})</span>
            {result?.success && (
              <span className="flex items-center gap-2">
                <LossBadge
                  isLossless={result.lossReport.isLossless}
                  notes={result.lossReport.notes}
                />
                <span className="tabular-nums">{result.performance.totalMs.toFixed(0)}ms</span>
              </span>
            )}
          </h3>
          <div className="min-h-0 flex-1">
            {result && !result.success ? (
              <div className="flex h-full items-center justify-center p-6">
                <p className="max-w-sm text-center text-sm text-error">{result.errors[0]}</p>
              </div>
            ) : (
              <CodePane
                value={result?.output ?? ''}
                language={monacoLanguageFor(targetFormat)}
                placeholder="Click Convert to see the output."
              />
            )}
          </div>
        </section>
      </div>

      {result && result.warnings.length > 0 && (
        <div className="max-h-32 shrink-0 overflow-auto border-t border-subtle">
          <p className="sticky top-0 flex items-center gap-1.5 bg-warning/10 px-3 py-1.5 text-xs font-medium text-warning">
            <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
            {result.warnings.length} conversion{' '}
            {result.warnings.length === 1 ? 'warning' : 'warnings'}
          </p>
          <ul>
            {result.warnings.map((warning, index) => (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: warnings are emitted in order and never reordered; position is their identity
                key={`${warning.type}-${index}`}
                className="flex items-start gap-2 border-b border-subtle/50 px-3 py-1 text-xs text-secondary"
              >
                <span className="shrink-0 text-warning">!</span>
                <span>
                  {warning.message}
                  {warning.location && (
                    <code className="ml-2 rounded bg-elevated px-1 text-[11px] text-tertiary">
                      {warning.location}
                    </code>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-subtle px-4 py-2.5">
        <Button size="sm" variant="ghost" onClick={onClose}>
          Close
        </Button>
        <Button size="sm" variant="secondary" onClick={download} disabled={!result?.output}>
          <Download className="h-3.5 w-3.5" />
          Download
        </Button>
        <Button size="sm" variant="primary" onClick={openInNewTab} disabled={!result?.output}>
          <ExternalLink className="h-3.5 w-3.5" />
          Open in new tab
        </Button>
      </div>
    </div>
  );
}
