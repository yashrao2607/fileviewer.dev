import { Download, Maximize2, Minus, Plus, RotateCcw, Search } from 'lucide-react';
import { GRAPH_LEGEND, type GraphPalette } from '@/lib/graph/graphTheme';
import type { LayoutMode } from '@/lib/graph/layout';
import { Button } from '../ui/Button';
import { Tooltip } from '../ui/Tooltip';

const LAYOUTS: { id: LayoutMode; label: string }[] = [
  { id: 'force', label: 'Force' },
  { id: 'tree', label: 'Tree' },
  { id: 'radial', label: 'Radial' },
  { id: 'circular', label: 'Circular' },
];

interface GraphControlsProps {
  zoom: number;
  layout: LayoutMode;
  filter: string;
  nodeCount: number;
  edgeCount: number;
  truncated: boolean;
  palette: GraphPalette;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onReset: () => void;
  onLayoutChange: (layout: LayoutMode) => void;
  onFilterChange: (filter: string) => void;
  onExport: () => void;
}

/** Floating control bar along the bottom of the graph. */
export function GraphControls({
  zoom,
  layout,
  filter,
  nodeCount,
  edgeCount,
  truncated,
  palette,
  onZoomIn,
  onZoomOut,
  onFit,
  onReset,
  onLayoutChange,
  onFilterChange,
  onExport,
}: GraphControlsProps) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 p-3">
      <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-lg border border-subtle bg-elevated/95 p-1.5 shadow-lg backdrop-blur">
        <Tooltip content="Zoom out">
          <Button size="icon" variant="ghost" onClick={onZoomOut} aria-label="Zoom out">
            <Minus className="h-4 w-4" />
          </Button>
        </Tooltip>

        <span className="w-12 text-center font-mono text-xs text-secondary tabular-nums">
          {Math.round(zoom * 100)}%
        </span>

        <Tooltip content="Zoom in">
          <Button size="icon" variant="ghost" onClick={onZoomIn} aria-label="Zoom in">
            <Plus className="h-4 w-4" />
          </Button>
        </Tooltip>

        <Tooltip content="Fit to view">
          <Button size="icon" variant="ghost" onClick={onFit} aria-label="Fit graph to view">
            <Maximize2 className="h-4 w-4" />
          </Button>
        </Tooltip>

        <Tooltip content="Reset view">
          <Button size="icon" variant="ghost" onClick={onReset} aria-label="Reset view">
            <RotateCcw className="h-4 w-4" />
          </Button>
        </Tooltip>

        <div className="mx-1 h-5 w-px bg-subtle" aria-hidden="true" />

        <label className="sr-only" htmlFor="graph-layout">
          Layout
        </label>
        <select
          id="graph-layout"
          value={layout}
          onChange={(event) => onLayoutChange(event.target.value as LayoutMode)}
          className="h-7 rounded-md border border-subtle bg-surface px-2 text-xs text-primary outline-none focus-visible:border-accent"
        >
          {LAYOUTS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-tertiary"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filter}
            onChange={(event) => onFilterChange(event.target.value)}
            placeholder="Filter nodes…"
            aria-label="Filter graph nodes"
            className="h-7 w-36 rounded-md border border-subtle bg-surface pl-7 pr-2 text-xs text-primary outline-none placeholder:text-tertiary focus-visible:border-accent"
          />
        </div>

        <div className="mx-1 h-5 w-px bg-subtle" aria-hidden="true" />

        <span className="px-1 font-mono text-xs text-tertiary tabular-nums">
          {nodeCount.toLocaleString()} nodes · {edgeCount.toLocaleString()} edges
          {truncated && <span className="ml-1 text-warning">(partial)</span>}
        </span>

        <Tooltip content="Export as PNG">
          <Button size="icon" variant="ghost" onClick={onExport} aria-label="Export graph as PNG">
            <Download className="h-4 w-4" />
          </Button>
        </Tooltip>
      </div>

      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-md border border-subtle bg-elevated/90 px-3 py-1 text-[11px] text-tertiary backdrop-blur">
        {GRAPH_LEGEND.map((entry) => (
          <span key={entry.label} className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: palette[entry.key] }}
              aria-hidden="true"
            />
            {entry.label}
          </span>
        ))}
      </div>
    </div>
  );
}
