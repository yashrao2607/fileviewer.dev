import { useMemo, useRef, useState } from 'react';
import { useFileLoader } from '@/hooks/useFileLoader';
import { FORMATS } from '@/lib/constants';
import { detectFormat } from '@/lib/formats/detectFormat';
import { useUiStore } from '@/stores/uiStore';
import type { FileFormat } from '@/types/file';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

/**
 * Open pasted text.
 *
 * The textarea only ever yields plain text — HTML pasted from a page arrives
 * inert, which is the mitigation for "XSS via clipboard paste" (plan 1.6.3).
 */
export function PasteDialog() {
  const openDialog = useUiStore((state) => state.openDialog);
  const setDialog = useUiStore((state) => state.setDialog);
  const { loadFromText } = useFileLoader();

  const [content, setContent] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [override, setOverride] = useState<FileFormat | 'auto'>('auto');

  const detected = useMemo(
    () => (content.trim().length > 0 ? detectFormat('', content) : null),
    [content],
  );

  const close = () => {
    setDialog(null);
    setContent('');
    setOverride('auto');
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const format = override === 'auto' ? undefined : override;
    const id = loadFromText(content, undefined, format);
    if (id) close();
  };

  return (
    <Modal
      open={openDialog === 'paste'}
      onOpenChange={(next) => !next && close()}
      title="Paste content"
      description="Paste any JSON, YAML, XML, CSV or Markdown. The format is detected automatically."
      size="lg"
      initialFocusRef={textareaRef}
    >
      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="sr-only">Content to open</span>
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            rows={12}
            spellCheck={false}
            placeholder={'{\n  "paste": "anything here"\n}'}
            className="w-full resize-y rounded-lg border border-subtle bg-elevated px-3 py-2 font-mono text-xs leading-relaxed text-primary outline-none transition-colors focus:border-accent placeholder:text-tertiary"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-secondary">
            Format
            <select
              value={override}
              onChange={(event) => setOverride(event.target.value as FileFormat | 'auto')}
              className="rounded-md border border-subtle bg-elevated px-2 py-1 text-xs text-primary outline-none focus:border-accent"
            >
              <option value="auto">
                Auto-detect
                {detected ? ` (${FORMATS[detected.format].label})` : ''}
              </option>
              {Object.values(FORMATS).map((format) => (
                <option key={format.id} value={format.id}>
                  {format.label}
                </option>
              ))}
            </select>
          </label>

          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={close}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={content.trim().length === 0}
            >
              Open
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
