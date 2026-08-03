import type { FaqEntry, HowToStep, JsonLd } from './schema';

/** A block of page content. Rendered to static HTML; none of it needs JavaScript. */
export type Block =
  | { kind: 'lead'; text: string }
  /** A section heading. Level 2 by default; 3 for a subsection of one. */
  | { kind: 'heading'; text: string; id?: string; level?: 2 | 3 }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; items: string[]; ordered?: boolean }
  | { kind: 'steps'; items: { name: string; text: string }[] }
  | { kind: 'table'; caption?: string; head: string[]; rows: string[][] }
  | { kind: 'code'; language: string; caption?: string; code: string }
  | { kind: 'note'; text: string }
  | { kind: 'quote'; text: string; cite?: string }
  | { kind: 'cta'; label: string; href: string; note?: string };

export interface RelatedLink {
  label: string;
  path: string;
}

/** Which sub-sitemap a page belongs to, and how it is treated. */
export type PageGroup = 'core' | 'convert' | 'guide' | 'blog';

export interface SeoPage {
  /** Site-relative path, without a trailing slash. `/` is the home page. */
  path: string;
  title: string;
  /** Meta description. Kept under ~155 characters. */
  description: string;
  h1: string;
  /**
   * The single sentence that answers the page's query.
   *
   * Rendered first, in bold, and reused verbatim as the first FAQ answer where
   * one applies. This is the passage an AI overview quotes, so it has to stand
   * alone without the rest of the page.
   */
  answer: string;
  blocks: Block[];
  faq?: FaqEntry[];
  howTo?: { name: string; description: string; steps: HowToStep[] };
  /** Extra JSON-LD beyond the breadcrumb and FAQ the renderer adds. */
  schema?: JsonLd[];
  breadcrumb: { name: string; path: string }[];
  related: RelatedLink[];
  /**
   * Whether this page may carry advertising.
   *
   * Off unless set. Slot positions are decided by the renderer rather than
   * written into `blocks`, so density stays a policy in one place instead of
   * something forty-two page files can each get wrong.
   *
   * Never enable on `/privacy` or `/about`: a page explaining the advertising
   * should not be selling any, and the ad script would contradict the CSP those
   * pages are meant to demonstrate.
   */
  ads?: boolean;
  /** Sitemap priority, 0–1. */
  priority: number;
  changefreq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  group: PageGroup;
  /** Deep link into the app, e.g. `/?format=json&view=tree`. */
  appHref: string;
  /**
   * Reading time in minutes, shown on long articles.
   *
   * Stated rather than computed at render time so it appears in the page model
   * a test can check, and so an author can correct an estimate the word count
   * gets wrong — a page dense with code reads slower than its length suggests.
   */
  readingMinutes?: number;
  /**
   * Set on pages that are articles rather than product pages.
   *
   * Drives `Article` structured data and the "last reviewed" line. Content that
   * makes claims about a moving target needs a visible date; a page describing
   * a stable feature does not, and stamping one on it only invites a staleness
   * signal it has not earned.
   */
  article?: {
    /** ISO date, `YYYY-MM-DD`. */
    published: string;
    /** A one-line statement of who wrote it and why they would know. */
    credentials?: string;
  };
}
