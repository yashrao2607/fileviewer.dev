import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react';
import type { SchemaValidationResult } from '@/lib/schema/schemaEngine';
import { cn } from '@/lib/utils';

interface SchemaResultsPanelProps {
  result: SchemaValidationResult | null;
  isValidating: boolean;
  onSelectError: (line: number, column: number) => void;
}

/** Error list, grouped by the keyword that failed. */
export function SchemaResultsPanel({
  result,
  isValidating,
  onSelectError,
}: SchemaResultsPanelProps) {
  if (isValidating) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-subtle border-t-accent" />
      </div>
    );
  }

  if (!result) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center">
        <p className="max-w-xs text-sm text-tertiary">
          Paste or generate a schema, then click Validate.
        </p>
      </div>
    );
  }

  if (result.fatal) {
    return (
      <div className="flex h-full items-start gap-2 p-4">
        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
        <p className="text-sm text-error">{result.fatal}</p>
      </div>
    );
  }

  if (result.valid && result.errors.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
        <CircleCheck className="h-6 w-6 text-success" aria-hidden="true" />
        <p className="text-sm text-success">The document matches the schema.</p>
        <p className="text-xs text-tertiary tabular-nums">
          Validated in {result.performance.totalMs.toFixed(0)}ms
        </p>
      </div>
    );
  }

  const categories = Object.entries(result.summary.errorCategories).sort(([, a], [, b]) => b - a);

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-subtle px-3 py-2 text-xs">
        <span className="flex items-center gap-1.5 font-medium text-error">
          <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
          {result.summary.totalErrors} {result.summary.totalErrors === 1 ? 'error' : 'errors'}
        </span>
        {categories.map(([keyword, count]) => (
          <span
            key={keyword}
            className="rounded-full border border-subtle bg-elevated px-2 py-0.5 text-[11px] text-secondary"
          >
            {keyword}: {count}
          </span>
        ))}
        <span className="ml-auto text-tertiary tabular-nums">
          {result.performance.totalMs.toFixed(0)}ms
        </span>
      </div>

      <ul className="min-h-0 flex-1 overflow-auto">
        {result.errors.map((error, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: one pointer can fail several keywords; the list is rebuilt wholesale per validation
          <li key={`${error.pointer}-${error.keyword}-${index}`}>
            <button
              type="button"
              onClick={() => onSelectError(error.line, error.column)}
              className="flex w-full items-start gap-2 border-b border-subtle/50 px-3 py-2 text-left hover:bg-hover"
            >
              {error.severity === 'error' ? (
                <CircleAlert
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-error"
                  aria-hidden="true"
                />
              ) : (
                <TriangleAlert
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning"
                  aria-hidden="true"
                />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-xs text-primary">{error.message}</span>
                <span className="mt-0.5 flex items-center gap-2 text-[11px] text-tertiary">
                  <code
                    className={cn('truncate font-mono', error.path === '$' && 'italic')}
                    title={error.path}
                  >
                    {error.path}
                  </code>
                  <span className="shrink-0 tabular-nums">
                    line {error.line}:{error.column}
                  </span>
                  <span className="shrink-0 rounded bg-elevated px-1">{error.keyword}</span>
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
