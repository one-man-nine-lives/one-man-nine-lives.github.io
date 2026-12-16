// The page as a Plasma desktop. Without this file index.html is an ordinary page.
// Doorstep, Sunbeam Live, Lap Time and Catnap are ported from the suite's QML (GPL-3.0-or-later).
// Dock, Lens, Terminal and the theme sweep follow Magic UI's components (MIT), rewritten without React.
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)"), phone = matchMedia("(max-width: 48rem)");
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const pointer = { x: innerWidth / 2, y: innerHeight / 2 };
addEventListener("pointermove", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
addEventListener("pointerdown", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });

/* ---------- Windows ---------- */
const wins = new Map($$(".win").map((w) => [w.id, w]));
const dockBtn = (id) => $(`.dock [data-open="${id}"]`);
let order = [], z = 20;                 // open windows, the front one last
const HEAD = "M2.6 1 6.4 4.2Q9 3.6 11.6 4.2L15.4 1Q16.4 4.6 16.3 7C17.6 9.2 17.4 17.6 9 17.6 .6 17.6 .4 9.2 1.7 7Q1.6 4.6 2.6 1Z";
const EYES = { min: "M4.3 10.9H7.7M10.3 10.9H13.7", max: "M4.6 10.9a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0M10.6 10.9a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0", close: "M4.6 9.5 7.4 12.3M7.4 9.5 4.6 12.3M10.6 9.5 13.4 12.3M13.4 9.5 10.6 12.3" };
const NAMES = { min: "Minimise", max: "Maximise", close: "Close" };

const area = () => { const s = getComputedStyle(root); return { top: parseFloat(s.getPropertyValue("--panel-h")), bottom: innerHeight - parseFloat(s.getPropertyValue("--dock-h")) }; };
function place(w, x, y) {
  const a = area(), W = w.offsetWidth;
  w.pos = { x: clamp(x, 100 - W, innerWidth - 100), y: clamp(y, a.top, Math.max(a.top, a.bottom - 40)) };
  if (w.classList.contains("max")) return;
  w.style.setProperty("--x", `${w.pos.x}px`); w.style.setProperty("--y", `${w.pos.y}px`);
}
function settle(w) {                    // first position: its own spot, nudged off a window already there
  const a = area(), other = order.map((id) => wins.get(id)).find((o) => o !== w && o.pos);
  const x = clamp((innerWidth - w.offsetWidth) * w.dataset.x, 16, Math.max(16, innerWidth - w.offsetWidth - 16));
  const y = a.top + Math.max(12, (a.bottom - a.top - w.offsetHeight) / 2);
  const close = other && Math.abs(other.pos.x - x) < 60 && Math.abs(other.pos.y - y) < 40;
  place(w, close ? x - 60 : x, y);
}
// Name Tag, the suite's window title widget: the front window's icon and name in the panel
function nameTag(w) {
  const t = $(".tag"); if (!w) return t.replaceChildren();
  const ic = el("span", { className: "ic" }); ic.style.cssText = $(".ic", dockBtn(w.id)).style.cssText; ic.style.transform = "";
  t.replaceChildren(ic, w.dataset.title);
}
function front(id, focus = true) {
  order = [...order.filter((o) => o !== id), id];
  wins.forEach((w) => w.classList.toggle("front", w.id === id));
  const w = wins.get(id); w.style.zIndex = ++z;
  nameTag(w);
  if (focus) $(".win-body", w).focus({ preventScroll: true });
}
const motion = (w, frames, ms) => (still.matches || phone.matches ? Promise.resolve() : w.animate(frames, { duration: ms, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }).finished.catch(() => {}));
const at = (w, extra = "") => `translate(${w.style.getPropertyValue("--x") || 0}, ${w.style.getPropertyValue("--y") || 0}) ${extra}`;
function toDock(w) {
  const d = dockBtn(w.id).getBoundingClientRect(), r = w.getBoundingClientRect();
  return `translate(${d.x + d.width / 2 - r.width / 2}px, ${d.y + d.height / 2 - r.height / 2}px) scale(0.06)`;
}
function openWin(id, { focus = true } = {}) {
  const w = wins.get(id); if (!w) return;
  if (!root.classList.contains("in-desk")) goDesk();
  if (!order.includes(id)) {
    const limit = phone.matches ? 1 : 2;
    while (order.length >= limit) shut(order[0], { quiet: true });
    const was = w.min; w.min = false;
    w.getAnimations().forEach((a) => a.cancel());
    w.classList.add("open");
    if (!w.pos) settle(w); else place(w, w.pos.x, w.pos.y);
    motion(w, was ? [{ transform: toDock(w), opacity: 0 }, {}] : [{ transform: at(w, "translateY(14px) scale(0.97)"), opacity: 0 }, {}], 320);
    dockBtn(id).setAttribute("aria-expanded", "true");
    w.dispatchEvent(new Event("shown"));
  }
  front(id, focus);
}
function shut(id, { min = false, quiet = false } = {}) {
  const w = wins.get(id); if (!order.includes(id)) return;
  const hadFocus = w.contains(document.activeElement);
  order = order.filter((o) => o !== id);
  dockBtn(id).setAttribute("aria-expanded", "false");
  w.min = min;
  const end = min ? toDock(w) : null;
  motion(w, [{}, min ? { transform: end, opacity: 0 } : { opacity: 0 }], min ? 280 : 120).then(() => {
    if (order.includes(id)) return;     // opened again meanwhile
    w.classList.remove("open"); if (!min) { w.classList.remove("max"); w.pos = null; }
  });
  if (quiet) return;
  if (order.length) front(order.at(-1), hadFocus);
  else { nameTag(); if (hadFocus) dockBtn(id).focus(); }
}
function toggleMax(w) {
  if (phone.matches) return;
  const on = w.classList.toggle("max");
  $('[data-act="max"]', w).setAttribute("aria-pressed", on);
  if (on) { w.style.setProperty("--x", "0px"); w.style.setProperty("--y", `${area().top}px`); } else place(w, w.pos.x, w.pos.y);
}

for (const w of wins.values()) {
  const bar = el("div", { className: "bar" }, el("b", { textContent: w.dataset.title }));
  for (const act of ["min", "max", "close"]) {
    const b = el("button", { type: "button", className: "perch", title: NAMES[act] });
    b.dataset.act = act; b.setAttribute("aria-label", `${NAMES[act]} ${w.dataset.title}`);
    b.innerHTML = `<svg viewBox="0 0 18 18" aria-hidden="true"><path fill="currentColor" d="${HEAD}"/><path class="eye" fill="none" stroke-width="1.3" stroke-linecap="round" d="${EYES[act]}"/></svg>`;
    bar.append(b);
  }
  w.prepend(bar);
  const h = $("h2", w); h.id = `${w.id}-title`;
  w.setAttribute("role", "dialog"); w.setAttribute("aria-labelledby", h.id);
  $(".win-body", w).tabIndex = 0;
  w.addEventListener("pointerdown", () => { if (order.at(-1) !== w.id && order.includes(w.id)) front(w.id, false); }, true);
  bar.addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "max") toggleMax(w); else if (act) shut(w.id, { min: act === "min" });
  });
  bar.addEventListener("dblclick", (e) => { if (!e.target.closest("button")) toggleMax(w); });
  bar.addEventListener("pointerdown", (e) => {
    if (e.button || phone.matches || w.classList.contains("max") || e.target.closest("button")) return;
    const dx = e.clientX - w.pos.x, dy = e.clientY - w.pos.y;
    bar.setPointerCapture(e.pointerId); bar.classList.add("held");
    const move = (m) => place(w, m.clientX - dx, m.clientY - dy);
    const up = () => { bar.classList.remove("held"); bar.removeEventListener("pointermove", move); };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", up, { once: true }); bar.addEventListener("pointercancel", up, { once: true });
  });
}
addEventListener("resize", () => order.forEach((id) => { const w = wins.get(id); if (w.pos) place(w, w.pos.x, w.pos.y); }));

/* ---------- Door and desk ---------- */
function goDesk() { root.classList.add("in-desk"); }
function goDoor() {
  tour.end(false);
  order.slice().forEach((id) => shut(id, { quiet: true }));
  nameTag(); root.classList.remove("in-desk"); $("#enter").focus({ preventScroll: true });
}
function route(id) {
  if (id === "top") goDoor();
  else if (wins.has(id)) openWin(id);
}
$("#enter").addEventListener("click", (e) => {
  e.preventDefault(); goDesk();
  // The desk comes first, bare; the tour starts once the visitor has had a look at it
  dockBtn("why").focus({ preventScroll: true }); tour.soon();
});
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (a && !e.defaultPrevented) { e.preventDefault(); route(a.hash.slice(1)); }
  const o = e.target.closest("[data-open]");
  if (o) { const id = o.dataset.open; if (order.at(-1) === id) shut(id, { min: true }); else openWin(id); }
});
// One page, one address: a link such as /#install still opens its window, then the # goes away
const tidy = () => { if (location.href.includes("#")) history.replaceState(null, "", location.pathname + location.search); };
addEventListener("hashchange", () => { const id = location.hash.slice(1); if (id) { route(id); tidy(); } });
addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !$(".catnap").hidden || $(".drawer").open) return;
  if (tour.on()) return tour.end();
  if (!$(".lap-cat").hidden) lap.leave(); else if (order.length) shut(order.at(-1));
});

/* ---------- Dock: icons swell under the pointer ---------- */
{
  const dock = $(".dock ul"), items = $$("li", dock), REACH = 130, GROW = 0.42;
  const icons = items.map((li) => $(".ic", li));
  let want = items.map(() => 0), have = items.map(() => 0), raf = 0, mids = [];
  const tick = () => {
    let moving = false;
    have = have.map((h, i) => { const n = h + (want[i] - h) * 0.22; if (Math.abs(want[i] - n) > 0.002) { moving = true; return n; } return want[i]; });
    const extra = have.map((h) => h * 44 * GROW), total = extra.reduce((a, b) => a + b, 0);
    let run = -total / 2;
    items.forEach((li, i) => {
      li.style.transform = total ? `translateX(${run + extra[i] / 2}px)` : "";
      icons[i].style.transform = have[i] ? `scale(${1 + have[i] * GROW})` : "";
      run += extra[i];
    });
    dock.style.setProperty("--grow", 1 + total / dock.offsetWidth);
    raf = moving ? requestAnimationFrame(tick) : 0;
  };
  const go = () => { raf ||= requestAnimationFrame(tick); };
  dock.addEventListener("pointerenter", () => { const x = dock.getBoundingClientRect().x; mids = items.map((li) => x + li.offsetLeft + li.offsetWidth / 2 - dock.offsetLeft); });
  dock.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch" || phone.matches || still.matches) return;
    want = mids.map((m) => Math.max(0, 1 - Math.abs(e.clientX - m) / REACH)); go();
  });
  dock.addEventListener("pointerleave", () => { want = want.map(() => 0); go(); });
}

/* ---------- Theme: the new one sweeps out from the switch ---------- */
{
  const sw = $(".switch"), dark = $("#dark");
  const store = (v) => { try { v ? localStorage.setItem("omnl-theme", v) : localStorage.removeItem("omnl-theme"); } catch {} };
  let pick = "system"; try { pick = localStorage.getItem("omnl-theme") || "system"; } catch {}
  ($(`input[value="${pick}"]`, sw) || $("input", sw)).checked = true;
  sw.hidden = false;
  sw.addEventListener("change", async (e) => {
    const v = e.target.value;
    const apply = () => { dark.media = v === "dark" ? "all" : v === "light" ? "not all" : "(prefers-color-scheme: dark)"; };
    store(v === "system" ? "" : v);
    const before = matchMedia(dark.media).matches, after = v === "dark" || (v === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    if (before === after || !document.startViewTransition || still.matches) return apply();
    const r = e.target.closest("label").getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    try {
      await document.startViewTransition(apply).ready;
      root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] }, { duration: 650, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" });
    } catch {}
  });
}

/* ---------- Clock ---------- */
{
  const time = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }), date = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" });
  const tick = () => { const now = new Date(); $$(".now").forEach((n) => { n.textContent = time.format(now); }); $$(".date").forEach((n) => { n.textContent = date.format(now); }); };
  tick(); setInterval(tick, 5000); $(".clock").hidden = false;
}

const say = (t) => { const n = $(".toast"); n.textContent = t; n.classList.add("on"); clearTimeout(say.t); say.t = setTimeout(() => n.classList.remove("on"), 5200); };

/* ---------- Lo-fi music: the speaker. Put a track's path in TRACK and it works ---------- */
{
  const TRACK = "", b = $("#music"); let audio;
  b.hidden = false;
  b.addEventListener("click", async () => {
    if (!TRACK) return say("Lo-fi music is coming soon.");
    audio ||= Object.assign(new Audio(TRACK), { loop: true, volume: 0.4 });
    if (audio.paused) { try { await audio.play(); } catch { return say("The music could not start."); } } else audio.pause();
    b.setAttribute("aria-pressed", !audio.paused);
  });
}

/* ---------- Sunbeam Live: the room breathes (ported from the wallpaper's main.qml) ---------- */
{
  const STARS = [[2384,334,3.6],[2497,440,4.5],[2390,486,7.7],[2540,520,4.0],[2581,536,7.3],[2505,560,7.3],[2802,561,7.2],[2932,611,4.0],[2487,612,4.7],[2732,624,4.5],[2394,634,4.2],[2575,642,4.5],[2741,668,7.9],[2936,702,4.0],[2755,712,4.5],[2772,741,4.0],[2590,745,4.5],[2640,750,8.0],[2910,753,3.0],[2415,764,4.5],[2583,806,3.6],[3004,806,3.6],[2882,834,6.7],[2832,841,7.3],[2916,848,4.0],[2778,880,4.0],[2482,892,4.8],[2568,943,3.6],[2772,979,4.5],[2521,990,4.0],[2854,994,4.2],[2632,997,4.7],[2454,999,4.5],[2532,1053,4.0],[2474,1056,4.0],[2769,1067,4.6],[2628,1089,4.1],[2482,1094,4.5],[2917,1109,6.7],[2584,1111,4.0],[2437,1127,4.7],[2419,1128,4.7]];
  const live = $(".live"), night = matchMedia("(prefers-color-scheme: dark)"), rnd = Math.random, TAU = Math.PI * 2;
  let part = null, theme = "", ms = 0, last = 0, timer = 0, breathAt = 0, breathLen = 4000, tailAt = 7000, tailKind = 0, tailSize = 1, streakAt = 25000, streakPos = [0, 0];
  const isNight = () => matchMedia($("#dark").media).matches;
  const swell = (u, up, down) => (u <= 0 || u >= up + down ? 0 : u < up ? 0.5 * (1 - Math.cos(Math.PI * u / up)) : 0.5 * (1 + Math.cos(Math.PI * (u - up) / down)));
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => i.decode().then(ok, ok); i.onerror = no; i.src = src; });
  const piece = (cls, x, y, w, h, src = "", cols = 1, rows = 1) => {
    const n = el("i", { className: cls });
    for (const [k, v] of Object.entries({ px: x, py: y, pw: w, ph: h, cols, rows })) n.style.setProperty(`--${k}`, v);
    if (src) n.style.backgroundImage = `url("${src}")`;
    n.grid = [cols, rows]; return n;
  };
  const frame = (n, f) => { if (n.f === f) return; n.f = f; const [c, r] = n.grid; n.style.backgroundPosition = `${(f % c) / (c - 1) * 100}% ${Math.floor(f / c) / (r - 1) * 100}%`; };
  // A grain's place in the sunbeam, clear of Casper, his cushion and the shaded bench front
  function dust(cell) {
    for (let n = 0; n < 10; n++) {
      const down = (Math.floor(cell / 6) + rnd()) / 3, over = (cell % 6 + rnd()) / 6, x = 2080 + 820 * over - down * (1130 - 480 * over), y = 1000 + 620 * over + down * (900 - 400 * over), edge = 1317 + 0.478 * (x - 2027);
      if (!(x > 2010 && y > edge - 95 && y < edge + 215) && Math.hypot((x - 2510) / 350, (y - 1330) / 270) > 1) return [x, y];
    }
    return [1700, 1700];
  }
  async function build() {
    const want = isNight() ? "night" : "day"; if (theme === want) return run();
    theme = want; const dir = `images/live/${want}/`;
    const files = [`${dir}room.webp`, `${dir}window.webp`, `${dir}breath.webp`, `${dir}tail.webp`, "images/live/steam.webp", ...(want === "day" ? ["images/live/cloud-a.webp", "images/live/cloud-b.webp"] : [])];
    live.classList.remove("on");
    try { await Promise.all(files.map(load)); } catch { theme = ""; return; }     // the still picture stays
    if (theme !== want) return;
    const sky = piece("sky", 2320, 280, 720, 890);
    part = { clouds: [], stars: [], motes: [], breath: piece("breath", 2330, 1120, 480, 272, files[2], 4, 4), tail: piece("tail-tip", 2476, 1316, 200, 120, files[3], 4, 8), steam: piece("steam", 884, 1010, 160, 240, files[4], 8, 8) };
    part.steam.style.opacity = want === "night" ? 0.6 : 0.85;
    if (want === "day") {
      for (const [f, w, h, y, speed, start] of [["a", 420, 260, 435, 4.2, 330], ["b", 300, 190, 660, 3.1, 800], ["b", 225, 142, 205, 2.4, 560]]) { const n = piece("cloud", 0, 0, w, h, `images/live/cloud-${f}.webp`); part.clouds.push({ n, w, y, speed, start }); sky.append(n); }
      part.motes = Array.from({ length: 18 }, (_, i) => { const s = 3 + 3 * rnd(); return { n: piece("mote", 0, 0, s, s), cell: i, life: rnd(), len: 9000 + 7000 * rnd(), at: dust(i) }; });
    } else {
      part.stars = STARS.map(([x, y, s]) => { const d = s * 1.15, n = piece("star", x - 2320 - d / 2, y - 280 - d / 2, d, d); sky.append(n); return { n, pace: TAU / (2600 + rnd() * 4200), dim: 0.45 + 0.35 * rnd(), off: rnd() * TAU }; });
      part.streak = piece("streak", 0, 0, 120, 4); part.streak.style.opacity = 0; sky.append(part.streak);
    }
    live.replaceChildren(piece("room", 0, 0, 3840, 2160, files[0]), sky, piece("window", 2320, 280, 720, 890, files[1]), part.breath, part.tail, part.steam, ...part.motes.map((m) => m.n));
    draw(); live.classList.add("on"); run();
  }
  function draw() {
    const k = live.offsetWidth / 3840, at = (x, y) => `translate(${(x * k).toFixed(1)}px, ${(y * k).toFixed(1)}px)`;
    if (ms - breathAt > breathLen) { breathAt = ms; breathLen = 3700 + rnd() * 700; }
    frame(part.breath, Math.round(swell(ms - breathAt, 1500, 1900) * 15));
    const u = ms - tailAt; let a = 0;
    if (u > 5200) { tailAt = ms + 7000 + rnd() * 9000; tailKind = rnd(); tailSize = 0.75 + 0.25 * rnd(); }
    else if (u > 0) a = tailSize * (tailKind < 0.45 ? 20 * swell(u, 600, 950) - 5 * swell(u - 1350, 350, 600) : tailKind < 0.75 ? 13 * swell(u, 260, 420) + 18 * swell(u - 720, 320, 860) : 17 * swell(u, 2300, 2900));
    frame(part.tail, clamp(8 + Math.round(a), 0, 31));
    frame(part.steam, Math.floor(ms / 84) % 64);
    for (const c of part.clouds) { const x = (c.start + c.speed * ms / 1000) % (720 + c.w + 80) - c.w; c.n.style.transform = at(x, c.y + 0.19 * x); }
    for (const s of part.stars) { const w = 0.5 + 0.5 * Math.sin(ms * s.pace + s.off); s.n.style.opacity = (1 - s.dim * w * w).toFixed(2); }
    for (const m of part.motes) { if (m.life >= 1) { m.life = 0; m.at = dust(m.cell); } m.n.style.transform = at(m.at[0] - 60 * m.life + 14 * Math.sin(m.life * 9 + m.cell), m.at[1] + 50 * m.life); m.n.style.opacity = (0.45 * Math.sin(Math.PI * m.life) ** 2).toFixed(2); }
    if (part.streak) {
      const s = (ms - streakAt) / 800;
      if (s > 1) { streakAt = ms + 25000 + rnd() * 35000; const x = 40 + 290 * rnd(); streakPos = [x, 62 + 0.46 * x + 45 * rnd()]; }
      part.streak.style.opacity = s > 0 && s < 1 ? Math.sin(Math.PI * s) : 0;
      if (s > 0 && s < 1) part.streak.style.transform = `${at(streakPos[0] + 297 * s - 60, streakPos[1] + 145 * s)} rotate(26deg)`;
    }
  }
  // Twelve small updates a second, as in the wallpaper; none when nobody can see them
  const seen = () => root.classList.contains("in-desk") && !document.hidden && !still.matches && $(".catnap").hidden && !$(".win.open.max") && !(phone.matches && $(".win.open"));
  function run() {
    if (timer) return; last = performance.now();
    timer = setInterval(() => { const now = performance.now(), dt = Math.min(1000, now - last); last = now; if (!seen()) return; ms += dt; part.motes.forEach((m) => { m.life += dt / m.len; }); draw(); }, 83);
  }
  const start = () => { if (root.classList.contains("in-desk") && !still.matches && !navigator.connection?.saveData) build(); };
  new MutationObserver(start).observe(root, { attributes: true, attributeFilter: ["class"] });
  new MutationObserver(start).observe($("#dark"), { attributes: true, attributeFilter: ["media"] });
  night.addEventListener("change", start);
  if (document.readyState === "complete") start(); else addEventListener("load", start);
}

/* ---------- Casper at the door (Doorstep's CasperGrabber) ---------- */
// The login screen's own cat: vendor/doorstep is exported from the suite by tools/export_site.py (his
// shapes, his springs and the watch, aim, strike, catch and release), so this only draws what it says.
{
  const box = $(".door-cat"), hero = $(".hero"), NS = "http://www.w3.org/2000/svg", V = "vendor/doorstep/";
  const isDark = () => matchMedia($("#dark").media).matches;
  const add = (tag, a, to) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); to.append(n); return n; };
  const set = (n, k, v) => { if (n.getAttribute(k) !== String(v)) n.setAttribute(k, v); };
  let cat, svg, parts, raf = 0, nap = 0, last = 0, near = false, drawn = "", same = 0;
  // Everything in body units, on the 160 x 200 canvas of body.svg
  function build(M) {
    cat = M.grabber({ inside: () => near, animate: !still.matches });
    svg = add("svg", { viewBox: "0 0 160 200" }, box);
    // bottom to top, as CasperGrabber.qml stacks them: tail, body, head, the caught pointer, the legs
    const tailG = add("g", {}, svg), tail = add("image", { x: 89.8, y: 100, width: 70, height: 70 }, tailG);
    const body = add("image", { width: 160, height: 200 }, svg), head = add("g", {}, svg);
    parts = {
      tailG, tail, body, head,
      skull: add("image", { x: 46.4, y: 14.88, width: 67.2, height: 67.2 }, head),
      eyes: add("image", { x: 46.4, y: 14.88, width: 67.2, height: 67.2 }, head),
      pupils: add("image", { x: 46.4, y: 14.88, width: 67.2, height: 67.2 }, head),
      caught: add("image", { preserveAspectRatio: "none" }, svg),
      legs: [0, 1].map(() => { const g = add("g", {}, svg); return { contour: add("path", {}, g), coat: add("path", {}, g), paw: add("image", { width: 24, height: 24 }, g) }; }),
    };
  }
  const path = (l) => "M" + l.map((q) => `${q.x.toFixed(2)} ${q.y.toFixed(2)}`).join("L") + "Z";
  // draws only what changed since the last frame; says whether anything did
  function render() {
    const m = isDark() ? "dark" : "light", s = cat.scene(m === "dark");
    const t = s.tailAngle; s.tailAngle = 0;
    const look = m + box.offsetWidth + JSON.stringify(s); s.tailAngle = t;
    const tail = `rotate(${t} 104.8 160)`, moved = parts.tailG.getAttribute("transform") !== tail;
    if (moved) parts.tailG.setAttribute("transform", tail);
    if (look === drawn) return moved;
    drawn = look; draw(m, s); return true;
  }
  function draw(m, s) {
    const P = parts, u = 67.2 / 80;
    for (const [n, f] of [[P.tail, "tail"], [P.body, "body"], [P.skull, "head"], [P.pupils, "pupils"]]) set(n, "href", `${V}${m}/${f}.svg`);
    set(P.eyes, "href", `${V}${m}/${s.eyes}`);
    P.head.setAttribute("transform", `rotate(${s.headAngle} 80 82.08)`);
    P.pupils.setAttribute("transform", `translate(${s.pupils.x * u} ${s.pupils.y * u})`); P.pupils.style.display = s.pupilsShown ? "" : "none";
    // his catch, the size of a real pointer
    const c = s.caught; P.caught.style.display = c ? "" : "none";
    if (c) {
      const px = 160 / box.offsetWidth, w = 14.4 * px, h = 21.6 * px;
      set(P.caught, "href", `${V}${m}/pointer.svg`);
      for (const [k, v] of Object.entries({ x: c.x - w / 2, y: c.y - h / 2 + c.drop, width: w, height: h, opacity: c.opacity })) P.caught.setAttribute(k, v);
    }
    s.legs.forEach((l, i) => {
      const L = P.legs[i];
      L.contour.setAttribute("d", path(l.contour)); set(L.contour, "fill", s.colours.line);
      L.coat.setAttribute("d", path(l.coat)); set(L.coat, "fill", s.colours.coat);
      set(L.paw, "href", `${V}${m}/${l.paw}`); L.paw.setAttribute("x", l.wrist.x - 12); L.paw.setAttribute("y", l.wrist.y - 4);
      L.paw.setAttribute("transform", `rotate(${l.angle * 180 / Math.PI - 90} ${l.wrist.x} ${l.wrist.y})`);
    });
    hero.classList.toggle("caught", s.state === "grabbed");
  }
  // runs only while the door is showing and the tab is visible, and only while he moves:
  // once he has been still for half a second he dozes, looking ten times a second for his next move
  const showing = () => cat && !root.classList.contains("in-desk") && !document.hidden;
  function frame(now) {
    raf = 0; if (!showing()) return;
    cat.step(Math.min(64, now - last)); last = now;
    same = render() ? 0 : same + 1;
    if (same < 30) raf = requestAnimationFrame(frame); else doze();
  }
  function doze() {
    nap = setTimeout(() => {
      nap = 0; if (!showing()) return;
      const now = performance.now(); cat.step(Math.min(64, now - last)); last = now;
      if (render()) go(); else doze();
    }, 100);
  }
  const go = () => { if (showing() && !raf) { clearTimeout(nap); nap = 0; same = 0; last = performance.now(); raf = requestAnimationFrame(frame); } };
  // the pointer, in body units; he only notices it inside a hover area round him (3.5 times his size)
  const onMove = (e) => {
    if (!cat || root.classList.contains("in-desk")) return;
    const r = box.getBoundingClientRect(), k = r.width / 160, x = (e.clientX - r.x) / k, y = (e.clientY - r.y) / k;
    const zw = Math.max(r.width * 3.5, 500) / 2, zh = Math.max(r.height * 3.5, 500) / 2;
    const inside = Math.abs(e.clientX - r.x - r.width / 2) < zw && Math.abs(e.clientY - r.y - r.height / 2) < zh;
    if (inside) { near = true; cat.pointerMoved(x, y); } else if (near) { near = false; cat.pointerLeft(); }
    go();
  };
  hero.addEventListener("pointermove", onMove); hero.addEventListener("pointerdown", onMove);
  document.addEventListener("pointerleave", () => { if (near) { near = false; cat?.pointerLeft(); } });
  new MutationObserver(go).observe(root, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("visibilitychange", go);
  import(`./${V}grabber.mjs`).then((M) => { build(M); render(); go(); }).catch(() => {});
}

/* ---------- Lap Time: Casper walks in, does one stretch and walks off ---------- */
// He is the widget's own Casper: vendor/lap-time is exported from the suite by tools/export_site.py
// (shapes, poses and the stretch timing), so a change to the widget reaches the site by exporting again.
// It loads on his first visit, so the page itself carries none of it.
const lap = (() => {
  const btn = $(".lap-cat"), NS = "http://www.w3.org/2000/svg", V = "vendor/lap-time/", BREAK = 24, OUT = 0.6;
  const isDark = () => matchMedia($("#dark").media).matches;
  let M, P, svg, paths, toes, shadow, headG, headImg, plan = [], cur = null, from = null, phase = "", t0 = 0, raf = 0, timer = 0, W = 0;
  const shapes = {};
  const add = (tag, a, to) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); to.append(n); return n; };
  const set = (n, k, v) => { if (n.getAttribute(k) !== String(v)) n.setAttribute(k, v); };
  async function load() {
    if (M) return;
    [M, P] = await Promise.all([import(`./${V}casper.mjs`), import(`./${V}poses.mjs`)]);
    svg = add("svg", { viewBox: "0 0 320 200", "aria-hidden": "true" }, btn);
    shadow = add("image", { y: 174, height: 14, preserveAspectRatio: "none" }, svg);
    paths = M.LAYERS.map(() => add("path", {}, svg));
    toes = add("path", { fill: "none", "stroke-width": 0.9, "stroke-linecap": "round" }, svg);
    headG = add("g", {}, svg);
    headImg = add("image", { width: 77.28, height: 77.28 }, headG);
  }
  // as CasperSide.qml draws him, on its 320 x 200 canvas
  function draw(c) {
    const m = isDark() ? "dark" : "light", col = M.PALETTE[m], p = c.pose;
    const s = (shapes[m] ||= M.casper(1, m === "dark"))(p, 0);
    M.LAYERS.forEach(([kind, key, fill], i) => { set(paths[i], "d", s[kind][key] || ""); set(paths[i], "fill", fill === "edge" ? col.rim || "none" : col[fill]); });
    set(toes, "d", s.geo.toes); set(toes, "stroke", col.line);
    const cx = (p.S[0] + p.H[0]) / 2 - 6, half = Math.abs(p.H[0] - p.S[0]) / 2 + 66;
    set(shadow, "href", `${V}shadow-${m}.svg`); shadow.setAttribute("x", cx - half); shadow.setAttribute("width", half * 2);
    // the side-on head, eyes shut while he stretches, turned about the face centre
    set(headImg, "href", `${V}side-${c.activity === "walk" ? "open" : "closed"}-${m}.svg`);
    headImg.setAttribute("x", p.N[0] - 38.64); headImg.setAttribute("y", p.N[1] - 42);
    headG.setAttribute("transform", `rotate(${p.tilt} ${p.N[0]} ${p.N[1] - 3.36})`);
    btn.style.transform = `translateX(${c.x - W / 2}px)`;
  }
  function frame(now) {
    const t = (now - t0) / 1000;
    if (t >= plan.at(-1).t1) return end();
    cur = M.stretchAt(plan, t, W, true);
    // sent off mid-stretch, he gets up as he turns to go
    if (from && t < OUT) cur = { ...cur, pose: P.mix(from, cur.pose, P.ease(t / OUT)) };
    draw(cur);
    raf = requestAnimationFrame(frame);
  }
  function end() { cancelAnimationFrame(raf); clearTimeout(timer); phase = ""; from = null; btn.hidden = true; }
  async function come() {
    if (phase) return leave();
    phase = "loading";
    try { await load(); } catch { phase = ""; return; }
    if (phone.matches && order.length) shut(order.at(-1), { quiet: true });
    btn.hidden = false; W = btn.offsetWidth; from = null; btn.dispatchEvent(new Event("shown"));
    plan = P.plan(BREAK, innerWidth, W, Math.random);
    say("Lap Time: stretch with Casper, or click him to send him off.");
    phase = "in";
    if (still.matches) {
      const stop = plan.find((s) => s.kind === "stretch"), pose = stop.holds[0].pose;
      draw({ activity: pose, x: stop.x, pose: P.POSES[pose] }); timer = setTimeout(end, 20000); return;
    }
    t0 = performance.now(); raf = requestAnimationFrame(frame);
  }
  // walk off to the left from wherever he is, at his own pace
  function leave() {
    if (phase !== "in") return;
    clearTimeout(timer); $(".toast").classList.remove("on");
    if (document.activeElement === btn) $("#lap").focus();
    if (still.matches || !cur) return end();
    const w = plan[0], pace = (w.x0 - w.x1) / (w.t1 - w.t0), to = -W * 0.55;
    phase = "out"; from = cur.pose;
    plan = [{ kind: "walk", t0: 0, t1: Math.max(0.5, (cur.x - to) / pace), x0: cur.x, x1: to }];
    t0 = performance.now();
  }
  // The ring in the dock is the timer: it fills while you look round, then Casper comes. Three minutes here, twenty on the desktop
  const EVERY = 180, ic = $("#lap .ic"), ring = document.createElementNS(NS, "svg"), arc = document.createElementNS(NS, "circle");
  for (const [k, v] of Object.entries({ cx: 32, cy: 32, r: 25.5, pathLength: 100, "stroke-dasharray": "100 200" })) arc.setAttribute(k, v);
  ring.setAttribute("viewBox", "0 0 64 64"); ring.append(arc); ic.append(ring);
  let spent = 0;
  const show = () => { const left = EVERY - spent; arc.style.strokeDashoffset = 100 - 100 * spent / EVERY; $("#lap").title = `Next break in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`; };
  const tick = () => {
    if (phase) { spent = 0; return show(); }
    if (document.hidden || !root.classList.contains("in-desk") || root.classList.contains("touring") || !$(".catnap").hidden || $(".drawer").open) return;
    spent = Math.min(EVERY, spent + 1); show(); if (spent === EVERY) come();
  };
  show(); setInterval(tick, 1000);
  btn.addEventListener("click", leave); $("#lap").addEventListener("click", come);
  return { come, leave };
})();

/* ---------- Catnap: leave the desk alone and it falls asleep ---------- */
const catnap = (() => {
  const n = $(".catnap"), IDLE = 90000; let t = 0, since = 0;
  const arm = () => { clearTimeout(t); t = setTimeout(() => { if (root.classList.contains("in-desk") && !document.hidden) sleep(); else arm(); }, IDLE); };
  const sleep = () => { drawer.shut(); since = performance.now(); n.hidden = false; };
  // A moment's grace, so the click that starts it doesn't also end it
  const wake = (e) => { arm(); if (n.hidden || performance.now() - since < 500) return; if (e.type === "keydown") { e.preventDefault(); e.stopPropagation(); } n.hidden = true; };
  for (const ev of ["pointermove", "pointerdown", "keydown", "wheel"]) addEventListener(ev, wake, { capture: true, passive: ev === "wheel" });
  arm(); return sleep;
})();

/* ---------- Inside the windows ---------- */
// Lens: hold the pointer over a picture to look closer
for (const im of $$("#desktop figure img, .drafts img")) {
  let box = im.parentElement.matches(".lens") ? im.parentElement : $(".lens", im.parentElement);
  if (!box) {
    box = el("div", { className: "lens" }); im.before(box);
    const glass = el("div", { className: "glass" }, el("i")); box.append(glass);
    box.addEventListener("pointermove", (e) => {
      const r = box.getBoundingClientRect(), now = $$("img", box).find((i) => i.offsetParent);
      glass.style.setProperty("--lx", `${e.clientX - r.x}px`); glass.style.setProperty("--ly", `${e.clientY - r.y}px`);
      glass.firstChild.style.backgroundImage = `url("${now.currentSrc}")`;
    });
  }
  box.insertBefore(im, $(".glass", box));
}
// Morning Stretch plays; everything else in the gallery is a still
if (!still.matches) { const m = $(".gallery [data-motion]"); m.src = m.dataset.motion; }
// Logos play while the pointer or the keyboard is on their row
for (const row of $$("#names tbody tr")) {
  const im = $(".logo", row), rest = im.getAttribute("src"), set = (on) => { if (!still.matches) im.src = on ? im.dataset.motion : rest; };
  row.addEventListener("pointerenter", () => set(true)); row.addEventListener("pointerleave", () => set(row.matches(":focus-within")));
  row.addEventListener("focusin", () => set(true)); row.addEventListener("focusout", () => set(row.matches(":hover")));
}
// Gallery
const showTab = (() => {
  const figs = $$("#desktop figure"), tabs = el("div", { className: "tabs" });
  tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "Parts of the desktop");
  const show = (t) => { figs.forEach((f) => f.classList.toggle("on", f.dataset.tab === t)); $$("button", tabs).forEach((b) => b.setAttribute("aria-pressed", b.dataset.tab === t)); };
  new Map(figs.map((f) => [f.dataset.tab, f.dataset.label])).forEach((label, t) => { const b = el("button", { type: "button", textContent: label, onclick: () => show(t) }); b.dataset.tab = t; tabs.append(b); });
  $(".gallery").prepend(tabs); show("theme"); return show;
})();
// Drafts
{
  const list = $(".drafts"), li = $$("li", list), dots = el("div", { className: "dots" }); let t = 0;
  dots.setAttribute("role", "group"); dots.setAttribute("aria-label", "Drafts");
  const show = (k) => { li.forEach((n, i) => n.classList.toggle("on", i === k)); [...dots.children].forEach((b, i) => b.setAttribute("aria-current", i === k)); };
  li.forEach((n, i) => { const b = el("button", { type: "button", title: `Draft ${i + 1}`, onclick: () => { clearInterval(t); show(i); } }); b.setAttribute("aria-label", `Draft ${i + 1}: ${$("figcaption", n).textContent}`); dots.append(b); });
  list.after(dots); show(li.length - 1);
  // The first time, run through the drafts once; picking a dot takes over
  wins.get("process").addEventListener("shown", () => {
    if (still.matches) return;
    let k = 0; show(0);
    t = setInterval(() => { show(++k); if (k === li.length - 1) clearInterval(t); }, 1300);
  }, { once: true });
}
// Show a part: live on the page where it can be, as a picture otherwise
function see(what) {
  const [to, tab] = what.split(":");
  if (to === "door") goDoor(); else if (to === "catnap") catnap(); else if (to === "lap") lap.come(); else if (to === "drawer") drawer.open();
  else if (to === "tag") { const t = $(".tag"); if (t.offsetParent) t.animate([{}, { background: "var(--color-accent)", color: "var(--color-accent-ink)", transform: "scale(1.25)" }, {}], { duration: 1100, easing: "ease-in-out" }); else say("Name Tag shows the front window's icon and name in the panel."); }
  else { if (tab) showTab(tab); openWin(to); }
}
// Parts: a name with something to show becomes a button
for (const s of $$("[data-see]")) {
  const b = el("button", { type: "button", className: "see", textContent: s.textContent, title: "See it", onclick: () => see(b.dataset.see) }); b.dataset.see = s.dataset.see; s.replaceWith(b);
}
// Treat Drawer: type to search, arrows to move, Enter to open. Lock and Log out do what they say: Catnap and Doorstep
const drawer = (() => {
  const line = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const store = (name) => $$("#names tbody tr").find((t) => $(".see", t)?.textContent === name);
  const logo = (name) => $(".logo", store(name)).getAttribute("src");
  const APPS = [
    ...[...wins.values()].filter((w) => w.id !== "icons").map((w) => ({ name: $(".name", dockBtn(w.id)).textContent, more: `${w.dataset.title} ${$("h2", w).textContent}`, kind: "page", ic: $(".ic", dockBtn(w.id)).style.cssText, go: () => openWin(w.id) })),
    ...["One Man Nine Lives:desktop:theme", "Doorstep:door", "Catnap:catnap", "Lap Time:lap", "Thumbs & Paws:icons", "Treat Drawer:desktop:drawer", "Sunbeam:desktop:live", "Morning Stretch:desktop:stretch", "Tabby & Tweed:desktop:colours", "Window Perch:desktop:perch", "Laser Pointer:desktop:laser", "Night Shift:desktop:shift", "Name Tag:desktop:tag", "Whiskers:desktop:whiskers"]
      .map((t) => { const i = t.indexOf(":"), name = t.slice(0, i); return { name, more: $("small", store(name)).textContent, kind: "suite", img: logo(name), go: () => see(t.slice(i + 1)) }; }),
    { name: "Konsole", more: "Night Shift terminal colours", kind: "suite", img: "images/logos/night-shift-konsole.webp", go: () => see("desktop:konsole") },
    { name: "KDE Store", more: "download get", kind: "web", ic: "--l: url(images/icons/light/plasmadiscover.svg); --d: url(images/icons/dark/plasmadiscover.svg)", href: "https://store.kde.org/c/2384435" },
    { name: "GitHub", more: "source code", kind: "web", ic: "--l: url(images/icons/light/folder-git.svg); --d: url(images/icons/dark/folder-git.svg)", href: "https://github.com/one-man-nine-lives/one-man-nine-lives" },
  ];
  // The first row is the hook: the parts that do something when pressed, then the whole theme and
  // where to get it. Then the looks, the widgets, this page's windows, and the links last.
  const ORDER = ["Doorstep", "Lap Time", "Catnap", "One Man Nine Lives", "Install", "KDE Store",
    "Sunbeam", "Thumbs & Paws", "Laser Pointer", "Window Perch", "Tabby & Tweed", "Night Shift", "Konsole", "Morning Stretch",
    "Name Tag", "Treat Drawer", "Whiskers", "Why", "Parts", "Desktop", "Drafts", "Casper", "GitHub"];
  const rank = (a) => { const i = ORDER.indexOf(a.name); return i < 0 ? ORDER.length : i; };
  APPS.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  const KINDS = [["all", "All applications", '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>'], ["page", "This page", '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9.5h18"/>'], ["suite", "The suite", '<path d="M12 3l9 4.5-9 4.5-9-4.5zM3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5"/>'], ["web", "Links", '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5.5 5 12.5 0 18M12 3c-5 5.5-5 12.5 0 18"/>']];
  const input = el("input", { type: "search", placeholder: "Howdy! Type to start searching…", autocomplete: "off", spellcheck: false }); input.setAttribute("aria-label", "Search Treat Drawer");
  const list = el("ul", { className: "apps" }), none = el("p", { className: "none", hidden: true }), far = el("p", { className: "visually-hidden" }); far.setAttribute("role", "status");
  const find = el("label", { className: "find" }); find.innerHTML = line('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>'); find.append(input);
  const rail = el("div", { className: "rail" }); rail.setAttribute("role", "group"); rail.setAttribute("aria-label", "Categories");
  const iconed = (d, word, onclick) => { const b = el("button", { type: "button", title: word, onclick }); b.innerHTML = line(d); b.append(el("span", { className: "word", textContent: word })); return b; };
  let kind = "all", at = 0, shown = [];
  for (const a of APPS) {
    const pic = a.img ? el("img", { src: a.img, width: 64, height: 64, alt: "", loading: "lazy" }) : el("span", { className: "ic" }); if (a.ic) pic.style.cssText = a.ic;
    const b = a.href ? el("a", { href: a.href }) : el("button", { type: "button" }); b.append(pic, a.name);
    b.addEventListener("click", () => { shut(); a.go?.(); }); b.addEventListener("focus", () => mark(shown.indexOf(a), false));
    a.li = el("li", {}, b); list.append(a.li);
  }
  const mark = (i, focus = true) => { at = i; shown.forEach((a, k) => a.li.classList.toggle("on", k === i)); if (focus) shown[i]?.li.firstChild.focus(); };
  function draw() {
    const q = input.value.trim().toLowerCase(), hit = (a) => (q ? `${a.name} ${a.more}`.toLowerCase().includes(q) : kind === "all" || a.kind === kind);
    shown = APPS.filter(hit); if (q) shown.sort((a, b) => b.name.toLowerCase().startsWith(q) - a.name.toLowerCase().startsWith(q));
    APPS.forEach((a) => { a.li.hidden = !shown.includes(a); a.li.classList.remove("on"); }); list.append(...shown.map((a) => a.li));
    none.hidden = shown.length > 0; none.textContent = `No “${input.value.trim()}” in this drawer.`; far.textContent = q ? `${shown.length} found` : "";
    $$("[data-kind]", rail).forEach((b) => b.setAttribute("aria-pressed", !q && b.dataset.kind === kind)); list.scrollTop = 0; mark(0, false);
  }
  const names = iconed('<path d="M4 7h16M4 12h16M4 17h16"/>', "Show category names", () => { const on = rail.classList.toggle("wide"); names.setAttribute("aria-expanded", on); names.title = $(".word", names).textContent = on ? "Hide category names" : "Show category names"; }); names.className = "names"; names.setAttribute("aria-expanded", false);
  rail.append(names, ...KINDS.map(([id, word, d]) => { const b = iconed(d, word, () => { kind = id; input.value = ""; draw(); }); b.dataset.kind = id; return b; }));
  const session = el("div", { className: "session" },
    iconed('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>', "Lock", () => { shut(); catnap(); }),
    iconed('<path d="M14 4H6v16h8M10.5 12H21M17.5 8.5L21 12l-3.5 3.5"/>', "Log out", () => { shut(); goDoor(); }),
    iconed('<path d="M6 6l12 12M18 6L6 18"/>', "Close", () => shut()));
  const box = el("dialog", { className: "drawer" }, find, el("div", { className: "main" }, list, none), rail, session, far); box.setAttribute("aria-label", "Treat Drawer");
  document.body.append(box);
  function shut() { if (box.open) box.close(); }
  function open() {
    if (box.open) return; if (!root.classList.contains("in-desk")) goDesk();
    input.value = ""; kind = "all"; draw(); box.showModal(); input.focus(); box.dispatchEvent(new Event("shown"));
  }
  input.addEventListener("input", draw);
  box.addEventListener("click", (e) => { if (e.target === box || e.target === list) shut(); });
  box.addEventListener("keydown", (e) => {
    const typing = e.target === input, app = list.contains(e.target);
    if (e.key === "Escape") { if (input.value) { e.preventDefault(); input.value = ""; draw(); input.focus(); } return; }
    if (typing && e.key === "Enter" && !e.isComposing) { e.preventDefault(); shown[at]?.li.firstChild.click(); return; }
    if (app && e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.metaKey && !e.altKey) { input.focus(); return; }   // the letter lands in the search field
    if (app && e.key === "Backspace") { input.focus(); return; }
    if (!app && !(typing && e.key === "ArrowDown")) return;
    const cols = shown.filter((a) => a.li.offsetTop === shown[0]?.li.offsetTop).length, n = shown.length;
    if (typing) { e.preventDefault(); if (n) mark(0); return; }
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, ArrowUp: at - cols, ArrowDown: at + cols, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); if (e.key === "ArrowUp" && to < 0) { input.focus(); mark(0, false); } else mark(clamp(to, 0, n - 1));
  });
  $("#drawer").addEventListener("click", open);
  return { open, shut, box };
})();
// Install: the commands type themselves once, and copy in one click
{
  const code = $(".term code"), text = code.textContent;
  const lines = text.split("\n").map((t) => {
    const done = el("span"), todo = el("span", { className: "todo", textContent: t });
    const prompt = [el("span", { className: "user", textContent: "cat@sofa" }), el("span", { className: "sign", textContent: ":" }), el("span", { className: "path", textContent: "~" }), el("span", { className: "sign", textContent: "$ " })];
    const node = el("span", { className: "line" }, ...prompt, done, todo); prompt.forEach((p) => p.setAttribute("aria-hidden", "true"));
    return { t, done, todo, node };
  });
  // Commands and their options in cyan, as the shell colours them
  const paint = (t) => { let first = true; return t.split(/(\s+)/).map((w) => { if (!w.trim()) return w; const cmd = first || w[0] === "-"; first = w === "&&"; return cmd ? el("span", { className: "cmd", textContent: w }) : w; }); };
  code.replaceChildren(...lines.map((l) => l.node));
  const type = () => {
    const total = lines.reduce((n, l) => n + l.t.length, 0); let n = 0;
    const put = () => { let left = n, now = lines[0]; for (const l of lines) { const k = clamp(left, 0, l.t.length); if (left > 0) now = l; l.done.replaceChildren(...paint(l.t.slice(0, k))); l.todo.textContent = l.t.slice(k); left -= k; } lines.forEach((l) => l.done.classList.toggle("cursor", l === now)); };
    if (still.matches) { n = total; return put(); }
    const t = setInterval(() => { n += 3; put(); if (n >= total) clearInterval(t); }, 24);
  };
  wins.get("install").addEventListener("shown", type, { once: true });
  const word = el("span", { textContent: "Copy" }), copy = el("button", { type: "button", className: "copy" });
  copy.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M8 8h11v13H8zM5 16V3h11"/></svg>'; copy.append(word);
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(text); word.textContent = "Copied"; } catch { getSelection().selectAllChildren(code); word.textContent = "Press Ctrl+C"; }
    setTimeout(() => { word.textContent = "Copy"; }, 1800);
  });
  const ic = el("span", { className: "ic" }); ic.style.cssText = $(".ic", dockBtn("install")).style.cssText; ic.setAttribute("aria-hidden", "true");
  $(".term").prepend(el("div", { className: "konsole" }, ic, "Konsole, in Night Shift", copy));
}

/* ---------- The tour: a cloudy paw taps the next icon, and waits. Only the visitor opens things ---------- */
const tour = (() => {
  const STOPS = [
    ["why", "Why I made it", "One install, so a new laptop feels like home the same evening."],
    ["desktop", "On the desktop", "Pick a name on the left, and hold the pointer over a picture to look closer."],
    ["names", "Two sides to every name", "One for the man, one for the cat. The icons on the right take you to the store and the source."],
    ["process", "How Sunbeam was made", "Six drafts. Press a dot to go back to any of them."],
    ["icons", "70 drawn icons", "Casper shows up only where a real cat would."],
    ["casper", "Thank you, Casper", "The poses behind every cat on this page."],
    ["install", "Take it home", "Three lines to copy. One command takes it all away again."],
    ["drawer", "Treat Drawer", "Everything on this page in one drawer. Type to search, Enter to open."],
    ["lap", "Lap Time", "He sits on your work until you take a break. Click him and he leaves."],
  ];
  const wide = matchMedia("(min-width: 63.01rem)"), KEY = "omnl-tour", NS = "http://www.w3.org/2000/svg";
  const seen = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const svg = (cls, box, inner) => { const n = document.createElementNS(NS, "svg"); n.setAttribute("class", cls); n.setAttribute("viewBox", box); n.setAttribute("aria-hidden", "true"); n.innerHTML = inner; return n; };
  const PRINT = '<path d="M0 -2.3C1.8 -2.3 2.6 -.8 3.8 .5C5.2 2 4.9 4.6 2.9 4.7C1.8 4.75 1.1 4 0 4C-1.1 4 -1.8 4.75 -2.9 4.7C-4.9 4.6 -5.2 2 -3.8 .5C-2.6 -.8 -1.8 -2.3 0 -2.3Z"/><ellipse cx="-5.3" cy="-2.3" rx="1.35" ry="2" transform="rotate(-24 -5.3 -2.3)"/><ellipse cx="-2.1" cy="-5.5" rx="1.45" ry="2.2" transform="rotate(-7 -2.1 -5.5)"/><ellipse cx="2.1" cy="-5.5" rx="1.45" ry="2.2" transform="rotate(7 2.1 -5.5)"/><ellipse cx="5.3" cy="-2.3" rx="1.35" ry="2" transform="rotate(24 5.3 -2.3)"/>';
  const walk = svg("walk", "0 0 252 44", STOPS.map((_, i) => `<g transform="translate(${15 + i * 27.7} ${i % 2 ? 32 : 12}) rotate(90) scale(1.45)">${PRINT}</g>`).join(""));
  // Half a paw made of cloud: one soft white shape with a glow round it, fading out towards the elbow
  const PAW = "M33 0C32 34 34 62 29 86C27 90 23 92 20 97C12 106 9 118 13 129C16 138 25 141 32 138C36 146 46 148 51 142C56 148 66 146 70 138C77 141 86 138 89 129C93 118 90 106 82 97C79 92 75 90 73 86C68 62 70 34 69 0Z";
  const paw = el("div", { className: "paw-guide" }, svg("", "-20 0 142 175", `<defs><filter id="cloud" x="-40%" y="-20%" width="180%" height="140%"><feGaussianBlur stdDeviation="6"/></filter><linearGradient id="fur" x1="0" x2="1"><stop offset="0" stop-color="#E9E6EE"/><stop offset=".3" stop-color="#FFFFFF"/><stop offset=".8" stop-color="#FFFFFF"/><stop offset="1" stop-color="#EEEBF2"/></linearGradient></defs><path d="${PAW}" fill="#FFFFFF" opacity=".85" filter="url(#cloud)"/><path d="${PAW}" fill="url(#fur)"/><path d="M32 138C30 133 30 127 32 121M51 142C50 136 50 130 51 123M70 138C72 133 72 127 70 121" fill="none" stroke="#C9C2D2" stroke-width="2.8" stroke-linecap="round"/>`));
  const what = el("p", { className: "what" }), why = el("p", { className: "why" }), ask = el("p", { className: "ask" }), far = el("span", { className: "visually-hidden" });
  const text = el("div", {}, what, why, ask, far); text.setAttribute("aria-live", "polite");
  const quit = el("button", { type: "button", className: "quit", textContent: "End tour" });
  const card = el("aside", { className: "guide" }, text, walk, quit); card.setAttribute("aria-label", "Tour");
  document.body.append(el("div", { className: "veil" }), paw, card);

  let live = false, wait = 0, goal = "", been = new Set();
  const button = (id) => dockBtn(id) || $(`#${id}`), label = (id) => $(".name", button(id)).textContent;
  const left = () => Math.max(24, (innerWidth - 1324) / 2);       // the card keeps one place; windows open beside it
  function aim() {
    const li = button(goal).closest("li"), dock = $(".dock").getBoundingClientRect();
    paw.style.setProperty("--px", `${dock.x + li.offsetLeft + li.offsetWidth - button(goal).offsetWidth / 2 - 53}px`); paw.style.setProperty("--py", `${dock.y - 88}px`);
  }
  function point() {                    // tap the next icon not opened yet
    goal = STOPS.map((s) => s[0]).find((id) => !been.has(id)) || "";
    $$(".dock li").forEach((li) => li.classList.remove("here"));
    [...walk.children].forEach((g, i) => { g.classList.toggle("done", i < been.size); g.classList.toggle("next", i === been.size); });
    far.textContent = `${been.size} of ${STOPS.length} seen.`;
    if (!goal) return;
    aim(); paw.classList.add("on"); button(goal).closest("li").classList.add("here"); ask.textContent = `${been.size ? "Next, press" : "Press"} ${label(goal)}.`;
  }
  function visit(id) {
    clearTimeout(wait); been.add(id); paw.classList.remove("on"); ask.textContent = "";
    $$(".dock li").forEach((li) => li.classList.remove("here"));
    [...walk.children].forEach((g, i) => { g.classList.toggle("done", i < been.size); g.classList.remove("next"); });
    [, what.textContent, why.textContent] = STOPS.find((s) => s[0] === id);
    const w = wins.get(id);
    if (w && order.includes(id)) {
      order.filter((o) => o !== id).forEach((o) => shut(o, { quiet: true }));
      const a = area(); place(w, left() + 324, a.top + Math.max(12, (a.bottom - a.top - w.offsetHeight) / 2));
    }
    if (been.size === STOPS.length) { ask.textContent = "That was the whole walk. The desk is yours."; quit.textContent = "Done"; wait = setTimeout(end, 12000); } else if (!w) { const t = () => { if ($(".lap-cat").hidden && !drawer.box.open) point(); else wait = setTimeout(t, 400); }; wait = setTimeout(t, 800); } else wait = setTimeout(point, 3200);
  }
  function start() {
    clearTimeout(wait); if (!wide.matches) return;
    if (!root.classList.contains("in-desk")) goDesk();
    order.slice().forEach((o) => shut(o, { quiet: true })); nameTag();
    live = true; been = new Set(); quit.textContent = "End tour"; card.style.setProperty("--gx", `${left()}px`);
    what.textContent = "Have a look round"; why.textContent = "Follow the paw, or press anything you like.";
    root.classList.add("touring"); point();
  }
  function end(done = true) {
    clearTimeout(wait); if (!live) return;
    const inside = card.contains(document.activeElement), open = order.at(-1);
    live = false; paw.classList.remove("on"); root.classList.remove("touring"); $$(".dock li").forEach((li) => li.classList.remove("here"));
    if (done) try { localStorage.setItem(KEY, "done"); } catch {}
    if (open) { const w = wins.get(open); place(w, w.pos.x, w.pos.y); }
    if (inside) button(open || "why").focus({ preventScroll: true });
  }
  // Three quiet seconds with the wallpaper first; opening anything yourself calls the tour off
  function soon() { clearTimeout(wait); if (!wide.matches || seen()) return; wait = setTimeout(() => { if (root.classList.contains("in-desk") && !order.length && !live) start(); }, 3700); }

  quit.addEventListener("click", () => end());
  for (const w of wins.values()) w.addEventListener("shown", () => { if (live) queueMicrotask(() => visit(w.id)); });
  $(".lap-cat").addEventListener("shown", () => { if (live) visit("lap"); });
  drawer.box.addEventListener("shown", () => { if (live) visit("drawer"); });
  addEventListener("resize", () => { if (!live) return; card.style.setProperty("--gx", `${left()}px`); if (goal) aim(); });
  wide.addEventListener("change", () => end(false));
  $(".panel nav").prepend(el("button", { type: "button", id: "tour", textContent: "Tour", onclick: start }));
  return { soon, start, end, on: () => live };
})();

if (root.classList.contains("in-desk")) { const id = location.hash.slice(1); if (wins.has(id)) openWin(id); else root.classList.remove("in-desk"); }
tidy();
