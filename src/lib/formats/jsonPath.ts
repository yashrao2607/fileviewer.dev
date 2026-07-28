import { JSONPath } from 'jsonpath-plus';

export interface JsonPathMatch {
  /** Normalised path, e.g. `$['store']['book'][0]['title']`. */
  path: string;
  /** Dotted path for display, e.g. `store.book[0].title`. */
  pointer: string;
  value: unknown;
}

export interface JsonPathResult {
  matches: JsonPathMatch[];
  error: string | null;
}

/**
 * Cap on returned matches — a `$..*` over a large document matches everything.
 *
 * The editor highlight path wants a small number; the query view raises it,
 * because "142 of 10,000 users" is the answer the user asked for.
 */
export const DEFAULT_MAX_MATCHES = 500;

/**
 * Evaluate a JSONPath expression against parsed data.
 *
 * Never throws: an invalid expression is a normal state while the user is
 * typing one, so it is reported as `error` rather than as an exception.
 *
 * The visual query builder in Phase 4 is layered on this; the editor uses it
 * to highlight matches.
 */
export function evaluateJsonPath(
  data: unknown,
  expression: string,
  maxMatches: number = DEFAULT_MAX_MATCHES,
): JsonPathResult {
  const trimmed = expression.trim();
  if (trimmed.length === 0) return { matches: [], error: null };
  if (data === null || data === undefined) {
    return { matches: [], error: 'Nothing to query — the document did not parse.' };
  }

  try {
    const raw = JSONPath({
      path: trimmed,
      json: data as object,
      resultType: 'all',
      wrap: true,
      // 'safe' evaluates filter expressions through a restricted parser rather
      // than `new Function`, so `[?(@.price > 15)]` works without handing the
      // contents of a text box to the JavaScript engine.
      eval: 'safe',
    }) as { path: string; value: unknown }[];

    const matches = raw.slice(0, maxMatches).map((entry) => ({
      path: entry.path,
      pointer: toDottedPath(entry.path),
      value: entry.value,
    }));

    return { matches, error: null };
  } catch (error) {
    return {
      matches: [],
      error: error instanceof Error ? error.message : 'Invalid JSONPath expression',
    };
  }
}

/**
 * Turn JSONPath's bracket notation into the dotted form developers read and
 * paste: `$['a']['b'][0]` becomes `a.b[0]`.
 */
export function toDottedPath(path: string): string {
  const segments = path.match(/\['(?:[^'\\]|\\.)*'\]|\[\d+\]/g);
  if (!segments) return path === '$' ? '$' : path;

  let result = '';
  for (const segment of segments) {
    if (/^\[\d+\]$/.test(segment)) {
      result += segment;
      continue;
    }

    const key = segment.slice(2, -2).replace(/\\'/g, "'");
    if (/^[A-Za-z_$][\w$]*$/.test(key)) {
      result += result.length === 0 ? key : `.${key}`;
    } else {
      result += `[${JSON.stringify(key)}]`;
    }
  }

  return result.length > 0 ? result : '$';
}

/** True when the expression is syntactically usable. */
export function isValidJsonPath(expression: string): boolean {
  const trimmed = expression.trim();
  if (trimmed.length === 0) return false;

  try {
    JSONPath({ path: trimmed, json: {}, resultType: 'all', wrap: true, eval: 'safe' });
    return true;
  } catch {
    return false;
  }
}
