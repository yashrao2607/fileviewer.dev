import { DEFAULT_MAX_FILE_SIZE_MB, VIEWS } from '@/lib/constants';
import { CONVERSION_MATRIX } from '@/lib/formats/conversionMatrix';

/**
 * What the home page says when nobody has opened a file yet.
 *
 * The workspace is the product, but it is not the whole site: forty-five written
 * pages sit behind it and the app used to link to them with six links in
 * eleven-pixel grey. To anyone assessing the site rather than using it — an ad
 * network reviewer, a search engine rendering the page, a first-time visitor
 * deciding whether this is worth trusting with a file — the home page was a drop
 * target and nothing else, and it was judged accordingly.
 *
 * So this is real content, visible to people, and it is not a compromise on the
 * tool: it appears only while the workspace is empty. Open a file and it is
 * gone, which means the person actually working never sees it and the person
 * still deciding always does.
 *
 * Deliberately below the drop card rather than beside it. The first screen stays
 * a place to drop a file; this is what is under it when you scroll, which is the
 * arrangement every tool site that also wants to be read ends up at.
 */
export function EmptyStateContent() {
  return (
    <div className="mx-auto mt-12 w-full max-w-3xl border-subtle border-t px-2 pt-10 pb-6">
      <h2 className="font-semibold text-base text-primary">
        A viewer, converter and validator that runs on your machine
      </h2>
      <p className="mt-2 text-secondary text-sm leading-relaxed">
        Drop in a JSON export, a YAML config, an XML feed, a CSV extract or a Markdown document and
        read it as formatted code, a collapsible tree, a sortable table, a rendered preview or a
        graph of how its parts reference one another — {Object.keys(VIEWS).length} views in all.
        Files up to {DEFAULT_MAX_FILE_SIZE_MB} MB by default, parsed on a background thread so the
        interface keeps responding while a large one is read.
      </p>

      <div className="mt-8 grid gap-6 sm:grid-cols-3">
        <section>
          <h3 className="font-medium text-primary text-sm">View</h3>
          <p className="mt-1 text-tertiary text-xs leading-relaxed">
            Format detected from the content, not the extension, so a <code>.txt</code> holding JSON
            is still parsed as JSON.
          </p>
          <ul className="mt-2 list-none space-y-1 p-0 text-xs">
            <li>
              <ContentLink href="/json-viewer">JSON viewer</ContentLink>
            </li>
            <li>
              <ContentLink href="/yaml-viewer">YAML viewer</ContentLink>
            </li>
            <li>
              <ContentLink href="/xml-viewer">XML viewer</ContentLink>
            </li>
            <li>
              <ContentLink href="/csv-viewer">CSV viewer</ContentLink>
            </li>
            <li>
              <ContentLink href="/markdown-editor">Markdown editor</ContentLink>
            </li>
          </ul>
        </section>

        <section>
          <h3 className="font-medium text-primary text-sm">Convert</h3>
          <p className="mt-1 text-tertiary text-xs leading-relaxed">
            {CONVERSION_MATRIX.length} pairs, each reporting what it had to change — CSV has no
            nesting, XML has no arrays, and losing that quietly is the usual bug.
          </p>
          <ul className="mt-2 list-none space-y-1 p-0 text-xs">
            <li>
              <ContentLink href="/json-to-yaml">JSON to YAML</ContentLink>
            </li>
            <li>
              <ContentLink href="/yaml-to-json">YAML to JSON</ContentLink>
            </li>
            <li>
              <ContentLink href="/json-to-csv">JSON to CSV</ContentLink>
            </li>
            <li>
              <ContentLink href="/csv-to-json">CSV to JSON</ContentLink>
            </li>
            <li>
              <ContentLink href="/xml-to-json">XML to JSON</ContentLink>
            </li>
          </ul>
        </section>

        <section>
          <h3 className="font-medium text-primary text-sm">Check</h3>
          <p className="mt-1 text-tertiary text-xs leading-relaxed">
            Schema validation with errors on the line that caused them, queries over the parsed
            document, and a diff that ignores reformatting.
          </p>
          <ul className="mt-2 list-none space-y-1 p-0 text-xs">
            <li>
              <ContentLink href="/json-validate">Validate JSON</ContentLink>
            </li>
            <li>
              <ContentLink href="/jsonpath">JSONPath tester</ContentLink>
            </li>
            <li>
              <ContentLink href="/json-compare">Compare two files</ContentLink>
            </li>
            <li>
              <ContentLink href="/json-formatter">Format and beautify</ContentLink>
            </li>
            <li>
              <ContentLink href="/json-to-typescript">JSON to TypeScript</ContentLink>
            </li>
          </ul>
        </section>
      </div>

      <h2 className="mt-10 font-semibold text-base text-primary">
        Why it runs here instead of on a server
      </h2>
      <p className="mt-2 text-secondary text-sm leading-relaxed">
        There is no upload step and no account, because there is no server to upload to. The parser,
        the validator and every converter are compiled into this page, so a file you open is read by
        your browser and by nothing else. That is the reason to use it for a database dump, an API
        response with live credentials in it, or a customer export you are not permitted to paste
        into a website — and you can disconnect from the network and keep working, because the app
        installs and runs offline. <ContentLink href="/privacy">The privacy page</ContentLink> sets
        out exactly what is stored and what is sent.
      </p>

      <h2 className="mt-10 font-semibold text-base text-primary">Guides</h2>
      <ul className="mt-3 list-none space-y-2 p-0 text-sm">
        <li>
          <ContentLink href="/blog/json-tutorial">JSON, explained properly</ContentLink>
          <span className="text-tertiary"> — the syntax, and what it deliberately leaves out.</span>
        </li>
        <li>
          <ContentLink href="/blog/yaml-tutorial">YAML, from the syntax up</ContentLink>
          <span className="text-tertiary">
            {' '}
            — block scalars, anchors, and the type coercion that bites.
          </span>
        </li>
        <li>
          <ContentLink href="/blog/json-schema-guide">Writing a JSON Schema</ContentLink>
          <span className="text-tertiary">
            {' '}
            — keywords, reuse, and why the draft version changes the result.
          </span>
        </li>
        <li>
          <ContentLink href="/blog/jsonpath-guide">JSONPath, with worked examples</ContentLink>
          <span className="text-tertiary"> — filters, slices, and where libraries disagree.</span>
        </li>
        <li>
          <ContentLink href="/blog/json-vs-yaml">JSON vs YAML</ContentLink>
          <span className="text-tertiary"> — which to use, and the traps in each.</span>
        </li>
        <li>
          <ContentLink href="/blog">All guides</ContentLink>
          <span className="text-tertiary"> — including CSV conversion and validation.</span>
        </li>
      </ul>

      <p className="mt-8 text-tertiary text-xs">
        <ContentLink href="/about">About this project</ContentLink>
        {' · '}
        <ContentLink href="/best-json-viewer">Compared with other JSON viewers</ContentLink>
        {' · '}
        <ContentLink href="/json-editor-online-alternatives">Alternatives</ContentLink>
      </p>
    </div>
  );
}

/**
 * Real anchors, not router pushes: every destination is a separate static
 * document, and the build has no client-side router to hand them to.
 */
function ContentLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className="text-secondary underline-offset-2 transition-colors hover:text-accent hover:underline"
    >
      {children}
    </a>
  );
}
