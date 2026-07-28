import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import type { ReactNode } from 'react';
import { copyToClipboard } from '@/lib/clipboard';
import { notationsFor, type PathSegment } from '@/lib/path/pathFormatter';
import { cn, truncateMiddle } from '@/lib/utils';
import { toast } from '@/stores/toastStore';
import type { FileFormat } from '@/types/file';

/**
 * "Copy path as…" menu.
 *
 * The notation list is filtered by format — offering XPath for a JSON document
 * would produce a path that resolves nowhere.
 */
export function PathCopyMenu({
  segments,
  format,
  children,
}: {
  segments: readonly PathSegment[];
  format: FileFormat;
  children: ReactNode;
}) {
  const notations = notationsFor(format);

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{children}</DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          onClick={(event) => event.stopPropagation()}
          className="z-[60] min-w-[16rem] rounded-lg border border-prominent bg-elevated p-1 shadow-xl"
        >
          <DropdownMenu.Label className="px-2 py-1 text-[0.6875rem] text-tertiary">
            Copy path as…
          </DropdownMenu.Label>

          {notations.map((notation) => {
            const path = notation.format(segments);
            return (
              <DropdownMenu.Item
                key={notation.id}
                onSelect={async () => {
                  const ok = await copyToClipboard(path);
                  if (ok)
                    toast.success(`Copied ${notation.name.toLowerCase()}.`, { description: path });
                  else toast.error('Could not access the clipboard.');
                }}
                className={cn(
                  'flex cursor-pointer flex-col gap-0.5 rounded-md px-2 py-1.5 outline-none',
                  'data-[highlighted]:bg-hover',
                )}
              >
                <span className="text-xs text-primary">{notation.name}</span>
                <code className="truncate font-mono text-[0.625rem] text-tertiary">
                  {truncateMiddle(path, 44)}
                </code>
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
