import { useVirtualizer } from '@tanstack/react-virtual';
import { Check, X } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { type DiffLine, type DiffResult, groupHunks } from '@/lib/diff/diffEngine';
import { cn } from '@/lib/utils';
import { type ChangeResolution, useDiffStore } from '@/stores/diffStore';

const ROW_HEIGHT = 19;
const OVERSCAN = 20;

type Row =
  | { kind: 'separator'; key: string; skipped: number }
  | { kind: 'line'; key: string; line: DiffLine; index: number };

interface UnifiedDiffViewProps {
  result: DiffResult;
  activeChangeIndex: number;
  anchors: readonly number[];
}

/**
 * Unified diff with word-level highlighting.
 *
 * Virtualised, because a diff of two 50k-line files is 100k rows and the
 * browser will not lay that out. Unchanged stretches collapse into a single
 * "N unchanged lines" separator rather than being rendered and scrolled past.
 */
export function UnifiedDiffView({ result, activeChangeIndex, anchors }: UnifiedDiffViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const contextLines = useDiffStore((state) => state.contextLines);
  const collapseUnchanged = useDiffStore((state) => state.collapseUnchanged);
  const resolutions = useDiffStore((state) => state.resolutions);
  const resolve = useDiffStore((state) => state.resolve);

  const rows = useMemo<Row[]>(() => {
    if (!collapseUnchanged) {
      return result.lines.map((line, index) => ({
        kind: 'line' as const,
        key: `l${index}`,
        line,
        index,
      }));
    }

    const hunks = groupHunks(result.lines, contextLines);
    if (hunks.length === 0) return [];

    const output: Row[] = [];
    // Hunks carry copies of the lines; the original indices are what the
    // accept/reject map and the change anchors are keyed by.
    const indexOf = new Map(result.lines.map((line, index) => [line, index]));
    let previousEnd = -1;

    for (const hunk of hunks) {
      const first = hunk.lines[0];
      const start = first ? (indexOf.get(first) ?? 0) : 0;

      if (start > previousEnd + 1) {
        output.push({
          kind: 'separator',
          key: `s${start}`,
          skipped: start - previousEnd - 1,
        });
      }

      for (const line of hunk.lines) {
        const index = indexOf.get(line) ?? 0;
        output.push({ kind: 'line', key: `l${index}`, line, index });
        previousEnd = index;
      }
    }

    if (previousEnd < result.lines.length - 1) {
      output.push({
        kind: 'separator',
        key: `s-end`,
        skipped: result.lines.length - 1 - previousEnd,
      });
    }

    return output;
  }, [result.lines, contextLines, collapseUnchanged]);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: OVERSCAN,
  });

  // Follow the toolbar's next/previous buttons.
  useEffect(() => {
    const target = anchors[activeChangeIndex];
    if (target === undefined) return;
    const row = rows.findIndex((entry) => entry.kind === 'line' && entry.index === target);
    if (row >= 0) virtualizer.scrollToIndex(row, { align: 'center' });
  }, [activeChangeIndex, anchors, rows, virtualizer]);

  if (rows.length === 0) {
    return (
      <div className="flex h-full items-center justify-center bg-surface">
        <p className="text-sm text-secondary">These two files are identical.</p>
      </div>
    );
  }

  const activeLine = anchors[activeChangeIndex];

  return (
    <div ref={scrollRef} className="h-full overflow-auto bg-surface font-mono text-xs">
      <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
        {virtualizer.getVirtualItems().map((item) => {
          const row = rows[item.index];
          if (!row) return null;

          return (
            <div
              key={row.key}
              className="absolute inset-x-0 top-0"
              style={{ height: item.size, transform: `translateY(${item.start}px)` }}
            >
              {row.kind === 'separator' ? (
                <div className="flex h-full items-center gap-2 bg-elevated/40 px-3 text-[11px] text-tertiary">
                  <span className="h-px flex-1 bg-subtle" />
                  {row.skipped.toLocaleString()} unchanged {row.skipped === 1 ? 'line' : 'lines'}
                  <span className="h-px flex-1 bg-subtle" />
                </div>
              ) : (
                <DiffRow
                  line={row.line}
                  index={row.index}
                  isActive={row.index === activeLine}
                  resolution={resolutions[row.index]}
                  onResolve={resolve}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface DiffRowProps {
  line: DiffLine;
  index: number;
  isActive: boolean;
  resolution: ChangeResolution | undefined;
  onResolve: (index: number, resolution: ChangeResolution) => void;
}

function DiffRow({ line, index, isActive, resolution, onResolve }: DiffRowProps) {
  const marker = line.kind === 'added' ? '+' : line.kind === 'removed' ? '-' : ' ';

  return (
    <div
      className={cn(
        'group flex h-full items-center gap-0',
        line.kind === 'added' && 'bg-success/10',
        line.kind === 'removed' && 'bg-error/10',
        isActive && 'ring-1 ring-inset ring-accent',
        resolution === 'rejected' && 'opacity-40',
      )}
    >
      <span className="w-12 shrink-0 select-none pr-2 text-right text-tertiary tabular-nums">
        {line.leftLine ?? ''}
      </span>
      <span className="w-12 shrink-0 select-none pr-2 text-right text-tertiary tabular-nums">
        {line.rightLine ?? ''}
      </span>
      <span
        className={cn(
          'w-4 shrink-0 select-none text-center',
          line.kind === 'added' && 'text-success',
          line.kind === 'removed' && 'text-error',
          line.kind === 'unchanged' && 'text-tertiary',
        )}
      >
        {marker}
      </span>

      <pre className="min-w-0 flex-1 overflow-hidden whitespace-pre text-primary">
        {line.words
          ? line.words.map((word, wordIndex) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: word runs within a line are positional and may repeat; position is their identity
                key={`${index}-${wordIndex}`}
                className={cn(
                  word.kind === 'added' && 'rounded-sm bg-success/30',
                  word.kind === 'removed' && 'rounded-sm bg-error/30',
                )}
              >
                {word.text}
              </span>
            ))
          : line.content}
      </pre>

      {line.kind !== 'unchanged' && (
        <span className="flex shrink-0 items-center gap-0.5 pr-2 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          <button
            type="button"
            onClick={() => onResolve(index, 'accepted')}
            aria-label={`Accept change on line ${line.rightLine ?? line.leftLine ?? index + 1}`}
            className={cn(
              'rounded p-0.5 text-tertiary hover:bg-hover hover:text-success',
              resolution === 'accepted' && 'text-success opacity-100',
            )}
          >
            <Check className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onResolve(index, 'rejected')}
            aria-label={`Reject change on line ${line.rightLine ?? line.leftLine ?? index + 1}`}
            className={cn(
              'rounded p-0.5 text-tertiary hover:bg-hover hover:text-error',
              resolution === 'rejected' && 'text-error opacity-100',
            )}
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      )}
    </div>
  );
}
