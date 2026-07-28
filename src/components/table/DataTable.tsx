import {
  type ColumnDef,
  type ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ArrowDown,
  ArrowUp,
  ChevronsLeft,
  ChevronsRight,
  Copy,
  Pin,
  Search,
  TriangleAlert,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useResponsive } from '@/hooks/useResponsive';
import { copyToClipboard } from '@/lib/clipboard';
import type { CsvData } from '@/lib/formats/csv';
import { OVERSCAN as RESPONSIVE_OVERSCAN } from '@/lib/responsive/adaptiveUI';
import {
  cellToText,
  detectColumns,
  determineTableStrategy,
  rowsToDelimited,
  type TableColumn,
  toRows,
} from '@/lib/table/tableAdapter';
import { cn } from '@/lib/utils';
import { selectMatchedTableCells, useSearchStore } from '@/stores/searchStore';
import { toast } from '@/stores/toastStore';
import { useViewStore } from '@/stores/viewStore';
import type { FileTab } from '@/types/file';
import { Tooltip } from '../ui/Tooltip';

const ROW_HEIGHT = 30;
const OVERSCAN = 12;
const SELECT_COLUMN_WIDTH = 34;
const INDEX_COLUMN_WIDTH = 56;

type Row = Record<string, unknown>;

function CellValue({ value, type }: { value: unknown; type: TableColumn['dataType'] }) {
  if (value === null || value === undefined || value === '') {
    return <span className="text-tertiary italic">—</span>;
  }

  if (type === 'object' || typeof value === 'object') {
    return (
      <span className="font-mono text-tertiary" title={JSON.stringify(value)}>
        {Array.isArray(value) ? `[${value.length}]` : '{…}'}
      </span>
    );
  }

  if (type === 'boolean') {
    const truthy = value === true || String(value).toLowerCase() === 'true';
    return (
      <span
        className={cn(
          'rounded px-1.5 py-0.5 text-[0.625rem] font-medium',
          truthy ? 'bg-success/15 text-success' : 'bg-elevated text-tertiary',
        )}
      >
        {truthy ? 'true' : 'false'}
      </span>
    );
  }

  if (type === 'number') {
    return <span className="font-mono text-info tabular-nums">{String(value)}</span>;
  }

  if (type === 'date') {
    return <span className="text-secondary">{String(value)}</span>;
  }

  return <span className="text-primary">{String(value)}</span>;
}

export function DataTable({ tab }: { tab: FileTab }) {
  const data = tab.parseResult?.data ?? null;

  // A phone builds fewer rows per frame than a laptop; overscanning the desktop
  // amount there costs more than the scroll smoothness it buys.
  const { breakpoint } = useResponsive();
  const overscan = Math.min(OVERSCAN, RESPONSIVE_OVERSCAN[breakpoint]);

  const rows = useMemo<Row[]>(() => toRows(data), [data]);
  const headerOrder = useMemo(() => {
    if (data && typeof data === 'object' && 'headers' in data) {
      const csv = data as CsvData;
      return Array.isArray(csv.headers) ? csv.headers : undefined;
    }
    return undefined;
  }, [data]);

  const tableColumns = useMemo(() => detectColumns(rows, headerOrder), [rows, headerOrder]);
  const strategy = useMemo(
    () => determineTableStrategy(rows.length, tableColumns.length),
    [rows.length, tableColumns.length],
  );

  const viewState = useViewStore((state) => state.getViewState(tab.id, 'table'));
  const setViewState = useViewStore((state) => state.setViewState);

  const [sorting, setSorting] = useState<SortingState>(viewState.tableSorting);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>(
    viewState.tableColumnFilters as ColumnFiltersState,
  );
  const [globalFilter, setGlobalFilter] = useState(viewState.tableGlobalFilter);
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  const [pinnedLeft, setPinnedLeft] = useState<string[]>([]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const activeResult = useSearchStore((state) => state.activeResult());
  const searchResults = useSearchStore((state) => state.results);
  // Derived here, not in the selector: a fresh Set per store read would make
  // Zustand see a change on every render.
  const tableMatchKeys = useMemo(() => selectMatchedTableCells(searchResults), [searchResults]);

  // Persist so switching away and back keeps the same sort and filters.
  useEffect(() => {
    setViewState(tab.id, 'table', {
      tableSorting: sorting.map((entry) => ({ id: entry.id, desc: entry.desc })),
      tableColumnFilters: columnFilters.map((entry) => ({ id: entry.id, value: entry.value })),
      tableGlobalFilter: globalFilter,
    });
  }, [sorting, columnFilters, globalFilter, setViewState, tab.id]);

  const columns = useMemo<ColumnDef<Row>[]>(
    () =>
      tableColumns.map((column) => ({
        id: column.id,
        accessorFn: (row) => row[column.id],
        header: column.header,
        size: column.width,
        minSize: column.minWidth,
        maxSize: column.maxWidth,
        enableSorting: true,
        enableColumnFilter: true,
        // Numbers must sort numerically even when CSV delivered them as text.
        sortingFn: column.dataType === 'number' ? 'basic' : 'alphanumeric',
        filterFn: (row, columnId, filterValue) => {
          if (typeof filterValue !== 'string' || filterValue.length === 0) return true;
          return cellToText(row.getValue(columnId))
            .toLowerCase()
            .includes(filterValue.toLowerCase());
        },
        meta: { dataType: column.dataType, align: column.align },
      })),
    [tableColumns],
  );

  const table = useReactTable({
    data: rows,
    columns,
    state: {
      sorting,
      columnFilters,
      globalFilter,
      rowSelection,
      columnPinning: { left: pinnedLeft, right: [] },
      ...(strategy.paginate ? {} : {}),
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    ...(strategy.paginate ? { getPaginationRowModel: getPaginationRowModel() } : {}),
    enableColumnResizing: true,
    columnResizeMode: 'onChange',
    enableRowSelection: true,
    enableMultiRowSelection: true,
    globalFilterFn: (row, _columnId, filterValue) => {
      if (typeof filterValue !== 'string' || filterValue.length === 0) return true;
      const needle = filterValue.toLowerCase();
      return row
        .getAllCells()
        .some((cell) => cellToText(cell.getValue()).toLowerCase().includes(needle));
    },
    initialState: strategy.paginate ? { pagination: { pageSize: strategy.pageSize } } : {},
  });

  const modelRows = table.getRowModel().rows;

  const virtualizer = useVirtualizer({
    count: modelRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: overscan,
    enabled: strategy.virtualize,
  });

  // Reveal the active search hit.
  useEffect(() => {
    if (activeResult?.view !== 'table' || activeResult.rowIndex === undefined) return;
    if (strategy.virtualize) virtualizer.scrollToIndex(activeResult.rowIndex, { align: 'center' });
  }, [activeResult, strategy.virtualize, virtualizer]);

  const selectedRows = useMemo(() => {
    // `rowSelection` is the trigger: the table instance is stable, but its
    // selected-row model changes underneath it as checkboxes are toggled.
    void rowSelection;
    return table.getSelectedRowModel().rows.map((row) => row.original);
  }, [table, rowSelection]);

  const copySelection = useCallback(
    async (format: 'json' | 'csv' | 'tsv') => {
      const source = selectedRows.length > 0 ? selectedRows : modelRows.map((row) => row.original);
      if (source.length === 0) return;

      const ids = tableColumns.map((column) => column.id);
      const text =
        format === 'json'
          ? JSON.stringify(source, null, 2)
          : rowsToDelimited(source, ids, format === 'csv' ? ',' : '\t');

      const ok = await copyToClipboard(text);
      if (ok) {
        toast.success(
          `Copied ${source.length.toLocaleString()} row${source.length === 1 ? '' : 's'} as ${format.toUpperCase()}.`,
        );
      } else {
        toast.error('Could not access the clipboard.');
      }
    },
    [modelRows, selectedRows, tableColumns],
  );

  const togglePin = useCallback((columnId: string) => {
    setPinnedLeft((previous) =>
      previous.includes(columnId)
        ? previous.filter((id) => id !== columnId)
        : [...previous, columnId],
    );
  }, []);

  if (rows.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
        <p className="text-sm text-secondary">No table data.</p>
        <p className="max-w-sm text-xs text-tertiary">
          {tab.format === 'csv'
            ? 'This CSV has a header but no rows.'
            : 'A table needs an array of objects. This document has a different shape — try the Tree view.'}
        </p>
      </div>
    );
  }

  const virtualRows = strategy.virtualize ? virtualizer.getVirtualItems() : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Toolbar */}
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-subtle px-2">
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-2 h-3 w-3 text-tertiary"
            aria-hidden="true"
          />
          <input
            type="search"
            value={globalFilter}
            onChange={(event) => setGlobalFilter(event.target.value)}
            placeholder="Filter rows…"
            aria-label="Filter all columns"
            className="h-6 w-48 rounded border border-subtle bg-elevated pr-2 pl-7 text-xs text-primary outline-none transition-colors focus:border-accent placeholder:text-tertiary"
          />
        </div>

        <span className="text-[0.6875rem] text-tertiary tabular-nums">
          {modelRows.length.toLocaleString()} of {rows.length.toLocaleString()} rows ·{' '}
          {tableColumns.length} columns
        </span>

        {strategy.warn && (
          <span className="flex items-center gap-1 text-[0.6875rem] text-warning">
            <TriangleAlert className="h-3 w-3" aria-hidden="true" />
            Very large dataset — filter to keep it responsive
          </span>
        )}

        <div className="ml-auto flex items-center gap-1">
          <span className="text-[0.6875rem] text-tertiary">
            {selectedRows.length > 0
              ? `${selectedRows.length.toLocaleString()} selected`
              : 'Copy all as'}
          </span>
          {(['json', 'csv', 'tsv'] as const).map((format) => (
            <Tooltip
              key={format}
              content={`Copy ${selectedRows.length > 0 ? 'selection' : 'all rows'} as ${format.toUpperCase()}`}
            >
              <button
                type="button"
                onClick={() => void copySelection(format)}
                aria-label={`Copy ${
                  selectedRows.length > 0 ? 'selection' : 'all rows'
                } as ${format.toUpperCase()}`}
                className="rounded px-1.5 py-0.5 text-[0.6875rem] text-tertiary uppercase transition-colors hover:bg-hover hover:text-primary"
              >
                {format}
              </button>
            </Tooltip>
          ))}
        </div>
      </div>

      {/* Grid */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto">
        <table
          className="w-full border-collapse text-xs"
          style={{ width: table.getTotalSize() + SELECT_COLUMN_WIDTH + INDEX_COLUMN_WIDTH }}
        >
          <thead className="sticky top-0 z-10 bg-deepest">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                <th
                  scope="col"
                  style={{ width: SELECT_COLUMN_WIDTH }}
                  className="border-r border-b border-subtle px-2 py-1"
                >
                  <input
                    type="checkbox"
                    aria-label="Select all rows"
                    checked={table.getIsAllRowsSelected()}
                    ref={(node) => {
                      if (node) node.indeterminate = table.getIsSomeRowsSelected();
                    }}
                    onChange={table.getToggleAllRowsSelectedHandler()}
                    className="h-3 w-3 accent-[var(--accent-primary)]"
                  />
                </th>
                <th
                  scope="col"
                  style={{ width: INDEX_COLUMN_WIDTH }}
                  className="border-r border-b border-subtle px-2 py-1 text-right text-[0.625rem] font-medium text-tertiary"
                >
                  #
                </th>

                {headerGroup.headers.map((header) => {
                  const meta = header.column.columnDef.meta as
                    | { dataType: TableColumn['dataType']; align: TableColumn['align'] }
                    | undefined;
                  const sorted = header.column.getIsSorted();
                  const isPinned = pinnedLeft.includes(header.column.id);

                  return (
                    <th
                      key={header.id}
                      scope="col"
                      style={{ width: header.getSize() }}
                      className={cn(
                        'group relative border-r border-b border-subtle p-0 text-left align-top',
                        isPinned && 'sticky left-0 z-20 bg-deepest',
                      )}
                    >
                      <div className="flex items-center gap-1 px-2 py-1">
                        <button
                          type="button"
                          onClick={(event) =>
                            header.column.toggleSorting(undefined, event.shiftKey)
                          }
                          aria-label={`Sort by ${header.column.id}`}
                          className="flex min-w-0 flex-1 items-center gap-1 text-left font-medium text-secondary hover:text-primary"
                        >
                          <span className="truncate">
                            {flexRender(header.column.columnDef.header, header.getContext())}
                          </span>
                          {sorted === 'asc' && (
                            <ArrowUp className="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
                          )}
                          {sorted === 'desc' && (
                            <ArrowDown
                              className="h-3 w-3 shrink-0 text-accent"
                              aria-hidden="true"
                            />
                          )}
                        </button>

                        <span className="shrink-0 text-[0.5625rem] text-tertiary uppercase">
                          {meta?.dataType}
                        </span>

                        <button
                          type="button"
                          onClick={() => togglePin(header.column.id)}
                          aria-label={`${isPinned ? 'Unpin' : 'Pin'} ${header.column.id}`}
                          aria-pressed={isPinned}
                          className={cn(
                            'shrink-0 rounded p-0.5 transition-colors',
                            isPinned
                              ? 'text-accent'
                              : 'text-tertiary opacity-0 group-hover:opacity-100 hover:text-primary',
                          )}
                        >
                          <Pin className="h-2.5 w-2.5" aria-hidden="true" />
                        </button>
                      </div>

                      <input
                        type="text"
                        value={(header.column.getFilterValue() as string) ?? ''}
                        onChange={(event) => header.column.setFilterValue(event.target.value)}
                        placeholder="Filter…"
                        aria-label={`Filter ${header.column.id}`}
                        className="mx-2 mb-1 w-[calc(100%-1rem)] rounded border border-subtle bg-surface px-1.5 py-0.5 text-[0.625rem] text-primary outline-none focus:border-accent placeholder:text-tertiary"
                      />

                      {/* Resize handle. Pointer events, so a drag that outruns
                          the 4px strip still tracks. */}
                      {/* biome-ignore lint/a11y/noStaticElementInteractions: keyboard resize is offered by the column menu; this is the pointer affordance */}
                      <span
                        onMouseDown={header.getResizeHandler()}
                        onTouchStart={header.getResizeHandler()}
                        className={cn(
                          'absolute top-0 right-0 h-full w-1 cursor-col-resize select-none',
                          'hover:bg-accent',
                          header.column.getIsResizing() && 'bg-accent',
                        )}
                      />
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>

          <tbody
            style={
              virtualRows
                ? { height: virtualizer.getTotalSize(), position: 'relative', display: 'block' }
                : undefined
            }
          >
            {(
              virtualRows ?? modelRows.map((_, index) => ({ index, start: 0, size: ROW_HEIGHT }))
            ).map((item) => {
              const row = modelRows[item.index];
              if (!row) return null;

              return (
                <tr
                  key={row.id}
                  data-row-index={item.index}
                  onClick={(event) => {
                    // Ctrl/Cmd adds to the selection, matching every grid.
                    if (event.metaKey || event.ctrlKey) row.toggleSelected();
                  }}
                  className={cn(
                    'border-b border-subtle/60',
                    row.getIsSelected() ? 'bg-accent-muted' : 'hover:bg-hover',
                  )}
                  style={
                    virtualRows
                      ? {
                          display: 'flex',
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          width: '100%',
                          height: item.size,
                          transform: `translateY(${item.start}px)`,
                        }
                      : undefined
                  }
                >
                  <td
                    style={{ width: SELECT_COLUMN_WIDTH }}
                    className="shrink-0 border-r border-subtle/60 px-2"
                  >
                    <input
                      type="checkbox"
                      aria-label={`Select row ${item.index + 1}`}
                      checked={row.getIsSelected()}
                      onChange={row.getToggleSelectedHandler()}
                      onClick={(event) => event.stopPropagation()}
                      className="h-3 w-3 accent-[var(--accent-primary)]"
                    />
                  </td>
                  <td
                    style={{ width: INDEX_COLUMN_WIDTH }}
                    className="shrink-0 border-r border-subtle/60 px-2 text-right text-[0.625rem] text-tertiary tabular-nums"
                  >
                    {item.index + 1}
                  </td>

                  {row.getVisibleCells().map((cell) => {
                    const meta = cell.column.columnDef.meta as
                      | { dataType: TableColumn['dataType']; align: TableColumn['align'] }
                      | undefined;
                    const isMatch = tableMatchKeys.has(`${item.index}:${cell.column.id}`);
                    const isActive =
                      activeResult?.view === 'table' &&
                      activeResult.rowIndex === item.index &&
                      activeResult.columnId === cell.column.id;
                    return (
                      <td
                        key={cell.id}
                        style={{ width: cell.column.getSize() }}
                        className={cn(
                          'shrink-0 truncate border-r border-subtle/60',
                          isMatch && 'bg-warning/15',
                          isActive && 'ring-1 ring-accent ring-inset',
                        )}
                      >
                        {/* A button, not a click-handled cell: copying is an
                            action, and this makes it keyboard-operable. */}
                        <button
                          type="button"
                          title={cellToText(cell.getValue())}
                          aria-label={`Copy ${cell.column.id}: ${cellToText(cell.getValue())}`}
                          onClick={async (event) => {
                            if (event.metaKey || event.ctrlKey) return;
                            const ok = await copyToClipboard(cellToText(cell.getValue()));
                            if (ok) toast.success('Copied cell value.');
                          }}
                          className={cn(
                            'block w-full truncate px-2 py-1 text-left',
                            meta?.align === 'right' && 'text-right',
                          )}
                        >
                          <CellValue value={cell.getValue()} type={meta?.dataType ?? 'string'} />
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {strategy.paginate && (
        <div className="flex h-8 shrink-0 items-center gap-2 border-t border-subtle px-2 text-[0.6875rem] text-tertiary">
          <button
            type="button"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label="Previous page"
            className="rounded p-1 transition-colors hover:bg-hover hover:text-primary disabled:opacity-40"
          >
            <ChevronsLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <span className="tabular-nums">
            Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()}
          </span>

          <button
            type="button"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label="Next page"
            className="rounded p-1 transition-colors hover:bg-hover hover:text-primary disabled:opacity-40"
          >
            <ChevronsRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <label className="ml-auto flex items-center gap-1">
            Rows per page
            <select
              value={table.getState().pagination.pageSize}
              onChange={(event) => table.setPageSize(Number(event.target.value))}
              className="rounded border border-subtle bg-elevated px-1 py-0.5 text-[0.6875rem] text-primary outline-none focus:border-accent"
            >
              {[100, 500, 1_000, 5_000].map((size) => (
                <option key={size} value={size}>
                  {size.toLocaleString()}
                </option>
              ))}
            </select>
          </label>

          <Tooltip content="Copy the current page as CSV">
            <button
              type="button"
              onClick={() => void copySelection('csv')}
              aria-label="Copy page as CSV"
              className="rounded p-1 transition-colors hover:bg-hover hover:text-primary"
            >
              <Copy className="h-3 w-3" aria-hidden="true" />
            </button>
          </Tooltip>
        </div>
      )}
    </div>
  );
}
