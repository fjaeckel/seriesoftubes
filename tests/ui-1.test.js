// Panels, folds, toasts, settings, help, search and the phone layouts. (part 1 of 3)
// One block per area, each in a function of its own so their names never clash.

// ─── big-numbers ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('money and bandwidth keep a readable unit past a billion dollars and a petabit', () => {
  const { ev, errors } = load();
  const f = x => ev(x);
  assert.equal(f('fmt$(1.5e6)'), '$1.50M');
  assert.equal(f('fmt$(250e6)'), '$250.0M');
  assert.equal(f('fmt$(999.97e6)'), '$1.00B');
  assert.equal(f('fmt$(1.2e9)'), '$1.20B');
  assert.equal(f('fmt$(-12.5e9)'), '-$12.5B');
  assert.equal(f('fmt$(120e9)'), '$120.0B');
  assert.equal(f('fmtG(2500)'), '2.50 Tbps');
  assert.equal(f('fmtG(999000)'), '999.0 Tbps');
  assert.equal(f('fmtG(999990)'), '1.00 Pbps');
  assert.equal(f('fmtG(12e6)'), '12.0 Pbps');
  // The map's fiber labels and the NOC graph axes use the short form.
  assert.equal(f('fmtCap(334000)'), '334T');
  assert.equal(f('fmtCap(1024000)'), '1P');
  assert.equal(f('fmtCap(3152700)'), '3.2P');
  assert.equal(f('fmtCap(400)'), '400G');
  assert.deepEqual(errors, []);
});
})();

// ─── dark-mode ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Dark mode (#80): never the default; a Settings choice per device (Light, Dark, or Auto following the device), applied
// to the panels (.dark on <html>, 98-dark.css and the generated 99-dark-auto.css) and the map's sea, land and clouds.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { load: load0 } = require('./harness');
const { generate, OUT } = require('../scripts/dark-css');

const load = (t, o) => { const h = load0(o); t.after(() => h.dom.window.close()); return h; };
const dark = ev => ev("document.documentElement.classList.contains('dark')");

test('the generated dark stylesheet is up to date with the others (node scripts/dark-css.js)', () => {
  assert.ok(fs.readFileSync(OUT, 'utf8') === generate(), 'src/styles/99-dark-auto.css is out of date: run node scripts/dark-css.js');
});

test('light by default: no dark class, the light map, and Settings offers the choice', t => {
  const { ev, dom, errors } = load(t);
  assert.equal(dark(ev), false);
  assert.equal(ev('UI.theme'), 'light');
  assert.equal(ev('MAPC.k'), 'l');
  ev('ACT.settings({})');
  const row = [...dom.window.document.querySelectorAll('#modal [data-act="themeSet"]')].map(b => JSON.parse(b.dataset.args).v);
  assert.deepEqual(row, ['light', 'dark', 'auto']);
  assert.deepEqual(errors, []);
});

test('#659 every outcome of the redundancy check is a dark card in dark mode', t => {
  const { ev, dom, errors } = load(t);
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();ACT.themeSet({v:'dark'})");
  for (const o of ['{split:true,loss:5}', '{split:false,loss:5}', '{split:false,loss:0}']) {
    ev(`linkTrial=()=>({losses:[],busy:[],day:S.day,...${o}});linkCheckModal({id:'x',a:'fra',b:'ams'})`);
    const bg = dom.window.getComputedStyle(dom.window.document.querySelector('#modal .inc')).backgroundColor;
    assert.ok(bg.match(/\d+/g).slice(0, 3).every(v => v < 96), `${o}: ${bg}`);
  }
  assert.deepEqual(errors, []);
});

test('picking Dark switches the panels and the map at once, and is kept on this device', t => {
  const { ev, errors } = load(t);
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();WL.key='x';ACT.themeSet({v:'dark'})");
  assert.equal(dark(ev), true);
  assert.equal(ev("localStorage.getItem('sot-theme')"), 'dark');
  assert.equal(ev('MAPC.k'), 'd');
  assert.equal(ev('WL.key'), null, 'the land painted again in the dark colours');
  assert.equal(ev("glPal().k"), 'd', 'the card paints with the same palette');
  assert.equal(ev("document.querySelector('meta[name=\"theme-color\"]').getAttribute('content')"), ev('MAP_PAL.dark.bar'));
  ev("ACT.themeSet({v:'neon'})");
  assert.equal(ev('UI.theme'), 'dark', 'only the three choices');
  ev("ACT.themeSet({v:'light'})");
  assert.equal(dark(ev), false);
  assert.equal(ev('MAPC.k'), 'l');
  // A reload keeps the choice.
  const { ev: ev2 } = load(t, { storage: { 'sot-theme': 'dark' } });
  assert.equal(dark(ev2), true);
  assert.deepEqual(errors, []);
});

test('Auto follows the device, now and when it switches', t => {
  const { ev, errors } = load(t);
  ev("window.__dm=[];window.matchMedia=q=>({matches:/dark/.test(q)&&!!window.__darkOS,addEventListener:(k,f)=>__dm.push(f)});window.__darkOS=true;themeBoot();ACT.themeSet({v:'auto'})");
  assert.equal(dark(ev), true);
  ev("window.__darkOS=false;for(const f of __dm)f()");
  assert.equal(dark(ev), false, 'the device went light');
  ev("ACT.themeSet({v:'light'});window.__darkOS=true;for(const f of __dm)f()");
  assert.equal(dark(ev), false, 'Light stays light whatever the device says');
  assert.deepEqual(errors, []);
});

})();

// ─── dialog-names ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('every window is a dialog with a name: its own title', () => {
  const { ev, errors } = load();
  assert.equal(ev("$('modalCard').getAttribute('aria-label')"), 'Series of Tubes', 'the start screen is named by its title');
  ev("ACT.start({});S.nextFail=1e9;S.nextEvent=1e9;ACT.help()");
  const help = ev("$('modalCard').getAttribute('aria-label')");
  assert.ok(help && help === ev("$('modalCard').querySelector('h1,h2,h3,.eyebrow,.mhead').textContent.replace(/\\s+/g,' ').trim()"), `help is named after its heading (${help})`);
  ev("openModal('<p>no title here</p>')");
  assert.equal(ev("$('modalCard').hasAttribute('aria-label')"), false, 'an untitled window drops the old name instead of keeping a wrong one');
  assert.deepEqual(errors, []);
});
})();

// ─── help-search ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// How to play (95-modals/60-help.js): the glossary is an index of closed topics under a search box that filters them
// by heading or text as you type; the network menu keeps How to play and Export save one tap away as tiles.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { load } = require('./harness');

const type = (p, q) => p.ev(`(()=>{const i=$('helpQ');i.value=${lit(q)};i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
const shown = (p) => JSON.parse(p.ev("JSON.stringify([...document.querySelectorAll('#helpGl details')].filter(d=>!d.hidden).map(d=>d.querySelector('summary').textContent))"));
const open = (p) => JSON.parse(p.ev("JSON.stringify([...document.querySelectorAll('#helpGl details')].filter(d=>d.open&&!d.hidden).map(d=>d.querySelector('summary').textContent))"));

test('How to play: every topic is there, closed, with the controls and the search box on top', () => {
  const p = load();
  p.ev('ACT.start({});ACT.help()');
  const all = shown(p);
  assert.ok(all.length >= 47, 'all topics listed');
  assert.equal(new Set(all).size, all.length, 'no two topics share a heading');
  for (const t of ['Eyeballs', 'POP', 'IP transit', 'Tier 1 / Tier 2', 'CDN', 'IX (Internet Exchange)', 'PNI', '95th percentile', 'LAGs']) assert.ok(all.includes(t), t);
  assert.deepEqual(open(p), [], 'topics start closed');
  assert.equal(p.ev("document.querySelectorAll('#helpGl details').length===document.querySelectorAll('#helpGl details>p').length"), true);
  assert.ok(p.ev("[...document.querySelectorAll('#helpGl details>p')].every(e=>e.textContent.length>40)"), 'every topic keeps its text');
  assert.match(p.ev("$('modalCard').textContent"), /Controls:/);
  assert.equal(p.ev("!!document.querySelector('#modalCard>.mhead #helpQ')&&!!document.querySelector('#modalCard>.mhead .x')"), true, 'search and close share the sticky head');
  assert.deepEqual(p.errors, []);
});

test('How to play: typing filters by heading or text, a short list opens itself, clearing restores the index', () => {
  const p = load();
  p.ev('ACT.start({});ACT.help()');
  const n = shown(p).length;
  type(p, 'eyeb');
  assert.ok(shown(p).includes('Eyeballs'));
  assert.ok(shown(p).length < n);
  type(p, '95TH');// case does not matter
  assert.deepEqual(shown(p), ['95th percentile']);
  assert.deepEqual(open(p), ['95th percentile'], 'the only hit opens');
  assert.equal(p.ev("$('helpNone').hidden"), true);
  type(p, 'forgiven');// only in the text of a topic, not in a heading
  assert.ok(shown(p).length >= 1 && shown(p).every(h => !/forgiven/i.test(h)));
  type(p, 'zzzqqq');
  assert.deepEqual(shown(p), []);
  assert.equal(p.ev("$('helpNone').hidden"), false);
  assert.match(p.ev("$('helpNone').textContent"), /zzzqqq/);
  type(p, '');
  assert.equal(shown(p).length, n);
  assert.deepEqual(open(p), [], 'what the search opened closes again');
  assert.equal(p.ev("$('helpNone').hidden"), true);
  // a topic the player opened stays open through a search
  p.ev("document.querySelector('#helpGl details').open=true");
  type(p, 'cdn');type(p, '');
  assert.deepEqual(open(p), ['Eyeballs']);
  assert.deepEqual(p.errors, []);
});

test('How to play in German: the search finds translated headings', () => {
  const p = load({ lang: 'de' });
  p.ev('ACT.start({});ACT.help()');
  type(p, 'privatk');
  assert.ok(shown(p).includes('Privatkunden'));
  assert.doesNotMatch(p.ev("$('helpQ').placeholder+$('modalCard').textContent"), /\bhelp\.[a-z0-9_]+/);
  assert.deepEqual(p.errors, []);
});

test('network menu: How to play and Export save are tiles, nothing was dropped', () => {
  const p = load();
  p.ev('ACT.start({});closeModal();ACT.menu()');
  const acts = JSON.parse(p.ev("JSON.stringify([...document.querySelectorAll('#modalCard [data-act]')].map(b=>b.dataset.act))"));
  for (const a of ['closeModal', 'toTitle', 'puzzleMenu', 'scenarios', 'opsOpen', 'share', 'settings', 'help', 'exportSave', 'importPick', 'xfer', 'resetAsk', 'rename']) assert.ok(acts.includes(a), a);
  const tiles = JSON.parse(p.ev("JSON.stringify([...document.querySelectorAll('#modalCard .mtile')].map(b=>b.dataset.act))"));
  assert.ok(tiles.includes('help') && tiles.includes('exportSave') && tiles.includes('settings') && tiles.includes('mute'));
  assert.equal(acts.filter(a => a === 'exportSave').length, 1);
  assert.deepEqual(p.errors, []);
});
})();

// ─── landscape-layout ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A phone held sideways: the tab bar is a rail down the left edge, the sheets stand on the right from under the HUD to
// the bottom, and their handle hangs off the sheet's map side and works sideways. Portrait phones and desktops keep
// their layout.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const size = (ev, w, h, coarse = true) => ev(`innerWidth=${w};innerHeight=${h};window.matchMedia=q=>({matches:${coarse}&&/coarse/.test(q),addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});dispatchEvent(new Event('resize'))`);

test('which screens get side sheets', () => {
  const { ev, errors } = load();
  const at = (w, h, c) => { size(ev, w, h, c); return JSON.parse(ev('JSON.stringify([isPhone(),sideSheets()])')); };
  assert.deepEqual(at(844, 390, true), [true, true], 'a big phone on its side');
  assert.deepEqual(at(667, 375, true), [true, true], 'a small phone on its side');
  assert.deepEqual(at(740, 360, false), [true, true], 'a narrow short window');
  assert.deepEqual(at(390, 844, true), [true, false], 'a phone upright keeps bottom sheets');
  assert.deepEqual(at(1440, 900, false), [false, false], 'a desktop');
  assert.deepEqual(at(1024, 768, true), [false, false], 'a tablet');
  assert.deepEqual(errors, []);
});

test('the rail class follows the tab bar: on in a phone game, off on desktops and in puzzles', () => {
  const { ev, errors } = load();
  ev('ACT.start({});S.cash=1e8;UI.started=true');
  size(ev, 844, 390);
  ev('renderAll()');
  assert.equal(ev("document.body.classList.contains('tb-on')&&!$('tabbar').hidden"), true);
  size(ev, 1440, 900, false);
  ev('renderAll()');
  assert.equal(ev("document.body.classList.contains('tb-on')||!$('tabbar').hidden"), false);
  size(ev, 844, 390);
  ev("pzBegin(pzDef('baltic'));renderAll()");
  assert.equal(ev("document.body.classList.contains('tb-on')"), false, 'puzzles have no tab bar');
  assert.deepEqual(errors, []);
});

test('a phone on its side wider than 760 px can close its sheet from the tab bar (it is not a tablet)', () => {
  const { ev, errors } = load();
  ev('ACT.start({});S.cash=1e8;UI.started=true');
  size(ev, 844, 390);
  ev("ACT.phoneTab({t:'goals'})");
  assert.equal(ev("$('left').classList.contains('closed')"), false, 'open');
  ev("ACT.phoneTab({t:'goals'})");
  assert.equal(ev("UI.leftOpen||!$('left').classList.contains('closed')"), false, 'closed');
  // A real tablet still keeps its left panel when nothing is selected.
  size(ev, 1000, 700, false);
  ev('UI.leftOpen=false;UI.sel=null;renderLeft()');
  assert.equal(ev("$('left').classList.contains('closed')"), false, 'tablets keep the panel');
  assert.deepEqual(errors, []);
});

test('the side handle: tap puts the sheet away, drag left widens, drag right narrows then closes', () => {
  const { ev, dom, errors } = load();
  ev('ACT.start({});S.cash=1e8;UI.started=true');
  size(ev, 844, 390);
  const w = dom.window;
  const drag = (sel, dx, dy = 0) => {
    const g = w.document.querySelector(sel);
    const o = { bubbles: true, pointerId: 7, clientX: 400, clientY: 200 };
    g.dispatchEvent(new w.PointerEvent('pointerdown', o));
    w.document.dispatchEvent(new w.PointerEvent('pointermove', { ...o, clientX: 400 + dx, clientY: 200 + dy }));
    w.document.dispatchEvent(new w.PointerEvent('pointerup', { ...o, clientX: 400 + dx, clientY: 200 + dy }));
  };
  ev("ACT.phoneTab({t:'nets'})");
  drag('#left>.grab', -80);
  assert.equal(ev("$('left').classList.contains('full')&&UI.leftOpen"), true, 'drag left widens');
  drag('#left>.grab', 80);
  assert.equal(ev("!$('left').classList.contains('full')&&UI.leftOpen"), true, 'drag right narrows first');
  drag('#left>.grab', 80);
  assert.equal(ev('UI.leftOpen'), false, 'then closes');
  ev("ACT.phoneTab({t:'goals'})");
  drag('#left>.grab', 0);
  assert.equal(ev("UI.leftOpen||!$('left').classList.contains('closed')"), false, 'a tap puts it away');
  ev("selectCity('fra')");
  assert.ok(ev('!!UI.sel'));
  drag('#panel>.grab', 2);
  assert.equal(ev('UI.sel'), null, 'the city sheet goes the same way');
  // Upright, the same handle still works up and down: a tap toggles the tall sheet, it does not close.
  size(ev, 390, 844);
  ev("selectCity('fra')");
  drag('#panel>.grab', 0, 0);
  assert.equal(ev("!!UI.sel&&$('panel').classList.contains('full')"), true, 'portrait tap: taller, still open');
  drag('#panel>.grab', 0, 60);
  assert.equal(ev("!!UI.sel&&!$('panel').classList.contains('full')"), true, 'portrait: drag down shrinks first');
  assert.deepEqual(errors, []);
});
})();

// ─── language-picker ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const pick = (ev, id) => JSON.parse(ev(`(()=>{const s=document.getElementById('${id}');return JSON.stringify(s&&{tag:s.tagName,value:s.value,chg:s.dataset.chg,
  opts:[...s.options].map(o=>[o.value,o.textContent,o.lang]),label:(document.querySelector('label[for=${id}]')||{}).textContent});})()`));

test('language is one dropdown on the title screen and in Settings, in every language, with the current one selected', () => {
  for (const lang of ['en', 'ja']) {
    const { ev, errors } = load(lang === 'en' ? {} : { lang });
    const langs = JSON.parse(ev('JSON.stringify(Object.entries(LANGS))'));
    const title = pick(ev, 'langTitle');
    assert.equal(title.tag, 'SELECT', `${lang}: title screen`);
    assert.equal(title.value, lang);
    assert.deepEqual(title.opts, langs.map(([v, l]) => [v, l, v]), `${lang}: every language, named in itself`);
    assert.equal(title.label, ev("tr('common.language')"), `${lang}: labelled`);
    assert.equal(ev("document.querySelectorAll('#modalCard [data-act=langSet]').length"), 0, `${lang}: no language buttons left`);
    ev("ACT.start({});ACT.settings()");
    const set = pick(ev, 'langSel');
    assert.equal(set.value, lang, `${lang}: settings`);
    assert.equal(set.label, ev("tr('common.language')"));
    assert.deepEqual(errors, []);
  }
});

test('changing the dropdown in Settings switches language and keeps the game', () => {
  const { ev, errors } = load();
  ev("ACT.start({});dayTick();ACT.settings();const s=document.getElementById('langSel');s.value='fr';s.dispatchEvent(new Event('change',{bubbles:true}))");
  assert.equal(ev("localStorage.getItem('sot-lang')"), 'fr');
  assert.ok(ev("slotRaw(UI.slot)"), 'saved before reloading');
  ev("ACT.langSet({v:'klingon'})");
  assert.equal(ev("localStorage.getItem('sot-lang')"), 'fr', 'an unknown language is ignored');
  assert.deepEqual(errors, []);
});

test('the dropdown fits a phone', () => {
  const { ev, errors } = load();
  ev('window.innerWidth=360;showTitle()');
  assert.ok(ev("document.getElementById('langTitle').classList.contains('pick')"));
  // and works on the title screen before any game exists
  assert.equal(ev('S'), null);
  ev("const s=document.getElementById('langTitle');s.value='it';s.dispatchEvent(new Event('change',{bubbles:true}))");
  assert.equal(ev("localStorage.getItem('sot-lang')"), 'it');
  assert.deepEqual(errors, []);
});
})();

// ─── report-link ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const ISSUES = 'https://github.com/fjaeckel/seriesoftubes/issues/new/choose';

test('bugs and ideas point to GitHub from the menu and How to play, and the chat no longer asks for bug reports', () => {
  for (const lang of ['en', 'it']) {
    const { ev, errors } = load(lang === 'en' ? {} : { lang });
    ev('ACT.start({})');
    for (const [where, setup] of [['menu', 'ACT.menu()'], ['help', 'showHelp()']]) {
      const cards = JSON.parse(ev(`(()=>{${setup};return JSON.stringify([...document.querySelectorAll('#modal a[href="${ISSUES}"]')].map(a=>[a.target,a.rel,a.textContent.trim()]));})()`));
      assert.equal(cards.length, 1, `${lang}: one GitHub card in ${where}`);
      assert.deepEqual(cards[0].slice(0, 2), ['_blank', 'noopener'], `${lang}: opens in a new tab`);
      if (lang !== 'en') assert.doesNotMatch(cards[0][2], /Found a bug/, `${lang}: translated`);
      const chat = ev(`[...document.querySelectorAll('#modal a.chat')].map(a=>a.textContent).join(' ')`);
      assert.doesNotMatch(chat, /report bugs|segnala bug|reporte bugs|signale des bugs|informa de fallos/, `${lang}: the chat card is for chatting`);
    }
    assert.deepEqual(errors, []);
  }
});

test('the GitHub link fits a phone: a small link next to the chat link in the menu', () => {
  const { ev, errors } = load();
  ev("ACT.start({});window.innerWidth=360;ACT.menu()");
  assert.ok(ev('isPhone()'));
  assert.ok(ev(`!!document.querySelector('#modal .menu-plugs a.mplug[href="${ISSUES}"]')`), 'bug link in the menu');
  assert.ok(ev(`!!document.querySelector('#modal .menu-plugs a.mplug[href="'+SIGNAL+'"]')`), 'chat link beside it');
  assert.deepEqual(errors, []);
});
})();

// ─── settle-resize ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('the late viewport checks after loading keep the world image unless the size really changed', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.nextFail=1e9;S.nextEvent=1e9");
  ev("WL.key='painted'");
  assert.equal(ev("resizeSettled()"), false, 'same size: nothing to do');
  assert.equal(ev("WL.key"), 'painted', 'the world image is kept, so the first tap does not wait for a repaint');
  ev("window.innerWidth=500;window.innerHeight=700");
  assert.equal(ev("resizeSettled()"), true, 'a size that settled late is picked up');
  assert.equal(ev("WL.key"), null, 'and the world image is repainted for it');
  assert.equal(ev("CW+'x'+CH"), '500x700');
  assert.equal(ev("resizeSettled()"), false, 'once');
  assert.deepEqual(errors, []);
});
})();

// ─── toasts-ux ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Toasts on a busy network (#498): one at a time, the rest waiting behind it and counted on it, repeats counted; a toast
// that points somewhere opens it on a tap.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const game = (w = 1440, h = 900) => {
  const g = load();
  g.ev(`window.matchMedia=window.matchMedia||(q=>({matches:/coarse/.test(q),addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}));ACT.start({});window.innerWidth=${w};window.innerHeight=${h};S.cash=1e8;for(const k of Object.keys(S.done))delete S.done[k];UI.leftOpen=false;UI.sel=null;S.log=[];renderAll();$('toasts').textContent=''`);
  return g;
};
// Every toast, the one showing first, and the one showing alone.
const all = (g) => g.ev("[...document.querySelectorAll('#toasts .toast')].map(t=>t.textContent.trim())");
const shown = (g) => g.ev("[...document.querySelectorAll('#toasts .toast:not(.tq)')].map(t=>t.textContent.trim())");
const nav = (g) => g.ev("(document.querySelector('#toasts .toast:not(.tq) .tnext')||{}).textContent||''");

test('#498 one toast at a time on every screen: the rest wait behind it, counted on it, in the order they came', () => {
  for (const [w, h] of [[1440, 900], [390, 844], [844, 390]]) {
    const g = game(w, h);
    g.ev("for(let i=0;i<6;i++)toast('Notice number '+'abcdef'[i],'')");
    assert.equal(shown(g).length, 1, `${w}x${h}`);
    assert.match(shown(g)[0], /Notice number a/, 'the first one first');
    assert.equal(all(g).length, 6, 'the others wait');
    assert.match(nav(g), /1\/6/);
    assert.equal(g.ev("document.querySelector('#toasts .tnext').getAttribute('aria-label')"), 'Next notice (5 waiting)');
    // A tap on the counter shows the next one.
    g.ev("document.querySelector('#toasts .tnext').click()");
    assert.match(shown(g)[0], /Notice number b/);
    assert.match(nav(g), /1\/5/);
    assert.equal(g.ev("getComputedStyle(document.querySelector('#toasts .toast.tq')).display"), 'none', 'the waiting ones are hidden');
    assert.deepEqual(g.errors, []);
  }
});

test('chatter moves on sooner while others wait; a toast that fades shows the next', () => {
  const g = game();
  g.ev("toast('First news','')");
  assert.ok(g.ev("document.querySelector('#toasts .toast')._end-performance.now()") > 4000, 'alone it stays its time');
  g.ev("toast('Second news','')");
  assert.ok(g.ev("document.querySelector('#toasts .toast:not(.tq)')._end-performance.now()") <= 2000, 'and moves on soon once another waits');
  g.ev("toastDrop(document.querySelector('#toasts .toast:not(.tq)'))");
  assert.match(shown(g)[0], /Second news/);
  assert.equal(nav(g), '', 'nothing left waiting: no counter');
});

test('the same notice again counts up on its toast, showing or waiting, instead of queueing a copy', () => {
  const g = game();
  for (const p of [91, 93, 97]) g.ev(`toast('<b>Port running hot</b><br>Frankfurt is at ${p}%.','bad')`);
  assert.equal(all(g).length, 1);
  assert.match(shown(g)[0], /×3/);
  assert.match(shown(g)[0], /97%/, 'with the latest numbers');
  g.ev("toast('Waiting news','');toast('Waiting news','')");
  assert.equal(all(g).length, 2);
  assert.match(all(g)[1], /×2/);
});

test('trouble and toasts with a button go ahead of chatter; too many waiting leaves the oldest chatter to the log', () => {
  const g = game(390, 844);
  g.ev("for(let i=0;i<4;i++)toast('Chatter '+'abcd'[i],'good')");
  g.ev("toast('<b>Fiber cut</b><br>Paris is down.','bad',[{l:'Open',act:'focusCity',args:{city:'fra'}}])");
  assert.match(shown(g)[0], /Fiber cut/, 'trouble shows at once');
  assert.match(all(g)[1], /Chatter a/, 'the chatter it pushed aside is next');
  g.ev("toast('<b>Router crash</b>','bad')");
  assert.match(shown(g)[0], /Fiber cut/, 'trouble does not push trouble aside');
  assert.match(all(g)[1], /Router crash/, 'it waits ahead of the chatter');
  g.ev("for(let i=0;i<12;i++)toast('More chatter '+'abcdefghijkl'[i],'')");
  assert.equal(g.ev("document.querySelectorAll('#toasts .toast.tq').length"), 8, 'eight wait at most');
  assert.ok(all(g).some(t => /Router crash/.test(t)), 'trouble is kept');
  assert.ok(!all(g).some(t => /Chatter a/.test(t)), 'the oldest chatter went');
  assert.ok(g.ev("S.log.some(e=>/Chatter a/.test(e.t))"), 'and is in the NOC log');
});

test('an Undo shows at once and, once gone, what it pushed aside comes back', () => {
  const g = game();
  g.ev("toast('Some news','')");
  g.ev("const el=toastShow('Removed. Undo?','',[{l:'Undo',act:'undo',args:{}}],null,4000);el.classList.add('undo','imp')");
  assert.match(shown(g)[0], /Undo/);
  g.ev("toastDrop(document.querySelector('#toasts .toast.undo'))");
  assert.match(shown(g)[0], /Some news/);
});

test('tapping a toast that points somewhere goes there; Open all puts every toast away', () => {
  const g = game();
  g.ev("toast('<b>Spätzle-Sparkasse</b> would like to lend you money','',[{l:'Open bank',act:'bank',args:{}}]);toast('Other news','')");
  assert.equal(g.ev("document.querySelector('#toasts .toast').dataset.act"), 'toastGo');
  g.ev("document.querySelector('#toasts .toast .tx').click()");
  assert.equal(g.ev("$('bankBox').hidden"), false, 'the bank opened');
  assert.match(shown(g)[0], /Other news/, 'and the next notice took its place');
  g.ev("ACT.bankClose();for(let i=0;i<7;i++)toast('Chatter '+'abcdefg'[i],'')");
  g.ev("ACT.toastsMore()");
  assert.equal(g.ev('UI.left'), 'noc');
  assert.equal(g.ev('UI.logAll'), true);
  assert.ok(g.ev("!!document.querySelector('#leftBody #noteLog')"), 'the log is on screen');
  assert.equal(all(g).length, 0);
  assert.deepEqual(g.errors, []);
});

test('upright on a phone with a sheet up, still one toast, and its counter fits', () => {
  const g = game(390, 844);
  g.ev("ACT.phoneTab({t:'noc'});$('toasts').textContent='';document.body.classList.add('sheet-open')");
  g.ev("for(let i=0;i<3;i++)toast('Notice '+'abc'[i],'')");
  assert.equal(shown(g).length, 1);
  assert.match(nav(g), /1\/3/);
  assert.deepEqual(g.errors, []);
});

test('the NOC log can be cut down to one kind', () => {
  const g = game();
  g.ev("for(let i=0;i<4;i++)toast('<b>Trouble '+'abcd'[i]+'</b>','bad');for(let i=0;i<3;i++)toast('Good '+'abc'[i],'good');toast('Plain news','');ACT.leftTab({t:'noc'})");
  const chips = () => JSON.parse(g.ev("JSON.stringify([...document.querySelectorAll('#leftBody .lgf .bz-chip')].map(b=>[b.textContent.trim(),b.getAttribute('aria-pressed')]))"));
  assert.deepEqual(chips().map(c => c[0]), ['All 8', 'Other 1', 'Good news 3', 'Trouble 4']);
  g.ev("document.querySelector('#leftBody .lgf [data-args*=\"bad\"]').click()");
  assert.equal(g.ev("document.querySelectorAll('#leftBody .row.note').length"), 4);
  assert.equal(g.ev("document.querySelectorAll('#leftBody .row.note.bad').length"), 4);
  assert.equal(chips()[3][1], 'true');
  g.ev("document.querySelector('#leftBody .lgf [data-args*=\"all\"]').click()");
  assert.equal(g.ev('UI.logKind'), null);
  // A short log has no chips.
  const h = game();
  h.ev("toast('One','bad');toast('Two','good');ACT.leftTab({t:'noc'})");
  assert.equal(h.ev("document.querySelectorAll('#leftBody .lgf').length"), 0);
  assert.deepEqual(g.errors, []);
});
})();

// ─── ux-consistency ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');

// One vocabulary for "open more" across the game, and buttons a screen reader can name: checked over every main
// screen of the late-game network, on a phone and on a computer.
const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
function big(t, width) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.dom.window.__save = SAVE;
  h.ev(`window.innerWidth=${width};S=migrate(JSON.parse(window.__save));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();compute();renderAll()`);
  return h;
}
const off = "closeModal();$('dash').hidden=true;$('bankBox').hidden=true;UI.sel=null;renderPanel();";
// Each screen, and what to open on it so its folds show both ways (one row unfolded).
const SCREENS = (phone) => [
  ...['goals', 'deals', 'noc', 'nets'].map((t) => [`left ${t}`, `${off}ACT.${phone ? 'phoneTab' : 'leftTab'}({t:'${t}'})`]),
  ['nets row open', `${off}ACT.${phone ? 'phoneTab' : 'leftTab'}({t:'nets'});document.querySelector('#leftBody [data-act=nlOpen]').click()`],
  ...['cust', 'up', 'peer', 'infra'].map((t) => [`city ${t}`, `${off}selectCity('fra');ACT.tab({t:'${t}'})`]),
  ['city peer unfolded', `${off}selectCity('fra');ACT.tab({t:'peer'});for(const b of [...document.querySelectorAll('#panel [data-act=panelFold]')].slice(0,6))b.click()`],
  ['link', `${off}ACT.selLink({id:S.links[0].id})`],
  ...['overview', 'cust', 'conn', 'traffic', 'links', 'routers', 'pops', 'lease'].map((k) => [`dash ${k}`, `${off}ACT.dash();ACT.dashTab({k:'${k}'});const r=document.querySelector('#dashCard [data-act=dashRow]');if(r)r.click()`]),
  ['bank', `${off}ACT.bank()`],
  ...['overview', 'routes', 'products'].map((t) => [`bazaar ${t}`, `${off}ACT.marketOpen({t:'${t}'});const r=document.querySelector('#modalCard [data-act=bazRow]');if(r)r.click()`]),
  ['settings', `${off}ACT.settings()`],
  ['help', `${off}ACT.help()`],
  ['keys', `${off}ACT.keys()`],
];
// Buttons that unfold something in place (not "+N more", which adds rows).
const FOLD = ['panelFold', 'pniGrp', 'dashRow', 'leftFold', 'nlOpen', 'bazRow', 'bazHelp', 'bazAsk', 'bankFold', 'dealsFold', 'fuFold', 'fpFold', 'fuNote', 'tailTog'];
// Everything a player can see right now: the open windows, the sheet, the left panel, the HUD.
const SCAN = `(()=>{const vis=e=>!e.closest('[hidden]');const out=[];
  for(const e of document.querySelectorAll('button,[data-act]')){if(!vis(e))continue;
    out.push({act:e.dataset.act||'',tag:e.tagName,t:e.textContent.replace(/\\s+/g,' ').trim(),exp:e.getAttribute('aria-expanded'),
      name:e.getAttribute('aria-label')||e.getAttribute('title')||'',role:e.getAttribute('role')||'',cls:typeof e.className==='string'?e.className:'',
      popup:e.hasAttribute('aria-haspopup'),inner:!!e.querySelector('button,[aria-expanded]')});}
  return JSON.stringify(out);})()`;

for (const [dev, width] of [['phone', 390]]) {
  test(`${dev}: every fold says whether it is open, the same way, with the glyph on the left`, (t) => {
    const { ev, errors } = big(t, width);
    const bad = [];
    for (const [name, js] of SCREENS(width < 760)) {
      ev(js);
      for (const b of JSON.parse(ev(SCAN))) {
        if (b.tag !== 'BUTTON') continue;
        if (FOLD.includes(b.act) && b.exp === null) bad.push(`${name}: ${b.act} "${b.t}" has no aria-expanded`);
        if (/▴/.test(b.t)) bad.push(`${name}: ${b.act} "${b.t}" uses ▴ (folds are ▸ and ▾)`);
        // A word button that folds starts with its glyph; a whole-row card (its chevron at the end) keeps it on the right.
        if (b.exp !== null && /[▸▾]/.test(b.t) && /\bb\b/.test(b.cls)) {
          if (!/^[▸▾]/.test(b.t)) bad.push(`${name}: ${b.act} "${b.t}": the glyph goes on the left`);
          if (b.t.startsWith('▾') !== (b.exp === 'true')) bad.push(`${name}: ${b.act} "${b.t}" glyph and aria-expanded=${b.exp} disagree`);
        }
        if (!b.exp && !b.popup && !b.inner && /^[▸▾]|[▸▾]$/.test(b.t)) bad.push(`${name}: ${b.act} "${b.t}" looks like a fold but has no aria-expanded`);
      }
    }
    assert.deepEqual(bad, []);
    assert.deepEqual(errors, []);
  });

  test(`${dev}: every "?" and every icon-only button has a name`, (t) => {
    const { ev, errors } = big(t, width);
    const bad = [];
    for (const [name, js] of SCREENS(width < 760)) {
      ev(js);
      for (const b of JSON.parse(ev(SCAN))) {
        if (b.tag !== 'BUTTON') continue;
        if (b.t === '?' && !(b.name && b.exp !== null)) bad.push(`${name}: ${b.act} "?" needs aria-label, title and aria-expanded`);
        if (!/[\p{L}\p{N}]/u.test(b.t) && !b.name) bad.push(`${name}: ${b.act} "${b.t}" (${b.cls}) has no name`);
      }
    }
    assert.deepEqual(bad, []);
    assert.deepEqual(errors, []);
  });
}

test('tabs are tabs: one selected, and it is the one shown', (t) => {
  const { ev, errors } = big(t, 1440);
  const check = (sel, n) => {
    assert.equal(ev(`document.querySelector('${sel}').getAttribute('role')`), 'tablist', sel);
    const tabs = JSON.parse(ev(`JSON.stringify([...document.querySelectorAll('${sel} [role=tab]')].map(b=>[b.getAttribute('aria-selected'),b.classList.contains('on')]))`));
    assert.ok(tabs.length >= n, `${sel}: ${tabs.length} tabs`);
    assert.equal(tabs.filter(([s]) => s === 'true').length, 1, sel);
    for (const [s, on] of tabs) assert.equal(s === 'true', on, sel);
  };
  ev("ACT.leftTab({t:'noc'})"); check('#leftTabs', 4);
  ev(`${off}selectCity('fra');ACT.tab({t:'peer'})`); check('#panel .tabs', 3);
  ev(`${off}ACT.dash();ACT.dashTab({k:'traffic'})`); check('#dashCard .dhead .dtabs', 8);
  ev(`${off}ACT.marketOpen({t:'routes'})`); check('#modalCard .dtabs', 3);
  assert.deepEqual(errors, []);
});

test('filter and sort chips say which one is picked; the phone tab bar says which sheet is up', (t) => {
  const { ev, errors } = big(t, 390);
  ev(`${off}ACT.dash();ACT.dashTab({k:'conn'})`);
  for (const act of ['connF', 'connSort']) {
    const p = JSON.parse(ev(`JSON.stringify([...document.querySelectorAll('#dashCard [data-act=${act}]')].map(b=>b.getAttribute('aria-pressed')))`));
    assert.ok(p.length > 1, act);
    assert.equal(p.filter((x) => x === 'true').length, 1, act);
    assert.equal(p.filter((x) => x === 'false').length, p.length - 1, act);
  }
  ev(`${off}ACT.phoneTab({t:'deals'})`);
  assert.equal(ev("document.querySelector('#tabbar [aria-pressed=true]').dataset.args"), '{"t":"deals"}');
  assert.deepEqual(errors, []);
});

test('the same toast again is not read out again, and Z undoes a removal from the keyboard', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyTransit({city:'fra',net:'ntt',tier:1});compute();$('toasts').textContent=''");
  ev("toastShow('Same thing','')");
  assert.equal(ev("document.querySelector('#toasts .toast').getAttribute('aria-live')"), null);
  ev("toastShow('Same thing','')");
  assert.equal(ev("document.querySelector('#toasts .toast').getAttribute('aria-live')"), 'off');
  // A transit port cancelled by mistake comes back with Z, while its Undo toast shows.
  const id = ev('S.transit[0].id');
  ev(`ACT.cancelTransit({id:'${id}'})`);
  assert.equal(ev('S.transit.length'), 1);
  assert.ok(ev('!!UI.undo'), 'an Undo is on offer');
  ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'z',bubbles:true}))");
  assert.equal(ev('S.transit.length'), 2);
  ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'z',bubbles:true}))");
  assert.equal(ev('S.transit.length'), 2, 'nothing to undo: Z does nothing');
  assert.deepEqual(errors, []);
});

test('the dashboard and the bank take keyboard focus when opened from a button, and give it back', (t) => {
  const { ev, errors } = big(t, 1440);
  for (const [open, card, close] of [['ACT.dash()', 'dashCard', 'ACT.dashClose()'], ['ACT.bank()', 'bankCard', 'ACT.bankClose()']]) {
    // A keyboard (Enter on the focused button) opens it and gets its place back.
    ev("document.querySelector('[data-act=menu]').focus();document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))");
    ev(open);
    assert.equal(ev('document.activeElement.id'), card);
    ev(close);
    assert.equal(ev('document.activeElement.dataset.act'), 'menu');
    // A click (Chrome focuses the clicked button) does not: Space would press it again instead of pausing (#381).
    ev("document.querySelector('[data-act=menu]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));document.querySelector('[data-act=menu]').focus()");
    ev(open);
    ev(close);
    assert.notEqual(ev('document.activeElement.dataset.act'), 'menu');
  }
  assert.deepEqual(errors, []);
});

})();
