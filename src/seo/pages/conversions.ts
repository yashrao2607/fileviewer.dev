import { CONVERSION_MATRIX } from '../../lib/formats/conversionMatrix';
import type { FileFormat } from '../../types/file';
import type { SeoPage } from '../types';

const LABEL: Record<FileFormat, string> = {
  json: 'JSON',
  yaml: 'YAML',
  xml: 'XML',
  csv: 'CSV',
  markdown: 'Markdown',
};

const EXTENSION: Record<FileFormat, string> = {
  json: '.json',
  yaml: '.yaml',
  xml: '.xml',
  csv: '.csv',
  markdown: '.md',
};

/** Why someone converts this particular pair, rather than generic filler. */
const CONTEXT: Partial<Record<string, string>> = {
  'json->yaml':
    'Kubernetes, Docker Compose, GitHub Actions and Ansible all read YAML, while most tools that produce configuration emit JSON. Converting is the usual last step before a manifest goes into a repository.',
  'yaml->json':
    'Almost every parser, schema validator and HTTP API speaks JSON. When a tool refuses your YAML, converting it is faster than arguing with the tool.',
  'json->csv':
    'An array of records is a table whether or not it is stored as one. Converting makes it something a spreadsheet, a BI tool or a colleague without a terminal can open.',
  'csv->json':
    'An export arrives as CSV and the API you are feeding it to wants JSON. This is the most common conversion in the set, and the one most often done badly by hand.',
  'json->xml':
    'Older enterprise systems, SOAP endpoints and many government interfaces still require XML. If you are integrating with one, this is the shape it wants.',
  'xml->json':
    'A legacy service replies in XML and your code would rather work with objects. Converting once at the boundary is easier than teaching the whole codebase XPath.',
  'yaml->csv':
    'A YAML file holding a list of records — inventory, fixtures, seed data — becomes something you can sort, filter and hand to someone else.',
  'csv->yaml':
    'Turning a spreadsheet of values into configuration a tool will read, without retyping it by hand and introducing an indentation error.',
  'json->markdown':
    'Putting data into documentation, a pull request description or a README, where a rendered table reads better than a fenced code block.',
  'xml->yaml':
    'Migrating an old XML configuration to the YAML a newer version of the same tool expects.',
};

/** Format-specific caveats worth stating up front, beyond the matrix note. */
const CAVEATS: Partial<Record<string, string[]>> = {
  'json->csv': [
    'Only an array of objects has a table shape. An object at the root has no rows, and the converter says so rather than inventing them.',
    'A nested object or array in a cell is serialised as JSON text, because a CSV cell holds one value. Every occurrence is listed in the warnings.',
    'Columns are the union of the keys across all rows, so a record missing a key gets an empty cell rather than a shifted row.',
  ],
  'csv->json': [
    'Numbers and booleans are converted to their JSON types rather than left as strings, which is what almost everyone wants — but it means an identifier like 007 becomes 7.',
    'The header row becomes the object keys. A file without a header produces keys taken from the first row of data.',
  ],
  'json->xml': [
    'XML requires exactly one root element. An array at the root is wrapped, and the wrapper element is named in the warnings.',
    'XML has no array type. Repeated elements are the closest approximation, and a single-element array is indistinguishable from a plain value on the way back.',
  ],
  'xml->json': [
    'Attributes and child elements share one namespace in JSON. Attributes are prefixed with @_ to keep them apart from elements of the same name.',
    'Mixed content — text and elements interleaved inside one element — has no clean JSON equivalent and is the case most likely to lose something.',
  ],
  'json->yaml': [
    'Integers beyond 2^53 lose precision, because JSON numbers are IEEE 754 doubles and YAML round-trips them as written.',
    'YAML has no spelling for Infinity or NaN.',
  ],
  'yaml->json': [
    'Anchors and aliases are expanded to their values. The data survives; the references do not.',
    'Comments are dropped, as they are by every conversion in every direction.',
  ],
  'json->markdown': [
    'An array of objects becomes a table. Anything else becomes a fenced JSON code block, which the converter tells you it has done.',
    'Pipe characters inside a value are escaped so a cell cannot break out of its column.',
  ],
};

function stepsFor(from: FileFormat, to: FileFormat) {
  return [
    {
      name: `Open the converter`,
      text: `Open fileview.dev and load your ${LABEL[from]} — drag the ${EXTENSION[from]} file onto the page, paste the text, or open it from a URL.`,
    },
    {
      name: 'Choose the target format',
      text: `Press Ctrl+Shift+K (Cmd+Shift+K on a Mac) to open the conversion panel, then pick ${LABEL[to]} as the target. The source and the result sit side by side.`,
    },
    {
      name: 'Read the loss report',
      text: `The panel shows whether the conversion is lossless for your particular data, and lists every value it had to transform. Adjust indentation, key sorting and null handling if you need to.`,
    },
    {
      name: 'Take the result',
      text: `Download the ${EXTENSION[to]} file, or open it in a new tab to keep working with it. The conversion ran in your browser, so nothing was uploaded at any point.`,
    },
  ];
}

function buildPage(from: FileFormat, to: FileFormat, featured: ReadonlySet<string>): SeoPage {
  const info = CONVERSION_MATRIX.find((entry) => entry.from === from && entry.to === to);
  if (!info) throw new Error(`No conversion matrix entry for ${from} to ${to}`);

  const fromLabel = LABEL[from];
  const toLabel = LABEL[to];
  const slug = `/${from}-to-${to}`;
  const key = `${from}->${to}`;

  const context =
    CONTEXT[key] ??
    `Converting ${fromLabel} to ${toLabel} when the tool you are feeding expects the other format.`;

  const caveats = CAVEATS[key] ?? [info.notes];

  const answer = `Convert ${fromLabel} to ${toLabel} in your browser: load your ${fromLabel}, choose ${toLabel} as the target, and download the result. ${
    info.lossless
      ? 'This conversion preserves every value in your data'
      : 'The converter reports exactly what it could not carry across'
  }, and nothing is uploaded to a server.`;

  return {
    path: slug,
    title: `Convert ${fromLabel} to ${toLabel} Online — Free, Private, With a Loss Report`,
    description: `Convert ${fromLabel} to ${toLabel} in your browser. See exactly what each conversion preserves and what it cannot. Nothing is uploaded.`,
    h1: `Convert ${fromLabel} to ${toLabel}`,
    answer,
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: `${fromLabel} to ${toLabel}`, path: slug },
    ],
    blocks: [
      {
        kind: 'cta',
        label: `Convert ${fromLabel} to ${toLabel}`,
        href: `/?format=${from}&convert=${to}`,
        note: 'Runs in your browser. Nothing uploaded.',
      },
      { kind: 'heading', text: 'When you need this', id: 'why' },
      { kind: 'paragraph', text: context },
      { kind: 'heading', text: `How to convert ${fromLabel} to ${toLabel}`, id: 'how' },
      { kind: 'steps', items: stepsFor(from, to) },
      { kind: 'heading', text: 'What survives the conversion', id: 'fidelity' },
      {
        kind: 'paragraph',
        text: info.lossless
          ? `${fromLabel} to ${toLabel} is lossless for your data: convert back and every value returns. Formatting does not survive — comments and whitespace are lost by every conversion in every direction, in every tool.`
          : `${fromLabel} to ${toLabel} cannot be lossless, because the two formats express different things. ${info.notes}`,
      },
      { kind: 'list', items: caveats },
      {
        kind: 'note',
        text: 'The converter reports this per file rather than in the abstract: a conversion the matrix calls lossless is still marked lossy when your particular data hit a limitation, so the badge can never tell you something reassuring and wrong.',
      },
      { kind: 'heading', text: 'Privacy', id: 'privacy' },
      {
        kind: 'paragraph',
        text: `The conversion runs in your browser — in a Web Worker for anything above a quarter of a megabyte, so the page stays responsive. Your data is not uploaded, not logged and not stored. There is no account, and the whole thing works offline.`,
      },
      {
        kind: 'cta',
        label: `Convert ${fromLabel} to ${toLabel}`,
        href: `/?format=${from}&convert=${to}`,
      },
    ],
    howTo: {
      name: `How to convert ${fromLabel} to ${toLabel}`,
      description: `Convert a ${fromLabel} file to ${toLabel} in your browser, with a report of anything the conversion could not carry across.`,
      steps: stepsFor(from, to),
    },
    faq: [
      {
        question: `How do I convert ${fromLabel} to ${toLabel}?`,
        answer: `Open fileview.dev, load your ${fromLabel} file, press Ctrl+Shift+K to open the conversion panel, choose ${toLabel} as the target, and download the result. The conversion runs in your browser.`,
      },
      {
        question: `Is converting ${fromLabel} to ${toLabel} lossless?`,
        answer: info.lossless
          ? `For the data, yes — every value survives a round trip. Formatting does not: comments, whitespace and in some cases key order are lost by any conversion between these formats. ${info.notes}`
          : `No, and no tool can make it so. ${info.notes} The converter lists every affected value rather than silently dropping it.`,
      },
      {
        question: `Is my ${fromLabel} uploaded to a server?`,
        answer:
          'No. The file is read and converted by your browser. Nothing about its contents is sent anywhere, which you can verify in your browser’s network panel or by using the tool with the network disconnected.',
      },
      {
        question: 'Is there a file size limit?',
        answer:
          'The default ceiling is 50 MB, adjustable to 500 MB in Settings. Conversions above roughly a quarter of a megabyte run in a Web Worker so the interface stays responsive.',
      },
    ],
    related: [
      // The reverse direction only when that page exists — a link to a page the
      // build does not emit is a 404 the moment someone follows it, and a
      // crawl error the moment anything indexes it.
      ...(featured.has(`${to}->${from}`)
        ? [{ label: `${toLabel} to ${fromLabel}`, path: `/${to}-to-${from}` }]
        : []),
      { label: `${fromLabel} viewer`, path: viewerPathFor(from) },
      { label: `${toLabel} viewer`, path: viewerPathFor(to) },
    ],
    priority: 0.8,
    changefreq: 'monthly',
    group: 'convert',
    appHref: `/?format=${from}&convert=${to}`,
  };
}

function viewerPathFor(format: FileFormat): string {
  return format === 'markdown' ? '/markdown-editor' : `/${format}-viewer`;
}

/**
 * The conversion pairs that get their own page.
 *
 * Not all twenty: a page exists where the search intent does, and where the
 * conversion has something specific to say. Every pair still works in the app,
 * and the pages that exist link to the reverse direction.
 */
const FEATURED: [FileFormat, FileFormat][] = [
  ['json', 'yaml'],
  ['yaml', 'json'],
  ['json', 'csv'],
  ['csv', 'json'],
  ['json', 'xml'],
  ['xml', 'json'],
  ['yaml', 'csv'],
  ['csv', 'yaml'],
  ['json', 'markdown'],
  ['xml', 'yaml'],
];

const FEATURED_KEYS: ReadonlySet<string> = new Set(FEATURED.map(([from, to]) => `${from}->${to}`));

export const CONVERSION_PAGES: SeoPage[] = FEATURED.map(([from, to]) =>
  buildPage(from, to, FEATURED_KEYS),
);
