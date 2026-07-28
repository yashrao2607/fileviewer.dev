import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useResponsive } from '@/hooks/useResponsive';
import { useReducedMotion } from '@/hooks/useTheme';
import { useTouchGestures } from '@/hooks/useTouchGestures';
import { clamp, cn } from '@/lib/utils';
import { availableViews, useViewStore } from '@/stores/viewStore';
import type { FileTab } from '@/types/file';
import type { ViewMode } from '@/types/view';
import { ViewRenderer } from './ViewRenderer';

/**
 * Motion per destination.
 *
 * Returning to Code is instant — it is the view users bounce back to
 * constantly, and animating it makes the app feel slower than it is. Moving
 * *into* a structured view gets a short slide, which reads as "this is a
 * different representation" rather than a flicker.
 */
function transitionFor(view: ViewMode, reduced: boolean) {
  if (reduced || view === 'code') {
    return {
      initial: { opacity: 1 },
      animate: { opacity: 1 },
      exit: { opacity: 1 },
      transition: { duration: 0 },
    };
  }

  return {
    initial: { opacity: 0, y: 6 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -6 },
    transition: { duration: 0.15, ease: 'easeInOut' as const },
  };
}

function AnimatedPane({ tab, view }: { tab: FileTab; view: ViewMode }) {
  const reduced = useReducedMotion();
  const motionProps = transitionFor(view, reduced);

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={view} className="h-full min-h-0" {...motionProps}>
        <ViewRenderer tab={tab} view={view} />
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * Draggable divider between the two panes.
 * Implements the WAI-ARIA separator pattern so the split is adjustable without
 * a pointer.
 */
function SplitDivider({
  orientation,
  ratio,
  onRatioChange,
  containerRef,
}: {
  orientation: 'horizontal' | 'vertical';
  ratio: number;
  onRatioChange: (ratio: number) => void;
  containerRef: React.RefObject<HTMLDivElement | null>;
}) {
  const [isDragging, setIsDragging] = useState(false);

  const applyFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const next =
        orientation === 'horizontal'
          ? ((clientX - rect.left) / rect.width) * 100
          : ((clientY - rect.top) / rect.height) * 100;

      onRatioChange(clamp(next, 20, 80));
    },
    [containerRef, onRatioChange, orientation],
  );

  return (
    // biome-ignore lint/a11y/useSemanticElements: <hr> is a static thematic break; a focusable, draggable separator is the window-splitter pattern
    <div
      role="separator"
      tabIndex={0}
      aria-label="Resize split view"
      aria-orientation={orientation === 'horizontal' ? 'vertical' : 'horizontal'}
      aria-valuenow={Math.round(ratio)}
      aria-valuemin={20}
      aria-valuemax={80}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setIsDragging(true);
      }}
      onPointerMove={(event) => {
        if (isDragging) applyFromPointer(event.clientX, event.clientY);
      }}
      onPointerUp={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
        setIsDragging(false);
      }}
      onDoubleClick={() => onRatioChange(50)}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 10 : 2;
        const decrease = orientation === 'horizontal' ? 'ArrowLeft' : 'ArrowUp';
        const increase = orientation === 'horizontal' ? 'ArrowRight' : 'ArrowDown';

        if (event.key === decrease) {
          event.preventDefault();
          onRatioChange(ratio - step);
        } else if (event.key === increase) {
          event.preventDefault();
          onRatioChange(ratio + step);
        } else if (event.key === 'Enter') {
          event.preventDefault();
          onRatioChange(50);
        }
      }}
      className={cn(
        'group relative shrink-0 bg-subtle transition-colors',
        orientation === 'horizontal' ? 'w-px cursor-col-resize' : 'h-px cursor-row-resize',
        isDragging && 'bg-accent',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute group-hover:bg-accent/30 group-focus-visible:bg-accent/40',
          orientation === 'horizontal'
            ? 'inset-y-0 -right-1.5 -left-1.5'
            : 'inset-x-0 -top-1.5 -bottom-1.5',
          isDragging && 'bg-accent/40',
        )}
      />
    </div>
  );
}

/**
 * The document surface: one view, or two side by side.
 *
 * Both panes render the same tab, so an edit in the code pane flows straight
 * into the tree or preview beside it — that live coupling is the reason split
 * view exists.
 */
export function ViewWorkspace({ tab }: { tab: FileTab }) {
  const containerRef = useRef<HTMLDivElement>(null);

  const primary = useViewStore((state) => state.getActiveView(tab.id, tab.format));
  const secondary = useViewStore((state) => state.secondaryView[tab.id] ?? null);
  const splitMode = useViewStore((state) => state.splitMode);
  const splitRatio = useViewStore((state) => state.splitRatio);
  const setSplitRatio = useViewStore((state) => state.setSplitRatio);
  const setActiveView = useViewStore((state) => state.setActiveView);

  const { isMobile } = useResponsive();

  /**
   * Horizontal flicks step through the views a phone has no tab strip for.
   *
   * Only on mobile, and only when there is a second view to step to: on a
   * trackpad the same gesture is a scroll, and hijacking it would make the
   * desktop app feel broken.
   */
  const views = useMemo(() => availableViews(tab.format), [tab.format]);

  const stepView = useCallback(
    (delta: number) => {
      if (!isMobile || views.length < 2) return;
      const index = views.indexOf(primary);
      const next = views[(((index + delta) % views.length) + views.length) % views.length];
      if (next) setActiveView(tab.id, next);
    },
    [isMobile, views, primary, setActiveView, tab.id],
  );

  useTouchGestures(containerRef, {
    onSwipeLeft: () => stepView(1),
    onSwipeRight: () => stepView(-1),
  });

  if (!secondary) {
    return (
      <div ref={containerRef} className="min-h-0 flex-1">
        <AnimatedPane tab={tab} view={primary} />
      </div>
    );
  }

  const isHorizontal = splitMode === 'horizontal';

  return (
    <div
      ref={containerRef}
      className={cn('flex min-h-0 flex-1', isHorizontal ? 'flex-row' : 'flex-col')}
    >
      <div
        className="min-h-0 min-w-0 overflow-hidden"
        style={isHorizontal ? { width: `${splitRatio}%` } : { height: `${splitRatio}%` }}
      >
        <AnimatedPane tab={tab} view={primary} />
      </div>

      <SplitDivider
        orientation={isHorizontal ? 'horizontal' : 'vertical'}
        ratio={splitRatio}
        onRatioChange={setSplitRatio}
        containerRef={containerRef}
      />

      <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
        <AnimatedPane tab={tab} view={secondary} />
      </div>
    </div>
  );
}
