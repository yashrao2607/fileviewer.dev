import type { FaqEntry, HowToStep, JsonLd } from './schema';

/** A block of page content. Rendered to static HTML; none of it needs JavaScript. */
export type Block =
  | { kind: 'lead'; text: string }
  | { kind: 'heading'; text: string; id?: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'steps'; items: { name: string; text: string }[] }
  | { kind: 'table'; caption?: string; head: string[]; rows: string[][] }
  | { kind: 'code'; language: string; caption?: string; code: string }
  | { kind: 'note'; text: string }
  | { kind: 'cta'; label: string; href: string; note?: string };

export interface RelatedLink {
  label: string;
  path: string;
}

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
  /** Sitemap priority, 0–1. */
  priority: number;
  changefreq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  /** Which sub-sitemap this page belongs to. */
  group: 'core' | 'convert' | 'guide';
  /** Deep link into the app, e.g. `/?format=json&view=tree`. */
  appHref: string;
}
