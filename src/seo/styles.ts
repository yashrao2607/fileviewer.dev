/**
 * Styles for the static landing pages, inlined into each document.
 *
 * Inlined rather than linked because these pages exist to be fast and
 * self-contained: a separate stylesheet is a second round trip before the page
 * can paint, and at this size it costs less to ship the rules than to fetch
 * them. Deliberately independent of the application's Tailwind build — a
 * content page must not wait on the app's CSS, and must not break when it
 * changes.
 *
 * System fonts only. A web font is a request to a third party before first
 * paint, which is the opposite of what a page promising privacy should do.
 */
export const PAGE_STYLES = `
:root {
  --bg: #0d0d0f;
  --surface: #1a1a1e;
  --elevated: #26262b;
  --border: #2e2e35;
  --text: #e8e8ed;
  --muted: #a1a1ac;
  --faint: #7a7a86;
  --accent: #8b7cf8;
  --accent-ink: #0d0d0f;
  --radius: 10px;
  --measure: 44rem;
}

@media (prefers-color-scheme: light) {
  :root {
    --bg: #ffffff;
    --surface: #f7f7f9;
    --elevated: #f0f0f3;
    --border: #e0e0e4;
    --text: #16161a;
    --muted: #4a4a55;
    --faint: #6a6a76;
    --accent: #5b4bd6;
    --accent-ink: #ffffff;
  }
}

*, *::before, *::after { box-sizing: border-box; }

html { -webkit-text-size-adjust: 100%; }

body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font: 16px/1.65 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
    "Helvetica Neue", Arial, sans-serif;
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;
}

.skip {
  position: absolute;
  left: -9999px;
  top: 0;
  padding: 0.6rem 1rem;
  background: var(--accent);
  color: var(--accent-ink);
  z-index: 10;
}
.skip:focus { left: 0; }

a { color: var(--accent); text-decoration-thickness: 1px; text-underline-offset: 2px; }
a:hover { text-decoration-thickness: 2px; }

:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 3px; }

header.site, footer.site {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1.25rem;
  max-width: var(--measure);
  margin: 0 auto;
  padding: 1rem 1.25rem;
}

header.site { border-bottom: 1px solid var(--border); }
footer.site {
  border-top: 1px solid var(--border);
  margin-top: 3rem;
  color: var(--faint);
  font-size: 0.875rem;
}
footer.site p { margin: 0; flex-basis: 100%; }

.brand {
  font-weight: 650;
  font-size: 1.05rem;
  text-decoration: none;
  color: var(--text);
  margin-right: auto;
}
.brand-accent { color: var(--accent); }

header.site nav, footer.site nav { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; font-size: 0.9rem; }

main {
  max-width: var(--measure);
  margin: 0 auto;
  padding: 1.5rem 1.25rem 0;
}

.breadcrumb ol {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  list-style: none;
  margin: 0 0 1.25rem;
  padding: 0;
  font-size: 0.8125rem;
  color: var(--faint);
}
.breadcrumb li + li::before { content: "/"; margin-right: 0.4rem; color: var(--border); }

h1 {
  font-size: clamp(1.75rem, 5vw, 2.4rem);
  line-height: 1.2;
  letter-spacing: -0.02em;
  margin: 0 0 1rem;
}

h2 {
  font-size: 1.3rem;
  line-height: 1.3;
  letter-spacing: -0.01em;
  margin: 2.5rem 0 0.75rem;
  padding-top: 0.5rem;
  border-top: 1px solid var(--border);
}

h3 { font-size: 1.05rem; margin: 1.5rem 0 0.4rem; }

p { margin: 0 0 1rem; }

.answer {
  font-size: 1.125rem;
  line-height: 1.6;
  padding: 1rem 1.15rem;
  background: var(--surface);
  border: 1px solid var(--border);
  border-left: 3px solid var(--accent);
  border-radius: var(--radius);
  margin-bottom: 1.75rem;
}
.answer strong { font-weight: 500; }

ul { padding-left: 1.25rem; margin: 0 0 1rem; }
li { margin-bottom: 0.4rem; }

.steps { margin: 0 0 1rem; }
.steps dt { font-weight: 600; margin-top: 1rem; }
.steps dd { margin: 0.25rem 0 0; color: var(--muted); }

.table-wrap { overflow-x: auto; margin: 0 0 1.25rem; }
table { border-collapse: collapse; width: 100%; font-size: 0.9375rem; }
caption { text-align: left; color: var(--faint); font-size: 0.8125rem; padding-bottom: 0.5rem; }
th, td { text-align: left; padding: 0.55rem 0.75rem; border-bottom: 1px solid var(--border); vertical-align: top; }
th { color: var(--faint); font-weight: 600; font-size: 0.8125rem; text-transform: uppercase; letter-spacing: 0.03em; }

code {
  font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
  font-size: 0.9em;
  background: var(--elevated);
  padding: 0.1em 0.35em;
  border-radius: 4px;
}

figure.code { margin: 0 0 1.25rem; }
figure.code pre {
  overflow-x: auto;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 0.9rem 1rem;
  margin: 0;
}
figure.code code { background: none; padding: 0; }
figcaption { color: var(--faint); font-size: 0.8125rem; padding-top: 0.4rem; }

.note {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 0.85rem 1rem;
  margin: 0 0 1.25rem;
  color: var(--muted);
  font-size: 0.9375rem;
}

.cta { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin: 1.5rem 0; }
.button {
  display: inline-block;
  background: var(--accent);
  color: var(--accent-ink);
  font-weight: 600;
  text-decoration: none;
  padding: 0.7rem 1.25rem;
  border-radius: var(--radius);
  /* 44px minimum touch target. */
  min-height: 44px;
  line-height: 1.75;
}
.button:hover { filter: brightness(1.08); }
.cta-note { color: var(--faint); font-size: 0.875rem; }

.byline {
  margin: -0.5rem 0 1.5rem;
  font-size: 0.875rem;
  color: var(--faint);
}
.byline p { margin: 0 0 0.25rem; }
.byline .dot { padding: 0 0.35rem; }
.credentials { color: var(--muted); font-style: italic; }

blockquote {
  margin: 0 0 1.25rem;
  padding: 0.25rem 0 0.25rem 1rem;
  border-left: 3px solid var(--border);
  color: var(--muted);
}
blockquote p { margin: 0; }
blockquote footer { font-size: 0.875rem; color: var(--faint); padding-top: 0.35rem; }

ol { padding-left: 1.35rem; margin: 0 0 1rem; }

.qa { margin-bottom: 1.25rem; }
.qa h3 { margin-top: 0; }
.qa p { color: var(--muted); margin-bottom: 0; }

.related ul { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem 1.25rem; }
.related li { margin: 0; }

/* Advertising.

   min-height is the load-bearing property here. An ad slot that sizes itself only
   once the creative arrives shoves everything below it down the page, and that
   shift is both the reader losing their place and a measurable CLS penalty on a
   page whose whole advantage is that it renders instantly. Reserving the space
   up front means the slot is empty for a moment instead of disruptive.

   The height matches AdSense's responsive default for a content column. */
.ad {
  display: block;
  min-height: 280px;
  margin: 2rem 0;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 8px;
  overflow: hidden;
  background: var(--surface, transparent);
}

/* Labelled, because an unmarked advert beside technical prose is the ambiguity
   that makes a reader distrust the writing around it. */
.ad-label {
  display: block;
  padding: 0.35rem 0.6rem;
  font-size: 0.6875rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--faint);
}

.ad .adsbygoogle { display: block; width: 100%; }

/* Collapse a slot that did not fill.

   Reserving height stops layout shift when an advert arrives, but a slot that
   never fills would then sit there as an empty bordered box — which is what a
   reader with an ad blocker sees, and what everyone sees before the account is
   approved. AdSense marks those with data-ad-status="unfilled", so they are removed
   from the flow entirely rather than left as a hole in the article. */
.ad:has(ins[data-ad-status='unfilled']) {
  display: none;
}

/* The frame only appears once there is something inside it. Before that the
   space is reserved but invisible, so a slow-loading advert costs no shift and
   an absent one costs nothing at all. */
.ad:not(:has(ins[data-ad-status='filled'])) {
  border-color: transparent;
  background: transparent;
}

.ad:not(:has(ins[data-ad-status='filled'])) .ad-label {
  visibility: hidden;
}

@media (max-width: 640px) {
  /* Shorter on a phone: 280px of reserved space is a large share of the
     viewport, and a tall gap reads as a broken page while it is empty. */
  .ad { min-height: 250px; margin: 1.5rem 0; }
}

@media (prefers-reduced-motion: reduce) {
  * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
}
`.trim();
