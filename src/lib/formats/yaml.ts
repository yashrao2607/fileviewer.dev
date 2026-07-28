import { parseDocument, stringify as stringifyYaml, type YAMLError, type YAMLWarning } from 'yaml';
import type { ParseResult, ValidationError } from '@/types/file';
import { countLines } from './position';

/**
 * Map a `yaml` diagnostic onto our editor-facing error shape.
 * `linePos` is 1-based and already computed by the parser, which is more
 * reliable than deriving it from the byte offset ourselves.
 */
function toValidationError(
  diagnostic: YAMLError | YAMLWarning,
  type: 'error' | 'warning',
): ValidationError {
  const start = diagnostic.linePos?.[0];
  const end = diagnostic.linePos?.[1];
  const length =
    start && end && end.line === start.line ? Math.max(1, end.col - start.col) : undefined;

  return {
    type,
    message: diagnostic.message.replace(/\s+at line \d+, column \d+:?[\s\S]*$/, '').trim(),
    line: start?.line ?? 1,
    column: start?.col ?? 1,
    position: diagnostic.pos?.[0],
    ...(length !== undefined ? { length } : {}),
    code: `yaml.${diagnostic.code?.toLowerCase() ?? 'error'}`,
  };
}

export function parseYAML(content: string): ParseResult {
  const start = performance.now();

  const metadata = () => ({
    lineCount: countLines(content),
    charCount: content.length,
    format: 'yaml' as const,
    parseTime: performance.now() - start,
  });

  if (content.trim().length === 0) {
    return { data: null, errors: [], warnings: [], metadata: metadata() };
  }

  try {
    // `parseDocument` collects every diagnostic instead of throwing on the
    // first one, which is what inline squiggles need.
    const doc = parseDocument(content, {
      // Duplicate keys are a warning, not a hard failure — real-world configs
      // hit this and the user still wants to see the file.
      uniqueKeys: false,
      prettyErrors: true,
    });

    const errors = doc.errors.map((e) => toValidationError(e, 'error'));
    const warnings = doc.warnings.map((w) => toValidationError(w, 'warning'));

    // `toJS` can still throw on pathological anchors/aliases.
    let data: unknown = null;
    try {
      data = doc.toJS({ maxAliasCount: 100 });
    } catch (error) {
      errors.push({
        type: 'error',
        message: error instanceof Error ? error.message : 'Failed to resolve YAML document',
        line: 1,
        column: 1,
        code: 'yaml.resolve',
      });
    }

    return { data, errors, warnings, metadata: metadata() };
  } catch (error) {
    return {
      data: null,
      errors: [
        {
          type: 'error',
          message: error instanceof Error ? error.message : 'Failed to parse YAML',
          line: 1,
          column: 1,
          code: 'yaml.fatal',
        },
      ],
      warnings: [],
      metadata: metadata(),
    };
  }
}

/** Re-emit YAML with normalised indentation. */
export function formatYAML(content: string, indent: number): string {
  const doc = parseDocument(content, { prettyErrors: true });
  if (doc.errors.length > 0) {
    throw new Error(doc.errors[0]?.message ?? 'Cannot format invalid YAML');
  }
  return stringifyYaml(doc, { indent, lineWidth: 0 });
}

/** Serialise an arbitrary value to YAML (used by the export actions). */
export function toYAML(value: unknown, indent = 2): string {
  return stringifyYaml(value, { indent, lineWidth: 0 });
}
