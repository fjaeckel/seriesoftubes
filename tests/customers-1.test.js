// Customers and sales: offers, contracts, renewals, paths, latency and diversity asks. (part 1 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── charters ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Charters (#300): a Normal game asks what it is building before anything else, in a popup that waits for an answer:
// Global backbone, Low-latency boutique or Cable broker. The broker builds and lights glass from day one at the usual
// prices, runs its own goal ladder and wins Glass Baron; everything else unlocks by level as always. Classic networks
// may lay their own subsea cable from customer level 9 as well as after the Tier 1 win.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { load } = require('./harness');

const modal = (ev) => ev("document.getElementById('modal').hidden?'':document.getElementById('modal').className");
function picked(k, opts) {
  const h = load({ seed: 300, ...opts });
  h.ev(`ACT.start({});ACT.charter({k:'${k}'})`);
  return h;
}
// A dark fiber of your own, ready and lit, between two cities with POPs.
const df = (id, a, b, more = '') => `(()=>{for(const c of ['${a}','${b}'])S.pops[c]=S.pops[c]||{day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:RG.length-1};
  S.links.push({id:'${id}',a:'${a}',b:'${b}',kind:'df',own:true,sys:'roadm',ch:['tp16','tp16'],km:kmBetween('${a}','${b}'),sub:isSub('${a}','${b}'),cable:null,mo:0,trench:'${id}',cut:0,day:0,ready:0,spares:false${more}});})()`;

test('a new Normal game asks for its charter first, and the popup waits for an answer', () => {
  const { ev, dom, errors } = load({ seed: 300 });
  ev('window.__TUBES_CHARTER__=true;ACT.start({})');
  assert.equal(modal(ev), 'charter', 'the picker is open, and an open window holds the clock');
  const opts = [...dom.window.document.querySelectorAll('#modalCard .chopt')].map((b) => JSON.parse(b.dataset.args).k);
  assert.deepEqual(opts, ['hyper', 'global', 'boutique', 'broker'], 'the Hyperscaler first, then the classic game');
  assert.match(dom.window.document.getElementById('modalCard').textContent, /Glass Baron/, 'each charter says what it is and how it wins');
  assert.equal(ev('UI.tutLater'), true, 'the tutorial waits for the charter');
  // Escape, or anything that closes the window, does not get past it.
  ev("dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
  assert.equal(modal(ev), 'charter');
  ev('closeModal();renderAll()');
  assert.equal(modal(ev), 'charter', 'closed some other way, it comes straight back');
  dom.window.document.querySelector('#modalCard [data-args*="broker"]').click();
  assert.equal(ev('S.charter'), 'broker');
  assert.equal(ev('S.chartSet'), true);
  assert.equal(modal(ev), '', 'signed: the window closes and the game runs');
  assert.equal(ev('UI.tutLater'), false, 'and the tutorial may start');
  ev("ACT.charter({k:'global'})");
  assert.equal(ev('S.charter'), 'broker', 'one charter for the life of the network');
  assert.deepEqual(errors, []);
});

test('the other charters keep their gates; own subsea cables open at level 9 for everyone (#300)', () => {
  for (const k of ['global', 'boutique']) {
    const { ev, errors } = picked(k);
    assert.equal(ev('glassLvl()'), 1);
    assert.equal(ev("techOk('opt','tp16',OPT.tp16.lvl)"), false, `${k}: optics still follow the level`);
    assert.equal(ev('digMul()'), ev('PIONEER'));
    ev("ACT.buildPop({city:'ams'});UI.pending={a:'fra',b:'ams'};UI.dfSrc='lease';UI.dfSys='lite';ACT.orderDf()");
    assert.equal(ev("S.links.filter(l=>l.kind==='df').length"), 0, `${k}: no dark fiber at level 1`);
    ev('S.lvl=8');
    assert.equal(ev('cabOpen()'), false);
    assert.match(ev("ownCabWhy('lon','nyc')"), /level 9, or Tier 1/);
    ev('S.lvl=9');
    assert.equal(ev('cabOpen()'), true, `${k}: level 9 lays its own subsea cable`);
    ev('S.lvl=1;S.won=true');
    assert.equal(ev('cabOpen()'), true, `${k}: so does a Tier 1 at any level`);
    assert.deepEqual(errors, []);
  }
});

test('the broker runs its own ladder, every goal can be met, and Glass Baron is its own win', () => {
  const { ev, dom, errors } = picked('broker');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(goals().map(g=>g.id))')),
    ['bk_df', 'bk_wave', 'bk_pair', 'bk_sea', 'bk_deal', 'bk_10k', 'bk_16t', 'bk_c4', 'bk_10t', 'bk_win']);
  ev("ACT.leftTab({t:'goals'});renderAll()");
  assert.match(dom.window.document.getElementById('left').textContent, /0\/10/);
  assert.match(dom.window.document.getElementById('left').textContent, /Glass Baron/, 'the Glass Baron card');
  const ok = (id) => ev(`BROKER_GOALS.find(g=>g.id==='${id}').ok()`);
  for (const id of ['bk_df', 'bk_wave', 'bk_pair', 'bk_sea', 'bk_deal', 'bk_10k', 'bk_16t', 'bk_c4', 'bk_10t', 'bk_win']) assert.equal(ok(id), false, `${id} not met on day 0`);
  // Glass across Europe, and cables over the oceans onto six continents.
  ev(df('e1', 'fra', 'ams') + ';' + df('e2', 'ams', 'ham'));
  for (const [id, a, b] of [['s1', 'lon', 'nyc'], ['s2', 'sin', 'per'], ['s3', 'for', 'lag']]) ev(df(id, a, b));
  ev('compute()');
  assert.equal(ok('bk_df'), true);
  assert.equal(ok('bk_sea'), true);
  assert.equal(ok('bk_16t'), true, 'fra–ams–ham, 3.2T each');
  assert.equal(ok('bk_c4'), true);
  assert.equal(ev('cableConts()'), 6);
  assert.ok(ok('bk_10k'), `${Math.round(ev('glassKm()'))} km of own glass`);
  // A seat on a consortium cable, or a leased IRU, is not your own glass.
  assert.equal(ev("ownGlassL({kind:'df',own:true,seat:true,ready:0})||ownGlassL({kind:'df',own:false,ready:0})"), false);
  // Carriers buy: a wave, a pair, a delivered subsea deal of 12.8T worth more than $1M a month.
  ev(`S.biz.push({id:'w',type:'wwave',city:'fra',city2:'ams',link:'e1',slots:2,bw:1,rate:3000,reqs:[],mood:100,since:0,name:'W'},
    {id:'p',type:'dfpair',city:'ams',city2:'ham',link:'e2',bw:1,rate:2000,reqs:[],mood:100,since:0,name:'P'},
    {id:'d',type:'capsub',city:'lon',city2:'nyc',bw:12800,rate:90,reqs:[],mood:100,since:0,live:true,due:400,name:'D'});S.stats.capDone=1;`);
  for (const id of ['bk_wave', 'bk_pair', 'bk_deal', 'bk_10t', 'bk_win']) assert.equal(ok(id), true, id);
  assert.equal(ev('capSoldG()'), 800 + 12800, 'waves at 400G each, plus subsea capacity; a dark pair is the buyer’s to light');
  // A deal not yet delivered sells nothing.
  ev("S.biz.find(b=>b.id==='d').live=false");
  assert.equal(ok('bk_win'), false);
  ev("S.biz.find(b=>b.id==='d').live=true");
  const cash = ev('S.cash');
  ev('checkGoals()');
  assert.equal(ev('goals().every(g=>S.done[g.id]!==undefined)'), true, 'the whole ladder');
  assert.equal(ev('S.cash') - cash, ev('BROKER_GOALS.reduce((a,g)=>a+g.r,0)'), 'every reward paid');
  assert.ok(ev('S.baronWon') > 0, 'Glass Baron won');
  assert.equal(ev('!!S.won'), false, 'Tier 1 is still its own thing');
  assert.equal(ev("S.ach&&S.ach.baron!==undefined"), true, 'with its badge');
  assert.match(ev("document.getElementById('modalCard').textContent"), /Glass Baron/);
  assert.equal(ev("Object.keys(S.done).some(k=>GOALS.some(g=>g.id===k))"), false, 'the classic ladder is untouched');
  assert.deepEqual(errors, []);
});

test('saves keep the broker and its win, and refuse charters that do not exist', () => {
  const { ev, errors } = picked('broker');
  ev('S.baronWon=1234');
  const s = JSON.parse(ev('JSON.stringify(S)'));
  ev(`S=migrate(${JSON.stringify(s)})`);
  assert.deepEqual([ev('S.charter'), ev('S.baronWon'), ev('charter()')], ['broker', 1234, 'broker']);
  ev(`S=migrate(${JSON.stringify({ ...s, charter: 'evil', baronWon: 'x' })})`);
  assert.deepEqual([ev('S.charter'), ev('S.baronWon')], ['global', 0]);
  ev(`S=migrate(${JSON.stringify(s)});S.scn={id:'x'}`);
  assert.equal(ev('charter()'), 'global', 'a scenario plays as the classic game');
  assert.equal(ev('glassLvl()'), ev('lvl()'));
  assert.deepEqual(errors, []);
});

test('a save from the deleted Streaming service plays on as Global backbone, without its state', () => {
  const { ev, errors } = picked('global');
  const s = JSON.parse(ev('JSON.stringify(S)'));
  const old = { ...s, charter: 'content', cnt: { cc: { DE: { d: 40, since: 3 } }, dc: { [s.home]: { t: 2, ready: 0 } }, box: [], won: 0 } };
  ev(`S=migrate(${JSON.stringify(old)})`);
  assert.deepEqual([ev('S.charter'), ev('charter()'), ev("'cnt' in S"), ev('S.chartSet')], ['global', 'global', false, true]);
  // Through the file loader too, as a player would open it.
  const p = JSON.parse(ev(`JSON.stringify((()=>{const r=parseSave(${lit(JSON.stringify(old))});if(r.err)return {err:r.err};const m=migrate(r.s);return {charter:m.charter,cnt:'cnt' in m};})())`));
  assert.deepEqual(p, { charter: 'global', cnt: false });
  ev('compute();for(let i=0;i<3;i++)dayTick();renderLeft()');
  assert.deepEqual(errors, []);
});
})();

// ─── customer-paths ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Moving a customer to another path between the same two POPs: fiber customers to another fiber, circuits by a pin.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// New York and Ashburn, with Boston as the way round, for the test's sake. Fiber a is the direct one, on its own trench;
// b runs beside it in the same trench; c is direct on another trench; d and e go through Boston on trenches of their own.
const fib = (id, a, z, km, trench, n = 8) => `S.links.push({id:'${id}',a:'${a}',b:'${z}',kind:'df',own:true,sys:'roadm',pairs:1,ch:Array(${n}).fill('zr4'),km:${km},sub:false,cable:null,mo:1,trench:'${trench}',cut:0,day:0,ready:0,spares:false});`;
const BASE = "ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0;S.lvl=13;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');" +
  "for(const c of ['nyc','ash','bos'])if(!S.pops[c])S.pops[c]={day:0,bb:null,boost:0,down:0,routers:4,gen:false,rgen:RG.length-3};S.links=[];" +
  fib('a', 'nyc', 'ash', 350, 'ta') + fib('b', 'nyc', 'ash', 350, 'ta') + fib('c', 'ash', 'nyc', 420, 'tc') + fib('d', 'nyc', 'bos', 130, 'td') + fib('e', 'bos', 'ash', 220, 'te');
const hasCities = (ev) => ev("['nyc','ash','bos'].every(isCity)");
const wave = "S.biz.push({id:'w',type:'wwave',name:'Zay-No Fiber',city:'nyc',city2:'ash',link:'a',slots:2,bw:1,rate:9000,reqs:[],mood:80,since:0,day:0,route:'normal',what:'x'});";
const circuit = (bw = 100) => `S.biz.push({id:'k',type:'l2vpn',name:'Big Circuit',city:'nyc',city2:'ash',bw:${bw},rate:10,reqs:[],mood:80,since:0,day:0,route:'normal'});`;
function game(t, extra = '') { const h = load({ seed: 777 }); t.after(() => h.dom.window.close());
  h.ev(BASE); assert.equal(hasCities(h.ev), true); h.ev(extra + 'compute();'); return h; }
const biz = (ev, id, k) => ev(`S.biz.find(b=>b.id===${lit(id)}).${k}`);
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const modal = (ev) => ev("document.getElementById('modal').textContent");

test('a wave moves to another fiber: free, its channels go with it, and the first choice is on another trench', (t) => {
  const { ev, errors } = game(t, wave);
  const cash = ev('S.cash');
  assert.deepEqual(JSON.parse(ev("JSON.stringify(fiberTargets(S.biz[0]).map(x=>[x.l.id,x.diverse,x.no]))")), [['c', true, ''], ['b', false, '']]);
  assert.equal(ev("soldSlots(S.links.find(l=>l.id==='a'))"), 2);
  ev("ACT.pathOpen({id:'w'})");
  assert.match(modal(ev), /Fully diverse/); assert.match(modal(ev), /Same trench/);
  ev("ACT.pathMove({id:'w',link:'c'})");
  assert.equal(biz(ev, 'w', 'link'), 'c');
  assert.equal(ev("soldSlots(S.links.find(l=>l.id==='a'))"), 0);
  assert.equal(ev("soldSlots(S.links.find(l=>l.id==='c'))"), 2);
  assert.equal(ev('S.cash'), cash, 'free');
  assert.equal(biz(ev, 'w', 'rate'), 9000, 'the contract stands');
  assert.equal(ev("document.getElementById('modal').hidden"), true);
  assert.deepEqual(errors, []);
});

// Four managed 400G waves, 1.6T in all, carved out of fiber a's lit capacity.
const mwave = (id = 'm', link = 'a', g = 400, slots = 4) => `S.biz.push({id:'${id}',type:'mwave',g:${g},name:'Photon Express',city:'nyc',city2:'ash',link:'${link}',slots:${slots},bw:1,rate:5000,reqs:[],mood:80,since:0,day:0,route:'normal',what:'x'});`;

test('managed waves need that much spare lit capacity on the new fiber, on leased fiber too, and their capacity moves with them', (t) => {
  // c has 1.6T lit, but a quarter is kept back: 1.2T spare, room for three of the four. b has 3.2T: 2.4T spare.
  const { ev, errors } = game(t, mwave() + "S.cm.hold=25;S.links.find(l=>l.id==='c').ch=Array(4).fill('zr4');");
  const no = () => JSON.parse(ev("JSON.stringify(Object.fromEntries(fiberTargets(S.biz[0]).map(x=>[x.l.id,x.no])))"));
  assert.match(no().c, /Not enough spare capacity/);
  assert.equal(no().b, '');
  ev("ACT.pathMove({id:'m',link:'c'})");
  assert.equal(biz(ev, 'm', 'link'), 'a', '1.6T does not fit in 1.2T');
  // A leased fiber is lit capacity like any other: the reason is the room, not whose glass it is.
  ev("S.links.find(l=>l.id==='b').own=false;S.links.find(l=>l.id==='c').own=false;");
  assert.equal(no().b, '');
  assert.doesNotMatch(no().c, /own fiber/);
  assert.match(no().c, /spare capacity/);
  // What the fiber gives your own traffic follows the waves, at once.
  assert.equal(ev("mwG(S.links.find(l=>l.id==='a'))"), 1600);
  ev("ACT.pathMove({id:'m',link:'b'})");
  assert.equal(biz(ev, 'm', 'link'), 'b');
  assert.equal(ev("mwG(S.links.find(l=>l.id==='a'))"), 0);
  assert.equal(ev("mwG(S.links.find(l=>l.id==='b'))"), 1600);
  assert.equal(ev("dfCap0(S.links.find(l=>l.id==='a'))"), 3200);
  assert.equal(ev("dfCap0(S.links.find(l=>l.id==='b'))"), 1600);
  assert.match(biz(ev, 'm', 'what'), /4/);
  assert.deepEqual(errors, []);
});

test('a pinned circuit rides its path, and takes the load off the direct fibers', (t) => {
  const { ev, errors } = game(t, circuit(100));
  const cash = ev('S.cash');
  const load = () => JSON.parse(ev("JSON.stringify(Object.fromEntries(['a','b','c','d','e'].map(i=>[i,R.load[i]||0])))"));
  const direct = load();
  assert.equal(Math.round(direct.a + direct.b + direct.c), 100, 'by default it takes the direct edge');
  assert.equal(Math.round(direct.d), 0);
  const T = JSON.parse(ev("JSON.stringify(circuitTargets(S.biz[0]))"));
  assert.deepEqual(T.now, ['nyc', 'ash']);
  assert.deepEqual(T.alts.map((x) => x.p), [['nyc', 'bos', 'ash']]);
  assert.equal(T.alts[0].shared, 0, 'nothing in common with the direct fibers');
  // Today's path has its km and latency, added up as the alternatives' are, and the same latency the panel shows.
  assert.equal(T.km, 350);
  assert.ok(Math.abs(T.lat - ev("R.l2lat.k")) < 1e-9, 'the same latency as routing');
  ev("ACT.pathOpen({id:'k'})");
  assert.match(modal(ev), new RegExp(reEsc(`Now onNew York → Ashburn350 km · ${T.lat.toFixed(1)} ms`)));
  assert.match(modal(ev), /Fully diverse/);
  ev("ACT.pathPin({id:'k',via:'nyc,bos,ash'})");
  const on = load();
  assert.equal(Math.round(on.a + on.b + on.c), 0);
  assert.equal(Math.round(on.d), 100); assert.equal(Math.round(on.e), 100);
  assert.equal(ev("R.l2.k"), 100);
  assert.ok(ev('R.l2lat.k') > 0);
  assert.equal(ev('S.cash'), cash, 'free');
  assert.deepEqual(errors, []);
});

test('a pin falls back to routing while a link on it is down, comes back by itself, and can be undone', (t) => {
  const { ev, errors } = game(t, circuit(100) + "S.biz[0].pin=['nyc','bos','ash'];");
  assert.equal(ev('Math.round(R.load.d)'), 100);
  ev("S.links.find(l=>l.id==='e').cut=S.day+9;compute();");
  assert.equal(ev('Math.round(R.load.d||0)'), 0, 'off the broken path');
  assert.equal(ev('R.l2.k'), 100, 'and the customer keeps its service');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.biz[0].pin)')), ['nyc', 'bos', 'ash'], 'the pin is kept');
  assert.equal(ev('pinUp(S.biz[0])'), false);
  assert.match(ev('pathCtl(S.biz[0])'), /That path is down/);
  ev("S.links.find(l=>l.id==='e').cut=0;compute();");
  assert.equal(ev('Math.round(R.load.d)'), 100, 'back by itself');
  assert.doesNotMatch(ev('pathCtl(S.biz[0])'), /That path is down/);
  ev("ACT.pathOpen({id:'k'})");
  assert.match(modal(ev), /Let routing choose again/);
  ev("ACT.pathAuto({id:'k'})");
  assert.equal(ev("S.biz[0].pin===undefined"), true);
  assert.equal(ev('Math.round(R.load.d||0)'), 0);
  assert.deepEqual(errors, []);
});

test('saves: a pin survives a reload, and a bad one is dropped, leaving old saves alone', (t) => {
  const { ev, errors } = game(t, circuit(100) + "S.biz[0].pin=['nyc','bos','ash'];");
  const again = (pin) => ev(`(()=>{const s=JSON.parse(JSON.stringify(packSave(S)));s.biz[0].pin=${lit(pin)};return JSON.stringify(migrate(s).biz[0].pin);})()`);
  assert.deepEqual(JSON.parse(again(['nyc', 'bos', 'ash'])), ['nyc', 'bos', 'ash']);
  for (const bad of ['nyc', [], ['nyc'], ['nyc', 'nowhere', 'ash'], ['bos', 'ash'], ['nyc', 'bos'], ['nyc', 'bos', 'nyc', 'ash'], [1, 2], { a: 1 }])
    assert.equal(again(bad), undefined, JSON.stringify(bad));
  assert.equal(ev("(()=>{const s=JSON.parse(JSON.stringify(packSave(S)));delete s.biz[0].pin;return migrate(s).biz[0].pin===undefined;})()"), true);
  // Not a circuit: no pin.
  assert.equal(ev("(()=>{const s=JSON.parse(JSON.stringify(packSave(S)));s.biz[0].type='wwave';s.biz[0].pin=['nyc','ash'];return migrate(s).biz[0].pin===undefined;})()"), true);
  // A stale pin (a POP on it was closed) does no harm: routing carries the circuit.
  ev("delete S.pops.bos;S.links=S.links.filter(l=>l.a!=='bos'&&l.b!=='bos');compute();");
  assert.equal(ev('R.l2.k'), 100);
  assert.deepEqual(errors, []);
});
})();

// ─── de-kicks-price-cap ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e12;S.nextFail=1e9;S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyIx({city:'fra',tier:1,signed:1});S.dk=S.dk||dkState();S.dk.m.fra=2";

test('DE-Kicks harmonisation raises the price for years, then stops at a ceiling', () => {
  const { ev, errors } = load();
  ev(start);
  assert.equal(ev("S.ixp.fra"), 1, 'joined the DE-Kicks exchange');
  const base = ev("PORT[1].ix*ixMul('fra')");
  ev("for(let d=1;d<=360*10;d++)dkTick(d)");
  const tenYears = ev("dkMult('fra')");
  assert.ok(tenYears > 2 && tenYears <= ev("DK_MAX"), 'it still climbs at first');
  ev("for(let d=360*10;d<=360*70;d++)dkTick(d)");
  assert.equal(ev("dkMult('fra')"), ev("DK_MAX"), 'sixty more years stay at the ceiling');
  assert.equal(ev("ixPortMo('fra',1)"), Math.round(base * ev("DK_MAX")), 'so the port costs a few times list, never a hundred');
  assert.deepEqual(errors, []);
});

test('a save that already ran away reads as the ceiling, and a capped price stops announcing rises', () => {
  const { ev, errors } = load();
  ev(start);
  ev("S.dk.m.fra=40");
  assert.equal(ev("dkMult('fra')"), ev("DK_MAX"));
  ev("S.inc=[];S.dk.add.fra=[]");
  const day = ev("(()=>{for(let d=1;d<400;d++)if((d+hstr('fra')%90)%365===0)return d;})()");
  ev(`Math.random=()=>0.9;toast=(...a)=>{(window.__t=window.__t||[]).push(a[0])};dkTick(${day})`);
  assert.equal(ev("(window.__t||[]).filter(t=>/harmonised/i.test(t)).length"), 0, 'no "prices up" toast at the ceiling');
  assert.deepEqual(errors, []);
});

test('loading a save clamps a runaway DE-Kicks price and the quote it remembers, so rejoining is not quoted at 40× list', () => {
  const { ev, errors } = load();
  ev(start);
  ev("S.dk.m.fra=40;S.dk.lastQ={fra:{m:40,h:3,until:S.day+365}};S.dk.m.mad='x';S=sanitize(S)||S");
  assert.equal(ev("S.dk.m.fra"), ev("DK_MAX"));
  assert.equal(ev("S.dk.lastQ.fra.m"), ev("DK_MAX"));
  assert.equal(ev("'mad' in S.dk.m"), false, 'junk is dropped');
  assert.deepEqual(errors, []);
});
})();

// ─── offer-path-note ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A point-to-point offer says whether its cities are joined today. It is information only: signing does not wait for it.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('a circuit offer asks for a path between its cities, which shows but never stops you signing', (t) => {
  const h = load({ seed: 300 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});S.cash=1e9;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.links=[];S.offers=[];" +
    "for(const c of ['fra','ams'])S.pops[c]=S.pops[c]||{day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:RG.length-1};" +
    "S.offers.push({id:'p1',city:'fra',city2:'ams',bw:1,rate:100,reqs:[],exp:S.day+30,type:'l2vpn',name:'Pathless'});pathReqs(0);compute()");
  assert.equal(h.ev('S.offers[0].reqs.join()'), 'path', 'the day\'s circuit offers ask for it');
  assert.match(h.ev('reqList(S.offers[0])'), /✗<\/b> A path between Frankfurt and Amsterdam/);
  assert.equal(h.ev('dlSt(S.offers[0])'), 1, 'a requirement not met, but still signable');
  assert.equal(h.ev("rvYou(S.offers[0]).miss.includes(tr('rivals.miss_reqs'))"), false, 'a rival bidding on it gains nothing');
  h.ev("S.links.push({id:'l1',a:'fra',b:'ams',kind:'wave',tier:2,km:kmBetween('fra','ams'),sub:false,cable:null,mo:0,cut:0,day:0,ready:0});compute()");
  assert.match(h.ev('reqList(S.offers[0])'), /✓<\/b> A path between Frankfurt and Amsterdam/);
  assert.equal(h.ev('dlSt(S.offers[0])'), 2);
  h.ev("S.links=[];compute();ACT.accept({id:'p1'})");
  assert.equal(h.ev("S.biz.some(b=>b.name==='Pathless')"), true, 'signed with no path');
  assert.equal(h.ev("bizWhy(S.biz.find(b=>b.name==='Pathless')).length"), 1, 'the missing path counts once, as no bandwidth');
  assert.deepEqual(h.errors, []);
});
})();

// ─── deals-offer-warnings ──────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #513: an offer shows the same warnings in the Deals tab as in its city's panel: a cloud tenant's bundle, what it wants
// from you that you do not have yet, no slot left for it. Such an offer is not "ready to sign".
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function game(t, w = 360) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(`ACT.start({});ACT.charter({k:'hyper'});closeModal();S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;UI.speed=0;window.innerWidth=${w};` +
    "S.offers=[hsOffer('ent',S.home,10)];compute()");
  return h;
}
const deals = (h) => { h.ev("ACT.leftTab({t:'deals'})"); return h.dom.window.document.getElementById('leftBody'); };
const city = (h) => { h.ev("selectCity(S.home);UI.tab='cust';renderPanel()"); return h.dom.window.document.getElementById('panelBody'); };
const whys = (el) => [...el.querySelectorAll('.why')].map((x) => x.textContent.trim()).filter((x) => /Wants:|slot/i.test(x));

test('#513 a cloud tenant\'s wants show in the Deals tab as they do in the city, and it is not ready to sign', (t) => {
  const h = game(t);
  const wants = JSON.parse(h.ev('JSON.stringify(hsOfferWants(S.offers[0]))'));
  assert.ok(wants.length > 0, 'the tenant wants something you do not have');
  const inCity = whys(city(h)), inDeals = whys(deals(h));
  assert.ok(inCity.some((x) => x.includes(wants[0])), 'the city shows it');
  assert.deepEqual(inDeals, inCity, 'the Deals tab shows the same');
  assert.match(deals(h).querySelector('.dl-o').textContent, /☁️/, 'and what the bundle is');
  assert.equal(h.ev('dlSt(S.offers[0])'), 1, 'not ready to sign');
  assert.doesNotMatch(deals(h).querySelector('.dl-o').textContent, /Ready to sign/);
  assert.deepEqual(h.errors, []);
});
})();

// ─── deals-tab ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Deals tab puts what needs you first: unhappy customers and renewal haggles, then the offers you can sign today,
// then the ones that need work, then one line each for the seat, conferences, the sales desk and the level. Offers are
// short cards whose fine print unfolds; many offers get filter chips and a first page. The tab bar counts what you can
// act on, red while customers are unhappy.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const start = "ACT.start({});S.cash=1e9;S.lvl=6;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;S.offers=[];";
const offer = (o) => `S.offers.push(${lit({ city: 'fra', bw: 1, rate: 600, reqs: [], exp: 30, type: 'dia', ...o })});`;
// Frankfurt and Amsterdam are yours, Bude is not.
function setup(extra = '') {
  const h = load();
  h.ev(start + "ACT.launchBB({city:'fra'});ACT.buildPop({city:'ams'});" + extra + 'compute();UI.left="deals";UI.leftOpen=true;UI.sel=null;renderAll()');
  h.doc = h.dom.window.document;
  h.body = () => h.doc.getElementById('leftBody');
  h.names = () => [...h.body().querySelectorAll('.dl-o .nm')].map((e) => e.firstChild.textContent.trim());
  return h;
}

test('offers you can sign come first, then those that need work, each with its state and the right button', () => {
  const h = setup(offer({ id: 'pop', name: 'Needs Bude', city2: 'bde', type: 'l2vpn', exp: 5 })
    + offer({ id: 'req', name: 'Wants Generator', reqs: ['gen'], exp: 8 })
    + offer({ id: 'late', name: 'Ready Later', exp: 40 })
    + offer({ id: 'soon', name: 'Ready Soon', exp: 12, refN: 'Big Fan Ltd', reqs: ['puns'] }));
  const { ev, errors, body } = h;
  assert.deepEqual(h.names(), ['Ready Soon', 'Ready Later', 'Wants Generator', 'Needs Bude']);
  const card = (n) => [...body().querySelectorAll('.dl-o')].find((r) => r.querySelector('.nm').textContent.startsWith(n));
  assert.match(card('Ready Soon').textContent, /✓ Ready to sign · 1 special requirement/);
  assert.ok(card('Ready Soon').querySelector('[data-act=accept]'));
  assert.match(card('Wants Generator').textContent, /1 requirement not met yet/);
  assert.match(card('Wants Generator').textContent, /✗ .*generator/i, 'what is missing stays in sight');
  assert.ok(card('Wants Generator').querySelector('[data-act=acceptFix]'), 'and the button that buys it');
  assert.match(card('Needs Bude').textContent, /Needs a POP in Bude/);
  assert.equal(JSON.parse(card('Needs Bude').querySelector('[data-act=focusCity]').dataset.args).city, 'bde');
  assert.ok(!card('Needs Bude').querySelector('[data-act=accept]'));
  assert.ok(card('Needs Bude').querySelector('.dl-d.soon'), 'five days left is a red countdown');
  assert.ok(!card('Ready Later').querySelector('.dl-d.soon'));
  // The fine print of a ready offer is one tap away: who referred them, the requirements it already meets.
  assert.doesNotMatch(card('Ready Soon').textContent, /Referred by Big Fan Ltd/);
  card('Ready Soon').querySelector('[data-act=dealsFold]').click();
  assert.match(card('Ready Soon').textContent, /Referred by Big Fan Ltd/);
  assert.match(card('Ready Soon').textContent, /✓ .*puns/i);
  assert.equal(card('Ready Soon').querySelector('[data-act=dealsFold]').getAttribute('aria-expanded'), 'true');
  // Accept still signs from the card.
  ev("ACT.accept({id:'late'})");
  assert.ok(ev("S.biz.some(b=>b.id==='late')"));
  assert.ok(!h.names().includes('Ready Later'));
  assert.deepEqual(errors, []);
});

test('the Deals badge counts what you can act on, red while customers are unhappy, on a phone and on a desktop', () => {
  const h = setup(offer({ id: 'a', name: 'A' }) + offer({ id: 'b', name: 'B' }) + offer({ id: 'c', name: 'C', city2: 'bde', type: 'l2vpn' }));
  const { ev, dom, errors, doc } = h;
  const deskCnt = () => doc.querySelector('#leftTabs [data-args*="deals"] .cnt');
  assert.equal(deskCnt().textContent, '2', 'two offers you can sign; the one that needs a POP is not counted');
  assert.ok(!deskCnt().classList.contains('red'));
  ev("S.biz.push({id:'hg',city:'fra',name:'H',type:'dia',bw:5,rate:600,reqs:[],mood:90,since:0,te:S.day+20,mk:1,hag:{rate:540,until:S.day+20}});renderAll()");
  assert.equal(deskCnt().textContent, '3', 'and a haggle waiting for an answer');
  ev("S.biz.push({id:'sad',city:'fra',name:'G',type:'dia',bw:1,rate:600,reqs:[],mood:10,since:0,te:S.day+300,mk:1});renderAll()");
  assert.ok(deskCnt().classList.contains('red'), 'red while a customer is unhappy');
  dom.window.innerWidth = 390;
  ev("UI.started=true;ACT.phoneTab({t:'deals'})");
  const phone = () => doc.querySelector('#tabbar [data-args*="deals"] .cnt');
  assert.equal(phone().textContent, '3');
  assert.ok(phone().classList.contains('red'));
  ev("S.offers=[];S.biz.find(b=>b.id==='hg').hag=null;renderAll()");
  assert.ok(phone().classList.contains('dot'), 'nothing to sign, but unhappy customers: a red dot');
  ev("S.biz=S.biz.filter(b=>b.id!=='sad');renderAll()");
  assert.equal(phone(), null, 'nothing at all: no badge');
  assert.deepEqual(errors, []);
});

test('the Deals tab fits a 360 px phone with long offers', () => {
  const h = setup(offer({ id: 'x', name: 'A Very Long Business Name Incorporated International', reqs: ['gen', 'routers', 'puns'], city2: 'ams', type: 'l2vpn' }));
  const { ev, dom, errors } = h;
  dom.window.innerWidth = 360;
  ev("UI.started=true;ACT.phoneTab({t:'deals'})");
  assert.ok(h.body().querySelector('[data-act=acceptFix]'));
  assert.doesNotMatch(h.body().textContent, /\b(deals|hud_and_panels)\.[a-z_]+/);
  assert.deepEqual(errors, []);
});
})();

// ─── diverse-why ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A customer who wants two paths that share no trench says why it fails, under the red ✗: what every path runs
// through, and which down link (a cut, a closed border) would pass it again.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const pop = c => `if(!S.pops.${c})S.pops.${c}={day:0,bb:null,boost:0,down:0,routers:2,gen:false,rgen:3};`;
const wave = (id, a, z, trench, extra = '') => `S.links.push({id:'${id}',a:'${a}',b:'${z}',kind:'wave',tier:0,km:300,sub:false,cable:null,mo:1,trench:'${trench}',cut:0,day:0${extra}});`;
const start = "ACT.start({});S.cash=1e9;S.lvl=13;S.nextFail=S.nextEvent=1e9;UI.speed=0;for(const g of GOALS)S.done[g.id]=0;S.links=[];";
const circuit = (a, z) => `S.biz.push({id:'k',type:'l2vpn',name:'Twin Brains',city:'${a}',city2:'${z}',bw:1,rate:10,reqs:['diverse'],mood:80,since:0,day:0,route:'normal'});`;
const reqs = ev => ev("(()=>{const d=document.createElement('div');d.innerHTML=reqList(S.biz.find(b=>b.id==='k'));return d.textContent})()");
function game(t, setup) { const h = load({ seed: 4242 }); t.after(() => h.dom.window.close()); h.ev(start + setup + 'compute();'); return h; }

test('the span every path runs through is named, and a cut link that would fix it says when it is back', (t) => {
  // New York to Ashburn through Boston: one trench into Boston, two diverse ones on to Ashburn.
  const { ev, errors } = game(t, ['nyc', 'bos', 'ash'].map(pop).join('') + wave('a', 'nyc', 'bos', 'tA') + wave('b', 'bos', 'ash', 'tB') + wave('c', 'bos', 'ash', 'tC') + circuit('nyc', 'ash'));
  let txt = reqs(ev);
  assert.match(txt, /✗ Two paths that share no trench/);
  assert.match(txt, /Every path between New York and Ashburn runs through New York – Boston/);
  assert.doesNotMatch(txt, /Passes again/, 'nothing down, nothing to wait for');
  // A direct link, cut for ten days: waiting for it would fix it.
  ev(wave('d', 'nyc', 'ash', 'tD', ',cut:S.day+10') + 'compute()');
  txt = reqs(ev);
  assert.match(txt, /Passes again once this is back: New York – Ashburn \(cut, repaired in 10 days\)/);
  // Repaired: the ✓, and no explanation.
  ev("S.links.find(l=>l.id==='d').cut=0;compute()");
  txt = reqs(ev);
  assert.match(txt, /✓ Two paths/);
  assert.doesNotMatch(txt, /Every path|Passes again/);
  // The customer's own panel shows it too.
  ev("S.links.find(l=>l.id==='d').cut=S.day+10;compute();UI.sel={type:'city',id:'nyc'};UI.tab='cust';renderPanel()");
  assert.match(ev("document.getElementById('panel').textContent"), /runs through New York – Boston/);
  assert.deepEqual(errors, []);
});
})();

// ─── land-islands ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// "Afraid of sharks" (a path that never goes under the sea, 60-requirements.js) asked for every customer in the daily
// mood check: the land islands are worked out once for the check (TERR), and two cities have a land path exactly when
// they are on one island. Same answers as walking the links each time, with links cut, subsea or not, and cities alone.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const BIG = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');

test('land islands answer "a path without subsea" as walking the links does', () => {
  const { ev, errors } = load({ seed: 3 });
  ev(`S=migrate(JSON.parse(${lit(BIG)}));UI.started=true;closeModal();compute();`);
  const cmp = () => JSON.parse(ev(`(()=>{const cs=Object.keys(S.pops).concat(['sin','nyc','lon',null,undefined]);let n=0,yes=0;const bad=[];
    for(const a of cs.slice(0,20))for(const b of cs){if(!a)continue;TERR=null;const w=terrestrialPath(a,b);TERR={S,gen:RW.gen,m:null};const i=terrestrialPath(a,b);TERR=null;
      n++;if(w)yes++;if(w!==i)bad.push(a+'-'+b);}return JSON.stringify({n,yes,bad:bad.slice(0,5)});})()`));
  let r = cmp();
  assert.deepEqual(r.bad, []);
  assert.ok(r.yes > 20 && r.yes < r.n, `pairs with a land path: ${r.yes} of ${r.n}`);
  // Cut a third of the land links (an island splits) and the answers still agree.
  ev("S.links.forEach((l,i)=>{if(!l.sub&&i%3===0)l.cut=S.day+5;})");
  const r2 = cmp();
  assert.deepEqual(r2.bad, []);
  assert.ok(r2.yes < r.yes, `fewer land paths once links are cut: ${r2.yes} < ${r.yes}`);
  // Kept for the day, the islands follow an action that routes (RW.gen), and are never used for another game.
  ev("TERR={S,gen:RW.gen,m:null};terrestrialPath('fra','ams');window.__m=TERR.m;S.links.forEach(l=>{if(!l.sub)l.cut=0;});compute();");
  assert.equal(ev("terrestrialPath('fra','ams')===(()=>{const t=TERR;TERR=null;const w=terrestrialPath('fra','ams');TERR=t;return w;})()&&TERR.m!==__m"), true, 'made again after routing');
  ev("const S0=S;S={...S,links:[]};window.__r=terrestrialPath('fra','ams');S=S0;TERR=null;");
  assert.equal(ev('__r'), false, 'another game walks its own links');
  // The daily check leaves no islands behind (a later question walks the links of the moment).
  ev('S.nextFail=S.nextEvent=S.day+99;dayTick()');
  assert.equal(ev('TERR'), null);
  assert.deepEqual(errors, []);
});
})();

// ─── latency-contracts ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// Strict latency contracts (#137): big customers who pay for a latency SLA on one route, late in the game.
const start = "ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'nyc'})";
const pop = (c) => `S.pops['${c}']=S.pops['${c}']||{day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:0};S.pops['${c}'].rgen=RG.length-1;`;
const wave = (id, a, b) => `S.links.push({id:'${id}',a:'${a}',b:'${b}',kind:'wave',tier:6,n:1,km:kmBetween('${a}','${b}'),cut:0,mo:0,day:0,ready:0});`;
const CITIES = ['nyc', 'chi', 'ash', 'mia', 'lon', 'fra'];
const net = () => CITIES.map(pop).join('') + wave('nc', 'nyc', 'chi') + wave('na', 'nyc', 'ash') + wave('am', 'ash', 'mia') + wave('mc', 'mia', 'chi') + 'compute();';
// Spawn n offers, each on its own, and keep them all.
const spawnMany = (ev, n) => JSON.parse(ev(`(()=>{const out=[];for(let i=0;i<${n};i++){S.offers=[];spawnOffer();out.push(...S.offers);}S.offers=[];return JSON.stringify(out);})()`));
// A latency contract on New York ⇄ Chicago, signed long enough ago that its provisioning grace is over.
const sign = (bw = 1600) => `(()=>{const b={id:'lc1',city:'nyc',city2:'chi',name:'Shortest Path Securities',type:'lowlat',bw:${bw},rate:500,reqs:['lat'],latMax:latMaxOf('nyc','chi'),route:'fast',mood:100,since:S.day-30};S.biz.push(b);compute();return b.id;})()`;

test('#137 latency contracts are offered only from their customer level, sized and priced as promised', () => {
  const { ev, errors } = load();
  ev(start);
  ev(net());
  ev('S.lvl=LC_LV-1');
  assert.ok(ev('LC_LV') >= 7, 'a late-game customer');
  const early = spawnMany(ev, 600);
  assert.equal(early.filter((o) => o.type === 'lowlat').length, 0, 'never below its level');
  ev('S.lvl=LC_LV');
  const late = spawnMany(ev, 600);
  const lc = late.filter((o) => o.type === 'lowlat');
  assert.ok(lc.length >= 5, `they call at their level (${lc.length})`);
  for (const o of lc) {
    assert.ok([1600, 3200].includes(o.bw), 'big: 1.6T or 3.2T');
    assert.equal(o.reqs[0], 'lat', 'always a latency limit');
    assert.equal(o.latMax, ev(`latMaxOf('${o.city}','${o.city2}')`), 'the limit every latency customer gets');
    assert.ok(ev(`Math.min(latFloor('${o.city}','${o.city2}'),bestLat('${o.city}','${o.city2}'))<=${o.latMax}`), 'and one something you can build meets');
  }
  // Pay: per Gbps on the same route, above any other high-volume circuit (hyperscaler DCI, AI interconnects), whatever they ask for.
  const per = (o) => o.rate / ev(`150+kmBetween('${o.city}','${o.city2}')*0.08`);
  const big = late.filter((o) => ['hyper', 'ai', 'aiwan'].includes(o.type));
  assert.ok(big.length >= 5, 'there are other big circuits to compare with');
  assert.ok(Math.min(...lc.map(per)) > Math.max(...big.map(per)), 'a latency contract pays more per Gbps than any other big circuit');
  // Same size, same route: a 1.6T latency contract against a 1.6T hyperscaler DCI with every extra a DCI can ask for.
  const o = lc[0], km = ev(`kmBetween('${o.city}','${o.city2}')`);
  const dciBest = (150 + km * 0.08) * ev('BIZ_T.hyper.km') * (1 + ev("REQS.diverse.bonus+REQS.metro.bonus+REQS.sharks.bonus+REQS.gen.bonus"));
  assert.ok(1600 * o.rate > 1600 * dciBest, 'beats a fully loaded DCI of the same size');
  assert.deepEqual(errors, []);
});

test('#137 the latency limit is the circuit latency the game already measures, and breaking it costs credits and the customer', () => {
  const { ev, errors } = load();
  ev(start);
  ev(net());
  ev('S.lvl=LC_LV');
  ev(sign());
  const b = "S.biz.find(b=>b.id==='lc1')";
  assert.ok(ev(`R.l2lat['lc1']<=${b}.latMax`), 'the direct wave meets it');
  assert.ok(ev(`REQS.lat.ok(${b})`));
  assert.ok(ev(`bizSf(${b})>=0.95`), 'and carries all of it');
  // Cut the direct wave: the circuit reroutes the long way round, still carried in full but too slow.
  ev("S.links.find(l=>l.id==='nc').cut=S.day+400;compute()");
  assert.ok(ev(`bizSf(${b})>=0.95`), 'all the bandwidth still arrives');
  assert.ok(ev(`R.l2lat['lc1']>${b}.latMax`), 'over its limit');
  assert.ok(!ev(`REQS.lat.ok(${b})`), 'REQS.lat says so');
  assert.ok(ev(`bizWhy(${b}).some(w=>/latency/i.test(w))`), 'and the customer row says why');
  // A day over: a day's fee back as an SLA credit, and more patience lost than a plain latency customer (HFT) loses.
  const cash = ev('S.cash'), mo = ev(`bizMo(${b})`), days = ev('monLen(S.day)');
  const extra = ev(`lcBreach(${b},S.day)`);
  assert.equal(extra, ev('LC_MOOD'));
  assert.equal(Math.round(cash - ev('S.cash')), Math.round(mo / days), "a day's fee credited");
  assert.equal(ev(`${b}.lcCr`), Math.round(mo / days));
  assert.equal(ev("lcBreach({type:'hft',since:0,latMax:1,city:'nyc',city2:'chi',reqs:['lat'],id:'x'},S.day)"), 0, 'only latency contracts pay credits');
  // In the provisioning grace (rule F1) nothing is credited and nothing is lost.
  assert.equal(ev(`(()=>{const x={...${b},id:'lc2',since:S.day-3};return lcBreach(x,S.day);})()`), 0);
  // Day after day over the limit: unhappy, warned, and gone, with credits paid every day.
  const m0 = ev(`${b}.mood`);
  ev('dayTick()');
  const m1 = ev(`${b}.mood`);
  assert.ok(m0 - m1 >= 6 - 1e-9, `loses at least 6 a day over its SLA (${m0} → ${m1})`);
  let gone = false;
  for (let i = 0; i < 40 && !gone; i++) {
    ev("S.links.find(l=>l.id==='nc').cut=S.day+400;dayTick()");
    gone = !ev("S.biz.some(b=>b.id==='lc1')");
  }
  assert.ok(gone, 'a contract over its latency for weeks cancels');
  assert.deepEqual(errors, []);
});

test('#137 old saves load, and new fields from a save are checked', () => {
  const { ev, errors } = load();
  ev(start);
  ev(net());
  // A save from before latency contracts: nothing of theirs in it.
  ev('S=migrate(JSON.parse(JSON.stringify(S)));compute()');
  assert.ok(!ev("S.biz.some(b=>b.type==='lowlat')"));
  // A save with a contract whose fields were edited or lost.
  ev(sign());
  ev(`(()=>{const s=JSON.parse(JSON.stringify(S)),b=s.biz.find(b=>b.id==='lc1');b.lcCr='lots';b.lcB='yes';delete b.latMax;b.reqs=[];S=migrate(s);compute();})()`);
  const b = JSON.parse(ev("JSON.stringify(S.biz.find(b=>b.id==='lc1'))"));
  assert.equal(b.lcCr, undefined, 'junk credits dropped');
  assert.equal(b.lcB, 1, 'flag as a flag');
  assert.equal(b.latMax, ev("latMaxOf('nyc','chi')"), 'the latency limit comes back');
  assert.ok(b.reqs.includes('lat'), 'and its requirement');
  ev(`(()=>{const s=JSON.parse(JSON.stringify(S));s.biz.find(b=>b.id==='lc1').lcCr=${lit(1234.4)};S=migrate(s);})()`);
  assert.equal(ev("S.biz.find(b=>b.id==='lc1').lcCr"), 1234);
  assert.deepEqual(errors, []);
});

// #539: between two cities with fast and slow links, a latency contract rides the fastest ones that hold it, and is as
// fast as the slowest of those, not as the fastest link of the bundle. New York to London: two big Grace Hopscotch
// waves, and Hibernia Express-o, about 4 ms faster.
test('#539 a latency contract is as fast as the links that can carry it, and two never share one fast wave', () => {
  const { ev, errors } = load();
  ev(start);
  const w = (id, cab, tier) => `S.links.push({id:'${id}',a:'nyc',b:'lon',kind:'wave',tier:${tier},cable:'${cab}',sub:true,km:cablePair('${cab}','nyc','lon').km,cut:0,mo:0,day:0,ready:0});`;
  ev(pop('nyc') + pop('lon') + w('g1', 'grace', 6) + w('g2', 'grace', 6) + w('hx', 'hibx', 0));
  const grace = ev("linkLat(S.links[0])+0.05"), hibx = ev("linkLat(S.links[2])+0.05");
  assert.ok(grace - hibx > 3);
  const lc = (id, bw, max) => `S.biz.push({id:'${id}',city:'nyc',city2:'lon',name:'Shortest Path Securities',type:'lowlat',bw:${bw},rate:500,reqs:['lat'],latMax:${max},mood:100,since:S.day-30});`;
  const budget = (hibx + grace) / 2;
  // 3.2T with only 10G of Hibernia: the offer already says no, and signed it runs at Grace's latency
  ev('compute()');
  assert.equal(ev(`REQS.lat.ok({id:'offer',city:'nyc',city2:'lon',bw:3200,latMax:${budget}})`), false, 'the offer does not promise what 10G cannot carry');
  ev(lc('a', 3200, budget) + 'compute()');
  assert.ok(Math.abs(ev('R.l2lat.a') - grace) < 1e-9, 'it runs at the latency of the waves that carry it');
  assert.equal(ev("REQS.lat.ok(S.biz.find(b=>b.id==='a'))"), false);
  assert.equal(ev('R.load.hx'), 10, 'Hibernia is full with its share');
  // Hibernia big enough: it meets the SLA
  ev("S.links[2].tier=5;compute()");
  assert.ok(Math.abs(ev('R.l2lat.a') - hibx) < 1e-9);
  assert.equal(ev("REQS.lat.ok(S.biz.find(b=>b.id==='a'))"), true);
  // One 1.6T Hibernia wave and two 1.6T contracts: the tighter budget gets it, the other rides Grace, whoever signed first
  ev(`S.links[2].tier=4;S.biz=[];${lc('loose', 1600, budget)}${lc('tight', 1600, budget - 0.5)}compute()`);
  assert.ok(Math.abs(ev('R.l2lat.tight') - hibx) < 1e-9);
  assert.ok(Math.abs(ev('R.l2lat.loose') - grace) < 1e-9);
  assert.equal(ev('R.l2.loose') + ev('R.l2.tight'), 3200, 'both are carried in full');
  // Hibernia on standby fills last, and a circuit that needs both is still as slow as Grace, in the offer and once signed
  ev(`S.links[0].tier=S.links[1].tier=S.links[2].tier=4;S.links[2].standby=true;S.biz=[];${lc('both', 4800, budget)}compute()`);
  assert.ok(ev('R.load.g1>0&&R.load.hx>0'), 'it runs on both');
  assert.ok(Math.abs(ev('R.l2lat.both') - grace) < 1e-9);
  assert.equal(ev(`REQS.lat.ok({id:'offer',city:'nyc',city2:'lon',bw:4800,latMax:${budget}})`), false);
  assert.deepEqual(errors, []);
});

// A 100G circuit on three parallel 100G waves fills the fastest one (#539) and leaves the route two-thirds empty: that wave
// is full by design, not congested, so the panel, the NOC's congested list and the wave-upgrade order leave it alone.
test('a wave full only of a circuit placed on it, beside a route with room, is not called congested', () => {
  const { ev, errors } = load();
  ev(start);
  const w = (id) => `S.links.push({id:'${id}',a:'nyc',b:'chi',kind:'wave',tier:1,km:kmBetween('nyc','chi'),sub:false,mo:1,trench:'${id}',cut:0,day:0,ready:0});`;
  ev(pop('nyc') + pop('chi') + w('w1') + w('w2') + w('w3'));
  ev("S.biz.push({id:'tt',city:'nyc',city2:'chi',name:'Two-Factor Tacos',type:'l2vpn',bw:100,rate:100,reqs:[],mood:100,since:S.day-30});compute()");
  assert.equal(ev('R.l2.tt'), 100, 'carried in full');
  const full = ev("S.links.find(l=>(R.l2put[l.id]||0)>=99.9)?.id");
  assert.ok(full, 'one wave holds the whole circuit');
  assert.equal(ev(`cktFull(S.links.find(l=>l.id==='${full}'))`), true);
  const panel = ev(`linkPanel('${full}')`);
  assert.ok(panel.includes(ev("tr('link_panels.full_with_circuits_route_has_room')")));
  assert.ok(!panel.includes(ev("tr('link_panels.congested_upgrade_it_or_add_a')")));
  // Only the one wave left: the route is full too, and that is congestion again.
  ev(`S.links=S.links.filter(l=>l.id==='${full}');compute()`);
  assert.equal(ev(`cktFull(S.links[0])`), false);
  assert.ok(ev(`linkPanel('${full}')`).includes(ev("tr('link_panels.congested_upgrade_it_or_add_a')")));
  assert.deepEqual(errors, []);
});
})();

// ─── moscow-premium ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e9;S.nextFail=1e9;S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0";

test('#195 European traffic hauled to Moscow crosses into China with far less loss on the premium port', () => {
  // Russians in the game send little to China; the point is Europe: carry Frankfurt's traffic to Moscow and hand it over there.
  const lost = premium => {
    const { ev, errors } = load();
    ev(start + ";ACT.launchBB({city:'fra'});S.pops.fra.bb.d=300;ACT.buildPop({city:'mos'});ACT.buyTransit({city:'mos',net:'ctc',tier:1})");
    ev("S.links.push({id:'w1',a:'fra',b:'mos',kind:'wave',tier:3,km:2000,sub:false,mo:1,mult:1,trench:'w1',cut:0,day:0})");
    if (!premium) ev("S.transit.find(t=>t.net==='ctc').premium=false");
    ev('compute()');
    assert.deepEqual(errors, []);
    return { cross: ev('R.gfwCross||0'), lost: ev('R.gfwLost||0') };
  };
  const p = lost(true), plain = lost(false);
  assert.ok(p.cross > 0, 'traffic for China goes out through Moscow');
  assert.ok(Math.abs(p.lost / p.cross - 0.03) < 0.005, `about 3% lost on the premium crossing (${(p.lost / p.cross * 100).toFixed(1)}%)`);
  assert.ok(Math.abs(plain.lost / plain.cross - 0.1) < 0.01, `against about 10% without it (${(plain.lost / plain.cross * 100).toFixed(1)}%)`);
});

test('#195 saves: a Moscow port stays premium, a bogus premium elsewhere is dropped, and it meets the China requirement', () => {
  const { ev, errors } = load();
  ev(start + ";ACT.buildPop({city:'mos'});ACT.buyTransit({city:'mos',net:'ctc',tier:1});ACT.buyTransit({city:'fra',net:'ctc',tier:1})");
  ev("const s=JSON.parse(JSON.stringify(S));for(const t of s.transit){if(t.city==='mos')t.premium=false;else if(t.net==='ctc')t.premium=true;}window.__t=migrate(s)");
  assert.equal(ev("__t.transit.find(t=>t.city==='mos').premium"), true);
  assert.equal(ev("__t.transit.find(t=>t.city==='fra'&&t.net==='ctc').premium"), false);
  assert.equal(ev("REQS.china.ok()"), true, 'a Moscow premium port counts as low-loss reach into China');
  assert.deepEqual(errors, []);
});
})();

// ─── sales-giants ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #493: with Dave (the engineer) at the sales desk, giant offers vanished as they arrived, so "Sign a giant" could never
// be met. They still come in now; Dave neither brings, signs nor declines them, and the player signs them by hand.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e10;S.lvl=13;S.nextFail=1e9;S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;for(const c of ['ams','lon','par','fra','nyc','ash'])ACT.buildPop({city:c});for(const c in S.pops)S.pops[c].rgen=3;compute()";
// Offers as the day brings them, until a giant (a mega deal, as the goal counts them) turns up.
const giant = "(()=>{for(let i=0;i<5000;i++){S.offers=[];spawnOffer();mktPrice(0);salesShape(0);const o=S.offers.find(x=>BIZ_T[x.type].mega&&!BIZ_T[x.type].event);if(o){S.offers=[o];return o.id;}}return null;})()";

test('#493 Dave neither signs nor declines a giant; the player signs it and the goal is met', () => {
  const { ev, errors } = load();
  ev(start);
  ev("ACT.salesHire({id:'eng'});S.slAuto.on=true;S.slAuto.min=SL_MINS.at(-1)");
  const id = ev(giant);
  assert.ok(id);
  // A small offer next to it, below the minimum: the desk still declines that one.
  ev("(()=>{for(let i=0;i<5000;i++){const n=S.offers.length;spawnOffer();mktPrice(n);salesShape(n);const o=S.offers[n];if(o&&!salesBig(o.type)&&!BIZ_T[o.type].event&&bizMo(o)<SL_MINS.at(-1)){o.exp=S.day+30;return;}S.offers.length=n;}})()");
  assert.equal(ev('S.offers.length'), 2);
  ev('runNow(slAutoRun(S.day))');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.offers.map(o=>o.id))')), [id], 'the small one declined, the giant untouched');
  assert.equal(ev('S.biz.some(b=>BIZ_T[b.type].mega)'), false, 'and not signed by the desk');
  // The deals list says why it waits.
  assert.match(ev('dlOffer(S.offers[0],dlSt(S.offers[0]))'), /Too big for Dave: sign this one yourself\./);
  ev('for(const c of bCities(S.offers[0]))if(!S.pops[c])ACT.buildPop({city:c});compute()');
  ev(`ACT.accept({id:${JSON.stringify(id)}})`);
  assert.equal(ev("S.biz.some(b=>BIZ_T[b.type].mega&&!BIZ_T[b.type].event)"), true, 'signed by hand');
  assert.equal(ev("!!GOALS.find(g=>g.id==='gi').ok()"), true, 'Sign a giant is met');
  assert.equal(ev("S.biz.find(b=>BIZ_T[b.type].mega).by||null"), null, "not one of Dave's customers");
  assert.deepEqual(errors, []);
});
})();

// ─── sales-trial ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// The sales trial (#185, now the sales desk's signing for you) runs the pass with the offer first and skips the pass without
// it when it cannot change the answer. It must sign exactly the offers the original two-pass trial signs.
const ORIGINAL = `(function(o){if(!o||!own(BIZ_T,o.type)||!(o.exp>S.day)||!(o.bw>0)||o.rate<0||!bCities(o).length||!bCities(o).every(popUp)||!reqOk(o))return null;
  const T=BIZ_T[o.type],b=offerCustomer(o);if(T.event&&(!(o.start>S.day)||!(o.dur>0)))return null;
  if(o.type==='capfib'&&S.biz.some(x=>x.type==='capfib'&&capPend(x)&&!x.link&&((x.city===o.city&&x.city2===o.city2)||(x.city===o.city2&&x.city2===o.city))))return null;
  if(T.fiber){const l=o.type==='capfib'?capFibLink(b):S.links.find(x=>x.id===o.link);if(!l)return null;b.link=l.id;
    if(!fiberOk(b)||(o.type==='wwave'&&(!(o.slots>0)||freeCh(l)<o.slots))||(o.type==='dfpair'&&!pairFree(l))||
      (o.type==='pairs'&&(!l.own||S.biz.some(x=>x.link===l.id&&['pairs','capfib','dfpair'].includes(x.type)))))return null;}
  const state=S,result=R,hot=UI.hotMap,future=S.biz.some(x=>BIZ_T[x.type].event&&x.start>S.day);
  try{S={...S,biz:S.biz};
    if(future){S.biz=S.biz.map(x=>BIZ_T[x.type].event&&x.start>S.day?{...x,start:S.day}:x);compute();}
    const healthy=S.biz.filter(x=>!bizWhy(x).length);if(T.event)b.start=S.day;if(T.cap)b.live=true;S.biz=S.biz.concat(b);compute();
    return !bizWhy(b).length&&healthy.every(x=>!bizWhy(x).length)?b:null;
  }finally{S=state;R=result;UI.hotMap=hot;b.start=o.start;if(T.cap)delete b.live;}})`;

test('the faster sales trial signs exactly the offers the two-pass trial signs', () => {
  const { ev, dom, errors } = load();
  try {
    const save = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
    ev(`S=migrate(JSON.parse(${lit(save)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();compute();window.slowOffer=${ORIGINAL};`);
    assert.ok(ev('S.biz.some(x=>BIZ_T[x.type].event&&x.start>S.day)'), 'the fixture has events booked ahead, so the shortcut runs');
    const seen = { yes: 0, no: 0, skipped: 0, third: 0 };
    ev('window.__n=0;const _c=compute;window.compute=function(){__n++;return _c.apply(this,arguments)}');
    for (let day = 0; day < 3; day++) {
      ev(`__reseed(${2000 + day});S.offers=[];for(let i=0;i<12;i++)spawnOffer();`);
      // Small offers that fit, and on alternate days a squeeze, so offers fail on capacity and on others' service too.
      ev(`for(const o of S.offers)o.bw=Math.max(1,Math.round(o.bw*${day % 2 ? 1 : 0.05}))`);
      if (day % 2) ev('for(const c in S.pops)S.pops[c].bb&&(S.pops[c].bb.d*=1.3)');
      // And circuits over the busiest links, which take bandwidth from customers who had it.
      ev(`for(const l of S.links.filter(l=>!linkDown(l)&&S.pops[l.a]&&S.pops[l.b]&&R.load[l.id]>1).sort((x,y)=>R.load[y.id]/capOf(y)-R.load[x.id]/capOf(x)).slice(${day},${day}+2))
        S.offers.push({id:'sq'+l.id,city:l.a,city2:l.b,name:'Squeeze',type:'l2vpn',bw:${day % 2 ? 300 : 2},rate:100,reqs:[],exp:S.day+30})`);
      for (const id of JSON.parse(ev('JSON.stringify(S.offers.map(o=>o.id))'))) {
        const o = `S.offers.find(x=>x.id===${lit(id)})`;
        const before = ev('JSON.stringify(R.load)+R.served');
        ev('__n=0');const fast = ev(`JSON.stringify(autoOffer(${o}))`);const n = ev('__n');
        assert.equal(ev('JSON.stringify(R.load)+R.served'), before, 'a trial leaves the live result alone');
        const slow = ev(`JSON.stringify(slowOffer(${o}))`);
        assert.equal(fast, slow, `offer ${id} (${ev(`${o}.type`)}) on day ${day}`);
        if (fast !== 'null') seen.yes++; else seen.no++;
        if (n === 1) seen.skipped++;
        if (n === 2) seen.third++;
      }
      ev('S.nextFail=S.day+99;S.nextEvent=S.day+99;dayTick()');
    }
    assert.ok(seen.yes >= 3 && seen.no >= 3, `both answers come up (${lit(seen)})`);
    assert.ok(seen.skipped >= 5, `the second pass is often skipped (${lit(seen)})`);
    assert.ok(seen.third >= 3, `and run when the offer hurts someone (${lit(seen)})`);
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});
})();

// ─── specialist ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// Specialist play (#187, #173): capability offers, vendor demo units, pioneer fiber, consortium seats, charters.
const start = "ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})";
const pop = (c) => `S.pops['${c}']=S.pops['${c}']||{day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:0};`;
const df = (id, a, b, ch, own = true) => `S.links.push({id:'${id}',a:'${a}',b:'${b}',kind:'df',own:${own},sys:'roadm',ch:${lit(ch)},km:kmBetween('${a}','${b}'),sub:false,cable:null,mo:0,trench:'${id}',cut:0,day:0,ready:0,spares:false});`;
// Spawn offers until one of a type shows up (or give up), with everything else cleared out of the way.
const spawnUntil = (ev, type, n = 400) => ev(`(()=>{for(let i=0;i<${n};i++){S.offers=[];spawnOffer();const o=S.offers.find(o=>o.type==='${type}');if(o)return JSON.stringify(o);}return 'null';})()`);

test('#187 a capability brings its customers before the level does, only when you can serve them', () => {
  const { ev, dom, errors } = load();
  ev(start);
  ev(`S.lvl=1;${pop('nyc')}${pop('chi')}compute()`);
  assert.equal(ev("spots().filter(s=>s.t==='hft').length"), 0, 'no low-latency path, no trading firm');
  assert.equal(JSON.parse(spawnUntil(ev, 'hft')), null, 'level 1 alone never brings HFT');
  ev("S.links.push({id:'w',a:'nyc',b:'chi',kind:'wave',tier:2,km:kmBetween('nyc','chi'),cut:0,mo:0});compute()");
  const s = JSON.parse(ev("JSON.stringify(spots().find(s=>s.t==='hft'))"));
  assert.deepEqual([s.a, s.b].sort(), ['chi', 'nyc']);
  const o = JSON.parse(spawnUntil(ev, 'hft'));
  assert.ok(o, 'the trading firm calls');
  assert.equal(o.bw, ev("BIZ_T.hft.opts[0]"), 'at the smallest size');
  assert.deepEqual(o.reqs, ['lat']);
  assert.ok(o.latMax >= s.n, 'and the path you have already meets it');
  assert.equal(o.spot.k, 'lat');
  ev(`ACT.leftTab({t:'deals'});ACT.dealsFold({k:'o:${o.id}',o:1})`);
  assert.match(dom.window.document.body.innerHTML, /They spotted your [\d.]+ ms (New York|Chicago)–(New York|Chicago) path/);
  // Lit dark fiber with enough capacity brings AI interconnects (level 4) to a level 3 network; not the bigger DCI.
  ev(`S.lvl=3;${df('d', 'nyc', 'chi', ['zr4', 'zr4'])}compute()`);
  const t = JSON.parse(ev("JSON.stringify([...new Set(spots().map(s=>s.t))])"));
  assert.ok(t.includes('ai'), 'AI training interconnect');
  assert.ok(!t.includes('hyper'), 'not a hyperscaler DCI three times its size');
  assert.ok(!t.includes('hft'), 'level 3 gets HFT anyway: no spotting needed');
  ev("S.lvl=5");
  assert.ok(!ev("spots().some(s=>s.t==='ai')"), 'once the level brings them, they are ordinary offers');
  assert.equal(ev("(()=>{S.rules.gates='open';const n=spots().length;S.rules.gates='ladder';return n;})()"), 0, 'open gates need no spotting');
  assert.deepEqual(errors, []);
});

test('#173 a consortium seat: offer, pay, build, light, cut, save', () => {
  const { ev, dom, errors } = load();
  ev(start);
  ev("S.lvl=3;S.capDeal={at:S.day,c:'lon'};capDealTick(S.day)");
  const off = JSON.parse(ev('JSON.stringify(S.seatOff)'));
  assert.ok(off && ev(`SEAT_ROUTES.lon.some(r=>r[2]===${lit(off.name)})`), 'a capacity conference offers a seat on one of its routes');
  ev("ACT.leftTab({t:'deals'});renderAll()");
  assert.match(dom.window.document.body.innerHTML, /Consortium seat: /);
  // A seat short enough to light with level 2 optics.
  ev("S.lvl=2;S.seatOff={a:'syd',b:'akl',name:'Tasman Devil',km:seatKm('syd','akl'),exp:S.day+30}");
  const km = ev('S.seatOff.km');
  const cash = ev('S.cash'), popC = ev("popCost('syd')+popCost('akl')");
  ev('ACT.seatBuy({n:2})');
  assert.equal(cash - ev('S.cash'), ev(`seatCost(${km},2)`) + popC, 'your share of the build, and the landing POPs');
  const l = JSON.parse(ev("JSON.stringify(S.links.find(l=>l.seat))"));
  assert.ok(l.own && l.sub && l.pairs === 2 && l.ready > ev('S.day'), 'your own subsea glass, being laid');
  assert.equal(ev('S.seatOff'), null);
  assert.equal(ev("pairsMax(S.links.find(l=>l.seat))"), 2, 'only the pairs you bought');
  // Save and load keep it.
  ev('const s=migrate(JSON.parse(JSON.stringify(S)));window.__s=s');
  assert.equal(ev("__s.links.find(l=>l.seat).pairs"), 2);
  // It lands and lights with your own optics.
  ev(`S.day=${l.ready};S.pops.syd.rgen=S.pops.akl.rgen=1;ACT.addCh({id:'${l.id}',o:'zr4'});compute()`);
  assert.ok(ev(`dfCap(S.links.find(l=>l.id==='${l.id}'))`) > 0, 'lit');
  ev(`S.lvl=LEVELS.length;ACT.subUpgrade({id:'${l.id}',k:'engineering'});S.lvl=2`);
  assert.equal(ev(`S.links.find(l=>l.id==='${l.id}').subengineering`), undefined, 'the cable under the sea is the consortium\'s design');
  ev(`ACT.regen({id:'${l.id}',d:1})`);
  assert.equal(ev(`S.links.find(l=>l.id==='${l.id}').regen|0`), 0, 'no regen sites on a consortium seat');
  // An older save's regens on a seat are cleared; an optic that cannot reach without them goes back to the shelf.
  ev(`const o=JSON.parse(JSON.stringify(S)),q=o.links.find(l=>l.id==='${l.id}');q.km=12000;q.regen=4;q.ch=['zr4','tp32'];o.spares={};window.__m=migrate(o)`);
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(__m.links.find(l=>l.id==='${l.id}'))`)).ch, ['tp32']);
  assert.equal(ev(`__m.links.find(l=>l.id==='${l.id}').regen`), 0);
  assert.equal(ev("__m.spares.zr4"), 1);
  // A cut on the cable cuts your share.
  ev(`S.links=S.links.filter(l=>l.id==='${l.id}');runNow(eval('('+failureRun.toString().replace('for(const o of opts){r-=o[1];if(r<=0){type=o[0];break;}}',\"type='cut';\")+')')())`);
  assert.ok(ev(`linkDown(S.links.find(l=>l.id==='${l.id}'))`), 'the cut takes your pairs down too');
  assert.deepEqual(errors, []);
});

// #541: a long seat lit with 1.6T optics carried 400G each; premium terminals in the landing stations are the seat
// holder's own gear, as on a cable of your own. Optical engineering stays the consortium's.
test('#541 a consortium seat takes premium terminals, and its long-haul optics carry more', () => {
  const { ev, errors } = load();
  ev(start);
  ev("S.lvl=LEVELS.length;S.cash=1e9;S.seatOff={a:'syd',b:'lax',name:'Southern Crossover',km:13000,exp:S.day+30};ACT.seatBuy({n:1})");
  const id = ev("S.links.find(l=>l.seat).id"), L = `S.links.find(l=>l.id==='${id}')`;
  ev(`S.day=${L}.ready;S.pops.syd.rgen=S.pops.lax.rgen=RG.findIndex(r=>r.maxLT>=6);ACT.addCh({id:'${id}',o:'tp16'});compute()`);
  const before = ev(`optG('tp16',${L})`);
  ev(`ACT.subUpgrade({id:'${id}',k:'engineering'})`);
  assert.equal(ev(`${L}.subengineering`), undefined, 'no optical engineering on a seat');
  const cash = ev('S.cash');
  ev(`ACT.subUpgrade({id:'${id}',k:'terminal'})`);
  assert.equal(cash - ev('S.cash'), ev(`subUpgradeCost(${L},'terminal')`), 'premium terminals at their price');
  ev(`S.day=${L}.subterminal;compute()`);
  assert.ok(ev(`optG('tp16',${L})`) > before, 'each optic carries more once they are in');
  // Saves keep the terminals on a seat and drop engineering nobody could buy.
  ev(`const o=JSON.parse(JSON.stringify(S));o.links.find(l=>l.id==='${id}').subengineering=1;window.__m=migrate(o)`);
  assert.equal(ev(`Number.isFinite(__m.links.find(l=>l.id==='${id}').subterminal)`), true);
  assert.equal(ev(`__m.links.find(l=>l.id==='${id}').subengineering`), undefined);
  assert.deepEqual(errors, []);
});

test('#187 old saves load as Global backbone; scenarios ignore charters', () => {
  const { ev, errors } = load();
  ev(start);
  ev("const o=JSON.parse(JSON.stringify(S));for(const k of ['charter','chartSet','demo','seatOff','solWon'])delete o[k];o.links.push({id:'q',a:'fra',b:'ams',kind:'df',own:false,sub:false,seat:true,sys:'lite',ch:[],km:400,ready:0});window.__o=migrate(o)");
  assert.equal(ev('__o.charter'), 'global');
  assert.equal(ev('__o.chartSet'), true, 'no charter card for an old save');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(__o.demo)')), {});
  assert.equal(ev('__o.seatOff'), null);
  assert.equal(ev("__o.links.find(l=>l.id==='q').seat"), undefined, 'a forged seat is dropped');
  ev("S.charter='boutique';S.scn={id:'x'}");
  assert.equal(ev('charter()'), 'global');
  assert.deepEqual(errors, []);
});
})();

// ─── ai-boom ───────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The AI boom (38-ai-boom.js): more and bigger AI circuits each year, beside the ordinary offers and never in their place.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (cs) => `ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e10;S.lvl=4;S.nextFail=1e9;S.nextEvent=1e9;for(const c of ${JSON.stringify(cs)})ACT.buildPop({city:c});compute()`;
const spawn = (ev, day, n, boom = false) => JSON.parse(ev(`(()=>{S.day=${day};const out=[];for(let i=0;i<${n};i++){S.offers=[];spawnOffer(${boom});out.push(...S.offers);}S.offers=[];return JSON.stringify(out);})()`));
const US = ['nyc', 'ash', 'chi', 'dal', 'sea', 'atn'];

test('AI boom: the day draws its offers beside the ordinary ones, bigger and cheaper per Gbps, and a scenario has none', () => {
  const { ev, errors } = load({ seed: 5 });
  ev(start(US));
  // Days of calls in year 5, every offer turned down at once: what came from the boom, and what came anyway.
  const days = (scn) => JSON.parse(ev(`(()=>{const day=dayOf(5,1,1);S.scn=${scn ? '{id:SCN[0].id,rules:{}}' : 'null'};const o={boom:0,ai:0,rest:0};
    for(let i=0;i<300;i++){S.day=day;S.offers=[];S.cash=1e10;for(const _ of dayPost(day));for(const x of S.offers)o[x.boom?'boom':AI_X[x.type]?'ai':'rest']++;}S.scn=null;S.offers=[];return JSON.stringify(o);})()`));
  const now = days(false), scn = days(true);
  assert.ok(now.boom > now.ai, `more AI calls: ${now.ai} ordinary, ${now.boom} from the boom`);
  assert.equal(scn.boom, 0);
  // A desk full of the boom's offers still takes ordinary ones.
  assert.equal(ev("S.offers=[1,2,3].map(i=>({id:'b'+i,type:'gpu',city:'nyc',boom:1}));const _n=ofN();S.offers=[];_n"), 0);
  const y5 = ev('dayOf(5,0,10)'), plain = spawn(ev, y5, 500), boom = spawn(ev, y5, 1500, true);
  assert.ok(boom.length && boom.every((o) => o.boom && ev(`!!AI_X['${o.type}']`)), 'only AI kinds');
  assert.ok(plain.every((o) => !o.boom && !(ev(`!!AI_X['${o.type}']`) && o.bw > ev(`Math.max(...BIZ_T['${o.type}'].opts)`))), 'ordinary sizes as ever');
  assert.ok(boom.some((o) => o.bw === 25600), 'DCIs in the tens of terabits');
  assert.equal(ev("aiVol('hyper',6400)"), 1);
  // Growing into a big size gets the same volume price.
  assert.ok(ev("(()=>{const b={type:'hyper',bw:12800,rate:1000};clGrow(b);const big=b.rate;b.bw=12800;aiResize(b,25600);return big<850&&big>700&&Math.abs(b.rate-1000)<3;})()"), 'and the old one back when it shrinks');
  assert.deepEqual(errors, []);
});

test('AI boom: a campus that opens in year 3 calls for nothing before it, and never in a scenario', () => {
  const { ev, errors } = load({ seed: 5 });
  // A campus of year 3 alone in its city, next to an open campus so AI WANs have somewhere to go.
  const c = ev("MEGA.find(m=>m.on===3&&MEGA.filter(x=>x.c===m.c).length===1).c");
  ev(start([c, 'nyc', 'ash', 'chi']));
  const mega = JSON.parse(ev('JSON.stringify(Object.keys(BIZ_T).filter(t=>BIZ_T[t].mega))'));
  const at = (os) => os.filter((o) => mega.includes(o.type) && (o.sites || [o.city, o.city2]).includes(c));
  assert.equal(at(spawn(ev, ev('dayOf(2,11,20)'), 800)).length, 0, 'not in year 2');
  assert.ok(at(spawn(ev, ev('dayOf(3,0,5)'), 800)).length > 0, 'it calls from year 3');
  assert.match(ev(`S.day=dayOf(2,0,1);megaList('${c}')`), /3/);
  assert.equal(ev(`S.scn={id:SCN[0].id,rules:{}};S.day=dayOf(3,0,5);megaList('${c}')+megaOn().some(m=>m.on)`), 'false');
  assert.deepEqual(errors, []);
});
})();
