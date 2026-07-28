# SEO Strategy: fileviewer.dev — Phase 3

## International SEO & Scale

> **When:** Weeks 13-18 (after Phase 2)
> **Goal:** 8 international markets, scale content to 200+ articles, passive link systems, algorithm-proof technical SEO, analytics maturity for revenue preparation
> **Phase 2 pre-reqs:** 200+ pages indexed, 5K weekly clicks, DA 22-35, rich results active

---

## PART 3.1: International SEO — 8 Language Markets

### 3.1.1 Market Selection & Prioritization

```yaml
Tier 1 — High priority (Month 1):
  Japanese (ja):  JSON ビューワー 4.5K/mo — 2nd largest dev population
  Portuguese (pt-BR): visualizador JSON 2.1K/mo — huge Brazilian dev community
  Spanish (es): visor JSON 1.8K/mo — Spain + LATAM developers

Tier 2 — Medium priority (Month 2):
  German (de): JSON Viewer 2.4K/mo — German devs buy premium tools
  French (fr): visualiseur JSON 880/mo — strong French dev community
  Chinese (zh-CN): JSON 查看器 1.8K/mo — massive volume, competitive

Tier 3 — Niche priority (Month 3):
  Korean (ko): JSON 뷰어 720/mo — Korean devs are early adopters
  Russian (ru): JSON просмотрщик 390/mo — dev community, Cyrillic search
```

### 3.1.2 URL Structure & hreflang

```yaml
URL structure: Subdirectory (best for SEO, no extra infra):
  English:   /json-viewer
  Japanese:  /ja/json-viewer
  Portuguese: /pt/visualizador-json
  Spanish:   /es/visor-json
  German:    /de/json-viewer
  French:    /fr/visualiseur-json
  Chinese:   /zh/json-viewer
  Korean:    /ko/json-viewer
  Russian:   /ru/json-viewer

hreflang in <head> (EVERY page):
  <link rel="alternate" hreflang="en" href="https://fileviewer.dev/json-viewer" />
  <link rel="alternate" hreflang="ja" href="https://fileviewer.dev/ja/json-viewer" />
  <link rel="alternate" hreflang="pt" href="https://fileviewer.dev/pt/visualizador-json" />
  <link rel="alternate" hreflang="es" href="https://fileviewer.dev/es/visor-json" />
  <link rel="alternate" hreflang="de" href="https://fileviewer.dev/de/json-viewer" />
  <link rel="alternate" hreflang="fr" href="https://fileviewer.dev/fr/visualiseur-json" />
  <link rel="alternate" hreflang="zh" href="https://fileviewer.dev/zh/json-viewer" />
  <link rel="alternate" hreflang="ko" href="https://fileviewer.dev/ko/json-viewer" />
  <link rel="alternate" hreflang="ru" href="https://fileviewer.dev/ru/json-viewer" />
  <link rel="alternate" hreflang="x-default" href="https://fileviewer.dev/json-viewer" />

Sitemap: Single unified sitemap with <xhtml:link> for hreflang annotations
Language selector: Footer picker + browser auto-detect (Accept-Language) + localStorage preference
```

### 3.1.3 Translation Strategy

```yaml
Tier 1 — Machine Translation + Human Review (ALL format + conversion pages):
  ~200 pages × 9 languages = 1,800 page variants
  Process: DeepL API (~$200) → human spot-check (~$500) → fix technical terms
  Total: ~$700 one-time

Tier 2 — Professional Translation (Homepage + 5 format + 10 conversion + 20 blog):
  ~36 pages × 8 languages = 288 pages
  Process: Native speaker translator + developer review + SEO adaptation
  Cost: ~$50/page = $14,400 (or ~$8K via Gengo/OneSky subscription)

Tier 3 — Community Translation (long-tail + future):
  GitHub Discussions / Crowdin for community contributions
  Incentive: credit on page, free premium tier access
  Quality gate: two reviews per translation

Translation priority (per language):
  Month 1: Format pages (5) + Homepage + Top 5 conversions = 11 pages
  Month 2: All 25 conversions = 25 pages
  Month 3: Top 10 blog + tool pages (5) + comparison pages (5) = 20 pages
```

### 3.1.4 International Keyword Adaptation

Keywords are NOT directly translated — they're adapted per language with local keyword research:

```yaml
Japanese: target JSON ビューワー (4.5K) + JSON 表示ツール (890) + JSON 整形 (720)
Portuguese: target visualizador JSON (2.1K) + editor JSON online (1.2K) + formatador JSON (590)
German: target JSON Viewer (2.4K — Germans use English term!) + JSON Formatierer (390)
Spanish: target visor JSON (1.8K) + editor JSON online (880) + formateador JSON (390)

Process per language:
  1. Export English keyword list
  2. Use Ahrefs/Google Keyword Planner in target country
  3. Collect local equivalents + local-only variations
  4. Score with same Volume × Comp × Relevance × Intent formula
  5. Map to localized URLs
  6. Update H1, title, description with local keywords

Target: 100-200 keywords tracked per language = ~1,200 international keywords
```

### 3.1.5 Per-Market Content Additions

```yaml
Japanese: List/ranking articles work best
  「【2025年最新】JSONビューワーおすすめ10選」(Best 10 JSON Viewers 2025)
  「JSONとYAMLの違いとは」(JSON vs YAML)
  「エンジニアのためのJSON整形ツール完全ガイド」(JSON Formatting Guide)

Brazilian: Practical guides with examples
  "Os 10 Melhores Visualizadores JSON Online em 2025"
  "JSON para CSV: Guia Completo de Conversão"
  "Ferramentas de Desenvolvimento com Foco em Privacidade"

Spanish: Broad tutorials
  "Los Mejores Visores de JSON Online Gratuitos en 2025"
  "Guía Completa de JSON para Desarrolladores"
  "Cómo Convertir JSON a CSV sin Perder Datos"

German: Comparisons & benchmarks (high purchase power)
  "Die 10 Besten JSON Viewer Online-Tools 2025"
  "JSON vs YAML: Wann verwendet man welches Format?"

Pipeline: Publish English → wait 2 weeks → top performers get translated to T1 → medium → T2
```

### 3.1.6 International Technical SEO

```yaml
GSC: No country targeting (worldwide dev tool) — hreflang signals language preference
CDN: Ensure edge nodes in Tokyo, São Paulo, Frankfurt, Singapore
International CWV: Monitor per-country CrUX — optimize for slower regions (Brazil)
Schema: Stays in English (schema.org is language-agnostic), add inLanguage per variant
Social: Qiita for Japan, Medium for Brazil, Dev.to for English only
```

### 3.1.7 Success Criteria for Part 3.1

- [ ] 8 language markets live with hreflang on all pages
- [ ] T1 (JA, PT, ES): 25+ pages each; T2 (DE, FR, ZH): 15+ each; T3 (KO, RU): 10+ each
- [ ] 1,200+ international keywords tracked
- [ ] Language selector + auto-detect implemented
- [ ] International organic traffic > 1,000 clicks/week combined

---

## PART 3.2: Content Scaling to 200+ Articles

### 3.2.1 Three-Lane Production Pipeline

150 new articles in 12 weeks = 12-13/week. Requires multi-lane engine:

```yaml
Lane 1 — Core Articles (3/week, $200-500/article):
  Writer: Senior freelance or in-house
  Topics: Pillars 1-4 (Tutorials, How-To, Error, Comparisons)
  Quality: 2,000-3,000 words, 5+ code examples, original research
  SEO: Keyword score > 7.0, high-intent
  Phase 3 output: ~36 articles

Lane 2 — Supporting Articles (6/week, $50-100/article):
  Writer: Junior freelance or AI-assisted with human edit
  Topics: Pillars 5-7 (Dev tips, Privacy, Schema/Validation)
  Quality: 1,200-2,000 words, 2-3 code examples
  SEO: Keyword score 5.0-7.0, medium-intent
  Phase 3 output: ~72 articles

Lane 3 — Quick Wins (3-4/week, $20-30/article):
  Writer: AI + heavy human editing
  Topics: Error fixes, short guides, FAQ expansions
  Quality: 800-1,200 words, 1-2 code examples
  SEO: Keyword score < 5.0, long-tail, low competition
  Phase 3 output: ~42 articles

Total: 36 + 72 + 42 = 150 new articles
Cost: ~$19,050 over 3 months ($6,350/month)
```

### 3.2.2 AI-Assisted Content Workflow (Lane 2 & 3)

```yaml
Google-compliant AI use — human MUST review, edit, fact-check:

Step 1 — Research (AI):
  "Research top 10 developer questions about [topic]. Find 3 authoritative sources."

Step 2 — Draft (AI):
  "Write 1,500-word article following outline. Include 3 code examples.
   Do NOT mention any tool by name."

Step 3 — Human Edit:
  - Verify factual accuracy (especially code examples)
  - Rewrite intro to be unique
  - Add fileviewer.dev mention + internal links + screenshot
  - Test code examples
  - Copyscape check (< 15% match)

Step 4 — SEO Optimize:
  - Write unique title + meta description
  - Add primary/secondary keywords naturally
  - Add internal links (min 5) + external links to authorities
  - Add schema markup

Step 5 — Publish + Distribute:
  - Author: human name (never "AI")
  - Cross-post to Dev.to, Medium
  - Social sharing

Compliance: Byline shows "Written by [Human]"; all claims fact-checked; no auto-publishing
```

### 3.2.3 Content Refresh Cadence

```yaml
Tier 1 — Evergreen Pillars (20%, ~40 articles):
  Refresh every 6 months — update stats, examples, review code
  These drive 40%+ of organic traffic

Tier 2 — Seasonal/Trend (30%, ~60 articles):
  Refresh every 12 months — update year, replace outdated tools
  "Best Tools 2025" types — year-roll each January

Tier 3 — Long-Tail (50%, ~100 articles):
  Refresh as needed (traffic drop > 30% = trigger)

Quarterly audit: Check all articles → any dropping > 5 positions gets 500+ words added +
  date update + re-index request
```

### 3.2.4 Internal Linking at Scale

```yaml
Every page: minimum 5 internal links, linked FROM minimum 2 other pages
No orphan pages (all pages reachable from homepage within 4 clicks)

Link distribution: 40% pillar pages → 30% conversions → 20% blog → 10% tools
Anchor diversity: 30% exact match → 30% partial → 20% branded → 20% generic

After every 10 new articles: link audit → identify pages with < 3 inbound links →
  add links from new articles → update 5 older articles → update sitemap
```

### 3.2.5 Distribution Automation

```yaml
Dev.to API: Auto-publish via GitHub Actions (3-day delay after canonical publish)
Medium RSS: Auto-import from /blog/rss.xml
Twitter: Auto-thread via Typefully ($20/mo, 1-2 threads/day)
LinkedIn: Auto-post via Zapier/Make (summary + link)
Newsletter: Mailchimp RSS integration (weekly digest every Monday)
Reddit: Semi-auto (Slack alert → manual submission to 2-3 subreddits)
Hacker News: Manual only — high-quality articles only (original research)

Automation cost: ~$50/month
```

### 3.2.6 Success Criteria for Part 3.2

- [ ] 200+ total articles (150 new in Phase 3)
- [ ] Three-lane engine operational with AI-assisted Lane 2 & 3
- [ ] Distribution automation live on all platforms
- [ ] Content cost < $6,500/month
- [ ] 60%+ of new articles ranking within 60 days

---

## PART 3.3: Passive Link Acquisition at Scale

### 3.3.1 Becoming a Reference Resource (4 Linkable Assets)

Stop chasing links. Create resources so useful people link naturally.

```yaml
Asset 1 — Developer Documentation Hub (Month 1):
  URLs: /docs/json/, /docs/yaml/, /docs/xml/, /docs/csv/, /docs/markdown/
  Per format: syntax reference, data types, common operations, schema ref, cheat sheets, migration guides
  Why linked: Genuinely useful reference material
  Target: 50+ referring domains from docs

Asset 2 — Interactive "Try It" Playground (Month 1):
  Monaco editor embedded in every docs page with live example
  User edits code, sees results in real-time
  Why linked: Interactive docs are rare and link-worthy

Asset 3 — Cheat Sheet PDFs (Month 1-2):
  One-page printable cheat sheets per format (Linear-level design)
  Free download (no email required — zero friction)
  PDF footer links back to fileviewer.dev
  Distributed via SlideShare, Dev.to, GitHub awesome-cheatsheets
  Target: 20+ referring domains from cheat sheets

Asset 4 — Public API / Embeddable Tool (Month 2):
  POST file → receive parsed JSON (rate-limited, no auth required)
  Embeddable widget: <iframe src="https://fileviewer.dev/embed/json-viewer">
  Why linked: API docs + embed widget = natural developer backlinks
  Target: 15+ referring domains from API/widget
```

### 3.3.2 Digital PR Automation

```yaml
Subscribe to: Connectively (HARO), Featured, Qwoted, Terkel
Categories: Developer Tools, Web Development, Tech, Privacy

Automated workflow:
  1. Tools collect queries matching our keywords
  2. AI drafts reply from our knowledge base
  3. Human reviews and sends

Target: 20 HARO/PR mentions in Phase 3 (5/month, up from 3/month in Phase 2)
```

### 3.3.3 Broken Link Building

```yaml
Process:
  1. Use Ahrefs/Check My Links to find broken links on resource pages
  2. Create replacement content on fileviewer.dev
  3. Email: "Your link to [X] is broken. I have a replacement at [Y]."

Target sites: .edu resource pages, "Awesome JSON" GitHub repos, "Best tools" roundups
Email template: Friendly, no pressure, genuinely helpful

Target: 30 emails → 5-10 new backlinks
```

### 3.3.4 Unlinked Brand Mentions

```yaml
Track: Ahrefs/BrandMentions/Mention.com for "fileviewer", "fileviewer.dev"
When a positive mention has NO link → reach out friendly request
Conversion rate: ~30-40% (much higher than cold outreach)

Also scan: GitHub READMEs, Twitter threads, Reddit comments, newsletters
Target: 20 unlinked mentions → 8-12 new backlinks
```

### 3.3.5 Roundup Inclusions

```yaml
Find 30+ "Best JSON Viewer" / "Best Developer Tools" roundups listing competitors
Reach out: introduce fileviewer.dev as a newer, better option
Key pitch: "Handles 5 formats — no other tool does this"

Target: 15 outreach emails → 5-8 new backlinks
```

### 3.3.6 Phase 3 Link Targets

```yaml
Metric                    Start (Wk 12)    End (Wk 18)
───────────────────────────────────────────────────────
Referring domains         35-50            80-120
Total backlinks           80-120           200-350
Domain Authority          22-35            35-45
Editorial links           10-15            25-40
.edu / .gov links         1-2              5-8
DA 50+ links              3-5              10-15
Guest posts               6                12
HARO mentions             12               32
GitHub stars              500+             1,500+
Embed installs            10               30+

Weekly time: 23 hours (content 10h, outreach 5h, HARO 3h, community 3h, analysis 2h)
```

### 3.3.7 Success Criteria for Part 3.3

- [ ] 80-120 referring domains (up from 35-50)
- [ ] 4 linkable assets created and earning passive links
- [ ] Broken link + unlinked mention + roundup pipelines active
- [ ] DA 35-45

---

## PART 3.4: Technical SEO Defense & Algorithm-Proofing

### 3.4.1 Core Web Vitals — Phase 3 Targets

```yaml
Metric    Phase 2 Target    Phase 3 Target    Strategy
────────────────────────────────────────────────────────
LCP       < 1.5s            < 1.0s            Preload, TTFB optimization, Brotli
INP       < 100ms           < 50ms            Web Worker everything, event delegation
CLS       < 0.05            < 0.02            Exact skeletons, font-display: optional

TTFB: < 200ms from edge (Cloudflare/Vercel), Brotli compression, CDN edge nodes globally
LCP: Preloaded hero AVIF (< 30KB), inline critical CSS (< 15KB), no render-blocking JS
INP: Monaco in Worker, Cmd+K fuzzy match in Worker, transform/opacity animations only
CLS: Every element has explicit dimensions, skeletons match final layout exactly
```

### 3.4.2 Algorithm Update Defense

```yaml
Helpful Content System: Every article answers a REAL user question. No keyword stuffing.
  Check: "Would I share this with a colleague?"

E-E-A-T: Author bios with real names + photos. Cite MDN/W3C/RFCs. About + Privacy + Contact pages.
  Dev tools aren't YMYL but E-E-A-T still helps rankings.

Spam Updates: NO paid links. NO PBNs. NO AI-only content. Daily GSC manual action check.

Core Updates: Diversified keyword portfolio (no single keyword > 10% traffic).
  Strong internal linking. Regular content refreshes. Competitor monitoring.

Recovery Playbook:
  1. Don't panic — wait 2 weeks (rollouts take time)
  2. Identify affected pages (GSC pre/post comparison)
  3. Analyze why (compare against unaffected competitors)
  4. Fix (improve content, remove thin pages, clean links)
  5. Wait for next core update
  6. If no recovery after 2 updates → drastic action
```

### 3.4.3 Indexation Health

```yaml
Weekly GSC check: Total indexed, errors (fix 48h), warnings (fix 1wk), exclusions (review monthly)

Common issues at scale:
  Orphan pages → internal link audit
  Thin content → add 300+ words or remove
  Duplicate content → consolidate, 301 redirect
  Accidental noindex → check templates
  robots.txt blocks → quarterly audit
  Canonical issues → self-referencing canonical on every page

Target: > 90% indexation ratio (submitted → indexed)
Bulk submit: GSC API for 10+ new pages at a time
```

### 3.4.4 Security & Trust Hardening

```yaml
HSTS preload: Submit to hstspreload.org (Chrome/Firefox hardcode HTTPS). Ranking signal.
CSP: Report-only mode for 30 days → collect violations → enforce strictest possible policy
Security headers:
  Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
Security.txt (RFC 9116): /.well-known/security.txt for security researchers
Privacy policy: GDPR-compliant. "We do NOT process data server-side" as legal commitment.
```

### 3.4.5 Structured Data Maintenance

```yaml
CI/CD: Every deploy runs schema validation via Google Rich Results Test API
Block deploy if any page has invalid schema

GSC Enhancement reports: FAQ, HowTo, Breadcrumb, Article — monitor weekly
Alert on error count increase > 5 in 24 hours

Monthly schema audit:
  - Check for new required fields from Google
  - Review competitors for new schema types
  - Expand FAQPage to 200+ pages
  - Add SitelinksSearchBox to homepage
```

### 3.4.6 Success Criteria for Part 3.4

- [ ] CWV: LCP < 1.0s, INP < 50ms, CLS < 0.02
- [ ] Indexation ratio > 90%
- [ ] HSTS preload submitted, CSP enforcement live
- [ ] Schema validation in CI/CD, zero errors
- [ ] No manual actions in GSC ever

---

## PART 3.5: Analytics Maturity & Revenue SEO

### 3.5.1 Behavioral Analytics (New Tools)

```yaml
Phase 1-2: clicks, impressions, position, bounce rate, time on page
Phase 3 adds: heatmaps, session recordings, feedback polls

New tools:
  Microsoft Clarity (free): heatmaps + session recordings
  GA4 Advanced Segments:
    - Tool users (file_uploaded or file_pasted events)
    - Content readers (no tool engagement, bounced from content)
    - Power users (return 3+ times in 30 days)
    - Conversion users (completed format conversion)
    - International users (by country/language)

Segment-specific analysis:
  Tool users: What format? What view first? Where do they drop off?
  Content readers: Do they eventually use the tool? What content converts best?
  International: Which languages convert? Markets with highest engagement?
  Power users: What features? Survey them for testimonials.
```

### 3.5.2 Attribution Modeling

```yaml
Recommended: Data-driven attribution (GA4's ML model)
  Needs sufficient conversion data — should have it by Phase 3

Compare last-click vs time-decay for tool engagement:
  If content shows higher conversion in time-decay → invest more in content
  If direct/search is higher → invest more in SEO/SEM

Questions to answer:
  - Do blog readers eventually use the tool?
  - Typical path from first visit to tool engagement?
  - How many touchpoints before conversion?
  - What channels drive highest-value users (power users)?
```

### 3.5.3 Search Intent Optimization

```yaml
Tag top 200 keywords by intent:

  DO (transactional) — wants tool NOW:
    "json viewer online", "json to yaml converter"
    Page: Tool page with prominent embed. CTA: immediate tool access.
    Target: 15-25% tool engagement

  KNOW (informational) — wants to learn:
    "what is json", "how to view json file"
    Page: Blog post with tool embed at bottom. CTA: "Try it yourself"
    Target: 5-10% click-through to tool

  GO (navigational) — wants a specific site:
    "fileviewer.dev", "json crack"
    Page: Brand page or comparison. CTA: differentiators
    Target: 30-50% engagement

  BUY (commercial) — wants to choose a tool:
    "best json viewer", "json editor review"
    Page: Comparison table. CTA: "Try fileviewer.dev"
    Target: 10-15% click-through to tool

Intent budget: DO 30%, KNOW 40%, BUY 20%, GO 10%
```

### 3.5.4 Revenue SEO — Premium Preparation

```yaml
Even without premium tier yet, prepare the ground:

1. Target purchase-intent keywords (low volume < 100/mo, high value):
   "json viewer pro", "json editor premium", "json viewer for business"
   Create landing pages → collect emails → "Coming soon" waitlist
   Target: 500 email signups by end of Phase 3

2. Build trust signals:
   Testimonials page, case studies, "Trusted by" logos
   Security page, privacy resource page
   Comparison with premium competitors (jsoneditoronline pro, jsoncrack pro)

3. Funnel optimization:
   Track which FREE features users love
   Survey: "What would you upgrade for?"
   Feature request page → build waitlist with discount incentive

4. Competitor pricing monitoring:
   Track jsoneditoronline pricing, jsoncrack premium, codebeautify pro
   If competitors raise prices → position as value alternative
   If competitors restrict features → stay free (differentiator)
```

### 3.5.5 Phase 3 OKRs

```yaml
Objective 1: International expansion
  KR1.1: 8 languages live with localized pages
  KR1.2: International traffic > 1,000 clicks/week
  KR1.3: 1,200+ international keywords tracked

Objective 2: Scale content to 200+
  KR2.1: 200+ total articles (150 new)
  KR2.2: 3-lane engine operational
  KR2.3: Distribution automation live
  KR2.4: 60%+ new articles ranking within 60 days

Objective 3: Passive link acquisition
  KR3.1: 80-120 referring domains
  KR3.2: 4 linkable assets created
  KR3.3: DA 35-45

Objective 4: Technical SEO hardening
  KR4.1: CWV: LCP < 1.0s, INP < 50ms, CLS < 0.02
  KR4.2: Indexation ratio > 90%
  KR4.3: HSTS preload + CSP enforcement live

Objective 5: Analytics & revenue prep
  KR5.1: Behavioral analytics installed (Clarity)
  KR5.2: Attribution model active
  KR5.3: Intent mapping for top 200 keywords
  KR5.4: 500 email signups for premium waitlist
```

### 3.5.6 Phase 3 Dashboard (Looker Studio, Pages 7-10)

```yaml
Page 7 — International Performance:
  Traffic by language/country, hreflang coverage, international keyword rankings

Page 8 — Content Production:
  Articles published (cumulative + weekly), pipeline status, cost tracking ($/article)

Page 9 — Link Building:
  Referring domains cumulative, new backlinks weekly, outreach pipeline status

Page 10 — Revenue Prep:
  Purchase-intent keyword rankings, email signups cumulative, feature request votes
```

### 3.5.7 Operational Cadence

```yaml
Daily (15 min): GSC check, rank tracker top 50, HARO alerts
Weekly (5 hours): Publish 3 articles, review international, CWV check, 5 broken link + 5 roundup emails
Monthly (10 hours): 5-10 new localized pages, 1 linkable asset update, competitor refresh, content audit
Quarterly (1-2 days): Full tech SEO audit (all languages), content gap analysis, strategy review
```

### 3.5.8 Success Criteria for Part 3.5

- [ ] Clarity/heatmaps installed on all pages
- [ ] GA4 segments created and attribution model active
- [ ] Intent mapping complete for top 200 keywords
- [ ] Revenue SEO: purchase-intent pages live, 500+ email signups
- [ ] Phase 3 dashboard live (Pages 7-10)
- [ ] Operational cadence documented and running

---

## Phase 3 Summary

| Part | Title | Key Deliverables | Weeks |
|------|-------|-----------------|-------|
| 3.1 | International SEO | 8 languages, hreflang, localized keywords, translation pipeline | 13-16 |
| 3.2 | Content Scaling to 200+ | 150 new articles, 3-lane engine, AI-assisted workflow, distribution automation | 13-18 |
| 3.3 | Passive Link Acquisition | 4 linkable assets, broken link pipeline, unlinked mentions, roundup inclusions | 13-18 |
| 3.4 | Technical SEO Defense | CWV < 1.0s/50ms/0.02, algorithm-proofing, indexation > 90%, security hardening | 14-17 |
| 3.5 | Analytics Maturity & Revenue SEO | Behavioral analytics, attribution, intent optimization, premium groundwork | 15-18 |

**Phase 3 completes the international scale-up, shifts to passive link earning, hardens against algorithm updates, and prepares for monetization in Phase 4.**

> **Ready for Phase 4: Advanced Growth, Monetization & Defense (Parts 4.1-4.5) — targeting weeks 19-24.**
