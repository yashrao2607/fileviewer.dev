import { describe, expect, it } from 'vitest';
import {
  buildGraph,
  filterGraph,
  focusSubgraph,
  GRAPH_DEFAULTS,
  neighboursOf,
} from './graphAdapter';
import { colorFor, readPalette } from './graphTheme';
import { boundsOf, circularLayout, computeLayout, forceLayout, treeLayout } from './layout';

const SAMPLE = {
  store: {
    name: 'Corner shop',
    open: true,
    books: [
      { title: 'Dune', price: 9.99 },
      { title: 'Neuromancer', price: 12.5 },
    ],
  },
};

describe('buildGraph', () => {
  it('turns objects, arrays and leaves into nodes with JSONPath ids', () => {
    const graph = buildGraph(SAMPLE, 'json');

    const root = graph.nodes.find((node) => node.type === 'root');
    expect(root?.path).toBe('$');

    const books = graph.nodes.find((node) => node.path === '$.store.books');
    expect(books?.type).toBe('array');
    expect(books?.childCount).toBe(2);

    const title = graph.nodes.find((node) => node.path === '$.store.books[0].title');
    expect(title?.type).toBe('value');
    expect(title?.valueType).toBe('string');
    expect(title?.value).toBe('"Dune"');
  });

  it('labels each edge with the key or index that reached the child', () => {
    const graph = buildGraph(SAMPLE, 'json');
    const edge = graph.edges.find((entry) => entry.target === '$.store.books');

    expect(edge?.source).toBe('$.store');
    expect(edge?.label).toBe('books');
    expect(edge?.dashed).toBe(false);
  });

  it('detects a genuine cycle and marks it with a dashed edge', () => {
    const cyclic: Record<string, unknown> = { name: 'a' };
    cyclic.self = cyclic;

    const graph = buildGraph(cyclic, 'json');

    expect(graph.metadata.hasCircularReferences).toBe(true);
    expect(graph.edges.some((edge) => edge.dashed)).toBe(true);
  });

  it('treats a shared object referenced twice as duplication, not a cycle', () => {
    const shared = { value: 1 };
    const graph = buildGraph({ first: shared, second: shared }, 'json');

    expect(graph.metadata.hasCircularReferences).toBe(false);
    expect(graph.nodes.some((node) => node.path === '$.first.value')).toBe(true);
    expect(graph.nodes.some((node) => node.path === '$.second.value')).toBe(true);
  });

  it('summarises children past the per-node cap rather than dropping them', () => {
    const wide = Object.fromEntries(
      Array.from({ length: GRAPH_DEFAULTS.maxChildrenPerNode + 5 }, (_, index) => [
        `key${index}`,
        index,
      ]),
    );

    const graph = buildGraph(wide, 'json');

    expect(graph.metadata.truncated).toBe(true);
    expect(graph.nodes.some((node) => node.label.startsWith('+5 more'))).toBe(true);
  });

  it('stops at the depth ceiling and says the view is partial', () => {
    let deep: unknown = 'leaf';
    for (let index = 0; index < GRAPH_DEFAULTS.maxDepth + 4; index++) {
      deep = { nested: deep };
    }

    const graph = buildGraph(deep, 'json');

    expect(graph.metadata.truncated).toBe(true);
    expect(graph.metadata.maxDepth).toBeLessThanOrEqual(GRAPH_DEFAULTS.maxDepth);
  });

  it('renders XML attributes with an @ prefix', () => {
    const graph = buildGraph({ note: { '@_id': '7' } }, 'xml');
    expect(graph.nodes.some((node) => node.label.startsWith('@id:'))).toBe(true);
  });

  it('produces an empty graph for no data', () => {
    expect(buildGraph(null, 'json').nodes).toHaveLength(1);
  });
});

describe('filterGraph', () => {
  it('keeps matches and the parents that connect them', () => {
    const graph = buildGraph(SAMPLE, 'json');
    const filtered = filterGraph(graph, 'Dune');

    expect(filtered.nodes.length).toBeLessThan(graph.nodes.length);
    expect(filtered.nodes.some((node) => node.path === '$.store.books[0].title')).toBe(true);
    // Every surviving edge must have both ends present, or the render orphans.
    for (const edge of filtered.edges) {
      expect(filtered.nodes.some((node) => node.id === edge.source)).toBe(true);
      expect(filtered.nodes.some((node) => node.id === edge.target)).toBe(true);
    }
  });

  it('returns the graph unchanged for an empty query', () => {
    const graph = buildGraph(SAMPLE, 'json');
    expect(filterGraph(graph, '   ')).toBe(graph);
  });
});

describe('focusSubgraph', () => {
  it('keeps the node, everything below it, and its parent', () => {
    const graph = buildGraph(SAMPLE, 'json');
    const focused = focusSubgraph(graph, '$.store.books');

    expect(focused.nodes.some((node) => node.path === '$.store')).toBe(true);
    expect(focused.nodes.some((node) => node.path === '$.store.books[1].price')).toBe(true);
    expect(focused.nodes.some((node) => node.path === '$.store.name')).toBe(false);
  });
});

describe('neighboursOf', () => {
  it('reports both directions of connection', () => {
    const graph = buildGraph(SAMPLE, 'json');
    const neighbours = neighboursOf(graph, '$.store.books');

    expect(neighbours.some((entry) => entry.direction === 'incoming')).toBe(true);
    expect(neighbours.filter((entry) => entry.direction === 'outgoing')).toHaveLength(2);
  });
});

describe('layouts', () => {
  it('positions every node exactly once', () => {
    const graph = buildGraph(SAMPLE, 'json');

    for (const mode of ['force', 'tree', 'radial', 'circular'] as const) {
      const positions = computeLayout(graph, mode);
      expect(positions.size).toBe(graph.nodes.length);
      for (const point of positions.values()) {
        expect(Number.isFinite(point.x)).toBe(true);
        expect(Number.isFinite(point.y)).toBe(true);
      }
    }
  });

  it('is deterministic, so the same document lays out the same way twice', () => {
    const graph = buildGraph(SAMPLE, 'json');
    const first = forceLayout(graph, { iterations: 40 });
    const second = forceLayout(graph, { iterations: 40 });

    for (const [id, point] of first) {
      expect(second.get(id)?.x).toBeCloseTo(point.x, 8);
      expect(second.get(id)?.y).toBeCloseTo(point.y, 8);
    }
  });

  it('separates nodes rather than stacking them at the origin', () => {
    const graph = buildGraph(SAMPLE, 'json');
    const positions = forceLayout(graph, { iterations: 120 });
    const bounds = boundsOf(positions);

    expect(bounds.width).toBeGreaterThan(0);
    expect(bounds.height).toBeGreaterThan(0);
  });

  it('gives the tree layout one row per depth', () => {
    const graph = buildGraph(SAMPLE, 'json');
    const positions = treeLayout(graph);

    const rootY = positions.get('$')?.y ?? 0;
    const childY = positions.get('$.store')?.y ?? 0;
    expect(childY).toBeGreaterThan(rootY);
  });

  it('places circular-layout nodes on one ring', () => {
    const graph = buildGraph(SAMPLE, 'json');
    const positions = [...circularLayout(graph).values()];
    const radii = positions.map((point) => Math.hypot(point.x, point.y));

    // The layout re-centres on the bounding box, which for a finite set of
    // points sits a hair off the true circle centre; the ring is still a ring.
    const spread = Math.max(...radii) - Math.min(...radii);
    expect(spread / Math.max(...radii)).toBeLessThan(0.05);
  });

  it('reports zero bounds for an empty layout', () => {
    expect(boundsOf(new Map())).toEqual({
      minX: 0,
      maxX: 0,
      minY: 0,
      maxY: 0,
      width: 0,
      height: 0,
    });
  });
});

describe('graph palette', () => {
  it('falls back to a usable palette without a DOM element', () => {
    const palette = readPalette(null);
    expect(palette.object).toMatch(/^#/);
  });

  it('colours nodes by type, and leaves by value type', () => {
    const palette = readPalette(null);
    const graph = buildGraph(SAMPLE, 'json');

    const array = graph.nodes.find((node) => node.type === 'array');
    const number = graph.nodes.find((node) => node.valueType === 'number');
    const boolean = graph.nodes.find((node) => node.valueType === 'boolean');

    expect(colorFor(array as never, palette)).toBe(palette.array);
    expect(colorFor(number as never, palette)).toBe(palette.number);
    expect(colorFor(boolean as never, palette)).toBe(palette.boolean);
  });
});
