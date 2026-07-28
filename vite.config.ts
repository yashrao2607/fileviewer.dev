import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import { defineConfig, type Plugin, type PluginOption } from 'vite';

const analyze = process.env.ANALYZE === 'true';

/**
 * Monaco's package entry registers language services for TypeScript, CSS and
 * HTML. fileview.dev only ever opens JSON, YAML, XML, CSV and Markdown models,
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
  // Entry chunks and CSS only. Fonts are many and large; precaching all forty
  // KaTeX faces would make installing the worker cost more than the app, so
  // they are cached on first use instead.
  const SHELL_EXTENSIONS = /\.css$/;
  const STATIC_SHELL = [
    '/',
    '/index.html',
    '/favicon.svg',
    '/manifest.webmanifest',
    '/icons/icon-192.png',
  ];

  return {
    name: 'fileview:service-worker',
    apply: 'build',

    async generateBundle(_options, bundle) {
      const templateUrl = new URL('./src/sw/serviceWorker.template.js', import.meta.url);
      const template = await readFile(fileURLToPath(templateUrl), 'utf8');

      const shell = new Set(STATIC_SHELL);
      for (const [fileName, output] of Object.entries(bundle)) {
        const isEntryChunk = output.type === 'chunk' && output.isEntry;
        if (isEntryChunk || SHELL_EXTENSIONS.test(fileName)) shell.add(`/${fileName}`);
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

export default defineConfig({
  plugins: [
    stripUnusedMonacoLanguageServices(),
    react(),
    tailwindcss(),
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
