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
  SITE_DOMAIN,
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

/**
 * What `/` says before any script runs.
 *
 * The shell was `<div id="root"></div>` and nothing else, so every agent that
 * does not execute JavaScript — most AI crawlers, link previewers, SEO auditors,
 * and an AdSense reviewer's first impression — saw a document with no heading,
 * no text and no links out. An audit measured it as zero words, which was
 * accurate. The 43 generated pages were carrying the entire site's discoverable
 * content while its strongest URL carried none.
 *
 * React replaces these children on mount, so a visitor with JavaScript sees the
 * workspace and never reads this. That is not cloaking: it is the same content
 * served to everyone, and the enhanced version is what the tool actually is.
 * Nothing here is hidden with CSS and nothing contradicts the rendered app —
 * the two claims that would make it cloaking.
 *
 * It also earns its place for people: this is what fills the window while the
 * bundle downloads, so a slow connection now sees the product described rather
 * than a dark rectangle.
 *
 * Inline styles rather than classes, because the stylesheet is a separate
 * request and this must be legible the moment the HTML lands — including if the
 * stylesheet never arrives.
 */
export function homeShellContent(): string {
  const link = (href: string, text: string) =>
    `<a href="${href}" style="color:#7aa2f7;text-decoration:none">${text}</a>`;

  const viewers = [
    ['/json-viewer', 'JSON viewer'],
    ['/yaml-viewer', 'YAML viewer'],
    ['/xml-viewer', 'XML viewer'],
    ['/csv-viewer', 'CSV viewer'],
    ['/markdown-editor', 'Markdown editor'],
  ] as const;

  const converters = [
    ['/json-to-yaml', 'JSON to YAML'],
    ['/yaml-to-json', 'YAML to JSON'],
    ['/json-to-csv', 'JSON to CSV'],
    ['/csv-to-json', 'CSV to JSON'],
    ['/json-to-xml', 'JSON to XML'],
    ['/xml-to-json', 'XML to JSON'],
  ] as const;

  const guides = [
    ['/blog/json-tutorial', 'A practical JSON tutorial'],
    ['/blog/json-vs-yaml', 'JSON vs YAML: which to use'],
    ['/blog/how-to-validate-json', 'How to validate JSON against a schema'],
    ['/blog/csv-to-json-guide', 'Converting CSV to JSON without losing types'],
    ['/best-json-viewer', 'How to choose a JSON viewer'],
  ] as const;

  const list = (items: readonly (readonly [string, string])[]) =>
    `<ul style="margin:0 0 1.25rem;padding-left:1.1rem">${items
      .map(([href, text]) => `<li style="margin:0.3rem 0">${link(href, text)}</li>`)
      .join('')}</ul>`;

  return `
      <div style="max-width:46rem;margin:0 auto;padding:3rem 1.25rem;font-family:system-ui,sans-serif;line-height:1.65;color:#c8c8d0;height:100%;overflow-y:auto">
        <h1 style="font-size:1.75rem;line-height:1.25;color:#f0f0f5;margin:0 0 1rem">
          ${SITE_NAME}: view, convert and validate JSON, YAML, XML, CSV and Markdown
        </h1>

        <p style="font-size:1.05rem;margin:0 0 1.5rem">
          ${SITE_DOMAIN} opens a data file and shows you what is actually in it. Drop in a
          ${DEFAULT_MAX_FILE_SIZE_MB} MB JSON export, a YAML config, an XML feed, a CSV extract
          or a Markdown document, and read it as formatted code, as a collapsible tree, as a
          sortable table, as a rendered preview, or as a graph of how its parts reference one
          another. Every one of the ${VIEW_COUNT} views runs on your own machine.
        </p>

        <h2 style="font-size:1.25rem;color:#f0f0f5;margin:2rem 0 0.75rem">Your files never leave your device</h2>
        <p style="margin:0 0 1.25rem">
          There is no upload step and no account, because there is no server to upload to.
          The parser, the validator and the converters are all compiled into the page you are
          reading, so a file you open is read by your browser and by nothing else. You can
          disconnect from the network and keep working — the app installs and runs offline.
          This is the reason to use it for a production database dump, an API response with
          live credentials in it, or a customer export you are not permitted to paste into a
          website. ${link('/privacy', 'The privacy page')} explains exactly what is stored and
          what is sent, and the claim is enforced by tests rather than asserted in marketing.
        </p>

        <h2 style="font-size:1.25rem;color:#f0f0f5;margin:2rem 0 0.75rem">Open a format</h2>
        <p style="margin:0 0 0.75rem">
          The format is detected from the content rather than the file extension, so a
          <code>.txt</code> holding JSON is still parsed as JSON, and a file with the wrong
          extension is not silently treated as plain text.
        </p>
        ${list(viewers)}

        <h2 style="font-size:1.25rem;color:#f0f0f5;margin:2rem 0 0.75rem">Convert between formats</h2>
        <p style="margin:0 0 0.75rem">
          ${CONVERSION_PAIR_COUNT} conversion pairs are supported, and each one reports what it
          had to change. That matters more than it sounds: CSV has no nesting, XML has no
          arrays, and YAML carries comments that JSON cannot represent. Rather than dropping
          those quietly, the converter tells you which structures were flattened, renamed or
          lost, so you find out before the output reaches something that depends on it.
        </p>
        ${list(converters)}

        <h2 style="font-size:1.25rem;color:#f0f0f5;margin:2rem 0 0.75rem">Validate and query</h2>
        <p style="margin:0 0 1.25rem">
          JSON can be checked against a JSON Schema from draft-06 through 2020-12, with errors
          reported against the line that caused them instead of a byte offset. JSONPath queries
          run over the parsed document with a visual builder for the syntax nobody remembers,
          and a structural diff compares two files by meaning, so reindenting or reordering keys
          does not show up as a change. ${link('/json-validate', 'Validate JSON')},
          ${link('/jsonpath', 'run a JSONPath query')} or
          ${link('/json-compare', 'compare two documents')}.
        </p>

        <h2 style="font-size:1.25rem;color:#f0f0f5;margin:2rem 0 0.75rem">It remembers where you were</h2>
        <p style="margin:0 0 1.25rem">
          Close the tab and come back next week and the documents you had open are still there,
          along with your theme, your saved schemas and your saved queries. They are kept in
          your browser's own storage rather than on an account somewhere, which is why this
          works without a login and why nobody else can read them. Large files are parsed on a
          background thread so the interface keeps responding while a
          ${DEFAULT_MAX_FILE_SIZE_MB} MB document is being read, and the whole app installs to
          your machine and keeps working with no connection at all.
        </p>

        <h2 style="font-size:1.25rem;color:#f0f0f5;margin:2rem 0 0.75rem">Guides</h2>
        ${list(guides)}

        <p style="margin:2rem 0 0;font-size:0.9rem;color:#8a8a96">
          Loading the workspace. If this message stays, JavaScript is blocked — the file
          reading happens in your browser, so the app needs it to run.
        </p>
      </div>`;
}
