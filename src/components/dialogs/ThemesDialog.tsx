import { lazy, Suspense } from 'react';
import { useUiStore } from '@/stores/uiStore';
import { Modal } from '../ui/Modal';

// The editor renders a full app preview and every colour control; none of that
// needs to exist until the user opens it.
const ThemeEditor = lazy(() =>
  import('../themes/ThemeEditor').then((module) => ({ default: module.ThemeEditor })),
);

export function ThemesDialog() {
  const openDialog = useUiStore((state) => state.openDialog);
  const setDialog = useUiStore((state) => state.setDialog);

  return (
    <Modal
      open={openDialog === 'themes'}
      onOpenChange={(next) => setDialog(next ? 'themes' : null)}
      title="Themes"
      description="Pick a theme, or build one. Themes are stored on this device."
      size="xl"
      bodyClassName="flex min-h-0 flex-col overflow-auto p-4"
    >
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-subtle border-t-accent" />
          </div>
        }
      >
        <ThemeEditor />
      </Suspense>
    </Modal>
  );
}
