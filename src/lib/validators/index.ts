import type { FileFormat, ParseResult, ValidationError } from '@/types/file';
import { validateCsv } from './csv';
import { validateJson } from './json';
import { validateXml } from './xml';
import { validateYaml } from './yaml';

export { detectDelimiter, splitRecords, splitRow, validateCsv } from './csv';
export { findDuplicateKeys, validateJson } from './json';
export { checkSingleRoot, checkTagBalance, scanTags, validateXml } from './xml';
export { checkYamlAnchors, checkYamlIndentation, validateYaml } from './yaml';

export interface ValidationContext {
  /** Raw JSON Schema text from settings; only used for JSON documents. */
  jsonSchema?: string;
}

/**
 * Semantic validation, layered on top of the parser's syntax diagnostics.
 *
 * Parsers answer "can this be read?"; validators answer "is this what you
 * meant?" — duplicate keys, dangling YAML aliases, ragged CSV rows. They run
 * only once parsing succeeded, because a document that will not parse produces
 * cascading nonsense from every structural check.
 */
export function validateDocument(
  format: FileFormat,
  content: string,
  parseResult: ParseResult,
  context: ValidationContext = {},
): ValidationError[] {
  if (content.trim().length === 0) return [];
  if (parseResult.errors.length > 0) return [];

  switch (format) {
    case 'json':
      return validateJson(content, parseResult.data, { schemaText: context.jsonSchema ?? '' });
    case 'yaml':
      return validateYaml(content);
    case 'xml':
      return validateXml(content);
    case 'csv':
      return validateCsv(content);
    case 'markdown':
      // Markdown has no invalid syntax; `parseMarkdown` already reports the
      // authoring mistakes worth flagging (unterminated fences, bad front matter).
      return [];
  }
}
