import type { languages } from 'monaco-editor';

export const CSV_LANGUAGE_ID = 'csv';

/**
 * Monarch tokenizer for delimiter-separated data.
 *
 * Monaco has no built-in CSV language. Monarch carries state across lines, so
 * the first line can be tokenized as the header and everything after it as
 * data — which is the whole point of highlighting CSV at all.
 *
 * The delimiter class covers comma, semicolon, tab and pipe rather than being
 * configured per file: a static tokenizer cannot see the parsed dialect, and
 * treating all four as separators is right far more often than it is wrong.
 */
export const csvTokenizer: languages.IMonarchLanguage = {
  defaultToken: 'field.csv',
  tokenPostfix: '.csv',

  tokenizer: {
    // The first line of the document is the header row.
    root: [
      [/^\s*$/, 'white'],
      [/"(?:[^"]|"")*"/, 'header.csv'],
      [/[,;\t|]/, 'delimiter.csv'],
      [/[^,;\t|\n]+/, 'header.csv'],
      [/\n/, { token: 'white', next: '@data' }],
    ],

    data: [
      // Quoted field; "" is an escaped quote inside the field.
      [/"(?:[^"]|"")*"/, 'string.csv'],
      // Unterminated quote — flag the rest of the line rather than silently
      // mis-tokenizing every following field.
      [/"(?:[^"]|"")*$/, 'invalid.csv'],
      [/[,;\t|]/, 'delimiter.csv'],
      // Numeric cells, including scientific notation and a leading sign.
      [/[+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?(?=[,;\t|\n]|$)/, 'number.csv'],
      [/(?:true|false|null|NULL|NA|N\/A)(?=[,;\t|\n]|$)/, 'keyword.csv'],
      [/[^,;\t|\n"]+/, 'field.csv'],
    ],
  },
};

export const csvLanguageConfiguration: languages.LanguageConfiguration = {
  // A cell is anything up to the next delimiter — this is what double-click
  // selection and word-wise cursor movement follow.
  wordPattern: /[^,;\t|\n"]+/g,
  brackets: [],
  autoClosingPairs: [{ open: '"', close: '"' }],
  surroundingPairs: [{ open: '"', close: '"' }],
};

/** Everything Monaco needs to know about the CSV language, in one place. */
export const csvLanguageRegistration = {
  id: CSV_LANGUAGE_ID,
  extensions: ['.csv', '.tsv', '.psv'],
  aliases: ['CSV', 'csv', 'TSV'],
  mimetypes: ['text/csv', 'text/tab-separated-values'],
} satisfies languages.ILanguageExtensionPoint;
