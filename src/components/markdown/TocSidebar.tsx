import { X } from 'lucide-react';
import { type RefObject, useEffect, useMemo, useState } from 'react';
import type { TocItem } from '@/lib/formats/markdownUtils';
import { cn } from '@/lib/utils';

interface TocSidebarProps {
  toc: TocItem[];
  scrollRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
}

function flatten(items: TocItem[]): TocItem[] {
  return items.flatMap((item) => [item, ...flatten(item.children)]);
}

/**
 * Outline sidebar.
 *
 * The active entry is tracked with an IntersectionObserver rather than a
 * scroll handler: the browser computes visibility off the main thread, so a
 * long document does not pay for a listener on every scroll frame.
 */
export function TocSidebar({ toc, scrollRef, onClose }: TocSidebarProps) {
  const flat = useMemo(() => flatten(toc), [toc]);
  const [activeSlug, setActiveSlug] = useState<string | null>(flat[0]?.slug ?? null);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container || flat.length === 0) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const headings = flat
      .map((item) => container.querySelector(`#${CSS.escape(item.slug)}`))
      .filter((element): element is Element => element !== null);

    if (headings.length === 0) return;

    const visible = new Set<string>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }

        // Several headings can be on screen at once; the topmost one in
        // document order is the section the reader is actually in.
        const current = flat.find((item) => visible.has(item.slug));
        if (current) setActiveSlug(current.slug);
      },
      {
        root: container,
        // Treat the top fifth of the viewport as "here", so a heading counts
        // as active from the moment it reaches the top rather than the middle.
        rootMargin: '0px 0px -80% 0px',
        threshold: 0,
      },
    );

    for (const heading of headings) observer.observe(heading);
    return () => observer.disconnect();
  }, [flat, scrollRef]);

  const scrollTo = (slug: string) => {
    const target = scrollRef.current?.querySelector(`#${CSS.escape(slug)}`);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setActiveSlug(slug);
  };

  return (
    <nav
      aria-label="Table of contents"
      className="flex w-56 shrink-0 flex-col border-r border-subtle bg-deepest"
    >
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-subtle px-3">
        <h2 className="text-[0.6875rem] font-semibold tracking-wider text-tertiary uppercase">
          Contents
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Hide table of contents"
          className="rounded p-1 text-tertiary transition-colors hover:bg-hover hover:text-primary"
        >
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>

      <ul className="min-h-0 flex-1 list-none overflow-y-auto p-1">
        {flat.map((item) => (
          <li key={item.slug}>
            <button
              type="button"
              onClick={() => scrollTo(item.slug)}
              aria-current={activeSlug === item.slug ? 'location' : undefined}
              style={{ paddingLeft: `${(item.level - 1) * 10 + 8}px` }}
              className={cn(
                'block w-full truncate rounded py-1 pr-2 text-left text-xs transition-colors',
                activeSlug === item.slug
                  ? 'bg-accent-muted font-medium text-accent'
                  : 'text-secondary hover:bg-hover hover:text-primary',
              )}
              title={item.text}
            >
              {item.text}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
