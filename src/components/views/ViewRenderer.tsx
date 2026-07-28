import { lazy, Suspense, useEffect } from 'react';
import { prefetchAdjacentViews } from '@/lib/performance/prefetch';
import type { FileTab } from '@/types/file';
import type { ViewMode } from '@/types/view';
import { ErrorBoundary } from '../ErrorBoundary';

/**
 * Every view is code-split.
 *
 * Monaco, TanStack Table and the Markdown pipeline are the three heaviest
 * dependencies in the app and no session uses all of them. Splitting per view
 * means a user reading a CSV never downloads the Markdown renderer.
 */
const MonacoWrapper = lazy(() =>
  import('../editor/MonacoWrapper').then((module) => ({ default: module.MonacoWrapper })),
);
const TreeView = lazy(() =>
  import('../tree/TreeView').then((module) => ({ default: module.TreeView })),
);
const DataTable = lazy(() =>
  import('../table/DataTable').then((module) => ({ default: module.DataTable })),
);
const MarkdownPreview = lazy(() =>
  import('../markdown/MarkdownPreview').then((module) => ({ default: module.MarkdownPreview })),
);
const GraphView = lazy(() =>
  import('../graph/GraphView').then((module) => ({ default: module.GraphView })),
);
const DiffView = lazy(() =>
  import('../diff/DiffView').then((module) => ({ default: module.DiffView })),
);
const SchemaView = lazy(() =>
  import('../schema/SchemaView').then((module) => ({ default: module.SchemaView })),
);
const QueryView = lazy(() =>
  import('../query/QueryView').then((module) => ({ default: module.QueryView })),
);
const ChartView = lazy(() =>
  import('../chart/ChartView').then((module) => ({ default: module.ChartView })),
);

function ViewSkeleton() {
  return (
    <div className="flex h-full items-center justify-center bg-surface" aria-hidden="true">
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-subtle border-t-accent" />
    </div>
  );
}

const LABELS: Record<ViewMode, string> = {
  code: 'Code',
  tree: 'Tree',
  table: 'Table',
  preview: 'Preview',
  graph: 'Graph',
  diff: 'Diff',
  schema: 'Schema',
  query: 'Query',
  chart: 'Chart',
};

/**
 * Render one view of a document.
 *
 * The error boundary is keyed by tab *and* view, so a crash in the tree does
 * not take the code view down with it, and switching files clears a previous
 * failure rather than showing a stale error.
 */
export function ViewRenderer({ tab, view }: { tab: FileTab; view: ViewMode }) {
  // Warm the likely next destination while the reader is busy with this one.
  // `prefetch.ts` imports the same modules by absolute specifier, which the
  // bundler resolves to the same chunk these lazy imports use.
  useEffect(() => {
    prefetchAdjacentViews(view);
  }, [view]);

  return (
    <ErrorBoundary key={`${tab.id}:${view}`} name={`${LABELS[view]} view`}>
      <Suspense fallback={<ViewSkeleton />}>
        {view === 'code' && <MonacoWrapper tab={tab} />}
        {view === 'tree' && <TreeView tab={tab} />}
        {view === 'table' && <DataTable tab={tab} />}
        {view === 'preview' && <MarkdownPreview tab={tab} />}
        {view === 'graph' && <GraphView tab={tab} />}
        {view === 'diff' && <DiffView tab={tab} />}
        {view === 'schema' && <SchemaView tab={tab} />}
        {view === 'query' && <QueryView tab={tab} />}
        {view === 'chart' && <ChartView tab={tab} />}
      </Suspense>
    </ErrorBoundary>
  );
}
