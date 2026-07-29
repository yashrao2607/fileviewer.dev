import {
  organizationSchema,
  serialiseJsonLd,
  softwareApplicationSchema,
  webSiteSchema,
} from './schema';
import {
  CONVERSION_PAIR_COUNT,
  DEFAULT_MAX_FILE_SIZE_MB,
  SITE_DESCRIPTION,
  SITE_NAME,
  VIEW_COUNT,
} from './site';

/**
 * Structured data for the application's own page.
 *
 * Injected into `index.html` at build time rather than rendered by React: a
 * crawler reading the document before any script runs should still find the
 * organisation, the site and the application described.
 */
export function homeJsonLd(): string {
  return serialiseJsonLd([
    organizationSchema(),
    webSiteSchema(),
    softwareApplicationSchema({
      name: SITE_NAME,
      path: '/',
      description: SITE_DESCRIPTION,
      category: 'File viewer and converter',
      features: [
        'Reads JSON, YAML, XML, CSV and Markdown',
        `${VIEW_COUNT} views: code, tree, table, preview, graph, diff, schema, query and chart`,
        `${CONVERSION_PAIR_COUNT} cross-format conversion pairs, each with a loss report`,
        'JSON Schema validation, draft-06 through 2020-12',
        'JSONPath querying with a visual builder',
        'Mermaid diagrams and LaTeX maths in the Markdown preview',
        'Structural diff that ignores reformatting',
        'Runs entirely in the browser — no upload, no account',
        `Files up to ${DEFAULT_MAX_FILE_SIZE_MB} MB by default, configurable to 500 MB`,
        'Installs as a progressive web app and works offline',
      ],
    }),
  ]);
}
