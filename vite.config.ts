import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import { defineConfig, loadEnv, type Plugin, type PluginOption } from 'vite';
import { renderAdsenseMeta, renderAdsTxt } from './src/seo/ads';
import { hydrateBuildEnv } from './src/seo/buildEnv';
import { homeJsonLd, homeShellContent } from './src/seo/home';
import { renderLlmsFullTxt, renderLlmsTxt } from './src/seo/llms';
import { SEO_PAGES } from './src/seo/pages';
import { render404, renderPage } from './src/seo/render';
import { buildDate, SITE_ORIGIN, verificationTokens } from './src/seo/site';
import {
  indexNowKey,
  renderFeed,
  renderOpenSearch,
  renderRobots,
  renderSecurityTxt,
  renderSitemap,
  renderSitemapIndex,
  SITEMAP_GROUPS,
  sitemapFileName,
} from './src/seo/sitemap';

const analyze = process.env.ANALYZE === 'true';

/**
 * Make `.env` visible to everything that runs during the build.
 *
 * Done once, at module scope, before any plugin reads a variable — the SEO
 * renderer, the verification tags and the advertising layer all read
 * `process.env` because they are ordinary modules that must not import Vite.
 * Without this a local build silently drops tags that a Vercel build emits,
 * which makes `dist/` useless for checking what will actually ship.
 */
hydrateBuildEnv(loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), 'VITE_'));

/**
 * The sync origin, for the application shell's content policy.
 *
 * Read through `loadEnv` rather than `process.env`: Vite exposes `.env` to the
 * client as `import.meta.env`, and never copies it into the config's own
 * environment. Reaching for `process.env` here silently yields undefined, which
 * is how the placeholder ended up being stripped from a build that had the
 * variable set.
 */
function syncOrigin(): string {
  const env = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), 'VITE_');
  const url = (process.env.VITE_SUPABASE_URL ?? env.VITE_SUPABASE_URL ?? '').trim();
  return url ? url.replace(/\/+$/, '') : '';
}

/**
 * Monaco's package entry registers language services for TypeScript, CSS and
 * HTML. fileviewer.dev only ever opens JSON, YAML, XML, CSV and Markdown models,
 * so those services are unreachable at runtime — but their `new Worker(new
 * URL(...))` references still make the bundler emit the worker files, roughly
 * 8.7 MB of assets that can never be fetched.
 *
 * Resolving the three service entry points to an empty module removes them from
 * the graph. Nothing in the editor core imports them; only the barrel does, and
 * it merely re-exports them as `monaco.typescript` / `.css` / `.html`, which
 * this app does not touch. Revisit if a future phase adds one of those formats.
 */
const UNUSED_LANGUAGE_SERVICES =
  /monaco-editor[\\/]esm[\\/]vs[\\/]languages[\\/]features[\\/](?:typescript|css|html)[\\/]register\.js$/;

function stripUnusedMonacoLanguageServices(): Plugin {
  const VIRTUAL_ID = '\0fileview:monaco-unused-language-service';

  return {
    name: 'fileview:strip-unused-monaco-language-services',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!importer?.includes('monaco-editor')) return null;

      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (resolved && UNUSED_LANGUAGE_SERVICES.test(resolved.id)) return VIRTUAL_ID;
      return null;
    },
    load(id) {
      return id === VIRTUAL_ID ? 'export default {};' : null;
    },
  };
}

/**
 * Emit the service worker with a precache manifest of the real, hashed assets.
 *
 * A hand-written worker needs the build output's filenames, and only the
 * bundler knows them. Generating it here keeps the caching policy in one
 * readable file (`src/sw/serviceWorker.template.js`) while still precaching
 * exactly what shipped — no Workbox, no runtime dependency, and no third-party
 * origin in the CSP.
 *
 * Only the shell is precached: entry chunks, CSS and the static files the app
 * needs to boot. Per-view chunks are cached on first use by the runtime
 * handler, so installing the worker never downloads Monaco for a user who only
 * ever opens the tree.
 */
function serviceWorkerPlugin(): Plugin {
  // Fonts are many and large; precaching all forty KaTeX faces would make
  // installing the worker cost more than the app, so they are cached on first
  // use instead.
  const SHELL_EXTENSIONS = /\.css$/;
  const STATIC_SHELL = [
    '/',
    '/index.html',
    '/favicon.svg',
    '/manifest.webmanifest',
    '/icons/icon-192.png',
    // A blocking classic script in `index.html`; without it the shell boots
    // with no theme class and flashes the wrong palette.
    '/theme-bootstrap.js',
  ];

  return {
    name: 'fileview:service-worker',
    apply: 'build',

    async generateBundle(_options, bundle) {
      const templateUrl = new URL('./src/sw/serviceWorker.template.js', import.meta.url);
      const template = await readFile(fileURLToPath(templateUrl), 'utf8');

      const shell = new Set(STATIC_SHELL);

      /**
       * Walk an entry chunk's *static* imports, transitively.
       *
       * Precaching only `isEntry` chunks is not enough and fails silently: the
       * entry is one module that immediately `import`s react, the runtime and a
       * dozen shared chunks, none of which are entries. Offline, the document
       * and the entry come from the cache, the rest 404, and the app renders a
       * blank page — while `serviceWorker.ready` still resolves, so everything
       * looks installed. `e2e/privacy.spec.ts` reloads with the network off to
       * keep this honest.
       *
       * `dynamicImports` are deliberately not followed: those are the per-view
       * chunks (Monaco, the chart view), which the runtime handler caches on
       * first use. Pulling them in here would make installing the worker
       * download the whole app.
       */
      const addWithStaticImports = (fileName: string, seen = new Set<string>()) => {
        if (seen.has(fileName)) return;
        seen.add(fileName);

        const output = bundle[fileName];
        if (output?.type !== 'chunk') return;

        shell.add(`/${fileName}`);
        for (const imported of output.imports) addWithStaticImports(imported, seen);
      };

      for (const [fileName, output] of Object.entries(bundle)) {
        if (output.type === 'chunk' && output.isEntry) addWithStaticImports(fileName);
        else if (SHELL_EXTENSIONS.test(fileName)) shell.add(`/${fileName}`);
      }

      const manifest = [...shell].sort();
      // Version by content: a build that changed nothing must not invalidate a
      // user's cache, and one that changed anything must.
      const version = createHash('sha256').update(manifest.join('|')).digest('hex').slice(0, 12);

      const source = template
        .replace('__PRECACHE_MANIFEST__', JSON.stringify(manifest, null, 2))
        .replace('__CACHE_VERSION__', version);

      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

/**
 * Emit the static content pages, the sitemaps and robots.txt.
 *
 * The application is a single-page app, which is the right shape for a tool and
 * the wrong shape for a page that needs to be read by a crawler before any
 * JavaScript runs. These pages are real HTML files with their content, their
 * structured data and their styles already in them — no script, no round trip,
 * nothing to execute. Each links into the app, which loads only if someone
 * follows the link.
 *
 * Generated here rather than hand-written so the claims on them stay tied to
 * the constants the app actually uses: the file-size ceiling, the conversion
 * matrix and the view list are all imported, not retyped.
 */
function seoPagesPlugin(): Plugin {
  return {
    name: 'fileview:seo-pages',
    apply: 'build',

    /**
     * The application's own page is not generated here — it is `index.html`,
     * built by Vite — so its structured data is injected instead.
     */
    transformIndexHtml: {
      order: 'post' as const,
      handler(html: string, ctx: { path: string }) {
        if (!ctx.path.endsWith('/index.html')) return html;

        // Search consoles look for their token on the property root, which is
        // this file — the generated pages carry it too, but a console that
        // only fetches `/` has to find it here.
        const verification = verificationTokens()
          .map((token) => `<meta name="${token.name}" content="${token.content}" />`)
          .join('\n    ');

        return (
          html
            // Ownership only. The loader and the slots stay on the content
            // pages; a meta tag runs nothing and leaves the app's policy
            // and its privacy guarantee exactly as they were.
            .replace(
              '</head>',
              `  ${renderAdsenseMeta()}
  </head>`,
            )
            // `index.html` cannot import anything, so its absolute URLs are
            // written as a placeholder and resolved here — otherwise the shell's
            // canonical names a host the build may not be served from, which is
            // exactly the mistake the generated pages already avoid.
            .replaceAll('__SITE_ORIGIN__', SITE_ORIGIN)
            // The sync origin is added to the policy only when sync is
            // configured. A build without it keeps the narrower policy, so the
            // default deployment declares no permission it does not use.
            .replaceAll('__SYNC_ORIGIN__ ', syncOrigin() ? `${syncOrigin()} ` : '')
            .replace(
              '</head>',
              `  ${verification}
  ${homeJsonLd()}
  </head>`,
            )
            // The shell's only child was an empty mount point, so anything that
            // does not run scripts saw a page with no heading and no links. React
            // replaces this on mount; until then it is what both a crawler and a
            // visitor on a slow connection get.
            .replace('<div id="root"></div>', `<div id="root">${homeShellContent()}\n    </div>`)
        );
      },
    },

    generateBundle() {
      for (const page of SEO_PAGES) {
        // `/json-viewer` becomes `json-viewer/index.html`, which every static
        // host serves at the extensionless path without a rewrite rule.
        const fileName = `${page.path.replace(/^\//, '')}/index.html`;
        this.emitFile({ type: 'asset', fileName, source: renderPage(page) });
      }

      for (const group of SITEMAP_GROUPS) {
        this.emitFile({
          type: 'asset',
          fileName: sitemapFileName(group),
          source: renderSitemap(group),
        });
      }

      this.emitFile({ type: 'asset', fileName: 'sitemap-index.xml', source: renderSitemapIndex() });

      // Kept as `sitemap.xml` too: it is the path people and tools try first.
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: renderSitemapIndex() });

      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: renderRobots() });
      this.emitFile({ type: 'asset', fileName: 'feed.xml', source: renderFeed() });

      // Machine-readable summaries, for assistants that would otherwise have to
      // strip navigation out of forty HTML pages to answer one question.
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: renderLlmsTxt() });
      this.emitFile({ type: 'asset', fileName: 'llms-full.txt', source: renderLlmsFullTxt() });

      // Static hosts serve `404.html` for an unmatched path; Vercel does so
      // automatically, which is why this needs no route configuration.
      this.emitFile({ type: 'asset', fileName: '404.html', source: render404() });

      // Who may sell this domain's inventory. Emitted only when a publisher
      // ID is configured, because an ads.txt naming nobody asserts that nobody
      // is authorised — worse than shipping no file at all.
      const adsTxt = renderAdsTxt();
      if (adsTxt) this.emitFile({ type: 'asset', fileName: 'ads.txt', source: adsTxt });

      // Lets a browser register the app as a search provider.
      this.emitFile({ type: 'asset', fileName: 'opensearch.xml', source: renderOpenSearch() });

      // RFC 9116 requires an expiry. One year from the build, so a rebuild
      // renews it and a site left untouched for longer stops asserting a
      // contact it can no longer promise to read.
      const expires = new Date(`${buildDate()}T00:00:00Z`);
      expires.setUTCFullYear(expires.getUTCFullYear() + 1);
      const securityTxt = renderSecurityTxt(`${expires.toISOString().slice(0, 19)}Z`);
      if (securityTxt) {
        this.emitFile({
          type: 'asset',
          fileName: '.well-known/security.txt',
          source: securityTxt,
        });
      }

      // Proof of ownership for IndexNow, when a key has been configured.
      const key = indexNowKey();
      if (key) this.emitFile({ type: 'asset', fileName: `${key}.txt`, source: key });
    },
  };
}

/**
 * Resolve extensionless paths the way the host does.
 *
 * Vercel's `cleanUrls` serves `/json-viewer` from `json-viewer/index.html`.
 * `vite preview` does not, so without this the local preview 404s on every
 * generated page and the end-to-end suite rehearses a site that does not match
 * production.
 *
 * Kept out of `seoPagesPlugin` on purpose: that plugin is `apply: 'build'`, and
 * a build-only plugin is filtered out before the preview server is configured.
 */
function cleanUrlsPlugin(): Plugin {
  return {
    name: 'fileview:clean-urls',

    configurePreviewServer(server) {
      const paths = new Set(SEO_PAGES.map((page) => page.path));

      server.middlewares.use((req, _res, next) => {
        const url = req.url ?? '/';
        const pathname = url.split('?')[0] ?? '/';

        if (paths.has(pathname)) {
          req.url = `${pathname}/${url.slice(pathname.length)}`;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  /**
   * A multi-page build, not a single-page one.
   *
   * The app has no client-side router: `/` is the tool, and every other path is
   * a real HTML file generated by `seoPagesPlugin`. Under the default SPA mode
   * the dev and preview servers answer every path with `index.html`, which
   * hides those files locally and makes the preview a poor rehearsal for
   * production. In MPA mode the filesystem decides, which is what a static host
   * does, and an unknown path 404s instead of returning the app shell with a
   * 200 — a soft 404 is worse for search than a real one.
   */
  appType: 'mpa',

  plugins: [
    stripUnusedMonacoLanguageServices(),
    react(),
    tailwindcss(),
    seoPagesPlugin(),
    cleanUrlsPlugin(),
    serviceWorkerPlugin(),
    analyze &&
      (visualizer({
        filename: 'dist/stats.html',
        template: 'treemap',
        gzipSize: true,
        brotliSize: true,
      }) as PluginOption),
  ].filter(Boolean) as PluginOption[],

  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },

  server: {
    port: 5173,
    strictPort: false,
    open: false,
  },

  preview: {
    port: 4173,
  },

  build: {
    target: 'es2022',
    sourcemap: true,
    // Monaco ships a large chunk; the app shell must stay far below this.
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      // Three entries: the app, the embedded viewer it frames, and the tiny
      // loader a docs site drops in with a script tag.
      input: {
        index: fileURLToPath(new URL('./index.html', import.meta.url)),
        embed: fileURLToPath(new URL('./embed.html', import.meta.url)),
        'embed-loader': fileURLToPath(new URL('./src/embed/embed.ts', import.meta.url)),
      },
      output: {
        // The loader is referenced by a literal <script src>, so its name must
        // not carry a content hash.
        entryFileNames: (chunk) =>
          chunk.name === 'embed-loader' ? 'embed.js' : 'assets/[name]-[hash].js',
        manualChunks(id) {
          /**
           * Monaco is statically reachable from the entry, so every visit
           * downloads 1 MB of editor before anything paints — including the
           * homepage, where no file is open and no editor is ever constructed.
           * Measured on throttled 4G with a 4× CPU penalty: 12.7 s to first
           * contentful paint on `/`, against 0.7–0.9 s for the static pages.
           *
           * No module in `src/` creates that edge — every importer of
           * `monacoSetup` is behind a `lazy()`. It is the chunker hoisting shared
           * code into the entry, so the fix belongs in the chunking strategy, not
           * in an import statement. Grouping `components/editor/` here was tried
           * and did not break the edge; it is left out rather than left in,
           * because an unproven change to chunk layout also moves what the
           * service worker precaches.
           */
          if (id.includes('node_modules')) {
            if (id.includes('monaco-editor')) return 'monaco';
            if (id.includes('react-dom') || id.includes('/react/') || id.includes('scheduler')) {
              return 'react-vendor';
            }
            if (id.includes('@sentry')) return 'monitoring';
          }
          return undefined;
        },
      },
    },
  },

  worker: {
    format: 'es',
  },

  // Monaco's ESM entry points are large but statically analysable; pre-bundling
  // them keeps dev-server cold start predictable.
  optimizeDeps: {
    include: ['monaco-editor'],
  },
});
