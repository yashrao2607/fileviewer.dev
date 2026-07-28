import type { LucideIcon } from 'lucide-react';
import {
  ChartColumnBig,
  Code2,
  Columns2,
  Eye,
  GitBranch,
  ListChecks,
  Rows2,
  Share2,
  ShieldCheck,
  Spline,
  Table2,
} from 'lucide-react';
import { useResponsive } from '@/hooks/useResponsive';
import { CURRENT_PHASE, VIEWS } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { useActiveTab } from '@/stores/fileStore';
import {
  availableViews,
  isViewAvailable,
  rememberFormatPreference,
  useViewStore,
} from '@/stores/viewStore';
import type { ViewMode } from '@/types/view';
import { Tooltip } from '../ui/Tooltip';

const VIEW_ICONS: Record<ViewMode, LucideIcon> = {
  code: Code2,
  tree: GitBranch,
  table: Table2,
  preview: Eye,
  graph: Spline,
  diff: Share2,
  schema: ShieldCheck,
  query: ListChecks,
  chart: ChartColumnBig,
};

/**
 * View tabs.
 *
 * Implemented as a radiogroup rather than a tablist: the buttons choose which
 * of several representations of the *same* document to show, which is a
 * single-choice control, and the panel below is not a tabpanel per option.
 */
export function ViewSwitcher() {
  const tab = useActiveTab();

  const activeView = useViewStore((state) =>
    tab ? state.getActiveView(tab.id, tab.format) : 'code',
  );
  const secondaryView = useViewStore((state) =>
    tab ? (state.secondaryView[tab.id] ?? null) : null,
  );
  const splitMode = useViewStore((state) => state.splitMode);
  const setActiveView = useViewStore((state) => state.setActiveView);
  const toggleSecondaryView = useViewStore((state) => state.toggleSecondaryView);
  const toggleSplitMode = useViewStore((state) => state.toggleSplitMode);

  const { isMobile } = useResponsive();
  const canSplit = !isMobile;

  if (!tab) return null;

  const supported = Object.values(VIEWS).filter((view) => view.formats.includes(tab.format));
  const usable = availableViews(tab.format);
  if (usable.length <= 1 && secondaryView === null) return null;

  return (
    <div className="flex items-center gap-1">
      <div
        role="radiogroup"
        aria-label="View mode"
        className="flex items-center gap-0.5 rounded-md bg-elevated p-0.5"
      >
        {supported.map((view) => {
          const Icon = VIEW_ICONS[view.id];
          const available = isViewAvailable(view.id, tab.format);
          const isActive = available && activeView === view.id;

          return (
            <Tooltip
              key={view.id}
              content={
                available ? view.label : `${view.label} — arrives in phase ${view.availableFrom}`
              }
              {...(available ? { shortcut: view.shortcut } : {})}
            >
              {/* biome-ignore lint/a11y/useSemanticElements: an <input type="radio"> cannot carry an icon label or this styling */}
              <button
                type="button"
                role="radio"
                aria-checked={isActive}
                aria-disabled={!available}
                disabled={!available}
                onClick={() => {
                  setActiveView(tab.id, view.id);
                  rememberFormatPreference(tab.format, view.id);
                }}
                className={cn(
                  'flex h-6 items-center gap-1.5 rounded px-2 text-xs transition-colors',
                  isActive
                    ? 'bg-surface text-primary shadow-sm'
                    : 'text-tertiary hover:text-secondary',
                  !available && 'cursor-not-allowed opacity-40 hover:text-tertiary',
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden md:inline">{view.label}</span>
                {!available && view.availableFrom > CURRENT_PHASE && (
                  <span className="sr-only">not yet available</span>
                )}
              </button>
            </Tooltip>
          );
        })}
      </div>

      {/*
        Split view is hidden rather than disabled on a phone: offering a control
        that cannot work is worse than not offering it, and the two panes would
        each get under 190px.
      */}
      {usable.length > 1 && canSplit && (
        <div className="flex items-center gap-0.5">
          <Tooltip
            content={secondaryView ? 'Close split view' : 'Open split view'}
            shortcut="mod+\"
          >
            <button
              type="button"
              onClick={() => toggleSecondaryView(tab.id, tab.format)}
              aria-pressed={secondaryView !== null}
              aria-label="Toggle split view"
              className={cn(
                'flex h-6 w-6 items-center justify-center rounded transition-colors',
                secondaryView
                  ? 'bg-accent-muted text-accent'
                  : 'text-tertiary hover:bg-hover hover:text-primary',
              )}
            >
              <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </Tooltip>

          {secondaryView && (
            <Tooltip
              content={
                splitMode === 'horizontal' ? 'Stack panes vertically' : 'Place panes side by side'
              }
            >
              <button
                type="button"
                onClick={toggleSplitMode}
                aria-label="Toggle split orientation"
                className="flex h-6 w-6 items-center justify-center rounded text-tertiary transition-colors hover:bg-hover hover:text-primary"
              >
                {splitMode === 'horizontal' ? (
                  <Rows2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </Tooltip>
          )}
        </div>
      )}
    </div>
  );
}
