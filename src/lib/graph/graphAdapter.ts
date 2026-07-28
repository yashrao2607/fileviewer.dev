import { formatPath, type PathSegment } from '@/lib/path/pathFormatter';
import { XML_ATTRIBUTE_PREFIX } from '@/lib/tree/treeAdapter';
import type { FileFormat } from '@/types/file';

export type GraphNodeType = 'root' | 'object' | 'array' | 'value';
export type GraphValueType = 'string' | 'number' | 'boolean' | 'null';

export interface GraphNode {
  id: string;
  label: string;
  type: GraphNodeType;
  /** Leaf nodes only. */
  value?: string;
  valueType?: GraphValueType;
  /** Canonical JSONPath, so the graph can talk to the tree and the query view. */
  path: string;
  segments: PathSegment[];
  depth: number;
  /** Drawing radius; scales with how much the node contains. */
  size: number;
  /** How many children the node has, before any cap. */
  childCount: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  label: string;
  weight: number;
  /** Dashed edges mark a reference back into an already-visited object. */
  dashed: boolean;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  metadata: {
    nodeCount: number;
    edgeCount: number;
    maxDepth: number;
    hasCircularReferences: boolean;
    /** True when the walk stopped early; the graph is a partial view. */
    truncated: boolean;
  };
}

export interface GraphBuildOptions {
  /** Hard ceiling on nodes. Beyond this the layout stops being readable. */
  maxNodes?: number;
  maxDepth?: number;
  /** Children rendered per container before the rest are summarised. */
  maxChildrenPerNode?: number;
}

export const GRAPH_DEFAULTS = {
  maxNodes: 3_000,
  maxDepth: 12,
  maxChildrenPerNode: 60,
} as const;

/** Node radius by type and fan-out. */
function sizeFor(type: GraphNodeType, childCount: number): number {
  if (type === 'value') return 5;
  if (type === 'root') return 14;
  return Math.max(7, Math.min(7 + Math.sqrt(childCount) * 2.2, 26));
}

function valueTypeOf(value: unknown): GraphValueType {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'boolean') return 'boolean';
  return 'string';
}

function formatLeaf(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'string') {
    return value.length > 28 ? `"${value.slice(0, 28)}…"` : `"${value}"`;
  }
  return String(value);
}

/**
 * Convert parsed data into a node-link graph.
 *
 * Objects and arrays become hub nodes, leaves become value nodes, and the key
 * or index that reached a child becomes the edge label — which is what makes
 * the picture readable rather than an abstract blob.
 *
 * The walk is bounded three ways: total nodes, depth, and children per
 * container. A 200k-node force layout is neither renderable nor legible, so
 * the graph is explicitly a *view* of large data and says so via
 * `metadata.truncated`.
 */
export function buildGraph(
  data: unknown,
  format: FileFormat,
  options: GraphBuildOptions = {},
): GraphData {
  const maxNodes = options.maxNodes ?? GRAPH_DEFAULTS.maxNodes;
  const maxDepth = options.maxDepth ?? GRAPH_DEFAULTS.maxDepth;
  const maxChildren = options.maxChildrenPerNode ?? GRAPH_DEFAULTS.maxChildrenPerNode;

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  /** Objects on the current path, for genuine cycle detection. */
  const ancestors = new Map<object, string>();
  let truncated = false;
  let maxSeenDepth = 0;

  const childCountOf = (value: unknown): number => {
    if (Array.isArray(value)) return value.length;
    if (value !== null && typeof value === 'object') {
      return Object.keys(value as Record<string, unknown>).length;
    }
    return 0;
  };

  const entriesOf = (value: unknown): [string, unknown][] => {
    if (Array.isArray(value)) return value.map((item, index) => [String(index), item]);
    if (value !== null && typeof value === 'object') {
      return Object.entries(value as Record<string, unknown>);
    }
    return [];
  };

  const segmentFor = (parent: unknown, label: string): PathSegment => {
    if (Array.isArray(parent)) return { type: 'index', value: Number(label) };
    if (format === 'xml' && label.startsWith(XML_ATTRIBUTE_PREFIX)) {
      return { type: 'attribute', value: label.slice(XML_ATTRIBUTE_PREFIX.length) };
    }
    return { type: 'key', value: label };
  };

  const displayLabel = (label: string): string =>
    format === 'xml' && label.startsWith(XML_ATTRIBUTE_PREFIX)
      ? `@${label.slice(XML_ATTRIBUTE_PREFIX.length)}`
      : label;

  function walk(
    value: unknown,
    label: string,
    segments: PathSegment[],
    depth: number,
    parentId: string | null,
  ): void {
    if (nodes.length >= maxNodes) {
      truncated = true;
      return;
    }

    maxSeenDepth = Math.max(maxSeenDepth, depth);
    const path = formatPath(segments, 'jsonpath');
    const isContainer = value !== null && typeof value === 'object';

    // A reference back to an object already on this path is a real cycle.
    if (isContainer) {
      const seenAt = ancestors.get(value as object);
      if (seenAt !== undefined) {
        const cycleId = `${path}#cycle`;
        nodes.push({
          id: cycleId,
          label: `↩ ${displayLabel(label)}`,
          type: 'value',
          value: seenAt,
          valueType: 'null',
          path,
          segments,
          depth,
          size: 5,
          childCount: 0,
        });
        if (parentId) {
          edges.push({ source: parentId, target: cycleId, label, weight: 1, dashed: true });
        }
        return;
      }
    }

    if (!isContainer) {
      nodes.push({
        id: path,
        label: `${displayLabel(label)}: ${formatLeaf(value)}`,
        type: 'value',
        value: formatLeaf(value),
        valueType: valueTypeOf(value),
        path,
        segments,
        depth,
        size: 5,
        childCount: 0,
      });
      if (parentId)
        edges.push({ source: parentId, target: path, label, weight: 0.6, dashed: false });
      return;
    }

    const childCount = childCountOf(value);
    const type: GraphNodeType = depth === 0 ? 'root' : Array.isArray(value) ? 'array' : 'object';

    nodes.push({
      id: path,
      label: depth === 0 ? (format === 'xml' ? 'document' : 'root') : displayLabel(label),
      type,
      path,
      segments,
      depth,
      size: sizeFor(type, childCount),
      childCount,
    });

    if (parentId) edges.push({ source: parentId, target: path, label, weight: 1, dashed: false });

    if (depth >= maxDepth) {
      if (childCount > 0) truncated = true;
      return;
    }

    ancestors.set(value as object, path);

    const entries = entriesOf(value);
    const shown = entries.slice(0, maxChildren);

    for (const [childLabel, childValue] of shown) {
      walk(childValue, childLabel, [...segments, segmentFor(value, childLabel)], depth + 1, path);
    }

    if (entries.length > shown.length) {
      truncated = true;
      const restId = `${path}#more`;
      const hidden = entries.length - shown.length;
      nodes.push({
        id: restId,
        label: `+${hidden.toLocaleString()} more`,
        type: 'value',
        value: `${hidden} further children not drawn`,
        valueType: 'null',
        path,
        segments,
        depth: depth + 1,
        size: 6,
        childCount: 0,
      });
      edges.push({ source: path, target: restId, label: '…', weight: 0.4, dashed: true });
    }

    // Only the current path counts as an ancestor; a shared object referenced
    // twice in different branches is duplication, not a cycle.
    ancestors.delete(value as object);
  }

  walk(data, 'root', [], 0, null);

  return {
    nodes,
    edges,
    metadata: {
      nodeCount: nodes.length,
      edgeCount: edges.length,
      maxDepth: maxSeenDepth,
      hasCircularReferences: edges.some((edge) => edge.dashed && edge.label !== '…'),
      truncated,
    },
  };
}

/** Filter a graph to nodes matching `query`, keeping their connecting edges. */
export function filterGraph(graph: GraphData, query: string): GraphData {
  const trimmed = query.trim().toLowerCase();
  if (trimmed.length === 0) return graph;

  const keep = new Set(
    graph.nodes
      .filter(
        (node) =>
          node.label.toLowerCase().includes(trimmed) ||
          node.type.includes(trimmed) ||
          (node.value ?? '').toLowerCase().includes(trimmed),
      )
      .map((node) => node.id),
  );

  // Keep each match's parent too, or the survivors float unconnected.
  for (const edge of graph.edges) {
    if (keep.has(edge.target)) keep.add(edge.source);
  }

  const nodes = graph.nodes.filter((node) => keep.has(node.id));
  const edges = graph.edges.filter((edge) => keep.has(edge.source) && keep.has(edge.target));

  return {
    nodes,
    edges,
    metadata: { ...graph.metadata, nodeCount: nodes.length, edgeCount: edges.length },
  };
}

/** The subgraph reachable from `nodeId`, plus its immediate parent. */
export function focusSubgraph(graph: GraphData, nodeId: string): GraphData {
  const keep = new Set<string>([nodeId]);
  const outgoing = new Map<string, string[]>();

  for (const edge of graph.edges) {
    const list = outgoing.get(edge.source) ?? [];
    list.push(edge.target);
    outgoing.set(edge.source, list);
    if (edge.target === nodeId) keep.add(edge.source);
  }

  const queue = [nodeId];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    for (const next of outgoing.get(current) ?? []) {
      if (!keep.has(next)) {
        keep.add(next);
        queue.push(next);
      }
    }
  }

  const nodes = graph.nodes.filter((node) => keep.has(node.id));
  const edges = graph.edges.filter((edge) => keep.has(edge.source) && keep.has(edge.target));

  return {
    nodes,
    edges,
    metadata: { ...graph.metadata, nodeCount: nodes.length, edgeCount: edges.length },
  };
}

/** Nodes directly connected to `nodeId`, with the direction of the link. */
export function neighboursOf(
  graph: GraphData,
  nodeId: string,
): { node: GraphNode; label: string; direction: 'incoming' | 'outgoing' }[] {
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const result: { node: GraphNode; label: string; direction: 'incoming' | 'outgoing' }[] = [];

  for (const edge of graph.edges) {
    if (edge.source === nodeId) {
      const node = byId.get(edge.target);
      if (node) result.push({ node, label: edge.label, direction: 'outgoing' });
    } else if (edge.target === nodeId) {
      const node = byId.get(edge.source);
      if (node) result.push({ node, label: edge.label, direction: 'incoming' });
    }
  }

  return result;
}
