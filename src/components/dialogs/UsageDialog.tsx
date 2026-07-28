import { Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { analytics, EMPTY_STATS, type UsageStats } from '@/lib/analytics/localAnalytics';
import { FORMATS } from '@/lib/constants';
import { TIER_LABELS } from '@/lib/premium/tiers';
import { usePremiumStore } from '@/stores/premiumStore';
import { useUiStore } from '@/stores/uiStore';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

/**
 * The user's own usage statistics.
 *
 * Framed as theirs, because it is: nothing here has ever been sent anywhere,
 * and the clear button genuinely empties the store rather than opting out of a
 * pipeline that keeps running.
 */
export function UsageDialog() {
  const openDialog = useUiStore((state) => state.openDialog);
  const setDialog = useUiStore((state) => state.setDialog);

  const tier = usePremiumStore((state) => state.tier);
  const analyticsEnabled = usePremiumStore((state) => state.analyticsEnabled);
  const setAnalyticsEnabled = usePremiumStore((state) => state.setAnalyticsEnabled);

  const [stats, setStats] = useState<UsageStats>(EMPTY_STATS);
  const [loading, setLoading] = useState(false);

  const open = openDialog === 'usage';

  const refresh = useCallback(async () => {
    setLoading(true);
    setStats(await analytics.stats());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (open) void refresh();
  }, [open, refresh]);

  const formats = Object.entries(stats.filesByFormat).sort(([, a], [, b]) => b - a);
  const views = Object.entries(stats.viewsUsed).sort(([, a], [, b]) => b - a);

  return (
    <Modal
      open={open}
      onOpenChange={(next) => setDialog(next ? 'usage' : null)}
      title="Your usage"
      description="Counted on this device only. Nothing has left your browser."
      size="lg"
    >
      <div className="space-y-4">
        <label className="flex items-start gap-2 rounded-md border border-subtle bg-elevated/40 p-3 text-xs">
          <input
            type="checkbox"
            checked={analyticsEnabled}
            onChange={(event) => setAnalyticsEnabled(event.target.checked)}
            className="mt-0.5 accent-[var(--accent-primary)]"
          />
          <span>
            <span className="block text-primary">Count how I use fileview.dev</span>
            <span className="block text-tertiary">
              Formats, views and timings — never filenames or file contents, and never sent
              anywhere. Off by default.
            </span>
          </span>
        </label>

        {loading ? (
          <div className="flex justify-center py-8">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-subtle border-t-accent" />
          </div>
        ) : stats.totalEvents === 0 ? (
          <p className="py-6 text-center text-sm text-tertiary">
            {analyticsEnabled
              ? 'Nothing recorded yet.'
              : 'Counting is off, so there is nothing to show.'}
          </p>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Files opened" value={stats.filesOpened} />
              <Stat label="Searches" value={stats.searches} />
              <Stat label="Conversions" value={stats.conversions} />
              <Stat label="Queries" value={stats.queries} />
              <Stat label="Validations" value={stats.validations} />
              <Stat label="Active days" value={stats.activeDays} />
              <Stat label="Errors" value={stats.errors} />
              <Stat label="Slow moments" value={stats.performanceViolations} />
            </dl>

            {formats.length > 0 && (
              <Breakdown
                title="Formats"
                entries={formats.map(([key, count]) => [
                  FORMATS[key as keyof typeof FORMATS]?.label ?? key,
                  count,
                ])}
              />
            )}

            {views.length > 0 && <Breakdown title="Views" entries={views} />}
          </>
        )}

        <div className="flex items-center gap-2 border-t border-subtle pt-3">
          <span className="text-xs text-tertiary">Plan: {TIER_LABELS[tier]}</span>
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto"
            disabled={stats.totalEvents === 0}
            onClick={async () => {
              await analytics.clear();
              await refresh();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear everything
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-subtle bg-elevated/40 p-2">
      <dt className="text-[11px] text-tertiary">{label}</dt>
      <dd className="text-lg text-primary tabular-nums">{value.toLocaleString()}</dd>
    </div>
  );
}

function Breakdown({ title, entries }: { title: string; entries: [string, number][] }) {
  const total = entries.reduce((sum, [, count]) => sum + count, 0) || 1;

  return (
    <section>
      <h3 className="mb-1.5 text-[11px] uppercase tracking-wide text-tertiary">{title}</h3>
      <ul className="space-y-1">
        {entries.map(([label, count]) => (
          <li key={label} className="flex items-center gap-2 text-xs">
            <span className="w-20 shrink-0 truncate text-secondary">{label}</span>
            <span
              className="h-1.5 rounded-full bg-accent"
              style={{ width: `${Math.max(4, (count / total) * 100)}%` }}
              aria-hidden="true"
            />
            <span className="ml-auto text-tertiary tabular-nums">{count}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
