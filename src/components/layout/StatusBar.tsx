import { AlertTriangle, Check, CircleAlert, Gauge } from 'lucide-react';
import { countDiagnostics } from '@/lib/analysis/analyzeDocument';
import { formatCount, formatFileSize } from '@/lib/fileSize';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/stores/editorStore';
import { useActiveTab } from '@/stores/fileStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { FormatBadge } from '../file/FormatBadge';

/**
 * Bottom status strip.
 *
 * The validation summary is a polite live region so screen-reader users hear
 * "3 errors" as they edit, without the announcement interrupting typing.
 */
/** "1 error" / "2 errors" — the announced count should read as English. */
function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

export function StatusBar() {
  const tab = useActiveTab();
  const cursorPosition = useEditorStore((state) => state.cursorPosition);
  const selection = useEditorStore((state) => state.selection);
  const isReadonly = useEditorStore((state) => state.isReadonly);
  const qualityProfile = useEditorStore((state) => state.qualityProfile);
  const toggleErrorPanel = useEditorStore((state) => state.toggleErrorPanel);
  const errorPanelOpen = useEditorStore((state) => state.errorPanelOpen);
  const tabSize = useSettingsStore((state) => state.tabSize);

  if (!tab) return null;

  const counts = countDiagnostics(tab.parseResult);

  return (
    <footer
      // The status bar is the app's page-level footer, so contentinfo is
      // accurate — and it is the role that supports an accessible name.
      role="contentinfo"
      aria-label="Document status"
      className={cn(
        'flex h-7 shrink-0 items-center justify-between gap-4 px-3',
        'border-t border-subtle bg-deepest text-[0.6875rem] text-secondary',
      )}
    >
      {/* Left: file metadata */}
      <div className="flex min-w-0 items-center gap-2.5">
        <FormatBadge format={tab.format} />
        <span className="shrink-0">{formatFileSize(tab.size)}</span>
        {tab.encoding && <span className="shrink-0 uppercase">{tab.encoding}</span>}
        {tab.parseResult && (
          <span className="hidden shrink-0 sm:inline">
            {formatCount(tab.parseResult.metadata.lineCount)} lines
          </span>
        )}
        {tab.formatConfidence < 0.5 && (
          <span className="flex shrink-0 items-center gap-1 text-warning">
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            Format guessed
          </span>
        )}
      </div>

      {/*
        Centre: validation summary. A button, not a label — clicking the count
        is the primary way into the problems panel.
      */}
      <div aria-live="polite" aria-atomic="true" className="flex shrink-0 items-center">
        {counts.total === 0 ? (
          <span className="flex items-center gap-1 px-1.5 text-success">
            <Check className="h-3 w-3" aria-hidden="true" />
            Valid
          </span>
        ) : (
          <button
            type="button"
            onClick={toggleErrorPanel}
            aria-expanded={errorPanelOpen}
            aria-label={`${plural(counts.errors, 'error')}, ${plural(
              counts.warnings,
              'warning',
            )}. Toggle the problems panel.`}
            className="flex items-center gap-2.5 rounded px-1.5 py-0.5 transition-colors hover:bg-hover"
          >
            {counts.errors > 0 && (
              <span className="flex items-center gap-1 text-error">
                <CircleAlert className="h-3 w-3" aria-hidden="true" />
                {counts.errors} error{counts.errors === 1 ? '' : 's'}
              </span>
            )}
            {counts.warnings > 0 && (
              <span className="flex items-center gap-1 text-warning">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                {counts.warnings} warning{counts.warnings === 1 ? '' : 's'}
              </span>
            )}
            {counts.errors === 0 && counts.warnings === 0 && (
              <span className="flex items-center gap-1 text-info">
                {counts.infos} note{counts.infos === 1 ? '' : 's'}
              </span>
            )}
          </button>
        )}
      </div>

      {/* Right: cursor and editor state */}
      <div className="flex shrink-0 items-center gap-3">
        {selection.characters > 0 && (
          <span>
            {formatCount(selection.characters)} selected
            {selection.lines > 1 && ` (${formatCount(selection.lines)} lines)`}
          </span>
        )}
        <span className="tabular-nums">
          Ln {cursorPosition.line}, Col {cursorPosition.column}
        </span>
        {qualityProfile !== 'full' && (
          <span
            className="flex items-center gap-1 text-warning"
            title={
              qualityProfile === 'minimal'
                ? 'Very large file — highlighting and validation are off.'
                : 'Large file — minimap and word wrap are off.'
            }
          >
            <Gauge className="h-3 w-3" aria-hidden="true" />
            {qualityProfile === 'minimal' ? 'Minimal mode' : 'Reduced mode'}
          </span>
        )}
        <span className="hidden sm:inline">Spaces: {tabSize}</span>
        {isReadonly && <span className="text-tertiary">Read-only</span>}
        {tab.isDirty && <span className="text-accent">● Modified</span>}
      </div>
    </footer>
  );
}
