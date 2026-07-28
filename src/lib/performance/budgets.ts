export type BudgetSeverity = 'error' | 'warning';

export interface PerformanceBudget {
  /** Ceiling in milliseconds. */
  max: number;
  severity: BudgetSeverity;
  /** What the user would notice if this is exceeded. */
  impact: string;
}

/**
 * Interaction and processing budgets.
 *
 * These are the numbers below which the app feels immediate rather than merely
 * fast: ~100ms for a direct response, ~150ms for a view change, and a second or
 * two for work the user explicitly asked for and expects to take a moment.
 */
export const PERFORMANCE_BUDGETS = {
  initialLoad: { max: 1500, severity: 'error', impact: 'The app feels slow to start.' },

  parse1MB: { max: 100, severity: 'error', impact: 'Typing stutters on large files.' },
  parse10MB: { max: 500, severity: 'warning', impact: 'Opening a large file feels stalled.' },
  parse100MB: { max: 5000, severity: 'warning', impact: 'A very large file appears to hang.' },

  treeRender: { max: 500, severity: 'error', impact: 'Switching to the tree stutters.' },
  tableRender: { max: 1000, severity: 'warning', impact: 'The table takes a beat to appear.' },
  graphLayout: { max: 2000, severity: 'warning', impact: 'The graph takes a beat to settle.' },

  viewSwitch: { max: 150, severity: 'error', impact: 'View tabs feel unresponsive.' },
  search: { max: 100, severity: 'error', impact: 'Search lags behind typing.' },
  commandPalette: { max: 50, severity: 'error', impact: 'The palette feels sluggish to open.' },
  themeSwitch: { max: 100, severity: 'warning', impact: 'The theme change is visibly staged.' },
  conversion: { max: 3000, severity: 'warning', impact: 'A conversion appears to hang.' },
  diff: { max: 500, severity: 'warning', impact: 'The diff takes a beat to appear.' },
} as const satisfies Record<string, PerformanceBudget>;

export type BudgetName = keyof typeof PERFORMANCE_BUDGETS;

export interface BudgetViolation {
  name: BudgetName;
  duration: number;
  budget: number;
  severity: BudgetSeverity;
  at: number;
}

type ViolationHandler = (violation: BudgetViolation) => void;

/**
 * Measures named operations and reports the ones that blew their budget.
 *
 * Deliberately not a wrapper over the User Timing API's `measure`: the marks
 * accumulate in the performance buffer and the budget check has to happen at
 * `end()` anyway, so the extra entries would be cost without benefit.
 */
class PerformanceMonitor {
  private readonly marks = new Map<string, number>();
  private readonly measures = new Map<string, number>();
  private readonly violations: BudgetViolation[] = [];
  private handler: ViolationHandler | null = null;

  /** Registered by the analytics layer, which records violations locally. */
  onViolation(handler: ViolationHandler | null): void {
    this.handler = handler;
  }

  start(name: string): void {
    this.marks.set(name, performance.now());
  }

  /** Close a measurement and return its duration, or 0 if never started. */
  end(name: string): number {
    const started = this.marks.get(name);
    if (started === undefined) return 0;

    this.marks.delete(name);
    const duration = performance.now() - started;
    this.record(name, duration);
    return duration;
  }

  /** Time a synchronous operation. */
  measure<T>(name: string, run: () => T): T {
    this.start(name);
    try {
      return run();
    } finally {
      this.end(name);
    }
  }

  /** Time an asynchronous operation. */
  async measureAsync<T>(name: string, run: () => Promise<T>): Promise<T> {
    this.start(name);
    try {
      return await run();
    } finally {
      this.end(name);
    }
  }

  /** Record a duration measured elsewhere, e.g. inside a worker. */
  record(name: string, duration: number): void {
    this.measures.set(name, duration);

    const budget = PERFORMANCE_BUDGETS[name as BudgetName] as PerformanceBudget | undefined;
    if (!budget || duration <= budget.max) return;

    const violation: BudgetViolation = {
      name: name as BudgetName,
      duration,
      budget: budget.max,
      severity: budget.severity,
      at: Date.now(),
    };

    // Bounded: a pathological file could otherwise violate on every keystroke
    // and grow this array without limit.
    this.violations.push(violation);
    if (this.violations.length > 100) this.violations.shift();

    const message = `[perf] ${name} took ${duration.toFixed(0)}ms (budget ${budget.max}ms). ${budget.impact}`;
    if (budget.severity === 'error') console.error(message);
    else console.warn(message);

    this.handler?.(violation);
  }

  report(): Record<string, number> {
    return Object.fromEntries(this.measures);
  }

  recentViolations(): BudgetViolation[] {
    return [...this.violations];
  }

  reset(): void {
    this.marks.clear();
    this.measures.clear();
    this.violations.length = 0;
  }
}

export const perfMonitor = new PerformanceMonitor();

/** The budget that applies to parsing a file of `bytes`. */
export function parseBudgetFor(bytes: number): BudgetName {
  const megabytes = bytes / (1024 * 1024);
  if (megabytes > 50) return 'parse100MB';
  if (megabytes > 5) return 'parse10MB';
  return 'parse1MB';
}
