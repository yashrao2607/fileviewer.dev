import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

/** Visible text of a rendered page, stripped of markup and JSON-LD. */
function textOf(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<head[\s\S]*?<\/head>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Shingle-based similarity: fraction of A's 5-word windows also present in B. */
function shingles(text, n = 5) {
  const words = text.toLowerCase().split(/\s+/);
  const set = new Set();
  for (let i = 0; i + n <= words.length; i++) set.add(words.slice(i, i + n).join(' '));
  return set;
}
function jaccard(a, b) {
  let shared = 0;
  for (const s of a) if (b.has(s)) shared++;
  return shared / (a.size + b.size - shared || 1);
}

const dist = 'dist';
const pages = [];

async function walk(dir, base = '') {
  for (const entry of await readdir(join(dist, dir), { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (['assets', 'icons', '.well-known'].includes(entry.name)) continue;
      await walk(join(dir, entry.name), rel);
    } else if (entry.name === 'index.html') {
      const html = await readFile(join(dist, dir, entry.name), 'utf8');
      pages.push({
        path: `/${base}`,
        html,
        text: textOf(html),
        title: html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '',
        desc: html.match(/name="description" content="([^"]*)"/)?.[1] ?? '',
        h1: html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]?.replace(/<[^>]+>/g, '') ?? '',
      });
    }
  }
}
await walk('.');

const content = pages.filter((p) => p.path !== '/');
console.log(`pages: ${pages.length} (${content.length} content + app shell)\n`);

// --- duplicate metadata -----------------------------------------------------
const dupe = (key) => {
  const seen = new Map();
  for (const p of content) {
    const v = p[key].trim();
    seen.set(v, [...(seen.get(v) ?? []), p.path]);
  }
  return [...seen].filter(([, paths]) => paths.length > 1);
};
for (const key of ['title', 'desc', 'h1']) {
  const d = dupe(key);
  console.log(`duplicate ${key}: ${d.length}`);
  for (const [v, paths] of d.slice(0, 5)) console.log(`   "${v.slice(0, 55)}" → ${paths.join(', ')}`);
}

// --- word counts ------------------------------------------------------------
const counts = content.map((p) => ({ path: p.path, words: p.text.split(/\s+/).length }));
counts.sort((a, b) => a.words - b.words);
console.log(`\nword count: min ${counts[0].words}, median ${counts[Math.floor(counts.length / 2)].words}, max ${counts.at(-1).words}`);
console.log('thinnest 8:');
for (const c of counts.slice(0, 8)) console.log(`   ${c.words.toString().padStart(5)}  ${c.path}`);

// --- near-duplicate detection ----------------------------------------------
console.log('\nnear-duplicate pairs (5-word shingle Jaccard > 0.5):');
const sh = content.map((p) => ({ path: p.path, s: shingles(p.text) }));
const pairs = [];
for (let i = 0; i < sh.length; i++) {
  for (let j = i + 1; j < sh.length; j++) {
    const score = jaccard(sh[i].s, sh[j].s);
    if (score > 0.5) pairs.push({ a: sh[i].path, b: sh[j].path, score });
  }
}
pairs.sort((x, y) => y.score - x.score);
console.log(`   ${pairs.length} pairs over threshold`);
for (const p of pairs.slice(0, 12)) {
  console.log(`   ${p.score.toFixed(3)}  ${p.a}   vs  ${p.b}`);
}

// --- sitemap lastmod uniqueness --------------------------------------------
const core = await readFile(join(dist, 'sitemap-core.xml'), 'utf8');
const lastmods = new Set([...core.matchAll(/<lastmod>([^<]+)</g)].map((m) => m[1]));
console.log(`\ndistinct lastmod values in sitemap-core.xml: ${lastmods.size} (${[...lastmods].join(', ')})`);

// --- 404 --------------------------------------------------------------------
const files = await readdir(dist);
console.log(`\n404 page present: ${files.includes('404.html')}`);
console.log(`vercel.json present: ${(await readdir('.')).includes('vercel.json')}`);
