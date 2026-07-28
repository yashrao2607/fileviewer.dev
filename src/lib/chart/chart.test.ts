import { describe, expect, it } from 'vitest';
import { detectColumns, toRows } from '@/lib/table/tableAdapter';
import {
  buildChartData,
  buildPieData,
  type ChartConfig,
  chartCandidates,
  columnStats,
  DEFAULT_CHART_LIMIT,
  MAX_SERIES,
  suggestConfig,
} from './chartAdapter';

const SALES = [
  { region: 'North', revenue: 120, units: 12 },
  { region: 'South', revenue: 340, units: 30 },
  { region: 'East', revenue: 80, units: 9 },
  { region: 'North', revenue: 60, units: 6 },
];

const TIMESERIES = [
  { date: '2026-01-01', value: 10 },
  { date: '2026-01-02', value: 14 },
  { date: '2026-01-03', value: 9 },
];

const columnsFor = (data: unknown) => detectColumns(toRows(data));

const config = (patch: Partial<ChartConfig>): ChartConfig => ({
  kind: 'bar',
  xKey: 'region',
  series: ['revenue'],
  limit: DEFAULT_CHART_LIMIT,
  stacked: false,
  ...patch,
});

describe('chartCandidates', () => {
  it('separates categorical columns from numeric ones', () => {
    const candidates = chartCandidates(SALES);

    expect(candidates.numeric.map((column) => column.id).sort()).toEqual(['revenue', 'units']);
    expect(candidates.categorical.some((column) => column.id === 'region')).toBe(true);
    expect(candidates.rowCount).toBe(4);
  });

  it('reports nothing for a document with no rows', () => {
    expect(chartCandidates({ a: 1 })).toEqual({ categorical: [], numeric: [], rowCount: 0 });
  });
});

describe('suggestConfig', () => {
  it('picks a bar chart keyed on the label column', () => {
    const suggestion = suggestConfig(chartCandidates(SALES));

    expect(suggestion?.kind).toBe('bar');
    expect(suggestion?.xKey).toBe('region');
    expect(suggestion?.series).toContain('revenue');
  });

  it('picks a line chart when the category is a date', () => {
    expect(suggestConfig(chartCandidates(TIMESERIES))?.kind).toBe('line');
  });

  it('never plots the category against itself', () => {
    const suggestion = suggestConfig(chartCandidates(SALES));
    expect(suggestion?.series).not.toContain(suggestion?.xKey);
  });

  it('returns nothing when there is no number to plot', () => {
    expect(suggestConfig(chartCandidates([{ a: 'x' }, { a: 'y' }]))).toBeNull();
  });
});

describe('buildChartData', () => {
  it('shapes one point per row with numeric values', () => {
    const data = buildChartData(SALES, config({}), columnsFor(SALES));

    expect(data.points).toHaveLength(4);
    expect(data.points[0]).toEqual({ region: 'North', revenue: 120 });
    expect(data.sampled).toBe(false);
  });

  it('coerces numeric strings, which is what CSV always gives', () => {
    const rows = [{ region: 'North', revenue: '1,250.5' }];
    const data = buildChartData(rows, config({}), columnsFor(rows));

    expect(data.points[0]?.revenue).toBe(1250.5);
  });

  it('reports a non-numeric cell as null rather than zero', () => {
    const rows = [{ region: 'North', revenue: 'n/a' }];
    const data = buildChartData(rows, config({}), columnsFor(rows));

    // Zero would draw a bar at the baseline and read as a real measurement.
    expect(data.points[0]?.revenue).toBeNull();
  });

  it('samples evenly rather than truncating, so the shape survives', () => {
    const rows = Array.from({ length: 2000 }, (_, index) => ({
      region: `r${index}`,
      revenue: index,
    }));

    const data = buildChartData(rows, config({ limit: 100 }), columnsFor(rows));

    expect(data.sampled).toBe(true);
    expect(data.total).toBe(2000);
    expect(data.points.length).toBeLessThanOrEqual(100);
    // The last point must come from near the end of the data, not row 100.
    expect(Number(data.points.at(-1)?.revenue)).toBeGreaterThan(1900);
  });

  it('caps the number of series it will draw', () => {
    const wide = [
      Object.fromEntries([
        ['label', 'a'],
        ...Array.from({ length: 20 }, (_, index) => [`n${index}`, index]),
      ]),
    ];

    const data = buildChartData(
      wide,
      config({ xKey: 'label', series: Array.from({ length: 20 }, (_, i) => `n${i}`) }),
      columnsFor(wide),
    );

    expect(data.series).toHaveLength(MAX_SERIES);
  });

  it('labels series with the column header', () => {
    const data = buildChartData(SALES, config({}), columnsFor(SALES));
    expect(data.series[0]?.label).toBe('revenue');
  });
});

describe('buildPieData', () => {
  it('sums repeated categories into one slice', () => {
    const slices = buildPieData(SALES, config({ kind: 'pie' }));

    expect(slices).toContainEqual({ name: 'North', value: 180 });
    expect(slices).toHaveLength(3);
  });

  it('orders slices largest first', () => {
    const slices = buildPieData(SALES, config({ kind: 'pie' }));
    expect(slices[0]?.name).toBe('South');
  });

  it('returns nothing without a value column', () => {
    expect(buildPieData(SALES, config({ kind: 'pie', series: [] }))).toEqual([]);
  });
});

describe('columnStats', () => {
  it('computes the summary statistics', () => {
    const stats = columnStats(SALES, 'revenue', 'revenue');

    expect(stats?.count).toBe(4);
    expect(stats?.min).toBe(60);
    expect(stats?.max).toBe(340);
    expect(stats?.sum).toBe(600);
    expect(stats?.mean).toBe(150);
    expect(stats?.median).toBe(100);
  });

  it('takes the middle value for an odd count', () => {
    expect(columnStats(TIMESERIES, 'value', 'value')?.median).toBe(10);
  });

  it('ignores rows whose value is not a number', () => {
    const rows = [{ n: 1 }, { n: 'x' }, { n: 3 }];
    const stats = columnStats(rows, 'n', 'n');

    expect(stats?.count).toBe(2);
    expect(stats?.mean).toBe(2);
  });

  it('returns nothing for a column with no numbers', () => {
    expect(columnStats(SALES, 'region', 'region')).toBeNull();
  });
});
