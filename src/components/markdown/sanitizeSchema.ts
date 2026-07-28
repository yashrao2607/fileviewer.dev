import type { Options as SanitizeOptions } from 'rehype-sanitize';
import { defaultSchema } from 'rehype-sanitize';

/**
 * HTML sanitisation schema for rendered Markdown.
 *
 * File content is untrusted, and `rehype-raw` turns raw HTML in a document
 * into real nodes. This schema is the boundary: it is an allow-list, so a tag
 * or attribute that is not named here cannot reach the DOM.
 *
 * react-markdown never uses `dangerouslySetInnerHTML`, so the AST *is* the
 * attack surface — sanitising it is sufficient, and a second DOM-level pass
 * would have nothing left to strip.
 */
export const markdownSanitizeSchema: SanitizeOptions = {
  ...defaultSchema,

  tagNames: [
    ...(defaultSchema.tagNames ?? []),
    // Collapsible sections are common in READMEs.
    'details',
    'summary',
    // KaTeX emits these; without them every formula is stripped.
    'math',
    'semantics',
    'annotation',
    'mrow',
    'mi',
    'mn',
    'mo',
    'ms',
    'mtext',
    'mspace',
    'msup',
    'msub',
    'msubsup',
    'mfrac',
    'msqrt',
    'mroot',
    'mtable',
    'mtr',
    'mtd',
    'munder',
    'mover',
    'munderover',
    'mpadded',
    'mphantom',
    'menclose',
    'mstyle',
  ],

  attributes: {
    ...defaultSchema.attributes,
    // Syntax highlighting and KaTeX both work through class names.
    '*': [...(defaultSchema.attributes?.['*'] ?? []), 'className', 'id'],
    code: [...(defaultSchema.attributes?.code ?? []), 'className'],
    span: [...(defaultSchema.attributes?.span ?? []), 'className', 'style'],
    div: [...(defaultSchema.attributes?.div ?? []), 'className', 'style'],
    // Task lists render as disabled checkboxes.
    input: ['type', 'checked', 'disabled'],
    img: [...(defaultSchema.attributes?.img ?? []), 'loading', 'decoding'],
    math: ['xmlns', 'display'],
    annotation: ['encoding'],
  },

  // `href`/`src` are limited to schemes that cannot execute: this is what
  // stops `javascript:` and `data:text/html` links.
  protocols: {
    ...defaultSchema.protocols,
    href: ['http', 'https', 'mailto', 'tel'],
    src: ['http', 'https'],
  },

  // Anything not on the tag list is dropped along with its content, rather
  // than being unwrapped — an unwrapped <script> would leak its source as text.
  strip: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'link', 'meta', 'base'],
};
