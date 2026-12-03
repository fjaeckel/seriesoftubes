// Hyperscaler mode: regions, zones, demand, the AI rivals, ops and its screens. (part 3 of 4)
// One block per area, each in a function of its own so their names never clash.

// ─── hyper-ai-levels ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// From level 7 a Hyperscaler's levels also ask for AI on its own backbone: the peak of AI traffic between regions
// (training runs and the data lake, S.hs.apk). Levels already reached are kept.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('levels 7 to 13 need AI traffic between regions at peak, shown on the level card; reached levels stay', () => {
  const { ev, errors } = load({ seed: 3 });
  ev("ACT.start({});ACT.charter({k:'hyper'});compute()");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(HS_LV_AI)')), [0, 0, 0, 0, 0, 0, 1000, 2000, 3500, 5000, 7000, 9000, 12000]);
  // Everything else a level 7 asks for, but no AI between regions: still level 6.
  ev("S.stats.peak=HS_LV_PK[6];HS_LVX.places=()=>HS_LV_RG[6];HS_LVX.regions=()=>HS_LV_CT[6];S.hs.apk=0");
  assert.equal(ev('custLevel()'), 6);
  ev('S.hs.apk=1000');
  assert.equal(ev('custLevel()'), 7, 'a Tbps of AI between regions makes level 7');
  // The card says what the next level asks.
  ev('S.lvl=7');
  const items = JSON.parse(ev('JSON.stringify(lvlItems())'));
  const ai = items.find((x) => /AI between regions/.test(x.l));
  assert.ok(ai && ai.max === 2000, 'the AI bar on the level card');
  assert.match(ev('hsLvNext(lvInfo(7))'), /2\.00 Tbps of AI traffic between your regions at peak/);
  // A level reached is never taken away (the day only ever raises S.lvl).
  ev('S.lvl=9;S.hs.apk=0;dayTick()');
  assert.equal(ev('S.lvl'), 9);
  // The peak is recorded day by day and kept in saves.
  ev('R.hs.aiw=4321;S.hs.apk=0;for(const f of CX_DAY)f(S.day)');
  assert.equal(ev('S.hs.apk'), 4321);
  ev('const t=JSON.parse(JSON.stringify(S));S=sanitize(t)');
  assert.equal(ev('S.hs.apk'), 4321);
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-core ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler charter, phase 1 (37-hyper.js): signing, launching in countries, regions built and grown without
// going dark, front doors and the edge stack, the haul from region to front door over your own backbone (and what is
// lost when it is full), quality from the real path latency, cloud tenants as the only customers, saves, and the Cloud
// tab and charter card on a phone and on a desktop.
// These mechanics tests pin each country's users to its main city (one user zone); zones have their own test
// (hyperscaler-4.test.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { load } = require('./harness');

// A Hyperscaler in Frankfurt with plenty of cash; its home country launched and a transit port at home.
function start(opts = {}) {
  const page = load({ seed: 5, ...opts });
  page.ev("ACT.start({});ACT.charter({k:'hyper'});HS_ZC.s=S;for(const k of ['DE','FR','NL','GB','US','BE'])if(ccInfo(k))HS_ZC.m.set(k,[[ccInfo(k).main,1]]);S.cash=1e9;ACT.hsLaunch({cc:'DE'});ACT.buyTransit({city:S.home,net:'cog',tier:1});compute()");
  return page;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
// A POP in city c with transit, linked to Frankfurt by a link of tier t.
const door = (c, t = 1) => `ACT.buildPop({city:'${c}'});UI.via=null;UI.route=null;openLinkModal(S.home,'${c}');ACT.buildLink({tier:${t}});closeModal();ACT.buyTransit({city:'${c}',net:'cog',tier:1});`;
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;

test('signing the charter starts a Hyperscaler: a free Rack Shack at home, its own goals, no homes and no tutorial', () => {
  const { ev, errors } = load({ seed: 5 });
  ev("ACT.start({});UI.tutLater=true;ACT.charter({k:'hyper'})");
  assert.equal(ev('charter()'), 'hyper');
  assert.deepEqual(J(ev, 'S.hs.rg'), { fra: { t: 0, ready: 0, mw: 5 } });
  assert.deepEqual(J(ev, 'S.hs.cc'), {});
  assert.equal(ev('goals()===HYPER_GOALS'), true);
  assert.equal(ev('S.tut==null'), true, 'the classic tutorial (broadband first) does not start');
  ev("ACT.launchBB({city:S.home})");
  assert.equal(ev('S.pops[S.home].bb'), null, 'a Hyperscaler sells no home broadband');
  assert.match(ev('charterCard()'), /Cloud Nine/);
  assert.match(ev('charterCard()'), /Launch in Germany/, 'the card says what to do first');
  assert.deepEqual(errors, []);
});

test('launching costs once, brings the first users, and refuses where nobody is online', () => {
  const { ev, errors } = load({ seed: 5 });
  ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e6");
  const cash = ev('S.cash'), lic = ev("hsLic('DE')");
  ev("ACT.hsLaunch({cc:'DE'})");
  assert.equal(ev('S.cash'), cash - lic + 10000, 'the launch costs its licence, and the first goal pays');
  assert.ok(near(ev('S.hs.cc.DE.d'), ev("hsPot('DE')*HS_START")));
  ev("ACT.hsLaunch({cc:'DE'})");
  assert.equal(ev('S.cash'), cash - lic + 10000, 'twice is once');
  const cn = ev("CITIES.find(c=>c.cn).cc");
  ev(`ACT.hsLaunch({cc:'${cn}'})`);
  assert.equal(ev(`!!S.hs.cc['${cn}']`), false);
  assert.ok(ev('S.done.hs_launch!==undefined'));
  assert.deepEqual(errors, []);
});

test('users need a front door: a POP with a way out that the backbone joins to a region', () => {
  const { ev, errors } = start();
  const d = ev('S.hs.cc.DE.d');
  assert.equal(ev('R.hs.cc.DE.v'), 'fra');
  assert.ok(near(ev('R.served'), d));
  assert.ok(near(ev("hsQ(R,'DE')"), 1), 'served in full, next door');
  assert.ok(near(ev('R.rev.eyeballs'), d * ev('HS_RATE')));
  ev('S.transit=[];compute()');
  assert.equal(ev('R.hs.cc.DE.v'), null, 'no way out, no front door');
  assert.equal(ev('R.served'), 0);
  assert.equal(ev("hsQ(R,'DE')"), 0);
  assert.ok(near(ev('R.hs.short'), d));
  // An island POP with transit is no front door for regions it is not joined to.
  ev("ACT.buyTransit({city:S.home,net:'cog',tier:1});ACT.buildPop({city:'ams'});ACT.buyTransit({city:'ams',net:'cog',tier:1});ACT.hsLaunch({cc:'NL'});compute()");
  assert.equal(ev('R.hs.cc.NL.v'), 'fra', 'Dutch users enter where the cloud is reachable');
  ev(door('ams').replace("ACT.buildPop({city:'ams'});", '') + 'compute()');
  assert.equal(ev('R.hs.cc.NL.v'), 'ams', 'once linked, the nearest front door takes them');
  assert.deepEqual(errors, []);
});

test('the haul: users far from the region ride the backbone, and lose what it cannot carry', () => {
  const { ev, errors } = start();
  ev(door('ams', 1) + "ACT.hsLaunch({cc:'NL'});S.hs.cc.NL.d=40;compute()");
  const o = J(ev, 'R.hs.cc.NL');
  assert.equal(o.v, 'ams');
  assert.equal(o.home, 'fra');
  assert.ok(near(o.want, 40), 'everything dynamic is hauled from Frankfurt');
  assert.ok(near(o.got, 40));
  assert.ok(near(ev('R.hs.door.ams.got'), 40));
  const link = ev("S.links[0].id");
  assert.ok(ev(`R.load['${link}']`) >= 40 - 1e-6, 'the haul is on the link');
  // More than the link carries: the rest is lost, and quality shows it.
  const cap = ev('capOf(S.links[0])');
  ev(`S.hs.cc.NL.d=${cap + 60};compute()`);
  const o2 = J(ev, 'R.hs.cc.NL');
  assert.ok(o2.got <= cap + 1e-6 && o2.got < o2.want - 50, `got ${o2.got} of ${o2.want}`);
  assert.ok(ev("hsQ(R,'NL')") < 0.9);
  assert.match(ev('hsCard()'), /Backbone to Amsterdam full/);
  // Cut the link: Amsterdam is no front door for Frankfurt any more, and the users come home the long way.
  ev("S.links[0].cut=S.day+5;compute()");
  assert.equal(ev('R.hs.cc.NL.v'), 'fra');
  assert.deepEqual(errors, []);
});

test('quality comes from the path latency, front door to region, and the edge stack halves what users feel', () => {
  const { ev, errors } = start();
  ev(door('ams') + "ACT.buildPop({city:'nyc'});UI.via=null;openLinkModal('ams','nyc');ACT.buildLink({tier:1});closeModal();ACT.buyTransit({city:'nyc',net:'cog',tier:1});ACT.hsLaunch({cc:'US'});S.hs.cc.US.d=20;compute()");
  const o = J(ev, 'R.hs.cc.US');
  assert.equal(o.v, 'nyc');
  assert.equal(o.home, 'fra');
  // The real path: Frankfurt, Amsterdam, then across the Atlantic; its latency, not the great-circle distance.
  const path = ev("S.links.reduce((a,l)=>a+linkLat(l),0)"), acc = ev("hsAcc('nyc',ccInfo('US').main)");
  const part = o.parts.find((p) => p[3] === 'fra');
  assert.ok(near(part[2], path + acc, 1e-6), `latency ${part[2]} = backbone ${path} + the users' own way in ${acc}`);
  assert.ok(path > ev("kmBetween('fra','nyc')") / 200, 'the path is longer than the crow flies');
  const q0 = ev("hsQ(R,'US')");
  assert.ok(q0 < 1 && q0 > 0.5, 'across the Atlantic feels slower: ' + q0);
  assert.ok(near(ev("hsQ(R,'DE')"), 1), 'next door does not');
  ev("ACT.hsEdge({city:'nyc'});compute()");
  assert.ok(ev("hsQ(R,'US')") > q0, 'the edge stack makes the far region feel nearer');
  // A US region removes the Atlantic from the path.
  ev("S.hs.rg.nyc={t:1,ready:0,mw:20};compute()");
  assert.equal(ev('R.hs.cc.US.home'), 'nyc');
  assert.ok(near(ev("hsQ(R,'US')"), 1));
  assert.deepEqual(errors, []);
});

test('regions: big metros only, capped by level, built for months, grown without going dark', () => {
  const { ev, errors } = start();
  const cash = ev('S.cash');
  ev("ACT.hsRegion({city:S.home})");
  assert.equal(ev('S.cash'), cash - ev('HS_T[1].cost'));
  assert.equal(ev('S.hs.rg.fra.up.t'), 1);
  ev("S.hs.cc.DE.d=300;compute()");
  assert.ok(near(ev('R.hs.rg.fra.load'), 300), 'the Rack Shack serves while the Barn goes up');
  ev("S.day=S.hs.rg.fra.up.ready-1;dayTick()");
  assert.equal(ev('S.hs.rg.fra.t'), 1);
  assert.equal(ev('S.hs.rg.fra.mw'), 20);
  // A second region: the level allows two at level 1; a third waits for level 2.
  ev(door('ams') + door('par') + "ACT.hsRegion({city:'ams'})");
  assert.equal(ev('S.hs.rg.ams.t'), 1);
  ev("ACT.hsRegion({city:'par'})");
  assert.equal(ev('!!S.hs.rg.par'), false);
  ev("S.lvl=2;ACT.hsRegion({city:'par'})");
  assert.equal(ev('!!S.hs.rg.par'), true);
  // Gigawatt Gulch needs level 8; small towns are no region metros.
  ev("S.hs.rg.fra.t=2;ACT.hsRegion({city:S.home})");
  assert.equal(ev('!!S.hs.rg.fra.up'), false);
  const town = ev("CITIES.filter(c=>!c.cn&&!c.off&&c.cc==='DE'&&!hsSite(c.id)).sort((a,b)=>a.P-b.P)[0].id");
  ev(`S.lvl=13;ACT.buildPop({city:'${town}'});ACT.hsRegion({city:'${town}'})`);
  assert.equal(ev(`!!S.hs.rg['${town}']`), false);
  // A level counts live regions (not ones still being built) and continents with one.
  ev("for(const c in S.pops)S.pops[c].down=0;S.hs.rg.ams.ready=S.day");
  assert.equal(ev('lvPlaces()'), 2);
  assert.equal(ev('lvRegions()'), 1);
  assert.deepEqual(errors, []);
});

test('tenants are the only customers: cloud bundles, a compute slot each, traffic from their region', () => {
  const { ev, errors } = start();
  ev("S.lvl=5;for(let i=0;i<40;i++)spawnOffer()");
  const kinds = J(ev, '[...new Set(S.offers.map(o=>o.type))]');
  assert.deepEqual(kinds, ['cloud']);
  assert.ok(ev('S.offers.every(o=>o.p.length&&o.p.every(id=>own(CLOUD_PRODUCTS,id))&&own(CLOUD_TENANTS,o.ck))'));
  ev("S.offers=S.offers.slice(0,1);const o=S.offers[0];o.city=S.home;o.bw=20;ACT.accept({id:o.id});compute()");
  const b = J(ev, 'S.biz[0]');
  assert.equal(b.type, 'cloud');
  assert.equal(b.rg, 'fra');
  assert.ok(Array.isArray(b.p) && b.p.length);
  assert.ok(ev('R.hs.ten[S.biz[0].id].want') > 0, 'its traffic is placed in the region');
  assert.ok(ev('R.hs.rg.fra.load') > ev('S.hs.cc.DE.d'));
  const q = ev('hsTenQ(R,S.biz[0])');
  assert.ok(q > 0 && q <= 1);
  assert.ok(ev('R.rev.business') > 0);
  assert.match(ev("cityPanel(S.home)"), /Customers based here/);
  // The Rack Shack has four compute slots: a fifth tenant waits.
  ev("for(let i=0;i<3;i++){const b=JSON.parse(JSON.stringify(S.biz[0]));b.id='t'+i;S.biz.push(b);}S.offers=[];for(let i=0;i<20&&!S.offers.length;i++)spawnOffer()");
  assert.equal(ev('S.offers.length'), 0, 'no slot, no caller');
  ev("S.offers.push(hsOffer('startup',S.home,5));ACT.accept({id:S.offers[0].id})");
  assert.equal(ev("S.biz.length"), 4);
  assert.deepEqual(errors, []);
});

test('a tenant served in full but losing patience says why: a promise the sales desk made, or the internet out of reach (#528)', () => {
  const { ev, errors } = start();
  ev("S.offers.push(Object.assign(hsOffer('startup',S.home,5),{id:'t1'}));ACT.accept({id:'t1'});const b=S.biz.find(b=>b.id==='t1');b.since=S.day-30;b.reqs=['gen'];compute();dayTick()");
  const b = "S.biz.find(b=>b.id==='t1')";
  assert.ok(ev(`bizSf(${b})>=0.95`), 'served in full');
  assert.ok(ev(`${b}.mood<100`), 'yet the unmet promise costs happiness');
  assert.match(ev(`bizWhy(${b}).join(' ')`), new RegExp(ev("REQS.gen.l").slice(0, 20)), 'and the row says which promise');
  ev(`${b}.reqs=[];R.reach=0.5`);
  assert.match(ev(`bizWhy(${b}).join(' ')`), /whole internet/, 'reach counts against tenants too, so it is named');
  assert.deepEqual(errors, []);
});

test('saves: junk repaired, S.hs and tenants only in the charter, a round trip through parseSave and migrate', () => {
  const { ev, errors } = start();
  ev("S.offers.push(hsOffer('game',S.home,20));ACT.accept({id:S.offers[0].id});ACT.hsEdge({city:S.home});compute()");
  const s = J(ev, 'S');
  const back = J(ev, `(()=>{const r=parseSave(${lit(JSON.stringify(s))});return migrate(r.s);})()`);
  assert.deepEqual(back.hs, s.hs);
  assert.deepEqual(back.biz.map((b) => [b.type, b.p, b.ck, b.rg]), s.biz.map((b) => [b.type, b.p, b.ck, b.rg]));
  const junk = { ...s, hs: { cc: { DE: { d: 'x', since: null }, XX: { d: 5 }, US: 7 }, rg: { fra: { t: 99, ready: 'soon', up: { t: 1 } }, zzz: { t: 1 }, nyc: { t: 1, ready: 0 } }, edge: { fra: 1, nyc: 1, zzz: 1 }, t1: 'no', won: -4 },
    biz: s.biz.map((b) => ({ ...b, p: ['vm', 'teleporter', 'vm', 7], ck: 'pirates', rg: 'atlantis' })) };
  const m = J(ev, `migrate(${JSON.stringify(junk)})`);
  assert.deepEqual(Object.keys(m.hs.cc), ['DE']);
  assert.equal(m.hs.cc.DE.d, 1);
  assert.deepEqual(m.hs.rg, { fra: { t: 3, ready: 0, mw: 200 } });
  assert.deepEqual(m.hs.edge, { fra: 1 });
  assert.deepEqual([m.hs.t1, m.hs.won], [0, 0]);
  assert.deepEqual(m.biz[0].p, ['vm']);
  assert.equal(m.biz[0].ck, 'startup');
  assert.equal(m.biz[0].rg, undefined);
  assert.equal(ev(`(()=>{const x=migrate(${lit({ ...junk, hs: 'nonsense' })});return JSON.stringify(x.hs.rg)})()`), '{"fra":{"t":0,"ready":0,"mw":5}}');
  // Outside the charter there is no S.hs and no cloud tenant.
  const g = J(ev, `migrate(${JSON.stringify({ ...s, charter: 'global' })})`);
  assert.equal(g.hs, undefined);
  assert.equal(g.biz.filter((b) => b.type === 'cloud').length, 0);
  ev(`S=migrate(${JSON.stringify(s)});compute();for(let i=0;i<3;i++)dayTick()`);
  assert.equal(ev('charter()'), 'hyper');
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-deals ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler among players (89-fedplay-hyper.js, docs/FEDERATION-PROTOCOL.md §5.1 rates.edge/rates.onramp, §5.3
// edge/onramp, §10.10): its published policy (open, free PNIs, never transit), the edge node in a home ISP's network and
// the cloud on-ramp, both computed by each side from published terms with the buyer reporting what crossed; computer-run
// stand-ins for solo games; saves repaired. Two real games share one fake relay node and a virtual clock: each publishes
// what it signs, the other reads it, as two players' games do.
const test = require('node:test');
const assert = require('node:assert/strict');
const { advanceUntil, fedPage, joinGame, settle, until, Net, URL1, NOW, rec, rid, key, asn, box, sealRec } = require('./helpers/fed');
const { load } = require('./harness');

const DAY = 86400;
const CLOUD = ['state', 'ix2', 'cloud'];
const json = (p, x) => JSON.parse(p.ev(`JSON.stringify(${x})`));

// One relay node both games use: what either puts, both read after a reconnect (as a relay forwards records).
async function relay(net, n, ...ps) {
  // What each game queued has reached the node first.
  for (let i = 0; i < 40 && !ps.every((p) => p.ev('S.fed.out.length===0')); i++) { net.advance(500); await settle(10); }
  n.feed = n.puts.filter((r) => ['announce', 'offer', 'accept', 'decline'].includes(r.kind)).map((r) => ({ rec: r, rcpt: [] }));
  for (const ws of [...n.socks]) ws.drop();
  await settle(10);
  for (let i = 0; i < 40 && !ps.every((p) => p.ev("fedStatus().state==='connected'")); i++) { net.advance(2500); await settle(10); }
  assert.ok(ps.every((p) => p.ev("fedStatus().state==='connected'")), 'both reconnected');
  await settle(20);
}
// Two joined games on one node: a Hyperscaler in Frankfurt (a region at home, users in Germany, transit) and a classic
// home ISP in Frankfurt and Amsterdam with broadband, an exchange port and transit.
async function pair({ feats = CLOUD } = {}) {
  const net = new Net(), n = net.node(URL1, { feats });
  const H = fedPage({ net, seed: 7 }), I = fedPage({ net, seed: 9 });
  assert.equal(await joinGame(H, URL1, "ACT.start({});ACT.charter({k:'hyper'})"), null);
  assert.equal(await joinGame(I), null);
  H.ev("S.fed.joined-=100;S.cash=1e9;ACT.hsLaunch({cc:'DE'});ACT.buyTransit({city:'fra',net:'cog',tier:1});S.hs.cc.DE.d=200;compute()");
  I.ev("S.fed.joined-=100;S.cash=1e8;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buildPop({city:'ams'});ACT.launchBB({city:'ams'});ACT.buyTransit({city:'ams',net:'cog',tier:1});S.pops.fra.bb.d=400;compute()");
  for (const p of [H, I]) assert.ok(await advanceUntil(p, () => p.ev('!!(S.fedp&&S.fedp.mine.length)'), { step: 1000, max: 60000 }), 'announced');
  return { net, n, H, I, kH: H.ev('S.fed.key.pub'), kI: I.ev('S.fed.key.pub') };
}
// Both games know each other from their newest announces.
async function meet(net, n, H, I) {
  await relay(net, n, H, I);
  for (const p of [H, I]) { await p.ev('fedPlayRefresh()'); await settle(10); }
  assert.ok(H.ev('S.fedn.nets.length===1') && I.ev('S.fedn.nets.length===1'), 'each sees the other');
  for (const p of [H, I]) p.ev('compute()');
}
// Announces again after terms changed, waits until it went out.
async function announce(p) { await p.ev('fedAnnounceMaybe(true)'); await settle(10); }

test('two players: a Hyperscaler and a home ISP peer, place an edge node and sell an on-ramp; both compute the same deals, traffic moves in both games, usage is reported', async () => {
  const { net, n, H, I, kH, kI } = await pair();
  // The Hyperscaler's published policy: open, free PNIs on 10G and 100G ports, on-ramps into its region, never transit;
  // a balanced mix, so a ratio-minded network takes it.
  const hb = json(H, 'S.fedp.mine[0].body');
  assert.equal(hb.policy, 'open');
  assert.deepEqual(hb.rates.pni, { setup: 0, ports: [{ mbps: 10000, monthly: 0 }, { mbps: 100000, monthly: 0 }], term: 365 });
  assert.equal(hb.rates.transit, undefined);
  assert.equal(hb.auto.transit, 'decline');
  assert.equal(hb.auto.peering, 'auto');
  assert.deepEqual(hb.rates.onramp.at, ['fra']);
  assert.equal(hb.auto.onramp, 'auto');
  assert.ok(hb.mix.content < 500 && hb.mix.eyeball < 500, 'not a one-way content network');
  // The home ISP hosts edge nodes: a fee per node, two per city at most, automatically.
  net.advance(1000);
  await I.ev("fedTermsApply({pol:'selective',cond:{minMbps:0,maxRatio:300,minShared:0,rpki:false,tier1:false,ai:true},rates:{edge:{monthly:400,cap:2,term:90}},auto:{peering:'auto',edge:'auto'}})");
  await settle(10);
  const ib = json(I, 'S.fedp.mine[0].body');
  assert.deepEqual(ib.rates.edge, { at: ['ams', 'fra'], monthly: 400, cap: 2, term: 90 }, 'the cities it sells broadband in');
  assert.equal(ib.auto.edge, 'auto');
  await meet(net, n, H, I);
  // Ratio-minded: the ISP's selective policy (3:1 at most) takes the Hyperscaler's traffic.
  assert.ok(I.ev(`fedPair(fedNetOf('${kH}')).mbps`) > 0, 'traffic between them');
  assert.deepEqual(json(I, `fedCondMiss(S.fedp.cond,fedMeFor(fedNetOf('${kH}')))`), []);
  assert.deepEqual(json(H, `fedCondMiss(FEDN.ann.get('${kI}').rec.body.cond,fedMeFor(fedNetOf('${kI}')))`), []);

  // The ISP's sheet in the Hyperscaler's game, on a phone: its edge card and the request, first when opened for it.
  H.ev('innerWidth=360;innerHeight=640');
  await H.ev(`ACT.fpNet({key:'${kI}',at:'fra',deal:'edge'})`);
  assert.match(H.ev("$('modal').textContent"), /Edge nodes in Amsterdam, Frankfurt: \$400 a node a month, up to 2 per city/);
  assert.equal(H.ev("document.querySelector('#modal .fp-ask').dataset.deal"), 'edge');
  assert.equal(H.ev("[...document.querySelectorAll('#modal .btns')].every(b=>b.querySelectorAll('button').length<=2)"), true);
  H.ev('closeModal()');
  // Peering over a PNI in Frankfurt, asked by the ISP: the Hyperscaler peers automatically.
  assert.equal(await I.ev(`fedRequest('${kH}','peering',{via:'pni',at:'fra'})`), null);
  // An edge node in the ISP's Frankfurt: the Hyperscaler asks on the ISP's card.
  const eo = json(H, `fedOffer('${kI}','edge',{at:'fra',nodes:1})`);
  assert.deepEqual(eo.miss, []);
  assert.deepEqual(eo.terms, { at: 'fra', nodes: 1, monthly: 400, term: 90 });
  assert.deepEqual(json(H, `fedOffer('${kI}','edge',{at:'fra',nodes:3}).miss.map(x=>x.l)`), ['cap']);
  assert.equal(await H.ev(`fedRequest('${kI}','edge',{at:'fra',nodes:1})`), null);
  // An on-ramp into the Hyperscaler's Frankfurt region, bought by the ISP.
  assert.deepEqual(json(I, `fedOffer('${kH}','onramp',{at:'fra',mbps:10000}).terms`), { at: 'fra', mbps: 10000, monthly: 2500, term: 90 });
  assert.equal(await I.ev(`fedRequest('${kH}','onramp',{at:'fra',mbps:10000})`), null);
  await relay(net, n, H, I);
  for (const p of [H, I]) assert.ok(await advanceUntil(p, () => p.ev("S.fed.deals.filter(d=>d.st==='run').length===3"), { step: 500, max: 20000 }), 'three deals running');
  // Both games hold the same three deals with the same terms, start and end; each books its own side.
  const dH = json(H, 'S.fed.deals.map(d=>({id:d.id,deal:d.deal,role:d.role,st:d.st,start:d.start,end:d.end,terms:d.terms}))');
  const dI = json(I, 'S.fed.deals.map(d=>({id:d.id,deal:d.deal,role:d.role,st:d.st,start:d.start,end:d.end,terms:d.terms}))');
  for (const k of ['peering', 'edge', 'onramp']) {
    const a = dH.find((d) => d.deal === k), b = dI.find((d) => d.deal === k);
    assert.ok(a && b, k + ' in both games');
    assert.equal(a.id, b.id); assert.equal(a.st, 'run'); assert.equal(b.st, 'run');
    assert.equal(a.start, b.start); assert.equal(a.end, b.end); assert.deepEqual(a.terms, b.terms);
  }
  assert.equal(dH.find((d) => d.deal === 'edge').role, 'buy'); assert.equal(dI.find((d) => d.deal === 'edge').role, 'sell');
  assert.equal(dH.find((d) => d.deal === 'onramp').role, 'sell'); assert.equal(dI.find((d) => d.deal === 'onramp').role, 'buy');
  const edge = dH.find((d) => d.deal === 'edge').id, ramp = dH.find((d) => d.deal === 'onramp').id;
  assert.equal(edge.length > 0, true);

  // The host's game: the node is a rank-0 exit for the Hyperscaler's network, and the static share of what its customers
  // ask of it leaves there, off transit.
  I.ev("S.biz.push({id:'R1',name:'Sock On-Ramp',type:'onramp',city:'ams',city2:'fra',bw:5,rate:200,mood:80,since:S.day,reqs:[]});fedDealsOn(S,fedNow());compute()");
  const hNet = I.ev(`fedNetOf('${kH}').id`);
  assert.ok(I.ev(`R.useCache['fed:${edge}']`) > 0, 'the edge node serves in the host\'s game');
  assert.ok(I.ev(`R.useCache['fed:${edge}']`) <= I.ev(`R.demTo['${hNet}']`) * 0.25 + 1e-6, 'never more than the static quarter');
  assert.equal(I.ev('R.rev.fed'), 400 + I.ev("hsfRampPrem(S.fed.deals.find(d=>d.deal==='onramp'))"), 'the host earns its node fee (and the on-ramp premium)');
  assert.ok(I.ev(`R.usePni['fed:${ramp}']`) >= 0);
  assert.equal(I.ev('R.cost.fed'), 2500, 'the ISP pays its on-ramp port');
  assert.ok(I.ev(`hsfRampPrem(S.fed.deals.find(d=>d.deal==='onramp'))`) > 0, 'its on-ramp customer to Frankfurt pays a cloud premium');
  // The Hyperscaler's game: users behind the ISP get their static share at the node; the deal costs, the on-ramp earns.
  H.ev('fedDealsOn(S,fedNow());compute()');
  assert.ok(H.ev(`R.hs.fe['${edge}']`) > 0, 'the node serves the ISP\'s users in the Hyperscaler\'s game');
  assert.ok(H.ev('R.hs.cc.DE.nd') > 0);
  // Users behind the ISP (its share of Germany, from its eyeball mix) reach the Hyperscaler over the PNI, off transit, in
  // both games.
  const peer = dH.find((d) => d.deal === 'peering').id;
  assert.ok(H.ev(`hsfPlayers().get('DE').length`) === 1);
  assert.ok(H.ev(`R.usePni['fed:${peer}:fra']`) > 0, 'the Hyperscaler sends the ISP\'s users their traffic over the PNI');
  assert.ok(I.ev(`R.usePni['fed:${peer}:fra']`) > 0, 'the ISP\'s customers reach the Hyperscaler over the PNI');
  assert.equal(H.ev('R.cost.fed'), 400);
  assert.equal(H.ev('R.rev.fed'), 2500);
  // Indirect Connect tenants in the ISP's cities count as reached through its on-ramp.
  assert.equal(H.ev("hsfRamp('ams')"), true);
  assert.equal(H.ev("hsfRamp('lon')"), false);
  H.ev("S.biz.push({id:'T1',name:'Federated Sock Wholesalers plc',type:'cloud',ck:'ent',p:['pc'],city:'ams',bw:5,rate:200,mood:80,since:S.day,reqs:[]});compute()");
  const withRamp = H.ev("hsNeedQ(R,S.biz.find(b=>b.id==='T1'),'pc')");
  H.ev("S.fed.deals.find(d=>d.deal==='onramp').on=false;compute()");
  const without = H.ev("hsNeedQ(R,S.biz.find(b=>b.id==='T1'),'pc')");
  H.ev("S.fed.deals.find(d=>d.deal==='onramp').on=true;S.biz=S.biz.filter(b=>b.id!=='T1');compute()");
  assert.ok(withRamp > without, 'an Indirect Connect tenant in Amsterdam is better served with the ISP\'s on-ramp');

  // Usage: each buyer reports what crossed in its stats; the seller keeps it as the deal's rep.
  const sI = json(I, 'FED.hooks.stats({tier1:false})'), sH = json(H, 'FED.hooks.stats({tier1:false})');
  assert.ok(sI.traffic.find((x) => x.key === kH).in >= 5000, 'the ISP reports its on-ramp traffic');
  assert.ok(sH.traffic.find((x) => x.key === kI).in > 0, 'the Hyperscaler reports what its node served');
  H.ev(`fedDealsTick(S,fedNow(),new Set(),new Set(),new Map([['${kI}',${JSON.stringify(sI)}]]))`);
  I.ev(`fedDealsTick(S,fedNow(),new Set(),new Set(),new Map([['${kH}',${JSON.stringify(sH)}]]))`);
  const rp = H.ev("S.fed.deals.find(d=>d.deal==='onramp').rep");
  assert.ok(rp >= 5000 && rp <= 10000, 'what the buyer reported, never past the port');
  assert.ok(I.ev("S.fed.deals.find(d=>d.deal==='edge').rep") > 0);
  assert.ok(I.ev("S.fed.deals.find(d=>d.deal==='edge').rep") <= 100000, 'never past the node');
  // The ISP's own enterprise customers now call for circuits into the Hyperscaler's cloud.
  I.ev('S.offers=[];for(let i=0;i<60;i++){S.day++;hsfRampDay();}');
  const calls = json(I, "S.offers.filter(o=>o.type==='onramp')");
  assert.ok(calls.length >= 1 && calls.length <= 3, 'a few calls, never a flood');
  assert.ok(calls.every((o) => o.city2 === 'fra' && o.bw <= 10 && o.name.includes(H.ev('S.name'))));
  // The deal rows say it, on a phone.
  I.ev(`innerWidth=360;innerHeight=640;UI.fpSel={};fedNetModal('${kH}')`);
  assert.match(I.ev("$('modal').textContent"), /They report/);
  assert.match(I.ev("$('modal').textContent"), /On-ramps into Frankfurt/);
  I.ev('closeModal()');
  assert.deepEqual(H.errors, []);
  assert.deepEqual(I.errors, []);
});

test('a Hyperscaler never sells transit: no card, the editor says so, a transit request is declined on arrival even on a forged basis', async () => {
  const { net, n, H, I, kH, kI } = await pair();
  await meet(net, n, H, I);
  // The buyer's side: nothing to ask for.
  assert.deepEqual(json(I, `fedOffer('${kH}','transit',{at:'fra'}).miss.map(x=>x.l)`), ['declines']);
  // The editor: no transit section to switch on, a line instead; turning it on does nothing.
  H.ev("innerWidth=360;innerHeight=640;UI.fpDraft=null;fedTermsModal()");
  assert.match(H.ev("$('modal').textContent"), /never sells transit/);
  assert.equal(H.ev("[...document.querySelectorAll('#modal select')].some(s=>JSON.parse(s.dataset.args).f==='tr.on')"), false);
  assert.equal(H.ev("[...document.querySelectorAll('#modal select')].some(s=>JSON.parse(s.dataset.args).f==='a.transit')"), false);
  H.ev("fedTermsEdit('tr.on','1');closeModal()");
  assert.equal(H.ev('!!UI.fpDraft.rates.transit'), false);
  H.ev('UI.fpDraft=null');
  // A forged request: its own last announce hacked to sell transit automatically, an offer on exactly that card.
  H.ev("S.fedp.mine[0].body.rates.transit={perGbps:100,commit:[],term:30};S.fedp.mine[0].body.auto.transit='auto'");
  const mine = json(H, 'S.fedp.mine[0]');
  I.ev(`FEDN.ann.get('${kH}').rec.body.rates.transit={perGbps:100,commit:[],term:30}`);
  const before = n.puts.length;
  // Signed by the ISP's game, as a modified client would.
  const body = { to: kH, deal: 'transit', basis: mine.id, terms: { mbps: 1000, perGbps: 100, term: 30, at: ['fra'] } };
  I.w.__b = body;
  const r = await I.ev('fedSignMine("offer",__b,S.fed).then(r=>{fedQueue(r,S.fed);return 1;})');
  assert.equal(r, 1);
  await relay(net, n, H, I);
  for (let i = 0; i < 20; i++) { net.advance(500); await settle(10); }
  assert.equal(H.ev("S.fed.deals.some(d=>d.deal==='transit')"), false, 'no transit deal in the Hyperscaler\'s game');
  assert.equal(H.ev("S.fedp.rq.some(q=>q.rec.body.deal==='transit')"), false, 'not even waiting for review');
  assert.ok(n.puts.slice(before).some((x) => x.kind === 'decline' && x.key === kH), 'declined, so the asker is not left waiting');
  // Buying transit from a player is fine.
  await I.ev("fedTermsApply({pol:'open',rates:{transit:{perGbps:500,commit:[],term:30}},auto:{transit:'auto'}})");
  await settle(10); net.advance(1000);
  await meet(net, n, H, I);
  assert.deepEqual(json(H, `fedOffer('${kI}','transit',{at:'fra',mbps:1000}).miss`), []);
  assert.deepEqual(H.errors, []);
});

// ---------- solo: computer-run stand-ins ----------
function solo() {
  const p = load({ seed: 5 });
  p.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e9;ACT.hsLaunch({cc:'DE'});ACT.buyTransit({city:S.home,net:'cog',tier:1});S.hs.cc.DE.d=100;compute()");
  return p;
}
test('solo: computer-run home ISPs host edge nodes on fixed terms; the users behind them get their static share there', () => {
  const { ev, errors } = solo();
  const hosts = JSON.parse(ev("JSON.stringify(hsfNpcHosts('fra'))"));
  assert.ok(hosts.length >= 2, 'the country\'s home ISPs, biggest first');
  const [net, w] = hosts[0];
  const cash = ev('S.cash');
  ev(`ACT.hsfNpcEdge({city:'fra',net:'${net}'})`);
  assert.equal(ev('S.cash'), cash - ev('HSF_NPC_MO'), 'the first month up front');
  assert.equal(ev('S.hs.ne.length'), 1);
  ev('compute()');
  assert.equal(ev('R.hs.cc.DE.nd'), 0, 'not before it is racked');
  ev(`S.day=S.hs.ne[0].ready;compute()`);
  const d = ev('S.hs.cc.DE.d'), nd = ev('R.hs.cc.DE.nd');
  assert.ok(Math.abs(nd - Math.min(d * w * ev('HS_EDGE'), ev('HSF_EDGE_G'))) < 1e-6, 'the static quarter of the users behind that ISP');
  assert.ok(Math.abs(ev(`R.hs.fe['npc:fra|${net}']`) - nd) < 1e-9);
  assert.equal(ev("hsQ(R,'DE')"), 1, 'served in full');
  assert.equal(ev('R.cost.cloud') - ev('HS_T[0].mo'), ev('HSF_NPC_MO'), 'a month per node on the Cost Exploder');
  // At most two per city and ISP; launch first; only the country's own ISPs.
  ev(`ACT.hsfNpcEdge({city:'fra',net:'${net}'});ACT.hsfNpcEdge({city:'fra',net:'${net}'})`);
  assert.equal(ev('S.hs.ne.length'), 2);
  ev("ACT.hsfNpcEdge({city:'ams',net:'kpn'})");
  assert.equal(ev('S.hs.ne.length'), 2, 'no users in the Netherlands yet');
  ev("ACT.hsfNpcEdge({city:'fra',net:'cog'})");
  assert.equal(ev('S.hs.ne.length'), 2, 'a transit carrier is no home ISP');
  ev(`ACT.hsfNpcEdgeOff({city:'fra',net:'${net}'})`);
  assert.equal(ev('S.hs.ne.length'), 1);
  // A player host is never dearer: a published fee is capped at the computer-run price.
  assert.equal(ev('fedRatesClean({edge:{monthly:99999,cap:4,term:90}}).edge.monthly'), ev('HSF_NPC_MO'));
  assert.deepEqual(errors, []);
});

test('saves: edge nodes and cloud terms repaired, unknown deal kinds dropped, classic games untouched', () => {
  const { ev, errors } = solo();
  const net = JSON.parse(ev("JSON.stringify(hsfNpcHosts('fra'))"))[0][0];
  ev(`ACT.hsfNpcEdge({city:'fra',net:'${net}'})`);
  const fix = (patch) => JSON.parse(ev(`(()=>{const s=JSON.parse(JSON.stringify(S));${patch};migrate(s);return JSON.stringify({ne:s.hs.ne,fedp:s.fedp});})()`));
  assert.deepEqual(fix('').ne, [{ c: 'fra', net, ready: ev('S.hs.ne[0].ready') }], 'a round trip keeps it');
  assert.deepEqual(fix("delete s.hs.ne").ne, [], 'older saves get none');
  assert.deepEqual(fix("s.hs.ne='junk'").ne, []);
  const junk = fix(`s.hs.ne=[null,{c:'zzz',net:'${net}'},{c:'fra',net:'cog'},{c:'fra',net:'nope'},{c:'fra',net:'${net}',ready:'x'},{c:'fra',net:'${net}',ready:5},{c:'fra',net:'${net}',ready:6}]`).ne;
  assert.deepEqual(junk, [{ c: 'fra', net, ready: 0 }, { c: 'fra', net, ready: 5 }], 'bad cities, carriers, unknown networks dropped; at most two per city');
  // Published terms from a save: junk cards dropped, a Hyperscaler's transit gone.
  const t = fix("s.fedp={pol:'open',rates:{transit:{perGbps:5,commit:[],term:30},edge:{monthly:-1,cap:99,term:90},onramp:{ports:'x',term:90}},auto:{transit:'auto',edge:'maybe'}}").fedp;
  assert.equal(t.rates.transit, undefined); assert.equal(t.auto.transit, 'decline');
  assert.equal(t.rates.edge, undefined); assert.equal(t.rates.onramp, undefined);
  // Deals: a running edge deal with bad terms is dropped, an unknown kind (from a newer game) is ignored.
  const D = { id: 'A'.repeat(43), key: key('alice').pub, start: 1, end: 2, role: 'buy', st: 'run' };
  assert.equal(ev(`fedDealClean(${JSON.stringify({ ...D, deal: 'merger', terms: {} })})`), null);
  assert.equal(ev(`fedDealClean(${JSON.stringify({ ...D, deal: 'edge', terms: { at: 'fra', nodes: 99, monthly: 1, term: 90 } })})`), null);
  assert.equal(ev(`fedDealClean(${JSON.stringify({ ...D, deal: 'onramp', terms: { at: 'fra', mbps: 10000, monthly: 1, term: 90 } })}).deal`), 'onramp');
  // A classic game: no Hyperscaler state, no edge or on-ramp terms.
  const c = load({ seed: 5 });
  c.ev("ACT.start({});ACT.charter({k:'global'});fedP();compute()");
  assert.equal(c.ev("'hs' in S||'hs' in R"), false);
  assert.equal(c.ev('!!S.fedp.rates.edge||!!S.fedp.rates.onramp'), false);
  assert.equal(c.ev('S.fedp.auto.transit'), 'review', 'a classic network still sells transit if it wants');
  assert.deepEqual(errors, []);
  assert.deepEqual(c.errors, []);
});
})();

// ─── hyper-freeze ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Launch freezes, phase 6 (38-hyper-freeze.js): a game studio tenant announces a launch ahead, its traffic spikes for
// two or three days, the network is frozen from the day before (every FREEZE_ACTS action refuses, the intern's too);
// served at least 90% the studio is delighted, less is a funny disaster; saves; the card's banner on a phone and desktop.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { load } = require('./harness');

// The director (38-hyper-director.js) lets these systems in at their level, once introduced, with budget to spend: a
// test of the system itself starts with all three.
const DIR = 'Object.assign(S.hs.dir,{b:9,i:Object.fromEntries(Object.keys(HS_DIR_INTRO).map(k=>[k,0]))});';
// A Hyperscaler at home in Frankfurt with a Server Barn (1.5 Tbps) and transit there; a game studio tenant signed a month ago.
function net(t, seed = 7) {
  const h = load({ seed });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;ACT.buildPop({city:'par'});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;ACT.buyTransit({city:S.home,net:'cog',tier:4});S.hs.rg.fra.t=1;S.offers=[];" +
    "(()=>{const o=hsOffer('game','fra',40);o.id='g1';S.offers.push(o);ACT.accept({id:'g1'});const b=S.biz.find(b=>b.id==='g1');b.since=S.day-30;b.mood=60})();" + DIR + "compute()");
  return h;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
const announce = (ev) => { ev('S.hs.lfn=S.day;S.log=[];hsLfDay(S.day)'); return J(ev, 'S.hs.lf'); };
// The launch days, one by one, as the day does them: routing, then the day's step.
const launch = (ev) => ev('for(S.day=S.hs.lf.from;S.hs.lf;S.day++){compute();hsLfDay(S.day)}');

test('a launch is announced ahead; the network freezes from the day before: every frozen action refuses', (t) => {
  const { ev, errors } = net(t);
  const L = announce(ev);
  assert.equal(L.id, 'g1');
  const d = ev('S.day');
  assert.ok(L.from - d >= 10 && L.from - d <= 14, 'ten days to two weeks ahead');
  assert.ok(L.until - L.from >= 2 && L.until - L.from <= 3, 'two or three days');
  assert.ok(L.f >= 3 && L.f <= 5);
  assert.match(ev('JSON.stringify(S.log)'), /nobody load-tested it/);
  assert.equal(ev('chFrozen()'), null, 'not yet frozen');
  assert.match(ev('hsCard()'), /🚀 .* launches .*Change freeze/);
  // The day before: frozen. Building, buying, the edge stack, the resale desk all refuse; the intern goes through ACT too.
  ev('S.day=S.hs.lf.from-1;S.log=[]');
  assert.match(ev('chFrozen().show'), /the launch of /);
  const pops = ev('Object.keys(S.pops).length'), cash = ev('S.cash');
  ev("ACT.buildPop({city:'lon'});ACT.hsEdge({city:'fra'});ACT.hsRegion({city:'par'});ACT.buyTransit({city:'par',net:'cog',tier:1})");
  assert.equal(ev('Object.keys(S.pops).length'), pops);
  assert.equal(ev("!!S.hs.edge.fra||!!S.hs.rg.par||S.transit.some(x=>x.city==='par')"), false);
  assert.equal(ev('S.cash'), cash);
  assert.match(ev('JSON.stringify(S.log)'), /Change freeze for the launch of/);
  assert.ok(ev("['buildPop','hsEdge','hsRegion','hsReplica','hsPath','hsrTake','addPair'].every(k=>FREEZE_ACTS.includes(k))"));
  assert.match(ev('hsCard()'), /🧊/);
  // Things that do not touch the network still work.
  ev("S.offers.push(Object.assign(hsOffer('startup','fra',5),{id:'s1'}));ACT.decline({id:'s1'})");
  assert.equal(ev("S.offers.some(o=>o.id==='s1')"), false);
  assert.deepEqual(errors, []);
});

test('saves keep a launch; junk is repaired; the banner on a phone and a desktop', (t) => {
  const { ev, dom, errors } = net(t);
  announce(ev);
  const s = J(ev, 'S');
  const back = J(ev, `(()=>{const r=parseSave(${lit(JSON.stringify(s))});return migrate(r.s);})()`);
  assert.deepEqual([back.hs.lf, back.hs.lfn], [s.hs.lf, s.hs.lfn]);
  const old = { ...s, hs: { ...s.hs } };
  delete old.hs.lf; delete old.hs.lfn;
  const o = J(ev, `migrate(${JSON.stringify(old)}).hs`);
  assert.deepEqual([o.lf, o.lfn], [undefined, s.day + 60]);
  const junk = { ...s, hs: { ...s.hs, lf: { id: 'g1', g: 99, from: 'x', until: 99, f: 'big', q: -1, k: 'z' }, lfn: 'later' } };
  const m = J(ev, `migrate(${JSON.stringify(junk)}).hs`);
  assert.deepEqual(m.lf, { id: 'g1', g: 7, ann: 0, from: 0, until: 5, f: 3, q: 0, k: 0 });
  assert.equal(m.lfn, 0);
  assert.equal(ev(`migrate(${JSON.stringify({ ...s, hs: { ...s.hs, lf: { id: 'nobody', from: 3, until: 5 } } })}).hs.lf===undefined`), true, 'a launch of a tenant that is gone');
  ev(`S=migrate(${JSON.stringify(junk)});compute();for(let i=0;i<3;i++)dayTick()`);
  ev(`S=migrate(${JSON.stringify(s)});compute()`);
  for (const w of [1280, 360]) {
    ev(`window.innerWidth=${w};S.day=S.hs.lf.from-3;renderAll()`);
    assert.match(dom.window.document.body.textContent, /launches .* Change freeze/);
    ev('S.day=S.hs.lf.from-1;renderAll()');
    assert.match(dom.window.document.body.textContent, /Change freeze for the launch of/);
  }
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-many-regions ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A Hyperscaler may build regions past the comfortable line (hsRgMax, it only costs more to run), so a save keeps
// every region it has, with its availability zones and their extras: none dropped after the 40th (#522).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('#522 a save with more than 40 regions loads all of them, and their zones', () => {
  const { ev, errors } = load();
  ev("ACT.start({});UI.tutLater=true;ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=12");
  // 45 metro regions (the home one included), each built and with one zone.
  ev(`(()=>{const cs=Object.keys(HS_SITES).filter(c=>c!==S.home&&hsMetro(c)).slice(0,44);
    for(const c of cs){if(!S.pops[c])ACT.buildPop({city:c});closeModal();S.hs.rg[c]={t:1,ready:0,mw:HS_T[1].mw};}
    for(const c of Object.keys(S.hs.rg)){S.hs.az[c]=[{t:0,r:0}];S.hs.azo[c]=1;}})()`);
  const n = ev('Object.keys(S.hs.rg).length');
  assert.ok(n > 40, `the save holds ${n} regions`);
  const azN = ev('Object.keys(S.hs.az).length');
  ev('S=migrate(parseSave(JSON.stringify(S)).s)');
  assert.equal(ev('Object.keys(S.hs.rg).length'), n, 'every region loads');
  assert.equal(ev('Object.keys(S.hs.az).length'), azN, 'and every region keeps its zones');
  assert.equal(ev('Object.keys(S.hs.azo).length'), azN, 'and their extras');
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-noc ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler in the NOC dashboard and on the map (94-dashboard/62-hyper-noc.js, 96-map/87-hyper-layer.js).
// The Cloud tab exists only in this charter: countries worst first, regions with load, power and backlog, region pairs
// with replication and training got against wanted and failover readiness (green when the replica has room and the
// backbone can carry it), hauls got against wanted. Its buttons are sorted into the NOC window's lists. The map layer
// draws rings, region badges, the glow between regions, the backlog's dashed glow and ⚡/📣 marks in 2D (the same frame
// from kept pictures as from fresh ones) and on the card (a recording stand-in), and nothing in a classic game.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');
const { KIT, problems } = require('./helpers/map-2d-kit');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)}});`;
function net(t) {
  const h = load({ seed: 13 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;for(const c of ['par','ams','lon'])ACT.buildPop({city:c});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;for(const c of ['fra','par','ams','lon'])ACT.buyTransit({city:c,net:'cog',tier:3});" +
    "S.hs.rg.fra={t:1,ready:0,mw:20};S.hs.rg.par={t:0,ready:0,mw:5};S.hs.rg.ams={t:0,ready:0,mw:5};S.hs.cc.DE={d:300,since:0};S.hs.cc.FR={d:200,since:0};S.hs.cc.GB={d:150,since:0};S.hs.rep.fra='ams';S.links=[];" +
    wave('fp', 'fra', 'par', 3) + wave('fa', 'fra', 'ams', 3) + wave('ap', 'ams', 'par', 3) + wave('al', 'ams', 'lon', 2) +
    "S.hs.jobs.push({id:'job0',n:'Overfit and Sons',a:'fra',b:'par',g:800,tb:1e5,done:0,due:S.day+40,fee:1e6,start:S.day});" +
    "S.hs.prot.par={until:S.day+40,kind:'delay',g:1,on:'rg'};S.hs.lag['par>fra']=70;compute();hsDay(S.day);S.log=[]");
  return h;
}
const sizes = [[360, 740, 'portrait'], [740, 360, 'landscape'], [1280, 800, 'desktop']];

test('the NOC dashboard has a Cloud tab in this charter only', (t) => {
  const { ev, dom, errors } = net(t);
  const doc = dom.window.document;
  for (const [w, h, name] of sizes) {
    ev(`innerWidth=${w};innerHeight=${h};$('dash').hidden=false;UI.dtab='overview';UI._dh=null;renderDash()`);
    const tabs = [...doc.querySelectorAll('#dashCard .dtabs button')].map((b) => JSON.parse(b.dataset.args).k);
    assert.equal(tabs[1], 'cloud', `right after the overview (${name})`);
    ev("ACT.dashTab({k:'cloud'})");
    const card = doc.getElementById('dashCard'), txt = card.textContent;
    assert.match(txt, /Countries[\s\S]*Regions[\s\S]*Region pairs[\s\S]*Hauls to front doors/);
    // Countries worst first.
    const qs = [...card.querySelectorAll('#hnocCc .lpct')].map((b) => parseInt(b.textContent, 10));
    assert.equal(qs.length, 3);
    assert.deepEqual(qs, qs.slice().sort((a, b) => a - b), 'worst served first');
    // Regions: load, power, backlog; the protest flagged.
    assert.match(card.querySelector('#hnocRg').textContent, /Paris[\s\S]*MW of a \d+ MW grid[\s\S]*Protest/);
    // Pairs: replication, training and failover readiness, green or red as hsFailInfo says.
    const pr = card.querySelector('#hnocPr').textContent;
    assert.match(pr, /Frankfurt → Amsterdam: .* of /);
    assert.match(pr, /1 AI run: .* of /);
    assert.match(pr, /Backlog/i);
    const ok = ev("hsFailInfo('fra','ams').ok");
    assert.match(pr, ok ? /Frankfurt → Amsterdam: failover ready/ : /Frankfurt → Amsterdam would not hold/);
    assert.equal(!!card.querySelector('#hnocPr .tag.open'), ev("Object.keys(R.hs.rep).some(a=>hsFailInfo(a,R.hs.rep[a].b).ok)"));
    // Hauls got against wanted, from R.hs.hl.
    assert.ok(ev('Object.keys(R.hs.hl).length') > 0);
    assert.match(card.querySelector('#hnocHl').textContent, / → .* of /);
    assert.equal(ev("[...document.querySelectorAll('#dashCard .btns')].every(b=>b.querySelectorAll('button').length<=2)"), true, `rows of two at most (${name})`);
  }
  // Sorting, paging and a row's tap.
  ev("ACT.hsNocSort({k:'name'})");
  assert.deepEqual([...doc.querySelectorAll('#hnocCc .nm')].map((n) => n.firstChild.textContent.trim()), ['France', 'Germany', 'United Kingdom']);
  ev("ACT.hsNocSort({k:'name'})");
  assert.equal(doc.querySelector('#hnocCc .nm').firstChild.textContent.trim(), 'United Kingdom', 'a second tap turns it round');
  ev("ACT.hsNocMore({k:'hscc'});ACT.hsNocSort({k:'zz'});ACT.hsNocMore({k:'zz'})");
  ev("ACT.hsNocGo({city:'par'})");
  assert.equal(ev("$('dash').hidden"), true);
  assert.equal(ev('UI.sel.id+UI.tab'), 'parcust', 'its Cloud tab');
  // Every button the tab draws is on one of the NOC window's lists.
  const seen = JSON.parse(ev("(()=>{$('dash').hidden=false;UI.dtab='cloud';UI._dh=null;renderDash();return JSON.stringify([...new Set([...document.querySelectorAll('#dashCard [data-act]')].map(e=>e.dataset.act))])})()"));
  const lists = JSON.parse(ev('JSON.stringify([...NOC_LOCAL,...NOC_GO])'));
  assert.deepEqual(seen.filter((x) => !lists.includes(x)), []);
  assert.deepEqual(errors, []);
});

test('the map layer draws in 2D, from kept pictures as from fresh ones, and on the card', (t) => {
  const { ev, errors } = net(t);
  ev("UI.started=true;UI.pitched=true;UI.speed=0;window.__T=100000;Object.defineProperty(performance,'now',{value:()=>__T,configurable:true});mapGl(false);");
  ev(KIT);
  ev("const C=CITY.fra;cam.x=C.x;cam.y=C.y;cam.z=1.4;");
  const M = JSON.parse(ev('(()=>{const M=hmapGet(mapLinks(S.day));return JSON.stringify({cc:M.cc.length,rg:M.rg.map(x=>x.c),mk:M.mk.map(x=>x.c+x.k),glow:M.glow.length,lag:M.lag.length+M.lagG.length})})()'));
  assert.equal(M.cc, 3, 'a ring per country');
  assert.deepEqual(M.rg, ['ams', 'fra', 'par'], 'a badge per region');
  assert.ok(M.mk.includes('parprot'), 'the protest is marked');
  assert.ok(M.glow > 0, 'replication and training glow along the tubes they use');
  assert.ok(M.lag > 0, 'the backlog has its dashed glow');
  for (const [w, h] of sizes) {
    ev(`innerWidth=${w};innerHeight=${h};`);
    const f = JSON.parse(ev('JSON.stringify(__M2D.frame(__T+=16))'));
    assert.ok(f.some((s) => /stroke\(\) .*rgba\(150,110,255/.test(s)), 'the glow is stroked');
    assert.ok(f.some((s) => /setLineDash\(\[10,8\]\)/.test(s)), 'the backlog is dashed');
    const iGlow = f.findIndex((s) => /rgba\(150,110,255/.test(s)), iTube = f.findIndex((s) => /stroke\(\) .*#1E2640/.test(s));
    assert.ok(iGlow < iTube, 'under the tubes');
    // A frame from kept pictures is call for call the frame from fresh ones.
    const p = problems(JSON.parse(ev('JSON.stringify(__M2D.pair(__T))')), `${w}px`);
    assert.deepEqual(p, []);
  }
  // Geometry is worked out once per routing and day, not per frame.
  ev('window.__hm=HMAP.glow;draw(__T+=16);draw(__T+=16)');
  assert.equal(ev('window.__hm===HMAP.glow'), true);
  ev('compute();draw(__T+=16)');
  assert.equal(ev('window.__hm===HMAP.glow'), false);
  // On the card: a recording stand-in for WebGL2.
  ev(`(()=>{const calls=[];const gl=new Proxy({calls},{get(t,k){if(k in t)return t[k];if(typeof k==='string'&&/^[A-Z_0-9]+$/.test(k))return k;return (...a)=>{calls.push(k);return {};};}});
    const c=document.getElementById('mapgl'),f=document.getElementById('mapfx');const P=()=>({p:{},u:{}}),B=()=>({v:{},b:{}});const fx=document.createElement('canvas').getContext('2d');
    Object.assign(GLX,{want:true,dead:false,gl,c,f,fx,line:P(),pk:P(),fill:P(),fan:P(),ell:P(),land:{},circ:P(),tex:{},lv:B(),hv:B(),pv:B(),cb:B(),wv:B(),dv:B(),cl:B(),empty:{},key:[],gpu:'stub'});
    GLS.prog=P();GLS.vao={};GLS.buf={};GLS.tex={};GLS.size=4096;SPRS.clear();GLS.shx=GLS.shy=GLS.shh=0;})()`);
  ev('GLX.gl.calls.length=0;draw(__T+=16)');
  assert.equal(ev('glOn()&&!GLX.dead'), true, 'still on the card');
  assert.ok(ev('HMAP.glN') > 0, 'the glow went into a buffer');
  const calls = JSON.parse(ev('JSON.stringify(GLX.gl.calls)'));
  assert.ok(calls.filter((c) => c === 'drawArraysInstanced').length > 0);
  const n0 = ev("GLX.gl.calls.filter(c=>c==='bufferData').length");
  ev('GLX.gl.calls.length=0;draw(__T+=16)');
  assert.ok(ev("GLX.gl.calls.filter(c=>c==='bufferData').length") < n0 + 1, 'the glow buffer is not built again every frame');
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-ops ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The NOC intern at a Hyperscaler (95-hyper-orders.js): five orders only a cloud sees (regions, waves for the backlog,
// failover drills, protests, zones after local outages), run through the player's own clicks within their budgets, never during a launch freeze;
// the classic order with nothing to do here hidden, and the classic game's orders untouched; the intern's cloud moods;
// saves; and the Ops sheet on a phone and a desktop.
// These mechanics tests pin each country's users to its main city (one user zone); zones have their own test
// (hyperscaler-4.test.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)},day:-30});`;
/* Regions in Frankfurt (home, a Server Barn: 1.5T), Paris and Amsterdam (Rack Shacks), transit at each, German users
   (1.4T, nearly filling Frankfurt) and French users; Frankfurt replicates to Amsterdam over a thin 10G wave. An intern
   with every order off, no cash floor and Change Freeze rules (no fat fingers, no outages). */
function cloud(t, seed = 7) {
  const h = load({ seed });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});HS_ZC.s=S;for(const k of ['DE','FR','NL','GB','US','BE'])if(ccInfo(k))HS_ZC.m.set(k,[[ccInfo(k).main,1]]);HS_LAKE[0]=99;S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;S.rules=makeRules('freeze');ACT.buildPop({city:'par'});ACT.buildPop({city:'ams'});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;for(const c of ['fra','par','ams'])ACT.buyTransit({city:c,net:'cog',tier:3});" +
    "S.hs.rg.fra={t:1,ready:0,mw:20};S.hs.rg.par={t:0,ready:0,mw:5};S.hs.rg.ams={t:0,ready:0,mw:5};S.hs.cc.DE={d:1400,since:0};S.hs.cc.FR={d:100,since:0};S.hs.rep.fra='ams';S.links=[];" +
    wave('fa', 'fra', 'ams', 0) + wave('fp', 'fra', 'par', 3) + wave('ap', 'ams', 'par', 3) +
    "S.hs.pw.fra=hsPwDef('fra');S.hs.pw.fra.cap=1000;compute();hsDay(S.day);ACT.opsHire({id:'kevin'});S.ops.floor=0;closeModal();S.log=[]");
  return h;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
const on = (ev, k, p = {}, cap) => ev(`S.ops.on.${k}=true;S.ops.p.${k}=${lit(p)};${cap === undefined ? '' : `S.ops.cap.${k}=${cap};`}`);
const shift = ev => ev('opsDay(S.day)');
const cash = ev => ev('S.cash');
const did = (ev, k) => J(ev, `(S.ops.log[0]||{r:[]}).r.filter(x=>x[0]===${lit(k)})`);

test('a cloud\'s intern has four orders of its own and no caches order; a classic game has none of them', (t) => {
  const { ev, errors } = cloud(t);
  const shown = J(ev, 'OPS.filter(d=>opsUse(d.k)).map(d=>d.k)');
  for (const k of ['hsrg', 'hswave', 'hsdrill', 'hsfund']) assert.ok(shown.includes(k), k);
  assert.ok(!shown.includes('caches'), 'a Hyperscaler has no eyeballs for free caches');
  assert.ok(ev("OPS_POP.includes('hsrg')"), 'the region order can be switched off per POP');
  const c = load({ seed: 3 });
  t.after(() => c.dom.window.close());
  c.ev("ACT.start({});S.cash=1e8;S.lvl=3;compute()");
  const classic = J(c.ev, 'OPS.filter(d=>opsUse(d.k)).map(d=>d.k)');
  assert.ok(classic.includes('caches'));
  for (const k of ['hsrg', 'hswave', 'hsdrill', 'hsfund']) assert.ok(!classic.includes(k), k + ' never shows in a classic game');
  // Switched on in a classic game by a bad save, they do nothing and draw no random numbers.
  c.ev("ACT.opsHire({id:'kevin'});S.ops.floor=0;S.rules=makeRules('freeze');for(const k of ['hsrg','hswave','hsdrill','hsfund'])S.ops.on[k]=true");
  assert.equal(c.ev("window.__n=0;window.__r=Math.random;Math.random=()=>{__n++;return __r()};const s=JSON.stringify([S.cash,S.links,S.pops]);opsDay(S.day);Math.random=__r;s===JSON.stringify([S.cash,S.links,S.pops])&&__n===0"), true);
  assert.deepEqual(errors, []); assert.deepEqual(c.errors, []);
});

test('waves: a region pair whose backlog grows gets the smallest wave that carries what was missing, through the same click', (t) => {
  const A = cloud(t), B = cloud(t);
  const x = J(A.ev, "R.hs.rep.fra");
  assert.equal(x.b, 'ams');
  assert.ok(x.base - x.got > 100, 'Frankfurt cannot send its copies to Amsterdam over 10G: ' + JSON.stringify(x));
  assert.ok(A.ev("S.hs.lag['fra>ams']") > 50, 'and the backlog has grown');
  on(A.ev, 'hswave', { tb: 50 });
  const q = J(A.ev, "hsOpsWaveQuote('fra','ams',(R.hs.rep.fra.base-R.hs.rep.fra.got+S.hs.lag['fra>ams']/TB_DAY/7)*opsAhead())");
  const n0 = A.ev('S.links.length'), a0 = cash(A.ev); shift(A.ev); const a1 = cash(A.ev);
  assert.equal(A.ev('S.links.length'), n0 + 1);
  const l = J(A.ev, 'S.links[S.links.length-1]');
  assert.equal(l.kind, 'wave'); assert.deepEqual([l.a, l.b].sort(), ['ams', 'fra']); assert.equal(l.tier, q.t);
  assert.ok(A.ev(`LT[${q.t}].g`) >= x.base - x.got, 'big enough for what replication missed');
  const b0 = cash(B.ev); B.ev(`UI.pending={a:'fra',b:'ams'};ACT.buildLink({tier:${q.t}})`); const b1 = cash(B.ev);
  assert.equal(a0 - a1, b0 - b1, 'the shift cost what the click costs');
  assert.deepEqual(did(A.ev, 'hswave').map(y => y[2]), [[`ams|fra ${A.ev(`LT[${q.t}].n`)}`]]);
  // The next evening the copies get through; and no second wave on the pair for a week anyway.
  A.ev('compute();hsDay(S.day)');
  assert.ok(A.ev('R.hs.rep.fra.got') > x.got);
  const n1 = A.ev('S.links.length'); shift(A.ev);
  assert.equal(A.ev('S.links.length'), n1);
  // Under the mark: nothing.
  const C = cloud(t);
  on(C.ev, 'hswave', { tb: 500 });
  C.ev("S.hs.lag['fra>ams']=100");
  const n2 = C.ev('S.links.length'); shift(C.ev);
  assert.equal(C.ev('S.links.length'), n2);
  for (const h of [A, B, C]) assert.deepEqual(h.errors, []);
});

test('zones: a region that met local outages gets another zone, one a shift, through the same click', (t) => {
  const { ev, errors } = cloud(t);
  on(ev, 'hsaz', { out: 2 });
  ev('S.hs.azo={par:1};compute()');
  let c0 = cash(ev); shift(ev);
  assert.equal(cash(ev), c0, 'one outage is under the mark');
  ev('S.hs.azo={par:3,ams:2};compute()');
  c0 = cash(ev); shift(ev);
  assert.equal(c0 - cash(ev), ev("hsAzCost('par')"), 'the worst first, one a shift');
  assert.equal(ev('S.hs.az.par.length'), 1);
  assert.equal(ev('S.hs.az.ams'), undefined);
  assert.deepEqual(did(ev, 'hsaz').map((x) => x[2]), [['par']]);
  assert.equal(ev('S.ops.addMo.hsaz'), ev("hsAzMo('par')"), 'its running cost is booked');
  // A moratorium or a full level stops it.
  ev("S.hs.law.mor.ams={a:S.day,f:S.day,u:S.day+100,m:0};S.lvl=2;compute()");
  c0 = cash(ev); shift(ev);
  assert.equal(cash(ev), c0);
  assert.deepEqual(errors, []);
});

test('a launch freeze: no order runs; the log and the mood say so', (t) => {
  const { ev, errors } = cloud(t);
  for (const k of ['hsrg', 'hswave', 'hsdrill', 'hsfund']) on(ev, k);
  ev("S.offers.push(hsOffer('game','fra',20));ACT.accept({id:S.offers[0].id});S.hs.lf={id:S.biz[0].id,g:0,ann:S.day,from:S.day,until:S.day+3,f:3,q:0,k:0};compute()");
  assert.ok(ev('!!chFrozen()'));
  const s = ev('JSON.stringify([S.cash,S.links.length,S.hs.rg,S.hs.dx])'); shift(ev);
  assert.equal(ev('JSON.stringify([S.cash,S.links.length,S.hs.rg,S.hs.dx])'), s);
  assert.deepEqual(J(ev, 'S.ops.log[0].r'), [['freeze', 1, []]]);
  assert.match(ev('opsMood()'), /Battle Royale with Cheese/);
  assert.deepEqual(errors, []);
});

test('saves: the orders\' settings and logs survive a round trip; junk is repaired', (t) => {
  const { ev, errors } = cloud(t);
  on(ev, 'hsrg', { at: 90, how: 'ask' }, 1e7); on(ev, 'hswave', { tb: 'lots' }); on(ev, 'hsdrill', { days: 180 }); on(ev, 'hsfund', { max: 1 }, 123);
  shift(ev);
  const back = J(ev, '(()=>{const r=parseSave(JSON.stringify(S));return migrate(r.s).ops;})()');
  assert.equal(back.on.hsrg, true);
  assert.deepEqual(back.p.hsrg, { at: 90, how: 'ask' });
  assert.equal(back.cap.hsrg, 1e7);
  assert.deepEqual(back.p.hswave, {}, 'junk setting dropped');
  assert.deepEqual(back.p.hsfund, {}, 'junk setting dropped');
  assert.equal(back.cap.hsfund, undefined, 'a budget not on the list goes back to the default');
  assert.deepEqual(back.log[0], J(ev, 'S.ops.log[0]'));
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-residency ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Data residency, phase 4 (38-hyper-residency.js): users of countries with data localisation laws are homed only in a
// region in their country, EU members' users only in an EU region; with none built they neither grow nor leave, and the
// card and Cloud tab say why; a failover never breaks the law; Very Sovereign Cloud signs, lives and leaves by it.
// These mechanics tests pin each country's users to its main city (one user zone) and keep the data lake out (it has
// its own test in hyperscaler-2.test.js); zones are tested in hyperscaler-4.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)}});`;
/* Frankfurt (home, a Rack Shack: 400G), London and Paris POPs with transit, Delhi too; waves between them all. */
function net(t) {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});HS_ZC.s=S;for(const k of ['DE','FR','NL','GB','US','BE','ES','IN'])if(ccInfo(k))HS_ZC.m.set(k,[[ccInfo(k).main,1]]);HS_LAKE[0]=99;S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;for(const c of ['par','lon','del'])ACT.buildPop({city:c});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;for(const c of ['fra','par','lon','del'])ACT.buyTransit({city:c,net:NETS.find(n=>n.price&&sellsAt(n,c)).id,tier:3});S.links=[];" +
    wave('fp', 'fra', 'par', 4) + wave('fl', 'fra', 'lon', 4) + wave('pl', 'par', 'lon', 4) + wave('fd', 'fra', 'del', 4) + 'compute();checkGoals();S.log=[]');
  return h;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
const homes = (ev, cc) => J(ev, `[...new Set((R.hs.cc[${lit(cc)}]||{parts:[]}).parts.filter(p=>p[3]).map(p=>p[3]))].sort()`);

test('the law: who is pinned where', (t) => {
  const { ev, errors } = net(t);
  assert.deepEqual(J(ev, "['IN','RU','ID','VN','SA','TR','NG','FR','DE','IE','GB','US','CH','NO'].map(hsResOf)"), ['cc', 'cc', 'cc', 'cc', 'cc', 'cc', 'cc', 'eu', 'eu', 'eu', '', '', '', '']);
  assert.equal(ev("hsResOk('FR','fra')"), true, 'any EU region for an EU member');
  assert.equal(ev("hsResOk('FR','del')"), false, 'Delhi is outside the EU and the countries it trusts');
  // #483: the EEA and countries with an EU adequacy decision are as good as the EU; the US is not.
  for (const c of ['lon', 'zrh', 'osl', 'tok', 'tor', 'jer']) assert.equal(ev(`hsResOk('FR','${c}')`), true, c);
  for (const c of ['nyc', 'sin', 'ist', 'del']) assert.equal(ev(`hsResOk('FR','${c}')`), false, c);
  assert.equal(ev("hsResOk('IN','fra')"), false);
  assert.equal(ev("hsResOk('GB','fra')&&hsResOk('US','del')"), true, 'no law, anywhere');
  assert.equal(ev("hsResSite('IN')"), true);
  assert.deepEqual(errors, []);
});

test('a failover never breaks the law: a replica outside the bloc leaves EU users without service', (t) => {
  const { ev, errors } = net(t);
  ev("S.hs.rg.par={t:1,ready:0,mw:20};S.hs.rg.del={t:1,ready:0,mw:20};S.hs.rep.par='del';S.hs.cc.FR={d:200,since:0};compute();hsDay(S.day)");
  assert.equal(ev('S.hs.cc.FR.home'), 'par');
  const I = J(ev, "hsFailInfo('par')");
  assert.deepEqual(I.law, ['France']);
  assert.equal(I.ok, false);
  ev("hsRegionFail('par',2,'test');compute()");
  assert.equal(ev('R.hs.fo.par'), 'del');
  assert.deepEqual(homes(ev, 'FR'), [], 'not to Delhi, and not to Frankfurt either: Paris\'s replica is Delhi');
  assert.equal(J(ev, 'R.hs.cc.FR').blk, 1);
  // A drill says so.
  ev("S.hs.down={};S.hs.out={};S.inc=[];compute();S.log=[];ACT.hsDrill({city:'par'});dayTick()");
  assert.match(ev("S.log.map(x=>x.t).join(' ')"), /The law got in the way/);
  // With an EU replica it holds, and with one in London too (#483).
  ev("S.hs.rep.par='fra';compute()");
  assert.equal(J(ev, "hsFailInfo('par')").law.length, 0);
  ev("S.hs.rg.lon={t:1,ready:0,mw:20};S.hs.rep.par='lon';compute()");
  assert.equal(J(ev, "hsFailInfo('par')").law.length, 0);
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-run-blockers ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #490: an AI run offer that two things block said only the first; fixing it showed the next. Every reason shows at once.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function net(t) {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;ACT.buildPop({city:'par'});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;S.hs.rg.par={t:0,ready:0,mw:5};S.hs.rg.fra.t=0;" +
    "S.hs.jo.push({id:'j1',n:'Overfit and Sons',a:'fra',b:'par',g:12800,wk:6,tb:12800*TB_DAY*42,fee:5000000,exp:S.day+20});compute()");
  return h;
}

test('#490 an AI run lists every region short of slots and power, on the card and in the refusal', (t) => {
  const { ev, dom, errors } = net(t);
  // no power to spare anywhere either
  ev('hsMwFree=()=>0');
  const why = ev("hsTrainWhy('fra','par',12800)");
  for (const re of [/Frankfurt needs 16 free compute slots/, /Paris needs 16 free compute slots/, /Frankfurt has no \d+ MW/, /Paris has no \d+ MW/]) assert.match(why, re);
  ev("ACT.hsJobTake({id:'j1'})");
  assert.equal(ev('S.hs.jobs.length'), 0, 'still refused');
  assert.match(ev("document.getElementById('toasts').textContent"), /Paris has no \d+ MW/, 'the refusal names every reason');
  // on a phone, each reason on its own line in the offer
  ev("window.innerWidth=360;renderAll()");
  const row = ev("hsOfferRow(S.hs.jo[0])");
  const d = dom.window.document.createElement('div'); d.innerHTML = row;
  const w = d.querySelector('.why');
  assert.ok(w, 'the offer says why');
  assert.equal(w.querySelectorAll('br').length, 3, 'four reasons, one per line');
  // one reason fixed: the rest stay
  ev('S.hs.rg.fra.t=S.hs.rg.par.t=3');
  assert.doesNotMatch(ev("hsTrainWhy('fra','par',12800)"), /compute slots/);
  assert.match(ev("hsTrainWhy('fra','par',12800)"), /Frankfurt has no \d+ MW.*Paris has no \d+ MW/);
  ev('hsMwFree=()=>1e6');
  assert.equal(ev("hsTrainWhy('fra','par',12800)"), '', 'nothing in the way, nothing said');
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-super ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Superclusters (39-hyper-super.js): AI training across three regions on two continents, as two legs on your own
// backbone, each within a latency limit (a direct path meets it, a detour stalls it). Labs offer them from level 9; your
// own frontier model is one from level 11.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)},day:-30});`;
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
// London (home), Amsterdam and New York, each a Compute Campus with power to spare, joined by fat direct waves.
function cloud(t, lv = 9) {
  const h = load({ seed: 11 });
  t.after(() => h.dom.window.close());
  h.ev(`UI.startCity='lon';ACT.start({});if(UI.pendGame)ACT.pitchSkip();ACT.charter({k:'hyper'});HS_LAKE[0]=99;S.cash=1e12;S.lvl=${lv};S.nextFail=S.nextEvent=1e9;` +
    "for(const c of ['ams','nyc'])ACT.buildPop({city:c});for(const c in S.pops)S.pops[c].rgen=RG_TOP;" +
    "for(const c of ['lon','ams','nyc']){S.hs.rg[c]={t:2,ready:0,mw:60};S.hs.pw[c]=hsPwDef(c);S.hs.pw[c].cap=2000;}S.links=[];" +
    wave('ln', 'lon', 'nyc', 6) + wave('la', 'lon', 'ams', 6) + 'S.hs.jo=[];S.hs.jobs=[];compute()');
  return h;
}

test('a lab\'s supercluster: three regions, two legs within their limits, paid as the data moves and in full on time', (t) => {
  const { ev, errors } = cloud(t);
  const P = J(ev, 'hsClPick(hsRgs())');
  assert.deepEqual(P.rgs, ['lon', 'nyc', 'ams'], 'the nearest pair across the Atlantic, and the region nearest either');
  assert.deepEqual(P.legs, [['lon', 'nyc'], ['ams', 'lon']]);
  ev("hsClOffer(S.day,hsRgs(),[]);S.hs.jo[0].g=6400;S.hs.jo[0].wk=4");
  const o = J(ev, 'S.hs.jo[0]');
  assert.equal(o.cl, 1);
  ev('renderAll()');
  assert.match(ev('document.body.textContent'), /a supercluster across London, New York and Amsterdam, 6\.40 Tbps on each of two legs/);
  ev(`ACT.hsJobTake({id:${lit(o.id)}});compute()`);
  assert.equal(ev('S.hs.cl.length'), 1);
  const legs = J(ev, 'S.hs.jobs');
  assert.equal(legs.length, 2);
  assert.ok(legs.every((j) => j.grp === o.id && j.lim > 0));
  // Direct waves meet the limits: both legs move, and the lab pays half its fee as they do.
  const x = J(ev, 'R.hs.jobs');
  for (const j of legs) assert.ok(x[j.id].got > 0 && x[j.id].ms <= j.lim, `${j.a}-${j.b}: ${x[j.id].ms} ms within ${j.lim}`);
  assert.ok(ev('R.hs.aiw') >= x[legs[0].id].got + x[legs[1].id].got - 1e-6, 'it counts as AI between regions');
  let cash = ev('S.cash');
  ev('hsTrafficDay(S.day)');
  assert.ok(ev('S.cash') > cash && ev('S.hs.cl[0].paid') > 0, 'paid as the data moves');
  // A leg over its limit stalls: no progress that day, and the card shows it in red.
  const done = ev('S.hs.jobs[1].done');
  ev('S.hs.jobs[1].lim=0.5;hsTrafficDay(S.day)');
  assert.equal(ev('S.hs.jobs[1].done'), done, 'a stalled leg does not move');
  ev('renderAll()');
  assert.match(ev('document.body.textContent'), /supercluster: \d+% trained/);
  assert.match(ev('document.body.textContent'), /\/0\.5 ms ⚠️/);
  // Every leg done, on time: the rest of the fee.
  ev('for(const j of S.hs.jobs)j.done=j.tb;');
  cash = ev('S.cash'); const paid = ev('S.hs.cl[0].paid');
  ev('hsTrafficDay(S.day)');
  assert.equal(ev('S.cash') - cash + paid, o.fee, 'the whole fee');
  assert.equal(ev('S.hs.cl.length'), 0);
  assert.equal(ev('S.hs.jobs.length'), 0);
  assert.equal(ev('S.hs.cld'), 1);
  assert.deepEqual(errors, []);
});

test('your frontier model: from level 11, across three regions; it ships with the biggest lift there is; saves keep it', (t) => {
  const { ev, errors } = cloud(t, 10);
  assert.match(ev('hsFrontierWhy()'), /from level 11/);
  ev('S.lvl=11;renderAll()');
  assert.match(ev('document.body.textContent'), /Your own frontier model, trained across London, New York and Amsterdam/);
  ev('ACT.hsFrontier({})');
  assert.equal(ev("S.hs.cl.length===1&&S.hs.cl[0].k==='own'"), true);
  assert.equal(ev('S.hs.own.length'), 2, 'two legs among your models');
  assert.match(ev('hsFrontierWhy()'), /one model at a time/i);
  // A save keeps the legs and their group.
  ev('const t=JSON.parse(JSON.stringify(S));S=sanitize(t);compute()');
  assert.equal(ev('S.hs.cl.length'), 1);
  assert.ok(ev('S.hs.own.every(m=>m.grp===S.hs.cl[0].id&&m.lim>0)'));
  // Fed in full, it ships.
  ev('for(const m of S.hs.own)m.done=m.tb;hsTrafficDay(S.day)');
  assert.equal(ev('S.hs.fm'), 1);
  assert.equal(ev('S.hs.own.length'), 0);
  assert.equal(ev('S.hs.boost.f'), 0.5);
  assert.ok(ev('S.hs.boost.until') >= ev('S.day') + 365);
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-ui ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler's charter card and Cloud tab as one design (93-ui/55-hyper-panel.js): what needs you comes first,
// worst first, four at most with the rest one tap away; one next step; short lines; Cloud Nine's conditions; offers
// open until folded; details folded. The Cloud tab is sections that fold, open by themselves when a flag says they need
// you. Every screen renders at 360 px (portrait and landscape) and at desktop width with no errors and no row of more
// than two buttons.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)}});`;
/* Regions in Frankfurt (home, a Server Barn), Paris and Amsterdam (Rack Shacks), transit at each, German and French
   users, waves between them; a fourth and fifth POP so the panel is past the early game (pnVet). */
function net(t) {
  const h = load({ seed: 11 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;for(const c of ['par','ams','lon','mad'])ACT.buildPop({city:c});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;for(const c of ['fra','par','ams','lon'])ACT.buyTransit({city:c,net:'cog',tier:3});" +
    "S.hs.rg.fra={t:1,ready:0,mw:20};S.hs.rg.par={t:0,ready:0,mw:5};S.hs.rg.ams={t:0,ready:0,mw:5};S.hs.cc.DE={d:300,since:0};S.hs.cc.FR={d:200,since:0};S.hs.rep.fra='ams';S.links=[];" +
    wave('fp', 'fra', 'par', 3) + wave('fa', 'fra', 'ams', 3) + wave('ap', 'ams', 'par', 3) + wave('al', 'ams', 'lon', 3) + wave('pm', 'par', 'mad', 3) +
    "compute();hsDay(S.day);checkGoals();S.log=[];UI.left='goals';UI.leftOpen=true;UI.sel=null;renderAll()");
  return h;
}
// Trouble of every kind the card knows, so it has more alerts than it shows.
const TROUBLE = "S.hs.prot.par={until:S.day+40,kind:'delay',g:1,on:'rg'};S.hs.pev.push({k:'heat',reg:'EU',until:S.day+9});S.hs.lag['fra>ams']=80;" +
  "S.hs.jo.push({id:'j1',n:'DeepThink Tank',a:'fra',b:'par',g:3200,wk:6,tb:1e6,fee:3e6,exp:S.day+3});hsRegionFail('par',2,'test');S.hs.cc.IN={d:50,since:0};compute()";
const sizes = [[360, 740, 'portrait'], [740, 360, 'landscape'], [1280, 800, 'desktop']];
const rows2 = (ev, sel) => ev(`[...document.querySelectorAll('${sel} .btns')].every(b=>b.querySelectorAll('button').length<=2)`);

test('the Cloud tab: sections that fold, open when they need you, in the order a player asks', (t) => {
  const { ev, dom, errors } = net(t);
  ev(TROUBLE);
  const doc = dom.window.document;
  assert.equal(ev('pnVet()'), true, 'past the early game');
  for (const [w, h, name] of sizes) {
    ev(`innerWidth=${w};innerHeight=${h};selectCity('par');UI.tab='cust';UI._ph=null;renderAll()`);
    const secs = [...doc.querySelectorAll('#panelBody section.hsec')].map((s) => [s.dataset.sec, s.classList.contains('on')]);
    const order = secs.map((s) => s[0]);
    assert.deepEqual(order.filter((k) => ['hscc', 'hsrg', 'hspw', 'hsbt', 'hsfo', 'hsdoor', 'hsep', 'hsten'].includes(k)), ['hscc', 'hsrg', 'hspw', 'hsbt', 'hsfo', 'hsdoor', 'hsep', 'hsten'], `in order (${name})`);
    const on = Object.fromEntries(secs);
    assert.equal(on.hspw, true, 'the protest opens Power');
    assert.equal(on.hsrg, true, 'the region of a region city is open');
    assert.equal(on.hsten, false, 'nothing wrong with tenants: folded');
    assert.match(doc.querySelector('#panelBody section[data-sec="hspw"] .psb').textContent, /MW free · goodwill .*Protest/i);
    assert.match(doc.querySelector('#panelBody section[data-sec="hsrg"] .psb').textContent, /Rack Shack/);
    assert.ok(rows2(ev, '#panelBody'), `rows of two buttons at most (${name})`);
    // A tap folds it, another opens it.
    ev("document.querySelector('#panelBody section[data-sec=\"hspw\"] .psb').click()");
    assert.equal(doc.querySelector('#panelBody section[data-sec="hspw"]').classList.contains('on'), false);
    ev("document.querySelector('#panelBody section[data-sec=\"hsten\"] .psb').click()");
    assert.match(doc.querySelector('#panelBody section[data-sec="hsten"]').textContent, /No tenants here yet|Customers based here/);
    // Frankfurt: the failover section says ready or not, never drilled.
    ev("selectCity('fra');UI.tab='cust';UI._ph=null;renderAll()");
    assert.match(doc.querySelector('#panelBody section[data-sec="hsfo"] .psb').textContent, /into Amsterdam/);
    assert.match(doc.querySelector('#panelBody section[data-sec="hsbt"] .psb').textContent, /Backlog/i);
    // A city without a POP: the users and the launch.
    ev("selectCity('nyc');UI._ph=null;renderAll()");
    assert.match(doc.getElementById('panelBody').textContent, /Users in United States[\s\S]*Launch in United States/);
    assert.ok(rows2(ev, '#panelBody'));
  }
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-zones ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler's availability zones (60-features/38-hyper-zones.js): what a zone costs and adds (Gbps, compute slots,
// megawatts from the same metro grid, a monthly bill), the level gates; a zone takes every local failure (a router crash,
// a power cut, a fat finger, the cleaner, one feed's grid trouble, one building's squirrel or certificate) so the region
// serves on minus a zone's worth with no failover and nothing lost; it never helps against what hits the whole metro, the
// whole region or the law (a grid squeeze or trip, a moratorium, residency, a region-wide failure, Chaos Kong, lost data);
// the plan suggests one; saves; the Cloud tab and card at 360 px and on a desktop.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)}});`;
// Whole-region failures and grid trips are let in by the director from day HS_DIR_BIG: these tests start past it.
const DIR = 'S.day=Math.max(S.day,HS_DIR_BIG);Object.assign(S.hs.dir,{b:9,t:S.day,i:Object.fromEntries(Object.keys(HS_DIR_INTRO).map(k=>[k,0]))});';
/* Frankfurt (home, a Server Barn: 1.5T), Paris and Amsterdam (Rack Shacks), transit at each, fat waves. German users
   (300G) call Frankfurt home, its replica is Amsterdam. Frankfurt gets one zone, live today (zone: true). */
function net(t, zone = true, lv = 8) {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  h.ev(`ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=${lv};S.nextFail=S.nextEvent=1e9;ACT.buildPop({city:'par'});ACT.buildPop({city:'ams'});` +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;for(const c of ['fra','par','ams'])ACT.buyTransit({city:c,net:'cog',tier:4});" +
    "S.hs.rg.fra={t:1,ready:0,mw:20};S.hs.rg.par={t:0,ready:0,mw:5};S.hs.rg.ams={t:0,ready:0,mw:5};S.hs.pw.fra=hsPwDef('fra');S.hs.pw.par=hsPwDef('par');S.hs.pw.ams=hsPwDef('ams');" +
    "S.hs.cc.DE={d:300,since:0};S.hs.rep.fra='ams';S.links=[];" + wave('fp', 'fra', 'par', 4) + wave('fa', 'fra', 'ams', 4) + wave('ap', 'ams', 'par', 4) + DIR +
    (zone ? "ACT.hsZone({city:'fra'});S.hs.az.fra[0].r=S.day;" : '') + 'compute();hsDay(S.day);checkGoals();compute();checkGoals();S.log=[]');
  return h;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
// An outage at Frankfurt's POP as failureRun makes one (85-incidents/20-failures.js), then the soft landing it asks for.
const popInc = (type) => `S.pops.fra.down=S.day+2;addInc({type:${lit(type)},ref:'fra',until:S.day+2,msg:'Boom.',cost:1500,fix:'Fix'});hsSoloSoft(S.inc[S.inc.length-1]);compute()`;
// The dice a region failure rolls (hsFailFire): which region, how long, which message.
const dice = (...q) => `(()=>{const q=${lit(q)},m=Math.random;Math.random=()=>q.length?q.shift():m();try{return hsFailFire();}finally{Math.random=m;}})()`;

test('a zone costs a fifth of its tier, builds in weeks, adds room, slots and megawatts from the same grid, and bills monthly', (t) => {
  const { ev, errors } = net(t, false);
  const c0 = ev('S.cash'), cost0 = ev('R.cost.cloud'), free0 = ev("hsMwFree('fra')"), used0 = ev("hsMwUsed('fra')");
  assert.equal(ev("hsAzCost('fra')"), 80000, 'a fifth of a Server Barn');
  assert.equal(ev("hsAzCost('par')"), 60000, 'and at least $60k (the Rack Shack is free)');
  ev("ACT.hsZone({city:'fra'})");
  assert.equal(c0 - ev('S.cash'), 80000);
  const z = J(ev, 'S.hs.az.fra');
  assert.equal(z.length, 1);
  assert.equal(z[0].r - ev('S.day'), ev('leadDays(20)'), 'twenty days, a third of a Barn\'s sixty');
  // Being built: it holds its megawatts already, but serves nothing yet.
  ev('compute()');
  assert.equal(ev('R.hs.rg.fra.g'), 1500);
  assert.equal(ev("hsMwRes('fra')") - ev("hsMwUsed('fra')"), 5, 'held while built');
  assert.ok(Math.abs(free0 - ev("hsMwFree('fra')") - 5) < 1e-9);
  ev('S.hs.az.fra[0].r=S.day;compute()');
  assert.equal(ev('R.hs.rg.fra.g'), 1875, 'a quarter of the tier more');
  assert.equal(ev("hsSlots('fra')"), 15, 'three compute slots more');
  assert.ok(Math.abs(ev("hsMwUsed('fra')") - used0 - 5) < 1e-9, 'five MW more drawn from the metro grid');
  assert.equal(Math.round(ev('R.cost.cloud') - cost0 - ev("hsAzMo('fra')") - ev("hsPwBill('fra')") + ev(`(()=>{const k=S.hs.az.fra;S.hs.az.fra=[];const b=hsPwBill('fra');S.hs.az.fra=k;return b;})()`)), 0, 'its monthly bill and its power');
  assert.equal(ev("hsAzMo('fra')"), 3000);
  // A third building at level 5 and up, never a fourth; never on a cage, never without a region.
  ev("ACT.hsZone({city:'fra'})");
  assert.equal(ev('S.hs.az.fra.length'), 2);
  ev("ACT.hsZone({city:'fra'})");
  assert.equal(ev('S.hs.az.fra.length'), 2, 'three buildings at most');
  assert.notEqual(ev('S.hs.az.fra[0].n'), ev('S.hs.az.fra[1].n'), 'every zone its own name');
  ev("ACT.hsZone({city:'lon'})");
  assert.equal(ev('S.hs.az.lon'), undefined);
  assert.deepEqual(errors, []);
});

test('a zone takes every local failure: the region serves on minus a zone, no failover, nothing lost', (t) => {
  const { ev, errors } = net(t);
  ev("S.hs.lag['fra>ams']=500");
  for (const type of ['crash', 'power', 'oops', 'cleaner']) {
    ev("S.inc=[];delete S.pops.fra.down;" + popInc(type));
    assert.equal(ev("S.inc[0].type"), 'hsaz', `${type}: one zone out`);
    assert.equal(ev("hsLive('fra')&&!hsOut('fra')&&!(S.pops.fra.down>S.day)"), true, `${type}: the region and its POP stay up`);
    assert.equal(ev("R.hs.fo.fra"), undefined, `${type}: no failover`);
    assert.equal(ev('R.hs.rg.fra.g'), 1500, `${type}: a zone's worth less`);
    assert.ok(ev("hsQ(R,'DE')") >= 0.9, `${type}: users barely notice`);
    assert.match(ev('S.inc[0].msg'), /It hit Zone [AB].* only/);
  }
  // One feed's grid trouble: a zone's worth less, not half.
  ev("S.inc=[];addInc({type:'hspow',ref:'fra',until:S.day+2,msg:'x',cost:1});compute()");
  assert.equal(ev('R.hs.rg.fra.g'), 1500);
  // One building's trouble in a region failure (a squirrel, a certificate, the cooling, the batteries): one zone out.
  for (const k of [0, 1, 2, 5]) {
    ev('S.inc=[];S.hs.down={};S.hs.out={};compute()');
    assert.equal(ev(dice(0.4, 0, (k + 0.5) / 6)), true);
    assert.equal(ev("S.inc[S.inc.length-1].type+'|'+S.inc[S.inc.length-1].ref"), 'hsaz|fra', `message ${k}: a zone`);
    ev('compute();hsFailDay(S.day)');
    assert.equal(ev("!S.hs.down.fra&&!S.hs.out.fra&&hsLive('fra')"), true, `message ${k}: no region failure`);
  }
  assert.equal(ev("S.hs.lag['fra>ams']"), 500, 'the backlog was never at risk');
  assert.equal(ev('S.hs.flost'), 0, 'no data lost');
  assert.equal(ev('S.hs.azo.fra'), 8, 'every local outage counted');
  // A zone out is no crisis for the director: other trouble may still come.
  ev("S.inc=[];addInc({type:'hsaz',ref:'fra',until:S.day+2,msg:'x',cost:1})");
  assert.equal(ev('hsDirInc()'), false);
  // Without a zone the same trouble hits the region as before: half for one feed, a failover for a dark POP.
  ev("S.inc=[];addInc({type:'hspow',ref:'par',until:S.day+2,msg:'x',cost:1});compute()");
  assert.equal(ev('R.hs.rg.par.g'), 200);
  assert.deepEqual(errors, []);
});

test('saves: zones repaired against the regions, old saves load', (t) => {
  const { ev, errors } = net(t);
  const s = J(ev, 'S');
  const back = J(ev, `(()=>{const r=parseSave(${lit(JSON.stringify(s))});return migrate(r.s);})()`);
  assert.deepEqual(back.hs.az, s.hs.az);
  const junk = { ...s, hs: { ...s.hs, az: { fra: [{ r: 'x', n: 99 }, 7, { r: 3, n: 1 }, { r: 4, n: 2 }], zzz: [{ r: 1, n: 0 }], par: 'no' }, azo: { fra: -3, ams: 'x', zzz: 4, par: 2 } } };
  const m = J(ev, `migrate(${JSON.stringify(junk)})`);
  assert.deepEqual(m.hs.az, { fra: [{ r: 0, n: 5 }, { r: 3, n: 1 }] });
  assert.deepEqual(m.hs.azo, { par: 2 });
  const old = { ...s, hs: { ...s.hs } };
  delete old.hs.az; delete old.hs.azo;
  const o = J(ev, `migrate(${JSON.stringify(old)})`);
  assert.deepEqual([o.hs.az, o.hs.azo], [{}, {}]);
  // A zone on what is now a cage goes.
  const cage = { ...s, hs: { ...s.hs, rg: { ...s.hs.rg, par: { t: 4, ready: 0, mw: 0 } }, az: { par: [{ r: 0, n: 0 }] } } };
  assert.deepEqual(J(ev, `migrate(${JSON.stringify(cage)}).hs.az`), {});
  ev(`S=migrate(${JSON.stringify(s)});compute();for(let i=0;i<3;i++)dayTick()`);
  assert.deepEqual(errors, []);
});

})();
