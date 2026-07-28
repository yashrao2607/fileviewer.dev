import type { languages } from 'monaco-editor';
import type { FileFormat } from '@/types/file';
import { csvLanguageConfiguration } from './csvLanguage';

/**
 * Per-format editor behaviour: what folds, what auto-closes, what counts as a
 * word, and how indentation reacts to Enter.
 *
 * Monaco's defaults are tuned for source code. A data viewer needs different
 * choices — YAML has no brackets to match, CSV must not fold, and XML should
 * indent on an open tag rather than on a brace.
 */
export const languageConfigurations: Record<FileFormat, languages.LanguageConfiguration> = {
  json: {
    brackets: [
      ['{', '}'],
      ['[', ']'],
    ],
    autoClosingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '"', close: '"', notIn: ['string'] },
    ],
    surroundingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '"', close: '"' },
    ],
    // JSON proper has no comments, but JSONC is common enough in config files
    // that offering the toggle-comment command is more useful than withholding it.
    comments: { lineComment: '//', blockComment: ['/*', '*/'] },
    wordPattern: /(-?\d*\.\d\w*)|([^[{\]}"\s]+)/g,
    indentationRules: {
      increaseIndentPattern: /[{[]\s*$/,
      decreaseIndentPattern: /^\s*[}\]]/,
    },
    folding: { offSide: false },
  },

  yaml: {
    // YAML uses flow collections but folding is indentation-driven, so no
    // bracket pairs are declared — bracket matching would fight the structure.
    brackets: [
      ['{', '}'],
      ['[', ']'],
    ],
    autoClosingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '"', close: '"', notIn: ['string', 'comment'] },
      { open: "'", close: "'", notIn: ['string', 'comment'] },
    ],
    surroundingPairs: [
      { open: '"', close: '"' },
      { open: "'", close: "'" },
      { open: '{', close: '}' },
      { open: '[', close: ']' },
    ],
    comments: { lineComment: '#' },
    wordPattern: /[^\s,:[\]{}()&*#?]+/g,
    indentationRules: {
      // A key with no inline value opens a block; a list item does not.
      increaseIndentPattern: /^\s*[\w"'[\]{}.-]+\s*:\s*(?:[|>][+-]?)?\s*$/,
      decreaseIndentPattern: /^\s+[}\]]\s*$/,
    },
    // offSide: blocks are delimited by indentation, which is what makes
    // Monaco fold YAML by nesting level.
    folding: { offSide: true },
  },

  xml: {
    brackets: [['<', '>']],
    autoClosingPairs: [
      { open: '<', close: '>' },
      { open: '"', close: '"' },
      { open: "'", close: "'" },
      { open: '<!--', close: '-->' },
    ],
    surroundingPairs: [
      { open: '<', close: '>' },
      { open: '"', close: '"' },
      { open: "'", close: "'" },
    ],
    comments: { blockComment: ['<!--', '-->'] },
    wordPattern: /[^\s<>&"'=/]+/g,
    indentationRules: {
      // Indent after an opening tag that is not closed on the same line.
      increaseIndentPattern: /<(?!\?|!|\/)([\w.:-]+)(?:\s[^>]*)?(?<!\/)>\s*$/,
      decreaseIndentPattern: /^\s*<\/[\w.:-]+\s*>/,
    },
    // Tag-aware auto-closing: typing `>` on `<item>` inserts `</item>`.
    onEnterRules: [
      {
        beforeText: /<(?!\?|!|\/)([\w.:-]+)(?:\s[^>]*)?(?<!\/)>\s*$/,
        afterText: /^\s*<\/[\w.:-]+\s*>/,
        action: { indentAction: 3 /* IndentAction.IndentOutdent */ },
      },
      {
        beforeText: /<(?!\?|!|\/)([\w.:-]+)(?:\s[^>]*)?(?<!\/)>\s*$/,
        action: { indentAction: 1 /* IndentAction.Indent */ },
      },
    ],
    folding: { offSide: false },
  },

  csv: csvLanguageConfiguration,

  markdown: {
    brackets: [
      ['(', ')'],
      ['[', ']'],
    ],
    autoClosingPairs: [
      { open: '(', close: ')' },
      { open: '[', close: ']' },
      { open: '`', close: '`' },
      { open: '"', close: '"' },
    ],
    // Emphasis markers are surround-only: auto-closing `*` while typing prose
    // would insert a stray asterisk on almost every sentence.
    surroundingPairs: [
      { open: '*', close: '*' },
      { open: '_', close: '_' },
      { open: '`', close: '`' },
      { open: '[', close: ']' },
      { open: '(', close: ')' },
    ],
    comments: { blockComment: ['<!--', '-->'] },
    wordPattern: /[\w'-]+/g,
    onEnterRules: [
      {
        // Continue a bullet list on Enter.
        beforeText: /^\s*[-*+]\s+\S.*$/,
        action: { indentAction: 0 /* IndentAction.None */, appendText: '- ' },
      },
      {
        // Continue an ordered list on Enter.
        beforeText: /^\s*\d+\.\s+\S.*$/,
        action: { indentAction: 0, appendText: '1. ' },
      },
    ],
    folding: { offSide: true },
  },
};

/** Bracket colourisation cycles through these six levels before repeating. */
export const BRACKET_PAIR_COLORS = [
  '#6c5ce7',
  '#22d3ee',
  '#fb923c',
  '#a3e635',
  '#f472b6',
  '#818cf8',
] as const;
