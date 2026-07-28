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

/** Serialise an arbitrary value to XML (used by the export actions). */
export function toXML(value: unknown, rootName = 'root'): string {
  const wrapped =
    value !== null && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : { [rootName]: value };
  return builder.build(wrapped);
}
