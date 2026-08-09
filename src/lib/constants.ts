import type { FileFormat, FormatDescriptor } from '@/types/file';
import type { Settings } from '@/types/settings';
import type { ViewDescriptor, ViewMode } from '@/types/view';

export const APP_NAME = 'File Viewer';

/** The domain, for the places that genuinely mean the host and not the brand. */
export const APP_DOMAIN = 'fileviewer.dev';
export const APP_VERSION = import.meta.env.VITE_APP_VERSION ?? '0.1.0';
/** Reported to monitoring as the environment label: development | preview | production. */
export const APP_ENV = import.meta.env.VITE_ENV ?? 'development';

/**
 * Whether this is a built bundle rather than the dev server.
 *
 * Derived from Vite's own build mode, deliberately not from `VITE_ENV`. It used
 * to read `APP_ENV === 'production'`, and the only thing gated on it is service
 * worker registration — so a deployment that forgot to set `VITE_ENV` shipped
 * with no service worker, no offline support and no installable PWA, while
 * looking completely normal. That is a silent loss of a headline feature
 * dependent on a dashboard setting nothing verifies.
 *
 * `import.meta.env.PROD` is true for any `vite build` and false under `vite`,
 * which is exactly the distinction that matters here. Preview deployments get a
 * worker too, which is correct: each one is its own origin.
 */
export const IS_PRODUCTION = import.meta.env.PROD;

/**
 * Content pages linked from the empty state.
 *
 * The app had no link to any of the forty-two static pages, while every one of
 * them linked back to it. That is a one-way flow: the content pushes authority
 * at the root and gets none in return, and a first-time visitor — or anyone
 * reviewing the site — sees a file-drop target with no evidence the rest exists.
 *
 * Kept short and shown only on the empty state, so it costs the working UI
 * nothing: the moment a file is open these are gone. `constants.test.ts` checks
 * every path against the page registry, because a link here to a page the build
 * does not emit is a 404 the moment someone follows it.
 */
export const CONTENT_LINKS: { label: string; path: string }[] = [
  { label: 'JSON viewer', path: '/json-viewer' },
  { label: 'YAML viewer', path: '/yaml-viewer' },
  { label: 'XML viewer', path: '/xml-viewer' },
  { label: 'CSV viewer', path: '/csv-viewer' },
  { label: 'Markdown editor', path: '/markdown-editor' },
  // Two of the twenty conversion pages, not all of them: this list is capped at
  // eight precisely so each link carries weight, and the pair below covers both
  // directions of the two conversions people actually search for. The rest are
  // reachable from these and from the guides.
  { label: 'JSON to YAML', path: '/json-to-yaml' },
  { label: 'CSV to JSON', path: '/csv-to-json' },
  { label: 'Guides', path: '/blog' },
];

/**
 * localStorage keys. `settings` is duplicated in `public/theme-bootstrap.js`
 * — change both together.
 */
export const STORAGE_KEYS = {
  settings: 'fileview-settings',
  recentFiles: 'fileview-recent-files',
} as const;

/** Default file size ceiling. Overridable per environment and in Settings. */
export const DEFAULT_MAX_FILE_SIZE_MB = Number(import.meta.env.VITE_MAX_FILE_SIZE_MB ?? 50) || 50;

/** Files at or above this size get a visible progress indicator. */
export const PROGRESS_THRESHOLD_BYTES = 5 * 1024 * 1024;

/** Files at or above this size are read in slices rather than in one shot. */
export const CHUNKED_READ_THRESHOLD_BYTES = 100 * 1024 * 1024;

/** Slice size used by the chunked reader. */
export const READ_CHUNK_SIZE_BYTES = 16 * 1024 * 1024;

/** Content above this size skips eager parsing on every keystroke. */
export const SYNC_PARSE_LIMIT_BYTES = 2 * 1024 * 1024;

/** Bytes sampled for encoding/format sniffing before the full decode. */
export const SNIFF_BYTES = 64 * 1024;

/** Hard cap on simultaneously open tabs; the oldest clean tab is evicted. */
export const MAX_TABS = 50;

/** Debounce for re-parsing while the user types, in milliseconds. */
export const PARSE_DEBOUNCE_MS = 300;

/** Debounce for persisting settings, in milliseconds. */
export const PERSIST_DEBOUNCE_MS = 500;

/** Timeout for `?url=` fetches, in milliseconds. */
export const URL_FETCH_TIMEOUT_MS = 10_000;

/** Detection confidence below which the UI surfaces a "pick a format" hint. */
export const LOW_CONFIDENCE = 0.5;

/** Hosts allowed for direct client-side fetching (CORS-friendly, raw content). */
export const ALLOWED_FETCH_HOSTS = [
  'raw.githubusercontent.com',
  'gist.githubusercontent.com',
] as const;

/** Extensions actively rejected even if renamed — they carry script payloads. */
export const DANGEROUS_EXTENSIONS = [
  'html',
  'htm',
  'xhtml',
  'svg',
  'js',
  'mjs',
  'cjs',
  'jsx',
  'ts',
  'tsx',
  'exe',
  'dll',
  'bat',
  'cmd',
  'sh',
  'ps1',
] as const;

export const FORMATS: Record<FileFormat, FormatDescriptor> = {
  json: {
    id: 'json',
    label: 'JSON',
    extensions: ['json', 'jsonc', 'json5', 'geojson', 'ndjson'],
    mimeTypes: ['application/json', 'text/json'],
    monacoLanguage: 'json',
    colorVar: '--format-json',
  },
  yaml: {
    id: 'yaml',
    label: 'YAML',
    extensions: ['yaml', 'yml'],
    mimeTypes: ['application/yaml', 'text/yaml', 'application/x-yaml'],
    monacoLanguage: 'yaml',
    colorVar: '--format-yaml',
  },
  xml: {
    id: 'xml',
    label: 'XML',
    extensions: ['xml', 'xsd', 'xsl', 'xslt', 'rss', 'atom', 'plist', 'svgz'],
    mimeTypes: ['application/xml', 'text/xml'],
    monacoLanguage: 'xml',
    colorVar: '--format-xml',
  },
  csv: {
    id: 'csv',
    label: 'CSV',
    extensions: ['csv', 'tsv', 'psv'],
    mimeTypes: ['text/csv', 'text/tab-separated-values'],
    // Registered by `lib/editor/csvLanguage.ts`; Monaco has no built-in CSV.
    monacoLanguage: 'csv',
    colorVar: '--format-csv',
  },
  markdown: {
    id: 'markdown',
    label: 'Markdown',
    extensions: ['md', 'markdown', 'mdown', 'mkd', 'mdx'],
    mimeTypes: ['text/markdown', 'text/x-markdown'],
    monacoLanguage: 'markdown',
    colorVar: '--format-markdown',
  },
};

/** Every extension we will open, derived from FORMATS. */
export const SUPPORTED_EXTENSIONS: string[] = Object.values(FORMATS).flatMap((f) => f.extensions);

/** `accept` attribute for file inputs. */
export const FILE_INPUT_ACCEPT = SUPPORTED_EXTENSIONS.map((e) => `.${e}`).join(',');

export const VIEWS: Record<ViewMode, ViewDescriptor> = {
  code: {
    id: 'code',
    label: 'Code',
    shortcut: 'mod+1',
    formats: ['json', 'yaml', 'xml', 'csv', 'markdown'],
    availableFrom: 1,
  },
  tree: {
    id: 'tree',
    label: 'Tree',
    shortcut: 'mod+2',
    formats: ['json', 'yaml', 'xml'],
    availableFrom: 3,
  },
  table: {
    id: 'table',
    label: 'Table',
    shortcut: 'mod+3',
    formats: ['csv', 'json'],
    availableFrom: 3,
  },
  preview: {
    id: 'preview',
    label: 'Preview',
    shortcut: 'mod+4',
    formats: ['markdown'],
    availableFrom: 3,
  },
  graph: {
    id: 'graph',
    label: 'Graph',
    shortcut: 'mod+5',
    formats: ['json', 'yaml', 'xml'],
    availableFrom: 4,
  },
  diff: {
    id: 'diff',
    label: 'Diff',
    shortcut: 'mod+6',
    formats: ['json', 'yaml', 'xml', 'csv', 'markdown'],
    availableFrom: 4,
  },
  schema: {
    id: 'schema',
    label: 'Schema',
    shortcut: 'mod+7',
    formats: ['json', 'yaml'],
    availableFrom: 4,
  },
  query: {
    id: 'query',
    label: 'Query',
    shortcut: 'mod+8',
    formats: ['json', 'yaml', 'xml', 'csv'],
    availableFrom: 4,
  },
  chart: {
    id: 'chart',
    label: 'Chart',
    shortcut: 'mod+9',
    // The same shapes the table renders: a chart is a second reading of a
    // list of records, and anything else has nothing to plot.
    formats: ['csv', 'json', 'yaml'],
    availableFrom: 5,
  },
};

/** Views implemented in the current phase. */
export const CURRENT_PHASE = 5 as const;

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  accentColor: '',
  fontSize: 13,
  lineHeight: 1.6,
  wordWrap: false,
  tabSize: 2,
  minimap: false,
  lineNumbers: true,
  reducedMotion: null,
  autoDetectFormat: true,
  defaultView: 'code',
  sidebarWidth: 280,
  sidebarCollapsed: false,
  maxFileSizeMb: DEFAULT_MAX_FILE_SIZE_MB,
  jsonSchema: '',
};

export const SETTINGS_BOUNDS = {
  fontSize: { min: 12, max: 24 },
  lineHeight: { min: 1.2, max: 2 },
  sidebarWidth: { min: 200, max: 520 },
  maxFileSizeMb: { min: 1, max: 500 },
} as const;

export const BREAKPOINTS = {
  mobile: 768,
  tablet: 1200,
} as const;
