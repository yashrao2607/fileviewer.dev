import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGraphLayout } from '@/hooks/useGraphLayout';
import { copyToClipboard } from '@/lib/clipboard';
import { downloadDataUrl, withExtension } from '@/lib/download';
import { buildGraph, filterGraph, focusSubgraph, type GraphNode } from '@/lib/graph/graphAdapter';
import { readPalette } from '@/lib/graph/graphTheme';
import { boundsOf } from '@/lib/graph/layout';
import { debounce } from '@/lib/utils';
import { useGraphStore, ZOOM_BOUNDS } from '@/stores/graphStore';
import { useQueryStore } from '@/stores/queryStore';
import { useToastStore } from '@/stores/toastStore';
import { useViewStore } from '@/stores/viewStore';
import type { FileTab } from '@/types/file';
import { GraphCanvas, type GraphCanvasHandle } from './GraphCanvas';
import { GraphControls } from './GraphControls';
import { NodeDetailsPanel } from './NodeDetailsPanel';

/** Padding kept around the graph when fitting it to the viewport. */
const FIT_PADDING = 80;

interface ContextMenuState {
  node: GraphNode;
  x: number;
  y: number;
}

export function GraphView({ tab }: { tab: FileTab }) {
  const data = tab.parseResult?.data ?? null;

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasHandle = useRef<GraphCanvasHandle | null>(null);

  const zoom = useGraphStore((state) => state.zoom);
  const pan = useGraphStore((state) => state.pan);
  const selectedNodeId = useGraphStore((state) => state.selectedNodeId);
  const hoveredNodeId = useGraphStore((state) => state.hoveredNodeId);
  const focusNodeId = useGraphStore((state) => state.focusNodeId);
  const layout = useGraphStore((state) => state.layout);
  const filter = useGraphStore((state) => state.filter);
  const highlighted = useGraphStore((state) => state.highlighted);

  const setZoom = useGraphStore((state) => state.setZoom);
  const zoomBy = useGraphStore((state) => state.zoomBy);
  const setPan = useGraphStore((state) => state.setPan);
  const panBy = useGraphStore((state) => state.panBy);
  const resetView = useGraphStore((state) => state.resetView);
  const selectNode = useGraphStore((state) => state.selectNode);
  const hoverNode = useGraphStore((state) => state.hoverNode);
  const focusOn = useGraphStore((state) => state.focusOn);
  const setLayout = useGraphStore((state) => state.setLayout);
  const setFilter = useGraphStore((state) => state.setFilter);

  const setViewState = useViewStore((state) => state.setViewState);
  const setActiveView = useViewStore((state) => state.setActiveView);
  const setQueryDraft = useQueryStore((state) => state.setDraft);
  const setExplorerExpression = useQueryStore((state) => state.setExplorerExpression);
  const showToast = useToastStore((state) => state.addToast);

  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [filterDraft, setFilterDraft] = useState(filter);

  const palette = useMemo(() => readPalette(containerRef.current), []);

  const fullGraph = useMemo(() => buildGraph(data, tab.format), [data, tab.format]);

  /**
   * Filter and focus narrow the graph before layout, not after: laying out
   * nodes that are then hidden wastes the expensive part and leaves the
   * survivors positioned around gaps where the hidden ones used to be.
   */
  const graph = useMemo(() => {
    let result = fullGraph;
    if (focusNodeId) result = focusSubgraph(result, focusNodeId);
    if (filter.trim().length > 0) result = filterGraph(result, filter);
    return result;
  }, [fullGraph, focusNodeId, filter]);

  const { positions, isComputing, isPreview } = useGraphLayout(graph, layout);

  const selectedNode = useMemo(
    () => graph.nodes.find((node) => node.id === selectedNodeId) ?? null,
    [graph.nodes, selectedNodeId],
  );

  // Typing in the filter box would otherwise re-lay-out the graph per keystroke.
  const commitFilter = useMemo(
    () => debounce((value: string) => setFilter(value), 250),
    [setFilter],
  );

  useEffect(() => {
    commitFilter(filterDraft);
  }, [filterDraft, commitFilter]);

  // Persist the durable choices so returning to the graph looks the same.
  useEffect(() => {
    setViewState(tab.id, 'graph', { graphLayout: layout, graphFilter: filter });
  }, [layout, filter, setViewState, tab.id]);

  const fitToView = useCallback(() => {
    const container = containerRef.current;
    if (!container || positions.size === 0) return;

    const bounds = boundsOf(positions);
    const width = container.clientWidth - FIT_PADDING * 2;
    const height = container.clientHeight - FIT_PADDING * 2;
    if (width <= 0 || height <= 0) return;

    // A single node has zero extent; dividing by it would give Infinity.
    const scaleX = bounds.width > 0 ? width / bounds.width : ZOOM_BOUNDS.max;
    const scaleY = bounds.height > 0 ? height / bounds.height : ZOOM_BOUNDS.max;

    setZoom(Math.min(scaleX, scaleY, ZOOM_BOUNDS.max));
    // The layout is already centred on the origin, which the renderer maps to
    // the middle of the canvas.
    setPan({ x: 0, y: 0 });
  }, [positions, setPan, setZoom]);

  // Fit once each layout settles, so a new document lands framed.
  const fittedFor = useRef<string>('');
  useEffect(() => {
    if (isComputing || positions.size === 0) return;
    const signature = `${tab.id}:${layout}:${focusNodeId ?? ''}:${filter}`;
    if (fittedFor.current === signature) return;
    fittedFor.current = signature;
    fitToView();
  }, [isComputing, positions, fitToView, tab.id, layout, focusNodeId, filter]);

  // Selecting a node that the filter removed would leave a panel with no dot.
  useEffect(() => {
    if (selectedNodeId && !graph.nodes.some((node) => node.id === selectedNodeId)) {
      selectNode(null);
    }
  }, [graph.nodes, selectedNodeId, selectNode]);

  useEffect(() => {
    if (!contextMenu) return;
    const dismiss = () => setContextMenu(null);
    window.addEventListener('click', dismiss);
    window.addEventListener('keydown', dismiss);
    return () => {
      window.removeEventListener('click', dismiss);
      window.removeEventListener('keydown', dismiss);
    };
  }, [contextMenu]);

  const exportPng = useCallback(() => {
    const dataUrl = canvasHandle.current?.toDataUrl();
    if (!dataUrl) {
      showToast({ type: 'error', message: 'The graph could not be exported.' });
      return;
    }
    downloadDataUrl(withExtension(tab.name, 'png'), dataUrl);
    showToast({ type: 'success', message: 'Graph exported as PNG.' });
  }, [showToast, tab.name]);

  const queryPath = useCallback(
    (path: string) => {
      setQueryDraft({ source: path });
      setExplorerExpression(path);
      setActiveView(tab.id, 'query');
    },
    [setActiveView, setExplorerExpression, setQueryDraft, tab.id],
  );

  if (data === null) {
    return (
      <div className="flex h-full items-center justify-center bg-surface p-8 text-center">
        <p className="max-w-sm text-sm text-secondary">
          This document could not be parsed, so there is no structure to graph. Fix the errors in
          the Code view and the graph will appear.
        </p>
      </div>
    );
  }

  if (fullGraph.nodes.length === 0) {
    return (
      <div className="flex h-full items-center justify-center bg-surface p-8 text-center">
        <p className="text-sm text-secondary">This document is empty.</p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-surface">
      <GraphCanvas
        graph={graph}
        positions={positions}
        zoom={zoom}
        pan={pan}
        selectedNodeId={selectedNodeId}
        hoveredNodeId={hoveredNodeId}
        highlighted={highlighted}
        onNodeClick={(node) => selectNode(node?.id ?? null)}
        onNodeHover={(node) => hoverNode(node?.id ?? null)}
        onNodeContextMenu={(node, x, y) => setContextMenu({ node, x, y })}
        onZoomBy={zoomBy}
        onPanBy={(dx, dy) => panBy(dx, dy)}
        handleRef={canvasHandle}
      />

      {(isComputing || isPreview) && (
        <div
          className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-md border border-subtle bg-elevated/90 px-2.5 py-1 text-xs text-secondary backdrop-blur"
          role="status"
        >
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-subtle border-t-accent" />
          {isPreview ? 'Refining layout…' : 'Computing layout…'}
        </div>
      )}

      {graph.nodes.length === 0 && filter.trim().length > 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <p className="rounded-md border border-subtle bg-elevated/90 px-3 py-2 text-sm text-secondary backdrop-blur">
            No nodes match “{filter}”.
          </p>
        </div>
      )}

      {focusNodeId && (
        <button
          type="button"
          onClick={() => focusOn(null)}
          className="absolute left-3 top-12 rounded-md border border-accent/40 bg-accent-muted px-2.5 py-1 text-xs text-primary hover:bg-hover"
        >
          Focused subgraph — show all
        </button>
      )}

      {selectedNode && (
        <NodeDetailsPanel
          node={selectedNode}
          graph={graph}
          isFocused={focusNodeId === selectedNode.id}
          onSelectNode={selectNode}
          onFocusSubgraph={focusOn}
          onClearFocus={() => focusOn(null)}
          onQueryPath={queryPath}
          onClose={() => selectNode(null)}
        />
      )}

      {contextMenu && (
        <div
          className="fixed z-50 min-w-40 rounded-md border border-subtle bg-elevated py-1 shadow-xl"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          role="menu"
        >
          <button
            type="button"
            role="menuitem"
            className="w-full px-3 py-1.5 text-left text-xs text-secondary hover:bg-hover hover:text-primary"
            onClick={async () => {
              const ok = await copyToClipboard(contextMenu.node.path);
              showToast({
                type: ok ? 'success' : 'error',
                message: ok ? 'Path copied.' : 'Could not copy the path.',
              });
              setContextMenu(null);
            }}
          >
            Copy path
          </button>
          <button
            type="button"
            role="menuitem"
            className="w-full px-3 py-1.5 text-left text-xs text-secondary hover:bg-hover hover:text-primary"
            onClick={() => {
              focusOn(contextMenu.node.id);
              setContextMenu(null);
            }}
          >
            Focus subgraph
          </button>
          <button
            type="button"
            role="menuitem"
            className="w-full px-3 py-1.5 text-left text-xs text-secondary hover:bg-hover hover:text-primary"
            onClick={() => {
              queryPath(contextMenu.node.path);
              setContextMenu(null);
            }}
          >
            Query this path
          </button>
        </div>
      )}

      <GraphControls
        zoom={zoom}
        layout={layout}
        filter={filterDraft}
        nodeCount={graph.metadata.nodeCount}
        edgeCount={graph.metadata.edgeCount}
        truncated={fullGraph.metadata.truncated}
        palette={palette}
        onZoomIn={() => zoomBy(1.25)}
        onZoomOut={() => zoomBy(1 / 1.25)}
        onFit={fitToView}
        onReset={() => {
          resetView();
          fittedFor.current = '';
        }}
        onLayoutChange={setLayout}
        onFilterChange={setFilterDraft}
        onExport={exportPng}
      />
    </div>
  );
}
