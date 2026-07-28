import { Plus, X } from 'lucide-react';
import { useMemo } from 'react';
import {
  FILTER_OPERATORS,
  type FilterOperator,
  type Query,
  type QueryFilter,
  suggestFields,
} from '@/lib/query/queryEngine';
import { createId } from '@/lib/utils';
import { Button } from '../ui/Button';

interface QueryBuilderProps {
  data: unknown;
  query: Query;
  onChange: (patch: Partial<Query>) => void;
  onRun: () => void;
}

const FIELD_LIST_ID = 'query-field-suggestions';

/** No-code builder over the JSONPath pipeline. */
export function QueryBuilder({ data, query, onChange, onRun }: QueryBuilderProps) {
  // Sampled from the rows the source path selects, so the suggestions follow
  // the user's own expression rather than the document root.
  const fields = useMemo(() => suggestFields(data, query.source), [data, query.source]);

  const updateFilter = (id: string, patch: Partial<QueryFilter>) => {
    onChange({
      filters: query.filters.map((filter) => (filter.id === id ? { ...filter, ...patch } : filter)),
    });
  };

  const arityOf = (operator: FilterOperator): number =>
    FILTER_OPERATORS.find((entry) => entry.id === operator)?.arity ?? 1;

  return (
    <div className="space-y-3 p-3">
      <datalist id={FIELD_LIST_ID}>
        {fields.map((field) => (
          <option key={field} value={field} />
        ))}
      </datalist>

      <div className="flex flex-wrap items-center gap-2">
        <label className="w-16 shrink-0 text-xs text-tertiary" htmlFor="query-source">
          Source
        </label>
        <input
          id="query-source"
          value={query.source}
          onChange={(event) => onChange({ source: event.target.value })}
          spellCheck={false}
          autoComplete="off"
          placeholder="$.users[*]"
          className="h-8 min-w-0 flex-1 rounded-md border border-subtle bg-surface px-2 font-mono text-xs text-primary outline-none focus-visible:border-accent"
        />
        <Button size="sm" variant="primary" onClick={onRun}>
          Run
        </Button>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="w-16 shrink-0 text-xs text-tertiary">Filters</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              onChange({
                filters: [
                  ...query.filters,
                  { id: createId(), field: '', operator: 'equals', value: '' },
                ],
              })
            }
          >
            <Plus className="h-3.5 w-3.5" />
            Add filter
          </Button>
        </div>

        {query.filters.map((filter) => (
          <div key={filter.id} className="flex flex-wrap items-center gap-2 pl-16">
            <input
              value={filter.field}
              list={FIELD_LIST_ID}
              onChange={(event) => updateFilter(filter.id, { field: event.target.value })}
              placeholder="field"
              aria-label="Filter field"
              className="h-7 w-36 rounded-md border border-subtle bg-surface px-2 font-mono text-xs text-primary outline-none focus-visible:border-accent"
            />
            <select
              value={filter.operator}
              onChange={(event) =>
                updateFilter(filter.id, { operator: event.target.value as FilterOperator })
              }
              aria-label="Filter operator"
              className="h-7 rounded-md border border-subtle bg-surface px-1.5 text-xs text-primary outline-none focus-visible:border-accent"
            >
              {FILTER_OPERATORS.map((operator) => (
                <option key={operator.id} value={operator.id}>
                  {operator.label}
                </option>
              ))}
            </select>

            {arityOf(filter.operator) >= 1 && (
              <input
                value={filter.value}
                onChange={(event) => updateFilter(filter.id, { value: event.target.value })}
                placeholder="value"
                aria-label="Filter value"
                className="h-7 w-32 rounded-md border border-subtle bg-surface px-2 text-xs text-primary outline-none focus-visible:border-accent"
              />
            )}
            {arityOf(filter.operator) === 2 && (
              <input
                value={filter.value2 ?? ''}
                onChange={(event) => updateFilter(filter.id, { value2: event.target.value })}
                placeholder="and"
                aria-label="Second filter value"
                className="h-7 w-32 rounded-md border border-subtle bg-surface px-2 text-xs text-primary outline-none focus-visible:border-accent"
              />
            )}

            <button
              type="button"
              onClick={() =>
                onChange({ filters: query.filters.filter((entry) => entry.id !== filter.id) })
              }
              aria-label="Remove filter"
              className="rounded p-1 text-tertiary hover:bg-hover hover:text-error"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="w-16 shrink-0 text-xs text-tertiary">Sort</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onChange({ sort: [...query.sort, { field: '', direction: 'asc' }] })}
          >
            <Plus className="h-3.5 w-3.5" />
            Add sorting
          </Button>
        </div>

        {query.sort.map((entry, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: sort entries are positional by definition — the order is the setting
          <div key={`sort-${index}`} className="flex items-center gap-2 pl-16">
            <input
              value={entry.field}
              list={FIELD_LIST_ID}
              onChange={(event) =>
                onChange({
                  sort: query.sort.map((item, position) =>
                    position === index ? { ...item, field: event.target.value } : item,
                  ),
                })
              }
              placeholder="field"
              aria-label="Sort field"
              className="h-7 w-36 rounded-md border border-subtle bg-surface px-2 font-mono text-xs text-primary outline-none focus-visible:border-accent"
            />
            <select
              value={entry.direction}
              onChange={(event) =>
                onChange({
                  sort: query.sort.map((item, position) =>
                    position === index
                      ? { ...item, direction: event.target.value as 'asc' | 'desc' }
                      : item,
                  ),
                })
              }
              aria-label="Sort direction"
              className="h-7 rounded-md border border-subtle bg-surface px-1.5 text-xs text-primary outline-none focus-visible:border-accent"
            >
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
            <button
              type="button"
              onClick={() =>
                onChange({ sort: query.sort.filter((_, position) => position !== index) })
              }
              aria-label="Remove sorting"
              className="rounded p-1 text-tertiary hover:bg-hover hover:text-error"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="w-16 shrink-0 text-xs text-tertiary" htmlFor="query-projections">
          Fields
        </label>
        <input
          id="query-projections"
          value={query.projections.join(', ')}
          onChange={(event) =>
            onChange({
              projections: event.target.value
                .split(',')
                .map((field) => field.trim())
                .filter((field) => field.length > 0),
            })
          }
          placeholder="all fields — or name, email, age"
          className="h-7 min-w-0 flex-1 rounded-md border border-subtle bg-surface px-2 font-mono text-xs text-primary outline-none focus-visible:border-accent"
        />

        <label className="text-xs text-tertiary" htmlFor="query-limit">
          Limit
        </label>
        <input
          id="query-limit"
          type="number"
          min={0}
          value={query.limit ?? ''}
          onChange={(event) =>
            onChange({ limit: event.target.value === '' ? null : Number(event.target.value) })
          }
          placeholder="none"
          className="h-7 w-20 rounded-md border border-subtle bg-surface px-2 text-xs text-primary outline-none focus-visible:border-accent"
        />
      </div>
    </div>
  );
}
