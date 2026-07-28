import { isMacPlatform } from './utils';

export interface ParsedShortcut {
  key: string;
  ctrl: boolean;
  meta: boolean;
  shift: boolean;
  alt: boolean;
  /** True when the binding used the platform-agnostic `mod` modifier. */
  usesMod: boolean;
}

/**
 * Parse a binding string such as `mod+shift+f` into its parts.
 *
 * `mod` maps to ⌘ on macOS and Ctrl elsewhere — the single most common source
 * of cross-platform shortcut bugs, so it is normalised in one place.
 */
export function parseShortcut(binding: string): ParsedShortcut {
  const parts = binding
    .toLowerCase()
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean);

  const parsed: ParsedShortcut = {
    key: '',
    ctrl: false,
    meta: false,
    shift: false,
    alt: false,
    usesMod: false,
  };

  const mac = isMacPlatform();

  for (const part of parts) {
    switch (part) {
      case 'mod':
        parsed.usesMod = true;
        if (mac) parsed.meta = true;
        else parsed.ctrl = true;
        break;
      case 'ctrl':
      case 'control':
        parsed.ctrl = true;
        break;
      case 'cmd':
      case 'meta':
      case 'command':
        parsed.meta = true;
        break;
      case 'shift':
        parsed.shift = true;
        break;
      case 'alt':
      case 'option':
        parsed.alt = true;
        break;
      default:
        parsed.key = part;
    }
  }

  return parsed;
}

/**
 * Normalise `KeyboardEvent.key` for comparison.
 * Uses `code` for digits so that Shift+1 ("!") still matches a "1" binding.
 */
export function normalizeEventKey(event: KeyboardEvent): string {
  const digit = /^Digit(\d)$/.exec(event.code);
  if (digit?.[1]) return digit[1];

  // Physical key, not the produced character: Alt+R emits '®' on macOS and a
  // different letter entirely on non-QWERTY layouts, neither of which should
  // stop a shortcut from firing.
  const letter = /^Key([A-Z])$/.exec(event.code);
  if (letter?.[1]) return letter[1].toLowerCase();

  const key = event.key;
  // Named aliases for keys a binding string cannot contain literally.
  if (key === ' ') return 'space';
  if (key === '\\') return 'backslash';
  return key.toLowerCase();
}

export function matchesShortcut(event: KeyboardEvent, shortcut: ParsedShortcut): boolean {
  return (
    normalizeEventKey(event) === shortcut.key &&
    event.ctrlKey === shortcut.ctrl &&
    event.metaKey === shortcut.meta &&
    event.shiftKey === shortcut.shift &&
    event.altKey === shortcut.alt
  );
}

/**
 * True when the event originated in a text-entry surface.
 *
 * Monaco renders its own hidden textarea, so typing in the editor must not
 * trigger single-key app shortcuts.
 */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;

  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;

  // `closest` rather than `isContentEditable`: it covers descendants of an
  // editable host the same way, and unlike the computed property it does not
  // depend on a layout engine, so it behaves identically under test.
  return (
    target.closest(
      '[contenteditable=""], [contenteditable="true"], .monaco-editor, [data-shortcuts="off"]',
    ) !== null
  );
}
