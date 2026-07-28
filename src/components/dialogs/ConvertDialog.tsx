import { lazy, Suspense } from 'react';
import { useFileStore } from '@/stores/fileStore';
import { useUiStore } from '@/stores/uiStore';
import { Modal } from '../ui/Modal';

// The panel pulls in a second Monaco instance and every serialiser; none of
// that should land before the user asks to convert something.
const ConversionPanel = lazy(() =>
  import('../conversion/ConversionPanel').then((module) => ({ default: module.ConversionPanel })),
);

export function ConvertDialog() {
  const openDialog = useUiStore((state) => state.openDialog);
  const setDialog = useUiStore((state) => state.setDialog);

  const tabs = useFileStore((state) => state.tabs);
  const activeTabId = useFileStore((state) => state.activeTabId);
  const tab = tabs.find((entry) => entry.id === activeTabId) ?? null;

  const open = openDialog === 'convert' && tab !== null;

  return (
    <Modal
      open={open}
      onOpenChange={(next) => setDialog(next ? 'convert' : null)}
      title="Convert format"
      description={tab ? `Converting ${tab.name}. Nothing leaves your browser.` : undefined}
      size="xl"
      bodyClassName="flex min-h-0 flex-col"
    >
      {tab && (
        <Suspense
          fallback={
            <div className="flex h-full items-center justify-center">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-subtle border-t-accent" />
            </div>
          }
        >
          <ConversionPanel tab={tab} onClose={() => setDialog(null)} />
        </Suspense>
      )}
    </Modal>
  );
}
