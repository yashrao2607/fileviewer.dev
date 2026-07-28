import { useEffect, useRef } from 'react';
import type { FileLoaderApi } from './useFileLoader';

/**
 * Deep links.
 *
 * Supported forms:
 *   /?url=https://raw.githubusercontent.com/...   — fetch and open
 *   /#/file/https://raw.githubusercontent.com/... — same, via the hash
 *   /?sample=sample-json                          — open a bundled sample
 *
 * Runs once per URL. The query is cleared afterwards so a refresh does not
 * re-fetch and the address bar stays clean.
 */
export function useUrlFileParam(loader: FileLoaderApi): void {
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash;

    const sampleId = params.get('sample');
    if (sampleId) {
      loader.loadSample(sampleId);
      clearLocation();
      return;
    }

    const hashMatch = /^#\/file\/(.+)$/.exec(hash);
    const target = params.get('url') ?? (hashMatch?.[1] ? decodeURIComponent(hashMatch[1]) : null);

    if (target) {
      void loader.loadFromUrl(target).finally(clearLocation);
    }
  }, [loader]);
}

/** Drop the deep-link parameters without adding a history entry. */
function clearLocation(): void {
  window.history.replaceState(null, '', window.location.pathname);
}
