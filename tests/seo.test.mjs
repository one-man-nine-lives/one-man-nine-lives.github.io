// Checks what search engines and link previews read. Plain Node: no browser needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
const ROOT = new URL('..', import.meta.url).pathname, SITE = 'https://one-man-nine-lives.github.io/';
const html = await readFile(ROOT + 'index.html', 'utf8');
const meta = (attr, name) => html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`))?.[1];
const local = (url) => ROOT + decodeURI(url.replace(SITE, ''));

test('title and description fit what search results show', () => {
  const title = html.match(/<title>([^<]*)<\/title>/)[1];
  assert.ok(title.length >= 30 && title.length <= 60, `title is ${title.length} characters`);
  assert.match(title, /KDE Plasma 6/);
  const d = meta('name', 'description');
  assert.ok(d.length >= 110 && d.length <= 160, `description is ${d.length} characters`);
});

test('one canonical address, used everywhere', async () => {
  assert.equal(html.match(/<link rel="canonical" href="([^"]*)">/)?.[1], SITE);
  assert.equal(meta('property', 'og:url'), SITE);
  const robots = await readFile(ROOT + 'robots.txt', 'utf8');
  assert.match(robots, /^User-agent: \*$/m); assert.doesNotMatch(robots, /^Disallow: \/\s*$/m);
  assert.match(robots, new RegExp(`^Sitemap: ${SITE}sitemap.xml$`, 'm'));
  const map = await readFile(ROOT + 'sitemap.xml', 'utf8');
  assert.match(map, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.deepEqual([...map.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]), [SITE]);
  assert.match(map, /<lastmod>\d{4}-\d\d-\d\d<\/lastmod>/);
});

test('link previews have a large picture that exists', async () => {
  for (const p of ['og:title', 'og:description', 'og:type', 'og:site_name', 'og:image:alt']) assert.ok(meta('property', p), p);
  assert.equal(meta('name', 'twitter:card'), 'summary_large_image');
  const img = meta('property', 'og:image');
  assert.match(img, /^https:\/\/.*\.(jpg|png)$/, 'absolute, and a format every preview reads');
  const b = await readFile(local(img));
  const jpgSize = () => { for (let i = 2; i < b.length;) { const m = b[i + 1], len = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + len; } };
  assert.deepEqual(jpgSize(), [1200, 630]); assert.ok(b.length < 300_000, `${b.length} bytes`);
  assert.equal(meta('property', 'og:image:width'), '1200'); assert.equal(meta('property', 'og:image:height'), '630');
});

test('structured data describes the suite with facts from the page', async () => {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const app = blocks.flatMap((b) => b['@graph'] || [b]).find((b) => b['@type'] === 'SoftwareApplication');
  assert.ok(app, 'a SoftwareApplication');
  assert.equal(app.url, SITE); assert.match(app.operatingSystem, /Plasma 6/);
  assert.equal(app.offers.price, '0');
  assert.ok(!('aggregateRating' in app) && !('review' in app), 'no ratings nobody gave');
  await stat(local(app.image));
});

test('a missing address gets a page that leads home', async () => {
  const p = await readFile(ROOT + '404.html', 'utf8');
  assert.match(p, /<meta name="robots" content="noindex">/);
  assert.match(p, /href="\/"/);
  for (const [, u] of p.matchAll(/(?:href|src)="([^"#]+)"/g)) if (!u.startsWith('http')) { assert.ok(u.startsWith('/'), `${u} must start at the root`); await stat(ROOT + u.slice(1)); }
});

test('every address the site loads or links to is https', async () => {
  const { readdir } = await import('node:fs/promises');
  const files = (await readdir(ROOT, { recursive: true })).filter((f) => /\.(html|css|js|xml|txt|svg)$/.test(f) && !/^(\.git|node_modules|tests|\.hallmark)\//.test(f));
  const NAMESPACES = /http:\/\/(www\.w3\.org|www\.sitemaps\.org\/schemas)\//g;
  for (const f of files) {
    const plain = (await readFile(ROOT + f, 'utf8')).replace(NAMESPACES, '').match(/http:\/\/[^\s"')<]+/g);
    assert.equal(plain, null, `${f}: ${plain}`);
  }
});

test('the Cloudflare copy asks search engines to index the github.io site instead', async () => {
  const h = await readFile(ROOT + '_headers', 'utf8');
  assert.match(h, /^https:\/\/:project\.pages\.dev\/\*\n\s+X-Robots-Tag: noindex$/m);
  assert.match(h, /^https:\/\/:version\.:project\.pages\.dev\/\*\n\s+X-Robots-Tag: noindex$/m);
});

test('the Cloudflare copy sends every visitor to the same page on github.io', async () => {
  const r = await readFile(ROOT + '_redirects', 'utf8');
  const rules = r.split('\n').filter((l) => l.trim() && !l.startsWith('#'));
  assert.deepEqual(rules, [`/* ${SITE}:splat 301`]);
});

test('IndexNow can confirm the site owns its key', async () => {
  const { readdir } = await import('node:fs/promises');
  const keys = (await readdir(ROOT)).filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
  assert.equal(keys.length, 1, 'one key file at the root');
  assert.equal((await readFile(ROOT + keys[0], 'utf8')).trim(), keys[0].slice(0, -4));
});

test('the page uses the words people search for', () => {
  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  for (const words of ['Linux', 'SDDM', 'icon theme', 'Cursor theme', 'Colour scheme', 'widget', 'Free and open source'])
    assert.ok(text.includes(words), `"${words}" is not on the page`);
  assert.match(html.match(/<title>([^<]*)/)[1], /theme/);
  assert.match(meta('name', 'description'), /Linux/);
});

test('the drafts tell Casper\'s story, with no tool or device details', () => {
  const lead = html.match(/<section[^>]*id="process"[\s\S]*?<p class="lead">([\s\S]*?)<\/p>/)[1];
  assert.match(lead, /Casper slept on four of them/);
  assert.match(lead, /<span class="on-dark">[^<]*moonlight[^<]*<\/span>/, 'the moonlight line only at night');
  assert.doesNotMatch(lead, /ComfyUI|laptop/);
});
