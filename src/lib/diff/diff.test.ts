import { describe, expect, it } from 'vitest';
import { changeAnchors, computeDiff, groupHunks, toUnifiedPatch, wordDiff } from './diffEngine';
import { computeStructuralDiff, flattenStructuralDiff } from './structuralDiff';

describe('computeDiff', () => {
  it('reports identical files as entirely unchanged', () => {
    const result = computeDiff('a\nb\nc\n', 'a\nb\nc\n');

    expect(result.summary.additions).toBe(0);
    expect(result.summary.removals).toBe(0);
    expect(result.summary.changePercentage).toBe(0);
    expect(result.hunks).toHaveLength(0);
  });

  it('numbers lines independently on each side', () => {
    const result = computeDiff('a\nb\n', 'a\nx\nb\n');
    const added = result.lines.find((line) => line.kind === 'added');

    expect(added?.leftLine).toBeNull();
    expect(added?.rightLine).toBe(2);
  });

  it('pairs a removal with its replacement and marks the words that changed', () => {
    const result = computeDiff('{"port": 8080}\n', '{"port": 9090}\n');
    const added = result.lines.find((line) => line.kind === 'added');

    expect(added?.words).toBeDefined();
    expect(added?.words?.some((word) => word.kind === 'added' && word.text.includes('9090'))).toBe(
      true,
    );
    // The added side must not carry the removed text, or both appear at once.
    expect(added?.words?.every((word) => word.kind !== 'removed')).toBe(true);
  });

  it('does not pair lines that are unrelated', () => {
    const result = computeDiff('alpha beta gamma\n', 'zzzzzzzzzz\n');
    const added = result.lines.find((line) => line.kind === 'added');

    expect(added?.words).toBeUndefined();
  });

  it('treats a trailing newline as a terminator, not an empty last line', () => {
    const result = computeDiff('a\n', 'a\n');
    expect(result.lines).toHaveLength(1);
  });

  it('counts a wholly rewritten file as 100% changed', () => {
    const result = computeDiff('aaaa\n', 'zzzz\nyyyy\n');
    expect(result.summary.changePercentage).toBe(100);
  });
});

describe('wordDiff', () => {
  it('keeps the unchanged parts of a line intact', () => {
    const words = wordDiff('the quick fox', 'the slow fox');
    const unchanged = words.filter((word) => word.kind === 'unchanged').map((word) => word.text);

    expect(unchanged.join('')).toContain('the');
    expect(unchanged.join('')).toContain('fox');
  });
});

describe('groupHunks', () => {
  it('collapses long unchanged stretches between changes', () => {
    const left = Array.from({ length: 60 }, (_, index) => `line ${index}`).join('\n');
    const right = left.replace('line 5', 'line five').replace('line 50', 'line fifty');

    const hunks = groupHunks(computeDiff(left, right).lines);

    expect(hunks).toHaveLength(2);
    // Every hunk is far smaller than the file, which is the entire point.
    for (const hunk of hunks) expect(hunk.lines.length).toBeLessThan(20);
  });

  it('merges changes that are closer together than the context window', () => {
    const left = 'a\nb\nc\nd\ne\n';
    const right = 'A\nb\nc\nd\nE\n';

    expect(groupHunks(computeDiff(left, right).lines, 3)).toHaveLength(1);
  });

  it('returns nothing when there is nothing to show', () => {
    expect(groupHunks(computeDiff('same\n', 'same\n').lines)).toHaveLength(0);
  });
});

describe('toUnifiedPatch', () => {
  it('writes a patch with headers, hunk ranges and markers', () => {
    const result = computeDiff('a\nb\n', 'a\nc\n');
    const patch = toUnifiedPatch(result, 'old.json', 'new.json');

    expect(patch).toContain('--- a/old.json');
    expect(patch).toContain('+++ b/new.json');
    expect(patch).toMatch(/@@ -\d+,\d+ \+\d+,\d+ @@/);
    expect(patch).toContain('-b');
    expect(patch).toContain('+c');
    expect(patch.endsWith('\n')).toBe(true);
  });

  it('produces nothing for identical files', () => {
    expect(toUnifiedPatch(computeDiff('x\n', 'x\n'), 'a', 'b')).toBe('');
  });
});

describe('changeAnchors', () => {
  it('marks the first line of each run of changes', () => {
    const result = computeDiff('a\nb\nc\nd\ne\nf\ng\nh\n', 'a\nB\nc\nd\ne\nf\ng\nH\n');
    const anchors = changeAnchors(result.lines);

    expect(anchors.length).toBeGreaterThanOrEqual(2);
    // Anchors must be strictly increasing so next/previous cannot loop.
    for (let index = 1; index < anchors.length; index++) {
      expect(anchors[index]).toBeGreaterThan(anchors[index - 1] as number);
    }
  });
});

describe('computeStructuralDiff', () => {
  it('ignores reformatting entirely', () => {
    const left = JSON.parse('{"a":1,"b":[1,2]}');
    const right = JSON.parse('{\n  "a": 1,\n  "b": [1, 2]\n}');

    const diff = computeStructuralDiff(left, right);

    expect(diff.summary.total).toBe(0);
    expect(diff.root.change).toBe('unchanged');
  });

  it('reports added, removed and changed keys separately', () => {
    const diff = computeStructuralDiff({ keep: 1, drop: 2, edit: 3 }, { keep: 1, edit: 4, add: 5 });

    expect(diff.summary.added).toBe(1);
    expect(diff.summary.removed).toBe(1);
    expect(diff.summary.changed).toBe(1);
  });

  it('calls out a type change rather than a value change', () => {
    const diff = computeStructuralDiff({ port: '8080' }, { port: 8080 });

    expect(diff.summary.typeChanged).toBe(1);
    expect(diff.summary.changed).toBe(0);
  });

  it('recurses into nested objects and annotates the path', () => {
    const diff = computeStructuralDiff(
      { server: { host: 'a', tls: { on: false } } },
      { server: { host: 'a', tls: { on: true } } },
    );

    const rows = flattenStructuralDiff(diff.root, false);
    expect(rows.some((row) => row.node.path === '$.server.tls.on')).toBe(true);
    expect(diff.summary.changed).toBe(1);
  });

  it('compares array items by index, reporting inserts as additions', () => {
    const diff = computeStructuralDiff([1, 2], [1, 2, 3]);

    expect(diff.summary.added).toBe(1);
    expect(diff.summary.changed).toBe(0);
  });

  it('handles a null becoming an object', () => {
    const diff = computeStructuralDiff({ value: null }, { value: { nested: 1 } });
    expect(diff.summary.typeChanged).toBe(1);
  });
});

describe('flattenStructuralDiff', () => {
  it('hides branches with nothing to report unless asked', () => {
    const diff = computeStructuralDiff(
      { quiet: { a: 1, b: 2 }, loud: { c: 3 } },
      { quiet: { a: 1, b: 2 }, loud: { c: 4 } },
    );

    const changedOnly = flattenStructuralDiff(diff.root, false);
    expect(changedOnly.some((row) => row.node.label === 'quiet')).toBe(false);

    const everything = flattenStructuralDiff(diff.root, true);
    expect(everything.some((row) => row.node.label === 'quiet')).toBe(true);
  });

  it('indents by depth', () => {
    const diff = computeStructuralDiff({ a: { b: 1 } }, { a: { b: 2 } });
    const rows = flattenStructuralDiff(diff.root, false);

    expect(rows[0]?.depth).toBe(0);
    expect(rows[1]?.depth).toBe(1);
  });
});
