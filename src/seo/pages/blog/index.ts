import type { SeoPage } from '../../types';
import { JSON_EDITOR_ALTERNATIVES } from './alternatives';
import { CSV_TO_JSON_GUIDE } from './csvToJsonGuide';
import { HOW_TO_VALIDATE_JSON } from './howToValidateJson';
import { HOW_TO_VIEW_JSON } from './howToViewJson';
import { JSONPATH_GUIDE } from './jsonPathGuide';
import { JSON_SCHEMA_GUIDE } from './jsonSchemaGuide';
import { JSON_TUTORIAL } from './jsonTutorial';
import { JSON_VS_YAML } from './jsonVsYaml';
import { YAML_TUTORIAL } from './yamlTutorial';

const ARTICLES: SeoPage[] = [
  JSON_TUTORIAL,
  JSON_VS_YAML,
  YAML_TUTORIAL,
  JSON_SCHEMA_GUIDE,
  JSONPATH_GUIDE,
  HOW_TO_VIEW_JSON,
  HOW_TO_VALIDATE_JSON,
  CSV_TO_JSON_GUIDE,
  JSON_EDITOR_ALTERNATIVES,
];

/**
 * The index of articles.
 *
 * A real hub page rather than a list of links: search engines treat a hub as
 * evidence that a set of pages belongs together, and a reader arriving on one
 * article should be able to see what else is here without going back.
 */
const BLOG_INDEX: SeoPage = {
  path: '/blog',
  title: 'Guides — JSON, YAML, CSV and XML, Explained by People Who Parse Them',
  description:
    'Practical guides to JSON, YAML, CSV and XML: syntax, validation, conversion pitfalls, and how to choose between formats.',
  h1: 'Guides',
  answer:
    'Practical writing about the formats this tool reads — what the syntax actually requires, where conversions lose data, and which errors account for most of the time people lose to them.',
  breadcrumb: [
    { name: 'Home', path: '/' },
    { name: 'Guides', path: '/blog' },
  ],
  blocks: [
    { kind: 'heading', text: 'Articles', id: 'articles' },
    {
      kind: 'steps',
      items: ARTICLES.map((article) => ({
        name: article.h1,
        // The path is rendered as a link by the `inline` markdown-lite pass in
        // the renderer, so a hub entry is a full sentence rather than a stub.
        text: `${article.answer} [Read it](${article.path})`,
      })),
    },
    {
      kind: 'note',
      text: 'Everything here is written while building fileviewer.dev, which means the examples are cases that actually turned up in files people opened, not invented ones.',
    },
    { kind: 'cta', label: 'Open the app', href: '/' },
  ],
  related: [
    { label: 'JSON viewer', path: '/json-viewer' },
    { label: 'Compare JSON viewers', path: '/best-json-viewer' },
    { label: 'Format and beautify JSON', path: '/json-formatter' },
    { label: 'About this project', path: '/about' },
  ],
  priority: 0.6,
  changefreq: 'weekly',
  group: 'blog',
  appHref: '/',
};

export const BLOG_PAGES: SeoPage[] = [BLOG_INDEX, ...ARTICLES];
export { ARTICLES };
