import { formatPath, type PathSegment } from '@/lib/path/pathFormatter';

export type StructuralChange = 'added' | 'removed' | 'changed' | 'type-changed' | 'unchanged';

export interface StructuralDiffNode {
  path: string;
  label: string;
  change: StructuralChange;
  leftType: string | null;
  rightType: string | null;
  /** Rendered previews of the two sides, for leaf changes. */
  leftValue?: string;
  rightValue?: string;
  children: StructuralDiffNode[];
  /** Number of changed descendants, so unchanged branches can be collapsed. */
  changedDescendants: number;
}

export interface StructuralDiffSummary {
  added: number;
  removed: number;
  changed: number;
  typeChanged: number;
  total: number;
}

export interface StructuralDiffResult {
  root: StructuralDiffNode;
  summary: StructuralDiffSummary;
  computeMs: number;
}

const MAX_DEPTH = 64;

function typeOf(value: unknown): string {
  if (value === undefined) return 'absent';
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function preview(value: unknown): string {
  if (value === undefined) return '';
  if (value === null) return 'null';
  if (typeof value === 'string') {
    return value.length > 60 ? `"${value.slice(0, 60)}…"` : `"${value}"`;
  }
  if (Array.isArray(value)) return `[${value.length}]`;
  if (typeof value === 'object') return `{${Object.keys(value as object).length}}`;
  return String(value);
}

const ABSENT = Symbol('absent');

/**
 * Compare two parsed documents structurally.
 *
 * A line diff of reformatted JSON is mostly noise — reindenting a file changes
 * every line while changing no data. Comparing the parsed values instead
 * answers the question the user actually has: which keys and values differ.
 */
export function computeStructuralDiff(left: unknown, right: unknown): StructuralDiffResult {
  const started = performance.now();
  const summary: StructuralDiffSummary = {
    added: 0,
    removed: 0,
    changed: 0,
    typeChanged: 0,
    total: 0,
  };

  function compare(
    leftValue: unknown | typeof ABSENT,
    rightValue: unknown | typeof ABSENT,
    label: string,
    segments: PathSegment[],
    depth: number,
  ): StructuralDiffNode {
    const path = segments.length === 0 ? '$' : formatPath(segments, 'jsonpath');
    const leftPresent = leftValue !== ABSENT;
    const rightPresent = rightValue !== ABSENT;

    const leftType = leftPresent ? typeOf(leftValue) : null;
    const rightType = rightPresent ? typeOf(rightValue) : null;

    const node = (
      change: StructuralChange,
      children: StructuralDiffNode[] = [],
    ): StructuralDiffNode => {
      const changedDescendants = children.reduce(
        (total, child) => total + child.changedDescendants + (child.change === 'unchanged' ? 0 : 1),
        0,
      );

      return {
        path,
        label,
        change,
        leftType,
        rightType,
        ...(leftPresent ? { leftValue: preview(leftValue) } : {}),
        ...(rightPresent ? { rightValue: preview(rightValue) } : {}),
        children,
        changedDescendants,
      };
    };

    if (!leftPresent) {
      summary.added++;
      summary.total++;
      return node('added');
    }
    if (!rightPresent) {
      summary.removed++;
      summary.total++;
      return node('removed');
    }

    // A key that went from string to object is a different kind of change from
    // a value edit, and worth calling out separately.
    if (leftType !== rightType) {
      summary.typeChanged++;
      summary.total++;
      return node('type-changed');
    }

    if (depth >= MAX_DEPTH) return node('unchanged');

    if (leftType === 'object') {
      const leftObject = leftValue as Record<string, unknown>;
      const rightObject = rightValue as Record<string, unknown>;
      const keys = [...new Set([...Object.keys(leftObject), ...Object.keys(rightObject)])];

      const children = keys.map((key) =>
        compare(
          key in leftObject ? leftObject[key] : ABSENT,
          key in rightObject ? rightObject[key] : ABSENT,
          key,
          [...segments, { type: 'key', value: key }],
          depth + 1,
        ),
      );

      const changed = children.some((child) => child.change !== 'unchanged');
      return node(changed ? 'changed' : 'unchanged', children);
    }

    if (leftType === 'array') {
      const leftArray = leftValue as unknown[];
      const rightArray = rightValue as unknown[];
      const length = Math.max(leftArray.length, rightArray.length);

      const children: StructuralDiffNode[] = [];
      for (let index = 0; index < length; index++) {
        children.push(
          compare(
            index < leftArray.length ? leftArray[index] : ABSENT,
            index < rightArray.length ? rightArray[index] : ABSENT,
            String(index),
            [...segments, { type: 'index', value: index }],
            depth + 1,
          ),
        );
      }

      const changed = children.some((child) => child.change !== 'unchanged');
      return node(changed ? 'changed' : 'unchanged', children);
    }

    if (!Object.is(leftValue, rightValue)) {
      summary.changed++;
      summary.total++;
      return node('changed');
    }

    return node('unchanged');
  }

  const root = compare(left, right, 'root', [], 0);

  return { root, summary, computeMs: performance.now() - started };
}

/**
 * Flatten the diff tree for rendering, keeping only branches that contain a
 * change unless `showUnchanged` is set.
 */
export function flattenStructuralDiff(
  root: StructuralDiffNode,
  showUnchanged: boolean,
): { node: StructuralDiffNode; depth: number }[] {
  const rows: { node: StructuralDiffNode; depth: number }[] = [];

  const walk = (node: StructuralDiffNode, depth: number): void => {
    const isInteresting =
      showUnchanged || node.change !== 'unchanged' || node.changedDescendants > 0;
    if (!isInteresting) return;

    // The synthetic root adds a level of indentation without adding meaning.
    if (depth >= 0) rows.push({ node, depth });
    for (const child of node.children) walk(child, depth + 1);
  };

  for (const child of root.children) walk(child, 0);
  // A document whose root itself changed has no children to show.
  if (rows.length === 0 && root.change !== 'unchanged') rows.push({ node: root, depth: 0 });

  return rows;
}
