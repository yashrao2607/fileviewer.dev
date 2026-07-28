import { detectColumns, type TableColumn, toRows } from '@/lib/table/tableAdapter';

export type ChartKind = 'bar' | 'line' | 'area' | 'scatter' | 'pie';

export interface ChartSeries {
  /** Column id supplying the values. */
  key: string;
  label: string;
}

export interface ChartConfig {
  kind: ChartKind;
  /** Column supplying the x axis, or the slice label for a pie. */
  xKey: string;
  /** Columns supplying the y values. Pie charts use only the first. */
  series: string[];
  /** Rows plotted before the data is sampled. */
  limit: number;
  stacked: boolean;
}

export interface ChartCandidates {
  /** Columns that can serve as a category or x axis. */
  categorical: TableColumn[];
  /** Columns whose values are numeric enough to plot. */
  numeric: TableColumn[];
  rowCount: number;
}

/** Rows drawn before the chart is sampled down. */
export const DEFAULT_CHART_LIMIT = 500;

/** Above this, a legend stops being a legend and becomes a wall. */
export const MAX_SERIES = 8;

export const CHART_KINDS: { id: ChartKind; label: string; needsCategory: boolean }[] = [
  { id: 'bar', label: 'Bar', needsCategory: true },
  { id: 'line', label: 'Line', needsCategory: true },
  { id: 'area', label: 'Area', needsCategory: true },
  { id: 'scatter', label: 'Scatter', needsCategory: false },
  { id: 'pie', label: 'Pie', needsCategory: true },
];

/**
 * Which columns of a document can be charted.
 *
 * Type inference already ran for the table view; this reuses it rather than
 * re-sniffing, so a column the table calls a number is a column the chart will
 * plot — the two views never disagree about the same file.
 */
export function chartCandidates(data: unknown): ChartCandidates {
  const rows = toRows(data);
  if (rows.length === 0) return { categorical: [], numeric: [], rowCount: 0 };

  const columns = detectColumns(rows);

  return {
    categorical: columns.filter((column) => column.dataType !== 'object'),
    numeric: columns.filter((column) => column.dataType === 'number'),
    rowCount: rows.length,
  };
}

/**
 * A sensible chart for this data, chosen without asking.
 *
 * The first non-numeric column is almost always the label — a name, a date, an
 * id — and the numeric columns are what someone wants to see. Opening straight
 * into a drawn chart is the difference between a feature people use and one
 * they have to configure first.
 */
export function suggestConfig(candidates: ChartCandidates): ChartConfig | null {
  if (candidates.numeric.length === 0) return null;

  const category =
    candidates.categorical.find((column) => column.dataType === 'date') ??
    candidates.categorical.find((column) => column.dataType === 'string') ??
    candidates.categorical[0];

  if (!category) return null;

  // A date axis reads as a trend; anything else reads as a comparison.
  const kind: ChartKind = category.dataType === 'date' ? 'line' : 'bar';

  const series = candidates.numeric
    .filter((column) => column.id !== category.id)
    .slice(0, 3)
    .map((column) => column.id);

  if (series.length === 0) return null;

  return { kind, xKey: category.id, series, limit: DEFAULT_CHART_LIMIT, stacked: false };
}

export interface ChartPoint {
  [key: string]: string | number | null;
}

export interface ChartData {
  points: ChartPoint[];
  /** Rows available before the limit was applied. */
  total: number;
  /** True when `points` is a sample rather than everything. */
  sampled: boolean;
  series: ChartSeries[];
}

/** Coerce a cell to a number, or null when it is not one. */
function toNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value !== 'string') return null;

  const trimmed = value.trim().replace(/,/g, '');
  if (trimmed.length === 0) return null;

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Render a cell as an axis label. */
function toLabel(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'object') return '{…}';
  return String(value);
}

/**
 * Shape rows into chart points.
 *
 * Over the limit the data is sampled at a fixed stride rather than truncated:
 * the first 500 rows of a year of daily readings is five months, which is a
 * different and misleading picture. An even sample keeps the shape.
 */
export function buildChartData(
  data: unknown,
  config: ChartConfig,
  columns: readonly TableColumn[],
): ChartData {
  const rows = toRows(data);
  const labelOf = (id: string) => columns.find((column) => column.id === id)?.header ?? id;

  const series: ChartSeries[] = config.series
    .slice(0, MAX_SERIES)
    .map((key) => ({ key, label: labelOf(key) }));

  if (rows.length === 0) return { points: [], total: 0, sampled: false, series };

  const limit = Math.max(1, config.limit);
  const stride = rows.length > limit ? Math.ceil(rows.length / limit) : 1;

  const points: ChartPoint[] = [];
  for (let index = 0; index < rows.length; index += stride) {
    const row = rows[index];
    if (!row) continue;

    const point: ChartPoint = { [config.xKey]: toLabel(row[config.xKey]) };
    for (const entry of series) point[entry.key] = toNumber(row[entry.key]);
    points.push(point);
  }

  return { points, total: rows.length, sampled: stride > 1, series };
}

/**
 * Aggregate to one slice per category, for a pie chart.
 *
 * A pie of raw rows is meaningless when a category repeats; summing is what the
 * reader means by "share of total".
 */
export function buildPieData(
  data: unknown,
  config: ChartConfig,
): { name: string; value: number }[] {
  const rows = toRows(data);
  const valueKey = config.series[0];
  if (!valueKey) return [];

  const totals = new Map<string, number>();

  for (const row of rows) {
    const name = toLabel(row[config.xKey]);
    const value = toNumber(row[valueKey]);
    if (value === null) continue;
    totals.set(name, (totals.get(name) ?? 0) + value);
  }

  // Largest first, and only as many slices as remain distinguishable.
  return [...totals.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 12);
}

/** Summary statistics for one numeric column. */
export interface ColumnStats {
  key: string;
  label: string;
  count: number;
  min: number;
  max: number;
  mean: number;
  median: number;
  sum: number;
}

/** Descriptive statistics, shown beside the chart. */
export function columnStats(data: unknown, key: string, label: string): ColumnStats | null {
  const values = toRows(data)
    .map((row) => toNumber(row[key]))
    .filter((value): value is number => value !== null);

  if (values.length === 0) return null;

  const sorted = [...values].sort((a, b) => a - b);
  const sum = values.reduce((total, value) => total + value, 0);
  const middle = Math.floor(sorted.length / 2);

  return {
    key,
    label,
    count: values.length,
    min: sorted[0] as number,
    max: sorted[sorted.length - 1] as number,
    mean: sum / values.length,
    median:
      sorted.length % 2 === 0
        ? ((sorted[middle - 1] as number) + (sorted[middle] as number)) / 2
        : (sorted[middle] as number),
    sum,
  };
}
