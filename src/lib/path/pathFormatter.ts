import type { FileFormat } from '@/types/file';

export type PathNotation = 'dot' | 'bracket' | 'jsonpath' | 'xpath';

export interface PathSegment {
  type: 'key' | 'index' | 'attribute' | 'text';
  value: string | number;
}

export interface PathFormatterDefinition {
  id: PathNotation;
  name: string;
  description: string;
  format: (segments: readonly PathSegment[]) => string;
  /** Formats this notation makes sense for. */
  formats: readonly FileFormat[];
}

/** A key that needs no quoting in dot notation. */
function isBareKey(value: string): boolean {
  return /^[A-Za-z_$][\w$]*$/.test(value);
}

function quoted(value: string | number): string {
  return typeof value === 'number' ? String(value) : JSON.stringify(value);
}

/**
 * Path notations.
 *
 * A developer copying a path needs it in the dialect of wherever they are
 * pasting: a JSONPath expression for an API tool, dot notation for JavaScript,
 * XPath for an XML query. Formatting from structured segments rather than
 * string-munging one notation into another is what keeps odd keys — spaces,
 * dots, quotes — correct in every output.
 */
export const PATH_FORMATTERS: Record<PathNotation, PathFormatterDefinition> = {
  dot: {
    id: 'dot',
    name: 'Dot notation',
    description: 'JavaScript access: store.books[0].title',
    formats: ['json', 'yaml', 'xml', 'csv'],
    format: (segments) => {
      const body = segments
        .map((segment) => {
          if (segment.type === 'index') return `[${segment.value}]`;
          const key = String(segment.value);
          return isBareKey(key) ? `.${key}` : `[${quoted(key)}]`;
        })
        .join('');
      return body.replace(/^\./, '');
    },
  },

  bracket: {
    id: 'bracket',
    name: 'Bracket notation',
    description: 'Always bracketed: ["store"]["books"][0]',
    formats: ['json', 'yaml', 'xml', 'csv'],
    format: (segments) =>
      segments
        .map((segment) =>
          segment.type === 'index' ? `[${segment.value}]` : `[${quoted(String(segment.value))}]`,
        )
        .join(''),
  },

  jsonpath: {
    id: 'jsonpath',
    name: 'JSONPath',
    description: 'Query expression: $.store.books[0].title',
    formats: ['json', 'yaml', 'xml', 'csv'],
    format: (segments) => {
      const body = segments
        .map((segment) => {
          if (segment.type === 'index') return `[${segment.value}]`;
          const key = String(segment.value);
          return isBareKey(key) ? `.${key}` : `[${quoted(key)}]`;
        })
        .join('');
      return `$${body}`;
    },
  },

  xpath: {
    id: 'xpath',
    name: 'XPath',
    description: 'XML location path: /store/books[1]/title',
    formats: ['xml'],
    format: (segments) => {
      let result = '';

      for (const segment of segments) {
        if (segment.type === 'attribute') {
          result += `/@${segment.value}`;
          continue;
        }
        if (segment.type === 'text') {
          result += '/text()';
          continue;
        }
        if (segment.type === 'index') {
          // XPath positions are 1-based and attach to the preceding step.
          result += `[${Number(segment.value) + 1}]`;
          continue;
        }
        result += `/${segment.value}`;
      }

      return result.length > 0 ? result : '/';
    },
  },
};

/** Notations that make sense for a given format. */
export function notationsFor(format: FileFormat): PathFormatterDefinition[] {
  return Object.values(PATH_FORMATTERS).filter((formatter) => formatter.formats.includes(format));
}

/** The notation offered first for a format. */
export function defaultNotation(format: FileFormat): PathNotation {
  return format === 'xml' ? 'xpath' : 'jsonpath';
}

export function formatPath(segments: readonly PathSegment[], notation: PathNotation): string {
  return PATH_FORMATTERS[notation].format(segments);
}

/**
 * Parse a canonical JSONPath back into segments.
 * Used to resolve a stored path when the tree is rebuilt.
 */
export function parseJsonPath(path: string): PathSegment[] {
  const segments: PathSegment[] = [];
  const pattern = /\.([A-Za-z_$][\w$]*)|\[(\d+)\]|\["((?:[^"\\]|\\.)*)"\]/g;

  let match = pattern.exec(path);
  while (match !== null) {
    if (match[1] !== undefined) {
      segments.push({ type: 'key', value: match[1] });
    } else if (match[2] !== undefined) {
      segments.push({ type: 'index', value: Number(match[2]) });
    } else if (match[3] !== undefined) {
      segments.push({ type: 'key', value: JSON.parse(`"${match[3]}"`) });
    }
    match = pattern.exec(path);
  }

  return segments;
}
