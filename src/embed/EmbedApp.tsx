import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ViewRenderer } from '@/components/views/ViewRenderer';
import { analyzeDocument } from '@/lib/analysis/analyzeDocument';
import { FORMATS } from '@/lib/constants';
import { fetchTextFromUrl } from '@/lib/file/fetchUrl';
import { detectFormat } from '@/lib/formats/detectFormat';
import { BUILT_IN_THEMES, defaultThemeFor } from '@/lib/themes/builtInThemes';
import { applyTheme } from '@/lib/themes/themeEngine';
import { cn, createId } from '@/lib/utils';
import { availableViews } from '@/stores/viewStore';
import { FILE_FORMATS, type FileFormat, type FileTab } from '@/types/file';
import { VIEW_MODES, type ViewMode } from '@/types/view';

/** Height reported to the host page when auto-resize is on. */
const REPORT_INTERVAL_MS = 500;

interface EmbedOptions {
  url: string | null;
  format: FileFormat | null;
  view: ViewMode | null;
  theme: string;
  showHeader: boolean;
}

function readOptions(search: string): EmbedOptions {
  const params = new URLSearchParams(search);

  const format = params.get('format');
  const view = params.get('view');

  return {
    url: params.get('url'),
    format: FILE_FORMATS.includes(format as FileFormat) ? (format as FileFormat) : null,
    view: VIEW_MODES.includes(view as ViewMode) ? (view as ViewMode) : null,
    theme: params.get('theme') ?? 'fileview-dark',
    showHeader: params.get('header') !== '0',
  };
}

/**
 * The embedded viewer.
 *
 * A deliberately reduced app: one document, one view, no tabs, no editing, no
 * persistence. It reuses `ViewRenderer` so an embed shows exactly what the full
 * app shows, and reuses nothing else — a docs page should not be paying for a
 * command palette it cannot open.
 */
export function EmbedApp() {
  const options = useMemo(() => readOptions(window.location.search), []);

  const [tab, setTab] = useState<FileTab | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>(options.view ?? 'code');
  const containerRef = useRef<HTMLDivElement>(null);

  const load = useCallback((content: string, name: string, explicitFormat?: FileFormat) => {
    const detection = explicitFormat
      ? { format: explicitFormat, confidence: 1 }
      : detectFormat(name, content);

    const now = Date.now();
    const loaded: FileTab = {
      id: createId(),
      name,
      format: detection.format,
      content,
      originalContent: content,
      isDirty: false,
      size: content.length,
      formatConfidence: detection.confidence,
      parseResult: analyzeDocument(detection.format, content),
      createdAt: now,
      updatedAt: now,
    };

    setTab(loaded);
    setError(null);
    setView((current) => (availableViews(loaded.format).includes(current) ? current : 'code'));
  }, []);

  // Theme first, so the frame never flashes the wrong palette.
  useEffect(() => {
    const theme =
      BUILT_IN_THEMES.find((entry) => entry.id === options.theme) ??
      defaultThemeFor(options.theme === 'light' ? 'light' : 'dark');

    applyTheme(theme);
    document.documentElement.classList.toggle('dark', theme.kind === 'dark');
  }, [options.theme]);

  useEffect(() => {
    if (!options.url) return;

    let cancelled = false;
    fetchTextFromUrl(options.url)
      .then((result) => {
        if (cancelled) return;
        load(result.content, result.name, options.format ?? undefined);
      })
      .catch((reason) => {
        if (cancelled) return;
        setError(reason instanceof Error ? reason.message : 'That file could not be loaded.');
      });

    return () => {
      cancelled = true;
    };
  }, [options.url, options.format, load]);

  /**
   * The host page drives content and theme through `postMessage`.
   *
   * Only messages from the parent are honoured, and only the two shapes below —
   * an embed that accepted arbitrary instructions from any frame would be a
   * cross-site scripting vector in every page that used it.
   */
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent) return;

      const data = event.data as {
        type?: string;
        content?: string;
        format?: string;
        theme?: string;
      };

      if (data?.type === 'fileview:content' && typeof data.content === 'string') {
        const format = FILE_FORMATS.includes(data.format as FileFormat)
          ? (data.format as FileFormat)
          : undefined;
        load(data.content, `embedded.${format ?? 'txt'}`, format);
        return;
      }

      if (data?.type === 'fileview:theme' && typeof data.theme === 'string') {
        const theme = BUILT_IN_THEMES.find((entry) => entry.id === data.theme);
        if (theme) {
          applyTheme(theme);
          document.documentElement.classList.toggle('dark', theme.kind === 'dark');
        }
      }
    };

    window.addEventListener('message', onMessage);
    window.parent?.postMessage({ type: 'fileview:ready' }, '*');

    return () => window.removeEventListener('message', onMessage);
  }, [load]);

  // Report height so the host can size the frame to the content.
  useEffect(() => {
    const report = () => {
      const height = containerRef.current?.scrollHeight ?? 0;
      if (height > 0) window.parent?.postMessage({ type: 'fileview:resize', height }, '*');
    };

    report();
    const interval = setInterval(report, REPORT_INTERVAL_MS);
    return () => clearInterval(interval);
  }, []);

  const views = tab ? availableViews(tab.format) : [];

  return (
    <div ref={containerRef} className="flex h-full flex-col bg-surface">
      {options.showHeader && (
        <div className="flex shrink-0 items-center gap-2 border-b border-subtle bg-elevated/40 px-3 py-1.5">
          <span className="truncate text-xs text-primary">{tab?.name ?? 'fileviewer.dev'}</span>
          {tab && (
            <span className="shrink-0 rounded bg-surface px-1.5 py-0.5 text-[10px] text-tertiary">
              {FORMATS[tab.format].label}
            </span>
          )}

          {views.length > 1 && (
            <div className="ml-auto flex items-center gap-0.5" role="radiogroup" aria-label="View">
              {views.map((option) => (
                // biome-ignore lint/a11y/useSemanticElements: an <input type="radio"> cannot carry this styling, and the group is one control
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={option === view}
                  onClick={() => setView(option)}
                  className={cn(
                    'rounded px-1.5 py-0.5 text-[11px]',
                    option === view
                      ? 'bg-accent text-accent-foreground'
                      : 'text-secondary hover:bg-hover hover:text-primary',
                  )}
                >
                  {option}
                </button>
              ))}
            </div>
          )}

          <a
            href={window.location.origin}
            target="_blank"
            rel="noreferrer noopener"
            className={cn(
              'shrink-0 text-[10px] text-tertiary hover:text-secondary',
              views.length > 1 ? '' : 'ml-auto',
            )}
          >
            fileviewer.dev
          </a>
        </div>
      )}

      <div className="min-h-0 flex-1">
        {error ? (
          <div className="flex h-full items-center justify-center p-6 text-center">
            <p className="max-w-sm text-sm text-error">{error}</p>
          </div>
        ) : tab ? (
          <ErrorBoundary name="Embedded view">
            <ViewRenderer tab={tab} view={view} />
          </ErrorBoundary>
        ) : (
          <div className="flex h-full items-center justify-center p-6 text-center">
            <p className="text-sm text-tertiary">Waiting for content…</p>
          </div>
        )}
      </div>
    </div>
  );
}
