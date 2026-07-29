import { useCallback, useEffect, useRef } from 'react';
import { useCrossViewSearch } from '@/hooks/useCrossViewSearch';
import { useCustomTheme } from '@/hooks/useCustomTheme';
import { useFileLoader } from '@/hooks/useFileLoader';
import { useGlobalShortcuts } from '@/hooks/useGlobalShortcuts';
import { useLandingIntent } from '@/hooks/useLandingIntent';
import { useResponsive } from '@/hooks/useResponsive';
import { useUrlFileParam } from '@/hooks/useUrlFileParam';
import { FILE_INPUT_ACCEPT, SETTINGS_BOUNDS } from '@/lib/constants';
import { useFileStore } from '@/stores/fileStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUiStore } from '@/stores/uiStore';
import { ConvertDialog } from '../dialogs/ConvertDialog';
import { OpenUrlDialog } from '../dialogs/OpenUrlDialog';
import { PasteDialog } from '../dialogs/PasteDialog';
import { SettingsDialog } from '../dialogs/SettingsDialog';
import { ShortcutsDialog } from '../dialogs/ShortcutsDialog';
import { ThemesDialog } from '../dialogs/ThemesDialog';
import { UsageDialog } from '../dialogs/UsageDialog';
import { ErrorBoundary } from '../ErrorBoundary';
import { EditorView } from '../editor/EditorView';
import { FileDropzone } from '../file/FileDropzone';
import { MobileNavigation } from '../mobile/MobileNavigation';
import { CommandPalette } from '../palette/CommandPalette';
import { OfflineBanner, UpdatePrompt } from '../pwa/ConnectionStatus';
import { ToastContainer } from '../ui/ToastContainer';
import { EmptyState } from './EmptyState';
import { Sidebar } from './Sidebar';
import { SplitPane } from './SplitPane';
import { StatusBar } from './StatusBar';
import { TabBar } from './TabBar';
import { TopBar } from './TopBar';

/** Thin top progress bar shown while a large file is being read. */
function LoadingBar() {
  const isLoading = useUiStore((state) => state.isLoading);
  const progress = useUiStore((state) => state.loadProgress);
  const label = useUiStore((state) => state.loadingLabel);

  if (!isLoading) return null;

  return (
    <div
      role="progressbar"
      aria-label={label ? `Loading ${label}` : 'Loading file'}
      aria-valuenow={progress}
      aria-valuemin={0}
      aria-valuemax={100}
      className="absolute inset-x-0 top-0 z-[75] h-0.5 bg-transparent"
    >
      <div
        className="h-full bg-accent transition-[width] duration-150 ease-out"
        style={{ width: `${Math.max(2, progress)}%` }}
      />
    </div>
  );
}

/**
 * The right-hand pane: tab strip plus whichever surface the workspace is in.
 * Extracted so `SplitPane` receives exactly two element children.
 */
function WorkspacePanel({ hasFiles, onBrowse }: { hasFiles: boolean; onBrowse: () => void }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ErrorBoundary name="Tab bar" fallback={null}>
        <TabBar onBrowse={onBrowse} />
      </ErrorBoundary>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex min-h-0 flex-1 flex-col bg-surface outline-none"
      >
        {hasFiles ? <EditorView /> : <EmptyState onBrowse={onBrowse} />}
      </main>
    </div>
  );
}

/**
 * Application shell.
 *
 * Owns the one hidden file input in the app: every "open file" affordance —
 * the toolbar, sidebar, empty state, palette and ⌘O — routes here, so there is
 * a single place where browser file selection is handled.
 */
export function AppShell() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loader = useFileLoader();
  const { isMobile } = useResponsive();

  const tabs = useFileStore((state) => state.tabs);
  const sidebarWidth = useSettingsStore((state) => state.sidebarWidth);
  const sidebarCollapsed = useSettingsStore((state) => state.sidebarCollapsed);
  const updateSetting = useSettingsStore((state) => state.updateSetting);

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  useGlobalShortcuts({ onBrowse: openFilePicker });
  useUrlFileParam(loader);

  // A visitor arriving from a landing page has already said which format and
  // which view they want; carry that through rather than making them repeat it.
  useLandingIntent(loader);
  // Mounted once: every view reads the shared result list rather than
  // running its own search.
  useCrossViewSearch();

  // Applies the active theme's CSS variables to <html>, and to Monaco.
  useCustomTheme();

  // On phones the sidebar would consume the whole viewport, so it starts
  // collapsed; the user can still open it from the top bar.
  const collapsedOnce = useRef(false);
  useEffect(() => {
    if (isMobile && !sidebarCollapsed && !collapsedOnce.current) {
      collapsedOnce.current = true;
      updateSetting('sidebarCollapsed', true);
    }
  }, [isMobile, sidebarCollapsed, updateSetting]);

  const handleFileInput = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.target.files ?? []);
      // Reset first, so selecting the same file twice in a row still fires.
      event.target.value = '';
      if (files.length > 0) void loader.loadFromFiles(files);
    },
    [loader],
  );

  const hasFiles = tabs.length > 0;

  return (
    <FileDropzone>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <div className="relative flex h-full flex-col overflow-hidden bg-deepest">
        <LoadingBar />

        <ErrorBoundary name="Offline banner" fallback={null}>
          <OfflineBanner />
        </ErrorBoundary>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={FILE_INPUT_ACCEPT}
          onChange={handleFileInput}
          className="sr-only"
          aria-hidden="true"
          tabIndex={-1}
        />

        <ErrorBoundary name="Top bar">
          <TopBar />
        </ErrorBoundary>

        <div className="flex min-h-0 flex-1">
          <SplitPane
            size={sidebarWidth}
            onSizeChange={(size) => updateSetting('sidebarWidth', size)}
            minSize={SETTINGS_BOUNDS.sidebarWidth.min}
            maxSize={SETTINGS_BOUNDS.sidebarWidth.max}
            defaultSize={280}
            collapsed={sidebarCollapsed}
            ariaLabel="Resize sidebar"
          >
            <ErrorBoundary name="Sidebar" fallback={null}>
              <Sidebar onBrowse={openFilePicker} />
            </ErrorBoundary>

            <WorkspacePanel hasFiles={hasFiles} onBrowse={openFilePicker} />
          </SplitPane>
        </div>

        {/*
          A phone has no room for a status bar *and* a navigation bar, and
          navigation is what a reader needs there; the status bar's contents are
          all reachable from the views themselves.
        */}
        {isMobile ? (
          <ErrorBoundary name="Mobile navigation" fallback={null}>
            <MobileNavigation onBrowse={openFilePicker} />
          </ErrorBoundary>
        ) : (
          <ErrorBoundary name="Status bar" fallback={null}>
            <StatusBar />
          </ErrorBoundary>
        )}
      </div>

      <ErrorBoundary name="Command palette" fallback={null}>
        <CommandPalette onBrowse={openFilePicker} />
      </ErrorBoundary>

      <ErrorBoundary name="Dialogs" fallback={null}>
        <OpenUrlDialog />
        <PasteDialog />
        <SettingsDialog />
        <ShortcutsDialog />
        <ConvertDialog />
        <ThemesDialog />
        <UsageDialog />
      </ErrorBoundary>

      <ErrorBoundary name="Update prompt" fallback={null}>
        <UpdatePrompt />
      </ErrorBoundary>

      <ToastContainer />
    </FileDropzone>
  );
}
