// The NOC dashboard, its windows and tabs. (part 3 of 3)
// One block per area, each in a function of its own so their names never clash.

// ─── dashboard-redraw ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The NOC dashboard redraws after every day while it is open, so a tab must not pay for another tab's work: the
// traffic table is built for the Traffic tab only, and the connection list sorts on keys worked out once per row with
// one collator instead of localeCompare in its comparator. Both must show exactly what they showed before.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
const big = () => {
  const r = load({ seed: 777 });
  r.ev(`S=migrate(JSON.parse(${lit(SAVE)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();compute();renderAll();window.innerWidth=1280;`);
  return r;
};

test('the connection list keeps its order for every sort, both ways', () => {
  const { ev, errors } = big();
  for (const k of ['k', 'city', 'name', 'use', 'mo']) for (const dir of [1, -1]) {
    // The rows the tab shows, in order, against conns() sorted the way the list always sorted it.
    const got = JSON.parse(ev(`(()=>{UI.connSort='${k}';UI.connDir=${dir};UI.cf={};const d=document.createElement('div');d.innerHTML=connSection();
      return JSON.stringify([...d.querySelectorAll('tbody tr')].map(tr=>tr.querySelector('b').textContent));})()`));
    const want = JSON.parse(ev(`(()=>{const sk='${k}',dir=${dir},val=r=>sk==='city'?CITY[r.city].name:sk==='name'?r.name.toLowerCase():sk==='use'?(r.cap?r.use/r.cap:0):sk==='mo'?r.mo:CONN_ORD.indexOf(r.k);
      const rows=conns();rows.sort((a,b)=>{const A=val(a),B=val(b);return (A<B?-1:A>B?1:0)*dir||CONN_ORD.indexOf(a.k)-CONN_ORD.indexOf(b.k)||CITY[a.city].name.localeCompare(CITY[b.city].name)||a.name.localeCompare(b.name);});
      return JSON.stringify(rows.slice(0,listN('conn')).map(r=>r.name));})()`));
    assert.ok(got.length > 10, `${k} ${dir}: ${got.length} rows`);
    assert.deepEqual(got, want, `sort ${k} ${dir}`);
  }
  assert.deepEqual(errors, []);
});
})();

// ─── diagnostic-info ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Settings › Diagnostic info (src/game/96-map/97-diagnostics.js): one readout for bug reports, which replaced the
// separate viewport readout and frame meter. It shows the screen, what draws the map (and why it is 2D), and how fast;
// the setting, ?vp/?fps and five taps on the date open it, and it is remembered on the device.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');

function open(opts = {}) {
  const h = load({ seed: 777, ...opts });
  h.ev(`S=migrate(JSON.parse(${lit(SAVE)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();compute();console.warn=()=>{};`);
  // The readout refreshes on an interval: closing the window stops it, so the test process can end.
  h.done = () => h.dom.window.close();
  return h;
}
const text = (ev) => ev('(()=>{const e=document.getElementById("diag");return e?e.textContent:null;})()');

test('the setting shows one readout with the screen, the map and its speed, and remembers it', () => {
  const h = open();
  const { ev, errors } = h;
  try {
    assert.equal(text(ev), null, 'off by default');
    ev('ACT.settings()');
    assert.match(ev('$("modal").innerHTML'), new RegExp(ev('tr("settings.diagnostic_info")')));
    ev('ACT.vpSet({v:"on"})');
    const t = text(ev);
    for (const part of ['Series of Tubes', 'inner ', 'screen ', 'safe top', 'tabbar', 'map: ', 'fps', 'draw ']) assert.ok(t.includes(part), `shows "${part}"`);
    assert.equal(ev('document.querySelectorAll("#diag").length'), 1, 'one readout');
    assert.equal(ev('localStorage.getItem("sot-vp")'), '1');
    ev('ACT.vpSet({v:"off"})');
    assert.equal(text(ev), null);
    assert.equal(ev('localStorage.getItem("sot-vp")'), null);
    assert.deepEqual(errors, []);
  } finally { h.done(); }
});

test('it says what draws the map, and why it is the 2D canvas', () => {
  const h = open();
  const { ev, errors } = h;
  try {
    ev('diagOn(true)');
    const map = () => ev('diagMap()');
    ev('mapGl(false,false)');
    assert.equal(map(), 'map: 2D (Always 2D)');
    ev('mapGl(true,false);glKill(new Error("the graphics card is out of memory (the pictures)"))');
    assert.equal(map(), 'map: 2D (the graphics card is out of memory (the pictures))');
    ev('GLX.dead=false;GLX.lost=true');
    assert.equal(map(), 'map: 2D (graphics context lost, waiting for it back)');
    ev('GLX.lost=false;GLX.gl={};GLX.shown=true;GLX.gpu="ANGLE (NVIDIA GeForce GTX 980)"');
    assert.equal(map(), 'map: WebGL2 · ANGLE (NVIDIA GeForce GTX 980)');
    ev('const s=S;S=null;window.__S=s');
    assert.equal(map(), 'map: none (title screen)');
    ev('S=__S;GLX.gl=null;GLX.shown=false');
    assert.deepEqual(errors, []);
  } finally { h.done(); }
});

test('?fps and ?vp open it, ?nofps closes it, and it stays open on this device', () => {
  for (const [url, storage, want] of [['?fps', {}, true], ['?vp', {}, true], ['?nofps', { 'sot-vp': '1' }, false], ['', { 'sot-vp': '1' }, true], ['', {}, false]]) {
    const h = load({ seed: 777, url: 'https://tests.invalid/' + url, storage });
    try {
      assert.equal(h.ev('!!document.getElementById("diag")'), want, `${url || 'no flag'} ${lit(storage)}`);
      assert.equal(h.ev('localStorage.getItem("sot-vp")'), want ? '1' : null, 'remembered as one setting');
    } finally { h.dom.window.close(); }
  }
});

test('five quick taps on the date toggle it (an installed app has no address bar)', () => {
  const h = open();
  const { ev, errors } = h;
  try {
    const tap = () => ev('document.getElementById("hDate").click()');
    for (let i = 0; i < 5; i++) tap();
    assert.equal(ev('DIAG.on'), true);
    for (let i = 0; i < 5; i++) tap();
    assert.equal(ev('DIAG.on'), false);
    assert.deepEqual(errors, []);
  } finally { h.done(); }
});

test('on a 360 px phone the readout wraps inside the screen instead of running off it', () => {
  const h = open();
  const { ev } = h;
  try {
    ev('diagOn(true)');
    const st = ev('document.getElementById("diag").style.cssText');
    // jsdom 31 serializes calc() with its terms sorted (calc(-32px + 100vw)); a browser keeps them as written.
    assert.match(st, /max-width: calc\((100vw - 32px|-32px \+ 100vw)\)/);
    assert.match(st, /white-space: pre-wrap/);
    assert.match(st, /pointer-events: none/, 'it never takes a tap meant for the map');
  } finally { h.done(); }
});
})();

// ─── networks-list ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('the Networks list shows 25 networks at a time, with a button for the rest', () => {
  const { ev, errors } = load();
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();UI.left='nets';UI.leftOpen=true;UI.tailOpen=false;ACT.netFilter({f:'all'})");
  const total = ev("NETS.filter(n=>!n.tail).length");
  assert.ok(total > 75, 'enough networks to page');
  const rows = () => ev("[...document.querySelectorAll('#left .row .nm .meta')].filter(e=>/^AS\\d/.test(e.textContent)).length");
  assert.equal(rows(), 25);
  assert.ok(ev("!!document.querySelector('#left [data-act=listMore]')"));
  ev("document.querySelector('#left [data-act=listMore]').click()");
  assert.equal(rows(), Math.min(total, 75));
  ev("ACT.netFilter({f:'all'})");
  assert.equal(rows(), 25, 'a new filter starts at the first page again');
  assert.deepEqual(errors, []);
});
})();

// ─── networks-tab ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const START = "ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e8;ACT.launchBB({city:S.home});UI.left='nets';UI.leftOpen=true;ACT.netFilter({f:'all'})";
const names = "[...document.querySelectorAll('#leftBody .netr .nm')].map(e=>e.firstChild.textContent.trim())";

test('the Networks tab finds a network by name or AS number, long tail included', () => {
  const { ev, dom, errors } = load();
  ev(START);
  const doc = dom.window.document;
  assert.ok(doc.getElementById('nlQ'), 'a search box');
  const n = JSON.parse(ev("JSON.stringify((n=>({name:n.name,asn:n.asn}))(NETS.filter(n=>!n.tail&&!n.fed)[60]))"));
  ev(`ACT.nlFind({q:${JSON.stringify(n.name.toLowerCase())}})`);
  assert.ok(JSON.parse(ev(`JSON.stringify(${names})`)).includes(n.name));
  ev(`ACT.nlFind({q:'AS${n.asn}'})`);
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(${names})`)).filter(x => x === n.name), [n.name]);
  const tail = ev("NETS.find(n=>n.tail).name");
  ev(`UI.tailOpen=false;ACT.nlFind({q:${JSON.stringify(tail)}})`);
  assert.ok(JSON.parse(ev(`JSON.stringify(${names})`)).includes(tail), 'a search looks through the long tail');
  ev("ACT.nlFind({q:'zzzzqqqq'})");
  assert.equal(doc.querySelectorAll('#leftBody .netr').length, 0);
  assert.match(doc.querySelector('#leftBody .empty').textContent, new RegExp(ev("tr('pni_list.nothing_matches')")));
  ev("document.querySelector('#leftBody [data-act=nlClear]').click()");
  assert.equal(doc.querySelectorAll('#leftBody .netr').length, 25);
  assert.equal(doc.getElementById('nlQ').value, '');
  assert.deepEqual(errors, []);
});

test('typing in the Networks search keeps the focus and the caret', () => {
  const { ev, dom, errors } = load();
  ev(START);
  const doc = dom.window.document, box = doc.getElementById('nlQ');
  box.focus(); box.value = 'co'; box.setSelectionRange(2, 2);
  box.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.equal(ev('UI.nlQ'), 'co');
  assert.equal(doc.activeElement.id, 'nlQ');
  assert.equal(doc.activeElement.value, 'co');
  ev('UI._lh=null;renderLeft()');
  assert.equal(doc.activeElement.id, 'nlQ', 'the daily re-render leaves the box alone');
  assert.deepEqual(errors, []);
});

test('type chips filter the Networks tab', () => {
  const { ev, dom, errors } = load();
  ev(START + ";ACT.nlType({t:'cdn'})");
  const doc = dom.window.document;
  const tags = [...doc.querySelectorAll('#leftBody .netr .neth .tag')].map(e => e.className);
  assert.ok(tags.length > 0);
  assert.ok(doc.querySelectorAll('#leftBody .netr .neth .tag.cdn').length === doc.querySelectorAll('#leftBody .netr').length);
  assert.equal(doc.querySelector('#leftBody [data-act=nlType][aria-pressed=true]').textContent, ev('TYPE_L.cdn'));
  ev("ACT.nlType({t:'cdn'})");
  assert.equal(ev('UI.nlT'), '');
  assert.ok(doc.querySelector('#leftBody .netr .tag.t1'), 'tapping the chip again shows every type');
  assert.deepEqual(errors, []);
});

test('Networks rows are compact and unfold one at a time; a focused network shows everything', () => {
  const { ev, dom, errors } = load();
  ev(START + ";ACT.buyTransit({city:S.home,net:NETS.find(n=>sellsAt(n,S.home)).id,tier:1});compute();ACT.netFilter({f:'all'})");
  const doc = dom.window.document;
  assert.equal(doc.querySelectorAll('#leftBody .netd').length, 0, 'nothing unfolded at first');
  assert.equal(doc.querySelectorAll('#leftBody .netr [data-act=goConn]').length, 0);
  const id = ev('S.transit[0].net'), blurb = ev(`NET['${id}'].blurb`);
  assert.ok(!doc.getElementById('leftBody').textContent.includes(blurb));
  const head = [...doc.querySelectorAll('#leftBody button.neth')].find(b => JSON.parse(b.dataset.args).id === id);
  assert.ok(head.querySelector('.pchip'), 'the connection chip stays on the compact row');
  head.click();
  assert.equal(doc.querySelectorAll('#leftBody .netd').length, 1);
  assert.ok(doc.querySelector('#leftBody .netd').textContent.includes(blurb));
  assert.ok(doc.querySelector('#leftBody .netd [data-act=goConn]'), 'the jump to your transit port');
  const other = ev(`NETS.find(n=>!n.tail&&!n.fed&&n.id!=='${id}').id`);
  ev(`ACT.nlOpen({id:'${other}'})`);
  assert.equal(doc.querySelectorAll('#leftBody .netd').length, 1, 'one at a time');
  assert.equal(doc.querySelector('#leftBody .netr.open button.neth').getAttribute('aria-expanded'), 'true');
  ev(`ACT.nlOpen({id:'${other}'})`);
  assert.equal(doc.querySelectorAll('#leftBody .netd').length, 0, 'a second tap folds it');
  ev(`ACT.netFocus({id:'${id}'})`);
  assert.equal(doc.querySelectorAll('#leftBody .netr').length, 1);
  assert.ok(doc.querySelector('#leftBody .netd').textContent.includes(blurb));
  assert.ok(doc.querySelector('#leftBody .netd [data-act=goConn]'));
  assert.ok(doc.querySelector('#leftBody .netd [data-act=meetGo]'), 'where to meet them');
  dom.window.innerWidth = 360; ev('UI._lh=null;renderAll()');
  assert.ok(doc.getElementById('nlQ'), 'the search box is there on a phone');
  assert.deepEqual(errors, []);
});
})();

// ─── noc-window ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load, browser } = require('./harness');
const { until } = require('./net');
const { lit } = require('../scripts/lib/js-literal');

// A game window and its NOC window in one fake browser: shared localStorage, broadcast channels and locks.
// Waits for the page's async work (storage, channels) to land: up to 20 s, as a busy runner may need.
const settle = async (ev, cond, what) => assert.ok(await until(() => ev(cond)), what || cond);
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const START = "UI.pitched=true;ACT.pickStart({city:'fra'});ACT.start({});closeModal();S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;S.lvl=3;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');" +
  "ACT.launchBB({city:'fra'});S.pops.fra.bb.d=300;S.pops.fra.rgen=1;ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyIx({city:'fra',tier:0,signed:true});S.pni.push({id:'p1',city:'fra',net:'drz',tier:0,ready:0});compute();save(true)";
const closeAll = (t, ...hs) => t.after(() => { for (const h of hs) h.dom.window.close(); });
async function pair(t) {
  const b = browser();
  const G = load({ browser: b });
  G.ev(START);
  const id = G.ev('UI.slot');
  const W = load({ browser: b, url: 'https://tests.invalid/?noc=' + id });
  closeAll(t, G, W);
  await settle(W.ev, 'UI.started===true', 'the window got its first copy');
  return { b, G, W, id };
}
const pump = (G) => G.ev('NOC.sent=-1e9;nocPump(performance.now())');
const click = (h, sel) => h.ev(`document.querySelector(${lit(sel)}).click()`);

test('with no NOC window nothing is sent and nothing is scheduled', (t) => {
  const b = browser();
  const G = load({ browser: b });
  closeAll(t, G);
  G.ev(START);
  G.ev("window.__posts=0;{const P=BroadcastChannel.prototype.postMessage;BroadcastChannel.prototype.postMessage=function(m){__posts++;return P.call(this,m);};}");
  G.ev('after();after();nocPump(performance.now()+1e6);nocSend(performance.now());frame(performance.now());dayTick()');
  assert.equal(G.ev('__posts'), 0);
  assert.equal(G.ev('NOC.peer'), false);
  assert.deepEqual(G.errors, []);
});

test('the window never claims the network and never writes to localStorage', async (t) => {
  const b = browser();
  const G = load({ browser: b });
  G.ev(START);
  const id = G.ev('UI.slot'), before = JSON.stringify([...b.ls.entries()].filter(([k]) => !k.startsWith('sot-open:')));
  const W = load({ browser: b, url: 'https://tests.invalid/?noc=' + id });
  closeAll(t, G, W);
  await settle(W.ev, 'UI.started===true');
  assert.equal(W.ev('NOC.win'), true);
  assert.ok(!W.ev('UI.slot'), 'the window holds no network');
  assert.equal(G.ev('UI.slot'), id, 'the game keeps its network');
  W.ev('S.cash=1;save(true)');
  await wait();
  assert.equal(JSON.stringify([...b.ls.entries()].filter(([k]) => !k.startsWith('sot-open:'))), before);
  assert.equal(G.ev('SLOT.no.has(UI.slot)'), false, 'and the game was not told it lost it');
  assert.deepEqual(W.errors, []); assert.deepEqual(G.errors, []);
});

test('a malformed ?noc= is just the game', (t) => {
  const b = browser();
  const G = load({ browser: b, url: 'https://tests.invalid/?noc=../evil' });
  closeAll(t, G);
  assert.equal(G.ev('NOC.win'), false);
});

test('every dashboard tab draws the same from the copy as in the game, also during a flood', async (t) => {
  const { G, W } = await pair(t);
  const html = (h) => h.ev("(()=>{const o={};for(const k of DTABS){UI.dtab=k;UI._dh=null;renderDash();o[k]=document.getElementById('dashCard').innerHTML;}return JSON.stringify(o)})()");
  // The row marked as picked in the game window's side panel is the game window's own: the NOC window has no side panel.
  G.ev("$('dash').hidden=false;UI.sel=null");
  G.ev('NOC.dirty=true'); pump(G); await wait();
  // uid-free views: the same state must render the same.
  assert.deepEqual(JSON.parse(html(W)), JSON.parse(html(G)));
  G.ev("S.day=60;S.ev.ddos={id:'a',city:'fra',tgt:'bb:fra',vec:'http',gbps:20,start:S.day,until:S.day+3};compute();NOC.dirty=true"); pump(G); await wait();
  assert.equal(W.ev('S.day'), 60);
  assert.equal(W.ev("R.ddos.length&&R.ddos[0].attack&&R.ddos[0].attack.id"), 'a', 'the attack points at its copy again');
  assert.deepEqual(JSON.parse(html(W)), JSON.parse(html(G)));
  assert.deepEqual(W.errors, []); assert.deepEqual(G.errors, []);
});

test('every button the dashboard draws is in exactly one list', async (t) => {
  const { G, W } = await pair(t);
  const local = JSON.parse(G.ev('JSON.stringify(NOC_LOCAL)')), go = JSON.parse(G.ev('JSON.stringify(NOC_GO)'));
  assert.deepEqual(local.filter((x) => go.includes(x)), []);
  for (const k of [...local, ...go]) assert.equal(G.ev(`typeof ACT[${lit(k)}]`), 'function', k);
  const seen = JSON.parse(G.ev("(()=>{$('dash').hidden=false;S.biz.push({id:'b1',type:Object.keys(BIZ_T)[0],city:'fra',reqs:[],mood:50,name:'x',g:1,mo:1,day:0});const o=new Set();for(const k of DTABS){UI.dtab=k;UI._dh=null;renderDash();const add=()=>{for(const e of document.querySelectorAll('#dashCard [data-act],#dashCard [data-chg]'))o.add(e.dataset.act||e.dataset.chg);};add();for(const b of [...document.querySelectorAll('#dashCard [data-act=dashRow]')]){UI.dashOpen=JSON.parse(b.dataset.args).k;UI._dh=null;renderDash();add();}UI.dashOpen=null;}S.biz.pop();return JSON.stringify([...o])})()"));
  assert.ok(seen.includes('lagP') && seen.includes('buyIx'), 'the upgrade buttons are there');
  assert.deepEqual(seen.filter((x) => !local.includes(x) && !go.includes(x)), [], 'a new dashboard button must be sorted into a list');
  assert.deepEqual(W.errors, []);
});

test('an upgrade clicked in the window costs what the click costs and lands in the game', async (t) => {
  const twin = load(); closeAll(t, twin); twin.ev(START);
  const { G, W } = await pair(t);
  const c0 = G.ev('S.cash'), t0 = twin.ev('S.cash');
  W.ev("UI.dtab='conn';UI._dh=null;renderDash()");
  // A row's buttons are folded behind Change: unfold the one with the IX upgrade.
  W.ev(`for(const b of [...document.querySelectorAll('#dashCard [data-act="dashRow"]')]){if(document.querySelector('#dashCard [data-act="buyIx"]'))break;UI.dashOpen=JSON.parse(b.dataset.args).k;UI._dh=null;renderDash();}`);
  click(W, '#dashCard [data-act="buyIx"]');
  await settle(W.ev, 'S.ixp.fra===1', 'the copy shows the bigger port');
  assert.equal(G.ev('S.ixp.fra'), 1);
  twin.ev("ACT.buyIx({city:'fra',tier:1})");
  assert.equal(c0 - G.ev('S.cash'), t0 - twin.ev('S.cash'));
  assert.equal(W.ev('S.cash'), G.ev('S.cash'), 'the window was told at once');
  assert.deepEqual(W.errors, []); assert.deepEqual(G.errors, []);
});

test('view clicks stay in the window; the game ignores anything off its list', async (t) => {
  const { G, W, id } = await pair(t);
  const c0 = G.ev('S.cash');
  W.ev("nocView('details')");
  click(W, '#dashCard [data-act="dashTab"][data-args*="routers"]');
  assert.equal(W.ev('UI.dtab'), 'routers'); assert.notEqual(G.ev('UI.dtab'), 'routers');
  W.ev(`NOC.ctl.postMessage({t:'act',id:${lit(id)},act:'newgame',args:{}});NOC.ctl.postMessage({t:'act',id:${lit(id)},act:'takeLoan',args:{id:'x'}});ACT.newgame({});ACT.buildPop({city:'ams'})`);
  await wait();
  assert.equal(G.ev('S.cash'), c0);
  assert.equal(G.ev('!!S.pops.ams'), false, 'buildPop is not on the list');
  W.ev(`NOC.ctl.postMessage({t:'act',id:'someoneelse',act:'lagIx',args:{city:'fra',d:1}})`);
  await wait();
  assert.equal(G.ev('(S.ixn||{}).fra||1'), 1, "another network's click");
  assert.deepEqual(G.errors, []);
});

test('remove keeps its Really? step in the window, and a dialog in the game blocks clicks with a note', async (t) => {
  const { G, W } = await pair(t);
  W.ev("UI.dtab='conn';UI._dh=null;renderDash()");
  W.ev("ACT.connCancel({k:'p',id:'p1'})");
  await wait();
  assert.equal(G.ev("S.pni.some(p=>p.id==='p1')"), true, 'one click only asks');
  assert.equal(W.ev('UI.confirm'), 'cc:p:p1');
  W.ev("ACT.connCancel({k:'p',id:'p1'})");
  await settle(G.ev, "!S.pni.some(p=>p.id==='p1')", 'the second click removes it');
  G.ev("openModal('<p>hi</p>')");
  W.ev("ACT.lagIx({city:'fra',d:1})");
  await settle(W.ev, "document.getElementById('toasts').textContent.includes('dialog open')", 'told why');
  assert.equal(G.ev('(S.ixn||{}).fra||1'), 1);
  assert.deepEqual(W.errors, []); assert.deepEqual(G.errors, []);
});

test('the bar says when the game is paused, hidden or gone, and clears when the game answers', async (t) => {
  const { G, W } = await pair(t);
  const bar = () => W.ev("document.getElementById('nocBar').textContent");
  assert.match(bar(), /paused/);
  assert.match(bar(), /Y1/);
  G.ev('UI.speed=1;NOC.dirty=true'); pump(G); await wait();
  assert.doesNotMatch(bar(), /paused/);
  W.ev('NOC.hid=true;nocBar()'); assert.match(bar(), /hidden/); W.ev('NOC.hid=false');
  W.ev('nocBeat(performance.now()+1e6)');
  assert.match(bar(), /closed or not answering/);
  G.ev("dispatchEvent(new Event('pagehide'))");
  await wait();
  W.ev('nocBeat()'); await wait();
  assert.doesNotMatch(bar(), /closed or not answering/, 'the game answered again');
  assert.deepEqual(W.errors, []);
});

test('the button is a tile in the network menu, asks for a noopener pop-up with the network, and a second click only focuses', async (t) => {
  const { G } = await pair(t);
  G.ev('ACT.menu()');
  assert.equal(G.ev(`!!document.querySelector('#modalCard .menu-tiles [data-act="nocWindow"]')`), true);
  // Only phones lose it (.hide-sm): a phone has no second window to put it in.
  assert.equal(G.ev(`document.querySelector('[data-act="nocWindow"]').className`), 'mtile hide-sm');
  G.ev('closeModal()');
  G.ev("window.__open=[];window.open=(...a)=>{__open.push(a);return null;};NOC.peer=false;ACT.nocWindow()");
  const a = JSON.parse(G.ev('JSON.stringify(__open[0])'));
  assert.equal(a[0], '/?noc=' + G.ev('UI.slot'));
  assert.match(a[2], /noopener/); assert.match(a[2], /popup/);
  G.ev('__open.length=0;NOC.peer=true;ACT.nocWindow()');
  assert.equal(G.ev('__open.length'), 0);
  G.ev('__open.length=0;NOC.peer=false;UI.pz=0;S=null;ACT.nocWindow()');
  assert.equal(G.ev('__open.length'), 0, 'no network, no window');
});

test('the window speaks the game\'s language and fits a 360 px screen without the map', async (t) => {
  const b = browser();
  const G = load({ browser: b, lang: 'it' });
  G.ev(START);
  const W = load({ browser: b, lang: 'it', url: 'https://tests.invalid/?noc=' + G.ev('UI.slot') });
  closeAll(t, G, W);
  await settle(W.ev, 'UI.started===true');
  assert.equal(W.ev("document.body.classList.contains('noc-window')"), true);
  assert.equal(W.ev("$('dash').hidden"), true, 'the wallboard comes first');
  assert.equal(W.ev("$('nocWall').hidden"), false);
  assert.match(W.ev("document.getElementById('nocBar').textContent"), /pausa/);
  assert.doesNotMatch(W.ev("$('nocBoard').innerHTML"), /\b(common|noc|dashboard|connections|hud_and_panels)\.[a-z_]+\b/, 'no raw labels');
  W.ev("nocView('details')");
  assert.doesNotMatch(W.ev("$('dashCard').innerHTML"), /\b(common|noc|connections)\.[a-z_]+\b/, 'no raw labels');
  assert.deepEqual(W.errors, []);
});

test('the wallboard opens first, with graphs, the world map, alarms and the hottest ports', async (t) => {
  const { G, W } = await pair(t);
  G.ev("S.pops.fra.bb.d=1;S.caches.push({id:'c1',city:'fra',net:NETS.find(n=>n.cache).id,site:'a'});compute();NOC.dirty=true"); pump(G); await wait();
  assert.ok(W.ev("document.querySelector('.nw-land path').getAttribute('d').length") > 5000, 'land');
  assert.equal(W.ev("document.querySelectorAll('.nw-pop').length"), G.ev('Object.keys(S.pops).length'), 'a dot per POP');
  assert.equal(W.ev("document.querySelectorAll('.nw-tile').length"), 6);
  assert.match(W.ev("$('nwAlarms').textContent"), /Nothing on fire/);
  assert.match(W.ev("$('nocBar').textContent"), /All quiet/);
  assert.equal(W.ev("document.querySelectorAll('.nw-port').length"), 3, 'transit, PNI and IX, no more');
  // Not enough history: the charts say so instead of drawing nothing.
  assert.match(W.ev("$('nwTraffic').textContent"), /ollecting/);
  G.ev('for(let i=0;i<5;i++)dayTick();NOC.dirty=true'); pump(G); await wait();
  assert.ok(W.ev("document.querySelectorAll('#nwTraffic svg path').length") > 0, 'a traffic graph');
  assert.ok(W.ev("document.querySelectorAll('#nwMoney svg path').length") > 0, 'a money graph');
  assert.deepEqual(W.errors, []); assert.deepEqual(G.errors, []);
});

test('links are coloured by how full they are, an antimeridian link wraps, a dead one is dashed', async (t) => {
  const { G, W } = await pair(t);
  G.ev("for(const c of ['ams','tok','sjc'])ACT.buildPop({city:c});for(const [id,a,b] of [['L1','fra','ams'],['L2','tok','sjc']])S.links.push({id,a,b,kind:'wave',tier:1,km:500,sub:false,cable:null,mo:1,mult:1,trench:id,cut:0,day:0});compute();R.load.L1=capOf(S.links[0])*0.95;R.load.L2=0.01;NOC.dirty=true"); pump(G); await wait();
  const links = () => JSON.parse(W.ev("JSON.stringify([...document.querySelectorAll('.nw-link')].map(e=>[e.getAttribute('stroke'),e.getAttribute('d').split('M').length-1,e.classList.contains('down')]))"));
  let L = links();
  assert.equal(L[0][0], W.ev('NW_COL.bad'), '95% is red');
  assert.equal(L[1][0], W.ev('NW_COL.ok'), 'an idle link is green');
  assert.equal(L[1][1], 2, 'Tokyo to San Jose is drawn on both edges of the map');
  assert.equal(L[0][1], 1);
  G.ev('S.links[0].cut=S.day+5;compute();NOC.dirty=true'); pump(G); await wait();
  L = links();
  assert.equal(L[0][2], true, 'a cut link is dashed');
  assert.equal(L[0][0], W.ev('NW_COL.bad'));
  assert.deepEqual(W.errors, []); assert.deepEqual(G.errors, []);
});

test('an incident and a flood raise the alarm, and hot ports only warn', async (t) => {
  const { G, W } = await pair(t);
  G.ev("S.pops.fra.bb.d=1;compute();R.useIx.fra=9.8;NOC.dirty=true"); pump(G); await wait();
  assert.match(W.ev("$('nwAlarms').textContent"), /1 port over 90%/);
  assert.equal(W.ev("document.querySelector('.nb-pill').className.includes('warn')"), true);
  G.ev("S.ev.ddos={id:'a',city:'fra',tgt:'bb:fra',vec:'http',gbps:20,start:S.day,until:S.day+3};compute();S.inc.push({id:'i1',type:'power',ref:'fra',until:S.day+3,msg:'<img src=x onerror=alert(1)>',cost:0});NOC.dirty=true"); pump(G); await wait();
  const A = W.ev("$('nwAlarms').textContent");
  assert.match(A, /under attack/);
  assert.match(A, /<img src=x/, 'the message is shown as text');
  assert.equal(W.ev("document.querySelector('#nwAlarms img')"), null);
  assert.equal(W.ev("document.querySelector('.nb-pill').className.includes('bad')"), true);
  assert.match(W.ev("$('nocBar').textContent"), /2 alarms/);
  assert.ok(W.ev("document.querySelector('.nw-pop.alarm .nw-ring')"), 'the POP rings on the map');
  assert.deepEqual(W.errors, []);
});

test('an upgrade from the wallboard runs in the game; a POP filters the list; the map keeps its elements between updates', async (t) => {
  const { G, W } = await pair(t);
  const c0 = G.ev('S.cash');
  click(W, '#nwPorts [data-act="buyIx"]');
  await settle(W.ev, 'S.ixp.fra===1');
  assert.equal(G.ev('S.ixp.fra'), 1);
  assert.equal(c0 - G.ev('S.cash'), G.ev('ixPortMo("fra",1)'));
  G.ev("ACT.buildPop({city:'ams'});ACT.buyIx({city:'ams',tier:0});compute();NOC.dirty=true"); pump(G); await wait();
  assert.equal(W.ev("[...document.querySelectorAll('.nw-port b')].some(e=>e.textContent==='Amsterdam')"), true);
  W.ev(`document.querySelector('[data-nc="pop:ams"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`);
  assert.equal(W.ev('NOCW.city'), 'ams');
  assert.equal(W.ev("[...document.querySelectorAll('.nw-port b')].some(e=>e.textContent==='Frankfurt')"), false);
  assert.equal(W.ev("document.querySelector('[data-nc-city]').value"), 'ams');
  assert.notEqual(G.ev('UI.sel&&UI.sel.id'), 'ams', 'that click stays in the window');
  W.ev("window.__dot=document.querySelector('.nw-pop .nw-dot')");
  G.ev('NOC.dirty=true;S.cash+=1'); pump(G); await wait();
  assert.equal(W.ev("__dot===document.querySelector('.nw-pop .nw-dot')"), true, 'patched, not rebuilt: animations keep running');
  W.ev(`document.querySelector('[data-nc="details"]').click()`);
  assert.equal(W.ev("$('dash').hidden"), false);
  assert.equal(W.ev("$('nocWall').hidden"), true);
  assert.ok(W.ev("$('dashCard').textContent.length") > 100, 'Details is the dashboard');
  assert.deepEqual(W.errors, []); assert.deepEqual(G.errors, []);
});

test('every button the wallboard draws is on a list, and its motion stops when the game does', async (t) => {
  const { G, W } = await pair(t);
  const seen = JSON.parse(W.ev("JSON.stringify([...new Set([...document.querySelectorAll('#nocBoard [data-act]')].map(e=>e.dataset.act))])"));
  const lists = JSON.parse(G.ev('JSON.stringify([...NOC_LOCAL,...NOC_GO])'));
  assert.ok(seen.length >= 3);
  assert.deepEqual(seen.filter((x) => !lists.includes(x)), []);
  assert.equal(W.ev("document.body.classList.contains('noc-still')"), true, 'paused');
  G.ev('UI.speed=1;NOC.dirty=true'); pump(G); await wait();
  assert.equal(W.ev("document.body.classList.contains('noc-still')"), false);
  W.ev("UI.anim='off';nocRender()");
  assert.equal(W.ev("document.body.classList.contains('noc-still')"), true, 'the Animations setting is respected');
  assert.deepEqual(W.errors, []);
});

test('a dead POP is an alarm, not a list full of Down: the hot ports stay, and picking that POP shows its own', async (t) => {
  const { G, W } = await pair(t);
  G.ev("ACT.buildPop({city:'ams'});ACT.buyIx({city:'ams',tier:0});S.pops.ams.down=S.day+5;compute();NOC.dirty=true"); pump(G); await wait();
  const rows = () => JSON.parse(W.ev("JSON.stringify([...document.querySelectorAll('.nw-port .nw-pt b')].map(e=>e.textContent))"));
  assert.equal(rows().includes('Amsterdam'), false);
  assert.equal(rows().includes('Frankfurt'), true);
  W.ev("NOCW.city='ams';nocRender()");
  assert.deepEqual(rows(), ['Amsterdam']);
  assert.match(W.ev("$('nwPorts').textContent"), /Down/);
  // A remote port at an exchange with no POP of ours is not down just because there is no POP.
  W.ev("NOCW.city=''");
  assert.equal(W.ev("nwDown({city:'syd',down:false})"), false);
  assert.deepEqual(W.errors, []);
});

test('the board\'s light text stays on the board: Details is the game\'s own dashboard on its own card', () => {
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'src', 'styles', '45-noc-window.css'), 'utf8');
  const body = css.match(/body\.noc-window\{([^}]*)\}/)[1];
  assert.doesNotMatch(body, /(^|;)\s*color:/, 'a colour on body would be inherited by the white dashboard card and its toasts');
  assert.match(css, /#nocBoard\{color:/);
});

})();

// ─── noc-windows ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The NOC wallboard's windows (93-noc-windows.js): every panel moves by its title bar, resizes by its edges, answers the arrow
// keys, and is kept in this browser only. Seeded; pointer and key events are dispatched like the browser does.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load, browser } = require('./harness');

const KEY = 'sot-noc-win';
const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'src', 'styles', '45-noc-window.css'), 'utf8');
const URL = 'https://tests.invalid/?noc=nocwintests';
const DEF = { map: [0, 0, 14, 20], traffic: [0, 20, 14, 15], alarms: [14, 0, 10, 12], ports: [14, 12, 10, 23], routers: [0, 35, 8, 12], links: [8, 35, 8, 12], money: [16, 35, 8, 12] };
// Swapped: the traffic window dragged up over the map.
const SWAP = { ...DEF, map: [0, 15, 14, 20], traffic: [0, 0, 14, 15] };

// A NOC window showing the big network (as the game would send it) on a deck 1250 px wide: a column is 52.5 px, a row is 20.
function win(t, opts = {}) {
  const h = load({ url: URL, ...opts });
  t.after(() => h.dom.window.close());
  h.dom.window.__save = SAVE;
  h.ev('S=migrate(JSON.parse(window.__save));UI.started=true;UI.speed=0;compute();nocRender()');
  h.ev("$('nwDeck').getBoundingClientRect=()=>({left:0,top:0,width:1250,height:900,right:1250,bottom:900})");
  return h;
}
const doc = (h) => h.dom.window.document;
const lay = (h) => Object.fromEntries(JSON.parse(h.ev('JSON.stringify(NOCW.lay.map(i=>[i.id,i.x,i.y,i.w,i.h]))')).map(([id, ...c]) => [id, c]));
const vars = (h, id) => ['--x', '--y', '--w', '--h'].map((k) => Number(doc(h).querySelector(`.nw-win[data-w="${id}"]`).style.getPropertyValue(k)));
// A finger lifted is `pressing` off a tick later (95-clicks.js holds redraws back while one is down); tests are synchronous.
const ptr = (h, type, target, x, y) => {
  const w = h.dom.window, el = typeof target === 'string' ? doc(h).querySelector(target) : target;
  el.dispatchEvent(new w.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 }));
  if (/up|cancel/.test(type)) h.ev('pressing=false');
};
// A drag as the browser sends it: down on the element, moves on the window, up.
const drag = (h, target, [x0, y0], [x1, y1]) => { ptr(h, 'pointerdown', target, x0, y0); ptr(h, 'pointermove', doc(h).documentElement, x1, y1); ptr(h, 'pointerup', doc(h).documentElement, x1, y1); };
const title = (id) => `.nw-win[data-w="${id}"] .nw-h`;
const edge = (id, d) => `.nw-win[data-w="${id}"] .nw-rz[data-d="${d}"]`;
const key = (h, el, k, shift = false, extra = {}) => {
  const w = h.dom.window, e = new w.KeyboardEvent('keydown', { key: k, shiftKey: shift, bubbles: true, cancelable: true, ...extra });
  (typeof el === 'string' ? doc(h).querySelector(el) : el).dispatchEvent(e);
  return e;
};
const grip = (id) => `.nw-grip[data-w="${id}"]`;
// What the grid promises, for any layout: whole cells inside it, never smaller than a usable window, no two overlapping,
// and nothing that could rise one more row (no gaps).
const inv = (L, what = '') => {
  const a = Object.entries(L);
  assert.equal(a.length, 7, `${what}: seven windows`);
  for (const [id, [x, y, w, h]] of a) {
    for (const v of [x, y, w, h]) assert.ok(Number.isInteger(v), `${what} ${id} whole cells`);
    assert.ok(x >= 0 && y >= 0 && x + w <= 24, `${what} ${id} inside the grid`);
    assert.ok(w >= 7 && h >= 8 && h <= 120, `${what} ${id} usable size`);
  }
  const hit = (p, q) => p[0] < q[0] + q[2] && q[0] < p[0] + p[2] && p[1] < q[1] + q[3] && q[1] < p[1] + p[3];
  for (const [i, [id, c]] of a.entries()) {
    for (const [jd, d] of a.slice(i + 1)) assert.ok(!hit(c, d), `${what} ${id} and ${jd} overlap`);
    if (c[1] > 0) assert.ok(a.some(([jd, d]) => jd !== id && hit([c[0], c[1] - 1, c[2], c[3]], d)), `${what} ${id} could rise: a gap`);
  }
};

test('the seven panels are windows on a grid, laid out as the wallboard always was, and the strip of numbers stays put', (t) => {
  const h = win(t);
  assert.deepEqual(lay(h), DEF);
  inv(lay(h), 'default');
  assert.equal(h.ev("[...document.querySelectorAll('.nw-win')].map(e=>e.dataset.w).join()"), 'map,traffic,alarms,ports,routers,links,money');
  for (const id of Object.keys(DEF)) {
    assert.deepEqual(vars(h, id), DEF[id], `${id}: the cells reach the page`);
    assert.ok(doc(h).querySelector(`.nw-win[data-w="${id}"] .nw-h`), `${id} has a title bar`);
    assert.equal(doc(h).querySelectorAll(`.nw-win[data-w="${id}"] .nw-rz`).length, 8, `${id}: four edges and four corners`);
  }
  assert.equal(doc(h).querySelectorAll('#nocWall > .nw-tile, #nocWall > .nw-tiles > .nw-tile').length, 6, 'the numbers are not windows');
  assert.equal(doc(h).querySelector('#nwDeck .nw-tile'), null);
  assert.equal(h.ev("$('nwDeck').style.getPropertyValue('--rows')"), '47');
  assert.deepEqual(JSON.parse(h.ev('JSON.stringify(nwSettle(nwDef()))')).map((i) => [i.id, i.x, i.y, i.w, i.h]), Object.entries(DEF).map(([id, c]) => [id, ...c]), 'the default is already tidy');
  assert.deepEqual(h.errors, []);
});

test('whatever is done to the windows, they never overlap, leave the grid, shrink too far or leave a gap', (t) => {
  const h = win(t);
  // Seeded edits of every kind (drags, edge pulls, the keyboard's hops), each applied on top of the last, as a session is.
  const bad = h.ev(`(()=>{let r=7,rnd=n=>{r=(r*16807)%2147483647;return r%n;};let L=nwDef();const ids=L.map(i=>i.id),D=['m','n','s','e','w','ne','nw','se','sw'];
    const hit=(p,q)=>p.x<q.x+q.w&&q.x<p.x+p.w&&p.y<q.y+q.h&&q.y<p.y+p.h;
    for(let n=0;n<600;n++){const id=ids[rnd(7)],M=L.map(i=>({...i})),m=M.find(i=>i.id===id);
      if(rnd(5)===0){if(!nwHop(M,id,rnd(2)?1:-1))continue;}else nwEdit(m,D[rnd(9)],rnd(61)-30,rnd(121)-60);
      nwSettle(M,id);L=M;
      for(const i of L){if(!Number.isInteger(i.x+i.y+i.w+i.h)||i.x<0||i.y<0||i.x+i.w>24||i.w<7||i.h<8||i.h>120)return 'bounds '+n+' '+JSON.stringify(i);
        if(L.some(o=>o!==i&&hit(i,o)))return 'overlap '+n+' '+JSON.stringify(L);
        if(i.y>0&&!L.some(o=>o!==i&&hit({...i,y:i.y-1},o)))return 'gap '+n+' '+JSON.stringify(i);}}
    return null;})()`);
  assert.equal(bad, null);
  assert.deepEqual(h.errors, []);
});

test('what is stored is read once, and a layout that is not whole, inside the grid and usable is not trusted', (t) => {
  const b = browser();
  const h = win(t, { browser: b });
  assert.equal(b.log.filter(([, k]) => k === KEY).length, 1, 'read once, when the wallboard is built');
  h.ev('nocRender();nocRender()');
  drag(h, title('traffic'), [100, 600], [100, 350]);
  assert.equal(b.log.filter(([op, k]) => op === 'get' && k === KEY).length, 1, 'and never again: not by re-rendering, not by dragging');
  const junk = ['', 'null', '{', '[]', '"x"', '7', '{"v":2,"w":{}}', '{"v":1}', '{"v":1,"w":null}', '{"v":1,"w":[]}', '{"v":1,"w":{"map":[0,0,3,3]}}', '{"v":1,"w":{"map":[20,0,14,20]}}',
    '{"v":1,"w":{"map":[0,0,14.5,20]}}', '{"v":1,"w":{"map":"abc"}}', '{"v":1,"w":{"map":[-1,0,14,20]}}', '{"v":1,"w":{"map":[0,0,14,"20"]}}', '{"v":1,"w":{"map":[0,0,14]}}',
    '{"v":1,"w":{"map":[0,0,24,9999]}}', '{"v":1,"w":{"map":[0,9999,14,20]}}', '{"v":1,"w":{"__proto__":[0,0,24,20],"constructor":[0,0,24,20],"nope":[0,0,24,20]}}',
    '{"v":1,"w":{"map":[0,0,24,20],"traffic":[0,0,24,20],"alarms":[0,0,24,20]}}'];
  for (const j of junk) {
    h.ev(`localStorage.setItem(${JSON.stringify(KEY)},${JSON.stringify(j)})`);
    const L = Object.fromEntries(JSON.parse(h.ev('JSON.stringify(nwRead().map(i=>[i.id,i.x,i.y,i.w,i.h]))')).map(([id, ...c]) => [id, c]));
    inv(L, `stored ${j}`);
    if (!/traffic|alarms/.test(j)) assert.deepEqual(L, DEF, `${j} is not a layout: the default one`);
  }
  // One good window among bad ones is kept, and the others get their own place.
  h.ev(`localStorage.setItem(${JSON.stringify(KEY)},'{"v":1,"w":{"money":[0,0,24,10],"map":[1,2]}}')`);
  const L = Object.fromEntries(JSON.parse(h.ev('JSON.stringify(nwRead().map(i=>[i.id,i.x,i.y,i.w,i.h]))')).map(([id, ...c]) => [id, c]));
  assert.deepEqual(L.money, [0, 0, 24, 10]);
  inv(L, 'one good window');
  // Written, it reads back as it was.
  h.ev('NOCW.lay=nwRead();nwSave()');
  assert.deepEqual(JSON.parse(h.ev(`JSON.stringify(nwRead().map(i=>[i.id,i.x,i.y,i.w,i.h]))`)), JSON.parse(h.ev('JSON.stringify(NOCW.lay.map(i=>[i.id,i.x,i.y,i.w,i.h]))')));
  assert.deepEqual(h.errors, []);
});

test('dragging a title bar moves the window as you go, saves when you let go, and leaves the game alone', (t) => {
  const b = browser();
  const h = win(t, { browser: b });
  const S0 = h.ev('JSON.stringify(S)'), other = () => JSON.stringify([...b.ls.entries()].filter(([k]) => k !== KEY));
  const ls0 = other();
  ptr(h, 'pointerdown', title('traffic'), 100, 600);
  assert.equal(h.ev("document.body.classList.contains('nw-dragging')"), true);
  assert.ok(doc(h).querySelector('.nw-win.nw-drag[data-w=traffic]'), 'the window held is marked');
  ptr(h, 'pointermove', doc(h).documentElement, 100, 350);   // 250 px up: 12 rows (the middle of the map is passed)
  assert.deepEqual(lay(h), SWAP, 'the windows move as the pointer does');
  assert.deepEqual(vars(h, 'traffic'), SWAP.traffic);
  assert.deepEqual(vars(h, 'map'), SWAP.map, 'the map made room');
  assert.equal(b.ls.get(KEY), undefined, 'nothing is saved while it is held');
  ptr(h, 'pointermove', doc(h).documentElement, 100, 600);   // back where it began: everything back
  assert.deepEqual(lay(h), DEF);
  ptr(h, 'pointermove', doc(h).documentElement, 100, 350);
  ptr(h, 'pointerup', doc(h).documentElement, 100, 350);
  assert.equal(h.ev("document.body.classList.contains('nw-dragging')"), false);
  assert.equal(doc(h).querySelector('.nw-drag'), null);
  assert.deepEqual(JSON.parse(b.ls.get(KEY)), { v: 1, w: Object.fromEntries(Object.entries(SWAP).map(([id, c]) => [id, c])) });
  assert.equal(h.ev('JSON.stringify(S)'), S0, 'the save is not touched');
  assert.equal(other(), ls0, 'and no other stored value');
  // Pointer moves after the drop do nothing.
  ptr(h, 'pointermove', doc(h).documentElement, 100, 100);
  assert.deepEqual(lay(h), SWAP);
  assert.deepEqual(h.errors, []);
});

test('an edge or a corner resizes a window, and the others move out of its way', (t) => {
  const h = win(t);
  drag(h, edge('traffic', 'e'), [730, 700], [730 + 105, 700]);   // two columns wider
  assert.deepEqual(lay(h).traffic, [0, 20, 16, 15]);
  inv(lay(h), 'wider');
  assert.ok(lay(h).ports[1] >= 35, 'the ports window it now runs into moved below it');
  h.ev('nwReset()');
  drag(h, edge('map', 's'), [300, 400], [300, 400 + 60]);   // three rows taller
  assert.deepEqual(lay(h).map, [0, 0, 14, 23]);
  assert.equal(lay(h).traffic[1], 23, 'the window below it moved down');
  inv(lay(h), 'taller');
  h.ev('nwReset()');
  drag(h, edge('ports', 'nw'), [740, 250], [740 + 105, 250 - 20]);   // the top left corner: two columns in, a row up; it already was at the top of its column
  inv(lay(h), 'corner');
  assert.deepEqual(lay(h).ports.slice(0, 1).concat(lay(h).ports.slice(2, 3)), [16, 8], 'two columns narrower from the left');
  h.ev('nwReset()');
  drag(h, edge('money', 'se'), [1250, 900], [1250 + 5000, 900 + 5000]);
  assert.deepEqual(lay(h).money.slice(2), [8, 120], 'it stops at the edge of the grid and at the tallest window');
  h.ev('nwReset()');
  drag(h, edge('money', 'sw'), [850, 900], [850 + 5000, 900 - 5000]);
  assert.equal(lay(h).money[2], 7, 'and the left edge stops at the smallest width');
  inv(lay(h), 'extremes');
  assert.deepEqual(h.errors, []);
});

test('the keyboard: a focusable grip per window, arrows move it, Shift and arrows resize it', (t) => {
  const b = browser();
  const h = win(t, { browser: b });
  const g = doc(h).querySelector(grip('traffic'));
  assert.equal(g.tagName, 'BUTTON', 'a real button: it takes focus and Tab reaches it');
  assert.equal(g.getAttribute('aria-label'), 'Move or resize Traffic by way out');
  assert.match(g.title, /arrow keys/);
  assert.equal(doc(h).querySelectorAll('.nw-grip').length, 7);
  let e = key(h, g, 'ArrowUp');
  assert.equal(e.defaultPrevented, true, 'the page does not scroll under it');
  assert.deepEqual(lay(h), SWAP, 'up steps over the window above');
  assert.deepEqual(JSON.parse(b.ls.get(KEY)).w.traffic, [0, 0, 14, 15], 'and is saved');
  key(h, g, 'ArrowDown');
  assert.deepEqual(lay(h), DEF, 'down steps back below it');
  const before = b.ls.get(KEY);
  key(h, doc(h).querySelector(grip('alarms')), 'ArrowLeft');
  assert.deepEqual(lay(h), DEF, 'sideways never shoves a neighbour: the map is in the way');
  key(h, doc(h).querySelector(grip('ports')), 'ArrowRight', true);
  assert.deepEqual(lay(h).ports, DEF.ports, 'and nothing wider than the grid');
  key(h, doc(h).querySelector(grip('ports')), 'ArrowLeft', true);
  assert.deepEqual(lay(h).ports, [14, 12, 9, 23], 'Shift and Left: one column narrower');
  key(h, doc(h).querySelector(grip('ports')), 'ArrowUp', true);
  assert.deepEqual(lay(h).ports, [14, 12, 9, 22], 'Shift and Up: one row shorter');
  key(h, g, 'ArrowDown', true);
  assert.deepEqual(lay(h).traffic, [0, 20, 14, 16], 'Shift and Down: one row taller');
  assert.deepEqual(lay(h).routers.slice(0, 2), [0, 36], 'and what is below it moves down');
  inv(lay(h), 'keys');
  assert.notEqual(b.ls.get(KEY), before);
  // Not a window key: left alone.
  for (const [k, s, x] of [['a', false, {}], ['ArrowUp', false, { altKey: true }], ['ArrowLeft', false, { metaKey: true }], ['ArrowUp', true, { ctrlKey: true }]]) assert.equal(key(h, g, k, s, x).defaultPrevented, false, `${k} ${JSON.stringify(x)} is the browser's`);
  assert.equal(key(h, doc(h).querySelector('#nwPorts select'), 'ArrowDown').defaultPrevented, false, 'the picker keeps its arrows');
  // Shrinking all the way stops at the smallest window.
  for (let i = 0; i < 40; i++) { key(h, g, 'ArrowLeft', true); key(h, g, 'ArrowUp', true); }
  assert.deepEqual(lay(h).traffic.slice(2), [7, 8]);
  inv(lay(h), 'smallest');
  assert.deepEqual(h.errors, []);
});

test('a window keeps its place through a re-render, a tab switch and a reload', async (t) => {
  const b = browser();
  const h = win(t, { browser: b });
  drag(h, title('traffic'), [100, 600], [100, 350]);
  h.ev("window.__t=document.querySelector('.nw-win[data-w=traffic]')");
  h.ev('S.cash+=5;S.day+=1;nocRender()');
  assert.deepEqual(lay(h), SWAP, 'new data');
  assert.deepEqual(vars(h, 'traffic'), SWAP.traffic);
  h.ev("nocView('details')");
  assert.equal(h.ev("$('nocWall').hidden"), true);
  h.ev("nocView('wall')");
  assert.deepEqual(lay(h), SWAP, 'Details and back');
  assert.deepEqual(vars(h, 'map'), SWAP.map);
  assert.equal(h.ev("document.querySelector('.nw-win[data-w=traffic]')===window.__t"), true, 'the same window, patched, not built again');
  h.dom.window.close();
  const g = win(t, { browser: b });
  assert.deepEqual(lay(g), SWAP, 'a reload');
  assert.deepEqual(vars(g, 'traffic'), SWAP.traffic);
  assert.deepEqual(vars(g, 'map'), SWAP.map);
  assert.equal(g.ev("$('nwDeck').style.getPropertyValue('--rows')"), '47', 'the deck is as tall as the lowest window');
  assert.deepEqual([...g.dom.window.document.querySelectorAll('.nw-win')].map((e) => e.dataset.w), Object.keys(DEF), 'the stacked order does not follow the layout');
  assert.deepEqual(g.errors, []);
});

test('Reset layout is in the bar over the wallboard, puts every window back and forgets the layout', (t) => {
  const b = browser();
  const h = win(t, { browser: b });
  const btn = () => doc(h).querySelector('#nocBar [data-nc=layout]');
  assert.ok(btn(), 'a button in the bar, which no window can cover');
  assert.equal(btn().textContent, 'Reset layout');
  assert.equal(h.ev("getComputedStyle(document.querySelector('#nocBar')).position"), 'sticky');
  drag(h, title('traffic'), [100, 600], [100, 350]);
  assert.deepEqual(lay(h), SWAP);
  assert.ok(b.ls.get(KEY));
  btn().click();
  assert.deepEqual(lay(h), DEF);
  assert.deepEqual(vars(h, 'traffic'), DEF.traffic);
  assert.equal(b.ls.get(KEY), undefined, 'the stored layout is gone, not rewritten');
  key(h, grip('map'), 'ArrowDown');
  h.ev("nocView('details')");
  assert.equal(btn(), null, 'only the wallboard has windows');
  h.ev("nocView('wall')");
  assert.ok(btn());
  assert.deepEqual(h.errors, []);
});

test('on a phone and in landscape the windows stack as they always did: nothing to drag, nothing to reset', (t) => {
  const b = browser();
  const h = win(t, { browser: b });
  b.ls.set(KEY, JSON.stringify({ v: 1, w: { map: [0, 15, 14, 20], traffic: [0, 0, 14, 15] } }));
  for (const width of [360, 740, 1000]) {
    h.ev(`window.innerWidth=${width}`);
    assert.equal(h.ev('nwFree()'), false, `${width}px`);
    const L0 = h.ev('JSON.stringify(NOCW.lay)');
    ptr(h, 'pointerdown', title('traffic'), 100, 600);
    assert.equal(h.ev('NWD'), null, `${width}px: a title bar is just a title`);
    assert.equal(key(h, grip('traffic'), 'ArrowUp').defaultPrevented, false, `${width}px: keys are the browser's`);
    assert.equal(h.ev('JSON.stringify(NOCW.lay)'), L0);
  }
  h.ev('window.innerWidth=1001');
  assert.equal(h.ev('nwFree()'), true, 'the breakpoint of the stylesheet');
  h.ev('window.innerWidth=360');
  assert.equal(b.ls.get(KEY).includes('"map":[0,15,14,20]'), true, 'a layout made on a big screen waits for the next one');
  // The stylesheet: handles and the button show only where the windows are free, and the number is the script's.
  const free = CSS.slice(CSS.indexOf('@media (min-width:1001px){'));
  assert.ok(free.includes('.nw-win{position:absolute'));
  assert.ok(free.includes('.nw-grip{display:block'));
  assert.ok(CSS.slice(0, CSS.indexOf('@media (min-width:1001px){')).includes('.nw-grip,.nw-rz{display:none}'), 'hidden unless the media query below turns them on');
  assert.match(CSS, /@media \(max-width:1000px\)\{[^@]*\.nb-lay\{display:none\}/, 'no reset button where there is no layout');
  assert.equal(h.ev('NW_FREE'), 1000);
  assert.ok(!/\.nw-win\{[^}]*position:absolute/.test(CSS.slice(0, CSS.indexOf('@media (min-width:1001px){'))), 'stacked windows are not placed');
  assert.deepEqual(h.errors, []);
});

test('a chart is drawn at the size of its window, and as before where the windows stack', (t) => {
  const h = win(t);
  const size = (id, w, hh, head) => h.ev(`(()=>{const e=$('${id}');Object.defineProperty(e,'clientWidth',{configurable:true,value:${w}});Object.defineProperty(e,'clientHeight',{configurable:true,value:${hh}});const n=e.querySelector('.nw-h');Object.defineProperty(n,'offsetHeight',{configurable:true,value:${head}});nocRender();return e.querySelector('svg').dataset.box.split(',').slice(0,2).join('x')})()`);
  assert.equal(h.ev("document.querySelector('#nwTraffic svg').dataset.box.split(',').slice(0,2).join('x')"), '900x260', 'no size to go by yet (no layout in jsdom): the old size');
  assert.equal(size('nwTraffic', 700, 300, 40), '676x234', 'the panel less its padding and title bar');
  assert.equal(size('nwMoney', 400, 230, 30), '376x174');
  assert.equal(size('nwTraffic', 100, 90, 40), '240x110', 'but never smaller than a chart can be read');
  h.ev('window.innerWidth=360');
  assert.equal(size('nwTraffic', 700, 300, 40), '900x260', 'stacked: the old size, scaled by the page');
  assert.equal(size('nwMoney', 400, 230, 30), '520x220');
  assert.deepEqual(h.errors, []);
});
})();
