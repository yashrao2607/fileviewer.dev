import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Merge conditional class names, resolving conflicting Tailwind utilities. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Trailing-edge debounce with a `cancel` handle so React effects can clean up.
 */
export function debounce<A extends unknown[]>(
  fn: (...args: A) => void,
  waitMs: number,
): ((...args: A) => void) & { cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const debounced = (...args: A): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      fn(...args);
    }, waitMs);
  };

  debounced.cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };

  return debounced;
}

/** Clamp `value` into the inclusive range [min, max]. */
export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(Math.max(value, min), max);
}

/**
 * A collision-resistant id. Prefers `crypto.randomUUID` and degrades on
 * browsers that only expose it in secure contexts.
 */
export function createId(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj?.randomUUID) return cryptoObj.randomUUID();
  if (cryptoObj?.getRandomValues) {
    const bytes = cryptoObj.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `id-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

/** True when running on a macOS-like platform (⌘ instead of Ctrl). */
export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ??
    navigator.platform ??
    '';
  return /mac|iphone|ipad|ipod/i.test(`${platform} ${navigator.userAgent}`);
}

/**
 * Render a shortcut descriptor (`mod+shift+f`) for the current platform.
 * `mod` resolves to ⌘ on macOS and Ctrl elsewhere.
 */
export function formatShortcut(shortcut: string): string {
  const mac = isMacPlatform();
  const symbols: Record<string, string> = {
    mod: mac ? '⌘' : 'Ctrl',
    meta: mac ? '⌘' : 'Win',
    ctrl: mac ? '⌃' : 'Ctrl',
    alt: mac ? '⌥' : 'Alt',
    shift: mac ? '⇧' : 'Shift',
    enter: '↵',
    escape: 'Esc',
    arrowup: '↑',
    arrowdown: '↓',
    backspace: '⌫',
  };

  return shortcut
    .split('+')
    .map((part) => {
      const key = part.toLowerCase();
      return symbols[key] ?? (key.length === 1 ? key.toUpperCase() : part);
    })
    .join(mac ? '' : '+');
}

/** Escape a string for safe use inside a regular expression. */
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Truncate in the middle, keeping the extension visible: `verylo…name.json`. */
export function truncateMiddle(value: string, maxLength: number): string {
  if (value.length <= maxLength) return value;
  const keep = maxLength - 1;
  const head = Math.ceil(keep / 2);
  const tail = Math.floor(keep / 2);
  return `${value.slice(0, head)}…${value.slice(value.length - tail)}`;
}
