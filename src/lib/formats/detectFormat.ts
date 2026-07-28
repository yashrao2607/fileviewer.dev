import { DANGEROUS_EXTENSIONS, FORMATS } from '@/lib/constants';
import type { DetectionResult, FileFormat } from '@/types/file';

/** Lower-cased extension without the dot; empty string when there is none. */
export function getExtension(filename: string): string {
  const base = filename.split(/[\\/]/).pop() ?? filename;
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return '';
  return base.slice(dot + 1).toLowerCase();
}

/** Reverse index: extension → format, built once from FORMATS. */
const EXTENSION_MAP: Record<string, FileFormat> = Object.fromEntries(
  Object.values(FORMATS).flatMap((descriptor) =>
    descriptor.extensions.map((ext) => [ext, descriptor.id] as const),
  ),
);

export function formatForExtension(extension: string): FileFormat | null {
  return EXTENSION_MAP[extension.replace(/^\./, '').toLowerCase()] ?? null;
}

export function isSupportedExtension(filename: string): boolean {
  return formatForExtension(getExtension(filename)) !== null;
}

/**
 * Extensions that carry executable payloads are rejected outright, even when
 * their content would parse as a supported format (defence against an `.svg`
 * or `.html` renamed to look benign).
 */
export function isDangerousExtension(filename: string): boolean {
  return (DANGEROUS_EXTENSIONS as readonly string[]).includes(getExtension(filename));
}

/**
 * Content sniffed as markup that is really HTML rather than data XML.
 * Rejected because Phase 3 renders XML structurally and HTML is a XSS vector.
 */
export function looksLikeHtml(content: string): boolean {
  const head = content.slice(0, 2048).toLowerCase();
  return /<!doctype\s+html|<html[\s>]|<script[\s>]|<iframe[\s>]/.test(head);
}

/**
 * Format detection from content alone.
 * Ordered from strongest signal (a successful strict parse) to weakest.
 */
export function detectFromContent(content: string): DetectionResult | null {
  const trimmed = content.trim();
  if (trimmed.length === 0) return null;

  // JSON — a successful parse is conclusive.
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      JSON.parse(trimmed);
      return { format: 'json', confidence: 1, method: 'content' };
    } catch {
      // Structurally JSON-shaped but invalid: still the best guess.
      return { format: 'json', confidence: 0.6, method: 'content' };
    }
  }

  // XML — declaration or doctype is near-conclusive.
  if (/^<\?xml[\s?]/.test(trimmed)) {
    return { format: 'xml', confidence: 0.98, method: 'content' };
  }
  if (trimmed.startsWith('<') && /<([a-z_][\w.:-]*)[^>]*>/i.test(trimmed)) {
    return { format: 'xml', confidence: 0.85, method: 'content' };
  }

  // YAML — document marker, or a run of `key: value` lines.
  if (/^---\s*$/m.test(trimmed.split('\n')[0] ?? '')) {
    return { format: 'yaml', confidence: 0.92, method: 'content' };
  }
  const yamlScore = scoreYaml(trimmed);
  const csvScore = scoreCsv(trimmed);
  const markdownScore = scoreMarkdown(trimmed);

  const best = [
    { format: 'yaml' as const, score: yamlScore },
    { format: 'csv' as const, score: csvScore },
    { format: 'markdown' as const, score: markdownScore },
  ].sort((a, b) => b.score - a.score)[0];

  if (best && best.score >= 0.5) {
    return { format: best.format, confidence: best.score, method: 'content' };
  }

  return null;
}

/** Fraction of the first N non-empty lines that look like `key: value`. */
function scoreYaml(content: string): number {
  const lines = nonEmptyLines(content, 20);
  if (lines.length === 0) return 0;

  const keyLike = lines.filter((line) =>
    /^\s*(?:-\s+)?["']?[A-Za-z_][\w.\- ]*["']?\s*:(?:\s|$)/.test(line),
  ).length;
  const listLike = lines.filter((line) => /^\s*-\s+\S/.test(line)).length;
  const commentLike = lines.filter((line) => /^\s*#/.test(line)).length;

  const ratio = (keyLike + listLike * 0.6 + commentLike * 0.3) / lines.length;
  return Math.min(ratio * 0.9, 0.88);
}

/**
 * CSV needs a *consistent* delimiter count across rows — that consistency is
 * what separates a real table from prose that happens to contain commas.
 */
function scoreCsv(content: string): number {
  const lines = nonEmptyLines(content, 10);
  if (lines.length < 2) return 0;

  const delimiters = [',', '\t', ';', '|'];
  let bestScore = 0;

  for (const delimiter of delimiters) {
    const counts = lines.map((line) => countOutsideQuotes(line, delimiter));
    if (counts[0] === undefined || counts[0] < 1) continue;

    const consistent = counts.filter((c) => c === counts[0]).length;
    const ratio = consistent / counts.length;
    if (ratio < 0.8) continue;

    // More columns and more agreement = more confidence.
    const score = Math.min(0.6 + ratio * 0.2 + Math.min(counts[0], 5) * 0.02, 0.86);
    bestScore = Math.max(bestScore, score);
  }

  return bestScore;
}

function scoreMarkdown(content: string): number {
  const signals = [
    /^#{1,6}\s+\S/m, // ATX heading
    /^\s*[-*+]\s+\S/m, // bullet list
    /^\s*\d+\.\s+\S/m, // ordered list
    /^\s*>\s+\S/m, // blockquote
    /^\s*```/m, // fenced code
    /\[[^\]]+\]\([^)]+\)/, // link
    /(^|\s)\*\*[^*]+\*\*/, // bold
    /^\s*\|.+\|\s*$/m, // table row
  ];

  const hits = signals.filter((re) => re.test(content)).length;
  if (hits === 0) return 0;
  return Math.min(0.5 + hits * 0.08, 0.84);
}

function nonEmptyLines(content: string, limit: number): string[] {
  const result: string[] = [];
  for (const line of content.split('\n')) {
    if (line.trim().length === 0) continue;
    result.push(line);
    if (result.length >= limit) break;
  }
  return result;
}

/** Count `delimiter` occurrences that sit outside double-quoted spans. */
function countOutsideQuotes(line: string, delimiter: string): number {
  let count = 0;
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      // Escaped quote inside a quoted field ("") — stay in the same state.
      if (inQuotes && line[i + 1] === '"') {
        i++;
        continue;
      }
      inQuotes = !inQuotes;
      continue;
    }
    if (!inQuotes && char === delimiter) count++;
  }

  return count;
}

/**
 * Detect a file's format from its name and content.
 *
 * The extension is the fast path, but content always gets a vote: when the two
 * disagree with high confidence the result reports a `conflict` so the UI can
 * warn the user rather than silently mis-rendering the file.
 */
export function detectFormat(filename: string, content: string): DetectionResult {
  const fromExtension = formatForExtension(getExtension(filename));
  const fromContent = detectFromContent(content);

  if (fromExtension && fromContent) {
    if (fromExtension === fromContent.format) {
      return {
        format: fromExtension,
        confidence: Math.min(1, Math.max(0.95, fromContent.confidence)),
        method: 'both',
      };
    }

    // Content only overrides the extension when it is close to certain.
    if (fromContent.confidence >= 0.95) {
      return {
        format: fromContent.format,
        confidence: fromContent.confidence,
        method: 'content',
        conflict: { fromExtension, fromContent: fromContent.format },
      };
    }

    return {
      format: fromExtension,
      confidence: 0.75,
      method: 'extension',
      conflict: { fromExtension, fromContent: fromContent.format },
    };
  }

  if (fromExtension) {
    return { format: fromExtension, confidence: 0.9, method: 'extension' };
  }

  if (fromContent) return fromContent;

  // Nothing matched: default to Markdown, which renders any text harmlessly.
  return { format: 'markdown', confidence: 0.2, method: 'fallback' };
}
