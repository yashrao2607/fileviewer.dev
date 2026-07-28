import { appEvents } from '@/lib/events/eventBus';
import { perfMonitor } from '@/lib/performance/budgets';
import { analytics } from './localAnalytics';

/**
 * Wire the analytics recorder to the event bus.
 *
 * A subscriber rather than calls scattered through the app: the bus already
 * carries everything worth counting, and this keeps analytics from becoming a
 * dependency of feature code.
 */
export function initAnalytics(enabled: boolean): () => void {
  analytics.setEnabled(enabled);
  if (!enabled) return () => undefined;

  analytics.start();
  analytics.track('app_loaded');

  const unsubscribe = appEvents.subscribe((event) => {
    switch (event.type) {
      case 'file:loaded':
        // The format and a size bucket, never the name or the contents.
        analytics.track('file_opened', {
          format: event.format,
          sizeBucket: sizeBucket(event.size),
        });
        break;
      case 'view:switched':
        analytics.track('view_switched', { view: event.view });
        break;
      case 'theme:changed':
        analytics.track('theme_changed', { theme: event.theme });
        break;
      case 'palette:action':
        analytics.track('command_used', { action: event.actionId });
        break;
      case 'file:error':
        analytics.track('error_occurred', { reason: event.reason.slice(0, 80) });
        break;
      case 'error:boundary':
        analytics.track('error_occurred', { component: event.component });
        break;
      default:
        break;
    }
  });

  perfMonitor.onViolation((violation) => {
    analytics.track('performance_violation', {
      metric: violation.name,
      duration: Math.round(violation.duration),
      budget: violation.budget,
    });
  });

  return () => {
    unsubscribe();
    perfMonitor.onViolation(null);
    analytics.stop();
    void analytics.flush();
  };
}

/** Coarse size buckets — a byte count is closer to identifying than a range. */
function sizeBucket(bytes: number): string {
  const megabytes = bytes / (1024 * 1024);
  if (megabytes < 0.1) return '<100KB';
  if (megabytes < 1) return '<1MB';
  if (megabytes < 10) return '<10MB';
  if (megabytes < 50) return '<50MB';
  return '50MB+';
}
