import type { ResolvedTheme } from '@/types/settings';

export type ThemeKind = 'dark' | 'light';

/**
 * A theme's colour set.
 *
 * Every key maps to a CSS custom property the app already uses, so a theme is
 * applied by writing variables rather than by re-styling components. That is
 * what makes a user theme reach the graph canvas, the diff rows and the Monaco
 * editor without any of them knowing themes exist.
 */
export interface ThemeColors {
  bgDeepest: string;
  bgSurface: string;
  bgElevated: string;
  bgHover: string;
  bgActive: string;

  borderSubtle: string;
  borderProminent: string;
  borderAccent: string;

  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textInverse: string;
  textLink: string;

  accentPrimary: string;
  accentHover: string;
  accentMuted: string;
  accentForeground: string;

  success: string;
  warning: string;
  error: string;
  info: string;

  syntaxString: string;
  syntaxNumber: string;
  syntaxBoolean: string;
  syntaxNull: string;
  syntaxKey: string;
  syntaxComment: string;
  syntaxAnchor: string;
  syntaxTag: string;
}

export interface Theme {
  id: string;
  name: string;
  description: string;
  author: string;
  version: number;
  kind: ThemeKind;
  colors: ThemeColors;
  /** Absent on built-ins; set when the user saved or imported it. */
  createdAt?: number;
}

/** CSS custom property for each colour key. */
export const CSS_VARIABLES: Record<keyof ThemeColors, string> = {
  bgDeepest: '--bg-deepest',
  bgSurface: '--bg-surface',
  bgElevated: '--bg-elevated',
  bgHover: '--bg-hover',
  bgActive: '--bg-active',

  borderSubtle: '--border-subtle',
  borderProminent: '--border-prominent',
  borderAccent: '--border-accent',

  textPrimary: '--text-primary',
  textSecondary: '--text-secondary',
  textTertiary: '--text-tertiary',
  textInverse: '--text-inverse',
  textLink: '--text-link',

  accentPrimary: '--accent-primary',
  accentHover: '--accent-hover',
  accentMuted: '--accent-muted',
  accentForeground: '--accent-foreground',

  success: '--success',
  warning: '--warning',
  error: '--error',
  info: '--info',

  syntaxString: '--syntax-string',
  syntaxNumber: '--syntax-number',
  syntaxBoolean: '--syntax-boolean',
  syntaxNull: '--syntax-null',
  syntaxKey: '--syntax-key',
  syntaxComment: '--syntax-comment',
  syntaxAnchor: '--syntax-anchor',
  syntaxTag: '--syntax-tag',
};

export const COLOR_KEYS = Object.keys(CSS_VARIABLES) as (keyof ThemeColors)[];

export interface ColorGroup {
  label: string;
  keys: (keyof ThemeColors)[];
}

/** How the editor groups the colour pickers. */
export const COLOR_GROUPS: ColorGroup[] = [
  {
    label: 'Background & surface',
    keys: ['bgDeepest', 'bgSurface', 'bgElevated', 'bgHover', 'bgActive'],
  },
  { label: 'Borders', keys: ['borderSubtle', 'borderProminent', 'borderAccent'] },
  {
    label: 'Text',
    keys: ['textPrimary', 'textSecondary', 'textTertiary', 'textInverse', 'textLink'],
  },
  {
    label: 'Accent',
    keys: ['accentPrimary', 'accentHover', 'accentMuted', 'accentForeground'],
  },
  { label: 'Status', keys: ['success', 'warning', 'error', 'info'] },
  {
    label: 'Syntax',
    keys: [
      'syntaxKey',
      'syntaxString',
      'syntaxNumber',
      'syntaxBoolean',
      'syntaxNull',
      'syntaxComment',
      'syntaxAnchor',
      'syntaxTag',
    ],
  },
];

/** Human labels for each colour, used by the editor and by screen readers. */
export const COLOR_LABELS: Record<keyof ThemeColors, string> = {
  bgDeepest: 'App background',
  bgSurface: 'Surface',
  bgElevated: 'Elevated surface',
  bgHover: 'Hover',
  bgActive: 'Active',
  borderSubtle: 'Subtle border',
  borderProminent: 'Prominent border',
  borderAccent: 'Accent border',
  textPrimary: 'Primary text',
  textSecondary: 'Secondary text',
  textTertiary: 'Tertiary text',
  textInverse: 'Inverse text',
  textLink: 'Link',
  accentPrimary: 'Accent',
  accentHover: 'Accent hover',
  accentMuted: 'Accent muted',
  accentForeground: 'On accent',
  success: 'Success',
  warning: 'Warning',
  error: 'Error',
  info: 'Info',
  syntaxKey: 'Keys',
  syntaxString: 'Strings',
  syntaxNumber: 'Numbers',
  syntaxBoolean: 'Booleans',
  syntaxNull: 'Null',
  syntaxComment: 'Comments',
  syntaxAnchor: 'Anchors',
  syntaxTag: 'Tags',
};

/** Ids of the two themes that ship as the base light/dark palettes. */
export const BUILT_IN_DARK_ID = 'fileview-dark';
export const BUILT_IN_LIGHT_ID = 'fileview-light';

/**
 * Apply a theme by writing its variables onto the document root.
 *
 * Inline custom properties beat the stylesheet's `:root` and `.dark` rules by
 * specificity, so a custom theme overrides the built-in palette without either
 * one having to know about the other. Clearing them restores the stylesheet.
 */
export function applyTheme(theme: Theme | null, root: HTMLElement | null = documentRoot()): void {
  if (!root) return;

  if (!theme) {
    for (const variable of Object.values(CSS_VARIABLES)) root.style.removeProperty(variable);
    root.removeAttribute('data-custom-theme');
    return;
  }

  for (const key of COLOR_KEYS) {
    root.style.setProperty(CSS_VARIABLES[key], theme.colors[key]);
  }
  root.setAttribute('data-custom-theme', theme.id);
}

function documentRoot(): HTMLElement | null {
  return typeof document === 'undefined' ? null : document.documentElement;
}

/** Monaco theme data derived from a theme's colours. */
export interface MonacoThemeData {
  base: 'vs' | 'vs-dark';
  inherit: boolean;
  rules: { token: string; foreground: string; fontStyle?: string }[];
  colors: Record<string, string>;
}

/** Strip a leading `#`, which Monaco's token rules reject but its colours need. */
const bare = (color: string): string => color.replace(/^#/, '');

/**
 * Build Monaco theme data from a theme.
 *
 * Monaco cannot read CSS variables, so a custom theme has to be translated into
 * its own format. Without this the editor keeps the built-in palette and sits
 * in the middle of the app looking like a different application.
 */
export function toMonacoTheme(theme: Theme): MonacoThemeData {
  const { colors } = theme;

  return {
    base: theme.kind === 'dark' ? 'vs-dark' : 'vs',
    inherit: true,
    rules: [
      { token: '', foreground: bare(colors.textPrimary) },
      { token: 'string', foreground: bare(colors.syntaxString) },
      { token: 'string.key', foreground: bare(colors.syntaxKey) },
      { token: 'string.key.json', foreground: bare(colors.syntaxKey) },
      { token: 'string.value.json', foreground: bare(colors.syntaxString) },
      { token: 'type', foreground: bare(colors.syntaxKey) },
      { token: 'key', foreground: bare(colors.syntaxKey) },
      { token: 'number', foreground: bare(colors.syntaxNumber) },
      { token: 'keyword', foreground: bare(colors.syntaxBoolean) },
      { token: 'constant', foreground: bare(colors.syntaxNull) },
      { token: 'comment', foreground: bare(colors.syntaxComment), fontStyle: 'italic' },
      { token: 'tag', foreground: bare(colors.syntaxTag) },
      { token: 'attribute.name', foreground: bare(colors.syntaxAnchor) },
      { token: 'attribute.value', foreground: bare(colors.syntaxString) },
      { token: 'delimiter', foreground: bare(colors.textSecondary) },
      { token: 'invalid', foreground: bare(colors.error) },
    ],
    colors: {
      'editor.background': colors.bgSurface,
      'editor.foreground': colors.textPrimary,
      'editor.lineHighlightBackground': colors.bgElevated,
      'editor.selectionBackground': `${colors.accentPrimary}40`,
      'editorCursor.foreground': colors.accentPrimary,
      'editorLineNumber.foreground': colors.textTertiary,
      'editorLineNumber.activeForeground': colors.textPrimary,
      'editorIndentGuide.background1': colors.borderSubtle,
      'editorIndentGuide.activeBackground1': colors.borderProminent,
      'editorWidget.background': colors.bgElevated,
      'editorWidget.border': colors.borderSubtle,
      'editorSuggestWidget.background': colors.bgElevated,
      'editorSuggestWidget.border': colors.borderSubtle,
      'editorSuggestWidget.selectedBackground': colors.bgActive,
      'editorGutter.background': colors.bgSurface,
      'editorError.foreground': colors.error,
      'editorWarning.foreground': colors.warning,
      'editorInfo.foreground': colors.info,
      'scrollbarSlider.background': `${colors.borderProminent}80`,
      'minimap.background': colors.bgSurface,
    },
  };
}

/** The Monaco theme id a custom theme registers under. */
export const CUSTOM_MONACO_THEME_ID = 'fileview-custom';

/** Which built-in palette a theme should fall back to. */
export function resolvedKind(theme: Theme | null, fallback: ResolvedTheme): ResolvedTheme {
  return theme ? theme.kind : fallback;
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/** True when `value` is a hex colour the engine can write to a CSS variable. */
export function isValidColor(value: unknown): value is string {
  return typeof value === 'string' && HEX.test(value.trim());
}

/**
 * Relative luminance, per WCAG.
 *
 * Used to warn a theme author when their text will be unreadable on their
 * background — the single most common way a hand-made theme goes wrong.
 */
export function luminance(hex: string): number {
  const normalised = hex.replace('#', '');
  const full =
    normalised.length === 3
      ? normalised
          .split('')
          .map((character) => character + character)
          .join('')
      : normalised.slice(0, 6);

  const channel = (offset: number): number => {
    const value = Number.parseInt(full.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };

  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

/** WCAG contrast ratio between two hex colours, from 1 to 21. */
export function contrastRatio(foreground: string, background: string): number {
  const a = luminance(foreground);
  const b = luminance(background);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

export interface ContrastIssue {
  key: keyof ThemeColors;
  against: keyof ThemeColors;
  ratio: number;
  required: number;
}

/** Text-on-background pairs a theme has to get right to be usable. */
const CONTRAST_PAIRS: { key: keyof ThemeColors; against: keyof ThemeColors; required: number }[] = [
  { key: 'textPrimary', against: 'bgSurface', required: 4.5 },
  { key: 'textSecondary', against: 'bgSurface', required: 4.5 },
  { key: 'textTertiary', against: 'bgSurface', required: 3 },
  { key: 'accentForeground', against: 'accentPrimary', required: 4.5 },
  { key: 'error', against: 'bgSurface', required: 3 },
  { key: 'warning', against: 'bgSurface', required: 3 },
  { key: 'success', against: 'bgSurface', required: 3 },
];

/** Pairs in `theme` that fall short of their contrast requirement. */
export function contrastIssues(theme: Theme): ContrastIssue[] {
  const issues: ContrastIssue[] = [];

  for (const pair of CONTRAST_PAIRS) {
    const foreground = theme.colors[pair.key];
    const background = theme.colors[pair.against];
    if (!isValidColor(foreground) || !isValidColor(background)) continue;

    const ratio = contrastRatio(foreground, background);
    if (ratio < pair.required) {
      issues.push({ key: pair.key, against: pair.against, ratio, required: pair.required });
    }
  }

  return issues;
}
