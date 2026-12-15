// What PageSpeed asked for: right-sized backgrounds, the door fetched first, styles fetched in parallel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const ROOT = new URL('..', import.meta.url).pathname;
const html = await readFile(ROOT + 'index.html', 'utf8');
const imgs = [...html.matchAll(/<img [^>]*src="images\/(door|room)-[^"]+"[^>]*>/g)].map((m) => m[0]);
const attr = (tag, name) => tag.match(new RegExp(`${name}="([^"]*)"`))?.[1];
const webpWidth = (b) => { const c = b.toString('ascii', 12, 16);
  if (c === 'VP8 ') return b.readUInt16LE(26) & 0x3fff;
  if (c === 'VP8L') return 1 + (((b[22] & 0x3f) << 8) | b[21]);
  if (c === 'VP8X') return 1 + b.readUIntLE(24, 3); };

test('every background offers 1280, 1920 and 2560 pixel versions that exist', async () => {
  assert.equal(imgs.length, 6, 'the door twice (first screen, Catnap) and the desk wallpaper, light and dark');
  for (const tag of imgs) {
    const set = attr(tag, 'srcset'); assert.ok(set, tag);
    const entries = set.split(',').map((s) => s.trim().split(/\s+/));
    assert.deepEqual(entries.map(([, w]) => w), ['1280w', '1920w', '2560w']);
    for (const [file, w] of entries) assert.equal(webpWidth(await readFile(ROOT + file)), parseInt(w), file);
    assert.ok(attr(tag, 'sizes'), `${tag} needs sizes`);
  }
});

test('the door on the first screen is fetched first; the sleeping one is not', () => {
  const hero = html.slice(html.indexOf('<section class="hero"'), html.indexOf('<div class="wallpaper"'));
  for (const tag of hero.match(/<img class="backdrop[^>]*>/g)) {
    assert.equal(attr(tag, 'fetchpriority'), 'high'); assert.equal(attr(tag, 'loading'), undefined);
  }
  const nap = html.slice(html.indexOf('<div class="catnap"'));
  for (const tag of nap.match(/<img class="backdrop[^>]*>/g)) assert.equal(attr(tag, 'loading'), 'lazy');
});

test('the page links its stylesheets directly, so they download together', async () => {
  assert.doesNotMatch(await readFile(ROOT + 'style.css', 'utf8'), /@import/);
  const sheets = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(sheets, ['tokens.css', 'base.css', 'style.css', 'dark.css']);
});
