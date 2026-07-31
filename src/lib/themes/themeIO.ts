import { downloadText } from '@/lib/download';
import { createId } from '@/lib/utils';
import { defaultThemeFor } from './builtInThemes';
import { COLOR_KEYS, isValidColor, type Theme, type ThemeColors } from './themeEngine';

export const THEME_FILE_SUFFIX = '.fileview-theme.json';

/** Query parameter a shared theme travels in. */
export const THEME_URL_PARAM = 'theme';

export class ThemeValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ThemeValidationError';
  }
}

/**
 * Validate an untrusted theme object.
 *
 * A theme arrives from a file the user was given or a link they were sent, and
 * its colours are written straight into CSS custom properties. Rejecting
 * anything that is not a plain hex colour is what stops
 * `url(javascript:…)`-shaped values from ever reaching the style attribute.
 */
export function parseTheme(value: unknown): Theme {
  if (typeof value !== 'object' || value === null) {
    throw new ThemeValidationError('That is not a theme file.');
  }

  const candidate = value as Partial<Theme> & { colors?: Partial<ThemeColors> };

  if (typeof candidate.name !== 'string' || candidate.name.trim().length === 0) {
    throw new ThemeValidationError('The theme has no name.');
  }
  if (candidate.kind !== 'dark' && candidate.kind !== 'light') {
    throw new ThemeValidationError('The theme must say whether it is dark or light.');
  }
  if (typeof candidate.colors !== 'object' || candidate.colors === null) {
    throw new ThemeValidationError('The theme has no colours.');
  }

  // Missing keys fall back to the matching built-in, so a theme written against
  // an older version still loads instead of leaving the app half-styled.
  const base = defaultThemeFor(candidate.kind).colors;
  const colors = {} as ThemeColors;

  for (const key of COLOR_KEYS) {
    const supplied = candidate.colors[key];
    if (supplied === undefined) {
      colors[key] = base[key];
      continue;
    }
    if (!isValidColor(supplied)) {
      throw new ThemeValidationError(`"${key}" is not a hex colour.`);
    }
    colors[key] = supplied.trim();
  }

  return {
    id: typeof candidate.id === 'string' && candidate.id.length > 0 ? candidate.id : createId(),
    name: candidate.name.trim().slice(0, 60),
    description:
      typeof candidate.description === 'string' ? candidate.description.slice(0, 200) : '',
    author: typeof candidate.author === 'string' ? candidate.author.slice(0, 60) : 'Unknown',
    version: typeof candidate.version === 'number' ? candidate.version : 1,
    kind: candidate.kind,
    colors,
    createdAt: typeof candidate.createdAt === 'number' ? candidate.createdAt : Date.now(),
  };
}

/** Filename for a theme download. */
export function themeFileName(theme: Theme): string {
  const slug =
    theme.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'theme';
  return `${slug}${THEME_FILE_SUFFIX}`;
}

export function exportTheme(theme: Theme): void {
  downloadText(themeFileName(theme), `${JSON.stringify(theme, null, 2)}\n`, 'application/json');
}

export async function importThemeFile(file: File): Promise<Theme> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new ThemeValidationError('That file is not valid JSON.');
  }
  return parseTheme(parsed);
}

/** URL-safe base64 of a UTF-8 string. */
function encodeBase64Url(value: string): string {
  const binary = String.fromCharCode(...new TextEncoder().encode(value));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(value: string): string {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/**
 * Encode a theme for a share link.
 *
 * Only the fields that define the look travel; a theme is ~30 short hex strings,
 * which base64-encodes to well under any practical URL limit, so there is no
 * case for pulling in a compression library.
 */
export function encodeThemeParam(theme: Theme): string {
  const payload = {
    n: theme.name,
    d: theme.description,
    a: theme.author,
    k: theme.kind,
    c: theme.colors,
  };
  return encodeBase64Url(JSON.stringify(payload));
}

export function decodeThemeParam(encoded: string): Theme | null {
  try {
    const payload = JSON.parse(decodeBase64Url(encoded)) as {
      n?: string;
      d?: string;
      a?: string;
      k?: string;
      c?: Partial<ThemeColors>;
    };

    return parseTheme({
      name: payload.n,
      description: payload.d,
      author: payload.a,
      kind: payload.k,
      colors: payload.c,
    });
  } catch {
    // A corrupted or hand-edited link is not an error worth interrupting for;
    // the app simply keeps the theme it already had.
    return null;
  }
}

/** A shareable link that carries the whole theme. */
export function themeShareUrl(theme: Theme, origin?: string): string {
  const base =
    origin ?? (typeof window === 'undefined' ? 'https://fileviewer.dev' : window.location.origin);
  return `${base}/?${THEME_URL_PARAM}=${encodeThemeParam(theme)}`;
}

/** Read a shared theme out of the current URL, if there is one. */
export function themeFromLocation(search: string): Theme | null {
  const encoded = new URLSearchParams(search).get(THEME_URL_PARAM);
  return encoded ? decodeThemeParam(encoded) : null;
}
