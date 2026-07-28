import { beforeEach, describe, expect, it } from 'vitest';
import { BUILT_IN_IDS, BUILT_IN_THEMES, defaultThemeFor, findBuiltIn } from './builtInThemes';
import {
  applyTheme,
  COLOR_GROUPS,
  COLOR_KEYS,
  CSS_VARIABLES,
  contrastIssues,
  contrastRatio,
  isValidColor,
  toMonacoTheme,
} from './themeEngine';
import {
  decodeThemeParam,
  encodeThemeParam,
  parseTheme,
  ThemeValidationError,
  themeFileName,
  themeFromLocation,
  themeShareUrl,
} from './themeIO';

describe('built-in themes', () => {
  it('ships a light theme and several dark ones', () => {
    expect(BUILT_IN_THEMES.length).toBeGreaterThanOrEqual(7);
    expect(BUILT_IN_THEMES.some((theme) => theme.kind === 'light')).toBe(true);
    expect(BUILT_IN_THEMES.filter((theme) => theme.kind === 'dark').length).toBeGreaterThan(1);
  });

  it('gives every theme every colour, as a valid hex value', () => {
    for (const theme of BUILT_IN_THEMES) {
      for (const key of COLOR_KEYS) {
        expect(isValidColor(theme.colors[key]), `${theme.id}.${key}`).toBe(true);
      }
    }
  });

  it('uses unique ids', () => {
    expect(BUILT_IN_IDS.size).toBe(BUILT_IN_THEMES.length);
  });

  it('keeps its own text readable against its own background', () => {
    for (const theme of BUILT_IN_THEMES) {
      // A shipped theme failing its own contrast check would be indefensible.
      expect(contrastIssues(theme), theme.id).toEqual([]);
    }
  });

  it('resolves the default for each mode', () => {
    expect(defaultThemeFor('dark').kind).toBe('dark');
    expect(defaultThemeFor('light').kind).toBe('light');
    expect(findBuiltIn('nope')).toBeUndefined();
  });
});

describe('colour groups', () => {
  it('covers every colour exactly once', () => {
    const grouped = COLOR_GROUPS.flatMap((group) => group.keys);

    expect(new Set(grouped).size).toBe(grouped.length);
    expect(grouped.sort()).toEqual([...COLOR_KEYS].sort());
  });
});

describe('contrast', () => {
  it('reports the WCAG ratio for the extremes', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 0);
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 2);
  });

  it('flags text that cannot be read on its background', () => {
    const theme = { ...defaultThemeFor('dark') };
    theme.colors = { ...theme.colors, textPrimary: '#1b1b1f' };

    const issues = contrastIssues(theme);
    expect(issues.some((issue) => issue.key === 'textPrimary')).toBe(true);
  });
});

describe('applyTheme', () => {
  let root: HTMLElement;

  beforeEach(() => {
    root = document.createElement('div');
  });

  it('writes every colour as a CSS custom property', () => {
    const theme = defaultThemeFor('dark');
    applyTheme(theme, root);

    for (const key of COLOR_KEYS) {
      expect(root.style.getPropertyValue(CSS_VARIABLES[key])).toBe(theme.colors[key]);
    }
    expect(root.getAttribute('data-custom-theme')).toBe(theme.id);
  });

  it('clears the properties again, restoring the stylesheet', () => {
    applyTheme(defaultThemeFor('dark'), root);
    applyTheme(null, root);

    expect(root.style.getPropertyValue(CSS_VARIABLES.bgSurface)).toBe('');
    expect(root.hasAttribute('data-custom-theme')).toBe(false);
  });
});

describe('toMonacoTheme', () => {
  it('derives a Monaco theme whose base matches the kind', () => {
    expect(toMonacoTheme(defaultThemeFor('dark')).base).toBe('vs-dark');
    expect(toMonacoTheme(defaultThemeFor('light')).base).toBe('vs');
  });

  it('strips the # from token colours, which Monaco rejects', () => {
    const monaco = toMonacoTheme(defaultThemeFor('dark'));
    for (const rule of monaco.rules) expect(rule.foreground.startsWith('#')).toBe(false);
  });

  it('keeps the # on editor colours, which Monaco requires', () => {
    const monaco = toMonacoTheme(defaultThemeFor('dark'));
    expect(monaco.colors['editor.background']?.startsWith('#')).toBe(true);
  });
});

describe('theme files', () => {
  it('accepts a well-formed theme', () => {
    const theme = parseTheme(defaultThemeFor('dark'));
    expect(theme.name).toBe(defaultThemeFor('dark').name);
  });

  it('fills a missing colour from the matching built-in', () => {
    const partial = { name: 'Sparse', kind: 'dark', colors: { bgSurface: '#101010' } };
    const theme = parseTheme(partial);

    expect(theme.colors.bgSurface).toBe('#101010');
    expect(theme.colors.textPrimary).toBe(defaultThemeFor('dark').colors.textPrimary);
  });

  it('refuses a colour that is not a hex value', () => {
    // The value is written straight into a style attribute; anything else is an
    // injection vector.
    expect(() =>
      parseTheme({ name: 'Bad', kind: 'dark', colors: { bgSurface: 'url(javascript:alert(1))' } }),
    ).toThrow(ThemeValidationError);
  });

  it('refuses a theme with no name or no kind', () => {
    expect(() => parseTheme({ kind: 'dark', colors: {} })).toThrow(ThemeValidationError);
    expect(() => parseTheme({ name: 'x', colors: {} })).toThrow(ThemeValidationError);
    expect(() => parseTheme(null)).toThrow(ThemeValidationError);
  });

  it('builds a readable filename', () => {
    expect(themeFileName({ ...defaultThemeFor('dark'), name: 'My Cool Theme!' })).toBe(
      'my-cool-theme.fileview-theme.json',
    );
  });
});

describe('theme links', () => {
  it('survives a round trip', () => {
    const original = { ...defaultThemeFor('dark'), name: 'Café Noir ☕' };
    const restored = decodeThemeParam(encodeThemeParam(original));

    expect(restored?.name).toBe('Café Noir ☕');
    expect(restored?.colors).toEqual(original.colors);
  });

  it('produces a URL-safe parameter', () => {
    expect(encodeThemeParam(defaultThemeFor('dark'))).not.toMatch(/[+/=]/);
  });

  it('returns null for a corrupted link rather than throwing', () => {
    expect(decodeThemeParam('!!!not-base64!!!')).toBeNull();
  });

  it('reads a theme out of a query string', () => {
    const encoded = encodeThemeParam({ ...defaultThemeFor('light'), name: 'Linked' });

    expect(themeFromLocation(`?theme=${encoded}`)?.name).toBe('Linked');
    expect(themeFromLocation('?other=1')).toBeNull();
  });

  it('builds a share URL against a given origin', () => {
    const url = themeShareUrl(defaultThemeFor('dark'), 'https://example.test');
    expect(url.startsWith('https://example.test/?theme=')).toBe(true);
  });
});
