import type { SeoPage } from '../../types';

/**
 * The YAML syntax article.
 *
 * `/blog/json-vs-yaml` argues about *which* format to use and mentions two of
 * YAML’s traps in passing. This one is the mechanics: block scalars, anchors,
 * multiple documents, and the indentation rules that account for most of the
 * time people lose to YAML. Kept deliberately separate so neither page has to
 * hedge — the comparison stays an argument, and this stays a reference.
 */
export const YAML_TUTORIAL: SeoPage = {
  path: '/blog/yaml-tutorial',
  title: 'YAML Tutorial — Syntax, Anchors, Block Scalars and the Traps',
  description:
    'YAML syntax from the ground up: indentation rules, block scalars, anchors and aliases, multi-document files, and the type coercion that bites.',
  h1: 'YAML, from the syntax up',
  answer:
    'YAML is an indentation-based format for data that humans write by hand. Every JSON document is already valid YAML; what YAML adds is comments, multi-line strings, references between values, and a type system that guesses — which is where almost every YAML bug comes from.',
  readingMinutes: 11,
  article: {
    published: '2026-08-31',
    credentials:
      'Written while building a parser-backed YAML viewer, so every trap below is one that produced a real support question rather than a hypothetical.',
  },
  breadcrumb: [
    { name: 'Home', path: '/' },
    { name: 'Guides', path: '/blog' },
    { name: 'YAML tutorial', path: '/blog/yaml-tutorial' },
  ],
  blocks: [
    {
      kind: 'paragraph',
      text: 'YAML is what you get when a data format is optimised for the person typing it rather than the machine reading it. That trade is mostly a good one — configuration is read by machines once and edited by people constantly — but it means the format makes decisions on your behalf, and knowing which decisions those are is the whole skill.',
    },

    { kind: 'heading', text: 'The shape of a document', id: 'shape' },
    {
      kind: 'paragraph',
      text: 'Two structures carry everything: mappings (key and value) and sequences (ordered items). Nesting is expressed with indentation, and indentation is spaces only. A tab character is not merely discouraged, it is illegal, and the resulting parse error rarely mentions tabs.',
    },
    {
      kind: 'code',
      language: 'yaml',
      caption: 'Mappings, sequences and nesting',
      code: `name: checkout-service
replicas: 3
enabled: true
ports:
  - 8080
  - 8443
resources:
  limits:
    memory: 512Mi
    cpu: "500m"
  requests:
    memory: 256Mi`,
    },
    {
      kind: 'note',
      text: 'Indent with two spaces and never mix widths within a file. YAML does not require a specific width, but it does require consistency inside a block, and an editor set to tabs will produce a file that fails on someone else’s machine and not yours.',
    },

    { kind: 'heading', text: 'Scalars, and the types you did not ask for', id: 'scalars' },
    {
      kind: 'paragraph',
      text: 'An unquoted scalar has its type inferred. That is convenient until the inference is wrong, and it is wrong in a small number of predictable places. Quoting is the fix in every one of them, which is why experienced YAML looks over-quoted to newcomers.',
    },
    {
      kind: 'table',
      caption: 'Values that do not mean what they look like',
      head: ['Written', 'Parsed as', 'Write instead'],
      rows: [
        ['version: 1.20', 'the number 1.2', 'version: "1.20"'],
        ['country: NO', 'the boolean false', 'country: "NO"'],
        ['zip: 01234', 'octal, or a string, depending on the parser', 'zip: "01234"'],
        ['id: 12:30', 'a sexagesimal number in YAML 1.1', 'id: "12:30"'],
        ['value: null', 'null, not the text “null”', 'value: "null"'],
        ['time: 22:00:00', 'a timestamp, not a string', 'time: "22:00:00"'],
      ],
    },
    {
      kind: 'paragraph',
      text: 'The rule that survives every edge case: if a value is an identifier, a code, a version or anything else whose string form matters, quote it. The cost is two characters and the alternative is an outage that reproduces only in the environment where the value happened to look like a number.',
    },

    { kind: 'heading', text: 'Multi-line strings', id: 'block-scalars' },
    {
      kind: 'paragraph',
      text: 'This is the feature that makes YAML worth using for configuration, and the one most people copy without understanding. Two indicators, and a modifier that decides what happens to the final newline.',
    },
    {
      kind: 'code',
      language: 'yaml',
      caption: 'Literal, folded, and the chomping modifiers',
      code: `literal: |
  line one
  line two
    indented further

folded: >
  this becomes one long line
  because single newlines are
  folded into spaces

no_trailing_newline: |-
  exactly this, with nothing after it

keep_every_newline: |+
  trailing blank lines are preserved`,
    },
    {
      kind: 'list',
      items: [
        'A pipe keeps newlines exactly as written. Use it for scripts, certificates and anything whitespace-sensitive.',
        'A greater-than sign folds single newlines into spaces, so a paragraph wrapped for readability arrives as one line. Blank lines survive as real breaks.',
        'A minus after the indicator strips the final newline; a plus keeps every trailing blank line; neither keeps exactly one.',
      ],
    },
    {
      kind: 'note',
      text: 'A shell script embedded with a folding indicator instead of a literal one is a classic, and it fails in a way that looks like the script is wrong rather than the YAML. If an embedded command behaves as though its line breaks vanished, the indicator is the first thing to check.',
    },

    { kind: 'heading', text: 'Anchors, aliases and merge keys', id: 'anchors' },
    {
      kind: 'paragraph',
      text: 'YAML can reference a value it has already defined. An anchor names a node, an alias reuses it, and the merge key folds a mapping into another. It is the closest thing the format has to a variable, and it is why a converted YAML file is often much larger than the original.',
    },
    {
      kind: 'code',
      language: 'yaml',
      caption: 'Define once, reuse',
      code: `defaults: &defaults
  retries: 3
  timeout: 30
  log_level: info

staging:
  <<: *defaults
  host: staging.internal

production:
  <<: *defaults
  host: api.example.com
  log_level: warn`,
    },
    {
      kind: 'paragraph',
      text: 'Merge keys are a YAML 1.1 extension rather than part of YAML 1.2, so support varies. Where they work, a later key wins over the merged one — production above keeps warn. Converting this to JSON expands every alias, because JSON has no way to express a reference; the data is identical and the file is bigger.',
    },

    { kind: 'heading', text: 'Several documents in one file', id: 'multi-document' },
    {
      kind: 'paragraph',
      text: 'Three dashes start a new document in the same stream. Kubernetes manifests use this constantly, and it is the reason a file that looks like one object sometimes refuses to parse as one: a tool expecting a single document stops at the first separator, or fails outright.',
    },
    {
      kind: 'code',
      language: 'yaml',
      caption: 'Two documents, one file',
      code: `---
kind: Service
name: checkout
---
kind: Deployment
name: checkout
replicas: 2`,
    },

    { kind: 'heading', text: 'Comments', id: 'comments' },
    {
      kind: 'paragraph',
      text: 'Anything from an unquoted hash to the end of the line is a comment. This is the single feature people miss most when they are forced back to JSON — and it is worth knowing that comments live only in the text, not in the parsed data, so any tool that reads and rewrites a YAML file discards them unless it was specifically built not to.',
    },

    { kind: 'heading', text: 'Reading a YAML error', id: 'errors' },
    {
      kind: 'list',
      items: [
        'Found character that cannot start any token — almost always a tab. Convert the file to spaces before looking for anything else.',
        'Mapping values are not allowed in this context — an unquoted colon-space inside a value. A title such as “Report: Q3” needs quotes.',
        'Could not find expected key — inconsistent indentation, usually one line indented a single space more than its siblings.',
        'Found duplicate key — legal in some parsers, fatal in others, and silently last-wins in the rest. Never rely on it.',
      ],
    },
    {
      kind: 'cta',
      label: 'Open a YAML file and see it parsed',
      href: '/?format=yaml',
      note: 'Runs in your browser; the file is never uploaded.',
    },
  ],
  faq: [
    {
      question: 'Is JSON valid YAML?',
      answer:
        'Yes, since YAML 1.2 — the specification defines JSON as a subset, so any valid JSON document is a valid YAML document. The reverse is not true: anchors, comments and multi-document files have no JSON equivalent.',
    },
    {
      question: 'Why can I not use tabs in YAML?',
      answer:
        'The specification forbids them for indentation, because a tab’s visual width depends on the editor while YAML’s structure depends on column position. Most parsers report it as an unexpected character rather than naming the tab, which is why it wastes a disproportionate amount of time.',
    },
    {
      question: 'What is the difference between the pipe and the greater-than sign?',
      answer:
        'The pipe preserves every newline in the block; the greater-than sign folds single newlines into spaces so wrapped prose arrives as one line. Blank lines are kept as breaks by both. Use the pipe for anything whitespace-sensitive, such as an embedded script.',
    },
    {
      question: 'Do comments survive when YAML is converted to JSON?',
      answer:
        'No, and they cannot: JSON has no comment syntax. Comments exist only in the YAML text and are discarded the moment it is parsed, so any round trip through another format loses them.',
    },
  ],
  related: [
    { label: 'JSON vs YAML', path: '/blog/json-vs-yaml' },
    { label: 'YAML viewer', path: '/yaml-viewer' },
    { label: 'Convert YAML to JSON', path: '/yaml-to-json' },
    { label: 'Convert JSON to YAML', path: '/json-to-yaml' },
  ],
  priority: 0.7,
  changefreq: 'yearly',
  group: 'blog',
  appHref: '/?format=yaml',
};
