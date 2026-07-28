import { BUILT_IN_DARK_ID, BUILT_IN_LIGHT_ID, type Theme, type ThemeColors } from './themeEngine';

/**
 * The dark palette from `globals.css`, expressed as a theme.
 *
 * The stylesheet remains the source of truth for the default look; this mirrors
 * it so "reset to default" and the theme editor's starting point are the same
 * colours the app ships with. `themes.test.ts` asserts the two stay in step.
 */
const DARK_COLORS: ThemeColors = {
  bgDeepest: '#0d0d0f',
  bgSurface: '#1a1a1e',
  bgElevated: '#26262b',
  bgHover: '#2e2e35',
  bgActive: '#36363d',

  borderSubtle: '#2e2e35',
  borderProminent: '#3e3e46',
  borderAccent: '#6c5ce7',

  textPrimary: '#e8e8ed',
  textSecondary: '#a1a1ac',
  textTertiary: '#7a7a86',
  textInverse: '#0d0d0f',
  textLink: '#a99bff',

  accentPrimary: '#6c5ce7',
  accentHover: '#7c6cf7',
  accentMuted: '#2a2540',
  accentForeground: '#ffffff',

  success: '#34d399',
  warning: '#fbbf24',
  error: '#f87171',
  info: '#60a5fa',

  syntaxString: '#a3e635',
  syntaxNumber: '#22d3ee',
  syntaxBoolean: '#fb923c',
  syntaxNull: '#9ca3af',
  syntaxKey: '#818cf8',
  syntaxComment: '#8b8b96',
  syntaxAnchor: '#c084fc',
  syntaxTag: '#f472b6',
};

const LIGHT_COLORS: ThemeColors = {
  bgDeepest: '#f5f5f7',
  bgSurface: '#ffffff',
  bgElevated: '#fafafa',
  bgHover: '#f0f0f2',
  bgActive: '#e8e8ec',

  borderSubtle: '#e5e5e7',
  borderProminent: '#d4d4d8',
  borderAccent: '#6c5ce7',

  textPrimary: '#18181b',
  textSecondary: '#52525b',
  textTertiary: '#71717a',
  textInverse: '#ffffff',
  textLink: '#5b4bd6',

  accentPrimary: '#6c5ce7',
  accentHover: '#5b4bd6',
  accentMuted: '#ede9fe',
  accentForeground: '#ffffff',

  success: '#059669',
  warning: '#b45309',
  error: '#dc2626',
  info: '#2563eb',

  syntaxString: '#15803d',
  syntaxNumber: '#0e7490',
  syntaxBoolean: '#c2410c',
  syntaxNull: '#6b7280',
  syntaxKey: '#4f46e5',
  syntaxComment: '#71717a',
  syntaxAnchor: '#7e22ce',
  syntaxTag: '#be185d',
};

/** Build a theme from a base palette plus the keys that differ. */
function derive(
  id: string,
  name: string,
  description: string,
  kind: 'dark' | 'light',
  overrides: Partial<ThemeColors>,
): Theme {
  return {
    id,
    name,
    description,
    author: 'fileview.dev',
    version: 1,
    kind,
    colors: { ...(kind === 'dark' ? DARK_COLORS : LIGHT_COLORS), ...overrides },
  };
}

/**
 * Themes that ship with the app.
 *
 * Each is an interpretation of a well-known palette rather than a copy: the
 * originals cover editor tokens only, and this app also has to colour a graph,
 * a diff and a table.
 */
export const BUILT_IN_THEMES: Theme[] = [
  {
    id: BUILT_IN_DARK_ID,
    name: 'fileview Dark',
    description: 'The default dark palette.',
    author: 'fileview.dev',
    version: 1,
    kind: 'dark',
    colors: DARK_COLORS,
  },
  {
    id: BUILT_IN_LIGHT_ID,
    name: 'fileview Light',
    description: 'The default light palette.',
    author: 'fileview.dev',
    version: 1,
    kind: 'light',
    colors: LIGHT_COLORS,
  },

  derive('monokai', 'Monokai', 'High-contrast warm classic.', 'dark', {
    bgDeepest: '#1e1f1c',
    bgSurface: '#272822',
    bgElevated: '#32332c',
    bgHover: '#3e3f38',
    bgActive: '#49483e',
    borderSubtle: '#3e3f38',
    borderProminent: '#55564d',
    borderAccent: '#a6e22e',
    textPrimary: '#f8f8f2',
    textSecondary: '#c3c3bb',
    textTertiary: '#8f908a',
    textLink: '#66d9ef',
    accentPrimary: '#a6e22e',
    accentHover: '#b8f04a',
    accentMuted: '#3a441f',
    accentForeground: '#272822',
    success: '#a6e22e',
    warning: '#e6db74',
    error: '#f92672',
    info: '#66d9ef',
    syntaxString: '#e6db74',
    syntaxNumber: '#ae81ff',
    syntaxBoolean: '#ae81ff',
    syntaxNull: '#75715e',
    syntaxKey: '#a6e22e',
    syntaxComment: '#75715e',
    syntaxAnchor: '#fd971f',
    syntaxTag: '#f92672',
  }),

  derive('github-dark', 'GitHub Dark', 'GitHub’s dark interface palette.', 'dark', {
    bgDeepest: '#010409',
    bgSurface: '#0d1117',
    bgElevated: '#161b22',
    bgHover: '#21262d',
    bgActive: '#30363d',
    borderSubtle: '#21262d',
    borderProminent: '#30363d',
    borderAccent: '#58a6ff',
    textPrimary: '#e6edf3',
    textSecondary: '#a4b0bd',
    textTertiary: '#8b949e',
    textLink: '#58a6ff',
    accentPrimary: '#238636',
    accentHover: '#2ea043',
    accentMuted: '#12261e',
    accentForeground: '#ffffff',
    success: '#3fb950',
    warning: '#d29922',
    error: '#f85149',
    info: '#58a6ff',
    syntaxString: '#a5d6ff',
    syntaxNumber: '#79c0ff',
    syntaxBoolean: '#79c0ff',
    syntaxNull: '#8b949e',
    syntaxKey: '#7ee787',
    syntaxComment: '#8b949e',
    syntaxAnchor: '#d2a8ff',
    syntaxTag: '#7ee787',
  }),

  derive('nord', 'Nord', 'Cool arctic blues.', 'dark', {
    bgDeepest: '#242933',
    bgSurface: '#2e3440',
    bgElevated: '#3b4252',
    bgHover: '#434c5e',
    bgActive: '#4c566a',
    borderSubtle: '#3b4252',
    borderProminent: '#4c566a',
    borderAccent: '#88c0d0',
    textPrimary: '#eceff4',
    textSecondary: '#d8dee9',
    textTertiary: '#9aa5b6',
    textLink: '#88c0d0',
    // Nord's own nord10 (#5e81ac) only reaches 3.5:1 against Snow Storm text.
    // A shade darker clears 4.5:1 while still reading as the same blue.
    accentPrimary: '#456694',
    accentHover: '#5e81ac',
    accentMuted: '#333d4d',
    accentForeground: '#eceff4',
    success: '#a3be8c',
    warning: '#ebcb8b',
    error: '#bf616a',
    info: '#88c0d0',
    syntaxString: '#a3be8c',
    syntaxNumber: '#b48ead',
    syntaxBoolean: '#81a1c1',
    syntaxNull: '#9aa5b6',
    syntaxKey: '#88c0d0',
    syntaxComment: '#7b88a1',
    syntaxAnchor: '#b48ead',
    syntaxTag: '#8fbcbb',
  }),

  derive('one-dark', 'One Dark', 'Atom’s One Dark.', 'dark', {
    bgDeepest: '#21252b',
    bgSurface: '#282c34',
    bgElevated: '#31353f',
    bgHover: '#3a3f4b',
    bgActive: '#454b57',
    borderSubtle: '#3a3f4b',
    borderProminent: '#4b5263',
    borderAccent: '#61afef',
    textPrimary: '#abb2bf',
    textSecondary: '#9aa2b1',
    textTertiary: '#7f8794',
    textLink: '#61afef',
    accentPrimary: '#61afef',
    accentHover: '#7cc0f5',
    accentMuted: '#2c3b4b',
    accentForeground: '#282c34',
    success: '#98c379',
    warning: '#e5c07b',
    error: '#e06c75',
    info: '#61afef',
    syntaxString: '#98c379',
    syntaxNumber: '#d19a66',
    syntaxBoolean: '#d19a66',
    syntaxNull: '#7f8794',
    syntaxKey: '#e06c75',
    syntaxComment: '#7f8794',
    syntaxAnchor: '#c678dd',
    syntaxTag: '#e06c75',
  }),

  derive('catppuccin', 'Catppuccin Mocha', 'Soft pastel dark.', 'dark', {
    bgDeepest: '#11111b',
    bgSurface: '#1e1e2e',
    bgElevated: '#313244',
    bgHover: '#45475a',
    bgActive: '#585b70',
    borderSubtle: '#313244',
    borderProminent: '#45475a',
    borderAccent: '#cba6f7',
    textPrimary: '#cdd6f4',
    textSecondary: '#bac2de',
    textTertiary: '#9399b2',
    textLink: '#89b4fa',
    accentPrimary: '#cba6f7',
    accentHover: '#dcc0ff',
    accentMuted: '#302b45',
    accentForeground: '#1e1e2e',
    success: '#a6e3a1',
    warning: '#f9e2af',
    error: '#f38ba8',
    info: '#89b4fa',
    syntaxString: '#a6e3a1',
    syntaxNumber: '#fab387',
    syntaxBoolean: '#fab387',
    syntaxNull: '#9399b2',
    syntaxKey: '#89b4fa',
    syntaxComment: '#7f849c',
    syntaxAnchor: '#cba6f7',
    syntaxTag: '#f38ba8',
  }),

  derive('solarized-light', 'Solarized Light', 'Low-contrast warm paper.', 'light', {
    bgDeepest: '#eee8d5',
    bgSurface: '#fdf6e3',
    bgElevated: '#f5eeda',
    bgHover: '#eee8d5',
    bgActive: '#e3ddc8',
    borderSubtle: '#e3ddc8',
    borderProminent: '#cfc9b4',
    borderAccent: '#268bd2',
    textPrimary: '#073642',
    textSecondary: '#586e75',
    textTertiary: '#6f8288',
    textInverse: '#fdf6e3',
    textLink: '#268bd2',
    // Solarized's blue (#268bd2) carries white text at only 3.2:1. Darkening
    // it to clear 4.5:1 keeps the hue and makes the button legible.
    accentPrimary: '#1b6699',
    accentHover: '#175a87',
    accentMuted: '#dfe9ef',
    accentForeground: '#ffffff',
    success: '#5a7a00',
    warning: '#a5750a',
    error: '#dc322f',
    info: '#268bd2',
    syntaxString: '#2aa198',
    syntaxNumber: '#6c71c4',
    syntaxBoolean: '#b58900',
    syntaxNull: '#7d8f90',
    syntaxKey: '#268bd2',
    syntaxComment: '#8a9a9b',
    syntaxAnchor: '#6c71c4',
    syntaxTag: '#d33682',
  }),
];

export const BUILT_IN_IDS = new Set(BUILT_IN_THEMES.map((theme) => theme.id));

export function findBuiltIn(id: string): Theme | undefined {
  return BUILT_IN_THEMES.find((theme) => theme.id === id);
}

/** The built-in theme matching a resolved light/dark preference. */
export function defaultThemeFor(kind: 'dark' | 'light'): Theme {
  const id = kind === 'dark' ? BUILT_IN_DARK_ID : BUILT_IN_LIGHT_ID;
  return findBuiltIn(id) as Theme;
}

export { DARK_COLORS, LIGHT_COLORS };
