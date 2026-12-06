// The NOC intern, the optical team and the other standing orders and automation. (part 1 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── automation ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// #185's engines: the repair one is the NOC intern's standing order, the sales one belongs to the sales desk
// (39-sales-auto.js). Here the engineer, who signs only what the trial says the network can serve, as #185 did.
function setup(ev) {
  ev("ACT.start({});S.cash=1e8;S.offers=[];S.biz=[];S.nextFail=S.nextEvent=1e6;for(const g of GOALS)S.done[g.id]=0;S.pops.fra.rgen=3;ACT.buyTransit({city:'fra',net:'lvl',tier:1});S.lvl=2;S.ops.intern='kevin';S.ops.floor=0;S.rules=makeRules('freeze');ACT.salesHire({id:'eng'});compute()");
}
const shift = ev => ev('slAutoDay(S.day);opsDay(S.day)');
function offer(ev, id, extra = {}) {
  ev(`S.offers.push(${lit({ id, city: 'fra', name: id, type: 'dia', bw: 1, rate: 600, reqs: [], exp: 30, ...extra })})`);
}

test('the sales desk signs ready offers once a day, and switching it off stops it', () => {
  const { ev, dom, errors } = load();
  setup(ev);
  offer(ev, 'first');
  shift(ev);
  assert.equal(ev('S.biz.length'), 0, 'off by default');
  ev('ACT.salesAuto()');
  shift(ev);
  assert.equal(ev('S.biz[0].id'), 'first');
  ev('ACT.salesAuto()');
  offer(ev, 'off');
  ev('dayTick()');
  assert.equal(ev('S.biz.length'), 1, 'switched off, it signs nothing');
  assert.ok(ev("S.offers.some(o=>o.id==='off')"));
  assert.deepEqual(errors, []);
  dom.window.close();
});

test('the sales desk checks actual circuits, latency and NNI capacity', () => {
  const { ev, dom, errors } = load();
  setup(ev);
  ev("ACT.buildPop({city:'ams'});S.pops.ams.rgen=3;compute()");
  offer(ev, 'circuit', { type: 'hft', city2: 'ams', bw: 10, latMax: 50, reqs: ['lat'] });
  assert.equal(ev('!!autoOffer(S.offers[0])'), false, 'POPs alone are not a circuit');
  ev("S.links.push({id:'path',a:'fra',b:'ams',kind:'wave',tier:1,km:450,sub:false,cut:0,mo:1});compute()");
  assert.equal(ev('!!autoOffer(S.offers[0])'), true);
  ev('S.offers[0].latMax=0.1');
  assert.equal(ev('!!autoOffer(S.offers[0])'), false, 'latency budget must pass');
  ev("S.offers=[];window.fabric=FABS.find(f=>f.cities.includes('fra')).id;ACT.buyNni({city:'fra',prov:fabric,tier:0})");
  const prov = ev('fabric');
  const bandwidth = ev('NNI[0].g * 0.75');
  offer(ev, 'fabric-one', { type: 'fabip', prov, bw: bandwidth, reqs: ['nni'] });
  offer(ev, 'fabric-two', { type: 'fabip', prov, bw: bandwidth, reqs: ['nni'] });
  // Transit has enough headroom, so the second rejection is the shared NNI port.
  ev("S.transit[0].tier=4;compute();S.slAuto.on=true;slAutoDay(S.day)");
  assert.equal(ev('S.biz.length'), 1);
  assert.equal(ev('S.offers[0].id'), 'fabric-two');
  assert.ok(ev("nniUsed('fra',fabric)<=NNI[0].g"));
  assert.deepEqual(errors, []);
  dom.window.close();
});

test('failed capacity trials restore game, routing and map state even when compute throws', () => {
  const { ev, dom, errors } = load();
  setup(ev);
  offer(ev, 'ready');
  ev("window.beforeState=S;window.beforeResult=R;window.beforeHot=UI.hotMap;window.originalCompute=compute;window.compute=()=>{throw new Error('trial failed')}");
  assert.throws(() => ev('autoOffer(S.offers[0])'), /trial failed/);
  assert.equal(ev('S===beforeState&&R===beforeResult&&UI.hotMap===beforeHot'), true);
  ev('window.compute=originalCompute');
  assert.equal(ev('S.biz.length'), 0);
  assert.equal(ev('S.offers.length'), 1);
  assert.deepEqual(errors, []);
  dom.window.close();
});

test('the repair order rushes affordable repairs once, skips unaffordable and expired incidents, and obeys its pause', () => {
  const { ev, dom, errors } = load();
  setup(ev);
  ev(`S.cash=10000;S.links=[{id:'fiber',a:'fra',b:'ams',kind:'df',sys:'lite',ch:['zr4'],km:450,sub:false,ready:0,cut:0,eqDown:10,chFail:{i:0,until:10},mo:1}];
    S.pops.fra.down=8;S.inc=[
      {id:'amp',type:'amp',ref:'fiber',until:10,cost:30000,msg:'Broken amp'},
      {id:'optic',type:'optic',ref:'fiber',until:10,cost:5000,msg:'Broken optic'},
      {id:'slow',type:'crash',ref:'fra',until:8,cost:2000,slow:true,msg:'Slow boot'},
      {id:'orphan',type:'amp',ref:'gone',until:10,cost:299,msg:'Removed equipment'},
      {id:'expired',type:'amp',ref:'fiber',until:0,cost:1000,msg:'Expired'},
      {id:'ddos',type:'ddos',ref:'fra',until:10,cost:1000,msg:'Attack'}];
    S.ops.on.repair=true;opsDay(S.day)`);
  assert.equal(ev('S.cash'), 3000);
  assert.equal(ev("S.inc.some(i=>i.id==='optic')"), false);
  assert.equal(ev('S.links[0].chFail'), null);
  assert.equal(ev("S.inc.find(i=>i.id==='slow').rushed"), true);
  assert.equal(ev("S.inc.find(i=>i.id==='slow').until"), 1);
  assert.equal(ev("S.inc.find(i=>i.id==='slow').cost"), 0);
  assert.equal(ev('S.pops.fra.down'), 1);
  ev('opsDay(S.day)');
  assert.equal(ev('S.cash'), 3000, 'no duplicate rush payment');
  ev('S.cash=40000;opsDay(S.day)');
  assert.equal(ev('S.cash'), 10000);
  assert.equal(ev('S.links[0].eqDown'), 0);
  assert.equal(ev("S.inc.some(i=>i.id==='amp')"), false);
  ev("ACT.opsToggle({k:'repair'});S.inc.push({id:'new',type:'amp',ref:'fiber',until:10,cost:1000,msg:'New failure'});opsDay(S.day)");
  assert.equal(ev('S.cash'), 10000);
  assert.equal(ev("S.inc.some(i=>i.id==='new')"), true);
  assert.deepEqual(errors, []);
  dom.window.close();
});

test('#185\'s auto-repair toggle in old saves becomes the repair order; its auto-accept, which never ran without an intern, goes', () => {
  const { ev, dom, errors } = load();
  setup(ev);
  ev("delete S.ops;delete S.slAuto;S.autoSales=true;S.autoRepair=true;S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.ops.on.repair'), true);
  assert.equal(ev("'sales' in S.ops.on"), false, 'the intern has no sales order any more');
  assert.equal(ev('S.slAuto.on'), false, 'nothing signs on its own that did not before');
  assert.equal(ev("'autoSales' in S||'autoRepair' in S"), false);
  assert.equal(ev('S.ops.intern'), null, 'no intern until you hire one, so nothing runs yet');
  ev("delete S.ops;S.autoSales='true';S.autoRepair=1;S=migrate(S)");
  assert.equal(ev('S.ops.on.repair'), false);
  assert.deepEqual(errors, []);
  dom.window.close();
});
})();

// ─── capaicity ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// CapAIcity (96-capaicity.js): a paid capacity planner in three models. It forecasts when links, ports and routers
// fill up from the growth of your demand, ships the fix a player would press, ranks customers by margin and services
// by profit, and now and then adds a made-up forecast at 99% that its own row contradicts.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const BIG = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
function big(t, w = 1280) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(`S=migrate(JSON.parse(${lit(BIG)}));sanitize(S);UI.started=true;UI.speed=0;closeModal();S.cash=1e10;compute();renderAll();window.innerWidth=${w}`);
  return h;
}
const json = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
const card = (dom) => dom.window.document.getElementById('modalCard');
// Demand growing exactly 1% a day for the last 40 days, so the fit is known.
const grow = (ev, r = 0.01) => ev(`S.hist=Array.from({length:40},(_,i)=>({d:S.day-39+i,dem:100*Math.pow(${1 + r},i),srv:1,c:0,p:0,ix:0,t:0,l2:0}));CAI_C=null`);

test('a new game has none, old saves load without it, and a bad save is repaired', (t) => {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev('ACT.start({});closeModal()');
  assert.deepEqual(json(h.ev, 'S.cai'), { m: null, hired: -1 });
  assert.equal(h.ev('caiOn()'), false);
  assert.equal(h.ev('caiMo()'), 0);
  const fix = (v) => json(h.ev, `(()=>{const s=JSON.parse(JSON.stringify(S));${v===undefined?'delete s.cai':`s.cai=${lit(v)}`};sanitize(s);return s.cai;})()`);
  assert.deepEqual(fix(undefined), { m: null, hired: -1 }, 'an old save');
  assert.deepEqual(fix({ m: 'gpt', hired: 'x', evil: 1 }), { m: null, hired: -1 });
  assert.deepEqual(fix({ m: 'max', hired: 42 }), { m: 'max', hired: 42 });
  assert.deepEqual(fix({ m: 'nano' }), { m: 'nano', hired: 0 });
  assert.deepEqual(fix({ hired: 42 }), { m: null, hired: -1 }, 'no model, nothing hired');
  assert.deepEqual(h.errors, []);
});

test('locked before level 10; a model bills a base fee plus every POP, switching changes the bill, unplugging asks twice', (t) => {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});closeModal();S.cash=1e9;ACT.caiOpen()");
  assert.equal(h.ev('caiCanHire()'), false);
  assert.match(card(h.dom).textContent, new RegExp(`Unlocks at ${h.ev('LEVELS[CAI_LV-1].n')}`));
  h.ev("S.lvl=9;ACT.caiHire({m:'pro'})");
  assert.equal(h.ev('caiOn()'), false, 'not at level 9');
  h.ev('S.lvl=10');
  assert.equal(h.ev('caiCanHire()'), true, 'from level 10, Backbone of backbones');
  h.ev('S.lvl=1');
  const { ev, dom, errors } = big(t);
  const pops = ev('Object.keys(S.pops).length'), price = (m) => ev(`CAI_M.${m}.mo`) + ev(`CAI_M.${m}.pop`) * pops, want = price('pro');
  assert.ok(price('nano') < price('pro') && price('pro') < price('max'));
  ev('ACT.caiOpen()');
  assert.match(card(dom).textContent, /forecasts your capacity|capacity planner/);
  const cash = ev('S.cash'), cost0 = ev('R.costMo');
  assert.equal(card(dom).querySelectorAll('[data-act="caiHire"]').length, 3, 'three models to choose from');
  card(dom).querySelector(`[data-act="caiHire"][data-args*='"pro"']`).click();
  assert.equal(ev('S.cai.m'), 'pro');
  assert.equal(ev('caiOn()'), true);
  assert.equal(cash - ev('S.cash'), want, 'the first month up front');
  ev('compute()');
  assert.ok(Math.abs(ev('R.costMo') - cost0 - want) < 1, 'and every month after');
  const c1 = ev('S.cash');
  card(dom).querySelector(`[data-act="caiModel"][data-args*='"max"']`).click();
  assert.equal(ev('S.cai.m'), 'max');
  assert.equal(ev('S.cash'), c1, 'a switch bills from the next month');
  ev('compute()');
  assert.ok(Math.abs(ev('R.costMo') - cost0 - price('max')) < 1);
  ev('ACT.caiFire()');
  assert.equal(ev('caiOn()'), true, 'asks first');
  ev('ACT.caiFire()');
  assert.equal(ev('caiOn()'), false);
  ev('compute()');
  assert.ok(Math.abs(ev('R.costMo') - cost0) < 1);
  assert.deepEqual(errors, []);
});

test('the forecast: growth from the history, each row when it reaches 90%, soonest first', (t) => {
  const { ev, dom, errors } = big(t);
  ev("S.cai={m:'pro',hired:S.day}");
  grow(ev, 0.01);
  const g = json(ev, 'caiGrowth()');
  assert.ok(Math.abs(g.rate - 0.01) < 1e-9 && Math.abs(g.r2 - 1) < 1e-9, 'a clean 1% a day');
  // Weeks with no made-up row only: find one.
  let w = 0; while (ev(`caiR(${w}+'|h')<1/CAI_M.pro.hal`)) w++;
  ev(`S.day=${w}*7;CAI_C=null`);grow(ev, 0.01);
  const rows = json(ev, 'caiForecast().rows');
  assert.ok(rows.length > 0 && rows.length <= 8);
  assert.ok(rows.every((r) => !r.h && r.conf === 99), 'R² 1 is 99% sure');
  for (const r of rows) assert.equal(r.days, r.u >= 0.9 ? 0 : Math.ceil(Math.log(0.9 / r.u) / Math.log(1.01)), r.lab);
  assert.deepEqual(rows.map((r) => r.days), rows.map((r) => r.days).sort((a, b) => a - b));
  ev('ACT.caiOpen()');
  assert.match(card(dom).textContent, /Your traffic grows 35% a month/);
  assert.equal(card(dom).querySelectorAll('.cai-r').length, rows.length);
  // Too little history says so.
  ev('S.hist=S.hist.slice(-5);CAI_C=null;ACT.caiOpen()');
  assert.match(card(dom).textContent, /Not enough vibes yet/);
  assert.deepEqual(errors, []);
});

test('Ship it presses the same button a player would: a LAG member, a router or the next wave', (t) => {
  const { ev, dom, errors } = big(t);
  ev("S.cai={m:'pro',hired:S.day}");
  grow(ev, 0.03);
  const rows = json(ev, 'caiForecast().rows.filter(r=>!r.h&&caiFix(r))');
  assert.ok(rows.length > 0);
  const r = rows[0], f = json(ev, `caiFix(caiForecast().rows.find(x=>x.k===${lit(r.k)}&&x.id===${lit(r.id)}))`);
  const before = ev(`JSON.stringify([S.links,S.transit,S.ixn,S.pni,S.pops].map(x=>JSON.stringify(x)))`), cash = ev('S.cash');
  ev('ACT.caiOpen()');
  card(dom).querySelector(`.cai-r [data-act="caiShip"][data-args*=${JSON.stringify(JSON.stringify(r.id).slice(1, -1))}]`).click();
  assert.notEqual(ev(`JSON.stringify([S.links,S.transit,S.ixn,S.pni,S.pops].map(x=>JSON.stringify(x)))`), before, `${f.act} changed the network`);
  assert.ok(ev('S.cash') < cash, 'and cost what the button costs');
  assert.match(card(dom).textContent, /Vibecoded .* Shipped straight to production/);
  // A stale or unknown row ships nothing.
  const s2 = ev('S.cash');
  ev("ACT.caiShip({k:'l',id:'nope'});ACT.caiShip({k:'zz',id:'x'})");
  assert.equal(ev('S.cash'), s2);
  // Inspect goes to the link or the city.
  ev(`ACT.caiGo({k:${lit(r.k)},id:${lit(r.id)}})`);
  assert.equal(ev("$('modal').hidden"), true);
  assert.ok(ev('!!UI.sel'));
  assert.deepEqual(errors, []);
});

})();

// ─── intern-dark-fiber-worker ──────────────────────────────────────────────────────────────────────────────────────
(() => {
// The intern's line system swap asks first whether a day without the fiber still serves everything (opsDark(),
// 95-standing-orders.js). That test routes the whole network: in play the route worker answers it, like a sales trial,
// so the shift never routes on the page. jsdom has no Worker: a second page plays it (rwServe()), messages cloned both
// ways. The shift played that way is the shift opsDay() plays; an action while the worker routes makes the page test again.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// tests/intern-2.test.js's network: a full, hot fiber Frankfurt–Amsterdam and the long way round through
// Paris on two waves, big enough (tier 4) to carry the day without the fiber, or not (tier 0).
const base = tier => "Date.now=()=>1.7e12;ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0;S.lvl=6;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');" +
  "for(const c of ['ams','par'])ACT.buildPop({city:c});for(const c of ['fra','ams','par']){S.pops[c].rgen=mainRG(3);S.pops[c].routers=2;}ACT.launchBB({city:'ams'});" +
  "S.transit=[];ACT.buyTransit({city:'fra',net:'cog',tier:2});" +
  "S.links=[{id:'f',a:'fra',b:'ams',kind:'df',own:true,sys:'lite',ch:Array(16).fill('zr4'),km:450,trench:'t1',ready:0,cut:0,mo:1,pairs:1}," +
  `{id:'w1',a:'fra',b:'par',kind:'wave',tier:${tier},km:480,cut:0,mo:1},{id:'w2',a:'par',b:'ams',kind:'wave',tier:${tier},km:430,cut:0,mo:1}];compute();` +
  "ACT.opsHire({id:'annie'});S.ops.floor=0;S.ops.cap.optup=0;closeModal();S.ops.on.optup=true;S.ops.p.optup={at:80};R.load.f=dfCap(S.links[0])*0.9";
const open = (t) => { const h = load(); t.after(() => h.dom.window.close()); h.dom.window.structuredClone = globalThis.structuredClone; return h; };
// The page with a stand-in worker (tests/day-steps.slow.test.js): what it posts waits until pump() hands it to the other page.
function played(t, tier) {
  const page = open(t), wk = open(t);
  page.ev(base(tier));
  page.ev('window.__q=[];window.__later=[];RW.budget=0;RW.later=f=>__later.push(f);rwOn=()=>!RW.dead;rwStart=()=>RW.w||(RW.w={postMessage:m=>__q.push(structuredClone(m)),terminate(){__q.length=0;}});');
  page.ev('window.__pc=0;{const c0=compute;compute=function(){__pc++;return c0.apply(this,arguments);};}');
  wk.ev('window.__out=null;window.postMessage=(m,tr)=>{__out=structuredClone(m,{transfer:tr});};');
  let dark = 0;
  const one = () => { if (page.ev('!!(__q[0].trial&&__q[0].trial.dark)')) dark++; wk.dom.window.__m = page.ev('__q.shift()'); wk.ev('rwServe(__m)'); page.dom.window.__a = wk.ev('__out'); page.ev('rwMsg(__a)'); };
  const pump = () => { for (;;) { if (page.ev('__later.length')) { page.ev('__later.shift()()'); continue; } if (!page.ev('__q.length')) break; one(); } };
  return { ...page, pump, one, dark: () => dark };
}
const STATE = "JSON.stringify({links:S.links,cash:S.cash,log:S.ops.log,spent:S.ops.spent,no:OPTUP_NO.get('f')??null,served:R.served})";

for (const [tier, sys] of [[0, 'lite']]) {
  test(`the dark fiber test goes to the worker and plays as on the page (waves of tier ${tier}: ${sys})`, (t) => {
    const ref = open(t), p = played(t, tier);
    ref.ev(base(tier));
    ref.ev('opsDay(S.day)');
    p.ev('rwGo(opsRun(S.day))');
    assert.equal(p.ev('!!(__q.length||__later.length)'), true, 'the shift waits for the worker');
    p.pump();
    assert.equal(p.ev('!!RW.job'), false, 'the shift is over');
    assert.equal(p.ev(STATE), ref.ev(STATE));
    assert.equal(p.ev('S.links[0].sys'), sys);
    assert.equal(p.dark(), 1, 'the worker tested the fiber dark');
    assert.equal(p.ev('__pc'), 0, 'no routing on the page');
    assert.equal(p.ev("S.links[0].eqDown===undefined||S.links[0].eqDown>S.day"), true);
    assert.deepEqual([...ref.errors, ...p.errors], []);
  });
}

test('an action while the worker tests the fiber: the page tests it again on the game as it is', (t) => {
  const ref = open(t), p = played(t, 4);
  ref.ev(base(4));
  ref.ev('opsDay(S.day)');
  p.ev('rwGo(opsRun(S.day))');
  // Up to the dark fiber's trial, then an action (it routes on the page, as always), then the worker's stale answer.
  for (let i = 0; i < 50 && !p.ev('!!(__q[0]&&__q[0].trial&&__q[0].trial.dark)'); i++) { if (p.ev('__later.length')) p.ev('__later.shift()()'); else if (p.ev('__q.length')) p.one(); else break; }
  assert.equal(p.ev('!!(__q[0].trial&&__q[0].trial.dark)'), true, 'the trial is in flight');
  p.ev('__pc=0;after()');
  p.pump();
  assert.equal(p.ev('__pc'), 2, "the action's routing, and the test made again here");
  assert.equal(p.ev(STATE), ref.ev(STATE));
  assert.equal(p.ev('S.links[0].sys'), 'roadm');
  assert.deepEqual([...ref.errors, ...p.errors], []);
});
})();

// ─── intern-optics-cheapest ────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #509: told "most Gbps per dollar", the intern adds the optic that is cheapest per Gbps on that fiber, even when the
// fiber already carries another kind. A spare on the shelf is cheapest of all; on a long span the 800G drops to 400G.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit: js } = require('../scripts/lib/js-literal');

const BASE = "ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;S.lvl=4;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');" +
  "ACT.launchBB({city:'fra'});S.pops.fra.rgen=2;ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buildPop({city:'ams'});S.pops.ams.rgen=2;compute();" +
  "ACT.opsHire({id:'kevin'});S.ops.floor=0;closeModal()";
// A fiber Frankfurt–Amsterdam lit with `ch`, `km` long, running at `hot` of what it carries.
function game(t, { ch = ['zr4'], km = 450, hot = 0.95, sys = 'lite', p = {}, cap, pre = '' } = {}) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE);
  h.ev(`${pre}S.links.push({id:'f',a:'fra',b:'ams',kind:'df',sys:${js(sys)},ch:${js(ch)},km:${km},sub:false,ready:0,cut:0,mo:1,trench:'f'});compute();R.load.f=dfCap(S.links.at(-1))*${hot}`);
  h.ev(`S.ops.on.optics=true;S.ops.p.optics=${js(p)};${cap === undefined ? '' : `S.ops.cap.optics=${cap};`}opsDay(S.day)`);
  return h;
}
const lit = (ev) => JSON.parse(ev("JSON.stringify(S.links.find(l=>l.id==='f').ch)"));

test('#509 a spare on the shelf is cheaper than buying new', (t) => {
  const { ev, errors } = game(t, { pre: 'S.spares={zr4:1};' });
  assert.deepEqual(lit(ev), ['zr4', 'zr4']);
  assert.equal(ev('S.spares.zr4'), 0);
  assert.deepEqual(errors, []);
});

test('#509 the cheapest per Gbps it can afford: under the budget for an 800G, a 400G', (t) => {
  const { ev, errors } = game(t, { cap: 50000, pre: 'S.ops.spent.optics=35000;' });
  assert.deepEqual(lit(ev), ['zr4', 'zr4']);
  assert.deepEqual(errors, []);
});

})();

// ─── intern-personas ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The three interns run the same orders the same way, at the same salary; each is better at one part of the job.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const BASE = "ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0;S.lvl=6;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');" +
  "ACT.launchBB({city:'fra'});S.pops.fra.rgen=1;ACT.buyTransit({city:'fra',net:'cog',tier:1});compute()";
function game(t, id, extra) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE);
  if (extra) h.ev(extra);
  h.ev(`ACT.opsHire({id:'${id}'});S.ops.floor=0;S.ops.cap={};closeModal()`);
  return h;
}

test('the same salary, and each says what they are best at, in the hiring list and once hired', t => {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE);
  assert.ok(h.ev("Object.values(INTERNS).every(I=>I.g)"));
  h.dom.window.innerWidth = 360;
  h.ev('opsModal()');
  const txt = h.ev("document.getElementById('modalCard').textContent");
  for (const s of [/Best at peering/, /Best at maintenance/, /Best at planning ahead/]) assert.match(txt, s);
  assert.equal(h.ev("document.querySelectorAll('#modalCard [data-act=opsHire]').length"), 3);
  assert.equal(h.ev("[...document.querySelectorAll('#modalCard [data-act=opsHire]')].every(b=>b.textContent.includes(fmt$(INTERN_MO)))"), true, 'one salary for all');
  h.ev("ACT.opsHire({id:'tracy'})");
  assert.match(h.ev("document.getElementById('modalCard').textContent"), /Best at planning ahead/);
  assert.deepEqual(h.errors, []);
});

test('Kevin never fat-fingers, even on the unluckiest roll', t => {
  for (const [id, want] of [['kevin', false], ['annie', true], ['tracy', true]]) {
    const { ev, errors } = game(t, id);
    ev("S.rules=makeRules('bgp');window.__r=Math.random;Math.random=()=>0;opsDay(S.day);Math.random=__r");
    assert.equal(ev('S.ops.log.some(e=>e.f!==undefined)'), want, id);
    assert.deepEqual(errors, []);
  }
});

})();

// ─── intern-router-model ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The intern standardizes routers on a chosen model within the budget, and every setting in the Ops sheet is a list.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Frankfurt (one router, broadband), Amsterdam (two routers, broadband) and Paris (one router, nothing on it yet),
// all on the Edge Lord 400. Change Freeze: no fat fingers.
const BASE = "ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;S.lvl=3;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');" +
  "ACT.launchBB({city:'fra'});S.pops.fra.rgen=1;ACT.buyTransit({city:'fra',net:'cog',tier:1});" +
  "for(const c of ['ams','par'])ACT.buildPop({city:c});ACT.launchBB({city:'ams'});S.pops.ams.rgen=1;S.pops.ams.routers=2;S.pops.par.rgen=1;compute();" +
  "ACT.opsHire({id:'kevin'});S.ops.floor=0;closeModal()";
const MODEL = "RG.findIndex(r=>r.n==='Arrrhipster 7800R')";
function game(t) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE);
  return h;
}
const gens = ev => JSON.parse(ev("JSON.stringify(['fra','ams','par'].map(c=>S.pops[c].rgen))"));

test('a chosen model: every POP on a smaller one is swapped to it, at the price of the swap, never as an outage', t => {
  const { ev, errors } = game(t);
  const m = ev(MODEL);
  assert.ok(m > 0 && ev(`rgOpen(${m})`), 'the model is unlocked at level 3');
  ev(`S.ops.on.routers=true;S.ops.p.routers={at:90,how:'auto',model:${m}};S.ops.cap.routers=0;compute();for(const c in R.nodeLoad)R.nodeLoad[c]=0`);
  const want = ev(`swapCost('ams',${m})+swapCost('par',${m})`), c0 = ev('S.cash');
  ev('opsDay(S.day)');
  assert.deepEqual(gens(ev), [1, m, m], 'Amsterdam (a second router) and Paris (no traffic yet) are swapped; Frankfurt has one busy router, so no');
  assert.equal(c0 - ev('S.cash'), want, 'the shift paid exactly what the two swaps cost');
  assert.equal(ev("S.inc.some(i=>i.type==='maint')"), false, 'no outage');
  assert.match(ev('opsLine(S.ops.log[0])'), /Amsterdam ⇧800G/);
  // Frankfurt gets its turn once it has a second router.
  ev('S.pops.fra.routers=2;S.day++;compute();opsDay(S.day)');
  assert.deepEqual(gens(ev), [m, m, m]);
  // Busy POPs on the chosen model get more routers, never a swap to another one.
  ev("S.ops.p.routers.how='swap';S.day++;compute();R.nodeLoad.ams=R.nodeCap.ams*0.95;opsDay(S.day)");
  assert.equal(ev('S.pops.ams.rgen'), m, 'no swap away from the chosen model');
  ev("S.ops.p.routers.how='add';S.day++;compute();R.nodeLoad.ams=R.nodeCap.ams*0.95;opsDay(S.day)");
  assert.equal(ev('S.pops.ams.routers'), 3, 'a busy POP gets a third router');
  assert.deepEqual(errors, []);
});

test('the setting is saved; an unknown model falls back to the next generation', t => {
  const { ev, errors } = game(t);
  const back = v => ev(`(()=>{const s=JSON.parse(JSON.stringify(S));s.ops.p.routers=${v};sanitize(s);return JSON.stringify(s.ops.p.routers);})()`);
  assert.deepEqual(JSON.parse(back(`{model:${ev(MODEL)}}`)), { model: ev(MODEL) });
  assert.deepEqual(JSON.parse(back('{model:999}')), {});
  assert.deepEqual(JSON.parse(back("{model:'7'}")), {});
  assert.deepEqual(JSON.parse(back('undefined')), {}, 'an old save without it');
  assert.equal(ev("opsP('routers','model')"), 'next');
  assert.deepEqual(errors, []);
});

})();

// ─── optical-team-modernize ────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The optical team's "Modernize optics" order: every lit fiber moved onto newer optics even with room to spare, the
// chosen model or the fastest that reaches, smallest first, hitless, the old optics on the spares shelf.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Frankfurt–Amsterdam on a ROADMaster with 10×400ZR+ and plenty of free channels, barely used. Level 6: every optic but
// the 3.2T unlocked. Change Freeze: no fat fingers.
const BASE = "ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0;S.lvl=6;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');" +
  "ACT.buildPop({city:'ams'});for(const c of ['fra','ams']){S.pops[c].rgen=mainRG(3);S.pops[c].routers=2;}ACT.launchBB({city:'ams'});" +
  "S.links=[{id:'f',a:'fra',b:'ams',kind:'df',own:true,sys:'roadm',ch:Array(10).fill('zr4'),km:450,trench:'t1',ready:0,cut:0,mo:1,pairs:1}];compute();" +
  "S.ops.floor=0;ACT.optxHire({size:'m'});closeModal();S.ops.cap.optmod=0";
function game(t) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE);
  return h;
}
const teamDay = ev => ev('dayGo(optxRun(S.day),(g,v)=>g.next(v))');
const ch = ev => ev("S.links[0].ch.slice().sort().join()");

test('modernize: the fastest that reaches replaces every smaller optic, room to spare or not, at the price of the clicks', t => {
  const { ev, errors } = game(t);
  assert.ok(ev("freeCh(S.links[0])") > 0 && ev("(R.load.f||0)<dfCap(S.links[0])*0.5"), 'a fiber with room and little traffic');
  // Not switched on: nothing.
  teamDay(ev);
  assert.equal(ch(ev), Array(10).fill('zr4').join());
  const best = ev("Object.keys(OPT).filter(o=>!chWhy(S.links[0],o)).sort((a,b)=>optG(b,S.links[0])-optG(a,S.links[0]))[0]");
  assert.equal(best, 'tp16', 'at level 6 on a ROADM, the 1.6T is the fastest that reaches');
  const want = ev("opticCountCost(S.links[0],'tp16',10)"), c0 = ev('S.cash'), cap0 = ev('dfCap(S.links[0])');
  ev('S.ops.on.optmod=true');
  teamDay(ev);
  assert.equal(ch(ev), Array(10).fill('tp16').join(), 'every 400ZR+ swapped, channel for channel');
  assert.equal(c0 - ev('S.cash'), want, 'exactly what the optic buttons cost');
  assert.ok(ev('dfCap(S.links[0])') > cap0);
  assert.equal(ev('S.spares.zr4'), 10, 'the old optics went on the shelf');
  assert.equal(ev('S.links[0].eqDown>S.day'), false, 'no outage');
  assert.match(ev('optxLine(S.optx.log[0])'), /swapped 10 optics for bigger ones/);
  // Nothing smaller left: the next night does nothing.
  const c1 = ev('S.cash');
  ev('S.day++');teamDay(ev);
  assert.equal(ev('S.cash'), c1);
  assert.deepEqual(errors, []);
});

test('modernize: a chosen model only where it carries more, within the budget; the intern never runs it', t => {
  const { ev, errors } = game(t);
  ev("S.ops.on.optmod=true;S.ops.p.optmod={to:'zr8'};S.links[0].ch=['zr4','zr4','zr4','tp16'];compute()");
  // Budget for two 800ZR+ this month.
  ev("S.ops.cap.optmod=OPS_CAPS.find(v=>v>=2*optCost('zr8')&&v<3*optCost('zr8'))||0");
  const cap = ev('S.ops.cap.optmod');
  teamDay(ev);
  const got = ev("S.links[0].ch.filter(k=>k==='zr8').length");
  assert.equal(cap, 50000);
  assert.ok(got >= 1 && got * ev("optCost('zr8')") <= cap, 'as many as the budget pays for');
  assert.equal(ev("S.links[0].ch.filter(k=>k==='tp16').length"), 1, 'a 1.6T is never swapped down to an 800ZR+');
  ev("S.ops.cap.optmod=0;S.day++");teamDay(ev);
  assert.equal(ch(ev), 'tp16,zr8,zr8,zr8', 'the rest the next night, on a budget with no limit');
  // A model smaller than everything lit does nothing.
  ev("S.ops.p.optmod={to:'zr4'};S.day++");const c0 = ev('S.cash');teamDay(ev);
  assert.equal(ev('S.cash'), c0, 'nothing swapped down');
  assert.equal(ch(ev), 'tp16,zr8,zr8,zr8');
  // Team only: without the team the order does not run, and the intern's panel does not offer it.
  assert.equal(ev("OPSK.optmod.only===1&&OPSK.optmod.team===1"), true);
  ev("ACT.opsHire({id:'annie'});closeModal()");
  assert.equal(ev("OPS.filter(d=>opsShow(d)&&opsMine(d.k)).some(d=>d.k==='optmod')"), false);
  // The setting offers 'the fastest' and every optic unlocked now, smallest first.
  assert.deepEqual(JSON.parse(ev("JSON.stringify(opsOpts('optmod','to'))")), ['best', ...JSON.parse(ev("JSON.stringify(Object.keys(OPT).filter(o=>techOk('opt',o,OPT[o].lvl)).sort((a,b)=>OPT[a].g-OPT[b].g))"))]);
  assert.equal(JSON.parse(ev("JSON.stringify(opsOpts('optmod','to'))"))[1], 'zr4', 'smallest first');
  // A save with a bad setting falls back to the fastest.
  ev("S.ops.p.optmod={to:'warp9'};sanitize(S)");
  assert.equal(ev("opsP('optmod','to')"), 'best');
  assert.deepEqual(errors, []);
});

})();

// ─── standing-orders ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// A small network with a hired intern, every order off, no cash floor and no fat fingers (Change Freeze).
const BASE = "ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;S.lvl=3;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');" +
  "ACT.launchBB({city:'fra'});S.pops.fra.bb.d=300;S.pops.fra.rgen=1;ACT.buyTransit({city:'fra',net:'cog',tier:1});compute()";
function game(t, extra = '') {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE);
  if (extra) h.ev(extra);
  return h;
}
const hire = ev => ev("ACT.opsHire({id:'kevin'});S.ops.floor=0;closeModal()");
const on = (ev, k, p = {}, cap) => ev(`S.ops.on.${k}=true;S.ops.p.${k}=${lit(p)};${cap === undefined ? '' : `S.ops.cap.${k}=${cap};`}`);
const shift = ev => ev('opsDay(S.day)');
const cash = ev => ev('S.cash');
// The same game twice: the intern's shift in one, the player's own clicks in the other. Both must cost the same and end the same.
function twins(t, extra, order, manual, pick) {
  const A = game(t), B = game(t);
  // Hire first: hiring recomputes, which would wipe any routing state the case stages.
  hire(A.ev); hire(B.ev);
  if (extra) { A.ev(extra); B.ev(extra); }
  order(A.ev);
  const a0 = cash(A.ev); shift(A.ev); const a1 = cash(A.ev);
  const b0 = cash(B.ev); B.ev(manual); const b1 = cash(B.ev);
  assert.ok(a0 - a1 > 0, 'the order did some paid work');
  assert.equal(a0 - a1, b0 - b1, 'the shift cost exactly what the clicks cost');
  if (pick) assert.equal(A.ev(pick), B.ev(pick), 'and left the network the same');
  assert.deepEqual(A.errors, []); assert.deepEqual(B.errors, []);
  return A;
}

test('a new game has no intern and every order off; nothing runs and no random numbers are drawn', t => {
  const { ev, errors } = game(t);
  assert.equal(ev('S.ops.intern'), null);
  assert.equal(ev('Object.values(S.ops.on).some(Boolean)'), false);
  ev("for(const k in S.ops.on)S.ops.on[k]=true");
  const r = ev('window.__n=0;window.__r=Math.random;Math.random=()=>{__n++;return __r()};const s=JSON.stringify(S);opsDay(S.day);Math.random=__r;s===JSON.stringify(S)&&__n===0');
  assert.equal(r, true, 'no intern: orders never run, even switched on');
  assert.deepEqual(errors, []);
});

test('the intern is hired from customer level 2 (or with gates open), costs a monthly salary, and can be let go', t => {
  const { ev, errors } = game(t);
  ev("S.lvl=1;ACT.opsHire({id:'kevin'})");
  assert.equal(ev('S.ops.intern'), null, 'level 1: not yet');
  ev("S.rules=makeRules('sandbox');S.rules.preset='freeze';ACT.opsHire({id:'annie'})");
  assert.equal(ev('S.ops.intern'), 'annie', 'gates open');
  ev("S.ops.intern=null;S.rules=makeRules('freeze');S.lvl=2;compute()");
  const mo = ev('R.costMo'), c0 = cash(ev);
  ev("ACT.opsHire({id:'tracy'})");
  assert.equal(ev('S.ops.intern'), 'tracy');
  assert.equal(c0 - cash(ev), ev('INTERN_MO'), 'first month up front');
  assert.equal(ev('R.costMo') - mo, ev('INTERN_MO'), 'then a monthly salary');
  ev("ACT.opsFire();ACT.opsFire()");
  assert.equal(ev('S.ops.intern'), null);
  assert.deepEqual(errors, []);
});

test('transit headroom adds a LAG member, exactly as the + member button would', t => {
  const A = twins(t, "S.transit[0].hist=[60,80,70]",
    ev => on(ev, 'transit', { x: 1.5 }),
    "ACT.lagT({id:S.transit[0].id,d:1})", "JSON.stringify(S.transit.map(t=>[t.net,t.tier,t.n||1]))");
  assert.match(A.ev('opsEntry(S.ops.log[0])'), /Kevin topped up transit in Frankfurt \+1×100G/);
});

test('transit headroom buys a new port from a chosen provider and stops at the multiple', t => {
  const A = twins(t, "S.transit[0].hist=[100]",
    ev => on(ev, 'transit', { x: 2, prov: 'ntt' }),
    "ACT.buyTransit({city:'fra',net:'ntt',tier:1})", "JSON.stringify(S.transit.map(t=>[t.net,t.tier,t.n||1]))");
  assert.ok(A.ev("S.transit.reduce((a,t)=>a+lagCap(PORT[t.tier].g,t.n),0)") >= 200);
});

test('routers: add one above the load level, as Add router would', t => {
  twins(t, "R.nodeLoad.fra=R.nodeCap.fra*0.85",
    ev => on(ev, 'routers', { at: 80, how: 'add' }),
    "ACT.addRouter({city:'fra'})", 'S.pops.fra.routers');
});

test('caches: free boxes only once the network sends enough traffic locally', t => {
  const { ev, errors } = game(t);
  hire(ev);
  const best = ev("NETS.filter(n=>n.cache&&(R.demTo[n.id]||0)>=n.cache.min).map(n=>(R.cityDem.fra||0)*NSH[n.id]).sort((a,b)=>b-a)[0]||0");
  assert.ok(best > 0, 'some network qualifies for a cache in this game');
  on(ev, 'caches', { g: 50 });
  if (best < 50) { shift(ev); assert.equal(ev('S.caches.length'), 0, 'below the threshold: nothing'); }
  on(ev, 'caches', { g: 1 });
  const c0 = cash(ev);
  shift(ev);
  const want = JSON.parse(ev("JSON.stringify(utilityCaches('fra'))"));
  assert.ok(ev('S.caches.length') > 0);
  assert.equal(want.add.filter(x => ev(`(R.cityDem.fra||0)*NSH['${x.net}']`) >= 1).length, 0, 'every eligible box is in');
  assert.equal(cash(ev), c0, 'caches are free to rack');
  assert.deepEqual(errors, []);
});

test('IX: weekly route servers and every willing peer, the same as the #192 batch', t => {
  const A = game(t, "ACT.buyIx({city:'fra',tier:0,signed:true});ACT.buyIx({city:'ams',tier:0})"), B = game(t, "ACT.buyIx({city:'fra',tier:0,signed:true});ACT.buyIx({city:'ams',tier:0})");
  hire(A.ev); on(A.ev, 'ix');
  A.ev('S.day=13');shift(A.ev);
  assert.equal(A.ev('Object.keys(S.rs).length'), 0, 'not on a weekday the intern skips');
  A.ev('S.day=14');shift(A.ev);
  B.ev('ACT.utilityRouteServers();ACT.utilityPeers()');
  assert.equal(A.ev('JSON.stringify(S.rs)'), B.ev('JSON.stringify(S.rs)'));
  assert.equal(A.ev('JSON.stringify(Object.keys(S.peers).sort())'), B.ev('JSON.stringify(Object.keys(S.peers).sort())'));
  assert.equal(A.ev('utilityPeers().reduce((n,r)=>n+r.requests.length,0)'), 0);
  assert.deepEqual(A.errors, []);
});

test('PNI: weekly, big enough networks only, paid peering left out by default, at each network\'s own size and lead time', t => {
  const { ev, errors } = game(t, "ACT.buildPop({city:'ams'});S.pops.ams.rgen=1;compute()");
  hire(ev); on(ev, 'pni', { g: 5, tier: 1 }, 0);
  ev('S.day=17;S.pops.fra.bb.d=3000;S.pops.ams.bb={d:3000};compute()');
  const plan = JSON.parse(ev("JSON.stringify(pniBatch(null,1).orders.filter(q=>pniVal(q.net,q.city).want>=5&&(NET[q.net].pol!=='paid'||paidFree(NET[q.net]))).map(q=>({k:q.city+q.net,cost:q.cost,tier:q.tier,big:pniBig(q.net)})))"));
  assert.ok(plan.length > 0);
  const c0 = cash(ev);
  shift(ev);
  const got = JSON.parse(ev('JSON.stringify(S.pni.map(p=>({k:p.city+p.net,tier:p.tier,ready:p.ready})))'));
  assert.deepEqual(got.map(p => p.k).sort(), plan.map(p => p.k).sort());
  // Lead times are each network's own (pniLead), quick here under Change Freeze.
  for (const p of plan) { const g = got.find(x => x.k === p.k); assert.equal(g.tier, p.tier); assert.ok(g.ready > 17 && g.ready <= 17 + ev(p.big ? 'leadDays(365)' : 'leadDays(42)'), p.k); }
  assert.equal(c0 - cash(ev), plan.reduce((a, p) => a + p.cost, 0), 'the same setup fees as the bulk order');
  assert.equal(ev("S.pni.some(p=>NET[p.net].pol==='paid'&&!paidFree(NET[p.net]))"), false);
  assert.deepEqual(errors, []);
});

// #544: the Size setting stopped at 400G, so on a big network every new PNI climbed through each upgrade, full for months.
test('PNI: the size goes up to the biggest port on sale, and new PNIs start there', t => {
  const { ev, errors } = game(t, "ACT.buildPop({city:'ams'});S.pops.ams.rgen=1;compute()");
  hire(ev);
  const top = ev('PORT.length-1');
  assert.equal(ev("opsOpts('pni','tier').includes(PORT.length-1)"), false, 'not offered before a router can take it');
  const rg = ev('RG.findIndex(r=>r.maxP>=PORT.length-1)');
  ev(`S.lvl=LEVELS.length;S.pops.fra.rgen=S.pops.ams.rgen=${rg};S.pops.fra.routers=S.pops.ams.routers=2;compute()`);
  assert.equal(ev("opsOpts('pni','tier').at(-1)"), top, 'the biggest port is the last choice');
  ev(`ACT.opsParam({k:'pni',p:'tier',v:opsOpts('pni','tier').indexOf(${top})})`);
  assert.equal(ev("opsP('pni','tier')"), top);
  on(ev, 'pni', { g: 5, tier: top }, 0);
  ev('S.day=17;S.pops.fra.bb.d=3000;S.pops.ams.bb={d:3000};compute()');
  shift(ev);
  assert.ok(ev('S.pni.length') > 0, 'the intern ordered PNIs');
  assert.equal(ev(`S.pni.every(p=>p.tier===${top})`), true, 'every one at the chosen size');
  assert.deepEqual(errors, []);
});

test('repairs: rush what has a price, as the Rush repair button would', t => {
  twins(t, "S.links=[{id:'f',a:'fra',b:'ams',kind:'df',sys:'lite',ch:['zr4'],km:450,sub:false,ready:0,cut:0,eqDown:10,mo:1}];S.inc=[{id:'amp',type:'amp',ref:'f',until:10,cost:3000,msg:'amp'}];S.pops.ams={day:0,bb:null,boost:0,down:0,routers:1,gen:false}",
    ev => on(ev, 'repair'), "ACT.fixInc({id:'amp'})", 'S.inc.length');
});

test('optics: light hot fiber with the optic already in it, at the #177 batch price', t => {
  const extra = "ACT.buildPop({city:'ams'});S.pops.ams.rgen=1;S.links.push({id:'f',a:'fra',b:'ams',kind:'df',sys:'lite',ch:['zr4'],km:450,sub:false,ready:0,cut:0,mo:1,trench:'f'});compute();R.load.f=dfCap(S.links.at(-1))*0.95";
  const A = twins(t, extra, ev => on(ev, 'optics', { at: 70 }),
    "ACT.setChCount({id:'f',o:'zr4',n:2})", "JSON.stringify(S.links.find(l=>l.id==='f').ch)");
  assert.equal(A.ev("S.links.find(l=>l.id==='f').ch.length"), 2, 'one more channel brings the fiber under the level');
});

test('decommission: smaller parallel waves go once the bigger link has room, never one a customer needs', t => {
  const { ev, errors } = game(t, "ACT.buildPop({city:'ams'});S.pops.ams.rgen=1;for(const [id,tier] of [['w1',0],['w2',0],['big',2]])S.links.push({id,a:'fra',b:'ams',kind:'wave',tier,km:450,sub:false,cut:0,mo:100,trench:id});compute()");
  hire(ev); on(ev, 'decom', { keep: true });
  ev("R.load={w1:1,w2:1,big:10}");
  shift(ev);
  assert.deepEqual(JSON.parse(ev("JSON.stringify(S.links.map(l=>l.id).sort())")), ['big', 'w1'], 'one small wave kept as a spare');
  on(ev, 'decom', { keep: false });
  ev("S.biz.push({id:'c',name:'C',type:'l2vpn',city:'fra',city2:'ams',bw:1,rate:1,reqs:['diverse'],mood:100,since:0});R.load={w1:1,big:10}");
  shift(ev);
  assert.ok(ev("S.links.some(l=>l.id==='w1')"), 'a diverse-path customer still needs it');
  ev("S.biz=[];R.load={w1:1,big:10}");
  shift(ev);
  assert.deepEqual(JSON.parse(ev("JSON.stringify(S.links.map(l=>l.id))")), ['big']);
  assert.deepEqual(errors, []);
});

test('the monthly budget cap and the cash floor stop the intern; a new month resets the budget', t => {
  const { ev, errors } = game(t);
  hire(ev); ev('S.transit[0].hist=[600]'); on(ev, 'transit', { x: 3 }, 10000);
  const c0 = cash(ev);
  shift(ev);
  const spent = c0 - cash(ev);
  assert.ok(spent > 0 && spent <= 10000, 'some work, never over the cap');
  assert.equal(ev('S.ops.spent.transit'), spent);
  assert.match(ev('opsEntry(S.ops.log[0])'), /stopped at the budget for Keep transit headroom/);
  const c1 = cash(ev);
  shift(ev);
  assert.equal(cash(ev), c1, 'the same month: nothing more');
  // The next step (four 100G members to 400G, $16k) never fits a $10k month; the budget still starts again.
  ev('S.day+=monLen(S.day);S.ops.cap.transit=50000');
  shift(ev);
  assert.ok(cash(ev) < c1, 'a new month, a new budget');
  assert.equal(ev('S.ops.spent.transit'), c1 - cash(ev), 'counted from zero');
  ev("S.ops.cap.transit=0;S.ops.floor=1e6;S.cash=1e6+500;S.transit[0].hist=[1e5]");
  const c2 = cash(ev);
  shift(ev);
  assert.equal(cash(ev), c2, 'the cash floor holds even without a cap');
  assert.deepEqual(errors, []);
});

test('pause: an order switched off does nothing, and per-POP switches leave a city alone', t => {
  const { ev, errors } = game(t, "ACT.buildPop({city:'ams'});ACT.buyTransit({city:'ams',net:'cog',tier:1});for(const t of S.transit)t.hist=[90]");
  hire(ev); on(ev, 'transit', { x: 2 });
  ev("ACT.opsToggle({k:'transit'})");
  const s0 = ev('JSON.stringify(S.transit)');
  shift(ev);
  assert.equal(ev('JSON.stringify(S.transit)'), s0);
  ev("ACT.opsToggle({k:'transit'});ACT.opsPop({k:'transit',city:'ams'});closeModal()");
  shift(ev);
  assert.ok(ev("(S.transit.find(t=>t.city==='fra').n||1)") > 1, 'Frankfurt topped up');
  assert.equal(ev("(S.transit.find(t=>t.city==='ams').n||1)"), 1, 'Amsterdam left alone');
  assert.deepEqual(errors, []);
});

test('the shift runs inside dayTick, respects a stopped clock, batches its work and recomputes once', t => {
  const { ev, errors } = game(t, "S.transit[0].hist=[60,80,70]");
  hire(ev); on(ev, 'transit', { x: 1.5 }); on(ev, 'caches', { g: 1 });
  const n = ev("window.__c=compute;window.__n=0;compute=()=>{__n++;return __c()};opsDay(S.day);compute=__c;__n");
  assert.equal(n, 1, 'one recompute for the whole shift');
  const d = ev('S.day');
  ev('dayTick()');
  assert.equal(ev('S.ops.log[0].d'), d + 1);
  ev("S.rules.clock=false;const before=JSON.stringify(S.ops);dayTick();window.__same=before===JSON.stringify(S.ops)");
  assert.equal(ev('__same'), true, 'no clock, no shift');
  assert.deepEqual(errors, []);
});

test('fat fingers: never under Change Freeze, rare and harmless in On-call and BGP at 3 a.m.', t => {
  const { ev, errors } = game(t);
  // Kevin never fat-fingers anything: Annie does, now and then.
  ev("ACT.opsHire({id:'annie'});S.ops.floor=0;closeModal()");
  ev('window.__r=Math.random;Math.random=()=>0');
  for (let i = 0; i < 50; i++) shift(ev);
  assert.equal(ev('S.ops.log.some(e=>e.f!==undefined)'), false, 'Change Freeze: never, even on the unluckiest roll');
  for (const p of ['oncall', 'bgp']) {
    ev(`S.rules=makeRules('${p}');S.ops.log=[]`);
    const c0 = cash(ev), links = ev('S.links.length'), pops = ev('Object.keys(S.pops).length');
    shift(ev);
    assert.equal(ev('S.ops.log[0].f!==undefined'), true, p);
    assert.ok(c0 - cash(ev) <= 20000, 'costs a little at most');
    assert.equal(ev('S.links.length'), links); assert.equal(ev('Object.keys(S.pops).length'), pops);
  }
  ev('Math.random=__r');
  assert.ok(ev("OPS_FF_RATE.oncall<0.01&&OPS_FF_RATE.bgp<0.02"), 'rare');
  assert.deepEqual(errors, []);
});

test('a new POP from the template costs exactly the clicks it replaces', t => {
  const A = game(t), B = game(t);
  hire(A.ev); hire(B.ev);
  const q = JSON.parse(A.ev("JSON.stringify(opsTplQuote('ams'))"));
  assert.ok(q.net && q.ix && q.kit);
  const a0 = cash(A.ev); A.ev("ACT.opsNewPop({city:'ams'})"); const a1 = cash(A.ev);
  const b0 = cash(B.ev);
  B.ev(`ACT.buildPop({city:'ams'});ACT.launchBB({city:'ams'});ACT.buyTransit({city:'ams',net:'${q.net}',tier:0});ACT.buyIx({city:'ams',tier:0});ACT.utilityKit({city:'ams',cost:utilityKit('ams').cost})`);
  assert.equal(a0 - a1, q.cost, 'the quoted price');
  assert.equal(a0 - a1, b0 - cash(B.ev), 'the same as clicking it');
  assert.equal(A.ev('JSON.stringify([S.pops.ams.gen,S.pops.ams.site2,S.pops.ams.routers,!!S.pops.ams.bb,S.ixp.ams])'), B.ev('JSON.stringify([S.pops.ams.gen,S.pops.ams.site2,S.pops.ams.routers,!!S.pops.ams.bb,S.ixp.ams])'));
  A.ev('S.cash=10');A.ev("ACT.opsNewPop({city:'lon'})");
  assert.equal(A.ev('!!S.pops.lon'), false, 'all or nothing on the price');
  assert.deepEqual(A.errors, []); assert.deepEqual(B.errors, []);
});

test('saves: old saves load with no intern and everything off, settings survive a reload, junk is repaired', t => {
  const { ev, errors } = game(t);
  ev("delete S.ops;S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.ops.intern'), null);
  assert.equal(ev('Object.values(S.ops.on).some(Boolean)'), false);
  hire(ev);
  ev("on=1;S.ops.on.pni=true;S.ops.p.pni={g:50,tier:2,paid:true};S.ops.cap.pni=1e6;S.ops.skip.fra=['caches'];save();S=migrate(JSON.parse(slotRaw(UI.slot)))");
  assert.equal(ev("S.ops.intern==='kevin'&&S.ops.on.pni&&S.ops.p.pni.tier===2&&S.ops.cap.pni===1e6&&S.ops.skip.fra[0]==='caches'"), true);
  ev(`S.ops={intern:'mallory',on:{transit:'yes',hack:true},p:{transit:{x:99,prov:'nobody'}},cap:{transit:-5},spent:{transit:'lots'},skip:{atlantis:['transit'],fra:['ix','transit']},
    log:[{d:1,i:'kevin',r:[['transit',2,['fra +1×100G','<img>']],['evil',1,[]]],f:99,c:'fra'},'junk'],floor:3,tpl:{bb:'no'}};S=migrate(S)`);
  assert.equal(ev('S.ops.intern'), null);
  assert.equal(ev("S.ops.on.transit===false&&!('hack' in S.ops.on)"), true);
  assert.equal(ev("opsP('transit','x')===1.5&&opsP('transit','prov')==='cheap'&&opsCap('transit')===50000&&S.ops.spent.transit===0"), true);
  assert.equal(ev("JSON.stringify(S.ops.skip)"), '{"fra":["transit"]}');
  assert.equal(ev("JSON.stringify(S.ops.log)"), '[{"d":1,"i":"kevin","r":[["transit",2,["fra +1×100G"]]]}]');
  assert.equal(ev('S.ops.floor===50000&&S.ops.tpl.bb===true'), true);
  ev(`S.ops.wk={w:3,i:'kevin',n:{sales:2,evil:9,transit:'x',repair:2},wh:{transit:['fra +1×100G','<b>']},up:-5,mo:'a',rev:41000,ff:99};S.ops.rep={i:'mallory'};S=migrate(S)`);
  assert.equal(ev("JSON.stringify(S.ops.wk)"), '{"w":3,"i":"kevin","n":{"repair":2},"wh":{"transit":["fra +1×100G"]},"up":0,"mo":0,"ff":7}', 'the retired sales order\'s tally goes');
  assert.equal(ev('S.ops.rep'), null);
  assert.deepEqual(errors, []);
});

test('transit never comes from a provider that breaks a promise: no-Cogentle customers, bank covenants, the Spat', t => {
  const { ev, errors } = game(t, "S.transit=[];ACT.buyTransit({city:'fra',net:'lvl',tier:0});compute();S.transit[0].hist=Array(30).fill(200)");
  hire(ev); on(ev, 'transit', { x: 1.5 });
  assert.equal(ev("cheapestTransit('fra').id"), 'cog', 'Cogentle is the cheapest here, so it would be the pick');
  ev("S.biz.push({id:'b1',city:'fra',name:'X',type:'dia',bw:1,rate:100,mood:100,since:S.day,reqs:['nocog']})");
  assert.equal(ev("reqOk(S.biz[0])"), true);
  shift(ev);
  assert.ok(ev('S.transit.length') > 1 || ev('S.transit[0].n') > 1, 'the intern still topped up');
  assert.equal(ev("S.transit.some(t=>t.net==='cog')"), false);
  assert.equal(ev("reqOk(S.biz[0])"), true, 'the customer still gets what they signed for');
  ev("S.ops.p.transit={x:1.5,prov:'cog'}");
  assert.notEqual(ev("opsProv('fra').id"), 'cog', 'even when the player picked Cogentle');
  assert.notEqual(ev("opsTplQuote('ams').net"), 'cog', 'and the new-POP template too');
  // A bank covenant says the same.
  ev("S.biz=[];S.loans=[{bank:'db',covs:['nocog'],pay:1,bal:1}]");
  assert.notEqual(ev("cheapestTransit('fra').id"), 'cog');
  // Cogentle is not speaking to Goggle: the Spat scenario, or a de-peering.
  ev("S.loans=[]");
  assert.equal(ev("cheapestTransit('fra').id"), 'cog');
  ev("S.ev.depeer=S.day+5");
  assert.notEqual(ev("cheapestTransit('fra').id"), 'cog');
  ev("S.ev.depeer=0;S.scn={id:'spat',rules:{spat:true}}");
  assert.notEqual(ev("cheapestTransit('fra').id"), 'cog');
  // Two upstreams: once met, never undone (adding is fine; the order never removes).
  ev("S.scn=null;S.biz=[{id:'b2',city:'fra',name:'Y',type:'dia',bw:1,rate:1,mood:100,since:0,reqs:['twoup']}]");
  assert.ok(ev("cheapestTransit('fra')"));
  ev("S.transit=[]");
  assert.equal(ev("cheapestTransit('fra')"), undefined, 'a lone first upstream would break "two upstreams"');
  assert.deepEqual(errors, []);
});

test('decommission sees the traffic of a customer the sales desk signed the same day', t => {
  const { ev, errors } = game(t, "S.pops.fra.bb.d=30;ACT.buildPop({city:'ams'});S.pops.ams.rgen=1;for(const [id,tier,tr] of [['big',2,'T1'],['s1',1,'T2'],['s2',1,'T3']])S.links.push({id,a:'fra',b:'ams',kind:'wave',tier,km:400,sub:false,cut:0,mo:1000,trench:tr});compute()");
  hire(ev); on(ev, 'decom', { keep: false });
  ev("ACT.salesHire({id:'eng'});S.slAuto.on=true;closeModal();S.offers=[{id:'o1',city:'fra',city2:'ams',name:'Bulk Co',type:'l2vpn',bw:450,rate:20,reqs:[],exp:S.day+20}]");
  ev('slAutoDay(S.day)'); shift(ev);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.biz.map(b=>b.id))')).length, 1, 'signed');
  assert.equal(ev('S.links.length'), 3, 'its 450G needs every wave, so none goes');
  ev('compute()');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(bizWhy(S.biz[0]))')), []);
  assert.deepEqual(errors, []);
});

test('per-POP exceptions go with the POP: on decommission, and in a save that lost it', t => {
  const { ev, errors } = game(t, "ACT.buildPop({city:'ams'});ACT.buildPop({city:'lon'});compute()");
  hire(ev);
  ev("ACT.opsPop({k:'transit',city:'ams'});ACT.opsPop({k:'caches',city:'lon'});closeModal()");
  ev("decommission(['ams'])");
  assert.equal(ev('JSON.stringify(S.ops.skip)'), '{"lon":["caches"]}');
  ev("ACT.buildPop({city:'ams'});closeModal()");
  assert.equal(ev("opsHere('transit','ams')"), true, 'a rebuilt POP starts with every order on');
  ev("S.ops.skip.par=['transit'];S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('JSON.stringify(S.ops.skip)'), '{"lon":["caches"]}', 'no POP in Paris: its exception is dropped on load');
  assert.deepEqual(errors, []);
});

test('one order that throws is paused and noted; the rest of the shift and the day still run', t => {
  const { ev, errors } = game(t, "S.transit[0].hist=[60,80,70]");
  hire(ev); on(ev, 'repair'); on(ev, 'transit', { x: 1.5 });
  ev("window.__r=OPS_RUN.repair;OPS_RUN.repair=()=>{throw new Error('boom')};window.__e=console.error;console.error=()=>{}");
  const d = ev('S.day'), saves = ev("window.__s=0;window.__sv=save;save=()=>{__s++;return __sv()};S.day=29;dayTick();save=__sv;__s");
  ev("OPS_RUN.repair=__r;console.error=__e");
  assert.ok(d >= 0 && saves >= 1, 'dayTick reached the save on day 30');
  assert.equal(ev('S.ops.on.repair'), false, 'the broken order is paused');
  assert.ok(ev("(S.transit[0].n||1)") > 1, 'the next order still ran');
  assert.match(ev('opsEntry(S.ops.log[0])'), /got stuck on Rush repairs and paused it/);
  assert.deepEqual(errors, []);
});

test('#227 transit "Already connected" grows the providers you have, the smallest first, and never signs a new one', t => {
  const { ev, errors } = game(t, "ACT.buyTransit({city:'fra',net:'ntt',tier:1});compute()");
  hire(ev); on(ev, 'transit', { x: 1.5, prov: 'have' });
  const capOf = net => ev(`(()=>{const t=S.transit.find(x=>x.city==='fra'&&x.net==='${net}');return lagCap(PORT[t.tier].g,t.n)})()`);
  const c0 = capOf('cog'), n0 = capOf('ntt');
  assert.equal(c0, n0, 'two equal ports to start');
  ev('for(const t of S.transit)t.hist=[100]'); shift(ev);
  assert.equal(ev("JSON.stringify(S.transit.filter(t=>t.city==='fra').map(t=>t.net).sort())"), '["cog","ntt"]', 'no new provider');
  assert.ok(capOf('cog') > c0 && capOf('ntt') > n0, 'both grew, not just one');
  assert.equal(capOf('cog'), capOf('ntt'), 'evenly, smallest first');
  // a POP whose only upstream is not the cheapest never gets the cheapest added (Cheapest would buy Cogentle there)
  ev("ACT.buildPop({city:'ams'});S.pops.ams.rgen=1;ACT.launchBB({city:'ams'});ACT.buyTransit({city:'ams',net:'ntt',tier:1});compute()");
  assert.equal(ev("cheapestTransit('ams').id"), 'cog');
  ev("for(const t of S.transit)t.hist=[400]"); ev('S.day++'); shift(ev);
  assert.equal(ev("JSON.stringify(S.transit.filter(t=>t.city==='ams').map(t=>t.net))"), '["ntt"]');
  // the setting cycles through it, reads "Already connected" and survives a save
  ev("S.ops.p.transit.prov='cheap';ACT.opsParam({k:'transit',p:'prov'})");
  assert.equal(ev("opsP('transit','prov')"), 'have');
  assert.equal(ev("opsVal('transit','prov')"), 'Already connected');
  ev('S=migrate(JSON.parse(JSON.stringify(S)))');
  assert.equal(ev("opsP('transit','prov')"), 'have');
  assert.deepEqual(errors, []);
});

test('#244 the PNI order counts the traffic the PNI list shows at that POP, not what cache boxes there already serve', t => {
  const { ev, errors } = game(t, "ACT.buildPop({city:'ham'});for(const c of ['fra','ham']){S.pops[c].rgen=mainRG(4);S.pops[c].routers=6;if(!S.pops[c].bb)ACT.launchBB({city:c});S.pops[c].bb.d=CITY[c].P*0.9;}UI.pending={a:'fra',b:'ham'};ACT.buildLink({tier:3});closeModal();ACT.buyTransit({city:'fra',net:'cog',tier:3});ACT.buyTransit({city:'ham',net:'cog',tier:3});for(let i=0;i<6;i++)S.caches.push({id:'nfx'+i,city:'ham',net:'nfx'});compute()");
  // Hamburg's users want a lot from NetChill, but its cache boxes there serve most of it: little is left for a PNI
  const whole = ev("(R.cityDem.ham||0)*NSH.nfx"), here = ev("pniVal('nfx','ham').want");
  assert.ok(whole >= 10 && here < 10, `whole demand ${whole}, left for a PNI ${here}`);
  hire(ev); on(ev, 'pni', { g: 10, tier: 0 }, 0);
  ev('S.day=Math.ceil((S.day+1)/7)*7+3'); shift(ev);
  assert.equal(ev("S.pni.some(p=>p.city==='ham'&&p.net==='nfx')"), false, 'no NetChill PNI in Hamburg for 2-odd Gbps');
  // without the cache boxes all of it goes over transit, and the same order does buy the PNI
  ev("S.caches=S.caches.filter(x=>x.city!=='ham');compute()");
  assert.ok(ev("pniVal('nfx','ham').want") >= 10);
  ev('S.day+=7'); shift(ev);
  assert.equal(ev("S.pni.some(p=>p.city==='ham'&&p.net==='nfx')"), true, 'ordered once the traffic is really there');
  assert.deepEqual(errors, []);
});

test('#249 a city without a POP opens while the transit order is set to Already connected', t => {
  const { ev, dom, errors } = game(t, '');
  hire(ev); on(ev, 'transit', { x: 1.5, prov: 'have' });
  ev("selectCity('lon')");
  assert.match(dom.window.document.getElementById('panelBody').textContent, /London/);
  assert.equal(ev("opsProv('lon')&&opsProv('lon').id"), ev("cheapestTransit('lon')&&cheapestTransit('lon').id"), 'the quote uses the cheapest seller');
  assert.deepEqual(errors, []);
});
})();
