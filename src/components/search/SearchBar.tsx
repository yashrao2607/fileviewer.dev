import { CaseSensitive, ChevronDown, ChevronUp, Layers, Regex, Search, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { useActiveTab } from '@/stores/fileStore';
import { useSearchStore } from '@/stores/searchStore';
import { Tooltip } from '../ui/Tooltip';

/**
 * Unified search bar.
 *
 * `⌘F` searches what is on screen; `⌘⇧F` widens to every view the format
 * supports. One bar for both keeps the controls — match case, regex,
 * navigation — in one place rather than duplicating them per view.
 */
export function SearchBar() {
  const tab = useActiveTab();

  const isOpen = useSearchStore((state) => state.isOpen);
  const crossView = useSearchStore((state) => state.crossView);
  const query = useSearchStore((state) => state.query);
  const matchCase = useSearchStore((state) => state.matchCase);
  const regex = useSearchStore((state) => state.regex);
  const results = useSearchStore((state) => state.results);
  const activeIndex = useSearchStore((state) => state.activeIndex);
  const error = useSearchStore((state) => state.error);
  const isSearching = useSearchStore((state) => state.isSearching);

  const setQuery = useSearchStore((state) => state.setQuery);
  const setMatchCase = useSearchStore((state) => state.setMatchCase);
  const setRegex = useSearchStore((state) => state.setRegex);
  const step = useSearchStore((state) => state.step);
  const close = useSearchStore((state) => state.close);
  const open = useSearchStore((state) => state.open);

  const inputRef = useRef<HTMLInputElement>(null);

  // Focus and select on open, so re-opening lets the user retype immediately.
  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isOpen]);

  if (!isOpen || !tab) return null;

  const status = () => {
    if (error) return error;
    if (isSearching) return 'Searching…';
    if (query.trim().length === 0) return 'Type to search';
    if (results.length === 0) return 'No results';
    return `${activeIndex + 1} of ${results.length}`;
  };

  return (
    <search className="flex h-9 shrink-0 items-center gap-1.5 border-b border-subtle bg-deepest px-2">
      <Search className="h-3.5 w-3.5 shrink-0 text-tertiary" aria-hidden="true" />

      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            step(event.shiftKey ? -1 : 1);
          } else if (event.key === 'Escape') {
            event.preventDefault();
            close();
          }
        }}
        placeholder={crossView ? `Search ${tab.name} across all views…` : `Search in ${tab.name}…`}
        aria-label={crossView ? 'Search across all views' : 'Search in the current view'}
        spellCheck={false}
        autoComplete="off"
        className="min-w-0 flex-1 bg-transparent text-xs text-primary outline-none placeholder:text-tertiary"
      />

      <span
        aria-live="polite"
        className={cn(
          'shrink-0 text-[0.6875rem] tabular-nums',
          error ? 'text-error' : 'text-tertiary',
        )}
      >
        {status()}
      </span>

      <Tooltip content="Match case">
        <button
          type="button"
          onClick={() => setMatchCase(!matchCase)}
          aria-pressed={matchCase}
          aria-label="Match case"
          className={cn(
            'rounded p-1 transition-colors',
            matchCase
              ? 'bg-accent-muted text-accent'
              : 'text-tertiary hover:bg-hover hover:text-primary',
          )}
        >
          <CaseSensitive className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </Tooltip>

      <Tooltip content="Use a regular expression">
        <button
          type="button"
          onClick={() => setRegex(!regex)}
          aria-pressed={regex}
          aria-label="Use a regular expression"
          className={cn(
            'rounded p-1 transition-colors',
            regex
              ? 'bg-accent-muted text-accent'
              : 'text-tertiary hover:bg-hover hover:text-primary',
          )}
        >
          <Regex className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </Tooltip>

      <Tooltip
        content={crossView ? 'Searching every view' : 'Search every view'}
        shortcut="mod+shift+f"
      >
        <button
          type="button"
          onClick={() => open(!crossView)}
          aria-pressed={crossView}
          aria-label="Search across all views"
          className={cn(
            'rounded p-1 transition-colors',
            crossView
              ? 'bg-accent-muted text-accent'
              : 'text-tertiary hover:bg-hover hover:text-primary',
          )}
        >
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </Tooltip>

      <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-subtle" />

      <Tooltip content="Previous match" shortcut="shift+enter">
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={results.length === 0}
          aria-label="Previous match"
          className="rounded p-1 text-tertiary transition-colors hover:bg-hover hover:text-primary disabled:opacity-30"
        >
          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </Tooltip>

      <Tooltip content="Next match" shortcut="enter">
        <button
          type="button"
          onClick={() => step(1)}
          disabled={results.length === 0}
          aria-label="Next match"
          className="rounded p-1 text-tertiary transition-colors hover:bg-hover hover:text-primary disabled:opacity-30"
        >
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </Tooltip>

      <Tooltip content="Close search" shortcut="escape">
        <button
          type="button"
          onClick={close}
          aria-label="Close search"
          className="rounded p-1 text-tertiary transition-colors hover:bg-hover hover:text-primary"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </Tooltip>
    </search>
  );
}
