import {
  adCsp,
  faqWords,
  pageHasAds,
  renderAdScript,
  renderAdSlot,
  renderAdsenseMeta,
  STRICT_CSP,
  slotPositions,
} from './ads';
import {
  articleSchema,
  breadcrumbSchema,
  faqSchema,
  howToSchema,
  type JsonLd,
  organizationSchema,
  serialiseJsonLd,
  softwareApplicationSchema,
  speakableSchema,
  webSiteSchema,
} from './schema';
import {
  absoluteUrl,
  buildDate,
  DEFAULT_MAX_FILE_SIZE_MB,
  SITE_NAME,
  SITE_ORIGIN,
  verificationTokens,
} from './site';
import { PAGE_STYLES } from './styles';
import type { Block, SeoPage } from './types';

/** Escape text for HTML body content. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Escape for an attribute value.
 *
 * Same as the body escape — quotes and angle brackets are what matter in both
 * places — but named separately so a future change to one cannot silently
 * weaken the other.
 */
function escapeAttribute(value: string): string {
  return escapeHtml(value);
}

/**
 * A deliberately tiny markdown subset: code spans, bold, and links.
 *
 * The text is escaped *first*, so no authored string can introduce markup; the
 * replacements then run over already-safe text. Link targets are restricted to
 * site-relative paths — an authored `javascript:` or off-site URL is left as
 * plain text rather than becoming an anchor, so a content file can never
 * introduce a scheme this page does not intend.
 */
function inline(text: string): string {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((\/[a-z0-9/?=&-]*)\)/gi, '<a href="$2">$1</a>');
}

function renderBlock(block: Block): string {
  switch (block.kind) {
    case 'lead':
      return `<p class="lead">${inline(block.text)}</p>`;

    case 'heading': {
      const id = block.id ? ` id="${escapeAttribute(block.id)}"` : '';
      const level = block.level ?? 2;
      return `<h${level}${id}>${escapeHtml(block.text)}</h${level}>`;
    }

    case 'paragraph':
      return `<p>${inline(block.text)}</p>`;

    case 'list': {
      const tag = block.ordered ? 'ol' : 'ul';
      return `<${tag}>${block.items.map((item) => `<li>${inline(item)}</li>`).join('')}</${tag}>`;
    }

    case 'steps':
      return `<dl class="steps">${block.items
        .map((item) => `<dt>${escapeHtml(item.name)}</dt><dd>${inline(item.text)}</dd>`)
        .join('')}</dl>`;

    case 'table': {
      const caption = block.caption ? `<caption>${escapeHtml(block.caption)}</caption>` : '';
      const head = block.head.map((cell) => `<th scope="col">${escapeHtml(cell)}</th>`).join('');
      const rows = block.rows
        .map((row) => `<tr>${row.map((cell) => `<td>${inline(cell)}</td>`).join('')}</tr>`)
        .join('');
      // The wrapper scrolls so a wide table never forces the page sideways.
      return `<div class="table-wrap"><table>${caption}<thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
    }

    case 'code': {
      const caption = block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : '';
      return `<figure class="code"><pre><code class="language-${escapeAttribute(
        block.language,
      )}">${escapeHtml(block.code)}</code></pre>${caption}</figure>`;
    }

    case 'note':
      return `<aside class="note">${inline(block.text)}</aside>`;

    case 'quote': {
      const cite = block.cite ? `<footer>— ${escapeHtml(block.cite)}</footer>` : '';
      return `<blockquote><p>${inline(block.text)}</p>${cite}</blockquote>`;
    }

    case 'cta':
      return `<p class="cta"><a class="button" href="${escapeAttribute(block.href)}">${escapeHtml(
        block.label,
      )}</a>${block.note ? `<span class="cta-note">${escapeHtml(block.note)}</span>` : ''}</p>`;
  }
}

function renderFaq(page: SeoPage): string {
  if (!page.faq || page.faq.length === 0) return '';

  const items = page.faq
    .map(
      (entry) =>
        `<div class="qa"><h3>${escapeHtml(entry.question)}</h3><p>${inline(entry.answer)}</p></div>`,
    )
    .join('');

  return `<section aria-labelledby="faq"><h2 id="faq">Questions</h2>${items}</section>`;
}

function renderRelated(page: SeoPage): string {
  if (page.related.length === 0) return '';

  const links = page.related
    .map((link) => `<li><a href="${escapeAttribute(link.path)}">${escapeHtml(link.label)}</a></li>`)
    .join('');

  return `<nav class="related" aria-labelledby="related"><h2 id="related">Related</h2><ul>${links}</ul></nav>`;
}

function renderBreadcrumb(page: SeoPage): string {
  const items = page.breadcrumb
    .map((crumb, index, all) => {
      const isLast = index === all.length - 1;
      const label = escapeHtml(crumb.name);
      return isLast
        ? `<li aria-current="page">${label}</li>`
        : `<li><a href="${escapeAttribute(crumb.path)}">${label}</a></li>`;
    })
    .join('');

  return `<nav class="breadcrumb" aria-label="Breadcrumb"><ol>${items}</ol></nav>`;
}

/**
 * Publication line for an article.
 *
 * Both dates are shown because they answer different questions: when it was
 * written, and whether anyone has looked at it since. The credential line is
 * what turns an assertion into a sourced one — first-hand experience is only a
 * ranking signal, and only worth a reader's trust, if it is stated.
 */
function renderByline(page: SeoPage): string {
  if (!page.article) return '';

  const reviewed = buildDate();
  const reading = page.readingMinutes
    ? ` <span class="dot" aria-hidden="true">·</span> ${page.readingMinutes} min read`
    : '';

  const credentials = page.article.credentials
    ? `<p class="credentials">${inline(page.article.credentials)}</p>`
    : '';

  return `<div class="byline">
        <p><time datetime="${escapeAttribute(page.article.published)}">Published ${escapeHtml(
          formatDate(page.article.published),
        )}</time> <span class="dot" aria-hidden="true">·</span> <time datetime="${escapeAttribute(
          reviewed,
        )}">reviewed ${escapeHtml(formatDate(reviewed))}</time>${reading}</p>
        ${credentials}
      </div>`;
}

/** `2026-07-29` as `29 July 2026`. */
function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** Every JSON-LD node a page emits. */
export function schemaFor(page: SeoPage): JsonLd[] {
  const nodes: JsonLd[] = [breadcrumbSchema(page.breadcrumb), speakableSchema(page.path)];

  if (page.path === '/') {
    nodes.push(organizationSchema(), webSiteSchema());
  }

  if (page.faq && page.faq.length > 0) nodes.push(faqSchema(page.faq));

  if (page.howTo) {
    nodes.push(howToSchema(page.howTo.name, page.howTo.description, page.howTo.steps));
  }

  if (page.article) {
    nodes.push(
      articleSchema({
        headline: page.h1,
        description: page.description,
        path: page.path,
        published: page.article.published,
        modified: buildDate(),
      }),
    );
  }

  // Product pages describe the application; articles describe a subject, and
  // marking an article up as software is the kind of mismatch that costs a
  // site its rich results.
  if (page.group !== 'guide' && page.group !== 'blog') {
    nodes.push(
      softwareApplicationSchema({
        name: `${SITE_NAME} — ${page.h1}`,
        path: page.path,
        description: page.description,
        features: [
          'Reads JSON, YAML, XML, CSV and Markdown',
          'Nine views: code, tree, table, preview, graph, diff, schema, query and chart',
          '20 cross-format conversion pairs, each with a loss report',
          'JSON Schema validation, draft-06 through 2020-12',
          'JSONPath querying with a visual builder',
          'Runs entirely in the browser — no upload, no account',
          `Files up to ${DEFAULT_MAX_FILE_SIZE_MB} MB by default, configurable to 500 MB`,
          'Installs as a progressive web app and works offline',
        ],
      }),
    );
  }

  if (page.schema) nodes.push(...page.schema);

  return nodes;
}

/**
 * Render a landing page to a complete, self-contained HTML document.
 *
 * No script tag, no external stylesheet, no web font: the content is readable
 * the moment the first packet lands, which is what makes these pages fast for
 * a person and unambiguous for a crawler. The application itself is one link
 * away, and only loads if someone follows it.
 */
export function renderPage(page: SeoPage, assets: { css?: string } = {}): string {
  const canonical = absoluteUrl(page.path);
  const jsonLd = serialiseJsonLd(schemaFor(page));

  // Slots are injected between blocks rather than authored into them, so a
  // page's content and its advertising density stay separate concerns.
  const withAds = pageHasAds(page);
  const slots = withAds ? new Set(slotPositions(page.blocks, faqWords(page))) : new Set<number>();
  const body = page.blocks
    .map((block, index) =>
      slots.has(index) ? `${renderAdSlot()}\n      ${renderBlock(block)}` : renderBlock(block),
    )
    .join('\n      ');

  return `<!doctype html>
<html lang="en" class="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="color-scheme" content="dark light" />
    <meta name="theme-color" content="#0d0d0f" media="(prefers-color-scheme: dark)" />
    <meta name="theme-color" content="#f5f5f7" media="(prefers-color-scheme: light)" />

    <title>${escapeHtml(page.title)}</title>
    <meta name="description" content="${escapeAttribute(page.description)}" />
    <link rel="canonical" href="${escapeAttribute(canonical)}" />

    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${escapeAttribute(SITE_NAME)}" />
    <meta property="og:url" content="${escapeAttribute(canonical)}" />
    <meta property="og:title" content="${escapeAttribute(page.title)}" />
    <meta property="og:description" content="${escapeAttribute(page.description)}" />
    <!--
      The 1200x630 card, not the app icon. A square image in a
      summary_large_image slot is centre-cropped to a letterbox, which on a
      512px icon means a slice of the middle of the logo and no words at all.
      Dimensions are declared so the preview reserves the right box before the
      image arrives.
    -->
    <meta property="og:image" content="${SITE_ORIGIN}/og-image.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escapeAttribute(
      `${SITE_NAME} — view, convert and validate files in your browser`,
    )}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeAttribute(page.title)}" />
    <meta name="twitter:description" content="${escapeAttribute(page.description)}" />
    <meta name="twitter:image" content="${SITE_ORIGIN}/og-image.png" />

    ${renderAdsenseMeta()}
    <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=2" />
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="search" type="application/opensearchdescription+xml"
      title="${escapeAttribute(SITE_NAME)}" href="/opensearch.xml" />
    <link rel="alternate" type="application/rss+xml" title="${escapeAttribute(
      SITE_NAME,
    )}" href="/feed.xml" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    ${verificationTokens()
      .map(
        (token) =>
          `<meta name="${escapeAttribute(token.name)}" content="${escapeAttribute(token.content)}" />`,
      )
      .join('\n    ')}

    <!--
      A page with no advertising needs no script at all, and says so: not "we do
      not use one" but "one cannot run here". Only a page that actually carries a
      slot gets the weaker policy, and only that page.
    -->
    <meta
      http-equiv="Content-Security-Policy"
      content="${withAds ? adCsp() : STRICT_CSP}"
    />

    <style>${PAGE_STYLES}</style>
    ${withAds ? renderAdScript() : ''}
    ${jsonLd}
  </head>
  <body>
    <a class="skip" href="#content">Skip to content</a>

    <header class="site">
      <a class="brand" href="/">
        <span>fileview</span><span class="brand-accent">.dev</span>
      </a>
      <nav aria-label="Formats">
        <a href="/json-viewer">JSON</a>
        <a href="/yaml-viewer">YAML</a>
        <a href="/xml-viewer">XML</a>
        <a href="/csv-viewer">CSV</a>
        <a href="/markdown-editor">Markdown</a>
      </nav>
    </header>

    <main id="content">
      ${renderBreadcrumb(page)}
      <h1>${escapeHtml(page.h1)}</h1>
      ${renderByline(page)}
      <p class="answer"><strong>${inline(page.answer)}</strong></p>
      ${body}
      ${renderFaq(page)}
      ${renderRelated(page)}
    </main>

    <footer class="site">
      <nav aria-label="Site">
        <a href="/">Open the app</a>
        <a href="/about">About</a>
        <a href="/privacy">Privacy</a>
        <a href="/best-json-viewer">Comparison</a>
      </nav>
      <p>Everything runs in your browser. Your files never leave your device.</p>
    </footer>
    ${assets.css ? `<!-- app stylesheet: ${escapeHtml(assets.css)} -->` : ''}
  </body>
</html>
`;
}

/**
 * The 404 page.
 *
 * Worth shipping rather than leaving to the host's default for two reasons that
 * are specific to this build. The site is `appType: 'mpa'` with no catch-all
 * rewrite, so a typo genuinely 404s — that is the intended behaviour, and it
 * means visitors reach this page. And a 404 that links onward is the difference
 * between a dead end and a recovery; a crawler that hits one finds its way back
 * into the site rather than stopping.
 *
 * Deliberately not built through `renderPage`: it must carry `noindex` (a soft
 * 404 in the index is worse than none), it has no canonical of its own, and it
 * is not in the sitemap or the page registry, so it has no `SeoPage` to be.
 */
export function render404(): string {
  const links = [
    { label: 'JSON viewer', path: '/json-viewer' },
    { label: 'YAML viewer', path: '/yaml-viewer' },
    { label: 'XML viewer', path: '/xml-viewer' },
    { label: 'CSV viewer', path: '/csv-viewer' },
    { label: 'Markdown editor', path: '/markdown-editor' },
    { label: 'Convert between formats', path: '/json-to-yaml' },
    { label: 'Guides', path: '/blog' },
  ]
    .map((link) => `<li><a href="${link.path}">${escapeHtml(link.label)}</a></li>`)
    .join('');

  return `<!doctype html>
<html lang="en" class="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Page not found — ${escapeAttribute(SITE_NAME)}</title>
    <meta name="description" content="That page does not exist. Every ${escapeAttribute(
      SITE_NAME,
    )} tool is listed here." />
    <meta name="robots" content="noindex, follow" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=2" />
    <meta
      http-equiv="Content-Security-Policy"
      content="${STRICT_CSP}"
    />
    <style>${PAGE_STYLES}</style>
  </head>
  <body>
    <main>
      <h1>That page does not exist</h1>
      <p class="answer"><strong>The link you followed is wrong or the page has moved. Everything
      ${escapeHtml(SITE_NAME)} does is listed below, and the app itself is one click away.</strong></p>
      <p class="cta"><a class="button" href="/">Open the app</a></p>
      <nav class="related" aria-labelledby="all"><h2 id="all">Every tool</h2><ul>${links}</ul></nav>
    </main>
  </body>
</html>
`;
}
