// Routing as players see it: paths, metrics, traceroute, latency and the route worker.
// One block per area, each in a function of its own so their names never clash.

// ─── l2-auto-te ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// L2 Auto-TE is opt-in: ordinary circuits keep their paths until the player enables it.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier, km) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:${km},mo:1,cut:0,ready:0,trench:${lit(id)}});`;
const circuit = (id = 'c', bw = 30, from = 'nyc', to = 'ash') => `S.biz.push({id:${lit(id)},type:'l2vpn',name:'Circuit ${id}',city:${lit(from)},city2:${lit(to)},bw:${bw},rate:1,reqs:[],route:'normal',mood:100,since:0});`;
const BASE = "ACT.start({});S.cash=1e12;S.lvl=13;for(const g of GOALS)S.done[g.id]=0;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.pops={};" +
  "for(const c of ['nyc','ash','bos','chi'])S.pops[c]={day:0,bb:null,boost:0,down:0,routers:1,rgen:RG_TOP};" +
  "S.links=[];S.biz=[];S.transit=[];S.ixp={};S.pni=[];S.caches=[];S.core={lv:2,run:2,legacy:true};S.te={on:true,l2:false,day:0,script:''};" +
  wave('direct', 'nyc', 'ash', 0, 100) + wave('north', 'nyc', 'bos', 1, 60) + wave('south', 'bos', 'ash', 1, 60);
function game(t, extra = circuit()) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE + extra + 'compute();');
  return h;
}
const got = (ev, id = 'c') => ev(`R.l2[${lit(id)}]`);
const loadOn = (ev, id) => ev(`R.load[${lit(id)}]||0`);
const signature = ev => ev('JSON.stringify({l2:R.l2,lat:R.l2lat,load:R.load,node:R.nodeLoad,routes:R.l2route,split:R.l2split})');

test('installing Auto-TE leaves L2 off; old and malformed saves do not enable it', t => {
  const { ev, errors } = game(t);
  ev('S.te=null;ACT.buyTE()');
  assert.equal(ev('S.te.l2'), false);
  for (const value of [undefined, null, false, 1, 'true', {}, []]) {
    ev(`window.old=JSON.parse(JSON.stringify(S));${value === undefined ? 'delete old.te.l2;' : `old.te.l2=${lit(value)};`}sanitize(old)`);
    assert.equal(ev('old.te.l2'), false, `an imported ${JSON.stringify(value)} stays off`);
  }
  ev('old.te.l2=true;sanitize(old)');
  assert.equal(ev('old.te.l2'), true, 'the enabled preference survives sanitization');
  assert.deepEqual(errors, []);
});

test('an enabled circuit fills its shortest path and sends overflow over the available detour', t => {
  const { ev, errors } = game(t);
  assert.equal(got(ev), 10);
  ev('S.te.l2=true;compute()');
  assert.equal(got(ev), 30);
  assert.equal(loadOn(ev, 'direct'), 10);
  assert.equal(loadOn(ev, 'north'), 20);
  assert.equal(loadOn(ev, 'south'), 20);
  assert.equal(ev('R.teMoved'), 20);
  assert.equal(ev('R.l2split.c'), 2);
  assert.equal(ev('R.nodeLoad.nyc'), 30);
  assert.equal(ev('R.nodeLoad.ash'), 30);
  assert.equal(ev('R.nodeLoad.bos'), 20);
  assert.equal(ev('S.biz[0].bw'), 30, 'routing never changes the purchased bandwidth');
  const on = signature(ev);
  ev('compute();compute()');
  assert.equal(signature(ev), on, 'recomputing does not duplicate or lose traffic');
  assert.deepEqual(errors, []);
});

test('the master Auto-TE switch and backbone support both gate L2 detours', t => {
  const { ev, errors } = game(t, circuit() + 'S.te.l2=true;');
  assert.equal(got(ev), 30);
  ev('S.te.on=false;compute()');
  assert.equal(got(ev), 10);
  assert.equal(ev('R.teMoved'), 0);
  ev('S.te.on=true;S.core={lv:2,run:1};compute()');
  assert.equal(ev('coreTE()'), false);
  assert.equal(got(ev), 10);
  ev('S.core.run=2;compute()');
  assert.equal(got(ev), 30);
  assert.deepEqual(errors, []);
});

test('a live explicit pin stays authoritative; a broken pin may use Auto-TE fallback', t => {
  const { ev, errors } = game(t, circuit() + "S.te.l2=true;S.biz[0].pin=['nyc','ash'];");
  assert.equal(got(ev), 10);
  assert.equal(loadOn(ev, 'north'), 0);
  assert.equal(ev('R.teMoved'), 0);
  ev("S.links.find(l=>l.id==='direct').cut=S.day+9;compute()");
  assert.equal(got(ev), 30);
  assert.equal(loadOn(ev, 'north'), 30);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.biz[0].pin)')), ['nyc', 'ash']);
  ev("S.links.find(l=>l.id==='direct').cut=0;compute()");
  assert.equal(got(ev), 10, 'the circuit returns to its pin when the link recovers');
  assert.deepEqual(errors, []);
});

test('latency spill tiers use a detour only when it fits their extra latency budget', t => {
  const { ev, errors } = game(t, circuit('c', 9) + "S.te.l2=true;S.links[0].km=300;S.links[1].km=S.links[2].km=325;");
  ev("S.te.script='spill at 80% within 1 ms';compute()");
  assert.equal(got(ev), 9);
  assert.equal(loadOn(ev, 'direct'), 9, 'the shortest path fills past the line when the detour is too slow');
  assert.equal(loadOn(ev, 'north'), 0);
  ev("S.te.script='spill at 80% within 5 ms';compute()");
  assert.equal(got(ev), 9);
  assert.equal(loadOn(ev, 'direct'), 8);
  assert.equal(loadOn(ev, 'north'), 1);
  assert.deepEqual(errors, []);
});

test('splitting does not invent bandwidth across a shared upstream bottleneck', t => {
  const { ev, errors } = game(t, wave('upstream', 'chi', 'nyc', 0, 10) + circuit('c', 30, 'chi') + 'S.te.l2=true;');
  assert.equal(got(ev), 10);
  assert.equal(loadOn(ev, 'upstream'), 10);
  assert.equal(loadOn(ev, 'direct') + loadOn(ev, 'north'), 10);
  assert.equal(ev('R.teMoved'), 0);
  assert.deepEqual(errors, []);
});

// Two ways from New York to Ashburn: over Chicago (5.3 ms), and over Boston, where the second hop has a slow link (6 ms in
// all) and a fast one on standby (4 ms).
const spare = (max, bw = 60) => "S.links=[];" + wave('w1', 'nyc', 'chi', 1, 400) + wave('w2', 'chi', 'ash', 1, 400) +
  wave('hop', 'nyc', 'bos', 2, 300) + wave('slow', 'bos', 'ash', 2, 600) + wave('fast', 'bos', 'ash', 1, 300) + "S.links[4].standby=true;" +
  circuit('plain', 30, 'bos') + circuit('c', bw) + `Object.assign(S.biz[1],{type:'lowlat',route:'fast',reqs:['lat'],latMax:${max}});`;

test('a circuit whose latency limit no active link can meet rides a standby link, and only it does', t => {
  const { ev, errors } = game(t, spare(4.5));
  const offer = max => ev(`REQS.lat.ok({id:'offer',city:'nyc',city2:'ash',bw:60,latMax:${max}})`);
  const now = () => [got(ev), +ev('R.l2lat.c').toFixed(2), loadOn(ev, 'w1'), loadOn(ev, 'slow'), loadOn(ev, 'fast')];
  for (const te of [false, true]) {
    ev(`S.te.l2=${te};S.biz[1].latMax=4.5;compute()`);
    assert.deepEqual(now(), [60, 4, 0, 30, 60], `Auto-TE for circuits ${te}: the other circuit stays on the active link`);
    assert.equal(ev('R.l2put.fast'), 60);
    assert.deepEqual(JSON.parse(ev(`JSON.stringify(R.l2route['c>nyc>ash'][0].ns)`)).sort(), ['ash', 'bos', 'nyc']);
    ev('S.biz[1].latMax=5.5;compute()');
    assert.deepEqual(now(), [60, 5.3, 60, 30, 0], 'active links meet the limit: standby stays idle');
    ev('S.biz[1].latMax=3;compute()');
    assert.deepEqual(now(), [60, 5.3, 60, 30, 0], 'standby would not meet it either: nothing changes');
  }
  assert.deepEqual([offer(4.5), offer(3)], [true, false], 'an offer promises what routing does');
  // A second contract is never promised the room the first one took, and stays as it was: 40G on what was left over Chicago.
  ev(circuit('d', 60) + "Object.assign(S.biz[2],{type:'lowlat',route:'fast',reqs:['lat'],latMax:4.5});S.biz[1].latMax=4.5;compute()");
  assert.deepEqual([...now(), got(ev, 'd'), +ev('R.l2lat.d').toFixed(2)], [60, 4, 40, 30, 60, 40, 5.3]);
  assert.deepEqual(errors, []);
});

test('standby links help on a path of the player\'s choice, and a circuit its path has no room for', t => {
  const { ev, errors } = game(t, spare(4.5) + "S.biz[1].route='normal';S.biz[1].pin=['nyc','bos','ash'];");
  assert.equal(+ev('R.l2lat.c').toFixed(2), 4, 'a pin chooses the cities, not the link between them');
  assert.deepEqual([loadOn(ev, 'slow'), loadOn(ev, 'fast')], [30, 60]);
  ev("delete S.biz[1].pin;S.biz[1].route='fast';S.biz[1].latMax=5.5;S.links[0].tier=0;");
  for (const te of [false, true]) {
    ev(`S.te.l2=${te};compute()`);
    assert.deepEqual([got(ev), loadOn(ev, 'w1'), loadOn(ev, 'slow'), loadOn(ev, 'fast')], [60, 0, 30, 60]);
    assert.equal(ev("'l2:c' in ((R.ef.w1||{eg:{}}).eg)"), false, 'nothing is left of it on the path it gave up');
  }
  assert.deepEqual(errors, []);
});

test('the Move window promises the latency a circuit gets on another path, over a standby link too', t => {
  const { ev, errors } = game(t, spare(5.5));
  const offered = () => +ev("circuitTargets(S.biz[1]).alts.find(x=>x.p.includes('bos')).lat").toFixed(2);
  const moved = () => +ev("(()=>{S.biz[1].pin=['nyc','bos','ash'];compute();const ms=R.l2lat.c;delete S.biz[1].pin;compute();return ms;})()").toFixed(2);
  assert.deepEqual([offered(), moved()], [4, 4], 'the slow link is over the limit, the one on standby is not');
  ev('S.biz[1].latMax=7;compute()');
  assert.deepEqual([offered(), moved()], [5.95, 5.95], 'the slow link is fast enough: standby stays idle');
  // A circuit with a tighter limit holds the standby link: no room for 60G more.
  ev(circuit('d', 60) + "Object.assign(S.biz[2],{type:'lowlat',route:'fast',reqs:['lat'],latMax:4.5});S.biz[1].latMax=5.5;compute()");
  assert.equal(loadOn(ev, 'fast'), 60);
  assert.deepEqual([offered(), moved()], [5.95, 5.95]);
  assert.deepEqual(errors, []);
});

test('a circuit takes standby links only with room no other circuit holds, whoever signed first', t => {
  // The other circuit fills the slow link (100G) and overflows onto the standby one (100G): 130G leaves room for 60G, 150G does not.
  const { ev, errors } = game(t, spare(4.5) + 'S.links[3].tier=1;S.biz.reverse();');
  const other = () => ev("JSON.stringify([R.l2.plain,R.l2lat.plain])");
  for (const [bw, onFast] of [[130, 90], [150, 50]]) for (const te of [false, true]) {
    ev(`S.te.l2=${te};S.biz[1].bw=${bw};S.biz[0].latMax=0.1;compute()`);
    const was = other();
    ev('S.biz[0].latMax=4.5;compute()');
    assert.equal(other(), was);
    assert.deepEqual([got(ev, 'plain'), got(ev), +ev('R.l2lat.c').toFixed(2), loadOn(ev, 'fast')], [bw, 60, onFast > 60 ? 4 : 5.3, onFast]);
  }
  assert.deepEqual(errors, []);
});

test('wholesale waves and subsea capacity stay on one path: L2 Auto-TE cannot deliver a capacity deal', t => {
  const { ev, errors } = game(t, circuit() + "S.te.l2=true;S.biz[0].type='capw';S.biz[0].due=S.day+100;");
  assert.equal(got(ev), 10, 'a wave is one lambda on one route, not an LSP that can be split');
  assert.equal(loadOn(ev, 'north'), 0);
  ev('capPendTick(S.biz[0],S.day)');
  assert.equal(ev('!!S.biz[0].live'), false);
  assert.deepEqual(errors, []);
});
})();

// ─── latency ───────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function setup(ev) {
  ev("ACT.start({});S.cash=1e9;S.lvl=6;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;for(const c of ['nyc','lon','ams'])ACT.buildPop({city:c});for(const c in S.pops)S.pops[c].rgen=3");
  ev("UI.via='hibx';openLinkModal('lon','nyc');ACT.buildLink({tier:1});closeModal();UI.via=null;openLinkModal('fra','ams');ACT.buildLink({tier:1});closeModal()");
  ev("ACT.launchBB({city:'lon'});S.pops.lon.bb.d=100;ACT.launchBB({city:'ams'});S.pops.ams.bb.d=100");
}

test('broadband backhauled to transit far away is slow, and slow is bad service', () => {
  const { ev, errors } = load();
  setup(ev);
  ev("ACT.buyTransit({city:'nyc',net:'cog',tier:1});ACT.buyTransit({city:'fra',net:'cog',tier:1});compute()");
  // London's only way out is transit in New York: everything is delivered, and it is all too slow
  assert.ok(ev('R.citySrv.lon/R.cityDem.lon') > 0.95, 'delivered');
  assert.ok(ev('R.latFar.lon.ms') > 50, `${ev('R.latFar.lon.ms')} ms round trip`);
  assert.equal(ev('R.latFar.lon.to'), 'nyc');
  assert.ok(ev("sfOf(R,'lon')") < 0.55, 'over 50 ms counts as bad service');
  // Amsterdam goes out in Frankfurt, a few hundred kilometres away: fine
  assert.equal(ev('R.latF.ams'), undefined);
  assert.ok(ev("sfOf(R,'ams')") > 0.95);
  // the panel and the NOC say so
  ev("UI.sel={type:'city',id:'lon'};UI.tab='up';renderPanel()");
  assert.match(ev("document.getElementById('panelBody').textContent"), /backhauled to transit in New York/);
  ev("UI.sel=null;UI.left='noc';UI.leftOpen=true;renderLeft()");
  assert.match(ev("document.getElementById('left').textContent"), /Slow cities/);
  // bad service costs customers and money: broadband shrinks instead of growing
  const d0 = ev('S.pops.lon.bb.d'), a0 = ev('S.pops.ams.bb.d');
  for (let i = 0; i < 20; i++) ev('dayTick()');
  assert.ok(ev('S.pops.lon.bb.d') < d0, 'London churns');
  assert.ok(ev('S.pops.ams.bb.d') >= a0, 'Amsterdam does not');
  // local transit fixes it
  ev("ACT.buyTransit({city:'lon',net:'cog',tier:1});compute()");
  assert.equal(ev('R.latF.lon'), undefined);
  assert.ok(ev("sfOf(R,'lon')") > 0.95);
  assert.deepEqual(errors, []);
});

test('the penalty is on a curve, and traffic that needs no transit is never penalised', () => {
  const { ev, errors } = load();
  assert.equal(ev('latLoss(15)'), 0);
  assert.equal(ev('latLoss(20)'), 0);
  assert.ok(Math.abs(ev('latLoss(35)') - 0.1) < 1e-9);
  assert.ok(Math.abs(ev('latLoss(50)') - 0.2) < 1e-9);
  assert.equal(ev('latLoss(51)'), 0.5);
  setup(ev);
  // London reaches an open network over peering in New York: far, but no transit, so no penalty
  ev("const x=ixIdsIn('nyc')[0];ACT.buyIx({city:x,tier:1,signed:true});ACT.rs({city:x});compute()");
  assert.ok(ev("Object.keys(R.netEg).some(n=>R.netEg[n].ix>0)"), 'traffic over the IX');
  assert.equal(ev('R.latF.lon'), undefined);
  assert.equal(ev("sfOf(R,'lon')"), ev("clamp(R.citySrv.lon/R.cityDem.lon,0,1)"));
  assert.deepEqual(errors, []);
});
})();

// ─── link-metrics ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Waves between Frankfurt and Amsterdam (tier 3 is 800G, tier 0 is 10G), transit in Amsterdam, eyeballs in Frankfurt.
function setup(ev, tiers = [3, 3]) {
  ev("ACT.start({});S.cash=1e8;S.lvl=4;for(const g of GOALS)S.done[g.id]=0");
  ev("ACT.buildPop({city:'ams'});for(const c in S.pops){S.pops[c].rgen=3;S.pops[c].routers=2}");
  ev("ACT.launchBB({city:'fra'});ACT.buyTransit({city:'ams',net:'lvl',tier:3})");
  tiers.forEach((t, i) => ev(`UI.via=null;openLinkModal('fra','ams');ACT.buildLink({tier:${t}});closeModal();S.links[S.links.length-1].tag=${i}`));
  ev("var L=i=>S.links.find(l=>l.tag===i),L1=L(0),L2=L(1);compute()");
}
const load_ = (ev, x) => ev(`R.load[${x}.id]||0`);
const body = dom => dom.window.document.body.textContent;

test('#122 a link follows the metric of its city pair until it gets its own', () => {
  const { ev, errors } = load();
  setup(ev, [3]);
  ev("ACT.setMetric({id:L1.id,v:'avoid'})");
  assert.equal(ev("S.pairMet['ams|fra']"), 'avoid');
  ev("UI.via=null;openLinkModal('fra','ams');ACT.buildLink({tier:3});closeModal();S.links[S.links.length-1].tag=1;L2=L(1);ACT.selLink({id:L2.id});renderAll()");
  assert.ok(ev("[...document.querySelectorAll('[data-act=\"setMetric\"]')].some(b=>b.className.includes('pink')&&/Avoid/.test(b.textContent))"), 'a link added later shows the same metric');
  assert.ok(load_(ev, 'L1') > 0 && load_(ev, 'L2') > 0, 'and shares the load');
  ev("ACT.setMetric({id:L1.id,v:'normal'});ACT.metricAll({id:L1.id})");
  assert.equal(ev("'ams|fra' in S.pairMet"), false);
  assert.equal(ev("linkMet(L2)"), 'normal');
  assert.deepEqual(errors, []);
});

test('#437 one of two parallel links can have a metric of its own', () => {
  const { ev, dom, errors } = load();
  setup(ev);
  const total = ev("R.served");
  // A leased wave on Avoid, then a new fiber next to it on Normal: only the new one moves.
  ev("ACT.setMetric({id:L1.id,v:'avoid'});ACT.setMetric({id:L2.id,v:'normal'})");
  assert.equal(ev("linkMet(L1)"), 'avoid');
  assert.equal(ev("linkMet(L2)"), 'normal');
  assert.equal(load_(ev, 'L1'), 0, 'the avoided link idles while the other has room');
  assert.ok(load_(ev, 'L2') > 0);
  assert.ok(Math.abs(ev("R.served") - total) < 1e-6, 'nothing is lost');
  assert.equal(ev("trPaths('fra').path('ams')[0].l.id"), ev("L2.id"), 'the trace takes the link that carries the traffic');
  const pink = () => ev("[...document.querySelectorAll('[data-act=\"setMetric\"]')].find(b=>b.className.includes('pink')).textContent");
  ev("ACT.selLink({id:L1.id});renderAll()");
  assert.equal(pink(), 'Avoid');
  ev("ACT.selLink({id:L2.id});renderAll()");
  assert.equal(pink(), 'Normal');
  // The avoided link takes over, at its own cost, when the other is cut.
  ev("L2.cut=S.day+5;compute()");
  assert.ok(load_(ev, 'L1') > 0);
  assert.equal(ev("trPaths('fra').dist.ams"), ev("(L1.km+60)*4"));
  // It survives a save; a broken one falls back to the pair's.
  ev("L2.cut=0;S=migrate(JSON.parse(JSON.stringify(S)));L1=L(0);L2=L(1);compute()");
  assert.equal(ev("linkMet(L1)"), 'avoid');
  assert.equal(load_(ev, 'L1'), 0);
  ev("L1.met='warp';S=migrate(JSON.parse(JSON.stringify(S)));L1=L(0);L2=L(1)");
  assert.equal(ev("'met' in L1"), false);
  // One tap gives every link of the pair the same metric again.
  ev("ACT.setMetric({id:L2.id,v:'backup'});ACT.metricAll({id:L2.id})");
  assert.equal(ev("S.pairMet['ams|fra']"), 'backup');
  assert.equal(ev("S.links.some(l=>'met' in l)"), false);
  assert.ok(load_(ev, 'L1') > 0 && load_(ev, 'L2') > 0, 'on the same metric they share the load');
  assert.deepEqual(errors, []);
});

test('#437 exact costs and multipliers fill in the same order whatever link is listed first or down', () => {
  const { ev, errors } = load();
  setup(ev, [3, 3, 3]);
  const on = () => ev("JSON.stringify([L1,L2,L3].map(l=>(R.load[l.id]||0)>0))");
  ev("var L3=L(2);L1.km=200;L2.km=400;L3.km=1000;L1.met='backup';L2.met={k:'w',v:600};compute()");
  assert.equal(on(), '[false,true,false]', 'cost 600 beats Normal over 1000 km');
  ev("S.links.reverse();compute()");
  assert.equal(on(), '[false,true,false]');
  ev("L1.cut=S.day+5;compute()");
  assert.equal(on(), '[false,true,false]', 'an idle link going down moves nothing');
  ev("L1.cut=0;L1.km=1000;L1.met='normal';L2.km=364;L2.met={k:'w',v:700};L3.km=100;L3.met='avoid';compute()");
  assert.equal(on(), '[false,true,false]');
  ev("L1.cut=S.day+5;compute()");
  assert.equal(on(), '[false,true,false]', 'nor one that stood between the other two');
  ev("L1.km=200;L2.km=400;L3.km=1000;delete L3.met");
  // Writing a shared metric the other way, and back, moves nothing either.
  ev("L1.cut=0;delete L1.met;delete L2.met;compute()");
  const all = () => ['L1', 'L2', 'L3'].map(x => load_(ev, x)), before = all();
  ev("ACT.setMetric({id:L3.id,v:'custom'});ACT.metricMode({id:L3.id,k:'w'})");
  assert.deepEqual(all(), before);
  ev("ACT.metricMode({id:L3.id,k:'f'})");
  assert.equal(ev("linkMet(L3).v"), 1);
  assert.deepEqual(all(), before);
  assert.deepEqual(errors, []);
});

test('#437 the last link left hands its metric to the pair, so the next one starts on it', () => {
  const { ev, errors } = load();
  setup(ev);
  ev("ACT.metricAll({id:L1.id});S.pairMet['ams|fra']='avoid';ACT.setMetric({id:L2.id,v:'normal'});S.day+=800;UI.confirm=L1.id;ACT.rmLink({id:L1.id})");
  assert.equal(ev("S.links.length"), 1);
  assert.equal(ev("linkMet(L2)"), 'normal');
  assert.equal(ev("'met' in L2||'ams|fra' in S.pairMet"), false);
  // An express wave next to it counts as a link too, and taking it down leaves the link alone again.
  ev("S.lps=[{id:'x',a:'ams',b:'fra',o:'zr',path:[],regen:[]}];L2.met='backup';soloMet(S)");
  assert.equal(ev("linkMet({a:'ams',b:'fra'})"), 'normal', 'the wave keeps its metric');
  ev("UI.confirm='lpx';ACT.lpRm({id:'x'})");
  assert.equal(ev("S.pairMet['ams|fra']"), 'backup');
  assert.deepEqual(errors, []);
});

test('#437 the overflow of a full link goes to the link with the next metric', () => {
  const { ev, errors } = load();
  setup(ev, [0, 0, 3]);
  ev("var L3=L(2);ACT.setMetric({id:L2.id,v:'avoid'});ACT.setMetric({id:L3.id,v:'backup'});compute()");
  const loads = () => ['L1', 'L2', 'L3'].map(x => load_(ev, x)), cap = ev("capOf(L1)");
  let [a, b, c] = loads();
  assert.ok(Math.abs(a - cap) < 1e-6 && b > 0 && b < cap && c === 0, `${a} ${b} ${c}`);
  // Standby still comes last, whatever the metric.
  ev("ACT.setStandby({id:L1.id,on:1});compute()");
  [a, b, c] = loads();
  assert.ok(a === 0 && Math.abs(b - cap) < 1e-6 && c > 0, `${a} ${b} ${c}`);
  assert.deepEqual(errors, []);
});

test('#122 a link on standby idles while the others have room and takes over when they fail', () => {
  const { ev, dom, errors } = load();
  setup(ev);
  const total = ev("R.served");
  assert.ok(load_(ev, 'L1') > 0 && load_(ev, 'L2') > 0, 'active links share the load');
  ev("ACT.setStandby({id:L2.id,on:1});compute()");
  assert.equal(ev("L2.standby"), true);
  assert.ok(load_(ev, 'L1') > 0);
  assert.equal(load_(ev, 'L2'), 0, 'standby link idles');
  assert.ok(Math.abs(ev("R.served") - total) < 1e-6, 'nothing is lost');
  ev("ACT.selLink({id:L2.id});renderAll()");
  assert.match(body(dom), /On standby: idle while the other links/);
  ev("L1.cut=S.day+5;compute();renderAll()");
  assert.ok(load_(ev, 'L2') > 0, 'standby link takes over when the active one is cut');
  assert.match(body(dom), /On standby, but carrying the traffic/);
  // Every link on standby: they share the traffic like active ones, and the note does not claim the others are down.
  ev("L1.cut=0;ACT.setStandby({id:L1.id,on:1});compute();renderAll()");
  assert.ok(load_(ev, 'L1') > 0 && load_(ev, 'L2') > 0);
  assert.match(body(dom), /no active link between these cities is up/);
  ev("ACT.setStandby({id:L2.id,on:0})");
  assert.equal(ev("'standby' in L2"), false);
  assert.deepEqual(errors, []);
});

test('#122 old saves keep routing as before: per-link metrics become the pair metric', () => {
  const { ev, errors } = load();
  setup(ev);
  // Every link on avoid: the pair is on avoid.
  ev("delete S.pairMet;L1.metric='avoid';L2.metric='avoid';S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev("S.pairMet['ams|fra']"), 'avoid');
  assert.equal(ev("S.links.some(l=>'metric' in l)"), false);
  // Mixed metrics routed at the lowest one, all links carrying: no standby, normal.
  ev("S.pairMet={};S.links[0].metric='backup';S.links[1].standby='yes';S=migrate(JSON.parse(JSON.stringify(S)));compute()");
  assert.equal(ev("'ams|fra' in S.pairMet"), false);
  assert.equal(ev("S.links.some(l=>'standby' in l||'metric' in l)"), false);
  assert.ok(ev("S.links.every(l=>R.load[l.id]>0)"));
  // Junk in the new field is dropped.
  ev("S.pairMet={'ams|fra':'warp','fra|lon':'avoid'};S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.deepEqual(JSON.parse(ev("JSON.stringify(S.pairMet)")), {});
  assert.deepEqual(errors, []);
});
})();

// ─── metric-panel ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #131 on Safari: the custom metric field keeps focus through a button tap, and the panel skips re-rendering a
// focused field, so switching between multiplier and cost (or to a preset) left the old panel on screen.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const setup = (ev) => {
  ev("ACT.start({});S.cash=1e9;S.lvl=4;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});ACT.buildPop({city:'ams'});UI.via=null;openLinkModal('fra','ams');ACT.buildLink({tier:1});closeModal()");
  ev("window.L=S.links[0].id;ACT.selLink({id:L});renderAll();ACT.setMetric({id:L,v:'custom'});renderAll()");
};

test('#131 switching the custom metric mode re-renders even while the field has focus', () => {
  const { ev, dom, errors } = load();
  const d = dom.window.document;
  setup(ev);
  d.getElementById('metIn').focus();
  assert.equal(d.activeElement.id, 'metIn');
  ev("ACT.metricMode({id:L,k:'w'})");
  assert.equal(d.getElementById('metIn').getAttribute('step'), '1', 'the field is now the exact cost');
  assert.equal(+d.getElementById('metIn').value, ev("S.pairMet[edgeKey(S.links[0])].v"));
  d.getElementById('metIn').focus();
  ev("ACT.metricMode({id:L,k:'f'})");
  assert.equal(d.getElementById('metIn').getAttribute('step'), '0.1', 'and back to a multiplier');
  d.getElementById('metIn').focus();
  ev("ACT.setMetric({id:L,v:'normal'})");
  assert.equal(d.getElementById('metIn'), null, 'a preset hides the field');
  assert.deepEqual(errors, []);
});
})();

// ─── route-skip ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
const big = (ev) => ev(`S=migrate(JSON.parse(${lit(SAVE)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();compute()`);

test('clicks that change nothing routing reads skip routing; real changes route again', () => {
  const { ev, errors } = load();
  big(ev);
  ev('window.__n=0;const _c=compute;compute=function(){__n++;return _c.apply(this,arguments)}');
  ev('after()');
  ev('__n=0;after();S.log.push({d:S.day,t:"x"});after();S.cash+=1000;after()');
  assert.equal(ev('__n'), 0, 'the log and cash do not reroute');
  ev("S.transit[0].pref='low';after()");
  assert.equal(ev('__n'), 1, 'a port setting does');
  ev('R=Object.assign({},R);after()');
  assert.equal(ev('__n'), 2, 'and so does a routing result from elsewhere (a day, the worker)');
  assert.deepEqual(errors, []);
});

test('routing never even reads a field the shortcut skips (so an empty one cannot hide it)', () => {
  const { ev, errors } = load();
  big(ev);
  const read = JSON.parse(ev(`(()=>{const seen=new Set(),real=S;S=new Proxy(real,{get(t,k){if(typeof k==='string')seen.add(k);return t[k];}});try{compute();}finally{S=real;}return JSON.stringify([...seen]);})()`));
  assert.deepEqual(read.filter((k) => ev(`RK_SKIP.has(${lit(k)})`)), [], 'routing reads these: take them off RK_SKIP');
  assert.ok(read.includes('loans'), 'loans pay into the month, so routing reads them');
  assert.deepEqual(errors, []);
});
})();

// ─── route-worker ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The route worker (src/game/80-simulation/28-route-worker.js): jsdom has no Worker, so these check the parts that
// decide whether its answer is the same as routing on the page: R packed, cloned the way postMessage clones it, and
// unpacked gives the same R; tests stay on the synchronous path (a day split around its routings: tests/day-steps.slow.test.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const BIG = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
const big = (t) => { const h = load({ seed: 777 }); t.after(() => h.dom.window.close());
  h.dom.window.structuredClone = globalThis.structuredClone;   // what postMessage does between the threads
  h.ev(`S=migrate(JSON.parse(${lit(BIG)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();autoPause=()=>false;compute();`); return h; };
// R with its lazy parts (R.ef, R.fl) read out, attacks by id.
const SIG = "(()=>{const o={};for(const k in R)o[k]=R[k];o.ef={};for(const k in R.ef)o.ef[k]=R.ef[k];o.fl=(R.fl||[]).map(f=>[f.c,f.n,f.junk,f.rem,f.gt,f.gi,f.gp,f.gh,f.ti,f.ii]);return JSON.stringify(o,(k,v)=>k==='attack'?(v&&v.id):k==='ports'?undefined:v);})()";

// R.efg, which the next day's routing reads: every link's sums, Map order included (they cross as typed arrays).
const EFG = "JSON.stringify(Object.entries(R.efg).map(([k,e])=>[k,[...e.t.g],e.t.v,e.t.n,e.t.d]))";

test('R packed, cloned and unpacked is the same R, lazy parts and key order included', (t) => {
  const { ev, errors } = big(t);
  const want = ev(SIG), efg = ev(EFG);
  ev("{const {o,p,tr}=rwPack(R);const c=structuredClone({o,p},{transfer:tr});R=rwUnpack(c.o,c.p);UI.hotMap=hotByCity();}");
  assert.equal(ev(EFG), efg);
  assert.equal(ev(SIG), want);
  // Sent back to the worker after an action, a link's sums still clone whole.
  assert.equal(ev("JSON.stringify(Object.entries(structuredClone(rwEfgOut(R.efg))).map(([k,t])=>[k,[...t.g],t.v,t.n,t.d]))"), efg);
  assert.equal(ev('pniFlows(Object.keys(S.pops)[0])!==null'), true, 'the PNI list reads the unpacked flows');
  // Tests never use the worker (a day stepped through it is tests/day-steps.slow.test.js).
  assert.equal(ev('rwOn()'), false);
  assert.deepEqual(errors, []);
});

test('the worker side routes what it is sent: same R as routing on the page', (t) => {
  const { ev, errors } = big(t);
  // rwServe() in the page itself stands in for the worker: it posts back what the worker would.
  ev("window.__got=null;window.postMessage=(m)=>{window.__got=m;};");
  ev("{window.__R0=R;const prev={load:R.load,l2route:R.l2route,efg:rwEfgOut(R.efg)};const keep=S;window.__S0=JSON.stringify(S);rwServe(structuredClone({seq:1,S,...prev}));S=keep;}");
  ev("R=rwUnpack(structuredClone(__got.R),__got.ef)");
  const fromWorker = ev(SIG), hot = ev('JSON.stringify(structuredClone(__got.hot))');
  ev('R=__R0;S=JSON.parse(__S0);compute()');
  assert.equal(ev('JSON.stringify(S)'), ev('__S0'), 'routing does not change S');
  assert.equal(ev(SIG), fromWorker);
  // The full ports it found come along (the page no longer works them out again), key order included.
  assert.equal(hot, ev('JSON.stringify(UI.hotMap)'));
  assert.ok(Object.keys(JSON.parse(hot)).length > 5, 'some ports are full on the big network');
  assert.deepEqual(errors, []);
});
})();

// ─── routing-modal ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e8;S.lvl=4;S.nextFail=1e9;S.nextEvent=1e9;ACT.launchBB({city:'fra'})";

test('the backbone, Auto-TE and DDoS settings open from a button at the top of the NOC tab', () => {
  const { ev, dom, errors } = load();
  const doc = dom.window.document;
  ev(start + ";UI.left='noc';UI.leftOpen=true;UI.sel=null;renderLeft()");
  const left = doc.getElementById('leftBody');
  const b = left.querySelector('[data-act=routingOpen]');
  assert.ok(b, 'the button is there');
  assert.ok(left.querySelector('.btns').contains(b), 'in the first row of buttons, above the notifications');
  assert.doesNotMatch(left.textContent, /Auto-RTBH|Install Auto-TE/, 'the settings no longer sit in the tab');
  b.click();
  assert.equal(ev("$('modal').hidden"), false);
  const m = () => doc.getElementById('modalCard').textContent;
  assert.match(m(), /Routing & DDoS/);
  assert.match(m(), /Backbone/); assert.match(m(), /Auto-TE/); assert.match(m(), /Auto-RTBH: off/);
  // An action inside redraws the modal in place.
  doc.querySelector('#modalCard [data-act=ddosAuto]').click();
  assert.equal(ev('S.ddosAuto.rtbh'), true);
  assert.match(m(), /Auto-RTBH: on/);
  doc.querySelector('#modalCard [data-act=coreUp]').click();
  assert.equal(ev('S.core.lv'), 1);
  assert.equal(ev("$('modal').hidden"), false, 'still open after buying');
  assert.ok(doc.querySelector('#modalCard [data-act=coreSet]'), 'with the new level to pick');
  // Other modals are left alone.
  ev("closeModal();ACT.opsOpen()");
  assert.doesNotMatch(m(), /Auto-RTBH/);
  assert.deepEqual(errors, []);
});
})();

// ─── traceroute ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('traceroute shows an embedded cache hop only when a cache is the exit', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0");
  ev("S.pops.fra.bb={d:20/NSH.cfl};ACT.buyTransit({city:'fra',net:'cog',tier:1});compute()");
  // The hops, without the "traceroute to …" header line.
  const trace = () => { const r = ev("traceroute('fra',{net:'cfl'})"); return { ...r, hops: r.text.split('\n').slice(1).join('\n') }; };
  const before = trace();
  assert.match(before.why, /Cogentle/, 'over transit');
  assert.doesNotMatch(before.hops, /cache-|embedded cache/, 'no cache hop without a cache');
  assert.match(before.hops, /www\.crowdflare\.example/, 'ends at the network itself');
  ev("ACT.cache({city:'fra',net:'cfl'});compute()");
  assert.equal(ev('S.caches.length'), 1);
  const after = trace();
  assert.match(after.hops, /cache-crowdflare\.fra\..*embedded cache in your rack$/, 'the cache is the last hop');
  assert.doesNotMatch(after.hops, /cogentle|www\.crowdflare/, 'nothing leaves the network');
  assert.deepEqual(errors, []);
});
})();

// ─── traceroute-modes ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// A triangle: Frankfurt-Amsterdam direct, or round through Paris.
function setup(ev) {
  ev("ACT.start({});S.cash=1e9;S.lvl=4;S.nextFail=1e9;S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0");
  ev("ACT.launchBB({city:'fra'});ACT.buildPop({city:'par'});ACT.buildPop({city:'ams'});for(const c in S.pops){S.pops[c].rgen=3;S.pops[c].routers=2}");
  [['fra', 'par'], ['par', 'ams'], ['fra', 'ams']].forEach(([a, b], i) => ev(`UI.via=null;openLinkModal('${a}','${b}');ACT.buildLink({tier:1});closeModal();S.links[S.links.length-1].tag=${i}`));
  ev("var D=S.links.find(l=>l.tag===2);compute()");
}
const hops = (ev, mode) => ev(`trPaths('fra',${lit(mode)}).path('ams').length`);

test('a trace can follow the metrics, the lowest latency or the quietest links', () => {
  const { ev, errors } = load();
  setup(ev);
  assert.equal(hops(ev, 'normal'), 1, 'the short way round is the direct link');
  ev("ACT.setMetric({id:D.id,v:'avoid'})");
  assert.equal(hops(ev, 'normal'), 2, 'an avoided direct link sends the metric route round through Paris');
  assert.equal(hops(ev, 'fast'), 1, 'but lowest latency ignores the metric and goes direct');
  ev("ACT.setMetric({id:D.id,v:'normal'});compute()");
  assert.equal(hops(ev, 'scenic'), 1, 'with nothing busy, scenic is the plain route');
  ev("R.load[D.id]=capOf(D)*0.95");
  assert.equal(hops(ev, 'scenic'), 2, 'a busy direct link sends scenic round the quiet way');
  assert.equal(hops(ev, 'normal'), 1, 'while the metric route does not care');
  assert.equal(ev("trPaths('fra').path('ams').length"), 1, 'old callers without a mode still follow the metrics');
  assert.equal(JSON.parse(ev("JSON.stringify(traceroute('fra',{city:'ams'},'nonsense'))")).text.includes('traceroute to'), true, 'an unknown mode falls back');
  assert.deepEqual(errors, []);
});
})();
