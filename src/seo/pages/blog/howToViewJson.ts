import type { SeoPage } from '../../types';

/**
 * The "how do I open this file" article.
 *
 * The searcher has a .json file and no plan. Every method is listed, including
 * the ones that do not involve this tool, because a page that answers only
 * "use ours" is not answering the question — and a reader who finds `jq` here
 * is more likely to come back than one who felt sold to.
 */
export const HOW_TO_VIEW_JSON: SeoPage = {
  path: '/blog/how-to-view-json-files',
  title: 'How to View a JSON File — Six Methods, and When Each Is Right',
  description:
    'Open and read a JSON file: in a browser, a text editor, the command line with jq, or an online viewer. What each is good and bad at.',
  h1: 'How to view a JSON file',
  answer:
    'To read a JSON file, open it in a browser (drag it into a tab), a code editor like VS Code, an online viewer, or the command line with jq — the right choice depends on the file’s size, how confidential it is, and whether you need to search it or just look at it.',
  readingMinutes: 8,
  article: {
    published: '2026-07-29',
    credentials:
      'Written by the maintainer of fileviewer.dev, one of the tools compared below. The trade-offs against the alternatives are stated as plainly as I can manage.',
  },
  breadcrumb: [
    { name: 'Home', path: '/' },
    { name: 'Guides', path: '/blog' },
    { name: 'How to view a JSON file', path: '/blog/how-to-view-json-files' },
  ],
  blocks: [
    { kind: 'heading', text: 'Pick by what you have', id: 'quick' },
    {
      kind: 'table',
      caption: 'The short version',
      head: ['Your situation', 'Use'],
      rows: [
        ['Just want to look at it', 'Drag it into a browser tab'],
        ['It is confidential', 'A client-side viewer, or an editor you already have'],
        ['You need to search or transform it', '`jq` on the command line'],
        ['It is 500 MB or more', '`jq`, or a streaming parser — not a browser'],
        ['You want it as a table or a chart', 'An online viewer with those views'],
        ['You are already in an editor', 'Stay there — format it in place'],
      ],
    },

    { kind: 'heading', text: '1. Drag it into a browser', id: 'browser' },
    {
      kind: 'paragraph',
      text: 'Every modern browser renders a local `.json` file. Firefox has the best built-in viewer — a collapsible tree with filtering, no extension required. Chrome and Safari show raw text unless you install one.',
    },
    {
      kind: 'list',
      ordered: true,
      items: [
        'Open a new browser tab',
        'Drag the `.json` file onto it, or press Ctrl+O (Cmd+O on a Mac) and choose the file',
      ],
    },
    {
      kind: 'paragraph',
      text: '**Good for:** a quick look, with nothing to install and nothing leaving your machine. **Bad for:** anything large, and any file whose one long line you actually need to read — Chrome and Safari will show it exactly as it is.',
    },

    { kind: 'heading', text: '2. A code editor', id: 'editor' },
    {
      kind: 'paragraph',
      text: 'VS Code, Sublime Text and their peers all handle JSON well: syntax highlighting, folding, and a format command that turns one long line into something readable. In VS Code that is Shift+Alt+F, or Shift+Option+F on a Mac.',
    },
    {
      kind: 'paragraph',
      text: '**Good for:** files you are going to edit, and anything sensitive — it never leaves your machine. **Bad for:** a file you only want to glance at, if the editor is not already open. Very large files will also make most editors struggle.',
    },

    { kind: 'heading', text: '3. The command line, with jq', id: 'jq' },
    {
      kind: 'paragraph',
      text: '`jq` is the right answer more often than people expect. It formats, filters and transforms, it streams rather than loading everything into memory, and it composes with everything else in a shell.',
    },
    {
      kind: 'code',
      language: 'bash',
      code: `# Pretty-print
jq . data.json

# Just the names
jq '.users[].name' data.json

# Filter, then reshape
jq '.users[] | select(.age > 30) | {name, city: .address.city}' data.json

# Is it even valid?
jq empty data.json && echo "valid"`,
    },
    {
      kind: 'paragraph',
      text: '**Good for:** large files, anything repeatable, and any transformation. It is the only option here that scales to gigabytes. **Bad for:** getting an overview of a document whose shape you do not yet know — and it has a real learning curve.',
    },

    { kind: 'heading', text: '4. An online viewer', id: 'online' },
    {
      kind: 'paragraph',
      text: 'Useful when you want a structural view without installing anything, and when a tree is not the reading you need — a table, a graph or a chart can answer a question faster.',
    },
    {
      kind: 'paragraph',
      text: 'The question to ask first is whether the tool uploads your file. Many do, because parsing on a server is simpler to build, and most do not say so clearly. You can check: open your browser’s network panel, load a file, and watch for a request carrying it. The stricter test is to disconnect from the network — a genuinely client-side tool keeps working.',
    },
    {
      kind: 'paragraph',
      text: '**Good for:** a fast structural overview, and views a text editor does not have. **Bad for:** very large files, and — if the tool uploads — anything confidential.',
    },
    {
      kind: 'cta',
      label: 'Open a JSON file here',
      href: '/?format=json',
      note: 'Parsed in your browser. Nothing uploaded.',
    },

    { kind: 'heading', text: '5. A browser extension', id: 'extension' },
    {
      kind: 'paragraph',
      text: 'Extensions like JSON Formatter intercept every JSON response as you browse and render it as a tree automatically. If you spend your day reading API responses in a browser, this is the highest-leverage option on this page.',
    },
    {
      kind: 'paragraph',
      text: '**Good for:** API work, continuously. **Bad for:** a one-off file, and worth remembering that an extension with permission to read page content is a meaningful amount of trust.',
    },

    { kind: 'heading', text: '6. Python, if it is already installed', id: 'python' },
    {
      kind: 'code',
      language: 'bash',
      code: `python -m json.tool data.json

# Or, keeping key order and handling non-ASCII properly:
python -c "import json,sys; print(json.dumps(json.load(open('data.json')), indent=2, ensure_ascii=False))"`,
    },
    {
      kind: 'paragraph',
      text: '**Good for:** formatting on a machine where installing `jq` is not worth it. **Bad for:** anything beyond formatting.',
    },

    { kind: 'heading', text: 'When the file will not open', id: 'troubleshooting' },
    {
      kind: 'steps',
      items: [
        {
          name: 'It says the JSON is invalid',
          text: 'Something is genuinely malformed. Use a viewer that reports the position rather than only the fact — the usual culprits are a trailing comma, a missing closing brace, or single quotes where JSON requires double.',
        },
        {
          name: 'It opens blank, or the tab hangs',
          text: 'The file is probably too large for the tool. Check its size; above a few hundred megabytes, use `jq` or a streaming parser rather than anything in a browser.',
        },
        {
          name: 'Each line is a separate object',
          text: 'That is JSON Lines, not JSON — one complete value per line with no enclosing array. It is a different format, common for logs. `jq` reads it natively; a strict JSON parser will reject it.',
        },
        {
          name: 'It is one enormous line',
          text: 'Perfectly valid, just minified. Any formatter will fix it: `jq .`, your editor’s format command, or any viewer.',
        },
        {
          name: 'The text is mojibake',
          text: 'An encoding mismatch. JSON should be UTF-8; a file saved as UTF-16 or Latin-1 will look like garbage in a tool assuming otherwise.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How do I open a JSON file?',
      answer:
        'The quickest way is to drag it into a browser tab — Firefox shows a collapsible tree, Chrome and Safari show the raw text. For anything you want to edit, use a code editor like VS Code and run its format command. For large files or transformations, use `jq` on the command line.',
    },
    {
      question: 'How do I view a JSON file without installing anything?',
      answer:
        'Drag it into a browser tab, or use an online viewer. If the file is confidential, prefer one that parses in your browser rather than uploading — you can verify which by watching your browser’s network panel while the file loads.',
    },
    {
      question: 'What program opens a .json file?',
      answer:
        'Any text editor, since JSON is plain text. The better options add structure: VS Code and Sublime for editing, a browser or online viewer for reading, and `jq` for searching and transforming.',
    },
    {
      question: 'How do I view a very large JSON file?',
      answer:
        'Above a few hundred megabytes, use `jq`, which streams rather than loading the whole document into memory. Browser-based tools are limited by available memory, and most editors slow down considerably. Converting to JSON Lines first also makes a large dataset processable a record at a time.',
    },
    {
      question: 'Is it safe to use an online JSON viewer?',
      answer:
        'It depends on whether the tool uploads your file. A viewer that parses in your browser never transmits your data; one that posts it to a server has it, however briefly. Check the network panel, or disconnect from the network and see whether the tool still works — that is the test that cannot be faked.',
    },
    {
      question: 'How do I make a minified JSON file readable?',
      answer:
        'Format it. `jq . file.json` on the command line, Shift+Alt+F in VS Code, or any online viewer will re-indent it. The data is unchanged; only the whitespace differs.',
    },
  ],
  related: [
    { label: 'JSON explained', path: '/blog/json-tutorial' },
    { label: 'How to validate JSON', path: '/blog/how-to-validate-json' },
    { label: 'Compare JSON viewers', path: '/best-json-viewer' },
    { label: 'JSON viewer', path: '/json-viewer' },
  ],
  priority: 0.7,
  changefreq: 'yearly',
  group: 'blog',
  appHref: '/?format=json',
};
