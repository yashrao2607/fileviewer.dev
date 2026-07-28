export interface JsonPathReferenceEntry {
  syntax: string;
  description: string;
  example: string;
}

export interface JsonPathReferenceSection {
  title: string;
  entries: JsonPathReferenceEntry[];
}

/**
 * JSONPath cheat sheet shown beside the expression input.
 *
 * JSONPath has no single normative spec and every implementation differs at the
 * edges; these are the constructs `jsonpath-plus` supports, so nothing here is
 * an expression the app will then reject.
 */
export const JSONPATH_REFERENCE: JsonPathReferenceSection[] = [
  {
    title: 'Roots and children',
    entries: [
      { syntax: '$', description: 'The document root', example: '$' },
      { syntax: '.key', description: 'A named child', example: '$.store' },
      {
        syntax: "['key']",
        description: 'A child whose name needs quoting',
        example: "$['first name']",
      },
      { syntax: '..key', description: 'That key at any depth', example: '$..price' },
      { syntax: '*', description: 'Every child', example: '$.store.*' },
    ],
  },
  {
    title: 'Arrays',
    entries: [
      { syntax: '[n]', description: 'The item at index n', example: '$.books[0]' },
      { syntax: '[a,b]', description: 'Several indices', example: '$.books[0,2]' },
      { syntax: '[start:end]', description: 'A slice', example: '$.books[0:3]' },
      { syntax: '[-n:]', description: 'The last n items', example: '$.books[-2:]' },
      { syntax: '[*]', description: 'Every item', example: '$.books[*].title' },
    ],
  },
  {
    title: 'Filters',
    entries: [
      {
        syntax: '[?(@.key)]',
        description: 'Items that have the key',
        example: '$.books[?(@.isbn)]',
      },
      {
        syntax: '[?(@.key > n)]',
        description: 'Compare a field',
        example: '$.books[?(@.price < 10)]',
      },
      {
        syntax: '[?(@.key == "v")]',
        description: 'Match a value exactly',
        example: '$.books[?(@.category == "fiction")]',
      },
      {
        syntax: '&&  ||',
        description: 'Combine conditions',
        example: '$.books[?(@.price < 10 && @.inStock)]',
      },
    ],
  },
  {
    title: 'Other',
    entries: [
      { syntax: '..*', description: 'Every value in the document', example: '$..*' },
      { syntax: '.length', description: 'Item count of an array', example: '$.books.length' },
    ],
  },
];

/** Ready-made expressions offered as starting points. */
export const QUERY_PRESETS: { label: string; expression: string }[] = [
  { label: 'Everything', expression: '$' },
  { label: 'Top-level keys', expression: '$.*' },
  { label: 'All values, any depth', expression: '$..*' },
  { label: 'First array found', expression: '$..[0]' },
];
