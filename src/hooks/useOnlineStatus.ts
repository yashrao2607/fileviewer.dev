import { useCallback, useEffect, useRef, useState } from 'react';

/** How often to re-probe while we believe the connection is down. */
const RECHECK_MS = 30_000;

/** A probe that hangs is a probe that failed. */
const PROBE_TIMEOUT_MS = 3000;

export interface OnlineStatus {
  isOnline: boolean;
  /** When the connection dropped, for the banner's wording. */
  offlineSince: Date | null;
}

/**
 * Whether the app can reach the network.
 *
 * `navigator.onLine` only reports whether an interface exists — a machine on a
 * captive-portal wifi reports `true` with no route to anywhere. It is treated
 * as a hint that triggers a real probe rather than as an answer.
 *
 * Nothing about this affects what the app can do: every feature works offline.
 * The banner exists so a failed URL fetch reads as "no network" rather than as
 * "this app is broken".
 */
export function useOnlineStatus(): OnlineStatus {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [offlineSince, setOfflineSince] = useState<Date | null>(null);
  const inFlight = useRef(false);

  const probe = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);

    try {
      // A same-origin static file, so the probe never leaves our own server and
      // reveals nothing about the user to anyone else.
      const response = await fetch('/favicon.svg', {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal,
      });

      const reachable = response.ok;
      setIsOnline(reachable);
      setOfflineSince((previous) => (reachable ? null : (previous ?? new Date())));
    } catch {
      setIsOnline(false);
      setOfflineSince((previous) => previous ?? new Date());
    } finally {
      clearTimeout(timeout);
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => void probe();
    const handleOffline = () => {
      // The negative signal is trustworthy: no interface means no network.
      setIsOnline(false);
      setOfflineSince((previous) => previous ?? new Date());
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Only re-probe while we think we are down, to detect recovery. Polling a
    // healthy connection would be pure noise.
    const interval = setInterval(() => {
      if (!navigator.onLine || !isOnline) void probe();
    }, RECHECK_MS);

    if (!navigator.onLine) handleOffline();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, [isOnline, probe]);

  return { isOnline, offlineSince };
}
