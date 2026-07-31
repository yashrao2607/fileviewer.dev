import type { SeoPage } from '../../types';

/**
 * The "what is JSON" article.
 *
 * The highest-volume query in the whole set, and the one most saturated with
 * near-identical tutorials. The differentiator is not covering more syntax —
 * everyone covers the syntax — but covering the things that actually bite:
 * trailing commas, NaN, 64-bit integers, duplicate keys, and the difference
 * between JSON and a JavaScript object literal.
 */
export const JSON_TUTORIAL: SeoPage = {
  path: '/blog/json-tutorial',
  title: 'JSON Explained — Syntax, Types and the Rules That Catch People Out',
  description:
    'What JSON is, every type it has, and the six rules that cause most JSON errors: trailing commas, NaN, big integers, duplicate keys and more.',
  h1: 'JSON, explained properly',
  answer:
    'JSON is a text format for structured data with exactly six types — object, array, string, number, boolean and null — and a deliberately small grammar: no comments, no trailing commas, no dates, and no way to write Infinity or NaN.',
  readingMinutes: 9,
  article: {
    published: '2026-07-29',
    credentials:
      'Written while building fileviewer.dev, a JSON viewer — which mostly means a long education in the ways real-world JSON goes wrong.',
  },
  breadcrumb: [
    { name: 'Home', path: '/' },
    { name: 'Guides', path: '/blog' },
    { name: 'JSON explained', path: '/blog/json-tutorial' },
  ],
  blocks: [
    { kind: 'heading', text: 'What JSON is', id: 'what' },
    {
      kind: 'paragraph',
      text: 'JSON — JavaScript Object Notation — is a way of writing structured data as text. It was specified by Douglas Crockford in the early 2000s, standardised as ECMA-404 and RFC 8259, and has since become the default format for APIs, configuration and logs.',
    },
    {
      kind: 'paragraph',
      text: 'Its defining quality is what it leaves out. There is no schema, no versioning, no comments, no type system beyond six primitives, and no extensibility. That smallness is why every language can parse it and why two systems written decades apart can exchange data without negotiating anything.',
    },
    {
      kind: 'code',
      language: 'json',
      caption: 'A document using every type JSON has',
      code: `{
  "name": "Ada Lovelace",
  "age": 36,
  "active": true,
  "nickname": null,
  "languages": ["English", "French"],
  "address": {
    "city": "London",
    "postcode": "W1J 9BW"
  }
}`,
    },

    { kind: 'heading', text: 'The six types', id: 'types' },
    {
      kind: 'table',
      caption: 'Everything JSON can express',
      head: ['Type', 'Written as', 'Notes'],
      rows: [
        [
          'Object',
          '`{ "key": value }`',
          'Keys must be double-quoted strings. Order is not guaranteed to be meaningful.',
        ],
        [
          'Array',
          '`[1, 2, 3]`',
          'Ordered. May mix types, though most consumers assume it does not.',
        ],
        ['String', '`"text"`', 'Double quotes only. Unicode escapes as `\\uXXXX`.'],
        [
          'Number',
          '`42`, `-1.5`, `2e10`',
          'One numeric type. No integer/float distinction, no `NaN`, no `Infinity`.',
        ],
        ['Boolean', '`true`, `false`', 'Lower case. `True` is not valid.'],
        ['Null', '`null`', 'Lower case. Distinct from a missing key.'],
      ],
    },
    {
      kind: 'paragraph',
      text: 'Notice what is missing: no date, no binary, no decimal, no set, no reference. A date in JSON is a string by convention — usually ISO 8601 — and every consumer has to agree on that convention separately.',
    },

    { kind: 'heading', text: 'Six rules that catch people out', id: 'gotchas' },

    { kind: 'heading', text: '1. No trailing commas', id: 'trailing-commas', level: 3 },
    {
      kind: 'paragraph',
      text: 'A comma after the last element is a syntax error. This is the single most common cause of invalid JSON, because most languages that JSON resembles do allow it.',
    },
    {
      kind: 'code',
      language: 'json',
      code: `{ "a": 1, "b": 2, }   ← invalid
{ "a": 1, "b": 2 }    ← valid`,
    },

    { kind: 'heading', text: '2. No comments', id: 'comments', level: 3 },
    {
      kind: 'paragraph',
      text: 'JSON has no comment syntax, which is a frequent complaint when it is used for configuration. Crockford removed them deliberately, on the grounds that people were using them to carry parsing directives. Variants exist — JSONC, JSON5 — but a parser expecting strict JSON will reject them.',
    },

    {
      kind: 'heading',
      text: '3. Duplicate keys are legal, and dangerous',
      id: 'duplicates',
      level: 3,
    },
    {
      kind: 'paragraph',
      text: 'The specification does not forbid a repeated key; it says the behaviour is undefined. In practice almost every parser takes the last one, silently. A configuration file with `"port": 8080` near the top and `"port": 3000` near the bottom is valid JSON that does not do what its author intended.',
    },
    {
      kind: 'code',
      language: 'json',
      code: `{
  "port": 8080,
  "debug": true,
  "port": 3000
}
// Valid JSON. Most parsers give you 3000. The 8080 is simply gone.`,
    },
    {
      kind: 'note',
      text: 'Detecting this properly requires tracking object scopes: the same key in two *sibling* objects is perfectly legal and extremely common. A tool that searches the text for repeated strings will flag almost every real document.',
    },

    { kind: 'heading', text: '4. Numbers are doubles', id: 'numbers', level: 3 },
    {
      kind: 'paragraph',
      text: 'JSON has one numeric type, and most parsers map it to an IEEE 754 double. That gives exactly 53 bits of integer precision. A 64-bit database identifier does not survive the round trip.',
    },
    {
      kind: 'code',
      language: 'json',
      code: `{ "id": 9007199254740993 }

// Parsed in JavaScript, Python or most other languages:
// 9007199254740992   ← the last digit changed

// The usual fix is to send large identifiers as strings:
{ "id": "9007199254740993" }`,
    },

    { kind: 'heading', text: '5. No NaN, no Infinity', id: 'nan', level: 3 },
    {
      kind: 'paragraph',
      text: 'These are not representable. `JSON.stringify` turns them into `null` without warning, which means a serialised computation result can silently become a missing value.',
    },

    { kind: 'heading', text: '6. JSON is not a JavaScript object literal', id: 'not-js', level: 3 },
    {
      kind: 'paragraph',
      text: 'They look alike, which is the problem. JavaScript allows unquoted keys, single quotes, trailing commas, comments and functions. JSON allows none of that. Code that pastes an object literal into a `.json` file usually produces something no parser will accept.',
    },
    {
      kind: 'code',
      language: 'javascript',
      code: `// Valid JavaScript, invalid JSON:
{ name: 'Ada', greet() {}, /* comment */ }

// The JSON equivalent:
{ "name": "Ada" }`,
    },

    { kind: 'heading', text: 'Reading and writing JSON in code', id: 'code' },
    {
      kind: 'code',
      language: 'javascript',
      caption: 'JavaScript',
      code: `const data = JSON.parse(text);        // text → value; throws on invalid input
const text = JSON.stringify(data, null, 2);  // value → text, indented by 2`,
    },
    {
      kind: 'code',
      language: 'python',
      caption: 'Python',
      code: `import json

data = json.loads(text)              # text → value
text = json.dumps(data, indent=2)    # value → text`,
    },
    {
      kind: 'paragraph',
      text: 'In both, parsing throws on invalid input rather than returning a partial result — so a `try` block around the parse is not optional in anything that reads a file it did not write.',
    },

    { kind: 'heading', text: 'JSON Lines, and when to use it', id: 'jsonl' },
    {
      kind: 'paragraph',
      text: 'A large JSON array has to be fully parsed before you can read the first record. JSON Lines — one complete JSON value per line, no enclosing array — can be streamed and processed a record at a time, which is why it is the usual format for logs and data exports.',
    },
    {
      kind: 'code',
      language: 'text',
      code: `{"event":"login","user":"ada","at":"2026-07-29T09:00:00Z"}
{"event":"upload","user":"ada","bytes":1024}
{"event":"logout","user":"ada"}`,
    },

    { kind: 'heading', text: 'When JSON is the wrong choice', id: 'alternatives' },
    {
      kind: 'table',
      caption: 'What to reach for instead',
      head: ['Situation', 'Better fit', 'Why'],
      rows: [
        [
          'Configuration humans edit',
          'YAML or TOML',
          'Comments, and less punctuation to get wrong',
        ],
        ['Tabular data', 'CSV or Parquet', 'JSON repeats every key on every row'],
        ['High-volume RPC', 'Protobuf or MessagePack', 'Smaller on the wire, faster to parse'],
        ['Documents with markup', 'XML', 'Mixed content — text and elements interleaved'],
        [
          'Exact decimals (money)',
          'Strings, or a decimal format',
          'JSON numbers are binary floating point',
        ],
      ],
    },

    {
      kind: 'cta',
      label: 'Open a JSON file and look at it',
      href: '/?format=json',
      note: 'Parsed in your browser. Nothing uploaded.',
    },
  ],
  faq: [
    {
      question: 'What is JSON in simple terms?',
      answer:
        'JSON is a text format for structured data. It writes values as objects (named fields in braces), arrays (ordered lists in brackets), strings, numbers, true, false and null — and nothing else. Almost every programming language can read and write it.',
    },
    {
      question: 'Can JSON have comments?',
      answer:
        'No. The specification has no comment syntax, and a strict parser rejects a document containing one. Variants like JSONC and JSON5 add them, but they are different formats — a tool expecting JSON will not accept them. Where a comment is genuinely needed, a `"_comment"` key is the usual workaround.',
    },
    {
      question: 'Are duplicate keys allowed in JSON?',
      answer:
        'The specification does not forbid them; it leaves the behaviour undefined. In practice nearly every parser silently keeps the last occurrence, so an earlier value disappears with no error. It is legal JSON that almost never does what its author meant.',
    },
    {
      question: 'Why does my large number change when parsed?',
      answer:
        'JSON has one numeric type, and most parsers map it to a 64-bit float, giving 53 bits of integer precision. Any integer above 9,007,199,254,740,991 may be rounded. Send large identifiers as strings.',
    },
    {
      question: 'What is the difference between JSON and a JavaScript object?',
      answer:
        'JSON is text; a JavaScript object is a value in memory. JSON is also far stricter: keys must be double-quoted, only double quotes are allowed for strings, and trailing commas, comments and functions are all invalid. Most JavaScript object literals are not valid JSON.',
    },
    {
      question: 'How do I check whether my JSON is valid?',
      answer:
        'Paste it into a validator that reports the position of the error rather than only that one exists. fileviewer.dev underlines the exact character, flags duplicate keys per object scope, and can validate against a JSON Schema — all in your browser, with nothing uploaded.',
    },
  ],
  related: [
    { label: 'JSON vs YAML', path: '/blog/json-vs-yaml' },
    { label: 'How to view a JSON file', path: '/blog/how-to-view-json-files' },
    { label: 'How to validate JSON', path: '/blog/how-to-validate-json' },
    { label: 'JSON viewer', path: '/json-viewer' },
    { label: 'Validate JSON', path: '/json-validate' },
  ],
  priority: 0.7,
  changefreq: 'yearly',
  group: 'blog',
  appHref: '/?format=json',
};
