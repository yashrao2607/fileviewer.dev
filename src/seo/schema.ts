import {
  absoluteUrl,
  BROWSER_REQUIREMENTS,
  PUBLISHER,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_ORIGIN,
  sameAsProfiles,
} from './site';

/** A JSON-LD node. Loose by design — schema.org shapes vary per type. */
export type JsonLd = Record<string, unknown>;

export interface FaqEntry {
  question: string;
  answer: string;
}

export interface HowToStep {
  name: string;
  text: string;
}

export interface Crumb {
  name: string;
  path: string;
}

/**
 * Structured data for the site itself.
 *
 * Emitted once, on the home page. Naming the organisation and the search action
 * is what lets a search engine show sitelinks and a search box rather than a
 * bare title and description.
 */
export function organizationSchema(): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_ORIGIN}/#organization`,
    name: SITE_NAME,
    url: SITE_ORIGIN,
    logo: {
      '@type': 'ImageObject',
      url: PUBLISHER.logo,
      width: 512,
      height: 512,
    },
    description: SITE_DESCRIPTION,
    ...(sameAsProfiles().length > 0 ? { sameAs: sameAsProfiles() } : {}),
  };
}

export function webSiteSchema(): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_ORIGIN}/#website`,
    name: SITE_NAME,
    url: SITE_ORIGIN,
    description: SITE_DESCRIPTION,
    publisher: { '@id': `${SITE_ORIGIN}/#organization` },
    inLanguage: 'en',
  };
}

export interface SoftwareApplicationInput {
  name: string;
  path: string;
  description: string;
  category?: string;
  features: readonly string[];
}

/**
 * The tool itself, as an application.
 *
 * `offers` with a price of zero is not decoration: without it a free tool is
 * frequently rendered without its "Free" label, and some surfaces filter it out
 * of comparison results entirely.
 */
export function softwareApplicationSchema(input: SoftwareApplicationInput): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    '@id': `${absoluteUrl(input.path)}#app`,
    name: input.name,
    url: absoluteUrl(input.path),
    description: input.description,
    applicationCategory: 'DeveloperApplication',
    ...(input.category ? { applicationSubCategory: input.category } : {}),
    operatingSystem: 'Any (web browser)',
    browserRequirements: BROWSER_REQUIREMENTS,
    featureList: [...input.features],
    isAccessibleForFree: true,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
    },
    publisher: { '@id': `${SITE_ORIGIN}/#organization` },
  };
}

/**
 * Questions and answers, as data.
 *
 * The answer text must match what the page actually says. Marking up an answer
 * that does not appear in the visible content is a structured-data violation,
 * and the usual outcome is losing rich results for the whole site rather than
 * just the page.
 */
export function faqSchema(entries: readonly FaqEntry[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: entries.map((entry) => ({
      '@type': 'Question',
      name: entry.question,
      acceptedAnswer: { '@type': 'Answer', text: entry.answer },
    })),
  };
}

export function howToSchema(
  name: string,
  description: string,
  steps: readonly HowToStep[],
): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name,
    description,
    totalTime: 'PT1M',
    tool: [{ '@type': 'HowToTool', name: 'A web browser' }],
    step: steps.map((step, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      name: step.name,
      text: step.text,
    })),
  };
}

export function breadcrumbSchema(crumbs: readonly Crumb[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

export interface ArticleInput {
  headline: string;
  description: string;
  path: string;
  published: string;
  modified: string;
}

export function articleSchema(input: ArticleInput): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: input.headline,
    description: input.description,
    mainEntityOfPage: { '@type': 'WebPage', '@id': absoluteUrl(input.path) },
    datePublished: input.published,
    dateModified: input.modified,
    author: { '@id': `${SITE_ORIGIN}/#organization` },
    publisher: { '@id': `${SITE_ORIGIN}/#organization` },
    inLanguage: 'en',
  };
}

/**
 * Serialise JSON-LD for a `<script>` element.
 *
 * `<` is escaped because a `</script>` sequence inside a string value would end
 * the element early and drop the rest of the document into the page as markup.
 */
export function serialiseJsonLd(nodes: readonly JsonLd[]): string {
  return nodes
    .map((node) => JSON.stringify(node).replace(/</g, '\\u003c'))
    .map((json) => `<script type="application/ld+json">${json}</script>`)
    .join('\n    ');
}

/**
 * Which parts of the page are the answer.
 *
 * `speakable` was specified for voice assistants reading a result aloud, and
 * the same question it answers — "if you could only take two elements from this
 * page, which are the ones worth quoting?" — is the one an answer engine is
 * asking. Pointing it at the direct answer and the questions is a cheap, honest
 * signal, and it costs nothing where it is ignored.
 */
export function speakableSchema(path: string): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': absoluteUrl(path),
    url: absoluteUrl(path),
    speakable: {
      '@type': 'SpeakableSpecification',
      cssSelector: ['.answer', '.qa'],
    },
  };
}
