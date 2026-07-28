import type { editor } from 'monaco-editor';
import { BRACKET_PAIR_COLORS } from '@/lib/editor/languageFeatures';
import type { ResolvedTheme } from '@/types/settings';

export const MONACO_THEME_IDS: Record<ResolvedTheme, string> = {
  dark: 'fileview-dark',
  light: 'fileview-light',
};

/**
 * Monaco themes mirroring the CSS custom properties in `globals.css`.
 *
 * Monaco cannot read CSS variables, so the palettes are duplicated here as
 * literals — `monaco-themes.test.ts` asserts the two stay in step.
 *
 * Token names come from each language's tokenizer. Monaco matches the longest
 * prefix, so `string.key.json` wins over `string` for JSON property names while
 * `string` still covers every other language.
 */

interface Palette {
  base: 'vs' | 'vs-dark';
  foreground: string;
  background: string;
  string: string;
  number: string;
  boolean: string;
  key: string;
  comment: string;
  anchor: string;
  tag: string;
  attribute: string;
  delimiter: string;
  invalid: string;
  heading: string;
  link: string;
  list: string;
  quote: string;
}

const DARK: Palette = {
  base: 'vs-dark',
  foreground: 'e8e8ed',
  background: '1a1a1e',
  string: 'a3e635',
  number: '22d3ee',
  boolean: 'fb923c',
  key: '818cf8',
  comment: '8b8b96',
  anchor: 'c084fc',
  tag: 'f472b6',
  attribute: 'c084fc',
  delimiter: 'a1a1ac',
  invalid: 'f87171',
  heading: 'c084fc',
  link: 'a99bff',
  list: 'fb923c',
  quote: '9ca3af',
};

const LIGHT: Palette = {
  base: 'vs',
  foreground: '18181b',
  background: 'ffffff',
  string: '3f7a0e',
  number: '0e7490',
  boolean: 'b45309',
  key: '4338ca',
  comment: '6b7280',
  anchor: '7e22ce',
  tag: 'be185d',
  attribute: '7e22ce',
  delimiter: '52525b',
  invalid: 'dc2626',
  heading: '7e22ce',
  link: '5b4ddb',
  list: 'b45309',
  quote: '6b7280',
};

/**
 * Token rules shared by both themes, parameterised by palette.
 * Ordered general → specific; Monaco resolves by longest matching prefix.
 */
function buildRules(palette: Palette): editor.ITokenThemeRule[] {
  return [
    { token: '', foreground: palette.foreground, background: palette.background },

    // --- Generic ---
    { token: 'string', foreground: palette.string },
    { token: 'number', foreground: palette.number },
    { token: 'keyword', foreground: palette.boolean },
    { token: 'type', foreground: palette.key },
    { token: 'comment', foreground: palette.comment, fontStyle: 'italic' },
    { token: 'delimiter', foreground: palette.delimiter },
    { token: 'operator', foreground: palette.foreground },
    { token: 'variable', foreground: palette.number },
    { token: 'invalid', foreground: palette.invalid, fontStyle: 'underline' },

    // --- JSON ---
    { token: 'string.key.json', foreground: palette.key },
    { token: 'string.value.json', foreground: palette.string },
    { token: 'number.json', foreground: palette.number },
    { token: 'keyword.json', foreground: palette.boolean },
    { token: 'delimiter.bracket.json', foreground: palette.delimiter },
    { token: 'delimiter.array.json', foreground: palette.delimiter },

    // --- YAML ---
    { token: 'type.yaml', foreground: palette.key },
    { token: 'key.yaml', foreground: palette.key },
    { token: 'string.yaml', foreground: palette.string },
    { token: 'number.yaml', foreground: palette.number },
    { token: 'keyword.yaml', foreground: palette.boolean },
    { token: 'comment.yaml', foreground: palette.comment, fontStyle: 'italic' },
    // Anchors and aliases are structural, not values — italic purple makes the
    // &name / *name relationship visible at a glance.
    { token: 'anchor.yaml', foreground: palette.anchor, fontStyle: 'italic' },
    { token: 'alias.yaml', foreground: palette.anchor, fontStyle: 'italic' },
    { token: 'tag.yaml', foreground: palette.tag },
    { token: 'operators.yaml', foreground: palette.delimiter },

    // --- XML ---
    { token: 'tag.xml', foreground: palette.tag },
    { token: 'metatag.xml', foreground: palette.anchor },
    { token: 'metatag.content.xml', foreground: palette.comment },
    { token: 'attribute.name.xml', foreground: palette.attribute },
    { token: 'attribute.value.xml', foreground: palette.string },
    { token: 'delimiter.xml', foreground: palette.delimiter },
    { token: 'comment.xml', foreground: palette.comment, fontStyle: 'italic' },

    // --- Markdown ---
    { token: 'keyword.md', foreground: palette.heading, fontStyle: 'bold' },
    { token: 'keyword.table.header.md', foreground: palette.key, fontStyle: 'bold' },
    { token: 'string.link.md', foreground: palette.link, fontStyle: 'underline' },
    { token: 'variable.md', foreground: palette.number },
    { token: 'variable.source.md', foreground: palette.number },
    { token: 'comment.md', foreground: palette.quote, fontStyle: 'italic' },
    { token: 'string.md', foreground: palette.foreground },
    { token: 'emphasis', fontStyle: 'italic' },
    { token: 'strong', fontStyle: 'bold' },

    // --- CSV (our own tokenizer, see csvLanguage.ts) ---
    { token: 'header.csv', foreground: palette.key, fontStyle: 'bold' },
    { token: 'field.csv', foreground: palette.foreground },
    { token: 'string.csv', foreground: palette.string },
    { token: 'number.csv', foreground: palette.number },
    { token: 'keyword.csv', foreground: palette.boolean },
    { token: 'delimiter.csv', foreground: palette.delimiter },
    { token: 'invalid.csv', foreground: palette.invalid, fontStyle: 'underline' },
  ];
}

/** Bracket colourisation entries, six levels plus the unexpected-bracket colour. */
function bracketColors(invalid: string): Record<string, string> {
  const colors: Record<string, string> = {};
  BRACKET_PAIR_COLORS.forEach((color, index) => {
    colors[`editorBracketHighlight.foreground${index + 1}`] = color;
  });
  colors['editorBracketHighlight.unexpectedBracket.foreground'] = `#${invalid}`;
  return colors;
}

export const darkMonacoTheme: editor.IStandaloneThemeData = {
  base: 'vs-dark',
  inherit: true,
  rules: buildRules(DARK),
  colors: {
    'editor.background': '#1a1a1e',
    'editor.foreground': '#e8e8ed',
    'editor.lineHighlightBackground': '#26262b',
    'editor.lineHighlightBorder': '#00000000',
    'editor.selectionBackground': '#3a3260',
    'editor.inactiveSelectionBackground': '#2e2e35',
    'editor.selectionHighlightBackground': '#2a254088',
    'editor.wordHighlightBackground': '#2a254066',
    'editor.findMatchBackground': '#6c5ce766',
    'editor.findMatchHighlightBackground': '#6c5ce733',
    'editorCursor.foreground': '#6c5ce7',
    'editorLineNumber.foreground': '#63636e',
    'editorLineNumber.activeForeground': '#a1a1ac',
    'editorIndentGuide.background1': '#2e2e35',
    'editorIndentGuide.activeBackground1': '#3e3e46',
    'editorBracketMatch.background': '#2a2540',
    'editorBracketMatch.border': '#6c5ce7',
    'editorGutter.background': '#1a1a1e',
    'editorWidget.background': '#26262b',
    'editorWidget.border': '#3e3e46',
    'editorSuggestWidget.background': '#26262b',
    'editorSuggestWidget.border': '#3e3e46',
    'editorSuggestWidget.selectedBackground': '#2a2540',
    'editorHoverWidget.background': '#26262b',
    'editorHoverWidget.border': '#3e3e46',
    'editorError.foreground': '#f87171',
    'editorWarning.foreground': '#fbbf24',
    'editorInfo.foreground': '#60a5fa',
    'editorOverviewRuler.border': '#00000000',
    'editorOverviewRuler.errorForeground': '#f87171',
    'editorOverviewRuler.warningForeground': '#fbbf24',
    'editorOverviewRuler.infoForeground': '#60a5fa',
    'scrollbar.shadow': '#00000000',
    'scrollbarSlider.background': '#3e3e4655',
    'scrollbarSlider.hoverBackground': '#3e3e4677',
    'scrollbarSlider.activeBackground': '#3e3e4699',
    'minimap.background': '#1a1a1e',
    'minimapSlider.background': '#3e3e4633',
    ...bracketColors(DARK.invalid),
  },
};

export const lightMonacoTheme: editor.IStandaloneThemeData = {
  base: 'vs',
  inherit: true,
  rules: buildRules(LIGHT),
  colors: {
    'editor.background': '#ffffff',
    'editor.foreground': '#18181b',
    'editor.lineHighlightBackground': '#f5f5f7',
    'editor.lineHighlightBorder': '#00000000',
    'editor.selectionBackground': '#d8d2ff',
    'editor.inactiveSelectionBackground': '#ececf1',
    'editor.selectionHighlightBackground': '#eeeaff',
    'editor.wordHighlightBackground': '#eeeaff',
    'editor.findMatchBackground': '#c9c0ff',
    'editor.findMatchHighlightBackground': '#eeeaff',
    'editorCursor.foreground': '#5b4ddb',
    'editorLineNumber.foreground': '#a1a1aa',
    'editorLineNumber.activeForeground': '#52525b',
    'editorIndentGuide.background1': '#e5e5e7',
    'editorIndentGuide.activeBackground1': '#d4d4d8',
    'editorBracketMatch.background': '#eeeaff',
    'editorBracketMatch.border': '#5b4ddb',
    'editorGutter.background': '#ffffff',
    'editorWidget.background': '#ffffff',
    'editorWidget.border': '#d4d4d8',
    'editorSuggestWidget.background': '#ffffff',
    'editorSuggestWidget.border': '#d4d4d8',
    'editorSuggestWidget.selectedBackground': '#eeeaff',
    'editorHoverWidget.background': '#ffffff',
    'editorHoverWidget.border': '#d4d4d8',
    'editorError.foreground': '#dc2626',
    'editorWarning.foreground': '#b45309',
    'editorInfo.foreground': '#1d4ed8',
    'editorOverviewRuler.border': '#00000000',
    'editorOverviewRuler.errorForeground': '#dc2626',
    'editorOverviewRuler.warningForeground': '#b45309',
    'editorOverviewRuler.infoForeground': '#1d4ed8',
    'scrollbar.shadow': '#00000000',
    'scrollbarSlider.background': '#d4d4d855',
    'scrollbarSlider.hoverBackground': '#d4d4d877',
    'scrollbarSlider.activeBackground': '#d4d4d899',
    'minimap.background': '#ffffff',
    'minimapSlider.background': '#d4d4d833',
    ...bracketColors(LIGHT.invalid),
  },
};

export const MONACO_THEMES: Record<ResolvedTheme, editor.IStandaloneThemeData> = {
  dark: darkMonacoTheme,
  light: lightMonacoTheme,
};
