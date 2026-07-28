import { useVirtualizer } from '@tanstack/react-virtual';
import { useMemo, useRef } from 'react';
import {
  computeStructuralDiff,
  flattenStructuralDiff,
  type StructuralChange,
} from '@/lib/diff/structuralDiff';
import { cn } from '@/lib/utils';
import { useDiffStore } from '@/stores/diffStore';

const ROW_HEIGHT = 24;
const INDENT_PX = 14;

const CHANGE_STYLES: Record<StructuralChange, { row: string; badge: string; label: string }> = {
  added: { row: 'bg-success/10', badge: 'text-success', label: 'added' },
  removed: { row: 'bg-error/10', badge: 'text-error', label: 'removed' },
  changed: { row: 'bg-warning/10', badge: 'text-warning', label: 'changed' },
  'type-changed': { row: 'bg-warning/10', badge: 'text-warning', label: 'type changed' },
  unchanged: { row: '', badge: 'text-tertiary', label: '' },
};

interface StructuralDiffViewProps {
  left: unknown;
  right: unknown;
}

/**
 * Key-level diff of two parsed documents.
 *
 * The point of this view is that reformatting is not a change. A file that was
 * reindented shows as identical here while a line diff would show every line as
 * modified — which is the difference between a useful review and a wall of red.
 */
export function StructuralDiffView({ left, right }: StructuralDiffViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const showUnchanged = useDiffStore((state) => state.showUnchangedInStructural);
  const toggleShowUnchanged = useDiffStore((state) => state.toggleShowUnchanged);

  const diff = useMemo(() => computeStructuralDiff(left, right), [left, right]);
  const rows = useMemo(
    () => flattenStructuralDiff(diff.root, showUnchanged),
    [diff.root, showUnchanged],
  );

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 20,
  });

  const { summary } = diff;
  const noChanges = summary.added + summary.removed + summary.changed + summary.typeChanged === 0;

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex flex-wrap items-center gap-3 border-b border-subtle px-3 py-1.5 text-xs">
        <span className="text-success">+{summary.added} added</span>
        <span className="text-error">−{summary.removed} removed</span>
        <span className="text-warning">~{summary.changed} changed</span>
        {summary.typeChanged > 0 && (
          <span className="text-warning">⇄{summary.typeChanged} type changed</span>
        )}
        <label className="ml-auto flex items-center gap-1.5 text-secondary">
          <input
            type="checkbox"
            checked={showUnchanged}
            onChange={toggleShowUnchanged}
            className="accent-[var(--accent-primary)]"
          />
          Show unchanged
        </label>
      </div>

      {noChanges && !showUnchanged ? (
        <div className="flex flex-1 items-center justify-center">
          <p className="text-sm text-secondary">
            These documents hold the same data. Only formatting differs.
          </p>
        </div>
      ) : (
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto">
          <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
            {virtualizer.getVirtualItems().map((item) => {
              const row = rows[item.index];
              if (!row) return null;

              const style = CHANGE_STYLES[row.node.change];

              return (
                <div
                  key={`${row.node.path}-${item.index}`}
                  className={cn(
                    'absolute inset-x-0 top-0 flex items-center gap-2 px-3 font-mono text-xs',
                    style.row,
                  )}
                  style={{
                    height: item.size,
                    transform: `translateY(${item.start}px)`,
                    paddingLeft: 12 + row.depth * INDENT_PX,
                  }}
                  title={row.node.path}
                >
                  <span className="shrink-0 text-primary">{row.node.label}</span>

                  {row.node.change !== 'unchanged' && (
                    <span className={cn('shrink-0 text-[10px] uppercase', style.badge)}>
                      {style.label}
                    </span>
                  )}

                  {row.node.change === 'changed' && row.node.children.length === 0 && (
                    <span className="min-w-0 truncate text-tertiary">
                      <span className="text-error line-through">{row.node.leftValue}</span>
                      {' → '}
                      <span className="text-success">{row.node.rightValue}</span>
                    </span>
                  )}

                  {row.node.change === 'type-changed' && (
                    <span className="min-w-0 truncate text-tertiary">
                      {row.node.leftType} → {row.node.rightType}
                    </span>
                  )}

                  {row.node.change === 'added' && (
                    <span className="min-w-0 truncate text-success">{row.node.rightValue}</span>
                  )}

                  {row.node.change === 'removed' && (
                    <span className="min-w-0 truncate text-error">{row.node.leftValue}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
