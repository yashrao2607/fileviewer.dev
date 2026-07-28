import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { clamp, cn } from '@/lib/utils';

export interface SplitPaneProps {
  /** Current size of the first pane, in pixels. */
  size: number;
  onSizeChange: (size: number) => void;
  minSize: number;
  maxSize: number;
  /** Restored on double-click. */
  defaultSize: number;
  /** Hide the first pane and the divider entirely. */
  collapsed?: boolean;
  ariaLabel: string;
  children: [ReactNode, ReactNode];
}

/** Keyboard resize step, and the larger step for Page Up/Down. */
const STEP = 16;
const PAGE_STEP = 64;

/**
 * Two-pane horizontal split with a draggable divider.
 *
 * Implements the WAI-ARIA `separator` pattern: the divider is focusable and
 * resizable with the arrow keys, which is the only way to resize without a
 * pointer. Pointer capture keeps the drag alive when the cursor outruns the
 * handle.
 */
export function SplitPane({
  size,
  onSizeChange,
  minSize,
  maxSize,
  defaultSize,
  collapsed = false,
  ariaLabel,
  children,
}: SplitPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const applySize = useCallback(
    (next: number) => {
      const container = containerRef.current;
      // Never let the first pane squeeze the second one out of existence.
      const ceiling = container ? Math.min(maxSize, container.clientWidth - 200) : maxSize;
      onSizeChange(Math.round(clamp(next, minSize, Math.max(minSize, ceiling))));
    },
    [maxSize, minSize, onSizeChange],
  );

  const handlePointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    // Ignore secondary buttons so a right-click never starts a drag.
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDragging(true);
  }, []);

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!isDragging) return;
      const container = containerRef.current;
      if (!container) return;
      applySize(event.clientX - container.getBoundingClientRect().left);
    },
    [applySize, isDragging],
  );

  const endDrag = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setIsDragging(false);
  }, []);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const deltas: Record<string, number> = {
        ArrowLeft: -STEP,
        ArrowRight: STEP,
        PageUp: -PAGE_STEP,
        PageDown: PAGE_STEP,
      };

      if (event.key === 'Home') {
        event.preventDefault();
        applySize(minSize);
        return;
      }
      if (event.key === 'End') {
        event.preventDefault();
        applySize(maxSize);
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        applySize(defaultSize);
        return;
      }

      const delta = deltas[event.key];
      if (delta === undefined) return;
      event.preventDefault();
      applySize(size + delta);
    },
    [applySize, defaultSize, maxSize, minSize, size],
  );

  // While dragging, suppress text selection and keep the resize cursor even
  // when the pointer leaves the 4px handle.
  useEffect(() => {
    if (!isDragging) return;
    const previousCursor = document.body.style.cursor;
    const previousSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    return () => {
      document.body.style.cursor = previousCursor;
      document.body.style.userSelect = previousSelect;
    };
  }, [isDragging]);

  return (
    <div ref={containerRef} className="flex min-h-0 min-w-0 flex-1">
      {!collapsed && (
        <>
          <div style={{ width: size }} className="min-w-0 shrink-0">
            {children[0]}
          </div>

          {/* biome-ignore lint/a11y/useSemanticElements: <hr> is a static thematic break; a
              focusable, draggable role="separator" is the WAI-ARIA window-splitter pattern. */}
          <div
            role="separator"
            tabIndex={0}
            aria-label={ariaLabel}
            aria-orientation="vertical"
            aria-valuenow={size}
            aria-valuemin={minSize}
            aria-valuemax={maxSize}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onDoubleClick={() => applySize(defaultSize)}
            onKeyDown={handleKeyDown}
            className={cn(
              'group relative w-px shrink-0 cursor-col-resize bg-subtle',
              'transition-colors duration-150',
              isDragging && 'bg-accent',
            )}
          >
            {/* Widened hit area — the visible divider stays 1px. */}
            <span
              aria-hidden="true"
              className={cn(
                'absolute inset-y-0 -left-1.5 -right-1.5',
                'group-hover:bg-accent/30 group-focus-visible:bg-accent/40',
                isDragging && 'bg-accent/40',
              )}
            />
          </div>
        </>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children[1]}</div>
    </div>
  );
}
