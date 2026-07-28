import { useEffect, useRef } from 'react';
import { isTypingTarget, matchesShortcut, parseShortcut } from '@/lib/keyboard';

export interface ShortcutOptions {
  /**
   * `global`   — fires anywhere, including inside the editor (⌘K, ⌘S, Escape).
   * `app`      — suppressed while the user is typing (the default).
   * `editor`   — only fires while focus is inside the editor.
   */
  scope?: 'global' | 'app' | 'editor';
  /** Skip registration without breaking the hook order. */
  enabled?: boolean;
  /** Call `preventDefault` when the shortcut fires. Defaults to true. */
  preventDefault?: boolean;
}

/**
 * Bind one or more key combinations to a handler.
 *
 * The handler is held in a ref so callers can pass an inline closure without
 * re-registering the listener on every render.
 */
export function useKeyboard(
  bindings: string | string[],
  handler: (event: KeyboardEvent) => void,
  options: ShortcutOptions = {},
): void {
  const { scope = 'app', enabled = true, preventDefault = true } = options;

  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  // Stable dependency for the effect: the joined binding list.
  const bindingKey = Array.isArray(bindings) ? bindings.join('|') : bindings;

  useEffect(() => {
    if (!enabled) return;

    const parsed = bindingKey.split('|').map(parseShortcut);

    const onKeyDown = (event: KeyboardEvent) => {
      if (!parsed.some((shortcut) => matchesShortcut(event, shortcut))) return;

      const typing = isTypingTarget(event.target);
      if (scope === 'app' && typing) return;
      if (scope === 'editor' && !typing) return;

      if (preventDefault) event.preventDefault();
      handlerRef.current(event);
    };

    // Capture phase so overlays and the editor cannot swallow global bindings.
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [bindingKey, enabled, scope, preventDefault]);
}
