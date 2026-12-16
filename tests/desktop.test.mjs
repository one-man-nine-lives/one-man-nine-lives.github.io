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
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon' };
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

test('the door opens onto the bare desk, and two windows at most', async () => {
  const p = await open();
  assert.deepEqual(await openWins(p), []);
  await enter(p);
  assert.deepEqual(await openWins(p), []);
  for (const id of ['names', 'install']) { await p.click(`.dock [data-open="${id}"]`); await wait(450); }
  assert.deepEqual((await openWins(p)).sort(), ['install', 'names']);
  assert.ok(!(await p.evaluate(() => location.href)).includes('#'));
  assert.equal(await p.$eval('.tag', (n) => n.textContent), 'Install');
  assert.match(await p.$eval('.tag .ic', (n) => getComputedStyle(n).backgroundImage), /utilities-terminal/);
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
    await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]); await wait(300);
    const art = await p.$$eval('.door-cat svg image', (n) => n.map((i) => i.getAttribute('href')).filter(Boolean));
    assert.ok(art.length >= 6 && art.every((a) => a.startsWith(`vendor/doorstep/${scheme}/`)), `${scheme}: ${art}`);
  }
  await p.emulateMediaFeatures([]);
  const look = () => p.$eval('.door-cat svg', (n) => n.innerHTML);
  const r = await p.$eval('.door-cat', (n) => { const q = n.getBoundingClientRect(); return { x: q.x, y: q.y, w: q.width }; });
  await p.mouse.move(r.x - 250, r.y + 20); await wait(700); const left = await look();
  await p.mouse.move(r.x + r.w + 150, r.y + 20); await wait(700);
  assert.notEqual(left, await look()); await p.close();
});

// frames he asks for in one second
const frames = (p) => p.evaluate(() => new Promise((done) => { const r = requestAnimationFrame; let n = 0;
  window.requestAnimationFrame = (cb) => r((t) => { n++; cb(t); }); setTimeout(() => { window.requestAnimationFrame = r; done(n); }, 1000); }));

// what changes in his drawing over two seconds, as "tag.attribute"
const changes = (p) => p.evaluate(() => new Promise((done) => { const seen = new Set(), svg = document.querySelector('.door-cat svg');
  const tail = svg.querySelector('g'); const o = new MutationObserver((l) => l.forEach((m) => seen.add(`${m.target === tail ? 'tail' : m.target.tagName}.${m.attributeName}`)));
  o.observe(svg, { attributes: true, subtree: true }); setTimeout(() => { o.disconnect(); done([...seen]); }, 2000); }));

test('Casper at the door: with nothing moving only his tail swishes', async () => {
  const p = await open(); await p.mouse.move(5, 5); await wait(1500);
  assert.deepEqual((await changes(p)).filter((c) => c !== 'tail.transform'), []);
  await p.close();
});

test('Casper at the door: with reduced motion he rests until the pointer comes', async () => {
  const p = await open('', { reduce: true }); await p.mouse.move(5, 5); await wait(1500);
  assert.deepEqual(await changes(p), []);
  assert.ok(await frames(p) <= 12, 'no animation loop while nothing moves');
  const r = await p.$eval('.door-cat', (n) => { const q = n.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y }; });
  const before = await p.$eval('.door-cat svg', (n) => n.innerHTML);
  await p.mouse.move(r.x - 300, r.y, { steps: 5 }); await wait(500); await p.mouse.move(r.x + 300, r.y, { steps: 5 }); await wait(500);
  assert.notEqual(await p.$eval('.door-cat svg', (n) => n.innerHTML), before, 'the pointer wakes him');
  assert.deepEqual(p.problems, []); await p.close();
});

test('Lap Time brings Casper in and a click sends him off', async () => {
  const p = await open('#why', { reduce: true });
  await p.click('#lap'); await p.waitForFunction(() => !document.querySelector('.lap-cat').hidden, { timeout: 3000 }); await wait(300);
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
    assert.ok(art.every((a) => a.includes('/catnap/asleep-')), `${art}`);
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

test('the tour points and waits; only the visitor opens things', async () => {
  const p = await open(); await enter(p); await p.mouse.move(5, 400);
  assert.equal(await p.$('html.touring'), null);
  await p.waitForSelector('html.touring', { timeout: 6000 }); await wait(4500);
  assert.deepEqual(await openWins(p), [], 'nothing opens by itself');
  const ids = ['why', 'desktop', 'names', 'process', 'icons', 'casper', 'install'];
  for (const [i, id] of ids.entries()) {
    await p.waitForSelector('.paw-guide.on', { timeout: 6000 }); await wait(950);
    const off = await p.evaluate((id) => { const a = document.querySelector('.paw-guide').getBoundingClientRect(), b = document.querySelector(`.dock [data-open="${id}"]`).getBoundingClientRect(); return [a.x + a.width / 2 - b.x - b.width / 2, b.y - a.bottom]; }, id);
    assert.ok(Math.abs(off[0]) < 12 && Math.abs(off[1]) < 45, `${id} ${off}`);
    await p.click(`.dock [data-open="${id}"]`); await wait(500); await p.mouse.move(5, 400);
    assert.deepEqual(await openWins(p), [id]); assert.equal((await p.$$('.walk .done')).length, i + 1);
    assert.ok(await p.evaluate(() => { const a = document.querySelector('.guide').getBoundingClientRect(), b = document.querySelector('.win.open').getBoundingClientRect(); return a.left >= 0 && a.right <= b.left && b.right <= innerWidth; }), 'card beside the window');
  }
  await p.waitForSelector('.paw-guide.on', { timeout: 6000 }); await p.click('#drawer'); await wait(300); await p.keyboard.press('Escape'); await wait(300); assert.ok(await p.$('html.touring'), 'Esc closes only the drawer');
  await p.waitForSelector('.paw-guide.on', { timeout: 6000 }); await p.click('#lap'); await wait(400);
  assert.equal((await p.$$('.walk .done')).length, 9); await p.click('.guide .quit'); await wait(300);
  assert.equal(await p.$('html.touring'), null);
  assert.equal(await p.evaluate(() => localStorage.getItem('omnl-tour')), 'done');
  await p.click('#tour'); await wait(300); assert.ok(await p.$('html.touring'));
  await p.keyboard.press('Escape'); await wait(200); await p.keyboard.press('Escape'); assert.equal(await p.$('html.touring'), null);
  assert.deepEqual(p.problems, []); await p.close();
});

test('maximised content stays at a comfortable width, in the middle', async () => {
  const p = await open('#names', { w: 1920, h: 1000 }); await p.click('#names [data-act="max"]'); await wait(300);
  const b = await p.$eval('#names table', (n) => { const r = n.getBoundingClientRect(); return [r.width, r.x + r.width / 2]; });
  assert.ok(b[0] <= 1041 && Math.abs(b[1] - 960) < 12, `${b}`); await p.close();
});

test('the tour stays away on a phone and once you open something yourself', async () => {
  const a = await open('', { w: 390, h: 844, touch: true });
  await a.evaluate(() => localStorage.removeItem('omnl-tour'));
  await enter(a); await wait(4200); assert.equal(await a.$('html.touring'), null); await a.close();
  const p = await open(); await p.evaluate(() => localStorage.removeItem('omnl-tour'));
  await enter(p); await p.click('.dock [data-open="names"]'); await wait(4200);
  assert.equal(await p.$('html.touring'), null); await p.close();
});

test('every gallery picture follows the theme and has the lens', async () => {
  const p = await open('#desktop');
  const f = await p.$$eval('#desktop figure', (n) => n.map((x) => [x.dataset.tab, x.querySelectorAll('.on-light').length > 0, x.querySelectorAll('img.on-dark').length, !!x.querySelector('.lens .glass')]));
  assert.equal(f.length, 14);
  assert.match(await p.$eval('[data-tab="stretch"] img', (n) => n.src), /morning-stretch-live/);
  for (const [tab, light, dark, lens] of f) { assert.ok(lens, tab); if (tab !== 'stretch') assert.ok(light && dark === 1, tab); }
  await p.close();
});

test('Treat Drawer: search, arrows, categories, lock and log out', async () => {
  const p = await open('#why'); const on = () => p.$eval('.apps .on', (n) => n.textContent), isOpen = () => p.$eval('.drawer', (n) => n.open);
  const seen = () => p.$$eval('.apps li', (n) => n.filter((x) => x.offsetParent).length);
  await p.click('#drawer'); await wait(300); assert.ok(await isOpen()); assert.equal(await seen(), 23);
  await p.keyboard.type('termin'); assert.equal(await on(), 'Konsole');
  await p.keyboard.press('Enter'); await wait(500); assert.ok(!(await isOpen())); assert.equal((await openWins(p)).at(-1), 'desktop'); assert.ok(await p.$('figure.on[data-tab="konsole"]'));
  await p.click('#drawer'); await p.keyboard.type('zzz'); assert.equal(await seen(), 0); assert.match(await p.$eval('.none', (n) => n.textContent), /zzz/);
  await p.keyboard.press('Escape'); assert.ok(await isOpen()); assert.equal(await seen(), 23);
  await p.keyboard.press('ArrowDown'); const a = await on(); await p.keyboard.press('ArrowRight'); const b = await on(); assert.notEqual(a, b);
  await p.keyboard.press('ArrowDown'); assert.notEqual(await on(), b); await p.keyboard.type('par'); assert.equal(await p.$eval('.drawer input', (n) => n.value), 'par'); assert.equal(await on(), 'Parts');
  await p.keyboard.press('Escape'); await p.click('[data-kind="web"]'); assert.equal(await seen(), 2);
  await p.keyboard.press('Escape'); await wait(100); assert.ok(!(await isOpen())); assert.ok((await openWins(p)).length, 'windows stay');
  await p.click('#drawer'); await p.click('.session [title="Lock"]'); await wait(200); assert.equal(await p.$eval('.catnap', (n) => n.hidden), false); await wait(1200); await p.keyboard.press('a'); await wait(900);
  await p.click('#drawer'); await p.click('.session [title="Log out"]'); await wait(300); assert.equal(await p.$('html.in-desk'), null);
  assert.deepEqual(p.problems, []); await p.close();
});

test('logos play on hover and rest afterwards', async () => {
  const p = await open('#names'); const src = () => p.$eval('#names tbody tr:nth-child(2) .logo', (n) => n.getAttribute('src'));
  assert.equal(await src(), 'images/logos/doorstep.webp');
  await p.hover('#names tbody tr:nth-child(2)'); await wait(150); assert.equal(await src(), 'images/logos/doorstep-live.webp');
  await p.mouse.move(2, 400); await wait(150); assert.equal(await src(), 'images/logos/doorstep.webp');
  const [head, name] = await p.evaluate(() => { const x = (n) => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect().x; }; return [x(document.querySelector('#names thead th')), x(document.querySelector('#names tbody th > div'))]; });
  assert.ok(Math.abs(head - name) < 4, `${head} ${name}`); await p.close();
});

test('the Lap Time ring runs, and pauses during the tour', async () => {
  const p = await open('#names'); const left = () => p.$eval('#lap', (n) => n.title); const a = await left(); await wait(2300); const b = await left();
  assert.notEqual(a, b); await p.click('#tour'); await wait(200); const c = await left(); await wait(2300); assert.equal(await left(), c); await p.close();
});

test('drafts step through and the gallery switches', async () => {
  const p = await open('#process'); await wait(400);
  assert.equal((await p.$$('.dots button')).length, 6); await p.click('.dots button:first-child'); await wait(400);
  assert.match(await p.$eval('#process li.on figcaption', (n) => n.textContent), /bare floor/);
  await p.click('.dots button:last-child'); await wait(400);
  assert.match(await p.$eval('#process li.on figcaption', (n) => n.textContent), /upscaled/);
  await p.click('.dock [data-open="desktop"]'); await wait(450);
  await p.$$eval('.tabs button', (n) => n.find((b) => b.textContent === 'Window Perch').click());
  assert.equal(await p.$$eval('#desktop figure', (n) => n.filter((f) => f.offsetParent).length), 1);
  await p.close();
});

// the top bar's items, left to right, never run into each other (the clock sits in the middle)
const panelClear = (p) => p.$$eval('.panel > *, .panel nav a, .panel nav button', (n) => {
  const spans = n.filter((x) => x.offsetParent && x.textContent.trim() && !x.matches('nav') && getComputedStyle(x).display !== 'grid').map((x) => { const r = x.getBoundingClientRect(); return [r.left, r.right]; }).sort((a, b) => a[0] - b[0]);
  return spans.every((s, i) => !i || s[0] >= spans[i - 1][1]);
});

for (const [w, h] of [[320, 640], [390, 844], [768, 1024], [1010, 760], [1024, 768], [1100, 800], [1160, 800], [1280, 720], [1920, 1080]])
  test(`nothing spills at ${w}x${h}`, async () => {
    const p = await open('', { w, h, touch: w < 800 });
    const inView = (s) => p.$$eval(s, (n) => n.filter((x) => x.offsetParent).every((x) => { const r = x.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1; }));
    assert.ok(await inView('h1, .hero .actions a, #enter'), 'hero');
    assert.ok(await panelClear(p), 'panel items overlap at the door');
    await enter(p);
    assert.ok(await inView('.dock button, .dock a'), 'dock');
    assert.ok(await panelClear(p), 'panel items overlap inside');
    for (const id of ['why', 'desktop', 'names', 'process', 'icons', 'casper', 'install']) {
      await p.evaluate((i) => { location.hash = i; }, id); await wait(450);
      assert.ok(await inView('.win.open'), id);
      assert.ok(await p.$eval(`#${id} .win-body`, (n) => n.scrollWidth <= n.clientWidth + 1), id + ' scrolls sideways');
    }
    assert.deepEqual(p.problems, []); await p.close();
  });

test('Come in sits on the door rail beside the handle on desktop; phones keep it under the text', async () => {
  for (const [w, h] of [[1024, 768], [1280, 800], [1440, 900], [1920, 1080], [2560, 1440], [1440, 600]]) {
    const p = await open('', { w, h });
    const r = await p.evaluate(() => {
      const box = (s) => { const q = document.querySelector(s).getBoundingClientRect(); return { x: q.x, y: q.y, r: q.right, b: q.bottom }; };
      return { enter: box('#enter'), door: box('.hero .backdrop.on-light'), cat: box('.door-cat'), h1: box('.hero h1'), lead: box('.hero .lead'), dl: box('.hero .actions .link') };
    });
    // the door's middle rail runs 51 to 56% down the picture; the handle's lever ends 64% across, the leaf 77%
    const dx = (x) => r.door.x + (r.door.r - r.door.x) * x, dy = (y) => r.door.y + (r.door.b - r.door.y) * y;
    const hit = (a, b) => a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b, cy = (r.enter.y + r.enter.b) / 2;
    assert.ok(r.enter.x > dx(0.636) && r.enter.r < dx(0.773), `${w}x${h}: not between the handle and the door's edge`);
    assert.ok(cy > dy(0.511) && cy < dy(0.5625), `${w}x${h}: not on the rail`);
    assert.ok(r.enter.b - r.enter.y >= 44, `${w}x${h}: smaller than a comfortable click`);
    assert.ok(r.enter.b < r.cat.y, `${w}x${h}: on top of Casper`);
    for (const k of ['h1', 'lead', 'dl']) assert.ok(!hit(r.enter, r[k]), `${w}x${h}: covers ${k}`);
    assert.ok(r.enter.x >= 0 && r.enter.r <= w && r.enter.b <= h, `${w}x${h}: off screen`);
    await p.close();
  }
  const p = await open('', { w: 390, h: 844, touch: true });
  const [a, b] = await p.$$eval('.hero .actions > a', (n) => n.map((x) => x.getBoundingClientRect().y));
  assert.ok(Math.abs(a - b) < 20, 'phone: Come in stays beside Download the suite'); await p.close();
});
