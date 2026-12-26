// Customers and sales: offers, contracts, renewals, paths, latency and diversity asks. (part 2 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── customer-lifecycle ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Customers come and go (#178): contract terms, renewals at the market price, growth, haggles, leaving for reasons that
// are not your fault, referrals, the bandwidth market, and old saves. Every roll is a hash of the customer and its
// term, so these tests pick ids that land where they need to and never depend on luck.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const start = "ACT.start({});S.cash=1e9;S.nextFail=1e9;S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;for(const c of ['ams','lon','par'])ACT.buildPop({city:c});compute()";
// A signed customer, as an accepted offer makes it.
const sign = (ev, o) => ev(`(()=>{const b=clSign(offerCustomer(Object.assign({id:'c'+Math.random().toString(36).slice(2),city:'ams',city2:null,name:'Test Co',type:'dia',bw:5,rate:600,reqs:[],exp:S.day+40},${lit(o || {})})));S.biz.push(b);return b.id;})()`);
const B = (ev, id, k) => ev(`S.biz.find(b=>b.id===${lit(id)})${k ? '.' + k : ''}`);
// An id whose roll for question q (at term end te) is below p, or at least p when above is true.
// The rolls hash who the customer is, so the id found here is also its name (a Enterprise DIA in Amsterdam).
const idFor = (ev, q, p, te, above = false) => ev(`(()=>{for(let i=0;i<20000;i++){const id='x'+i,r=clR({type:'dia',city:'ams',name:id,te:${te}},'${q}');if(${above ? 'r>=' : 'r<'}${p})return id;}})()`);

test('every customer signs for a term that fits what it buys; events and scripted customers have none', () => {
  const { ev, errors } = load();
  ev(start);
  const months = (type) => { const id = sign(ev, { type, bw: 1, rate: 100 }); return Math.round((B(ev, id, 'te') - ev('S.day')) * 12 / 365); };
  for (const t of ['dia', 'host', 'game']) assert.ok([12, 24, 36].includes(months(t)), `${t}: one to three years`);
  for (const t of ['l2vpn', 'isp']) assert.ok([24, 36, 48, 60].includes(months(t)), `${t}: two to five years`);
  assert.ok([120, 180, 240].includes(months('dfpair')), 'fiber pairs: ten to twenty years');
  const ev1 = sign(ev, { type: 'event', start: ev('S.day') + 20, dur: 4, fee: 1000 });
  assert.equal(B(ev, ev1, 'te'), undefined, 'an event has its own ending');
  assert.equal(B(ev, sign(ev, {}), 'mk'), 1, 'signed in the market of the day');
  assert.equal(ev("S.cl.mo[S.cl.mo.length-1].won"), 7, 'and counted as won this month');
  assert.deepEqual(errors, []);
});

test('happy customers renew or grow; an unhappy one leaves, and says it was the service', () => {
  const { ev, errors } = load();
  ev(start);
  const te = ev('S.day') + 10;
  const stay = idFor(ev, 'leave', 0.5, te, true), grow = ev(`(()=>{for(let i=0;i<20000;i++){const id='g'+i,b={type:'dia',city:'ams',name:id,te:${te}};if(clR(b,'leave')>=0.5&&clR(b,'grow')<0.3)return id;}})()`);
  const sad = idFor(ev, 'leave', 0.3, te);
  for (const [id, mood] of [[stay, 100], [grow, 100], [sad, 20]]) ev(`S.biz.push({id:'${id}',city:'ams',city2:null,name:'${id}',type:'dia',bw:2,rate:600,reqs:[],mood:${mood},since:S.day-400,te:${te},mk:1})`);
  ev(`clDay(${te})`);
  assert.ok(B(ev, stay), 'renewed');
  assert.equal(B(ev, grow, 'bw'), 5, 'grew to the next size their type sells');
  assert.equal(B(ev, sad), undefined, 'the unhappy one left');
  assert.equal(ev("S.cl.mo[S.cl.mo.length-1].lost.sad"), 1);
  assert.match(ev('S.log[0].t+S.log[1].t+S.log[2].t'), /did not renew: the service let them down/);
  assert.deepEqual(errors, []);
});

test('a haggle: 30 days ahead, in Deals; match, meet halfway, let go, or no answer matches their price', () => {
  const { ev, errors } = load();
  ev(start);
  const te = ev('S.day') + 30;
  const id = idFor(ev, 'hag', 0.05, te);
  ev(`S.biz.push({id:'${id}',city:'ams',city2:null,name:'${id}',type:'dia',bw:5,rate:600,reqs:[],mood:90,since:S.day-800,te:${te},mk:1})`);
  ev(`clDay(S.day)`);
  const hag = JSON.parse(ev(`JSON.stringify(S.biz.find(b=>b.id==='${id}').hag)`));
  assert.ok(hag && hag.rate < 600 && hag.rate >= 480 && hag.until === te, `asks 8–20% off until the term ends (${lit(hag)})`);
  ev("UI.left='deals';renderLeft()");
  const deals = ev("document.getElementById('leftBody')?document.getElementById('leftBody').innerHTML:document.getElementById('left').innerHTML");
  assert.match(deals, /data-act="renewMatch"/);
  assert.match(deals, /data-act="renewMeet"/);
  assert.match(deals, /data-act="renewLet"/);
  assert.match(ev("document.getElementById('leftTabs').innerHTML"), /cnt">\d/, 'counted on the Deals tab');
  ev(`ACT.renewMatch({id:'${id}'})`);
  assert.equal(B(ev, id, 'rate'), hag.rate, 'matched');
  assert.equal(B(ev, id, 'hag'), undefined);
  // No answer: renews at the asked price when the term ends.
  ev(`(()=>{const b=S.biz.find(b=>b.id==='${id}');b.hag={rate:500,until:S.day+5};})()`);
  ev(`for(let i=0;i<6;i++)clDay(S.day+i)`);
  assert.equal(B(ev, id, 'rate'), 500);
  ev(`(()=>{const b=S.biz.find(b=>b.id==='${id}');b.hag={rate:400,until:S.day+5};})()`);
  ev(`ACT.renewLet({id:'${id}'})`);
  assert.equal(B(ev, id), undefined, 'let go');
  assert.deepEqual(errors, []);
});

test('the bandwidth market: flat for six months, then cheaper each year, up in a shortage, 1 without the market rule', () => {
  const { ev, errors } = load();
  ev(start);
  assert.equal(ev('mktBase(0)'), 1);
  assert.equal(ev('mktBase(180)'), 1);
  const y1 = ev('mktBase(180+365)'), y3 = ev('mktBase(180+3*365)');
  assert.ok(y1 < 0.97 && y1 > 0.85, `a year on: ${y1}`);
  assert.ok(y3 < y1 && y3 > 0.6, `three years on: ${y3}`);
  assert.ok(ev('mktBase(180+40*365)') >= 0.3, 'never below the floor');
  ev('S.day=900');
  const calm = ev('mkt()');
  ev("S.hw={shock:{k:'opt',until:S.day+30,mul:1.5}}");
  assert.ok(ev('mkt()') > calm * 1.1, 'a laser shortage pushes bandwidth prices up');
  ev("S.rules=Object.assign({},S.rules||RULE_DEF,{market:false})");
  assert.equal(ev('mkt()'), 1);
  assert.deepEqual(errors, []);
});

test('old saves: renewals spread over the next year, the market from the signing day, broken fields repaired', () => {
  const { ev, errors } = load();
  ev(start);
  const s = JSON.parse(ev('JSON.stringify(packSave(S))'));
  s.day = 1500;
  s.biz = [];
  for (let i = 0; i < 200; i++) s.biz.push({ id: 'old' + i, city: 'ams', name: 'Old ' + i, type: i % 2 ? 'dia' : 'host', bw: 5, rate: 600, mood: 90, since: 200 });
  s.biz.push({ id: 'bad', city: 'ams', name: 'Bad', type: 'dia', bw: 5, rate: 600, mood: 90, since: 200, te: 'soon', mk: -3, hag: { rate: 'x' } });
  s.cl = { odd: 'never', mo: [{ m: 30, won: 3, lost: { acq: 1, nonsense: 5 } }, 'junk'] };
  const out = JSON.parse(ev(`JSON.stringify(sanitize(JSON.parse(${lit(JSON.stringify(s))})))`));
  const tes = out.biz.map(b => b.te - 1500);
  assert.ok(tes.every(t => t >= 30 && t <= 365), 'within the next year, never on day one');
  assert.ok(new Set(tes).size > 100, 'spread out, not one wave');
  const bad = out.biz.find(b => b.id === 'bad');
  assert.equal(bad.hag, undefined);
  assert.ok(bad.mk > 0 && bad.mk === ev('mktBase(200)'), 'the market of the day it signed');
  assert.deepEqual(out.cl, { odd: -1e9, mo: [{ m: 30, won: 3, ren: 0, grew: 0, hag: 0, lost: { acq: 1 } }] });
  assert.deepEqual(errors, []);
});
})();

// ─── customer-path-bottleneck ──────────────────────────────────────────────────────────────────────────────────────
(() => {
// "Move to another path" names a circuit's bottlenecks: the spans, and the POPs' routers, with less headroom than the customer wants.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// New York and Ashburn, with Boston as the way round. Fibers a, b (same trench) and c run direct; d and e go through Boston.
const fib = (id, a, z, km, trench, n = 8) => `S.links.push({id:'${id}',a:'${a}',b:'${z}',kind:'df',own:true,sys:'roadm',pairs:1,ch:Array(${n}).fill('zr4'),km:${km},sub:false,cable:null,mo:1,trench:'${trench}',cut:0,ready:0,day:0,spares:false});`;
const BASE = "ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0;S.lvl=13;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');" +
  "for(const c of ['nyc','ash','bos'])if(!S.pops[c])S.pops[c]={day:0,bb:null,boost:0,down:0,routers:4,gen:false,rgen:RG.length-3};S.links=[];" +
  fib('a', 'nyc', 'ash', 350, 'ta') + fib('b', 'nyc', 'ash', 350, 'ta') + fib('c', 'ash', 'nyc', 420, 'tc') + fib('d', 'nyc', 'bos', 130, 'td') + fib('e', 'bos', 'ash', 220, 'te');
const circuit = (bw) => `S.biz.push({id:'k',type:'l2vpn',name:'Big Circuit',city:'nyc',city2:'ash',bw:${bw},rate:10,reqs:[],mood:80,since:0,day:0,route:'normal'});`;
function game(t, extra = '') { const h = load({ seed: 777 }); t.after(() => h.dom.window.close()); h.ev(BASE); assert.equal(h.ev("['nyc','ash','bos'].every(isCity)"), true); h.ev(extra + 'compute();'); return h; }
const modal = (ev) => ev("document.getElementById('modal').textContent");
const json = (ev, code) => JSON.parse(ev(`JSON.stringify(${code})`));
// Boston to Ashburn is one 400G channel: too small for a 1 Tbps circuit.
const SMALL_E = "S.links.find(l=>l.id==='e').ch=['zr4'];";

test('today\'s path lists its tight spans, with a button that opens the link', (t) => {
  const { ev, errors } = game(t, circuit(1000) + SMALL_E + "ACT.pathPin({id:'k',via:'nyc,bos,ash'});");
  assert.equal(ev('R.l2.k'), 400, 'it gets what the small span has');
  const T = json(ev, 'circuitTargets(S.biz[0])');
  assert.deepEqual(T.now, ['nyc', 'bos', 'ash']);
  assert.deepEqual(T.bn, [{ a: 'bos', z: 'ash', room: 400, cap: 400, link: 'e' }], 'room counts what the circuit already takes there');
  ev("ACT.pathOpen({id:'k'})");
  assert.match(modal(ev), /Bottlenecks/);
  assert.match(modal(ev), /Boston → Ashburn: room for 400 Gbps of 400 Gbps/);
  const btn = JSON.parse(ev("document.querySelector('#modal [data-act=\"pathShow\"]').dataset.args"));
  assert.deepEqual(btn, { link: 'e' });
  ev("document.querySelector('#modal [data-act=\"pathShow\"]').click()");
  assert.equal(ev("document.getElementById('modal').hidden"), true, 'the window closes');
  assert.deepEqual(json(ev, 'UI.sel'), { type: 'link', id: 'e' }, 'and the link is selected');
  assert.deepEqual(errors, []);
});

test('the window names the path routing uses, at routing\'s latency: not a standby link\'s, and over an express wave', (t) => {
  // Direct: s is the fastest but on standby, f is one 400G channel, w has the room. The way round is quicker than f: d to
  // Boston, then an express wave x to Ashburn over Philadelphia, an optical site with no POP. Another circuit fills x.
  const { ev, errors } = game(t, 'S.links=[];' + fib('s', 'nyc', 'ash', 300, 'ts') + fib('f', 'nyc', 'ash', 500, 'tf', 1) + fib('w', 'nyc', 'ash', 900, 'tw') +
    fib('d', 'nyc', 'bos', 130, 'td') + fib('p', 'bos', 'phl', 110, 'tp', 0) + fib('q', 'phl', 'ash', 110, 'tq', 0) +
    "S.links[0].standby=true;S.roadm={phl:{s:1}};S.lps=[{id:'x',a:'bos',b:'ash',path:['p','q'],o:'tp16',regen:[]}];S.te={on:true,l2:true,day:0,script:'',at:{}};" +
    circuit(2000) + "Object.assign(S.biz[0],{route:'fast',reqs:['lat'],latMax:1});S.biz.unshift({...S.biz[0],id:'j',city:'bos',bw:1600,route:'normal',reqs:[],latMax:undefined});");
  assert.equal(ev("isCity('phl')&&!S.pops.phl"), true);
  const now = () => json(ev, 'circuitTargets(S.biz[1])'), lat = () => ev('R.l2lat.k');
  assert.equal(ev('R.l2.j'), 1600);
  assert.equal(ev('R.l2.k'), 0, 'no room on its path, and no other within the limit');
  const T = now();
  assert.deepEqual(T.now, ['nyc', 'bos', 'ash']);
  assert.equal(T.lat, lat());
  // The bottleneck on the express wave opens the wave.
  assert.equal(T.bn[0].link, 'lp:x');
  ev("ACT.pathOpen({id:'k'});document.querySelector('#modal [data-act=\"pathShow\"]').click()");
  assert.deepEqual(json(ev, 'UI.sel'), { type: 'lp', id: 'x' });
  // An alternative promises the latency the circuit gets there: 2 Tbps do not fit on f, so it is as slow as w.
  const alt = T.alts.find((x) => x.p.length === 2);
  ev("ACT.pathPin({id:'k',via:'nyc,ash'})");
  assert.equal(ev('R.l2.k'), 2000);
  assert.ok(Math.abs(alt.lat - lat()) < 1e-9, `${alt.lat} promised, ${lat()} routed`);
  assert.equal(now().lat, lat());
  assert.deepEqual(errors, []);
});
})();

// ─── endgame-scale ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The late game grows sideways, plus one expensive way up: eyeball traffic starts where the eyeballs are (#48), giant AI
// circuits spread over many metros (#61), a PNI grows by eight members per router (#323), and Auto-TE spills early onto
// detours within a latency budget (#136).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// POPs in the given cities with the same home demand, a thin backbone between neighbours and transit at every POP.
function usNetwork(ev, cities, wave) {
  ev(`ACT.start({});S.cash=1e10;S.lvl=6;S.day=500;S.biz=[];S.offers=[];S.links=[];S.pops={};S.pni=[];S.caches=[];S.transit=[];S.ixp={};S.peers={};S.rs={};
    S.nextFail=1e9;S.nextEvent=1e9;const cs=${lit(cities)};
    for(const c of cs){S.pops[c]={routers:2,rgen:3,gen:true,bb:{d:400},down:0};S.transit.push({id:'t'+c,net:'cog',city:c,tier:3,n:4,down:0});}
    for(let i=0;i+1<cs.length;i++)S.links.push({id:'w'+i,a:cs[i],b:cs[i+1],kind:'wave',tier:${wave},km:kmBetween(cs[i],cs[i+1]),cut:0,mo:100});
    compute();`);
}

test('#48: traffic to a network that sells to homes starts where its users live', () => {
  const { ev, errors } = load();
  usNetwork(ev, ['nyc'], 3);
  const us = ev('R.demTo.cmc/R.demand');
  usNetwork(ev, ['fra'], 3);
  const de = ev('R.demTo.cmc/R.demand'), deDtk = ev('R.demTo.dtk/R.demand');
  usNetwork(ev, ['nyc'], 3);
  const usDtk = ev('R.demTo.dtk/R.demand');
  assert.ok(us > ev('NSH.cmc') * 3, `a New York POP sends Comecast far more than its world share (${us})`);
  assert.ok(us > de * 8, `and much more than a Frankfurt POP does (${us} vs ${de})`);
  assert.ok(deDtk > usDtk * 8, `Doitsche Telekomm the other way round (${deDtk} vs ${usDtk})`);
  // Only the split between home networks moves: content keeps its share, and a city's total demand stays the same.
  assert.ok(Math.abs(ev("[...locSh(NSH,'nyc')].reduce((a,b)=>a+b,0)") - 1) < 1e-9, 'the shares still add up to one');
  assert.equal(ev("locSh(NSH,'nyc')[LOC_NIX.get('ggl')]"), ev('NSH.ggl'), 'content is everywhere');
  assert.ok(Math.abs(ev("cityNetSh('nyc','cmc')") - ev("locSh(NSH,'nyc')[LOC_NIX.get('cmc')]")) < 1e-12, 'box sizing reads the same split');
  assert.deepEqual(errors, []);
});

test('#323: a PNI grows by eight members per router at the POP, up to 32', () => {
  const { ev, dom, errors } = load();
  ev("ACT.start({});S.cash=1e12;S.lvl=13;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});S.pops.fra.rgen=RG_TOP;S.pops.fra.routers=1;S.rules={...(S.rules||{}),pnis:'instant'};");
  ev("S.pni.push({id:'p1',city:'fra',net:'nfx',tier:3,n:8});compute()");
  const n = () => ev("S.pni.find(p=>p.id==='p1').n");
  assert.equal(ev("pniLagMax('fra')"), 8, 'one router: eight members, as before');
  ev("ACT.lagP({id:'p1',d:1})");
  assert.equal(n(), 8, 'a ninth member needs a second router');
  assert.match(dom.window.document.getElementById('toasts').textContent, /already bundles 8 ports/);
  ev("ACT.addRouter({city:'fra'})");
  assert.equal(ev("pniLagMax('fra')"), 16);
  ev("ACT.lagP({id:'p1',d:1})");
  assert.equal(n(), 9, 'the second router takes eight more');
  assert.ok(Math.abs(ev("R.nodeCap.fra") - ev("nodeCap('fra')")) < 1e-9);
  // Taking that router away again would leave the bundle with nowhere to land.
  ev("ACT.rmRouter({city:'fra'})");
  assert.equal(ev('S.pops.fra.routers'), 2, 'the router stays while the PNI needs it');
  assert.match(dom.window.document.getElementById('toasts').textContent, /Shrink a PNI first/);
  ev("S.pops.fra.routers=6;");
  assert.equal(ev("pniLagMax('fra')"), 32, 'never more than 32 members, however many routers');
  for (let i = 0; i < 30; i++) ev("ACT.lagP({id:'p1',d:1})");
  assert.equal(n(), 32);
  // The panel offers a member while there is room and says why when there is none.
  ev("S.pops.fra.routers=4;UI.sel={type:'city',id:'fra'};S.pni.find(p=>p.id==='p1').n=31;");
  ev('window.innerWidth=390;renderAll()');
  assert.deepEqual(errors, []);
});

test('#323: saves keep their LAGs, big ones included, and garbage is clamped', () => {
  const { ev, errors } = load();
  ev("ACT.start({});ACT.launchBB({city:'fra'});S.pops.fra.routers=3;");
  ev("S.pni.push({id:'old',city:'fra',net:'nfx',tier:2,n:8},{id:'big',city:'fra',net:'ggl',tier:2,n:24,up:{tier:3,n:24,ready:S.day+30}},{id:'bad',city:'fra',net:'akm',tier:1,n:999})");
  ev('const o=JSON.parse(JSON.stringify(S));sanitize(o);window.__o=o');
  assert.equal(ev("__o.pni.find(p=>p.id==='old').n"), 8, 'an old save with an 8-port LAG loads as it was');
  assert.equal(ev("__o.pni.find(p=>p.id==='big').n"), 24);
  assert.equal(ev("__o.pni.find(p=>p.id==='big').up.n"), 24);
  assert.equal(ev("__o.pni.find(p=>p.id==='bad').n"), 32, 'never past the biggest bundle');
  assert.equal(ev("migrate(JSON.parse(JSON.stringify(S)))&&1"), 1);
  assert.deepEqual(errors, []);
});
})();

// ─── eyeballs ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// More American eyeballs and a merger or two (#155), more Australian eyeballs (#154).
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./harness');

function start(ev) { ev("ACT.start({});S.cash=1e9;S.lvl=6;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})"); }

test('American eyeballs follow PeeringDB, and the ones with upstreams are reached through their Tier 1s (#155)', () => {
  const { ev, errors } = load();
  start(ev);
  const asn = { att: 7018, tmo: 21928, cxc: 22773, pes: 6128, ftr: 5650, gfb: 16591, snc: 46375 };
  for (const [id, a] of Object.entries(asn)) assert.equal(ev(`NET.${id}.asn`), a, id);
  assert.equal(ev('NET.att.type'), 't1');
  assert.ok(ev("NET.att.price>0&&NET.att.ix.length===0"), 'AT&Tease sells transit and never peers at an IX');
  assert.ok(ev("NET.tmo.pol==='selective'&&NET.pes.pol==='open'&&NET.gfb.pol==='open'&&NET.snc.pol==='open'"));
  assert.ok(ev("NET.gfb.ix.includes('kcy')"), 'GFibber gives the Kansas City exchange some eyeballs');
  assert.ok(ev("NET.tmo.ix.includes('sju')"), 'Tee-Hee Mobile is on the Puerto Rico exchange');
  assert.equal(ev("NET.cxc.ix.length"), 0, 'Coax: PNIs only');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(NET.cxc.up)')), ['spc']);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(NET.ftr.up)')), ['vzn']);
  // with PNIs to every Tier 1 and no transit, the small ones with Tier 1 upstreams are still reachable
  ev("S.transit=[];S.ixp={};S.pni=[];for(const n of t1Need())S.pni.push({id:n.id,net:n.id,city:'fra',tier:0});compute()");
  assert.ok(ev("t1Need().every(n=>n.pops.includes('fra'))"), 'every Tier 1, AT&Tease included, is in Frankfurt');
  for (const id of ['tmo', 'pes', 'gfb', 'snc']) assert.equal(ev(`!!R.reachable.${id}`), true, id);
  assert.deepEqual(errors, []);
});

test('homes forgive a few bad days but not a bad month, and the panel names what cost their trust', () => {
  const { ev, errors } = load();
  start(ev);
  ev("S.rules.mods=['economics'];S.rules.chaos='none';S.cash=1e9;S.nextFail=S.nextEvent=1e9;S.day=100;ACT.buyTransit({city:'fra',net:'cog',tier:1});S.pops.fra.bb.t0=0;S.pops.fra.bb.rep=0.8;compute()");
  const down = (n) => ev(`(()=>{const r=S.pops.fra.bb.rep;S.pops.fra.down=S.day+${n};addInc({type:'power',ref:'fra',until:S.pops.fra.down,msg:'',cost:0});compute();for(let i=0;i<${n};i++)dayTick();return r-S.pops.fra.bb.rep})()`);
  const few = down(4);
  assert.ok(few > 0.03 && few < 0.08, `four days cost ${few}`);
  assert.equal(ev("repHit('fra').k"), 'power');
  assert.ok(ev("cityPanel('fra')").includes(ev("repHitTxt(repHit('fra'))")));
  ev("S.pops.fra.gen=true");
  assert.equal(ev("repHit('fra').k"), 'other', 'no advice to buy what is there');
  assert.ok(down(30) > few * 7.5, 'a month costs more a day than a few days do');
  const h = JSON.parse(ev("JSON.stringify((s=>{s.pops.fra.bb.hit={k:'<b>',d:1,e:2,l:1};s.pops.fra.bb.bad='x';sanitize(s);return s.pops.fra.bb})(JSON.parse(JSON.stringify(S))))"));
  assert.equal(h.hit, undefined);
  assert.equal(h.bad, 0);
  assert.deepEqual(errors, []);
});

test('closing a POP and opening it again does not clear a bad reputation', () => {
  const { ev, errors } = load();
  start(ev);
  ev("S.rules.mods=['economics'];S.cash=1e9;ACT.buildPop({city:'mil'});ACT.launchBB({city:'mil'});S.pops.mil.bb.rep=0.2;decommission(['mil'])");
  ev("S=sanitize(JSON.parse(JSON.stringify(S)))||S;S.cash=1e9;ACT.buildPop({city:'mil'});ACT.launchBB({city:'mil'})");
  assert.equal(ev('S.pops.mil.bb.rep'), 0.2);
  assert.equal(ev("repFresh('mil')"), false, 'and no second grace');
  assert.deepEqual(errors, []);
});

test('in Real economics home broadband pays the access network its share of the revenue, except in Korea', () => {
  const { ev, errors } = load();
  start(ev);
  ev("ACT.buyTransit({city:'fra',net:'cog',tier:1});compute()");
  assert.ok(ev('R.rev.eyeballs') > 0);
  assert.equal(ev('R.cost.access'), undefined, 'not without the challenge');
  ev("S.rules.mods=['economics'];compute()");
  assert.ok(Math.abs(ev('R.cost.access') - ev("R.rev.eyeballs*accessCut('fra')")) < 1e-6);
  assert.equal(ev("accessCut('icn')"), 0, 'Korean ISPs wired their own apartment blocks');
  assert.deepEqual(errors, []);
});
})();

// ─── reputation ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Berlin with broadband, transit and the exchange in a Real economics game where nothing breaks. days(n, f): n days, only f of it served.
function berlin(mods = ['economics']) {
  const g = load();
  g.ev(`UI.mods=${JSON.stringify(mods)};ACT.pickStart({city:'ber'});ACT.start({});S.rules.chaos='none';S.cash=1e9;ACT.launchBB({city:'ber'});
    ACT.buyTransit({city:'ber',net:'cog',tier:1});S.transit[0].tier=3;ACT.buyIx({city:'ber',tier:1,signed:true});ACT.rs({city:'ber'});S.pops.ber.routers=4;compute();
    window.days=(n,f)=>{for(let i=0;i<n;i++){S.offers=[];S.nextFail=S.nextEvent=1e9;if(f!==undefined)R.citySrv.ber=R.cityDem.ber*f;dayTick();}}`);
  return { ...g, bb: () => JSON.parse(g.ev('JSON.stringify(S.pops.ber.bb)')) };
}

test('in Real economics a bad quarter costs a city its trust for years, a bad day only a little, and users never just refill (#564)', () => {
  const { ev, errors, bb } = berlin();
  ev('days(20,0.5)');
  assert.ok(bb().rep >= ev('REP_START'), 'a new city is forgiven its first month');
  ev('days(700)');
  const a = bb();
  assert.ok(a.rep > 0.85 && a.d > 0.8 * ev("eyeP('ber')"));
  ev('days(1,0.2)');
  assert.ok(bb().rep > a.rep * 0.95, 'one bad day is a dent');
  ev('days(90,0.7)');
  const b = bb();
  assert.ok(b.rep < a.rep * 0.6 && b.rep / a.rep <= b.d / a.d, `reputation falls at least as far as the users: ${b.rep}, ${b.d}`);
  ev("UI.sel={type:'city',id:'ber'};UI.tab='cust';renderPanel()");
  assert.ok(ev("document.getElementById('panelBody').textContent").includes(ev("tr('reputation.reputation')")));
  ev('days(365)');
  const c = bb();
  assert.ok(c.rep > b.rep && c.rep < a.rep - 0.2, `a year of good service is not enough: ${c.rep}`);
  assert.ok(c.d < a.d * 0.8, 'nor are the users back');
  assert.deepEqual(errors, []);
});

test('a city whose port is too small loses users until they fit, and its reputation stops falling', () => {
  const { ev, errors, bb } = berlin();
  ev('days(500);S.ixp={};S.transit[0].tier=1;compute();days(120)');
  const a = bb().rep;
  ev('days(200)');
  assert.ok(ev("sfOf(R,'ber')") > 0.89);
  assert.ok(bb().rep >= a && a > ev('REP_MIN') * 1.5, `${a} then ${bb().rep}`);
  assert.deepEqual(errors, []);
});

test('reputation survives a save, is repaired, and exists only in Real economics', () => {
  const { ev, errors, bb } = berlin();
  ev('days(60)');
  const back = (js) => JSON.parse(ev(`(()=>{const s=JSON.parse(JSON.stringify(S));${js};return JSON.stringify(migrate(s).pops.ber.bb);})()`));
  assert.deepEqual(back(''), bb());
  for (const bad of ['delete s.pops.ber.bb.rep', 's.pops.ber.bb.rep=null', "s.pops.ber.bb.rep='x'"]) assert.equal(back(bad).rep, ev('REP_START'), bad);
  assert.equal(back('s.pops.ber.bb.rep=7').rep, 1);
  assert.equal(back("delete s.pops.ber.bb.rep;s.pops.ber.bb.d=eyeP('ber')").rep, 1, 'an older save loses no users to the new ceiling');
  assert.equal(back('s.rules.mods=[]').rep, undefined);
  const classic = berlin([]);
  classic.ev("days(40,0.5);UI.sel={type:'city',id:'ber'};UI.tab='cust';renderPanel()");
  assert.deepEqual(Object.keys(classic.bb()), ['d']);
  assert.ok(!classic.ev("document.getElementById('panelBody').textContent").includes(ev("tr('reputation.reputation')")));
  assert.deepEqual([...errors, ...classic.errors], []);
});
})();

// ─── latency-budget-rounding ───────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// #423: a path whose latency shows as exactly the customer's budget (42.2 ms of 42.2 ms) must count as within it.
// Latencies are shown to 0.1 ms, so the check compares at that precision too.
const start = "ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'nyc'})";
const pop = (c) => `S.pops['${c}']=S.pops['${c}']||{day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:0};S.pops['${c}'].rgen=RG.length-1;`;
const wave = (id, a, b) => `S.links.push({id:'${id}',a:'${a}',b:'${b}',kind:'wave',tier:6,n:1,km:kmBetween('${a}','${b}'),cut:0,mo:0,day:0,ready:0});`;
// The customer's budget is the path latency as the game shows it, rounded down (the reported case) or up.
const sign = (dir) => `(()=>{const b={id:'lc1',city:'nyc',city2:'chi',name:'Shortest Path Securities',type:'lowlat',bw:100,rate:500,reqs:['lat'],latMax:1,route:'fast',mood:100,since:S.day-30};S.biz.push(b);compute();
  b.latMax=+R.l2lat.lc1.toFixed(1)${dir};return b.id;})()`;

test('#423 a path that shows exactly the latency budget meets it', () => {
  const { ev, errors } = load();
  ev(start);
  ev(['nyc', 'chi'].map(pop).join('') + wave('nc', 'nyc', 'chi') + 'compute();');
  ev(sign(''));
  const lat = ev('R.l2lat.lc1'), max = ev("S.biz.find(b=>b.id==='lc1').latMax");
  assert.ok(isFinite(lat) && lat > 0, 'the circuit has a path');
  // Push the budget just under the real figure, as the save in the report had it (42.2 against 42.2x).
  ev(`S.biz.find(b=>b.id==='lc1').latMax=${max}`);
  ev(`R.l2lat.lc1=${max}+0.04`);
  assert.equal(ev("R.l2lat.lc1.toFixed(1)"), String(max.toFixed(1)), 'the player sees the budget exactly');
  assert.equal(ev("REQS.lat.ok(S.biz.find(b=>b.id==='lc1'))"), true, 'so the requirement is met');
  assert.match(ev("reqList(S.biz.find(b=>b.id==='lc1'))"), /✓/, 'and shown met');
  assert.equal(ev("lcBreach(S.biz.find(b=>b.id==='lc1'),S.day)"), 0, 'no SLA credit is owed');
  // A path that shows even 0.1 ms over the budget still misses it.
  ev(`R.l2lat.lc1=${max}+0.06`);
  assert.equal(ev("REQS.lat.ok(S.biz.find(b=>b.id==='lc1'))"), false, '0.1 ms over is over');
  ev(`R.l2lat.lc1=Infinity`);
  assert.equal(ev("REQS.lat.ok(S.biz.find(b=>b.id==='lc1'))"), false, 'no path never meets a budget');
  assert.deepEqual(errors, []);
});
})();

// ─── latency-offers ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #273: a latency offer only asks for a ceiling something you can build meets. Iqaluit and Nuuk are about 750 km apart
// as the crow flies, but no cable lands in Iqaluit and no road reaches it, so a 5.5 ms ceiling can never be met.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// Spawn many mars offers from a network at two cities only: most are between the two.
const marsOnly = "eval('('+spawnOffer.toString().replace('const t=pick(types)',\"const t='mars'\")+')')";
const spawn = (ev, n) => ev(`(()=>{S.offers=[];const f=${marsOnly};for(let i=0;i<${n};i++)f();return JSON.stringify(S.offers.map(o=>[o.city,o.city2,o.latMax]));})()`);
const start = (ev, cities) => ev(`ACT.start({});S.cash=1e9;S.nextFail=1e9;S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;S.lvl=13;S.pops={};for(const c of ${lit(cities)})S.pops[c]={day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:0};compute()`);

test('#273 latency offers still come where a build meets the ceiling', () => {
  const { ev, errors } = load();
  start(ev, ['lon', 'nyc']);
  const offers = JSON.parse(spawn(ev, 60));
  assert.ok(offers.length > 0, 'London–New York has latency offers');
  for (const [a, b, max] of offers) assert.ok(ev(`latFloor('${a}','${b}')`) <= max, `${a}–${b} within ${max} ms is buildable`);
  // The floor is what bestLat() would read on the links it describes: a wave on the fastest London–New York cable.
  const f = ev("latFloor('lon','nyc')"), c = ev("Math.min(...cablesFor('lon','nyc').map(c=>c.km*Math.min(0.9,CAB[c.cid].lat||1)))/200+0.05");
  assert.ok(Math.abs(f - c) < 1e-9);
  assert.deepEqual(errors, []);
});
})();

// ─── renewal-details ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #292: a renewal haggle in Deals shows what is at stake: traffic booked and served, the price per Gbps now and asked,
// and the path terms the customer signed for, each ticked as it stands today. It fits on a phone.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e9;S.lvl=6;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;";
// Frankfurt, Paris and Amsterdam in a triangle, so Frankfurt-Amsterdam has a direct path and one round through Paris.
function net(ev) {
  ev(start + "ACT.launchBB({city:'fra'});ACT.buildPop({city:'par'});ACT.buildPop({city:'ams'});for(const c in S.pops){S.pops[c].rgen=3;S.pops[c].routers=2}");
  for (const [a, b] of [['fra', 'par'], ['par', 'ams'], ['fra', 'ams']]) ev(`UI.via=null;openLinkModal('${a}','${b}');ACT.buildLink({tier:1});closeModal()`);
}
const deals = ev => { ev("UI.left='deals';renderLeft()"); return ev("document.getElementById('left').innerHTML"); };
const row = (ev, name) => ev(`(()=>{const r=[...document.querySelectorAll('#left .row')].find(r=>r.querySelector('.nm')&&r.querySelector('.nm').textContent==='${name}');return r?r.textContent:''})()`);

test('#292 an IP customer\'s renewal shows booked and served traffic and the price per Gbps', () => {
  const { ev, errors } = load();
  net(ev);
  ev("S.biz.push({id:'h1',city:'ams',city2:null,name:'Haggle Hosting',type:'dia',bw:5,rate:600,reqs:[],mood:90,since:S.day-800,te:S.day+20,mk:1,hag:{rate:540,until:S.day+20}});compute()");
  deals(ev);
  const t = row(ev, 'Haggle Hosting');
  assert.match(t, /5\.0 Gbps booked, [\d.]+ Gbps served/);
  assert.ok(t.includes(ev("fmt$(600)") + ' → ' + ev("fmt$(540)") + ' per Gbps'), t);
  assert.match(t, /Pays .* wants .* to renew/, 'the monthly bills are still there');
  assert.deepEqual(errors, []);
});
})();

// ─── sales-auto ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Deals belong to Sales: the NOC intern has no sales order any more, the sales desk signs deals for you in its own
// style (src/game/60-features/39-sales-auto.js), and orbit offers go through the desk too (99-pie-sales.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// Frankfurt with 400G transit, level 4, nothing breaking, Change Freeze (no fat fingers).
const BASE = "ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;S.lvl=4;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');S.offers=[];S.biz=[];" +
  "ACT.launchBB({city:'fra'});S.pops.fra.rgen=3;ACT.buyTransit({city:'fra',net:'lvl',tier:3});compute()";
function game(t, who) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE);
  if (who) h.ev(`ACT.salesHire({id:'${who}'});closeModal()`);
  return h;
}
const offer = (ev, id, extra = {}) => ev(`S.offers.push(${lit({ id, city: 'fra', name: id, type: 'dia', bw: 1, rate: 6000, reqs: [], exp: 60, ...extra })})`);
const ids = (ev, k) => JSON.parse(ev(`JSON.stringify(S.${k}.map(x=>x.id))`));
const desk = ev => ev('slAutoDay(S.day)');

test('an old save whose intern ran the sales order loads cleanly: the order is gone, its settings are at the sales desk', t => {
  const { ev, dom, errors } = game(t);
  ev("ACT.opsHire({id:'kevin'});closeModal()");
  // What 2.10 saved: the order on with its dials, a day that only signed and declined, a week's tally of it.
  ev(`S.ops.on.sales=true;S.ops.p.sales={acc:true,min:5000};S.ops.on.repair=true;
    S.ops.log=[{d:3,i:'kevin',r:[['sales',2,[]],['decline',5,[]]]},{d:2,i:'kevin',r:[['sales',1,[]],['repair',1,[]]]},{d:1,i:'kevin',r:[]}];
    S.ops.wk={w:0,i:'kevin',n:{sales:3,decline:5,repair:1},wh:{},up:0,mo:0,rev:18000,ff:0};S.ops.rep={w:0,i:'kevin',n:{sales:1},wh:{},up:0,mo:0,rev:6000,ff:0};
    delete S.slAuto;S=migrate(JSON.parse(JSON.stringify(S)))`);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(Object.keys(S.ops.on))')).includes('sales'), false, 'no sales order');
  assert.equal(ev("'sales' in S.ops.p"), false);
  assert.equal(ev('S.ops.on.repair'), true, 'everything else the intern did stays');
  assert.equal(ev("JSON.stringify(S.ops.log)"), '[{"d":2,"i":"kevin","r":[["repair",1,[]]]},{"d":1,"i":"kevin","r":[]}]', 'a day of only deals has nothing left to say');
  assert.equal(ev("JSON.stringify(S.ops.wk)"), '{"w":0,"i":"kevin","n":{"repair":1},"wh":{},"up":0,"mo":0,"ff":0}');
  assert.equal(ev('S.ops.rep'), null, 'a report of only deals goes');
  assert.equal(ev('JSON.stringify(S.slAuto)'), '{"on":true,"min":5000,"wk":null,"rep":null}', 'the switch and the minimum moved to the sales desk');
  // Nobody runs sales in that save, so nothing signs on its own yet: the player signs by hand, as without the intern.
  assert.equal(ev('slP()'), null);
  offer(ev, 'tiny', { rate: 600 }); offer(ev, 'ready');
  ev('for(let i=0;i<3;i++)dayTick()');
  assert.deepEqual(ids(ev, 'offers').slice(0, 2), ['tiny', 'ready'], 'nothing declined, nothing signed');
  assert.equal(ev('S.biz.length'), 0);
  ev("ACT.accept({id:'ready'})");
  assert.deepEqual(ids(ev, 'biz'), ['ready'], 'by hand, as before');
  // The Ops sheet has no sales order, and every order it shows still has a switch.
  dom.window.innerWidth = 360; ev('opsModal()');
  const doc = dom.window.document, ks = [...doc.querySelectorAll('#modalCard [data-act="opsToggle"]')].map(b => JSON.parse(b.dataset.args).k);
  assert.deepEqual(ks, JSON.parse(ev('JSON.stringify(OPS.filter(o=>opsShow(o)&&opsMine(o.k)).map(o=>o.k))')));
  assert.ok(!ks.includes('sales'));
  assert.doesNotMatch(doc.getElementById('modalCard').textContent, /Handle sales|signed|declined/);
  // An intern who was not hired never ran the order: nothing to carry over.
  ev("S.ops.intern=null;S.ops.on.sales=true;delete S.slAuto;S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.slAuto.on||S.slAuto.min'), 0);
  // Junk at the desk is repaired.
  ev("S.slAuto={on:'yes',min:1234,wk:{w:'x',p:'pirate'},rep:{w:2,p:'eng',n:-4,rev:9e99,x:3,y:'a'}};S=migrate(S)");
  assert.equal(ev('JSON.stringify(S.slAuto)'), '{"on":false,"min":0,"wk":null,"rep":{"w":2,"p":"eng","n":0,"rev":10000000000,"x":3,"y":0}}');
  assert.deepEqual(errors, []);
});

test('the engineer signs only what the trial says the network can serve: one trial a day, a misfit waits a week', t => {
  const { ev, errors } = game(t, 'eng');
  ev('ACT.salesAuto();ACT.salesMin();ACT.salesMin()');
  assert.equal(ev('S.slAuto.on&&S.slAuto.min'), 5000);
  offer(ev, 'tiny', { rate: 600 }); offer(ev, 'gen', { reqs: ['gen'] }); offer(ev, 'huge', { bw: 1e5, rate: 600 }); offer(ev, 'ok');
  ev("window.__t=0;window.__a=autoOffer;autoOffer=o=>{__t++;return __a(o)}");
  desk(ev);
  assert.equal(ev('__t'), 1, 'one routing trial a day');
  assert.deepEqual(ids(ev, 'offers'), ['gen', 'huge', 'ok'], 'the tiny one is declined; the unmet promise waits without a trial');
  ev('S.day++'); desk(ev);
  assert.deepEqual(ids(ev, 'biz'), ['ok']);
  assert.equal(ev("S.biz[0].by"), undefined, 'an offer nobody brought stays nobody\'s');
  assert.equal(ev('JSON.stringify([S.slAuto.wk.n,S.slAuto.wk.x])'), '[1,1]', 'the week\'s tally');
  ev('S.day++'); desk(ev);
  assert.equal(ev('__t'), 2, 'the misfit is not tried again within the week');
  ev('S.day+=7'); desk(ev);
  assert.equal(ev('__t'), 3);
  ev('autoOffer=__a');
  assert.deepEqual(errors, []);
});

test('the shark signs every offer the moment it lands, promises and all, while the cash covers the commission', t => {
  const { ev, errors } = game(t, 'shark');
  ev('ACT.salesAuto()');
  offer(ev, 'gen', { reqs: ['gen'], by: 'shark' }); offer(ev, 'a', { by: 'shark' }); offer(ev, 'b', { bw: 1e5, rate: 600 });
  ev("window.__t=0;window.__a=autoOffer;autoOffer=o=>{__t++;return __a(o)}");
  const c0 = ev('S.cash');
  desk(ev);
  assert.equal(ev('__t'), 0, 'no trial: the shark does not ask the NOC');
  assert.deepEqual(ids(ev, 'biz'), ['gen', 'a', 'b'], 'all three, the one the network cannot carry too');
  assert.equal(c0 - ev('S.cash'), 12000, 'a month of each of his own deals as commission');
  ev('autoOffer=__a');
  ev('S.cash=1000'); offer(ev, 'c', { by: 'shark' });
  desk(ev);
  assert.deepEqual(ids(ev, 'offers'), ['c'], 'no cash for the commission: it waits');
  assert.deepEqual(errors, []);
});

// #571: a huge shark deal signed by hand took its commission whatever the cash, and the same evening's bankruptcy check
// ended a rich game. By hand, as at the desk, the shark's deal waits until the cash covers his month.
test('a shark deal signed by hand waits until the cash covers the commission', t => {
  const { ev, errors } = game(t, 'shark');
  ev('S.cash=50000'); offer(ev, 'big', { by: 'shark', bw: 100, rate: 6000 });
  ev("ACT.accept({id:'big'})");
  assert.deepEqual(ids(ev, 'offers'), ['big'], 'not signed: the commission is more than the cash');
  assert.equal(ev('S.cash'), 50000);
  ev('dayTick()');
  assert.equal(ev('!!S.lost'), false);
  ev("S.cash=700000;ACT.accept({id:'big'})");
  assert.deepEqual(ids(ev, 'biz'), ['big']);
  assert.equal(ev('S.cash'), 100000, 'a month of the deal as commission');
  assert.deepEqual(errors, []);
});

/* ---------- orbit ---------- */
// A sandbox with London, New York and Frankfurt, a company, a 16-antenna dish with landing rights at each POP and a
// lasered Shortcrust at cov (1: full).
function sky(t, who, cov = 1) {
  const h = load();
  t.after(() => h.dom.window.close());
  const { ev } = h;
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9;S.pieV=1;S.lvl=13;S.offers=[];S.biz=[]");
  ev("for(const c of ['lon','nyc','fra'])if(!S.pops[c])ACT.buildPop({city:c});S.links=S.links.filter(l=>0);"
    + "S.links.push({id:'ln',a:'lon',b:'nyc',kind:'wave',tier:3,km:5818,sub:true,cable:'grace',cut:0,mo:1},{id:'lf',a:'lon',b:'fra',kind:'wave',tier:3,km:640,sub:false,cut:0,mo:1});for(const c of ['lon','nyc','fra'])ACT.buyTransit({city:c,net:'cog',tier:1})");
  ev("ACT.pieFound();for(const c of ['lon','nyc','fra']){ACT.pieDish({city:c});S.pie.lic[CITY[c].cc]={state:'ok',until:1e6};}for(const x of S.pie.dishes)x.ant=PIE_ANT_MAX");
  ev(`S.pie.crusts.short.cohorts=[{n:Math.ceil(CRUSTS.short.full*${cov}),day:S.day,las:true}];compute()`);
  if (who) ev(`ACT.salesHire({id:'${who}'});closeModal()`);
  return h;
}
// n orbit offers as the day brings them (pieSpawn on an empty table, compute kept), by whoever is at the desk.
const spawn = (ev, n = 300) => JSON.parse(ev(`(()=>{const out=[];for(let i=0;i<${n};i++){S.offers=[];const t=pieOfferTypes();if(!t.length)break;pieSpawn(pick(pieSlTypes(t)));for(const o of S.offers)out.push({t:o.type,by:o.by||null,bw:o.bw,rate:o.rate,list:BIZ_T[o.type].rate,reqs:o.reqs.slice(),city:o.city});}S.offers=[];return JSON.stringify(out);})()`));

test('orbit offers without a salesperson are what they were: nobody\'s, list price, no promises', t => {
  const { ev, errors } = sky(t);
  const o = spawn(ev);
  assert.ok(o.length > 200);
  assert.ok(o.every(x => x.by === null && x.rate === x.list && !x.reqs.length));
  assert.deepEqual(errors, []);
});
})();

// ─── sales-desk ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The sales desk: one salesperson at a time, three kinds (the engineer turned salesdroid, the shark, the CEO), each
// bringing deals their own way and leaving their mark on the customers they sign.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const start = "ACT.start({});S.cash=1e9;S.lvl=4;S.nextFail=1e9;S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;for(const c of ['ams','lon','par','fra','nyc','ash'])ACT.buildPop({city:c});for(const c in S.pops)S.pops[c].rgen=3;compute()";

test('one salesperson at a time, from customer level 2, with a salary; the CEO is free and cannot be fired', () => {
  const { ev, errors } = load();
  ev(start);
  ev("S.lvl=1;ACT.salesHire({id:'eng'})");
  assert.equal(ev('slP()'), null, 'level 1: the desk is not open yet');
  ev("S.lvl=4;ACT.salesHire({id:'eng'})");
  assert.equal(ev('slP()'), 'eng');
  ev("ACT.salesHire({id:'shark'})");
  assert.equal(ev('slP()'), 'eng', 'one at a time');
  assert.equal(ev('salesMo()'), 9000, 'on the payroll');
  ev('compute()');
  assert.ok(ev('R.cost.extras') >= 9000);
  ev('ACT.salesFire()'); ev('ACT.salesFire()');
  assert.equal(ev('slP()'), null, 'let go after a confirmation');
  ev("ACT.salesHire({id:'ceo'})");
  assert.equal(ev('slP()'), 'ceo');
  assert.equal(ev('salesMo()'), 0);
  ev('ACT.salesFire()'); ev('ACT.salesFire()');
  assert.equal(ev('slP()'), 'ceo', 'nobody fires the CEO');
  const cash = ev('S.cash');
  ev('ACT.salesVp()');
  assert.equal(ev('S.cash'), cash - ev('SALES_VP'), 'a board meeting costs');
  ev('for(let i=0;i<SALES_VP_DAYS;i++)salesDay(S.day+i+1)');
  assert.equal(ev('slP()'), null, 'a month later the VP of Sales frees the desk');
  assert.deepEqual(errors, []);
});

test('the desk in Deals and its sheet, and saves that remember who is at the desk', () => {
  const { ev, errors } = load();
  ev(start);
  ev("UI.left='deals';renderLeft()");
  assert.match(ev("document.getElementById('left').innerHTML"), /data-act="salesOpen"/);
  ev('ACT.salesOpen()');
  const m = ev("document.getElementById('modal').innerHTML");
  for (const id of ['eng', 'shark', 'ceo']) assert.match(m, new RegExp(`data-act="salesHire" data-args="\\{&quot;id&quot;:&quot;${id}&quot;\\}"`));
  ev("ACT.salesHire({id:'shark'})");
  const s = JSON.parse(ev('JSON.stringify(packSave(S))'));
  s.offers = [{ id: 'o1', city: 'ams', name: 'X', type: 'dia', bw: 1, rate: 600, reqs: [], exp: 99, by: 'pirate' }];
  const out = JSON.parse(ev(`JSON.stringify(sanitize(JSON.parse(${lit(JSON.stringify(s))})))`));
  assert.equal(out.sales.p, 'shark');
  assert.equal(out.offers[0].by, undefined, 'only real salespeople');
  s.sales = { p: 'intern', hired: 'yesterday' };
  assert.equal(JSON.parse(ev(`JSON.stringify(sanitize(JSON.parse(${lit(JSON.stringify(s))})).sales)`)).p, null);
  assert.deepEqual(errors, []);
});
})();

// ─── sales-kinds ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The sales desk signs only the kinds of deal you let it (#497): a kind switched off is left to the player, neither
// signed nor declined (src/game/60-features/39-sales-auto.js, the fold in 93-ui/58-sales-panel.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// Frankfurt with 400G transit, level 4, nothing breaking, Change Freeze (no fat fingers).
const BASE = "ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;S.lvl=4;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');S.offers=[];S.biz=[];" +
  "ACT.launchBB({city:'fra'});S.pops.fra.rgen=3;ACT.buyTransit({city:'fra',net:'lvl',tier:3});compute()";
function game(t, who) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE);
  if (who) h.ev(`ACT.salesHire({id:'${who}'});closeModal()`);
  return h;
}
const offer = (ev, id, extra = {}) => ev(`S.offers.push(${lit({ id, city: 'fra', name: id, type: 'dia', bw: 1, rate: 6000, reqs: [], exp: 60, ...extra })})`);
const ids = (ev, k) => JSON.parse(ev(`JSON.stringify(S.${k}.map(x=>x.id))`));

test('a kind switched off is left to you: the desk neither signs nor declines it, and signs it again once it is back on', t => {
  const { ev, errors } = game(t, 'shark');
  ev("ACT.salesAuto();ACT.salesKind({t:'game'});closeModal()");
  assert.equal(ev('JSON.stringify(S.slAuto.no)'), '["game"]');
  offer(ev, 'office'); offer(ev, 'frag', { type: 'game', rate: 600 });
  ev('slAutoDay(S.day)');
  assert.deepEqual(ids(ev, 'biz'), ['office'], 'the enterprise signs, the game servers do not');
  assert.deepEqual(ids(ev, 'offers'), ['frag'], 'and they still wait for you');
  // Under the minimum, a kind that is off is not declined either: it is yours to answer.
  ev('ACT.salesMin();ACT.salesMin();closeModal()');
  assert.equal(ev('S.slAuto.min'), 5000);
  ev('slAutoDay(S.day)');
  assert.deepEqual(ids(ev, 'offers'), ['frag']);
  assert.equal(ev('S.slAuto.wk.x'), 0, 'nothing declined');
  // Back on: the desk handles it again (here: declined, it pays less than the minimum).
  ev("ACT.salesKind({t:'game'});closeModal()");
  assert.equal(ev("'no' in S.slAuto"), false, 'no list left once every kind is on');
  ev('slAutoDay(S.day)');
  assert.deepEqual(ids(ev, 'offers'), []);
  assert.equal(ev('S.slAuto.wk.x'), 1);
  // By hand, a kind that is off still signs as always.
  ev("ACT.salesKind({t:'dia'});closeModal()");
  offer(ev, 'mine');
  ev('slAutoDay(S.day)');
  assert.deepEqual(ids(ev, 'offers'), ['mine']);
  ev("ACT.accept({id:'mine'})");
  assert.deepEqual(ids(ev, 'biz'), ['office', 'mine']);
  assert.deepEqual(errors, []);
});

test('saves: the kinds that are off survive a reload, junk is repaired, and an old save loads as before', t => {
  const { ev, errors } = game(t, 'eng');
  ev("ACT.salesKind({t:'l2vpn'});ACT.salesKind({t:'dia'});closeModal();S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('JSON.stringify(S.slAuto.no)'), '["dia","l2vpn"]', 'kept, sorted');
  ev("S.slAuto.no=['game','game','pirate',7,null,'__proto__','dia'];S=migrate(S)");
  assert.equal(ev('JSON.stringify(S.slAuto.no)'), '["dia","game"]');
  ev("S.slAuto.no='dia';S=migrate(S)");
  assert.equal(ev("'no' in S.slAuto"), false);
  ev("S.slAuto.no=[];S=migrate(S)");
  assert.equal(ev("'no' in S.slAuto"), false, 'an empty list is not saved');
  assert.equal(ev('JSON.stringify(slAutoNew())'), '{"on":false,"min":0,"wk":null,"rep":null}', 'a new game signs every kind');
  assert.deepEqual(errors, []);
});
})();

// ─── sales-renewals ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The sales desk answers renewal haggles (39-sales-renewals.js): the engineer talks technology, the shark gives
// nothing away, the CEO settles it on the golf course. Every answer is a hash of the contract, so the tests make
// many customers and look at what each kind of salesperson does with them, and never depend on luck.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e9;S.lvl=4;S.nextFail=1e9;S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;for(const c of ['ams','lon','par'])ACT.buildPop({city:c});compute()";
// A customer 27 days from the end of its term, asking $700 instead of the $1,000 it pays: the desk answers it today.
const hag = (id, type = 'dia', extra = '') => `{id:'${id}',city:'ams',city2:null,name:'${id}',type:'${type}',bw:5,rate:1000,reqs:[],mood:90,since:S.day-800,te:S.day+27,mk:1,hag:{rate:700,until:S.day+27}${extra}}`;

test('off until you switch it on; the desk answers three days into the haggle, unless you did first', () => {
  const { ev, errors } = load();
  ev(start);
  ev("S.biz.push(" + hag('early') + ");S.biz.find(b=>b.id==='early').hag.until=S.day+29;S.biz.find(b=>b.id==='early').te=S.day+29");
  ev("S.biz.push(" + hag('due') + ")");
  ev('slRenDay(S.day)');
  assert.ok(ev("S.biz.every(b=>!b.id.match(/early|due/)||b.hag)"), 'nobody at the desk: nothing happens');
  ev("ACT.salesHire({id:'eng'})");
  ev('slRenDay(S.day)');
  assert.ok(ev("S.biz.find(b=>b.id==='due').hag"), 'someone at the desk, but the switch is off');
  assert.equal(ev('!!S.slAuto.ren'), false);
  ev('ACT.salesOpen()');
  assert.match(ev("document.getElementById('modal').innerHTML"), /data-act="salesRen"/, 'the switch is in the sales sheet');
  ev('ACT.salesRen()');
  assert.equal(ev('S.slAuto.ren'), true);
  ev("UI.left='deals';renderLeft()");
  assert.match(ev("document.getElementById('left').innerHTML"), /answers this on/, 'the haggle says when the desk answers');
  ev('slRenDay(S.day)');
  assert.equal(ev("!!S.biz.find(b=>b.id==='due').hag"), false, 'three days in: answered');
  assert.equal(ev("!!S.biz.find(b=>b.id==='early').hag"), true, 'one day in: not yet, you can still answer it');
  ev("ACT.renewMatch({id:'early'})");
  assert.equal(ev("S.biz.find(b=>b.id==='early').rate"), 700, 'and your answer is the one that counts');
  assert.deepEqual(errors, []);
});

test('saves remember the switch, and an old save has it off', () => {
  const { ev, errors } = load();
  ev(start);
  ev("ACT.salesHire({id:'shark'});ACT.salesRen()");
  const s = JSON.parse(ev('JSON.stringify(packSave(S))'));
  assert.equal(JSON.parse(ev(`JSON.stringify(sanitize(JSON.parse(${JSON.stringify(JSON.stringify(s))})).slAuto)`)).ren, true);
  s.slAuto.ren = 'yes please'; assert.equal(JSON.parse(ev(`JSON.stringify(sanitize(JSON.parse(${JSON.stringify(JSON.stringify(s))})).slAuto)`)).ren, undefined);
  delete s.slAuto.ren; assert.equal(JSON.parse(ev(`JSON.stringify(sanitize(JSON.parse(${JSON.stringify(JSON.stringify(s))})).slAuto)`)).ren, undefined);
  assert.deepEqual(errors, []);
});
})();

// ─── services ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load, seed } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

function network(ev) {
  ev("ACT.start({});S.cash=1e8;S.lvl=4;for(const g of GOALS)S.done[g.id]=0");
  ev("for(const c of ['ams','par','lon'])ACT.buildPop({city:c});for(const c in S.pops){S.pops[c].rgen=3;S.pops[c].routers=2}");
  ev("ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'lvl',tier:3})");
  ev("const L=(a,b,t,v)=>{UI.via=v||null;openLinkModal(a,b);ACT.buildLink({tier:t});};L('fra','ams',3);L('fra','par',3);L('ams','lon',2,'uly');closeModal()");
}

test('event networks pay in full when the crowd is served, nothing up front', () => {
  const { ev, errors } = load();
  seed(ev, 4);
  network(ev);
  ev("S.offers=[{id:'e1',city:'fra',city2:null,name:'Burning Router Festival in Frankfurt',type:'event',bw:50,rate:0,reqs:[],start:S.day+2,dur:3,fee:50000,exp:S.day+1}];ACT.accept({id:'e1'})");
  assert.equal(ev("S.biz.length"), 1);
  const c0 = ev('S.cash');
  ev("dayTick()");
  assert.equal(ev("R.cityDem.fra>R.cityEye.fra"), false, 'no extra demand before the event');
  for (let i = 0; i < 6; i++) ev('dayTick()');
  assert.equal(ev("S.biz.some(b=>b.id==='e1')"), false, 'event is finished and removed');
  assert.ok(ev("S.log.some(e=>/is over: \\+\\$50/.test(e.t))"), 'paid the full fee');
  assert.deepEqual(errors, []);
});

test('SD-WAN chains need every spoke; one dead spoke hurts the whole contract', () => {
  const { ev, errors } = load();
  network(ev);
  ev("S.offers=[{id:'s1',city:'fra',city2:null,sites:['fra','ams','par','lon'],name:'Kebab Kingdom',type:'sdwan',bw:5,rate:2800,reqs:[],exp:S.day+30}];ACT.accept({id:'s1'});compute()");
  const b = "S.biz.find(x=>x.id==='s1')";
  assert.equal(ev(`bizSf(${b})`), 1, 'all spokes served');
  assert.ok(ev('R.rev.business') >= 5 * 2800 * 0.99);
  ev("S.links.filter(l=>l.a==='ams'&&l.b==='lon').forEach(l=>l.cut=S.day+5);compute()");
  assert.equal(ev(`bizSf(${b})`), 0, 'London spoke is cut off, so the chain is down');
  ev("selectCity('par')");
  assert.match(ev("document.getElementById('panelBody').textContent"), /4 sites/);
  assert.deepEqual(errors, []);
});

test('alien waves use spectrum on your dark fiber and pay monthly while it is up', () => {
  const { ev, errors } = load();
  network(ev);
  ev("UI.pending={a:'fra',b:'ams'};UI.lmode='df';UI.dfSys='lite';ACT.orderDf();UI.lmode='wave';const df=S.links.find(l=>l.kind==='df');df.ready=S.day;for(let i=0;i<14;i++)ACT.addCh({id:df.id,o:'zr4'})");
  ev("spawnSpecial('wwave')");
  assert.equal(ev("S.offers.filter(o=>o.type==='wwave').length"), 1);
  ev("const o=S.offers.find(o=>o.type==='wwave');o.slots=2;ACT.accept({id:o.id});compute()");
  const df = "S.links.find(l=>l.kind==='df')";
  assert.equal(ev(`soldSlots(${df})`), 2);
  assert.match(ev(`chWhy(${df},'zr4')`), /full/, '14 lit + 2 sold fills the 16-channel system');
  assert.ok(ev("R.rev.business") > 0);
  ev(`${df}.cut=S.day+3;compute()`);
  assert.equal(ev("bizSf(S.biz.find(b=>b.type==='wwave'))"), 0);
  assert.deepEqual(errors, []);
});

test('alien waves a carrier keeps renting on one fiber grow one contract, and old saves are folded', () => {
  const { ev, errors } = load();
  network(ev);
  ev("UI.pending={a:'fra',b:'ams'};UI.lmode='df';UI.dfSys='roadm';ACT.orderDf();UI.lmode='wave';const df=S.links.find(l=>l.kind==='df');df.ready=S.day;ACT.addCh({id:df.id,o:'zr4'})");
  const df = "S.links.find(l=>l.kind==='df')";
  const offer = (id, name, slots) => ev(`S.offers.push({...fiberOffer('wwave',${df},()=>'${name}'),id:'${id}',slots:${slots},rate:${slots}*1000});ACT.accept({id:'${id}'})`);
  offer('w1', 'Megapork', 2); offer('w2', 'Megapork', 3); offer('w3', 'Zay-No Fiber', 1);
  assert.equal(ev("S.biz.filter(b=>b.type==='wwave').length"), 2, 'one contract per carrier on the fiber');
  assert.equal(ev("S.biz.find(b=>b.name==='Megapork').slots"), 5);
  assert.equal(ev("S.biz.find(b=>b.name==='Megapork').rate"), 5000);
  assert.match(ev("S.biz.find(b=>b.name==='Megapork').what"), /^5× 400G alien waves/);
  assert.equal(ev(`soldSlots(${df})`), 6, 'the same spectrum is sold as before');
  ev('compute()');
  // a save from before: one contract per sale, folded when it loads
  ev("S.biz.push({id:'o1',type:'wwave',link:S.biz[0].link,name:'Megapork',city:'fra',city2:'ams',bw:1,rate:700,slots:1,mood:80,since:1,reqs:[]});S=migrate(S);compute()");
  assert.equal(ev("S.biz.filter(b=>b.type==='wwave').length"), 2);
  assert.equal(ev("S.biz.find(b=>b.name==='Megapork').slots"), 6);
  assert.equal(ev("S.biz.find(b=>b.name==='Megapork').rate"), 5700);
  assert.equal(ev("S.biz.find(b=>b.name==='Megapork').mood"), 80, 'the unhappier contract sets the mood');
  assert.equal(ev(`soldSlots(${df})`), 7);
  assert.deepEqual(errors, []);
});
})();

// ─── shared-promise-checks ─────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Diverse paths, a land path and a latency budget asked for many pairs on one network: the offers spotted for
// sovereign clouds (spots0()) and the intern's check before taking a wave out (opsDecomSafe()) build one graph per
// network and ask it for every pair (divGraph()/divOn(), promiseCheck()). Same answers as before: the old ways are
// written out here. A latency budget is met as the player reads it, to 0.1 ms (latOk(), #423).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const BIG = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
// Before: each question filtered the links again and built both searches' graphs from lists. It took the shortest
// path and then looked for a second one, so it can miss a pair the flow search finds (#588), never the other way round.
const OLD = `window.oldDiv=(a,b)=>{const rem=remoteCities(),ok=c=>popUp(c)||rem.includes(c),live=S.links.filter(l=>!linkDown(l)&&ok(l.a)&&ok(l.b));
  const srlg=l=>l.kind==='vxc'?'fab:'+l.prov:(l.trench||l.id);
  const bfs=ls=>{const adj={};for(const l of ls){(adj[l.a]=adj[l.a]||[]).push([l.b,l]);(adj[l.b]=adj[l.b]||[]).push([l.a,l]);}
    const prev={[a]:null},q=[a];while(q.length){const u=q.shift();if(u===b)break;for(const [v,l] of adj[u]||[])if(!(v in prev)){prev[v]=l;q.push(v);}}
    if(!(b in prev))return null;const path=[];let v=b;while(v!==a){const l=prev[v];path.push(l);v=l.a===v?l.b:l.a;}return path;};
  const p1=bfs(live);if(!p1)return false;const used=new Set(p1.map(srlg));return !!bfs(live.filter(l=>!used.has(srlg(l))));};
window.oldLand=(a,b)=>{const adj={};for(const l of S.links.filter(l=>!l.sub&&!linkDown(l))){(adj[l.a]=adj[l.a]||[]).push(l.b);(adj[l.b]=adj[l.b]||[]).push(l.a);}
  const seen=new Set([a]),q=[a];while(q.length){const u=q.shift();if(u===b)return true;for(const v of adj[u]||[])if(!seen.has(v)){seen.add(v);q.push(v);}}return false;};
window.oldLat=(a,b)=>{const ls=S.links.filter(l=>!linkDown(l));const dist={[a]:0},done=new Set();for(;;){let u=null,ud=Infinity;for(const k in dist)if(!done.has(k)&&dist[k]<ud){u=k;ud=dist[k];}
  if(u===null)break;if(u===b)return ud;done.add(u);for(const l of ls){if(l.a!==u&&l.b!==u)continue;const v=l.a===u?l.b:l.a,nd=ud+linkLat(l)+0.05;if(nd<(dist[v]??Infinity))dist[v]=nd;}}return Infinity;};
window.oldSafe=l=>{const bz=S.biz.filter(b=>(b.reqs||[]).some(k=>k==='diverse'||k==='sharks'||k==='lat')&&b.city2);if(!bz.length)return true;
  const chk=b=>(b.reqs||[]).every(k=>k==='diverse'?oldDiv(b.city,b.city2):k==='sharks'?oldLand(b.city,b.city2):k==='lat'?latOk(oldLat(b.city,b.city2),b.latMax):true);
  const was=bz.filter(chk),all=S.links;S.links=all.filter(x=>x!==l);try{return was.every(chk);}finally{S.links=all;}};`;
// Seeded trouble: cuts, POPs down, trenches shared by several links, a VXC to a city with no POP.
const MESS = (v) => `(()=>{let x=${v * 7919 + 13};const rnd=()=>{x=(x*1103515245+12345)%2147483648;return x/2147483648;};const D=S.day;
  for(const l of S.links)if(rnd()<.1)l.cut=D+3;for(const c in S.pops)if(rnd()<.06)S.pops[c].down=D+2;
  const ls=S.links.filter(l=>!l.sub);for(let i=${v};i<ls.length;i+=6)ls[i].trench='shared'+(i%3);
  const p=FABS.find(f=>f.cities.some(c=>S.pops[c])&&f.cities.some(c=>!S.pops[c]));if(p&&${v}%2){const a=p.cities.find(c=>S.pops[c]),b=p.cities.find(c=>!S.pops[c]);
    S.links.push({id:'vx'+${v},a,b,kind:'vxc',prov:p.id,vt:'1g',km:kmBetween(a,b),sub:isSub(a,b),mo:1,cut:0,day:0});}})()`;

test('diverse paths: one graph for every pair answers like a search per pair, and spots the same sovereign clouds', () => {
  const { ev, errors } = load({ seed: 3 });
  ev(`S=migrate(JSON.parse(${lit(BIG)}));UI.started=true;closeModal();${OLD}`);
  let yes = 0, no = 0;
  for (let v = 0; v < 6; v++) {
    ev(`S=migrate(JSON.parse(${lit(BIG)}));${v ? MESS(v) : ''}`);
    const r = JSON.parse(ev(`(()=>{const C=Object.keys(S.pops).filter((c,i)=>i%3===0).concat(S.links.filter(l=>l.kind==='vxc').map(l=>l.b),['nowhere']),g=divGraph(),bad=[];let y=0,n=0;
      for(const a of C)for(const b of C){const w=oldDiv(a,b),d=diversePaths(a,b);if(d!==divOn(g,a,b)||(w&&!d))bad.push(a+'-'+b);d?y++:n++;}
      const by={};for(const c of Object.keys(S.pops).filter(bizCity))(by[CITY[c].cc]=by[CITY[c].cc]||[]).push(c);const sov=[];
      for(const cs of Object.values(by))for(let i=0;i<cs.length;i++)for(let j=i+1;j<cs.length;j++)if(diversePaths(cs[i],cs[j]))sov.push(cs[i]+'-'+cs[j]);
      const got=spots0(0).filter(s=>s.t==='sov').map(s=>s.a+'-'+s.b);return JSON.stringify({y,n,bad:bad.slice(0,5),sov,got});})()`));
    assert.deepEqual(r.bad, [], `state ${v}`);
    assert.deepEqual(r.got, r.sov, `sovereign clouds, state ${v}`);
    yes += r.y; no += r.n;
  }
  assert.ok(yes > 300 && no > 1000, `diverse ${yes}, not ${no}`);
  assert.deepEqual(errors, []);
});

test('diverse paths: a shortest path that borrows a hop from each of two routes does not hide them (#588)', () => {
  const { ev, errors } = load();
  // New York to Querétaro, built as in the report: the shortest path runs Dallas – Phoenix, one hop from each of the
  // two independent routes, so no second path avoids it, yet the two routes share nothing.
  const L = (id, a, b, trench) => ({ id, a, b, kind: 'wave', cable: null, trench: trench || 't:' + id });
  const hops = [['nyc', 'ash'], ['ash', 'atn'], ['atn', 'dal'], ['dal', 'phx'], ['phx', 'gdl'], ['gdl', 'qro'],
    ['nyc', 'chi'], ['chi', 'den'], ['den', 'lax'], ['lax', 'phx'], ['dal', 'aus'], ['aus', 'mty'], ['mty', 'qro']];
  const ls = hops.map(([a, b], i) => L('l' + i, a, b));
  const div = (x) => ev(`disjointRoutes('nyc','qro',${JSON.stringify(x)})`);
  assert.equal(div(ls), true, 'two independent routes, whatever order they were built in');
  // The same two routes through one shared trench are one risk again.
  assert.equal(div(ls.map((l) => l.id === 'l9' || l.id === 'l12' ? L(l.id, l.a, l.b, 'shared') : l)), false);
  const links = hops.map(([a, b], i) => ({ id: 'l' + i, a, b, kind: 'df', own: true, sys: 'roadm',
    ch: ['tp16', 'tp16', 'tp16', 'tp16'], km: 100, sub: false, cable: null, mo: 1, trench: 't:l' + i, cut: 0, day: 0, ready: 0 }));
  ev(`(()=>{newGame('Test','nyc');const cs=['nyc','ash','atn','dal','phx','gdl','qro','chi','den','lax','aus','mty'];
    S.pops=Object.fromEntries(cs.map(c=>[c,{day:0,bb:null,boost:0,down:0,routers:2,gen:true,rgen:RG.length-1}]));
    S.links=${JSON.stringify(links)};S.biz=[{id:'dci',type:'hyper',city:'nyc',city2:'qro',bw:6400,reqs:['diverse'],route:'normal',rate:0}];compute();})()`);
  assert.equal(ev('R.div.dci'), true, 'compute finds the pair instead of stopping after the first blocked route');
  assert.equal(ev('reqOk(S.biz[0])'), true, 'the DCI meets its diversity requirement');
  assert.equal(ev('R.l2.dci'), 6400, 'the DCI still gets its full bandwidth');
  assert.deepEqual(errors, []);
});
})();
