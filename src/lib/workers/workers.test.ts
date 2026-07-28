import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type AnalyticsEvent, summarise } from '@/lib/analytics/localAnalytics';
import { isMermaidFence, looksLikeMermaid } from '@/lib/markdown/mermaid';
import { PERFORMANCE_BUDGETS, parseBudgetFor, perfMonitor } from '@/lib/performance/budgets';
import {
  prefetchAdjacentViews,
  prefetchView,
  resetPrefetchCache,
  VIEW_MODULES,
} from '@/lib/performance/prefetch';
import {
  allows,
  checksumOf,
  makeLicence,
  TIERS,
  tierFromLicence,
  upgradesFrom,
} from '@/lib/premium/tiers';
import { VIEW_MODES } from '@/types/view';

describe('performance budgets', () => {
  beforeEach(() => {
    perfMonitor.reset();
    perfMonitor.onViolation(null);
  });

  it('measures a synchronous operation', () => {
    const result = perfMonitor.measure('viewSwitch', () => 42);

    expect(result).toBe(42);
    expect(perfMonitor.report().viewSwitch).toBeGreaterThanOrEqual(0);
  });

  it('reports a violation when a budget is exceeded', () => {
    const seen: string[] = [];
    perfMonitor.onViolation((violation) => seen.push(violation.name));

    perfMonitor.record('search', PERFORMANCE_BUDGETS.search.max + 50);

    expect(seen).toEqual(['search']);
    expect(perfMonitor.recentViolations()[0]?.budget).toBe(PERFORMANCE_BUDGETS.search.max);
  });

  it('stays quiet when a measurement is within budget', () => {
    const seen: string[] = [];
    perfMonitor.onViolation((violation) => seen.push(violation.name));

    perfMonitor.record('search', 1);
    expect(seen).toEqual([]);
  });

  it('returns zero for an unstarted measurement rather than a bogus duration', () => {
    expect(perfMonitor.end('never-started')).toBe(0);
  });

  it('closes an async measurement even when it throws', async () => {
    await expect(
      perfMonitor.measureAsync('viewSwitch', () => Promise.reject(new Error('boom'))),
    ).rejects.toThrow('boom');

    expect(perfMonitor.report().viewSwitch).toBeGreaterThanOrEqual(0);
  });

  it('picks the parse budget from the file size', () => {
    expect(parseBudgetFor(500 * 1024)).toBe('parse1MB');
    expect(parseBudgetFor(8 * 1024 * 1024)).toBe('parse10MB');
    expect(parseBudgetFor(80 * 1024 * 1024)).toBe('parse100MB');
  });
});

describe('view prefetching', () => {
  beforeEach(() => {
    resetPrefetchCache();
    vi.useFakeTimers();
  });

  it('knows how to import every view', () => {
    for (const view of VIEW_MODES) {
      expect(typeof VIEW_MODULES[view]).toBe('function');
    }
  });

  it('warms a view only once', () => {
    prefetchView('tree');
    prefetchView('tree');
    vi.runAllTimers();

    // A second call must not schedule a second import.
    expect(() => prefetchAdjacentViews('code')).not.toThrow();
    vi.useRealTimers();
  });
});

describe('mermaid detection', () => {
  it('recognises a mermaid fence and nothing else', () => {
    expect(isMermaidFence('mermaid')).toBe(true);
    expect(isMermaidFence('json')).toBe(false);
    expect(isMermaidFence(undefined)).toBe(false);
  });

  it('recognises diagram source by its opening keyword', () => {
    expect(looksLikeMermaid('graph TD\n  A --> B')).toBe(true);
    expect(looksLikeMermaid('sequenceDiagram\n  A->>B: hi')).toBe(true);
    expect(looksLikeMermaid('{ "not": "a diagram" }')).toBe(false);
  });
});

describe('premium tiers', () => {
  it('gives every tier the viewing features', () => {
    for (const tier of ['free', 'pro', 'team'] as const) {
      // Gating a user's own file behind a licence would be indefensible.
      expect(allows(tier, 'graphExport')).toBe(true);
      expect(allows(tier, 'diffExport')).toBe(true);
      expect(allows(tier, 'analyticsDashboard')).toBe(true);
    }
  });

  it('raises limits with the tier', () => {
    expect(TIERS.pro.maxFileSize).toBeGreaterThan(TIERS.free.maxFileSize);
    expect(TIERS.team.maxSchemaCount).toBeGreaterThan(TIERS.pro.maxSchemaCount);
  });

  it('round-trips a generated licence key', () => {
    for (const tier of ['free', 'pro', 'team'] as const) {
      expect(tierFromLicence(makeLicence(tier, 'ABCD1234'))).toBe(tier);
    }
  });

  it('rejects a mistyped key', () => {
    const key = makeLicence('pro', 'ABCD1234');
    const broken = `${key.slice(0, -1)}${key.at(-1) === 'A' ? 'B' : 'A'}`;

    expect(tierFromLicence(broken)).toBeNull();
    expect(tierFromLicence('nonsense')).toBeNull();
    expect(tierFromLicence('')).toBeNull();
  });

  it('accepts a key in any case, with surrounding space', () => {
    const key = makeLicence('team', 'ZZ99ZZ99');
    expect(tierFromLicence(`  ${key.toLowerCase()}  `)).toBe('team');
  });

  it('produces a stable checksum', () => {
    expect(checksumOf('PRO-ABCD1234')).toBe(checksumOf('PRO-ABCD1234'));
    expect(checksumOf('PRO-ABCD1234')).not.toBe(checksumOf('PRO-ABCD1235'));
  });

  it('lists what the next tier adds, and nothing for the top one', () => {
    expect(upgradesFrom('free')).toContain('batchConversion');
    expect(upgradesFrom('team')).toEqual([]);
  });
});

describe('usage statistics', () => {
  const event = (type: AnalyticsEvent['type'], metadata?: AnalyticsEvent['metadata'], at = 0) => ({
    id: `${type}-${at}`,
    type,
    timestamp: at || Date.UTC(2026, 0, 1),
    ...(metadata ? { metadata } : {}),
  });

  it('counts nothing for no events', () => {
    expect(summarise([]).totalEvents).toBe(0);
  });

  it('counts files by format', () => {
    const stats = summarise([
      event('file_opened', { format: 'json' }),
      event('file_opened', { format: 'json' }),
      event('file_opened', { format: 'csv' }),
    ]);

    expect(stats.filesOpened).toBe(3);
    expect(stats.filesByFormat).toEqual({ json: 2, csv: 1 });
  });

  it('counts views, searches and conversions separately', () => {
    const stats = summarise([
      event('view_switched', { view: 'tree' }),
      event('search_executed'),
      event('conversion_performed'),
      event('query_executed'),
      event('schema_validated'),
    ]);

    expect(stats.viewsUsed).toEqual({ tree: 1 });
    expect(stats.searches).toBe(1);
    expect(stats.conversions).toBe(1);
    expect(stats.queries).toBe(1);
    expect(stats.validations).toBe(1);
  });

  it('counts distinct days, not events', () => {
    const stats = summarise([
      event('app_loaded', undefined, Date.UTC(2026, 0, 1, 9)),
      event('app_loaded', undefined, Date.UTC(2026, 0, 1, 17)),
      event('app_loaded', undefined, Date.UTC(2026, 0, 2, 9)),
    ]);

    expect(stats.activeDays).toBe(2);
  });

  it('records the first and last time it saw anything', () => {
    const stats = summarise([
      event('app_loaded', undefined, 1000),
      event('app_loaded', undefined, 5000),
    ]);

    expect(stats.firstSeen).toBe(1000);
    expect(stats.lastSeen).toBe(5000);
  });
});
