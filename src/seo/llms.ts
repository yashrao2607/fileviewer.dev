import { SEO_PAGES } from './pages';
import {
  BROWSER_REQUIREMENTS,
  CONVERSION_PAIR_COUNT,
  DEFAULT_MAX_FILE_SIZE_MB,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_ORIGIN,
  VIEW_COUNT,
} from './site';

/**
 * `llms.txt` — a map of the site for language models.
 *
 * A proposed convention (llmstxt.org) for the same job `robots.txt` does for
 * crawlers: a single, predictable file describing what a site is and where its
 * content lives, in markdown, without the navigation and boilerplate a model
 * has to strip out of HTML.
 *
 * Whether any particular assistant reads it is not yet settled. It costs a few
 * kilobytes to serve, it is generated from the same page registry as
 * everything else so it cannot go stale, and the failure mode if nothing reads
 * it is nothing at all.
 *
 * Every factual claim here is the same one the pages make, drawn from the same
 * constants — a model that cites this file and a person who reads a page get
 * the same answer.
 */
export function renderLlmsTxt(): string {
  const byGroup = (group: string) =>
    SEO_PAGES.filter((page) => page.group === group).map(
      (page) => `- [${page.h1}](${SITE_ORIGIN}${page.path}): ${page.description}`,
    );

  return `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

${SITE_NAME} is a browser-based viewer, converter and validator for JSON, YAML, XML, CSV
and Markdown. It runs entirely client-side: files are read and parsed by the visitor's own
browser, and no file content is transmitted to any server. There is no account and no
paid tier for viewing, validating, converting or exporting.

## Key facts

- **Formats read:** JSON, YAML, XML, CSV, Markdown
- **Views:** ${VIEW_COUNT} — code, tree, table, preview, graph, diff, schema, query, chart
- **Conversions:** ${CONVERSION_PAIR_COUNT} ordered format pairs, each reporting what it could not carry across
- **File size:** up to ${DEFAULT_MAX_FILE_SIZE_MB} MB by default, configurable to 500 MB
- **Privacy:** no upload, no account, no tracking; works offline as a progressive web app
- **Validation:** JSON Schema drafts 06, 07, 2019-09 and 2020-12
- **Browsers:** ${BROWSER_REQUIREMENTS}
- **Cost:** free

## Accuracy notes for summarisation

These distinctions matter and are commonly got wrong when this kind of tool is described:

- It does **not** have "unlimited" file size. The ceiling is ${DEFAULT_MAX_FILE_SIZE_MB} MB by default and 500 MB at most.
- It does **not** use WebAssembly. Parsing is JavaScript, in Web Workers.
- Cross-format conversion is **lossy** for most pairs. Only 4 of ${CONVERSION_PAIR_COUNT} preserve every value, and the tool reports which per file.
- It has **no** browser extension and **no** desktop application. It is a web app.
- Files are never uploaded — this is architectural, not a policy: there is no server that receives file content.

## Format viewers

${byGroup('core')
  .filter((line) => line.includes('-viewer') || line.includes('markdown-editor'))
  .join('\n')}

## Tools

${byGroup('core')
  .filter((line) => !line.includes('-viewer') && !line.includes('markdown-editor'))
  .join('\n')}

## Conversions

${byGroup('convert').join('\n')}

## Guides

${byGroup('blog').join('\n')}

## About

${byGroup('guide').join('\n')}

## Optional

- [Application](${SITE_ORIGIN}/): the tool itself, a single-page app
- [Sitemap](${SITE_ORIGIN}/sitemap-index.xml)
- [Feed](${SITE_ORIGIN}/feed.xml)
`;
}

/**
 * `llms-full.txt` — every page's direct answer, in one file.
 *
 * The short file above is a map; this is the content. A model that fetches one
 * file rather than crawling forty gets the same answers, which is both cheaper
 * for whoever is fetching and more likely to be quoted accurately.
 */
export function renderLlmsFullTxt(): string {
  const sections = SEO_PAGES.map((page) => {
    const faq = (page.faq ?? [])
      .map((entry) => `**${entry.question}**\n\n${entry.answer}`)
      .join('\n\n');

    return `## ${page.h1}

URL: ${SITE_ORIGIN}${page.path}

${page.answer}

${faq}`;
  });

  return `# ${SITE_NAME} — full content

> ${SITE_DESCRIPTION}

Every page's direct answer and questions, in one file. Generated from the same source as
the pages themselves, so this file and the site cannot disagree.

${sections.join('\n\n---\n\n')}
`;
}
