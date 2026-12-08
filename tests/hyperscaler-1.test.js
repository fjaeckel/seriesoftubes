// Hyperscaler mode: regions, zones, demand, the AI rivals, ops and its screens. (part 1 of 4)
// One block per area, each in a function of its own so their names never clash.

// ─── hyper-colo ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler's leased colo cages (60-features/38-hyper-zones.js): a cage opens in about two weeks for a small setup
// fee, costs a lease and the provider's power bill every month and draws nothing from your grid; it is a live region for
// replication, failover, drills, levels and Cloud Nine; it never grows in place and takes no zones; moving out into your
// own Server Barn keeps its users and tenants where they are and ends the lease; a moratorium stops the move, not the
// lease; saves; the Cloud tab at 360 px and on a desktop.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)}});`;
/* Frankfurt (home: the free Rack Shack) with German users (300G), a POP in Paris with transit and French users (200G),
   fat waves between them. Level 2: cages allowed, two regions. */
function net(t, lv = 2) {
  const h = load({ seed: 11 });
  t.after(() => h.dom.window.close());
  h.ev(`ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=${lv};S.nextFail=S.nextEvent=1e9;ACT.buildPop({city:'par'});ACT.buildPop({city:'lon'});` +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;for(const c of ['fra','par','lon'])ACT.buyTransit({city:c,net:'cog',tier:4});" +
    "S.hs.cc.DE={d:300,since:0};S.hs.cc.FR={d:200,since:0};S.links=[];" + wave('fp', 'fra', 'par', 4) + wave('fp2', 'fra', 'par', 4) + wave('pl', 'par', 'lon', 4) +
    'compute();hsDay(S.day);checkGoals();compute();checkGoals();S.log=[]');
  return h;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
// Days go by until the cage (or whatever else) opens.
const days = (ev, n) => ev(`for(let i=0;i<${n};i++)dayTick();compute()`);

test('a cage is a region: replication, failover, a drill, levels and Cloud Nine count it', (t) => {
  const { ev, errors } = net(t);
  ev("ACT.hsColo({city:'par'})");
  days(ev, ev('leadDays(14)'));
  assert.deepEqual(J(ev, 'hsRgs()'), ['fra', 'par']);
  assert.equal(ev('lvPlaces()'), 2, 'two regions for the level ladder');
  assert.ok(ev('hsRgBuilt().includes("par")'), 'and for Cloud Nine\'s continents');
  ev("ACT.hsReplica({city:'fra',v:'par'});compute()");
  assert.equal(ev('R.hs.rep.fra.b'), 'par', 'Frankfurt replicates into the cage');
  assert.ok(ev('R.hs.rep.fra.got') > 0);
  assert.equal(ev("hsFailReady('fra','par')"), true, 'the cage has room for Germany');
  // A drill: Frankfurt drained into the cage for a day, and passed.
  ev("ACT.hsDrill({city:'fra'})");
  assert.equal(J(ev, 'S.hs.dx').b, 'par');
  days(ev, 2);
  assert.ok(ev("S.hs.drill['fra|par']") > 0, 'the drill passed');
  // A real failure fails over into it.
  ev("hsRegionFail('fra',2,'test');compute()");
  assert.equal(ev('R.hs.fo.fra'), 'par');
  assert.deepEqual([...new Set(J(ev, 'R.hs.cc.DE.parts.filter(p=>p[3]).map(p=>p[3])'))], ['par']);
  // It counts toward the regions your level allows, too.
  ev("S.lvl=2;ACT.hsColo({city:'lon'});ACT.buildPop({city:'ams'});ACT.hsColo({city:'ams'})");
  assert.equal(ev('S.hs.rg.lon.t'), ev('HS_CAGE'));
  assert.equal(ev('S.hs.rg.ams'), undefined, 'level 2 runs three regions, cages included');
  assert.deepEqual(errors, []);
});

test('saves: a cage and its move out survive a round trip, nothing on the ladder grows into a cage', (t) => {
  const { ev, errors } = net(t);
  ev("ACT.hsColo({city:'par'})");
  days(ev, ev('leadDays(14)'));
  ev("ACT.hsColoOut({city:'par'})");
  const s = J(ev, 'S');
  const back = J(ev, `(()=>{const r=parseSave(${lit(JSON.stringify(s))});return migrate(r.s);})()`);
  assert.deepEqual(back.hs.rg, s.hs.rg);
  assert.equal(back.hs.rg.par.up.t, 1);
  const junk = { ...s, hs: { ...s.hs, rg: { fra: { t: 3, ready: 0, up: { t: 4, ready: 9 } }, par: { t: 4, ready: 'x', up: { t: 3, ready: 7 } } } } };
  const m = J(ev, `migrate(${JSON.stringify(junk)})`);
  assert.deepEqual(m.hs.rg.fra, { t: 3, ready: 0, mw: 200 }, 'a Gulch never grows into a cage');
  assert.deepEqual(m.hs.rg.par, { t: 4, ready: 0, up: { t: 1, ready: 7 }, mw: 0 }, 'a cage only ever moves into a Server Barn');
  ev(`S=migrate(${JSON.stringify(s)});compute();for(let i=0;i<3;i++)dayTick()`);
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-decommission ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A Hyperscaler's users belong to the countries it launched, not to its POPs (#448): decommissioning a POP moves their
// front door to the nearest one left, and the dialog and the toast say so instead of counting eyeballs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A Hyperscaler in Frankfurt with a POP in Singapore (transit there) and Germany and Singapore launched.
function start(fraDoor) {
  const page = load({ seed: 5 });
  page.ev(`ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;S.nextFail=S.nextEvent=1e9;ACT.hsLaunch({cc:'DE'});${fraDoor ? "ACT.buyTransit({city:S.home,net:'cog',tier:1});" : ''}compute()`);
  // The wave is one a save from before #527 has: overland Frankfurt–Singapore is no longer sold, and it keeps working.
  page.ev("ACT.buildPop({city:'sin'});S.links.push({id:'fsin',a:S.home,b:'sin',kind:'wave',border:false,premium:false,tier:1,km:kmBetween(S.home,'sin'),sub:false,cable:null,mo:1000,mult:1,trench:'fsin',cut:0,day:S.day});ACT.buyTransit({city:'sin',net:'cog',tier:1});ACT.hsLaunch({cc:'SG'});after()");
  return page;
}
const modal = ev => ev("document.getElementById('modal').textContent").replace(/\s+/g, ' ');
const toasts = ev => ev("[...document.querySelectorAll('#toasts .toast')].map(t=>t.textContent).join(' | ')");

test('#448 decommissioning a front door says where its users come in next, and they stay', () => {
  const { ev, errors } = start(true);
  assert.equal(ev('R.hs.cc.SG.v'), 'sin', 'Singapore users come in at Singapore');
  ev("ACT.decomOpen({city:'sin'})");
  const m = modal(ev);
  assert.match(m, /Users who come in elsewhere/);
  assert.match(m, /Singapore → Frankfurt/);
  assert.doesNotMatch(m, /Eyeballs you stop serving/, 'a Hyperscaler has no eyeballs to count');
  ev('ACT.decomGo({})');
  assert.equal(ev("!!S.hs.cc.SG&&!S.pops.sin"), true, 'the POP is gone, the country launch stays');
  assert.equal(ev('R.hs.cc.SG.v'), 'fra', 'the dialog named the door routing really uses');
  assert.ok(ev('R.hs.cc.SG.D') > 0);
  assert.match(toasts(ev), /Singapore → Frankfurt/);
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-demand ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Clouds grow faster than the internet around them: a Hyperscaler's users can ask for about three times as much at
// the top level as at the first (37-hyper.js hsDemF), and past a country's base size each Gbps pays less (hsRateF), so
// more users bring more money, but less than in proportion.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('demand grows about threefold over the levels, and the price per Gbps eases as a country grows', () => {
  const { ev, errors } = load({ seed: 3 });
  ev("ACT.start({});ACT.charter({k:'hyper'});ACT.hsLaunch({cc:'DE'});compute()");
  ev('S.lvl=1');
  assert.equal(ev('hsDemF()'), 1);
  const base = ev("hsPot('DE')");
  assert.equal(base, ev("hsPotB('DE')"));
  ev('S.lvl=13');
  assert.ok(Math.abs(ev('hsDemF()') - 3.1) < 1e-9);
  assert.ok(Math.abs(ev("hsPot('DE')") / ev("hsPotB('DE')") - 3.1) < 1e-9, 'three times what the eras alone give');
  // Up to the base size the price is the full one; at four times the base, half.
  const B = ev("hsPotB('DE')");
  ev(`S.hs.cc.DE.d=${B * 0.5}`);
  assert.equal(ev("hsRateF('DE')"), 1);
  ev(`S.hs.cc.DE.d=${B * 4}`);
  assert.ok(Math.abs(ev("hsRateF('DE')") - 0.5) < 1e-9);
  // Revenue keeps growing with users, smoothly, across the base size.
  const rev = (d) => { ev(`S.hs.cc.DE.d=${d}`); return ev("S.hs.cc.DE.d*HS_RATE*hsRateF('DE')"); };
  assert.ok(Math.abs(rev(B * 0.999) - rev(B)) < B * 220 * 0.01, 'no jump at the base size');
  assert.ok(rev(B * 3) > rev(B * 2) && rev(B * 3) < 3 * rev(B), 'three times the users: more money, not three times');
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-edge-node-cap ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Edge nodes in partner networks: at the most there can be (HSF_NE_MAX), the city panel says so on a phone and a
// desktop, Add a node is disabled, and the action explains itself instead of doing nothing silently (#521).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('#521 at the edge node cap, Add a node is disabled and says why', () => {
  for (const [w, h] of [[360, 640], [1280, 800]]) {
    const { ev, errors } = load({ seed: 5 });
    ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e9;ACT.hsLaunch({cc:'DE'});ACT.buyTransit({city:S.home,net:'cog',tier:1});S.hs.cc.DE.d=100;compute()");
    const net = JSON.parse(ev("JSON.stringify(hsfNpcHosts('fra'))"))[0][0];
    // The cap filled elsewhere (the save holds only the city and ISP, as a real one would).
    ev(`S.hs.ne=Array.from({length:HSF_NE_MAX},()=>({c:'ham',net:'${net}',ready:0}));compute()`);
    ev(`innerWidth=${w};innerHeight=${h};UI.sel={type:'city',id:'fra'};renderPanel()`);
    const msg = ev("tr('hyper_fed.ne_max',{n:HSF_NE_MAX})");
    assert.ok(ev("$('panel').textContent").includes(msg), 'the panel says the cap is reached');
    const adds = JSON.parse(ev(`JSON.stringify([...document.querySelectorAll('#panel [data-act="hsfNpcEdge"]')].map(b=>b.disabled))`));
    assert.ok(adds.length >= 1 && adds.every(Boolean), 'every Add a node is disabled');
    const cash = ev('S.cash');
    ev(`S.log=[];ACT.hsfNpcEdge({city:'fra',net:'${net}'})`);
    assert.equal(ev('S.hs.ne.length'), ev('HSF_NE_MAX'), 'no node past the cap');
    assert.equal(ev('S.cash'), cash, 'and nothing charged');
    assert.ok(ev(`toastClear();ACT.hsfNpcEdge({city:'fra',net:'${net}'});$('toasts').textContent`).includes(msg), 'the action explains itself');
    // One removed: the button works again.
    ev(`S.hs.ne.pop();renderPanel()`);
    assert.equal(ev("$('panel').textContent").includes(msg), false);
    ev(`ACT.hsfNpcEdge({city:'fra',net:'${net}'})`);
    assert.equal(ev(`S.hs.ne.filter(x=>x.c==='fra').length`), 1);
    assert.deepEqual(errors, []);
  }
});
})();

// ─── hyper-no-bazaar ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #501: a Hyperscaler's capacity market stays closed (its own resale desk sells its glass), so the NOC tab must not
// offer a Lambda Bazaar button that does nothing. A carrier with dark fiber still gets it.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const df = "S.links.push({id:'df1',a:'fra',b:'par',kind:'df',own:true,sys:'roadm',ch:['zr4'],km:Math.round(kmBetween('fra','par')*1.05),ready:0,day:0,cut:0,mo:100,trench:'own:df1',pairs:1});";
const noc = (ev) => ev("UI.left='noc';renderAll();document.getElementById('left').innerHTML");

test('#501 the NOC tab has no Lambda Bazaar button for a Hyperscaler, even with its own fiber', (t) => {
  const h = load();
  t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;S.nextFail=S.nextEvent=1e9;ACT.buildPop({city:'par'});" + df + 'compute()');
  assert.equal(ev('hyper()'), true);
  assert.equal(ev("bazNocBtn()"), '');
  assert.doesNotMatch(noc(ev), /data-act="marketOpen"/);
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-pace ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler's pacing (the brief's "First balance pass"): the reference bot (scripts/lib/hyper-bot.js), playing well
// from day 0, reaches level 4 or more within the first game year and never goes broke; a lazy player who only launches
// at home and signs what calls is not ruined; and money alone cannot buy Cloud Nine in months (the ocean cable takes
// level 9 and more than a year to lay). Seeded, so the same games every time. The bot's year prints as a diagnostic.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { play } = require('../scripts/lib/hyper-bot');

test('a good player reaches level 4 or more in the first year, and the bot never goes broke', (t) => {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  const out = play(h.ev, { days: 365, every: 60 });
  t.diagnostic('bot year one: ' + out.rows.map((r) => `d${r.day} lv${r.lv} $${Math.round(r.cash / 1000)}k peak ${r.peak}G ${r.rg} regions ${r.ct} cont ${r.ten} tenants`).join(' | ') + ` · levels reached on days ${JSON.stringify(out.lv)}`);
  assert.equal(out.lost, false, 'never broke');
  const lv = out.rows[out.rows.length - 1].lv;
  assert.ok(lv >= 4, `level ${lv} by day 365`);
  assert.ok(out.lv[3] > 0 && out.lv[3] <= 300, `two regions and level 3 well inside the year (day ${out.lv[3]})`);
  assert.equal(h.ev('S.hs.won'), 0, 'no Cloud Nine in year one');
  assert.deepEqual(h.errors, []);
});

})();

// ─── hyper-region-hint ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler's Cloud view says where a region can never go (37-hyper.js hsNeverWhy, 55-hyper-panel.js hsRgNever):
// a city too small, or behind the Great Firewall, says so with or without a POP, and names the nearest city that can
// hold one; a city that fits but has no POP yet says a POP comes first.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function start() {
  const g = load({ seed: 5 });
  g.ev("ACT.start({});UI.tutLater=true;ACT.charter({k:'hyper'});S.cash=1e9");
  return g;
}
// The Region section of city c's Cloud view, as text ('' when there is none), at width w.
const rg = (g, c, w = 1280) => {
  g.ev(`window.innerWidth=${w};selectCity('${c}');UI.tab='cust';renderAll()`);
  const s = g.dom.window.document.querySelector('#panelBody [data-sec=hsrg]');
  return s ? s.textContent : '';
};

test('a city that fits says a POP comes first, then offers the region; home never says never', () => {
  const g = start();
  assert.equal(g.ev("hsNeverWhy('par')"), '');
  const t = rg(g, 'par');
  assert.match(t, /Room for a region, after a POP/);
  assert.match(t, /Open a POP first/);
  assert.doesNotMatch(t, /Never/);
  g.ev("ACT.buildPop({city:'par'})");
  const p = rg(g, 'par');
  assert.match(p, /Room for a region/);
  assert.doesNotMatch(p, /after a POP|Never/);
  assert.equal(g.ev('hsNeverWhy(S.home)'), '');
  assert.doesNotMatch(rg(g, g.ev('S.home')), /Never/);
  assert.deepEqual(g.errors, []);
});

test('every city on the map is either a region metro or says why not', () => {
  const g = start();
  const bad = JSON.parse(g.ev("JSON.stringify(CITIES.filter(C=>!C.off).filter(C=>hsSite(C.id)===!!hsNeverWhy(C.id)||!hsSite(C.id)&&!hsNearSite(C.id)).map(C=>C.id))"));
  assert.deepEqual(bad, []);
  assert.deepEqual(g.errors, []);
});

})();

// ─── hyper-regulation ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Regulators, phase 6 (38-hyper-regulation.js): data localisation laws announced with notice that pin a country's users
// through the residency rules (M13 holds); moratoria on new data centers that stop builds, upgrades and utility
// requests in a metro; the energy rule that bills regions wasting their heat; the EU transfer rule; the egress-fee
// investigation with its two answers and its fine; laws need the market rule, a level and day 60, and roll on hashes;
// saves; the card and the Cloud tab on a phone and a desktop.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)}});`;
// The director (38-hyper-director.js) lets laws in at their level, once introduced, with budget to spend: these tests
// start with all three.
const DIR = 'Object.assign(S.hs.dir,{b:9,i:Object.fromEntries(Object.keys(HS_DIR_INTRO).map(k=>[k,0]))});';
// Regions in Frankfurt and Amsterdam, a POP in New York with transit; German, Dutch and American users; a storage tenant.
function cloud(t, seed = 7) {
  const h = load({ seed });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;ACT.buildPop({city:'ams'});ACT.buildPop({city:'nyc'});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;for(const c of ['fra','ams','nyc'])ACT.buyTransit({city:c,net:'cog',tier:3});" +
    "S.hs.rg.fra={t:1,ready:0,mw:20};S.hs.rg.ams={t:1,ready:0,mw:20};S.hs.pw.ams=hsPwDef('ams');S.hs.cc.DE={d:300,since:0};S.hs.cc.NL={d:100,since:0};S.hs.cc.US={d:200,since:0};S.links=[];" +
    wave('fa', 'fra', 'ams', 3) + wave('an', 'ams', 'nyc', 3) +
    "S.offers=[];const o=hsOffer('tv','fra',50);o.id='tv1';S.offers.push(o);ACT.accept({id:'tv1'});" + DIR + "compute();hsDay(S.day);S.log=[]");
  return h;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));

test('a data localisation law: announced with months of notice, then the country\'s users are pinned to a region inside it (M13)', (t) => {
  const { ev, errors } = cloud(t);
  assert.equal(ev("hsResOf('US')"), '');
  assert.deepEqual([...new Set(J(ev, 'R.hs.cc.US.parts.filter(p=>p[3]).map(p=>p[3])'))].every(r => ['fra', 'ams'].includes(r)), true, 'Americans are served from Europe');
  ev("S.log=[];hsLawStart('cc','US',S.day)");
  const x = J(ev, 'S.hs.law.cc.US');
  assert.ok(x.f - ev('S.day') >= 150 && x.f - ev('S.day') <= 210, 'notice long enough to build a region');
  assert.match(ev('JSON.stringify(S.log)'), /data localisation law/);
  assert.match(ev("hsLawAlerts().map(x=>x.h).join('')+hsLawStat()"), /no region there yet/);
  assert.equal(ev("hsResOf('US')"), '', 'not in force yet');
  // In force, with no region in the country: Americans wait, neither growing nor leaving.
  ev("S.day=S.hs.law.cc.US.f;S.log=[];compute();hsDay(S.day)");
  assert.equal(ev("hsResOf('US')"), 'cc');
  assert.match(ev('JSON.stringify(S.log)'), /empty rack/);
  assert.equal(J(ev, 'R.hs.cc.US.parts.filter(p=>p[3])').length, 0, 'served from nowhere abroad');
  assert.equal(ev('R.hs.cc.US.blk'), 1);
  const d0 = ev('S.hs.cc.US.d');
  ev('for(let i=0;i<5;i++){S.day++;compute();hsDay(S.day)}');
  assert.equal(ev('S.hs.cc.US.d'), d0, 'held');
  assert.match(ev("hsLawAlerts().map(x=>x.h).join('')+hsLawStat()"), /users wait for a region in the country/);
  // A region in New York: they come home to it, and only to it.
  ev("S.hs.rg.nyc={t:1,ready:S.day,mw:20};compute();hsDay(S.day)");
  assert.deepEqual([...new Set(J(ev, 'R.hs.cc.US.parts.filter(p=>p[3]).map(p=>p[3])'))], ['nyc']);
  assert.equal(ev("hsResOk('US','fra')"), false);
  assert.deepEqual(errors, []);
});

test('a moratorium: announced ahead, then no new region, upgrade or utility request in that metro until it ends', (t) => {
  const { ev, errors } = cloud(t);
  ev("S.hs.pw.ams.q={mw:100,ready:S.day+40,late:0};hsLawStart('mor','ams',S.day)");
  const M = J(ev, 'S.hs.law.mor.ams');
  assert.equal(M.f - ev('S.day'), ev('HS_MOR_AHEAD'));
  assert.ok(M.u - M.f >= 180 && M.u - M.f <= 360);
  // Before it starts, building is still allowed.
  assert.equal(ev("hsMorAt('ams')"), null);
  ev("S.day=S.hs.law.mor.ams.f;hsLawDay(S.day)");
  assert.ok(ev("S.hs.pw.ams.q.ready") > M.u, 'the queued request waits until it ends');
  const c0 = ev('S.cash');
  ev("ACT.hsRegion({city:'ams'});S.hs.pw.ams.q=null;ACT.hsUtil({city:'ams'})");
  assert.equal(ev('S.cash'), c0, 'refused');
  assert.equal(ev('S.hs.rg.ams.up'), undefined);
  assert.equal(ev('S.hs.pw.ams.q'), null);
  // Own generation is still allowed; other metros too.
  ev("ACT.hsGen({city:'ams',k:'sol'})");
  assert.equal(ev("S.hs.pw.ams.own.length"), 1);
  assert.match(ev("((x)=>x?x.t+x.body():'')(hsLawSpec('ams'))"), /no new data-center grid connections/);
  assert.equal(ev("((x)=>x?x.t+x.body():'')(hsLawSpec('par'))"), '');
  ev("S.day=S.hs.law.mor.ams.u;hsLawDay(S.day);ACT.hsUtil({city:'ams'})");
  assert.ok(J(ev, 'S.hs.pw.ams.q'), 'over: the utility answers again');
  assert.deepEqual(errors, []);
});

test('the EU tightens: an EU region copying outside the EU pays for lawyers until its replica moves', (t) => {
  const { ev, errors } = cloud(t);
  ev("S.hs.rg.nyc={t:1,ready:0,mw:20};S.hs.rep.ams='nyc';S.hs.rep.fra='ams';compute()");
  ev("hsLawStart('eu','',S.day);S.day=S.hs.law.eu.f;compute()");
  assert.deepEqual(J(ev, 'hsEuRgs()'), ['ams']);
  const c1 = ev('R.costMo');
  ev("ACT.hsReplica({city:'ams',v:'fra'});compute()");
  assert.deepEqual(J(ev, 'hsEuRgs()'), []);
  assert.equal(c1 - ev('R.costMo'), ev('HS_EU_MO'));
  // #483: Frankfurt and Zurich backing each other up is no transfer the EU worries about (Switzerland has an
  // adequacy decision), nor is London; New York still is.
  ev("S.hs.rg.zrh={t:1,ready:0,mw:20};S.hs.rep.fra='zrh';S.hs.rep.zrh='fra';S.hs.rep.ams='lon';S.hs.rg.lon={t:1,ready:0,mw:20};compute()");
  assert.deepEqual(J(ev, 'hsEuRgs()'), []);
  assert.doesNotMatch(ev("hsLawAlerts().map(x=>x.h).join('')"), /lawyers/);
  ev("S.hs.rep.fra='nyc';compute()");
  assert.deepEqual(J(ev, 'hsEuRgs()'), ['fra']);
  assert.deepEqual(errors, []);
});

test('saves: every law repaired, junk dropped; a classic save has none', (t) => {
  const { ev, errors } = cloud(t);
  ev("S.hs.law={cc:{US:{a:1,f:'200',m:9},DE:{a:1,f:2,m:0},XX:{a:1,f:2}},mor:{ams:{a:1,f:5,u:2,m:1},nowhere:{a:1,f:2,u:3}},pue:{EU:{a:1,f:3,m:0},MARS:{a:1}},eu:{a:1,f:2,m:'x'},egr:{a:1,dl:4,st:'weird'},nx:'soon',n:-3}");
  const back = J(ev, '(()=>{const r=parseSave(JSON.stringify(S));return migrate(r.s).hs.law})()');
  assert.deepEqual(back.cc, { US: { a: 1, f: 200, m: 3 } }, 'Germany already has a residency rule; XX is no country');
  assert.deepEqual(back.mor, { ams: { a: 1, f: 5, u: 5, m: 1 } });
  assert.deepEqual(Object.keys(back.pue), ['EU']);
  assert.deepEqual(back.eu, { a: 1, f: 2, m: 0 });
  assert.equal(back.egr, null);
  assert.equal(back.nx, 0); assert.equal(back.n, 0);
  const c = load({ seed: 3 });
  t.after(() => c.dom.window.close());
  c.ev("ACT.start({});S.cash=1e8;compute()");
  assert.equal(c.ev("(()=>{const r=parseSave(JSON.stringify(S));return migrate(r.s).hs===undefined})()"), true);
  assert.deepEqual(errors, []); assert.deepEqual(c.errors, []);
});

})();

// ─── hyper-residency-one-site ──────────────────────────────────────────────────────────────────────────────────────
(() => {
// Data residency in a country with one possible region site (#451, 38-hyper-residency.js): Singapore under its own
// localisation law (or a ministry on Very Sovereign Cloud there) can never have a second region at home, so a failover
// or a drill to the replica abroad is allowed; a country with a second site (India) still must build one.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)}});`;
/* Frankfurt (home), Singapore and Hong Kong POPs with transit; Server Barns in Singapore and Hong Kong, Singapore's
   replica in Hong Kong; Singapore's localisation law in force (an old save carrying it loads the same way). */
function net(t) {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});HS_ZC.s=S;for(const k of ['SG','HK','IN'])if(ccInfo(k))HS_ZC.m.set(k,[[ccInfo(k).main,1]]);HS_LAKE[0]=99;S.cash=1e12;S.lvl=13;S.nextFail=S.nextEvent=1e9;for(const c of ['sin','hkg','del','bom'])ACT.buildPop({city:c});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;for(const c in S.pops)ACT.buyTransit({city:c,net:NETS.find(n=>n.price&&sellsAt(n,c)).id,tier:3});S.links=[];" +
    wave('sh', 'sin', 'hkg', 4) + wave('db', 'del', 'bom', 4) +
    "S.hs.rg.sin={t:1,ready:0,mw:20};S.hs.rg.hkg={t:1,ready:0,mw:20};S.hs.rep.sin='hkg';S.hs.law.cc.SG={a:0,f:0,m:0};S.hs.cc.SG={d:100,since:0};" +
    "S.hs.edge.sin=1;S.hs.dir.b=0;compute();hsDay(S.day);checkGoals();S.log=[]");
  return h;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
const homes = (ev, cc) => J(ev, `[...new Set((R.hs.cc[${lit(cc)}]||{parts:[]}).parts.filter(p=>p[3]).map(p=>p[3]))].sort()`);

test('one possible site at home: Singapore\'s users fail over to the replica abroad, and the drill passes', (t) => {
  const { ev, errors } = net(t);
  assert.equal(ev("hsResOf('SG')"), 'cc', 'the law is in force');
  assert.deepEqual(homes(ev, 'SG'), ['sin'], 'normally served at home');
  assert.equal(ev("hsResOk('SG','hkg')"), false, 'the law still pins them at home day to day');
  assert.deepEqual(J(ev, "hsFailInfo('sin')").law, [], 'readiness does not demand an impossible region');
  ev("ACT.hsDrill({city:'sin'});compute()");
  assert.deepEqual(homes(ev, 'SG'), ['hkg'], 'drained into Hong Kong');
  assert.equal(J(ev, 'R.hs.cc.SG').blk, undefined);
  ev('dayTick()');
  assert.doesNotMatch(ev("S.log.map(x=>x.t).join(' ')"), /law got in the way/);
  assert.ok(ev("S.hs.drill[hsPk('sin','hkg')]!==undefined"), 'the pair counts as drilled for Cloud Nine');
  assert.equal(J(ev, 'hsPairsUndrilled()').includes('hkg|sin'), false);
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-rivals ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Rival clouds, phase 6 (38-hyper-rivals.js): bids on tenant offers (won on fit, matched on price, lost when you wait),
// tenants courted and poached at renewal, price wars matched or ignored, AI runs taken when you let them wait, a rival's
// outage sending refugees, all seeded; saves; the Market line on the charter card and the bid under an offer.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { load } = require('./harness');

/* A Hyperscaler at home in Frankfurt (its Rack Shack, transit there: a front door), a POP in Paris with transit, and a
   POP in New York with nothing: far from any region, no way out. */
// The director (38-hyper-director.js) lets rivals in at their level, once introduced, with budget to spend: these tests
// start with all three.
const DIR = 'Object.assign(S.hs.dir,{b:9,i:Object.fromEntries(Object.keys(HS_DIR_INTRO).map(k=>[k,0]))});';
function net(t, seed = 7) {
  const h = load({ seed });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;ACT.buildPop({city:'par'});ACT.buildPop({city:'nyc'});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;ACT.buyTransit({city:S.home,net:'cog',tier:3});ACT.buyTransit({city:'par',net:'cog',tier:3});S.offers=[];" + DIR + "compute()");
  return h;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
// A tenant signed in city c (kind k), with its contract's end and happiness.
const tenant = (c, k = 'startup') => `(()=>{const o=hsOffer('${k}','${c}',10);S.offers.push(o);ACT.accept({id:o.id});return S.biz.find(b=>b.id===o.id).id})()`;

test('a rival bids on a tenant offer: you sign at your price when you fit better, at theirs otherwise, and lose it if you wait', (t) => {
  const { ev, errors } = net(t);
  assert.equal(ev("S.home"), 'fra');
  // Near your region, with a front door: you fit better than Goggle Cloud.
  ev("S.offers.push(Object.assign(hsOffer('startup','fra',10),{id:'o1',rate:200}));S.hs.rv.of.o1={w:2,bid:170,d:S.day+5}");
  const f1 = J(ev, "hsRvFit(S.offers[0],S.hs.rv.of.o1)");
  assert.ok(f1.win && f1.you >= 0.79, JSON.stringify(f1));
  const note = ev("bRisk(S.offers[0])");
  assert.match(note, /Goggle Cloud also bid: \$1.7k\/mo, decides by/);
  assert.match(note, /You fit them better/);
  ev("ACT.accept({id:'o1'})");
  assert.equal(ev("S.biz.find(b=>b.id==='o1').rate"), 200, 'your own price');
  assert.equal(ev("S.hs.rv.bt"), 1);
  assert.equal(ev("S.hs.rv.of.o1"), undefined);
  // In New York: no region nearby, no front door. AliBubble fits better; signing matches its price.
  ev("S.offers.push(Object.assign(hsOffer('startup','nyc',10),{id:'o2',rate:200}));S.hs.rv.of.o2={w:3,bid:150,d:S.day+5}");
  assert.equal(ev("hsRvFit(S.offers[0],S.hs.rv.of.o2).win"), false);
  assert.match(ev("bRisk(S.offers[0])"), /AliBubble Cloud fits them better \(you lack a region nearby, a front door in their city\)/);
  ev("ACT.accept({id:'o2'})");
  assert.equal(ev("S.biz.find(b=>b.id==='o2').rate"), 150, 'matched');
  // Wait past the rival's day and the rival signs them.
  ev("S.offers.push(Object.assign(hsOffer('startup','fra',10),{id:'o3'}));S.hs.rv.of.o3={w:0,bid:100,d:S.day};S.log=[];hsRvDay(S.day)");
  assert.equal(ev("S.offers.some(o=>o.id==='o3')"), false);
  assert.equal(ev("S.hs.rv.lt"), 1);
  assert.match(ev('JSON.stringify(S.log||[])'), /Amazin' Web Services/);
  assert.deepEqual(errors, []);
});

test('saves: rival state repaired, junk dropped, an old save gets the defaults; the Market line on a phone and a desktop', (t) => {
  const { ev, dom, errors } = net(t);
  ev(tenant('fra'));
  ev("S.offers.push(Object.assign(hsOffer('startup','fra',10),{id:'o9'}));S.hs.rv.of.o9={w:2,bid:99,d:S.day+9};S.hs.rv.pw={w:1,reg:'EU',from:S.day,until:S.day+50,f:0.2,m:1};S.hs.rv.lt=2;compute()");
  const s = J(ev, 'S');
  const back = J(ev, `(()=>{const r=parseSave(${lit(JSON.stringify(s))});return migrate(r.s);})()`);
  assert.deepEqual(back.hs.rv, s.hs.rv);
  const old = { ...s, hs: { ...s.hs } };
  delete old.hs.rv;
  const o = J(ev, `migrate(${JSON.stringify(old)}).hs.rv`);
  assert.deepEqual([o.of, o.jo, o.lt, o.bt, o.nw - s.day, o.nd - s.day], [{}, {}, 0, 0, 60, 120]);
  const junk = { ...s, hs: { ...s.hs, rv: { of: { o9: { w: 99, bid: 'x', d: 'y' }, gone: { w: 1, bid: 5, d: 1 } }, jo: { nope: { w: 1 } }, pw: { w: 'x', reg: 'MOON' }, dn: { w: 2, reg: 'AS', until: 'z' }, lt: -4, bt: 'many', wn: [], pc: { zz: 4 } } } };
  const m = J(ev, `migrate(${JSON.stringify(junk)}).hs.rv`);
  assert.deepEqual(m.of, { o9: { w: 4, bid: 1, d: 0 } });
  assert.deepEqual([m.jo, m.pw, m.dn, m.lt, m.bt, m.wn, m.pc], [{}, undefined, { w: 2, reg: 'AS', until: 0 }, 0, 0, {}, {}]);
  ev(`S=migrate(${JSON.stringify(junk)});compute();for(let i=0;i<3;i++)dayTick()`);
  ev(`S=migrate(${JSON.stringify(s)});compute()`);
  const doc = dom.window.document;
  for (const w of [1280, 360]) {
    ev(`window.innerWidth=${w};renderAll()`);
    const card = ev('hsCard()');
    assert.match(card, /Market:/);
    assert.match(card, /Microsnoft Azzure price war in Europe: −20%/);
    assert.match(card, /Stop matching/);
    assert.match(card, /1 offer contested · lost 2 to rivals/);
    ev("selectCity('fra');UI.tab='cust';renderAll()");
    assert.match(doc.getElementById('panelBody').textContent, /Goggle Cloud also bid/);
    for (const b of doc.querySelectorAll('#panelBody .btns')) assert.ok(b.querySelectorAll('button').length <= 2, 'rows of two at most');
  }
  // Outside the charter none of it exists.
  assert.equal(ev(`(()=>{const x=migrate(${lit({ ...s, charter: 'global' })});return x.hs===undefined})()`), true);
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-story ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler's own story (39-hyper-story.js): thirteen level names, quotes and "Next:" lines in every language,
// unlocks read from the code that gates them, the level-up toast, the first-steps guide (each step glows at its button,
// waits when it cannot be played, can be dismissed, is kept in the save), the charter picker and the help entry.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { load } = require('./harness');

const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
function start(t, opts = {}) {
  const h = load({ seed: 5, ...opts });
  t.after(() => h.dom.window.close());
  if (opts.guide) h.dom.window.__TUBES_TUT__ = true;
  h.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e9;S.nextFail=S.nextEvent=1e9;compute()");
  return h;
}
const raw = (s) => /hyper_story\.|hyper_badges\.|\{[a-z]+\}|undefined|NaN/.test(s);

for (const lang of ['en', 'ja']) {
  test(`${lang}: every level's name, quote, unlocks, toast and Next line render, as do the guide, picker and help`, (t) => {
    const { ev, errors } = start(t, lang === 'en' ? {} : { lang });
    const L = J(ev, 'hsLevels()');
    assert.equal(L.length, 13);
    assert.equal(ev('LV_X.find(x=>x.on()).levels===hsLevels()&&lvInfo(0)===hsLevels()[0]'), true, 'the ladder tells the story');
    assert.equal(new Set(L.map((l) => l.n)).size, 13, 'thirteen different names');
    for (const l of L) for (const s of [l.n, l.q, l.unlock]) { assert.ok(s && s.length > 2, `empty in ${lang}`); assert.ok(!raw(s), `${lang}: ${s}`); }
    for (let lv = 1; lv <= 13; lv++) {
      for (const s of [ev(`lvToast(${lv})`), ev(`lvTitle(${lv})`), ev(`lvEyebrow(${lv})`), ev(`lvNext(lvInfo(${lv}),true)`)]) assert.ok(!raw(s), `${lang} level ${lv}: ${s}`);
    }
    for (let i = 0; i < 7; i++) assert.ok(!raw(ev(`HS_GUIDE[${i}].t()`)), `${lang} guide step ${i}`);
    assert.ok(!raw(ev('charterDesc(CHARTERS.hyper)')));
    assert.ok(!raw(ev("HELP_G().map(x=>x.join(' ')).join(' ')")));
    if (lang === 'en') {
      assert.equal(L[0].n, 'Rack Under the Stairs');
      assert.equal(L[12].n, 'Weather System');
      assert.match(ev('charterDesc(CHARTERS.hyper)'), /never sell it.*Cloud Nine: regions on 5 continents.*10\.0 Tbps between regions/);
      assert.match(ev("HELP_G().find(x=>x[0]==='Hyperscaler')[1]"), /never sell it.*Cloud Nine the win/);
    }
    assert.deepEqual(errors, []);
  });
}

test('the unlocks and the Next line come from the code that gates them', (t) => {
  const { ev, errors } = start(t);
  const L = J(ev, 'hsLevels()');
  assert.match(L[0].unlock, /a free Rack Shack at home, room for 2 regions, Server Barn regions/);
  assert.match(L[3].unlock, /room for 4 regions.*Compute Campus regions.*AI labs as tenants/);
  // And the trouble the director lets in at each level (38-hyper-director.js, HS_DIR_LV).
  assert.match(L[1].unlock, /heatwaves and energy crunches, and botnets/);
  assert.match(L[2].unlock, /rival clouds, AI labs asking for training runs, and launch days for your game studios/);
  assert.match(L[3].unlock, /cloud-sized outages, regulators, and whole-region failures \(once you run two regions\)/);
  assert.doesNotMatch(L[0].unlock, /rival|regulators|outages|failures/);
  assert.match(L[2].unlock, /solar farms with batteries/);
  assert.match(L[4].unlock, /your own substation/);
  assert.match(L[7].unlock, /Gigawatt Gulch regions/);
  assert.match(L[8].unlock, /small modular reactor.*your own subsea cables|your own subsea cables.*small modular reactor/);
  assert.equal(L[12].unlock, 'nothing new but the view: Cloud Nine is up to you');
  // The Next line asks what lvNeed asks: peak, live regions, continents.
  assert.equal(ev('lvNext(lvInfo(1),true)'), 'Next: Partly Cloudy, at a 150 Gbps peak with 1 live region. It brings room for 3 regions, leased colo cages (a region in two weeks), a second availability zone per region, enterprises lifting and shifting, game studios, heatwaves and energy crunches, and botnets.');
  // The middle steps (38-hyper-zones.js): a third zone at level 5.
  assert.match(L[4].unlock, /a third availability zone per region/);
  assert.match(ev('lvNext(lvInfo(4),true)'), /^Next: Fog Computing, at a 2\.00 Tbps peak with 3 live regions on 2 continents\./);
  assert.equal(ev('lvNext(null)'), 'Top of the sky. Only Cloud Nine is higher.');
  // A balance pass that moves a gate moves the story with it.
  ev('HS_T[2].lv=5;HS_LV_PK[4]=7000;HS_LVS=null');
  assert.doesNotMatch(ev('hsLevels()[3].unlock'), /Compute Campus/);
  assert.match(ev('hsLevels()[4].unlock'), /Compute Campus regions/);
  assert.match(ev('lvNext(lvInfo(4),true)'), /at a 7\.00 Tbps peak/);
  // The card and the Deals tab read the same ladder.
  ev('HS_T[2].lv=4;HS_LV_PK[4]=2000;HS_LVS=null');
  assert.match(ev('lvlCard()'), /Cloud level 1 of 13.*Rack Under the Stairs/s);
  assert.match(ev('dlLvl()'), /Cloud level 1: Rack Under the Stairs/);
  assert.deepEqual(errors, []);
});

test('the first-steps guide: each step glows at its button, waits when it cannot be played and ends with a toast', (t) => {
  const { ev, errors } = start(t, { guide: true });
  const step = () => ev('(()=>{const g=hsGuideStep();return g?HS_GUIDE.indexOf(g):hsGdNow()})()');
  const glow = () => ev("(()=>{const e=document.querySelector('.coach-glow');return e?(e.id||e.dataset.act||e.dataset.chg):''})()");
  assert.equal(ev('S.tut'), null, 'the classic tutorial is skipped');
  assert.equal(ev('S.hs.guide'), 0);
  ev('renderAll()');
  assert.equal(ev("$('coach').hidden"), false);
  assert.match(ev("$('coach').textContent"), /Step 1 of 7.*Launch in Germany/);
  // Launch at home: the button in the Cloud tab glows once the city is open.
  ev("selectCity(S.home);UI.tab='cust';renderAll()");
  assert.equal(glow(), 'hsLaunch');
  ev("ACT.hsLaunch({cc:'DE'});renderAll()");
  assert.equal(step(), 1);
  assert.match(ev("$('coach').textContent"), /front door/);
  ev("UI.tab='up';renderAll()");
  assert.equal(glow(), 'buyTransit');
  ev("ACT.buyTransit({city:S.home,net:'cog',tier:1});renderAll()");
  assert.equal(step(), 2);
  assert.ok(['sp1', 'phoneSpeed'].includes(glow()), glow());
  ev('S.day=5;renderAll()');
  // No tenant has called yet: that step waits, and the second region shows meanwhile.
  assert.equal(ev("S.offers.some(o=>o.type==='cloud')"), false);
  assert.equal(step(), 4);
  const c = ev('hsGdRgAt()');
  assert.ok(c && c !== 'fra');
  assert.match(ev("$('coach').textContent"), /Build a second one, a Server Barn for \$400k/);
  assert.match(ev("$('coach').innerHTML"), /data-act="focusCity"/, 'a Show me button opens the city');
  ev("S.offers.push(hsOffer('startup',S.home,5));renderAll()");
  assert.equal(step(), 3);
  ev("ACT.leftTab({t:'deals'});renderAll()");
  assert.equal(ev("(()=>{const e=document.querySelector('.coach-glow');return e?e.dataset.act:''})()"), 'accept');
  ev("ACT.accept({id:S.offers.find(o=>o.type==='cloud').id});renderAll()");
  assert.equal(step(), 4);
  ev(`ACT.buildPop({city:'${c}'});UI.via=null;UI.route=null;openLinkModal(S.home,'${c}');ACT.buildLink({tier:3});closeModal();selectCity('${c}');UI.tab='cust';renderAll()`);
  assert.equal(glow(), 'hsRegion');
  ev(`ACT.hsRegion({city:'${c}'});renderAll()`);
  assert.equal(ev('hsRgN()'), 2);
  // The replica and the drill wait for the region to open: the coach hides meanwhile.
  assert.equal(step(), -2);
  assert.equal(ev("$('coach').hidden"), true);
  ev(`S.hs.rg['${c}'].ready=S.day;compute();selectCity(S.home);UI.tab='cust';renderAll()`);
  assert.equal(step(), 5);
  assert.equal(glow(), 'hsReplica');
  ev(`ACT.hsReplica({city:S.home,v:'${c}'});compute();renderAll()`);
  assert.equal(step(), 6);
  assert.equal(glow(), 'hsDrill');
  ev('ACT.hsDrill({city:S.home});renderAll()');
  assert.equal(ev('S.hs.guide'), null, 'all done');
  assert.equal(ev("$('coach').hidden"), true);
  assert.match(ev("$('toasts').textContent"), /That’s the whole cloud/);
  assert.equal(ev("localStorage.getItem('sot-tut-hs')"), '1');
  assert.deepEqual(errors, []);
});

test('the guide can be dismissed, never blocks, is remembered in the save and only starts once per browser', (t) => {
  const { ev, errors, dom } = start(t, { guide: true });
  ev('renderAll()');
  assert.match(ev("$('coach').innerHTML"), /data-act="hsGuideSkip"/);
  // It never blocks: the player may do anything, in any order.
  ev("ACT.hsLaunch({cc:'FR'});renderAll()");
  assert.equal(ev("S.hs.cc.FR?1:0"), 1);
  // Kept in the save, junk repaired.
  ev('S.hs.guide=1');
  const s = ev('JSON.stringify(S)');
  assert.equal(J(ev, `(()=>{const r=parseSave(${lit(s)});return migrate(r.s).hs.guide;})()`), 1);
  for (const [junk, want] of [[-1, null], [1e9, null], ['3', null], [2.5, null], [127, 127], [null, null]]) {
    const o = JSON.parse(s); o.hs.guide = junk;
    assert.equal(J(ev, `migrate(${JSON.stringify(o)}).hs.guide`), want, `guide ${junk}`);
  }
  const old = JSON.parse(s); delete old.hs.guide;
  assert.equal(J(ev, `migrate(${JSON.stringify(old)}).hs.guide`), null, 'an older save loads without it');
  ev('ACT.hsGuideSkip({})');
  assert.equal(ev('S.hs.guide'), null);
  assert.equal(ev("$('coach').hidden"), true);
  assert.equal(ev("localStorage.getItem('sot-tut-hs')"), '1');
  ev("ACT.start({});ACT.charter({k:'hyper'});renderAll()");
  assert.equal(ev('S.hs.guide'), null, 'this browser has seen it');
  // Seeded tests skip it unless they ask, as they skip the tutorial.
  dom.window.__TUBES_TUT__ = false;
  ev("localStorage.removeItem('sot-tut-hs');ACT.start({});ACT.charter({k:'hyper'})");
  assert.equal(ev('S.hs.guide'), null);
  // A classic game never has it.
  ev("ACT.start({});ACT.charter({k:'global'})");
  assert.equal(ev('hsGuideOn()'), false);
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-super-stall ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #475: a supercluster leg whose path is over its latency limit moves its data (the links look full) but none of it
// counts. The run's row in the Cloud tab and the region pair in the NOC said "12.8T of 12.8T" and nothing else, so the
// run looked healthy while it stalled. Both now say the leg is stalled, how slow its path is against the limit, and
// which way it goes.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)},day:-30});`;
// Regions in Frankfurt, Dubai and Abu Dhabi. Dubai and Abu Dhabi (123 km apart) are joined only through Muscat, as in
// the reporter's save; a lab's supercluster runs Dubai–Frankfurt and Abu Dhabi–Dubai.
function cloud(t, direct) {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=12;S.nextFail=S.nextEvent=1e9;S.rules=makeRules('freeze');for(const c of ['dxb','auh','mct'])ACT.buildPop({city:c});for(const c in S.pops)S.pops[c].rgen=RG_TOP;" +
    "for(const c of ['fra','dxb','auh'])S.hs.rg[c]={t:3,ready:0,mw:200};for(const c in S.hs.rg)hsPwMk(c).cap=hsTown(c)+5000;S.links=[];" +
    wave('w1', 'dxb', 'mct', 5) + wave('w2', 'auh', 'mct', 5) + wave('w3', 'dxb', 'fra', 5) + (direct ? wave('w4', 'auh', 'dxb', 5) : '') +
    "compute();hsDay(S.day);hsClTake({id:'lab1',n:'Bigger Model Inc.',cl:1,legs:[['dxb','fra'],['auh','dxb']],a:'dxb',b:'fra',g:6400,wk:4,tb:1,fee:1e7,exp:S.day+20});compute()");
  return h;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
const leg = "S.hs.jobs.find(j=>j.a==='auh')";
const text = (ev, html) => ev(`(()=>{const d=document.createElement('div');d.innerHTML=${html};return d.textContent})()`);

test('#475 a stalled supercluster leg says so in its run row and in the NOC, with its path and limit', (t) => {
  const { ev, errors } = cloud(t, false);
  const x = J(ev, `R.hs.jobs[${leg}.id]`);
  assert.ok(x.got > 0, 'the leg moves data');
  assert.ok(x.ms > ev(`${leg}.lim`), 'over its limit through Muscat: ' + x.ms);
  // A day goes by: nothing counts.
  ev(`hsTrafficDay(S.day)`);
  assert.equal(ev(`${leg}.done`), 0);
  const row = text(ev, `hsRunRow(${leg},'auh')`);
  assert.match(row, /Stalled/);
  assert.match(row, /Abu Dhabi → Muscat → Dubai/);
  assert.match(row, new RegExp(`${ev(`${leg}.lim`)} ms`));
  const noc = text(ev, 'hnocPairSection(hnocPairs())');
  assert.match(noc, /Abu Dhabi ⇄ Dubai[\s\S]*stalled/i);
  assert.ok(ev("hnocPairSection(hnocPairs())").includes('hnoc-bad'), 'the pair is marked red');
  assert.deepEqual(errors, []);
});

})();
