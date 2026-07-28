import { Check, Download, Link2, RotateCcw, Trash2, TriangleAlert, Upload } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { copyToClipboard } from '@/lib/clipboard';
import { BUILT_IN_THEMES } from '@/lib/themes/builtInThemes';
import {
  COLOR_GROUPS,
  COLOR_LABELS,
  contrastIssues,
  isValidColor,
  type Theme,
  type ThemeColors,
} from '@/lib/themes/themeEngine';
import {
  exportTheme,
  importThemeFile,
  ThemeValidationError,
  themeShareUrl,
} from '@/lib/themes/themeIO';
import { cn } from '@/lib/utils';
import { draftFrom, isCustomTheme, useThemeStore } from '@/stores/themeStore';
import { useToastStore } from '@/stores/toastStore';
import { Button } from '../ui/Button';
import { ThemePreview } from './ThemePreview';

/**
 * Theme picker and editor.
 *
 * Editing works on a draft rather than on the applied theme: a half-typed hex
 * value would otherwise repaint the whole app on every keystroke, and there
 * would be no way back from a mistake.
 */
export function ThemeEditor() {
  const activeThemeId = useThemeStore((state) => state.activeThemeId);
  const customThemes = useThemeStore((state) => state.customThemes);
  const previewTheme = useThemeStore((state) => state.previewTheme);
  const setActiveTheme = useThemeStore((state) => state.setActiveTheme);
  const saveTheme = useThemeStore((state) => state.saveTheme);
  const deleteTheme = useThemeStore((state) => state.deleteTheme);
  const keepPreviewTheme = useThemeStore((state) => state.keepPreviewTheme);
  const resetToDefault = useThemeStore((state) => state.resetToDefault);
  const findTheme = useThemeStore((state) => state.findTheme);

  const showToast = useToastStore((state) => state.addToast);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [draft, setDraft] = useState<Theme | null>(null);
  const [copied, setCopied] = useState(false);

  const themes = useMemo(() => [...BUILT_IN_THEMES, ...customThemes], [customThemes]);
  const issues = useMemo(() => (draft ? contrastIssues(draft) : []), [draft]);

  const startEditing = (base: Theme) => setDraft(draftFrom(base));

  const updateColor = (key: keyof ThemeColors, value: string) => {
    setDraft((current) =>
      current ? { ...current, colors: { ...current.colors, [key]: value } } : current,
    );
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const imported = await importThemeFile(file);
      saveTheme(imported);
      showToast({ type: 'success', message: `Imported “${imported.name}”.` });
    } catch (error) {
      showToast({
        type: 'error',
        message:
          error instanceof ThemeValidationError ? error.message : 'That theme could not be read.',
      });
    }
  };

  const share = async (theme: Theme) => {
    const ok = await copyToClipboard(themeShareUrl(theme));
    setCopied(ok);
    setTimeout(() => setCopied(false), 1500);
    if (!ok) showToast({ type: 'error', message: 'Could not copy the link.' });
  };

  if (draft) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
        <div className="flex min-h-0 w-full flex-col lg:w-72">
          <label className="mb-2 block text-xs text-tertiary" htmlFor="theme-name">
            Theme name
          </label>
          <input
            id="theme-name"
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            className="h-8 rounded-md border border-subtle bg-surface px-2 text-sm text-primary outline-none focus-visible:border-accent"
          />

          <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-auto pr-1">
            {COLOR_GROUPS.map((group) => (
              <fieldset key={group.label}>
                <legend className="mb-1 text-[11px] uppercase tracking-wide text-tertiary">
                  {group.label}
                </legend>
                <div className="space-y-1">
                  {group.keys.map((key) => (
                    <div key={key} className="flex items-center gap-2">
                      <input
                        type="color"
                        value={
                          isValidColor(draft.colors[key])
                            ? draft.colors[key].slice(0, 7)
                            : '#000000'
                        }
                        onChange={(event) => updateColor(key, event.target.value)}
                        aria-label={`${COLOR_LABELS[key]} colour`}
                        className="h-6 w-8 shrink-0 cursor-pointer rounded border border-subtle bg-transparent p-0"
                      />
                      <span className="min-w-0 flex-1 truncate text-xs text-secondary">
                        {COLOR_LABELS[key]}
                      </span>
                      <input
                        value={draft.colors[key]}
                        onChange={(event) => updateColor(key, event.target.value)}
                        spellCheck={false}
                        aria-label={`${COLOR_LABELS[key]} hex value`}
                        className={cn(
                          'h-6 w-20 rounded border bg-surface px-1.5 font-mono text-[11px] text-primary outline-none',
                          isValidColor(draft.colors[key])
                            ? 'border-subtle focus-visible:border-accent'
                            : 'border-error',
                        )}
                      />
                    </div>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2">
          {issues.length > 0 && (
            <div className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {issues.length} colour {issues.length === 1 ? 'pair falls' : 'pairs fall'} below the
                WCAG contrast minimum — for example {COLOR_LABELS[issues[0]?.key ?? 'textPrimary']}{' '}
                on {COLOR_LABELS[issues[0]?.against ?? 'bgSurface']} at{' '}
                {issues[0]?.ratio.toFixed(1)}:1. The theme still saves.
              </span>
            </div>
          )}

          <div className="min-h-0 flex-1">
            <ThemePreview theme={draft} />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              disabled={!Object.values(draft.colors).every(isValidColor)}
              onClick={() => {
                saveTheme(draft);
                setDraft(null);
                showToast({ type: 'success', message: 'Theme saved and applied.' });
              }}
            >
              Save and apply
            </Button>
            <Button size="sm" variant="ghost" onClick={() => exportTheme(draft)}>
              <Download className="h-3.5 w-3.5" />
              Export
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void share(draft)}>
              {copied ? (
                <Check className="h-3.5 w-3.5 text-success" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              Copy link
            </Button>
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setDraft(null)}>
              Cancel
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {previewTheme && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-accent/30 bg-accent-muted px-3 py-2 text-xs text-primary">
          <span className="min-w-0 flex-1">
            Previewing “{previewTheme.name}” from a shared link. It is not saved yet.
          </span>
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              keepPreviewTheme();
              showToast({ type: 'success', message: 'Theme added to your library.' });
            }}
          >
            Keep it
          </Button>
          <Button size="sm" variant="ghost" onClick={resetToDefault}>
            Discard
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onClick={() => fileInputRef.current?.click()}>
          <Upload className="h-3.5 w-3.5" />
          Import theme
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => startEditing(findTheme(activeThemeId) ?? (BUILT_IN_THEMES[0] as Theme))}
        >
          Create a theme
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={resetToDefault}
          disabled={activeThemeId === null}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Use the default
        </Button>
        <span className="ml-auto text-xs text-tertiary">{customThemes.length}/20 custom</span>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          className="sr-only"
          onChange={(event) => {
            void upload(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>

      <ul className="grid gap-2 sm:grid-cols-2">
        {themes.map((theme) => {
          const isActive = theme.id === activeThemeId;

          return (
            <li key={theme.id}>
              <div
                className={cn(
                  'rounded-lg border p-2 transition-colors',
                  isActive
                    ? 'border-accent bg-accent-muted'
                    : 'border-subtle hover:border-prominent',
                )}
              >
                <button
                  type="button"
                  onClick={() => setActiveTheme(theme.id)}
                  aria-pressed={isActive}
                  className="flex w-full items-center gap-2 text-left"
                >
                  <span className="flex shrink-0 gap-0.5" aria-hidden="true">
                    {(
                      [
                        theme.colors.bgSurface,
                        theme.colors.accentPrimary,
                        theme.colors.syntaxKey,
                        theme.colors.syntaxString,
                      ] as const
                    ).map((color, index) => (
                      <span
                        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed four-swatch strip; position is the identity
                        key={index}
                        className="h-4 w-3 rounded-sm border border-subtle"
                        style={{ background: color }}
                      />
                    ))}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-primary">
                      {theme.name}
                    </span>
                    <span className="block truncate text-[11px] text-tertiary">
                      {theme.description || theme.author}
                    </span>
                  </span>
                  {isActive && <Check className="h-3.5 w-3.5 shrink-0 text-accent" />}
                </button>

                <div className="mt-1.5 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEditing(theme)}
                    className="rounded px-1.5 py-0.5 text-[11px] text-secondary hover:bg-hover hover:text-primary"
                  >
                    Duplicate and edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void share(theme)}
                    className="rounded px-1.5 py-0.5 text-[11px] text-secondary hover:bg-hover hover:text-primary"
                  >
                    Copy link
                  </button>
                  {isCustomTheme(theme.id) && (
                    <button
                      type="button"
                      onClick={() => deleteTheme(theme.id)}
                      aria-label={`Delete ${theme.name}`}
                      className="ml-auto rounded p-1 text-tertiary hover:bg-hover hover:text-error"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
