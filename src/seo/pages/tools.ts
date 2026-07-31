import type { SeoPage } from '../types';

/**
 * Pages for the capabilities people search for by name.
 *
 * "JSON validator" and "JSONPath tester" are queries in their own right, and a
 * page that answers the query directly earns the click that a generic
 * home page does not.
 */
export const TOOL_PAGES: SeoPage[] = [
  {
    path: '/json-validate',
    title: 'Online JSON Validator — Syntax, Duplicate Keys and JSON Schema',
    description:
      'Validate JSON in your browser. Syntax errors located exactly, duplicate keys detected per scope, and optional JSON Schema validation. Nothing uploaded.',
    h1: 'Online JSON validator',
    answer:
      'Paste or drop JSON to validate it in your browser: syntax errors are underlined at the exact character, duplicate keys are found per object scope, and an optional JSON Schema check reports every violation with its path.',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'JSON validator', path: '/json-validate' },
    ],
    blocks: [
      {
        kind: 'cta',
        label: 'Validate JSON',
        href: '/?format=json',
        note: 'Nothing uploaded. No signup.',
      },
      { kind: 'heading', text: 'Three kinds of wrong', id: 'kinds' },
      {
        kind: 'paragraph',
        text: 'Most validators answer one question — does this parse? That is the least interesting of the three ways a JSON document can be wrong.',
      },
      {
        kind: 'steps',
        items: [
          {
            name: 'It does not parse',
            text: 'A missing comma, an unclosed brace, a trailing comma that some parsers accept and others do not. The error is underlined at the character where the parser gave up, with the reason on hover, and F8 steps through every problem in the file.',
          },
          {
            name: 'It parses, but not as you meant',
            text: 'A duplicate key is valid JSON. The last value silently wins, and the first one you wrote is gone. Detecting this properly needs scope tracking — the same key in two sibling objects is perfectly legal — so a text search for repeated strings gives false positives on nearly every real document. This checks scopes.',
          },
          {
            name: 'It parses, but does not match your schema',
            text: 'A field that should be a number arrives as a string; a required property is missing. Supply a JSON Schema and every violation is reported with its JSONPath, the keyword that failed, and a squiggle in the source at the right line.',
          },
        ],
      },
      { kind: 'heading', text: 'JSON Schema support', id: 'schema' },
      {
        kind: 'paragraph',
        text: 'Draft-06, draft-07, 2019-09 and 2020-12 are all supported. The right validator build is selected from the $schema your document declares, rather than assuming one draft and failing confusingly on the others — which is the single most common way schema validation goes wrong in browser tools.',
      },
      {
        kind: 'list',
        items: [
          'Errors listed by keyword, so you can see at a glance that five are type mismatches and two are missing required properties',
          'Each error links to its position in the source',
          'A schema can be pasted, uploaded, fetched from a URL, or generated from the document you are looking at',
          'Saved schemas are kept on your device for reuse',
        ],
      },
      { kind: 'heading', text: 'Repairing rather than only reporting', id: 'repair' },
      {
        kind: 'paragraph',
        text: 'When a document is nearly valid — trailing commas, unquoted keys, single quotes — it can be repaired automatically. The repair is always reported ("removed 2 trailing commas") rather than applied silently, and it goes through the editor’s undo stack so one Ctrl+Z puts it back.',
      },
      { kind: 'cta', label: 'Validate JSON', href: '/?format=json' },
    ],
    faq: [
      {
        question: 'How do I check if my JSON is valid?',
        answer:
          'Paste it into fileviewer.dev or drop the file onto the page. It is parsed immediately and any syntax error is underlined at the exact character, with the reason shown on hover. The status bar says whether the document is valid and how many problems it has.',
      },
      {
        question: 'Does it detect duplicate keys?',
        answer:
          'Yes, and it does so per object scope. The same key appearing in two sibling objects is legal JSON and is not flagged; the same key appearing twice in one object is flagged, with the line where it was first defined, because the last value silently wins.',
      },
      {
        question: 'Which JSON Schema drafts are supported?',
        answer:
          'Draft-06, draft-07, 2019-09 and 2020-12. The validator build is chosen from the $schema keyword your document declares, so a 2020-12 schema is validated as 2020-12 rather than rejected by a draft-07 engine.',
      },
      {
        question: 'Is my JSON sent to a server to be validated?',
        answer:
          'No. Parsing, validation and schema checking all run in your browser. Nothing is uploaded, which matters because the documents people most often need to validate are the ones with credentials in them.',
      },
    ],
    related: [
      { label: 'JSON viewer', path: '/json-viewer' },
      { label: 'Compare two JSON files', path: '/json-compare' },
      { label: 'Query JSON with JSONPath', path: '/jsonpath' },
    ],
    priority: 0.8,
    changefreq: 'monthly',
    group: 'core',
    appHref: '/?format=json',
  },

  {
    path: '/json-compare',
    title: 'Compare Two JSON Files — Structural Diff That Ignores Formatting',
    description:
      'Diff two JSON files in your browser. A structural mode compares the parsed data, so reformatting reads as unchanged instead of as every line rewritten.',
    h1: 'Compare two JSON files',
    answer:
      'Open both files and compare them side by side, as a unified diff with word-level highlighting, or structurally — where the parsed data is compared, so a reindented file reads as unchanged rather than as every line rewritten.',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'JSON compare', path: '/json-compare' },
    ],
    blocks: [
      { kind: 'cta', label: 'Compare two files', href: '/?format=json&view=diff' },
      { kind: 'heading', text: 'Why a line diff is the wrong tool for JSON', id: 'why' },
      {
        kind: 'paragraph',
        text: 'Run a text diff over two JSON files where one has been through a formatter and every line is red. Somewhere in that wall is the one value that actually changed, and the diff has given you no help finding it. The problem is that a line diff compares the text, and the text is not what you care about.',
      },
      { kind: 'heading', text: 'Three ways to compare', id: 'modes' },
      {
        kind: 'steps',
        items: [
          {
            name: 'Split',
            text: 'The two documents side by side in the editor, with changed regions aligned, unchanged stretches collapsed, and the gutters marked. Scrolling is synchronised, and next/previous jump between changes.',
          },
          {
            name: 'Unified',
            text: 'One column, additions and removals interleaved, with word-level highlighting inside lines that were edited rather than replaced — so "port 8080 became 9090" reads as two changed characters, not two changed lines. Unchanged stretches collapse to a count, and the whole thing exports as a .patch file that git apply accepts.',
          },
          {
            name: 'Structural',
            text: 'The parsed data, compared key by key. Added, removed, changed and type-changed are reported separately, each with its JSONPath. Reformatting produces no output at all, because no data changed.',
          },
        ],
      },
      { kind: 'heading', text: 'Type changes are called out separately', id: 'types' },
      {
        kind: 'paragraph',
        text: 'A field going from the string "8080" to the number 8080 is not the same kind of change as a value being edited, and it is the kind that breaks things downstream. The structural diff reports it as its own category rather than folding it in with ordinary value changes.',
      },
      { kind: 'cta', label: 'Compare two files', href: '/?format=json&view=diff' },
    ],
    faq: [
      {
        question: 'How do I compare two JSON files?',
        answer:
          'Open both files in fileviewer.dev, switch to the Diff view, and pick the second file from the "compare against" list. Choose split, unified or structural depending on whether you care about the text or the data.',
      },
      {
        question: 'How do I diff JSON while ignoring formatting?',
        answer:
          'Use the structural mode. It compares the parsed documents rather than their text, so differences in indentation, key order and whitespace produce no output — only genuine data changes are listed, each with its path.',
      },
      {
        question: 'Can I export the diff?',
        answer:
          'Yes. The unified view exports a standard .patch file with proper hunk headers, which git apply accepts — so the diff can be read by a person or applied by a tool.',
      },
      {
        question: 'Are both files uploaded to compare them?',
        answer:
          'No. Both are read and diffed in your browser. Above about a quarter of a megabyte the diff runs in a Web Worker so the interface stays responsive, but it never leaves your machine.',
      },
    ],
    related: [
      { label: 'JSON viewer', path: '/json-viewer' },
      { label: 'Validate JSON', path: '/json-validate' },
      { label: 'YAML viewer', path: '/yaml-viewer' },
    ],
    priority: 0.8,
    changefreq: 'monthly',
    group: 'core',
    appHref: '/?format=json&view=diff',
  },

  {
    path: '/json-graph',
    title: 'JSON Graph Viewer — Visualise JSON as an Interactive Diagram',
    description:
      'Draw a JSON document as an interactive node-link graph with four layouts, subgraph focus and PNG export. Rendered on canvas, in your browser.',
    h1: 'Visualise JSON as a graph',
    answer:
      'Draw a JSON document as an interactive node-link diagram: objects and arrays become hubs, values become leaves, and the key that reached each child labels its edge — with four layouts, zoom and pan, subgraph focus and PNG export.',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'JSON graph', path: '/json-graph' },
    ],
    blocks: [
      { kind: 'cta', label: 'Open the graph view', href: '/?format=json&view=graph' },
      { kind: 'heading', text: 'What a graph shows that a tree does not', id: 'why' },
      {
        kind: 'paragraph',
        text: 'A tree is the right tool for reading a document you already understand. A graph is for the moment before that — when you have inherited a payload from a system nobody documented and the question is what shape it is. Relationships, repetition and the one branch that is far deeper than the rest are all visible at a glance in a diagram and invisible in an indented list.',
      },
      { kind: 'heading', text: 'How it is drawn', id: 'how' },
      {
        kind: 'list',
        items: [
          'Force-directed layout using a Barnes-Hut quadtree, which is O(n log n) rather than the O(n²) of naive repulsion — the difference between a graph that settles and one that hangs',
          'Tree, radial and circular layouts for when the structure is genuinely hierarchical',
          'Rendered to canvas, not SVG: a thousand DOM nodes re-laying out on every pan is not a 60fps proposition',
          'Layout runs in a Web Worker above 250 nodes, with a rough pass shown immediately and refined in place',
          'Node size scales with how much each container holds, so the heavy parts of the document are visible before you read a label',
        ],
      },
      { kind: 'heading', text: 'Working with it', id: 'interaction' },
      {
        kind: 'steps',
        items: [
          {
            name: 'Filter',
            text: 'Type to keep only nodes whose label, type or value matches — and their parents, so the survivors stay connected rather than floating.',
          },
          {
            name: 'Focus a subgraph',
            text: 'Right-click a node and focus on it to hide everything except that node, everything below it, and its immediate parent.',
          },
          {
            name: 'Inspect',
            text: 'Click a node for its path, type, value and every connection, in and out. Copy the path, or send it to the query builder.',
          },
          {
            name: 'Export',
            text: 'Download the current view as a PNG, with the background filled in so it is usable outside a dark editor.',
          },
        ],
      },
      {
        kind: 'note',
        text: 'Very large documents are drawn as an explicit partial view rather than a hang: the walk is bounded by node count, depth and children per container, and the controls say "partial" when a bound was hit. A 200,000-node force layout is neither renderable nor legible, and pretending otherwise helps nobody.',
      },
      { kind: 'cta', label: 'Open the graph view', href: '/?format=json&view=graph' },
    ],
    faq: [
      {
        question: 'How do I visualise a JSON file as a graph?',
        answer:
          'Open the file in fileviewer.dev and switch to the Graph view. Objects and arrays become hub nodes, values become leaves, and each edge is labelled with the key or index that reached it. Scroll to zoom, drag to pan, click a node to inspect it.',
      },
      {
        question: 'Does it handle circular references?',
        answer:
          'Yes. A reference back to an object already on the current path is a genuine cycle and is drawn as a dashed edge to a marker node. An object referenced twice in different branches is duplication rather than a cycle, and is drawn as two ordinary nodes — the distinction most tools get wrong.',
      },
      {
        question: 'Can I export the graph as an image?',
        answer:
          'Yes, as a PNG at the current zoom and position, with the theme background filled in so the image is legible on its own.',
      },
      {
        question: 'Does it also work for YAML and XML?',
        answer:
          'Yes. Any format the app parses into a structure can be graphed. XML attributes are shown with an @ prefix so they are distinguishable from child elements.',
      },
    ],
    related: [
      { label: 'JSON viewer', path: '/json-viewer' },
      { label: 'YAML viewer', path: '/yaml-viewer' },
      { label: 'Query JSON with JSONPath', path: '/jsonpath' },
    ],
    priority: 0.8,
    changefreq: 'monthly',
    group: 'core',
    appHref: '/?format=json&view=graph',
  },

  {
    path: '/jsonpath',
    title: 'Online JSONPath Tester — Evaluate Expressions Against Your JSON',
    description:
      'Test JSONPath expressions against your own JSON with live results, a visual filter builder and a syntax reference. Nothing uploaded.',
    h1: 'JSONPath tester and query builder',
    answer:
      'Write a JSONPath expression and see the matches update as you type, against your own document — with a visual builder for filters, sorting and field selection when you would rather not write the expression by hand.',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'JSONPath', path: '/jsonpath' },
    ],
    blocks: [
      { kind: 'cta', label: 'Open the query view', href: '/?format=json&view=query' },
      { kind: 'heading', text: 'Two ways to ask', id: 'modes' },
      {
        kind: 'steps',
        items: [
          {
            name: 'Write the expression',
            text: 'The explorer evaluates as you type and lists every match with its path, its type and a preview of its value. An invalid expression is reported as a message rather than as an empty result, because half-typed expressions are the normal state while you are writing one.',
          },
          {
            name: 'Build it',
            text: 'Pick a source path, then add filters with real operators — equals, contains, greater than, between, in, matches regex, exists — plus sorting, field selection and a row limit. The field names are suggested from your own data.',
          },
        ],
      },
      { kind: 'heading', text: 'Syntax it supports', id: 'syntax' },
      {
        kind: 'table',
        caption: 'JSONPath constructs, with an example against a document of books',
        head: ['Syntax', 'Meaning', 'Example'],
        rows: [
          ['$', 'The document root', '$'],
          ['.key', 'A named child', '$.store'],
          ["['key']", 'A child whose name needs quoting', "$['first name']"],
          ['..key', 'That key at any depth', '$..price'],
          ['[n]', 'The item at index n', '$.books[0]'],
          ['[a:b]', 'A slice', '$.books[0:3]'],
          ['[*]', 'Every item', '$.books[*].title'],
          ['[?(@.k)]', 'Items that have the key', '$.books[?(@.isbn)]'],
          ['[?(@.k > n)]', 'Compare a field', '$.books[?(@.price < 10)]'],
          ['&& ||', 'Combine conditions', '$.books[?(@.price < 10 && @.inStock)]'],
        ],
      },
      { kind: 'heading', text: 'Filter expressions are not eval', id: 'safety' },
      {
        kind: 'paragraph',
        text: 'A JSONPath filter like [?(@.price > 15)] is code, and the usual way to run it is to hand the text box contents to the JavaScript engine. This evaluates filters through a restricted parser instead, so the expressions work without your typing becoming a script that runs.',
      },
      { kind: 'heading', text: 'What you can do with the results', id: 'results' },
      {
        kind: 'list',
        items: [
          'Export as JSON, or as CSV when the results are tabular',
          'Open the results as a new file to keep working with them',
          'Save a query by name, and pin the ones you use often',
          'Share a query as a link — the whole query travels in the URL, because there is no server to store it on',
          'Matching nodes light up in the graph view, so a query is also a way to point at part of a diagram',
        ],
      },
      { kind: 'cta', label: 'Open the query view', href: '/?format=json&view=query' },
    ],
    faq: [
      {
        question: 'How do I test a JSONPath expression?',
        answer:
          'Open your JSON in fileviewer.dev, switch to the Query view and open the explorer tab. Type the expression and the matches appear as you type, each with its path, type and value.',
      },
      {
        question: 'Which JSONPath syntax is supported?',
        answer:
          'The constructs jsonpath-plus supports: root, child and recursive descent, wildcards, index and slice notation, and filter expressions with comparisons and boolean operators. The built-in reference lists each one with a working example, so nothing is documented that the tool would then reject.',
      },
      {
        question: 'Can I query without writing JSONPath?',
        answer:
          'Yes. The builder gives you a source path, filter rows with real operators, sorting, field selection and a limit — with field names suggested from your own data. It produces the same results as an expression would.',
      },
      {
        question: 'Is my JSON uploaded to run the query?',
        answer:
          'No. Queries run in your browser against the document you loaded. Saved queries are stored on your device, and a shared query link carries the expression, never your data.',
      },
    ],
    related: [
      { label: 'JSON viewer', path: '/json-viewer' },
      { label: 'Visualise JSON as a graph', path: '/json-graph' },
      { label: 'Validate JSON', path: '/json-validate' },
    ],
    priority: 0.8,
    changefreq: 'monthly',
    group: 'core',
    appHref: '/?format=json&view=query',
  },
];
