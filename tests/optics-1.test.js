// Dark fiber, optics, routers and ports, and the capacity market (Lambda Bazaar). (part 1 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── alien-wave-rent ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #203: renting out alien waves was a money machine. A wave is now priced against what the fiber itself costs, and gets
// cheaper as a route fills; extra crews cut a build to half its planned time at most; a typed order cannot end a link
// in a city the map does not show.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const fiber = (ev, id, a, b, km) => ev(`S.links.push({id:'${id}',a:'${a}',b:'${b}',kind:'df',own:true,sys:'cl',ch:[],km:${km},ready:0,day:0,cut:0,mo:1,trench:'own:${id}',pairs:1})`);
const sell = (ev, id) => ev(`(()=>{const l=S.links.find(x=>x.id==='${id}'),r=wwRate(l,1);S.biz.push({id:uid(),type:'wwave',link:l.id,slots:1,rate:r,city:l.a,city2:l.b,name:'n'+S.biz.length,bw:1,mood:80,since:0,reqs:[]});return r})()`);

test('#203 an alien wave rents for a share of the fiber, and each one sold on a route makes the next cheaper', () => {
  const { ev, errors } = load();
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;S.biz=[];S.offers=[];for(const c of ['lon','nyc'])if(!S.pops[c])ACT.buildPop({city:c})");
  fiber(ev, 'f', 'lon', 'nyc', 5570);
  const F = ev('dfLeaseMo(5570)+ampCount(5570)*AMP_MO'), M = ev("brMarket('lon','nyc')");
  const rates = [];
  for (let i = 0; i < M; i++) rates.push(sell(ev, 'f'));
  assert.ok(rates[0] <= 0.3 * F + 1, `the first wave costs at most 30% of the fiber: ${rates[0]} vs ${F}`);
  for (let i = 1; i < rates.length; i++) assert.ok(rates[i] <= rates[i - 1], 'never dearer than the one before');
  assert.ok(rates.at(-1) < rates[0] * 0.45, 'the last waves of a full route go cheap');
  const full = rates.reduce((a, b) => a + b, 0);
  assert.ok(full / F > 2 && full / F < 8, `a full route earns a few times its lease, not dozens: ${(full / F).toFixed(1)}×`);
  // The old price: one wave cost about as much as the whole fiber, and a full route earned ~29× its lease.
  assert.ok(full < ev(`Math.round(waveMo(5570,false,2)*0.55)*${M}`) / 3);
  // A random offer and a broker sale on the same route follow the same price.
  fiber(ev, 'g', 'lon', 'nyc', 5570);
  ev("S.biz=[]");
  assert.equal(ev("(()=>{let n=0;const o=fiberOffer('wwave',S.links.find(l=>l.id==='g'),()=>'x');return o.rate===wwRate(S.links.find(l=>l.id==='g'),o.slots)})()"), true);
  assert.deepEqual(errors, []);
});
})();

// ─── backbone-core ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const start = "ACT.start({});S.cash=1e9;S.lvl=13;S.nextFail=1e9;S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0";
const g = n => `RG.findIndex(r=>r.n===${lit(n)})`;

test('a new network runs plain IGP: no Auto-TE until the backbone is upgraded, one step at a time', () => {
  const { ev, dom, errors } = load();
  ev(start);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.core)')), { lv: 0, run: 0 });
  ev('ACT.buyTE()');
  assert.equal(ev('!!S.te'), false, 'no Auto-TE on plain IGP');
  // The backbone lives in the NOC's routing window; the refusal is a toast.
  ev('ACT.routingOpen()');
  assert.match(dom.window.document.getElementById('modal').textContent, /Backbone/);
  assert.match(dom.window.document.getElementById('toasts').textContent, /Auto-TE needs an RSVP-TE/);
  const cash = ev('S.cash');
  ev('ACT.coreUp()');
  assert.equal(ev('S.core.lv'), 1);
  assert.equal(cash - ev('S.cash'), ev('CORE_COST[1]'));
  ev('ACT.buyTE()');
  assert.equal(ev('!!S.te'), false, 'LDP has no TE either');
  ev('ACT.coreUp()');
  assert.equal(ev('S.core.run'), 2);
  ev('ACT.buyTE()');
  assert.equal(ev('!!S.te'), true, 'RSVP-TE unlocks Auto-TE');
  // Customer levels gate each step.
  ev('S.lvl=3;ACT.coreUp()');
  assert.equal(ev('S.core.lv'), 2, 'SR-MPLS needs customer level 5');
  assert.deepEqual(errors, []);
});

test('the core costs router CPU, less the higher it goes; POPs whose router cannot run it stay outside', () => {
  const { ev, errors } = load();
  ev(start + `;ACT.buildPop({city:'ams'});S.pops.fra.rgen=${g('Disco 8K')}`);
  const cap = c => ev(`nodeCap('${c}')`);
  const base = cap('fra');
  const at = [];
  for (let L = 1; L <= 4; L++) { ev('ACT.coreUp()'); at.push(cap('fra') / base); }
  assert.deepEqual(at.map(x => +x.toFixed(2)), [0.9, 0.92, 0.95, 0.97], 'LDP costs the most CPU, SRv6 the least');
  assert.equal(ev("inCore('ams')"), false, 'a Rusty Router cannot run SRv6');
  assert.equal(cap('ams'), ev('RG[0].cap'), 'and pays no CPU for it');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(coreOut())')), ['ams']);
  assert.deepEqual(errors, []);
});

test('saves: an old save with Auto-TE keeps it on the old rules, scenarios ignore the core, garbage is repaired', () => {
  const { ev, errors } = load();
  ev(start + ";ACT.coreUp();ACT.coreUp();ACT.buyTE()");
  ev("const s=JSON.parse(JSON.stringify(S));delete s.core;window.__t=migrate(s)");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(__t.core)')), { lv: 2, run: 2, legacy: true }, 'Auto-TE bought before backbones: legacy RSVP-TE');
  ev("S=__t;compute()");
  assert.equal(ev('coreOn()'), false, 'the old rules');
  assert.equal(ev('coreTE()'), true, 'Auto-TE keeps running');
  ev('ACT.coreSet({v:2})');
  assert.equal(ev('coreOn()'), true, 'changing the backbone switches to the new rules');
  ev("const s=JSON.parse(JSON.stringify(S));delete s.core;delete s.te;window.__t=migrate(s)");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(__t.core)')), { lv: 0, run: 0 }, 'no Auto-TE: plain IGP');
  ev("const s=JSON.parse(JSON.stringify(S));s.core={lv:9,run:-3,legacy:'yes'};window.__t=migrate(s)");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(__t.core)')), { lv: 4, run: 0 });
  ev("S.scn={id:'x',rules:{},days:9};S.core={lv:0,run:0}");
  assert.equal(ev('coreOn()'), false, 'scenarios set TE up themselves');
  assert.deepEqual(errors, []);
});

test('fast reroute: from RSVP-TE up, customers lose half as much happiness while a link is cut', () => {
  const hit = run => {
    const { ev, errors } = load();
    ev(start + `;ACT.buildPop({city:'ams'});S.pops.fra.rgen=S.pops.ams.rgen=${g('Disco 8K')};for(let i=0;i<${run};i++)ACT.coreUp();`);
    ev("const L=(a,b,t)=>{openLinkModal(a,b);ACT.buildLink({tier:t});closeModal();};L('fra','ams',1);S.links[0].ready=0");
    ev("S.biz.push({id:'b1',type:'dia',city:'ams',name:'X',bw:1,rate:600,mood:80,since:-99});S.links[0].cut=3;bizSf=()=>0.5;dayTick()");
    assert.deepEqual(errors, []);
    return 80 - ev("S.biz.find(b=>b.id==='b1').mood");
  };
  const plain = hit(0), frr = hit(2);
  assert.ok(plain > 0, 'a cut hurts');
  assert.ok(Math.abs(frr - plain / 2) < 0.01, `half as much with FRR (${plain} vs ${frr})`);
  assert.ok(Math.abs(hit(1) - plain) < 0.01, 'LDP has no fast reroute');
});
})();

// ─── demo-router-ports ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Level 6 with a 1.6T IX port in Amsterdam; the first 3.2T model unlocks at level 7.
const setup = () => {
  const page = load();
  page.ev("ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0;S.lvl=6;ACT.buildPop({city:'ams'});S.pops.ams.rgen=RG.findIndex(r=>r.pn==='1.6T');ACT.buyIx({city:'ams',tier:4})");
  page.ev("var G32=RG.findIndex(r=>r.pn==='3.2T'&&r.lvl===7),T32=PORT.findIndex(p=>p.n==='3.2T')");
  return page;
};
const demoRouter = ev => ev("ACT.demoAsk({k:'rg',id:G32});S.day=S.demo['rg:'+G32];ACT.upRouter({city:'ams',g:G32})");
const offers = (ev, html) => ev(html).includes('&quot;tier&quot;:5');

test('#435 a demo 3.2T router can upgrade an IX port to 3.2T', () => {
  const { ev, errors } = setup();
  demoRouter(ev);
  assert.equal(ev("S.pops.ams.rgen===G32"), true, 'the demo unit is installed');
  assert.equal(ev("S.ixp.ams"), 4);
  assert.equal(offers(ev, "ixBlock('ams',false)"), true, 'IX panel offers 3.2T');
  assert.equal(offers(ev, "connUp({k:'ix',id:'ams'})"), true, 'connections list offers 3.2T');
  ev("ACT.buyIx({city:'ams',tier:T32})");
  assert.equal(ev("S.ixp.ams"), 5);
  assert.deepEqual(errors, []);
});
})();

// ─── fiber-lit-and-latency ─────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A fiber's capacity added up per run of identical optics, "is this fiber lit?" answered without adding it up
// (dfOn(), linkDown()), and latency searches over one list of each city's links (latGraph(), latRun(), latPairs():
// bestLat(), the boutique's routes, latency offers). Same answers as before: the old ways are written out here.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const BIG = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
// The fixture's links as the player's own dark fiber (it has none), lit with 2 to 40 channels of one or two optics.
const GLASS = "S.links.forEach((l,i)=>{l.kind='df';l.own=true;l.sys='roadm';l.ready=0;l.regen=3;const o=['zr4','zr8','tp16','tp32'][i%4];l.ch=Array.from({length:2+i%39},(_,j)=>i%5===0&&j%3===0?'zr4':o);delete l.tier;})";
// Before: every channel's optG() added up, and the search that walked every link for every city it reached.
const OLD = `window.oldCap=l=>{if(l.ready>S.day||l.eqDown>S.day)return 0;const ch=l.ch||[];let g=0;for(const c of ch)g+=optG(c,l);const f=l.chFail&&l.chFail.until>S.day?l.chFail:null;if(f){const fo=f.o&&ch.includes(f.o)?f.o:ch.slice().sort((a,b)=>optG(a,l)-optG(b,l))[0];if(fo)g-=optG(fo,l);}return Math.max(0,Math.max(0,g)-mwG(l));};
window.oldLat=(a,b,f)=>{const ls=S.links.filter(l=>!linkDown(l)&&(!f||f(l)));const dist={[a]:0},done=new Set();for(;;){let u=null,ud=Infinity;for(const k in dist)if(!done.has(k)&&dist[k]<ud){u=k;ud=dist[k];}if(u===null)break;if(u===b)return ud;done.add(u);for(const l of ls){if(l.a!==u&&l.b!==u)continue;const v=l.a===u?l.b:l.a,nd=ud+linkLat(l)+0.05;if(nd<(dist[v]??Infinity))dist[v]=nd;}}return Infinity;};`;
// Seeded trouble on the fibers: cuts, a failed optic (named or not, over or not, maybe the only one), equipment down, still building,
// channels taken out or mixed, a subsea upgrade in service, managed waves sold on it (sometimes more than it carries).
const MESS = (v) => `(()=>{let x=${v * 7919 + 13};const rnd=()=>{x=(x*1103515245+12345)%2147483648;return x/2147483648;};const D=S.day;
  for(const l of S.links){const r=rnd();if(r<.06)l.cut=D+5;else if(r<.14){if(rnd()<.4)l.ch=l.ch.slice(0,1);l.chFail={o:rnd()<.5&&l.ch.length?l.ch[l.ch.length-1]:rnd()<.5?'tp32':null,until:rnd()<.8?D+3:D-1};}
    else if(r<.18)l.eqDown=D+2;else if(r<.22)l.ready=D+4;else if(r<.28)l.ch=l.ch.slice(0,Math.floor(rnd()*3));else if(r<.32)l.ch=l.ch.map((c,i)=>i%2?c:'zr8');
    else if(r<.36){l.sub=true;l.km=2000+Math.floor(rnd()*9000);if(rnd()<.5)l.subterminal=D-1;if(rnd()<.5)l.subengineering=D-1;}
    if(rnd()<.15)S.biz.push({type:'mwave',link:l.id,slots:1+Math.floor(rnd()*30),g:rnd()<.5?100:400});}})()`;

test('latency searches give what walking every link gave: bestLat, every pair at once, the boutique\'s routes', () => {
  const { ev, errors } = load({ seed: 3 });
  ev(`S=migrate(JSON.parse(${lit(BIG)}));UI.started=true;closeModal();${OLD}`);
  const P = "Object.keys(S.pops).slice(0,25).concat(FIN.filter(c=>S.pops[c]))";
  const check = (f) => JSON.parse(ev(`(()=>{const P=${P},f=${f},bad=[];let n=0;
      for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){const w=oldLat(P[i],P[j],f);if(bestLat(P[i],P[j],f)!==w)bad.push(P[i]+'-'+P[j]);if(isFinite(w))n++;}
      for(const [a,b,ms] of latPairs(P,f))if(ms!==oldLat(a,b,f))bad.push('pairs '+a+'-'+b);return JSON.stringify({n,bad:bad.slice(0,5)});})()`));
  // Leased waves, then some cut, then the player's own glass in trouble.
  let r = check('null');
  assert.deepEqual(r.bad, []);
  assert.ok(r.n > 150, `pairs with a path: ${r.n}`);
  ev("S.links.forEach((l,i)=>{if(i%4===0)l.cut=S.day+3;})");
  r = check("l=>l.kind!=='vxc'");
  assert.deepEqual(r.bad, []);
  ev(`S=migrate(JSON.parse(${lit(BIG)}));${GLASS};${MESS(2)};S.mode='normal';delete S.scn;S.charter='boutique'`);
  r = check('ownGlass');
  assert.deepEqual(r.bad, []);
  assert.ok(r.n > 50, `pairs over own glass: ${r.n}`);
  // The boutique's routes: each financial pair, its own glass against the best leased latency. In trouble, then not.
  const SOL = `(()=>{const f=FIN.filter(c=>S.pops[c]),v=[];for(let i=0;i<f.length;i++)for(let j=i+1;j<f.length;j++){const a=f[i],b=f[j],o=oldLat(a,b,ownGlass),l=leasedLat(a,b);if(isFinite(o)&&isFinite(l)&&o<l)v.push({a,b,o,l});}return JSON.stringify(v);})()`;
  assert.equal(ev('SOLC=null;JSON.stringify(solRoutes())'), ev(SOL));
  ev(`S=migrate(JSON.parse(${lit(BIG)}));${GLASS};S.mode='normal';delete S.scn;S.charter='boutique'`);
  const want = ev(SOL);
  assert.equal(ev('SOLC=null;JSON.stringify(solRoutes())'), want);
  assert.ok(JSON.parse(want).length >= 1, `routes that beat leased: ${want}`);
  assert.deepEqual(errors, []);
});
})();

// ─── lag-split ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Split every LAG across a POP's two buildings from Utilities: free for bundles, a second member first for single ports.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function setup(t, extra = '') {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});S.cash=1e8;S.lvl=2;for(const g of GOALS)S.done[g.id]=0;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules.pnis='instant';compute();" + extra);
  return h;
}
const modal = ev => ev("document.getElementById('modalCard').textContent");
const reload = ev => ev("save();S=migrate(JSON.parse(slotRaw(UI.slot)));compute()");
// Frankfurt with two buildings: a bundle and a single port of each kind (transit, PNI, IX). Amsterdam has one building.
const PORTS = "ACT.addSite({city:'fra'});S.pops.fra.routers=2;S.pops.fra.rgen=3;ACT.buildPop({city:'ams'});S.pops.ams.rgen=3;" +
  "S.transit.push({id:'t2',city:'fra',net:'cog',tier:1,n:2,site:'a'},{id:'t1',city:'fra',net:'drz',tier:1,n:1,site:'a'});" +
  "S.pni.push({id:'p2',city:'fra',net:'ggl',tier:1,n:2,ready:0,site:'b'},{id:'p1',city:'fra',net:'nfx',tier:1,n:1,ready:0,site:'a'},{id:'pa',city:'ams',net:'ggl',tier:1,n:2,ready:0});" +
  "ACT.buyIx({city:'fra',tier:1,signed:true});S.ixn={fra:2};ACT.buyIx({city:'fra~2',tier:1});compute();";

test('splitting the bundles is free, touches nothing else and survives a reload', t => {
  const { ev, errors } = setup(t, PORTS);
  const cash = ev('S.cash');
  ev("ACT.utilityLagSplit({})");
  assert.equal(ev('S.cash'), cash, 'moving members costs nothing');
  assert.deepEqual(JSON.parse(ev("JSON.stringify([S.transit.find(x=>x.id==='t2').site,S.pni.find(x=>x.id==='p2').site,S.ixSite.fra])")), ['ab', 'ab', 'ab']);
  assert.deepEqual(JSON.parse(ev("JSON.stringify([S.transit.find(x=>x.id==='t1').n,S.pni.find(x=>x.id==='p1').n,S.ixn['fra~2']||1])")), [1, 1, 1], 'no port bought');
  assert.equal(ev("S.pni.find(x=>x.id==='pa').site||'a'"), 'a');
  assert.match(modal(ev), /Split 3 LAGs across both buildings/);
  reload(ev);
  assert.equal(ev('lagSplitAll().free.length'), 0);
  assert.equal(ev('lagSplitAll().add.length'), 3);
  assert.deepEqual(errors, []);
});

test('adding members buys a second port for each single one at the quoted price, and splits everything', t => {
  const { ev, errors } = setup(t, PORTS);
  const q = JSON.parse(ev('JSON.stringify(lagSplitAll())'));
  const cash = ev('S.cash');
  ev(`ACT.utilityLagSplit({add:true,cost:${q.cost + 1}})`);
  assert.equal(ev('S.cash'), cash, 'a stale quote buys nothing');
  assert.match(modal(ev), /quote changed/);
  ev(`ACT.utilityLagSplit({add:true,cost:${q.cost}})`);
  assert.equal(ev('S.cash'), cash - q.cost);
  assert.deepEqual(JSON.parse(ev("JSON.stringify([S.transit.find(x=>x.id==='t1'),S.pni.find(x=>x.id==='p1')].map(x=>[x.n,x.site]))")), [[2, 'ab'], [2, 'ab']]);
  assert.deepEqual(JSON.parse(ev("JSON.stringify([S.ixn['fra~2'],S.ixSite['fra~2']])")), [2, 'ab']);
  assert.equal(ev('lagSplitAll().free.length+lagSplitAll().add.length'), 0);
  ev("ACT.utilities({})");
  assert.match(modal(ev), /Every LAG at a POP with two buildings is split/);
  assert.deepEqual(errors, []);
});
})();

// ─── link-preconditions ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Typed orders (the MCP act tool) name both ends of a link and any city for a POP or an exchange, where the map only
// offers what a player can reach: a link dragged from one of your POPs, a POP in a city that is on the map, Found your
// own IX where the panel shows it. These hold the same lines: what the game refuses, it refuses with a toast that says
// why and a dry run that reports it as blocked.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSession, TOOLS } = require('../scripts/lib/mcp-game');
const { lit } = require('../scripts/lib/js-literal');

function sandbox() {
  const s = createSession(), T = (name, args = {}) => TOOLS.find((t) => t.name === name).run(s, args), ev = (x) => s.game.ev(x);
  T('new_game', { city: 'sao', preset: 'sandbox', seed: 7, name: 'Probe' });
  const act = (action, args, dryRun) => T('act', { action, args, dryRun });
  return { s, ev, act, pops: () => JSON.parse(ev('JSON.stringify(Object.keys(S.pops).sort())')), links: () => ev('S.links.length') };
}

test('a dark fiber IRU, a wave or a cable from a city with no POP is refused, and its dry run says why', () => {
  const { s, act, pops, links } = sandbox();
  for (const [action, args, city] of [
    ['orderDf', { a: 'aju', b: 'rec', source: 'lease', system: 'roadm' }, 'Aracaju'],
    ['orderDf', { a: 'rio', b: 'sao', source: 'build', system: 'lite' }, 'Rio de Janeiro'],
    ['buildLink', { a: 'bsb', b: 'for', tier: 1 }, 'Brasília'],
    ['orderCable', { a: 'for', b: 'lis' }, 'Fortaleza'],
  ]) {
    const why = new RegExp(`You have no POP in ${city}`);
    const q = act(action, args, true);
    assert.equal(q.outcome, 'quote', action);
    assert.ok(q.quote.blocked.some((b) => why.test(b)), `${action} ${args.a}→${args.b}: ${lit(q.quote.blocked)}`);
    const r = act(action, args);
    assert.equal(r.outcome, 'rejected', `${action} ${args.a}→${args.b}`);
    assert.ok(r.toasts.some((t) => why.test(t)), JSON.stringify(r.toasts));
    assert.equal(r.charged, 0);
    assert.equal(r.cashChange, 0);
  }
  // nothing was built, and no POP opened at either end
  assert.deepEqual(pops(), ['sao']);
  assert.equal(links(), 0);
  assert.deepEqual(s.errors(), []);
});

test('an old save that kept a POP in a retired city keeps it, and buildPop there stays quiet', () => {
  const { s, ev, act } = sandbox();
  ev("S.pops.aju={day:0,bb:null,boost:0,down:0,routers:1,gen:false};S=migrate(JSON.parse(JSON.stringify(S)));compute()");
  assert.ok(ev("!!S.pops.aju&&cityOn('aju')"));
  const r = act('buildPop', { city: 'aju' });
  assert.equal(r.outcome, 'no_effect');
  assert.deepEqual(r.toasts, []);
  // and a link may start there, since it is one of your POPs
  assert.equal(act('orderDf', { a: 'aju', b: 'rec', source: 'lease', system: 'roadm' }).outcome, 'applied');
  assert.deepEqual(s.errors(), []);
});
})();

// ─── link-trial ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #62 on a big network: a redundancy check routes once (the failed link), and uses the live routing as "before".
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('#62 a redundancy check computes only the trial, and matches comparing two fresh routings', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e8;ACT.buildPop({city:'bde'});ACT.buildPop({city:'ams'});S.biz=[{id:'circuit',name:'Test Circuit',type:'l2vpn',city:'fra',city2:'bde',bw:80,rate:1,reqs:[]}]");
  ev("S.links=[{id:'main',a:'fra',b:'bde',kind:'wave',tier:1,km:100,mo:100,cut:0},{id:'a',a:'fra',b:'ams',kind:'wave',tier:0,km:100,mo:100,cut:0},{id:'b',a:'ams',b:'bde',kind:'wave',tier:0,km:100,mo:100,cut:0}];compute()");
  ev("window.__n=0;window.__c=compute;compute=function(){window.__n++;return window.__c.apply(this,arguments);}");
  const t = JSON.parse(ev("JSON.stringify(linkTrial('main'))"));
  assert.equal(ev('window.__n'), 1, 'one routing pass per check');
  assert.equal(t.split, false);
  assert.equal(t.loss, 70);
  assert.equal(ev("linkTrial('nope')"), null);
  assert.equal(ev('window.__n'), 1, 'an unknown link costs nothing');
  ev('compute=window.__c');
  // the old way: route the copy twice, before and after the cut
  const old = ev(`(()=>{const save=S,live=R;try{S=JSON.parse(JSON.stringify(save));compute();const b=R;S.links[0].cut=S.day+1;compute();
    const g=c=>Math.max(0,(b.citySrv[c]||0)-(R.citySrv[c]||0)),l2=Math.max(0,(b.l2.circuit||0)-(R.l2.circuit||0));
    return Object.keys(S.pops).reduce((a,c)=>a+(g(c)>.01?g(c):0),0)+(l2>.01?l2:0);}finally{S=save;R=live;}})()`);
  assert.equal(t.loss, old);
  assert.deepEqual(errors, []);
});
})();

// ─── managed-wave-ports ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Managed waves sold through the Lambda Bazaar hand off to the buyer at the transponder, not to your routers (#519):
// a channel whose whole capacity is sold frees its router ports at both ends; a channel only partly sold keeps them.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const setup = (ev, ch = 'tp16', n = 8) => {
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e9;S.lvl=6;S.offers=[];S.biz=[];S.inc=[]");
  ev(`for(const c of ['fra','ams'])if(!S.pops[c])ACT.buildPop({city:c});closeModal();
    S.links.push({id:'f',a:'fra',b:'ams',kind:'df',own:true,sys:'cl',ch:Array(${n}).fill('${ch}'),km:Math.round(kmBetween('fra','ams')*1.05),ready:0,day:0,cut:0,mo:100,trench:'own:f',pairs:1});compute();`);
};
const ports = (ev) => [ev("portsUsed('fra')"), ev("portsUsed('ams')")];

test('#519 a fully sold 1.6T channel takes no router ports; a partly sold one still does', () => {
  const { ev, errors } = load();
  setup(ev);
  const [fa, am] = ports(ev);
  const per = ev("chPorts('tp16','fra')");
  assert.ok(per >= 1);
  ev("cmSell(S.links.find(l=>l.id==='f'),'w1600',3,1000,0);compute()");
  assert.deepEqual(ports(ev), [fa - 3 * per, am - 3 * ev("chPorts('tp16','ams')")], 'three channels sold, their ports freed at both ends');
  assert.equal(ev("dfCap(S.links.find(l=>l.id==='f'))"), 5 * 1600, 'the capacity is still carved out');
  // Two 400G waves fill half a channel: it still hands the rest to your router.
  ev("cmSell(S.links.find(l=>l.id==='f'),'w400',2,1000,0);compute()");
  assert.deepEqual(ports(ev), [fa - 3 * per, am - 3 * ev("chPorts('tp16','ams')")]);
  // Two more fill it: now four channels are the buyers'.
  ev("cmSell(S.links.find(l=>l.id==='f'),'w400',2,1000,0);compute()");
  assert.deepEqual(ports(ev), [fa - 4 * per, am - 4 * ev("chPorts('tp16','ams')")]);
  // The contracts end: the ports come back.
  ev("S.biz=S.biz.filter(b=>b.type!=='mwave');CM_V++;compute()");
  assert.deepEqual(ports(ev), [fa, am]);
  assert.deepEqual(errors, []);
});

test('#519 mixed optics: sold waves free the channels they fill, largest first', () => {
  const { ev, errors } = load();
  setup(ev, 'zr4', 4);
  ev("S.links.find(l=>l.id==='f').ch.push('zr8','zr8');compute()");
  const [fa] = ports(ev);
  ev("cmSell(S.links.find(l=>l.id==='f'),'w800',1,1000,0);cmSell(S.links.find(l=>l.id==='f'),'w400',1,1000,0);compute()");
  // 1.2T sold: one 800G channel and one 400G channel are the buyers'.
  assert.equal(ports(ev)[0], fa - ev("chPorts('zr8','fra')") - ev("chPorts('zr4','fra')"));
  assert.deepEqual(errors, []);
});
})();

// ─── real-optics-ports ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Real optics (optical rework, Proposal 3): a channel takes router ports for what it hands your router. A transponder
// hands over its running rate less what is sold on it as managed waves; a ZR+ pluggable is the port. Off: as before.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const setup = (ev, mods) => {
  ev(`beginGame('Optics','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();
    S.cash=1e9;S.lvl=8;S.offers=[];S.biz=[];S.inc=[];for(const c of ['fra','ams'])if(!S.pops[c])ACT.buildPop({city:c});closeModal();`);
  // The router ports one fiber Frankfurt-Amsterdam takes in Frankfurt, with routers of model rg and waves sold on it.
  ev(`window.__pp=(ch,km,sold,rg)=>{S.pops.fra.rgen=S.pops.ams.rgen=rg;const u0=portsUsed('fra');
    const l={id:'t'+uid(),a:'fra',b:'ams',kind:'df',own:true,sys:'cl',ch,km,ready:0,day:0,cut:0,mo:100,trench:'own:t',pairs:1};S.links.push(l);
    for(const [p,n] of sold)cmSell(l,p,n,1000,0);const r=portsUsed('fra')-u0;S.links.pop();S.biz=S.biz.filter(b=>b.link!==l.id);CM_V++;return r;}`);
};
const pp = (ev, ch, km, sold = [], rg = 2) => ev(`__pp(${JSON.stringify(ch)},${km},${JSON.stringify(sold)},${rg})`);

test('Real optics: router ports follow what a channel hands over', () => {
  const { ev, errors } = load();
  setup(ev, ['optics']);
  assert.equal(ev('optRw()'), true);
  assert.equal(pp(ev, ['tp16'], 600), 2, '1.6T at full rate, 800G router');
  assert.equal(pp(ev, ['tp16'], 6000), 1, '1.6T running at 800G on a long span');
  assert.equal(pp(ev, ['tp16'], 600, [['w800', 1]]), 1, '800G of a 1.6T channel sold as a managed wave');
  assert.equal(pp(ev, ['tp16'], 600, [['w1600', 1]]), 0, '1.6T channel sold whole');
  assert.equal(pp(ev, ['tp16', 'tp16'], 600, [['w800', 3]]), 1, 'one channel sold whole, half of the other');
  assert.equal(pp(ev, ['zr4'], 600), 1, '400ZR+ on an 800G router');
  assert.equal(pp(ev, ['zr8'], 600, [], 1), 1, '800ZR+ on a 400G router: the optic is the port');
  // A wave sold on pluggables in an old save keeps running and keeps its port; no new one sells there.
  assert.equal(pp(ev, ['zr8', 'zr8'], 600, [['w800', 1]]), 2, 'a managed wave on a ZR+ channel frees no port');
  ev(`S.links.push({id:'z',a:'fra',b:'ams',kind:'df',own:true,sys:'cl',ch:['zr8','zr8'],km:600,ready:0,day:0,cut:0,mo:100,trench:'own:z',pairs:1});compute()`);
  assert.equal(ev("cmSpare(S.links.find(l=>l.id==='z'),'w400',0)"), 0, 'managed waves sell on transponders only');
  assert.deepEqual(errors, []);
});

test('without Real optics, ports are counted by the optic as before', () => {
  const { ev, errors } = load();
  setup(ev, []);
  assert.equal(ev('optRw()'), false);
  assert.equal(pp(ev, ['tp16'], 600), 2);
  assert.equal(pp(ev, ['tp16'], 6000), 2);
  assert.equal(pp(ev, ['tp16'], 600, [['w800', 1]]), 2);
  assert.equal(pp(ev, ['tp16'], 600, [['w1600', 1]]), 0);
  assert.equal(pp(ev, ['zr8'], 600, [], 1), 2);
  assert.equal(pp(ev, ['zr8', 'zr8'], 600, [['w800', 1]]), 1);
  assert.deepEqual(errors, []);
});
})();

// ─── real-optics-reach ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Real optics (optical rework, Proposal 5): reach closer to what ships, so long routes need regens again and the Atlantic
// runs 800G per carrier. Fibers of a save from before keep the old reach for 90 days. Off: as before.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const setup = (ev, mods) => ev(`beginGame('Reach','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();
  S.cash=1e9;S.lvl=8;S.offers=[];S.biz=[];S.inc=[];for(const c of ['fra','ams','nyc'])if(!S.pops[c])ACT.buildPop({city:c});closeModal();`);
const fiber = (ev, id, b, km, more = '') => ev(`S.links.push({id:'${id}',a:'fra',b:'${b}',kind:'df',own:true,sys:'cl',ch:Array(8).fill('tp16'),km:${km},ready:0,day:S.day,cut:0,mo:100,trench:'own:${id}',pairs:1${more}});compute()`);
const lit = (ev, id) => ev(`dfLit(S.links.find(l=>l.id==='${id}'))`);
// The game saved and loaded again (sanitize() and the migrations), with S.reachGrace dropped as a save from before has it.
const reload = (ev, drop) => ev(`S=migrate((s=>{${drop ? 'delete s.reachGrace;' : ''}return s;})(JSON.parse(JSON.stringify(S))));compute()`);

test('Real optics: a 2,000 km land route needs a regen for full 1.6T, and the Atlantic runs 800G per carrier', () => {
  const { ev, errors } = load();
  setup(ev, ['optics']);
  assert.equal(ev('S.reachGrace'), 0, 'a new game starts on the new reach');
  fiber(ev, 'land', 'ams', 2000);
  assert.equal(lit(ev, 'land'), 8 * 1200);
  assert.equal(ev("regenNeed('tp16',S.links.find(l=>l.id==='land'))"), 1);
  ev("S.links.find(l=>l.id==='land').regen=1");
  assert.equal(lit(ev, 'land'), 8 * 1600);
  // An own transatlantic cable: 800G per carrier, 1.2T with Premium submarine terminals.
  fiber(ev, 'sea', 'nyc', 6000, ',sub:true');
  assert.equal(lit(ev, 'sea'), 8 * 800);
  ev("S.links.find(l=>l.id==='sea').subterminal=0");
  assert.equal(lit(ev, 'sea'), 8 * 1200);
  // A leased wave rides the carriers that make it across: 6.4T over 7,000 km of sea is 800G carriers, not refused.
  assert.equal(ev("subCarrier(7000)"), 800);
  assert.equal(ev("waveCar(5,7000)"), 800);
  assert.equal(ev("subWaveWhy(5,7000,true)"), '');
  assert.notEqual(ev("subWaveWhy(0,20000,true)"), '', 'nothing gets across 20,000 km');
  assert.deepEqual(errors, []);
});

test('Real optics: a save from before keeps its reach for 90 days, then drops', () => {
  const { ev, errors } = load();
  setup(ev, ['optics']);
  fiber(ev, 'old', 'ams', 2000);
  ev('S.day++');
  reload(ev, true);
  const d0 = ev('S.day');
  assert.equal(ev('S.reachGrace'), d0 + 90);
  assert.equal(lit(ev, 'old'), 8 * 1600, 'the old table for now');
  fiber(ev, 'today', 'ams', 2000);
  assert.equal(lit(ev, 'today'), 8 * 1200, 'one bought on the day of the load is on the new table');
  // the panel says so
  ev("UI.sel={type:'link',id:'old'};renderPanel()");
  assert.ok(ev("$('panel').innerHTML").includes(ev('dateStr(S.reachGrace)')));
  // one notice, the day after the load
  const notes = () => ev("S.log.filter(e=>e.o&&e.o.a==='link'&&e.o.v==='old').length");
  ev('dayTick()');
  assert.equal(notes(), 1);
  ev('dayTick()');
  assert.equal(notes(), 1);
  // a fiber bought after the load is on the new table at once; loading again changes nothing
  fiber(ev, 'new', 'ams', 2000);
  assert.equal(lit(ev, 'new'), 8 * 1200);
  reload(ev, false);
  assert.equal(ev('S.reachGrace'), d0 + 90);
  assert.equal(lit(ev, 'old'), 8 * 1600);
  ev(`S.day=${d0 + 89};compute()`);
  assert.equal(lit(ev, 'old'), 8 * 1600, 'the last day of grace');
  ev(`S.day=${d0 + 90};compute()`);
  assert.equal(lit(ev, 'old'), 8 * 1200, 'grace over');
  assert.equal(ev("(l=>l.ch.length+':'+(l.regen|0))(S.links.find(l=>l.id==='old'))"), '8:0', 'nothing goes dark');
  ev("renderPanel()");
  assert.ok(!ev("$('panel').innerHTML").includes(ev('dateStr(S.reachGrace)')));
  // A broken value is repaired: never more than 90 days from the load.
  ev('S.reachGrace=1e9');reload(ev, false);
  assert.equal(ev('S.reachGrace'), ev('S.day') + 90);
  assert.deepEqual(errors, []);
});

test('without Real optics reach and saves are as before', () => {
  const { ev, errors } = load();
  setup(ev, []);
  fiber(ev, 'land', 'ams', 2000);
  fiber(ev, 'sea', 'nyc', 6000, ',sub:true');
  assert.equal(lit(ev, 'land'), 8 * 1600);
  assert.equal(lit(ev, 'sea'), 8 * 1600);
  assert.equal(ev("regenNeed('tp16',S.links.find(l=>l.id==='land'))"), 0);
  assert.notEqual(ev("subWaveWhy(5,7000,true)"), '', '6.4T needs 1.6T carriers');
  reload(ev, true);
  assert.equal(ev("'reachGrace' in S"), false);
  ev('dayTick()');
  assert.equal(lit(ev, 'land'), 8 * 1600);
  assert.deepEqual(errors, []);
});
})();

// ─── manual-listing ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #340: alien waves you list by hand stay listed, whatever the capacity market's thresholds say. The broker's daily pass
// used to overwrite the listing with what the thresholds allowed, so 128 listed waves came back as 96, or as nothing.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const setup = () => {
  const r = load();
  r.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;S.biz=[];S.offers=[];for(const c of ['lon','nyc'])if(!S.pops[c])ACT.buildPop({city:c})");
  r.ev("S.links.push({id:'f',a:'lon',b:'nyc',kind:'df',own:true,sys:'cl',ch:[],km:5570,ready:0,day:0,cut:0,mo:1,trench:'own:f',pairs:1});after()");
  return r;
};
// Objects from the page come from another realm: compare them as JSON.
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
const L = ev => J(ev, "S.links.find(l=>l.id==='f').list||null");
// A day of the market with no buyer (so nothing sells and only the listing logic runs).
const quietDay = ev => ev("(()=>{const r=Math.random;Math.random=()=>0.99;try{cmDay(S.day)}finally{Math.random=r}})()");

test('#340 a hand-made listing survives the broker when demand is below your minimum or the price below your floor', () => {
  const { ev, errors } = setup();
  ev("S.cm.p.spec.on=true;S.cm.p.spec.min=8;S.cm.p.spec.floor=120");
  ev("ACT.listFiber({id:'f',w:128})");
  assert.equal(L(ev).w, 128);
  quietDay(ev);
  assert.equal(L(ev).w, 128, 'still listed the next day');
  // Changing a setting relists right away; it must not take the hand-made listing away either.
  ev("ACT.mktCfg({p:'spec',k:'floor',v:100})");
  assert.equal(L(ev).w, 128);
  ev("ACT.mktCfg({p:'spec',k:'on',v:0})");
  assert.equal(L(ev).w, 128, 'switching the product off keeps what you listed by hand');
  ev("ACT.mktCfg({p:'spec',k:'on',v:1});ACT.mktRoute({k:'lon|nyc'})");
  assert.equal(L(ev).w, 128, 'leaving the route alone keeps it too');
  ev("ACT.unlistFiber({id:'f'})");
  assert.equal(L(ev), null, 'unlisting still clears it');
  assert.deepEqual(errors, []);
});

test('#340 the hand-made part of a listing round-trips through a save, and old saves load as before', () => {
  const { ev, errors } = setup();
  ev("ACT.listFiber({id:'f',w:12})");
  const back = J(ev, "((()=>{const s=parseSave(JSON.stringify(S)).s;migrate(s);return s.links.find(l=>l.id==='f').list})())");
  assert.deepEqual(back, { w: 12, p: 0, hw: 12 });
  assert.deepEqual(J(ev, "(cmClean({w:5,p:0,hw:40}))"), { w: 5, p: 0, hw: 5 }, 'never more by hand than listed');
  assert.deepEqual(J(ev, "(cmClean({w:5,p:0}))"), { w: 5, p: 0 }, 'an old listing has nothing by hand');
  assert.equal(ev("cmClean({w:0,p:0,hw:3})"), null);
  assert.deepEqual(errors, []);
});
})();

// ─── optic-counts ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test=require('node:test');
const assert=require('node:assert/strict');
const {load}=require('./harness');
function setup(ev,sub=false){ev(`ACT.start({});S.cash=1e9;S.lvl=13;S.day=100;for(const g of GOALS)S.done[g.id]=0;
 S.pops.fra.rgen=mainRG(4);S.pops.fra.routers=16;S.pops.ams={...S.pops.fra};
 S.links=[{id:'fiber',a:'fra',b:'ams',kind:'df',own:true,sub:${sub},sys:'roadm',km:400,ch:[],ready:0,day:0,cut:0,mo:1}];
 UI.sel={type:'link',id:'fiber'};renderPanel();`);}
const count=ev=>ev('S.links[0].ch.length');
for(const sub of [false,true])test(`typed counts buy and remove optics on ${sub?'subsea':'land'} fiber`,()=>{
 const {ev,dom,errors}=load();try{
 setup(ev,sub);const doc=dom.window.document;
 const f=doc.querySelector('form.optic-count[data-optic="zr4"]'),input=f.elements.count;
 input.focus();input.value='5';input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
 const cost=ev("5*chCost(S.links[0],'zr4')"),cash=ev('S.cash');
 assert.ok(f.querySelector('button').textContent.includes(ev(`fmt$(${cost})`)));
 ev('S.day++;renderPanel()');
 assert.equal(doc.activeElement,input,'tick preserves the focused field');assert.equal(input.value,'5');
 assert.ok(f.querySelector('button').textContent.includes(ev(`fmt$(${cost})`)));
 f.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));
 assert.equal(count(ev),5);assert.equal(cash-ev('S.cash'),cost);
 ev("ACT.setChCount({id:'fiber',o:'zr4',n:2})");assert.equal(count(ev),2);assert.equal(ev('S.spares.zr4'),3);
 const before=ev('S.cash');ev("ACT.setChCount({id:'fiber',o:'zr4',n:5})");assert.equal(count(ev),5);assert.equal(ev('S.cash'),before);assert.equal(ev('S.spares.zr4'),0);
 ev("ACT.setChCount({id:'fiber',o:'zr4',n:0})");assert.equal(count(ev),0);assert.equal(ev('S.spares.zr4'),5);
 assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});
test('batch price matches individual channel purchases with spares, regen cards and tariffs',()=>{
 const {ev,dom}=load();try{setup(ev);ev("S.links[0].regen=2;S.spares={zr4:2};S.ev.tariff=S.day+20");
 const expected=ev("2*Math.round(optCost('zr4')*REGEN_CH*2)+3*Math.round(optCost('zr4')*(1+REGEN_CH*2))");
 assert.equal(ev("opticCountCost(S.links[0],'zr4',5)"),expected);
 const cash=ev('S.cash');ev("ACT.setChCount({id:'fiber',o:'zr4',n:5})");assert.equal(cash-ev('S.cash'),expected);
 setup(ev);ev("S.links[0].regen=2;S.spares={zr4:2};S.ev.tariff=S.day+20");const cash2=ev('S.cash');
 ev("for(let i=0;i<5;i++)ACT.addCh({id:'fiber',o:'zr4'})");assert.equal(cash2-ev('S.cash'),expected);
 }finally{dom.window.close();}
});
test('unaffordable batches, port limits and invalid input never partially change state',()=>{
 const {ev,dom}=load();try{setup(ev);ev('S.cash=1');
 ev("ACT.setChCount({id:'fiber',o:'zr4',n:5})");assert.equal(count(ev),0);assert.equal(ev('S.cash'),1);
 ev('S.cash=1e9;S.pops.ams.routers=1');const max=ev("Math.floor(portsMax('ams')-portsUsed('ams'))");
 ev(`ACT.setChCount({id:'fiber',o:'zr4',n:${max+1}})`);assert.equal(count(ev),0);assert.equal(ev('S.cash'),1e9);
 ev('S.pops.ams.routers=16');
 for(const n of ['NaN','Infinity','-1','1.5','65',"'3'"]){ev(`ACT.setChCount({id:'fiber',o:'zr4',n:${n}})`);assert.equal(count(ev),0);}
 ev("ACT.setChCount({id:'missing',o:'zr4',n:2});ACT.setChCount({id:'fiber',o:'missing',n:2})");assert.equal(ev('S.cash'),1e9);
 }finally{dom.window.close();}
});

test('#229 giving up a fiber puts its optics on the spares shelf, and so does decommissioning its POP',()=>{
 const {ev,dom,errors}=load();try{
 setup(ev);
 // a leased IRU (not your own build) with mixed optics
 ev("Object.assign(S.links[0],{own:false,ch:['zr4','zr4','tp16']});S.spares={zr4:1};compute()");
 ev("ACT.rmLink({id:'fiber'})");assert.equal(ev('S.links.length'),1,'the first click only asks');
 ev("ACT.rmLink({id:'fiber'})");assert.equal(ev('S.links.length'),0,'cancelled');
 assert.equal(ev('S.spares.zr4'),3);assert.equal(ev('S.spares.tp16'),1);
 assert.match(ev("S.log.map(e=>e.t).join(' | ')"),/3 optics went back on the spares shelf/);
 // the next channel of that type uses a spare for free
 ev("S.links.push({id:'f2',a:'fra',b:'ams',kind:'df',own:true,sys:'roadm',km:400,ch:[],ready:0,day:0,cut:0,mo:1});compute()");
 const cash=ev('S.cash');ev("ACT.setChCount({id:'f2',o:'zr4',n:3})");assert.equal(ev('S.cash'),cash,'spares are used first');assert.equal(ev('S.spares.zr4'),0);
 // decommissioning a POP returns the optics of every link it takes with it
 ev("S.pops.lon={...S.pops.fra};S.links.push({id:'f3',a:'lon',b:'ams',kind:'df',own:true,sys:'roadm',km:400,ch:['tp16','tp16'],ready:0,day:0,cut:0,mo:1});compute()");
 ev("decommission(['lon'])");
 assert.equal(ev("S.links.some(l=>l.id==='f3')"),false);assert.equal(ev('S.spares.tp16'),3);
 // a link without optics says nothing about spares
 ev("S.log=[];S.links.push({id:'f4',a:'fra',b:'ams',kind:'df',own:true,sys:'roadm',km:400,ch:[],ready:0,day:0,cut:0,mo:1});compute();ACT.rmLink({id:'f4'});ACT.rmLink({id:'f4'})");
 assert.doesNotMatch(ev("S.log.map(e=>e.t).join(' | ')"),/spares shelf/);
 assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});
})();

// ─── routers-per-pop ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})";

test('#157 a POP can grow past six routers, with a cage extension', () => {
  const { ev, dom, errors } = load();
  ev(start);
  for (let i = 0; i < 5; i++) ev("ACT.addRouter({city:'fra'})");
  assert.equal(ev('S.pops.fra.routers'), 6);
  const inCage = ev('routerCost(S.pops.fra.rgen||0,5)'), pastCage = ev('routerCost(S.pops.fra.rgen||0,6)');
  assert.ok(pastCage > inCage, 'the seventh router costs more to install');
  const cash = ev('S.cash');
  ev("ACT.addRouter({city:'fra'})");
  assert.equal(ev('S.pops.fra.routers'), 7, 'a seventh router goes in');
  assert.equal(cash - ev('S.cash'), pastCage);
  ev('compute()');
  const withCage = ev('R.cost.pops');
  ev("S.pops.fra.routers=6;compute()");
  const without = ev('R.cost.pops');
  assert.equal(withCage - without, ev('ROUTER_MO+RG[S.pops.fra.rgen||0].mo+CAGE_MO'), 'the cage extension is billed monthly');
  ev("S.pops.fra.routers=7;compute()");
  assert.ok(ev('nodeCap("fra")') === ev('RG[S.pops.fra.rgen||0].cap*7'), 'every router adds forwarding');
  // The routers live on the city's Infra tab. (Not the whole body: that once held the game's source, dictionary
  // and all, so a phrase was always found there.)
  ev("UI.sel={type:'city',id:'fra'};UI.tab='links';renderAll()");
  assert.match(dom.window.document.getElementById('panel').innerHTML, /Cage extension/);
  assert.deepEqual(errors, []);
});

test('#294 a metro grows to four sites of 16 routers each, and closing one never strands routers or a big PNI', () => {
  const { ev, errors } = load();
  ev(start);
  ev("S.cash=1e12;S.pops.fra.rgen=RG_TOP");
  const fill = () => { for (let i = 0; i < 20; i++) ev("ACT.addRouter({city:'fra'})"); return ev('S.pops.fra.routers'); };
  for (const n of [1, 2, 3, 4]) {
    assert.equal(fill(), 16 * n);
    assert.equal(ev('siteMo(S.pops.fra)'), ev(`SITE_MO.slice(0,${n}).reduce((a,b)=>a+b,0)`), 'each site is billed');
    ev("ACT.addSite({city:'fra'})");
  }
  assert.equal(ev('siteN(S.pops.fra)'), 4, 'never a fifth');
  // One dark building takes its share; a cut ring has a way round.
  const all = ev("nodeCap('fra')");
  ev("S.inc.push({id:'d1',type:'site',ref:'fra',site:'d',until:S.day+2,msg:'x',cost:0})");
  assert.ok(Math.abs(ev("nodeCap('fra')") - all * 0.75) < 1e-6);
  ev("S.inc=[];fireFailure('ring')");
  assert.equal(ev("siteDown('fra','b')"), false);
  assert.equal(ev("nodeCap('fra')"), all);
  // Saves keep it all; nonsense is clamped.
  ev("window.__t=migrate(JSON.parse(JSON.stringify(S)))");
  assert.deepEqual(JSON.parse(ev('JSON.stringify([__t.pops.fra.routers,siteN(__t.pops.fra)])')), [64, 4]);
  ev("const s=JSON.parse(JSON.stringify(S));s.pops.fra.sites=99;s.pops.fra.site2=0;window.__t=migrate(s)");
  assert.deepEqual(JSON.parse(ev('JSON.stringify([__t.pops.fra.routers,siteN(__t.pops.fra)])')), [16, 1]);
  // A PNI takes 32 ports a building with uplinks, and holds site B open.
  ev("S.pni.push({id:'p9',city:'fra',net:'nfx',tier:3,n:64});compute()");
  ev("window.__t=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev("__t.pni.find(p=>p.id==='p9').n"), 64);
  // Over 32 it is always split over A and B, so one dark building takes half of it.
  assert.equal(ev("__t.pni.find(p=>p.id==='p9').site"), 'ab');
  ev("window.x9=S.pni.find(p=>p.id==='p9');x9.n=32;x9.site='a';ACT.lagP({id:'p9',d:1})");
  assert.equal(ev('x9.site'), 'ab');
  ev("x9.n=64;delete x9.up;ACT.siteSet({k:'p',id:'p9',s:'a'})");
  assert.equal(ev('x9.site'), 'ab', 'one building cannot hold it');
  const close = () => ev("ACT.rmSite({city:'fra'});ACT.rmSite({city:'fra'});siteN(S.pops.fra)");
  assert.equal(close(), 4, 'the routers in D come first');
  ev('S.pops.fra.routers=16');
  ev("S.inc.push({id:'d2',type:'site',ref:'fra',site:'d',until:S.day+2,msg:'x',cost:0})");
  assert.equal(close(), 4, 'a dark building stays until its power is back');
  ev('S.inc=[]');
  assert.equal(close(), 3);
  assert.equal(close(), 2);
  // The third building closes the ring, which ends a cut in it.
  ev("fireFailure('ring')");
  assert.equal(ev("siteDown('fra','b')"), true);
  ev("ACT.addSite({city:'fra'})");
  assert.deepEqual(JSON.parse(ev("JSON.stringify([S.pops.fra.ringcut,S.inc.filter(i=>i.type==='ring').length,siteDown('fra','b')])")), [0, 0, false]);
  assert.equal(close(), 2);
  assert.equal(close(), 2, 'the PNI needs both buildings');
  ev("S.pni.find(p=>p.id==='p9').n=32");
  assert.equal(close(), 1);
  assert.equal(ev('siteMo(S.pops.fra)'), 0);
  assert.deepEqual(errors, []);
});

test('#294 uplinks plug into any of the four sites, split over several, and move out when one closes', () => {
  const { ev, errors } = load();
  const J = (x) => JSON.parse(ev(`JSON.stringify(${x})`));
  ev(start);
  ev("S.cash=1e12;S.nextFail=1e9;Object.assign(S.pops.fra,{rgen:RG_TOP,routers:20,site2:true,sites:4});S.ixp.fra=3;S.ixn={fra:4}");
  ev("S.transit=[{id:'t1',city:'fra',net:'cog',tier:3,n:1,down:0},{id:'t2',city:'fra',net:'lvl',tier:3,n:3,down:0}];S.pni=[{id:'p1',city:'fra',net:'nfx',tier:3,n:40,site:'ab',ready:0}];S.caches=[1,2,3,4,5].map(i=>({id:'c'+i,city:'fra',net:'ggl',site:'a'}));compute()");
  const names = J("[...'abcd'].map(s=>siteName('fra',s))");
  assert.equal(new Set(names).size, 4, 'four different names');
  // A single port moves; a LAG needs a member for each building; nonsense is refused.
  ev("ACT.siteSet({k:'t',id:'t1',s:'d'});ACT.siteSet({k:'t',id:'t2',s:'acd'});ACT.siteSet({k:'t',id:'t2',s:'abcd'});ACT.siteSet({k:'t',id:'t2',s:'da'})");
  assert.deepEqual(J('S.transit.map(t=>[t.site,t.n])'), [['d', 1], ['acd', 3]]);
  ev("S.inc.push({id:'x',type:'site',ref:'fra',site:'d',until:S.day+2,msg:'x',cost:0})");
  assert.deepEqual(J("[liveN('fra','d',1),liveN('fra','acd',3),liveN('fra','abcd',6),liveN('fra','abc',6)]"), [0, 2, 5, 6]);
  ev('S.inc=[]');
  // One button evens everything out for free, and Undo takes it back.
  const cash = ev('S.cash');
  ev("ACT.siteSpread({city:'fra'})");
  assert.deepEqual(J("[S.pni[0].site,S.ixSite.fra,S.cash===" + cash + ",siteSpreadPlan('fra').length]"), ['abcd', 'abcd', true, 0]);
  assert.deepEqual(J("[...'abcd'].map(s=>S.caches.filter(x=>x.site===s).length).sort()"), [1, 1, 1, 2]);
  ev("ACT.lagT({id:'t2',d:1});ACT.siteSpreadUndo({})");
  assert.equal(ev('S.transit[1].n'), 4, 'Undo keeps what was bought since');
  ev("ACT.lagT({id:'t2',d:-1})");
  assert.deepEqual(J("[S.pni[0].site,S.transit[0].site,S.caches.every(x=>x.site==='a')]"), ['ab', 'd', true]);
  // One port of each kind in three buildings is spread already; nothing moves while a building is dark.
  ev("window.__k=S;S=JSON.parse(JSON.stringify(S));S.transit=[{id:'q',city:'fra',net:'cog',tier:3,n:1,site:'a',down:0}];S.ixn={};S.ixSite={fra:'b'};S.pni=[{id:'r',city:'fra',net:'nfx',tier:3,n:1,site:'c',ready:0}];S.caches=[]");
  assert.deepEqual(J("siteSpreadPlan('fra')"), []);
  ev("S.pni[0].site='a';S.inc.push({id:'x',type:'site',ref:'fra',site:'d',until:S.day+2,msg:'x',cost:0})");
  assert.deepEqual(J("siteSpreadPlan('fra')"), []);
  ev("S.inc=[]");
  assert.equal(ev("siteSpreadPlan('fra').length"), 1);
  ev('S=window.__k;compute()');
  // Saves keep it; a site the POP does not have falls back to one it has.
  ev("ACT.siteSet({k:'p',id:'p1',s:'cd'});ACT.cacheSite({city:'fra',net:'ggl',s:'c'});window.__t=migrate(JSON.parse(JSON.stringify(S)))");
  assert.deepEqual(J("[__t.pni[0].site,__t.transit.map(t=>t.site),__t.caches.filter(x=>x.site==='c').length]"), ['cd', ['d', 'acd'], 1]);
  ev("const s=JSON.parse(JSON.stringify(S));delete s.pops.fra.sites;window.__t=migrate(s)");
  assert.deepEqual(J("[__t.pni[0].site,__t.transit.map(t=>t.site),__t.caches.every(x=>'ab'.includes(x.site))]"), ['ab', ['a', 'a'], true]);
  // Closing D, then C, moves what is there; a PNI over one bundle keeps two buildings.
  ev("ACT.rmSite({city:'fra'});ACT.rmSite({city:'fra'})");
  assert.deepEqual(J("[siteN(S.pops.fra),S.transit.map(t=>t.site),S.pni[0].site]"), [3, ['a', 'ac'], 'ac']);
  ev("ACT.rmSite({city:'fra'});ACT.rmSite({city:'fra'})");
  assert.deepEqual(J("[siteN(S.pops.fra),S.transit.map(t=>t.site),S.pni[0].site,S.caches.every(x=>x.site==='a')]"), [2, ['a', 'a'], 'ab', true]);
  assert.deepEqual(errors, []);
});

test('#157 the cap stops at RMAX and saves keep their routers', () => {
  const { ev, errors } = load();
  ev(start);
  for (let i = 0; i < 30; i++) ev("ACT.addRouter({city:'fra'})");
  assert.equal(ev('S.pops.fra.routers'), ev('RMAX'));
  assert.ok(ev('RMAX') > 6);
  ev("const s=JSON.parse(JSON.stringify(S));s.pops.fra.routers=12;window.__t=migrate(s)");
  assert.equal(ev('__t.pops.fra.routers'), 12, 'a big POP survives a save round trip');
  ev("const s=JSON.parse(JSON.stringify(S));s.pops.fra.routers=999;window.__t=migrate(s)");
  assert.equal(ev('__t.pops.fra.routers'), ev('RMAX'), 'nonsense is clamped');
  assert.deepEqual(errors, []);
});
})();

// ─── supply ────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function setup(ev) {
  ev("ACT.start({});S.cash=1e9;S.lvl=6;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;compute()");
}

test('shortages hit one kind of hardware for a month or two; spares and a price lock soften them', () => {
  const { ev, errors } = load();
  setup(ev);
  const o = ev('Object.keys(OPT)[0]');
  ev('S.day=200');
  const calm = JSON.parse(ev(`JSON.stringify([optCost('${o}'),routerCost(1),dfBuildCost(500)])`));
  // a spare bought in calm times is already paid for
  ev(`ACT.buySpare({o:'${o}'})`);
  assert.equal(ev(`spareN('${o}')`), 1);
  ev("Math.random=()=>0;hwShockStart()");
  assert.equal(ev('S.hw.shock.k'), 'opt');
  const n = ev('S.hw.shock.until-S.day');
  assert.ok(n >= 45 && n <= 75, `a month or two (${n} days)`);
  assert.equal(ev(`optCost('${o}')`), Math.round(ev(`OPT['${o}'].cost*hwTrend(S.day)*1.5`)));
  assert.equal(ev('routerCost(1)'), calm[1], 'only optics');
  assert.match(ev("document.getElementById('toasts').textContent"), /Laser shortage/);
  // the NOC shows it, and a lock costs double during a shortage
  ev("UI.sel=null;UI.left='noc';UI.leftOpen=true;renderLeft()");
  assert.match(ev("document.getElementById('left').textContent"), /Supply chain[\s\S]*Optics \+50%/);
  const dear = ev('hwLockCost()');
  ev('S.hw.shock.until=S.day');
  assert.equal(ev('hwLockCost()') * 2, dear);
  // a lock keeps today's prices for a year, whatever happens
  const cash = ev('S.cash');
  ev('ACT.hwLock()');
  assert.equal(cash - ev('S.cash'), ev('hwLockCost()'));
  ev("S.day+=100;Math.random=()=>0.4;hwShockStart()");
  assert.equal(ev('S.hw.shock.k'), 'rt');
  assert.equal(ev('routerCost(1)'), calm[1], 'locked through a chip shortage');
  assert.equal(ev("S.day+=300;dfBuildCost(500)"), Math.round((25000 + 500 * 120) * ev('hwTrend(S.day)')), 'and then it runs out');
  // events: only after six months, and never two shortages at once
  ev("S.day=100;S.hw={}");
  assert.equal(ev("(()=>{const o=[];if(S.day>HW_FREE&&!hwShock())o.push(1);return o.length})()"), 0);
  assert.deepEqual(errors, []);
});

test('saves: shortages and locks survive, garbage is repaired', () => {
  const { ev, errors } = load();
  setup(ev);
  ev("S.hw={shock:{k:'opt',until:'90',mul:9},lock:{until:400,mul:'x'}};window.__a=JSON.parse(JSON.stringify(S));sanitize(__a)");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(__a.hw)')), { shock: { k: 'opt', until: 90, mul: 2 }, lock: { until: 400, mul: 1 } });
  ev("S.hw={shock:{k:'nope'}};window.__b=JSON.parse(JSON.stringify(S));sanitize(__b);window.__c=JSON.parse(JSON.stringify(S));delete __c.hw;sanitize(__c)");
  assert.equal(ev('JSON.stringify(__b.hw)'), '{}');
  assert.equal(ev('JSON.stringify(__c.hw)'), '{}', 'old saves get an empty supply chain');
  assert.deepEqual(errors, []);
});
})();
