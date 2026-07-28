import type { ParseResult, ValidationError } from '@/types/file';
import { countLines } from './position';
import { parseYAML } from './yaml';

export interface MarkdownHeading {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
  /** 1-based line the heading starts on. */
  line: number;
  /** GitHub-compatible anchor slug. */
  slug: string;
}

export interface MarkdownData {
  /** Parsed YAML front matter, when present. */
  frontMatter: Record<string, unknown> | null;
  headings: MarkdownHeading[];
  linkCount: number;
  imageCount: number;
  codeBlockCount: number;
  wordCount: number;
  /** Body with front matter removed — what the Phase 3 preview renders. */
  body: string;
}

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

/** GitHub-style anchor slug: lowercase, punctuation stripped, spaces to dashes. */
export function slugify(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

/**
 * Markdown has no invalid syntax — anything renders. "Parsing" therefore means
 * extracting structure (outline, counts) and flagging authoring mistakes such
 * as an unterminated code fence.
 */
export function parseMarkdown(content: string): ParseResult<MarkdownData> {
  const start = performance.now();
  const errors: ValidationError[] = [];
  const warnings: ValidationError[] = [];

  const metadata = () => ({
    lineCount: countLines(content),
    charCount: content.length,
    format: 'markdown' as const,
    parseTime: performance.now() - start,
  });

  if (content.length === 0) {
    return { data: null, errors: [], warnings: [], metadata: metadata() };
  }

  // --- Front matter -------------------------------------------------------
  let frontMatter: Record<string, unknown> | null = null;
  let body = content;
  let bodyLineOffset = 0;

  const fmMatch = FRONT_MATTER.exec(content);
  if (fmMatch?.[1] !== undefined) {
    const parsed = parseYAML(fmMatch[1]);
    if (parsed.errors.length > 0) {
      warnings.push({
        type: 'warning',
        message: `Front matter is not valid YAML: ${parsed.errors[0]?.message ?? 'unknown error'}`,
        // +1 skips the opening `---` delimiter line.
        line: (parsed.errors[0]?.line ?? 1) + 1,
        column: parsed.errors[0]?.column ?? 1,
        code: 'markdown.frontmatter',
      });
    } else if (parsed.data !== null && typeof parsed.data === 'object') {
      frontMatter = parsed.data as Record<string, unknown>;
    }
    body = content.slice(fmMatch[0].length);
    bodyLineOffset = countLines(fmMatch[0]) - 1;
  }

  // --- Structure walk -----------------------------------------------------
  const headings: MarkdownHeading[] = [];
  let codeBlockCount = 0;
  let fenceMarker: string | null = null;
  let fenceLine = 0;

  const lines = body.split('\n');

  lines.forEach((rawLine, index) => {
    const line = rawLine.trimEnd();
    const lineNumber = index + 1 + bodyLineOffset;

    const fence = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
    if (fence?.[1]) {
      if (fenceMarker === null) {
        fenceMarker = fence[1][0] === '`' ? '`' : '~';
        fenceLine = lineNumber;
        codeBlockCount++;
      } else if (fence[1][0] === fenceMarker) {
        fenceMarker = null;
      }
      return;
    }

    // Headings inside a fenced block are code, not structure.
    if (fenceMarker !== null) return;

    const heading = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading?.[1] && heading[2]) {
      headings.push({
        level: heading[1].length as MarkdownHeading['level'],
        text: heading[2],
        line: lineNumber,
        slug: slugify(heading[2]),
      });
    }
  });

  if (fenceMarker !== null) {
    warnings.push({
      type: 'warning',
      message: 'Unterminated code fence — everything below it renders as code.',
      line: fenceLine,
      column: 1,
      code: 'markdown.unclosed-fence',
    });
  }

  // --- Counts -------------------------------------------------------------
  const imageMatches = body.match(/!\[[^\]]*\]\([^)]*\)/g) ?? [];
  const linkMatches = body.match(/\[[^\]]*\]\([^)]*\)/g) ?? [];
  const words = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_>`~[\]()!-]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 0);

  return {
    data: {
      frontMatter,
      headings,
      linkCount: Math.max(0, linkMatches.length - imageMatches.length),
      imageCount: imageMatches.length,
      codeBlockCount,
      wordCount: words.length,
      body,
    },
    errors,
    warnings,
    metadata: metadata(),
  };
}
