import { Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { useActiveTab } from '@/stores/fileStore';
import { useSearchStore } from '@/stores/searchStore';
import { useViewStore } from '@/stores/viewStore';
import type { SearchableView } from '@/types/view';

const VIEW_LABELS: Record<SearchableView, string> = {
  code: 'Code',
  tree: 'Tree',
  table: 'Table',
  preview: 'Preview',
};

const MIN_HEIGHT = 96;
const MAX_HEIGHT = 420;

/**
 * Docked results list.
 *
 * Only shown for cross-view search: when the query is scoped to one view the
 * inline highlighting already answers "where", and a panel would be noise.
 */
export function SearchResultsPanel() {
  const tab = useActiveTab();

  const isOpen = useSearchStore((state) => state.isOpen);
  const crossView = useSearchStore((state) => state.crossView);
  const query = useSearchStore((state) => state.query);
  const results = useSearchStore((state) => state.results);
  const activeIndex = useSearchStore((state) => state.activeIndex);
  const setActiveIndex = useSearchStore((state) => state.setActiveIndex);
  const close = useSearchStore((state) => state.close);

  const setActiveView = useViewStore((state) => state.setActiveView);

  const [height, setHeight] = useState(180);
  const [viewFilter, setViewFilter] = useState<SearchableView | 'all'>('all');
  const listRef = useRef<HTMLDivElement>(null);

  const grouped = useMemo(() => {
    const groups: Record<SearchableView, number> = { code: 0, tree: 0, table: 0, preview: 0 };
    for (const result of results) groups[result.view] += 1;
    return groups;
  }, [results]);

  const visible = useMemo(
    () => (viewFilter === 'all' ? results : results.filter((result) => result.view === viewFilter)),
    [results, viewFilter],
  );

  // Keep the highlighted row in view as the user steps with Enter or F3.
  // `activeIndex` is the trigger; the row is found in the DOM rather than read
  // from state, so listing it is what makes the effect run at the right time.
  const activeKey = `${activeIndex}`;
  useEffect(() => {
    void activeKey;
    const active = listRef.current?.querySelector('[aria-selected="true"]');
    active?.scrollIntoView({ block: 'nearest' });
  }, [activeKey]);

  if (!isOpen || !crossView || !tab) return null;

  const startResize = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);

    const startY = event.clientY;
    const startHeight = height;

    const onMove = (moveEvent: PointerEvent) => {
      // Dragging up grows the panel, which is why the delta is inverted.
      const next = startHeight + (startY - moveEvent.clientY);
      setHeight(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, next)));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <section
      aria-label="Search results"
      style={{ height }}
      className="flex shrink-0 flex-col border-t border-subtle bg-deepest"
    >
      {/* biome-ignore lint/a11y/useSemanticElements: <hr> is a static thematic break; this separator is draggable and arrow-key resizable */}
      <div
        role="separator"
        onPointerDown={startResize}
        onKeyDown={(event) => {
          if (event.key === 'ArrowUp') {
            event.preventDefault();
            setHeight((value) => Math.min(MAX_HEIGHT, value + 24));
          } else if (event.key === 'ArrowDown') {
            event.preventDefault();
            setHeight((value) => Math.max(MIN_HEIGHT, value - 24));
          }
        }}
        aria-orientation="horizontal"
        aria-label="Resize search results"
        aria-valuenow={height}
        aria-valuemin={MIN_HEIGHT}
        aria-valuemax={MAX_HEIGHT}
        tabIndex={0}
        className="h-1 shrink-0 cursor-row-resize bg-transparent hover:bg-accent/30 focus-visible:bg-accent/40"
      />

      <div className="flex h-8 shrink-0 items-center gap-2 border-b border-subtle px-3">
        <h2 className="text-[0.6875rem] font-semibold tracking-wider text-tertiary uppercase">
          Results
        </h2>
        <span className="text-[0.6875rem] text-tertiary tabular-nums">
          {results.length.toLocaleString()} match{results.length === 1 ? '' : 'es'}
        </span>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setViewFilter('all')}
            aria-pressed={viewFilter === 'all'}
            className={cn(
              'rounded px-1.5 py-0.5 text-[0.6875rem] transition-colors',
              viewFilter === 'all'
                ? 'bg-accent-muted text-accent'
                : 'text-tertiary hover:bg-hover hover:text-secondary',
            )}
          >
            All
          </button>

          {(Object.keys(grouped) as SearchableView[])
            .filter((view) => grouped[view] > 0)
            .map((view) => (
              <button
                key={view}
                type="button"
                onClick={() => setViewFilter(view)}
                aria-pressed={viewFilter === view}
                className={cn(
                  'rounded px-1.5 py-0.5 text-[0.6875rem] transition-colors',
                  viewFilter === view
                    ? 'bg-accent-muted text-accent'
                    : 'text-tertiary hover:bg-hover hover:text-secondary',
                )}
              >
                {VIEW_LABELS[view]} {grouped[view]}
              </button>
            ))}
        </div>

        <button
          type="button"
          onClick={close}
          aria-label="Close search results"
          className="ml-auto rounded p-1 text-tertiary transition-colors hover:bg-hover hover:text-primary"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div
        ref={listRef}
        role="listbox"
        aria-label="Search result list"
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {visible.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-tertiary">
            <Search className="h-6 w-6 opacity-30" aria-hidden="true" />
            <p className="text-xs">
              {query.trim().length === 0 ? 'Type to search across every view' : 'No results'}
            </p>
          </div>
        ) : (
          visible.map((result) => {
            const index = results.indexOf(result);
            const isActive = index === activeIndex;

            return (
              <button
                key={result.id}
                type="button"
                role="option"
                aria-selected={isActive}
                onClick={() => {
                  setActiveIndex(index);
                  // Jumping to a result means showing the view it lives in.
                  setActiveView(tab.id, result.view);
                }}
                className={cn(
                  'block w-full border-l-2 px-3 py-1.5 text-left transition-colors',
                  isActive ? 'border-accent bg-accent-muted' : 'border-transparent hover:bg-hover',
                )}
              >
                <span className="flex items-center gap-2">
                  <span className="shrink-0 rounded bg-elevated px-1 text-[0.5625rem] text-tertiary uppercase">
                    {VIEW_LABELS[result.view]}
                  </span>
                  <code className="min-w-0 truncate font-mono text-[0.625rem] text-tertiary">
                    {result.path}
                  </code>
                </span>
                <span className="mt-0.5 block truncate font-mono text-[0.6875rem] text-secondary">
                  {result.contextBefore}
                  <mark className="rounded-sm bg-warning/30 px-0.5 text-primary">
                    {result.matchText}
                  </mark>
                  {result.contextAfter}
                </span>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
