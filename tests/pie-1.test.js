// Pie in the Sky: rockets, the orbit network, its incidents, offers and globe. (part 1 of 3)
// One block per area, each in a function of its own so their names never clash.

// ─── pie-backhaul ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie in the Sky: backhaul. A POP with no fiber to the backbone sends all its own traffic up its pie dish and down at a
// landing dish on the backbone (src/game/80-simulation/35-pie-paths.js, rule O3). Seeded; state is set directly.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// A backbone London – New York – Auckland with transit in London and New York, full dishes with landing rights there, a
// full lasered Shortcrust, and Pitcairn (Adamstown): a POP of its own with broadband, no cable, and a dish.
const world = (ev, opt = {}) => {
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9");
  ev("for(const c of ['lon','nyc','akl','pcn'])if(!S.pops[c])ACT.buildPop({city:c});S.links=[];"
    + "S.links.push({id:'ln',a:'lon',b:'nyc',kind:'wave',tier:3,km:5818,sub:true,cable:'grace',cut:0,mo:1},{id:'na',a:'nyc',b:'akl',kind:'wave',tier:3,km:14200,sub:true,cut:0,mo:1});for(const c of ['lon','nyc'])ACT.buyTransit({city:c,net:'cog',tier:1});ACT.buyTransit({city:'akl',net:'sgt',tier:1})");
  ev(`ACT.pieFound();for(const c of ${JSON.stringify(opt.dishes || ['lon', 'nyc', 'akl', 'pcn'])}){ACT.pieDish({city:c});S.pie.lic[CITY[c].cc]={state:'ok',until:1e6};}for(const x of S.pie.dishes)x.ant=PIE_ANT_MAX`);
  ev(`S.pops.pcn.bb={d:${opt.d || 5}};S.pie.crusts.short.cohorts=[{n:CRUSTS.short.full,day:S.day,las:${opt.las !== false}}];compute()`);
};
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
const bh = (ev, c = 'pcn') => J(ev, `R.pie.bh.find(b=>b.city==='${c}')||null`);
const st = (ev, c = 'pcn') => ev(`R.pie.dish.find(d=>d.city==='${c}').st`);

test('Pitcairn with a dish reaches the backbone through orbit: all its traffic lands at Auckland', () => {
  const { ev, errors } = load();
  world(ev, { dishes: ['lon', 'nyc', 'akl'] });
  assert.equal(ev("sfOf(R,'pcn')"), 0, 'no dish: Pitcairn is cut off and served by nobody');
  ev("ACT.pieDish({city:'pcn'});S.pie.lic.PN={state:'ok',until:1e6};for(const x of S.pie.dishes)x.ant=PIE_ANT_MAX;compute()");
  assert.deepEqual(J(ev, 'R.pie.isl'), ['pcn'], 'still off the backbone');
  const b = bh(ev);
  assert.equal(b.land, 'akl', 'the fastest landing dish');
  assert.equal(b.las, true, 'Auckland is 5,300 km away: lasers');
  const km = ev("pieKm('pcn','akl')");
  assert.ok(Math.abs(b.ms - ev(`pieSkyMs(${km},CRUSTS.short.alt)`)) < 1e-9, `latency is the orbit path: ${b.ms} ms`);
  assert.ok(b.ms > 20 && b.ms < 30, `${b.ms} ms one way`);
  assert.equal(b.cap, ev("pieDishes().find(d=>d.city==='pcn').g"), 'capacity: the dish (nothing else uses it)');
  assert.ok(ev('R.citySrv.pcn/R.cityDem.pcn') > 0.95, `served ${ev('R.citySrv.pcn/R.cityDem.pcn')}`);
  assert.ok(Math.abs(b.g - ev('R.citySrv.pcn')) < 0.5, 'what it carries is what Pitcairn gets');
  // Every Gbps on the backhaul is Pitcairn's.
  assert.deepEqual(Object.keys(J(ev, "R.ef['pie:bh:pcn'].dst")), ['pcn']);
  assert.equal(st(ev), 'backhaul');
  assert.equal(st(ev, 'akl'), 'ok', 'the landing dish carries it');
  assert.ok(ev("R.pie.dish.find(d=>d.city==='akl').bh") > 4);
  assert.ok(ev('R.pie.load.pcn') > 0 && ev('R.pie.load.akl') > 0, 'load rings include backhaul');
  const f = J(ev, "R.pie.flows.find(f=>f.k==='b')");
  assert.deepEqual([f.id, f.city, f.dish], ['bh:pcn', 'pcn', 'akl']);
  assert.deepEqual(f.hops.map((h) => h.k), ['up', 'las', 'down']);
  assert.ok(Math.abs(f.hops.reduce((a, h) => a + h.ms, 0) - b.ms) < 1e-9);
  const cr = J(ev, "R.pie.crust.find(c=>c.id==='short')");
  assert.ok(Math.abs(cr.used - b.g) < 1e-6, `the crust counts what the backhaul carries (${cr.used}), not what it may (${b.cap})`);
  // Its users notice the round trip through orbit, like any far exit (#…): 50 ms is where broadband turns bad.
  assert.ok(Math.abs(ev('R.latFar.pcn.ms') - 2 * b.ms) < 0.5, 'the exit is one orbit hop away');
  assert.ok(ev('R.latF.pcn') < 1 && ev("sfOf(R,'pcn')") > 0.3);
  // A circuit offer counts the dish as a path, whichever end is cut off, and routing then serves it.
  for (const [x, y] of [['pcn', 'lon'], ['lon', 'pcn']]) {
    ev(`S.offers=[{id:'o',city:'${x}',city2:'${y}',bw:1,rate:1,reqs:[],exp:S.day+30,type:'l2vpn',name:'Sky'}];pathReqs(0)`);
    assert.equal(ev('reqOk(S.offers[0])'), true, `${x} to ${y} has a path through orbit`);
    assert.equal(ev("S.biz.push(offerCustomer(S.offers[0]));compute();bizSf(S.biz.pop())"), 1);
  }
  assert.deepEqual(errors, []);
});

test('the pipe is small: a big island POP fills it and the rest is dropped', () => {
  const { ev, errors } = load();
  world(ev, { d: 300 });
  ev("S.pie.dishes.find(x=>x.city==='pcn').ant=1;compute()");
  const b = bh(ev);
  assert.equal(b.cap, ev('PIE_ANT_G'), 'one antenna');
  assert.ok(b.g >= b.cap - 1e-6 && b.g <= b.cap + 1e-6, `full: ${b.g} of ${b.cap}`);
  assert.ok(ev("sfOf(R,'pcn')") < 0.1, 'most of the demand is dropped');
  assert.ok(ev('R.cityDem.pcn') > 10 * b.cap);
  // The landing dish's room caps it too: Auckland already full of terminals.
  ev("S.pie.dishes.find(x=>x.city==='pcn').ant=PIE_ANT_MAX;S.pie.dishes.find(x=>x.city==='akl').ant=1;compute()");
  assert.ok(bh(ev).cap <= ev('PIE_ANT_G') + 1e-9 || bh(ev).land !== 'akl', 'never more than the landing dish holds');
  for (const d of J(ev, 'R.pie.dish')) assert.ok(d.used <= d.cap + 1e-6, `${d.city}: ${d.used} on ${d.cap}`);
  // Laying fiber is the real fix: Pitcairn joins the backbone and the backhaul goes away.
  ev("S.links.push({id:'pa',a:'pcn',b:'akl',kind:'wave',tier:3,km:5400,sub:true,cut:0,mo:1});compute()");
  assert.deepEqual(J(ev, 'R.pie.isl'), []);
  assert.deepEqual(J(ev, 'R.pie.bh'), []);
  assert.equal(ev("Object.keys(R.ef).some(k=>k.startsWith('pie:bh:'))"), false);
  assert.deepEqual(errors, []);
});

test('POPs on the backbone never route bulk traffic through orbit, and one island never carries another', () => {
  const { ev, errors } = load();
  world(ev);
  ev("ACT.buildPop({city:'hnl'});ACT.pieDish({city:'hnl'});for(const x of S.pie.dishes)x.ant=PIE_ANT_MAX;S.pops.hnl.bb={d:5};S.pops.lon.bb={d:20};S.pops.nyc.bb={d:20};S.pops.akl.bb={d:5};compute()");
  assert.deepEqual(J(ev, 'R.pie.isl').sort(), ['hnl', 'pcn']);
  ev("S.biz.push({id:'h1',type:'hft',city:'lon',city2:'akl',bw:5,rate:1,reqs:[],latMax:null,route:'fast',name:'h1',mood:100,since:0,sites:null},{id:'v1',type:'l2vpn',city:'nyc',city2:'lon',bw:5,rate:1,reqs:[],latMax:null,route:'normal',name:'v1',mood:100,since:0,sites:null});compute()");
  for (const c of ['pcn', 'hnl']) {
    const ef = J(ev, `R.ef['pie:bh:${c}']`);
    assert.deepEqual(Object.keys(ef.dst), [c], `only ${c}'s traffic on its backhaul`);
    assert.ok(!ef.eg['l2:h1'] && !ef.eg['l2:v1'], 'no circuit between other cities');
  }
  // Every other orbit edge carries only latency circuits.
  assert.ok(ev("Object.keys(R.ef).filter(k=>k.startsWith('pie:')&&!k.startsWith('pie:bh:')).every(k=>Object.keys(R.ef[k].eg).every(e=>e.startsWith('l2:')))"));
  assert.ok(ev("sfOf(R,'lon')") > 0.95 && ev("sfOf(R,'akl')") > 0.95);
  // A circuit from Pitcairn is Pitcairn's own traffic: carried, in either order.
  ev("S.biz.push({id:'p1',type:'l2vpn',city:'lon',city2:'pcn',bw:2,rate:1,reqs:[],latMax:null,route:'normal',name:'p1',mood:100,since:0,sites:null},{id:'p2',type:'hft',city:'pcn',city2:'lon',bw:2,rate:1,reqs:[],latMax:null,route:'fast',name:'p2',mood:100,since:0,sites:null});compute()");
  assert.equal(ev('R.l2.p1'), 2);
  assert.equal(ev('R.l2.p2'), 2);
  assert.ok(ev("R.ef['pie:bh:pcn'].eg['l2:p1']") > 0 && ev("R.ef['pie:bh:pcn'].eg['l2:p2']") > 0);
  assert.ok(ev('R.l2lat.p1') > bh(ev).ms, 'and pays the orbit latency');
  assert.deepEqual(errors, []);
});

// (one big save for every "without pies" check: pie-routing and pie-traffic used to load it too)
test('saves without pies route as before, pay nothing for orbit and show no sky; nor do connected pie saves', () => {
  const { ev, errors } = load();
  const save = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
  ev(`S=migrate(JSON.parse(${lit(save)}));compute()`);
  assert.equal(ev('S.pie'), null);
  assert.equal(ev("R.pie===undefined&&R.rev.orbit===undefined"), true, 'no orbit traffic and no orbit income');
  assert.equal(ev("trSkyList().length"), 0);
  assert.equal(ev("pieFiberMs({k:'c',id:'x'})"), Infinity);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(pieGlobeData())')), { crusts: [], dishes: [], pads: [], launches: [] });
  const out = () => ev("JSON.stringify([R.served,R.demand,R.egT,R.load,R.l2,R.l2lat,R.citySrv])");
  const a = out();
  // A rocket company with nothing in the sky routes the same traffic.
  ev("S.pieV=1;pieInit();compute()");
  assert.deepEqual(JSON.parse(out()).slice(0, 6), JSON.parse(a).slice(0, 6));
  // A rocket company with a baked, lasered crust and dishes at three connected POPs: nothing to backhaul, nothing moves.
  ev("window.__rl=0;const o=pieRelink;pieRelink=function(){__rl++;return o.apply(this,arguments);};S.pie.co={name:'X'};const ps=Object.keys(S.pops).filter(popUp).slice(0,6);for(const c of ps){S.pie.dishes.push({id:'d'+c,city:c,ant:PIE_ANT_MAX,down:0});S.pie.lic[CITY[c].cc]={state:'ok',until:1e6};}S.pie.crusts.short.cohorts=[{n:CRUSTS.short.full,day:S.day,las:true}];compute()");
  // (the fixture has POPs off its backbone: keep only the dishes on it)
  ev("const isl=new Set(R.pie.isl);S.pie.dishes=S.pie.dishes.filter(x=>!isl.has(x.city));__rl=0;compute()");
  assert.ok(ev('S.pie.dishes.length') >= 1);
  assert.deepEqual(J(ev, 'R.pie.isl'), []);
  assert.deepEqual(J(ev, 'R.pie.bh'), []);
  assert.equal(ev('__rl'), 0, 'the backhaul pass never runs');
  const b = JSON.parse(out()), a0 = JSON.parse(a);
  assert.deepEqual([b[0], b[1], b[2], b[3], b[6]], [a0[0], a0[1], a0[2], a0[3], a0[6]]);
  assert.deepEqual(errors, []);
});

})();

// ─── pie-cancel ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #365: a queued Pie in the Sky launch can be called off before its day: the pies go back on the shelf, the money comes
// back in full the day it was booked (a misclick) and half later, and the pad's slot frees up when it was the last launch.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load: load0 } = require('./harness');
// Each game's window is closed after its test, so its timers do not keep the run alive.
const load = t => { const h = load0(); t.after(() => h.dom.window.close()); return h; };

// A sandbox rocket company: costs are only counted (S.pie.book.wouldHave), so refunds show there.
const company = (ev) => {
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9");
  ev("for(const c of ['sin','mia'])if(!S.pops[c])ACT.buildPop({city:c});ACT.pieFound();ACT.pieFactory();ACT.piePad({city:'sin'});S.pie.stock=200;compute()");
};
const book = ev => ev('S.pie.book.wouldHave');
const launch = ev => { const b = book(ev); ev("ACT.pieLaunch({rk:'falcon',cr:'short'})"); return { paid: Math.round(book(ev) - b), id: ev('S.pie.q.at(-1).id') }; };

test('#365 called off later: half back; the pad keeps the slot of a launch still queued after it', t => {
  const { ev, errors } = load(t);
  company(ev);
  const a = launch(ev), b = launch(ev);
  const next = ev("S.pie.pads[0].next");
  ev('for(const L of S.pie.q)L.at=S.day-1'); // booked yesterday
  let m0 = book(ev);
  ev(`ACT.pieCx({id:'${a.id}',ok:true})`);
  assert.equal(Math.round(m0 - book(ev)), Math.round(a.paid / 2), 'half: the launch provider keeps the rest');
  assert.equal(ev("S.pie.pads[0].next"), next, 'the later launch still holds the pad');
  m0 = book(ev);
  ev(`ACT.pieCx({id:'${b.id}',ok:true})`);
  assert.equal(Math.round(m0 - book(ev)), Math.round(b.paid / 2));
  assert.equal(ev("S.pie.pads[0].next"), ev('S.day'), 'the last one gone: the pad is free again');
  assert.deepEqual(errors, []);
});

test('#365 not on the day it flies; what was paid survives a save; the queue row has the button and the question', t => {
  const { ev, dom, errors } = load(t);
  company(ev);
  const { id, paid } = launch(ev);
  ev('S=migrate(JSON.parse(JSON.stringify(S)))');
  assert.deepEqual(JSON.parse(ev("JSON.stringify((({paid,at})=>({paid:Math.round(paid),at}))(S.pie.q[0]))")), { paid, at: ev('S.day') });
  ev("UI.pieTab='crust';pieModal()");
  const doc = dom.window.document;
  assert.ok(doc.querySelector(`#modal [data-act="pieCx"][data-args*="${id}"]`), 'a cancel button on the row');
  ev(`ACT.pieCx({id:'${id}'})`);
  assert.match(doc.querySelector('#modal .pie-ql .pie-confirm').textContent, /all .* back/);
  ev('S.day=S.pie.q[0].day');
  ev(`ACT.pieCx({id:'${id}',ok:true})`);
  assert.equal(ev('S.pie.q.length'), 1, 'too late on its day');
  assert.deepEqual(errors, []);
});
})();

// ─── pie-offer-fit ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Orbit offers say when the sky cannot deliver them (pieOfferFit, 99-pie-orbit-customers.js): no crust over the city,
// every crust over it full, no dish to land it, or too little room for what they want. The card warns the player and
// the sales desk does not sign them; the shark only needs a landing and oversells the bandwidth.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// London, New York and Frankfurt with a full dish each and a lasered Shortcrust at cov.
function sky(t, who, cov = 1) {
  const h = load();
  t.after(() => h.dom.window.close());
  const { ev } = h;
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9;S.pieV=1;S.lvl=13;S.offers=[];S.biz=[];S.cash=1e9");
  ev("for(const c of ['lon','nyc','fra'])if(!S.pops[c])ACT.buildPop({city:c});S.links=S.links.filter(l=>0);"
    + "S.links.push({id:'ln',a:'lon',b:'nyc',kind:'wave',tier:3,km:5818,sub:true,cable:'grace',cut:0,mo:1},{id:'lf',a:'lon',b:'fra',kind:'wave',tier:3,km:640,sub:false,cut:0,mo:1});for(const c of ['lon','nyc','fra'])ACT.buyTransit({city:c,net:'cog',tier:1})");
  ev("ACT.pieFound();for(const c of ['lon','nyc','fra']){ACT.pieDish({city:c});S.pie.lic[CITY[c].cc]={state:'ok',until:1e6};}for(const x of S.pie.dishes)x.ant=PIE_ANT_MAX");
  ev(`S.pie.crusts.short.cohorts=[{n:Math.ceil(CRUSTS.short.full*${cov}),day:S.day,las:true}];compute()`);
  if (who) ev(`ACT.salesHire({id:'${who}'});closeModal()`);
  return h;
}
const offer = (id, city, type, bw) => `S.offers.push(${lit({ id, city, city2: null, name: id, type, bw, rate: 100, reqs: [], exp: 1e6 })})`;
const why = (ev, id) => ev(`(pieOfferFit(S.offers.find(o=>o.id==='${id}')).w||{k:''}).k`);
const ids = (ev, k) => JSON.parse(ev(`JSON.stringify(S.${k}.map(x=>x.id))`));

test('an orbit offer the sky can deliver is clean; one it cannot says why on its card', t => {
  const { ev, errors } = sky(t);
  ev(offer('ok', 'lon', 'pizza', 1));
  ev(offer('big', 'lon', 'boat', 1e5));
  ev(offer('arctic', 'brw', 'pizza', 1));
  assert.equal(why(ev, 'ok'), '');
  assert.equal(why(ev, 'big'), 'room', 'more than the landing has left');
  assert.equal(why(ev, 'arctic'), 'nocrust', 'Shortcrust does not reach the Arctic');
  ev("UI.left='deals';renderLeft()");
  const deals = ev("(document.getElementById('leftBody')||document.getElementById('left')).innerHTML");
  assert.match(deals, /Only .+ left where they would land \(.+\), for the .+ they want/);
  assert.match(deals, /No crust of yours carries traffic over Utqiaġvik yet/);
  assert.equal((deals.match(/🥧/g) || []).length, 2, 'the offer that fits carries no warning');
  // The city panel lists the same warning.
  assert.match(ev("offersHere('lon')"), /Only .+ left where they would land/);
  assert.deepEqual(errors, []);
});

for (const who of ['eng']) {
  test(`the sales desk (${who}) signs only the orbit offers the sky can deliver`, t => {
    const { ev, errors } = sky(t, who);
    ev('ACT.salesAuto()');
    ev(offer('ok', 'lon', 'pizza', 1) + ';' + offer('big', 'lon', 'boat', 1e5) + ';' + offer('arctic', 'brw', 'pizza', 1));
    ev('slAutoDay(S.day)');
    assert.deepEqual(ids(ev, 'biz'), ['ok']);
    assert.deepEqual(ids(ev, 'offers').sort(), ['arctic', 'big'], 'left for the player to decide');
    assert.deepEqual(errors, []);
  });
}

})();

// ─── pie-routescript ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #409: RouteScript spill tiers must not send IP traffic through orbit. Their detours are searched by latency,
// where a crust with lasers is the fastest way across an ocean; the sky carries only latency circuits (O2-O4).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// London and Frankfurt full of users, their only transit in New York over thin waves, dishes at all three under a
// baked crust with lasers.
const world = ev => {
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9");
  ev("for(const c of ['lon','nyc','fra'])if(!S.pops[c])ACT.buildPop({city:c});S.links=S.links.filter(l=>0);"
    + "S.links.push({id:'ln',a:'lon',b:'nyc',kind:'wave',tier:0,km:5818,sub:true,cable:'grace',cut:0,mo:1},{id:'lf',a:'lon',b:'fra',kind:'wave',tier:0,km:640,sub:false,cut:0,mo:1});"
    + "S.transit=[];ACT.buyTransit({city:'nyc',net:'cog',tier:1});for(const c of ['lon','fra']){S.pops[c].bb={d:200};S.pops[c].rgen=RG_TOP}");
  ev("ACT.pieFound();for(const c of ['lon','nyc','fra']){ACT.pieDish({city:c});S.pie.lic[CITY[c].cc]={state:'ok',until:1e6};}for(const x of S.pie.dishes)x.ant=PIE_ANT_MAX");
  ev("S.pie.crusts.short.cohorts=[{n:CRUSTS.short.full,day:S.day,las:true}];S.core={lv:2,run:2};compute()");
};
const ipInSky = ev => ev("Object.keys(R.ef).filter(k=>k.startsWith('pie:')&&Object.keys(R.ef[k].eg).some(e=>!e.startsWith('l2:'))).join(',')");
const script = 'protect customers\\nspill at 70% within 5ms\\nspill at 73% within 10ms\\nspill at 77% within 20ms\\nspill at 80%';

test('#409 spill tiers keep IP traffic out of orbit', () => {
  const { ev, errors } = load();
  world(ev);
  const before = ev('R.served');
  ev(`S.te={on:true,day:0,script:'${script}'};compute()`);
  assert.equal(ev('teRules().tiers.length'), 3, 'the script is live');
  assert.equal(ipInSky(ev), '', 'no IP flow crosses a sky edge');
  assert.equal(ev("R.pie.dish.reduce((a,d)=>a+d.transit,0)"), 0, 'the dishes carry no transit');
  assert.ok(Math.abs(ev('R.served') - before) < 1e-6, 'the fiber carries what it carried before');
  assert.deepEqual(errors, []);
});

})();

// ─── pie-routing ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie in the Sky: routing through orbit and the customers who pay for it (src/game/80-simulation/35-pie-paths.js,
// src/game/60-features/99-pie-orbit-customers.js). Seeded; state is set directly where luck would decide.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A sandbox with London and New York joined by a transatlantic wave, Frankfurt 640 km from London, a company, and a
// 16-antenna dish with landing rights at each POP.
const world = (ev, opt = {}) => {
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9");
  ev("for(const c of ['lon','nyc','fra'])if(!S.pops[c])ACT.buildPop({city:c});S.links=S.links.filter(l=>0);"
    + "S.links.push({id:'ln',a:'lon',b:'nyc',kind:'wave',tier:3,km:5818,sub:true,cable:'grace',cut:0,mo:1},{id:'lf',a:'lon',b:'fra',kind:'wave',tier:3,km:640,sub:false,cut:0,mo:1});for(const c of ['lon','nyc','fra'])ACT.buyTransit({city:c,net:'cog',tier:1})");
  ev(`ACT.pieFound();for(const c of ${JSON.stringify(opt.dishes || ['lon', 'nyc', 'fra'])}){ACT.pieDish({city:c});S.pie.lic[CITY[c].cc]={state:'ok',until:1e6};}for(const x of S.pie.dishes)x.ant=PIE_ANT_MAX`);
  ev(`S.pie.crusts.short.cohorts=[{n:${opt.n || 'CRUSTS.short.full'},day:S.day,las:${opt.las !== false}}];compute()`);
};
const circuit = (ev, id, a, b, type = 'hft', bw = 5) => ev(`S.biz.push({id:'${id}',type:'${type}',city:'${a}',city2:'${b}',bw:${bw},rate:1000,reqs:[],latMax:null,route:'fast',name:'${id}',mood:100,since:0,sites:null});compute()`);
const term = (ev, id, city, type = 'pizza', bw = 50) => ev(`S.biz.push({id:'${id}',type:'${type}',city:'${city}',city2:null,bw:${bw},rate:BIZ_T.${type}.rate,reqs:[],latMax:null,route:'normal',name:'${id}',mood:100,since:0,sites:null});compute()`);
const skyOf = (ev, id) => ev(`Object.keys(R.ef).filter(k=>k.startsWith('pie:')&&R.ef[k].eg['l2:${id}']>0).length>0`);

test('London to New York: a latency customer takes the lasers when they are on, and the fiber otherwise', () => {
  const { ev, errors } = load();
  world(ev);
  const fiber = ev("linkLat(S.links.find(l=>l.id==='ln'))");
  circuit(ev, 'hft1', 'lon', 'nyc');
  assert.equal(skyOf(ev, 'hft1'), true, 'through space');
  assert.ok(ev("R.l2lat.hft1") < fiber - 2, `orbit ${ev('R.l2lat.hft1')} ms beats glass ${fiber} ms`);
  assert.equal(ev('R.l2.hft1'), 5, 'carried in full');
  assert.ok(ev('R.pie.rev') > 0, 'the premium for the faster path is orbit revenue');
  // vacuum: ~1.47x faster than glass over the great circle, plus the hop up and down
  const km = ev("pieKm('lon','nyc')"), v = ev(`pieSkyMs(${km},550)`);
  assert.ok(Math.abs(ev('R.l2lat.hft1') - v) < 1.5, `${ev('R.l2lat.hft1')} ≈ ${v}`);
  ev("S.pie.crusts.short.cohorts=[{n:CRUSTS.short.full,day:S.day,las:false}];compute()");
  assert.equal(skyOf(ev, 'hft1'), false, 'no lasers: no space path');
  assert.ok(Math.abs(ev('R.l2lat.hft1') - fiber) < 0.2, 'on the fiber');
  assert.deepEqual(errors, []);
});

test('the Mars mission gets its orbital option only in saves of this version', () => {
  const { ev, errors } = load();
  world(ev);
  ev('S.lvl=13');
  assert.ok(ev("pieOfferTypes().includes('marsorb')"));
  ev('S.pieV=0');
  assert.equal(ev("pieOfferTypes().includes('marsorb')"), false);
  assert.deepEqual(errors, []);
});

test('orbit earnings go into the book, day by day', () => {
  const { ev, errors } = load();
  world(ev);
  term(ev, 'pz', 'pcn');
  // Homes on Pitcairn online through the pies also bring the UK's satellite grant (tests/pie-2.test.js).
  assert.equal(ev('R.pie.gov.sky'), ev('GRANT_SKY_MO'));
  const mo = ev('R.pie.rev+R.pie.gov.rdf+R.pie.gov.sky');
  ev('for(let i=0;i<30;i++)dayTick()');
  assert.ok(Math.abs(ev('S.pie.book.earned') - mo) / mo < 0.05, `${ev('S.pie.book.earned')} ≈ ${mo}`);
  assert.deepEqual(errors, []);
});

test('a full crust sends terminals to another crust over them, and sales see it full', () => {
  const { ev, errors } = load();
  world(ev);
  ev("S.pie.crusts.frozen.cohorts=[{n:CRUSTS.frozen.full,day:S.day,las:true}];CRUSTS.short.g=60;compute()");
  assert.equal(ev("R.pie.hubs.slice(0,2).join()"), 'short,frozen');
  term(ev, 'a', 'lon', 'pizza', 50);
  term(ev, 'b', 'lon', 'pizza', 50);
  assert.ok(ev('R.pie.sf.a') > 0.95 && ev('R.pie.sf.b') > 0.95, `both served in full (${ev('R.pie.sf.a')}, ${ev('R.pie.sf.b')})`);
  assert.ok(ev("R.pie.crust.find(c=>c.id==='frozen').used") >= 50, 'the second one rides the frozen crust');
  const crustFx = () => JSON.parse(ev("JSON.stringify((PIE_FX=null,pieFixes(R.pie)).filter(x=>x.k==='crust').map(x=>Math.round(x.lack)))"));
  assert.deepEqual(crustFx(), [], 'a full crust is no bottleneck while another one has room');
  ev("S.pie.crusts.frozen.cohorts=[];compute()");
  assert.ok(ev('R.pie.sf.b') < 0.5, 'with one crust, the second one is short');
  assert.deepEqual(crustFx(), [Math.round(ev('50*(1-R.pie.sf.b)'))], 'now it is, missing what the customer misses, not its whole size');
  assert.equal(ev("pieServe('lon','pizza')"), null, 'and nothing more is sold under a full crust');
  assert.deepEqual(errors, []);
});

})();

// ─── pie-spats ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie in the Sky geopolitical spats (docs/plans/pie-in-the-sky.md): seeded; each spat is started directly, with Math.random
// pinned so the country it picks is known.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// On-call with open gates: real chaos, everything buildable. Dishes in Amsterdam (NL), Brussels (BE), Singapore, Frankfurt.
const sky = (ev, o = {}) => {
  ev(`beginGame('Sky','fra',{mode:'normal',preset:'oncall',rules:${JSON.stringify(Object.assign({ gates: 'open' }, o))}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e12;S.nextFail=1e9;S.nextEvent=1e9;S.monkey&&(S.monkey.next=1e9)`);
  ev("for(const c of ['sin','ams','bru'])ACT.buildPop({city:c});ACT.pieFound();ACT.pieFactory();ACT.piePad({city:'sin'});for(const c of ['ams','bru','fra','sin'])ACT.pieDish({city:c});for(const cc of ['NL','BE','DE','SG'])ACT.pieLic({cc})");
  ev("pieCohort('short',1200,true);S.day=S.pie.born+120;compute();S.pie.stock=400");
};
// Start spat id against country cc (the candidate list is pinned to it).
const start = (ev, id, cc) => ev(`{const D=PIE_SPAT_DEF['${id}'],c=D.can;${cc ? `D.can=()=>c().includes('${cc}')?['${cc}']:[];` : ''}const r=pieSpatStart('${id}');D.can=c;r}`);
const sp = (ev, id) => JSON.parse(ev(`JSON.stringify(S.pie.spat['${id}']||null)`));
const lic = (ev, cc) => ev(`pieLicOk('${cc}')`);
const days = (ev, n) => ev(`for(let i=0;i<${n};i++)dayTick()`);

test('kill switch: comply costs mood there, refuse suspends 90 days', () => {
  const run = (c) => {
    const { ev, errors } = load();
    sky(ev);
    ev("S.biz.push({id:'b1',type:'dia',city:'fra',bw:1,rate:600,mood:80,since:0,name:'Shop'},{id:'b2',type:'dia',city:'ams',bw:1,rate:600,mood:80,since:0,name:'Shop2'})");
    start(ev, 'kill', 'DE');
    ev(`ACT.pieSpatPick({id:'kill',c:${c}})`);
    const r = { de: ev("S.biz[0].mood"), nl: ev("S.biz[1].mood"), lic: lic(ev, 'DE'), n: (sp(ev, 'kill') || {}).until - ev('S.day') };
    assert.deepEqual(errors, []);
    return r;
  };
  const yes = run(0), no = run(1);
  assert.deepEqual([yes.de, yes.nl, yes.lic], [65, 80, true], 'comply: customers there lose 15');
  assert.deepEqual([no.de, no.lic, no.n], [80, false, 90], 'refuse: licence suspended 90 days');
});

test('data stays home: a dish in the country settles it, or a fine at the end', () => {
  const { ev, errors } = load();
  sky(ev);
  ev("ACT.buildPop({city:'lon'});S.biz.push({id:'b1',type:'dia',city:'lon',bw:1,rate:600,mood:80,since:0,name:'Shop'})");
  start(ev, 'home', 'GB');
  ev("ACT.pieSpatPick({id:'home',c:0})");
  assert.equal(ev("pieSpatHome('GB')"), true, 'British customers must land in Britain');
  ev("ACT.pieDish({city:'lon'});S.biz[0].mood=50;PIE_SPAT_DEF.home.day(S.pie.spat.home,S.day)");
  assert.equal(ev("pieSpatHome('GB')"), false, 'a dish there settles it');
  assert.equal(ev('S.biz[0].mood'), 55, 'and the customers there are pleased');
  // and when nobody builds one
  ev("S.pie.dishes=S.pie.dishes.filter(x=>x.city!=='lon');S.pie.spat={}");
  start(ev, 'home', 'GB');
  ev("ACT.pieSpatPick({id:'home',c:0})");
  const spent = ev('S.cash');
  days(ev, 91);
  assert.equal(ev('!!S.pie.spat.home'), false);
  assert.ok(ev("S.log.some(e=>/a fine of/.test(e.t))"), 'fined');
  assert.ok(ev('S.cash') < spent - 1e6);
  assert.deepEqual(errors, []);
});

test('jamming near a border: dishes there drop for some days, filters help', () => {
  const { ev, errors } = load();
  sky(ev);
  const g = (c) => ev(`(pieDishes().find(x=>x.city==='${c}')||{g:0}).g`);
  const ams = g('ams'), sin = g('sin');
  start(ev, 'jam', 'NL');
  const o = sp(ev, 'jam'), n = o.until - ev('S.day');
  assert.ok(n >= 5 && n <= 10, `some days (${n})`);
  assert.equal(g('ams'), ams * 0.4);
  assert.equal(g('bru'), ams * 0.4, 'both sides of the border');
  assert.equal(g('sin'), sin, 'far away is fine');
  ev("ACT.pieSpatPick({id:'jam',c:0})");
  assert.equal(g('ams'), ams * 0.8, 'filters');
  days(ev, n + 1);
  assert.equal(g('ams'), ams, 'quiet again');
  assert.deepEqual(errors, []);
});

test('sanitize repairs broken spat state; old saves are unaffected', () => {
  const { ev, errors } = load();
  sky(ev);
  start(ev, 'band', 'NL');
  ev("S.pie.spat.air={st:'on',cc:'NL',cc2:'NL',until:S.day+5}");          // same country twice
  ev("S.pie.spat.kill={st:'weird',cc:'XX',until:S.day+5}");              // no such country
  ev("S.pie.spat.jam={st:'on',cc:'NL',cc2:'BE',until:1e12,ask:-4,c:7,hold:{NL:-1,ZZ:5}}");
  ev("S.pie.spat.home={st:'ask',cc:'DE',until:S.day+30,ask:S.day+20,evil:'<script>'}");
  ev("S.pie.spat.nope={st:'on'};S.pie.spat.grab=[1,2]");
  ev('S=migrate(JSON.parse(JSON.stringify(S)));compute()');
  const s = JSON.parse(ev('JSON.stringify(S.pie.spat)'));
  assert.deepEqual(Object.keys(s).sort(), ['band', 'home', 'jam']);
  assert.ok(s.jam.until <= ev('S.day') + 720 && s.jam.c === 1 && s.jam.ask >= 0, 'clamped');
  assert.deepEqual(s.jam.hold, { NL: 0 });
  assert.equal(s.home.evil, undefined);
  days(ev, 30);
  // an old save: no pie at all, and nothing new to answer
  ev("const o=JSON.parse(JSON.stringify(S));delete o.pieV;delete o.pie;S=migrate(o);for(let i=0;i<30;i++)dayTick()");
  assert.equal(ev('S.pie'), null);
  assert.deepEqual(errors, []);
});

})();

// ─── pie-traffic ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie in the Sky: what traffic rides the sky (R.pie flows, crust and dish numbers in 35-pie-paths.js), the Traffic tab
// (93-ui/86-pie-traffic.js), traffic on the globe and the orbit traceroute. Seeded; state is set directly.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// London, New York and Frankfurt on one backbone, a company, 16-antenna dishes with landing rights at each.
const world = (ev, opt = {}) => {
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9");
  ev("for(const c of ['lon','nyc','fra'])if(!S.pops[c])ACT.buildPop({city:c});S.links=S.links.filter(l=>0);"
    + "S.links.push({id:'ln',a:'lon',b:'nyc',kind:'wave',tier:3,km:5818,sub:true,cable:'grace',cut:0,mo:1},{id:'lf',a:'lon',b:'fra',kind:'wave',tier:3,km:640,sub:false,cut:0,mo:1});for(const c of ['lon','nyc','fra'])ACT.buyTransit({city:c,net:'cog',tier:1})");
  ev("ACT.pieFound();for(const c of ['lon','nyc','fra']){ACT.pieDish({city:c});S.pie.lic[CITY[c].cc]={state:'ok',until:1e6};}for(const x of S.pie.dishes)x.ant=PIE_ANT_MAX");
  ev(`S.pie.crusts.short.cohorts=[{n:${opt.n || 'CRUSTS.short.full'},day:S.day,las:${opt.las !== false}}];compute()`);
};
const circuit = (ev, id, a, b, bw = 5) => ev(`S.biz.push({id:'${id}',type:'hft',city:'${a}',city2:'${b}',bw:${bw},rate:1000,reqs:[],latMax:null,route:'fast',name:'Circuit ${id}',mood:100,since:0,sites:null});compute()`);
const term = (ev, id, city, type = 'pizza', bw = 50) => ev(`S.biz.push({id:'${id}',type:'${type}',city:'${city}',city2:null,bw:${bw},rate:BIZ_T.${type}.rate,reqs:[],latMax:null,route:'normal',name:'Home ${id}',mood:100,since:0,sites:null});compute()`);
const pie = (ev) => JSON.parse(ev('JSON.stringify(R.pie)'));
const doc = (dom) => dom.window.document;

test('R.pie lists every flow, and crust and dish numbers add up', () => {
  const { ev, errors } = load();
  world(ev);
  circuit(ev, 'hft1', 'fra', 'nyc');
  term(ev, 'pz', 'pcn');
  term(ev, 'bt', 'pcn', 'boat', 100);
  const P = pie(ev);
  const c = P.flows.find((f) => f.id === 'hft1');
  assert.equal(c.k, 'c');
  assert.deepEqual([c.a, c.b, c.via.join('>')], ['fra', 'nyc', 'fra>nyc']);
  assert.deepEqual(c.hops.map((h) => h.k), ['up', 'las', 'down']);
  assert.ok(Math.abs(c.hops.reduce((a, h) => a + h.ms, 0) - c.ms) < 0.2, 'hops add up to the circuit latency');
  assert.equal(c.g, 5);
  assert.ok(c.rev > 0);
  const t = P.flows.find((f) => f.id === 'pz');
  assert.deepEqual([t.k, t.type, t.city], ['t', 'pizza', 'pcn']);
  assert.ok(['lon', 'nyc', 'fra'].includes(t.dish));
  assert.ok(t.g > 0 && t.g <= 50 + 1e-9);
  assert.ok(Math.abs(P.flows.reduce((a, f) => a + f.rev, 0) - P.rev) < 1e-6, 'flow revenue is orbit revenue');
  // crusts: used never above capacity, and the flows fit in what the crusts carry
  const cr = P.crust.find((x) => x.id === 'short');
  assert.equal(cr.st, 'ok');
  assert.ok(cr.used <= cr.cap + 1e-9);
  const flowG = P.flows.reduce((a, f) => a + f.g, 0);
  assert.ok(flowG <= P.crust.reduce((a, x) => a + x.cap, 0) + 1e-9);
  // dishes: terminals + transit = used, never above the antennas; the map/globe load matches
  for (const d of P.dish) {
    assert.ok(Math.abs(d.term + d.transit - d.used) < 1e-9, d.city);
    assert.ok(d.used <= d.cap + 1e-9, d.city);
    assert.ok(Math.abs(P.load[d.city] - d.u) < 1e-12);
    assert.ok(Math.abs(d.used - P.used[d.city]) < 1e-9);
  }
  assert.ok(Math.abs(P.dish.reduce((a, d) => a + d.term, 0) - Object.values(P.term).reduce((a, b) => a + b, 0)) < 1e-9);
  // the sky circuit counts on both its dishes
  assert.ok(P.dish.find((d) => d.city === 'fra').transit >= 5 - 1e-9);
  assert.ok(P.dish.find((d) => d.city === 'nyc').transit >= 5 - 1e-9);
  // fiber comparison: lazy, memoised per compute
  assert.equal(ev("Object.keys(R.pie._x.fm).length"), 0, 'nothing worked out until asked');
  const fm = ev("pieFiberMs(R.pie.flows.find(f=>f.id==='hft1'))");
  assert.ok(fm > c.ms, `fiber ${fm} ms is slower than orbit ${c.ms} ms`);
  assert.equal(ev("Object.keys(R.pie._x.fm).length"), 1);
  assert.equal(ev("JSON.stringify(R.pie).includes('_x')"), false, 'the graph stays out of JSON');
  assert.deepEqual(errors, []);
});

// Traffic lives where its things are: the overview (headline, the empty-sky checklist), the crusts, the dishes' load view.
const skyText = (ev, dom) => [['home', 'cc'], ['crust', 'cc'], ['dish', 'load']].map(([t, v]) => { ev(`UI.pieDv='${v}';ACT.pieTab({t:'${t}'})`); return doc(dom).querySelector('#modalCard').textContent; }).join(' | ');
const checks = (dom) => Object.fromEntries([...doc(dom).querySelectorAll('#modalCard .pft-ck li')].map((li) => [li.dataset.k, li.className]));

test('an empty sky says why: no lasers, and a dish cut off from the backbone', () => {
  const { dom, ev, errors } = load();
  ev('window.innerWidth=360');
  world(ev, { las: false });
  let t0 = skyText(ev, dom);
  ev("ACT.pieTab({t:'home'})");
  let c = checks(dom);
  assert.equal(c.baked, 'on');
  assert.equal(c.dish, 'on');
  assert.equal(c.lasers, 'off');
  assert.equal(c.customers, 'off');
  assert.match(t0, /no lasers yet/);
  // Now only Sydney has a working dish, and it has no fiber to the rest.
  ev("ACT.buildPop({city:'syd'});ACT.pieDish({city:'syd'});S.pie.lic.AU={state:'ok',until:1e6};for(const x of S.pie.dishes)if(x.city!=='syd')x.down=S.day+30;compute()");
  const txt = skyText(ev, dom);
  ev("ACT.pieTab({t:'home'})");
  c = checks(dom);
  assert.equal(c.dish, 'on');
  assert.equal(c.backbone, 'off');
  assert.match(txt, /Sydney has no fiber to the rest of your network/);
  assert.match(txt, /out of action \(a backhoe\)/);
  assert.equal(JSON.parse(ev("JSON.stringify(R.pie.dish.find(d=>d.city==='syd'))")).st, 'isl');
  ev('closeModal()');
  assert.deepEqual(errors, []);
});

test('the traceroute shows a circuit through orbit hop by hop', () => {
  const { dom, ev, errors } = load();
  world(ev);
  circuit(ev, 'hft1', 'fra', 'nyc');
  ev("traceModal('fra','sky:hft1')");
  const d = doc(dom);
  assert.ok([...d.querySelectorAll('#trTo option')].some((o) => o.value === 'sky:hft1'));
  const pre = d.querySelector('#modalCard pre').textContent;
  assert.match(pre, /↑ uplink at Frankfurt \(Shortcrust \(550 km\)\)/);
  assert.match(pre, /laser across space 6,\d{3} km/);
  assert.match(pre, /↓ downlink at New York/);
  assert.match(d.querySelector('#modalCard .note').textContent, /\d+ ms one way against \d+ ms on your fiber/);
  ev('closeModal()');
  assert.deepEqual(errors, []);
});

test('a dish line\'s hover text is plain text: tags come off, and so does any < or > a broken tag left behind', () => {
  const { load } = require('./harness');
  const { ev, errors } = load();
  assert.equal(ev("untag('<b>Backhaul full</b> at <i>Frankfurt</i>')"), 'Backhaul full at Frankfurt');
  assert.equal(ev("untag('<<b>script>alert(1)<</b>/script>')"), 'scriptalert(1)/script');
  assert.equal(ev("untag('a < b')"), 'a  b', 'a lone < goes too');
  assert.deepEqual(errors, []);
});
})();
