import { type RefObject, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { useResponsive } from '@/hooks/useResponsive';
import type { GraphData, GraphNode } from '@/lib/graph/graphAdapter';
import { colorFor, type GraphPalette, readPalette } from '@/lib/graph/graphTheme';
import type { Positions } from '@/lib/graph/layout';
import { CANVAS_DPR_SCALE } from '@/lib/responsive/adaptiveUI';

export interface GraphCanvasHandle {
  /** Rasterise the current view for the PNG export. */
  toDataUrl: () => string | null;
  /** Node under a point in client coordinates, for the context menu. */
  nodeAt: (clientX: number, clientY: number) => GraphNode | null;
}

interface GraphCanvasProps {
  graph: GraphData;
  positions: Positions;
  zoom: number;
  pan: { x: number; y: number };
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  highlighted: ReadonlySet<string>;
  onNodeClick: (node: GraphNode | null) => void;
  onNodeHover: (node: GraphNode | null) => void;
  onNodeContextMenu: (node: GraphNode, clientX: number, clientY: number) => void;
  onZoomBy: (factor: number) => void;
  onPanBy: (dx: number, dy: number) => void;
  handleRef: RefObject<GraphCanvasHandle | null>;
}

/** Label text is unreadable below this zoom, so it is not drawn. */
const LABEL_ZOOM = 0.6;
const EDGE_LABEL_ZOOM = 1.1;

/** Edge labels stop helping once there are this many edges on screen. */
const EDGE_LABEL_LIMIT = 400;

/**
 * Canvas renderer for the graph.
 *
 * SVG would give free hit-testing and CSS styling, but a thousand DOM nodes
 * with transforms recalculating on every pan is not a 60fps proposition. Canvas
 * means hit-testing and export are hand-written; that is the trade.
 */
export function GraphCanvas({
  graph,
  positions,
  zoom,
  pan,
  selectedNodeId,
  hoveredNodeId,
  highlighted,
  onNodeClick,
  onNodeHover,
  onNodeContextMenu,
  onZoomBy,
  onPanBy,
  handleRef,
}: GraphCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paletteRef = useRef<GraphPalette | null>(null);
  const { breakpoint } = useResponsive();
  const frameRef = useRef<number>(0);

  /** Drag state lives in a ref: a pan must not re-render on every mousemove. */
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  /** Distance between two touches, for pinch zoom. */
  const pinchRef = useRef<number | null>(null);

  /** Client point → graph coordinates. Inverse of the render transform. */
  const toGraphSpace = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;

      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - rect.width / 2 - pan.x) / zoom,
        y: (clientY - rect.top - rect.height / 2 - pan.y) / zoom,
      };
    },
    [pan.x, pan.y, zoom],
  );

  const nodeAt = useCallback(
    (clientX: number, clientY: number): GraphNode | null => {
      const point = toGraphSpace(clientX, clientY);
      if (!point) return null;

      // Reverse order: later nodes are drawn on top, so they win a hit.
      for (let index = graph.nodes.length - 1; index >= 0; index--) {
        const node = graph.nodes[index] as GraphNode;
        const position = positions.get(node.id);
        if (!position) continue;

        const dx = point.x - position.x;
        const dy = point.y - position.y;
        // A generous radius keeps small value nodes clickable at low zoom.
        const radius = Math.max(node.size, 8 / zoom);
        if (dx * dx + dy * dy <= radius * radius) return node;
      }

      return null;
    },
    [graph.nodes, positions, toGraphSpace, zoom],
  );

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext('2d');
    if (!context) return;

    paletteRef.current ??= readPalette(canvas);
    const palette = paletteRef.current;
    // A phone's DPR is often 3, which is nine times the fill rate of 1× for a
    // difference barely visible at that size. Scaling it down is the single
    // biggest win for graph smoothness on mobile.
    const dpr = (window.devicePixelRatio || 1) * CANVAS_DPR_SCALE[breakpoint];
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;

    // Resizing the backing store clears it, so only do it when it changed.
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);

    context.save();
    context.translate(width / 2 + pan.x, height / 2 + pan.y);
    context.scale(zoom, zoom);

    const drawEdgeLabels = zoom > EDGE_LABEL_ZOOM && graph.edges.length <= EDGE_LABEL_LIMIT;

    for (const edge of graph.edges) {
      const source = positions.get(edge.source);
      const target = positions.get(edge.target);
      if (!source || !target) continue;

      context.beginPath();
      context.moveTo(source.x, source.y);
      context.lineTo(target.x, target.y);
      context.setLineDash(edge.dashed ? [4, 4] : []);
      context.strokeStyle = edge.dashed ? palette.edgeDashed : palette.edge;
      context.globalAlpha = edge.dashed ? 0.7 : 0.5;
      context.lineWidth = Math.max(0.5, edge.weight) / zoom;
      context.stroke();
      context.globalAlpha = 1;

      if (drawEdgeLabels && edge.label.length > 0) {
        context.fillStyle = palette.edgeLabel;
        context.font = `${10 / zoom}px var(--font-mono, monospace)`;
        context.textAlign = 'center';
        context.fillText(
          edge.label.length > 14 ? `${edge.label.slice(0, 14)}…` : edge.label,
          (source.x + target.x) / 2,
          (source.y + target.y) / 2 - 4 / zoom,
        );
      }
    }

    context.setLineDash([]);

    const drawLabels = zoom > LABEL_ZOOM;

    for (const node of graph.nodes) {
      const position = positions.get(node.id);
      if (!position) continue;

      const isSelected = node.id === selectedNodeId;
      const isHovered = node.id === hoveredNodeId;
      const isHighlighted = highlighted.has(node.id);
      const radius = isSelected ? node.size * 1.25 : node.size;
      const color = colorFor(node, palette);

      if (isHighlighted || isSelected) {
        context.beginPath();
        context.arc(position.x, position.y, radius + 5, 0, Math.PI * 2);
        context.fillStyle = isHighlighted ? palette.highlight : color;
        context.globalAlpha = 0.28;
        context.fill();
        context.globalAlpha = 1;
      }

      context.beginPath();
      context.arc(position.x, position.y, radius, 0, Math.PI * 2);
      context.fillStyle = color;
      context.fill();

      if (isSelected || isHovered) {
        context.strokeStyle = isSelected ? palette.selection : color;
        context.lineWidth = (isSelected ? 2 : 1.5) / zoom;
        context.stroke();
      }

      if (drawLabels) {
        context.fillStyle = palette.nodeLabel;
        context.font = `${11 / zoom}px var(--font-sans, sans-serif)`;
        context.textAlign = 'center';
        context.textBaseline = 'top';
        const label = node.label.length > 24 ? `${node.label.slice(0, 24)}…` : node.label;
        context.fillText(label, position.x, position.y + radius + 3);
      }
    }

    context.restore();
  }, [graph, positions, zoom, pan, selectedNodeId, hoveredNodeId, highlighted, breakpoint]);

  // Draw on the next frame so several state changes coalesce into one paint.
  useEffect(() => {
    cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frameRef.current);
  }, [draw]);

  // The palette is theme-dependent; re-read it when the theme attribute flips.
  useEffect(() => {
    const observer = new MutationObserver(() => {
      paletteRef.current = null;
      draw();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    });
    return () => observer.disconnect();
  }, [draw]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => draw());
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [draw]);

  useImperativeHandle(handleRef, () => ({
    toDataUrl: () => {
      const canvas = canvasRef.current;
      if (!canvas) return null;

      // The live canvas is transparent; the export gets the surface colour
      // behind it so the PNG is usable outside a dark editor.
      const target = document.createElement('canvas');
      target.width = canvas.width;
      target.height = canvas.height;
      const context = target.getContext('2d');
      if (!context) return null;

      context.fillStyle = (paletteRef.current ?? readPalette(canvas)).background;
      context.fillRect(0, 0, target.width, target.height);
      context.drawImage(canvas, 0, 0);
      return target.toDataURL('image/png');
    },
    nodeAt,
  }));

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;
    dragRef.current = { x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;

    if (!drag) {
      const node = nodeAt(event.clientX, event.clientY);
      onNodeHover(node);
      return;
    }

    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    // A few pixels of travel is a click with a shaky hand, not a drag.
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;

    drag.moved = true;
    drag.x = event.clientX;
    drag.y = event.clientY;
    onPanBy(dx, dy);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (!drag || drag.moved) return;

    onNodeClick(nodeAt(event.clientX, event.clientY));
  };

  const handleWheel = (event: React.WheelEvent<HTMLCanvasElement>) => {
    // Trackpad pinch arrives as ctrl+wheel; both mean zoom here.
    onZoomBy(event.deltaY < 0 ? 1.12 : 1 / 1.12);
  };

  const handleContextMenu = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const node = nodeAt(event.clientX, event.clientY);
    if (!node) return;
    event.preventDefault();
    onNodeContextMenu(node, event.clientX, event.clientY);
  };

  const handleTouchMove = (event: React.TouchEvent<HTMLCanvasElement>) => {
    if (event.touches.length !== 2) return;
    const [first, second] = [event.touches[0], event.touches[1]];
    if (!first || !second) return;

    const distance = Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY);

    const previous = pinchRef.current;
    pinchRef.current = distance;
    if (previous !== null && previous > 0) onZoomBy(distance / previous);
  };

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full touch-none select-none"
      style={{ cursor: hoveredNodeId ? 'pointer' : 'grab' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => {
        dragRef.current = null;
        onNodeHover(null);
      }}
      onWheel={handleWheel}
      onContextMenu={handleContextMenu}
      onTouchMove={handleTouchMove}
      onTouchEnd={() => {
        pinchRef.current = null;
      }}
      // Canvas content is invisible to assistive technology; the node list in
      // the details panel is the accessible path through the same data.
      role="img"
      aria-label={`Graph of ${graph.metadata.nodeCount} nodes and ${graph.metadata.edgeCount} edges`}
    />
  );
}
