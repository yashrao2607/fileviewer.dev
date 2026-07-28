import Editor from '@monaco-editor/react';
import { useMonacoThemeId } from '@/hooks/useCustomTheme';
import { useSettingsStore } from '@/stores/settingsStore';
import { setupMonaco } from './monacoSetup';

setupMonaco();

interface CodePaneProps {
  value: string;
  /** Monaco language id, e.g. `json`. */
  language: string;
  readOnly?: boolean;
  onChange?: (value: string) => void;
  /** Rendered while Monaco loads. */
  placeholder?: string;
}

/**
 * A plain Monaco pane, not tied to a tab.
 *
 * `MonacoWrapper` owns per-tab models, undo history and diagnostics — none of
 * which apply to a conversion preview, a schema draft or a query result. This
 * is the same editor with none of that machinery.
 */
export function CodePane({
  value,
  language,
  readOnly = true,
  onChange,
  placeholder,
}: CodePaneProps) {
  const themeId = useMonacoThemeId();
  const fontSize = useSettingsStore((state) => state.fontSize);
  const wordWrap = useSettingsStore((state) => state.wordWrap);

  if (value.length === 0 && placeholder) {
    return (
      <div className="flex h-full items-center justify-center bg-surface p-6 text-center">
        <p className="max-w-xs text-sm text-tertiary">{placeholder}</p>
      </div>
    );
  }

  return (
    <Editor
      value={value}
      language={language}
      theme={themeId}
      onChange={(next) => onChange?.(next ?? '')}
      loading={
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-subtle border-t-accent" />
      }
      options={{
        readOnly,
        // A read-only pane with a blinking caret invites edits that will not take.
        domReadOnly: readOnly,
        renderValidationDecorations: 'on',
        fontSize,
        fontFamily: 'var(--font-mono)',
        wordWrap: wordWrap ? 'on' : 'off',
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        lineNumbersMinChars: 3,
        folding: true,
        renderLineHighlight: readOnly ? 'none' : 'line',
        scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
      }}
    />
  );
}
