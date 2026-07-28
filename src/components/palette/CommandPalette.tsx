import * as Dialog from '@radix-ui/react-dialog';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import { FileText, Search } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFileLoader } from '@/hooks/useFileLoader';
import { useReducedMotion } from '@/hooks/useTheme';
import { appEvents } from '@/lib/events/eventBus';
import { fuzzySearch } from '@/lib/fuzzySearch';
import { cn } from '@/lib/utils';
import { useFileStore } from '@/stores/fileStore';
import { useUiStore } from '@/stores/uiStore';
import type { PaletteGroup, PaletteResult } from '@/types/palette';
import { PaletteItem } from './PaletteItem';
import { buildPaletteActions, enabledActions, refocusEditor } from './paletteActions';

const GROUP_ORDER: PaletteGroup[] = ['Recent', 'File', 'Editor', 'View', 'Export', 'Settings'];

interface CommandPaletteProps {
  onBrowse: () => void;
}

/**
 * ⌘K command palette.
 *
 * Built on Radix Dialog for the accessibility contract (focus trap, Escape,
 * scroll lock, restore focus). The list follows the ARIA combobox/listbox
 * pattern: focus stays in the input while `aria-activedescendant` tracks the
 * highlighted option.
 */
export function CommandPalette({ onBrowse }: CommandPaletteProps) {
  const open = useUiStore((state) => state.paletteOpen);
  const setPaletteOpen = useUiStore((state) => state.setPaletteOpen);

  const tabs = useFileStore((state) => state.tabs);
  const setActiveTab = useFileStore((state) => state.setActiveTab);
  const { loadSample } = useFileLoader();
  const reduced = useReducedMotion();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const actions = useMemo(
    () => buildPaletteActions({ openFilePicker: onBrowse, loadSample }),
    [loadSample, onBrowse],
  );

  /** Open tabs, offered as "Recent" entries so ⌘K doubles as a file switcher. */
  const fileResults = useMemo<PaletteResult[]>(
    () =>
      tabs.map((tab) => ({
        id: `file-${tab.id}`,
        type: 'file' as const,
        label: tab.name,
        description: tab.path ?? `Open ${tab.format.toUpperCase()} file`,
        group: 'Recent' as const,
        icon: FileText,
        run: () => setActiveTab(tab.id),
      })),
    [setActiveTab, tabs],
  );

  const results = useMemo(() => {
    // `enabled` predicates read live store state, so the applicable set is
    // recomputed whenever the palette opens rather than cached across sessions.
    // Referencing `open` here is what ties the two together.
    void open;

    const actionResults: PaletteResult[] = enabledActions(actions).map((action) => ({
      id: action.id,
      type: 'action' as const,
      label: action.label,
      ...(action.description !== undefined ? { description: action.description } : {}),
      group: action.group,
      ...(action.icon !== undefined ? { icon: action.icon } : {}),
      ...(action.shortcut !== undefined ? { shortcut: action.shortcut } : {}),
      // Keywords widen the fuzzy net without appearing in the label.
      keywords: action.keywords?.join(' ') ?? '',
      run: action.run,
    }));

    const candidates = [...fileResults, ...actionResults];

    const matches = fuzzySearch(candidates, query, {
      keys: [
        { name: 'label', weight: 0.6 },
        { name: 'keywords', weight: 0.25 },
        { name: 'description', weight: 0.15 },
      ],
      limit: 30,
    });

    const ranked = matches.map(({ item, indices }) => ({ ...item, matchedIndices: indices }));

    // With no query the list is a browsable menu, so group order wins over score.
    if (query.trim().length === 0) {
      return [...ranked].sort(
        (a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group),
      );
    }
    return ranked;
  }, [actions, fileResults, open, query]);

  // Editing the query resets the highlight to the top result. Done here rather
  // than in an effect so the state change happens in the same event as the edit.
  const handleQueryChange = useCallback((value: string) => {
    setQuery(value);
    setSelectedIndex(0);
  }, []);

  // Reset the query each time it opens so ⌘K always starts clean.
  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open]);

  const execute = useCallback(
    (item: PaletteResult) => {
      setPaletteOpen(false);
      appEvents.emit({ type: 'palette:action', actionId: item.id });
      // Let the dialog finish closing before the action moves focus.
      queueMicrotask(() => {
        void item.run();
      });
    },
    [setPaletteOpen],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      switch (event.key) {
        case 'ArrowDown':
          event.preventDefault();
          setSelectedIndex((index) => (results.length === 0 ? 0 : (index + 1) % results.length));
          break;
        case 'ArrowUp':
          event.preventDefault();
          setSelectedIndex((index) =>
            results.length === 0 ? 0 : (index - 1 + results.length) % results.length,
          );
          break;
        case 'Home':
          event.preventDefault();
          setSelectedIndex(0);
          break;
        case 'End':
          event.preventDefault();
          setSelectedIndex(Math.max(0, results.length - 1));
          break;
        case 'Enter': {
          event.preventDefault();
          const item = results[selectedIndex];
          if (item) execute(item);
          break;
        }
        default:
          break;
      }
    },
    [execute, results, selectedIndex],
  );

  const selected = results[selectedIndex];

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setPaletteOpen(next);
        if (!next) refocusEditor();
      }}
    >
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0.01 : 0.15 }}
                className="fixed inset-0 z-[50] bg-deepest/70 backdrop-blur-sm"
              />
            </Dialog.Overlay>

            <Dialog.Content
              asChild
              aria-describedby={undefined}
              onOpenAutoFocus={(event) => {
                // Radix would focus the first tabbable node; the palette must
                // land on its search input so typing works immediately.
                event.preventDefault();
                inputRef.current?.focus();
              }}
            >
              <motion.div
                initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -12 }}
                animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -12 }}
                transition={
                  reduced ? { duration: 0.01 } : { type: 'spring', damping: 26, stiffness: 320 }
                }
                className={cn(
                  'fixed top-[15vh] left-1/2 z-[50] w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2',
                  'overflow-hidden rounded-xl border border-prominent bg-surface shadow-xl',
                )}
              >
                <VisuallyHidden asChild>
                  <Dialog.Title>Command palette</Dialog.Title>
                </VisuallyHidden>

                <div className="flex items-center gap-3 border-b border-subtle px-4 py-3">
                  <Search className="h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
                  <input
                    ref={inputRef}
                    type="text"
                    role="combobox"
                    aria-expanded="true"
                    aria-controls="palette-results"
                    aria-autocomplete="list"
                    {...(selected
                      ? { 'aria-activedescendant': `palette-item-${selected.id}` }
                      : {})}
                    aria-label="Search files and actions"
                    value={query}
                    onChange={(event) => handleQueryChange(event.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Search files and actions…"
                    spellCheck={false}
                    autoComplete="off"
                    className="flex-1 bg-transparent text-sm text-primary outline-none placeholder:text-tertiary"
                  />
                  <kbd className="rounded border border-subtle bg-elevated px-1.5 py-0.5 font-mono text-[0.625rem] text-tertiary">
                    ESC
                  </kbd>
                </div>

                <div
                  ref={listRef}
                  id="palette-results"
                  role="listbox"
                  aria-label="Results"
                  className="max-h-[min(24rem,50vh)] overflow-y-auto py-1"
                >
                  {results.length === 0 ? (
                    <p className="px-4 py-10 text-center text-sm text-tertiary">
                      No results for “{query}”
                    </p>
                  ) : (
                    results.map((item, index) => (
                      <PaletteItem
                        key={item.id}
                        item={item}
                        isSelected={index === selectedIndex}
                        onSelect={() => execute(item)}
                        onHover={() => setSelectedIndex(index)}
                      />
                    ))
                  )}
                </div>

                <div className="flex items-center gap-4 border-t border-subtle bg-elevated px-4 py-2 text-[0.6875rem] text-tertiary">
                  <span>↑↓ Navigate</span>
                  <span>↵ Select</span>
                  <span>Esc Close</span>
                  <span className="ml-auto">
                    {results.length} result{results.length === 1 ? '' : 's'}
                  </span>
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
