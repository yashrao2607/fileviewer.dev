import { useRef, useState } from 'react';
import { useFileLoader } from '@/hooks/useFileLoader';
import { ALLOWED_FETCH_HOSTS } from '@/lib/constants';
import { useUiStore } from '@/stores/uiStore';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

/**
 * Load a file from a remote URL.
 *
 * Only the raw-content hosts on the allow-list are accepted; the input is
 * validated on submit by `fetchTextFromUrl`, and the hint here tells the user
 * what will work before they try.
 */
export function OpenUrlDialog() {
  const openDialog = useUiStore((state) => state.openDialog);
  const setDialog = useUiStore((state) => state.setDialog);
  const isLoading = useUiStore((state) => state.isLoading);
  const { loadFromUrl } = useFileLoader();

  const [url, setUrl] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const close = () => {
    setDialog(null);
    setUrl('');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (url.trim().length === 0) return;

    const id = await loadFromUrl(url.trim());
    if (id) close();
  };

  return (
    <Modal
      open={openDialog === 'open-url'}
      onOpenChange={(next) => !next && close()}
      title="Open from URL"
      description="The file is fetched directly by your browser — nothing passes through a server."
      initialFocusRef={inputRef}
    >
      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-secondary">File URL</span>
          <input
            ref={inputRef}
            type="url"
            required
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://raw.githubusercontent.com/user/repo/main/data.json"
            className="w-full rounded-lg border border-subtle bg-elevated px-3 py-2 font-mono text-xs text-primary outline-none transition-colors focus:border-accent placeholder:text-tertiary"
          />
        </label>

        <p className="text-[0.6875rem] text-tertiary">
          Allowed hosts: {ALLOWED_FETCH_HOSTS.join(', ')}. Other origins block cross-site requests,
          so they cannot be read from the browser.
        </p>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" size="sm" onClick={close}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={isLoading || url.trim().length === 0}
          >
            {isLoading ? 'Loading…' : 'Open'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
