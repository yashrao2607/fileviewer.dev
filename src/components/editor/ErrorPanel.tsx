import { AlertTriangle, CircleAlert, Info, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { goToPosition } from '@/lib/actions/editorActions';
import { allDiagnostics } from '@/lib/analysis/analyzeDocument';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/stores/editorStore';
import { useActiveTab } from '@/stores/fileStore';
import type { ValidationError, ValidationSeverity } from '@/types/file';

const ICONS = {
  error: CircleAlert,
  warning: AlertTriangle,
  info: Info,
} as const;

const COLORS: Record<ValidationSeverity, string> = {
  error: 'text-error',
  warning: 'text-warning',
  info: 'text-info',
};

type Filter = 'all' | 'error' | 'warning';

/** Beyond this the list stops being scannable and starts being a wall. */
const MAX_VISIBLE = 50;

/**
 * Dockable diagnostics list.
 *
 * The squiggles say *where*; this says *what*, all at once, with click-to-
 * navigate. Implemented as a listbox so Up/Down move through problems without
 * the mouse — the same way a compiler error list works in an IDE.
 */
export function ErrorPanel() {
  const tab = useActiveTab();
  const open = useEditorStore((state) => state.errorPanelOpen);
  const setOpen = useEditorStore((state) => state.setErrorPanelOpen);

  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState(0);

  const diagnostics = useMemo(() => allDiagnostics(tab?.parseResult), [tab?.parseResult]);

  const visible = useMemo(() => {
    const filtered = filter === 'all' ? diagnostics : diagnostics.filter((d) => d.type === filter);
    return filtered.slice(0, MAX_VISIBLE);
  }, [diagnostics, filter]);

  const counts = useMemo(
    () => ({
      error: diagnostics.filter((d) => d.type === 'error').length,
      warning: diagnostics.filter((d) => d.type === 'warning').length,
      info: diagnostics.filter((d) => d.type === 'info').length,
    }),
    [diagnostics],
  );

  // A stale selection after the list changes would highlight nothing. Reset on
  // the list itself, not its length: a same-length list can be entirely
  // different content after an edit.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `visible` is the trigger, not a read
  useEffect(() => setSelected(0), [visible]);

  // Nothing to show and nothing to explain — close rather than showing a
  // permanently empty panel.
  useEffect(() => {
    if (open && diagnostics.length === 0) setOpen(false);
  }, [open, diagnostics.length, setOpen]);

  if (!open || !tab || diagnostics.length === 0) return null;

  const navigate = (diagnostic: ValidationError) => {
    goToPosition(diagnostic.line, diagnostic.column);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelected((index) => Math.min(index + 1, visible.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelected((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const diagnostic = visible[selected];
      if (diagnostic) navigate(diagnostic);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    }
  };

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: diagnostics.length },
    { id: 'error', label: 'Errors', count: counts.error },
    { id: 'warning', label: 'Warnings', count: counts.warning },
  ];

  return (
    <section
      aria-label="Problems"
      className="flex max-h-56 shrink-0 flex-col border-t border-subtle bg-deepest"
    >
      <div className="flex h-8 shrink-0 items-center gap-2 border-b border-subtle px-3">
        <h2 className="text-[0.6875rem] font-semibold tracking-wider text-tertiary uppercase">
          Problems
        </h2>

        <div className="flex items-center gap-0.5">
          {filters.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => setFilter(entry.id)}
              aria-pressed={filter === entry.id}
              aria-label={`Show ${entry.label.toLowerCase()} (${entry.count})`}
              disabled={entry.count === 0 && entry.id !== 'all'}
              className={cn(
                'rounded px-1.5 py-0.5 text-[0.6875rem] transition-colors',
                'disabled:opacity-40',
                filter === entry.id
                  ? 'bg-accent-muted text-accent'
                  : 'text-tertiary hover:bg-hover hover:text-secondary',
              )}
            >
              {entry.label} {entry.count}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close problems panel"
          className="ml-auto rounded p-1 text-tertiary transition-colors hover:bg-hover hover:text-primary"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div
        role="listbox"
        aria-label="Problem list"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className="min-h-0 flex-1 overflow-y-auto py-1 outline-none"
      >
        {visible.map((diagnostic, index) => {
          const Icon = ICONS[diagnostic.type];
          const isSelected = index === selected;

          return (
            <button
              // Diagnostics have no id; position plus location is their identity.
              key={`${diagnostic.line}:${diagnostic.column}:${diagnostic.code ?? index}`}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => {
                setSelected(index);
                navigate(diagnostic);
              }}
              className={cn(
                'flex w-full items-start gap-2 px-3 py-1 text-left text-xs',
                'transition-colors',
                isSelected ? 'bg-accent-muted' : 'hover:bg-hover',
              )}
            >
              <Icon
                className={cn('mt-0.5 h-3 w-3 shrink-0', COLORS[diagnostic.type])}
                aria-hidden="true"
              />
              <span className="shrink-0 font-mono text-[0.6875rem] text-tertiary tabular-nums">
                {diagnostic.line}:{diagnostic.column}
              </span>
              <span className="min-w-0 flex-1 text-secondary">{diagnostic.message}</span>
              {diagnostic.code && (
                <span className="shrink-0 font-mono text-[0.625rem] text-tertiary">
                  {diagnostic.code}
                </span>
              )}
            </button>
          );
        })}

        {diagnostics.length > MAX_VISIBLE && (
          <p className="px-3 py-2 text-[0.6875rem] text-tertiary">
            Showing the first {MAX_VISIBLE} of {diagnostics.length} problems.
          </p>
        )}
      </div>
    </section>
  );
}
