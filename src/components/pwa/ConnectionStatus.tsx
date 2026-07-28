import { Download, RefreshCw, WifiOff, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useServiceWorker } from '@/hooks/useServiceWorker';
import { Button } from '../ui/Button';

/**
 * Offline notice.
 *
 * Deliberately reassuring rather than alarming: losing the network costs this
 * app nothing except opening a file from a URL, and a red error bar would tell
 * the user the opposite of the truth.
 */
export function OfflineBanner() {
  const { isOnline } = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 border-b border-warning/30 bg-warning/10 px-4 py-1.5 text-xs text-warning"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      You are offline. Everything still works — your files never needed the network anyway.
    </div>
  );
}

/** Prompt to activate a newly downloaded version. */
export function UpdatePrompt() {
  const { updateAvailable, applyUpdate } = useServiceWorker();
  const [dismissed, setDismissed] = useState(false);

  if (!updateAvailable || dismissed) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-[70] flex max-w-xs items-start gap-3 rounded-lg border border-subtle bg-elevated p-3 shadow-xl"
    >
      <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-primary">A new version of fileview.dev is ready.</p>
        <p className="mt-0.5 text-[11px] text-tertiary">
          Reloading applies it. Open files are not saved anywhere, so save anything you need first.
        </p>
        <div className="mt-2 flex gap-2">
          <Button size="sm" variant="primary" onClick={applyUpdate}>
            Reload
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDismissed(true)}>
            Later
          </Button>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss update notice"
        className="rounded p-0.5 text-tertiary hover:bg-hover hover:text-primary"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Install-to-home-screen prompt.
 *
 * The browser only fires `beforeinstallprompt` when the app already qualifies,
 * so this button appears exactly when it will work — and capturing the event
 * lets it be offered at a sensible moment rather than as a browser-chrome
 * banner the user has learned to dismiss.
 */
export function InstallPrompt() {
  const [event, setEvent] = useState<InstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handler = (incoming: Event) => {
      incoming.preventDefault();
      setEvent(incoming as InstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', () => setEvent(null));

    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!event || dismissed) return null;

  return (
    <Button
      size="sm"
      variant="ghost"
      onClick={async () => {
        await event.prompt();
        const choice = await event.userChoice;
        // The event can only be used once; keeping it would give a dead button.
        setEvent(null);
        if (choice.outcome === 'dismissed') setDismissed(true);
      }}
    >
      <Download className="h-3.5 w-3.5" />
      Install
    </Button>
  );
}
