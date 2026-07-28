import * as Dialog from '@radix-ui/react-dialog';
import { Eye, FilePlus2, Files, Settings2, X } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { FORMATS, VIEWS } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { useFileStore } from '@/stores/fileStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUiStore } from '@/stores/uiStore';
import { availableViews, rememberFormatPreference, useViewStore } from '@/stores/viewStore';
import { Button } from '../ui/Button';

type Drawer = 'files' | 'views' | 'settings' | null;

/**
 * Bottom navigation for phones.
 *
 * The desktop layout puts files in a sidebar, views in a tab strip and settings
 * behind a dialog — three targets that all collapse off-screen on a phone. A
 * fixed bottom bar with three sheets keeps every one of them one thumb-reach
 * away, which is the whole reason the mobile layout differs at all.
 */
export function MobileNavigation({ onBrowse }: { onBrowse: () => void }) {
  const [drawer, setDrawer] = useState<Drawer>(null);

  const tabs = useFileStore((state) => state.tabs);
  const activeTabId = useFileStore((state) => state.activeTabId);
  const setActiveTab = useFileStore((state) => state.setActiveTab);
  const closeTab = useFileStore((state) => state.closeTab);

  const setDialog = useUiStore((state) => state.setDialog);
  const setActiveView = useViewStore((state) => state.setActiveView);

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? null;
  const activeView = useViewStore((state) =>
    activeTab ? state.getActiveView(activeTab.id, activeTab.format) : 'code',
  );

  const views = availableViews(activeTab?.format ?? null);

  return (
    <>
      <nav
        aria-label="Main"
        className="flex shrink-0 items-stretch justify-around border-t border-subtle bg-surface pb-[env(safe-area-inset-bottom)]"
      >
        <NavButton
          label="Files"
          icon={<Files />}
          badge={tabs.length}
          onClick={() => setDrawer('files')}
        />
        <NavButton
          label="View"
          icon={<Eye />}
          disabled={!activeTab}
          onClick={() => setDrawer('views')}
        />
        <NavButton label="Settings" icon={<Settings2 />} onClick={() => setDrawer('settings')} />
      </nav>

      <Sheet
        open={drawer === 'files'}
        onClose={() => setDrawer(null)}
        title="Files"
        description="Switch between open files, or open another."
      >
        <Button
          variant="primary"
          className="w-full"
          onClick={() => {
            setDrawer(null);
            onBrowse();
          }}
        >
          <FilePlus2 className="h-4 w-4" />
          Open a file
        </Button>

        {tabs.length === 0 ? (
          <p className="py-6 text-center text-sm text-tertiary">No files are open.</p>
        ) : (
          <ul className="mt-3 space-y-1">
            {tabs.map((tab) => (
              <li key={tab.id} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setDrawer(null);
                  }}
                  aria-current={tab.id === activeTabId ? 'true' : undefined}
                  className={cn(
                    'flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-md px-3 text-left',
                    tab.id === activeTabId ? 'bg-accent-muted text-primary' : 'text-secondary',
                  )}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: `var(${FORMATS[tab.format].colorVar})` }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate text-sm">{tab.name}</span>
                  {tab.isDirty && <span className="shrink-0 text-xs text-warning">•</span>}
                </button>
                <button
                  type="button"
                  onClick={() => closeTab(tab.id)}
                  aria-label={`Close ${tab.name}`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-tertiary hover:bg-hover hover:text-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Sheet>

      <Sheet
        open={drawer === 'views'}
        onClose={() => setDrawer(null)}
        title="View"
        description={activeTab ? `Ways to read ${activeTab.name}.` : ''}
      >
        <ul className="grid grid-cols-2 gap-2">
          {views.map((view) => (
            <li key={view}>
              <button
                type="button"
                onClick={() => {
                  if (!activeTab) return;
                  setActiveView(activeTab.id, view);
                  rememberFormatPreference(activeTab.format, view);
                  setDrawer(null);
                }}
                aria-pressed={view === activeView}
                className={cn(
                  'flex min-h-11 w-full items-center justify-center rounded-md border px-3 text-sm',
                  view === activeView
                    ? 'border-accent bg-accent-muted text-primary'
                    : 'border-subtle text-secondary',
                )}
              >
                {VIEWS[view].label}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-tertiary">
          Split view needs more width than a phone has, so it is off here.
        </p>
      </Sheet>

      <Sheet
        open={drawer === 'settings'}
        onClose={() => setDrawer(null)}
        title="Settings"
        description="The options worth reaching for on a phone."
      >
        <QuickSettings />
        <div className="mt-3 flex flex-col gap-2">
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              setDrawer(null);
              setDialog('settings');
            }}
          >
            All settings
          </Button>
          <Button
            variant="ghost"
            className="w-full"
            onClick={() => {
              setDrawer(null);
              setDialog('themes');
            }}
          >
            Themes
          </Button>
        </div>
      </Sheet>
    </>
  );
}

function NavButton({
  label,
  icon,
  badge,
  disabled,
  onClick,
}: {
  label: string;
  icon: ReactNode;
  badge?: number;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      // 44px minimum in both directions, per the platform touch guidelines.
      className="relative flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-tertiary disabled:opacity-40"
    >
      <span className="[&>svg]:h-5 [&>svg]:w-5" aria-hidden="true">
        {icon}
      </span>
      <span className="text-[10px]">{label}</span>
      {badge !== undefined && badge > 0 && (
        <span className="absolute top-1 right-1/4 rounded-full bg-accent px-1 text-[9px] leading-4 text-accent-foreground">
          {badge}
        </span>
      )}
    </button>
  );
}

/** The two settings a reader actually changes on a phone. */
function QuickSettings() {
  const fontSize = useSettingsStore((state) => state.fontSize);
  const wordWrap = useSettingsStore((state) => state.wordWrap);
  const updateSetting = useSettingsStore((state) => state.updateSetting);
  const toggleTheme = useSettingsStore((state) => state.toggleTheme);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <label className="text-sm text-secondary" htmlFor="mobile-font-size">
          Font size
        </label>
        <input
          id="mobile-font-size"
          type="range"
          min={12}
          max={24}
          value={fontSize}
          onChange={(event) => updateSetting('fontSize', Number(event.target.value))}
          className="h-11 w-40 accent-[var(--accent-primary)]"
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <label className="text-sm text-secondary" htmlFor="mobile-word-wrap">
          Wrap long lines
        </label>
        <input
          id="mobile-word-wrap"
          type="checkbox"
          checked={wordWrap}
          onChange={(event) => updateSetting('wordWrap', event.target.checked)}
          className="h-6 w-6 accent-[var(--accent-primary)]"
        />
      </div>

      <Button variant="secondary" className="w-full" onClick={toggleTheme}>
        Switch light / dark
      </Button>
    </div>
  );
}

/**
 * Bottom sheet.
 *
 * Radix supplies the focus trap, scroll lock and Escape handling; the sheet
 * only changes where the panel sits and how it enters.
 */
function Sheet({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-deepest/70 backdrop-blur-sm" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-[60] max-h-[80vh] overflow-y-auto rounded-t-xl border-t border-prominent bg-surface pb-[env(safe-area-inset-bottom)]">
          <div className="flex items-start justify-between gap-3 border-b border-subtle px-4 py-3">
            <div className="min-w-0">
              <Dialog.Title className="text-sm font-semibold text-primary">{title}</Dialog.Title>
              <Dialog.Description
                className={cn('mt-0.5 text-xs text-secondary', description === '' && 'sr-only')}
              >
                {description || title}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Close"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-tertiary hover:bg-hover hover:text-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Dialog.Close>
          </div>
          <div className="p-4">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
