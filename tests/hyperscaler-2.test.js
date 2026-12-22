// Hyperscaler mode: regions, zones, demand, the AI rivals, ops and its screens. (part 2 of 4)
// One block per area, each in a function of its own so their names never clash.

// ─── hyper-director ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler's director (60-features/38-hyper-director.js): every pressure event asks it first. Over long seeded
// runs it lets in a few crises per hundred days, more at higher levels, one at a time and with a quiet stretch after
// each; systems switch on at their level and are introduced once; a lone region bends and never fails whole; a grid
// trip is announced the day before with an answer; the eyeball world's events and chatter stay out of the charter (and
// only out of it); toasts there are for decisions and milestones; saves.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)}});`;
const J = (ev, c) => JSON.parse(ev(`JSON.stringify((${c})??null)`));
/* A Hyperscaler in Frankfurt with transit; two regions (a Server Barn at home, a Rack Shack in Paris joined by a wave)
   unless one, German and French users, a startup with DNS and a game studio as tenants. */
function cloud(t, { seed = 7, one = false } = {}) {
  const h = load({ seed });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;ACT.buildPop({city:'par'});for(const c in S.pops)S.pops[c].rgen=RG_TOP;" +
    "for(const c of ['fra','par'])ACT.buyTransit({city:c,net:'cog',tier:3});S.hs.rg.fra={t:1,ready:0,mw:20};" +
    (one ? '' : "S.hs.rg.par={t:0,ready:0,mw:5};S.hs.pw.par=hsPwDef('par');") + "S.hs.cc.DE={d:300,since:0};S.hs.cc.FR={d:150,since:0};S.links=[];" + wave('fp', 'fra', 'par', 3) +
    "S.offers=[];for(const [id,k,p] of [['t1','startup',['vm','obj','dns']],['t2','game',['fn','k8s','cdn']]]){const o=hsOffer(k,'fra',10);o.id=id;o.p=p;S.offers.push(o);ACT.accept({id})}" +
    "for(const b of S.biz)b.since=-30;compute();hsDay(S.day);S.log=[]");
  return h;
}

test('systems switch on at their level, each introduced once, a few days apart; old saves are not lectured', (t) => {
  const { ev, errors } = cloud(t);
  const on = (lv) => J(ev, `(S.lvl=${lv},Object.fromEntries(Object.keys(HS_DIR_INTRO).map(k=>[k,hsDirCan(k)])))`);
  ev('S.day=10');
  assert.deepEqual(on(1), { pev: false, ddos: false, rv: false, ai: false, freeze: false, inc: false, law: false, fail: false });
  assert.deepEqual(on(2), { pev: true, ddos: true, rv: false, ai: false, freeze: false, inc: false, law: false, fail: false });
  assert.deepEqual(on(3), { pev: true, ddos: true, rv: true, ai: true, freeze: true, inc: false, law: false, fail: false });
  assert.deepEqual(on(4), { pev: true, ddos: true, rv: true, ai: true, freeze: true, inc: true, law: true, fail: false }, 'region failures wait for day HS_DIR_BIG');
  ev('S.day=HS_DIR_BIG');
  assert.equal(on(4).fail, true);
  ev("S.hs.rg.par.ready=1e9");
  assert.equal(on(8).fail, false, 'and for a second live region');
  assert.equal(on(8).ai, false, 'AI runs need two regions too');
  ev("S.hs.rg.par.ready=0;delete S.biz.find(b=>b.id==='t2').ck;S.biz.find(b=>b.id==='t2').ck='startup'");
  assert.equal(on(8).freeze, false, 'launch days need a game studio');
  ev("S.biz.find(b=>b.id==='t2').ck='game'");
  // Not on before its introduction: rivals bid on nothing until then.
  ev('S.lvl=3');
  assert.equal(ev("hsDirOn('rv')"), false);
  ev("S.offers.push(Object.assign(hsOffer('startup','fra',10),{id:'o1'}));hsRvDay(S.day)");
  assert.equal(ev('S.hs.rv.of.o1.w'), -1, 'no bid before rivals are introduced');
  // Introductions: one each, HS_DIR_GAP days apart, never again.
  ev('S.lvl=4;S.log=[]');
  const shown = J(ev, "(()=>{const o=[];for(let i=0;i<60;i++){S.day++;S.lvl=4;const n=S.log.length;hsDirDay(S.day);if(S.log.length>n)o.push([S.day,S.log[0].t])}return o})()");
  assert.equal(shown.length, 8, shown.map((x) => x[1]).join(' | '));
  assert.match(shown.map((x) => x[1]).join(' '), /Rival clouds have noticed you/);
  for (let i = 1; i < shown.length; i++) assert.ok(shown[i][0] - shown[i - 1][0] >= ev('HS_DIR_GAP'));
  assert.equal(ev("(()=>{const n=S.log.length;for(let i=0;i<30;i++){S.day++;hsDirDay(S.day)}return S.log.length-n})()"), 0, 'once');
  assert.equal(ev("hsDirOn('rv')&&hsDirOn('fail')"), true);
  // A Hyperscaler save from before the director: its systems count as introduced, silently.
  const back = J(ev, "(()=>{const s=JSON.parse(JSON.stringify(S));delete s.hs.dir;const r=parseSave(JSON.stringify(s));S=migrate(r.s);S.log=[];for(let i=0;i<20;i++){S.day++;hsDirDay(S.day)}return {i:S.hs.dir.i,log:S.log.length}})()");
  assert.equal(back.log, 0);
  assert.deepEqual(Object.keys(back.i).sort(), ['ai', 'ddos', 'fail', 'freeze', 'inc', 'law', 'pev', 'rv']);
  assert.deepEqual(errors, []);
});

test('a grid trip is announced the day before, with an answer; unanswered, the region fails over', (t) => {
  const { ev, errors } = cloud(t);
  ev(`S.day=300;S.lvl=6;Object.assign(S.hs.dir,{b:9,t:300,i:Object.fromEntries(Object.keys(HS_DIR_INTRO).map(k=>[k,0]))});S.hs.rep.par='fra';S.hs.rep.fra='par';compute()`);
  const dayOf = "(()=>{let d=S.day+1;while(hstr(S.asn+'|trip|par|'+d)%1000>=250)d++;return d})()";
  const d = ev(dayOf);
  ev(`hsPwMk('par').cap=1;S.day=${d};S.log=[];hsFailDay(${d})`);
  const w = J(ev, 'S.hs.dir.w');
  assert.deepEqual(w, { c: 'par', d: d + 1, k: 'cut', ok: 0 }, 'a warning for tomorrow');
  assert.equal(ev("S.inc.some(i=>i.type==='region')"), false, 'nothing tripped yet');
  assert.match(ev('S.log[0].t'), /probably trip tomorrow/);
  assert.match(ev('hsCard()'), /may trip tomorrow/);
  assert.match(ev('hsCard()'), /data-act="hsPrecool"/);
  // Answered: rented kit, the night is survived.
  const c0 = ev('S.cash'), cost = ev("hsChillCost('par')");
  ev("ACT.hsPrecool({city:'par'})");
  assert.equal(c0 - ev('S.cash'), cost);
  ev(`S.day=${d + 1};hsFailDay(${d + 1})`);
  assert.equal(ev("S.inc.some(i=>i.type==='region')"), false, 'held');
  assert.equal(ev('S.hs.dir.w'), null);
  // Unanswered: it trips the next day, as a region failure with its failover.
  ev(`S.hs.dir.c=null;S.hs.dir.q=0;S.day=${d + 1}`);
  const d2 = ev(dayOf);
  ev(`S.day=${d2};hsFailDay(${d2})`);
  assert.equal(ev('S.hs.dir.w.d'), d2 + 1);
  ev(`S.day=${d2 + 1};hsFailDay(${d2 + 1})`);
  assert.ok(ev("S.inc.some(i=>i.type==='region'&&i.ref==='par')"), 'tripped');
  assert.ok(ev("!!S.hs.out.par"), 'and failed over');
  // An answer with nothing to answer is refused.
  const c1 = ev('S.cash');
  ev("ACT.hsPrecool({city:'fra'})");
  assert.equal(ev('S.cash'), c1);
  assert.deepEqual(errors, []);
});

test('saves: the director round-trips, junk is repaired, a classic save has none', (t) => {
  const { ev, errors } = cloud(t);
  ev("S.hs.dir={b:'lots',t:-5,q:'x',c:{k:'prot',d:3,r:'fra'},i:{rv:4,nope:2,law:'7'},w:{c:'par',d:9,k:'heat',ok:1},h:[['war',5],'junk',[3,4]]}");
  const back = J(ev, '(()=>{const r=parseSave(JSON.stringify(S));return migrate(r.s).hs.dir})()');
  assert.deepEqual(back, { b: 0, t: 0, q: 0, c: { k: 'prot', d: 3, r: 'fra' }, i: { rv: 4, law: 7 }, w: { c: 'par', d: 9, k: 'heat', ok: 1 }, h: [['war', 5]] });
  ev("S.hs.dir.w={c:'lon',d:1,k:'cut'}");
  assert.equal(J(ev, '(()=>{const r=parseSave(JSON.stringify(S));return migrate(r.s).hs.dir.w})()'), null, 'a warning for a region you do not have');
  const c = load({ seed: 7 });
  t.after(() => c.dom.window.close());
  c.ev("ACT.start({})");
  assert.equal(c.ev('(()=>{const r=parseSave(JSON.stringify(S));return migrate(r.s).hs===undefined})()'), true);
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-drill-retry ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #472: a failover drill the NOC intern ran fails. The intern must not drain the same region again the next day (and
// the day after…): it says so loudly and leaves the pair alone until the order's interval has passed, while the
// player can still drill it by hand. Saves keep the failed drill's day.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)},day:-30});`;
// Regions in Frankfurt and Amsterdam, each the other's replica, behind a thin 10G wave and both nearly full (German users
// in Frankfurt, Dutch users in Amsterdam): every drill of the pair fails.
function cloud(t) {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});HS_ZC.s=S;for(const k of ['DE','FR','NL','GB','US','BE'])if(ccInfo(k))HS_ZC.m.set(k,[[ccInfo(k).main,1]]);HS_LAKE[0]=99;S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;S.rules=makeRules('freeze');ACT.buildPop({city:'ams'});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;for(const c of ['fra','ams'])ACT.buyTransit({city:c,net:'cog',tier:3});" +
    "S.hs.rg.fra={t:1,ready:0,mw:20};S.hs.rg.ams={t:0,ready:0,mw:5};S.hs.cc.DE={d:1400,since:0};S.hs.cc.NL={d:400,since:0};S.hs.rep.fra='ams';S.hs.rep.ams='fra';S.links=[];" +
    wave('fa', 'fra', 'ams', 0) +
    "S.hs.pw.fra=hsPwDef('fra');S.hs.pw.fra.cap=1000;compute();hsDay(S.day);ACT.opsHire({id:'kevin'});S.ops.floor=0;closeModal();S.log=[];" +
    "S.ops.on.hsdrill=true;S.ops.p.hsdrill={days:90,ready:false}");
  return h;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
const judge = ev => ev("S.day++;compute();hsDay(S.day);compute()");

test('#472 a failed drill is not run again every day by the intern, and the intern says so', (t) => {
  const { ev, errors } = cloud(t);
  ev('opsDay(S.day)');
  const dx = J(ev, 'S.hs.dx');
  assert.ok(dx && dx.c === 'ams' && dx.b === 'fra', 'the intern drills Amsterdam into Frankfurt: ' + JSON.stringify(dx));
  ev("document.getElementById('toasts').innerHTML=''");
  judge(ev);
  assert.deepEqual(J(ev, 'S.hs.drill'), {}, 'the drill failed');
  const pk = ev("hsPk('fra','ams')");
  assert.equal(J(ev, 'S.hs.dfail')[pk], ev('S.day'), 'the failure is remembered');
  const say = ev("document.getElementById('toasts').textContent");
  assert.match(say, /Drill failed/);
  assert.match(say, /Kevin won't drill Amsterdam ⇄ Frankfurt again for 90 days/);
  // Day after day: no new drill, no money spent.
  for (let i = 0; i < 5; i++) {
    const c = ev('S.cash');
    ev('opsDay(S.day)');
    assert.equal(J(ev, 'S.hs.dx'), null, 'no drill on day ' + i);
    assert.equal(ev('S.cash'), c);
    judge(ev);
  }
  // Once the order's interval has passed, the intern tries again.
  ev(`S.day=S.hs.dfail[${lit(pk)}]+90;compute()`);
  ev('opsDay(S.day)');
  assert.equal(J(ev, 'S.hs.dx').c, 'ams');
  // The player may still drill it by hand at any time.
  const B = cloud(t);
  B.ev("S.hs.dfail={[hsPk('fra','ams')]:S.day};ACT.hsDrill({city:'fra'})");
  assert.equal(J(B.ev, 'S.hs.dx').c, 'fra');
  for (const e of [errors, B.errors]) assert.deepEqual(e, []);
});

test('#472 saves keep failed drills; old saves and junk load', (t) => {
  const { ev, errors } = cloud(t);
  ev("S.hs.dfail={[hsPk('fra','ams')]:12,'fra|zzz':3,'fra|ams':4,x:5}");
  const back = J(ev, "(()=>{const s=sanitize(JSON.parse(JSON.stringify(S)));return s.hs.dfail})()");
  assert.deepEqual(back, { [ev("hsPk('fra','ams')")]: 12 });
  const old = J(ev, "(()=>{const o=JSON.parse(JSON.stringify(S));delete o.hs.dfail;return sanitize(o).hs.dfail})()");
  assert.deepEqual(old, {});
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-failover ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler's failures, phase 4 (38-hyper-failover.js): a failed region's users and tenants go to its replica and
// only there, as far as it has room and the backbone carries them (a failover never invents capacity); backlog over the
// limit at the moment of failure is lost data; outages come as incidents (their own kind, a dark POP, a tripped grid,
// Chaos Kong) and never in a classic game; drills drain a region on purpose and pass or fail with a reason; failover
// readiness for the NOC; saves; and the card and Cloud tab on a phone and a desktop.
// These mechanics tests pin each country's users to its main city (one user zone); zones have their own test
// (hyperscaler-4.test.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)}});`;
/* Regions in Frankfurt (home, a Server Barn: 1.5T), Paris and Amsterdam (Rack Shacks: 400G each), with transit at
   each. German users (300G) call Frankfurt home, French users (200G) Paris. Waves: Frankfurt–Paris (tier fp),
   Frankfurt–Amsterdam and Amsterdam–Paris 800G. Frankfurt's replica is pinned to Amsterdam. */
// The director (38-hyper-director.js) lets whole-region failures in from day HS_DIR_BIG, at their level, once introduced,
// with budget to spend: these tests start past all of it.
const DIR = 'S.day=Math.max(S.day,HS_DIR_BIG);Object.assign(S.hs.dir,{b:9,t:S.day,i:Object.fromEntries(Object.keys(HS_DIR_INTRO).map(k=>[k,0]))});';
function net(t, fp = 3) {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});HS_ZC.s=S;for(const k of ['DE','FR','NL','GB','US','BE'])if(ccInfo(k))HS_ZC.m.set(k,[[ccInfo(k).main,1]]);S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;ACT.buildPop({city:'par'});ACT.buildPop({city:'ams'});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;for(const c of ['fra','par','ams'])ACT.buyTransit({city:c,net:'cog',tier:3});" +
    "S.hs.rg.fra={t:1,ready:0,mw:20};S.hs.rg.par={t:0,ready:0,mw:5};S.hs.rg.ams={t:0,ready:0,mw:5};S.hs.cc.DE={d:300,since:0};S.hs.cc.FR={d:200,since:0};S.hs.rep.fra='ams';S.links=[];" +
    wave('fp', 'fra', 'par', fp) + wave('fa', 'fra', 'ams', 3) + wave('ap', 'ams', 'par', 3) + DIR + 'compute();hsDay(S.day);checkGoals();S.log=[]');
  return h;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
const regionsOf = (ev, cc) => J(ev, `R.hs.cc.${cc}.parts.filter(p=>p[3]).map(p=>p[3])`);

test('a failed region\'s users and tenants fail over to its replica, and only there', (t) => {
  const { ev, errors } = net(t);
  assert.equal(ev('S.hs.cc.DE.home'), 'fra');
  ev("S.offers.push(hsOffer('startup','fra',10));ACT.accept({id:S.offers[0].id});compute()");
  assert.equal(ev('S.biz[0].rg'), 'fra');
  ev("hsRegionFail('fra',2,'test');compute()");
  assert.equal(ev("hsLive('fra')"), false);
  assert.equal(ev("hsOut('fra')"), true);
  assert.equal(ev('R.hs.fo.fra'), 'ams', 'its replica takes over');
  assert.deepEqual([...new Set(regionsOf(ev, 'DE'))], ['ams'], 'Germany is served from Amsterdam only, though Paris is nearer by backbone');
  assert.equal(ev('R.hs.ten[S.biz[0].id].r'), 'ams', 'so is the tenant');
  assert.equal(ev('S.biz[0].rg'), 'fra', 'the tenant keeps its home region');
  // The days go by: Germany keeps Frankfurt as its home while visiting, then comes back.
  ev('dayTick()');
  assert.equal(ev('S.hs.cc.DE.home'), 'fra');
  assert.equal(ev("S.inc.some(i=>i.type==='region'&&i.ref==='fra')"), true, 'an incident like any other');
  ev('dayTick();dayTick()');
  assert.equal(ev("hsLive('fra')"), true);
  assert.deepEqual([...new Set(regionsOf(ev, 'DE'))], ['fra']);
  assert.equal(ev('S.hs.down.fra'), undefined);
  assert.deepEqual(errors, []);
});

test('a failover never invents capacity: no room or no backbone at the replica, and users go without', (t) => {
  const { ev, errors } = net(t);
  // Amsterdam (400G) with 300G of its own Dutch users has 100G left for Germany's 300G.
  ev("S.hs.cc.NL={d:300,since:0};compute();hsDay(S.day)");
  assert.equal(ev('S.hs.cc.NL.home'), 'ams');
  const I = J(ev, "hsFailInfo('fra')");
  assert.equal(I.b, 'ams');
  assert.ok(I.room < I.need, 'not enough room: ' + JSON.stringify(I));
  assert.equal(ev("hsFailReady('fra')"), false);
  ev("hsRegionFail('fra',2,'test');compute()");
  const de = J(ev, 'R.hs.cc.DE');
  assert.ok(de.short > 150, 'what Amsterdam has no room for is not served: ' + de.short);
  assert.ok(J(ev, 'R.hs.rg.ams').load <= 400 + 1e-6, 'Amsterdam serves no more than it has');
  assert.ok(ev("hsQ(R,'DE')") < 0.5);
  assert.equal(ev("R.hs.cc.DE.parts.some(p=>p[3]==='par')"), false, 'Paris, with room to spare, is not its replica');
  // Room, but no backbone: Amsterdam alone and joined by a thin wave.
  ev("delete S.hs.cc.NL;S.hs.down={};S.hs.out={};S.inc=[];S.links=S.links.filter(l=>l.id!=='fa'&&l.id!=='ap');" + wave('fa2', 'fra', 'ams', 0) + 'compute()');
  const I2 = J(ev, "hsFailInfo('fra')");
  assert.ok(I2.room >= I2.need && I2.bw < I2.need, 'room, no backbone: ' + JSON.stringify(I2));
  assert.equal(ev("hsFailReady('fra')"), false);
  assert.deepEqual(errors, []);
});

test('drills: a day drained on purpose, passed or failed with a reason', (t) => {
  const { ev, errors } = net(t);
  const cash = ev('S.cash');
  ev("ACT.hsDrill({city:'fra'})");
  assert.equal(cash - ev('S.cash'), ev('HS_DRILL'));
  assert.deepEqual(J(ev, 'S.hs.dx'), { c: 'fra', b: 'ams', d: ev('S.day') + 1 });
  assert.equal(ev("hsLive('fra')"), false, 'drained at once');
  assert.deepEqual([...new Set(regionsOf(ev, 'DE'))], ['ams']);
  assert.match(ev("hsDrillWhy('par')"), /already under way/);
  ev('dayTick()');
  assert.equal(ev('S.hs.dx'), null);
  assert.equal(ev("S.hs.drill['ams|fra']"), ev('S.day'), 'passed');
  assert.equal(ev('S.hs.flost'), 0, 'a drill is no failure');
  assert.equal(ev('!!S.hs.out.fra'), false);
  assert.equal(ev("hsLive('fra')"), true);
  // Failed: Amsterdam too full, the backbone too thin, the backlog too big.
  const fail = (setup) => { ev(setup + ";S.hs.dx=null;ACT.hsDrill({city:'fra'});dayTick()"); return ev("(S.log||[]).find(x=>/Drill failed/.test(x.t)).t"); };
  assert.match(fail("S.hs.cc.NL={d:350,since:0};compute();hsDay(S.day)"), /ran out of room/);
  ev('delete S.hs.cc.NL;S.hs.cc.DE.d=300;compute();hsDay(S.day)');
  assert.match(fail("S.log=[];S.links=S.links.filter(l=>l.id!=='fa'&&l.id!=='ap');" + wave('fa2', 'fra', 'ams', 0) + 'compute()'), /could not carry/);
  ev("S.log=[];S.links=S.links.filter(l=>l.id!=='fa2');" + wave('fa', 'fra', 'ams', 4) + "compute()");
  assert.match(fail("S.hs.lag['fra>ams']=5e5"), /still owed its replica/);
  // No replica, no drill; nor while down.
  ev("S.hs.lag={};delete S.hs.rg.ams;delete S.hs.rg.par;delete S.hs.rep.fra;compute()");
  assert.match(ev("hsDrillWhy('fra')"), /second region/);
  assert.deepEqual(errors, []);
});

test('saves: outages and drills repaired against the regions the save has; classic saves carry none of it', (t) => {
  const { ev, errors } = net(t);
  ev("ACT.hsDrill({city:'fra'});S.hs.drill['ams|par']=3;hsRegionFail('par',3,'test');S.hs.bpk=1234;compute()");
  const s = J(ev, 'S');
  const back = J(ev, `(()=>{const r=parseSave(${lit(JSON.stringify(s))});return migrate(r.s);})()`);
  for (const k of ['down', 'drill', 'dx', 'out', 'fsv', 'flost', 'bpk']) assert.deepEqual(back.hs[k], s.hs[k], k);
  const junk = { ...s, hs: { ...s.hs, down: { par: 'x', zzz: 9, ams: 7 }, drill: { 'par|ams': 1, 'ams|par': 'y', 'ams|fra|x': 2, 'fra|nyc': 3 }, dx: { c: 'fra', b: 'fra', d: 1 }, out: { fra: 'z', ams: { d: 'q', lost: 'yes', q: 7, n: -2 } }, fsv: -1, flost: 'many', bpk: 'lots' } };
  const m = J(ev, `migrate(${JSON.stringify(junk)})`);
  assert.deepEqual(m.hs.down, { ams: 7 });
  assert.deepEqual(m.hs.drill, { 'ams|par': 0 });
  assert.equal(m.hs.dx, null);
  assert.deepEqual(m.hs.out, { ams: { d: 0, lost: 1, q: 1, n: 0 } });
  assert.deepEqual([m.hs.fsv, m.hs.flost, m.hs.bpk], [0, 0, 0]);
  const o = J(ev, `migrate(${JSON.stringify({ ...s, hs: { cc: {}, rg: s.hs.rg } })})`);
  assert.deepEqual([o.hs.down, o.hs.drill, o.hs.dx, o.hs.out, o.hs.fsv, o.hs.flost, o.hs.bpk], [{}, {}, null, {}, 0, 0, 0], 'an older Hyperscaler save gets the defaults');
  assert.equal(J(ev, `migrate(${JSON.stringify({ ...s, charter: 'global' })})`).hs, undefined);
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-haul-te ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #453: the Hyperscaler's hauls ("Your backbone to <city>") follow Auto-TE and its RouteScript spill rules like other
// traffic, instead of filling the shortest path to the brim while a parallel path sits empty.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)}});`;
/* As in hyperscaler-2.test.js: regions in Frankfurt and Paris, French users enter in Paris, which has room for 400 of
   them, so 100 ride the backbone from Frankfurt. The direct 100G wave `fp`, the way round through Amsterdam 800G each.
   No bulk classes: only the haul is on the backbone. */
function net(t) {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});HS_ZC.s=S;for(const k of ['DE','FR','NL','GB','US','BE'])if(ccInfo(k))HS_ZC.m.set(k,[[ccInfo(k).main,1]]);S.cash=1e12;S.lvl=2;S.nextFail=S.nextEvent=1e9;ACT.buildPop({city:'par'});ACT.buildPop({city:'ams'});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;ACT.buyTransit({city:S.home,net:'cog',tier:3});ACT.buyTransit({city:'par',net:'cog',tier:3});" +
    "S.hs.rg.par={t:0,ready:0,mw:5};S.hs.cc.DE={d:300,since:0};S.hs.cc.FR={d:500,since:0};S.links=[];CX_BULK.length=0;" +
    wave('fp', 'fra', 'par', 1) + wave('fa', 'fra', 'ams', 3) + wave('ap', 'ams', 'par', 3) + 'compute()');
  return h;
}
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const haulOn = (ev, id) => ev(`(()=>{const f=R.ef[edgeKey(S.links.find(l=>l.id===${lit(id)}))];if(!f)return 0;let s=0;for(const k in f.eg)if(k.startsWith('cx:'))s+=f.eg[k];return s;})()`);

test('#453 with Auto-TE and spill rules, the haul spills to the way round and the direct wave is not congested', (t) => {
  const { ev, errors } = net(t);
  ev("S.core.run=Math.max(S.core.run,2);S.te={on:true,l2:false,day:0,script:'spill at 80% within 10 ms\\nspill at 85% within 20 ms\\nspill at 90%'};compute()");
  assert.ok(ev('!!teRules()'), 'the script parses');
  assert.ok(near(ev('R.hs.cc.FR.got'), 100), 'every bit of the haul still arrives: ' + ev('R.hs.cc.FR.got'));
  const fp = ev('R.load.fp'), fa = ev('R.load.fa||0'), ap = ev('R.load.ap||0');
  assert.ok(fp <= 90 + 1e-6, 'the direct wave stays under the last spill mark: ' + fp);
  assert.ok(fa >= 10 - 1e-6 && near(fa, ap), 'the rest goes round through Amsterdam: ' + fa + ' / ' + ap);
  assert.ok(near(fp + fa, 100), 'nothing doubled: ' + (fp + fa));
  assert.ok(ev('R.teMoved') > 0, 'counted as moved by TE');
  // What crosses each link is still told as the haul, by its own label.
  assert.ok(near(haulOn(ev, 'fp'), fp) && near(haulOn(ev, 'fa'), fa), 'the haul is what the links carry');
  assert.match(ev("R.egDesc['cx:par'].lab"), /par|Paris/i);
  // The same answer twice: no hysteresis to flap on.
  const once = ev('JSON.stringify(R.load)');
  ev('compute()');
  assert.equal(ev('JSON.stringify(R.load)'), once);
  // Auto-TE off: back to the shortest path.
  ev('S.te.on=false;compute()');
  assert.ok(near(ev('R.load.fp'), 100));
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-intern-levels ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The NOC intern at a Hyperscaler grows with the level (95-hyper-orders.js): orders unlock level by level, budgets have
// a ceiling that rises with the level, regions are grown to a tier only two levels after the player could build it and
// at most one a month, and waves count their monthly price: against the budget, and never into a month at a loss. The
// intern once leased subsea waves every week on "no limit" and bankrupted the cloud.
// These mechanics tests pin each country's users to its main city (one user zone); zones have their own test
// (hyperscaler-4.test.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)},day:-30});`;
/* Frankfurt (home, a Server Barn) replicating to a Rack Shack in `far` over a thin 10G wave, so the backlog grows; German
   users nearly fill Frankfurt (rich: French users too, enough to pay for a bigger region). An intern with every order off, no cash floor, Change Freeze rules, at level lv. */
function cloud(t, { lv = 8, far = 'ams', seed = 7, rich = false } = {}) {
  const h = load({ seed });
  t.after(() => h.dom.window.close());
  h.ev(`ACT.start({});ACT.charter({k:'hyper'});HS_ZC.s=S;for(const k of ['DE','FR','NL','GB','US','BE'])if(ccInfo(k))HS_ZC.m.set(k,[[ccInfo(k).main,1]]);HS_LAKE[0]=99;S.cash=1e12;S.lvl=${lv};S.nextFail=S.nextEvent=1e9;S.rules=makeRules('freeze');ACT.buildPop({city:${lit(far)}});` +
    `for(const c in S.pops)S.pops[c].rgen=RG_TOP;for(const c of ['fra',${lit(far)}])ACT.buyTransit({city:c,net:'cog',tier:3});` +
    `S.hs.rg.fra={t:1,ready:0,mw:20};S.hs.rg[${lit(far)}]={t:0,ready:0,mw:5};S.hs.cc.DE={d:1400,since:0};${rich ? 'S.hs.cc.FR={d:300,since:0};' : ''}S.hs.rep.fra=${lit(far)};S.links=[];` +
    wave('w0', 'fra', far, 0) +
    "S.hs.pw.fra=hsPwDef('fra');S.hs.pw.fra.cap=1000;compute();hsDay(S.day);ACT.opsHire({id:'kevin'});S.ops.floor=0;closeModal();S.log=[]");
  return h;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
const on = (ev, k, p = {}, cap) => ev(`S.ops.on.${k}=true;S.ops.p.${k}=${lit(p)};${cap === undefined ? '' : `S.ops.cap.${k}=${cap};`}`);
const HS = ['hsdrill', 'hsfund', 'hswave', 'hsrg', 'hsaz'];

test('the cloud intern\'s orders unlock level by level, and the sheet names the ones still to come', (t) => {
  const { ev, errors } = cloud(t, { lv: 2 });
  const open = lv => { ev(`S.lvl=${lv}`); return HS.filter(k => ev(`opsUse(${lit(k)})`)); };
  assert.deepEqual(open(2), ['hsdrill', 'hsfund']);
  assert.deepEqual(open(3), ['hsdrill', 'hsfund', 'hswave']);
  assert.deepEqual(open(4), ['hsdrill', 'hsfund', 'hswave', 'hsrg']);
  assert.deepEqual(open(5), HS);
  // A locked order does not run, even if a save had it switched on.
  ev("S.lvl=2;S.ops.on.hswave=true;S.ops.p.hswave={tb:10};S.ops.cap.hswave=0");
  const n = ev('S.links.length'); ev('opsDay(S.day)');
  assert.equal(ev('S.links.length'), n);
  ev('ACT.opsOpen({})');
  const sheet = ev("document.getElementById('modal').textContent");
  assert.match(sheet, /Waves for the backlog: from level 3/);
  assert.match(sheet, /Watch the regions: from level 4/);
  assert.doesNotMatch(sheet, /Failover drills: from level/, 'open orders are not listed as locked');
  assert.deepEqual(errors, []);
});

test('budgets have a ceiling that rises with the level; "no limit" waits for the top', (t) => {
  const { ev, errors } = cloud(t, { lv: 3 });
  assert.deepEqual(J(ev, "opsCapsNow('hswave')"), [25000, 100000]);
  ev("S.ops.cap.hswave=0");
  assert.equal(ev("opsCap('hswave')"), 100000, 'a saved "no limit" is held at the ceiling');
  ev("S.lvl=8");
  assert.equal(ev("opsCap('hswave')"), 1e6);
  ev("S.lvl=12");
  assert.equal(ev("opsCap('hswave')"), 0, 'and is "no limit" again at the top level');
  assert.deepEqual(J(ev, "opsCapsNow('hswave')"), J(ev, 'HS_OPS_WAVE_CAPS'));
  ev("S.lvl=4");
  assert.deepEqual(J(ev, "opsCapsNow('hsrg')"), [1e6, 3e6]);
  assert.deepEqual(J(ev, "opsCapsNow('hsfund')"), [10000, 50000, 250000]);
  // Picking from the sheet only offers what the level allows.
  ev("S.lvl=3;S.ops.cap.hswave=25000;ACT.opsCap({k:'hswave',v:1})");
  assert.equal(ev('S.ops.cap.hswave'), 100000);
  ev("ACT.opsCap({k:'hswave',v:5})");
  assert.equal(ev('S.ops.cap.hswave'), 100000, 'a choice past the ceiling is refused');
  // Classic orders keep their lists.
  assert.deepEqual(J(ev, "opsCapsNow('waveup')"), J(ev, "opsCaps('waveup')"));
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-late-badges ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler's late-game badges (26-hyper-badges.js): long-term goals beyond Cloud Nine.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('the late-game badges come when their marks are met, and not before', () => {
  const { ev, errors } = load({ seed: 3 });
  ev("ACT.start({});ACT.charter({k:'hyper'});compute();S.ach={};S.achP={}");
  const got = () => JSON.parse(ev("JSON.stringify(Object.keys(S.ach).filter(k=>/^hs_(super|aiwan|fresh|viral|edge|pond|world|fabric|frontier|notransit)$/.test(k)).sort())"));
  ev('checkBadges()');
  assert.deepEqual(got(), [], 'none at the start');
  ev('S.hs.cld=1;S.hs.apk=10000;S.hs.bpk=50000;S.hs.fm=1;checkBadges()');
  assert.deepEqual(got(), ['hs_aiwan', 'hs_fabric', 'hs_frontier', 'hs_super']);
  // Tubular at full audience: Gone Viral; with 60% served at the edge: You Are the CDN.
  ev('S.hs.vid={since:S.day-400};checkBadges()');
  assert.ok(got().includes('hs_viral'));
  ev("R.hs.cc={XX:{D:100,st:55,nd:4}};checkBadges()");
  assert.ok(!got().includes('hs_edge'), '59% at the edge is not yet 60%');
  ev("R.hs.cc={XX:{D:100,st:56,nd:4}};checkBadges()");
  assert.ok(got().includes('hs_edge'), "60% at the edge, partners' edge nodes included");
  // A fresh lake of 5 Tbps.
  ev('R.hs.lake={c:S.home,want:5000,got:5000,rg:{}};checkBadges()');
  assert.ok(got().includes('hs_fresh'));
  // A year without transit counts days in a row with three regions or more, and starts over when transit is paid.
  ev("S.stats.hsNoTr=364;checkBadges()");
  assert.ok(!got().includes('hs_notransit'));
  ev("S.stats.hsNoTr=365;checkBadges()");
  assert.ok(got().includes('hs_notransit'));
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-net-share ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #486: a cloud's users go to their home ISPs, so a cloud sends nothing to Goggle. The networks list said 6.1% of
// traffic anyway, next to Goggle's peering desk saying "you send 0.0": the list now shows the share the cloud sends.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('#486 a cloud sees the share of traffic it really sends to each network', () => {
  const { ev, errors } = load({ seed: 5 });
  ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e9;ACT.hsLaunch({cc:'DE'});ACT.buyTransit({city:S.home,net:'cog',tier:1});S.hs.cc.DE.d=300;compute()");
  assert.equal(ev("R.demTo.ggl||0"), 0, 'a cloud sends Goggle nothing');
  assert.match(ev("peerOk('ggl','pni',S.home).why"), /you send 0\.0/);
  const row = (id) => ev(`(()=>{const d=document.createElement('div');d.innerHTML=netRow(NET['${id}'],netWhereIdx(),null,false);return d.textContent;})()`);
  assert.match(row('ggl'), /0\.0% of traffic/, 'the list agrees with the peering desk');
  // the ISPs its German users sit behind carry all of it
  const isp = ev("Object.entries(R.demTo).filter(x=>x[1]>0).map(x=>x[0]).sort()[0]");
  const want = ev(`(R.demTo['${isp}']/R.demand*100).toFixed(1)`);
  assert.ok(+want > 0);
  assert.match(row(isp), new RegExp(want.replace('.', '\\.') + '% of traffic'));
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-possible-asks ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// What banks and customers ask of a Hyperscaler is something a Hyperscaler can do (#627, #628).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const cloud = () => {
  const g = load({ seed: 5 });
  g.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e9;S.nextFail=S.nextEvent=1e9;ACT.hsLaunch({cc:'DE'});ACT.buyTransit({city:S.home,net:'cog',tier:1});compute()");
  return g;
};

test('#627 the Ministry of Tubes asks a cloud for users somewhere underserved, not for home broadband', () => {
  const { ev, errors } = cloud();
  ev("S.loans=[{id:'m',bank:'gov',start:S.day-20,amount:1e5,got:1e5,bal:1e5,apr:.02,apr0:.02,pay:2000,left:48,term:48,share:0,covs:['rural','forms'],base:{sub:0}}]");
  assert.equal(ev("covLabel('rural')"), ev("tr('banks.serve_cloud_users_somewhere')"));
  ev('loanTick(S.day)');
  assert.equal(ev('S.loans[0].breach'), 1, 'users in Germany only: broken');
  ev("ACT.hsLaunch({cc:'IN'});compute();loanTick(S.day)");
  assert.equal(ev('S.loans[0].breach'), 2, 'launched in India, but its data law lets no region abroad serve it');
  ev("ACT.hsLaunch({cc:'BR'});compute();loanTick(S.day)");
  assert.equal(ev('S.loans[0].breach'), 0, 'users served in Brazil: kept');
  assert.deepEqual(errors, []);
});

test('#628 no salesperson promises a cloud tenant NetChill on-net, and saves drop the promise', () => {
  const { ev, errors } = cloud();
  const promised = () => JSON.parse(ev("JSON.stringify([...new Set(Array.from({length:300},(_,i)=>salesPromise({id:'t'+i,name:'T'+i,city:S.home,city2:null,type:'cloud',bw:20,rate:100,reqs:[],p:['vm']})))])"));
  const asks = promised();
  assert.ok(asks.includes('gen'), 'what a cloud can do is still promised');
  assert.equal(asks.includes('netchill'), false);
  ev("S.biz.push({...offerCustomer(hsOffer('ent',S.home,20)),reqs:['netchill','gen']})");
  const reqs = () => JSON.parse(ev("JSON.stringify(migrate(JSON.parse(JSON.stringify(S))).biz.find(b=>b.type==='cloud').reqs)"));
  assert.deepEqual(reqs(), ['gen']);
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-pull ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The demand gauge (38-hyper-pull.js) and late-game region prices (HS_LATE, 37-hyper.js).
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./harness');

// A cloud whose only region is in Ashburn, with users all over the US and front doors where they live.
function us(lv = 6) {
  const g = load({ seed: 5 });
  g.ev("beginGame('Cloud','ash',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();ACT.charter({k:'hyper'});S.cash=1e10;S.nextFail=S.nextEvent=1e9;S.lvl=" + lv);
  g.ev("for(const c of ['lax','chi','dal','sea'])ACT.buildPop({city:c});for(const c of ['ash','lax','chi','dal','sea'])ACT.buyTransit({city:c,net:'lvl',tier:1});ACT.hsLaunch({cc:'US'});S.hs.cc.US.d=3000;compute()");
  return g;
}
const J = (g, x) => JSON.parse(g.ev(`JSON.stringify(${x})`));

test('users far from every region pull towards the sites nearest them', () => {
  const g = us();
  const L = J(g, 'hsPull().map(x=>[x.c,x.g,x.far,x.law])');
  assert.ok(L.length >= 3, JSON.stringify(L));
  const top = L.slice(0, 3).map(x => x[0]);
  for (const c of top) assert.ok(['dal', 'lax', 'sjc', 'phx', 'slc', 'chi', 'cbf', 'qcy', 'bdm'].includes(c), 'a western or central site: ' + top);
  assert.ok(!L.some(x => x[0] === 'ash'), 'never a site that has a region already');
  assert.ok(L.every(x => x[1] > 0 && Math.abs(x[1] - x[2] - x[3]) < 1e-6));
  // A region there takes the pull away.
  const c = L[0][0];
  g.ev(`ACT.buildPop({city:'${c}'});ACT.buyTransit({city:'${c}',net:'lvl',tier:1});ACT.hsRegion({city:'${c}'});S.hs.rg.${c}.ready=0;compute()`);
  assert.ok(!J(g, 'hsPull().map(x=>x.c)').includes(c));
  assert.deepEqual(g.errors, []);
});

})();

// ─── hyper-sites ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Where a Hyperscaler may build a region (37-hyper-sites.js): a list of where the big clouds really run regions and
// campuses, small campus towns with big grids included, and mainland China only through a licensed local partner
// (38-hyper-china.js), behind a wall nothing crosses.
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./harness');

function start(seed = 5) {
  const g = load({ seed });
  g.ev("ACT.start({});UI.tutLater=true;ACT.charter({k:'hyper'});S.cash=1e10;S.nextFail=S.nextEvent=1e9");
  return g;
}

test('region sites are the real-world list: big cities without a region are out, campus towns are in', () => {
  const g = start();
  const keys = JSON.parse(g.ev('JSON.stringify(Object.keys(HS_SITES))'));
  assert.deepEqual(keys, keys.slice().sort(), 'sorted by id');
  assert.deepEqual(keys.filter(k => !g.ev(`isCity('${k}')`)), [], 'every site is a city on the map');
  // Population alone no longer makes a region.
  for (const c of ['nyc', 'mia', 'rio', 'lys']) assert.equal(g.ev(`hsSite('${c}')`), false, c);
  for (const c of ['lon', 'fra', 'sin', 'sao', 'jnb']) assert.equal(g.ev(`hsSite('${c}')`), true, c);
  // Campus towns: tiny, on the list, on the grid their data centers were built for.
  const towns = JSON.parse(g.ev("JSON.stringify(CITIES.filter(c=>c.campus).map(c=>c.id))"));
  assert.ok(towns.length >= 18, towns.join());
  for (const c of towns) {
    assert.equal(g.ev(`hsCampus('${c}')`), true, c);
    assert.ok(g.ev(`CITY.${c}.P`) <= 50, c + ' is a town');
    assert.equal(g.ev(`hsGrid('${c}')`), g.ev(`HS_SITES.${c}`), c);
    assert.ok(g.ev(`hsTown('${c}')`) < g.ev(`hsGrid('${c}')`) / 2, c + ' has power to spare');
  }
  for (const c of ['bdm', 'cbf', 'qcy', 'lla', 'ems']) assert.equal(g.ev(`hsSite('${c}')`), true, c);
  assert.equal(g.ev("hsGrid('rlp')"), 1500);
  assert.deepEqual(g.errors, []);
});

test('a region a save already has in a city off the list stays', () => {
  const g = start();
  g.ev("ACT.buildPop({city:'nyc'});S.hs.rg.nyc={t:1,ready:0,mw:HS_T[1].mw};compute()");
  g.ev("S=sanitize(JSON.parse(JSON.stringify(S)));compute()");
  assert.ok(g.ev('!!S.hs.rg.nyc'), 'kept');
  assert.equal(g.ev("hsSite('nyc')"), false, 'but no new one is offered');
  assert.deepEqual(g.errors, []);
});

test('China: a licensed partner from level 7, then regions behind a wall nothing crosses', () => {
  const g = start();
  assert.equal(g.ev("hsSite('pek')"), false);
  assert.ok(g.ev("hsWhy('CN')"), 'China cannot be launched yet');
  g.ev("ACT.hsLaunch({cc:'CN'})");
  assert.equal(g.ev('!!S.hs.cc.CN'), false);
  // Too early: nothing is filed or paid.
  let cash = g.ev('S.cash');
  g.ev('S.lvl=6;ACT.hsCnApply({})');
  assert.equal(g.ev('S.cnLic.state'), 'none');
  assert.equal(g.ev('S.cash'), cash);
  g.ev('S.lvl=7;ACT.hsCnApply({})');
  assert.equal(g.ev('S.cnLic.state'), 'pending');
  assert.equal(cash - g.ev('S.cash'), g.ev('HS_CN.lic'));
  assert.equal(g.ev("hsSite('pek')"), false, 'not before it is granted');
  g.ev("S.cnLic.ready=S.day+1;dayTick()");
  assert.equal(g.ev('S.cnLic.state'), 'ok');
  for (const c of ['pek', 'sha', 'zhy', 'zjk', 'gya']) assert.equal(g.ev(`hsSite('${c}')`), true, c);
  assert.equal(g.ev("hsWhy('CN')"), '');
  // Regions in Beijing, Shanghai and Seoul; China and Korea launched.
  g.ev("for(const c of ['pek','sha','icn'])ACT.buildPop({city:c});ACT.buyTransit({city:'pek',net:'ctc',tier:1});ACT.buyTransit({city:'sha',net:'ctc',tier:1});ACT.buyTransit({city:'icn',net:'ntt',tier:1})");
  g.ev("for(const c of ['pek','sha','icn']){ACT.hsRegion({city:c});if(S.hs.rg[c])S.hs.rg[c].ready=0;}ACT.hsLaunch({cc:'CN'});ACT.hsLaunch({cc:'KR'});compute()");
  assert.ok(g.ev('!!S.hs.rg.pek&&!!S.hs.rg.sha&&!!S.hs.rg.icn'));
  // Chinese users only in Chinese regions; nobody else in them.
  const cnParts = JSON.parse(g.ev('JSON.stringify(R.hs.cc.CN.parts.map(p=>p[0]))'));
  assert.ok(cnParts.length && cnParts.every(r => r === 'pek' || r === 'sha'), cnParts.join());
  for (const cc of Object.keys(JSON.parse(g.ev('JSON.stringify(R.hs.cc)'))).filter(k => k !== 'CN'))
    assert.ok(g.ev(`R.hs.cc.${cc}.parts.every(p=>!CITY[p[0]].cn)`), cc + ' stays outside');
  assert.equal(g.ev("hsResOk('KR','pek')"), false);
  assert.equal(g.ev("hsResOk('CN','icn')"), false);
  // No replica, lake or training run across; the replica picker refuses it too.
  assert.equal(g.ev("hsRepOf('pek')"), 'sha');
  assert.equal(g.ev("hsWall('icn',hsRepOf('icn'))"), false);
  assert.equal(g.ev('CITY[hsLakeAt(hsRgs())].cn'), undefined);
  g.ev("ACT.hsReplica({city:'icn',v:'pek'})");
  assert.notEqual(g.ev("S.hs.rep.icn"), 'pek');
  assert.ok(g.ev("(p=>!p||!hsWall(p.a,p.b))(hsClPick(hsRgs()))"));
  // The partner keeps its share.
  assert.ok(Math.abs(g.ev("cxMul('rev','CN')/cxMul('rev','KR')") - 0.65) < 1e-9);
  // Saves: kept with the licence, dropped without it.
  g.ev("const t=JSON.parse(JSON.stringify(S));S=sanitize(t);compute()");
  assert.ok(g.ev('!!S.hs.rg.pek&&!!S.hs.cc.CN'));
  g.ev("const u=JSON.parse(JSON.stringify(S));u.cnLic={state:'none'};S=sanitize(u);compute()");
  assert.equal(g.ev('!!S.hs.rg.pek||!!S.hs.cc.CN'), false);
  assert.deepEqual(g.errors, []);
});

})();

// ─── hyper-soft-cap ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler's soft region limit (#449, 37-hyper.js): your level runs hsRgMax() regions at the plain price and any
// number past that line, each one adding HS_OVER to the monthly cost of every region. A region on the continent the
// next level asks for is never out of reach, only dear, and there is no ceiling (#452): your wallet is the limit.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A level-8 Hyperscaler in Frankfurt with Server Barns in eight cities on three continents (Europe, the Americas, Asia):
// its level's whole allowance, while level 9 asks for a fourth continent (the report in #449). POPs in Sydney and São
// Paulo are ready for a region on a new continent.
const EIGHT = ['fra', 'par', 'ams', 'lon', 'nyc', 'chi', 'sin', 'tok'];
function full(seed = 5) {
  const g = load({ seed });
  g.ev("beginGame('Cloud','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();ACT.charter({k:'hyper'});S.cash=1e10;S.lvl=8;S.nextFail=S.nextEvent=1e9;" +
    `for(const c of ${JSON.stringify(EIGHT.slice(1).concat(['syd', 'sao', 'mia', 'dal']))})ACT.buildPop({city:c});` +
    `for(const c of ${JSON.stringify(EIGHT)})S.hs.rg[c]={t:c==='fra'?0:1,ready:0,mw:HS_T[c==='fra'?0:1].mw};compute()`);
  return g;
}
// The regions' own rent, the part the surcharge multiplies.
const RENT = 'Object.values(S.hs.rg).reduce((a,d)=>a+HS_T[d.t].mo,0)';
const REST = 'CX_COST.reduce((a,f)=>a+f(R),0)+Object.keys(S.hs.edge).length*HS_EDGE_MO';

test('#452: no ceiling: the surcharge grows with every region past the line, cages too, and the panel never says no room', () => {
  const { ev, dom, errors } = full();
  for (const c of ['syd', 'sao']) ev(`ACT.hsRegion({city:'${c}'});ACT.hsRegion({city:'${c}'})`);
  assert.equal(ev('hsRgN()'), 10);
  ev('compute()');
  assert.equal(ev('R.cost.cloud'), ev(`Math.round(${RENT}*1.5)+${REST}`), 'two past the line: half again');
  // The old ceiling (two past the line) is gone: Ashburn and a cage in Dallas, still two taps each.
  ev("ACT.buildPop({city:'ash'});ACT.buildPop({city:'lax'});selectCity('ash');UI.tab='cust';renderAll()");
  const txt = dom.window.document.getElementById('panelBody').textContent;
  assert.doesNotMatch(txt, /No room at your level|allows \d+ regions/);
  assert.match(txt, /Each region past that makes every region cost 25% more to run, up to 100% more\./);
  ev("ACT.hsRegion({city:'ash'})");
  assert.equal(ev('!!S.hs.rg.ash'), false, 'the first tap only arms');
  ev("ACT.hsRegion({city:'ash'})");
  assert.equal(ev('!!S.hs.rg.ash'), true, 'past the old ceiling of 10');
  assert.equal(ev("hsColoWhy('dal')"), '');
  ev("ACT.hsColo({city:'dal'});ACT.hsColo({city:'dal'})");
  assert.equal(ev('S.hs.rg.dal.t'), ev('HS_CAGE'), 'a cage is a region too, and is allowed');
  assert.equal(ev('hsRgOver()'), 4);
  ev('compute()');
  assert.equal(ev('R.cost.cloud'), ev(`Math.round(${RENT}*2)+${REST}`), 'four past the line: double rent on every region');
  // Only money stops you.
  ev('S.cash=0;renderAll()');
  const cash = ev('S.cash');
  ev("ACT.hsRegion({city:'lax'});ACT.hsRegion({city:'lax'})");
  assert.equal(ev('!!S.hs.rg.lax'), false, 'no money, no region');
  assert.equal(ev('S.cash'), cash);
  // Closing one lowers the bill.
  ev("ACT.hsRgClose({city:'sao'});ACT.hsRgClose({city:'sao'});compute()");
  assert.equal(ev('hsRgOver()'), 3);
  assert.equal(ev('R.cost.cloud'), ev(`Math.round(${RENT}*1.75)+${REST}`));
  assert.deepEqual(errors, []);
});

test('below the line a region is one tap, and the top level runs thirteen at the plain price', () => {
  const { ev, errors } = full();
  ev("ACT.hsRgClose({city:'tok'});ACT.hsRgClose({city:'tok'});ACT.hsRegion({city:'syd'})");
  assert.equal(ev('!!S.hs.rg.syd'), true, 'back at the line, the first tap builds');
  ev('S.lvl=13');
  assert.equal(ev('hsRgMax()'), 13);
  assert.deepEqual(errors, []);
});

test('a save past the line keeps every region and its surcharge', () => {
  const { ev, errors } = full();
  for (const c of ['syd', 'sao']) ev(`ACT.hsRegion({city:'${c}'});ACT.hsRegion({city:'${c}'})`);
  ev('compute()');
  const before = ev('R.cost.cloud');
  ev('S=sanitize(JSON.parse(JSON.stringify(S)));compute()');
  assert.equal(ev('hsRgN()'), 10);
  assert.equal(ev('R.cost.cloud'), before);
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-traffic ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler between regions, phase 3 (38-hyper-traffic.js): replication carved after every interactive flow on what
// the backbone has left, the backlog it leaves and how it drains, Auto-TE and diverse paths for bulk, AI labs' training
// runs (paid on time, half late, given up), your own models (shipped and boosting, or flopping in public), no classic AI
// circuits in this charter, saves, and the Cloud tab and charter card on a phone and on a desktop.
// These mechanics tests pin each country's users to its main city (one user zone); zones have their own test
// (hyperscaler-4.test.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)}});`;
/* Regions in Frankfurt (a Rack Shack, 400 Gbps) and Paris (one more), a POP in Amsterdam. German users enter at home;
   French users enter in Paris, which has room for 400 of them, so 100 ride the backbone from Frankfurt (the haul). The
   direct Frankfurt–Paris wave is `fp` (tier fp), the way round through Amsterdam 800G each. */
function net(t, fp = 1) {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});HS_ZC.s=S;for(const k of ['DE','FR','NL','GB','US','BE'])if(ccInfo(k))HS_ZC.m.set(k,[[ccInfo(k).main,1]]);S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;ACT.buildPop({city:'par'});ACT.buildPop({city:'ams'});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;ACT.buyTransit({city:S.home,net:'cog',tier:3});ACT.buyTransit({city:'par',net:'cog',tier:3});" +
    "S.hs.rg.par={t:0,ready:0,mw:5};S.hs.cc.DE={d:300,since:0};S.hs.cc.FR={d:500,since:0};S.links=[];" +
    wave('fp', 'fra', 'par', fp) + wave('fa', 'fra', 'ams', 3) + wave('ap', 'ams', 'par', 3) + 'compute()');
  return h;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const cut = (ev, ids) => ev(`for(const l of S.links)if(${lit(ids)}.includes(l.id))l.cut=S.day+999;compute()`);
// Interactive results: what users got, the hauls, served traffic and router loads.
const inter = (ev) => J(ev, '{cc:R.hs.cc,served:R.served,door:R.hs.door,egT:R.egT}');

test('replication is carved on what interactive traffic left, and never pushes it aside', (t) => {
  const { ev, errors } = net(t, 1);
  ev('S.lvl=2'); // no data lake yet: this counts the haul and the copies alone
  cut(ev, ['fa', 'ap']);
  const fr = J(ev, 'R.hs.cc.FR');
  assert.ok(near(fr.want, 100) && near(fr.got, 100), 'the haul fills the 100G wave');
  const rep = J(ev, 'R.hs.rep.fra');
  assert.equal(rep.b, 'par', 'the replica is the other region until the player picks one');
  assert.ok(near(rep.base, 0.3 * 400), '30% of what its users ask for: ' + rep.base);
  assert.equal(rep.got, 0, 'nothing left for replication');
  const withBulk = inter(ev);
  ev('CX_BULK.length=0;compute()');
  assert.deepEqual(inter(ev), withBulk, 'interactive traffic is the same with or without bulk');
  ev('CX_BULK.push(hsBulk);S.links.find(l=>l.id===\'fp\').tier=3;compute()');
  assert.ok(near(ev('R.hs.rep.fra.got'), 120) && near(ev('R.hs.rep.par.got'), 120), 'room for both directions on 800G');
  assert.ok(near(ev('R.load.fp'), 100 + 240), 'the haul and both copies on the link: ' + ev('R.load.fp'));
  assert.ok(near(ev('R.hs.cc.FR.got'), 100));
  assert.deepEqual(J(ev, 'R.hs.rep.fra.paths'), [{ ns: ['fra', 'par'], share: 1 }]);
  assert.ok(ev('R.hs.btw') >= 240 - 1e-6, 'everything between regions tonight');
  // A tenant's database copies go to the region's replica too, as bulk.
  ev("S.offers.push(Object.assign(hsOffer('ent',S.home,40),{p:['vm','db']}));ACT.accept({id:S.offers[0].id});compute()");
  const T = J(ev, 'R.hs.ten[S.biz[0].id]');
  assert.equal(T.r2, 'par');
  assert.ok(T.bt > 0 && near(T.btg, T.bt), 'its copies are sent');
  assert.ok(near(ev('R.hs.rep.fra.bt'), T.bt));
  assert.deepEqual(errors, []);
});

test('the player picks a replica; the backlog grows when the backbone is thin, moves with the replica, and drains later', (t) => {
  const { ev, errors } = net(t, 1);
  cut(ev, ['fa', 'ap']);
  ev('hsTrafficDay(S.day)');
  const lag1 = ev("S.hs.lag['fra>par']");
  assert.ok(near(lag1, 120 * ev('TB_DAY'), 1e-3), 'a day of 120 Gbps unsent: ' + lag1);
  assert.ok(near(ev("hsLagAt('fra')"), lag1, 1e-3));
  ev('compute();hsTrafficDay(S.day)');
  assert.ok(near(ev("S.hs.lag['fra>par']"), 2 * lag1, 1e-3), 'and grows day by day');
  // A third region, picked as Frankfurt's replica: what Paris was owed goes to Amsterdam.
  ev("S.hs.rg.ams={t:1,ready:0,mw:20};ACT.hsReplica({city:'fra',v:'ams'})");
  assert.equal(ev('S.hs.rep.fra'), 'ams');
  ev('hsTrafficDay(S.day)');
  assert.equal(ev("S.hs.lag['fra>par']"), undefined);
  assert.ok(ev("S.hs.lag['fra>ams']") >= 2 * lag1 - 1e-3, 'the backlog follows the replica');
  ev("ACT.hsReplica({city:'fra',v:''})");
  assert.equal(ev('S.hs.rep.fra'), undefined, 'back to the suggestion');
  ev("ACT.hsReplica({city:'fra',v:'par'});delete S.hs.rg.ams;S.links.find(l=>l.id==='fp').tier=4;compute();hsTrafficDay(S.day)");
  // A wider wave: the day's copies and the backlog on top, until it is gone.
  const before = ev("hsLagAt('fra')");
  ev('compute()');
  assert.ok(ev('R.hs.rep.fra.drain') > 0 && ev('R.hs.rep.fra.got') > ev('R.hs.rep.fra.base'), 'the backlog is sent on top of the day\'s copies');
  ev('hsTrafficDay(S.day)');
  assert.ok(ev("hsLagAt('fra')") < before, 'it drains');
  for (let i = 0; i < 5; i++) ev('compute();hsTrafficDay(S.day)');
  assert.equal(ev("hsLagAt('fra')"), 0, 'and is gone');
  assert.deepEqual(errors, []);
});

// A training run offered by an AI lab, between Frankfurt and Paris (both Server Barns, 12 slots).
const offer = (g = 3200) => `S.hs.rg.fra.t=1;S.hs.rg.par.t=1;S.hs.jo.push({id:'j1',n:'Overfit and Sons',a:'fra',b:'par',g:${g},wk:6,tb:${g}*TB_DAY*42,fee:5000000,exp:S.day+20});`;

test('an AI lab\'s run: needs slots and power, moves its terabytes as bulk, pays on time, half late, only what it paid along the way when it gives up', (t) => {
  const { ev, errors } = net(t, 6);
  ev(offer(12800) + 'S.hs.rg.par.t=0;compute()');
  assert.match(ev("hsTrainWhy('fra','par',12800)"), /needs 16 free compute slots/);
  ev("ACT.hsJobTake({id:'j1'})");
  assert.equal(ev('S.hs.jobs.length'), 0, 'no slots, no run');
  ev('S.hs.rg.par.t=1;S.hs.jo[0].g=3200;ACT.hsJobTake({id:\'j1\'})');
  assert.equal(ev('S.hs.jo.length'), 0);
  const j = J(ev, 'S.hs.jobs[0]');
  assert.deepEqual([j.a, j.b, j.g, j.done], ['fra', 'par', 3200, 0]);
  assert.equal(j.due, ev('S.day') + Math.ceil(42 * 1.25));
  assert.equal(ev("hsSlotsUsed('fra')"), 4, 'the run holds compute slots in both regions');
  assert.equal(ev("hsTrainMwAt('par')"), 8);
  assert.equal(ev('R.cost.train'), 2 * 8 * ev('HS_MW_MO'), 'its megawatts on the bill, on their own line');
  const x = J(ev, 'R.hs.jobs.j1');
  assert.equal(x.k, 'job');
  assert.ok(near(x.want, 3200) && x.got > 0 && x.got <= x.want, `got ${x.got}`);
  assert.ok(near(ev('R.hs.rep.fra.got'), ev('R.hs.rep.fra.want')), 'replication goes before training');
  // On time: the last terabytes arrive, the lab pays in full.
  ev(`S.hs.jobs[0].done=S.hs.jobs[0].tb-1;compute()`);
  let cash = ev('S.cash');
  ev('hsTrafficDay(S.day)');
  assert.equal(ev('S.cash') - cash, 5000000);
  assert.equal(ev('S.hs.jobs.length'), 0);
  assert.equal(ev('S.hs.jd'), 1, 'one run delivered on time');
  // Late: half.
  ev(offer() + "ACT.hsJobTake({id:'j1'});S.hs.jobs[0].done=S.hs.jobs[0].tb-1;S.hs.jobs[0].due=S.day-1;compute()");
  cash = ev('S.cash');
  ev('hsTrafficDay(S.day)');
  assert.equal(ev('S.cash') - cash, 2500000);
  assert.equal(ev('S.hs.jd'), 1);
  // Far too late: the lab leaves; what it paid along the way stays paid, nothing more.
  ev(offer() + "ACT.hsJobTake({id:'j1'});S.hs.jobs[0].due=S.day-31;S.hs.jobs[0].paid=400000;compute()");
  cash = ev('S.cash');
  ev('hsTrafficDay(S.day)');
  assert.ok(ev('S.cash') - cash < 2500000 - 400000, 'at most the rest of its first half for today\'s data');
  assert.equal(ev('S.hs.jobs.length'), 0);
  // Declined offers go.
  ev(offer() + "ACT.hsJobNo({id:'j1'})");
  assert.equal(ev('S.hs.jo.length'), 0);
  assert.deepEqual(errors, []);
});

// A start day whose seeded roll ships (or flops) a model between Frankfurt and Paris.
const rollAt = (ev, want) => ev(`(()=>{for(let s=0;s<500;s++){const m={a:'fra',b:'par',start:s,n:hstr('fra|par|'+s)%HS_MODELS.length,k:0};const r=hsFlopRoll(m);if(${want}(r))return s;}return -1})()`);

test('your own model: slots, power and backbone for weeks; shipped it boosts users and sells inference', (t) => {
  const { ev, errors } = net(t, 6);
  ev('S.hs.rg.fra.t=1;S.hs.rg.par.t=1');
  const s = rollAt(ev, 'r=>r>0.5');
  ev(`S.day=${s};ACT.hsTrain({city:'fra',k:0})`);
  const m = J(ev, 'S.hs.own[0]');
  assert.deepEqual([m.a, m.b, m.k, m.g, m.start], ['fra', 'par', 0, 1600, s], 'with its replica');
  assert.ok(ev("HS_MODELS.includes(HS_MODELS[S.hs.own[0].n])"));
  ev("ACT.hsTrain({city:'fra',k:1})");
  assert.equal(ev('S.hs.own.length'), 1, 'one at a time');
  assert.equal(ev("hsSlotsUsed('par')"), 2);
  const x = J(ev, `R.hs.jobs[${lit(m.id)}]`);
  assert.equal(x.k, 'own');
  assert.ok(near(x.got, 1600), 'fed in full tonight');
  const rev0 = ev('R.rev.eyeballs'), grow0 = ev("cxMul('grow','DE')");
  assert.equal(ev('hsAiOn()'), false);
  ev('S.hs.own[0].done=S.hs.own[0].tb-1;compute();hsTrafficDay(S.day)');
  assert.equal(ev('S.hs.own.length'), 0);
  assert.equal(ev('S.hs.ai'), 1);
  const B = J(ev, 'S.hs.boost');
  assert.ok(near(B.f, 0.15) && B.until === s + 180, JSON.stringify(B));
  ev('compute()');
  assert.ok(ev("cxMul('grow','DE')") > grow0, 'users grow faster');
  assert.ok(near(ev('R.hs.ai'), ev('R.hs.urev') * B.f, 1e-6 * ev('R.hs.urev')), 'inference sells: +f of what users pay (#500)');
  assert.ok(near(ev('R.rev.eyeballs'), rev0 * (1 + B.f), 1e-6 * rev0), 'and the revenue shows it');
  assert.equal(ev('hsAiOn()'), true);
  ev("S.offers=[];for(let i=0;i<60;i++)S.offers.push(hsOffer('startup',S.home,5))");
  assert.ok(ev("S.offers.some(o=>o.p.includes('ai'))"), 'tenants now buy Azzure ClosedAI Service');
  // When the boost runs out, things go back to normal.
  ev('S.day=S.hs.boost.until;hsTrafficDay(S.day);compute()');
  assert.equal(ev("cxMul('rev','DE')"), 1);
  assert.equal(ev('R.hs.ai'), 0);
  assert.deepEqual(errors, []);
});

test('saves: every field repaired, junk dropped, old Hyperscaler saves load, a round trip keeps it all', (t) => {
  const { ev, errors } = net(t, 3);
  ev("S.hs.rg.fra.t=1;S.hs.rg.par.t=1;" + offer() + "S.hs.jo.push({id:'j2',n:'DeepThink Tank',a:'par',b:'fra',g:6400,wk:5,tb:1e6,fee:3e6,exp:S.day+5});ACT.hsJobTake({id:'j1'});ACT.hsTrain({city:'par',k:1});ACT.hsReplica({city:'fra',v:'par'});ACT.hsPath({a:'fra',b:'par',v:'scenic'});S.hs.lag['fra>par']=42;S.hs.boost={until:S.day+9,f:0.2};S.hs.ai=2;compute()");
  const s = J(ev, 'S');
  const back = J(ev, `(()=>{const r=parseSave(${lit(JSON.stringify(s))});return migrate(r.s);})()`);
  for (const k of ['rep', 'lag', 'jobs', 'own', 'boost', 'jo', 'pp', 'ai', 'jd']) assert.deepEqual(back.hs[k], s.hs[k], k);
  // An old Hyperscaler save from before phase 3: none of these fields.
  const old = { ...s, hs: { cc: s.hs.cc, rg: s.hs.rg, edge: {}, t1: 0, won: 0 } };
  const o = J(ev, `migrate(${JSON.stringify(old)}).hs`);
  assert.deepEqual([o.rep, o.lag, o.jobs, o.own, o.boost, o.jo, o.pp, o.ai, o.jd], [{}, {}, [], [], { until: 0, f: 0 }, [], {}, 0, 0]);
  const junk = {
    ...s, hs: {
      ...s.hs,
      rep: { fra: 'fra', par: 'zzz', ams: 'fra', nyc: 7, x: [] }, lag: { 'fra>par': 'lots', 'par>fra': 5, 'fra>fra': 3, 'fra>zzz': 9, 'a>b>c': 1, 'par>fra>': 2 },
      jobs: [{ id: 'a', a: 'fra', b: 'par', g: 'x', tb: -5, done: 99, due: 'soon', fee: -3 }, { id: 'a', a: 'fra', b: 'par' }, { a: 'fra', b: 'par' }, { id: 'c', a: 'fra', b: 'fra' }, 'junk'],
      own: [{ id: 'o', a: 'par', b: 'fra', k: 9, n: -2, done: 'x' }, { id: 'p', a: 'par', b: 'fra' }],
      boost: { until: 'later', f: 7 }, jo: [{ id: 'q', a: 'fra', b: 'atlantis' }, { id: 'r', a: 'fra', b: 'par', wk: 99, g: 1e9 }], pp: { 'fra|par': 'warp', 'par|fra': 'scenic', 'ams|fra': 'diverse' }, ai: 'many', jd: -1,
    },
  };
  const m = J(ev, `migrate(${JSON.stringify(junk)}).hs`);
  assert.deepEqual(m.rep, {});
  assert.deepEqual(m.lag, { 'par>fra': 5 });
  assert.equal(m.jobs.length, 1);
  assert.deepEqual([m.jobs[0].g, m.jobs[0].tb, m.jobs[0].done, m.jobs[0].due, m.jobs[0].fee], [3200, 1, 1, 0, 0]);
  assert.equal(m.own.length, 1);
  assert.deepEqual([m.own[0].k, m.own[0].n, m.own[0].done, m.own[0].g], [2, 0, 0, 6400]);
  assert.deepEqual(m.boost, { until: 0, f: 1 });
  assert.deepEqual(m.jo.map((x) => [x.id, x.wk, x.g]), [['r', 8, 30000]], 'capped at 30 Tbps (a supercluster leg runs up to 25.6)');
  assert.deepEqual(m.pp, {});
  assert.deepEqual([m.ai, m.jd], [0, 0]);
  ev(`S=migrate(${JSON.stringify(junk)});compute();for(let i=0;i<3;i++)dayTick()`);
  // Outside the charter none of it exists.
  assert.equal(ev(`(()=>{const x=migrate(${lit({ ...s, charter: 'global' })});return x.hs===undefined})()`), true);
  assert.deepEqual(errors, []);
});

// East-west traffic as real clouds have it: every region ships logs, analytics and training data to the data lake (the
// biggest region), a share of its users' traffic that grows with the level; what does not arrive costs revenue.
test('the data lake: regions ship data to the biggest region, more with each level, and stale data costs revenue', (t) => {
  const { ev, errors } = net(t, 3);
  ev('S.hs.rg.fra.t=1;compute()');
  assert.equal(ev('R.hs.lake.c'), 'fra', 'the biggest region holds the lake');
  const u = ev('R.hs.rg.par.u');
  assert.ok(u > 100, 'Paris serves its users');
  assert.equal(ev('hsLakeF()'), 0.5, 'level 8: half of the users\' traffic');
  assert.ok(near(ev("R.hs.lake.rg.par.want"), u * 0.5));
  assert.ok(near(ev('R.hs.lake.got'), ev('R.hs.lake.want')), 'a fat backbone carries it all');
  assert.equal(ev('hsFresh(R)'), 1);
  assert.ok(ev('R.hs.btw') >= ev('R.hs.lake.got') + ev('R.hs.rep.par.got') - 1e-6, 'it counts between regions');
  const rev = ev("hsRev(R,'DE')+hsRev(R,'FR')");
  // Early levels have no lake; the share grows to 80% at the top.
  ev('S.lvl=2;compute()');
  assert.equal(ev('R.hs.lake.want'), 0);
  ev('S.lvl=13;compute()');
  assert.ok(near(ev('hsLakeF()'), 0.8));
  // A thin backbone: the lake goes stale, and revenue falls by up to a tenth.
  ev("S.lvl=8;for(const l of S.links)l.tier=0;compute()");
  const f = ev('hsFresh(R)');
  assert.ok(f < 1, 'stale: ' + f);
  assert.ok(near(ev("hsRev(R,'DE')+hsRev(R,'FR')") / (rev * ev("(hsQ(R,'DE')*S.hs.cc.DE.d+hsQ(R,'FR')*S.hs.cc.FR.d)") / ev("(hsQ(R,'DE')*S.hs.cc.DE.d+hsQ(R,'FR')*S.hs.cc.FR.d)")), ev('hsFreshF(R)'), 0.2));
  assert.ok(near(ev('hsFreshF(R)'), 1 - 0.1 * (1 - f)));
  // The cloud card says so.
  ev('renderAll()');
  assert.match(ev("document.body.textContent"), /Data lake in Frankfurt: .* arrive · \d+% fresh\. Stale data costs/);
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-video ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler's own video platform, Tubular (38-hyper-video.js): launched once from level 6, its audience builds up
// to 1.5 times what users pulled before; most of it is servable from edge stacks at the front doors, a Gbps of it earns
// less than other traffic, and its uploads are copied to the replica.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function cloud() {
  const g = load({ seed: 3 });
  g.ev("ACT.start({});ACT.charter({k:'hyper'});HS_ZC.s=S;HS_ZC.m.set('DE',[[ccInfo('DE').main,1]]);HS_LAKE[0]=99;S.cash=1e9;S.nextFail=S.nextEvent=1e9;" +
    "S.pops[S.home].rgen=RG_TOP;ACT.buyTransit({city:S.home,net:'cog',tier:3});S.hs.rg[S.home]={t:2,ready:0,mw:60};S.hs.pw[S.home]=hsPwDef(S.home);S.hs.pw[S.home].cap=1000;" +
    "ACT.hsLaunch({cc:'DE'});S.hs.cc.DE.d=400;compute()");
  return g;
}
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;

test('video is mostly served at the edge, earns less per Gbps, and copies its uploads to the replica', () => {
  const { ev, errors } = cloud();
  const D0 = ev('R.hs.cc.DE.D');
  ev(`S.lvl=6;ACT.hsVidLaunch();S.day+=${200};compute()`);
  assert.ok(near(ev('R.hs.cc.DE.D'), D0 * 2.5), 'users pull 2.5 times as much');
  // Revenue: the 1.5x of video earns 30% a Gbps: 1.45 times as much in all (as served).
  const want = ev("S.hs.cc.DE.d*2.5*hsVidRev()*hsQ(R,'DE')*HS_RATE*hsRateF('DE')*cxMul('rev','DE')*hsFreshF(R)");
  assert.ok(near(ev("hsRev(R,'DE')"), want, 1e-6), 'revenue counts the video at its own price');
  assert.ok(near(ev('hsVidRev()') * 2.5, 1.45));
  // An edge stack at the door: the edge share grows from a quarter to (0.25 + 1.5 x 0.8) / 2.5 = 58%.
  ev(`S.hs.edge[S.home]=1;compute()`);
  assert.ok(near(ev('hsEdgeSh()'), (0.25 + 1.2) / 2.5));
  assert.ok(near(ev('R.hs.cc.DE.st'), ev('R.hs.cc.DE.D') * ev('hsEdgeSh()'), 1e-3), 'served at the door');
  // The card tells the audience and the edge share.
  ev('renderAll()');
  assert.match(ev('document.body.textContent'), /Tubular: .* of video, 100% of its audience · \d+% served by edge stacks near users\./);
  assert.deepEqual(errors, []);
});
})();
