import { useVirtualizer } from '@tanstack/react-virtual';
import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useResponsive } from '@/hooks/useResponsive';
import { OVERSCAN as RESPONSIVE_OVERSCAN } from '@/lib/responsive/adaptiveUI';
import { ancestorIds, flattenTree, pathsToDepth, type TreeNode } from '@/lib/tree/treeAdapter';
import { cn } from '@/lib/utils';
import { selectMatchedTreePaths, useSearchStore } from '@/stores/searchStore';
import { useViewStore } from '@/stores/viewStore';
import type { FileTab } from '@/types/file';
import { Tooltip } from '../ui/Tooltip';
import { TREE_ROW_HEIGHT, TreeRow } from './TreeRow';

/** How many levels are open when a document is first shown as a tree. */
const INITIAL_EXPAND_DEPTH = 2;

/** Rows rendered beyond the viewport, so fast scrolling stays filled. */
const OVERSCAN = 15;

export function TreeView({ tab }: { tab: FileTab }) {
  // A phone builds fewer rows per frame than a laptop; overscanning the desktop
  // amount there costs more than the scroll smoothness it buys.
  const { breakpoint } = useResponsive();
  const overscan = Math.min(OVERSCAN, RESPONSIVE_OVERSCAN[breakpoint]);

  const data = tab.parseResult?.data ?? null;

  const viewState = useViewStore((state) => state.getViewState(tab.id, 'tree'));
  const setViewState = useViewStore((state) => state.setViewState);

  const query = useSearchStore((state) => state.query);
  const matchCase = useSearchStore((state) => state.matchCase);
  const regex = useSearchStore((state) => state.regex);
  const activeResult = useSearchStore((state) => state.activeResult());
  const searchResults = useSearchStore((state) => state.results);
  // Derived here, not in the selector: a fresh Set per store read would make
  // Zustand see a change on every render.
  const treeMatchPaths = useMemo(() => selectMatchedTreePaths(searchResults), [searchResults]);

  const scrollRef = useRef<HTMLDivElement>(null);

  /**
   * Expanded set lives in component state and is mirrored into the view store.
   * Keeping the hot path (expand/collapse during scrolling) out of the store
   * avoids re-rendering every subscriber on each toggle.
   */
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    if (viewState.treeExpanded.length > 0) return new Set(viewState.treeExpanded);
    return pathsToDepth(data, tab.format, INITIAL_EXPAND_DEPTH);
  });

  const [selectedPath, setSelectedPath] = useState<string | null>(viewState.treeSelectedPath);

  // Persist on change so switching views and back restores the same shape.
  useEffect(() => {
    setViewState(tab.id, 'tree', {
      treeExpanded: [...expanded],
      treeSelectedPath: selectedPath,
    });
  }, [expanded, selectedPath, setViewState, tab.id]);

  const rows = useMemo(() => flattenTree(data, expanded, tab.format), [data, expanded, tab.format]);

  // Focus stays on the container; this names the row the user is "on".
  const activeDescendant = useMemo(() => {
    const node = rows.find((row) => row.id === selectedPath);
    return node ? `treeitem-${node.depth}-${node.id}` : null;
  }, [rows, selectedPath]);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => TREE_ROW_HEIGHT,
    overscan: overscan,
  });

  const toggle = useCallback((node: TreeNode) => {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(node.id)) next.delete(node.id);
      else next.add(node.id);
      return next;
    });
  }, []);

  const select = useCallback((node: TreeNode) => {
    setSelectedPath(node.id);
  }, []);

  const expandAll = useCallback(() => {
    // Bounded: "expand all" on a 500K-node document would freeze the tab.
    setExpanded(pathsToDepth(data, tab.format, 12));
  }, [data, tab.format]);

  const collapseAll = useCallback(() => setExpanded(new Set()), []);

  // Reveal the active search result: open its ancestors, then scroll to it.
  useEffect(() => {
    if (activeResult?.view !== 'tree' || !activeResult.segments) return;

    setExpanded((previous) => {
      const next = new Set(previous);
      let changed = false;
      for (const id of ancestorIds(activeResult.segments ?? [])) {
        if (!next.has(id)) {
          next.add(id);
          changed = true;
        }
      }
      return changed ? next : previous;
    });

    setSelectedPath(activeResult.path);
  }, [activeResult]);

  // Scrolling has to wait for the expansion above to produce the row.
  useEffect(() => {
    if (!selectedPath) return;
    const index = rows.findIndex((row) => row.id === selectedPath);
    if (index >= 0) virtualizer.scrollToIndex(index, { align: 'center' });
  }, [rows, selectedPath, virtualizer]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      const index = rows.findIndex((row) => row.id === selectedPath);

      switch (event.key) {
        case 'ArrowDown': {
          event.preventDefault();
          const next = rows[Math.min(index + 1, rows.length - 1)] ?? rows[0];
          if (next) setSelectedPath(next.id);
          break;
        }
        case 'ArrowUp': {
          event.preventDefault();
          const previous = rows[Math.max(index - 1, 0)];
          if (previous) setSelectedPath(previous.id);
          break;
        }
        case 'ArrowRight': {
          const node = rows[index];
          if (node?.isExpandable && !expanded.has(node.id)) {
            event.preventDefault();
            toggle(node);
          }
          break;
        }
        case 'ArrowLeft': {
          const node = rows[index];
          if (node?.isExpandable && expanded.has(node.id)) {
            event.preventDefault();
            toggle(node);
          } else if (node && node.depth > 0) {
            // Collapsed leaf: step out to the parent, as file trees do.
            event.preventDefault();
            const parent = rows
              .slice(0, index)
              .reverse()
              .find((row) => row.depth === node.depth - 1);
            if (parent) setSelectedPath(parent.id);
          }
          break;
        }
        case 'Home':
          event.preventDefault();
          if (rows[0]) setSelectedPath(rows[0].id);
          break;
        case 'End':
          event.preventDefault();
          if (rows.at(-1)) setSelectedPath((rows.at(-1) as TreeNode).id);
          break;
        default:
          break;
      }
    },
    [expanded, rows, selectedPath, toggle],
  );

  if (data === null) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
        <p className="text-sm text-secondary">Nothing to show as a tree.</p>
        <p className="text-xs text-tertiary">
          {tab.parseResult && tab.parseResult.errors.length > 0
            ? 'Fix the syntax errors and the tree will appear.'
            : 'This document has no structured content.'}
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-8 shrink-0 items-center gap-1 border-b border-subtle px-2">
        <Tooltip content="Expand all">
          <button
            type="button"
            onClick={expandAll}
            aria-label="Expand all"
            className="rounded p-1 text-tertiary transition-colors hover:bg-hover hover:text-primary"
          >
            <ChevronsUpDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </Tooltip>
        <Tooltip content="Collapse all">
          <button
            type="button"
            onClick={collapseAll}
            aria-label="Collapse all"
            className="rounded p-1 text-tertiary transition-colors hover:bg-hover hover:text-primary"
          >
            <ChevronsDownUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </Tooltip>

        <span className="ml-auto text-[0.6875rem] text-tertiary tabular-nums">
          {rows.length.toLocaleString()} visible
        </span>
      </div>

      <div
        ref={scrollRef}
        role="tree"
        aria-label={`${tab.name} structure`}
        tabIndex={0}
        {...(activeDescendant ? { 'aria-activedescendant': activeDescendant } : {})}
        onKeyDown={handleKeyDown}
        className={cn(
          'min-h-0 flex-1 overflow-auto outline-none',
          'focus-visible:ring-1 focus-visible:ring-accent focus-visible:ring-inset',
        )}
      >
        <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
          {virtualizer.getVirtualItems().map((item) => {
            const node = rows[item.index];
            if (!node) return null;

            return (
              <TreeRow
                key={node.id}
                node={node}
                format={tab.format}
                isExpanded={expanded.has(node.id)}
                isSelected={selectedPath === node.id}
                isSearchMatch={treeMatchPaths.has(node.id)}
                isActiveMatch={activeResult?.path === node.id}
                searchQuery={query}
                searchOptions={{ matchCase, regex }}
                onToggle={toggle}
                onSelect={select}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: item.size,
                  transform: `translateY(${item.start}px)`,
                }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
