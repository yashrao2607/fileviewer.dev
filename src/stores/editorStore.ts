import type { editor } from 'monaco-editor';
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { QualityProfileName } from '@/lib/editor/largeFileStrategy';
import type { CursorPosition, EditorStatus, SelectionInfo } from '@/types/editor';

interface EditorStore {
  /** Live handle to the mounted Monaco instance. Not serialisable. */
  editorRef: editor.IStandaloneCodeEditor | null;
  monacoReady: boolean;
  status: EditorStatus;
  isReadonly: boolean;
  cursorPosition: CursorPosition;
  selection: SelectionInfo;
  /** Mirrors the active model's undo/redo availability for the toolbar. */
  canUndo: boolean;
  canRedo: boolean;
  /** Whether the diagnostics panel is expanded. */
  errorPanelOpen: boolean;
  /** Active quality profile name, surfaced in the status bar. */
  qualityProfile: QualityProfileName;

  setEditorRef: (instance: editor.IStandaloneCodeEditor | null) => void;
  setMonacoReady: (ready: boolean) => void;
  setStatus: (status: EditorStatus) => void;
  setReadonly: (value: boolean) => void;
  toggleReadonly: () => void;
  setCursorPosition: (position: CursorPosition) => void;
  setSelection: (selection: SelectionInfo) => void;
  setUndoRedo: (state: { canUndo: boolean; canRedo: boolean }) => void;
  setErrorPanelOpen: (open: boolean) => void;
  toggleErrorPanel: () => void;
  setQualityProfile: (profile: QualityProfileName) => void;
  reset: () => void;
}

const INITIAL_CURSOR: CursorPosition = { line: 1, column: 1 };
const INITIAL_SELECTION: SelectionInfo = { characters: 0, lines: 0 };

/**
 * Transient editor state.
 *
 * Deliberately not persisted: it describes the current session's editor, and
 * `editorRef` holds a live DOM-bound object that must never reach storage.
 */
export const useEditorStore = create<EditorStore>()(
  subscribeWithSelector((set, get) => ({
    editorRef: null,
    monacoReady: false,
    status: 'idle',
    // Phase 1 opens files read-only; Phase 2 ships the write toggle.
    isReadonly: true,
    cursorPosition: INITIAL_CURSOR,
    selection: INITIAL_SELECTION,
    canUndo: false,
    canRedo: false,
    errorPanelOpen: false,
    qualityProfile: 'full',

    setEditorRef: (instance) => set({ editorRef: instance }),
    setMonacoReady: (ready) => set({ monacoReady: ready }),
    setStatus: (status) => set({ status }),

    setReadonly: (value) => {
      set({ isReadonly: value });
      get().editorRef?.updateOptions({ readOnly: value });
    },

    toggleReadonly: () => {
      const next = !get().isReadonly;
      set({ isReadonly: next });
      get().editorRef?.updateOptions({ readOnly: next });
    },

    setCursorPosition: (position) => set({ cursorPosition: position }),
    setSelection: (selection) => set({ selection }),

    setUndoRedo: ({ canUndo, canRedo }) => {
      // Fired on every keystroke; skip the update when nothing changed so the
      // toolbar does not re-render while typing.
      const current = get();
      if (current.canUndo === canUndo && current.canRedo === canRedo) return;
      set({ canUndo, canRedo });
    },

    setErrorPanelOpen: (open) => set({ errorPanelOpen: open }),
    toggleErrorPanel: () => set({ errorPanelOpen: !get().errorPanelOpen }),
    setQualityProfile: (profile) => set({ qualityProfile: profile }),

    reset: () =>
      set({
        status: 'idle',
        cursorPosition: INITIAL_CURSOR,
        selection: INITIAL_SELECTION,
        canUndo: false,
        canRedo: false,
      }),
  })),
);

export const getEditorStore = (): EditorStore => useEditorStore.getState();
