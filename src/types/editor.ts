export interface CursorPosition {
  /** 1-based. */
  line: number;
  /** 1-based. */
  column: number;
}

export interface SelectionInfo {
  /** Number of characters currently selected across all cursors. */
  characters: number;
  /** Number of lines touched by the selection. */
  lines: number;
}

export type EditorStatus = 'idle' | 'loading' | 'ready' | 'error';
