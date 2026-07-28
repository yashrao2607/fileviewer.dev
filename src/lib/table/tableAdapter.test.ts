import { describe, expect, it } from 'vitest';
import { parseCSV } from '@/lib/formats/csv';
import {
  cellToText,
  detectColumns,
  determineTableStrategy,
  inferColumnType,
  isTabular,
  rowsToDelimited,
  TABLE_THRESHOLDS,
  toRows,
} from './tableAdapter';

describe('toRows', () => {
  it('reads rows out of a CSV parse result', () => {
    const parsed = parseCSV('a,b\n1,2\n3,4\n');
    const rows = toRows(parsed.data);

    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ a: 1, b: 2 });
  });

  it('accepts an array of objects', () => {
    expect(toRows([{ a: 1 }, { a: 2 }])).toHaveLength(2);
  });

  it('turns an array of primitives into a single-column table', () => {
    expect(toRows(['x', 'y'])).toEqual([{ value: 'x' }, { value: 'y' }]);
  });

  it('drops non-object entries from a mixed array', () => {
    expect(toRows([{ a: 1 }, 'stray', { a: 2 }])).toHaveLength(2);
  });

  it('has no reading for a plain object', () => {
    expect(toRows({ a: 1 })).toEqual([]);
    expect(isTabular({ a: 1 })).toBe(false);
  });

  it('has no reading for null', () => {
    expect(toRows(null)).toEqual([]);
  });
});

describe('inferColumnType', () => {
  it('detects numbers, including numeric strings from CSV', () => {
    expect(inferColumnType([1, 2, 3])).toBe('number');
    expect(inferColumnType(['1', '2.5', '-3'])).toBe('number');
  });

  it('detects booleans in both forms', () => {
    expect(inferColumnType([true, false])).toBe('boolean');
    expect(inferColumnType(['true', 'FALSE'])).toBe('boolean');
  });

  it('detects ISO dates', () => {
    expect(inferColumnType(['2024-01-15', '2024-02-20'])).toBe('date');
    expect(inferColumnType(['2024-01-15T10:00:00Z'])).toBe('date');
  });

  // A bare year is a number; sorting it as a date would be a guess.
  it('does not treat a bare year as a date', () => {
    expect(inferColumnType(['2024', '1999'])).toBe('number');
  });

  // One stray value makes the column textual — sorting it numerically would lie.
  it('falls back to string when the values disagree', () => {
    expect(inferColumnType([1, 2, 'N/A'])).toBe('string');
  });

  it('ignores blanks when deciding', () => {
    expect(inferColumnType([1, null, '', 3])).toBe('number');
  });

  it('reports unknown for an all-blank column', () => {
    expect(inferColumnType([null, undefined, ''])).toBe('unknown');
  });

  it('recognises nested values', () => {
    expect(inferColumnType([{ a: 1 }, { b: 2 }])).toBe('object');
  });
});

describe('detectColumns', () => {
  it('unions keys across rows so a late field still gets a column', () => {
    const columns = detectColumns([{ a: 1 }, { a: 2, b: 3 }]);
    expect(columns.map((column) => column.id)).toEqual(['a', 'b']);
  });

  it('honours a preferred order, which is what keeps CSV columns in file order', () => {
    const columns = detectColumns([{ b: 1, a: 2 }], ['a', 'b']);
    expect(columns.map((column) => column.id)).toEqual(['a', 'b']);
  });

  it('right-aligns numeric columns', () => {
    const columns = detectColumns([{ count: 1, name: 'x' }]);
    expect(columns.find((column) => column.id === 'count')?.align).toBe('right');
    expect(columns.find((column) => column.id === 'name')?.align).toBe('left');
  });

  it('gives every column a bounded width', () => {
    const columns = detectColumns([{ 'a-very-long-column-name-indeed-here': 1 }]);
    for (const column of columns) {
      expect(column.width).toBeGreaterThanOrEqual(column.minWidth);
      expect(column.width).toBeLessThanOrEqual(column.maxWidth);
    }
  });

  it('returns nothing for an empty dataset', () => {
    expect(detectColumns([])).toEqual([]);
  });
});

describe('determineTableStrategy', () => {
  it('renders a small table plainly', () => {
    const strategy = determineTableStrategy(50, 5);
    expect(strategy.virtualize).toBe(false);
    expect(strategy.paginate).toBe(false);
  });

  it('virtualises past the cell threshold', () => {
    expect(determineTableStrategy(TABLE_THRESHOLDS.virtualizeCells, 1).virtualize).toBe(true);
  });

  it('paginates a very large dataset', () => {
    const strategy = determineTableStrategy(TABLE_THRESHOLDS.paginateCells, 1);
    expect(strategy.paginate).toBe(true);
    expect(strategy.pageSize).toBeGreaterThan(0);
  });

  it('warns beyond ten million cells', () => {
    expect(determineTableStrategy(TABLE_THRESHOLDS.warnCells, 1).warn).toBe(true);
  });

  // 200 rows × 300 columns is as heavy as 60,000 × 1.
  it('counts cells rather than rows', () => {
    expect(determineTableStrategy(200, 300).virtualize).toBe(true);
    expect(determineTableStrategy(200, 1).virtualize).toBe(false);
  });
});

describe('cellToText', () => {
  it('renders blanks as empty', () => {
    expect(cellToText(null)).toBe('');
    expect(cellToText(undefined)).toBe('');
  });

  it('summarises nested values', () => {
    expect(cellToText({ a: 1 })).toBe('{…}');
    expect(cellToText([1, 2])).toBe('[…]');
  });

  it('stringifies primitives', () => {
    expect(cellToText(42)).toBe('42');
    expect(cellToText(true)).toBe('true');
  });
});

describe('rowsToDelimited', () => {
  it('emits a header row and the values', () => {
    const csv = rowsToDelimited([{ a: 1, b: 2 }], ['a', 'b'], ',');
    expect(csv).toBe('a,b\n1,2');
  });

  it('quotes only what the dialect requires', () => {
    const csv = rowsToDelimited([{ a: 'x,y', b: 2 }], ['a', 'b'], ',');
    expect(csv).toBe('a,b\n"x,y",2');
  });

  it('escapes embedded quotes by doubling them', () => {
    const csv = rowsToDelimited([{ a: 'say "hi"' }], ['a'], ',');
    expect(csv).toBe('a\n"say ""hi"""');
  });

  it('supports tab-separated output', () => {
    expect(rowsToDelimited([{ a: 1, b: 2 }], ['a', 'b'], '\t')).toBe('a\tb\n1\t2');
  });

  it('renders a missing value as empty', () => {
    expect(rowsToDelimited([{ a: 1 }], ['a', 'b'], ',')).toBe('a,b\n1,');
  });
});
