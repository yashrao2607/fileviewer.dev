import type { FileFormat } from './file';

/** Data representations available for an open file. */
export const VIEW_MODES = [
  'code',
  'tree',
  'table',
  'preview',
  'graph',
  'diff',
  'schema',
  'query',
  'chart',
] as const;

export type ViewMode = (typeof VIEW_MODES)[number];

/**
 * Views cross-view search can scan.
 *
 * The Phase 4 surfaces are workbenches over the same document rather than
 * renderings of it — there is no text stream in a graph or a query builder for
 * a substring search to walk.
 */
export const SEARCHABLE_VIEWS = ['code', 'tree', 'table', 'preview'] as const;

export type SearchableView = (typeof SEARCHABLE_VIEWS)[number];

export interface ViewDescriptor {
  id: ViewMode;
  label: string;
  shortcut: string;
  /** Formats this view can render. */
  formats: readonly FileFormat[];
  /** Phase in which the view becomes available. Phase 1 ships `code` only. */
  availableFrom: 1 | 2 | 3 | 4 | 5;
}
