import { cn, formatShortcut, isMacPlatform } from '@/lib/utils';

/**
 * Renders a keyboard shortcut for the current platform.
 *
 * The accessible name comes from a visually hidden text node rather than an
 * `aria-label`, because a plain `<span>` has no role that supports labelling.
 * The visible `<kbd>` elements are hidden from assistive technology so the
 * shortcut is announced once, as readable words, instead of key by key.
 */
export function Kbd({ shortcut, className }: { shortcut: string; className?: string }) {
  const mac = isMacPlatform();
  const keys = shortcut.split('+').map((part) => formatShortcut(part));
  const label = keys.join(mac ? ' ' : ' + ');

  return (
    <span className={cn('inline-flex items-center gap-0.5', className)}>
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="inline-flex items-center gap-0.5">
        {keys.map((key, index) => (
          <kbd
            // biome-ignore lint/suspicious/noArrayIndexKey: shortcut parts are positional, never reordered, and may repeat — position is the identity
            key={`${index}-${key}`}
            className={cn(
              'inline-flex h-[1.125rem] min-w-[1.125rem] items-center justify-center',
              'rounded border border-subtle bg-elevated px-1',
              'font-mono text-[0.625rem] leading-none text-tertiary',
            )}
          >
            {key}
          </kbd>
        ))}
      </span>
    </span>
  );
}
