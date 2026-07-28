import type { editor, MarkerSeverity } from 'monaco-editor';
import type { ValidationError, ValidationSeverity } from '@/types/file';

/** Marker owner id — namespacing keeps our markers separate from Monaco's own. */
export const MARKER_OWNER = 'fileview';

/**
 * Monaco's `MarkerSeverity` enum values. Hard-coded rather than imported so
 * this module stays free of a runtime Monaco import and remains unit-testable.
 */
const SEVERITY: Record<ValidationSeverity, MarkerSeverity> = {
  error: 8 as MarkerSeverity,
  warning: 4 as MarkerSeverity,
  info: 2 as MarkerSeverity,
};

/**
 * Convert a diagnostic into a Monaco marker.
 *
 * Markers, not decorations, are the right mechanism here: Monaco renders the
 * squiggle, the hover, the overview-ruler tick and wires up F8 / "Go to next
 * problem" from a marker for free, and screen readers announce them. Doing it
 * with decorations would mean reimplementing all four by hand.
 */
export function toMarker(diagnostic: ValidationError, maxColumn: number): editor.IMarkerData {
  const startColumn = Math.max(1, diagnostic.column);
  const length = Math.max(1, diagnostic.length ?? 1);
  // Clamp to the line so a stale offset cannot produce an invalid range.
  const endColumn = Math.min(startColumn + length, Math.max(startColumn + 1, maxColumn));

  return {
    severity: SEVERITY[diagnostic.type],
    message: diagnostic.message,
    startLineNumber: diagnostic.line,
    startColumn,
    endLineNumber: diagnostic.line,
    endColumn,
    ...(diagnostic.code ? { code: diagnostic.code } : {}),
    source: 'fileview',
  };
}

export function toMarkers(
  diagnostics: readonly ValidationError[],
  model: Pick<editor.ITextModel, 'getLineCount' | 'getLineMaxColumn'>,
): editor.IMarkerData[] {
  const lineCount = model.getLineCount();

  return diagnostics.map((diagnostic) => {
    const line = Math.min(Math.max(1, diagnostic.line), lineCount);
    const maxColumn = model.getLineMaxColumn(line);
    return toMarker({ ...diagnostic, line }, maxColumn);
  });
}

/**
 * Glyph-margin decorations.
 *
 * This is the one thing markers do not provide: an icon in the gutter that can
 * be clicked. One decoration per affected line, showing the most severe
 * diagnostic on it.
 */
export function toGlyphDecorations(
  diagnostics: readonly ValidationError[],
  lineCount: number,
): editor.IModelDeltaDecoration[] {
  const worstByLine = new Map<number, ValidationSeverity>();
  const rank: Record<ValidationSeverity, number> = { info: 0, warning: 1, error: 2 };

  for (const diagnostic of diagnostics) {
    const line = Math.min(Math.max(1, diagnostic.line), lineCount);
    const current = worstByLine.get(line);
    if (!current || rank[diagnostic.type] > rank[current]) {
      worstByLine.set(line, diagnostic.type);
    }
  }

  const messagesByLine = new Map<number, string[]>();
  for (const diagnostic of diagnostics) {
    const line = Math.min(Math.max(1, diagnostic.line), lineCount);
    const list = messagesByLine.get(line) ?? [];
    list.push(diagnostic.message);
    messagesByLine.set(line, list);
  }

  return [...worstByLine.entries()].map(([line, severity]) => ({
    range: { startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: 1 },
    options: {
      glyphMarginClassName: `fileview-glyph fileview-glyph-${severity}`,
      glyphMarginHoverMessage: (messagesByLine.get(line) ?? []).map((value) => ({ value })),
      stickiness: 1 /* NeverGrowsWhenTypingAtEdges */,
    },
  }));
}
