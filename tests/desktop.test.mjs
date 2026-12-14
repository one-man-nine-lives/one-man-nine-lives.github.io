// Browser checks for the site. Needs puppeteer-core and Chrome; nothing here ships to the page.
//   npm i --no-save puppeteer-core && node --test tests/*.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
const puppeteer = createRequire(process.env.PUPPETEER_FROM || import.meta.url)('puppeteer-core');
const ROOT = new URL('..', import.meta.url).pathname;
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon' };
const REPO = 'https://github.com/one-man-nine-lives/one-man-nine-lives';
let server, browser, base;

before(async () => {
  server = http.createServer(async (q, s) => {
    const p = new URL(q.url, 'http://x').pathname;
    try { const b = await readFile(join(ROOT, p === '/' ? 'index.html' : p)); s.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); s.end(b); }
    catch { s.writeHead(404); s.end(); }
  }).listen(0);
  base = `http://localhost:${server.address().port}/`;
  browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
});
after(async () => { await browser?.close(); server?.close(); });

async function open(hash = '', { w = 1440, h = 900, js = true, reduce = false, touch = false } = {}) {
  const page = await browser.newPage();
  page.problems = [];
  page.on('pageerror', (e) => page.problems.push(String(e)));
  page.on('response', (r) => r.status() >= 400 && page.problems.push(`${r.status()} ${r.url()}`));
  await page.setJavaScriptEnabled(js);
  await page.setViewport({ width: w, height: h, hasTouch: touch, isMobile: touch });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }]);
  await page.goto(base + hash, { waitUntil: 'networkidle0' });
  return page;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const openWins = (p) => p.$$eval('.win.open', (n) => n.map((x) => x.id));
const enter = async (p) => { await p.click('#enter'); await p.waitForSelector('html.in-desk'); await wait(900); };

test('without scripting every section and link is readable', async () => {
  const p = await open('', { js: false });
  for (const id of ['top', 'why', 'process', 'names', 'casper', 'desktop', 'icons', 'install'])
    assert.ok(await p.$eval('#' + id, (n) => n.getBoundingClientRect().height > 100), id);
  const t = await p.evaluate(() => document.body.innerText);
  for (const s of ['My desktop, on every machine', 'I switch laptops more often', 'Nothing phones home', 'the 16th nap today', 'Thank you, Casper', 'Made with love and purr', 'CC BY-SA 4.0', './uninstall.sh'])
    assert.ok(t.includes(s), s);
  assert.deepEqual(p.problems, []); await p.close();
});

test('every store listing and source folder is linked', async () => {
  const p = await open('', { js: false });
  const hrefs = await p.$$eval('a', (n) => n.map((a) => a.href));
  for (const id of [2384253, 2384245, 2384252, 2384239, 2384233, 2384229, 2384225, 2384187, 2384185, 2384143, 2384141, 2384121, 2005164])
    assert.ok(hrefs.includes(`https://store.kde.org/p/${id}`), id);
  for (const d of ['look-and-feel/one-man-nine-lives', 'sddm/doorstep', 'look-and-feel/one-man-nine-lives/catnap', 'splash/morning-stretch', 'wallpapers/sunbeam', 'color-scheme/tabby-and-tweed', 'icons/thumbs-and-paws', 'cursors/laser-pointer', 'window-decoration/window-perch-aurorae', 'plasma-style/night-shift', 'whiskers', 'widgets/name-tag', 'widgets/lap-time'])
    assert.ok(hrefs.includes(`${REPO}/tree/main/${d}`), d);
  for (const h of [REPO, `${REPO}/releases/latest`, 'https://github.com/one-man-nine-lives/treat-drawer', 'https://github.com/heqro/stupid-simple-launcher', 'https://store.kde.org/u/techonerd'])
    assert.ok(hrefs.includes(h), h);
  assert.equal((await p.$$('.icons li')).length, 70);
  await p.close();
});

test('the door opens onto one welcome window, and two at most', async () => {
  const p = await open();
  assert.deepEqual(await openWins(p), []);
  await enter(p);
  assert.deepEqual(await openWins(p), ['why']);
  for (const id of ['names', 'install']) { await p.click(`.dock [data-open="${id}"]`); await wait(450); }
  assert.deepEqual((await openWins(p)).sort(), ['install', 'names']);
  assert.equal(await p.evaluate(() => location.hash), '#install');
  assert.deepEqual(p.problems, []); await p.close();
});

test('windows drag, maximise, minimise, restore and close', async () => {
  const p = await open('#names');
  await wait(500);
  const box = () => p.$eval('#names', (n) => { const r = n.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width }; });
  const a = await box();
  await p.mouse.move(a.x + 80, a.y + 18); await p.mouse.down(); await p.mouse.move(a.x - 20, a.y + 58, { steps: 5 }); await p.mouse.up();
  const b = await box();
  assert.ok(Math.abs(a.x - b.x - 100) < 3, `moved ${a.x - b.x}`);
  await p.click('#names [data-act="max"]'); await wait(400);
  assert.ok((await box()).w > 1300);
  await p.click('#names [data-act="max"]'); await wait(400);
  await p.click('#names [data-act="min"]'); await wait(450);
  assert.deepEqual(await openWins(p), []);
  await p.click('.dock [data-open="names"]'); await wait(450);
  assert.ok(Math.abs((await box()).x - b.x) < 3, 'restored in place');
  await p.keyboard.press('Escape'); await wait(450);
  assert.deepEqual(await openWins(p), []);
  assert.equal(await p.evaluate(() => document.activeElement.dataset.open), 'names');
  await p.close();
});

test('Casper watches the pointer at the door', async () => {
  const p = await open();
  for (const scheme of ['light', 'dark']) {
    await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
    const art = await p.$$eval('.door-cat i', (n) => n.map((i) => getComputedStyle(i).backgroundImage));
    assert.ok(art.every((a) => a.includes(`/casper/${scheme}/`)), `${scheme}: ${art}`);
  }
  await p.emulateMediaFeatures([]);
  const look = () => p.$eval('.door-cat .pupils', (n) => getComputedStyle(n).transform);
  const r = await p.$eval('.door-cat', (n) => { const q = n.getBoundingClientRect(); return { x: q.x, y: q.y, w: q.width }; });
  await p.mouse.move(r.x - 250, r.y + 20); await wait(500); const left = await look();
  await p.mouse.move(r.x + r.w + 150, r.y + 20); await wait(500);
  assert.notEqual(left, await look()); await p.close();
});

test('Lap Time brings Casper in and a click sends him off', async () => {
  const p = await open('#why', { reduce: true });
  await p.click('#lap'); await wait(300);
  assert.ok(await p.$eval('.lap-cat', (n) => !n.hidden));
  await p.click('.lap-cat'); await wait(300);
  assert.ok(await p.$eval('.lap-cat', (n) => n.hidden)); await p.close();
});

test('Catnap starts from the parts list and wakes on a key', async () => {
  const p = await open('#names');
  await p.$eval('[data-see="catnap"]', (n) => n.click()); await wait(700);
  assert.ok(await p.$eval('.catnap', (n) => !n.hidden));
  await p.keyboard.press('a'); await wait(700);
  assert.ok(await p.$eval('.catnap', (n) => n.hidden)); await p.close();
});

test('Catnap is day or night with the theme', async () => {
  const p = await open('#names');
  for (const scheme of ['light', 'dark']) {
    await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
    await p.$eval('[data-see="catnap"]', (n) => n.click()); await wait(700);
    assert.ok(await p.$eval(`.catnap .backdrop.on-${scheme}`, (n) => n.offsetParent && n.naturalWidth > 0), scheme);
    const art = await p.$$eval('.nap-cat i', (n) => n.map((i) => getComputedStyle(i).backgroundImage));
    assert.ok(art.every((a) => a.includes(`/catnap/${scheme}/`)), `${art}`);
    await p.keyboard.press('a'); await wait(300);
  }
  assert.deepEqual(p.problems, []); await p.close();
});

test('the panel has the time and date in the centre and the speaker at the far right', async () => {
  const p = await open('#why');
  const r = await p.evaluate(() => { const q = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { l: b.left, r: b.right }; }; return { clock: q('.clock'), music: q('#music'), nav: q('.panel nav'), tag: q('.tag'), w: innerWidth, text: document.querySelector('.clock').textContent }; });
  assert.ok(Math.abs((r.clock.l + r.clock.r) / 2 - r.w / 2) < 2, 'centred');
  assert.ok(r.clock.r < r.nav.l && r.tag.r < r.clock.l, 'clear of its neighbours');
  assert.ok(r.w - r.music.r < 24, 'far right');
  assert.match(r.text, /\d:\d\d/); assert.match(r.text, new RegExp(String(new Date().getDate())));
  await p.click('#music');
  assert.equal(await p.$eval('#music', (n) => n.getAttribute('aria-pressed')), 'false', 'nothing to play yet');
  assert.match(await p.$eval('.toast', (n) => n.textContent), /soon/);
  await p.close();
});

test('Sunbeam Live loads only at the desk, moves, and respects reduced motion', async () => {
  const p = await open();
  const asked = []; p.on('request', (q) => q.url().includes('/live/') && asked.push(q.url()));
  assert.equal(await p.$('.live.on'), null);
  await enter(p); await p.waitForSelector('.live.on', { timeout: 5000 });
  assert.ok(asked.length && !asked.some((u) => u.includes('/night/')), 'only the day layers');
  const pos = () => p.$eval('.live .steam', (n) => n.style.backgroundPosition);
  const a = await pos(); await wait(400); assert.notEqual(a, await pos());
  assert.deepEqual(p.problems, []); await p.close();
  const q = await open('#why', { reduce: true }); await wait(800);
  assert.equal(await q.$('.live.on'), null); await q.close();
});

test('the theme choice is applied and remembered', async () => {
  const p = await open('#why');
  const bg = () => p.$eval('#why', (n) => getComputedStyle(n).backgroundColor);
  const light = await bg();
  await p.click('.switch label[title="Dark"]'); await wait(900);
  const dark = await bg(); assert.notEqual(light, dark);
  await p.reload({ waitUntil: 'networkidle0' }); assert.equal(await bg(), dark);
  await p.click('.switch label[title="System"]'); await wait(900); assert.equal(await bg(), light);
  await p.close();
});

test('drafts step through and the gallery switches', async () => {
  const p = await open('#process'); await wait(400);
  await p.focus('.scrub'); await p.keyboard.press('Home'); await wait(400);
  assert.match(await p.$eval('#process li.on figcaption', (n) => n.textContent), /bare floor/);
  await p.keyboard.press('End'); await wait(400);
  assert.match(await p.$eval('#process li.on figcaption', (n) => n.textContent), /upscaled/);
  await p.click('.dock [data-open="desktop"]'); await wait(450);
  await p.$$eval('.tabs button', (n) => n.find((b) => b.textContent === 'Window Perch').click());
  assert.equal(await p.$$eval('#desktop figure', (n) => n.filter((f) => f.offsetParent).length), 2);
  await p.close();
});

for (const [w, h] of [[320, 640], [390, 844], [768, 1024], [1010, 760], [1160, 800], [1280, 720], [1920, 1080]])
  test(`nothing spills at ${w}x${h}`, async () => {
    const p = await open('', { w, h, touch: w < 800 });
    const inView = (s) => p.$$eval(s, (n) => n.filter((x) => x.offsetParent).every((x) => { const r = x.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1; }));
    assert.ok(await inView('h1, .hero .actions a, #enter'), 'hero');
    await enter(p);
    assert.ok(await inView('.dock button, .dock a'), 'dock');
    const spans = await p.$$eval('.panel > *, .panel nav a', (n) => n.filter((x) => x.offsetParent && x.textContent.trim() && !x.matches('nav') && getComputedStyle(x).display !== 'grid').map((x) => { const r = x.getBoundingClientRect(); return [r.left, r.right]; }).sort((a, b) => a[0] - b[0]));
    assert.ok(spans.every((s, i) => !i || s[0] >= spans[i - 1][1]), 'panel items overlap');
    for (const id of ['why', 'desktop', 'names', 'process', 'icons', 'casper', 'install']) {
      await p.evaluate((i) => { location.hash = i; }, id); await wait(450);
      assert.ok(await inView('.win.open'), id);
      assert.ok(await p.$eval(`#${id} .win-body`, (n) => n.scrollWidth <= n.clientWidth + 1), id + ' scrolls sideways');
    }
    assert.deepEqual(p.problems, []); await p.close();
  });
