import { CONVERSION_PAIR_COUNT, DEFAULT_MAX_FILE_SIZE_MB } from '../site';
import type { SeoPage } from '../types';

interface FormatSpec {
  slug: string;
  label: string;
  extensions: string;
  title: string;
  description: string;
  h1: string;
  answer: string;
  /** Why someone opens this format, in their words. */
  audience: string;
  views: { name: string; text: string }[];
  useCases: { name: string; text: string }[];
  /** What the app checks that a plain text editor would not. */
  validation: string[];
  faq: { question: string; answer: string }[];
  appHref: string;
  related: { label: string; path: string }[];
}

/**
 * The five format landing pages.
 *
 * Each one answers a real question a search brings someone to — "how do I look
 * at this file" — and then says what this tool does that a text editor does
 * not. Nothing here claims a capability the app lacks; the file-size ceiling
 * and the conversion count are read from the same constants the app uses.
 */
const SPECS: FormatSpec[] = [
  {
    slug: 'json-viewer',
    label: 'JSON',
    extensions: '.json, .jsonc, .json5, .geojson, .ndjson',
    title: 'Online JSON Viewer — Tree, Table & Graph Views, Nothing Uploaded',
    description:
      'View and explore JSON files in your browser. Tree, table, graph and code views, JSONPath queries and schema validation. Nothing is uploaded.',
    h1: 'Online JSON viewer',
    answer:
      'Open a JSON file in your browser and read it as a collapsible tree, a sortable table, an interactive graph or formatted code — the file is parsed on your own machine and never uploaded anywhere.',
    audience:
      'Most JSON arrives as one unreadable line: an API response pasted from a terminal, a config file a tool generated, a log line from production. A text editor will show it to you, but it will not tell you which bracket is unbalanced on line 400, or let you collapse the part you do not care about.',
    views: [
      {
        name: 'Tree',
        text: 'Every object and array becomes a branch you can collapse. Child counts and value types are shown inline, so the shape of a large document is visible without scrolling through it. Arrow keys move between nodes, and any node’s path can be copied as dot notation, bracket notation or JSONPath.',
      },
      {
        name: 'Table',
        text: 'An array of objects becomes a spreadsheet with inferred column types. Sort on any column, filter globally or per column, resize what you need to read and copy the result back out as CSV.',
      },
      {
        name: 'Graph',
        text: 'The document is drawn as a node-link diagram on a canvas. Objects and arrays become hubs, values become leaves, and the key that reached each child labels its edge. Force-directed, tree, radial and circular layouts; click a node to inspect it, or focus on its subgraph to hide everything else.',
      },
      {
        name: 'Code',
        text: 'The full Monaco editor — the one from VS Code — with folding, find and replace, and errors underlined where they occur rather than reported as a line number at the bottom.',
      },
      {
        name: 'Query',
        text: 'A JSONPath builder with filters, sorting and field projection, plus a live expression explorer that evaluates as you type. Results export as JSON or CSV.',
      },
      {
        name: 'Chart',
        text: 'Any array of records can be plotted as bars, lines, areas, a scatter plot or a pie, with the axis and series chosen for you and summary statistics for each column.',
      },
    ],
    useCases: [
      {
        name: 'Reading an API response',
        text: 'Paste the response body and switch to the tree. Collapse the envelope, expand the one field you are debugging, and copy its JSONPath straight into your test.',
      },
      {
        name: 'Checking a config file',
        text: 'Duplicate keys are legal JSON and silently take the last value. The viewer flags them, scope-aware, so a key repeated in two sibling objects is not reported while a genuine duplicate is.',
      },
      {
        name: 'Making sense of exported data',
        text: 'An export that is an array of records opens as a table you can sort and filter, and as a chart if the numbers are what you are after.',
      },
      {
        name: 'Comparing two versions',
        text: 'Open both files and use the structural diff, which compares the parsed data rather than the text — so a reformatted file reads as unchanged instead of as every line rewritten.',
      },
    ],
    validation: [
      'Syntax errors underlined at the exact character, with the reason in a hover',
      'Duplicate keys, detected per object scope rather than by a naive text search',
      'Optional JSON Schema validation, draft-06 through draft 2020-12',
      'Automatic repair of trailing commas and unquoted keys, always labelled as a repair rather than applied silently',
    ],
    faq: [
      {
        question: 'How do I view a JSON file online for free?',
        answer:
          'Open fileviewer.dev, then drag a .json file onto the page or paste JSON text into the editor. The file is parsed by your browser and shown as a tree, a table, a graph or formatted code. There is no signup and nothing to install.',
      },
      {
        question: 'Is it safe to open a JSON file in an online viewer?',
        answer:
          'It depends entirely on whether the tool uploads your file. fileviewer.dev does not: the file is read by your browser with the File API and parsed in a Web Worker on your own machine. No request carries your file content, which you can confirm in your browser’s network panel, or by switching off the network and using the app anyway.',
      },
      {
        question: 'What is the largest JSON file I can open?',
        answer: `The default ceiling is ${DEFAULT_MAX_FILE_SIZE_MB} MB, adjustable in Settings up to 500 MB. Above roughly 2 MB the editor progressively drops features it cannot afford — the minimap first, then syntax highlighting — so a large file still scrolls smoothly instead of freezing the tab.`,
      },
      {
        question: 'Can I convert JSON to another format?',
        answer: `Yes. JSON converts to YAML, XML, CSV and Markdown, and each conversion reports what it could not carry across — for example that CSV has no way to express a nested object, so nested values are serialised as JSON text in the cell.`,
      },
      {
        question: 'Does it work offline?',
        answer:
          'Yes. fileviewer.dev installs as a progressive web app and works with no network connection, because nothing it does requires a server.',
      },
    ],
    appHref: '/?format=json',
    related: [
      { label: 'Convert JSON to YAML', path: '/json-to-yaml' },
      { label: 'Convert JSON to CSV', path: '/json-to-csv' },
      { label: 'Validate JSON', path: '/json-validate' },
      { label: 'Compare two JSON files', path: '/json-compare' },
      { label: 'Visualise JSON as a graph', path: '/json-graph' },
      { label: 'Query JSON with JSONPath', path: '/jsonpath' },
      { label: 'JSONPath syntax guide', path: '/blog/jsonpath-guide' },
      { label: 'Format and beautify JSON', path: '/json-formatter' },
      { label: 'Generate TypeScript types from JSON', path: '/json-to-typescript' },
    ],
  },

  {
    slug: 'yaml-viewer',
    label: 'YAML',
    extensions: '.yaml, .yml',
    title: 'Online YAML Viewer — Tree View, Anchors and Kubernetes Manifests',
    description:
      'Read YAML in your browser as a tree or formatted code, with anchors resolved and indentation problems flagged. Nothing is uploaded.',
    h1: 'Online YAML viewer',
    answer:
      'Open a YAML file in your browser and read it as a collapsible tree or as formatted code, with anchors resolved, indentation mistakes flagged and nothing uploaded to a server.',
    audience:
      'YAML is written by people and read by machines, and the gap between those two is where the bugs live. A manifest that is one space out of alignment is still valid YAML — it just means something different from what you meant. Seeing the parsed structure, rather than the text you typed, is how you catch that.',
    views: [
      {
        name: 'Tree',
        text: 'The parsed document, not the source. Anchors and aliases are already resolved, so you see the values a tool will actually receive rather than the references you wrote.',
      },
      {
        name: 'Code',
        text: 'Monaco with YAML syntax highlighting, folding by indentation, and anchors and aliases picked out so they are visible at a glance.',
      },
      {
        name: 'Graph',
        text: 'The document as a node-link diagram, which makes a deeply nested manifest legible in a way that indentation alone does not.',
      },
      {
        name: 'Schema',
        text: 'Validate a YAML document against a JSON Schema — the same schema your CI uses — with errors underlined in the source.',
      },
    ],
    useCases: [
      {
        name: 'Kubernetes manifests',
        text: 'Check what a manifest resolves to before applying it. The tree shows the merged result of your anchors, which is what the cluster will see.',
      },
      {
        name: 'CI pipeline definitions',
        text: 'GitHub Actions, GitLab CI and CircleCI configs nest deeply. Collapse the jobs you are not debugging and read the one you are.',
      },
      {
        name: 'Docker Compose',
        text: 'Convert a Compose file to JSON to feed a tool that expects it, or compare two versions structurally to see what actually changed between them.',
      },
      {
        name: 'Application config',
        text: 'Spot the mixed tabs and spaces, the alias pointing at an anchor that no longer exists, and the key that is silently a string when you meant a number.',
      },
    ],
    validation: [
      'Parse errors reported at the line and column where they occur',
      'Mixed tab and space indentation, which YAML forbids and many editors hide',
      'Aliases pointing at anchors that are never defined',
      'Optional JSON Schema validation against the parsed document',
    ],
    faq: [
      {
        question: 'How do I view a YAML file online?',
        answer:
          'Open fileviewer.dev and drop a .yaml or .yml file onto the page, or paste YAML text. It is parsed in your browser and shown as a tree with anchors resolved, or as syntax-highlighted code.',
      },
      {
        question: 'Does the viewer resolve YAML anchors and aliases?',
        answer:
          'Yes. The tree and graph views show the parsed document, so anchors are already expanded to their values — which is what a tool consuming the file will see. Converting to JSON expands them permanently, and the conversion says so.',
      },
      {
        question: 'Can I use it for Kubernetes manifests?',
        answer:
          'Yes. Multi-document manifests, deep nesting and anchor-heavy Helm output all parse. You can also validate a manifest against a JSON Schema and see the errors underlined in the source.',
      },
      {
        question: 'Is my YAML uploaded anywhere?',
        answer:
          'No. Parsing happens in your browser. Nothing about the file is sent anywhere, which matters more for YAML than for most formats — configuration files are exactly where credentials tend to sit.',
      },
      {
        question: 'Can I convert YAML to JSON?',
        answer:
          'Yes, and that pair is lossless for the data: anchors are expanded and comments are dropped, but every value survives. The conversion panel states that explicitly before you run it.',
      },
    ],
    appHref: '/?format=yaml',
    related: [
      { label: 'Convert YAML to JSON', path: '/yaml-to-json' },
      { label: 'Convert JSON to YAML', path: '/json-to-yaml' },
      { label: 'JSON viewer', path: '/json-viewer' },
      { label: 'Compare two files', path: '/json-compare' },
    ],
  },

  {
    slug: 'xml-viewer',
    label: 'XML',
    extensions: '.xml, .xsd, .xsl, .rss, .atom, .plist',
    title: 'Online XML Viewer — Tree View, XPath Paths and Well-Formedness',
    description:
      'Read XML in your browser as a collapsible tree with attributes and namespaces intact, and copy any node as an XPath. Nothing is uploaded.',
    h1: 'Online XML viewer',
    answer:
      'Open an XML file in your browser and read it as a collapsible tree with attributes and namespaces intact, copy any node as an XPath, and see exactly where a tag fails to balance — all without uploading the file.',
    audience:
      'XML documents are usually large, usually machine-generated, and usually the thing standing between you and an integration that will not work. What you need is to find one element in a hundred thousand and know its exact path.',
    views: [
      {
        name: 'Tree',
        text: 'Elements, attributes and text nodes as a navigable tree. Attributes are distinguished from child elements rather than flattened together, and any node’s XPath can be copied in one keystroke.',
      },
      {
        name: 'Code',
        text: 'Monaco with XML highlighting, tag folding, and auto-indent that understands an unclosed tag.',
      },
      {
        name: 'Graph',
        text: 'The document structure as a diagram — useful for a schema or a deeply nested SOAP envelope, where indentation alone stops conveying shape.',
      },
    ],
    useCases: [
      {
        name: 'Debugging an API integration',
        text: 'Find the element the other system is complaining about, copy its XPath, and paste it straight into your extraction code.',
      },
      {
        name: 'Reading a feed',
        text: 'RSS and Atom feeds open as a tree, and convert to JSON if that is what your code wants.',
      },
      {
        name: 'Inspecting a config or manifest',
        text: 'Android manifests, Maven POMs, .NET config files and plists all parse, with attributes clearly separated from elements.',
      },
      {
        name: 'Checking well-formedness',
        text: 'Tag balance and root-element count are checked, skipping comments, CDATA and processing instructions rather than being confused by them.',
      },
    ],
    validation: [
      'Parse errors located at the offending line and column',
      'Unbalanced or mismatched tags, ignoring comments and CDATA',
      'More than one root element, which is well-formedness rather than a style preference',
      'Attribute duplication within an element',
    ],
    faq: [
      {
        question: 'How do I open an XML file online?',
        answer:
          'Open fileviewer.dev and drop a .xml file onto the page, or paste XML text. It is parsed in your browser and shown as a collapsible tree with attributes and namespaces preserved.',
      },
      {
        question: 'Can I get the XPath of an element?',
        answer:
          'Yes. Select any node in the tree and copy its path as XPath — or as dot, bracket or JSONPath notation if you are working with the converted JSON instead.',
      },
      {
        question: 'Does it check that my XML is well-formed?',
        answer:
          'Yes. Parse errors are underlined where they occur, and the viewer separately checks tag balance and that the document has exactly one root, skipping comments, CDATA sections and processing instructions.',
      },
      {
        question: 'Can I convert XML to JSON?',
        answer:
          'Yes. Attributes are folded into the same namespace as elements with an `@_` prefix, which the conversion panel tells you before you run it, because it is the one thing that surprises people about XML-to-JSON.',
      },
      {
        question: 'Is my XML sent to a server?',
        answer: 'No. The file is read and parsed by your browser. Nothing leaves your device.',
      },
    ],
    appHref: '/?format=xml',
    related: [
      { label: 'Convert XML to JSON', path: '/xml-to-json' },
      { label: 'Convert JSON to XML', path: '/json-to-xml' },
      { label: 'JSON viewer', path: '/json-viewer' },
    ],
  },

  {
    slug: 'csv-viewer',
    label: 'CSV',
    extensions: '.csv, .tsv, .psv',
    title: 'Online CSV Viewer — Sort, Filter and Chart, Without a Spreadsheet',
    description:
      'Open a CSV in your browser as a sortable, filterable table with inferred column types, and chart it in one click. Nothing is uploaded.',
    h1: 'Online CSV viewer',
    answer:
      'Open a CSV file in your browser as a sortable, filterable table with column types inferred for you, chart any numeric column in one click, and never upload the file to do it.',
    audience:
      'Opening a CSV in a spreadsheet is a decision you sometimes regret: it reformats your dates, strips leading zeros from your identifiers, and turns anything resembling a number into one. A viewer that shows you the file as it is has its uses.',
    views: [
      {
        name: 'Table',
        text: 'The whole file, virtualised so a hundred thousand rows scroll as smoothly as ten. Column types are inferred and shown, sorting is per column, filtering is global or per column, and selected rows copy back out as CSV.',
      },
      {
        name: 'Chart',
        text: 'Bar, line, area, scatter and pie over any numeric columns, with a category axis chosen for you. Above 500 rows the data is sampled evenly rather than truncated, so the shape of the series survives. Column statistics — count, min, max, mean, median, sum — sit below the chart.',
      },
      {
        name: 'Code',
        text: 'The raw text, with a CSV syntax mode that separates the header row from the data and flags a quote that is never closed.',
      },
    ],
    useCases: [
      {
        name: 'Checking an export before you use it',
        text: 'Ragged rows, an unterminated quote spanning half the file, a delimiter that is actually a semicolon — all visible immediately rather than after the import fails.',
      },
      {
        name: 'Answering one question about the data',
        text: 'Sort by the column you care about, filter to the rows that matter, read the answer, close the tab. No spreadsheet, no import wizard.',
      },
      {
        name: 'Seeing the shape of it',
        text: 'Switch to the chart view and the numeric columns are plotted without configuration. Change the axis or series if the guess was wrong.',
      },
      {
        name: 'Converting it',
        text: 'CSV becomes JSON for an API, YAML for a config, or a Markdown table for a document.',
      },
    ],
    validation: [
      'Rows whose column count does not match the header',
      'Quoted fields that are never closed, including ones spanning newlines',
      'Delimiter detection reported as advisory rather than treated as an error, since a single-column file has no delimiter to find',
    ],
    faq: [
      {
        question: 'How do I open a CSV file online without Excel?',
        answer:
          'Open fileviewer.dev and drop the .csv file onto the page. It opens as a sortable, filterable table in your browser. Nothing is uploaded, and nothing about the data is reformatted the way a spreadsheet import would reformat it.',
      },
      {
        question: 'Will it change my data like a spreadsheet does?',
        answer:
          'No. Values are displayed as they appear in the file. Leading zeros survive, long numbers are not rounded into scientific notation, and dates are not reinterpreted. Column types are inferred for sorting, but the underlying text is what you see.',
      },
      {
        question: 'How large a CSV can it open?',
        answer: `The default ceiling is ${DEFAULT_MAX_FILE_SIZE_MB} MB, adjustable up to 500 MB in Settings. The table is virtualised, so the row count is not the constraint — only the file size is.`,
      },
      {
        question: 'Can I chart a CSV without a spreadsheet?',
        answer:
          'Yes. Switch to the chart view and the numeric columns are plotted immediately, with a category axis chosen automatically. Bar, line, area, scatter and pie are available, and the chart exports as SVG.',
      },
      {
        question: 'Does it handle tab-separated and semicolon-separated files?',
        answer:
          'Yes. The delimiter is detected from the content, and .tsv and .psv files are recognised by extension as well.',
      },
    ],
    appHref: '/?format=csv',
    related: [
      { label: 'Convert CSV to JSON', path: '/csv-to-json' },
      { label: 'Convert JSON to CSV', path: '/json-to-csv' },
      { label: 'Chart a CSV file', path: '/csv-to-chart' },
      { label: 'JSON viewer', path: '/json-viewer' },
    ],
  },

  {
    slug: 'markdown-editor',
    label: 'Markdown',
    extensions: '.md, .markdown, .mdown, .mkd',
    title: 'Online Markdown Editor — Live Preview, GFM, Maths and Mermaid',
    description:
      'Write Markdown in your browser with a live preview, GitHub-flavoured tables and task lists, LaTeX maths and Mermaid diagrams. Nothing is uploaded.',
    h1: 'Online Markdown editor and preview',
    answer:
      'Write or paste Markdown in your browser and see it rendered live, with GitHub-flavoured tables and task lists, LaTeX maths, syntax-highlighted code and Mermaid diagrams — all rendered on your own machine.',
    audience:
      'Most Markdown previews stop at headings and bold text. The ones that matter — a table that has to line up, a formula, an architecture diagram — are exactly the ones a basic preview gets wrong, so you end up pushing a commit to find out how it looks.',
    views: [
      {
        name: 'Preview',
        text: 'GitHub-flavoured Markdown: tables, task lists, strikethrough and autolinks. LaTeX maths through KaTeX, code blocks highlighted by language, a generated table of contents, and heading anchors so any section can be linked.',
      },
      {
        name: 'Mermaid diagrams',
        text: 'A ```mermaid fence is drawn as a diagram rather than shown as source — flowcharts, sequence diagrams, class diagrams, state machines, Gantt charts and more. Diagrams follow the app’s theme, download as SVG, and a syntax error is reported inline without breaking the rest of the document.',
      },
      {
        name: 'Code',
        text: 'Monaco with Markdown highlighting and folding, so a long document stays navigable while you edit it.',
      },
    ],
    useCases: [
      {
        name: 'Checking a README before you push',
        text: 'The preview renders what GitHub renders, including the table you are not sure about and the badge row at the top.',
      },
      {
        name: 'Drafting documentation',
        text: 'The table of contents updates as you write, and every heading gets a stable anchor you can link to.',
      },
      {
        name: 'Drawing an architecture diagram',
        text: 'Write it as Mermaid, see it drawn, download the SVG. No diagramming tool, no account, no image to keep in sync with the text.',
      },
      {
        name: 'Converting a table',
        text: 'A Markdown table converts to CSV or JSON when you need the data rather than the document.',
      },
    ],
    validation: [
      'Unterminated code fences',
      'Front matter that is not valid YAML',
      'Raw HTML is sanitised through an allow-list before rendering, so a document containing a script tag renders inert',
    ],
    faq: [
      {
        question: 'Is there a free online Markdown editor with live preview?',
        answer:
          'Yes. fileviewer.dev renders Markdown as you type, with GitHub-flavoured tables and task lists, LaTeX maths, highlighted code and Mermaid diagrams. It is free, needs no account, and renders everything in your browser.',
      },
      {
        question: 'Does it support Mermaid diagrams?',
        answer:
          'Yes. A fenced block marked `mermaid` is rendered as a diagram — flowcharts, sequence and class diagrams, state machines, Gantt charts, and the rest of Mermaid’s types. Diagrams follow the current theme and download as SVG. A diagram with a syntax error reports it inline and leaves the rest of the document rendered.',
      },
      {
        question: 'Does it support LaTeX maths?',
        answer:
          'Yes, through KaTeX. Inline maths uses single dollar signs and display maths uses double, the same as on GitHub.',
      },
      {
        question: 'Is raw HTML in my Markdown safe to render?',
        answer:
          'It is sanitised before it reaches the page. Raw HTML is parsed into nodes and then filtered through an allow-list, so tags and attributes that are not explicitly permitted — script elements, event handlers, javascript: URLs — cannot render. Details and summary elements, and the tags KaTeX needs, are permitted because documents genuinely use them.',
      },
      {
        question: 'Is my document uploaded anywhere?',
        answer:
          'No. Rendering happens entirely in your browser, including the Mermaid diagrams. Nothing is sent anywhere, and the editor works offline.',
      },
    ],
    appHref: '/?format=markdown',
    related: [
      { label: 'JSON viewer', path: '/json-viewer' },
      { label: 'Convert JSON to Markdown', path: '/json-to-markdown' },
      { label: 'CSV viewer', path: '/csv-viewer' },
    ],
  },
];

function buildPage(spec: FormatSpec): SeoPage {
  return {
    path: `/${spec.slug}`,
    title: spec.title,
    description: spec.description,
    h1: spec.h1,
    answer: spec.answer,
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: `${spec.label} viewer`, path: `/${spec.slug}` },
    ],
    blocks: [
      {
        kind: 'cta',
        label: `Open the ${spec.label} viewer`,
        href: spec.appHref,
        note: 'No signup. Nothing uploaded.',
      },
      { kind: 'heading', text: `Why a viewer rather than a text editor`, id: 'why' },
      { kind: 'paragraph', text: spec.audience },
      { kind: 'heading', text: `Ways to read a ${spec.label} file`, id: 'views' },
      { kind: 'steps', items: spec.views },
      { kind: 'heading', text: 'What people use it for', id: 'use-cases' },
      { kind: 'steps', items: spec.useCases },
      { kind: 'heading', text: `What it checks in your ${spec.label}`, id: 'validation' },
      { kind: 'list', items: spec.validation },
      { kind: 'heading', text: 'Privacy', id: 'privacy' },
      {
        kind: 'paragraph',
        text: `The file is read by your browser and parsed on your own machine. No request carries its contents — you can confirm that in your browser's network panel, or by disconnecting from the network and using the app anyway. There is no account, and nothing is stored on a server because there is no server.`,
      },
      { kind: 'heading', text: 'File types it opens', id: 'file-types' },
      {
        kind: 'paragraph',
        text: `${spec.extensions} — and any file you paste, whatever its name. Up to ${DEFAULT_MAX_FILE_SIZE_MB} MB by default, adjustable to 500 MB in Settings.`,
      },
      {
        kind: 'note',
        text: `${spec.label} is one of five formats the app reads, and converts to any of the other four — ${CONVERSION_PAIR_COUNT} ordered pairs in all, each reporting what it could not carry across.`,
      },
      { kind: 'cta', label: `Open the ${spec.label} viewer`, href: spec.appHref },
    ],
    faq: spec.faq,
    related: spec.related,
    priority: 0.9,
    changefreq: 'weekly',
    group: 'core',
    appHref: spec.appHref,
  };
}

export const FORMAT_PAGES: SeoPage[] = SPECS.map(buildPage);
