import { BookOpen, CircleAlert } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { copyToClipboard } from '@/lib/clipboard';
import { evaluateJsonPath } from '@/lib/formats/jsonPath';
import { JSONPATH_REFERENCE, QUERY_PRESETS } from '@/lib/query/jsonpathReference';
import { suggestPaths } from '@/lib/query/queryEngine';
import { cn } from '@/lib/utils';
import { useQueryStore } from '@/stores/queryStore';
import { useToastStore } from '@/stores/toastStore';

/** Results rendered before the list is cut short. */
const MAX_ROWS = 200;

function typeOf(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function preview(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'string') return value.length > 80 ? `${value.slice(0, 80)}…` : value;
  if (typeof value === 'object') {
    const json = JSON.stringify(value);
    return json.length > 80 ? `${json.slice(0, 80)}…` : json;
  }
  return String(value);
}

interface JSONPathExplorerProps {
  data: unknown;
  onUseExpression: (expression: string) => void;
}

/**
 * Live JSONPath evaluation.
 *
 * Results update as the expression is typed, through `useDeferredValue` — the
 * input stays responsive while the evaluation for the previous keystroke is
 * still running, which matters on a large document.
 */
export function JSONPathExplorer({ data, onUseExpression }: JSONPathExplorerProps) {
  const expression = useQueryStore((state) => state.explorerExpression);
  const setExpression = useQueryStore((state) => state.setExplorerExpression);
  const showToast = useToastStore((state) => state.addToast);

  const [showReference, setShowReference] = useState(false);
  const deferred = useDeferredValue(expression);

  const result = useMemo(() => evaluateJsonPath(data, deferred), [data, deferred]);
  const suggestions = useMemo(() => suggestPaths(data, deferred), [data, deferred]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-subtle px-3 py-2">
        <label className="sr-only" htmlFor="jsonpath-expression">
          JSONPath expression
        </label>
        <input
          id="jsonpath-expression"
          value={expression}
          onChange={(event) => setExpression(event.target.value)}
          spellCheck={false}
          autoComplete="off"
          placeholder="$.users[?(@.age > 18)].name"
          className={cn(
            'h-8 min-w-0 flex-1 rounded-md border bg-surface px-2 font-mono text-xs text-primary outline-none',
            result.error ? 'border-error' : 'border-subtle focus-visible:border-accent',
          )}
        />
        <button
          type="button"
          onClick={() => setShowReference((previous) => !previous)}
          aria-expanded={showReference}
          className="flex items-center gap-1 rounded-md border border-subtle px-2 py-1 text-xs text-secondary hover:bg-hover hover:text-primary"
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          Syntax
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-b border-subtle px-3 py-1.5">
        {QUERY_PRESETS.map((preset) => (
          <button
            key={preset.expression}
            type="button"
            onClick={() => setExpression(preset.expression)}
            className="rounded-full border border-subtle px-2 py-0.5 text-[11px] text-secondary hover:bg-hover hover:text-primary"
          >
            {preset.label}
          </button>
        ))}
        {suggestions.length > 0 && (
          <>
            <span className="ml-2 text-[11px] text-tertiary">Suggestions:</span>
            {suggestions.slice(0, 6).map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => setExpression(suggestion)}
                className="rounded-full border border-accent/30 bg-accent-muted px-2 py-0.5 font-mono text-[11px] text-primary hover:bg-hover"
              >
                {suggestion}
              </button>
            ))}
          </>
        )}
      </div>

      {showReference && (
        <div className="max-h-48 shrink-0 overflow-auto border-b border-subtle bg-elevated/30 px-3 py-2">
          {JSONPATH_REFERENCE.map((section) => (
            <div key={section.title} className="mb-2 last:mb-0">
              <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-tertiary">
                {section.title}
              </p>
              <ul className="space-y-0.5">
                {section.entries.map((entry) => (
                  <li key={entry.syntax} className="flex items-baseline gap-2 text-xs">
                    <code className="w-28 shrink-0 font-mono text-accent">{entry.syntax}</code>
                    <span className="text-secondary">{entry.description}</span>
                    <code className="ml-auto font-mono text-[11px] text-tertiary">
                      {entry.example}
                    </code>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {result.error ? (
        <div className="flex items-start gap-2 px-3 py-2">
          <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-error" aria-hidden="true" />
          <p className="text-xs text-error">{result.error}</p>
        </div>
      ) : (
        <p className="flex items-center gap-2 px-3 py-1.5 text-xs text-tertiary">
          <span className="tabular-nums">
            {result.matches.length.toLocaleString()}{' '}
            {result.matches.length === 1 ? 'match' : 'matches'}
          </span>
          {result.matches.length > 0 && (
            <button
              type="button"
              onClick={() => onUseExpression(expression)}
              className="rounded px-1.5 py-0.5 text-accent hover:bg-hover"
            >
              Use in builder
            </button>
          )}
        </p>
      )}

      <ul className="min-h-0 flex-1 overflow-auto border-t border-subtle">
        {result.matches.slice(0, MAX_ROWS).map((match, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: matches are a fixed ordered result set, recreated wholesale on every evaluation
          <li key={`${match.path}-${index}`}>
            <button
              type="button"
              onClick={async () => {
                const ok = await copyToClipboard(match.pointer);
                showToast({
                  type: ok ? 'success' : 'error',
                  message: ok ? 'Path copied.' : 'Could not copy the path.',
                });
              }}
              className="flex w-full items-baseline gap-2 border-b border-subtle/50 px-3 py-1.5 text-left hover:bg-hover"
            >
              <code className="w-1/3 shrink-0 truncate font-mono text-xs text-accent">
                {match.pointer}
              </code>
              <span className="shrink-0 rounded bg-elevated px-1 text-[10px] uppercase text-tertiary">
                {typeOf(match.value)}
              </span>
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-secondary">
                {preview(match.value)}
              </span>
            </button>
          </li>
        ))}
        {result.matches.length > MAX_ROWS && (
          <li className="px-3 py-2 text-xs text-tertiary">
            {(result.matches.length - MAX_ROWS).toLocaleString()} further matches not listed.
          </li>
        )}
      </ul>
    </div>
  );
}
