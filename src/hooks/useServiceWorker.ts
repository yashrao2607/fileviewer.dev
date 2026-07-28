import { useCallback, useEffect, useRef, useState } from 'react';
import { IS_PRODUCTION } from '@/lib/constants';

/** How often to ask the browser whether a new worker has been published. */
const UPDATE_CHECK_MS = 30 * 60 * 1000;

export interface ServiceWorkerState {
  /** A newer version has installed and is waiting to take over. */
  updateAvailable: boolean;
  /** The app is being served by a worker, so it will work offline. */
  offlineReady: boolean;
  applyUpdate: () => void;
}

/**
 * Register the service worker and surface updates.
 *
 * Registration is production-only on purpose: a worker caching the dev server's
 * module graph produces stale-module bugs that look like anything but a caching
 * problem, and costs an afternoon every time.
 */
export function useServiceWorker(): ServiceWorkerState {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    if (!IS_PRODUCTION || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    let interval: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;

    const watchInstalling = (registration: ServiceWorkerRegistration) => {
      const installing = registration.installing;
      if (!installing) return;

      installing.addEventListener('statechange', () => {
        if (installing.state !== 'installed' || cancelled) return;

        // With no controller this is the first install — the app is now
        // offline-capable. With one, an update is waiting.
        if (navigator.serviceWorker.controller) setUpdateAvailable(true);
        else setOfflineReady(true);
      });
    };

    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((registration) => {
        if (cancelled) return;
        registrationRef.current = registration;

        if (registration.waiting && navigator.serviceWorker.controller) setUpdateAvailable(true);
        if (registration.active && !registration.waiting) setOfflineReady(true);

        watchInstalling(registration);
        registration.addEventListener('updatefound', () => watchInstalling(registration));

        interval = setInterval(() => void registration.update(), UPDATE_CHECK_MS);
      })
      .catch((error) => {
        // A blocked registration (private mode, unsupported host) costs offline
        // support and nothing else; the app must keep working.
        console.warn('[sw] registration failed; offline support is unavailable.', error);
      });

    return () => {
      cancelled = true;
      if (interval) clearInterval(interval);
    };
  }, []);

  const applyUpdate = useCallback(() => {
    const waiting = registrationRef.current?.waiting;
    if (!waiting) {
      window.location.reload();
      return;
    }

    // Reload once the new worker has taken over, not before: reloading first
    // would just re-serve the old version from cache.
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
      once: true,
    });
    waiting.postMessage({ type: 'SKIP_WAITING' });
  }, []);

  return { updateAvailable, offlineReady, applyUpdate };
}
