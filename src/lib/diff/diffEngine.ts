import { diffLines, diffWordsWithSpace } from 'diff';

export type ChangeKind = 'added' | 'removed' | 'unchanged';

export interface WordChange {
  text: string;
  kind: ChangeKind;
}

export interface DiffLine {
  kind: ChangeKind;
  /** 1-based line number in each side, null when the line is absent there. */
  leftLine: number | null;
  rightLine: number | null;
  content: string;
  /** Populated when a removal and an addition pair up as an edit. */
  words?: WordChange[];
}

export interface DiffHunk {
  leftStart: number;
  rightStart: number;
  lines: DiffLine[];
}

export interface DiffSummary {
  additions: number;
  removals: number;
  modifications: number;
  unchanged: number;
  changePercentage: number;
}

export interface DiffResult {
  lines: DiffLine[];
  hunks: DiffHunk[];
  summary: DiffSummary;
  computeMs: number;
}

/**
 * Two lines are treated as an edit of one line rather than an unrelated
 * delete-plus-insert when they still look like each other. Below this, word
 * highlighting is noise.
 */
const PAIRING_SIMILARITY = 0.4;

function similarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length === 0 || b.length === 0) return 0;

  // Cheap bigram overlap: enough to tell an edit from a replacement, and
  // linear rather than the quadratic cost of a real edit distance.
  const bigrams = (value: string): Map<string, number> => {
    const counts = new Map<string, number>();
    for (let i = 0; i < value.length - 1; i++) {
      const pair = value.slice(i, i + 2);
      counts.set(pair, (counts.get(pair) ?? 0) + 1);
    }
    return counts;
  };

  const left = bigrams(a);
  const right = bigrams(b);
  let shared = 0;

  for (const [pair, count] of left) {
    shared += Math.min(count, right.get(pair) ?? 0);
  }

  const total = Math.max(1, a.length - 1) + Math.max(1, b.length - 1);
  return (shared * 2) / total;
}

function splitLines(value: string): string[] {
  const lines = value.split('\n');
  // A trailing newline is a terminator, not an empty final line.
  if (lines.length > 1 && lines.at(-1) === '') lines.pop();
  return lines;
}

/** Word-level changes between two versions of one line. */
export function wordDiff(before: string, after: string): WordChange[] {
  return diffWordsWithSpace(before, after).map((part) => ({
    text: part.value,
    kind: part.added ? 'added' : part.removed ? 'removed' : 'unchanged',
  }));
}

/**
 * Line-level diff with word highlighting inside edited lines.
 *
 * The Myers pass gives runs of added and removed lines; pairing a removal with
 * the addition that replaced it is what turns "this whole line changed" into
 * "this one value changed", which is the part a reader actually needs.
 */
export function computeDiff(leftContent: string, rightContent: string): DiffResult {
  const started = performance.now();

  const parts = diffLines(leftContent, rightContent);
  const lines: DiffLine[] = [];

  let leftNumber = 1;
  let rightNumber = 1;

  // Buffer a run of removals so it can be paired with the additions that follow.
  let pendingRemovals: DiffLine[] = [];

  const flushRemovals = () => {
    lines.push(...pendingRemovals);
    pendingRemovals = [];
  };

  for (const part of parts) {
    const partLines = splitLines(part.value);

    if (part.removed) {
      for (const content of partLines) {
        pendingRemovals.push({ kind: 'removed', leftLine: leftNumber++, rightLine: null, content });
      }
      continue;
    }

    if (part.added) {
      const additions: DiffLine[] = partLines.map((content) => ({
        kind: 'added' as const,
        leftLine: null,
        rightLine: rightNumber++,
        content,
      }));

      // Pair each addition with the removal it most plausibly replaced.
      const pairCount = Math.min(pendingRemovals.length, additions.length);
      for (let index = 0; index < pairCount; index++) {
        const removal = pendingRemovals[index] as DiffLine;
        const addition = additions[index] as DiffLine;

        if (similarity(removal.content, addition.content) >= PAIRING_SIMILARITY) {
          const words = wordDiff(removal.content, addition.content);
          removal.words = words.filter((word) => word.kind !== 'added');
          addition.words = words.filter((word) => word.kind !== 'removed');
        }
      }

      flushRemovals();
      lines.push(...additions);
      continue;
    }

    flushRemovals();
    for (const content of partLines) {
      lines.push({
        kind: 'unchanged',
        leftLine: leftNumber++,
        rightLine: rightNumber++,
        content,
      });
    }
  }

  flushRemovals();

  const additions = lines.filter((line) => line.kind === 'added').length;
  const removals = lines.filter((line) => line.kind === 'removed').length;
  const modifications = lines.filter(
    (line) => line.words !== undefined && line.kind === 'added',
  ).length;
  const unchanged = lines.filter((line) => line.kind === 'unchanged').length;
  const total = Math.max(1, additions + removals + unchanged);

  return {
    lines,
    hunks: groupHunks(lines),
    summary: {
      additions,
      removals,
      modifications,
      unchanged,
      changePercentage: ((additions + removals) / total) * 100,
    },
    computeMs: performance.now() - started,
  };
}

/** Context lines kept either side of a change when grouping into hunks. */
export const HUNK_CONTEXT = 3;

/**
 * Group changed lines into hunks with surrounding context, collapsing the
 * long unchanged stretches between them.
 */
export function groupHunks(lines: readonly DiffLine[], context = HUNK_CONTEXT): DiffHunk[] {
  const changedIndices = lines
    .map((line, index) => (line.kind === 'unchanged' ? -1 : index))
    .filter((index) => index >= 0);

  if (changedIndices.length === 0) return [];

  const hunks: DiffHunk[] = [];
  let start = Math.max(0, (changedIndices[0] as number) - context);
  let end = Math.min(lines.length - 1, (changedIndices[0] as number) + context);

  for (const index of changedIndices.slice(1)) {
    if (index - context <= end + 1) {
      // Close enough that merging reads better than two hunks.
      end = Math.min(lines.length - 1, index + context);
      continue;
    }

    hunks.push(makeHunk(lines, start, end));
    start = Math.max(0, index - context);
    end = Math.min(lines.length - 1, index + context);
  }

  hunks.push(makeHunk(lines, start, end));
  return hunks;
}

function makeHunk(lines: readonly DiffLine[], start: number, end: number): DiffHunk {
  const slice = lines.slice(start, end + 1);
  return {
    leftStart: slice.find((line) => line.leftLine !== null)?.leftLine ?? 0,
    rightStart: slice.find((line) => line.rightLine !== null)?.rightLine ?? 0,
    lines: slice,
  };
}

/**
 * Render the diff as a unified patch.
 *
 * Real `.patch` output, so it can be fed to `git apply` rather than only read.
 */
export function toUnifiedPatch(
  result: DiffResult,
  leftName: string,
  rightName: string,
  context = HUNK_CONTEXT,
): string {
  const hunks = groupHunks(result.lines, context);
  if (hunks.length === 0) return '';

  const out = [`--- a/${leftName}`, `+++ b/${rightName}`];

  for (const hunk of hunks) {
    const leftCount = hunk.lines.filter((line) => line.leftLine !== null).length;
    const rightCount = hunk.lines.filter((line) => line.rightLine !== null).length;

    out.push(`@@ -${hunk.leftStart},${leftCount} +${hunk.rightStart},${rightCount} @@`);

    for (const line of hunk.lines) {
      const marker = line.kind === 'added' ? '+' : line.kind === 'removed' ? '-' : ' ';
      out.push(`${marker}${line.content}`);
    }
  }

  return `${out.join('\n')}\n`;
}

/** Indices of lines that begin a change, for next/previous navigation. */
export function changeAnchors(lines: readonly DiffLine[]): number[] {
  const anchors: number[] = [];
  let previousWasChange = false;

  lines.forEach((line, index) => {
    const isChange = line.kind !== 'unchanged';
    if (isChange && !previousWasChange) anchors.push(index);
    previousWasChange = isChange;
  });

  return anchors;
}
