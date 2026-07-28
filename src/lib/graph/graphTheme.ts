import type { GraphNode } from './graphAdapter';

export interface GraphPalette {
  object: string;
  array: string;
  root: string;
  string: string;
  number: string;
  boolean: string;
  null: string;
  edge: string;
  edgeDashed: string;
  edgeLabel: string;
  nodeLabel: string;
  selection: string;
  highlight: string;
  background: string;
}

/**
 * Fallbacks used when the document is unavailable (tests, SSR) or a custom
 * property is missing. They match the dark theme in `globals.css`.
 */
const FALLBACK: GraphPalette = {
  object: '#818cf8',
  array: '#c084fc',
  root: '#6c5ce7',
  string: '#a3e635',
  number: '#22d3ee',
  boolean: '#fb923c',
  null: '#9ca3af',
  edge: '#3e3e46',
  edgeDashed: '#f87171',
  edgeLabel: '#7a7a86',
  nodeLabel: '#e8e8ed',
  selection: '#ffffff',
  highlight: '#fbbf24',
  background: '#1a1a1e',
};

/**
 * Read the graph palette from CSS custom properties.
 *
 * Canvas cannot use CSS variables the way the DOM can, so the colours have to
 * be resolved to strings — but resolving them from the same variables the rest
 * of the app uses is what keeps the graph in step with the theme, including a
 * user's custom accent.
 */
export function readPalette(element: Element | null): GraphPalette {
  if (typeof window === 'undefined' || !element) return FALLBACK;

  const styles = window.getComputedStyle(element);
  const read = (name: string, fallback: string): string => {
    const value = styles.getPropertyValue(name).trim();
    return value.length > 0 ? value : fallback;
  };

  return {
    object: read('--syntax-key', FALLBACK.object),
    array: read('--syntax-anchor', FALLBACK.array),
    root: read('--accent-primary', FALLBACK.root),
    string: read('--syntax-string', FALLBACK.string),
    number: read('--syntax-number', FALLBACK.number),
    boolean: read('--syntax-boolean', FALLBACK.boolean),
    null: read('--syntax-null', FALLBACK.null),
    edge: read('--border-prominent', FALLBACK.edge),
    edgeDashed: read('--error', FALLBACK.edgeDashed),
    edgeLabel: read('--text-tertiary', FALLBACK.edgeLabel),
    nodeLabel: read('--text-primary', FALLBACK.nodeLabel),
    selection: read('--text-primary', FALLBACK.selection),
    highlight: read('--warning', FALLBACK.highlight),
    background: read('--bg-surface', FALLBACK.background),
  };
}

/** Colour for one node, by type and — for leaves — by value type. */
export function colorFor(node: GraphNode, palette: GraphPalette): string {
  if (node.type === 'root') return palette.root;
  if (node.type === 'array') return palette.array;
  if (node.type === 'object') return palette.object;

  switch (node.valueType) {
    case 'string':
      return palette.string;
    case 'number':
      return palette.number;
    case 'boolean':
      return palette.boolean;
    default:
      return palette.null;
  }
}

export interface LegendEntry {
  label: string;
  key: keyof GraphPalette;
}

export const GRAPH_LEGEND: LegendEntry[] = [
  { label: 'Object', key: 'object' },
  { label: 'Array', key: 'array' },
  { label: 'String', key: 'string' },
  { label: 'Number', key: 'number' },
  { label: 'Boolean', key: 'boolean' },
  { label: 'Null', key: 'null' },
];
