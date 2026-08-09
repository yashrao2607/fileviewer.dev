import { TooltipProvider } from '@radix-ui/react-tooltip';
import { useEffect } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/layout/AppShell';
import { initAnalytics } from './lib/analytics/tracking';
import { restoreSession } from './lib/storage/session';
import { resumeSync } from './lib/sync/syncService';
import { ThemeProvider } from './providers/ThemeProvider';
import { initStoreCoordination } from './stores/coordination';
import { useFileStore } from './stores/fileStore';
import { usePremiumStore } from './stores/premiumStore';
import { toast } from './stores/toastStore';

/**
 * Root component.
 *
 * Store coordination is registered here rather than at module scope so tests
 * can mount the app repeatedly without stacking subscriptions.
 */
export function App() {
  const analyticsEnabled = usePremiumStore((state) => state.analyticsEnabled);

  useEffect(() => initStoreCoordination(), []);

  /**
   * Put back the documents that were open.
   *
   * Runs once, before coordination's debounced saver could overwrite the stored
   * session with the empty state this store starts in — which is why it reads
   * and restores in the same effect rather than waiting on anything.
   */
  useEffect(() => {
    void restoreSession().then((session) => {
      if (!session) return;

      useFileStore.getState().restoreTabs(session.tabs, session.activeTabId);

      if (session.omitted.length > 0) {
        toast.info(
          `Reopened your files. ${session.omitted.length} was too large to keep: ${session.omitted.join(', ')}.`,
        );
      }
    });
  }, []);

  // Resume syncing if the user turned it on before. Makes no request when they
  // did not, which is the default and what the privacy guarantee rests on.
  useEffect(() => {
    void resumeSync().then((reload) => {
      if (reload) window.location.reload();
    });
  }, []);

  // Re-registered when the preference changes, so turning it off stops
  // collection immediately rather than at the next reload.
  useEffect(() => initAnalytics(analyticsEnabled), [analyticsEnabled]);

  return (
    <ErrorBoundary name="Application">
      <ThemeProvider>
        <TooltipProvider delayDuration={400} skipDelayDuration={300}>
          <AppShell />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
