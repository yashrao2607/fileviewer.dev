import { useEffect, useRef } from 'react';
import { getSampleForFormat } from '@/lib/samples';
import { getConversionStore } from '@/stores/conversionStore';
import { useFileStore } from '@/stores/fileStore';
import { useUiStore } from '@/stores/uiStore';
import { isViewAvailable, useViewStore } from '@/stores/viewStore';
import { FILE_FORMATS, type FileFormat } from '@/types/file';
import { VIEW_MODES, type ViewMode } from '@/types/view';
import type { FileLoaderApi } from './useFileLoader';

export interface LandingIntent {
  format: FileFormat | null;
  view: ViewMode | null;
  convertTo: FileFormat | null;
}

/** Read the intent a landing page encoded in the URL. */
export function readLandingIntent(search: string): LandingIntent {
  const params = new URLSearchParams(search);

  const format = params.get('format');
  const view = params.get('view');
  const convert = params.get('convert');

  return {
    format: FILE_FORMATS.includes(format as FileFormat) ? (format as FileFormat) : null,
    view: VIEW_MODES.includes(view as ViewMode) ? (view as ViewMode) : null,
    convertTo: FILE_FORMATS.includes(convert as FileFormat) ? (convert as FileFormat) : null,
  };
}

/**
 * Carry a landing page's intent into the app.
 *
 * Someone who clicks "Convert JSON to YAML" has told us three things: the
 * format they have, that they want the converter, and the target. Dropping
 * them on an empty workspace and making them find all three again is the
 * difference between a landing page that converts and one that bounces.
 *
 * A sample is opened so the destination is not an empty screen — the visitor
 * can see what the feature does before they have a file of their own to hand.
 * It is a sample, clearly named, not a pretence that they opened something.
 */
export function useLandingIntent(loader: FileLoaderApi): void {
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;

    const intent = readLandingIntent(window.location.search);
    if (!intent.format && !intent.view && !intent.convertTo) return;

    handled.current = true;

    // Another deep link already has the page: `?url=` and `?sample=` load real
    // content, and that should win over a demonstration sample.
    const params = new URLSearchParams(window.location.search);
    const hasFileParam = params.has('url') || params.has('sample');

    const format = intent.format ?? 'json';
    const openTabs = useFileStore.getState().tabs.length;

    let tabId: string | null = null;
    if (!hasFileParam && openTabs === 0) {
      const sample = getSampleForFormat(format);
      if (sample) tabId = loader.loadSample(sample.id);
    } else {
      tabId = useFileStore.getState().activeTabId;
    }

    if (tabId && intent.view && isViewAvailable(intent.view, format)) {
      useViewStore.getState().setActiveView(tabId, intent.view);
    }

    if (intent.convertTo && intent.convertTo !== format) {
      getConversionStore().setTargetFormat(intent.convertTo);
      // Opened on the next frame so the tab and its parse result exist first;
      // the panel reads the active tab when it mounts.
      requestAnimationFrame(() => useUiStore.getState().setDialog('convert'));
    }

    // Leave the address bar clean so a refresh does not reopen the sample over
    // whatever the visitor has since loaded.
    window.history.replaceState(null, '', window.location.pathname);
  }, [loader]);
}
