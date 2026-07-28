import { SHORTCUT_REFERENCE, type ShortcutReferenceEntry } from '@/hooks/useGlobalShortcuts';
import { useUiStore } from '@/stores/uiStore';
import { Kbd } from '../ui/Kbd';
import { Modal } from '../ui/Modal';

/**
 * Keyboard shortcut reference.
 * Generated from the same table the shortcuts are registered from, so the two
 * can never drift apart.
 */
export function ShortcutsDialog() {
  const openDialog = useUiStore((state) => state.openDialog);
  const setDialog = useUiStore((state) => state.setDialog);

  const groups = SHORTCUT_REFERENCE.reduce<Record<string, ShortcutReferenceEntry[]>>(
    (accumulator, entry) => {
      const list = accumulator[entry.group] ?? [];
      list.push(entry);
      accumulator[entry.group] = list;
      return accumulator;
    },
    {},
  );

  return (
    <Modal
      open={openDialog === 'shortcuts'}
      onOpenChange={(next) => !next && setDialog(null)}
      title="Keyboard shortcuts"
      size="lg"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {Object.entries(groups).map(([group, entries]) => (
          <section key={group}>
            <h3 className="mb-2 text-[0.6875rem] font-semibold tracking-wider text-tertiary uppercase">
              {group}
            </h3>
            <ul className="space-y-1.5">
              {entries.map((entry) => (
                <li key={entry.binding} className="flex items-center justify-between gap-3">
                  <span className="text-xs text-secondary">{entry.description}</span>
                  <Kbd shortcut={entry.binding} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  );
}
