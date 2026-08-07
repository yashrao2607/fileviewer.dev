import { Download, HardDrive, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { downloadText } from '@/lib/download';
import { requestPersistence, type StorageState, storageState } from '@/lib/storage/durableStorage';
import { exportWorkspace, importWorkspace, workspaceFilename } from '@/lib/storage/workspace';
import {
  disableSync,
  enableSync,
  forgetRemoteData,
  type SyncState,
  subscribeToSync,
  syncAvailable,
} from '@/lib/sync/syncService';
import { toast } from '@/stores/toastStore';

/** Bytes as something a person can read. */
function readableSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Storage, made visible.
 *
 * The durability work is invisible by nature — it either quietly holds a user's
 * settings for a year or it quietly does not, and they only find out at the
 * worst moment. This panel says which is true right now, and offers the one
 * thing that survives anything: a file the user keeps.
 *
 * Persistence is shown rather than merely requested because a refusal is
 * permanent in some browsers, and someone who understands what is being asked
 * can grant it deliberately where a reflexive dismissal already cost them.
 */
export function StorageSection() {
  const [state, setState] = useState<StorageState | null>(null);
  const [sync, setSync] = useState<SyncState>({ enabled: false, status: 'idle', error: null });
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    void storageState().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => subscribeToSync(setSync), []);

  const onToggleSync = async (next: boolean) => {
    setBusy(true);

    if (!next) {
      await disableSync();
      setBusy(false);
      toast.success('Syncing turned off. Your data stays on the server until you delete it.');
      return;
    }

    const result = await enableSync();
    setBusy(false);

    if (!result.ok) {
      toast.error(result.error ?? 'Could not start syncing.');
      return;
    }

    // A merge changed what is in storage, and Zustand read the old values when
    // the stores were built — so the running app is showing something stale.
    if (result.reload) {
      toast.success('Found your settings from another device. Reloading…');
      setTimeout(() => window.location.reload(), 900);
    } else {
      toast.success('Syncing on. Your preferences will follow you to other devices.');
    }
  };

  const onForget = async () => {
    setBusy(true);
    const deleted = await forgetRemoteData();
    setBusy(false);
    if (deleted) toast.success('Deleted everything stored for you and turned syncing off.');
    else toast.error('Could not delete the stored copy. Try again later.');
  };

  const onRequestPersistence = async () => {
    setBusy(true);
    const granted = await requestPersistence();
    setState(await storageState());
    setBusy(false);

    if (granted) toast.success('Your saved work is now protected from automatic clearing.');
    // A refusal is the browser's decision and is often remembered, so the
    // honest thing is to say so rather than invite a second attempt.
    else
      toast.error(
        'The browser declined. Your work is still saved, but may be cleared if space runs low.',
      );
  };

  const onExport = async () => {
    setBusy(true);
    try {
      const workspace = await exportWorkspace();
      downloadText(workspaceFilename(), JSON.stringify(workspace, null, 2), 'application/json');
      toast.success('Workspace exported.');
    } catch {
      toast.error('Could not export your workspace.');
    } finally {
      setBusy(false);
    }
  };

  const onImport = async (file: File) => {
    setBusy(true);
    try {
      const result = await importWorkspace(await file.text());
      const skipped = result.skipped.length > 0 ? `, ${result.skipped.length} entry skipped` : '';
      toast.success(
        `Restored ${result.restored.length} item${result.restored.length === 1 ? '' : 's'}${skipped}. Reloading…`,
      );
      // Zustand reads persisted state when a store is created, so the running
      // stores hold the old values until the page is rebuilt.
      setTimeout(() => window.location.reload(), 900);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not read that file.');
      setBusy(false);
    }
  };

  const persisted = state?.persisted === true;

  return (
    <section className="pt-2">
      <h3 className="pb-1 text-[0.6875rem] font-semibold tracking-wider text-tertiary uppercase">
        Storage
      </h3>

      <div className="flex items-start gap-2 py-2.5">
        {persisted ? (
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        ) : (
          <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-primary">
            {state === null
              ? 'Checking storage…'
              : persisted
                ? 'Your saved work is protected'
                : 'Your saved work could be cleared automatically'}
          </p>
          <p className="mt-0.5 text-[0.6875rem] text-tertiary">
            {persisted
              ? 'This browser has agreed not to clear your settings, themes, schemas and saved queries to reclaim space.'
              : 'Browsers clear storage for sites you have not visited recently — Safari after about a week. Granting permission prevents that.'}
            {state?.usage != null && ` Currently using ${readableSize(state.usage)}.`}
          </p>

          {state !== null && !persisted && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onRequestPersistence()}
              className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-subtle px-2.5 py-1 text-[0.6875rem] text-secondary transition-colors hover:border-prominent hover:bg-hover hover:text-primary disabled:opacity-50"
            >
              Keep my work
            </button>
          )}
        </div>
      </div>

      {syncAvailable() && (
        <div className="py-2.5">
          <label className="flex cursor-pointer items-start gap-2">
            <input
              type="checkbox"
              checked={sync.enabled}
              disabled={busy}
              onChange={(event) => void onToggleSync(event.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--accent)]"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium text-primary">
                Sync across my devices
                {sync.enabled && sync.status !== 'idle' && (
                  <span className="ml-1.5 font-normal text-tertiary">
                    {sync.status === 'syncing'
                      ? '· saving'
                      : sync.status === 'offline'
                        ? '· offline, will retry'
                        : sync.status === 'failed'
                          ? '· could not save, retrying'
                          : '· pending'}
                  </span>
                )}
              </span>
              <span className="mt-0.5 block text-[0.6875rem] text-tertiary">
                Off by default. When on, your preferences, themes, saved schemas and saved queries
                are stored so another device can pick them up. Your files are never sent — not their
                contents and not their names. No account or email is required.
              </span>
            </span>
          </label>

          {sync.error && <p className="mt-1.5 text-[0.6875rem] text-red-400">{sync.error}</p>}

          {sync.enabled && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onForget()}
              className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-subtle px-2.5 py-1 text-[0.6875rem] text-secondary transition-colors hover:border-red-500/60 hover:bg-hover hover:text-primary disabled:opacity-50"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              Delete my synced data
            </button>
          )}
        </div>
      )}

      <div className="py-2.5">
        <p className="text-xs font-medium text-primary">Back up your workspace</p>
        <p className="mt-0.5 text-[0.6875rem] text-tertiary">
          Your settings, themes, saved schemas and saved queries as one file. Nothing about the
          files you have opened is included. This is the only copy that survives a new machine or a
          browser you clear on purpose.
        </p>

        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void onExport()}
            className="inline-flex items-center gap-1.5 rounded-md border border-subtle px-2.5 py-1 text-[0.6875rem] text-secondary transition-colors hover:border-prominent hover:bg-hover hover:text-primary disabled:opacity-50"
          >
            <Download className="h-3 w-3" aria-hidden="true" />
            Export
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => fileInput.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border border-subtle px-2.5 py-1 text-[0.6875rem] text-secondary transition-colors hover:border-prominent hover:bg-hover hover:text-primary disabled:opacity-50"
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            Import
          </button>

          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              // Reset first: choosing the same file twice must fire again.
              event.target.value = '';
              if (file) void onImport(file);
            }}
          />
        </div>
      </div>
    </section>
  );
}
