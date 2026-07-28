import { List, PanelRightClose } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import 'katex/dist/katex.min.css';
import '@/styles/markdown.css';
import { useResponsive } from '@/hooks/useResponsive';
import { slugify } from '@/lib/formats/markdown';
import { generateToc } from '@/lib/formats/markdownUtils';
import { isMermaidFence } from '@/lib/markdown/mermaid';
import { cn } from '@/lib/utils';
import { useSearchStore } from '@/stores/searchStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useViewStore } from '@/stores/viewStore';
import type { FileTab } from '@/types/file';
import { MermaidDiagram } from './MermaidDiagram';
import { markdownSanitizeSchema } from './sanitizeSchema';
import { TocSidebar } from './TocSidebar';

/**
 * Documents past this size are not rendered.
 *
 * react-markdown builds a React element per node; a 5 MB document produces
 * hundreds of thousands of them and locks the tab. Refusing with an
 * explanation beats an unresponsive page.
 */
const MAX_PREVIEW_BYTES = 2 * 1024 * 1024;

/** Give every heading a stable id so the TOC and search can link to it. */
function headingId(children: React.ReactNode): string {
  const text = extractText(children);
  return slugify(text);
}

function extractText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (node && typeof node === 'object' && 'props' in node) {
    const props = (node as { props?: { children?: React.ReactNode } }).props;
    return extractText(props?.children);
  }
  return '';
}

/** True when a <pre>'s child is the diagram element rather than a code block. */
function containsMermaid(node: React.ReactNode): boolean {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some(containsMermaid);
  if (!('type' in node)) return false;
  return (node as { type?: unknown }).type === MermaidDiagram;
}

export function MarkdownPreview({ tab }: { tab: FileTab }) {
  const fontSize = useSettingsStore((state) => state.fontSize);
  const lineHeight = useSettingsStore((state) => state.lineHeight);

  const viewState = useViewStore((state) => state.getViewState(tab.id, 'preview'));
  const setViewState = useViewStore((state) => state.setViewState);
  // The contents sidebar takes half a phone's width away from the document it
  // is a contents list *for*, so it starts closed there regardless of the
  // stored preference; the toggle still opens it.
  const { isMobile } = useResponsive();
  const [showToc, setShowToc] = useState(() => viewState.previewShowToc && !isMobile);

  const activeResult = useSearchStore((state) => state.activeResult());
  const scrollRef = useRef<HTMLDivElement>(null);

  const toc = useMemo(() => generateToc(tab.content), [tab.content]);
  const tooLarge = tab.content.length > MAX_PREVIEW_BYTES;

  useEffect(() => {
    setViewState(tab.id, 'preview', { previewShowToc: showToc });
  }, [showToc, setViewState, tab.id]);

  // Scroll to the heading a search result belongs to.
  useEffect(() => {
    if (activeResult?.view !== 'preview') return;
    const slug = activeResult.path.replace(/^#/, '');
    const target = scrollRef.current?.querySelector(`#${CSS.escape(slug)}`);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [activeResult]);

  const components = useMemo(
    () => ({
      h1: ({ children, ...props }: React.ComponentPropsWithoutRef<'h1'>) => (
        <h1 id={headingId(children)} {...props}>
          {children}
        </h1>
      ),
      h2: ({ children, ...props }: React.ComponentPropsWithoutRef<'h2'>) => (
        <h2 id={headingId(children)} {...props}>
          {children}
        </h2>
      ),
      h3: ({ children, ...props }: React.ComponentPropsWithoutRef<'h3'>) => (
        <h3 id={headingId(children)} {...props}>
          {children}
        </h3>
      ),
      h4: ({ children, ...props }: React.ComponentPropsWithoutRef<'h4'>) => (
        <h4 id={headingId(children)} {...props}>
          {children}
        </h4>
      ),
      h5: ({ children, ...props }: React.ComponentPropsWithoutRef<'h5'>) => (
        <h5 id={headingId(children)} {...props}>
          {children}
        </h5>
      ),
      h6: ({ children, ...props }: React.ComponentPropsWithoutRef<'h6'>) => (
        <h6 id={headingId(children)} {...props}>
          {children}
        </h6>
      ),
      // Wrapped so a wide table scrolls inside its own box rather than
      // forcing the whole document sideways.
      table: ({ children, ...props }: React.ComponentPropsWithoutRef<'table'>) => (
        <div className="markdown-table-wrapper">
          <table {...props}>{children}</table>
        </div>
      ),
      a: ({ children, href, ...props }: React.ComponentPropsWithoutRef<'a'>) => (
        <a
          href={href}
          // External links open detached: noopener stops the target reaching
          // back through window.opener.
          {...(href?.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          {...props}
        >
          {children}
        </a>
      ),
      img: ({ ...props }: React.ComponentPropsWithoutRef<'img'>) => (
        <img loading="lazy" decoding="async" {...props} alt={props.alt ?? ''} />
      ),
      // A ```mermaid fence becomes a drawn diagram rather than highlighted
      // source. Everything else falls through to rehype-highlight untouched.
      code: ({ className, children, ...props }: React.ComponentPropsWithoutRef<'code'>) => {
        const language = /language-(\w+)/.exec(className ?? '')?.[1];

        if (isMermaidFence(language)) {
          // react-markdown keeps the fence's trailing newline; Mermaid treats
          // it as an empty statement on some diagram types.
          return <MermaidDiagram code={String(children).trimEnd()} />;
        }

        return (
          <code className={className} {...props}>
            {children}
          </code>
        );
      },
      // react-markdown wraps a fence in <pre><code>; a diagram replaces the
      // whole block, so the <pre> would otherwise box it in monospace styling.
      pre: ({ children, ...props }: React.ComponentPropsWithoutRef<'pre'>) => {
        if (containsMermaid(children)) return <>{children}</>;
        return <pre {...props}>{children}</pre>;
      },
    }),
    [],
  );

  if (tooLarge) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
        <p className="text-sm text-secondary">This document is too large to preview.</p>
        <p className="max-w-sm text-xs text-tertiary">
          Rendering {(tab.content.length / 1024 / 1024).toFixed(1)} MB of Markdown would stop the
          page responding. The Code view handles it comfortably.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0">
      {showToc && toc.length > 0 && (
        <TocSidebar toc={toc} scrollRef={scrollRef} onClose={() => setShowToc(false)} />
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex h-8 shrink-0 items-center gap-1 border-b border-subtle px-2">
          <button
            type="button"
            onClick={() => setShowToc((value) => !value)}
            aria-pressed={showToc}
            aria-label="Toggle table of contents"
            disabled={toc.length === 0}
            className={cn(
              'flex items-center gap-1 rounded px-1.5 py-0.5 text-[0.6875rem] transition-colors',
              'disabled:opacity-40',
              showToc
                ? 'bg-accent-muted text-accent'
                : 'text-tertiary hover:bg-hover hover:text-primary',
            )}
          >
            {showToc ? (
              <PanelRightClose className="h-3 w-3" aria-hidden="true" />
            ) : (
              <List className="h-3 w-3" aria-hidden="true" />
            )}
            Contents
          </button>

          <span className="ml-auto text-[0.6875rem] text-tertiary">
            {toc.length > 0 ? `${countHeadings(toc)} headings` : 'No headings'}
          </span>
        </div>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto">
          <article
            className="markdown-preview mx-auto max-w-3xl px-6 py-6"
            style={{ fontSize: `${fontSize + 1}px`, lineHeight }}
          >
            <ReactMarkdown
              remarkPlugins={[remarkGfm, remarkMath]}
              rehypePlugins={[
                // Order matters: raw HTML is parsed into the tree, then
                // sanitised, then decorated. Sanitising last would let a
                // highlighter or KaTeX inject nodes that were never checked.
                rehypeRaw,
                [rehypeSanitize, markdownSanitizeSchema],
                // rehype-highlight statically imports highlight.js's common
                // grammar set, so restricting `languages` cannot shrink it — and
                // a README may contain any language, so the full set is the
                // honest trade. The whole preview is a lazily loaded chunk.
                [rehypeHighlight, { detect: true, ignoreMissing: true }],
                [rehypeKatex, { output: 'htmlAndMathml', throwOnError: false }],
              ]}
              components={components}
            >
              {tab.content}
            </ReactMarkdown>
          </article>
        </div>
      </div>
    </div>
  );
}

function countHeadings(toc: ReturnType<typeof generateToc>): number {
  return toc.reduce((total, item) => total + 1 + countHeadings(item.children), 0);
}
