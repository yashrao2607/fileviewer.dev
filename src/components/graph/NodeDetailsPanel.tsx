import { ArrowLeft, ArrowRight, Check, Copy, Crosshair, X } from 'lucide-react';
import { useState } from 'react';
import { copyToClipboard } from '@/lib/clipboard';
import { type GraphData, type GraphNode, neighboursOf } from '@/lib/graph/graphAdapter';
import { cn } from '@/lib/utils';
import { Button } from '../ui/Button';

/** Neighbours listed before the list is cut off. */
const MAX_NEIGHBOURS = 12;

interface NodeDetailsPanelProps {
  node: GraphNode;
  graph: GraphData;
  isFocused: boolean;
  onSelectNode: (id: string) => void;
  onFocusSubgraph: (id: string) => void;
  onClearFocus: () => void;
  onQueryPath: (path: string) => void;
  onClose: () => void;
}

/** Inspector for the selected node, floating over the top-right of the graph. */
export function NodeDetailsPanel({
  node,
  graph,
  isFocused,
  onSelectNode,
  onFocusSubgraph,
  onClearFocus,
  onQueryPath,
  onClose,
}: NodeDetailsPanelProps) {
  const [copied, setCopied] = useState(false);
  const neighbours = neighboursOf(graph, node.id);

  const copyPath = async () => {
    if (await copyToClipboard(node.path)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <aside
      className="absolute right-3 top-3 flex max-h-[calc(100%-6rem)] w-72 flex-col rounded-lg border border-subtle bg-elevated/95 shadow-xl backdrop-blur"
      aria-label="Node details"
    >
      <header className="flex items-start justify-between gap-2 border-b border-subtle px-3 py-2">
        <h3 className="min-w-0 flex-1 truncate text-sm font-medium text-primary" title={node.label}>
          {node.label}
        </h3>
        <Button size="icon" variant="ghost" onClick={onClose} aria-label="Close node details">
          <X className="h-3.5 w-3.5" />
        </Button>
      </header>

      <dl className="space-y-1.5 px-3 py-2 text-xs">
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-tertiary">Type</dt>
          <dd className="text-primary">{node.valueType ?? node.type}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-tertiary">Depth</dt>
          <dd className="text-primary tabular-nums">{node.depth}</dd>
        </div>
        {node.childCount > 0 && (
          <div className="flex items-baseline justify-between gap-2">
            <dt className="text-tertiary">Children</dt>
            <dd className="text-primary tabular-nums">{node.childCount.toLocaleString()}</dd>
          </div>
        )}
        {node.value !== undefined && (
          <div className="flex items-baseline justify-between gap-2">
            <dt className="shrink-0 text-tertiary">Value</dt>
            <dd className="truncate font-mono text-primary" title={node.value}>
              {node.value}
            </dd>
          </div>
        )}
        <div className="flex items-baseline justify-between gap-2">
          <dt className="shrink-0 text-tertiary">Path</dt>
          <dd className="flex min-w-0 items-center gap-1">
            <code className="truncate font-mono text-[11px] text-primary" title={node.path}>
              {node.path}
            </code>
            <button
              type="button"
              onClick={copyPath}
              className="shrink-0 rounded p-0.5 text-tertiary hover:bg-hover hover:text-primary"
              aria-label="Copy path"
            >
              {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
            </button>
          </dd>
        </div>
      </dl>

      <div className="min-h-0 flex-1 overflow-auto border-t border-subtle px-3 py-2">
        <p className="mb-1.5 text-xs font-medium text-secondary">
          Connected to ({neighbours.length})
        </p>
        <ul className="space-y-0.5">
          {neighbours.slice(0, MAX_NEIGHBOURS).map((neighbour, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a node can be reached twice by different edges, so the id alone is not unique
            <li key={`${neighbour.node.id}-${index}`}>
              <button
                type="button"
                onClick={() => onSelectNode(neighbour.node.id)}
                className="flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left text-xs text-secondary hover:bg-hover hover:text-primary"
              >
                {neighbour.direction === 'incoming' ? (
                  <ArrowLeft className="h-3 w-3 shrink-0 text-tertiary" aria-hidden="true" />
                ) : (
                  <ArrowRight className="h-3 w-3 shrink-0 text-tertiary" aria-hidden="true" />
                )}
                <span className="truncate">{neighbour.node.label}</span>
              </button>
            </li>
          ))}
          {neighbours.length > MAX_NEIGHBOURS && (
            <li className="px-1.5 py-1 text-xs text-tertiary">
              {neighbours.length - MAX_NEIGHBOURS} more not shown
            </li>
          )}
          {neighbours.length === 0 && (
            <li className="px-1.5 py-1 text-xs text-tertiary">Nothing connects to this node.</li>
          )}
        </ul>
      </div>

      <footer className="flex flex-col gap-1.5 border-t border-subtle p-2">
        <Button
          size="sm"
          variant={isFocused ? 'primary' : 'secondary'}
          className="w-full"
          onClick={() => (isFocused ? onClearFocus() : onFocusSubgraph(node.id))}
        >
          <Crosshair className={cn('h-3.5 w-3.5', isFocused && 'text-accent-foreground')} />
          {isFocused ? 'Show whole graph' : 'Focus on this subgraph'}
        </Button>
        <Button size="sm" variant="ghost" className="w-full" onClick={() => onQueryPath(node.path)}>
          Query this path
        </Button>
      </footer>
    </aside>
  );
}
