import type { Ajv } from 'ajv';

export type SchemaDialect = 'draft-07' | 'draft-2019-09' | 'draft-2020-12' | 'draft-04';

/**
 * Which draft a schema declares.
 *
 * Ajv 8 ships a separate build per draft family, and the default export is
 * draft-07 only — feeding it a 2020-12 schema fails with "no schema with key or
 * ref", which is exactly what the app's own auto-generated schemas declare.
 * Reading the dialect first is what lets the right build be loaded.
 */
export function dialectOf(schema: unknown): SchemaDialect {
  const declared =
    schema !== null && typeof schema === 'object'
      ? (schema as { $schema?: unknown }).$schema
      : undefined;

  if (typeof declared !== 'string') {
    // Undeclared schemas are overwhelmingly draft-07 in the wild, and the
    // 2020-12 build rejects the tuple form of `items` that draft-07 allows.
    return 'draft-07';
  }

  if (declared.includes('2020-12')) return 'draft-2020-12';
  if (declared.includes('2019-09')) return 'draft-2019-09';
  if (declared.includes('draft-04')) return 'draft-04';
  return 'draft-07';
}

export class UnsupportedDialectError extends Error {
  constructor(readonly dialect: SchemaDialect) {
    super(
      'Draft-04 schemas are not supported. Update the schema to draft-07 or later, or remove the $schema line.',
    );
    this.name = 'UnsupportedDialectError';
  }
}

export interface AjvOptions {
  allErrors?: boolean;
  verbose?: boolean;
}

/** One cached instance per dialect; compiling is the expensive part, not this. */
const instances = new Map<SchemaDialect, Promise<Ajv>>();

/** Test helper — forgets every cached instance. */
export function resetAjvCache(): void {
  instances.clear();
}

/**
 * Load the Ajv build that can compile `dialect`.
 *
 * Every build is dynamically imported: Ajv is ~120 KB and only reachable once
 * the user has actually supplied a schema, which most sessions never do.
 */
export function loadAjv(dialect: SchemaDialect, options: AjvOptions = {}): Promise<Ajv> {
  if (dialect === 'draft-04') return Promise.reject(new UnsupportedDialectError(dialect));

  const cached = instances.get(dialect);
  if (cached) return cached;

  const settings = {
    allErrors: options.allErrors ?? true,
    verbose: options.verbose ?? false,
    // Hand-written schemas are often imperfect; strict mode would reject them
    // outright rather than validating the data against them.
    strict: false as const,
    validateSchema: true as const,
  };

  const loading = (async (): Promise<Ajv> => {
    const formats = (await import('ajv-formats')).default;

    if (dialect === 'draft-2020-12') {
      const { default: Ajv2020 } = await import('ajv/dist/2020');
      const instance = new Ajv2020(settings) as unknown as Ajv;
      formats(instance);
      return instance;
    }

    if (dialect === 'draft-2019-09') {
      const { default: Ajv2019 } = await import('ajv/dist/2019');
      const instance = new Ajv2019(settings) as unknown as Ajv;
      formats(instance);
      return instance;
    }

    const { Ajv: AjvDraft07 } = await import('ajv');
    const instance = new AjvDraft07(settings);
    // Draft-06 shares the draft-07 build; it only needs its meta-schema.
    const draft06 = (await import('ajv/dist/refs/json-schema-draft-06.json')).default;
    instance.addMetaSchema(draft06);
    formats(instance);
    return instance;
  })();

  instances.set(dialect, loading);
  // A failed load must not be cached as a permanent failure.
  loading.catch(() => instances.delete(dialect));

  return loading;
}
