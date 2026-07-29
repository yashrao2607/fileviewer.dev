import type { SeoPage } from '../../types';

/**
 * The CSV-to-JSON article.
 *
 * The conversion itself is trivial; the reason people search is that it went
 * wrong. Leading zeros stripped, a comma inside a quoted field splitting a row,
 * an identifier turned into a float. This covers the failures rather than the
 * happy path, because the happy path needs no article.
 */
export const CSV_TO_JSON_GUIDE: SeoPage = {
  path: '/blog/csv-to-json-guide',
  title: 'Converting CSV to JSON — The Five Ways It Goes Wrong',
  description:
    'Leading zeros, embedded commas, mangled encodings and type coercion: why CSV to JSON conversions corrupt data, and how to avoid each one.',
  h1: 'Converting CSV to JSON without corrupting your data',
  answer:
    'CSV to JSON is a simple conversion with five predictable failure modes: leading zeros stripped from identifiers, commas inside quoted fields splitting rows, large numbers losing precision, encodings misread, and empty cells becoming the wrong empty value.',
  readingMinutes: 8,
  article: {
    published: '2026-07-29',
    credentials:
      'Written while building a converter that has to get these cases right, and reports the ones it cannot.',
  },
  breadcrumb: [
    { name: 'Home', path: '/' },
    { name: 'Guides', path: '/blog' },
    { name: 'CSV to JSON', path: '/blog/csv-to-json-guide' },
  ],
  blocks: [
    { kind: 'heading', text: 'The straightforward case', id: 'basics' },
    {
      kind: 'code',
      language: 'text',
      caption: 'Input',
      code: `name,age,city
Ada,36,London
Grace,45,New York`,
    },
    {
      kind: 'code',
      language: 'json',
      caption: 'Output',
      code: `[
  { "name": "Ada", "age": 36, "city": "London" },
  { "name": "Grace", "age": 45, "city": "New York" }
]`,
    },
    {
      kind: 'paragraph',
      text: 'The header row becomes the keys, each data row becomes an object, and values that look numeric become numbers. That last step is where most of the trouble starts.',
    },

    { kind: 'heading', text: '1. Leading zeros disappear', id: 'leading-zeros' },
    {
      kind: 'paragraph',
      text: 'The most damaging failure, because it is silent and it hits identifiers — the values you most need to be exact.',
    },
    {
      kind: 'code',
      language: 'text',
      code: `id,postcode
007,01234

// Converted with automatic type inference:
[{ "id": 7, "postcode": 1234 }]

// Both are now wrong, and nothing warned you.`,
    },
    {
      kind: 'paragraph',
      text: 'CSV has no types — every field is text. Inference is a guess, and a good one for a column of measurements, a bad one for a column of employee numbers. If a column is an identifier, force it to stay a string.',
    },

    { kind: 'heading', text: '2. Commas inside quoted fields', id: 'embedded-commas' },
    {
      kind: 'code',
      language: 'text',
      code: `name,address,city
Ada,"12 Elm Street, Flat 4",London`,
    },
    {
      kind: 'paragraph',
      text: 'That row has three fields, not four. A parser that splits on commas produces four, shifting every subsequent value into the wrong column. Splitting on commas is the single most common way a hand-rolled CSV parser corrupts data, and it fails on the first address in the file.',
    },
    {
      kind: 'paragraph',
      text: 'A quoted field may also contain newlines, so a "line" of CSV is not a line of text. Any parser that reads the file line by line is already wrong. Use a real CSV parser — Papa Parse in JavaScript, the `csv` module in Python — rather than writing one.',
    },

    { kind: 'heading', text: '3. Large numbers lose precision', id: 'precision' },
    {
      kind: 'code',
      language: 'text',
      code: `transaction_id
9007199254740993

// As JSON:
[{ "transaction_id": 9007199254740992 }]
//                                  ↑ the last digit changed`,
    },
    {
      kind: 'paragraph',
      text: 'JSON numbers are IEEE 754 doubles, giving 53 bits of integer precision. Anything above 9,007,199,254,740,991 may be rounded. Transaction IDs, Twitter snowflake IDs and 64-bit database keys all exceed it. Keep them as strings.',
    },

    { kind: 'heading', text: '4. Encoding mismatches', id: 'encoding' },
    {
      kind: 'paragraph',
      text: 'A CSV exported from Excel on Windows is frequently Windows-1252 or UTF-16, not UTF-8. Read as UTF-8, `café` becomes `cafÃ©`. Excel also writes a byte-order mark at the start of UTF-8 files, which appears as an invisible character on the first header — so the first column becomes `﻿name` and every lookup for `name` fails.',
    },
    {
      kind: 'paragraph',
      text: 'Detect the encoding from the byte-order mark where there is one, and strip it when there is. A tool that gets the first column name subtly wrong is worse than one that fails outright.',
    },

    { kind: 'heading', text: '5. Empty cells are ambiguous', id: 'empties' },
    {
      kind: 'code',
      language: 'text',
      code: `name,nickname,age
Ada,,36

// Which is right?
{ "name": "Ada", "nickname": "",   "age": 36 }   // empty string
{ "name": "Ada", "nickname": null, "age": 36 }   // null
{ "name": "Ada",                   "age": 36 }   // key omitted`,
    },
    {
      kind: 'paragraph',
      text: 'CSV cannot distinguish "empty", "null" and "absent" — they are all nothing between two commas. Whichever a converter picks will be wrong for someone, so the important thing is that it picks consistently and says which.',
    },

    { kind: 'heading', text: 'A checklist before you convert', id: 'checklist' },
    {
      kind: 'list',
      ordered: true,
      items: [
        'Open the CSV and look at it. Ragged rows and unterminated quotes are visible immediately in a table view and invisible in a text editor.',
        'Identify every column that is an identifier rather than a quantity — IDs, postcodes, phone numbers, product codes — and keep them as strings.',
        'Check the encoding. If accented characters look wrong in a viewer, they will be wrong in the output.',
        'Convert, then check the row count matches. A drop means quoted fields were split.',
        'Spot-check the last row. Errors accumulate, so the end of the file is where a shifted column shows most clearly.',
      ],
    },

    { kind: 'heading', text: 'Doing it in code', id: 'code' },
    {
      kind: 'code',
      language: 'javascript',
      caption: 'JavaScript, with Papa Parse',
      code: `import Papa from 'papaparse';

const result = Papa.parse(csvText, {
  header: true,
  skipEmptyLines: true,
  // Off by default here on purpose: infer types only for columns
  // where inference is safe.
  dynamicTyping: (column) => column !== 'id' && column !== 'postcode',
});

if (result.errors.length > 0) {
  console.error(result.errors);   // do not ignore these
}`,
    },
    {
      kind: 'code',
      language: 'python',
      caption: 'Python, keeping everything as text',
      code: `import csv, json

with open('data.csv', newline='', encoding='utf-8-sig') as f:
    rows = list(csv.DictReader(f))   # every value stays a string

print(json.dumps(rows, indent=2))`,
    },
    {
      kind: 'note',
      text: '`utf-8-sig` rather than `utf-8`: it strips the byte-order mark Excel writes, which is otherwise silently prepended to your first column name.',
    },

    {
      kind: 'cta',
      label: 'Convert CSV to JSON',
      href: '/?format=csv&convert=json',
      note: 'Runs in your browser, and reports what it had to transform.',
    },
  ],
  faq: [
    {
      question: 'How do I convert CSV to JSON?',
      answer:
        'Load the CSV into a converter, choose JSON as the target, and download the result. The important part is checking what the conversion did to your types — an identifier column with leading zeros will lose them unless it is kept as a string.',
    },
    {
      question: 'Why did my leading zeros disappear?',
      answer:
        'Because the converter inferred that a column of digits was numeric, and 007 as a number is 7. CSV has no types, so the conversion has to guess. Force identifier columns to stay strings, or quote them in the source.',
    },
    {
      question: 'Why did my row split into too many fields?',
      answer:
        'A field containing a comma was not treated as quoted. `"12 Elm Street, Flat 4"` is one field; a parser that splits on commas produces two and shifts everything after it. Use a real CSV parser rather than splitting the text yourself.',
    },
    {
      question: 'Why do accented characters look wrong after conversion?',
      answer:
        'The file is not UTF-8 — CSVs exported from Excel are often Windows-1252 or UTF-16. Detect the encoding rather than assuming, and strip the byte-order mark if there is one, or it becomes an invisible character on your first column name.',
    },
    {
      question: 'Should empty CSV cells become null or an empty string?',
      answer:
        'CSV cannot tell you, because both are nothing between two commas. Pick whichever your consumer expects and apply it consistently. What matters is that the converter states its choice rather than leaving you to discover it.',
    },
  ],
  related: [
    { label: 'Convert CSV to JSON', path: '/csv-to-json' },
    { label: 'CSV viewer', path: '/csv-viewer' },
    { label: 'Convert JSON to CSV', path: '/json-to-csv' },
    { label: 'JSON explained', path: '/blog/json-tutorial' },
  ],
  priority: 0.7,
  changefreq: 'yearly',
  group: 'blog',
  appHref: '/?format=csv&convert=json',
};
