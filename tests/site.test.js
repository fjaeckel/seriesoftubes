// The shipped site: build, GitHub Pages, CSP, service worker, the app and live content.
// One block per area, each in a function of its own so their names never clash.

// ─── app-store-update ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The app's update notice: the App Store's version against this one, and only a link to apps.apple.com.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const pick = (ev, r, cur = '5.7.0') => ev(`JSON.stringify(appStorePick(${JSON.stringify({ results: r ? [r] : [] })},${JSON.stringify(cur)}))`);
const URL_OK = 'https://apps.apple.com/de/app/series-of-tubes/id6839522258?uo=4';

test('a newer App Store version comes with its link and the first line of its notes', () => {
  const { ev, errors } = load();
  assert.deepEqual(JSON.parse(pick(ev, { version: '5.8.0', trackViewUrl: URL_OK, releaseNotes: '\n• Tablets tuck the left panel away.\n• More.' })),
    { v: '5.8.0', note: 'Tablets tuck the left panel away.', url: URL_OK });
  assert.equal(JSON.parse(pick(ev, { version: '5.8.0', trackViewUrl: URL_OK })).note, '');
  assert.deepEqual(errors, []);
});

test('no notice for the same or an older version, a strange version, no result, or a link elsewhere', () => {
  const { ev } = load();
  for (const r of [{ version: '5.7.0', trackViewUrl: URL_OK }, { version: '5.6.9', trackViewUrl: URL_OK }, { version: '<b>9</b>', trackViewUrl: URL_OK },
    { version: '5.8.0', trackViewUrl: 'https://example.com/x' }, { version: '5.8.0', trackViewUrl: 'http://apps.apple.com/x' }, { version: '5.8.0' }, null])
    assert.equal(pick(ev, r), 'null', JSON.stringify(r));
});
})();

// ─── build ─────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const OUT = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'tubes-build-'));
const { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');

test('build stamps version and date into the site', () => {
  execFileSync(process.execPath, ['scripts/build.js'], { cwd: root, env: { ...process.env, OUT, VERSION: '9.9.9', BUILD_DATE: '2030-01-01' } });
  const html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
  assert.match(html, /APP_VERSION=(['"])9\.9\.9\1/);
  assert.match(html, /"softwareVersion": "9\.9\.9"/);
  assert.match(fs.readFileSync(path.join(OUT, 'sitemap.xml'), 'utf8'), /<lastmod>2030-01-01<\/lastmod>/);
  for (const f of ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'site.webmanifest', 'robots.txt', 'images/og-image.png', '404.html', 'CNAME', 'version.json', 'federation/servers.json', 'federation/relay.json']) {
    assert.ok(fs.existsSync(path.join(OUT, f)), `${f} is shipped`);
  }
});

test('the shipped page is minified, and its scripts still compile', () => {
  execFileSync(process.execPath, ['scripts/build.js'], { cwd: root, env: { ...process.env, OUT, VERSION: '9.9.9', BUILD_DATE: '2030-01-01' } });
  const html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
  assert.ok(html.length < 0.85 * require('../scripts/lib/page').assemble().html.length, 'clearly smaller than the assembled page');
  const { inlineScripts, counterOf } = require('../scripts/lib/csp');
  for (const s of inlineScripts(html)) new (require('node:vm').Script)(s);
  assert.ok(counterOf(html), 'the CSP still finds the visit counter');
  assert.match(html, /\.integrity=/, 'and its SRI');
});

test('version.json carries the release notes from the changelog', () => {
  execFileSync(process.execPath, ['scripts/build.js'], { cwd: root, env: { ...process.env, OUT, VERSION: '1.0.0', BUILD_DATE: '2026-10-23' } });
  const v = JSON.parse(fs.readFileSync(path.join(OUT, 'version.json'), 'utf8'));
  assert.equal(v.version, '1.0.0');
  assert.ok(v.notes.length >= 5);
  assert.ok(v.notes.every((n) => !n.startsWith('-')));
  // The relays' update feed: the release date comes from the CHANGELOG heading, not the build date.
  const r = JSON.parse(fs.readFileSync(path.join(OUT, 'federation', 'relay.json'), 'utf8'));
  const day = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').match(/^## \[1\.0\.0\] — (\d{4}-\d{2}-\d{2})/m)[1];
  assert.equal(r.version, '1.0.0');
  assert.equal(r.released, day);
  assert.equal(r.notes, 'https://github.com/fjaeckel/seriesoftubes/releases/tag/v1.0.0');
});

test('a release build refuses to ship without release notes', () => {
  assert.throws(() => execFileSync(process.execPath, ['scripts/build.js'], { cwd: root, stdio: 'pipe', env: { ...process.env, OUT, VERSION: '9.9.9', REQUIRE_NOTES: '1' } }));
  assert.throws(() => execFileSync(process.execPath, ['scripts/build.js'], { cwd: root, stdio: 'pipe', env: { ...process.env, OUT, VERSION: '1.0; rm -rf /' } }), 'junk versions are rejected');
});

test('src: partials follow the layout rules (docs/adr/0002-one-page-assembled-at-build.md)', () => {
  const { listFiles, assemble } = require('../scripts/lib/page');
  const src = path.join(root, 'src');
  for (const f of listFiles(src)) {
    if (f === 'index.html' || f === 'i18n/en.js') continue;
    assert.match(f, /^(styles\/(\d\d-[a-z0-9-]+\/)*\d\d-[a-z0-9-]+\.css|(game|agent)\/(\d\d-[a-z0-9-]+\/)*\d\d-[a-z0-9-]+\.js)$/, `${f}: name it NN-lower-case under styles/, game/ or agent/`);
  }
  for (const dev of [false, true]) {
    const { html, map } = assemble({ dev });
    assert.equal((html.match(/^const ACT=\{$/gm) || []).length, 1, 'ACT is declared once; other action files use Object.assign(ACT,{…})');
    assert.equal([...new JSDOM(html).window.document.scripts].filter((s) => !s.attributes.length).length, 2, 'the language loader and the game: one inline game script');
    assert.ok(map.length > 50 && map.every((m) => m.to >= m.from), 'the line map covers every partial');
  }
});

test('src: the game never names the agent code, which only the development page has (docs/adr/0004-dev-only-code.md)', () => {
  // Everything src/agent/ defines at the top level is named api…, API_… (or is window.TUBES), so one pattern finds any
  // use of it elsewhere: such code would work in development and break in the page players get.
  const { listFiles } = require('../scripts/lib/page');
  const src = path.join(root, 'src'), read = (f) => fs.readFileSync(path.join(src, f), 'utf8'), AGENT = /\b(api[A-Z]\w*|API_[A-Z0-9_]+|TUBES)\b/;
  let n = 0;
  for (const f of listFiles(path.join(src, 'agent'))) {
    for (const m of read('agent/' + f).matchAll(/^(?:const|let|var|function|async function)\s+([A-Za-z_$][\w$]*)/gm)) { n++; assert.match(m[1], AGENT, `src/agent/${f}: top-level ${m[1]} is named api… or API_…`); }
  }
  assert.ok(n > 30, `found the agent's top-level names (${n})`);
  for (const f of listFiles(src).filter((f) => !f.startsWith('agent/'))) {
    const m = read(f).match(AGENT);
    assert.equal(m, null, `src/${f} names ${m && m[0]}, which only the development page defines`);
  }
});
})();

// ─── chrome-findability ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.nextFail=1e9;S.nextEvent=1e9";

test('Escape closes the window on top first: a window over the NOC dashboard, then the dashboard, then the city', () => {
  const { ev, dom, errors } = load();
  const w = dom.window, key = k => w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true }));
  ev(start); ev("selectCity('fra');ACT.dash();ACT.keys()");
  assert.equal(ev("$('dash').hidden"), false); assert.equal(ev("$('modal').hidden"), false);
  key('Escape');
  assert.equal(ev("$('modal').hidden"), true, 'the window on top goes first');
  assert.equal(ev("$('dash').hidden"), false, 'the dashboard under it stays');
  key('Escape'); assert.equal(ev("$('dash').hidden"), true, 'then the dashboard');
  assert.ok(ev("!!UI.sel"), 'the city is still open');
  key('Escape'); assert.equal(ev("UI.sel"), null, 'then the city panel');
  // The same over the bank.
  ev("ACT.bank();ACT.keys()"); key('Escape');
  assert.equal(ev("$('modal').hidden"), true); assert.equal(ev("$('bankBox').hidden"), false);
  key('Escape'); assert.equal(ev("$('bankBox').hidden"), true);
  assert.deepEqual(errors, []);
});

test('every button in the HUD says what it is: text, or a tooltip and a name for screen readers', () => {
  const { ev, dom, errors } = load();
  ev(start);
  for (const b of dom.window.document.querySelectorAll('#hud button')) {
    const what = b.id || b.dataset.act + (b.dataset.args || '');
    if (b.querySelector('.lbl')) continue;   // a chip with its own caption
    if (/^\d×$/.test(b.textContent.trim())) continue;   // 1× 2× 4× 8× read as they are
    assert.ok(b.getAttribute('title'), `${what} has a tooltip`);
    assert.ok(b.getAttribute('aria-label'), `${what} has a name`);
  }
  // The speed chip is about time (and the NOC dashboard): How to play, sound and the NOC's own window are menu tiles.
  const sp = [...dom.window.document.querySelectorAll('#hud .speed button')].map(b => b.dataset.act);
  assert.deepEqual([...new Set(sp)], ['speed', 'dash', 'mute']);
  ev("ACT.menu()");
  for (const t of dom.window.document.querySelectorAll('#modalCard .mtile')) assert.ok(t.textContent.trim().length > 2, `${t.dataset.act} tile has a caption`);
  assert.deepEqual(errors, []);
});

test('Find a city: Down and Up move through the results and Enter takes the highlighted one', () => {
  const { ev, dom, errors } = load();
  const w = dom.window;
  ev(start); ev("findOpen()");
  const inp = w.document.getElementById('findIn'), key = k => inp.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true }));
  inp.value = 'germany'; inp.dispatchEvent(new w.Event('input', { bubbles: true }));
  const want = ev("findCities('germany')"), on = () => [...w.document.querySelectorAll('#findList .findrow')].findIndex(r => r.classList.contains('on'));
  assert.ok(want.length > 2); assert.equal(on(), 0, 'the first result is highlighted');
  key('ArrowDown'); key('ArrowDown'); assert.equal(on(), 2);
  key('ArrowUp'); assert.equal(on(), 1);
  key('ArrowUp'); key('ArrowUp'); assert.equal(on(), 0, 'it stops at the top');
  key('ArrowDown'); key('Enter');
  assert.equal(ev("$('modal').hidden"), true);
  assert.equal(ev("UI.sel&&UI.sel.id"), want[1], 'Enter opened the highlighted city');
  // Typing again starts from the first result.
  ev("findOpen()"); const i2 = w.document.getElementById('findIn');
  i2.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  i2.value = 'amster'; i2.dispatchEvent(new w.Event('input', { bubbles: true }));
  i2.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.equal(ev("UI.sel&&UI.sel.id"), 'ams');
  assert.deepEqual(errors, []);
});

})();

// ─── csp ───────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The shipped page's Content Security Policy (scripts/lib/csp.js), a <meta> tag the build adds last: GitHub Pages sends
// no headers of ours. It must stop injected scripts and stray connections, and still allow everything the page really
// loads: its inline scripts, the dictionaries, the visit counter, the workers, the service worker, its same-origin
// files and any Multimode server.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { inlineScripts } = require('../scripts/lib/csp');
const { assemble } = require('../scripts/lib/page');

const ROOT = path.join(__dirname, '..');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'tubes-csp-'));
execFileSync(process.execPath, ['scripts/build.js'], { cwd: ROOT, stdio: 'pipe', env: { ...process.env, OUT, VERSION: '1.2.3', BUILD_DATE: '2026-10-27' } });
const html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
const ORIGIN = 'https://seriesoftub.es';

const csp = () => {
  const m = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html);
  assert.ok(m, 'the built page has a Content-Security-Policy');
  return Object.fromEntries(m[1].split(';').map((d) => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));
};
// A small CSP source matcher (CSP 3, the parts the policy uses): 'self', scheme sources, hosts with *. and :*, paths.
function allows(list, url) {
  const u = new URL(url, ORIGIN + '/'), o = new URL(ORIGIN);
  return list.some((s) => {
    if (s === "'self'") return u.host === o.host && (u.protocol === o.protocol || (o.protocol === 'https:' && u.protocol === 'wss:'));
    if (/^[a-z][a-z0-9+.-]*:$/.test(s)) return u.protocol === s;
    const m = /^(?:([a-z]+):\/\/)?(\*\.)?([^/:]+)(?::(\d+|\*))?(\/.*)?$/.exec(s);
    if (!m || s.startsWith("'")) return false;
    const [, scheme, wild, host, port, p] = m;
    if (scheme ? u.protocol !== scheme + ':' : u.protocol !== 'https:' && u.protocol !== 'wss:') return false;
    if (wild ? !u.hostname.endsWith('.' + host) : u.hostname !== host) return false;
    if (port !== '*' && (u.port || '') !== (port || '')) return false;
    return !p || (p.endsWith('/') ? u.pathname.startsWith(p) : u.pathname === p);
  });
}

test('csp: the built page carries a policy before anything it governs, and nothing loosens it', () => {
  const p = csp();
  const at = html.indexOf('http-equiv="Content-Security-Policy"');
  assert.ok(at < html.indexOf('<script') && at < html.indexOf('<link'), 'the tag comes before every script and link');
  assert.equal(html.match(/http-equiv="Content-Security-Policy"/g).length, 1);
  assert.deepEqual(p['object-src'], ["'none'"]);
  assert.deepEqual(p['base-uri'], ["'none'"]);
  assert.deepEqual(p['default-src'], ["'self'"]);
  assert.deepEqual(p['frame-src'], ["'none'"]);
  assert.deepEqual(p['form-action'], ["'none'"]);
  for (const k of ['style-src', 'font-src', 'img-src', 'default-src']) for (const bad of ['*', 'https:', 'http:']) assert.ok(!p[k].includes(bad), `${k} has no ${bad}`);
  for (const k of ['script-src', 'worker-src', 'connect-src']) for (const bad of ["'unsafe-inline'", "'unsafe-eval'", '*', 'https:', 'data:']) assert.ok(!p[k].includes(bad), `${k} has no ${bad}`);
  assert.ok(!p['script-src'].includes('blob:'), 'no script from a blob: in the page itself');
  assert.ok(!p['script-src'].some((s) => s === 'https://cdn.jsdelivr.net'), 'not all of jsDelivr: the counter\'s one file');
});

test('csp: every inline script of the finished page runs (by its hash), and no other inline script would', () => {
  const p = csp(), scripts = inlineScripts(html);
  assert.ok(scripts.length >= 2, 'the language loader and the game');
  for (const s of scripts) assert.ok(p['script-src'].includes(`'sha256-${crypto.createHash('sha256').update(s, 'utf8').digest('base64')}'`), `hash of an inline script (${s.slice(0, 60)}…)`);
  assert.ok(scripts.some((s) => s.includes('document.write')) && scripts.some((s) => s.includes('APP_VERSION')), 'both, after the version was stamped');
  assert.equal(p['script-src'].filter((s) => s.startsWith("'sha256-")).length, scripts.length, 'nothing else');
});

test('csp: it allows what the page loads and connects to, and nothing else', () => {
  const p = csp(), langs = fs.readdirSync(path.join(OUT, 'i18n')).filter((f) => f.endsWith('.js'));
  const src = fs.readFileSync(path.join(ROOT, 'src', 'game', '00-core', '20-analytics.js'), 'utf8');
  const counter = /sc\.src='([^']+)'/.exec(src)[1];
  assert.ok(src.includes('sc.integrity='), 'the counter is loaded with SRI');
  for (const f of langs) assert.ok(allows(p['script-src'], `i18n/${f}?v=1.2.3`), `dictionary ${f}`);
  assert.ok(allows(p['script-src'], counter), 'the visit counter');
  for (const bad of ['https://cdn.jsdelivr.net/npm/evil@1/x.js', 'https://evil.example/x.js', 'blob:https://seriesoftub.es/1', 'data:text/javascript,1']) assert.ok(!allows(p['script-src'], bad), `no script ${bad}`);
  for (const u of ['/sw.js', 'blob:https://seriesoftub.es/0f8e']) assert.ok(allows(p['worker-src'], u), `worker ${u}`);
  for (const u of ['/version.json', 'federation/servers.json', 'puzzles/weekly/2026-W40.json', 'scenarios/weekly/2026-W40.json', 'architect/weekly/2026-W40.json',
    'wss://tubes.example.org/fed', 'wss://192.168.1.20:8443/fed', 'wss://laptop.local:8443/fed', 'ws://mine.localhost:8443/fed', 'https://stats.seriesoftub.es/count']) assert.ok(allows(p['connect-src'], u), `connect ${u}`);
  // The iPhone/iPad app's page (seriesoftubes://game/) fetches the weekly content and Multimode's lists from the website.
  for (const u of ['https://seriesoftub.es/puzzles/weekly/2026-W40.json', 'https://seriesoftub.es/federation/servers.json', 'https://seriesoftub.es/federation/authority.json']) assert.ok(allows(p['connect-src'], u), `connect ${u}`);
  for (const u of ['https://evil.example/', 'ws://192.168.1.20:8443/fed', 'http://seriesoftub.es/version.json', 'https://stats.seriesoftub.es.evil.example/', 'https://seriesoftub.es.evil.example/x.json']) assert.ok(!allows(p['connect-src'], u), `no connect ${u}`);
});

test('csp: styles, fonts and images the page loads are allowed, and no other host', () => {
  const p = csp(), page = fs.readFileSync(path.join(ROOT, 'src', 'index.html'), 'utf8');
  const links = [...page.matchAll(/<link\s[^>]*>/g)].map((m) => ({ rel: /rel="([^"]+)"/.exec(m[0])[1], href: (/href="([^"]+)"/.exec(m[0]) || [])[1] }));
  const sheets = links.filter((l) => l.rel === 'stylesheet'), icons = links.filter((l) => /icon/.test(l.rel));
  assert.ok(icons.length);
  for (const l of sheets) assert.ok(allows(p['style-src'], l.href), `stylesheet ${l.href}`);
  for (const l of icons) assert.ok(allows(p['img-src'], l.href), `icon ${l.href}`);
  for (const l of links.filter((x) => x.rel === 'manifest')) assert.ok(allows(p['default-src'], l.href), `manifest ${l.href}`);
  assert.ok(allows(p['font-src'], '/fonts/nunito-latin.woff2'), 'our own font files');
  assert.ok(!allows(p['font-src'], 'https://fonts.gstatic.com/s/nunito/v26/abc.woff2'), 'and no other host\'s');
  // Every url() in the styles is a data: URL (the select arrow) or one of our font files; the share card is a canvas data: URL.
  const css = fs.readdirSync(path.join(ROOT, 'src', 'styles')).map((f) => fs.readFileSync(path.join(ROOT, 'src', 'styles', f), 'utf8')).join('\n');
  const urls = [...css.matchAll(/url\(\s*["']?([^"')]+)/g)].map((m) => m[1]);
  assert.ok(urls.length && urls.every((u) => u.startsWith('data:') || /^\/fonts\/[a-z0-9-]+\.woff2$/.test(u)), 'styles load no other file');
  for (const u of urls.filter((x) => x.startsWith('/fonts/'))) assert.ok(fs.existsSync(path.join(ROOT, 'site', u)), `${u} is in site/`);
  assert.ok(p['img-src'].includes('data:'), 'data: images (the share card, the select arrow)');
  assert.ok(allows(p['img-src'], 'https://stats.seriesoftub.es/count?p=x'), 'the counter, should it fall back to a pixel');
  for (const [k, u] of [['img-src', 'https://evil.example/p.gif'], ['style-src', 'https://evil.example/x.css'], ['font-src', 'https://evil.example/f.woff2'], ['font-src', 'data:font/woff2;base64,AA'], ['default-src', 'https://evil.example/']])
    assert.ok(!allows(p[k], u), `no ${k} ${u}`);
});

// A new kind of request in the game needs a look at the policy: this list is what the policy above was checked against.
test('csp: the page makes no request of a kind the policy was not checked for', () => {
  const kinds = new Map();
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else for (const m of fs.readFileSync(f, 'utf8').matchAll(/\b(fetch|new WebSocket|new Worker|new SharedWorker|importScripts|sendBeacon|new EventSource|XMLHttpRequest|serviceWorker\.register|new Function)\s*\(/g)) kinds.set(m[1], (kinds.get(m[1]) || 0) + 1); } };
  walk(path.join(ROOT, 'src', 'game'));
  assert.deepEqual([...kinds.keys()].sort(), ['fetch', 'new WebSocket', 'new Worker', 'serviceWorker.register'], 'fetch (same-origin files and the registry), Multimode sockets, blob workers, the service worker');
  // Images, frames, forms and media: only the share card's <img> (a data: URL) and the optic count form (handled in the page).
  const tags = new Map(), walk2 = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk2(f); else for (const m of fs.readFileSync(f, 'utf8').matchAll(/<(img|iframe|frame|form|video|audio|embed|object|source|image)\b|\b(new Image|new Audio|new FontFace)\s*\(/g)) { const k = m[1] || m[2]; tags.set(k, (tags.get(k) || 0) + 1); } } };
  walk2(path.join(ROOT, 'src', 'game'));
  assert.deepEqual([...tags.keys()].sort(), ['form', 'img']);
  assert.match(fs.readFileSync(path.join(ROOT, 'src', 'game', '93-ui', '75-optic-counts.js'), 'utf8'), /closest\('form\.optic-count'\);if\(!f\)return;e\.preventDefault\(\)/, 'the form never submits (form-action \'none\')');
});

test('csp: the development page has none (npm run dev adds scripts of its own)', () => {
  // That the build carries no agent code is tests/site.test.js.
  assert.doesNotMatch(assemble({ dev: true }).html, /Content-Security-Policy/);
});
})();

// ─── live-content ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The iPhone/iPad app serves the page from its bundle (seriesoftubes://game/), and fetches what changes every week and
// Multimode's lists from seriesoftub.es, falling back to the copy it ships with offline. On the website nothing changes.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Every fetch the page makes, answered from a table: url -> status (a missing url is a network failure).
const fake = (ev, table) => { ev('window').__table = table; ev(`window.__asked=[];window.fetch=(u,o)=>{__asked.push(String(u));const st=__table[String(u)];
  return st===undefined?Promise.reject(new TypeError('offline')):Promise.resolve({ok:st===200,status:st,text:async()=>'{}',json:async()=>({})});}`); };
const ask = async (ev, p) => { ev('window').__p = p; ev(`window.__got=null;liveFetch(__p).then(r=>{__got=r.status},e=>{__got='failed'})`); await new Promise((r) => setTimeout(r, 20)); return { got: ev('__got'), asked: JSON.parse(ev('JSON.stringify(__asked)')) }; };

test('on the website, content comes from the page\'s own origin as before', async () => {
  const { ev, errors } = load();
  assert.equal(ev('LIVE'), '');
  fake(ev, { 'puzzles/weekly/2026-W40.json': 200 });
  assert.deepEqual(await ask(ev, 'puzzles/weekly/2026-W40.json'), { got: 200, asked: ['puzzles/weekly/2026-W40.json'] });
  assert.deepEqual(errors, []);
});

test('in the app, content comes from seriesoftub.es, and the bundled copy is the fallback', async () => {
  const { ev, errors } = load({ url: 'seriesoftubes://game/' });
  assert.equal(ev('LIVE'), 'https://seriesoftub.es/');
  const p = 'puzzles/weekly/2026-W40.json', web = 'https://seriesoftub.es/' + p;
  fake(ev, { [web]: 200, [p]: 200 });
  assert.deepEqual(await ask(ev, p), { got: 200, asked: [web] }, 'the website first');
  fake(ev, { [p]: 200 });
  assert.deepEqual(await ask(ev, p), { got: 200, asked: [web, p] }, 'offline: the copy in the app');
  fake(ev, { [web]: 404, [p]: 200 });
  assert.deepEqual(await ask(ev, p), { got: 200, asked: [web, p] }, 'not on the website: the copy in the app');
  fake(ev, {});
  assert.deepEqual(await ask(ev, p), { got: 'failed', asked: [web, p] }, 'nowhere: it fails as before');
  // Multimode's lists (the server registry, seriesoftub.es's bans) go the same way.
  fake(ev, { 'https://seriesoftub.es/federation/authority.json': 200 });
  ev("window.__got=null;FED.fetch(FED.authUrl).then(r=>{__got=r.status})");
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(ev('__got'), 200);
  assert.deepEqual(errors, []);
});

// The visit counter: on the website as before; in the app on, as a site of its own, from the copy the app ships.
const counter = (ev) => JSON.parse(ev(`JSON.stringify({host:ANALYTICS.host,site:ANALYTICS.site,src:([...document.querySelectorAll('script[src]')].map(s=>s.getAttribute('src')).find(s=>/ridiculytics/.test(s)))||null})`));

test('the visit counter counts the app as app.seriesoftub.es, from the copy in the app', () => {
  const { ev, errors } = load({ url: 'seriesoftubes://game/' });
  assert.deepEqual(counter(ev), { host: 'https://stats.seriesoftub.es', site: 'app.seriesoftub.es', src: 'ridiculytics-1.0.1.min.js' });
  assert.deepEqual(errors, []);
});

test('the visit counter on the website is unchanged, and silent anywhere else', () => {
  const web = load({ url: 'https://seriesoftub.es/' });
  assert.deepEqual(counter(web.ev), { host: 'https://stats.seriesoftub.es', site: 'seriesoftub.es', src: 'https://cdn.jsdelivr.net/npm/ridiculytics@1.0.1/web/counter.min.js' });
  const other = load({ url: 'https://tests.invalid/' });
  assert.deepEqual(counter(other.ev), { host: '', site: 'seriesoftub.es', src: null });
  assert.deepEqual([...web.errors, ...other.errors], []);
});

// The NOC dashboard in a window of its own: the app has no second window to give it, and opening the link would show
// the website, which doesn't have this network. So the menu leaves the tile out and the action does nothing.
for (const [url, inApp] of [['seriesoftubes://game/', true], [undefined, false]]) {
  test(`the NOC pop-out ${inApp ? 'is not offered in the app' : 'is still offered on the website'}`, () => {
    const { ev, errors } = load(url ? { url } : {});
    ev("UI.pitched=true;ACT.pickStart({city:'fra'});ACT.start({});closeModal();UI.speed=0;");
    ev('ACT.menu()');
    assert.equal(ev(`!!document.querySelector('#modalCard [data-act="nocWindow"]')`), !inApp);
    ev("closeModal();window.__open=[];window.open=(...a)=>{__open.push(a);return null;};NOC.peer=false;ACT.nocWindow()");
    assert.equal(ev('__open.length'), inApp ? 0 : 1);
    assert.deepEqual(errors, []);
  });
}
})();

// ─── pages ─────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The game is hosted on GitHub Pages and only there (docs/adr/0001-github-pages-only.md). These tests make
// sure every build stays something Pages serves as it is: plain static files, all from one origin.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'tubes-pages-'));
execFileSync(process.execPath, ['scripts/build.js'], { cwd: root, stdio: 'pipe', env: { ...process.env, OUT, VERSION: '1.2.3', BUILD_DATE: '2026-10-27' } });

const files = (dir, rel = '') => fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap((e) => {
  const r = path.posix.join(rel, e.name);
  return e.isDirectory() ? files(dir, r) : [{ r, e }];
});
const built = files(OUT);
const read = (f) => fs.readFileSync(path.join(OUT, f), 'utf8');

// Files that only mean something to other hosts or to a server. On Pages they would be served as plain
// files (or ignored), so their presence means someone is designing for a different host.
const FOREIGN = /(^|\/)(_redirects|_headers|\.htaccess|netlify\.toml|vercel\.json|wrangler\.toml|firebase\.json|staticwebapp\.config\.json|now\.json|app\.yaml|Procfile|Dockerfile|nginx\.conf|server\.js|package\.json)$|\.(php|py|rb|cgi)$/;

test('pages: the build is plain static files within GitHub Pages limits', () => {
  let total = 0;
  for (const { r, e } of built) {
    assert.ok(e.isFile(), `${r} is a regular file (no symlinks)`);
    assert.doesNotMatch(r, FOREIGN, `${r} is server or other-host configuration`);
    const size = fs.statSync(path.join(OUT, r)).size;
    assert.ok(size < 100e6, `${r} is under the 100 MB file limit`);
    total += size;
  }
  assert.ok(total < 1e9, 'the site is under the 1 GB limit');
  for (const f of ['index.html', '404.html', 'CNAME', 'version.json', 'sw.js', 'federation/servers.json', 'federation/relay.json', 'privacy.html']) assert.ok(fs.existsSync(path.join(OUT, f)), `${f} is shipped`);
  assert.equal(read('CNAME').trim(), 'seriesoftub.es');
});

test('pages: relay.json, the relays\' update feed, is a static file the game page never asks for', () => {
  const f = JSON.parse(read('federation/relay.json'));
  const sec = require('../package.json').relaySecurity;
  assert.deepEqual(Object.keys(f).sort(), ['notes', 'released', 'security', 'v', 'version', ...(sec ? ['minSafe'] : [])].sort());
  assert.equal(f.v, 1);
  assert.equal(f.version, '1.2.3');
  assert.match(f.released, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(f.security, sec === '1.2.3');
  assert.equal(f.notes, 'https://github.com/fjaeckel/seriesoftubes/releases/tag/v1.2.3');
  // Relays read it on their own schedule; a player's page load costs nothing more (no new request, not cached).
  for (const p of ['index.html', 'sw.js']) assert.doesNotMatch(read(p), /relay\.json/, `${p} refers to relay.json`);
});

test('pages: the repository has no hosting configuration for anywhere else', () => {
  for (const f of fs.readdirSync(root)) assert.doesNotMatch(f, /^(netlify\.toml|vercel\.json|wrangler\.toml|firebase\.json|staticwebapp\.config\.json|now\.json|app\.yaml|Procfile|Dockerfile|_redirects|_headers)$/, `${f} configures another host`);
});

test('pages: every local file the site refers to is in the build', () => {
  const html = read('index.html');
  const refs = new Set();
  for (const m of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) refs.add(m[1]);
  for (const m of read('sw.js').matchAll(/'(\/[^']*)'/g)) refs.add(m[1]);
  for (const i of JSON.parse(read('site.webmanifest')).icons || []) refs.add(i.src);
  const local = [...refs].filter((u) => !/^(https?:|data:|mailto:|#|\$\{|javascript:)/.test(u) && !u.includes('${') && !u.includes("'+"));
  assert.ok(local.length >= 5, 'found the local references');
  for (const u of local) {
    const p = u.split(/[?#]/)[0].replace(/^\//, '') || 'index.html';
    assert.ok(fs.existsSync(path.join(OUT, p)), `${u} resolves inside the build`);
  }
  // Same origin for code and looks: the only script from elsewhere is the analytics counter (added at run time),
  // and no stylesheet or font comes from another host (see the ADR).
  for (const m of html.matchAll(/<script[^>]*\bsrc="(https?:[^"]+)"/g)) assert.fail(`page loads a script from ${m[1]}`);
  for (const m of html.matchAll(/<link[^>]*rel="(?:stylesheet|preload)"[^>]*href="(https?:[^"]+)"/g)) assert.fail(`page loads ${m[1]}`);
});

test('pages: the build carries no agent code, and is the page assembled without it', () => {
  // src/agent/ (the facade the MCP server drives) is development-only: one line in src/index.html, expanded by
  // the dev server and the MCP server, never by the build (docs/adr/0004-dev-only-code.md).
  const html = read('index.html');
  assert.doesNotMatch(html, /@include/, 'no include marker survives');
  for (const n of ['TUBES', 'API_CMD', 'API_DOMAINS', 'apiCall', 'apiDispatch']) assert.doesNotMatch(html, new RegExp(`\\b${n}\\b`), `${n} is not shipped`);
  // That this page boots and plays without it: the English run of the shipped-page test below.
});

test('pages: only the release workflow deploys, and only with the GitHub Pages actions', () => {
  const dir = path.join(root, '.github', 'workflows');
  for (const f of fs.readdirSync(dir)) {
    const y = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.doesNotMatch(y, /netlify|vercel|wrangler|cloudflare\/pages-action|firebase deploy|surge\.sh|peaceiris\/actions-gh-pages|aws s3 sync|rsync /i, `${f} deploys somewhere other than GitHub Pages`);
    if (f !== 'release.yml') assert.doesNotMatch(y, /pages:\s*write|deploy-pages/, `${f} must not deploy`);
  }
  const rel = fs.readFileSync(path.join(dir, 'release.yml'), 'utf8');
  assert.match(rel, /actions\/upload-pages-artifact@/);
  assert.match(rel, /actions\/deploy-pages@/);
  assert.match(rel, /path: \.\/_site/);
});

test('pages: the shipped page and dictionaries, with labels shrunk to ids, still say the right things', () => {
  const { load } = require('./harness');
  const file = path.join(OUT, 'index.html'), dir = path.join(OUT, 'i18n');
  assert.doesNotMatch(read('index.html'), /tr\('pnis\.delivery/, 'labels are shrunk in the shipped page');
  for (const [lang, word] of [['en', 'Customers'], ['it', 'Clienti'], ['fr', null]]) {
    const { ev, errors } = load(lang === 'en' ? { file } : { file, lang, dir });
    assert.equal(ev('typeof TUBES'), 'undefined', `${lang}: no agent facade`);
    ev("ACT.start({});S.cash=1e8;ACT.launchBB({city:'fra'});for(let i=0;i<40;i++)dayTick();ACT.leftTab({t:'noc'});renderAll()");
    // Text node by text node: a raw label sits inside one, while two elements' text run together ("facendo." then
    // "proprio ora") only looks like one.
    const text = ev("['hud','leftBody','panelBody','modalCard','toasts'].map(i=>{const e=document.getElementById(i);if(!e)return '';const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),out=[];while(w.nextNode())out.push(w.currentNode.nodeValue);return out.join(' ');}).join(' ')");
    if (word) assert.ok(text.includes(word), `${lang}: ${word}`);
    assert.doesNotMatch(text, /\b[a-z_]+\.[a-z0-9_]{6,}\b/, `${lang}: no raw labels`);
    assert.equal(ev("tr(FLOOD_WHO[0])"), ev("tr('failures.a_botnet_of_40_000_smart')"), `${lang}: labels kept for saves still translate`);
    assert.notEqual(ev("tr(FLOOD_WHO[0])"), 'failures.a_botnet_of_40_000_smart');
    assert.deepEqual(errors, []);
  }
});

test('pages: privacy.html is a plain static page, and the game page only links to it', () => {
  const html = read('privacy.html');
  assert.doesNotMatch(html, /<script/i, 'the privacy page runs no script, no counter');
  for (const m of html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="(https?:[^"]+)"/g)) assert.fail(`privacy.html loads ${m[1]}`);
  assert.doesNotMatch(html, /fonts\.(googleapis|gstatic)\.com/, 'its fonts are ours too');
  for (const w of ['IP addresses', '72 hours', '30 days', '180 days', 'stats.seriesoftub.es', 'Share my country', 'Leave for good']) assert.ok(html.includes(w), `privacy.html says ${w}`);
  // The game page refers to it only as a link: nothing fetches or caches it on load.
  const page = read('index.html');
  assert.match(page, /<a href="\/privacy\.html"/);
  assert.doesNotMatch(page, /fetch\([^)]*privacy|src="\/privacy/);
  assert.doesNotMatch(read('sw.js'), /privacy/);
});
})();

// ─── release-story ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A big release can open with a story: shown in full in "What's new", and on GitHub above every change.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const RN = path.join(__dirname, '..', 'scripts', 'release-notes.js');
const run = (...a) => JSON.parse(execFileSync(process.execPath, [RN, ...a], { encoding: 'utf8' }));

test('the release notes script reads a story and the bullets apart', () => {
  const story = run('2.0.0', '--story'), notes = run('2.0.0');
  assert.ok(story.length >= 5, 'the 2.0 story has its paragraphs');
  assert.match(story[0], /one game, four doors/);
  for (const w of ['Normal', 'Sandbox', 'Puzzles', 'Architect runs', 'Scenarios', 'chaos monkey']) assert.ok(story.some((p) => p.includes(w)), `the story introduces ${w}`);
  assert.ok(story.every((p) => !p.startsWith('- ') && !p.startsWith('#')), 'no bullets or headings in the story');
  assert.ok(notes.length >= 50, 'every change is still a bullet');
  assert.ok(notes.every((n) => !n.startsWith('**')), 'no story paragraph among the bullets');
  assert.deepEqual(run('1.37.0', '--story'), [], 'most releases have none');
});

test('"What\'s new" tells the story in full, with every change one tap away', () => {
  const { ev, errors } = load();
  const story = run('2.0.0', '--story');
  ev(`RELEASE_STORY.splice(0,0,...${lit(story)});RELEASE_NOTES.splice(0,0,...${lit(run('2.0.0'))})`);
  ev('openModal(notesHtml(RELEASE_NOTES,APP_VERSION))');
  const html = ev("document.getElementById('modalCard').innerHTML"), text = ev("document.getElementById('modalCard').textContent");
  assert.equal(ev("document.querySelectorAll('#modalCard .story p').length"), story.length, 'every paragraph, no "and N more"');
  assert.match(html, /<b>Normal<\/b>/, 'bold leads');
  assert.doesNotMatch(text, /\*\*/);
  assert.equal(ev("document.querySelectorAll('#modalCard ul.notes').length"), 0, 'no clipped bullet list under it');
  assert.match(html, /releases\/tag\/v/, 'and the full notes on GitHub');
  assert.deepEqual(errors, []);
});
})();

// ─── service-worker ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The service worker (site/sw.js) run for real against a mocked cache and network: the offline copy of the game page
// is only ever the game page itself, so a mistyped address opened online can't leave a 404 behind for offline play.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function worker() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'site', 'sw.js'), 'utf8');
  const store = new Map(), L = {}, kept = [];
  const key = (k) => (typeof k === 'string' ? k : new URL(k.url).pathname);
  const cache = { put: async (k, r) => { store.set(key(k), r); }, match: async (k) => store.get(key(k)), addAll: async () => {} };
  const net = { online: true };
  const res = (body, status, type = 'basic') => ({ ok: status >= 200 && status < 300, status, type, body, clone() { return res(body, status, type); } });
  const g = {
    self: { addEventListener: (t, f) => { L[t] = f; }, clients: { claim() {} }, skipWaiting() {} },
    location: new URL('https://seriesoftub.es/sw.js'),
    caches: { open: async () => cache, match: async (k) => store.get(key(k)), keys: async () => [] },
    fetch: async (req) => {
      if (!net.online) throw new TypeError('offline');
      const p = new URL(req.url).pathname;
      return p === '/site.webmanifest' ? res('MANIFEST', 200) : p === '/' || p === '/index.html' ? res('GAME', 200) : p === '/llms.txt' ? res('LLMS', 200) : p === '/down' ? res('OUTAGE', 503) : res('404 PAGE', 404);
    },
    URL, Response: { error: () => res('', 0, 'error') },
  };
  new Function(...Object.keys(g), src)(...Object.values(g));
  const go = async (p, mode = 'navigate') => {
    let out;
    L.fetch({ request: { method: 'GET', url: 'https://seriesoftub.es' + p, mode }, respondWith: (x) => { out = x; }, waitUntil: (x) => kept.push(x) });
    const r = await out;
    await Promise.all(kept);
    return r && r.body;
  };
  return { go, net, store };
}

test('only the game page becomes the offline copy: a 404, a text file or an outage page never replace it', async () => {
  const w = worker();
  assert.equal(await w.go('/'), 'GAME');
  for (const p of ['/typo', '/llms.txt', '/down']) await w.go(p);
  w.net.online = false;
  assert.equal(await w.go('/'), 'GAME', 'offline, the game still starts');
});

test('background refreshes are kept alive until stored (waitUntil)', async () => {
  const w = worker();
  await w.go('/site.webmanifest', 'cors');
  assert.ok(w.store.has('/site.webmanifest'), 'stored once the worker is allowed to finish');
});

test('the authority file always comes from the network, never the cache (ADR 0006)', async () => {
  const w = worker();
  assert.equal(await w.go('/federation/authority.json', 'cors'), undefined, 'the worker leaves it to the network');
  assert.ok(!w.store.has('/federation/authority.json'), 'and keeps no copy');
});
})();
