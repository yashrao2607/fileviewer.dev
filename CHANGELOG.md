# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added — Discoverability

- **42 static content pages** generated at build time — one per format, one per *every* one
  of the 20 conversion pairs the engine supports, one per named capability (validator,
  diff, graph, JSONPath, formatter, TypeScript generator, CSV charting), six long-form
  guides, plus a comparison, an about page and a privacy page. Real HTML with no
  JavaScript: readable before anything executes, and readable with JavaScript switched off
  entirely
- `/llms.txt` and `/llms-full.txt` — the [llmstxt.org](https://llmstxt.org) convention: a
  markdown map of the site, and every page's direct answer in a single fetch. Generated
  from the same page registry as the pages, so the two cannot disagree. `llms.txt` carries
  an explicit corrections block naming the claims this kind of tool gets wrong when
  summarised — the ceiling is 50 MB and not "unlimited", conversion is lossy for most
  pairs, there is no browser extension and no desktop app
- Sixteen answer-engine crawlers named and allowed in `robots.txt` rather than left to the
  wildcard, since several default to *not* crawling without an explicit allow — and being
  explicit means a future decision to exclude one is a deliberate edit
- `speakable` structured data pointing at each page's direct answer and questions, with a
  test asserting those selectors match real markup. Schema that names elements the page
  does not contain is worse than emitting none
- `scripts/submit-indexnow.mjs` (`pnpm seo:submit`, `pnpm seo:submit:dry`) — pushes every
  URL to Bing, Yandex, Seznam and Naver through the shared IndexNow endpoint. Reads the
  URLs from the *built sitemaps* rather than the page registry, so a submission can only
  advertise pages that actually shipped
- Search-console ownership tokens from the environment (`VITE_GOOGLE_VERIFICATION`,
  `VITE_BING_VERIFICATION`, `VITE_YANDEX_VERIFICATION`), emitted on the app shell and every
  generated page, and emitted not at all when unset. `VITE_REPOSITORY_URL` becomes
  schema.org `sameAs`
- An internal-linking test that fails on any page reachable only from the sitemap, on a
  link to a page that does not exist, and on a page that links to itself. It found four
  orphans on first run
- A real `404.html`, styled like the content pages, `noindex, follow`, linking to
  every tool. The build has no catch-all rewrite by design, so a typo genuinely
  404s and visitors do reach it
- OpenSearch description, linked from every page, so a browser can offer the site as a
  search provider — the thing this app competes with is a bookmark, and that removes the
  step where someone has to remember the domain
- `/.well-known/security.txt` (RFC 9116), emitted only when `SECURITY_CONTACT` is set
  rather than shipping a placeholder address that bounces
- A 1200x630 social card, generated from the logo, with `og:image:width`/`height`/`alt`
- `e2e/privacy.spec.ts` — the privacy claim as five tests: no request carries file
  content, no third-party origin is contacted at all, a file parses with the network cut,
  the shell survives an offline reload, and a fetched view stays usable offline. The
  third-party test is what caught the Google Fonts dependency
- Structured data on every page: `BreadcrumbList` and `SoftwareApplication` throughout,
  `FAQPage` where the page shows questions, `HowTo` where it shows steps. A test asserts
  markup is emitted *only* when the page genuinely shows that content
- Sitemap index with four sub-sitemaps (core, conversions, guides, blog), `robots.txt`, an
  RSS feed, and an IndexNow ownership file emitted when `INDEXNOW_KEY` is set
- Landing pages deep-link into the app carrying their intent — format, view and conversion
  target — and open a sample so the destination is not an empty workspace
- Every number on a page is imported from the constant the app enforces, with a test that
  fails when they drift

### Fixed

- **The converter emitted invalid XML.** A key that is not a legal XML Name —
  `2024 total` from a CSV header, `max size` from a table heading — was written
  straight into an element, producing `<2024 total>`, which no parser accepts.
  The conversion matrix had claimed for some time that such headers "are
  rewritten"; they were not. Names are now coerced (`<_2024_total>`) and every
  substitution is reported, because a field renamed silently fails validation
  somewhere the user is not
- **XML could not be converted to CSV or Markdown at all.** XML requires a root
  element, so `<rows><row/><row/></rows>` parses to `{rows: {row: [...]}}` — and
  the table reader only looked at the top level, found one key, and gave up. CSV
  errored outright and Markdown fell back to a fenced JSON block. Since that is
  the shape every real XML export takes, the documented "flat list of repeated
  elements converts cleanly" was false for all of them. The reader now looks
  through single-key wrappers, which also gives XML files a working Table view
- **YAML merge keys were not merged.** `<<: *defaults` survived as a literal
  `"<<"` key in the output instead of being resolved, so a converted document
  had a key no consumer expects — while the matrix claimed anchors were expanded
  and the conversion lossless. The parser now runs with `merge: true`
- **The offline claim was false.** The service worker precached entry chunks
  only, but the entry statically imports react, the runtime and a dozen shared
  chunks — none of them entries. A reload with no network served the document
  from cache and 404'd everything else, so the app rendered a blank page while
  `serviceWorker.ready` still resolved and everything looked installed. The
  manifest now walks the static import graph (11 cached URLs became 45)
- **Cache lookups missed every hashed asset offline.** Static hosts answer with
  `Vary: Origin`; the precache is filled by `cache.addAll`, whose requests carry
  no `Origin` header, but `index.html` loads its modules with `crossorigin`, so
  those requests do. A `Vary`-respecting `caches.match` therefore never matched.
  Only visible offline — online, the fetch after the miss quietly succeeded
- **Fonts came from Google's CDN.** Inter and JetBrains Mono were fetched from
  `fonts.googleapis.com`, handing every visitor's IP and User-Agent to a third
  party on each page load, on a site whose entire claim is that nothing leaves
  the device. Both families are now bundled (`@fontsource-variable/*`), and the
  CSP no longer allows either Google origin
- `og:image` pointed at a 512px square app icon in a `summary_large_image` slot,
  which centre-crops to a letterbox slice of the logo with no words in it — and
  `index.html` referenced an `/og-image.png` that did not exist
- JSON Schema validation was silently limited to draft-07. Ajv ships one build per draft
  family and its default export is draft-07 only, so a `2020-12` schema was validated
  against the wrong metaschema rather than rejected. `src/lib/schema/ajvLoader.ts` now
  selects the build from the declared `$schema` and raises `UnsupportedDialectError` for a
  dialect it cannot honour — affecting both the schema view and the inline validator
- The Nord (3.5:1) and Solarized Light (3.7:1) themes failed WCAG AA on body text. Both
  were darkened, and a test now asserts every built-in theme passes rather than
  spot-checking a sample
- Unified diff dropped every line after the final hunk
- Vitest was silently dropping test files under coverage instrumentation — 3 of 33 on one
  run, 19 of 33 on another — and still reporting a pass. Pinned to 4 workers with a global
  20 s timeout

### Changed

- **The twenty conversion pages were near-duplicates of each other.** Measured
  with five-word shingles, 99 of the 861 pairings scored above 0.5 similarity and
  the worst pair hit 0.695: the steps, three of four FAQ answers and the privacy
  paragraph were word-identical across all twenty, and half the pairs had no
  pair-specific text at all. That is the shape Google's scaled-content-abuse
  policy describes, and the exposure was 20 of 42 pages rather than one. Each
  pair now has its own reason-to-exist, its own technical caveats, its own
  question, format-specific loading advice, and a worked example. **No pair now
  exceeds 0.39, none exceeds 0.45 in the test that enforces it, and median page
  depth rose from 565 to 662 words**
- The worked examples are held as data and **checked against the real
  `convert()` on every test run** — the input, and the output the converter
  actually produces. Writing them is what surfaced the three conversion bugs
  above: an example cannot be written honestly for behaviour that is broken
- Sitemap `lastmod` is now taken from git per source file rather than being the
  build date on all 42 pages. An identical timestamp that moves on every deploy
  is the pattern a crawler learns to ignore. Falls back to the build date when
  the history is too shallow to answer
- **Renamed to File Viewer.** The brand name is now `File Viewer` everywhere it
  is read; `fileviewer.dev` remains the domain and is used wherever the copy means
  the address rather than the product. Technical identifiers — the embed's
  postMessage protocol, `data-fileview`, theme ids — were deliberately left
  alone: renaming them breaks the embed API for consumers and gains no brand
- New logo, drawn as a document with a nested-structure glyph. Icons, the
  maskable icon and the social card are generated from it by
  `scripts/generate-brand.mjs`
- The Playwright web server now builds with `VITE_ENV=production`. The app gates
  real production behaviour on it — the service worker only registers when
  `IS_PRODUCTION` — so the suite had been testing a build with the offline layer
  switched off, and every assertion about it passed for the wrong reason
- The build is now `appType: 'mpa'`. There is no client-side router, so every path is
  either a real file or a genuine 404 — the previous catch-all rewrite would have returned
  the app shell with a 200 for any typo, which is indexed as a thin page

### Added — Phase 5: Polish & Production

**Performance**

- Message-routed Web Worker pool with priority queuing, cancellation through `AbortSignal`,
  per-kind timeouts and idle termination — responses are dispatched by task id, because
  reassigning `onmessage` per task silently drops results the moment two tasks overlap
- Dedicated `parse`, `convert`, `diff` and `graph-layout` workers, used once the input is
  large enough for the round trip to pay for itself, falling back to the main thread
  whenever a worker is unavailable or fails
- Performance budgets with measurement and violation reporting
- Adjacent views prefetched during idle time; the initial payload is now ~70 KB gzipped

**Offline and installability**

- Hand-written service worker generated at build time with the real hashed asset manifest:
  a precached shell, stale-while-revalidate fonts, and an SPA navigation fallback
- Update prompt that waits for the new worker to take control before reloading
- Offline banner, and an install prompt captured from `beforeinstallprompt`

**Theming**

- Theming engine writing ~30 CSS custom properties, so one theme reaches the chrome,
  syntax, graph, diff, charts and Mermaid diagrams alike
- Seven built-in themes, a live theme editor, WCAG contrast warnings, file import/export
  and shareable links
- Monaco receives custom themes through a registered callback rather than an import, so
  the theming layer never pulls the editor into the app shell

**Mobile**

- Bottom navigation with file, view and settings sheets; the status bar gives way to it
- Touch gestures: swipe to change view, pinch to zoom the graph, long press for a menu
- Adaptive overscan, canvas resolution and Monaco features by breakpoint

**Analytics, embedding and tiers**

- Local-only usage counting in IndexedDB, off by default, with a dashboard and a real
  clear button — formats and interactions only, never filenames or contents
- Embeddable widget: one script tag, a sandboxed cross-origin iframe, `postMessage` for
  content and theme, optional auto-resize
- Free/Pro/Team tiers with locally parsed licence keys; every viewing, validating and
  exporting capability stays in the free tier

### Added — Visualisation

- **Mermaid diagrams** in the Markdown preview, rendered client-side with
  `securityLevel: 'strict'`, themed from the app's own CSS variables, downloadable as SVG,
  and reporting a syntax error inline without breaking the rest of the document
- **Chart view** for any list of records: bar, line, area, scatter and pie, with the axis
  and series chosen automatically, even sampling above 500 rows so the shape survives, and
  per-column statistics

### Added — Phase 4: Advanced & Cross-Format Features

- **Graph view** — canvas node-link diagram with Barnes-Hut force layout plus tree, radial
  and circular alternatives; true cycle detection, bounded walks, subgraph focus, a node
  inspector and PNG export
- **Cross-format conversion** — every format pair through a JSON intermediate
  representation, with a loss report that downgrades "lossless" to "lossy" when the actual
  data hit a limitation
- **Diff view** — Monaco split view, a virtualised unified view with word-level
  highlighting, and a structural view that ignores reformatting entirely; unified patch
  export
- **Schema view** — JSON Schema validation with errors as editor markers, auto-generation,
  and a local schema library with LRU eviction
- **Query view** — visual JSONPath builder with filters, sorting and projections, a live
  expression explorer, saved queries, CSV/JSON export and shareable links

### Added — Phase 3: Structured Views

- Virtualised tree view with lazy flattening, keyboard navigation and path copying in four
  notations
- Data table with inferred column types, sorting, filtering, resizing and selection
- Markdown preview with GFM, maths, syntax highlighting, a table of contents and a strict
  sanitiser
- View switcher, split view, and cross-view search

### Fixed

- **JSON Schema drafts** — Ajv's default build is draft-07 only, so the app's own
  auto-generated 2020-12 schemas failed to compile with "no schema with key or ref". The
  Ajv build is now selected from the schema's `$schema`, and draft-06 gets its
  meta-schema. This affected both the schema view and the inline validator.
- **Nord and Solarized Light** shipped accent colours carrying their own button text at
  3.5:1 and 3.7:1, below the WCAG minimum. Both were darkened, and a test now asserts every
  built-in theme passes its own contrast check.
- The unified diff dropped the lines after the final hunk with no indication that anything
  had been skipped.
- The split-view toggle appeared on phones, where split view cannot work.
- The command-palette trigger wrapped onto two lines on a narrow screen, and the editor
  toolbar overflowed off-screen instead of scrolling.
- The Markdown table of contents opened by default on phones, taking half the width away
  from the document it describes.
- Font CSS was render-blocking, so first paint waited on a third-party server; it is now
  preloaded and promoted to a stylesheet once it arrives.

### Added — Phase 2: Code Editor & Syntax Validation

**Monaco integration**

- Option builder driven by user settings and a file-size quality profile, so a preference
  can never make a large file expensive
- Three quality tiers (full / reduced / minimal) chosen by byte size *and* line count;
  the minimal tier drops to plaintext and turns validation off
- One model per tab, keyed by a URI encoding the tab and format, disposed when the tab
  closes — undo history, folding and scroll position survive tab switches
- Indentation pushed through model options, which `editor.updateOptions` silently ignores

**Syntax highlighting**

- Format-specific token rules for JSON, YAML (anchors and aliases in italic purple), XML,
  Markdown and CSV, in both themes
- A CSV language registered from scratch — Monaco ships none — with a header row
  tokenized apart from the data and unterminated quotes flagged
- Per-format language configuration: YAML and Markdown fold by indentation, XML indents on
  an unclosed tag, Markdown does not auto-close emphasis markers
- Six-level bracket pair colourisation

**Inline validation**

- Diagnostics rendered as Monaco markers (squiggle, hover, overview ruler, `F8`) plus a
  clickable gutter glyph
- Scope-aware duplicate JSON key detection — sibling objects may legally reuse a key
- YAML mixed-indentation, tab-indentation and dangling-alias checks
- XML tag balance and single-root checks that skip comments, CDATA and processing
  instructions
- CSV column-count checks that respect quoted fields spanning newlines
- Optional JSON Schema validation via Ajv, loaded on demand
- A Problems panel with severity filters, keyboard navigation and click-to-jump

**Editor controls**

- Toolbar with undo/redo state, format, validate, read-only toggle, revert, copy and an
  overflow menu for repair, minify, copy-formatted, download and code generation
- Read-only banner explaining the mode with a one-click way out
- Format, minify and repair applied through the editor's undo stack
- Auto-repair that reports what it changed

**Format utilities**

- One structural inference pass feeding JSON Schema, TypeScript, Go, Rust and Python
  generators; nested objects are hoisted into named declarations
- JSONPath evaluation with safe filter expressions
- Markdown outline, statistics and table extraction to CSV/JSON
- Documented lossless/lossy conversion matrix for every format pair

### Fixed

- Papa Parse's advisory "could not auto-detect delimiter" notice was treated as a hard
  error, which silently suppressed every semantic CSV check on files whose dialect could
  not be sniffed
- `automaticLayout: false` left the editor at zero height inside a flex column, rendering
  only the first line
- Diagnostics were applied in an effect that ran before Monaco mounted, so the first file
  opened never received markers
- Auto-repair was bound to `Ctrl+Shift+R`, the browser's hard-reload shortcut; shortcut
  matching now uses the physical key code, so Alt-based bindings work on macOS and on
  non-QWERTY layouts

## [0.1.0] — Phase 1: Foundation & Core Shell

### Added

**Project foundation**

- Vite 8 + React 19 + TypeScript (strict) scaffold with path aliases and project references
- Tailwind CSS v4 with a CSS-first token architecture
- Biome for linting and formatting, replacing an ESLint + Prettier pair
- Vitest (jsdom) and Playwright test harnesses with CI-enforced coverage thresholds

**Design system**

- Dark and light themes built on runtime CSS variables, mapped to Tailwind utilities
- Flash-free theme bootstrap that resolves the stored theme before first paint
- Monaco editor themes mirroring the app palette
- Reduced-motion support via the OS preference plus an in-app override
- Focus-visible treatment, skip link, forced-colours and print styles

**Application shell**

- Top bar with command-palette trigger, theme menu and settings
- Resizable, collapsible sidebar implementing the ARIA separator pattern
- Tab bar with roving-tabindex keyboard navigation, middle-click close and dirty markers
- Status bar reporting format, size, encoding, line count, cursor, selection and validation
- Animated empty state with samples, format badges and the privacy statement
- Error boundaries isolating the top bar, sidebar, tabs, editor, palette and dialogs

**File loading**

- Window-wide drag & drop with correct enter/leave counting and stuck-state recovery
- File picker, paste dialog, and `?url=` / `#/file/` deep links
- Encoding detection (BOM → strict UTF-8 → Latin-1) with a binary-content guard
- Chunked streaming reader for files at or above 100 MB
- Format detection combining extension and content analysis, reporting conflicts
- Parsers for JSON, YAML, XML, CSV and Markdown with line/column diagnostics
- JSON auto-repair for preview, explicitly labelled as repaired
- Configurable size limit with an actionable over-limit message

**Editor**

- Monaco integration with bundled (not CDN) workers and per-tab models
- Format, validate, copy, download, revert and read-only toggle
- View switcher showing the full roadmap with later-phase views disabled

**Command palette**

- `⌘K` palette over open files and ~30 actions
- Fuzzy search with exact/prefix promotion and match highlighting
- Full ARIA combobox/listbox semantics and keyboard navigation

**Keyboard**

- Central shortcut registry with platform-aware `mod` resolution
- Scoped bindings that do not steal keystrokes from the editor
- Self-documenting shortcuts dialog generated from the registry

**Production infrastructure**

- GitHub Actions: lint, type-check, test, build with bundle report, E2E, dependency audit
- Deploy workflow and Dependabot grouping
- Issue and pull-request templates
- CSP with no third-party script origins, delivered as both a `<meta>` baseline and a
  real header via `vercel.json`; extension, binary and URL allow-list guards
- Security headers: HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy,
  Permissions-Policy, COOP/CORP, plus immutable caching for hashed assets
- Build-time removal of Monaco's unused TypeScript/CSS/HTML language services, which
  would otherwise emit ~8.7 MB of worker assets that can never be fetched
- Lazily loaded error monitoring with recursive scrubbing of file content
- i18n framework initialised with an English locale, namespaced by feature area

[Unreleased]: https://github.com/fileview/fileviewer.dev/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/fileview/fileviewer.dev/releases/tag/v0.1.0
