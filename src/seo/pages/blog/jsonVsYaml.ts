import type { SeoPage } from '../../types';

/**
 * The comparison article.
 *
 * The query has a clear answer that most articles refuse to give, hedging with
 * "it depends on your use case". It does depend — but the dependency is
 * predictable enough to state as a rule, so this one states it in the first
 * paragraph and spends the rest of the page justifying it.
 */
export const JSON_VS_YAML: SeoPage = {
  path: '/blog/json-vs-yaml',
  title: 'JSON vs YAML — Which to Use, and the Traps in Each',
  description:
    'JSON for data between machines, YAML for configuration humans edit. The full comparison, plus the YAML gotchas that cause real outages.',
  h1: 'JSON vs YAML',
  answer:
    'Use JSON when machines are exchanging data and YAML when humans are editing configuration. JSON is unambiguous and tedious to write; YAML is comfortable to write and has enough ambiguity to cause genuine outages.',
  readingMinutes: 10,
  article: {
    published: '2026-07-29',
    credentials:
      'Written while building a viewer that parses both, which means every ambiguity below is one that showed up in a real file someone opened.',
  },
  breadcrumb: [
    { name: 'Home', path: '/' },
    { name: 'Guides', path: '/blog' },
    { name: 'JSON vs YAML', path: '/blog/json-vs-yaml' },
  ],
  blocks: [
    { kind: 'heading', text: 'The same data in both', id: 'side-by-side' },
    {
      kind: 'code',
      language: 'json',
      caption: 'JSON',
      code: `{
  "service": "checkout",
  "replicas": 3,
  "ports": [8080, 8443],
  "env": {
    "LOG_LEVEL": "info",
    "REGION": "eu-west-1"
  }
}`,
    },
    {
      kind: 'code',
      language: 'yaml',
      caption: 'YAML — the same document',
      code: `service: checkout
replicas: 3
ports:
  - 8080
  - 8443
env:
  LOG_LEVEL: info
  REGION: eu-west-1`,
    },
    {
      kind: 'paragraph',
      text: 'YAML is a superset of JSON, so the JSON version above is also valid YAML. The reverse is not true, which is why converting YAML to JSON always works and converting back never quite returns what you started with.',
    },

    { kind: 'heading', text: 'Compared', id: 'comparison' },
    {
      kind: 'table',
      head: ['', 'JSON', 'YAML'],
      rows: [
        ['Comments', 'None', '`#` to end of line'],
        [
          'Punctuation',
          'Heavy — braces, brackets, quotes, commas',
          'Light — indentation carries structure',
        ],
        ['Whitespace', 'Insignificant', 'Significant, and tabs are forbidden'],
        ['Multi-line strings', 'Escaped `\\n` only', 'Block scalars with `|` and `>`'],
        ['References', 'None', 'Anchors and aliases'],
        ['Multiple documents per file', 'No', 'Yes, separated by `---`'],
        ['Type ambiguity', 'None — types are explicit', 'Real; see below'],
        ['Parse speed', 'Very fast', 'Roughly an order of magnitude slower'],
        ['Parser attack surface', 'Small', 'Larger — several CVEs historically'],
        ['Typical use', 'APIs, logs, data interchange', 'Configuration, CI, infrastructure'],
      ],
    },

    { kind: 'heading', text: 'What YAML gives you that JSON does not', id: 'yaml-wins' },

    { kind: 'heading', text: 'Comments', id: 'comments', level: 3 },
    {
      kind: 'paragraph',
      text: 'The decisive advantage for configuration. A config file nobody can annotate is a config file nobody can safely change.',
    },
    {
      kind: 'code',
      language: 'yaml',
      code: `# Raised from 2 during the March incident. Do not lower
# without checking the p99 latency dashboard first.
replicas: 3`,
    },

    { kind: 'heading', text: 'Anchors and aliases', id: 'anchors', level: 3 },
    {
      kind: 'paragraph',
      text: 'Define a block once and reuse it. Useful for repeated CI job definitions, and the reason Helm charts and GitLab pipelines are readable at all.',
    },
    {
      kind: 'code',
      language: 'yaml',
      code: `defaults: &defaults
  image: node:22
  timeout: 600

test:
  <<: *defaults
  script: pnpm test

build:
  <<: *defaults
  script: pnpm build`,
    },
    {
      kind: 'note',
      text: 'Anchors are resolved by the parser, so a tool consuming the file sees the expanded result. If you are debugging a manifest, look at the parsed structure rather than the source — that is what the cluster will act on.',
    },

    { kind: 'heading', text: 'Multi-line strings', id: 'block-scalars', level: 3 },
    {
      kind: 'code',
      language: 'yaml',
      code: `script: |
  set -euo pipefail
  pnpm install
  pnpm test

# In JSON the same thing is:
# "script": "set -euo pipefail\\npnpm install\\npnpm test"`,
    },

    { kind: 'heading', text: 'What YAML costs you', id: 'yaml-traps' },

    { kind: 'heading', text: 'The Norway problem', id: 'norway', level: 3 },
    {
      kind: 'paragraph',
      text: 'YAML 1.1 treats several unquoted words as booleans. `no` becomes `false`, which memorably broke a list of country codes where Norway’s `NO` stopped being a string.',
    },
    {
      kind: 'code',
      language: 'yaml',
      code: `countries: [GB, FR, NO]     # NO may parse as boolean false
enabled: yes                # a boolean, not the string "yes"
version: 1.20               # a number — the trailing zero is gone

# Quote anything whose type matters:
countries: ["GB", "FR", "NO"]
version: "1.20"`,
    },
    {
      kind: 'paragraph',
      text: 'YAML 1.2 narrowed this to `true` and `false`, but many parsers still implement 1.1 behaviour, and you rarely control which parser reads your file.',
    },

    { kind: 'heading', text: 'Sexagesimal numbers', id: 'sexagesimal', level: 3 },
    {
      kind: 'code',
      language: 'yaml',
      code: `# A MAC address, or a build time, unquoted:
value: 12:30:00
# Some YAML 1.1 parsers read this as 45000 — base-60 seconds.`,
    },

    { kind: 'heading', text: 'Indentation is load-bearing', id: 'indentation', level: 3 },
    {
      kind: 'paragraph',
      text: 'A key indented one space too far becomes a child of the previous key instead of its sibling. The file is still valid YAML — it just describes something different, and nothing will tell you until the behaviour is wrong.',
    },
    {
      kind: 'code',
      language: 'yaml',
      code: `# Intended: two sibling settings
database:
  host: localhost
  port: 5432

# Typo: port is now nested inside host
database:
  host: localhost
    port: 5432        # ← this one is at least an error

# Worse, because it is valid:
services:
  web:
    port: 80
   cache:             # one space short — silently a different structure
    port: 6379`,
    },

    { kind: 'heading', text: 'Parsing YAML is not free', id: 'security', level: 3 },
    {
      kind: 'paragraph',
      text: 'YAML’s grammar is large, and some parsers historically allowed a document to instantiate arbitrary objects. Python’s `yaml.load` was unsafe by default for years; `yaml.safe_load` is the correct call. Anchors also enable the "billion laughs" expansion, which is why serious parsers cap alias depth.',
    },

    { kind: 'heading', text: 'How to choose', id: 'choosing' },
    {
      kind: 'steps',
      items: [
        {
          name: 'Machines exchanging data → JSON',
          text: 'API payloads, logs, message queues, browser storage. Speed, unambiguous types and a small attack surface all matter here; comments do not.',
        },
        {
          name: 'Humans editing configuration → YAML',
          text: 'Kubernetes manifests, CI pipelines, Docker Compose, Ansible. Comments and readability matter more than parse speed, and the file is edited far more often than it is parsed.',
        },
        {
          name: 'Both → write YAML, ship JSON',
          text: 'Keep the annotated YAML in version control where people read it, convert it to JSON in the build, and let the runtime consume the unambiguous version.',
        },
      ],
    },

    { kind: 'heading', text: 'Converting between them', id: 'converting' },
    {
      kind: 'paragraph',
      text: 'YAML to JSON preserves every value — anchors are expanded and comments are dropped, but the data survives. JSON to YAML is lossless for practical documents, with two edge cases: integers beyond 2^53 lose precision, and YAML has no spelling for `Infinity` or `NaN`.',
    },
    {
      kind: 'cta',
      label: 'Convert YAML to JSON',
      href: '/?format=yaml&convert=json',
      note: 'Runs in your browser.',
    },
  ],
  faq: [
    {
      question: 'Should I use JSON or YAML?',
      answer:
        'JSON when machines are exchanging data — APIs, logs, message queues — because it is fast, unambiguous and has a small attack surface. YAML when humans are editing configuration, because it supports comments and is far less punctuation to get wrong. A common pattern is to write YAML, keep it in version control, and convert it to JSON during the build.',
    },
    {
      question: 'Is YAML a superset of JSON?',
      answer:
        'Yes, since YAML 1.2. Any valid JSON document is valid YAML, so a YAML parser will read your JSON. The reverse does not hold: comments, anchors, block scalars and unquoted strings have no JSON equivalent.',
    },
    {
      question: 'What is the Norway problem in YAML?',
      answer:
        'YAML 1.1 treats several unquoted words as booleans, including `no`, `yes`, `on` and `off`. A list of country codes containing `NO` therefore ends up with `false` where Norway should be. Quoting any value whose type matters avoids it, and YAML 1.2 narrowed the rule to `true` and `false` — though many parsers still behave like 1.1.',
    },
    {
      question: 'Which is faster to parse, JSON or YAML?',
      answer:
        'JSON, by roughly an order of magnitude in most implementations. JSON’s grammar is tiny and parsers are heavily optimised; YAML’s is large and requires more lookahead. For configuration read once at startup the difference is irrelevant; for a hot path it is not.',
    },
    {
      question: 'Can I convert YAML to JSON without losing anything?',
      answer:
        'The data survives completely. The presentation does not: comments are dropped, anchors are expanded to their values, and formatting is lost. That is inherent to the conversion rather than a limitation of any particular tool.',
    },
    {
      question: 'Why does my YAML version number lose its trailing zero?',
      answer:
        'Because `1.20` unquoted is a number, and 1.20 and 1.2 are the same number. Quote it — `"1.20"` — whenever the string form is what you mean.',
    },
  ],
  related: [
    { label: 'JSON explained', path: '/blog/json-tutorial' },
    { label: 'YAML tutorial', path: '/blog/yaml-tutorial' },
    { label: 'Convert YAML to JSON', path: '/yaml-to-json' },
    { label: 'Convert JSON to YAML', path: '/json-to-yaml' },
    { label: 'YAML viewer', path: '/yaml-viewer' },
  ],
  priority: 0.7,
  changefreq: 'yearly',
  group: 'blog',
  appHref: '/?format=yaml',
};
