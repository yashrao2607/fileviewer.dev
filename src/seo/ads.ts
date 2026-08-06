import { adsenseClient } from './site';
import type { Block, SeoPage } from './types';

/**
 * Advertising on the content pages, and only there.
 *
 * The application at `/` carries no ad code at all — not as a policy someone
 * has to remember, but because nothing here is reachable from the client
 * bundle: this module is build-time only, and `e2e/privacy.spec.ts` fails on any
 * third-party request the app makes. The whole point of the product is that a
 * file never leaves the tab, and an ad script in the workspace would be the one
 * change that makes that claim unverifiable.
 *
 * Everything below is inert until `ADSENSE_CLIENT` is set, so this can ship
 * before AdSense has reviewed the site.
 */

/**
 * Origins AdSense needs. Applied only to pages that actually carry a slot.
 *
 * `adtrafficquality.google` is the one nobody expects. It is Google's own
 * invalid-traffic detection, loaded by the ad script rather than by the page, so
 * it appears in no snippet you are given — and omitting it does not break the
 * advert visibly, it just blocks the fraud check and silently degrades what the
 * account is credited for. `e2e/privacy.spec.ts` is what surfaced it: the test
 * watches real requests, so it saw an origin no amount of reading the
 * documentation would have produced.
 */
const AD_ORIGINS = {
  script: [
    'https://pagead2.googlesyndication.com',
    'https://partner.googleadservices.com',
    'https://tpc.googlesyndication.com',
    'https://www.googletagservices.com',
    'https://adservice.google.com',
  ],
  frame: [
    'https://googleads.g.doubleclick.net',
    'https://tpc.googlesyndication.com',
    'https://www.google.com',
    'https://ep2.adtrafficquality.google',
  ],
  connect: [
    'https://pagead2.googlesyndication.com',
    'https://googleads.g.doubleclick.net',
    'https://ep1.adtrafficquality.google',
    'https://ep2.adtrafficquality.google',
  ],
} as const;

/**
 * The strict policy every content page gets by default.
 *
 * `script-src 'none'` is the strongest statement a page can make: not "we do not
 * use script", but "a script cannot run here even if one were injected".
 */
export const STRICT_CSP =
  "default-src 'self'; script-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; " +
  "connect-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'";

/**
 * The policy for a page carrying ads.
 *
 * Meaningfully weaker, which is exactly why it is applied per page rather than
 * site-wide. `img-src https:` is unavoidable — creatives are served from
 * arbitrary advertiser hosts — but `object-src 'none'` and `form-action 'none'`
 * survive, so a creative still cannot embed a plugin or post a form.
 */
export function adCsp(): string {
  return (
    "default-src 'self'; " +
    `script-src 'self' 'unsafe-inline' ${AD_ORIGINS.script.join(' ')}; ` +
    "style-src 'unsafe-inline'; " +
    'img-src https: data:; ' +
    `frame-src ${AD_ORIGINS.frame.join(' ')}; ` +
    `connect-src ${AD_ORIGINS.connect.join(' ')}; ` +
    "object-src 'none'; base-uri 'self'; form-action 'none'"
  );
}

/**
 * Whether this page actually renders advertising in this build.
 *
 * Deliberately stricter than "opted in and configured". A hub page like `/blog`
 * is mostly links and has no section break to put a slot before, so it opts in
 * and still gets nothing — and a page with no advert must not pay for one with a
 * weaker policy and a script it never uses. Asking the placement rules rather
 * than the flag keeps the CSP tied to what the page contains.
 */
export function pageHasAds(page: SeoPage): boolean {
  if (page.ads !== true || adsenseClient() === null) return false;
  return slotPositions(page.blocks, faqWords(page)).length > 0;
}

/**
 * Words in the questions section, which the block list does not contain.
 *
 * Counted because it is real content the reader scrolls through — four answers
 * is often a couple of hundred words. Leaving it out made every page look
 * shorter than it is and capped almost all of them at a single slot, which is
 * a different policy from the one that was intended.
 */
export function faqWords(page: SeoPage): number {
  return (page.faq ?? [])
    .map((entry) => `${entry.question} ${entry.answer}`)
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length;
}

/**
 * How many slots a page of this length may carry.
 *
 * Three units on a six-hundred-word page reads as a content farm to a reader and
 * to Google's own quality systems, and "ads exceeding content" is an enforceable
 * AdSense policy rather than a matter of taste.
 */
function slotBudget(words: number): number {
  if (words < 500) return 1;
  if (words < 800) return 2;
  return 3;
}

/** Rough word count of a page's prose, for the density budget. */
function wordsIn(blocks: readonly Block[]): number {
  let words = 0;
  for (const block of blocks) {
    if (block.kind === 'paragraph' || block.kind === 'lead' || block.kind === 'note') {
      words += block.text.split(/\s+/).length;
    } else if (block.kind === 'list') {
      words += block.items.join(' ').split(/\s+/).length;
    } else if (block.kind === 'steps') {
      words += block.items
        .map((item) => item.text)
        .join(' ')
        .split(/\s+/).length;
    }
  }
  return words;
}

/**
 * Where slots go, as indices into the block list.
 *
 * Placement is decided here rather than written into each page so that density
 * is one reviewable policy instead of forty-two independent judgements.
 *
 * A slot is only ever placed *before a heading*. That keeps it out of the middle
 * of an explanation, and — more importantly — out of the `answer` and `qa`
 * elements, which carry `speakable` structured data. An ad inside marked-up
 * answer text risks the rich-result eligibility the whole SEO layer depends on.
 */
export function slotPositions(blocks: readonly Block[], extraWords = 0): number[] {
  const budget = slotBudget(wordsIn(blocks) + extraWords);

  const headings = blocks
    .map((block, index) => ({ block, index }))
    .filter(({ block }) => block.kind === 'heading' && (block.level ?? 2) === 2)
    // Never immediately after the lead: the reader has not reached the content
    // they came for, and an ad above the fold on a reference page is the
    // placement most likely to be read as spam.
    .filter(({ index }) => index > 1)
    .map(({ index }) => index);

  if (headings.length === 0) return [];

  // Spread across the page rather than clustering at the top, so a reader
  // scrolling to the end passes at most one on the way.
  const step = Math.max(1, Math.floor(headings.length / budget));
  const positions: number[] = [];
  for (let slot = 0; slot < budget && slot * step < headings.length; slot++) {
    const at = headings[slot * step];
    if (at !== undefined) positions.push(at);
  }

  return positions;
}

/**
 * One ad slot.
 *
 * The container reserves its height with `min-height` before anything loads.
 * An unreserved slot is the single largest cause of cumulative layout shift,
 * and CLS is a ranking signal — so an ad that pushes the article down costs
 * search position as well as the reader's place on the page.
 *
 * Labelled, because an unlabelled ad next to technical prose is the kind of
 * ambiguity that makes people distrust the content around it.
 */
export function renderAdSlot(): string {
  const client = adsenseClient();
  if (!client) return '';

  return `<aside class="ad" aria-label="Advertisement">
        <span class="ad-label">Advertisement</span>
        <ins class="adsbygoogle" style="display:block" data-ad-client="${client}" data-ad-format="auto" data-full-width-responsive="true"></ins>
      </aside>`;
}

/**
 * The ownership tag AdSense looks for.
 *
 * Distinct from the loader, and needed earlier: this is how AdSense confirms the
 * site is yours during review, so it belongs on every page — including the ones
 * that carry no advertising and the application shell — while the loader belongs
 * only where a slot exists. It is a meta tag, so it executes nothing and does not
 * weaken any policy.
 */
export function renderAdsenseMeta(): string {
  const client = adsenseClient();
  if (!client) return '';

  return `<meta name="google-adsense-account" content="${client}" />`;
}

/** The loader, emitted once per page that has at least one slot. */
export function renderAdScript(): string {
  const client = adsenseClient();
  if (!client) return '';

  return `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}" crossorigin="anonymous"></script>`;
}

/**
 * `ads.txt` — IAB Authorized Digital Sellers.
 *
 * A public list of who is allowed to sell this domain's inventory. Without it,
 * a growing share of programmatic buyers treat the inventory as unauthorised
 * and simply do not bid, so the practical effect of omitting it is lower
 * revenue rather than an error anyone would notice.
 *
 * `DIRECT` because the publisher account owns the inventory outright, and
 * `f08c47fec0942fa0` is Google's certification authority ID — a fixed, public
 * value, identical for every AdSense publisher.
 *
 * Returns null when unconfigured, and the build emits no file rather than an
 * empty one: an `ads.txt` naming nobody is worse than none, since it positively
 * asserts that no seller is authorised.
 */
export function renderAdsTxt(): string | null {
  const client = adsenseClient();
  if (!client) return null;

  const publisher = client.replace(/^ca-/, '');
  return `# Authorized Digital Sellers for this domain.
# https://iabtechlab.com/ads-txt/
google.com, ${publisher}, DIRECT, f08c47fec0942fa0
`;
}
