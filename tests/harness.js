// Loads the game page in jsdom with the animation loop disabled, so tests can drive the simulation
// directly through the game's globals (ACT, S, R, dayTick…). The page is assembled from src/ once per
// test process (scripts/lib/page.js), so tests always run what is in src/, never a stale build.
// It is the page players get; {agent: true} loads the development page instead, with the agent facade
// (src/agent/) the MCP server drives. Only the tests of that facade ask for it, so core code that leans on
// it fails here rather than in production.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM, VirtualConsole } = require('jsdom');
const { assemble } = require('../scripts/lib/page');

const PAGE = {};
// The pages each test opens are closed when it ends: a page keeps its own timers running (a toast waits 6.5 s), so a
// suite file of many tests would otherwise carry every page it ever opened, and its process would wait for their timers
// before it could end. Pages opened outside a test (at the top of a file, shared by its tests) are closed once the
// file's last test is done. A subtest closes only its own pages, not those of the test around it. Only under
// node --test: scripts that load pages (the perf bench, MCP) manage their own.
const OPEN = [], MARK = [], ALL = new Set();
const shut = (d) => { try { d.window.close(); } catch (e) { /* already closed */ } };
if (process.env.NODE_TEST_CONTEXT) {
  const { beforeEach, afterEach } = require('node:test');
  let end = null;
  beforeEach(() => { clearTimeout(end); MARK.push(OPEN.length); });
  afterEach(() => {
    for (const d of OPEN.splice(MARK.pop() ?? 0)) shut(d);
    // No test started a moment after this one: the file is done (unref: it never keeps the process up by itself).
    if (!MARK.length) end = setTimeout(() => { for (const r of ALL) { const d = r.deref(); if (d) shut(d); } ALL.clear(); }, 300).unref();
  });
}
const page = (dev) => PAGE[dev] || (PAGE[dev] = assemble({ dev }).html);

// The page's inline scripts, taken out of the HTML once per process and compiled once. jsdom's HTML parser is slow
// on 2 MB of script text (it was more than half of every load()), so the DOM is built from the rest of the page and
// the scripts then run in its window, in order, the same way jsdom runs them (vm.Script.runInContext). Only plain
// <script> tags run, as in the browser here; data blocks (ld+json) stay in the page untouched.
// WebCrypto calls still running, across every page (see load({crypto:true})).
const cryptoBusy = { n: 0 };
const CRYPTO_DELAY = Number(process.env.TEST_CRYPTO_DELAY) || 0;
const SPLIT = new Map();
function split(html) {
  let s = SPLIT.get(html);
  if (s) return s;
  const code = [];
  const shell = html.replace(/<script>([\s\S]*?)<\/script\b[^>]*>/gi, (m, src) => {
    code.push(new vm.Script(src, { filename: `page-script-${code.length}.js` }));
    return '<script></script>';
  });
  // With scripting on, the parser keeps a <noscript>'s content as text; with scripts run from outside it builds those
  // elements (an extra <h1>, <p>, <div>). Escaped, the content stays one text node, as players' browsers have it.
  const page = shell.replace(/(<noscript>)([\s\S]*?)(<\/noscript>)/g, (m, a, body, b) => a + body.replace(/&/g, '&amp;').replace(/</g, '&lt;') + b);
  SPLIT.set(html, s = { shell: page, code });
  return s;
}

// opts.file: a built or older page to load instead (the perf bench, the release build test).
// opts.agent: the development page, with src/agent/.
function load(opts = {}) {
  const html = opts.file ? fs.readFileSync(opts.file, 'utf8') : page(!!opts.agent);
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => {
    // jsdom has no canvas; drawing calls are expected to be unimplemented.
    if (!/getContext|Not implemented/.test(e.message)) errors.push(e.message);
  });
  const { shell, code } = split(html);
  const dom = new JSDOM(shell, {
    // opts.url: the origin the page is "served" from. Tests that dial the agent relay pass the relay's own host, so
    // the page's WebSocket Origin matches (the relay refuses a cross-site one); everything else stays on a made-up
    // https origin nothing can reach.
    url: opts.url || 'https://tests.invalid/',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(window) {
      window.__TUBES_TEST__ = true;
      // Seed before the game script runs, so nothing random happens at load time either.
      if (opts.seed !== false) { let r = opts.seed || 12345; window.Math.random = () => { r = (r * 16807) % 2147483647; return r / 2147483647; }; window.__reseed = (n) => { r = n; }; }
      // opts.browser (from browser()): windows of one browser share localStorage, its storage events, a broadcast
      // channel and Web Locks, like real tabs; opts.tab is one tab's sessionStorage, which survives a reload.
      if (opts.browser) opts.browser.attach(window, opts.tab || new Map(), opts);
      for (const [k, v] of Object.entries(opts.storage || {})) window.localStorage.setItem(k, v);
      if (opts.navigatorLanguage) Object.defineProperty(window.navigator, 'language', { value: opts.navigatorLanguage });
      // navigator.onLine: {online:false} starts offline; __online(v) changes it and fires the 'online'/'offline' event.
      { let on = opts.online !== false; Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => on });
        window.__online = (v) => { on = !!v; window.dispatchEvent(new window.Event(on ? 'online' : 'offline')); }; }
      // A non-English game: jsdom does not fetch the dictionary script, so register it up front.
      // (opts.dir: the folder the dictionary comes from, e.g. a build's _site/i18n.)
      if (opts.lang) { window.localStorage.setItem('sot-lang', opts.lang); window.eval(fs.readFileSync(path.join(opts.dir || path.join(__dirname, '..', 'site', 'i18n'), opts.lang + '.js'), 'utf8')); }
      // jsdom has no CompressionStream; {gzip:true} lends the page Node's, the same API browsers have (#176).
      if (opts.gzip) for (const k of ['CompressionStream', 'DecompressionStream', 'TextEncoder', 'TextDecoder']) window[k] = globalThis[k];
      // jsdom has no crypto.subtle; {crypto:true} lends Node's WebCrypto (Ed25519, SHA-256) for multiplayer tests.
      // Each WebCrypto call is counted while it runs (Node runs them on its thread pool): settle() waits for them, so a slow
      // machine cannot leave a signature half done when a test looks.
      if (opts.crypto) {
        const c = globalThis.crypto, subtle = new Proxy(c.subtle, { get(t, k) { const v = t[k]; if (typeof v !== 'function') return v;
          return (...a) => { cryptoBusy.n++;
            // TEST_CRYPTO_DELAY=ms: each call takes up to that long more, like a slow CI machine (hunting timing bugs).
            const slow = CRYPTO_DELAY ? new Promise((r) => setTimeout(r, Math.random() * CRYPTO_DELAY)) : null;
            return (slow ? slow.then(() => v.apply(t, a)) : v.apply(t, a)).finally(() => { cryptoBusy.n--; }); }; } });
        Object.defineProperty(window, 'crypto', { configurable: true, value: { subtle, getRandomValues: (a) => c.getRandomValues(a), randomUUID: () => c.randomUUID() } });
      }
      // {idb:true}: a fresh in-memory IndexedDB (fake-indexeddb, a dev dependency) per page; {idb: factory} shares one.
      if (opts.idb) { const F = require('fake-indexeddb'); window.indexedDB = opts.idb === true ? new F.IDBFactory() : opts.idb; window.IDBKeyRange = F.IDBKeyRange; }
      window.Path2D = class { moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} arc() {} rect() {} closePath() {} };
      // A recording 2D context, so draw code really runs under test (jsdom has no canvas).
      const fake = () => { const calls = { n: 0 };
        const grad = { addColorStop() {} };
        return new Proxy({ calls }, { get(t, k) {
          if (k in t) return t[k];
          if (k === 'measureText') return (s) => ({ width: String(s).length * 7 });
          if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => grad;
          if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
          if (k === 'canvas') return null;
          return (...a) => { calls.n++; };
        }, set(t, k, v) { t[k] = v; return true; } }); };
      window.HTMLCanvasElement.prototype.getContext = function () { return this.__ctx || (this.__ctx = fake()); };
      window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,';
      window.HTMLCanvasElement.prototype.toBlob = (cb) => cb(null);
    },
  });
  // The language picker document.write()s a dictionary <script src> for a non-English player. jsdom fetched nothing
  // for it anyway (opts.lang registers the dictionary), and after parsing a real write would wipe the page.
  const doc = dom.window.document, ctx = dom.getInternalVMContext();
  doc.write = () => {};
  for (const sc of code) {
    try { sc.runInContext(ctx); } catch (e) { vc.emit('jsdomError', Object.assign(new Error(`Uncaught [${e}]`), { detail: e })); }
  }
  delete doc.write;
  if (MARK.length) OPEN.push(dom);
  if (process.env.NODE_TEST_CONTEXT) ALL.add(new WeakRef(dom));
  const ev = (src) => dom.window.eval(src);
  // Deterministic by default so a test never passes or fails by luck; pass {seed:false} to opt out.
  // (Seeded in beforeParse, so the game's own seeded-games wrapper around Math.random stays in place.)
  return { dom, ev, errors };
}

// Deterministic Math.random so failures are reproducible.
function seed(ev, n) {
  ev(`if(window.__reseed)__reseed(${n});else Math.random=(()=>{let s=${n};return()=>{s=(s*16807)%2147483647;return s/2147483647;};})();`);
}

// A fake browser for several windows at once (see opts.browser). Storage events, broadcast messages and lock
// hand-overs arrive asynchronously, as in browsers: await settle() or flush() before checking them.
function browser({ locks = true, channel = true } = {}) {
  const ls = new Map(), wins = new Set(), held = new Map(), log = [];
  const later = (f) => setTimeout(f, 0);
  const store = (map, win, shared) => {
    const fire = (key, oldValue, newValue) => { if (shared) for (const w of wins) if (w !== win && !w.closed) later(() => { try { w.dispatchEvent(new w.StorageEvent('storage', { key, oldValue, newValue })); } catch (e) {} }); };
    return {
      getItem: (k) => { if (shared) log.push(['get', String(k)]); return map.has(String(k)) ? map.get(String(k)) : null; },
      setItem: (k, v) => { if (win.closed) return; k = String(k); v = String(v); if (shared && b.quota && k.startsWith('sot-save-v1:') && v.length > b.quota) { const e = new win.Error('full'); e.name = 'QuotaExceededError'; throw e; } const o = map.has(k) ? map.get(k) : null; map.set(k, v); if (shared) { log.push(['set', k]); fire(k, o, v); } },
      removeItem: (k) => { k = String(k); if (!map.has(k)) return; const o = map.get(k); map.delete(k); if (shared) fire(k, o, null); },
      key: (i) => [...map.keys()][i] ?? null,
      get length() { return map.size; },
      clear: () => map.clear(),
    };
  };
  const b = { ls, wins, log, quota: 0,
    attach(win, tab, opts) {
      wins.add(win);
      Object.defineProperty(win, 'localStorage', { configurable: true, get: () => store(ls, win, true) });
      Object.defineProperty(win, 'sessionStorage', { configurable: true, get: () => store(tab, win, false) });
      if (channel) win.BroadcastChannel = class { constructor(name) { this.name = name; (b.chans = b.chans || []).push({ c: this, win }); }
        postMessage(data) { const msg = JSON.parse(JSON.stringify(data)); for (const o of b.chans) if (o.c !== this && o.c.name === this.name && !o.win.closed && o.c.onmessage) later(() => o.c.onmessage({ data: msg })); }
        close() {} };
      if (locks) Object.defineProperty(win.navigator, 'locks', { configurable: true, value: {
        request(name, o, cb) {
          const cur = held.get(name);
          if (cur && !cur.win.closed && !o.steal) { if (o.ifAvailable) return win.Promise.resolve().then(() => cb(null)); return win.Promise.reject(new win.Error('busy')); }
          if (cur) { held.delete(name); cur.reject(new win.DOMException('stolen', 'AbortError')); }
          return new win.Promise((res, rej) => { const me = { win, reject: rej }; held.set(name, me);
            win.Promise.resolve().then(() => cb({ name })).then((v) => { if (held.get(name) === me) held.delete(name); res(v); }, rej); });
        } } });
    },
    // A tab closing: its locks go with it.
    close(win) { win.closed = true; for (const [k, v] of held) if (v.win === win) held.delete(k); wins.delete(win); },
  };
  return b;
}
const flush = (n = 3) => new Promise((r) => { const go = (i) => (i ? setTimeout(() => go(i - 1), 2) : r()); go(n); });

module.exports = { cryptoBusy, load, seed, browser, flush };
