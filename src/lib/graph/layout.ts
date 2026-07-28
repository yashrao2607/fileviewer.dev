import type { GraphData } from './graphAdapter';

export type LayoutMode = 'force' | 'tree' | 'radial' | 'circular';

export interface Point {
  x: number;
  y: number;
}

export type Positions = Map<string, Point>;

export interface ForceConfig {
  iterations: number;
  /** Negative: nodes push each other apart. */
  repulsion: number;
  /** Spring constant pulling linked nodes together. */
  attraction: number;
  /** Rest length of an edge. */
  linkDistance: number;
  centering: number;
  damping: number;
  maxVelocity: number;
  /** Barnes-Hut opening angle; higher is faster and rougher. */
  theta: number;
}

export const FORCE_DEFAULTS: ForceConfig = {
  iterations: 300,
  repulsion: -320,
  attraction: 0.06,
  linkDistance: 60,
  centering: 0.012,
  damping: 0.82,
  maxVelocity: 14,
  theta: 0.9,
};

/**
 * Deterministic pseudo-random source.
 *
 * `Math.random` would give a different layout on every run, so an identical
 * document would look different each time it is opened — and the layout could
 * not be reproduced in a test.
 */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 100_000) / 100_000;
  };
}

interface Body {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  mass: number;
}

/**
 * Barnes-Hut quadtree.
 *
 * Pairwise repulsion is O(n²) — 3,000 nodes is 4.5 million force calculations
 * per tick, which no amount of tuning makes interactive. Summarising distant
 * clusters as a single centre of mass brings that to O(n log n).
 */
class QuadTree {
  private centreX = 0;
  private centreY = 0;
  private mass = 0;
  private body: Body | null = null;
  private children: (QuadTree | null)[] = [null, null, null, null];
  private divided = false;

  constructor(
    private readonly x: number,
    private readonly y: number,
    private readonly size: number,
  ) {}

  insert(body: Body, depth = 0): void {
    // Coincident points would subdivide forever.
    if (depth > 48) {
      this.accumulate(body);
      return;
    }

    if (!this.divided && this.body === null) {
      this.body = body;
      this.accumulate(body);
      return;
    }

    if (!this.divided) {
      const existing = this.body;
      this.body = null;
      this.divided = true;
      if (existing) this.insertIntoChild(existing, depth);
    }

    this.accumulate(body);
    this.insertIntoChild(body, depth);
  }

  private accumulate(body: Body): void {
    const total = this.mass + body.mass;
    this.centreX = (this.centreX * this.mass + body.x * body.mass) / total;
    this.centreY = (this.centreY * this.mass + body.y * body.mass) / total;
    this.mass = total;
  }

  private insertIntoChild(body: Body, depth: number): void {
    const half = this.size / 2;
    const index = (body.x >= this.x + half ? 1 : 0) + (body.y >= this.y + half ? 2 : 0);

    let child = this.children[index];
    if (!child) {
      child = new QuadTree(
        this.x + (index % 2 === 1 ? half : 0),
        this.y + (index >= 2 ? half : 0),
        half,
      );
      this.children[index] = child;
    }

    child.insert(body, depth + 1);
  }

  /** Accumulate the repulsive force this region exerts on `body`. */
  applyForce(body: Body, theta: number, repulsion: number, out: { fx: number; fy: number }): void {
    if (this.mass === 0) return;
    if (this.body === body) return;

    const dx = this.centreX - body.x;
    const dy = this.centreY - body.y;
    const distanceSquared = dx * dx + dy * dy;
    const distance = Math.sqrt(distanceSquared) || 0.01;

    // Far enough away that the whole region can act as one point mass.
    if (this.body !== null || this.size / distance < theta) {
      const force = (repulsion * this.mass) / Math.max(distanceSquared, 1);
      out.fx += (dx / distance) * force;
      out.fy += (dy / distance) * force;
      return;
    }

    for (const child of this.children) {
      child?.applyForce(body, theta, repulsion, out);
    }
  }
}

/** Shift positions so the drawing is centred on the origin. */
function centre(positions: Positions): Positions {
  if (positions.size === 0) return positions;

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const point of positions.values()) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }

  const offsetX = (minX + maxX) / 2;
  const offsetY = (minY + maxY) / 2;

  const result: Positions = new Map();
  for (const [id, point] of positions) {
    result.set(id, { x: point.x - offsetX, y: point.y - offsetY });
  }
  return result;
}

/** Force-directed layout with Barnes-Hut repulsion. */
export function forceLayout(graph: GraphData, config: Partial<ForceConfig> = {}): Positions {
  const settings = { ...FORCE_DEFAULTS, ...config };
  const random = seededRandom(graph.nodes.length * 2654435761);

  // Seeded on a ring rather than at the origin: identical starting points
  // produce zero distance and infinite repulsion.
  const radius = 40 + Math.sqrt(graph.nodes.length) * 22;
  const bodies: Body[] = graph.nodes.map((node, index) => {
    const angle = (index / Math.max(1, graph.nodes.length)) * Math.PI * 2;
    return {
      id: node.id,
      x: Math.cos(angle) * radius + (random() - 0.5) * 8,
      y: Math.sin(angle) * radius + (random() - 0.5) * 8,
      vx: 0,
      vy: 0,
      mass: Math.max(1, node.size / 6),
    };
  });

  const byId = new Map(bodies.map((body) => [body.id, body]));
  const links = graph.edges
    .map((edge) => ({ source: byId.get(edge.source), target: byId.get(edge.target) }))
    .filter((link): link is { source: Body; target: Body } => !!link.source && !!link.target);

  for (let iteration = 0; iteration < settings.iterations; iteration++) {
    // Cooling: large moves early, fine adjustment late.
    const alpha = 1 - iteration / settings.iterations;

    let bound = 1;
    for (const body of bodies) {
      bound = Math.max(bound, Math.abs(body.x), Math.abs(body.y));
    }

    const tree = new QuadTree(-bound * 2, -bound * 2, bound * 4);
    for (const body of bodies) tree.insert(body);

    for (const body of bodies) {
      const force = { fx: 0, fy: 0 };
      tree.applyForce(body, settings.theta, settings.repulsion, force);

      // Centring keeps disconnected components from drifting away forever.
      force.fx -= body.x * settings.centering;
      force.fy -= body.y * settings.centering;

      body.vx = (body.vx + force.fx * alpha) * settings.damping;
      body.vy = (body.vy + force.fy * alpha) * settings.damping;
    }

    for (const link of links) {
      const dx = link.target.x - link.source.x;
      const dy = link.target.y - link.source.y;
      const distance = Math.max(Math.hypot(dx, dy), 0.01);
      const force = settings.attraction * (distance - settings.linkDistance) * alpha;

      const fx = (dx / distance) * force;
      const fy = (dy / distance) * force;

      link.source.vx += fx;
      link.source.vy += fy;
      link.target.vx -= fx;
      link.target.vy -= fy;
    }

    for (const body of bodies) {
      const speed = Math.hypot(body.vx, body.vy);
      if (speed > settings.maxVelocity) {
        body.vx = (body.vx / speed) * settings.maxVelocity;
        body.vy = (body.vy / speed) * settings.maxVelocity;
      }
      body.x += body.vx;
      body.y += body.vy;
    }
  }

  const positions: Positions = new Map();
  for (const body of bodies) positions.set(body.id, { x: body.x, y: body.y });
  return centre(positions);
}

/** Child lists keyed by parent, in edge order. */
function childMap(graph: GraphData): Map<string, string[]> {
  const children = new Map<string, string[]>();
  for (const edge of graph.edges) {
    const list = children.get(edge.source) ?? [];
    list.push(edge.target);
    children.set(edge.source, list);
  }
  return children;
}

function rootsOf(graph: GraphData): string[] {
  const hasParent = new Set(graph.edges.map((edge) => edge.target));
  const roots = graph.nodes.filter((node) => !hasParent.has(node.id)).map((node) => node.id);
  // A fully cyclic graph has no root; start somewhere rather than nowhere.
  return roots.length > 0 ? roots : graph.nodes.slice(0, 1).map((node) => node.id);
}

/**
 * Tidy top-down tree.
 *
 * Leaves are packed left to right and each parent is centred over its
 * children, which is what stops sibling subtrees overlapping.
 */
export function treeLayout(graph: GraphData): Positions {
  const children = childMap(graph);
  const positions: Positions = new Map();
  const visited = new Set<string>();

  const xGap = 90;
  const yGap = 90;
  let cursor = 0;

  const place = (id: string, depth: number): number => {
    if (visited.has(id)) return cursor;
    visited.add(id);

    const kids = (children.get(id) ?? []).filter((child) => !visited.has(child));

    if (kids.length === 0) {
      const x = cursor * xGap;
      cursor++;
      positions.set(id, { x, y: depth * yGap });
      return x;
    }

    const xs = kids.map((child) => place(child, depth + 1));
    const first = xs[0] ?? cursor * xGap;
    const last = xs.at(-1) ?? first;

    const x = (first + last) / 2;
    positions.set(id, { x, y: depth * yGap });
    return x;
  };

  for (const root of rootsOf(graph)) place(root, 0);

  // Anything unreachable still needs a home.
  for (const node of graph.nodes) {
    if (!positions.has(node.id)) {
      positions.set(node.id, { x: cursor * xGap, y: 0 });
      cursor++;
    }
  }

  return centre(positions);
}

/** Concentric rings, one per depth level. */
export function radialLayout(graph: GraphData): Positions {
  const byDepth = new Map<number, string[]>();
  for (const node of graph.nodes) {
    const list = byDepth.get(node.depth) ?? [];
    list.push(node.id);
    byDepth.set(node.depth, list);
  }

  const positions: Positions = new Map();
  const ringGap = 110;

  for (const [depth, ids] of byDepth) {
    if (depth === 0) {
      for (const id of ids) positions.set(id, { x: 0, y: 0 });
      continue;
    }

    const radius = depth * ringGap;
    const step = (Math.PI * 2) / ids.length;
    ids.forEach((id, index) => {
      positions.set(id, {
        x: Math.cos(index * step) * radius,
        y: Math.sin(index * step) * radius,
      });
    });
  }

  return centre(positions);
}

/** Every node on one ring, in document order. */
export function circularLayout(graph: GraphData): Positions {
  const positions: Positions = new Map();
  const count = Math.max(1, graph.nodes.length);
  const radius = 60 + count * 4;
  const step = (Math.PI * 2) / count;

  graph.nodes.forEach((node, index) => {
    positions.set(node.id, {
      x: Math.cos(index * step) * radius,
      y: Math.sin(index * step) * radius,
    });
  });

  return centre(positions);
}

export function computeLayout(
  graph: GraphData,
  mode: LayoutMode,
  config?: Partial<ForceConfig>,
): Positions {
  switch (mode) {
    case 'tree':
      return treeLayout(graph);
    case 'radial':
      return radialLayout(graph);
    case 'circular':
      return circularLayout(graph);
    default:
      return forceLayout(graph, config);
  }
}

/** Bounding box of a layout, used to fit the graph to the viewport. */
export function boundsOf(positions: Positions): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
} {
  if (positions.size === 0) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0, width: 0, height: 0 };
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const point of positions.values()) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }

  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
}
