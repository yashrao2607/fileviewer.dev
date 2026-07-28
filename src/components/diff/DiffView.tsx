import { ChevronDown, ChevronUp, Download } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { analyzeDocument } from '@/lib/analysis/analyzeDocument';
import { changeAnchors, computeDiff, type DiffResult, toUnifiedPatch } from '@/lib/diff/diffEngine';
import { downloadText, withExtension } from '@/lib/download';
import { monacoLanguageFor } from '@/lib/editor/languageMap';
import { perfMonitor } from '@/lib/performance/budgets';
import { cn, createId } from '@/lib/utils';
import { workerPool, workersSupported } from '@/lib/workers/workerPool';
import { type DiffViewMode, useDiffStore } from '@/stores/diffStore';
import { useFileStore } from '@/stores/fileStore';
import { useViewStore } from '@/stores/viewStore';
import type { FileTab } from '@/types/file';
import type { DiffRequest } from '@/workers/diff.worker';
import { Button } from '../ui/Button';
import { UnifiedDiffView } from './UnifiedDiffView';

// Monaco's diff editor and the structural tree are each substantial; only the
// mode the user picked gets downloaded.
const MonacoDiffEditor = lazy(() =>
  import('./MonacoDiffEditor').then((module) => ({ default: module.MonacoDiffEditor })),
);
const StructuralDiffView = lazy(() =>
  import('./StructuralDiffView').then((module) => ({ default: module.StructuralDiffView })),
);

/** Above this, the line diff waits for an explicit click. */
const AUTO_DIFF_LIMIT_BYTES = 2 * 1024 * 1024;

/** Above this, the diff runs in a worker rather than blocking the frame. */
const WORKER_LIMIT_BYTES = 256 * 1024;

const MODES: { id: DiffViewMode; label: string }[] = [
  { id: 'split', label: 'Split' },
  { id: 'unified', label: 'Unified' },
  { id: 'structural', label: 'Structural' },
];

export function DiffView({ tab }: { tab: FileTab }) {
  const tabs = useFileStore((state) => state.tabs);
  const viewState = useViewStore((state) => state.getViewState(tab.id, 'diff'));
  const setViewState = useViewStore((state) => state.setViewState);

  const mode = useDiffStore((state) => state.mode);
  const setMode = useDiffStore((state) => state.setMode);
  const activeChangeIndex = useDiffStore((state) => state.activeChangeIndex);
  const stepChange = useDiffStore((state) => state.stepChange);
  const setActiveChangeIndex = useDiffStore((state) => state.setActiveChangeIndex);
  const contextLines = useDiffStore((state) => state.contextLines);
  const setContextLines = useDiffStore((state) => state.setContextLines);
  const collapseUnchanged = useDiffStore((state) => state.collapseUnchanged);
  const toggleCollapseUnchanged = useDiffStore((state) => state.toggleCollapseUnchanged);

  const [navigateSignal, setNavigateSignal] = useState<{
    direction: 1 | -1;
    nonce: number;
  } | null>(null);
  const [computeRequested, setComputeRequested] = useState(false);

  /** Comparison candidates: every other open tab. */
  const candidates = useMemo(() => tabs.filter((entry) => entry.id !== tab.id), [tabs, tab.id]);

  const againstId = viewState.diffAgainstTabId;
  const against = useMemo(
    () => candidates.find((entry) => entry.id === againstId) ?? null,
    [candidates, againstId],
  );

  // Default to the other tab when there is exactly one; guessing between five
  // would be worse than asking.
  useEffect(() => {
    if (against || candidates.length !== 1 || !candidates[0]) return;
    setViewState(tab.id, 'diff', { diffAgainstTabId: candidates[0].id });
  }, [against, candidates, setViewState, tab.id]);

  useEffect(() => {
    setViewState(tab.id, 'diff', { diffMode: mode });
  }, [mode, setViewState, tab.id]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `againstId` is the trigger, not a read — a different comparison invalidates "change 4 of 12"
  useEffect(() => {
    setActiveChangeIndex(0);
  }, [setActiveChangeIndex, againstId]);

  const isLarge = against !== null && tab.size + against.size > AUTO_DIFF_LIMIT_BYTES;
  const shouldCompute = against !== null && (!isLarge || computeRequested);

  const [diff, setDiff] = useState<DiffResult | null>(null);

  /**
   * Diffing runs off-thread once the inputs are large enough for Myers to cost
   * more than a frame. It stays in an effect rather than a memo because the
   * worker result arrives later than the render that asked for it.
   */
  useEffect(() => {
    if (!against || !shouldCompute) {
      setDiff(null);
      return;
    }

    const left = against.content;
    const right = tab.content;
    let cancelled = false;

    const inline = () => {
      const result = computeDiff(left, right);
      perfMonitor.record('diff', result.computeMs);
      if (!cancelled) setDiff(result);
    };

    if (left.length + right.length < WORKER_LIMIT_BYTES || !workersSupported()) {
      inline();
      return () => {
        cancelled = true;
      };
    }

    const taskId = createId();
    const request: DiffRequest = { left, right };

    workerPool
      .execute<DiffResult>({ id: taskId, kind: 'diff', payload: request })
      .then((result) => {
        if (cancelled) return;
        perfMonitor.record('diff', result.computeMs);
        setDiff(result);
      })
      .catch((error) => {
        if (cancelled || (error instanceof DOMException && error.name === 'AbortError')) return;
        console.warn('[diff] worker failed; diffing on the main thread.', error);
        inline();
      });

    return () => {
      cancelled = true;
      workerPool.cancel(taskId);
    };
  }, [against, tab.content, shouldCompute]);

  const anchors = useMemo(() => (diff ? changeAnchors(diff.lines) : []), [diff]);

  /**
   * The structural view needs both sides parsed. The other tab may hold a
   * different format, in which case each is parsed as its own.
   */
  const parsedRight = tab.parseResult?.data ?? null;
  const parsedLeft = useMemo(() => {
    if (!against || mode !== 'structural') return null;
    if (against.parseResult) return against.parseResult.data;
    return analyzeDocument(against.format, against.content).data;
  }, [against, mode]);

  const navigate = useCallback(
    (direction: 1 | -1) => {
      if (mode === 'split') {
        setNavigateSignal({ direction, nonce: Date.now() });
        return;
      }
      stepChange(direction, anchors.length);
    },
    [anchors.length, mode, stepChange],
  );

  const exportPatch = () => {
    if (!diff || !against) return;
    const patch = toUnifiedPatch(diff, against.name, tab.name, contextLines);
    if (patch.length === 0) return;
    downloadText(withExtension(tab.name, 'patch'), patch, 'text/x-patch');
  };

  if (candidates.length === 0) {
    return (
      <div className="flex h-full items-center justify-center bg-surface p-8 text-center">
        <p className="max-w-sm text-sm text-secondary">
          Open a second file to compare against this one. The diff runs entirely in your browser.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex flex-wrap items-center gap-2 border-b border-subtle bg-elevated/30 px-3 py-1.5">
        <label className="sr-only" htmlFor="diff-against">
          Compare against
        </label>
        <select
          id="diff-against"
          value={againstId ?? ''}
          onChange={(event) =>
            setViewState(tab.id, 'diff', { diffAgainstTabId: event.target.value || null })
          }
          className="h-7 max-w-56 rounded-md border border-subtle bg-surface px-2 text-xs text-primary outline-none focus-visible:border-accent"
        >
          <option value="">Compare against…</option>
          {candidates.map((candidate) => (
            <option key={candidate.id} value={candidate.id}>
              {candidate.name}
            </option>
          ))}
        </select>

        <div
          className="flex items-center rounded-md border border-subtle bg-surface p-0.5"
          role="radiogroup"
          aria-label="Diff view mode"
        >
          {MODES.map((option) => (
            // biome-ignore lint/a11y/useSemanticElements: an <input type="radio"> cannot carry this styling, and the group is one control
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={mode === option.id}
              onClick={() => setMode(option.id)}
              className={cn(
                'rounded px-2 py-0.5 text-xs transition-colors',
                mode === option.id
                  ? 'bg-accent text-accent-foreground'
                  : 'text-secondary hover:bg-hover hover:text-primary',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        {mode !== 'structural' && (
          <>
            <div className="flex items-center gap-0.5">
              <Button
                size="icon"
                variant="ghost"
                onClick={() => navigate(-1)}
                disabled={anchors.length === 0}
                aria-label="Previous change"
              >
                <ChevronUp className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => navigate(1)}
                disabled={anchors.length === 0}
                aria-label="Next change"
              >
                <ChevronDown className="h-4 w-4" />
              </Button>
            </div>
            {anchors.length > 0 && (
              <span className="font-mono text-xs text-tertiary tabular-nums">
                {activeChangeIndex + 1} / {anchors.length}
              </span>
            )}

            <label className="flex items-center gap-1.5 text-xs text-secondary">
              <input
                type="checkbox"
                checked={collapseUnchanged}
                onChange={toggleCollapseUnchanged}
                className="accent-[var(--accent-primary)]"
              />
              Collapse unchanged
            </label>
            <label className="flex items-center gap-1.5 text-xs text-secondary">
              Context
              <input
                type="number"
                min={0}
                max={20}
                value={contextLines}
                onChange={(event) => setContextLines(Number(event.target.value))}
                className="h-6 w-12 rounded border border-subtle bg-surface px-1 text-xs text-primary outline-none focus-visible:border-accent"
              />
            </label>
          </>
        )}

        {diff && (
          <div className="ml-auto flex items-center gap-3 text-xs">
            <span className="text-success">+{diff.summary.additions}</span>
            <span className="text-error">−{diff.summary.removals}</span>
            <span className="text-warning">~{diff.summary.modifications}</span>
            <span className="text-tertiary tabular-nums">
              {diff.summary.changePercentage.toFixed(1)}% changed
            </span>
            <Button size="sm" variant="ghost" onClick={exportPatch}>
              <Download className="h-3.5 w-3.5" />
              Patch
            </Button>
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1">
        {!against ? (
          <div className="flex h-full items-center justify-center p-8 text-center">
            <p className="max-w-sm text-sm text-secondary">
              Pick a file to compare {tab.name} against.
            </p>
          </div>
        ) : isLarge && !computeRequested ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
            <p className="max-w-sm text-sm text-secondary">
              These files total more than 2&nbsp;MB. Diffing them will take a moment.
            </p>
            <Button variant="primary" onClick={() => setComputeRequested(true)}>
              Compare anyway
            </Button>
          </div>
        ) : (
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-subtle border-t-accent" />
              </div>
            }
          >
            {mode === 'split' && (
              <MonacoDiffEditor
                original={against.content}
                modified={tab.content}
                language={monacoLanguageFor(tab.format)}
                collapseUnchanged={collapseUnchanged}
                contextLines={contextLines}
                navigateSignal={navigateSignal}
              />
            )}
            {mode === 'unified' && diff && (
              <UnifiedDiffView
                result={diff}
                activeChangeIndex={activeChangeIndex}
                anchors={anchors}
              />
            )}
            {mode === 'structural' && <StructuralDiffView left={parsedLeft} right={parsedRight} />}
          </Suspense>
        )}
      </div>
    </div>
  );
}
