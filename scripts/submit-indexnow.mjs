#!/usr/bin/env node
/**
 * Push every URL to IndexNow.
 *
 * IndexNow is a shared endpoint: one submission reaches Bing, Yandex, Seznam
 * and Naver, and Google has said it is evaluating it. It turns "wait to be
 * crawled" — days to weeks for a new domain — into "tell them now".
 *
 * Ownership is proved by serving a file named after the key, containing the
 * key. `vite.config.ts` emits that file when `INDEXNOW_KEY` is set, so a
 * deployment that can submit is a deployment that can prove it.
 *
 * Usage:
 *   INDEXNOW_KEY=<hex key> node scripts/submit-indexnow.mjs
 *   INDEXNOW_KEY=<hex key> node scripts/submit-indexnow.mjs --dry-run
 *
 * Generate a key at https://www.bing.com/indexnow — any 8–128 hex characters.
 */

import { readFile } from 'node:fs/promises';
import { fileURLToPath, URL as NodeURL } from 'node:url';

const ENDPOINT = 'https://api.indexnow.org/IndexNow';

/** IndexNow accepts at most 10,000 URLs per request. */
const BATCH_SIZE = 10_000;

const dryRun = process.argv.includes('--dry-run');

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

const key = process.env.INDEXNOW_KEY?.trim();

if (!key) {
  fail(
    'INDEXNOW_KEY is not set.\n' +
      '  Generate a key at https://www.bing.com/indexnow, then:\n' +
      '  INDEXNOW_KEY=<key> node scripts/submit-indexnow.mjs',
  );
}

if (!/^[a-f0-9]{8,128}$/i.test(key)) {
  fail('INDEXNOW_KEY must be 8 to 128 hexadecimal characters.');
}

/**
 * Read the URLs from the built sitemaps rather than the page registry.
 *
 * The sitemap is what actually shipped. Submitting from the source registry
 * could advertise a page the build did not emit, which is the one thing a
 * search engine will hold against you here.
 */
async function urlsFromSitemaps() {
  const distUrl = new NodeURL('../dist/', import.meta.url);
  const indexPath = fileURLToPath(new NodeURL('sitemap-index.xml', distUrl));

  let index;
  try {
    index = await readFile(indexPath, 'utf8');
  } catch {
    fail('dist/sitemap-index.xml not found. Run `pnpm build` first.');
  }

  const sitemapNames = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) =>
    match[1].split('/').pop(),
  );

  const urls = [];
  for (const name of sitemapNames) {
    const body = await readFile(fileURLToPath(new NodeURL(name, distUrl)), 'utf8');
    for (const match of body.matchAll(/<loc>([^<]+)<\/loc>/g)) urls.push(match[1]);
  }

  return [...new Set(urls)];
}

const urls = await urlsFromSitemaps();

if (urls.length === 0) fail('No URLs found in the sitemaps.');

const host = new URL(urls[0]).host;

console.log(`Host:  ${host}`);
console.log(`Key:   ${key.slice(0, 4)}…${key.slice(-4)}`);
console.log(`URLs:  ${urls.length}`);
console.log(`Proof: https://${host}/${key}.txt`);

if (dryRun) {
  console.log('\n--dry-run: nothing submitted. URLs that would be sent:\n');
  for (const url of urls) console.log(`  ${url}`);
  process.exit(0);
}

for (let start = 0; start < urls.length; start += BATCH_SIZE) {
  const batch = urls.slice(start, start + BATCH_SIZE);

  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host,
      key,
      keyLocation: `https://${host}/${key}.txt`,
      urlList: batch,
    }),
  });

  // 200 accepted, 202 accepted but the key is still being verified. Both mean
  // the submission landed; anything else is worth reading.
  if (response.status === 200 || response.status === 202) {
    console.log(`\n✓ Submitted ${batch.length} URLs (HTTP ${response.status})`);
    if (response.status === 202) {
      console.log('  202 means the key file has not been fetched yet. That is normal on a');
      console.log('  first submission — confirm the proof URL above is reachable.');
    }
    continue;
  }

  const body = await response.text().catch(() => '');
  fail(
    `IndexNow returned HTTP ${response.status}. ${body}\n` +
      '  422 usually means the URLs do not match the host, or the key file is not\n' +
      '  reachable at the location above.',
  );
}

console.log('\nSubmitted to Bing, Yandex, Seznam and Naver through the shared endpoint.');
console.log('Google does not consume IndexNow yet — use Search Console for that.');
