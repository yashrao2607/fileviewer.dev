# Google Search Console Verification

## Meta Tag
```html
<meta name="google-site-verification" content="512jgaV2UNOkBMd53Z1XLnqUBF45A6RFj2nUuOYbsWg" />
```

## Where To Add

**Astro (static pages)** — Add to `<head>` in `src/layouts/BaseLayout.astro` or `src/pages/index.astro`:

```astro
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="google-site-verification" content="512jgaV2UNOkBMd53Z1XLnqUBF45A6RFj2nUuOYbsWg" />
    ...
```

**Alternative: DNS TXT Record** (recommended — persists regardless of framework changes):
```
Type: TXT
Name: fileviewer.dev  (or @)
Value: google-site-verification=512jgaV2UNOkBMd53Z1XLnqUBF45A6RFj2nUuOYbsWg
TTL: 3600
```

## Status
- [ ] Meta tag added to `<head>` of all pages
- [ ] OR DNS TXT record added at registrar/DNS provider
- [ ] Verified in Google Search Console
- [ ] Sitemap submitted
