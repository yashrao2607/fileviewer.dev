import { APP_ENV, APP_VERSION } from '@/lib/constants';

/**
 * Error monitoring.
 *
 * Sentry is loaded lazily and only when a DSN is configured, so a build without
 * one never downloads the SDK. Every reporting call is a no-op until (and
 * unless) initialisation succeeds — monitoring must never be able to break the
 * app it observes.
 */

type SentryModule = typeof import('@sentry/react');

let sentry: SentryModule | null = null;
let initPromise: Promise<void> | null = null;

export interface ErrorContext {
  component?: string;
  componentStack?: string;
  [key: string]: unknown;
}

/** Keys that may carry user file content and must never leave the device. */
const SENSITIVE_KEYS = ['fileContent', 'content', 'originalContent', 'data', 'clipboard'];

export function isMonitoringEnabled(): boolean {
  return Boolean(import.meta.env.VITE_SENTRY_DSN);
}

/**
 * Initialise monitoring. Safe to call more than once; the work happens once.
 * Resolves even on failure so callers never need a try/catch.
 */
export function initMonitoring(): Promise<void> {
  if (initPromise) return initPromise;

  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) {
    initPromise = Promise.resolve();
    return initPromise;
  }

  initPromise = import('@sentry/react')
    .then((module) => {
      module.init({
        dsn,
        environment: APP_ENV,
        release: `fileview@${APP_VERSION}`,
        integrations: [module.browserTracingIntegration()],
        tracesSampleRate: APP_ENV === 'production' ? 0.1 : 1,
        // Never attach IP addresses, cookies or request bodies.
        sendDefaultPii: false,
        beforeSend(event) {
          return scrub(event) as typeof event;
        },
        beforeBreadcrumb(breadcrumb) {
          // Console breadcrumbs can capture logged file content.
          if (breadcrumb.category === 'console') return null;
          return breadcrumb;
        },
      });
      sentry = module;
    })
    .catch((error) => {
      console.warn('[monitoring] Sentry failed to load; continuing without it.', error);
    });

  return initPromise;
}

/** Recursively strip anything that could contain user file content. */
function scrub<T>(value: T, depth = 0): T {
  if (depth > 6 || value === null || typeof value !== 'object') return value;

  if (Array.isArray(value)) {
    return value.map((entry) => scrub(entry, depth + 1)) as unknown as T;
  }

  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.includes(key)) continue;
    result[key] = scrub(entry, depth + 1);
  }
  return result as T;
}

export function reportError(error: unknown, context: ErrorContext = {}): void {
  if (import.meta.env.DEV) console.error('[monitoring]', error, context);
  if (!sentry) return;

  sentry.captureException(error, {
    tags: context.component ? { component: context.component } : undefined,
    extra: scrub(context),
  });
}

export function reportMessage(message: string, context: ErrorContext = {}): void {
  if (!sentry) return;
  sentry.captureMessage(message, { level: 'warning', extra: scrub(context) });
}

/**
 * Catch failures that never reach a React boundary: async rejections, worker
 * errors and anything thrown outside the render tree.
 */
export function installGlobalErrorHandlers(): () => void {
  const onError = (event: ErrorEvent) => {
    reportError(event.error ?? new Error(event.message), { source: 'window.onerror' });
  };

  const onRejection = (event: PromiseRejectionEvent) => {
    reportError(event.reason, { source: 'unhandledrejection' });
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);

  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}
