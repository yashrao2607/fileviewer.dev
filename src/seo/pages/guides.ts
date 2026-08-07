import { DEFAULT_MAX_FILE_SIZE_MB } from '../site';
import type { SeoPage } from '../types';

/**
 * Pages that explain rather than sell.
 *
 * The comparison page names real competitors and says plainly where they are
 * better, because a comparison that concludes "we win on everything" is one
 * nobody believes — and, since the March 2026 update, one that is algorithmically
 * treated as promotional rather than informational.
 */
export const GUIDE_PAGES: SeoPage[] = [
  {
    path: '/best-json-viewer',
    title: 'Best Online JSON Viewers Compared — Privacy, Limits and Features',
    description:
      'An honest comparison of online JSON viewers on the things that differ: whether your file is uploaded, size limits, and which views each one offers.',
    h1: 'Online JSON viewers, compared',
    answer:
      'The differences that matter between online JSON viewers are whether your file is uploaded to a server, what size it will accept, and how many ways it can show you the data — not which one has the prettiest landing page.',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'Best JSON viewer', path: '/best-json-viewer' },
    ],
    blocks: [
      { kind: 'heading', text: 'The question worth asking first', id: 'privacy' },
      {
        kind: 'paragraph',
        text: 'Does the tool upload your file? Most online JSON viewers do, because parsing on a server is simpler to build. That is fine for a public API response and not fine for a config file with a database password in it — and the tool rarely tells you which it is doing.',
      },
      {
        kind: 'paragraph',
        text: 'You can check any of them yourself: open the network panel in your browser’s developer tools, load a file, and see whether a request goes out carrying it. The stricter test is to disconnect from the network entirely and try again. A genuinely client-side tool keeps working.',
      },
      { kind: 'heading', text: 'What differs between tools', id: 'criteria' },
      {
        kind: 'table',
        caption: 'The criteria that actually vary, and where fileviewer.dev stands',
        head: ['Criterion', 'Why it matters', 'File Viewer'],
        rows: [
          [
            'Uploads your file',
            'Determines whether you can use it for anything confidential',
            'No — parsed in your browser, works offline',
          ],
          [
            'File size limit',
            'Most browser tools stall somewhere between 1 and 10 MB',
            `${DEFAULT_MAX_FILE_SIZE_MB} MB by default, adjustable to 500 MB`,
          ],
          [
            'Ways to view',
            'A tree is not always the right reading of a document',
            'Nine: code, tree, table, preview, graph, diff, schema, query, chart',
          ],
          [
            'Other formats',
            'You rarely have only JSON',
            'YAML, XML, CSV and Markdown, with 20 conversion pairs',
          ],
          ['Account required', 'Friction, and a record of what you opened', 'None'],
          ['Works offline', 'Aeroplanes, air-gapped machines, bad hotel wifi', 'Yes, as a PWA'],
          ['Cost', '', 'Free'],
        ],
      },
      { kind: 'heading', text: 'Where other tools are the better choice', id: 'honest' },
      {
        kind: 'paragraph',
        text: 'No tool is best at everything, and a comparison that says otherwise is marketing. Some honest cases where you should use something else:',
      },
      {
        kind: 'list',
        items: [
          'You need to edit a multi-gigabyte file. Nothing in a browser will do this well; use jq, or a desktop editor built for large files.',
          'You need to share a document with a team and have it persist. This tool deliberately has no server, so there is nowhere to put it. Use a Gist or a paste service.',
          'You want a browser extension that intercepts every JSON response as you browse. That is a different product; extensions like JSON Formatter do it well.',
          'You are already in an editor. If VS Code is open, its built-in JSON support and extensions will beat any web tool on integration.',
          'You need to transform data programmatically. jq is a better answer than any GUI, including this one.',
        ],
      },
      { kind: 'heading', text: 'Where this one is worth trying', id: 'strengths' },
      {
        kind: 'list',
        items: [
          'The file is genuinely confidential and you would rather it not leave your machine',
          'You have JSON, YAML, XML, CSV and Markdown to deal with and would rather not learn five tools',
          'You want to see the structure as a diagram, not only as an indented list',
          'You need to diff two documents and care about the data rather than the formatting',
          'You want to validate against a JSON Schema without setting up a toolchain',
          'You are on a network you do not trust, or no network at all',
        ],
      },
      {
        kind: 'note',
        text: 'This page is written by the people who built fileviewer.dev, so read it as what it is: an argument, with the evidence for checking it yourself in the first section.',
      },
      { kind: 'cta', label: 'Try it with your own file', href: '/?format=json' },
    ],
    faq: [
      {
        question: 'What is the best online JSON viewer?',
        answer:
          'It depends on what you are optimising for. If your file is confidential, choose one that parses in your browser rather than uploading — you can verify which by watching the network panel while you load a file. If you need to handle formats beyond JSON, or want views other than a tree, that narrows the field further. fileviewer.dev is client-side, handles five formats and offers nine views.',
      },
      {
        question: 'Are online JSON viewers safe?',
        answer:
          'Some are, some are not, and the difference is whether your file is uploaded. A tool that parses in your browser never transmits your data; one that posts it to a server has it, however briefly, and its retention policy is between you and their terms of service. Check the network panel, or disconnect from the network and see whether the tool still works.',
      },
      {
        question: 'Which JSON viewer handles the largest files?',
        answer:
          'For files beyond a few hundred megabytes, no browser tool is the right answer — use jq or a desktop editor built for the job. Among browser tools, the limit is usually memory: fileviewer.dev accepts 50 MB by default and up to 500 MB in Settings, and reduces editor features as files grow so scrolling stays smooth.',
      },
      {
        question: 'Is there a free JSON viewer with no signup?',
        answer:
          'Yes, several, including this one. fileviewer.dev requires no account and has no paid tier for viewing, validating or exporting. Reference and guide pages carry advertising; the application itself does not, and contains no ad code at all.',
      },
    ],
    related: [
      { label: 'JSON viewer', path: '/json-viewer' },
      { label: 'Validate JSON', path: '/json-validate' },
      { label: 'Compare two JSON files', path: '/json-compare' },
      { label: 'Alternatives to JSON Editor Online', path: '/json-editor-online-alternatives' },
      { label: 'About this project', path: '/about' },
    ],
    priority: 0.7,
    changefreq: 'monthly',
    group: 'guide',
    appHref: '/?format=json',
  },

  {
    path: '/privacy',
    title: 'Privacy — What fileviewer.dev Does and Does Not Do With Your Files',
    description:
      'fileviewer.dev has no server that sees your files. What is stored, what is sent, and how to verify both claims yourself.',
    h1: 'Privacy',
    answer:
      'Your files are never uploaded. They are read by your browser and parsed on your own machine — there is no server that receives file content, and you can verify that in your browser’s network panel or by using the app with the network disconnected.',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'Privacy', path: '/privacy' },
    ],
    blocks: [
      { kind: 'heading', text: 'What happens to a file you open', id: 'files' },
      {
        kind: 'paragraph',
        text: 'It is read with the browser’s File API, parsed in your tab, and rendered. Nothing about it is transmitted. Closing the tab discards it — there is no server-side copy because there is no server-side anything.',
      },
      { kind: 'heading', text: 'How to check that yourself', id: 'verify' },
      {
        kind: 'steps',
        items: [
          {
            name: 'Watch the network',
            text: 'Open your browser’s developer tools, go to the Network tab, and load a file. You will see requests for the application’s own code and fonts, and none carrying your file.',
          },
          {
            name: 'Disconnect',
            text: 'Load the app once, then switch off your network connection and reload. It keeps working, including parsing, converting, diffing and validating. Software that needs a server cannot do that.',
          },
          {
            name: 'Read the source',
            text: 'The application is open source. Every place that makes a network request is in the repository and can be inspected.',
          },
        ],
      },
      { kind: 'heading', text: 'What is stored on your device', id: 'storage' },
      {
        kind: 'list',
        items: [
          'Your settings: theme, font size, tab width and similar preferences',
          'Your view preferences per format, so a CSV opens as a table next time',
          'Saved JSON Schemas and saved queries, if you create any',
          'Custom themes, if you make any',
          'Usage counts, only if you switch them on — they are off by default',
        ],
      },
      {
        kind: 'paragraph',
        text: 'All of it lives in your browser’s local storage on this device. Clearing your site data removes it. None of it is synchronised anywhere, because there is nowhere to synchronise it to.',
      },
      { kind: 'heading', text: 'What is not stored', id: 'not-stored' },
      {
        kind: 'list',
        items: [
          'File contents — never, anywhere, in any form',
          'Filenames — including in the conversion history, which is deliberately kept in memory only and lost when you close the tab',
          'Any identifier for you: no account, no cookie for tracking, no fingerprint',
        ],
      },
      { kind: 'heading', text: 'Requests that do leave your browser', id: 'network' },
      {
        kind: 'list',
        items: [
          'The application’s own code, fonts and assets, all from this domain. The typefaces are bundled rather than fetched from a font CDN, so no third party learns that you opened the app',
          'A file you explicitly ask to open from a URL — that request goes to the host you named, and only to hosts on a short allow-list',
          'Error reports, if a reporting endpoint has been configured for the deployment. These are scrubbed of anything that could contain file content before they are sent',
        ],
      },
      { kind: 'heading', text: 'Usage statistics', id: 'analytics' },
      {
        kind: 'paragraph',
        text: 'Counting is off unless you turn it on. When it is on, it records which formats and views you used and how long operations took — never filenames, never contents — and stores it in your browser’s IndexedDB. It is never transmitted. The dashboard shows you everything that was recorded, and the clear button genuinely empties the store.',
      },
      { kind: 'heading', text: 'Syncing between your devices', id: 'sync' },
      {
        kind: 'paragraph',
        text: 'Optional, off unless you turn it on, and never required. With it off the application contacts no server at all — which is the default, and what the network panel will show you.',
      },
      {
        kind: 'list',
        items: [
          'What syncs: your preferences, custom themes, saved JSON Schemas and saved JSONPath queries. Things you wrote, not things you opened.',
          'What never syncs: file contents and filenames. Not encrypted, not opt-in — there is no code path that can send them, and a test fails the build if one appears.',
          'Your validation history stays on this device, because it records which file was checked, and a filename is a filename.',
          'No email or password is asked for. An anonymous account is created for you, and you can attach an email later if you want the data recoverable after clearing your browser.',
          'You can delete everything stored for you, and the application keeps working exactly as before.',
        ],
      },
      { kind: 'heading', text: 'Advertising', id: 'advertising' },
      {
        kind: 'paragraph',
        text: 'Reference and guide pages may carry advertising from Google. The application itself does not, and will not: it contains no ad code at all. That is a property of the build rather than a promise — the test suite fails if any third-party request appears while the app is running.',
      },
      {
        kind: 'list',
        items: [
          'Where ads appear, Google may use cookies or device identifiers to select and measure them. That is ordinary behaviour for an ad network, and Google describes it on its own advertising page.',
          'Ads cannot see your files. Not because of a policy, but because the app carries no ad code and a file never leaves the tab it was opened in — there is no point at which an advertiser could observe one.',
          'In the EEA, the UK and Switzerland you are asked for consent before personalised ads are shown, and you can change that choice later.',
          'An ad blocker removes them. Nothing on this site is gated behind seeing an advert.',
        ],
      },
      { kind: 'cta', label: 'Open the app', href: '/' },
    ],
    faq: [
      {
        question: 'Are my files uploaded to a server?',
        answer:
          'No. Files are read and parsed by your browser. No request carries file content — not even with syncing switched on, which sends preferences and saved work only. You can confirm it in your browser’s network panel, or by disconnecting from the network, since the app keeps working.',
      },
      {
        question: 'Does fileviewer.dev track me?',
        answer:
          'Not in the application: no account, no tracking cookie, no third-party analytics script, and optional usage counting that is off by default, stored only on your device and never transmitted. Reference and guide pages may carry Google advertising, which does use cookies to select and measure ads — but the app itself contains no ad code, so nothing there observes what you open.',
      },
      {
        question: 'What data is stored in my browser?',
        answer:
          'Settings, view preferences, and anything you explicitly save — schemas, queries, custom themes. Never file contents or filenames. Clearing site data removes all of it.',
      },
      {
        question: 'Can I use it on confidential files?',
        answer:
          'That is what it is built for. The strongest assurance is not a policy but an architecture: there is no server to receive your file, so there is nothing to trust us not to do with it. Verify it yourself with the network panel before you rely on it.',
      },
    ],
    related: [
      { label: 'About this project', path: '/about' },
      { label: 'JSON viewer', path: '/json-viewer' },
    ],
    priority: 0.5,
    changefreq: 'yearly',
    group: 'guide',
    appHref: '/',
  },

  {
    path: '/about',
    title: 'About fileviewer.dev — Why It Exists and How It Is Built',
    description:
      'Why a file viewer that never uploads anything, what it is built with, and the design decisions behind it.',
    h1: 'About File Viewer',
    answer:
      'fileviewer.dev is a file viewer for JSON, YAML, XML, CSV and Markdown that runs entirely in your browser, built because the common alternative — pasting a config file into a website that uploads it — is a habit worth replacing.',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'About', path: '/about' },
    ],
    blocks: [
      { kind: 'heading', text: 'The problem', id: 'problem' },
      {
        kind: 'paragraph',
        text: 'Everyone has pasted something into an online JSON formatter. Usually it is harmless. Occasionally it is a config file with a live credential in it, and it has just been posted to a server belonging to someone you have never heard of, whose retention policy you did not read. The tools are useful enough that people keep doing it.',
      },
      {
        kind: 'paragraph',
        text: 'Browsers have been able to read and parse files locally for over a decade. There is no technical reason a viewer needs a server. This one does not have one.',
      },
      { kind: 'heading', text: 'How it is built', id: 'stack' },
      {
        kind: 'list',
        items: [
          'React 19 and TypeScript in strict mode, bundled with Vite',
          'Monaco — the editor from VS Code — bundled rather than loaded from a CDN, so the app works offline and no third-party script origin is needed',
          'Web Workers for parsing, conversion, diffing and graph layout, so a large file does not freeze the interface',
          'Zustand for state, with a rule that stores never import each other; cross-store behaviour lives in one coordination file',
          'Tailwind CSS v4, configured in CSS, with design tokens as custom properties so themes reach every surface',
          'A hand-written service worker generated at build time with the real asset manifest',
        ],
      },
      { kind: 'heading', text: 'Decisions worth explaining', id: 'decisions' },
      {
        kind: 'steps',
        items: [
          {
            name: 'No server, deliberately',
            text: 'It removes a class of privacy question entirely. It also removes features — there is no sharing, no sync, no history across devices — and that is the trade being made, not an oversight.',
          },
          {
            name: 'Diagnostics are editor markers',
            text: 'A marker gives the squiggle, the hover, the ruler tick and F8 navigation for free, and screen readers announce it. Reimplementing that with decorations would be more code and a worse result.',
          },
          {
            name: 'One analysis pipeline',
            text: 'The status bar, the problems panel and the editor squiggles all read the same parse result, so they cannot disagree about how many problems a file has.',
          },
          {
            name: 'Loss reporting on conversions',
            text: 'Every cross-format conversion loses something. Saying what, per file, before you rely on the output, is more useful than a success message.',
          },
          {
            name: 'Honest limits',
            text: 'The file-size ceiling is stated rather than advertised away. A tool that promises no limit and then refuses your file has spent your trust to win a comparison table.',
          },
        ],
      },
      { kind: 'heading', text: 'Accessibility', id: 'accessibility' },
      {
        kind: 'paragraph',
        text: 'Targeting WCAG 2.2 AA. Everything is reachable by keyboard, the split divider implements the ARIA separator pattern with arrow-key resize, validation status and progress are live regions, prefers-reduced-motion is honoured with an in-app override, and format is conveyed by icon shape as well as by colour. Every built-in theme is tested against its own contrast requirements — two shipped palettes were corrected when that test caught them failing.',
      },
      { kind: 'cta', label: 'Open the app', href: '/' },
    ],
    faq: [
      {
        question: 'Is fileviewer.dev free?',
        answer:
          'Yes. Viewing, validating, converting, diffing, querying and exporting are all free, with no account. The application carries no advertising; pages like this one do.',
      },
      {
        question: 'Is it open source?',
        answer:
          'Yes. The source is available, which is also what makes the privacy claim checkable rather than something you have to take on faith.',
      },
      {
        question: 'What browsers does it support?',
        answer:
          'Recent Chrome, Edge, Firefox and Safari — Chrome 111+, Edge 111+, Firefox 128+ and Safari 16.4+. It is a progressive web app and can be installed to your home screen or dock.',
      },
      {
        question: 'Can I embed it in my own documentation?',
        answer:
          'Yes. A small loader script mounts a sandboxed iframe on your page, and you can pass content and a theme to it, or point it at a file URL. The embedded viewer keeps the same guarantee: it does not upload what it renders.',
      },
    ],
    related: [
      { label: 'Privacy', path: '/privacy' },
      { label: 'Compare JSON viewers', path: '/best-json-viewer' },
      { label: 'JSON viewer', path: '/json-viewer' },
    ],
    priority: 0.5,
    changefreq: 'monthly',
    group: 'guide',
    appHref: '/',
  },
];
