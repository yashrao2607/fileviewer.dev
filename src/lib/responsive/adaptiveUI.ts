import type { editor } from 'monaco-editor';
import type { Breakpoint } from '@/hooks/useResponsive';

/**
 * Minimum touch target, from both the Apple and Material guidelines.
 * Exported so components can assert against it rather than guess.
 */
export const TOUCH_TARGET_MIN_PX = 44;

/** Rows rendered beyond the viewport by the virtualisers. */
export const OVERSCAN: Record<Breakpoint, number> = {
  mobile: 5,
  tablet: 10,
  desktop: 15,
};

/**
 * Canvas resolution multiplier for the graph.
 *
 * A phone's device pixel ratio is often 3; rendering a thousand nodes at 3× is
 * nine times the fill rate of 1× for a display small enough that the difference
 * is barely visible. Halving it is the single biggest win for graph smoothness
 * on mobile.
 */
export const CANVAS_DPR_SCALE: Record<Breakpoint, number> = {
  mobile: 0.5,
  tablet: 0.75,
  desktop: 1,
};

/** Which chrome each viewport can afford. */
export interface VisibilityRules {
  statusBar: boolean;
  minimap: boolean;
  glyphMargin: boolean;
  folding: boolean;
  lineNumbers: boolean;
  tabLabels: boolean;
  splitView: boolean;
}

const VISIBILITY: Record<Breakpoint, VisibilityRules> = {
  mobile: {
    statusBar: false,
    minimap: false,
    glyphMargin: false,
    folding: false,
    lineNumbers: false,
    tabLabels: false,
    splitView: false,
  },
  tablet: {
    statusBar: true,
    minimap: false,
    glyphMargin: false,
    folding: true,
    lineNumbers: true,
    tabLabels: true,
    splitView: true,
  },
  desktop: {
    statusBar: true,
    minimap: true,
    glyphMargin: true,
    folding: true,
    lineNumbers: true,
    tabLabels: true,
    splitView: true,
  },
};

export function visibilityFor(breakpoint: Breakpoint): VisibilityRules {
  return VISIBILITY[breakpoint];
}

/**
 * Editor font size adjusted for the viewport.
 *
 * Scaled rather than fixed: the same 13px that reads comfortably on a laptop is
 * cramped on a phone held at arm's length, and mean on a 4K display.
 */
export function adaptiveFontSize(baseSize: number, breakpoint: Breakpoint): number {
  const scale: Record<Breakpoint, number> = { mobile: 1.08, tablet: 1, desktop: 1 };
  return Math.round(baseSize * scale[breakpoint]);
}

/**
 * Monaco options that cost more than they are worth on a small screen.
 *
 * Every one of these is a real per-keystroke or per-frame cost: the minimap
 * re-renders the whole document, folding walks it, and occurrence highlighting
 * re-scans on every cursor move.
 */
export const MOBILE_EDITOR_OPTIONS: editor.IEditorOptions = {
  minimap: { enabled: false },
  glyphMargin: false,
  folding: false,
  lineNumbers: 'off',
  lineDecorationsWidth: 0,
  lineNumbersMinChars: 0,
  renderWhitespace: 'none',
  occurrencesHighlight: 'off',
  selectionHighlight: false,
  codeLens: false,
  links: false,
  colorDecorators: false,
  // `hover.enabled` is a string here, not a boolean — Monaco accepts
  // 'on' | 'off' | 'onKeyboardModifier'.
  hover: { enabled: 'off' },
  parameterHints: { enabled: false },
  suggestOnTriggerCharacters: false,
  // A phone has no hover, so the scrollbar has to be visible to be usable.
  scrollbar: { verticalScrollbarSize: 14, horizontalScrollbarSize: 14 },
};
