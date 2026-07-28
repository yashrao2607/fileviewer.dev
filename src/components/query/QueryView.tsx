import { Download, ExternalLink, Link2, Pin, Save, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { copyToClipboard } from '@/lib/clipboard';
import { downloadText, withExtension } from '@/lib/download';
import { evaluateJsonPath } from '@/lib/formats/jsonPath';
import {
  EMPTY_RESULT,
  encodeQuery,
  type QueryResult,
  resultsToCsv,
  resultsToJson,
  runQuery,
} from '@/lib/query/queryEngine';
import { cn } from '@/lib/utils';
import { useFileStore } from '@/stores/fileStore';
import { useGraphStore } from '@/stores/graphStore';
import { sortedQueries, useQueryStore } from '@/stores/queryStore';
import { useToastStore } from '@/stores/toastStore';
import type { FileTab } from '@/types/file';
import { CodePane } from '../editor/CodePane';
import { Button } from '../ui/Button';
import { JSONPathExplorer } from './JSONPathExplorer';
import { QueryBuilder } from './QueryBuilder';

type Panel = 'builder' | 'explorer';

export function QueryView({ tab }: { tab: FileTab }) {
  const data = tab.parseResult?.data ?? null;

  const draft = useQueryStore((state) => state.draft);
  const setDraft = useQueryStore((state) => state.setDraft);
  const explorerExpression = useQueryStore((state) => state.explorerExpression);
  const saved = useQueryStore((state) => state.saved);
  const saveQuery = useQueryStore((state) => state.saveQuery);
  const loadQuery = useQueryStore((state) => state.loadQuery);
  const deleteQuery = useQueryStore((state) => state.deleteQuery);
  const togglePin = useQueryStore((state) => state.togglePin);
  const recordRun = useQueryStore((state) => state.recordRun);

  const openFile = useFileStore((state) => state.openFile);
  const showToast = useToastStore((state) => state.addToast);
  const setHighlighted = useGraphStore((state) => state.setHighlighted);

  const [panel, setPanel] = useState<Panel>('builder');
  const [result, setResult] = useState<QueryResult>(EMPTY_RESULT);

  const pinned = useMemo(() => sortedQueries(saved), [saved]);

  const execute = useCallback(() => {
    if (data === null) return;

    const outcome = runQuery(data, draft);
    setResult(outcome);

    if (outcome.error) return;

    recordRun({
      expression: outcome.path,
      matchCount: outcome.filtered,
      executionMs: outcome.executionMs,
    });

    /**
     * Feed the graph view: a query is the fastest way to point at a set of
     * nodes, and seeing them lit up in the graph is what connects the two views.
     */
    const matches = evaluateJsonPath(data, outcome.path);
    setHighlighted(matches.matches.map((match) => match.path));
  }, [data, draft, recordRun, setHighlighted]);

  // Run once on arrival so the pane is never blank, then only on demand — a
  // query over a large document is too expensive to fire on every keystroke.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `tab.id` is the trigger; re-running whenever `execute` changes identity would fire on every keystroke
  useEffect(() => {
    execute();
  }, [tab.id]);

  // Highlights belong to this view; leaving it should clear the graph's glow.
  useEffect(() => () => setHighlighted([]), [setHighlighted]);

  const outputJson = useMemo(() => resultsToJson(result), [result]);

  const exportCsv = () => {
    try {
      downloadText(withExtension(`${tab.name}-query`, 'csv'), resultsToCsv(result), 'text/csv');
    } catch (error) {
      showToast({
        type: 'error',
        message: error instanceof Error ? error.message : 'These results cannot be written as CSV.',
      });
    }
  };

  const shareQuery = async () => {
    const url = `${window.location.origin}${window.location.pathname}#q=${encodeQuery(draft)}`;
    const ok = await copyToClipboard(url);
    showToast({
      type: ok ? 'success' : 'error',
      message: ok ? 'Query link copied.' : 'Could not copy the link.',
    });
  };

  if (data === null) {
    return (
      <div className="flex h-full items-center justify-center bg-surface p-8 text-center">
        <p className="max-w-sm text-sm text-secondary">
          This document could not be parsed, so there is nothing to query. Fix the errors in the
          Code view and the query tools will work.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-surface lg:flex-row">
      <div className="flex min-h-0 flex-1 flex-col border-subtle lg:max-w-[50%] lg:border-r">
        <div
          className="flex items-center gap-1 border-b border-subtle px-3 py-1.5"
          role="tablist"
          aria-label="Query tools"
        >
          {(['builder', 'explorer'] as const).map((option) => (
            <button
              key={option}
              type="button"
              role="tab"
              aria-selected={panel === option}
              onClick={() => setPanel(option)}
              className={cn(
                'rounded px-2.5 py-1 text-xs capitalize transition-colors',
                panel === option
                  ? 'bg-accent text-accent-foreground'
                  : 'text-secondary hover:bg-hover hover:text-primary',
              )}
            >
              {option}
            </button>
          ))}

          <div className="ml-auto flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const name = window.prompt('Name this query', draft.source);
                if (name) {
                  saveQuery(name);
                  showToast({ type: 'success', message: 'Query saved.' });
                }
              }}
            >
              <Save className="h-3.5 w-3.5" />
              Save
            </Button>
            <Button size="sm" variant="ghost" onClick={shareQuery}>
              <Link2 className="h-3.5 w-3.5" />
              Share
            </Button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          {panel === 'builder' ? (
            <QueryBuilder data={data} query={draft} onChange={setDraft} onRun={execute} />
          ) : (
            <JSONPathExplorer
              data={data}
              onUseExpression={(expression) => {
                setDraft({ source: expression });
                setPanel('builder');
              }}
            />
          )}
        </div>

        {pinned.length > 0 && panel === 'builder' && (
          <div className="max-h-40 shrink-0 overflow-auto border-t border-subtle">
            <p className="px-3 py-1.5 text-[11px] uppercase tracking-wide text-tertiary">
              Saved queries
            </p>
            <ul>
              {pinned.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center gap-1 border-b border-subtle/50 px-3 py-1"
                >
                  <button
                    type="button"
                    onClick={() => loadQuery(entry.id)}
                    className="min-w-0 flex-1 truncate text-left text-xs text-secondary hover:text-primary"
                    title={entry.query.source}
                  >
                    {entry.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePin(entry.id)}
                    aria-label={entry.pinned ? `Unpin ${entry.name}` : `Pin ${entry.name}`}
                    className={cn(
                      'rounded p-1 hover:bg-hover',
                      entry.pinned ? 'text-accent' : 'text-tertiary hover:text-primary',
                    )}
                  >
                    <Pin className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteQuery(entry.id)}
                    aria-label={`Delete ${entry.name}`}
                    className="rounded p-1 text-tertiary hover:bg-hover hover:text-error"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-subtle px-3 py-1.5">
          <h3 className="text-xs text-tertiary">
            {result.error ? (
              <span className="text-error">{result.error}</span>
            ) : (
              <>
                Results{' '}
                <span className="tabular-nums text-primary">
                  {result.data.length.toLocaleString()}
                </span>{' '}
                of <span className="tabular-nums">{result.total.toLocaleString()}</span> ·{' '}
                <span className="tabular-nums">{result.executionMs.toFixed(1)}ms</span>
              </>
            )}
          </h3>

          <div className="ml-auto flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                downloadText(
                  withExtension(`${tab.name}-query`, 'json'),
                  outputJson,
                  'application/json',
                )
              }
              disabled={result.data.length === 0}
            >
              <Download className="h-3.5 w-3.5" />
              JSON
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={exportCsv}
              disabled={result.data.length === 0}
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={result.data.length === 0}
              onClick={() => {
                openFile({
                  name: withExtension(`${tab.name}-query`, 'json'),
                  content: outputJson,
                  format: 'json',
                });
                showToast({ type: 'success', message: 'Results opened in a new tab.' });
              }}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open as file
            </Button>
          </div>
        </div>

        <div className="min-h-0 flex-1">
          <CodePane
            value={result.data.length > 0 ? outputJson : ''}
            language="json"
            placeholder={
              result.error
                ? 'Fix the expression to see results.'
                : `Nothing matched ${explorerExpression || draft.source}.`
            }
          />
        </div>
      </div>
    </div>
  );
}
