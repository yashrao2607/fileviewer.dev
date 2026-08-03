import { TooltipProvider } from '@radix-ui/react-tooltip';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { useEffect } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/layout/AppShell';
import { initAnalytics } from './lib/analytics/tracking';
import { ThemeProvider } from './providers/ThemeProvider';
import { initStoreCoordination } from './stores/coordination';
import { usePremiumStore } from './stores/premiumStore';

/**
 * Root component.
 *
 * Store coordination is registered here rather than at module scope so tests
 * can mount the app repeatedly without stacking subscriptions.
 */
export function App() {
  const analyticsEnabled = usePremiumStore((state) => state.analyticsEnabled);

  useEffect(() => initStoreCoordination(), []);

  // Re-registered when the preference changes, so turning it off stops
  // collection immediately rather than at the next reload.
  useEffect(() => initAnalytics(analyticsEnabled), [analyticsEnabled]);

  return (
    <ErrorBoundary name="Application">
      <ThemeProvider>
        <TooltipProvider delayDuration={400} skipDelayDuration={300}>
          <AppShell />
          <SpeedInsights />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
