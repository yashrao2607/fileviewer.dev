import { FolderOpen, Trash2 } from 'lucide-react';
import { formatFileSize } from '@/lib/fileSize';
import { cn } from '@/lib/utils';
import { useFileStore } from '@/stores/fileStore';
import { FileIcon } from '../file/FormatBadge';
import { Button } from '../ui/Button';
import { Tooltip } from '../ui/Tooltip';

interface SidebarProps {
  onBrowse: () => void;
}

/**
 * Open-files panel.
 *
 * A flat list, marked up as one. It carried `tree` roles until Phase 3, which
 * both overstated the structure and collided with the real tree view.
 */
export function Sidebar({ onBrowse }: SidebarProps) {
  const tabs = useFileStore((state) => state.tabs);
  const activeTabId = useFileStore((state) => state.activeTabId);
  const setActiveTab = useFileStore((state) => state.setActiveTab);
  const closeAllTabs = useFileStore((state) => state.closeAllTabs);

  const totalSize = tabs.reduce((sum, tab) => sum + tab.size, 0);

  return (
    <aside
      aria-label="Open files"
      style={{ containerType: 'inline-size', containerName: 'sidebar' }}
      className="flex h-full min-h-0 flex-col border-r border-subtle bg-deepest"
    >
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-subtle px-3">
        <h2 className="text-[0.6875rem] font-semibold tracking-wider text-tertiary uppercase">
          Files
        </h2>
        <Tooltip content="Open file" shortcut="mod+o">
          <button
            type="button"
            onClick={onBrowse}
            aria-label="Open file"
            className="rounded p-1 text-tertiary transition-colors hover:bg-hover hover:text-primary"
          >
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </Tooltip>
      </div>

      {tabs.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
          <p className="text-xs text-tertiary">No files open</p>
          <Button size="sm" variant="secondary" onClick={onBrowse}>
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Browse
          </Button>
        </div>
      ) : (
        <ul aria-label="Open files" className="min-h-0 flex-1 list-none overflow-y-auto py-1">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            return (
              <li key={tab.id}>
                <button
                  type="button"
                  aria-current={isActive ? 'true' : undefined}
                  onClick={() => setActiveTab(tab.id)}
                  title={tab.path ?? tab.name}
                  className={cn(
                    'flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs',
                    'transition-colors duration-100',
                    isActive
                      ? 'bg-accent-muted text-primary'
                      : 'text-secondary hover:bg-hover hover:text-primary',
                  )}
                >
                  <FileIcon format={tab.format} />
                  <span className="sidebar-item-label min-w-0 flex-1 truncate">{tab.name}</span>
                  {tab.isDirty && (
                    <>
                      <span className="sr-only">Modified</span>
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                      />
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex h-8 shrink-0 items-center justify-between border-t border-subtle px-3 text-[0.6875rem] text-tertiary">
        <span>
          {tabs.length} file{tabs.length === 1 ? '' : 's'}
          {tabs.length > 0 && ` · ${formatFileSize(totalSize)}`}
        </span>
        {tabs.length > 0 && (
          <Tooltip content="Close all files">
            <button
              type="button"
              onClick={closeAllTabs}
              aria-label="Close all files"
              className="rounded p-1 transition-colors hover:bg-hover hover:text-error"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
            </button>
          </Tooltip>
        )}
      </div>
    </aside>
  );
}
