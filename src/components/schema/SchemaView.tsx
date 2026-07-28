import { Library, Save, Sparkles, Trash2, Upload } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { monacoLanguageFor } from '@/lib/editor/languageMap';
import { fetchTextFromUrl, UrlFetchError, validateFetchUrl } from '@/lib/file/fetchUrl';
import {
  EMPTY_VALIDATION,
  generateSchema,
  parseDataForSchema,
  type SchemaValidationResult,
  validateAgainstSchema,
} from '@/lib/schema/schemaEngine';
import { cn } from '@/lib/utils';
import { useSchemaStore } from '@/stores/schemaStore';
import { useToastStore } from '@/stores/toastStore';
import type { FileTab } from '@/types/file';
import { CodePane } from '../editor/CodePane';
import { Button } from '../ui/Button';
import { SchemaDataPane } from './SchemaDataPane';
import { SchemaResultsPanel } from './SchemaResultsPanel';

export function SchemaView({ tab }: { tab: FileTab }) {
  const draft = useSchemaStore((state) => state.draft);
  const setDraft = useSchemaStore((state) => state.setDraft);
  const schemas = useSchemaStore((state) => state.schemas);
  const activeSchemaId = useSchemaStore((state) => state.activeSchemaId);
  const saveSchema = useSchemaStore((state) => state.saveSchema);
  const loadSchema = useSchemaStore((state) => state.loadSchema);
  const deleteSchema = useSchemaStore((state) => state.deleteSchema);
  const recordValidation = useSchemaStore((state) => state.recordValidation);

  const showToast = useToastStore((state) => state.addToast);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [result, setResult] = useState<SchemaValidationResult | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [reveal, setReveal] = useState<{ line: number; column: number; nonce: number } | null>(
    null,
  );

  const data = tab.parseResult?.data ?? null;

  const validate = useCallback(async () => {
    if (draft.trim().length === 0) {
      setResult(null);
      return;
    }

    setIsValidating(true);
    const outcome = await validateAgainstSchema({
      content: tab.content,
      format: tab.format,
      schemaText: draft,
      ...(data !== null ? { data } : {}),
    });

    setResult(outcome);
    setIsValidating(false);

    recordValidation({
      schemaId: activeSchemaId,
      schemaName: schemas.find((entry) => entry.id === activeSchemaId)?.name ?? 'Inline schema',
      dataFile: tab.name,
      valid: outcome.valid && outcome.fatal === null,
      errorCount: outcome.summary.totalErrors,
    });
  }, [activeSchemaId, data, draft, recordValidation, schemas, tab.content, tab.format, tab.name]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `tab.id` is the trigger — switching files invalidates a result computed against the previous one
  useEffect(() => {
    setResult(null);
  }, [tab.id]);

  const errors = useMemo(() => result?.errors ?? EMPTY_VALIDATION.errors, [result]);

  const autoGenerate = () => {
    if (data === null) {
      showToast({
        type: 'error',
        message: 'This document could not be parsed, so no schema can be inferred from it.',
      });
      return;
    }

    setDraft(generateSchema(data, tab.name));
    showToast({ type: 'success', message: 'Schema generated from this document.' });
  };

  const uploadSchema = async (file: File | undefined) => {
    if (!file) return;
    try {
      setDraft(await file.text());
      showToast({ type: 'success', message: `Loaded ${file.name}.` });
    } catch {
      showToast({ type: 'error', message: 'That file could not be read.' });
    }
  };

  const fetchSchema = async () => {
    const input = window.prompt('Schema URL');
    if (!input) return;

    try {
      // Validate first so a rejected host reports its own message rather
      // than surfacing as a network failure.
      validateFetchUrl(input);
      const fetched = await fetchTextFromUrl(input);
      setDraft(fetched.content);
      showToast({ type: 'success', message: 'Schema fetched.' });
    } catch (error) {
      showToast({
        type: 'error',
        message:
          error instanceof UrlFetchError || error instanceof Error
            ? error.message
            : 'The schema could not be fetched.',
      });
    }
  };

  const save = () => {
    if (draft.trim().length === 0) return;
    const name = window.prompt('Name this schema', `${tab.name} schema`);
    if (!name) return;
    saveSchema(name);
    showToast({ type: 'success', message: 'Schema saved to your library.' });
  };

  // The engine only reads JSON and YAML; the view is not offered for others,
  // but a defensive message beats a confusing empty pane.
  const supported = tab.format === 'json' || tab.format === 'yaml';
  if (!supported) {
    return (
      <div className="flex h-full items-center justify-center bg-surface p-8 text-center">
        <p className="max-w-sm text-sm text-secondary">
          Schema validation covers JSON and YAML documents.
        </p>
      </div>
    );
  }

  let parseError: string | null = null;
  if (data === null) {
    try {
      parseDataForSchema(tab.content, tab.format);
    } catch (error) {
      parseError = error instanceof Error ? error.message : 'The document could not be parsed.';
    }
  }

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex flex-wrap items-center gap-2 border-b border-subtle bg-elevated/30 px-3 py-1.5">
        <Button
          size="sm"
          variant="primary"
          onClick={validate}
          disabled={isValidating}
          aria-label="Validate against schema"
        >
          {isValidating ? 'Validating…' : 'Validate'}
        </Button>
        <Button size="sm" variant="secondary" onClick={autoGenerate}>
          <Sparkles className="h-3.5 w-3.5" />
          Auto-generate
        </Button>
        <Button size="sm" variant="ghost" onClick={() => fileInputRef.current?.click()}>
          <Upload className="h-3.5 w-3.5" />
          Upload
        </Button>
        <Button size="sm" variant="ghost" onClick={fetchSchema}>
          From URL
        </Button>
        <Button size="sm" variant="ghost" onClick={save} disabled={draft.trim().length === 0}>
          <Save className="h-3.5 w-3.5" />
          Save
        </Button>

        {schemas.length > 0 && (
          <div className="flex items-center gap-1">
            <Library className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
            <label className="sr-only" htmlFor="schema-library">
              Saved schemas
            </label>
            <select
              id="schema-library"
              value={activeSchemaId ?? ''}
              onChange={(event) => event.target.value && loadSchema(event.target.value)}
              className="h-7 max-w-44 rounded-md border border-subtle bg-surface px-2 text-xs text-primary outline-none focus-visible:border-accent"
            >
              <option value="">Saved schemas…</option>
              {schemas.map((schema) => (
                <option key={schema.id} value={schema.id}>
                  {schema.name}
                </option>
              ))}
            </select>
            {activeSchemaId && (
              <Button
                size="icon"
                variant="ghost"
                onClick={() => deleteSchema(activeSchemaId)}
                aria-label="Delete saved schema"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        )}

        <span className="ml-auto text-xs text-tertiary">
          {schemas.length}/20 saved · draft 2020-12
        </span>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.schema.json"
          className="sr-only"
          onChange={(event) => {
            void uploadSchema(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section className="flex min-h-0 min-w-0 flex-1 flex-col border-subtle lg:border-r">
          <h3 className="border-b border-subtle bg-elevated/20 px-3 py-1.5 text-xs text-tertiary">
            JSON Schema
          </h3>
          <div className="min-h-0 flex-1">
            <CodePane value={draft} language="json" readOnly={false} onChange={setDraft} />
          </div>
        </section>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          <h3 className="border-b border-subtle bg-elevated/20 px-3 py-1.5 text-xs text-tertiary">
            {tab.name}
            {errors.length > 0 && (
              <span className={cn('ml-2 text-error')}>
                {errors.length} {errors.length === 1 ? 'issue' : 'issues'}
              </span>
            )}
          </h3>
          <div className="min-h-0 flex-1">
            {parseError ? (
              <div className="flex h-full items-center justify-center p-6 text-center">
                <p className="max-w-xs text-sm text-error">{parseError}</p>
              </div>
            ) : (
              <SchemaDataPane
                content={tab.content}
                language={monacoLanguageFor(tab.format)}
                errors={errors}
                reveal={reveal}
              />
            )}
          </div>
        </section>
      </div>

      <div className="h-48 shrink-0 border-t border-subtle">
        <SchemaResultsPanel
          result={result}
          isValidating={isValidating}
          onSelectError={(line, column) => setReveal({ line, column, nonce: Date.now() })}
        />
      </div>
    </div>
  );
}
