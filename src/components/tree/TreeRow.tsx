import type { LucideIcon } from 'lucide-react';
import { Braces, Brackets, ChevronRight, Copy, Hash, Minus, ToggleLeft, Type } from 'lucide-react';
import { memo } from 'react';
import {
  formatNodeValue,
  fullNodeValue,
  type TreeNode,
  type TreeNodeType,
} from '@/lib/tree/treeAdapter';
import { highlightRuns } from '@/lib/tree/treeSearch';
import { cn } from '@/lib/utils';
import type { FileFormat } from '@/types/file';
import { PathCopyMenu } from './PathCopyMenu';

/** Icons differ in shape, not just colour, so type survives a colourblind read. */
const TYPE_ICONS: Record<TreeNodeType, LucideIcon> = {
  object: Braces,
  array: Brackets,
  string: Type,
  number: Hash,
  boolean: ToggleLeft,
  null: Minus,
};

const TYPE_COLORS: Record<TreeNodeType, string> = {
  object: 'text-format-yaml',
  array: 'text-format-markdown',
  string: 'text-success',
  number: 'text-info',
  boolean: 'text-warning',
  null: 'text-tertiary',
};

const VALUE_COLORS: Record<TreeNodeType, string> = {
  object: 'text-tertiary',
  array: 'text-tertiary',
  string: 'text-success',
  number: 'text-info',
  boolean: 'text-warning',
  null: 'text-tertiary italic',
};

/** Pixels of indentation per nesting level. */
export const INDENT_PER_LEVEL = 14;
/** Fixed row height, which is what makes virtualisation cheap. */
export const TREE_ROW_HEIGHT = 24;

export interface TreeRowProps {
  node: TreeNode;
  format: FileFormat;
  isExpanded: boolean;
  isSelected: boolean;
  isSearchMatch: boolean;
  isActiveMatch: boolean;
  searchQuery: string;
  searchOptions: { matchCase: boolean; regex: boolean };
  onToggle: (node: TreeNode) => void;
  onSelect: (node: TreeNode) => void;
  style: React.CSSProperties;
}

function Highlighted({
  text,
  query,
  options,
  className,
}: {
  text: string;
  query: string;
  options: { matchCase: boolean; regex: boolean };
  className?: string;
}) {
  if (query.trim().length === 0) return <span className={className}>{text}</span>;

  return (
    <span className={className}>
      {highlightRuns(text, query, options).map((run) =>
        run.matched ? (
          <mark key={run.start} className="rounded-sm bg-warning/30 text-primary">
            {run.text}
          </mark>
        ) : (
          <span key={run.start}>{run.text}</span>
        ),
      )}
    </span>
  );
}

/**
 * One row of the tree.
 *
 * Memoised because virtualisation re-renders the visible window on every
 * scroll tick; without it, 40 rows re-render 60 times a second.
 */
export const TreeRow = memo(function TreeRow({
  node,
  format,
  isExpanded,
  isSelected,
  isSearchMatch,
  isActiveMatch,
  searchQuery,
  searchOptions,
  onToggle,
  onSelect,
  style,
}: TreeRowProps) {
  const Icon = TYPE_ICONS[node.type];
  const value = formatNodeValue(node);
  const isContainer = node.type === 'object' || node.type === 'array';

  return (
    <div
      role="treeitem"
      id={`treeitem-${node.depth}-${node.id}`}
      tabIndex={-1}
      aria-level={node.depth + 1}
      aria-selected={isSelected}
      {...(node.isExpandable ? { 'aria-expanded': isExpanded } : {})}
      data-path={node.id}
      style={style}
      onClick={() => onSelect(node)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(node);
        }
      }}
      className={cn(
        'group flex cursor-default items-center gap-1 pr-2 text-xs',
        'transition-colors duration-75',
        isSelected ? 'bg-accent-muted' : 'hover:bg-hover',
        isActiveMatch && 'ring-1 ring-accent ring-inset',
        isSearchMatch && !isSelected && 'bg-warning/10',
      )}
    >
      <span
        style={{ width: node.depth * INDENT_PER_LEVEL }}
        className="shrink-0"
        aria-hidden="true"
      />

      {node.isExpandable ? (
        <button
          type="button"
          aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${node.label}`}
          onClick={(event) => {
            event.stopPropagation();
            onToggle(node);
          }}
          className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-tertiary hover:bg-active hover:text-primary"
        >
          <ChevronRight
            className={cn('h-3 w-3 transition-transform duration-150', isExpanded && 'rotate-90')}
            aria-hidden="true"
          />
        </button>
      ) : (
        <span className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}

      <Icon className={cn('h-3 w-3 shrink-0', TYPE_COLORS[node.type])} aria-hidden="true" />

      <Highlighted
        text={node.label}
        query={searchQuery}
        options={searchOptions}
        className={cn(
          'shrink-0 truncate font-mono',
          node.isAttribute ? 'text-format-xml italic' : 'text-primary',
        )}
      />
      <span className="shrink-0 text-tertiary">:</span>

      <Highlighted
        text={value}
        query={searchQuery}
        options={searchOptions}
        className={cn('min-w-0 truncate font-mono', VALUE_COLORS[node.type])}
      />
      {/* The full value lives in a title so a truncated string is still readable. */}
      {node.type === 'string' && <span className="sr-only">{fullNodeValue(node)}</span>}

      {isContainer && node.childCount > 0 && (
        <span className="shrink-0 rounded bg-elevated px-1 text-[0.625rem] text-tertiary tabular-nums">
          {node.childCount}
        </span>
      )}

      <span className="ml-auto flex shrink-0 items-center opacity-0 group-hover:opacity-100 focus-within:opacity-100">
        <PathCopyMenu segments={node.segments} format={format}>
          <button
            type="button"
            aria-label={`Copy path to ${node.label}`}
            onClick={(event) => event.stopPropagation()}
            className="rounded p-0.5 text-tertiary hover:bg-active hover:text-primary"
          >
            <Copy className="h-3 w-3" aria-hidden="true" />
          </button>
        </PathCopyMenu>
      </span>
    </div>
  );
});
