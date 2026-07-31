import type { SeoPage } from '../types';

/**
 * The remaining capabilities people search for by name.
 *
 * "JSON formatter" alone outweighs several of the conversion queries combined,
 * and "JSON to TypeScript" is a distinct job people go looking for a tool to
 * do. Each of these is a real feature of the app rather than a page invented
 * to catch a query.
 */
export const EXTRA_TOOL_PAGES: SeoPage[] = [
  {
    path: '/json-formatter',
    title: 'Online JSON Formatter and Beautifier — Format, Minify, Repair',
    description:
      'Format minified JSON into readable, indented text, minify it again, or repair the near-miss syntax errors. Runs in your browser.',
    h1: 'JSON formatter and beautifier',
    answer:
      'Paste minified JSON and get it back indented and readable, minify it again when you need it small, or repair the near-misses — trailing commas, unquoted keys — with the repair reported rather than applied silently.',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'JSON formatter', path: '/json-formatter' },
    ],
    blocks: [
      {
        kind: 'cta',
        label: 'Format JSON',
        href: '/?format=json',
        note: 'Nothing uploaded. No signup.',
      },
      { kind: 'heading', text: 'Format, minify, repair', id: 'what' },
      {
        kind: 'steps',
        items: [
          {
            name: 'Format',
            text: 'One long line becomes indented, readable text. Indentation follows your tab-size setting, and the transform goes through the editor’s undo stack so one Ctrl+Z puts it back exactly as it was.',
          },
          {
            name: 'Minify',
            text: 'Every byte of insignificant whitespace removed, for when the JSON is going into a request body or an environment variable.',
          },
          {
            name: 'Repair',
            text: 'Trailing commas, unquoted keys, single-quoted strings and comments are all things JSON forbids and people write anyway. Repair fixes them and tells you what it changed — "removed 2 trailing commas" — rather than quietly rewriting your file.',
          },
        ],
      },
      { kind: 'heading', text: 'Formatting does not change your data', id: 'safety' },
      {
        kind: 'paragraph',
        text: 'It only changes whitespace between tokens. Values, key order and types are untouched, so a formatted file is byte-for-byte equivalent to a parser. Repair is different — it changes the text so that it parses — which is why it is a separate action that reports itself.',
      },
      { kind: 'heading', text: 'Very large files', id: 'large' },
      {
        kind: 'paragraph',
        text: 'Above roughly 2 MB the editor drops features it cannot afford at that size — the minimap first, then syntax highlighting — so formatting a large file leaves you with something that still scrolls. Beyond a few hundred megabytes, `jq .` on the command line is the better tool, because it streams instead of holding the document in memory.',
      },
      { kind: 'cta', label: 'Format JSON', href: '/?format=json' },
    ],
    faq: [
      {
        question: 'How do I format JSON online?',
        answer:
          'Paste it into fileviewer.dev or drop the file onto the page, then use Format from the toolbar or the command palette. The document is re-indented in place, and Ctrl+Z reverts the whole transform in one step.',
      },
      {
        question: 'Does formatting change my data?',
        answer:
          'No. Formatting only alters whitespace between tokens — values, types and key order are untouched. Repair is a separate action, because it does change the text, and it always reports what it changed.',
      },
      {
        question: 'Can it fix invalid JSON?',
        answer:
          'It can fix the near-misses: trailing commas, unquoted keys, single-quoted strings and comments. It reports each repair rather than applying it silently. Something genuinely malformed — a truncated file, a missing brace deep in a structure — needs a person, and the error is underlined at the position where the parser gave up.',
      },
      {
        question: 'Is my JSON uploaded to be formatted?',
        answer:
          'No. Formatting, minifying and repairing all happen in your browser. Nothing is transmitted, which you can confirm by using the tool with your network disconnected.',
      },
    ],
    related: [
      { label: 'JSON viewer', path: '/json-viewer' },
      { label: 'Validate JSON', path: '/json-validate' },
      { label: 'JSON explained', path: '/blog/json-tutorial' },
    ],
    priority: 0.8,
    changefreq: 'monthly',
    group: 'core',
    appHref: '/?format=json',
  },

  {
    path: '/json-to-typescript',
    title: 'JSON to TypeScript — Generate Interfaces From a Sample Payload',
    description:
      'Turn a JSON payload into TypeScript interfaces, or Go structs, Rust structs, Python dataclasses and JSON Schema. Runs in your browser.',
    h1: 'Generate TypeScript from JSON',
    answer:
      'Paste a JSON payload and get TypeScript interfaces describing it — with nested objects hoisted into named types rather than inlined — plus Go, Rust, Python and JSON Schema from the same inference.',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'JSON to TypeScript', path: '/json-to-typescript' },
    ],
    blocks: [
      { kind: 'cta', label: 'Generate types from JSON', href: '/?format=json' },
      { kind: 'heading', text: 'What the inference does', id: 'how' },
      {
        kind: 'paragraph',
        text: 'It walks a sample and describes what it finds: types for each field, optionality where a key is missing from some elements of an array, and unions where a field holds more than one type across samples. Nested objects become named interfaces rather than being inlined, which is the difference between output you can use and output you have to rewrite.',
      },
      {
        kind: 'code',
        language: 'json',
        caption: 'Input',
        code: `{
  "id": 1,
  "name": "Ada",
  "address": { "city": "London", "postcode": "W1J 9BW" },
  "tags": ["engineer", "mathematician"]
}`,
      },
      {
        kind: 'code',
        language: 'typescript',
        caption: 'Output',
        code: `interface Address {
  city: string;
  postcode: string;
}

interface Root {
  id: number;
  name: string;
  address: Address;
  tags: string[];
}`,
      },
      { kind: 'heading', text: 'Other targets', id: 'targets' },
      {
        kind: 'list',
        items: [
          '**TypeScript** — interfaces, with nested types hoisted and named',
          '**Go** — structs with `json:` tags',
          '**Rust** — structs with serde derives',
          '**Python** — dataclasses with type hints',
          '**JSON Schema** — draft 2020-12, for validation rather than code',
        ],
      },
      { kind: 'heading', text: 'What inference cannot know', id: 'limits' },
      {
        kind: 'paragraph',
        text: 'It describes the sample, not the contract. A field that happens to be present in your one example is marked required; a field that is null in the sample cannot be typed beyond null; and a date is a string, because in JSON it is. Treat the output as a first draft that saves you the typing, not as a specification.',
      },
      {
        kind: 'note',
        text: 'Give it the largest and most varied sample you have. Inference over a single record produces a type that fits that record; inference over fifty produces one that fits your data.',
      },
      { kind: 'cta', label: 'Generate types from JSON', href: '/?format=json' },
    ],
    faq: [
      {
        question: 'How do I convert JSON to a TypeScript interface?',
        answer:
          'Open the JSON in fileviewer.dev and run "Generate TypeScript types" from the command palette. The types are inferred from the document and downloaded as a `.ts` file, with nested objects hoisted into their own named interfaces.',
      },
      {
        question: 'Can it generate Go structs or Python types too?',
        answer:
          'Yes. The same inference pass drives TypeScript interfaces, Go structs with json tags, Rust structs with serde derives, Python dataclasses, and a JSON Schema.',
      },
      {
        question: 'Are the generated types accurate?',
        answer:
          'They describe the sample you gave it, which is not the same as describing your API. Every key present is marked required, a null field cannot be typed further, and a date is a string. Use a large, varied sample and treat the result as a starting point.',
      },
      {
        question: 'Is my JSON uploaded to generate the types?',
        answer:
          'No. Inference and code generation run entirely in your browser — useful, since the payloads people most want to type are usually from an internal API.',
      },
    ],
    related: [
      { label: 'JSON viewer', path: '/json-viewer' },
      { label: 'Validate JSON', path: '/json-validate' },
      { label: 'JSON explained', path: '/blog/json-tutorial' },
    ],
    priority: 0.8,
    changefreq: 'monthly',
    group: 'core',
    appHref: '/?format=json',
  },

  {
    path: '/csv-to-chart',
    title: 'Chart a CSV Online — Bar, Line, Pie and Scatter, No Spreadsheet',
    description:
      'Plot a CSV in your browser: bar, line, area, scatter and pie, with the axis chosen for you and per-column statistics. Nothing uploaded.',
    h1: 'Chart a CSV file',
    answer:
      'Drop a CSV in and see it plotted immediately — the category axis and the numeric series are chosen for you, and you can switch between bar, line, area, scatter and pie without configuring anything first.',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'Chart a CSV', path: '/csv-to-chart' },
    ],
    blocks: [
      {
        kind: 'cta',
        label: 'Chart a CSV',
        href: '/?format=csv&view=chart',
        note: 'Nothing uploaded.',
      },
      { kind: 'heading', text: 'It opens on a chart, not a form', id: 'why' },
      {
        kind: 'paragraph',
        text: 'The first non-numeric column is almost always the label — a name, a date, an identifier — and the numeric columns are what you came to look at. That guess is right often enough that the chart is drawn before you touch anything, and the controls are there to correct it rather than to make it.',
      },
      { kind: 'heading', text: 'Chart types', id: 'types' },
      {
        kind: 'list',
        items: [
          '**Bar** — comparing categories',
          '**Line** — a series over time, chosen automatically when the category column is a date',
          '**Area** — the same, with stacking when you want the total as well as the parts',
          '**Scatter** — the relationship between two numeric columns',
          '**Pie** — share of a total, with repeated categories summed rather than drawn twice',
        ],
      },
      { kind: 'heading', text: 'Large files are sampled, not truncated', id: 'sampling' },
      {
        kind: 'paragraph',
        text: 'Above 500 rows the data is sampled at an even stride. Drawing the first 500 rows of a year of daily readings would show you five months and call it the year — an even sample keeps the shape of the series, and the header says the chart is sampled so you know what you are looking at.',
      },
      { kind: 'heading', text: 'Statistics under the chart', id: 'stats' },
      {
        kind: 'paragraph',
        text: 'Count, minimum, maximum, mean, median and sum for every plotted column — the numbers you would otherwise open a spreadsheet to get.',
      },
      { kind: 'cta', label: 'Chart a CSV', href: '/?format=csv&view=chart' },
    ],
    faq: [
      {
        question: 'How do I chart a CSV without Excel?',
        answer:
          'Drop the CSV onto fileviewer.dev and switch to the Chart view. The numeric columns are plotted immediately with a category axis chosen automatically, and you can change the chart type, the axis or the series from the toolbar.',
      },
      {
        question: 'Can I chart JSON as well as CSV?',
        answer:
          'Yes — any list of records with at least one numeric field can be charted, whether it came from CSV, JSON or YAML.',
      },
      {
        question: 'What happens with a very large CSV?',
        answer:
          'Above 500 rows the chart samples at an even stride rather than truncating, so the shape of the series is preserved, and the toolbar says the data is sampled. The statistics below the chart are computed over every row, not just the sampled ones.',
      },
      {
        question: 'Can I export the chart?',
        answer:
          'Yes, as an SVG. The colours are resolved from the active theme when it is exported, so the file looks the same outside the app as it did inside it.',
      },
    ],
    related: [
      { label: 'CSV viewer', path: '/csv-viewer' },
      { label: 'Convert CSV to JSON', path: '/csv-to-json' },
      { label: 'Converting CSV to JSON', path: '/blog/csv-to-json-guide' },
    ],
    priority: 0.7,
    changefreq: 'monthly',
    group: 'core',
    appHref: '/?format=csv&view=chart',
  },
];
