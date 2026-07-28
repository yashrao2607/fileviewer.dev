import type { Ajv, ErrorObject } from 'ajv';
import { parse as parseYamlText } from 'yaml';
import { inferJsonSchema, JSON_SCHEMA_DIALECT } from '@/lib/formats/jsonSchema';
import { positionToLineColumn } from '@/lib/formats/position';
import { locatePointer } from '@/lib/validators/json';
import type { FileFormat, ValidationError } from '@/types/file';
import { dialectOf, loadAjv, resetAjvCache, UnsupportedDialectError } from './ajvLoader';

export type SchemaSeverity = 'error' | 'warning';

export interface SchemaValidationError {
  /** JSONPath to the offending value, e.g. `$.users[0].age`. */
  path: string;
  /** JSON Pointer form, kept because Ajv speaks pointers. */
  pointer: string;
  message: string;
  /** The schema keyword that failed: `type`, `required`, `pattern`, … */
  keyword: string;
  schemaPath: string;
  severity: SchemaSeverity;
  details?: Record<string, unknown>;
  /** 1-based position in the data document, when it can be located. */
  line: number;
  column: number;
}

export interface SchemaValidationResult {
  valid: boolean;
  errors: SchemaValidationError[];
  summary: {
    totalErrors: number;
    totalWarnings: number;
    /** Error count per keyword, for the "type: 5, required: 2" breakdown. */
    errorCategories: Record<string, number>;
  };
  performance: { totalMs: number };
  /** Set when validation could not run at all (bad schema, engine missing). */
  fatal: string | null;
}

/** Ajv can emit thousands of errors from one mismatched schema. */
const MAX_ERRORS = 200;

export const EMPTY_VALIDATION: SchemaValidationResult = {
  valid: true,
  errors: [],
  summary: { totalErrors: 0, totalWarnings: 0, errorCategories: {} },
  performance: { totalMs: 0 },
  fatal: null,
};

/**
 * Ajv is loaded on demand, in the build that matches the schema's draft.
 *
 * Unlike the inline validator in `validators/json.ts`, the schema *view* is an
 * explicit user action — the user is waiting for a result — so this exposes an
 * async API and awaits the module rather than skipping the first run.
 */
async function getEngine(schema: unknown): Promise<Ajv> {
  return loadAjv(dialectOf(schema), { allErrors: true, verbose: true });
}

/** Test helper — forgets every cached engine. */
export function resetSchemaEngineCache(): void {
  resetAjvCache();
}

/**
 * Turn an Ajv instance path (`/users/0/age`) into a JSONPath.
 *
 * The two notations exist for different audiences: pointers are what the
 * validator produces, JSONPath is what the rest of this app — tree, graph,
 * query — speaks.
 */
export function pointerToJsonPath(pointer: string): string {
  if (!pointer || pointer === '/') return '$';

  return pointer
    .split('/')
    .slice(1)
    .reduce((path, raw) => {
      const segment = raw.replace(/~1/g, '/').replace(/~0/g, '~');
      if (/^\d+$/.test(segment)) return `${path}[${segment}]`;
      if (/^[A-Za-z_$][\w$]*$/.test(segment)) return `${path}.${segment}`;
      return `${path}['${segment.replace(/'/g, "\\'")}']`;
    }, '$');
}

/** A readable sentence for one Ajv error, including the offending value. */
function describe(error: ErrorObject): string {
  const keyword = error.keyword;
  const base = error.message ?? 'failed validation';

  if (keyword === 'required') {
    const missing = (error.params as { missingProperty?: string }).missingProperty;
    return missing ? `is missing required property "${missing}"` : base;
  }
  if (keyword === 'additionalProperties') {
    const extra = (error.params as { additionalProperty?: string }).additionalProperty;
    return extra ? `has unexpected property "${extra}"` : base;
  }
  if (keyword === 'enum') {
    const allowed = (error.params as { allowedValues?: unknown[] }).allowedValues;
    return allowed ? `${base}: ${allowed.map((value) => JSON.stringify(value)).join(', ')}` : base;
  }
  return base;
}

/** Parse the data document for whichever format the tab holds. */
export function parseDataForSchema(content: string, format: FileFormat): unknown {
  switch (format) {
    case 'json':
      return JSON.parse(content);
    case 'yaml':
      return parseYamlText(content, { maxAliasCount: 100 });
    default:
      throw new Error(`Schema validation does not support ${format.toUpperCase()} documents.`);
  }
}

export interface SchemaValidationInput {
  /** Raw text of the data document, used to place errors in the source. */
  content: string;
  format: FileFormat;
  /** Raw JSON Schema text. */
  schemaText: string;
  /** Pre-parsed data, when the caller already has it. */
  data?: unknown;
}

/**
 * Validate a document against a JSON Schema.
 *
 * Never throws: every failure mode — unparseable data, unparseable schema, a
 * schema Ajv refuses to compile, the engine failing to download — comes back as
 * a result the panel can render.
 */
export async function validateAgainstSchema(
  input: SchemaValidationInput,
): Promise<SchemaValidationResult> {
  const started = performance.now();

  const fail = (message: string): SchemaValidationResult => ({
    ...EMPTY_VALIDATION,
    valid: false,
    fatal: message,
    performance: { totalMs: performance.now() - started },
  });

  const schemaText = input.schemaText.trim();
  if (schemaText.length === 0) {
    return { ...EMPTY_VALIDATION, performance: { totalMs: performance.now() - started } };
  }

  let schema: unknown;
  try {
    schema = JSON.parse(schemaText);
  } catch (error) {
    return fail(
      `The schema is not valid JSON: ${error instanceof Error ? error.message : 'parse failed'}`,
    );
  }

  let data: unknown;
  try {
    data = input.data !== undefined ? input.data : parseDataForSchema(input.content, input.format);
  } catch (error) {
    return fail(
      `The document could not be parsed: ${error instanceof Error ? error.message : 'parse failed'}`,
    );
  }

  let engine: Ajv;
  try {
    engine = await getEngine(schema);
  } catch (error) {
    return fail(
      error instanceof UnsupportedDialectError
        ? error.message
        : 'The JSON Schema engine could not be loaded. Check your connection.',
    );
  }

  let validate: ReturnType<Ajv['compile']>;
  try {
    validate = engine.compile(schema as object);
  } catch (error) {
    return fail(
      `The schema could not be compiled: ${error instanceof Error ? error.message : 'unknown error'}`,
    );
  }

  const valid = validate(data) as boolean;
  const raw = validate.errors ?? [];

  const errors: SchemaValidationError[] = raw.slice(0, MAX_ERRORS).map((error) => {
    const pointer = error.instancePath;
    const position = locatePointer(input.content, pointer);
    const { line, column } = positionToLineColumn(input.content, position);

    return {
      path: pointerToJsonPath(pointer),
      pointer: pointer.length > 0 ? pointer : '/',
      message: describe(error),
      keyword: error.keyword,
      schemaPath: error.schemaPath,
      severity: 'error',
      details: error.params as Record<string, unknown>,
      line,
      column,
    };
  });

  if (raw.length > MAX_ERRORS) {
    errors.push({
      path: '$',
      pointer: '/',
      message: `${raw.length - MAX_ERRORS} further errors were not listed.`,
      keyword: 'truncated',
      schemaPath: '#',
      severity: 'warning',
      line: 1,
      column: 1,
    });
  }

  const errorCategories: Record<string, number> = {};
  for (const error of errors) {
    if (error.severity !== 'error') continue;
    errorCategories[error.keyword] = (errorCategories[error.keyword] ?? 0) + 1;
  }

  return {
    valid,
    errors,
    summary: {
      totalErrors: errors.filter((error) => error.severity === 'error').length,
      totalWarnings: errors.filter((error) => error.severity === 'warning').length,
      errorCategories,
    },
    performance: { totalMs: performance.now() - started },
    fatal: null,
  };
}

/** Convert schema errors into the app's diagnostic shape, for Monaco markers. */
export function toDiagnostics(errors: readonly SchemaValidationError[]): ValidationError[] {
  return errors.map((error) => ({
    type: error.severity,
    message: `${error.keyword}: ${error.path === '$' ? 'document root' : error.path} ${error.message}`,
    line: error.line,
    column: error.column,
    code: `schema.${error.keyword}`,
  }));
}

/** Generate a schema describing `data`, as the "Auto-generate" button does. */
export function generateSchema(data: unknown, title?: string): string {
  return `${JSON.stringify(inferJsonSchema(data, title), null, 2)}\n`;
}

export { JSON_SCHEMA_DIALECT };
