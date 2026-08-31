import type { SeoPage } from '../../types';

/**
 * The query-language reference.
 *
 * `/jsonpath` is the tool page — it exists to be used. This is the syntax, and
 * it earns its place because JSONPath was never formally specified until RFC
 * 9535, so a decade of implementations disagree in ways nobody documents. The
 * divergence table is the part that is genuinely hard to find elsewhere.
 */
export const JSONPATH_GUIDE: SeoPage = {
  path: '/blog/jsonpath-guide',
  title: 'JSONPath Syntax Guide — Filters, Slices and Worked Examples',
  description:
    'JSONPath explained with worked examples: selectors, wildcards, recursive descent, filter expressions, slices, and where implementations disagree.',
  h1: 'JSONPath, with worked examples',
  answer:
    'JSONPath is a query language for JSON, in the way XPath is one for XML. An expression starts at the root, walks down through keys and array indices, and returns every value that matches — which may be none, one, or many.',
  readingMinutes: 10,
  article: {
    published: '2026-08-31',
    credentials:
      'Written alongside a JSONPath implementation with a visual builder, so the divergences listed below are ones that had to be resolved rather than read about.',
  },
  breadcrumb: [
    { name: 'Home', path: '/' },
    { name: 'Guides', path: '/blog' },
    { name: 'JSONPath guide', path: '/blog/jsonpath-guide' },
  ],
  blocks: [
    {
      kind: 'paragraph',
      text: 'The reason to learn JSONPath is that pulling one field out of a deeply nested API response should not require writing a loop. The reason it frustrates people is that it looks like a settled standard and is not: it began as a blog post in 2007, and the formal specification arrived only in 2024. Everything below notes where that history still shows.',
    },

    { kind: 'heading', text: 'The document these examples run against', id: 'document' },
    {
      kind: 'code',
      language: 'json',
      caption: 'A small order document',
      code: `{
  "store": {
    "name": "Northgate",
    "orders": [
      { "ref": "A-1", "total": 42.5, "paid": true,
        "lines": [{ "sku": "PEN", "qty": 3 }, { "sku": "PAD", "qty": 1 }] },
      { "ref": "A-2", "total": 118.0, "paid": false,
        "lines": [{ "sku": "DESK", "qty": 1 }] },
      { "ref": "A-3", "total": 9.99, "paid": true,
        "lines": [{ "sku": "CLIP", "qty": 20 }] }
    ]
  }
}`,
    },

    { kind: 'heading', text: 'Selectors', id: 'selectors' },
    {
      kind: 'table',
      caption: 'Expressions and what they return from the document above',
      head: ['Expression', 'Returns'],
      rows: [
        ['$', 'The whole document'],
        ['$.store.name', '"Northgate"'],
        ['$.store.orders[0].ref', '"A-1"'],
        ['$.store.orders[-1].ref', '"A-3" — negative indices count from the end'],
        ['$.store.orders[*].ref', 'All three references'],
        ['$..sku', 'Every sku anywhere in the document'],
        ['$.store.orders[0,2].ref', '"A-1" and "A-3" — a union of indices'],
        ['$.store.orders[:2].ref', 'The first two references — a slice'],
        ['$.store.orders[1:].total', 'Totals from the second order onward'],
        ['$..lines[*].qty', 'Every quantity, flattened across orders'],
      ],
    },
    {
      kind: 'paragraph',
      text: 'Bracket notation is the same thing in a more verbose form, and it is the one to reach for when a key contains a space, a dot or a hyphen. Dot notation cannot express those, so `$["order-total"]` is not a stylistic choice but the only option.',
    },

    { kind: 'heading', text: 'Recursive descent', id: 'descent' },
    {
      kind: 'paragraph',
      text: 'Two dots search every level below the current node rather than one. It is the most useful operator in the language and the easiest to over-use: on a large document it visits every node, and it will happily match a key of the same name in a part of the tree you did not have in mind.',
    },
    {
      kind: 'note',
      text: 'Prefer an anchored path once you know where the data lives. `$..qty` and `$.store.orders[*].lines[*].qty` return the same values here, but only the second stays correct when someone adds a `qty` to a shipping block.',
    },

    { kind: 'heading', text: 'Filters', id: 'filters' },
    {
      kind: 'paragraph',
      text: 'A filter expression selects items matching a condition. Inside it, the current item is `@`, and comparisons work the way you would expect. This is where JSONPath stops being a path and starts being a query.',
    },
    {
      kind: 'table',
      caption: 'Filter expressions',
      head: ['Expression', 'Returns'],
      rows: [
        ['$.store.orders[?(@.paid == true)].ref', '"A-1" and "A-3"'],
        ['$.store.orders[?(@.total > 100)].ref', '"A-2"'],
        ['$.store.orders[?(@.total > 10 && @.paid)].ref', '"A-1"'],
        ['$.store.orders[?(@.ref == "A-2")].total', '118.0'],
        ['$..lines[?(@.qty >= 3)].sku', '"PEN" and "CLIP"'],
        ['$.store.orders[?(@.discount)]', 'Orders where the key exists at all'],
      ],
    },
    {
      kind: 'paragraph',
      text: 'The last row is worth noting: a bare `@.key` inside a filter is an existence test, not a truth test. It matches whenever the key is present, including when its value is `false` or `0`, which is a common source of results that look one too many.',
    },

    { kind: 'heading', text: 'Where implementations disagree', id: 'divergence' },
    {
      kind: 'paragraph',
      text: 'RFC 9535 finally standardised the language in 2024, but the libraries that predate it are still everywhere. If an expression works in one tool and not another, it is almost always one of these.',
    },
    {
      kind: 'table',
      caption: 'Known divergences between implementations',
      head: ['Area', 'The disagreement'],
      rows: [
        ['Root of a match', 'Some return the matched values, others return their paths'],
        ['No match', 'Some return an empty list, others return null, others raise'],
        ['Parent access', 'A parent operator exists in some libraries and is not in the RFC'],
        [
          'Script expressions',
          'Older libraries evaluate JavaScript inside filters; the RFC does not',
        ],
        [
          'Regular expressions',
          'A match operator is common but was spelled differently everywhere',
        ],
        ['Union ordering', 'Whether results follow document order or the order written'],
      ],
    },
    {
      kind: 'note',
      text: 'The practical consequence: an expression copied from Stack Overflow may be written for a library with script expressions, and will simply return nothing in a conforming implementation rather than reporting that the syntax is unsupported.',
    },

    { kind: 'heading', text: 'Mistakes that account for most failures', id: 'mistakes' },
    {
      kind: 'list',
      items: [
        'Forgetting that a filter returns a list. Even a query matching exactly one item gives you a one-element list, and indexing it is on you.',
        'Using dot notation for a key containing a hyphen. It parses as a subtraction in some engines and as nothing in others.',
        'Quoting a number in a comparison. A string comparison against a numeric field matches nothing, silently.',
        'Assuming recursive descent preserves structure. It flattens; the relationship between a value and its parent object is not in the result.',
        'Expecting an error for a wrong path. A path that matches nothing is a valid query with an empty result, not a mistake the tool will report.',
      ],
    },
    {
      kind: 'cta',
      label: 'Try an expression against your own file',
      href: '/jsonpath',
      note: 'With a visual builder for the syntax nobody memorises.',
    },
  ],
  faq: [
    {
      question: 'What is JSONPath used for?',
      answer:
        'Extracting specific values from a JSON document without writing traversal code — pulling one field out of a large API response, filtering a list by a condition, or collecting every occurrence of a key across a nested structure.',
    },
    {
      question: 'What is the difference between one dot and two in JSONPath?',
      answer:
        'A single dot moves one level down to a named child. Two dots search every level below the current node, so it finds a key however deeply it is buried — at the cost of also finding it in places you did not intend.',
    },
    {
      question: 'How do I filter an array in JSONPath?',
      answer:
        'Use a filter expression, where `@` refers to the item being tested — for example selecting orders whose total exceeds one hundred. Comparison and boolean operators work inside it, and the result is always a list even when one item matches.',
    },
    {
      question: 'Is JSONPath a standard?',
      answer:
        'It is now. RFC 9535 standardised it in 2024, seventeen years after the original proposal. Many widely used libraries predate it and differ on filters, error handling and whether a query returns values or paths.',
    },
  ],
  related: [
    { label: 'JSONPath tester', path: '/jsonpath' },
    { label: 'JSON explained', path: '/blog/json-tutorial' },
    { label: 'Online JSON viewer', path: '/json-viewer' },
    { label: 'Compare two JSON files', path: '/json-compare' },
  ],
  priority: 0.7,
  changefreq: 'yearly',
  group: 'blog',
  appHref: '/?format=json&view=query',
};
