import { CONVERSION_MATRIX } from '../../lib/formats/conversionMatrix';
import type { FileFormat } from '../../types/file';
import type { SeoPage } from '../types';
import { PAIR_CONTENT, pairKey } from './conversionContent';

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

/** How the source format actually reaches the page, which is not the same for each. */
const LOADING_ADVICE: Record<FileFormat, string> = {
  json: 'Drag the .json file in, paste the text, or open it straight from a URL — an API response usually arrives as a paste.',
  yaml: 'Drag the .yaml or .yml file in from the repository you are working in. Indentation is preserved exactly as written, so a paste from a terminal works too.',
  xml: 'Drag the .xml file in, or paste the document. A response captured from a SOAP or REST endpoint can go straight in as text.',
  csv: 'Drag the .csv file in, or paste the rows. An export from Excel, Numbers or a database client works unchanged, including a quoted header row.',
  markdown:
    'Drag the .md file in, or paste just the table you want. There is no need to strip the surrounding prose — only the tables are read.',
};

function stepsFor(from: FileFormat, to: FileFormat) {
  return [
    {
      name: `Load your ${LABEL[from]}`,
      text: `${LOADING_ADVICE[from]} Nothing leaves your browser at this or any later step.`,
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
      name: `Take the ${LABEL[to]}`,
      text: `Download the ${EXTENSION[to]} file, copy it, or open it as a new tab to keep working on it in the ${LABEL[to]} views.`,
    },
  ];
}

function buildPage(from: FileFormat, to: FileFormat, featured: ReadonlySet<string>): SeoPage {
  const info = CONVERSION_MATRIX.find((entry) => entry.from === from && entry.to === to);
  if (!info) throw new Error(`No conversion matrix entry for ${from} to ${to}`);

  const fromLabel = LABEL[from];
  const toLabel = LABEL[to];
  const slug = `/${from}-to-${to}`;
  const key = pairKey(from, to);

  const pair = PAIR_CONTENT[key];
  if (!pair) throw new Error(`No page content for ${key}`);

  const { context, caveats, example } = pair;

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
      { kind: 'heading', text: 'A worked example', id: 'example' },
      { kind: 'paragraph', text: `${example.caption}:` },
      { kind: 'code', language: from, code: example.input, caption: `${fromLabel} in` },
      { kind: 'code', language: to, code: example.output, caption: `${toLabel} out` },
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
      { question: pair.question, answer: pair.answer },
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
 * Every ordered pair the engine supports gets a page.
 *
 * Derived from the conversion matrix rather than listed by hand, so a pair
 * added to the engine cannot end up without a page, and a page cannot describe
 * a conversion that no longer exists. Each is genuinely distinct: the caveats,
 * the context and the loss report all differ per pair.
 */
const FEATURED: [FileFormat, FileFormat][] = CONVERSION_MATRIX.map((entry) => [
  entry.from,
  entry.to,
]);

const FEATURED_KEYS: ReadonlySet<string> = new Set(FEATURED.map(([from, to]) => `${from}->${to}`));

export const CONVERSION_PAGES: SeoPage[] = FEATURED.map(([from, to]) =>
  buildPage(from, to, FEATURED_KEYS),
);
