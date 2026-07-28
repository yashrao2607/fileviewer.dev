import { Plus, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { FILE_INPUT_ACCEPT } from '@/lib/constants';
import { cn, truncateMiddle } from '@/lib/utils';
import { useFileStore } from '@/stores/fileStore';
import type { FileTab } from '@/types/file';
import { FileIcon } from '../file/FormatBadge';
import { Tooltip } from '../ui/Tooltip';

interface TabBarProps {
  onBrowse: () => void;
}

function Tab({
  tab,
  isActive,
  onSelect,
  onClose,
}: {
  tab: FileTab;
  isActive: boolean;
  onSelect: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // Keep the focused tab on screen when it is activated by keyboard.
  useEffect(() => {
    if (isActive) ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [isActive]);

  return (
    <div
      ref={ref}
      role="tab"
      // Roving tabindex: only the active tab is in the tab order.
      tabIndex={isActive ? 0 : -1}
      aria-selected={isActive}
      aria-label={`${tab.name}${tab.isDirty ? ', modified' : ''}`}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect();
        }
      }}
      onAuxClick={(event) => {
        // Middle-click closes, matching every editor.
        if (event.button === 1) {
          event.preventDefault();
          onClose();
        }
      }}
      className={cn(
        'group relative flex h-full min-w-0 shrink-0 cursor-pointer items-center gap-1.5',
        'border-r border-subtle px-3 text-xs transition-colors duration-150',
        'max-w-[13rem]',
        isActive
          ? 'bg-surface text-primary'
          : 'bg-deepest text-secondary hover:bg-hover hover:text-primary',
      )}
    >
      {isActive && <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-accent" />}

      <FileIcon format={tab.format} className="h-3 w-3" />

      <span className="min-w-0 flex-1 truncate" title={tab.name}>
        {truncateMiddle(tab.name, 28)}
      </span>

      {tab.isDirty && (
        <span
          aria-hidden="true"
          title="Unsaved changes"
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent group-hover:hidden"
        />
      )}

      <button
        type="button"
        aria-label={`Close ${tab.name}`}
        onClick={(event) => {
          event.stopPropagation();
          onClose();
        }}
        className={cn(
          'shrink-0 rounded p-0.5 text-tertiary transition-colors',
          'hover:bg-active hover:text-primary',
          'opacity-0 group-hover:opacity-100 focus-visible:opacity-100',
          tab.isDirty && 'group-hover:opacity-100',
        )}
      >
        <X className="h-3 w-3" aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Horizontal tab strip.
 *
 * Follows the ARIA tabs pattern with a roving tabindex; Left/Right move between
 * tabs, Home/End jump to the ends, and Delete closes the focused tab.
 */
export function TabBar({ onBrowse }: TabBarProps) {
  const tabs = useFileStore((state) => state.tabs);
  const activeTabId = useFileStore((state) => state.activeTabId);
  const setActiveTab = useFileStore((state) => state.setActiveTab);
  const closeTab = useFileStore((state) => state.closeTab);
  const activateRelativeTab = useFileStore((state) => state.activateRelativeTab);

  if (tabs.length === 0) return null;

  return (
    <div
      role="tablist"
      aria-label="Open files"
      onKeyDown={(event) => {
        switch (event.key) {
          case 'ArrowRight':
            event.preventDefault();
            activateRelativeTab(1);
            break;
          case 'ArrowLeft':
            event.preventDefault();
            activateRelativeTab(-1);
            break;
          case 'Home': {
            event.preventDefault();
            const first = tabs[0];
            if (first) setActiveTab(first.id);
            break;
          }
          case 'End': {
            event.preventDefault();
            const last = tabs[tabs.length - 1];
            if (last) setActiveTab(last.id);
            break;
          }
          case 'Delete':
            if (activeTabId) {
              event.preventDefault();
              closeTab(activeTabId);
            }
            break;
          default:
            break;
        }
      }}
      className="flex h-9 shrink-0 items-stretch overflow-x-auto overflow-y-hidden border-b border-subtle bg-deepest"
    >
      {tabs.map((tab) => (
        <Tab
          key={tab.id}
          tab={tab}
          isActive={tab.id === activeTabId}
          onSelect={() => setActiveTab(tab.id)}
          onClose={() => closeTab(tab.id)}
        />
      ))}

      <Tooltip content="Open file" shortcut="mod+o">
        <button
          type="button"
          onClick={onBrowse}
          aria-label="Open file"
          data-accept={FILE_INPUT_ACCEPT}
          className="flex h-full w-9 shrink-0 items-center justify-center text-tertiary transition-colors hover:bg-hover hover:text-primary"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </Tooltip>
    </div>
  );
}
