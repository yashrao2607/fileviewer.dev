import type { Ajv, ErrorObject } from 'ajv';
import { positionToLineColumn } from '@/lib/formats/position';
import { dialectOf, loadAjv, resetAjvCache, type SchemaDialect } from '@/lib/schema/ajvLoader';
import type { ValidationError } from '@/types/file';

/**
 * Scope-aware duplicate-key detection.
 *
 * A regex sweep over the whole document would flag `"name"` appearing in two
 * sibling objects, which is perfectly legal JSON. Correctness requires tracking
 * object scopes, so this walks the text once with a tiny state machine: it
 * knows where strings end (including escapes), which braces open objects, and
 * which strings are keys rather than values.
 */
export function findDuplicateKeys(content: string): ValidationError[] {
  const errors: ValidationError[] = [];

  /** One entry per open object; maps key → line where it first appeared. */
  const scopes: Map<string, number>[] = [];
  /** Tracks whether the current container is an object (vs an array). */
  const containers: ('object' | 'array')[] = [];

  let index = 0;
  /** The most recently closed string, and where it started. */
  let pendingString: { value: string; start: number } | null = null;

  while (index < content.length) {
    const char = content[index];

    if (char === '"') {
      const start = index;
      index++;
      let value = '';

      while (index < content.length) {
        const inner = content[index];
        if (inner === '\\') {
          // Skip the escape and the character it escapes.
          value += content.slice(index, index + 2);
          index += 2;
          continue;
        }
        if (inner === '"') {
          index++;
          break;
        }
        value += inner;
        index++;
      }

      pendingString = { value, start };
      continue;
    }

    if (char === '{') {
      scopes.push(new Map());
      containers.push('object');
      pendingString = null;
      index++;
      continue;
    }

    if (char === '}') {
      scopes.pop();
      containers.pop();
      pendingString = null;
      index++;
      continue;
    }

    if (char === '[') {
      containers.push('array');
      pendingString = null;
      index++;
      continue;
    }

    if (char === ']') {
      containers.pop();
      pendingString = null;
      index++;
      continue;
    }

    if (char === ':') {
      // The string immediately before a colon is a key in the current object.
      const scope = scopes.at(-1);
      if (pendingString && scope && containers.at(-1) === 'object') {
        const { value, start } = pendingString;
        const firstLine = scope.get(value);

        if (firstLine !== undefined) {
          const { line, column } = positionToLineColumn(content, start);
          errors.push({
            type: 'warning',
            message: `Duplicate key "${value}" — first defined on line ${firstLine}. The last value wins.`,
            line,
            column,
            position: start,
            length: value.length + 2,
            code: 'json.duplicate-key',
          });
        } else {
          scope.set(value, positionToLineColumn(content, start).line);
        }
      }
      pendingString = null;
      index++;
      continue;
    }

    if (char === ',') {
      pendingString = null;
    }

    index++;
  }

  return errors;
}

/**
 * Ajv is loaded on demand.
 *
 * It is ~120 KB and only reachable when the user has configured a JSON Schema,
 * which most never will — a static import would put that on every page load.
 * Validation stays synchronous, so the first analysis after a schema is set
 * runs without it; `onSchemaEngineReady` fires when the module lands and the
 * document is analysed again, which is imperceptible in practice.
 */
const engines = new Map<SchemaDialect, Ajv>();
const loading = new Map<SchemaDialect, Promise<void>>();
let engineReadyHandler: (() => void) | null = null;

/** Registered by `stores/coordination.ts` to re-analyse once Ajv is available. */
export function onSchemaEngineReady(handler: (() => void) | null): void {
  engineReadyHandler = handler;
}

/**
 * The build that can compile `dialect`, if it has already landed.
 *
 * Ajv ships one build per draft family and the default is draft-07 only, so
 * the dialect the schema declares decides which module is fetched.
 */
function ensureSchemaEngine(dialect: SchemaDialect): Ajv | null {
  const ready = engines.get(dialect);
  if (ready) return ready;
  if (loading.has(dialect)) return null;

  const request = loadAjv(dialect)
    .then((instance) => {
      engines.set(dialect, instance);
      engineReadyHandler?.();
    })
    .catch((error) => {
      console.warn('[validators] JSON Schema engine failed to load.', error);
    });

  loading.set(dialect, request);
  return null;
}

/** Test helper — forgets the loaded engines. */
export function resetSchemaEngine(): void {
  engines.clear();
  loading.clear();
  resetAjvCache();
}

/** Await the engine. Only tests need this; the app converges on its own. */
export async function whenSchemaEngineReady(dialect: SchemaDialect = 'draft-07'): Promise<void> {
  ensureSchemaEngine(dialect);
  await loading.get(dialect);
}

/** Locate a JSON Pointer (`/a/b/0`) in the source text, for error placement. */
export function locatePointer(content: string, pointer: string): number {
  if (!pointer || pointer === '/') return 0;

  const segments = pointer
    .split('/')
    .slice(1)
    .map((segment) => segment.replace(/~1/g, '/').replace(/~0/g, '~'));

  let searchFrom = 0;
  for (const segment of segments) {
    // Array indices have no textual anchor; keep the position we have.
    if (/^\d+$/.test(segment)) continue;

    const needle = `"${segment}"`;
    const found = content.indexOf(needle, searchFrom);
    if (found === -1) break;
    searchFrom = found;
  }

  return searchFrom;
}

/** Convert one Ajv error into an editor diagnostic anchored in the source. */
function schemaErrorToDiagnostic(content: string, error: ErrorObject): ValidationError {
  const pointer = error.instancePath;
  const position = locatePointer(content, pointer);
  const { line, column } = positionToLineColumn(content, position);
  const where = pointer.length > 0 ? pointer : 'document root';

  return {
    type: 'error',
    message: `${where} ${error.message ?? 'failed schema validation'}`,
    line,
    column,
    position,
    code: 'json.schema',
  };
}

export interface JsonValidationOptions {
  /** Raw JSON Schema text supplied by the user. Empty disables the check. */
  schemaText?: string;
}

/**
 * Semantic checks that run after a successful parse: duplicate keys, plus
 * JSON Schema validation when the user has configured a schema.
 */
export function validateJson(
  content: string,
  data: unknown,
  options: JsonValidationOptions = {},
): ValidationError[] {
  const errors: ValidationError[] = [...findDuplicateKeys(content)];

  const schemaText = options.schemaText?.trim();
  if (!schemaText || data === null) return errors;

  let schema: unknown;
  try {
    schema = JSON.parse(schemaText);
  } catch (error) {
    errors.push({
      type: 'warning',
      message: `The configured JSON Schema is not valid JSON: ${
        error instanceof Error ? error.message : 'parse failed'
      }`,
      line: 1,
      column: 1,
      code: 'json.schema-invalid',
    });
    return errors;
  }

  const engine = ensureSchemaEngine(dialectOf(schema));
  // Still downloading; this document is re-analysed the moment it arrives.
  if (!engine) return errors;

  try {
    const validate = engine.compile(schema as object);
    if (!validate(data) && validate.errors) {
      // Cap the output: a mismatched schema can produce thousands of errors,
      // and a wall of squiggles helps nobody.
      for (const error of validate.errors.slice(0, 50)) {
        errors.push(schemaErrorToDiagnostic(content, error));
      }
      if (validate.errors.length > 50) {
        errors.push({
          type: 'info',
          message: `${validate.errors.length - 50} further schema errors were not shown.`,
          line: 1,
          column: 1,
          code: 'json.schema-truncated',
        });
      }
    }
  } catch (error) {
    errors.push({
      type: 'warning',
      message: `The configured JSON Schema could not be compiled: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
      line: 1,
      column: 1,
      code: 'json.schema-invalid',
    });
  }

  return errors;
}
