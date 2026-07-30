import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Monitor, Moon, PanelLeft, Search, Settings, Sun } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { APP_NAME } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUiStore } from '@/stores/uiStore';
import type { ThemeMode } from '@/types/settings';
import { InstallPrompt } from '../pwa/ConnectionStatus';
import { Kbd } from '../ui/Kbd';
import { Tooltip } from '../ui/Tooltip';

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

function IconButton({
  label,
  shortcut,
  onClick,
  children,
  ...props
}: {
  label: string;
  shortcut?: string;
  onClick?: () => void;
  children: React.ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <Tooltip content={label} {...(shortcut ? { shortcut } : {})}>
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className={cn(
          'flex h-7 w-7 items-center justify-center rounded-md',
          'text-secondary transition-colors hover:bg-hover hover:text-primary',
        )}
        {...props}
      >
        {children}
      </button>
    </Tooltip>
  );
}

function ThemeMenu() {
  const { theme, resolvedTheme } = useTheme();
  const updateSetting = useSettingsStore((state) => state.updateSetting);
  const ActiveIcon = resolvedTheme === 'dark' ? Moon : Sun;

  return (
    <DropdownMenu.Root>
      <Tooltip content="Theme" shortcut="mod+shift+l">
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label={`Theme: ${theme}`}
            className="flex h-7 w-7 items-center justify-center rounded-md text-secondary transition-colors hover:bg-hover hover:text-primary"
          >
            <ActiveIcon className="h-4 w-4" aria-hidden="true" />
          </button>
        </DropdownMenu.Trigger>
      </Tooltip>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-[60] min-w-[9rem] rounded-lg border border-prominent bg-elevated p-1 shadow-xl"
        >
          {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
            <DropdownMenu.Item
              key={value}
              onSelect={() => updateSetting('theme', value)}
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs outline-none',
                'text-secondary data-[highlighted]:bg-hover data-[highlighted]:text-primary',
                theme === value && 'text-accent',
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
              {theme === value && <span className="ml-auto text-[0.625rem]">●</span>}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function TopBar() {
  const togglePalette = useUiStore((state) => state.togglePalette);
  const setDialog = useUiStore((state) => state.setDialog);
  const toggleSidebar = useSettingsStore((state) => state.toggleSidebar);
  const sidebarCollapsed = useSettingsStore((state) => state.sidebarCollapsed);

  return (
    <header className="flex h-11 shrink-0 items-center gap-2 border-b border-subtle bg-deepest px-3">
      <IconButton
        label={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
        shortcut="mod+b"
        onClick={toggleSidebar}
        aria-expanded={!sidebarCollapsed}
      >
        <PanelLeft className="h-4 w-4" aria-hidden="true" />
      </IconButton>

      <div className="flex shrink-0 items-center gap-2 select-none">
        {/* Decorative: the adjacent text already names the app, so announcing
            the mark too would just repeat it to a screen reader. */}
        <img src="/logo.svg" alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
        {/* The name is hidden on a phone, not shrunk: the palette trigger needs
            that width more than a second copy of the app's own name does. */}
        <span className="hidden text-sm font-semibold tracking-tight text-primary sm:inline">
          {APP_NAME}
        </span>
      </div>

      {/* Command palette trigger — doubles as the discoverability hint for ⌘K */}
      <button
        type="button"
        onClick={togglePalette}
        aria-label="Search files and actions"
        className={cn(
          'group mx-auto flex h-7 min-w-0 items-center gap-2 rounded-md',
          // Icon-only on a phone: the label and the ⌘K hint need width the
          // logo and the two icon buttons have already spent.
          'w-9 justify-center px-0 sm:w-full sm:max-w-sm sm:justify-start sm:px-2.5',
          'border border-subtle bg-surface text-xs text-tertiary',
          'transition-colors hover:border-prominent hover:bg-elevated hover:text-secondary',
        )}
      >
        <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden flex-1 truncate text-left sm:block">Search files and actions…</span>
        <span className="hidden sm:block">
          <Kbd shortcut="mod+k" />
        </span>
      </button>

      <div className="flex items-center gap-0.5">
        <InstallPrompt />
        <ThemeMenu />
        <IconButton label="Settings" shortcut="mod+," onClick={() => setDialog('settings')}>
          <Settings className="h-4 w-4" aria-hidden="true" />
        </IconButton>
      </div>
    </header>
  );
}
