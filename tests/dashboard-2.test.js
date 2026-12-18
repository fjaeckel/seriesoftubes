// The NOC dashboard, its windows and tabs. (part 2 of 3)
// One block per area, each in a function of its own so their names never clash.

// ─── dashboard-compact ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');

// The NOC dashboard on a big network: short first pages, pinned tabs, and rows that unfold instead of stacking buttons.
const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
function big(t, width) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.dom.window.__save = SAVE;
  h.ev(`${width ? `window.innerWidth=${width};` : ''}S=migrate(JSON.parse(window.__save));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();compute();renderAll();ACT.dash()`);
  return h;
}
const n = (ev, sel) => ev(`document.querySelectorAll(${JSON.stringify(sel)}).length`);

test('every long list opens on a short page, grows on request, and loses nothing', (t) => {
  const { ev, errors } = big(t);
  const total = { cust: 'S.biz.length', conn: 'conns().length', pops: 'CITIES.filter(C=>cityOn(C.id)&&!S.pops[C.id]).length', lease: 'leaseSwaps().length' };
  const rows = { cust: '#custSec .row', conn: '#connSec tbody tr', pops: '#popsSec .row', lease: '#leaseSec .row', traffic: '#trafficSec tbody tr' };
  for (const k of ['cust', 'conn', 'traffic']) {
    ev(`ACT.dashTab({k:'${k}'})`);
    const [p0, p1] = JSON.parse(ev(`JSON.stringify(LIST_PG.${k})`));
    assert.ok(p0 <= 25, `${k} opens on at most 25 rows`);
    const first = n(ev, rows[k]);
    assert.ok(first <= p0, `${k}: ${first} rows`);
    if (total[k] && ev(total[k]) > p0) {
      assert.equal(first, p0);
      ev(`document.querySelector('#${k}Sec [data-act="listMore"]').click()`);
      assert.equal(n(ev, rows[k]), Math.min(ev(total[k]), p0 + p1), `${k} grows by its step`);
      // The end of the list in one go (a page at a time re-renders the big dashboard up to 200 times).
      ev(`UI.listN.${k}=1e6;UI._dh=null;renderDash()`);
      assert.equal(n(ev, rows[k]), ev(total[k]), `${k}: every row can be reached`);
      assert.equal(n(ev, `#${k}Sec [data-act="listMore"]`), 0, `${k}: no More button at the end`);
    }
    assert.equal(n(ev, `#${k}Sec p.note`), first > 8 ? 0 : n(ev, `#${k}Sec p.note`), `${k}: no intro paragraph above a long list`);
    ev(`listReset('${k}')`);
  }
  // the traffic table starts short again after a new sort
  ev("ACT.dashTab({k:'traffic'})");
  const all = ev("(()=>{UI.listN={traffic:1e6};UI._dh=null;renderDash();return document.querySelectorAll('#trafficSec tbody tr').length})()");
  assert.ok(all > ev('LIST_PG.traffic[0]'), 'the fixture has more networks than a page');
  ev("ACT.dashSort({k:'name'})");
  assert.equal(n(ev, '#trafficSec tbody tr'), ev('LIST_PG.traffic[0]'));
  assert.deepEqual(errors, []);
});

test('a short list keeps its explanation', (t) => {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});closeModal();UI.speed=0;compute();ACT.dash();ACT.dashTab({k:'conn'})");
  h.ev("ACT.buyTransit({city:S.home,net:'cog',tier:0});compute();UI._dh=null;renderDash()");
  assert.ok(h.ev('conns().length') >= 1);
  assert.equal(n(h.ev, '#connSec p.note'), 1);
  assert.deepEqual(h.errors, []);
});

test('on a phone a connection row unfolds its buttons, one row at a time', (t) => {
  const { ev, errors } = big(t, 390);
  ev("ACT.dashTab({k:'conn'})");
  const acts = '#connSec [data-act="buyTransit"],#connSec [data-act="lagT"],#connSec [data-act="downT"],#connSec [data-act="connCancel"]';
  assert.ok(n(ev, '#connSec .row') > 5);
  assert.equal(n(ev, acts), 0, 'folded rows carry only Open and the unfold button');
  assert.equal(n(ev, '#connSec .row [data-act="goConn"]'), n(ev, '#connSec .row'));
  ev("document.querySelectorAll('#connSec [data-act=\"dashRow\"]')[0].click()");
  assert.equal(n(ev, '#connSec .rmore'), 1);
  assert.ok(n(ev, '#connSec .rmore [data-act="connCancel"]') === 1, 'the cancel button is in the unfolded line');
  // arming Cancel keeps the row open; unfolding another row folds this one and disarms it
  ev("document.querySelector('#connSec .rmore [data-act=\"connCancel\"]').click()");
  assert.equal(n(ev, '#connSec .rmore .b.red'), 1);
  ev("document.querySelectorAll('#connSec [data-act=\"dashRow\"]')[1].click()");
  assert.equal(n(ev, '#connSec .rmore'), 1);
  assert.equal(n(ev, '#connSec .rmore .b.red'), 0);
  assert.equal(ev('UI.confirm'), null);
  ev("document.querySelectorAll('#connSec [data-act=\"dashRow\"]')[1].click()");
  assert.equal(n(ev, '#connSec .rmore'), 0, 'a second tap folds it');
  ev("ACT.dashRow({k:null});ACT.dashRow({k:{}});ACT.dashRow({k:'x'.repeat(200)})");
  assert.equal(ev('UI.dashOpen'), null);
  assert.deepEqual(errors, []);
});

test('a leased line shows its best swap; Details unfolds every estimate and plan', (t) => {
  const { ev, errors } = big(t);
  ev("ACT.dashTab({k:'lease'})");
  const x = JSON.parse(ev("JSON.stringify((()=>{const x=leaseSwaps().slice(0,LIST_PG.lease[0]).find(x=>x.opts.length>1&&x.opts.some(o=>o.save>0));return x&&{k:'l:'+x.a+'|'+x.b,n:x.opts.length}})()||null)"));
  assert.ok(x, 'the fixture has a lease with two ways out');
  const row = `[...document.querySelectorAll('#leaseSec .row')].find(r=>r.querySelector('[data-act="dashRow"]')&&JSON.parse(r.querySelector('[data-act="dashRow"]').dataset.args).k===${JSON.stringify(x.k)})`;
  assert.equal(ev(`${row}.querySelectorAll('[data-act="leaseSwap"]').length`), 1, 'folded: the best plan only');
  assert.match(ev(`${row}.textContent`), /Saves .*pays for itself/);
  assert.equal(ev(`${row}.querySelectorAll('[data-act="dashLink"]').length`) >= 1, true, 'the lease can still be opened');
  ev(`${row}.querySelector('[data-act="dashRow"]').click()`);
  assert.equal(ev(`${row}.querySelectorAll('[data-act="leaseSwap"]').length`), x.n, 'unfolded: every plan');
  assert.match(ev(`${row}.textContent`), /up front/);
  assert.deepEqual(errors, []);
});

test('on a phone the traffic list is one card per network, its details behind one button', (t) => {
  const { ev, errors } = big(t, 390);
  ev("ACT.dashTab({k:'traffic'})");
  assert.equal(n(ev, '#trafficSec table'), 0, 'no table to scroll sideways');
  const cards = n(ev, '#trafficSec .trow');
  assert.equal(cards, ev('LIST_PG.traffic[0]'));
  assert.equal(n(ev, '#trafficSec .trow [data-act="dashRow"]'), cards, 'every card has its Details');
  assert.ok(n(ev, '#trafficSec .trow [data-act="pniAllOpen"]') <= cards, 'at most one peer button a card');
  // Peer and Details side by side, icon-sized, each named for screen readers.
  assert.equal(n(ev, '#trafficSec .trow .ract.trac'), cards);
  assert.equal(ev(`[...document.querySelectorAll('#trafficSec .trow .ract button')].every(b=>b.classList.contains('tib')&&b.getAttribute('aria-label'))`), true);
  assert.match(ev("[...document.querySelectorAll('style')].map(s=>s.textContent).join('')"), /\.ract\.trac\{flex-direction:row/);
  assert.equal(n(ev, '#trafficSec .tmore'), 0);
  ev("document.querySelector('#trafficSec [data-act=\"dashRow\"]').click()");
  assert.equal(n(ev, '#trafficSec .tmore'), 1);
  assert.match(ev("document.querySelector('#trafficSec .tmore').textContent"), /AS\d+/);
  ev("ACT.dashSort({k:'name'})");
  assert.equal(n(ev, '#trafficSec .trow'), ev('LIST_PG.traffic[0]'), 'a sort starts short again');
  assert.deepEqual(errors, []);
});

test('on a phone a router is a short card; its buttons unfold, one card at a time', (t) => {
  const { ev, errors } = big(t, 390);
  ev("ACT.dashTab({k:'routers'})");
  const cards = n(ev, '#routersSec .rcard');
  assert.ok(cards > 5);
  assert.equal(n(ev, '#routersSec .rcard .rbars .bar'), cards * 2, 'load and ports side by side');
  assert.equal(n(ev, '#routersSec .rcard .fsc'), cards, 'a Flowspec chip each');
  assert.equal(n(ev, '#routersSec .rmore'), 0);
  const tg = '#routersSec [data-act="dashRow"]';
  ev(`document.querySelectorAll('${tg}')[0].click()`);
  assert.equal(n(ev, '#routersSec .rmore'), 1);
  ev(`document.querySelectorAll('${tg}')[1].click()`);
  assert.equal(n(ev, '#routersSec .rmore'), 1, 'one card at a time');
  assert.deepEqual(errors, []);
});
})();

// ─── dashboard-customer-bandwidth ──────────────────────────────────────────────────────────────────────────────────
(() => {
// The NOC dashboard's customer list shows how much bandwidth each customer buys and sorts by it.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const setup = () => {
  const r = load();
  r.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;S.offers=[];S.nextFail=S.nextEvent=1e6;if(!S.pops.fra)ACT.buildPop({city:'fra'})");
  r.ev(`S.biz=[{id:'c1',type:'dia',name:'Small Co',city:'fra',bw:2,rate:600,mood:90,since:0},
    {id:'c2',type:'isp',name:'Big ISP',city:'fra',bw:400,rate:15,mood:50,since:0},
    {id:'c3',type:'host',name:'Mid Host',city:'fra',bw:40,rate:60,mood:70,since:0}];compute();
    window.innerWidth=1280;UI.dtab='cust';UI.kf={};UI.custSort=null;$('dash').hidden=false;renderDash();`);
  return r;
};
const names = (ev) => JSON.parse(ev("JSON.stringify([...document.querySelectorAll('#custSec .row .nm')].map(e=>e.firstChild.textContent.trim()))"));

test('customer rows show their bandwidth', () => {
  const { ev, errors } = setup();
  const txt = ev("document.getElementById('custSec').textContent");
  assert.match(txt, /400 Gbps/);
  assert.match(txt, /40\.0 Gbps/);
  assert.match(txt, /2\.0 Gbps/);
  assert.deepEqual(errors, []);
});

test('the customer list sorts by bandwidth, biggest first, and flips on a second tap', () => {
  const { ev, errors } = setup();
  assert.equal(ev("!!document.querySelector('#custSec [data-act=\"custSort\"][data-args=\\'{\"k\":\"bw\"}\\']')"), true, 'a Bandwidth sort button');
  ev("ACT.custSort({k:'bw'})");
  assert.deepEqual(names(ev), ['Big ISP', 'Mid Host', 'Small Co']);
  ev("ACT.custSort({k:'bw'})");
  assert.deepEqual(names(ev), ['Small Co', 'Mid Host', 'Big ISP']);
  assert.equal(ev("bizGbps({type:'sdwan',bw:5,sites:['fra','ams','lon']})"), 15, 'SD-WAN counts every site');
  assert.deepEqual(errors, []);
});
})();

// ─── day-pace ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// How fast days really come with the route worker (src/game/88-days/15-day-pace.js), for Settings › Diagnostic info:
// the speed asked, the speed held from the starts of the last days, how long a day takes and the slowest. Measured
// only: the clock starts days as it always did.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('Diagnostic info says the speed asked, the speed held and how long a day takes', () => {
  const { ev, errors } = load();
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();closeModal();UI.speed=8;");
  assert.equal(ev('diagPace()'), 'days: x8 asked · measuring');
  // A day every 400 ms (x8 asks one every 312.5), each taking 300 ms, one of them 700.
  ev('for(let i=0;i<14;i++){const t=1000+i*400;paceStart(t);paceEnd(t+(i===10?700:300));}');
  assert.equal(ev('diagPace()'), 'days: x8 asked · x6.3 held (one every 400 ms) · a day takes 333 ms, slowest 700');
  // Another speed: the measure starts again.
  ev('UI.speed=4;');
  assert.equal(ev('diagPace()'), 'days: x4 asked · measuring');
  ev('paceStart(9000);paceStart(9625);paceStart(10250);');
  assert.match(ev('diagPace()'), /^days: x4 asked · x4\.0 held \(one every 625 ms\)/);
  ev('UI.speed=0;');
  assert.equal(ev('diagPace()'), 'days: paused');
  assert.deepEqual(errors, []);
});

test('the clock with the worker feeds the measure and starts days as it always did', () => {
  const { ev, errors } = load();
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();closeModal();autoPause=()=>false;UI.speed=8;");
  // A stand-in worker day that ends at once: one day per 312.5 ms of clock, as before.
  ev(`window.__n=0;rwOn=()=>true;RW.w={postMessage(){},terminate(){}};rwDay=()=>{__n++;S.day++;rwDayDone();};
    for(let i=0;i<600;i++)runClock(1000/60);`);
  assert.equal(ev('__n'), Math.floor(600 * 1000 / 60 / 312.5), 'one day per 312.5 ms of clock');
  assert.equal(ev('PACE.st.length'), 13, 'the last days are measured');
  assert.match(ev('diagPace()'), /^days: x8 asked · x\d+\.\d held/);
  assert.deepEqual(errors, []);
});
})();

// ─── unbuilt-pops ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// The NOC dashboard's list of cities where the player has no POP yet.
function game(t) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});closeModal();UI.speed=0;S.nextFail=S.nextEvent=1e9;compute();ACT.dash();ACT.dashTab({k:'pops'})");
  return h;
}
const json = (ev, code) => JSON.parse(ev(`JSON.stringify(${code})`));
const shown = (ev) => json(ev, "[...document.querySelectorAll('#popsSec [data-act=\"popGo\"]')].map(b=>JSON.parse(b.dataset.args).city)");
const open = (ev) => json(ev, 'CITIES.filter(C=>cityOn(C.id)&&!S.pops[C.id]).map(C=>C.id)');
const more = (ev) => { while (ev("!!document.querySelector('#popsSec [data-act=\"listMore\"]')")) ev("ACT.listMore({k:'pops'})"); };
const rowOf = (ev, c) => ev(`[...document.querySelectorAll('#popsSec .row')].find(r=>JSON.parse(r.querySelector('[data-act="popGo"]').dataset.args).city==='${c}').textContent`);

test('it lists exactly the cities you could still open, biggest first', (t) => {
  const { ev, errors } = game(t);
  more(ev);
  const c = shown(ev), want = open(ev);
  assert.deepEqual([...c].sort(), [...want].sort());
  assert.ok(!c.includes(ev('S.home')), 'not where you already are');
  const hidden = json(ev, 'CITIES.filter(C=>!cityOn(C.id)).map(C=>C.id)');
  assert.ok(hidden.every((x) => !c.includes(x)), 'a city not on the map is not listed');
  const sizes = json(ev, `${lit(c)}.map(eyeP)`);
  assert.deepEqual(sizes, [...sizes].sort((a, b) => b - a));
  assert.match(ev("$('popsSec').textContent"), new RegExp(`Cities without a POP \\(${want.length}\\)`));
  assert.deepEqual(errors, []);
});

test('a row says what a player needs: eyeballs, exchange, and what the build would charge', (t) => {
  const { ev, errors } = game(t);
  more(ev);
  const c = shown(ev).find((x) => ev(`!!ixName('${x}')`));
  const text = rowOf(ev, c);
  for (const part of [`fmtG(eyeP('${c}'))`, `ixName('${c}')`, `fmt$(popCost('${c}'))`, `fmt$(popMo('${c}'))`, `CITY['${c}'].name`]) assert.ok(text.includes(ev(part)), part);
  ev(`S.cash=1e9;ACT.buildPop({city:'${c}'})`);
  assert.ok(ev(`!!S.pops['${c}']`));
  assert.ok(text.includes(ev(`fmt$(1e9-S.cash)`)), 'the listed price is what it costs');
  assert.deepEqual(errors, []);
});

test('the listed price includes your POP standard, like the build button', (t) => {
  const { ev, errors } = game(t);
  ev('popStdQuote=()=>({cost:1234567,mo:7654,rt:1,g:0});UI._dh=null;renderDash()');
  more(ev);
  const c = shown(ev)[0], text = rowOf(ev, c);
  assert.ok(text.includes(ev(`fmt$(popCost('${c}')+1234567)`)));
  assert.ok(text.includes(ev(`fmt$(popMo('${c}')+7654)`)));
  assert.deepEqual(errors, []);
});

test('building a POP takes the city off the list; none left says so', (t) => {
  const { ev, errors } = game(t);
  const c = shown(ev).find((x) => ev(`!CITY['${x}'].cn`)); // the biggest cities can be Chinese, and those need a license first
  ev(`S.cash=1e9;ACT.buildPop({city:'${c}'});$('dash').hidden=false;UI.dtab='pops';renderDash()`);
  assert.ok(!shown(ev).includes(c));
  ev('for(const C of CITIES)if(cityOn(C.id)&&!S.pops[C.id])S.pops[C.id]={day:0,routers:1};UI._dh=null;popsCheck=popsSection();');
  assert.match(ev('popsCheck'), /You have a POP in every city/);
  assert.doesNotMatch(ev('popsCheck'), /popGo/);
  assert.deepEqual(errors, []);
});

test('sorts flip, each starts the useful way round, and bad keys are ignored', (t) => {
  const { ev, errors } = game(t);
  const vals = (code) => { more(ev); return json(ev, `${lit(shown(ev))}.map(c=>${code})`); };
  const asc = (a) => a.every((x, i) => !i || a[i - 1] <= x), desc = (a) => a.every((x, i) => !i || a[i - 1] >= x);
  ev("ACT.popsSort({k:'eye'})");
  assert.ok(asc(vals('eyeP(c)')), 'clicking the default sort flips it');
  ev("ACT.popsSort({k:'eye'})");
  assert.ok(desc(vals('eyeP(c)')));
  ev("ACT.popsSort({k:'cost'})");
  assert.ok(asc(vals('popCost(c)')), 'cheapest first');
  ev("ACT.popsSort({k:'cost'})");
  assert.ok(desc(vals('popCost(c)')));
  ev("ACT.popsSort({k:'name'})");
  const names = vals('CITY[c].name.toLowerCase()');
  assert.deepEqual(names, [...names].sort());
  ev("ACT.popsSort({k:'eye'})");
  assert.ok(desc(vals('eyeP(c)')), 'coming back to eyeballs starts biggest first');
  ev("ACT.popsSort({k:'nope'})");
  assert.equal(ev('UI.popSort'), 'eye');
  assert.deepEqual(errors, []);
});

test('the region filter narrows the list, ignores nonsense, and an emptied region says so', (t) => {
  const { ev, errors } = game(t);
  ev("ACT.popsReg({v:'OC'})");
  more(ev);
  const oc = shown(ev);
  assert.ok(oc.length > 0);
  assert.ok(ev(`${lit(oc)}.every(c=>CITY[c].reg==='OC')`));
  assert.equal(oc.length, ev("CITIES.filter(C=>cityOn(C.id)&&!S.pops[C.id]&&C.reg==='OC').length"));
  ev("for(const C of CITIES)if(C.reg==='OC'&&cityOn(C.id))S.pops[C.id]={day:0,routers:1};UI._dh=null;renderDash()");
  assert.equal(shown(ev).length, 0);
  assert.match(ev("$('popsSec').textContent"), /Nothing left to build in this region/);
  assert.ok(ev("!!document.querySelector('#popsSec [data-chg=\"popsReg\"]')"), 'the filter is still there to change');
  ev("ACT.popsReg({v:'constructor'})");
  assert.equal(ev('UI.popF.reg'), '');
  assert.ok(shown(ev).length > 0);
  assert.deepEqual(errors, []);
});

test('Open closes the dashboard and selects the city, without building anything', (t) => {
  const { ev, errors } = game(t);
  const c = shown(ev)[0], cash = ev('S.cash');
  ev(`ACT.popGo({city:'${c}'})`);
  assert.equal(ev("$('dash').hidden"), true);
  assert.equal(ev('UI.sel.id'), c);
  assert.equal(ev('S.cash'), cash);
  assert.ok(ev(`!S.pops['${c}']`));
  for (const bad of ["'nope'", "'constructor'", '1']) { ev('UI.sel=null'); ev(`ACT.popGo({city:${bad}})`); assert.equal(ev('UI.sel'), null, bad); }
  assert.deepEqual(errors, []);
});

test('a Chinese city says it needs a license until you have one', (t) => {
  const { ev, errors } = game(t);
  more(ev);
  const c = ev('CITIES.find(C=>C.cn&&cityOn(C.id)&&!S.pops[C.id]).id');
  assert.match(rowOf(ev, c), /Needs a license first/);
  ev("S.cnLic={state:'ok'};UI._dh=null;renderDash()");
  assert.doesNotMatch(rowOf(ev, c), /Needs a license first/);
  assert.deepEqual(errors, []);
});
})();
// ─── money-tab ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// The Money tab (#372): the month's P&L by line, adding up to the totals the HUD and the bank show.
test('the Money tab lists revenue and costs by line, and they add up to the monthly totals', (t) => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  ev("ACT.start({});closeModal();UI.speed=0;S.nextFail=S.nextEvent=1e9;S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});compute();for(let i=0;i<3;i++)dayTick();compute()");
  const L = JSON.parse(ev('JSON.stringify(moneyLines())')), tot = JSON.parse(ev('JSON.stringify([R.revMo,R.costMo])'));
  const sum = (a) => a.reduce((s, [, v]) => s + v, 0);
  assert.ok(tot[0] > 0 && tot[1] > 0);
  assert.ok(Math.abs(sum(L.rev) - tot[0]) < 0.05, `revenue ${sum(L.rev)} vs ${tot[0]}`);
  assert.ok(Math.abs(sum(L.cost) - tot[1]) < 0.05, `costs ${sum(L.cost)} vs ${tot[1]}`);
  const keys = L.cost.map(([k]) => k);
  assert.ok(keys.includes('pops') && keys.includes('transit'), keys.join());
  assert.ok(!keys.includes('pie') && !keys.includes('levy'), 'a line this game never uses is left out');
  assert.deepEqual(L.cost.map(([, v]) => v), L.cost.map(([, v]) => v).sort((a, b) => b - a), 'largest first');
  for (const w of [1280, 360]) {
    ev(`window.innerWidth=${w};ACT.dash();ACT.dashTab({k:'money'});UI._dh=null;renderDash()`);
    const P = ev("JSON.stringify([...document.querySelectorAll('#dashCard .mcols .panel2')].map(p=>[...p.querySelectorAll('.mrow .mn')].map(e=>e.textContent)))");
    assert.deepEqual(JSON.parse(P), [L.rev.map(([k]) => ev(`moneyRevName('${k}')`)), L.cost.map(([k]) => ev(`moneyCostName('${k}')`))], `${w}px`);
  }
  assert.deepEqual(errors, []);
});
})();
