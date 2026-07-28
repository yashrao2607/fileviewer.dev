import { getMonacoProfile } from '@/lib/editor/largeFileStrategy';
import { parseFormatSafely } from '@/lib/formats/parseAll';
import { type ValidationContext, validateDocument } from '@/lib/validators';
import type { FileFormat, ParseResult, ValidationError } from '@/types/file';

/** Cap on diagnostics kept per document — beyond this the UI is unusable. */
const MAX_DIAGNOSTICS = 200;

/**
 * The single analysis entry point: parse, then validate, then merge.
 *
 * Every surface that reports on a document — the status bar, the error panel,
 * the editor squiggles — reads the result of this one function, so they can
 * never disagree about how many problems a file has.
 *
 * Validation is skipped entirely on documents large enough to fall into the
 * minimal editor profile; walking a 20 MB string on every keystroke would cost
 * more than the diagnostics are worth.
 */
export function analyzeDocument(
  format: FileFormat,
  content: string,
  context: ValidationContext = {},
): ParseResult {
  const parseResult = parseFormatSafely(format, content);

  const profile = getMonacoProfile(content.length, parseResult.metadata.lineCount);
  if (!profile.validation) {
    return {
      ...parseResult,
      warnings: [
        ...parseResult.warnings,
        {
          type: 'info',
          message: 'Validation is off for files this large.',
          line: 1,
          column: 1,
          code: 'validation.skipped',
        },
      ],
    };
  }

  const diagnostics = validateDocument(format, content, parseResult, context);

  const errors = dedupe([...parseResult.errors, ...diagnostics.filter((d) => d.type === 'error')]);
  const warnings = dedupe([
    ...parseResult.warnings,
    ...diagnostics.filter((d) => d.type !== 'error'),
  ]);

  return {
    ...parseResult,
    errors: errors.slice(0, MAX_DIAGNOSTICS),
    warnings: warnings.slice(0, MAX_DIAGNOSTICS),
  };
}

/**
 * Drop diagnostics that repeat the same problem at the same place.
 * A parser and a validator can both notice one mistake, and reporting it twice
 * makes the count in the status bar wrong.
 */
function dedupe(diagnostics: ValidationError[]): ValidationError[] {
  const seen = new Set<string>();
  const result: ValidationError[] = [];

  for (const diagnostic of diagnostics) {
    const key = `${diagnostic.line}:${diagnostic.column}:${diagnostic.code ?? ''}:${diagnostic.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(diagnostic);
  }

  return result.sort((a, b) => a.line - b.line || a.column - b.column);
}

/** Errors and warnings in one ordered list, for the error panel. */
export function allDiagnostics(parseResult: ParseResult | undefined): ValidationError[] {
  if (!parseResult) return [];
  return [...parseResult.errors, ...parseResult.warnings].sort(
    (a, b) => a.line - b.line || a.column - b.column,
  );
}

export interface DiagnosticCounts {
  errors: number;
  warnings: number;
  infos: number;
  total: number;
}

export function countDiagnostics(parseResult: ParseResult | undefined): DiagnosticCounts {
  const all = allDiagnostics(parseResult);
  const errors = all.filter((d) => d.type === 'error').length;
  const warnings = all.filter((d) => d.type === 'warning').length;
  const infos = all.filter((d) => d.type === 'info').length;

  return { errors, warnings, infos, total: all.length };
}
