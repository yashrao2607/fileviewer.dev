import { Download } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useResponsive } from '@/hooks/useResponsive';
import {
  buildChartData,
  buildPieData,
  CHART_KINDS,
  type ChartConfig,
  type ChartKind,
  chartCandidates,
  columnStats,
  MAX_SERIES,
  suggestConfig,
} from '@/lib/chart/chartAdapter';
import { downloadText, withExtension } from '@/lib/download';
import { detectColumns, toRows } from '@/lib/table/tableAdapter';
import { cn } from '@/lib/utils';
import { useToastStore } from '@/stores/toastStore';
import type { FileTab } from '@/types/file';
import { Button } from '../ui/Button';

/**
 * Series colours.
 *
 * Read from the theme's syntax palette rather than hard-coded, so a custom
 * theme colours its charts too — and so the set stays distinguishable in both
 * light and dark without a second palette to maintain.
 */
const SERIES_VARS = [
  '--syntax-key',
  '--syntax-string',
  '--syntax-number',
  '--syntax-boolean',
  '--syntax-anchor',
  '--syntax-tag',
  '--info',
  '--warning',
];

function seriesColor(index: number): string {
  return `var(${SERIES_VARS[index % SERIES_VARS.length]})`;
}

/**
 * Charts for tabular data.
 *
 * Opens on a chart rather than on a configuration form: the adapter picks a
 * sensible axis and series, and the controls are there to change that choice,
 * not to make it. A view that starts empty is a view people close.
 */
export function ChartView({ tab }: { tab: FileTab }) {
  const data = tab.parseResult?.data ?? null;
  const { isMobile } = useResponsive();
  const showToast = useToastStore((state) => state.addToast);
  const chartRef = useRef<HTMLDivElement>(null);

  const candidates = useMemo(() => chartCandidates(data), [data]);
  const columns = useMemo(() => detectColumns(toRows(data)), [data]);

  const [config, setConfig] = useState<ChartConfig | null>(null);

  // Re-suggest when the document changes, but leave a user's choices alone.
  useEffect(() => {
    setConfig(suggestConfig(chartCandidates(data)));
  }, [data]);

  const chartData = useMemo(
    () => (config ? buildChartData(data, config, columns) : null),
    [data, config, columns],
  );

  const pieData = useMemo(
    () => (config?.kind === 'pie' ? buildPieData(data, config) : []),
    [data, config],
  );

  const stats = useMemo(() => {
    if (!config) return [];
    return config.series
      .map((key) => columnStats(data, key, columns.find((c) => c.id === key)?.header ?? key))
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [data, config, columns]);

  if (data === null) {
    return (
      <div className="flex h-full items-center justify-center bg-surface p-8 text-center">
        <p className="max-w-sm text-sm text-secondary">
          This document could not be parsed, so there is nothing to chart.
        </p>
      </div>
    );
  }

  if (!config || candidates.numeric.length === 0) {
    return (
      <div className="flex h-full items-center justify-center bg-surface p-8 text-center">
        <p className="max-w-sm text-sm text-secondary">
          Charting needs a list of records with at least one numeric column. This document has{' '}
          {candidates.rowCount === 0 ? 'no rows' : 'no numbers to plot'}.
        </p>
      </div>
    );
  }

  const update = (patch: Partial<ChartConfig>) =>
    setConfig((current) => (current ? { ...current, ...patch } : current));

  const toggleSeries = (key: string) => {
    if (!config) return;
    const next = config.series.includes(key)
      ? config.series.filter((entry) => entry !== key)
      : [...config.series, key].slice(0, MAX_SERIES);
    // A chart with no series is a blank rectangle; keep at least one.
    if (next.length > 0) update({ series: next });
  };

  const exportSvg = () => {
    const svg = chartRef.current?.querySelector('svg');
    if (!svg) {
      showToast({ type: 'error', message: 'The chart could not be exported.' });
      return;
    }

    const clone = svg.cloneNode(true) as SVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    // CSS variables do not survive outside the document; resolve them so the
    // exported file looks like what was on screen.
    const styles = getComputedStyle(document.documentElement);
    let markup = new XMLSerializer().serializeToString(clone);
    for (const variable of SERIES_VARS) {
      markup = markup.replaceAll(`var(${variable})`, styles.getPropertyValue(variable).trim());
    }

    downloadText(withExtension(`${tab.name}-chart`, 'svg'), markup, 'image/svg+xml');
  };

  const axisProps = {
    stroke: 'var(--text-tertiary)',
    tick: { fill: 'var(--text-tertiary)', fontSize: 11 },
  };

  const tooltipProps = {
    contentStyle: {
      background: 'var(--bg-elevated)',
      border: '1px solid var(--border-subtle)',
      borderRadius: 8,
      fontSize: 12,
      color: 'var(--text-primary)',
    },
    labelStyle: { color: 'var(--text-secondary)' },
  };

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex flex-wrap items-center gap-2 border-b border-subtle bg-elevated/30 px-3 py-1.5">
        <div
          className="flex items-center rounded-md border border-subtle bg-surface p-0.5"
          role="radiogroup"
          aria-label="Chart type"
        >
          {CHART_KINDS.map((option) => (
            // biome-ignore lint/a11y/useSemanticElements: an <input type="radio"> cannot carry this styling, and the group is one control
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={config.kind === option.id}
              onClick={() => update({ kind: option.id as ChartKind })}
              className={cn(
                'rounded px-2 py-0.5 text-xs transition-colors',
                config.kind === option.id
                  ? 'bg-accent text-accent-foreground'
                  : 'text-secondary hover:bg-hover hover:text-primary',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        <label className="sr-only" htmlFor="chart-x">
          Category column
        </label>
        <select
          id="chart-x"
          value={config.xKey}
          onChange={(event) => update({ xKey: event.target.value })}
          className="h-7 max-w-40 rounded-md border border-subtle bg-surface px-2 text-xs text-primary outline-none focus-visible:border-accent"
        >
          {candidates.categorical.map((column) => (
            <option key={column.id} value={column.id}>
              {column.header}
            </option>
          ))}
        </select>

        {(config.kind === 'bar' || config.kind === 'area') && (
          <label className="flex items-center gap-1.5 text-xs text-secondary">
            <input
              type="checkbox"
              checked={config.stacked}
              onChange={(event) => update({ stacked: event.target.checked })}
              className="accent-[var(--accent-primary)]"
            />
            Stacked
          </label>
        )}

        <span className="ml-auto text-xs text-tertiary tabular-nums">
          {chartData?.total.toLocaleString()} rows
          {chartData?.sampled && <span className="ml-1 text-warning">(sampled)</span>}
        </span>

        <Button size="sm" variant="ghost" onClick={exportSvg}>
          <Download className="h-3.5 w-3.5" />
          SVG
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-b border-subtle px-3 py-1.5">
        <span className="text-[11px] uppercase tracking-wide text-tertiary">Series</span>
        {candidates.numeric.map((column) => {
          const active = config.series.includes(column.id);
          const index = config.series.indexOf(column.id);

          return (
            <button
              key={column.id}
              type="button"
              onClick={() => toggleSeries(column.id)}
              aria-pressed={active}
              className={cn(
                'flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px]',
                active
                  ? 'border-accent/40 bg-accent-muted text-primary'
                  : 'border-subtle text-tertiary hover:text-secondary',
              )}
            >
              {active && (
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: seriesColor(index) }}
                  aria-hidden="true"
                />
              )}
              {column.header}
            </button>
          );
        })}
      </div>

      <div ref={chartRef} className="min-h-0 flex-1 p-3">
        <ResponsiveContainer width="100%" height="100%">
          {config.kind === 'pie' ? (
            <PieChart>
              <Pie
                data={pieData}
                dataKey="value"
                nameKey="name"
                // A donut reads more accurately than a full pie: the eye
                // compares arc length better than it compares wedge area.
                innerRadius="45%"
                outerRadius="75%"
                paddingAngle={1}
              >
                {pieData.map((entry, index) => (
                  <Cell key={entry.name} fill={seriesColor(index)} />
                ))}
              </Pie>
              <Tooltip {...tooltipProps} />
              {!isMobile && <Legend wrapperStyle={{ fontSize: 11 }} />}
            </PieChart>
          ) : config.kind === 'line' ? (
            <LineChart data={chartData?.points ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
              <XAxis dataKey={config.xKey} {...axisProps} />
              <YAxis {...axisProps} width={48} />
              <Tooltip {...tooltipProps} />
              {!isMobile && <Legend wrapperStyle={{ fontSize: 11 }} />}
              {(chartData?.series ?? []).map((entry, index) => (
                <Line
                  key={entry.key}
                  type="monotone"
                  dataKey={entry.key}
                  name={entry.label}
                  stroke={seriesColor(index)}
                  strokeWidth={2}
                  dot={false}
                />
              ))}
            </LineChart>
          ) : config.kind === 'area' ? (
            <AreaChart data={chartData?.points ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
              <XAxis dataKey={config.xKey} {...axisProps} />
              <YAxis {...axisProps} width={48} />
              <Tooltip {...tooltipProps} />
              {!isMobile && <Legend wrapperStyle={{ fontSize: 11 }} />}
              {(chartData?.series ?? []).map((entry, index) => (
                <Area
                  key={entry.key}
                  type="monotone"
                  dataKey={entry.key}
                  name={entry.label}
                  stroke={seriesColor(index)}
                  fill={seriesColor(index)}
                  fillOpacity={0.2}
                  {...(config.stacked ? { stackId: 'stack' } : {})}
                />
              ))}
            </AreaChart>
          ) : config.kind === 'scatter' ? (
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
              <XAxis dataKey={config.xKey} {...axisProps} />
              <YAxis {...axisProps} width={48} />
              <Tooltip {...tooltipProps} />
              {!isMobile && <Legend wrapperStyle={{ fontSize: 11 }} />}
              {(chartData?.series ?? []).map((entry, index) => (
                <Scatter
                  key={entry.key}
                  data={chartData?.points ?? []}
                  dataKey={entry.key}
                  name={entry.label}
                  fill={seriesColor(index)}
                />
              ))}
            </ScatterChart>
          ) : (
            <BarChart data={chartData?.points ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
              <XAxis dataKey={config.xKey} {...axisProps} />
              <YAxis {...axisProps} width={48} />
              <Tooltip {...tooltipProps} cursor={{ fill: 'var(--bg-hover)' }} />
              {!isMobile && <Legend wrapperStyle={{ fontSize: 11 }} />}
              {(chartData?.series ?? []).map((entry, index) => (
                <Bar
                  key={entry.key}
                  dataKey={entry.key}
                  name={entry.label}
                  fill={seriesColor(index)}
                  {...(config.stacked ? { stackId: 'stack' } : {})}
                />
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>

      {stats.length > 0 && (
        <div className="shrink-0 overflow-x-auto border-t border-subtle">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-tertiary">
                <th className="px-3 py-1 text-left font-normal">Column</th>
                <th className="px-3 py-1 text-right font-normal">Count</th>
                <th className="px-3 py-1 text-right font-normal">Min</th>
                <th className="px-3 py-1 text-right font-normal">Max</th>
                <th className="px-3 py-1 text-right font-normal">Mean</th>
                <th className="px-3 py-1 text-right font-normal">Median</th>
                <th className="px-3 py-1 text-right font-normal">Sum</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((entry) => (
                <tr key={entry.key} className="border-t border-subtle/50 text-secondary">
                  <td className="px-3 py-1 text-primary">{entry.label}</td>
                  <td className="px-3 py-1 text-right tabular-nums">{entry.count}</td>
                  <td className="px-3 py-1 text-right tabular-nums">{format(entry.min)}</td>
                  <td className="px-3 py-1 text-right tabular-nums">{format(entry.max)}</td>
                  <td className="px-3 py-1 text-right tabular-nums">{format(entry.mean)}</td>
                  <td className="px-3 py-1 text-right tabular-nums">{format(entry.median)}</td>
                  <td className="px-3 py-1 text-right tabular-nums">{format(entry.sum)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Trim floating-point noise without hiding genuinely small numbers. */
function format(value: number): string {
  if (Number.isInteger(value)) return value.toLocaleString();
  return value.toLocaleString(undefined, { maximumFractionDigits: 3 });
}
