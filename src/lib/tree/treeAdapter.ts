import { formatPath, type PathSegment } from '@/lib/path/pathFormatter';
import type { FileFormat } from '@/types/file';

export type TreeNodeType = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null';

export interface TreeNode {
  /** Canonical JSONPath, unique within a document — also the React key. */
  id: string;
  /** Key name, array index or XML tag. */
  label: string;
  /** Structured path from the root, for the copy-path menu. */
  segments: PathSegment[];
  type: TreeNodeType;
  depth: number;
  /** Raw value for leaves; undefined for containers. */
  value: unknown;
  /** Number of children a container holds. */
  childCount: number;
  /** True when the node can be expanded. */
  isExpandable: boolean;
  /** XML only: this node came from an attribute rather than an element. */
  isAttribute: boolean;
}

/** Attribute prefix used by `fast-xml-parser` in `lib/formats/xml.ts`. */
export const XML_ATTRIBUTE_PREFIX = '@_';

/**
 * Guard against pathological structures. The parsers cannot produce a cycle
 * (JSON has none, YAML aliases are expanded), but a hand-built object passed
 * in from a future feature could, and 100 levels is far past useful anyway.
 */
export const MAX_TREE_DEPTH = 100;

export function nodeTypeOf(value: unknown): TreeNodeType {
  if (value === null || value === undefined) return 'null';
  if (Array.isArray(value)) return 'array';
  switch (typeof value) {
    case 'object':
      return 'object';
    case 'number':
      return 'number';
    case 'boolean':
      return 'boolean';
    default:
      return 'string';
  }
}

export function childCountOf(value: unknown): number {
  if (Array.isArray(value)) return value.length;
  if (value !== null && typeof value === 'object') {
    return Object.keys(value as Record<string, unknown>).length;
  }
  return 0;
}

/** Entries of a container, in document order, as [label, value] pairs. */
export function entriesOf(value: unknown): [string, unknown][] {
  if (Array.isArray(value)) {
    return value.map((item, index) => [String(index), item]);
  }
  if (value !== null && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>);
  }
  return [];
}

/**
 * Resolve a child value by label. Kept separate from `entriesOf` so the
 * flattener can walk a path without materialising every sibling.
 */
export function childAt(parent: unknown, label: string): unknown {
  if (Array.isArray(parent)) return parent[Number(label)];
  if (parent !== null && typeof parent === 'object') {
    return (parent as Record<string, unknown>)[label];
  }
  return undefined;
}

/** Build the path segment for a child, given its parent and label. */
function segmentFor(parent: unknown, label: string, format: FileFormat): PathSegment {
  if (Array.isArray(parent)) {
    return { type: 'index', value: Number(label) };
  }
  if (format === 'xml' && label.startsWith(XML_ATTRIBUTE_PREFIX)) {
    return { type: 'attribute', value: label.slice(XML_ATTRIBUTE_PREFIX.length) };
  }
  if (format === 'xml' && label === '#text') {
    return { type: 'text', value: '#text' };
  }
  return { type: 'key', value: label };
}

/** Display label: XML attributes read better with an `@`. */
function displayLabel(label: string, format: FileFormat): string {
  if (format !== 'xml') return label;
  if (label.startsWith(XML_ATTRIBUTE_PREFIX)) {
    return `@${label.slice(XML_ATTRIBUTE_PREFIX.length)}`;
  }
  return label;
}

function makeNode(
  parent: unknown,
  label: string,
  value: unknown,
  depth: number,
  parentSegments: PathSegment[],
  format: FileFormat,
): TreeNode {
  const segment = segmentFor(parent, label, format);
  const segments = [...parentSegments, segment];
  const type = nodeTypeOf(value);
  const childCount = childCountOf(value);

  return {
    id: formatPath(segments, 'jsonpath'),
    label: displayLabel(label, format),
    segments,
    type,
    depth,
    value: type === 'object' || type === 'array' ? undefined : value,
    childCount,
    isExpandable: (type === 'object' || type === 'array') && childCount > 0,
    isAttribute: format === 'xml' && label.startsWith(XML_ATTRIBUTE_PREFIX),
  };
}

/** The synthetic node representing the document itself. */
export function rootNode(data: unknown, format: FileFormat): TreeNode {
  const type = nodeTypeOf(data);
  const childCount = childCountOf(data);

  return {
    id: '$',
    label: format === 'xml' ? 'document' : 'root',
    segments: [],
    type,
    depth: 0,
    value: type === 'object' || type === 'array' ? undefined : data,
    childCount,
    isExpandable: (type === 'object' || type === 'array') && childCount > 0,
    isAttribute: false,
  };
}

/**
 * Produce only the rows a viewport could show.
 *
 * Deliberately *not* a materialised tree: a 500K-node document would cost
 * hundreds of megabytes as `TreeNode` objects, and every expand would rebuild
 * it. Walking the parsed data against the expanded set produces exactly the
 * visible rows — the cost is proportional to what is on screen, not to the
 * size of the document.
 */
export function flattenTree(
  data: unknown,
  expanded: ReadonlySet<string>,
  format: FileFormat,
  options: { includeRoot?: boolean; maxNodes?: number } = {},
): TreeNode[] {
  const { includeRoot = false, maxNodes = 200_000 } = options;
  const rows: TreeNode[] = [];

  const root = rootNode(data, format);
  if (includeRoot) rows.push(root);

  const rootExpanded = includeRoot ? expanded.has(root.id) : true;
  if (!rootExpanded || !root.isExpandable) return rows;

  const baseDepth = includeRoot ? 1 : 0;

  /** Explicit stack rather than recursion: 100-deep JSON is real. */
  type Frame = {
    parent: unknown;
    entries: [string, unknown][];
    index: number;
    depth: number;
    segments: PathSegment[];
  };

  const stack: Frame[] = [
    { parent: data, entries: entriesOf(data), index: 0, depth: baseDepth, segments: [] },
  ];

  while (stack.length > 0 && rows.length < maxNodes) {
    const frame = stack.at(-1) as Frame;

    if (frame.index >= frame.entries.length) {
      stack.pop();
      continue;
    }

    const entry = frame.entries[frame.index] as [string, unknown];
    frame.index++;

    const [label, value] = entry;
    const node = makeNode(frame.parent, label, value, frame.depth, frame.segments, format);
    rows.push(node);

    if (node.isExpandable && expanded.has(node.id) && frame.depth < MAX_TREE_DEPTH) {
      stack.push({
        parent: value,
        entries: entriesOf(value),
        index: 0,
        depth: frame.depth + 1,
        segments: node.segments,
      });
    }
  }

  return rows;
}

/**
 * Paths to expand so that every level down to `depth` is open.
 * Used for the initial view and for "expand all".
 */
export function pathsToDepth(
  data: unknown,
  format: FileFormat,
  depth: number,
  limit = 20_000,
): Set<string> {
  const expanded = new Set<string>(['$']);
  if (depth <= 0) return expanded;

  const walk = (value: unknown, segments: PathSegment[], level: number): void => {
    if (level >= depth || expanded.size >= limit) return;

    for (const [label, child] of entriesOf(value)) {
      if (expanded.size >= limit) return;
      if (childCountOf(child) === 0) continue;

      const node = makeNode(value, label, child, level, segments, format);
      expanded.add(node.id);
      walk(child, node.segments, level + 1);
    }
  };

  walk(data, [], 0);
  return expanded;
}

/** Every ancestor id of a node path, so a deep match can be revealed. */
export function ancestorIds(segments: readonly PathSegment[]): string[] {
  const ids: string[] = ['$'];
  for (let i = 1; i < segments.length; i++) {
    ids.push(formatPath(segments.slice(0, i), 'jsonpath'));
  }
  return ids;
}

/** Truncation limit for a value preview in a row. */
export const VALUE_PREVIEW_LIMIT = 200;

/** Render a leaf value the way the row should show it. */
export function formatNodeValue(node: TreeNode): string {
  switch (node.type) {
    case 'string': {
      const text = String(node.value);
      const clipped =
        text.length > VALUE_PREVIEW_LIMIT ? `${text.slice(0, VALUE_PREVIEW_LIMIT)}…` : text;
      return `"${clipped}"`;
    }
    case 'number':
      return String(node.value);
    case 'boolean':
      return node.value ? 'true' : 'false';
    case 'null':
      return 'null';
    case 'object':
      return node.childCount === 0 ? '{}' : '{…}';
    case 'array':
      return node.childCount === 0 ? '[]' : '[…]';
  }
}

/** Full untruncated value, for the title attribute. */
export function fullNodeValue(node: TreeNode): string {
  if (node.type === 'object' || node.type === 'array') return '';
  return node.type === 'string' ? String(node.value) : formatNodeValue(node);
}
