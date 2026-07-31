# fileviewer.dev

A unified, privacy-first, client-side viewer for **JSON**, **YAML**, **XML**, **CSV** and
**Markdown**. Files are read, parsed and rendered entirely in your browser — nothing is
uploaded, and there is no server component.

> **Status: Phases 1–5 complete.** Nine views (code, tree, table, preview, graph, diff,
> schema, query, chart), cross-format conversion, a full theming engine, offline/PWA
> support, a mobile layout, local-only usage statistics and an embeddable widget are all
> implemented. See `plan.md` for the phase breakdown and `CHANGELOG.md` for what landed
> when.

---

## Quick start

```bash
pnpm install
pnpm dev            # http://localhost:5173
```

Node 20.19+ and pnpm 10+ are required.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Vite dev server with HMR |
| `pnpm build` | Type-check, then produce a production build in `dist/` |
| `pnpm build:analyze` | Build and emit a bundle treemap at `dist/stats.html` |
| `pnpm preview` | Serve the production build locally |
| `pnpm lint` / `pnpm lint:fix` | Biome lint + format check / autofix |
| `pnpm type-check` | `tsc --noEmit` across app and tooling configs |
| `pnpm test` / `pnpm test:run` | Vitest in watch / single-run mode |
| `pnpm test:coverage` | Vitest with V8 coverage and CI thresholds |
| `pnpm test:e2e` | Playwright end-to-end suite (see note below) |
| `pnpm deps:audit` | Fail on high/critical advisories |

Playwright needs its browser binaries once per machine:

```bash
pnpm test:e2e:install
```

## What is implemented

**Load a file, any way you like**

- Drag & drop anywhere in the window
- File picker (`⌘O`, the toolbar, the sidebar, the empty state)
- Paste dialog for clipboard content
- `?url=` / `#/file/<url>` deep links from allow-listed raw-content hosts
- Five bundled samples, one per format

**Understand what you loaded**

- Encoding detection: BOM → strict UTF-8 → Latin-1, with a binary-content guard
- Format detection from extension *and* content, reporting conflicts instead of guessing
  silently
- Per-format parsing with precise line/column diagnostics; invalid JSON is auto-repaired
  for preview and clearly labelled as such

**Work with it**

- Monaco editor with themes that match the app, per-tab models (undo history and scroll
  position survive tab switches), find/replace, formatting and validation
- `⌘K` command palette over files and ~40 actions with fuzzy search and match highlighting
- Full keyboard control — `⌘/` lists every binding
- Dark, light and system themes with no flash on first paint, persisted across sessions

**See what is wrong with it (Phase 2)**

- Red and amber squiggles at the exact position, with hover text, gutter glyphs, overview
  ruler ticks and `F8` to step through problems — all driven by Monaco markers
- A dockable Problems panel: filter by severity, arrow-key through the list, click to jump
- Semantic checks beyond "does it parse": duplicate JSON keys (scope-aware, so sibling
  objects may reuse a key), YAML mixed indentation and dangling `*aliases`, XML tag
  balance and root count, ragged CSV rows and unterminated quotes
- Optional JSON Schema validation, configured in Settings and applied to every JSON file

**Change it (Phase 2)**

- Format, minify and auto-repair, all written through the editor's undo stack so one
  `⌘Z` reverts the whole transform
- Auto-repair reports what it changed ("Removed 2 trailing commas") rather than silently
  rewriting your file
- Read-only by default with an explanatory banner and a one-click way out
- Syntax highlighting tuned per format, including a CSV language Monaco does not ship
- Generate a JSON Schema, or TypeScript / Go / Rust / Python type declarations, from any
  JSON document
- Editor features degrade in tiers as files grow, so a 20 MB file still scrolls

**Read it nine ways (Phases 3–5)**

- **Tree** — virtualised, expand/collapse, arrow-key navigation, copy a path in four
  notations (dot, bracket, JSONPath, XPath)
- **Table** — sortable, filterable, resizable columns with inferred types, row selection,
  copy as CSV
- **Preview** — GitHub-flavoured Markdown with maths, syntax-highlighted code, a table of
  contents, and **Mermaid diagrams** rendered client-side in the app's own palette
- **Graph** — canvas node-link diagram with force, tree, radial and circular layouts,
  Barnes-Hut repulsion, subgraph focus and PNG export
- **Diff** — compare two open files as split, unified or *structural*; the structural view
  ignores reformatting and reports which keys actually changed
- **Schema** — validate JSON/YAML against JSON Schema (draft-06 through 2020-12) with
  errors as editor squiggles, plus auto-generation and a local schema library
- **Query** — a visual JSONPath builder with filters, sorting and projections, a live
  expression explorer, saved queries and shareable links
- **Chart** — bar, line, area, scatter and pie over any list of records, with the axis and
  series chosen for you and per-column statistics
- Split view pairs any two of them side by side

**Convert between formats**

- Any format to any other through a JSON intermediate representation, with a per-pair loss
  report and a warning for every value that had to be transformed
- Side-by-side preview, options for indentation, key sorting and null handling
- Open the result in a new tab or download it

**Make it yours**

- Seven built-in themes (fileview Dark/Light, Monokai, GitHub Dark, Nord, One Dark,
  Catppuccin, Solarized Light) plus a full theme editor with a live preview
- Themes colour everything — chrome, syntax, graph nodes, diff rows, charts and Mermaid
  diagrams — because they are written as CSS custom properties
- Export a theme as a file, or share it as a link; the editor warns when a colour pair
  falls below the WCAG contrast minimum

**Use it anywhere**

- Installs as a PWA and works fully offline once loaded
- A mobile layout with bottom navigation, sheets, swipe-to-switch-view and touch targets
  that meet the platform minimum
- Embed it in a docs site with one script tag and a `data-fileview` element
- Usage statistics counted on your device only, off by default, with a dashboard and a
  clear button that genuinely clears

## Architecture

```
src/
├── components/
│   ├── chart/       Recharts host, series controls, column statistics
│   ├── conversion/  Side-by-side conversion panel, loss badge
│   ├── diff/        Split (Monaco), unified and structural diff views
│   ├── dialogs/     Open-from-URL, Paste, Settings, Shortcuts, Convert, Themes, Usage
│   ├── editor/      Monaco host, setup, toolbar, standalone code pane
│   ├── graph/       Canvas renderer, controls, node inspector
│   ├── markdown/    Markdown pipeline, sanitiser, TOC, Mermaid diagrams
│   ├── mobile/      Bottom navigation and its sheets
│   ├── pwa/         Offline banner, update prompt, install prompt
│   ├── query/       Visual query builder, JSONPath explorer
│   ├── schema/      Schema editor, annotated data pane, results panel
│   ├── themes/      Theme editor and live preview
│   ├── tree/ table/ Virtualised structure and grid views
│   ├── views/       View registry, renderer, switcher, split workspace
│   ├── file/        Format badges/icons, window-wide dropzone
│   ├── layout/      AppShell, TopBar, TabBar, Sidebar, SplitPane, StatusBar, EmptyState
│   ├── palette/     Command palette, items, action registry
│   └── ui/          Button, Kbd, Modal, Tooltip, ToastContainer
├── embed/           Loader script and the reduced app it frames
├── seo/             Static landing pages: content, schema, renderer, sitemaps
├── hooks/           useFileLoader, useKeyboard, useGlobalShortcuts, useTheme, useResponsive,
│                    useGraphLayout, useTouchGestures, useServiceWorker, useOnlineStatus…
├── lib/
│   ├── actions/     Document actions shared by toolbar, palette and shortcuts
│   ├── analysis/    Parse + validate pipeline, the one source of diagnostics
│   ├── analytics/   Local-only usage counting over IndexedDB
│   ├── chart/       Column candidates, chart shaping, statistics
│   ├── conversion/  parse → IR → serialise, with loss reporting
│   ├── diff/        Myers line/word diff and structural key diff
│   ├── editor/      Monaco options, quality profiles, models, markers, languages
│   ├── events/      Typed application event bus
│   ├── file/        Encoding detection, chunked reader, URL fetcher
│   ├── formats/     Detection, parsers, transforms, schema/type generation
│   ├── graph/       Graph building, Barnes-Hut layouts, palette resolution
│   ├── i18n/        i18next setup and the English locale
│   ├── markdown/    Mermaid loading and theming
│   ├── monitoring/  Lazily loaded, privacy-scrubbed error reporting
│   ├── performance/ Budgets, measurement, view prefetching
│   ├── premium/     Tier definitions and licence-key parsing
│   ├── query/       JSONPath pipeline, filters, sorting, sharing
│   ├── responsive/  Breakpoint-driven UI adaptation
│   ├── schema/      Draft-aware Ajv loading and validation
│   ├── themes/      Theme engine, built-ins, import/export
│   ├── validators/  Semantic checks layered on top of the parsers
│   └── workers/     Message-routed worker pool
├── providers/       ThemeProvider
├── stores/          Zustand: file, settings, editor, view, ui, toast, search, graph,
│                    conversion, diff, schema, query, theme, premium + coordination
├── styles/          Design tokens, themes, Monaco themes
├── sw/              Service-worker source (the manifest is injected at build)
├── types/           Domain types
└── workers/         parse, convert, diff and graph-layout workers
```

### Design decisions worth knowing

**Stores never import each other.** Cross-store rules live in `stores/coordination.ts` as
subscriptions, which keeps the dependency graph acyclic and puts every cross-cutting rule
in one readable file.

**Monaco is bundled, not CDN-loaded.** That keeps the app working offline, removes a
third-party origin from the CSP, and pins the version. The editor is code-split into its
own chunk that is fetched only when a file opens, and a small Vite plugin drops Monaco's
TypeScript/CSS/HTML language services — unreachable in this app, but otherwise responsible
for ~8.7 MB of emitted worker assets.

**Theme resolution happens before first paint.** `public/theme-bootstrap.js` is a blocking
same-origin script that applies the stored theme class to `<html>`, so there is no
light/dark flash. It is deliberately outside the bundle — it must not wait for module
evaluation.

**Tailwind v4 is configured in CSS.** There is no `tailwind.config.ts`; tokens live in
`src/styles/globals.css` under `@theme inline`, mapped onto runtime CSS variables so the
utilities follow the active theme with no JavaScript.

**One file input for the whole app.** `AppShell` owns it; every "open file" affordance
routes through the same handler, so guards cannot be bypassed by a new entry point.

**Diagnostics are Monaco markers, not decorations.** A marker gives the squiggle, the
hover, the overview-ruler tick and `F8` navigation for free, and screen readers announce
it. Only the clickable gutter glyph — the one thing markers do not provide — is a
decoration.

**One analysis pipeline.** `lib/analysis/analyzeDocument.ts` parses, then validates, then
merges and de-duplicates. The status bar, the Problems panel and the editor squiggles all
read its output, so they can never disagree about how many problems a file has.

## Security

`fileviewer.dev` treats every file as untrusted input.

- **CSP** with no third-party script origins, and no `'unsafe-inline'` in `script-src`.
  `'unsafe-eval'` is present only because Monaco requires it, scoped to `'self'`.
  Shipped twice on purpose: a `<meta>` baseline that survives any host, plus the real
  header in `vercel.json` carrying `frame-ancestors` and `report-uri`, which a `<meta>`
  element cannot express.
- **Extension guard** — `.html`, `.svg`, `.js`, `.exe` and friends are refused before a
  byte is read, even when the content would parse.
- **Binary guard** — the first 64 KB are sniffed for NUL bytes before a full decode.
- **URL allow-list** — only `raw.githubusercontent.com` and `gist.githubusercontent.com`,
  https only, with a 10 s timeout and a streaming size cap.
- **No content leaves the device** — including in error reports, which are recursively
  scrubbed of any key that could hold file content, and which are only sent at all when a
  Sentry DSN is configured.

## Accessibility

Targeting WCAG 2.2 AA:

- Every interactive element is reachable and operable by keyboard; the split-pane divider
  implements the ARIA `separator` pattern with arrow-key resize
- ARIA patterns for tabs (roving tabindex), the palette (combobox + listbox with
  `aria-activedescendant`), and dialogs (Radix focus traps)
- Validation status, load progress and toasts are polite live regions
- `prefers-reduced-motion` is honoured, with an in-app override
- Format is conveyed by icon shape as well as colour
- Skip-to-content link, visible focus rings, forced-colours support

## Verification

Every gate is green:

| Gate | Result |
| --- | --- |
| `pnpm lint` | 220 files, no findings |
| `pnpm type-check` | strict mode, zero errors |
| `pnpm test:run` | 882 tests, 33 files |
| `pnpm test:coverage` | 86.1% statements · 75.8% branches · 83.5% functions · 88.9% lines |
| `pnpm test:e2e` | 126 Playwright specs, including a zero-console-errors assertion, a no-horizontal-scroll check at 375px, and a landing-page render with JavaScript disabled |
| `pnpm build` | clean |

The initial payload is ~70 KB gzipped. Everything heavy is fetched only when it is
actually reached:

| Chunk | Size (gzip) | Fetched when |
| --- | --- | --- |
| app shell | 70 KB | always |
| React | 10 KB | always |
| Monaco | 1.1 MB | a file opens in the Code view |
| Markdown pipeline | 237 KB | the Preview view opens |
| Charts | 107 KB | the Chart view opens |
| Mermaid | 16 KB + parser | a document contains a `mermaid` fence |
| Ajv | 34 KB | a JSON Schema is used |

Parsing, conversion, diffing and graph layout run in Web Workers once the input is large
enough for the round trip to pay for itself, so the UI keeps painting.

## Discoverability

The app is a single page, which is the right shape for a tool and the wrong shape for
something a search engine has to read. So the build also emits **42 static content pages** —
one per format, per conversion pair, per named capability and per guide — as real HTML
files with no JavaScript at all.

| What | Where |
| --- | --- |
| Page content, as data | `src/seo/pages/` |
| JSON-LD builders | `src/seo/schema.ts` |
| HTML renderer | `src/seo/render.ts` |
| Sitemaps, robots.txt, RSS, IndexNow | `src/seo/sitemap.ts` |
| `llms.txt` / `llms-full.txt` | `src/seo/llms.ts` |
| OpenSearch, `security.txt` | `src/seo/sitemap.ts` |
| Logo, icons, social card | `public/logo.svg` + `scripts/generate-brand.mjs` |
| Facts, claims and env-driven tokens | `src/seo/site.ts` |
| Build wiring | `seoPagesPlugin` in `vite.config.ts` |
| IndexNow submission | `scripts/submit-indexnow.mjs` (`pnpm seo:submit`) |

Each page carries `BreadcrumbList` and `SoftwareApplication` structured data, plus
`FAQPage` where it shows questions and `HowTo` where it shows steps — and a test asserts
markup is only emitted when the page genuinely shows that content, because marking up an
answer that is not visible is a violation penalised site-wide rather than per page.

Two decisions worth knowing:

**The numbers on the pages come from the code.** The file-size ceiling, the conversion
count and the view count are imported from the same constants the app uses, and a test
fails if they drift. A page that promises no size limit and then refuses a 60 MB file has
spent real trust to win a comparison table.

**The build is `appType: 'mpa'`.** There is no client-side router, so every path is either
a real file or a genuine 404. A catch-all rewrite returning the app shell with a 200 would
turn every typo into a thin page in the index.

**No page is reachable only from the sitemap.** A test walks every `related` list and
breadcrumb trail and fails on an orphan, because a page a crawler finds only in the
sitemap has nothing telling it how much the site itself thinks that page matters. The same
test rejects a link to a page that does not exist.

### Answer engines

Assistants that build answers rather than link to them are named and allowed in
`robots.txt`, and served two extra files:

| File | What it is |
| --- | --- |
| `/llms.txt` | A map of the site in markdown — the [llmstxt.org](https://llmstxt.org) convention |
| `/llms-full.txt` | Every page's direct answer and questions, in one fetch |

Both are generated from the page registry, so they cannot disagree with the site. `llms.txt`
also carries an explicit corrections block — the size ceiling is 50 MB and not "unlimited",
conversion is lossy for most pairs, there is no extension and no desktop app — because
those are the claims this kind of tool gets confidently wrong when summarised.

Each page marks its direct answer and its questions with the selectors its `speakable`
structured data names, and a test asserts those selectors actually match something. Schema
that points at markup the page does not contain is worse than emitting none.

**No two pages read alike.** The conversion pages are generated from the format
matrix, which makes twenty near-identical documents the default outcome — and it
happened: 99 pairings once exceeded 0.5 five-word-shingle similarity. Each pair
now carries its own context, caveats, question and worked example, and a test
fails above 0.45. The examples are verified against the real converter on every
run, so a page cannot describe behaviour the tool does not have.

### Brand assets

`public/logo.svg` is the source. The favicon is a deliberately simpler cut of the
same mark — at 16px the logo's three 2.6-unit rules fall under one device pixel
each and turn to grey mush — and everything raster is generated:

```bash
node scripts/generate-brand.mjs   # icons, maskable icon, 1200x630 social card
```

Rendering goes through the Chromium that Playwright already installs, so there is
no native image dependency, and Inter is inlined as a data URI so the committed
PNGs do not depend on whose machine built them.

### Indexing

Search-console ownership tokens come from the environment: `VITE_GOOGLE_VERIFICATION`,
`VITE_BING_VERIFICATION` and `VITE_YANDEX_VERIFICATION` each emit a meta tag on the app
shell and every generated page, and emit nothing at all when unset. `VITE_REPOSITORY_URL`
is emitted as schema.org `sameAs`.

To enable IndexNow, set `INDEXNOW_KEY` to a hex key from
[bing.com/indexnow](https://www.bing.com/indexnow); the build emits the ownership file and
skips it when unset. The key is *not* a `VITE_` variable and is not committed, because
anyone holding it can submit URLs for this domain. After deploying:

```bash
INDEXNOW_KEY=<key> pnpm seo:submit:dry   # print what would be sent
INDEXNOW_KEY=<key> pnpm seo:submit       # push to Bing, Yandex, Seznam, Naver
```

URLs are read from the built sitemaps rather than the page registry, so a submission can
only ever advertise pages the build actually emitted.

## Configuration

Copy `.env.example` to `.env`. All `VITE_*` values are inlined into the client bundle, so
none of them may be secret.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

MIT
