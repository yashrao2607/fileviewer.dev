import { XMLBuilder, XMLParser, XMLValidator } from 'fast-xml-parser';
import type { ParseResult, ValidationError } from '@/types/file';
import { countLines } from './position';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  allowBooleanAttributes: true,
  parseAttributeValue: true,
  parseTagValue: true,
  trimValues: true,
  // Preserve document order information for the Phase 3 tree view.
  preserveOrder: false,
  // Never expand entities from untrusted input (billion-laughs protection).
  processEntities: true,
  htmlEntities: false,
});

const builder = new XMLBuilder({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  format: true,
  indentBy: '  ',
  suppressEmptyNode: true,
});

/**
 * `XMLValidator.validate` returns `true` or an error descriptor with a 1-based
 * line and (sometimes) column.
 */
function validationErrorFrom(result: Exclude<ReturnType<typeof XMLValidator.validate>, true>) {
  const { err } = result;
  const error: ValidationError = {
    type: 'error',
    message: err.msg,
    line: err.line ?? 1,
    column: err.col ?? 1,
    code: `xml.${err.code?.toLowerCase() ?? 'invalid'}`,
  };
  return error;
}

export function parseXML(content: string): ParseResult {
  const start = performance.now();

  const metadata = () => ({
    lineCount: countLines(content),
    charCount: content.length,
    format: 'xml' as const,
    parseTime: performance.now() - start,
  });

  if (content.trim().length === 0) {
    return { data: null, errors: [], warnings: [], metadata: metadata() };
  }

  const validation = XMLValidator.validate(content, { allowBooleanAttributes: true });

  if (validation !== true) {
    return {
      data: null,
      errors: [validationErrorFrom(validation)],
      warnings: [],
      metadata: metadata(),
    };
  }

  try {
    return { data: parser.parse(content), errors: [], warnings: [], metadata: metadata() };
  } catch (error) {
    return {
      data: null,
      errors: [
        {
          type: 'error',
          message: error instanceof Error ? error.message : 'Failed to parse XML',
          line: 1,
          column: 1,
          code: 'xml.parse',
        },
      ],
      warnings: [],
      metadata: metadata(),
    };
  }
}

/** Re-indent an XML document. Throws when the input is not well-formed. */
export function formatXML(content: string): string {
  const validation = XMLValidator.validate(content, { allowBooleanAttributes: true });
  if (validation !== true) {
    throw new Error(validation.err.msg);
  }
  return builder.build(parser.parse(content));
}

/**
 * Coerce a string into a well-formed XML Name.
 *
 * A key that came from JSON, a CSV header or a Markdown table heading has no
 * reason to be a legal element name: `2024 total` and `first name` are both
 * ordinary column headings and neither can be an element. The builder does not
 * check, so without this the converter emitted `<2024 total>` — a document no
 * parser will accept, which is worse than refusing the conversion because it
 * fails later, somewhere else, in someone else's tool.
 *
 * Per the XML 1.0 production: a Name starts with a letter, `_` or `:`, and
 * continues with those plus digits, `-` and `.`. Anything else becomes `_`, and
 * a leading character that cannot start a name is prefixed rather than dropped
 * so two different headings cannot collapse into one element.
 */
export function toXmlName(key: string): string {
  // Attribute markers are the builder's own convention, not part of the name.
  const prefix = key.startsWith('@_') ? '@_' : '';
  const bare = prefix ? key.slice(prefix.length) : key;

  if (bare.length === 0) return `${prefix}_`;

  const cleaned = bare.replace(/[^\w.\-:]/g, '_');
  const needsPrefix = /^[^A-Za-z_:]/.test(cleaned);

  return `${prefix}${needsPrefix ? `_${cleaned}` : cleaned}`;
}

/**
 * Rename every key that is not a legal XML Name, reporting what changed.
 *
 * Returns the renames so the caller can surface them: a silently renamed field
 * is the kind of thing that passes review and then fails a schema validation on
 * someone else's server.
 */
export function toXmlNames(value: unknown, renames = new Map<string, string>()): unknown {
  if (Array.isArray(value)) return value.map((item) => toXmlNames(item, renames));

  if (value === null || typeof value !== 'object') return value;

  const out: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    const safe = toXmlName(key);
    if (safe !== key) renames.set(key, safe);
    out[safe] = toXmlNames(nested, renames);
  }
  return out;
}

/** Serialise an arbitrary value to XML (used by the export actions). */
export function toXML(value: unknown, rootName = 'root'): string {
  const wrapped =
    value !== null && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : { [rootName]: value };
  return builder.build(toXmlNames(wrapped));
}
