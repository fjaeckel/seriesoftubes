// Hyperscaler mode: regions, zones, demand, the AI rivals, ops and its screens. (part 4 of 4)
// One block per area, each in a function of its own so their names never clash.

// ─── hyper-badges ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler's badges and share card (88-days/26-hyper-badges.js): each badge from its own fact, the counters that
// record what leaves no trace (a protest won, a model that hallucinated, a price war matched to the end), none of them in
// a classic game, and the share card's rows for the charter, in every language.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
function start(t, opts = {}) {
  const h = load({ seed: 7, ...opts });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;compute()");
  return h;
}
const IDS = ['hs_rg1', 'hs_drill1', 'hs_prot', 'hs_ontime', 'hs_ship', 'hs_flop', 'hs_spare', 'hs_lost', 'hs_survive', 'hs_cont', 'hs_war', 'hs_super', 'hs_aiwan', 'hs_fresh', 'hs_viral', 'hs_edge', 'hs_pond', 'hs_world', 'hs_fabric', 'hs_frontier', 'hs_notransit', 'hs_smr'];
const ok = (ev, id) => ev(`BADGES.find(b=>b.id==='${id}').ok()`);

test('the Hyperscaler badges: one per milestone, the existing two integrated, no duplicates', (t) => {
  const { ev, errors } = start(t);
  const all = J(ev, 'BADGES.map(b=>b.id)');
  assert.equal(new Set(all).size, all.length, 'badge ids are unique');
  for (const id of IDS.concat(['hs_t1', 'cloud9'])) assert.ok(all.includes(id), id);
  assert.equal(all.filter((id) => /^hs_|^cloud9$/.test(id)).length, IDS.length + 2);
  for (const id of IDS) assert.equal(ok(ev, id), false, `${id} not earned at the start`);
  assert.equal(ev("BADGES.find(b=>b.id==='hs_cont').d"), 'Run regions on 5 continents.', 'the mark comes from Cloud Nine');
  assert.deepEqual(errors, []);
});

test('the share card: regions, continents, users, the peak between regions and Cloud Nine', (t) => {
  const { ev, errors } = start(t);
  ev("ACT.hsLaunch({cc:'DE'});ACT.hsLaunch({cc:'FR'});S.hs.rg.par={t:1,ready:S.day,mw:20};S.hs.rg.nyc={t:1,ready:S.day,mw:20};S.hs.bpk=1234;S.hs.drill['fra|par']=1;compute()");
  const rows = J(ev, 'hsShareRows([])');
  const m = Object.fromEntries(rows);
  assert.equal(m['☁️ Cloud Nine'], '2/5 continents');
  assert.equal(m.Regions, '3 on 2 continents');
  assert.match(m.Users, /in 2 countries$/);
  assert.equal(m['Peak between regions'], '1.23 Tbps');
  assert.equal(m['Drills passed'], '1');
  assert.ok(rows.length <= 9, 'fits the card');
  ev('S.hs.won=400');
  assert.equal(J(ev, 'hsShareRows([])')[0][1], ev('dateStr(400)'));
  // The card draws them, in place of a carrier's rows.
  assert.equal(ev('!!shareCanvas()'), true);
  ev("S.charter='global';delete S.hs");
  assert.equal(ev('!!shareCanvas()'), true, 'a classic card still draws');
  assert.deepEqual(errors, []);
});

for (const lang of ['ja']) {
  test(`${lang}: the badges and share rows render`, (t) => {
    const { ev, errors } = start(t, { lang });
    const raw = (s) => /hyper_badges\.|\{[a-z]+\}|undefined|NaN/.test(s);
    for (const b of J(ev, "BADGES.filter(b=>/^hs_/.test(b.id)).map(b=>[b.t,b.d])")) for (const s of b) assert.ok(s && !raw(s), `${lang}: ${s}`);
    ev("ACT.hsLaunch({cc:'DE'});S.hs.won=10");
    for (const r of J(ev, 'hsShareRows([])')) for (const s of r) assert.ok(!raw(String(s)), `${lang}: ${s}`);
    assert.deepEqual(errors, []);
  });
}
})();

// ─── hyper-bot ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler's reference player (scripts/lib/hyper-bot.js), phase 4's gate: it plays the charter through the game's
// own actions from day 0, On-call, with the usual failures. Once it runs two regions or more with their replicas
// pinned and a failover drill passed, a region is taken out for real: its users fail over to the replica without
// losing data, are served well while it is down, and the outage counts as survived when it is back. The bot's progress
// a month at a time is printed as a diagnostic for the balance pass.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { install } = require('../scripts/lib/hyper-bot');

test('the reference bot plays a Hyperscaler and survives a region loss once it has replicas and drills', (t) => {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  install(ev);
  ev("beginGame('Cloud Bot','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();ACT.charter({k:'hyper'});UI.speed=0;closeModal();__hsBot.start()");
  // Day by day until it has two regions with a passed drill (and at most two and a half years).
  const out = JSON.parse(ev(`(()=>{const rows=[];for(let i=0;i<900;i++){__hsBot.day();dayTick();closeModal();if(S.lost)break;
    if(S.day%30===0)rows.push({day:S.day,lv:S.lvl||1,cash:Math.round(S.cash),users:Math.round(hsUsers()),peak:Math.round(S.stats.peak),rg:hsRgs().length,ct:hsCont(),ten:hsTen().length});
    if(hsRgs().length>=2&&Object.keys(S.hs.drill).length&&Object.keys(S.hs.rep).length>=2&&!S.hs.dx&&!Object.keys(S.hs.out).length&&hsRgs().some(c=>hsFailReady(c)&&hsLagAt(c)<HS_RISK&&hsHomedAt(c).length))break;}
    return JSON.stringify({rows,day:S.day,lost:!!S.lost});})()`));
  t.diagnostic('bot by month: ' + out.rows.map((r) => `d${r.day} lv${r.lv} $${Math.round(r.cash / 1000)}k ${r.users}G users peak ${r.peak}G ${r.rg} regions ${r.ct} cont ${r.ten} tenants`).join(' | '));
  assert.equal(out.lost, false, 'the bot never goes broke');
  assert.ok(out.day < 900, 'two regions, replicas and a passed drill within two and a half years');
  assert.equal(ev('S.hs.flost'), 0, 'no data lost to the failures it met on the way');
  assert.ok(ev("S.offers.concat(S.biz).every(o=>o.type==='cloud')"), 'cloud tenants only, never transit');
  // A real region failure: a region with users at home whose failover holds tonight (with a leased cage early on, the
  // newest region may not have users of its own yet).
  const c = ev('hsRgs().find(c=>hsFailReady(c)&&hsLagAt(c)<HS_RISK&&hsHomedAt(c).length)');
  const b = ev(`hsRepOf(${JSON.stringify(c)})`);
  const homed = JSON.parse(ev(`JSON.stringify(Object.fromEntries(hsHomedAt(${JSON.stringify(c)}).map(k=>[k,S.hs.cc[k].d])))`));
  assert.ok(Object.keys(homed).length > 0, 'users call the region home');
  const fsv = ev('S.hs.fsv');
  ev(`hsRegionFail(${JSON.stringify(c)},2,'test');compute()`);
  assert.equal(ev('S.hs.flost'), 0, 'no data lost: the backlog was under the limit');
  for (const [k, d] of Object.entries(homed)) assert.ok(ev(`S.hs.cc.${k}.d`) >= d - 1e-6, `${k} lost no users`);
  assert.equal(ev(`R.hs.fo[${JSON.stringify(c)}]`), b, 'its users fail over to its replica');
  for (const k of Object.keys(homed)) assert.ok(ev(`hsQ(R,'${k}')`) >= 0.9, `${k} is served well from the replica: ${ev(`hsQ(R,'${k}')`)}`);
  // The bot plays on; the region comes back, and the outage counts as survived.
  ev('for(let i=0;i<4;i++){__hsBot.day();dayTick();closeModal();}');
  assert.equal(ev(`!!S.hs.out[${JSON.stringify(c)}]`), false, 'the region is back');
  assert.equal(ev('S.hs.fsv'), fsv + 1, 'the failure was survived');
  assert.equal(ev('S.hs.flost'), 0);
  assert.ok(ev("S.done.hs_survive!==undefined&&S.done.hs_drill!==undefined&&S.done.hs_rep!==undefined"), 'its goals are met');
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-incidents ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Hyperscaler outages, phase 6 (85-incidents/71-hyper-incidents.js): grid trouble halves a region for a day or two, a
// replication storm triples a region's copies, a launch night on a region too small melts it, Route 66 going down sours
// every DNS tenant at once, an expired certificate shuts a front door; each is an incident with its rush fix; they read
// the chaos rule, wait for day 45, roll on hashes and never touch a classic game; saves; the Cloud tab and card.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)}});`;
// Regions in Frankfurt (a Server Barn), Paris and Amsterdam (Rack Shacks), transit at each, German and French users,
// Frankfurt replicating to Amsterdam; a startup tenant with DNS and one without.
// The director (38-hyper-director.js) lets outages in at their level, once introduced, with budget to spend: these tests
// start with all three.
const DIR = 'Object.assign(S.hs.dir,{b:9,i:Object.fromEntries(Object.keys(HS_DIR_INTRO).map(k=>[k,0]))});';
function cloud(t, seed = 7) {
  const h = load({ seed });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;ACT.buildPop({city:'par'});ACT.buildPop({city:'ams'});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;for(const c of ['fra','par','ams'])ACT.buyTransit({city:c,net:'cog',tier:3});" +
    "S.hs.rg.fra={t:1,ready:0,mw:20};S.hs.rg.par={t:0,ready:0,mw:5};S.hs.rg.ams={t:0,ready:0,mw:5};S.hs.cc.DE={d:600,since:0};S.hs.cc.FR={d:150,since:0};S.hs.rep.fra='ams';S.links=[];" +
    wave('fa', 'fra', 'ams', 3) + wave('fp', 'fra', 'par', 3) + wave('ap', 'ams', 'par', 3) +
    "S.offers=[];for(const [id,p] of [['t1',['vm','obj','dns']],['t2',['vm','obj']]]){const o=hsOffer('startup','fra',10);o.id=id;o.p=p;S.offers.push(o);ACT.accept({id})}" +
    "for(const b of S.biz)b.mood=60;" + DIR + "compute();hsDay(S.day);S.log=[]");
  return h;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));

test('grid trouble: a region serves half for a day or two; trucking in diesel ends it', (t) => {
  const { ev, errors } = cloud(t);
  const g0 = ev('R.hs.rg.fra.g');
  // The region is seeded on the day: the first day it lands on Frankfurt.
  const { i, d } = J(ev, "(()=>{let i=null,d=0;for(;d<50;d++){S.inc=[];i=hsIncFire('pow',d);if(i&&i.ref==='fra')break;}return {i,d}})()");
  assert.equal(i.type, 'hspow'); assert.equal(i.ref, 'fra');
  assert.ok(i.until - d >= 1 && i.until - d <= 2, 'a day or two');
  ev("S.inc[0].start=S.day;S.inc[0].until=S.day+2;compute()");
  assert.equal(ev('R.hs.rg.fra.g'), g0 * ev('HI_POW'), 'half its room');
  assert.equal(ev("incTitle('hspow')"), ev("tr('hyper_inc.t_pow')"));
  assert.ok(ev('S.hs.ic.pow') >= 1);
  const c0 = ev('S.cash'), cost = ev('S.inc[0].cost');
  ev("ACT.fixInc({id:S.inc[0].id});compute()");
  assert.equal(c0 - ev('S.cash'), cost);
  assert.equal(ev('R.hs.rg.fra.g'), g0, 'back in full');
  assert.deepEqual(errors, []);
});

test('outages read the chaos rule, wait for day 45, roll on hashes, and never touch a classic game', (t) => {
  const { ev, errors } = cloud(t);
  const run = (chaos, from, to) => ev(`(()=>{S.rules.chaos=${lit(chaos)};S.inc=[];for(const k in S.hs.ic)S.hs.ic[k]=0;window.__n=0;window.__r=Math.random;Math.random=()=>{__n++;return __r()};
    const d0=S.day;for(let d=${from};d<${to};d++){S.day=d;Object.assign(S.hs.dir,{c:null,q:0,b:9,t:d,ib:0});hsIncDay(d);S.inc=S.inc.filter(i=>i.until>d+1)}S.day=d0;Math.random=__r;
    return JSON.stringify([Object.values(S.hs.ic).reduce((a,x)=>a+x,0),__n])})()`);
  assert.deepEqual(JSON.parse(run('none', 45, 1045)), [0, 0], 'chaos off: never');
  assert.deepEqual(JSON.parse(run('normal', 0, 45)), [0, 0], 'never before day 45');
  const [n, rnd] = JSON.parse(run('normal', 45, 2045));
  assert.equal(rnd, 0, 'no random numbers drawn');
  // About one in forty days, with the director held open but for its one crisis at a time (an outage still on waits).
  assert.ok(n >= 12 && n <= 110, 'about one in forty days: ' + n);
  assert.equal(run('normal', 45, 2045), JSON.stringify([n, 0]), 'the same game rolls the same');
  // A classic game: no hook does anything, the failure kinds are as they were.
  const c = load({ seed: 3 });
  t.after(() => c.dom.window.close());
  c.ev("ACT.start({});S.cash=1e8;compute()");
  assert.equal(c.ev("S.hs===undefined"), true);
  assert.equal(c.ev("(()=>{for(let d=45;d<500;d++)hsIncDay(d);return S.inc.length})()"), 0);
  assert.equal(c.ev("hsRepX('fra')+hsIncNeed('dns')"), 2);
  assert.equal(c.ev("hsCertOut('fra')"), false);
  assert.deepEqual(errors, []); assert.deepEqual(c.errors, []);
});

test('saves: counters repaired; cloud outages pointing nowhere dropped; a classic save keeps none', (t) => {
  const { ev, errors } = cloud(t);
  ev("hsIncFire('dns');S.inc.push({id:'a',type:'hspow',ref:'fra',until:S.day+1,start:S.day,msg:'m',cost:1});S.inc.push({id:'b',type:'hspow',ref:'lon',until:S.day+1,start:S.day,msg:'m',cost:1});" +
    "S.inc.push({id:'c',type:'hscert',ref:'zzz',until:S.day+1,start:S.day,msg:'m',cost:1});S.inc.push({id:'d',type:'hsdns',ref:'nope',until:S.day+1,start:S.day,msg:'m',cost:1});S.hs.ic.pow='lots';S.hs.ic.cert=-4");
  const back = J(ev, '(()=>{const r=parseSave(JSON.stringify(S));const s=migrate(r.s);return {ic:s.hs.ic,inc:s.inc.map(i=>i.id+":"+i.type)}})()');
  assert.deepEqual(back.ic, { pow: 0, storm: 0, melt: 0, dns: 1, cert: 0 });
  assert.ok(back.inc.includes('a:hspow'));
  assert.ok(!back.inc.includes('b:hspow') && !back.inc.includes('c:hscert') && !back.inc.includes('d:hsdns'));
  assert.equal(back.inc.filter(x => x.endsWith(':hsdns')).length, 1);
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-model-income ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #500: a shipped model lifts what users pay by the +f its toast and card promise, no more: inference used to sell at a
// flat rate per user on top of that lift, so a big cloud's income nearly doubled while a model lasted and fell by
// $20M+ overnight when it ran out. Now the lift fades over the model's last HS_BOOST_FADE days, with a notice when it
// starts, and a flop is a dent in what users pay.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function cloud(t) {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});HS_ZC.s=S;for(const k of ['DE','FR'])HS_ZC.m.set(k,[[ccInfo(k).main,1]]);S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;" +
    "ACT.buildPop({city:'par'});for(const c in S.pops)S.pops[c].rgen=RG_TOP;ACT.buyTransit({city:S.home,net:'cog',tier:3});ACT.buyTransit({city:'par',net:'cog',tier:3});" +
    "S.hs.rg.par={t:0,ready:0,mw:5};S.hs.cc.DE={d:300,since:0};S.hs.cc.FR={d:300,since:0};S.day=1000;compute()");
  return h;
}
const users = (ev) => ev('R.hs.urev'), total = (ev) => ev('R.rev.eyeballs');
const close = (a, b, msg) => assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), `${msg}: ${a} vs ${b}`);

test('#500 a model adds exactly the +f it promises, from what users pay', (t) => {
  const { ev, errors } = cloud(t);
  const base = total(ev), u = users(ev);
  assert.ok(u > 0 && ev('R.hs.ai') === 0);
  ev('S.hs.ai=1;S.hs.boost={until:S.day+180,f:0.35};compute()');
  close(ev('R.hs.urev'), u, 'what users pay themselves is unchanged');
  close(ev('R.hs.ai'), 0.35 * u, 'inference is +35% of it');
  close(total(ev), base + 0.35 * u, 'and nothing more on top');
  // A cloud whose users pay less (a busy country, stale data) sells less inference too: it follows what they pay.
  ev('S.hs.cc.DE.d=0;S.hs.cc.FR.d=0;compute()');
  assert.equal(ev('R.hs.ai'), 0, 'no users, no inference');
  assert.deepEqual(errors, []);
});

test('#500 a model that shipped in an old save keeps its date and lift', (t) => {
  const { ev, errors } = cloud(t);
  ev('S.hs.ai=2;S.hs.boost={until:S.day+100,f:0.25};S=migrate(JSON.parse(JSON.stringify(S)));compute()');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.hs.boost)')), { until: ev('S.day') + 100, f: 0.25 });
  close(ev('R.hs.ai'), 0.25 * users(ev), 'inference from the old model');
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-moratorium-gen ──────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #474: a moratorium pauses new grid connections in a metro, and the refusal says to build elsewhere or build your own
// generation. Own generation that runs now powers a new region, an upgrade or the move out of a cage there, as far as
// its megawatts reach; the grid gives nothing new, the utility still takes no request, and no zone is built (M14).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)}});`;
// A Server Barn in Frankfurt and in Amsterdam (20 MW each) on big grids, a moratorium in Amsterdam from today.
function cloud(t) {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;S.rules=makeRules('freeze');ACT.buildPop({city:'ams'});ACT.buildPop({city:'par'});" +
    "HS_ZC.s=S;for(const k of ['DE','NL','FR'])if(ccInfo(k))HS_ZC.m.set(k,[[ccInfo(k).main,1]]);HS_LAKE[0]=99;for(const c in S.pops)S.pops[c].rgen=RG_TOP;for(const c of ['fra','ams','par'])ACT.buyTransit({city:c,net:'cog',tier:3});" +
    "S.hs.rg.fra={t:1,ready:0,mw:20};S.hs.rg.ams={t:1,ready:0,mw:20};for(const c of ['fra','ams','par']){S.hs.pw[c]=hsPwDef(c);S.hs.pw[c].cap=hsTown(c)+500;}" +
    "S.hs.cc.DE={d:300,since:0};S.hs.cc.NL={d:100,since:0};S.links=[];" + wave('fa', 'fra', 'ams', 3) +
    "compute();hsDay(S.day);S.hs.law.mor.ams={a:S.day,f:S.day,u:S.day+300,m:0};S.hs.law.mor.par={a:S.day,f:S.day,u:S.day+300,m:0};S.log=[]");
  return h;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
const said = ev => ev("document.getElementById('toasts').textContent");
const solar = (ev, c, ready) => ev(`S.hs.pw[${lit(c)}].own.push({k:'sol',ready:${ready}})`);

test('#474 own generation that runs powers an upgrade during a moratorium; the grid alone does not', (t) => {
  const { ev, errors } = cloud(t);
  const c0 = ev('S.cash');
  ev("ACT.hsRegion({city:'ams'})");
  assert.equal(ev('S.hs.rg.ams.up'), undefined, 'no own generation: refused, though the grid has room');
  assert.equal(ev('S.cash'), c0);
  // A solar farm still being built does not count.
  solar(ev, 'ams', 'S.day+10');
  ev("ACT.hsRegion({city:'ams'})");
  assert.equal(ev('S.hs.rg.ams.up'), undefined, 'the solar farm is not running yet');
  // Once it runs, its 40 MW carry a Campus (60 MW, 40 more than the Barn).
  ev("S.hs.pw.ams.own[0].ready=S.day;ACT.hsRegion({city:'ams'})");
  assert.equal(J(ev, 'S.hs.rg.ams.up').t, 2, 'the upgrade starts on own generation');
  assert.ok(ev('S.cash') < c0);
  // The next step (a Gulch, 140 MW more) is more than the farm makes: refused, and the notice says by how much.
  ev("S.hs.rg.ams={t:2,ready:0,mw:60};document.getElementById('toasts').innerHTML='';ACT.hsRegion({city:'ams'})");
  assert.equal(ev('S.hs.rg.ams.up'), undefined);
  assert.match(said(ev), /your own generation has 40 MW to spare, and this needs 140 MW/i);
  // The utility still takes no request.
  ev("ACT.hsUtil({city:'ams'})");
  assert.equal(ev('S.hs.pw.ams.q'), null);
  assert.deepEqual(errors, []);
});

test('#474 a new region and the move out of a cage run on own generation in a moratorium; a zone never does (M14)', (t) => {
  const { ev, errors } = cloud(t);
  ev("ACT.hsRegion({city:'par'})");
  assert.equal(ev('S.hs.rg.par'), undefined, 'no own generation in Paris: no new region');
  // Own generation needs a region in the metro to build, so a running farm is set up directly.
  solar(ev, 'par', 0);
  ev("ACT.hsRegion({city:'par'})");
  assert.equal(ev('S.hs.rg.par.t'), 1, 'a Server Barn on the solar farm');
  // A cage moves out into a Barn on own generation too.
  ev("S.hs.rg.par={t:HS_CAGE,ready:0,mw:0};ACT.hsColoOut({city:'par'})");
  assert.equal(J(ev, 'S.hs.rg.par.up').t, 1);
  // A zone: no new building in the metro, own generation or not.
  solar(ev, 'ams', 0);
  ev("document.getElementById('toasts').innerHTML='';ACT.hsZone({city:'ams'})");
  assert.equal(J(ev, "S.hs.az.ams||[]").length, 0);
  assert.doesNotMatch(said(ev), /own generation/i, 'the zone refusal does not send you to build generation');
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-plan ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler's forecasts and plan (60-features/38-hyper-forecast.js, 93-ui/58-hyper-plan.js): a region fills on
// the day its forecast said (within 10%), a fix that takes longer than the time left is marked "order now", the card's
// next step takes the most urgent forecast when nothing is on fire, the calendar lists the known dates in order, the
// NOC's plan and calendar and the Cloud tab's lines render at 360 px and at desktop width, the forecasts cost little
// and are worked out once, and the load history survives saves with junk repaired.
// These mechanics tests pin each country's users to its main city (one user zone) and keep the data lake out (it has
// its own test in hyperscaler-2.test.js); zones are tested in hyperscaler-4.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const wave = (id, a, b, tier) => `S.links.push({id:${lit(id)},a:${lit(a)},b:${lit(b)},kind:'wave',tier:${tier},km:Math.round(kmBetween(${lit(a)},${lit(b)})),mo:1,cut:0,ready:0,trench:${lit(id)}});`;
const J = (ev, x) => JSON.parse(ev(`JSON.stringify((${x})??null)`));
/* Frankfurt (home, a Server Barn) and Paris (a Rack Shack, 400 Gbps) with fat waves between them and big ports; French
   users fill Paris within weeks, German users have room in Frankfurt. Nothing on fire. */
function net(t, seed) {
  const h = load({ seed: seed || 11 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});HS_ZC.s=S;for(const k of ['DE','FR','NL','GB','US','BE','ES','IN'])if(ccInfo(k))HS_ZC.m.set(k,[[ccInfo(k).main,1]]);HS_LAKE[0]=99;S.cash=1e12;S.lvl=3;S.nextFail=S.nextEvent=1e9;for(const c of ['par','ams','lon','mad'])ACT.buildPop({city:c});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;for(const c of ['fra','par'])for(const n of ['cog','lvl'])ACT.buyTransit({city:c,net:n,tier:4});" +
    "S.hs.rg.fra={t:1,ready:0,mw:20};S.hs.rg.par={t:0,ready:0,mw:5};S.hs.cc.DE={d:300,since:0};S.hs.cc.FR={d:250,since:0};S.links=[];" +
    wave('fp', 'fra', 'par', 4) + wave('fp2', 'fra', 'par', 4) + wave('pa', 'par', 'ams', 3) + wave('pl', 'ams', 'lon', 3) + wave('pm', 'par', 'mad', 3) +
    "compute();hsDay(S.day);for(let i=0;i<4;i++)dayTick();S.log=[];UI.left='goals';UI.leftOpen=true;UI.sel=null;renderAll()");
  return h;
}

test('a region fills on the day its forecast said, within 10%', (t) => {
  const h = load({ seed: 21 }), { ev } = h;
  t.after(() => h.dom.window.close());
  // The home Rack Shack (400 Gbps) and German users growing into it; ports out far bigger, so the region is what fills.
  ev("ACT.start({});ACT.charter({k:'hyper'});HS_ZC.s=S;for(const k of ['DE','FR','NL','GB','US','BE','ES','IN'])if(ccInfo(k))HS_ZC.m.set(k,[[ccInfo(k).main,1]]);HS_LAKE[0]=99;S.cash=1e12;S.lvl=3;S.nextFail=S.nextEvent=1e9;for(const c in S.pops)S.pops[c].rgen=RG_TOP;" +
    "ACT.buyTransit({city:'fra',net:'cog',tier:4});ACT.buyTransit({city:'fra',net:'lvl',tier:4});S.hs.cc.DE={d:120,since:0};compute();for(let i=0;i<4;i++)dayTick()");
  const f = J(ev, 'hp().F.rg.fra'), d0 = ev('S.day');
  assert.ok(f.d > 10 && f.d < 120, `a forecast within reach (${f.d} days)`);
  assert.ok(f.rate > 0, 'it grows');
  assert.equal(J(ev, 'S.hs.lh.fra').length, 4, 'four days of history');
  assert.ok(f.hd !== null, 'the history makes a second guess');
  let full = null;
  for (let i = 0; i < 200 && full === null; i++) {
    ev('dayTick()');
    if (ev('R.hs.short>0.5||R.hs.rg.fra.load>=R.hs.rg.fra.g-0.5')) full = ev('S.day') - d0;
  }
  assert.ok(full !== null, 'it filled');
  assert.ok(Math.abs(full - f.d) <= Math.ceil(f.d * 0.1), `full on day ${full}, forecast ${f.d}`);
  assert.ok(J(ev, 'S.hs.lh.fra').length <= 14, 'history keeps two weeks');
});

test('the plan: soonest first, red "order now" when the fix takes longer than the time left', (t) => {
  const { ev } = net(t);
  const P = J(ev, 'hp().P');
  assert.ok(P.length > 0);
  assert.deepEqual(P.map((x) => x.d), P.map((x) => x.d).sort((a, b) => a - b), 'soonest first');
  const par = P.find((x) => x.k === 'rg' && x.c === 'par');
  assert.ok(par, 'Paris fills');
  assert.equal(par.fix, 'up');
  assert.equal(par.lead, 60, 'a Server Barn takes 60 days');
  assert.ok(par.d < 60 && par.red, `full in ${par.d} days, the barn takes 60: order now`);
  for (const x of P) assert.equal(x.red, x.lead === null || x.lead >= x.d, `red exactly when the fix is late (${x.k} ${x.c})`);
  // Not enough megawatts for the next tier: the fix is the utility first, and its lead adds up.
  ev("hsPwMk('par').cap=hsTown('par')+6;HP.k=''");
  const p2 = J(ev, "hp().P.find(x=>x.k==='rg'&&x.c==='par')");
  assert.equal(p2.fix, 'pw');
  assert.equal(p2.lead, 180 + 60);
  ev("hsPwMk('par').cap=hsGrid('par');HP.k=''");
  // A fix far enough ahead is in time; a front door whose ports fill in weeks gets a bigger port the same day.
  ev("S.transit=S.transit.filter(x=>x.city!=='fra');ACT.buyTransit({city:'fra',net:'cog',tier:3});compute()");
  const door = J(ev, "hp().P.find(x=>x.k==='door'&&x.c==='fra')");
  assert.ok(door && door.d > 1 && door.d <= 365, 'the smaller port fills within the year');
  assert.equal(door.fix, 'port');
  assert.equal(door.red, false, 'a port is ready the same day: in time');
  // The NOC row says so.
  ev("$('dash').hidden=false;UI.dtab='cloud';renderDash()");
  const row = ev("[...document.querySelectorAll('#hpPlan .hprow')].find(r=>/Paris region/.test(r.textContent)).outerHTML");
  assert.match(row, /hprow red/);
  assert.match(row, /Order now/);
  assert.match(row, /Takes: 60 days/);
  assert.match(row, /data-act="hsRegion"/);
  // Buying the barn moves the plan on the same day: the upgrade is coming.
  ev("ACT.hsRegion({city:'par'})");
  const p3 = J(ev, "hp().P.find(x=>x.k==='rg'&&x.c==='par')");
  assert.equal(p3.fix, 'coming');
});

test('saves: the load history repaired, absent in old saves and classic games', (t) => {
  const { ev } = net(t);
  const s = J(ev, 'S');
  assert.ok(Array.isArray(s.hs.lh.fra) && s.hs.lh.fra.length >= 4);
  const junk = { ...s, hs: { ...s.hs, lh: { fra: ['x', -5, 1e99, 12, ...Array(20).fill(3)], par: 'nope', zzz: [1, 2], lon: [4] } } };
  const m = J(ev, `migrate(${JSON.stringify(junk)}).hs.lh`);
  assert.equal(m.fra.length, 14);
  assert.ok(m.fra.every((v) => Number.isFinite(v) && v >= 0 && v <= 1e7));
  assert.equal(m.par, undefined);
  assert.equal(m.zzz, undefined, 'only regions the save has');
  assert.equal(m.lon, undefined);
  const old = { ...s, hs: { ...s.hs } };
  delete old.hs.lh;
  assert.deepEqual(J(ev, `migrate(${JSON.stringify(old)}).hs.lh`), {});
  const back = J(ev, `(()=>{const r=parseSave(${lit(JSON.stringify(s))});return migrate(r.s).hs.lh;})()`);
  assert.deepEqual(back, s.hs.lh);
  assert.equal(ev(`migrate(${JSON.stringify({ ...s, charter: 'global' })}).hs`), undefined, 'no S.hs outside the charter');
  ev(`S=migrate(${JSON.stringify(junk)});compute();for(let i=0;i<3;i++)dayTick()`);
  assert.ok(ev('S.hs.lh.fra.length') <= 14);
});

test('in Autarky the Hyperscaler plans glass, not waves, and the intern never tries to lease one', () => {
  const { ev, errors } = load();
  ev("beginGame('Autarky Cloud','fra',{mode:'normal',preset:'oncall',rules:{mods:['autarky']}});if(UI.pendGame)ACT.pitchSkip();ACT.charter({k:'hyper'})");
  assert.equal(ev("modeOn('autarky')&&hyper()"), true);
  assert.equal(ev("opsCtl('hswave')"), false, 'the wave order is off: there are no waves to lease');
  // A pair's wave fix now takes a dig's time and says so.
  ev("S.hs.rg.par={t:1,ready:0,mw:20};S.pops.par=S.pops.par||JSON.parse(JSON.stringify(S.pops.fra));S.hs.rep={fra:'par',par:'fra'}");
  const x = { fix: 'wave', c: 'fra', b: 'par' };
  assert.match(ev(`hpFixBtn(${JSON.stringify(x)},'sm')`), /Dig fiber/);
  assert.ok(ev("dfBuildDays(kmBetween('fra','par'))") > 1);
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-power ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler's power (38-hyper-power.js): grid budgets seeded per metro and shared with the town, the build gate
// that explains itself, the utility queue (and its lack of a promise), protests rolled on the AS number and the day,
// every answer to them, a protest won, heat reuse, own generation, the power bill in the month's costs, a region that
// serves less when a heatwave squeezes its grid, saves, and the power section on a phone and on a desktop.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { load } = require('./harness');

const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
// A Hyperscaler in Frankfurt with plenty of cash, its home country launched, transit at home and a POP in Amsterdam
// joined to it (Amsterdam: a small grid, 130 MW, the town drawing 87).
// Level 3, with the director (38-hyper-director.js) holding budget and every system introduced: protests come in every
// kind from level 3 (before it, only small ones).
const DIR = 'S.lvl=3;Object.assign(S.hs.dir,{b:9,i:Object.fromEntries(Object.keys(HS_DIR_INTRO).map(k=>[k,0]))});';
function start(opts = {}) {
  const page = load({ seed: 5, ...opts });
  page.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e9;ACT.hsLaunch({cc:'DE'});ACT.buyTransit({city:S.home,net:'cog',tier:1});"
    + "ACT.buildPop({city:'ams'});UI.via=null;UI.route=null;openLinkModal(S.home,'ams');ACT.buildLink({tier:1});closeModal();ACT.buyTransit({city:'ams',net:'cog',tier:1});" + DIR + "compute()");
  return page;
}
const lastLog = (ev, n = 3) => ev(`S.log.slice(0,${n}).map(x=>x.t).join(' | ')`);

test('grid budgets are seeded per metro, 40 to 600 MW, bigger in big metros, shared with the town', () => {
  const { ev, errors } = start();
  const all = J(ev, "CITIES.filter(c=>!c.off&&hsSite(c.id)).map(c=>[c.id,c.P,hsGrid(c.id),hsTown(c.id),hsGridP(c.id),hsCampus(c.id)])");
  assert.ok(all.length > 20);
  for (const [id, , cap, town, capP, campus] of all) {
    // The town draws half to seven tenths of what a grid for its people would be: the whole grid, except in a
    // campus town (Ashburn, Boardman, Luleå), whose grid was built for the data centers (HS_SITES).
    assert.ok(town >= capP * 0.5 - 1 && town <= capP * 0.7 + 1, 'the town draws half to seven tenths');
    if (campus) assert.equal(cap, ev(`HS_SITES.${id}`), id);
    else { assert.ok(cap >= 40 && cap <= 600, `cap ${cap}`); assert.equal(cap, capP, id); }
  }
  const g = all.filter(x => !x[5]);
  const by = g.slice().sort((a, b) => a[1] - b[1]), q = Math.floor(by.length / 4), avg = (L) => L.reduce((a, x) => a + x[2], 0) / L.length;
  assert.ok(avg(by.slice(-q)) > avg(by.slice(0, q)) + 50, 'big metros have bigger grids');
  // Seeded by the city, not by the game: another seed, the same grids.
  const other = load({ seed: 99 });
  other.ev("ACT.start({});ACT.charter({k:'hyper'})");
  assert.deepEqual(J(other.ev, "['fra','ams','lon','tok'].map(c=>[hsGrid(c),hsTown(c)])"), J(ev, "['fra','ams','lon','tok'].map(c=>[hsGrid(c),hsTown(c)])"));
  // A new Hyperscaler has power at home; the starter's 5 MW are drawn there, and free is what the town leaves.
  const P = J(ev, 'S.hs.pw.fra');
  assert.equal(P.cap, ev("hsGrid('fra')"));
  assert.equal(P.q, null);
  assert.ok(P.gw >= 25 && P.gw <= 50);
  assert.deepEqual(P.own, []);
  assert.equal(ev("hsMwUsed('fra')"), 5);
  assert.equal(ev("hsMwFree('fra')"), P.cap - ev("hsTown('fra')") - 5);
  assert.equal(ev("hsMwFree('ams')"), 130 - 87, 'no region yet in Amsterdam');
  assert.deepEqual(errors, []);
});

test('a build without the megawatts is refused, says why, and offers the utility queue', () => {
  const { ev, errors } = start();
  ev("hsPwMk('ams').cap=100");
  const cash = ev('S.cash');
  ev("ACT.hsRegion({city:'ams'})");
  assert.equal(ev("!!S.hs.rg.ams"), false);
  assert.equal(ev('S.cash'), cash, 'nothing paid');
  assert.match(lastLog(ev, 1), /No power for a Server Barn in Amsterdam: it needs 20 MW more, the grid has 13 MW free/);
  assert.match(ev("document.getElementById('toasts').innerHTML"), /hsUtil/, 'the toast offers the queue');
  // An upgrade is gated the same way: a Compute Campus needs 40 MW more than the Barn.
  ev("S.lvl=4;hsPwMk('ams').cap=130;S.hs.rg.ams={t:1,ready:0,mw:20};ACT.hsRegion({city:'ams'})");
  assert.equal(ev("!!S.hs.rg.ams.up"), false);
  assert.match(lastLog(ev, 1), /it needs 40 MW more, the grid has 23 MW free/);
  ev("hsPwMk('ams').cap=200;ACT.hsRegion({city:'ams'})");
  assert.equal(ev("S.hs.rg.ams.up.t"), 2, 'with the megawatts it goes ahead');
  assert.equal(ev("hsMwRes('ams')"), 60, 'and holds the new tier\'s megawatts while it is built');
  assert.deepEqual(errors, []);
});

test('the utility queue: a fee, 90 to 270 days, then the megawatts, or less, or later', () => {
  const { ev, errors } = start();
  const cash = ev('S.cash'), d0 = ev('S.day');
  ev("ACT.hsUtil({city:'ams'})");
  assert.equal(ev('S.cash'), cash - 1e6);
  const q = J(ev, 'S.hs.pw.ams.q');
  assert.equal(q.mw, 100);
  assert.ok(q.ready >= d0 + 90 && q.ready <= d0 + 270, `ready ${q.ready - d0} days on`);
  ev("ACT.hsUtil({city:'ams'})");
  assert.equal(ev('S.cash'), cash - 1e6, 'one request at a time');
  // Each answer is seeded on the day it falls due: find one of each.
  const find = (lo, hi) => ev(`(()=>{for(let d=S.day+1;d<S.day+5000;d++){const r=hstr(S.asn+'|'+d+'|ams|qr')%100;if(r>=${lo}&&r<${hi})return d;}return -1})()`);
  const full = find(45, 100), less = find(20, 45), late = find(0, 20);
  const s0 = ev('JSON.stringify(S.hs)');
  const due = (d) => ev(`S.hs=JSON.parse(${JSON.stringify(s0)});S.hs.pw.ams.q.ready=${d};S.day=${d};hsPwDay(${d})`);
  due(full);
  assert.equal(ev('S.hs.pw.ams.cap'), 230, 'the full +100 MW');
  assert.equal(ev('S.hs.pw.ams.q'), null);
  assert.match(lastLog(ev, 1), /gets its \+100 MW/);
  due(less);
  assert.equal(ev('S.hs.pw.ams.cap'), 180, 'half of it, found behind a vending machine');
  assert.match(lastLog(ev, 1), /vending machine/);
  due(late);
  assert.equal(ev('S.hs.pw.ams.cap'), 130, 'nothing yet');
  const q2 = J(ev, 'S.hs.pw.ams.q');
  assert.equal(q2.late, 1);
  assert.ok(q2.ready >= late + 60 && q2.ready <= late + 120);
  assert.match(lastLog(ev, 1), /squirrel/);
  ev(`S.day=S.hs.pw.ams.q.ready;hsPwDay(S.day)`);
  assert.ok(ev('S.hs.pw.ams.cap') > 130, 'late, but it comes: once late, never late again');
  assert.equal(ev('S.hs.pw.ams.q'), null);
  assert.deepEqual(errors, []);
});

test('own generation: solar, a substation, and a reactor that brings its own protest', () => {
  const { ev, errors } = start();
  const sup = ev("hsSupply('fra')");
  ev("S.lvl=2;ACT.hsGen({city:'fra',k:'sol'})");
  assert.equal(ev('S.hs.pw.fra.own.length'), 0, 'level 3');
  ev("S.lvl=3;ACT.hsGen({city:'fra',k:'sol'});ACT.hsGen({city:'ams',k:'sol'})");
  assert.equal(ev('S.hs.pw.fra.own.length'), 1);
  assert.equal(ev('!!(S.hs.pw.ams&&S.hs.pw.ams.own.length)'), false, 'only next to a region');
  assert.equal(ev("hsSupply('fra')"), sup, 'not before it is built');
  ev("S.day=S.hs.pw.fra.own[0].ready-1;dayTick()");
  assert.equal(ev("hsSupply('fra')"), sup + 40);
  assert.match(ev("S.log.slice(0,5).map(x=>x.t).join(' ')"), /Solar farm with batteries in Frankfurt is running/);
  // Its megawatts cost less than the grid's.
  ev("S.hs.rg.fra={t:2,ready:0,mw:60}");
  const withSun = ev("hsPwBill('fra')");
  ev("S.hs.pw.fra.own=[]");
  assert.ok(withSun < ev("hsPwBill('fra')"));
  // The reactor at level 9: the Cooling Tower Truthers turn up every time.
  ev("S.lvl=9;delete S.hs.prot.fra;ACT.hsGen({city:'fra',k:'smr'})");
  assert.equal(ev("S.hs.pw.fra.own[0].k"), 'smr');
  const p = J(ev, 'S.hs.prot.fra');
  assert.equal(p.on, 'smr');
  assert.equal(p.g, 3);
  assert.ok(['block', 'delay'].includes(p.kind));
  ev("ACT.hsGen({city:'fra',k:'smr'})");
  assert.equal(ev("S.hs.pw.fra.own.length"), 1, 'one reactor per metro');
  const cash = ev('S.cash');
  ev("ACT.hsMove({city:'fra'})");
  assert.equal(ev("S.hs.pw.fra.own.length"), 0, 'called off');
  assert.equal(ev('S.cash'), cash + 18e6);
  assert.deepEqual(errors, []);
});

test('the power bill: every region\'s megawatts at their country\'s price, swung by events', () => {
  const { ev, errors } = start();
  assert.equal(ev("hsPwBill('fra')"), 0, 'the starter\'s 5 MW at home are on the house');
  ev("S.hs.rg.ams={t:1,ready:0,mw:20};compute()");
  const bill = ev("hsPwBill('ams')");
  assert.equal(bill, 20 * ev("hsPwPrice('ams')"));
  assert.ok(Math.abs(ev('R.cost.cloud') - (ev('HS_T[0].mo+HS_T[1].mo') + bill)) < 1e-6, 'regions\' monthly cost includes power');
  assert.ok(ev("hsPwPrice('fra')") > ev("hsPwPrice('dal')"), 'German power is dearer than Texan');
  ev("S.hs.pev.push({k:'crunch',reg:'EU',until:S.day+30});compute()");
  assert.equal(ev("hsPwPrice('ams')"), ev("Math.round(HS_PW_MO*hsPwF('ams')*2)"));
  assert.ok(ev("hsPwBill('ams')") > bill * 1.9, 'an energy crunch doubles it');
  // Events start seeded on the AS number and the day, toast, and end.
  ev("S.hs.pev=[]");
  const d = ev("(()=>{for(let d=S.day+1;d<S.day+5000;d++)if(hstr(S.asn+'|'+d+'|EU|pev')%1000<4)return d;})()");
  ev(`S.day=${d};hsPwDay(${d})`);
  assert.equal(ev("S.hs.pev[0].k"), 'heat');
  assert.match(lastLog(ev, 1), /Heatwave in Europe/);
  ev("S.day=S.hs.pev[0].until;hsPwDay(S.day)");
  assert.equal(ev("S.hs.pev.length"), 0);
  assert.deepEqual(errors, []);
});

test('saves: power fields repaired, old Hyperscaler saves get seeded defaults, classic games have no S.hs', () => {
  const { ev, errors } = start();
  ev("S.hs.rg.ams={t:1,ready:0,mw:20};ACT.hsUtil({city:'ams'});S.lvl=3;ACT.hsGen({city:'fra',k:'sol'});S.hs.prot.ams={until:S.day+50,kind:'cost',g:2,on:'rg'};S.hs.pev.push({k:'heat',reg:'EU',until:S.day+9});ACT.hsHeat({city:'ams'})");
  const s = J(ev, 'S');
  const back = J(ev, `(()=>{const r=parseSave(${lit(JSON.stringify(s))});return migrate(r.s);})()`);
  assert.deepEqual(back.hs, s.hs, 'a round trip keeps everything');
  const junk = { ...s, hs: { ...s.hs,
    pw: { fra: { cap: 'lots', q: { mw: -5, ready: 'soon' }, gw: 500, own: [{ k: 'sol', ready: 3 }, { k: 'sol' }, { k: 'sol' }, { k: 'fusion' }, 7], heat: 'warm' }, zzz: { cap: 5 }, ams: 'x' },
    prot: { ams: { until: 'never', kind: 'riot' }, fra: { until: 9, kind: 'block', g: 99, on: 'moon' }, zzz: { kind: 'delay' } },
    pev: [{ k: 'heat', reg: 'EU', until: 5 }, { k: 'heat', reg: 'EU', until: 6 }, { k: 'snow', reg: 'EU' }, { k: 'crunch', reg: 'XX' }, null] } };
  const m = J(ev, `migrate(${JSON.stringify(junk)})`);
  const D = J(ev, "hsPwDef('ams')");
  assert.deepEqual(m.hs.pw.fra, { cap: ev("hsGrid('fra')"), q: { mw: 1, ready: 0, late: 0 }, gw: 100, own: [{ k: 'sol', ready: 3 }, { k: 'sol', ready: 0 }] });
  assert.deepEqual(m.hs.pw.ams, D, 'junk becomes the seeded default for a region\'s metro');
  assert.equal(m.hs.pw.zzz, undefined);
  assert.deepEqual(m.hs.prot, { fra: { until: 9, kind: 'block', g: 3, on: 'rg' } });
  assert.deepEqual(m.hs.pev, [{ k: 'heat', reg: 'EU', until: 5 }]);
  // An old Hyperscaler save from before power: seeded defaults.
  const old = { ...s, hs: { ...s.hs } };
  delete old.hs.pw; delete old.hs.prot; delete old.hs.pev;
  const o = J(ev, `migrate(${JSON.stringify(old)})`);
  assert.deepEqual(Object.keys(o.hs.pw).sort(), ['ams', 'fra']);
  assert.deepEqual(o.hs.pw.fra, J(ev, "hsPwDef('fra')"));
  assert.deepEqual([o.hs.prot, o.hs.pev], [{}, []]);
  ev(`S=migrate(${JSON.stringify(old)});compute();for(let i=0;i<3;i++)dayTick()`);
  assert.equal(ev('charter()'), 'hyper');
  // Classic games: no S.hs, and the hooks stay out of the way.
  const g = J(ev, `migrate(${JSON.stringify({ ...s, charter: 'global' })})`);
  assert.equal(g.hs, undefined);
  const c = load({ seed: 5 });
  c.ev("ACT.start({});ACT.charter({k:'global'});compute();dayTick()");
  assert.equal(c.ev('S.hs'), undefined);
  assert.equal(c.ev("siteRoom(100,S.home)"), 100);
  assert.deepEqual(c.errors, []);
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-resale ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Reselling your own fiber, phase 6 (38-hyper-resale.js): the resale desk, Glass Half Full Wholesale, offers carriers a
// spare pair (an IRU: up front, then a little a month) or a managed wave, only on fiber you built; what you sell is gone
// from your own replication and training; it is priced well below tenants, never IP transit or an L2VPN, never counts
// toward levels or goals; the capacity market stays out of this charter; the intern asks every month; saves; screens.
// These mechanics tests pin each country's users to its main city (one user zone) and keep the data lake out (it has
// its own test in hyperscaler-2.test.js); zones are tested in hyperscaler-4.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { load } = require('./harness');

/* Regions in Frankfurt and Paris (Rack Shacks, 400 Gbps each), German and French users at home in each. Your own dark
   fiber Frankfurt–Paris (df1, two 400G optics, one pair lit of four) and a leased one Frankfurt–Amsterdam (df2). */
const df = (id, a, b, own, n) => `S.links.push({id:'${id}',a:'${a}',b:'${b}',kind:'df',own:${own},sys:'roadm',ch:Array(${n}).fill('zr4'),km:Math.round(kmBetween('${a}','${b}')*1.05),ready:0,day:0,cut:0,mo:100,trench:'${own ? 'own:' : ''}${id}',pairs:1});`;
function net(t, seed = 7) {
  const h = load({ seed });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});HS_ZC.s=S;for(const k of ['DE','FR','NL','GB','US','BE','ES','IN'])if(ccInfo(k))HS_ZC.m.set(k,[[ccInfo(k).main,1]]);HS_LAKE[0]=99;S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;ACT.buildPop({city:'par'});ACT.buildPop({city:'ams'});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;ACT.buyTransit({city:S.home,net:'cog',tier:3});ACT.buyTransit({city:'par',net:'cog',tier:3});S.offers=[];" +
    "S.hs.rg.par={t:0,ready:0,mw:5};S.hs.cc.DE={d:300,since:0};S.hs.cc.FR={d:400,since:0};S.links=[];" + df('df1', 'fra', 'par', true, 2) + df('df2', 'fra', 'ams', false, 2) + 'compute()');
  return h;
}
const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
const offer = (k, g = 0, l = 'df1') => `(()=>{const L=S.links.find(x=>x.id==='${l}'),P=hsrPrice(L,'${k}',${g}),o={id:'r'+S.hs.rs.o.length+Math.random().toString(36).slice(2,6),l:'${l}',k:'${k}',g:${g},n:'Photon Express',up:P.up,mo:P.mo,exp:S.day+9};S.hs.rs.o.push(o);return o.id})()`;

test('the desk sells only fiber you built: a spare pair as an IRU, paid up front, never lit by you afterwards', (t) => {
  const { ev, errors } = net(t);
  assert.equal(ev("hsrPairs(S.links[0])"), 3, 'four pairs in the trench, one lit');
  assert.equal(ev("hsrPairs(S.links[1])"), 0, 'leased glass is not yours');
  assert.deepEqual(J(ev, 'hsrWaveG(S.links[1])'), []);
  // Offers only ever land on your own fiber.
  for (let i = 0; i < 12; i++) ev('S.hs.rs.o=[];S.hs.rs.nx=S.day;hsrDay(S.day);S.day++');
  assert.ok(ev("S.hs.rs.o.length") >= 1);
  const os = J(ev, "(()=>{const out=[];for(let d=0;d<40;d++){S.hs.rs.o=[];hsrSpawn(S.day+d);out.push(...S.hs.rs.o);}S.hs.rs.o=[];return out})()");
  assert.ok(os.length > 5 && os.every((o) => o.l === 'df1'), os.map((o) => o.l).join());
  assert.ok(os.some((o) => o.k === 'iru') && os.some((o) => o.k === 'w'), 'pairs and waves');
  assert.ok(os.every((o) => o.k === 'iru' || [100, 400].includes(o.g)));
  // A leased fiber's offer (an old save, say) is refused.
  ev('S.hs.rs.o=[]');
  const bad = ev(offer('iru', 0, 'df2'));
  ev(`ACT.hsrTake({id:'${bad}'})`);
  assert.equal(ev("S.biz.length"), 0);
  // An IRU: a sum up front, a small fee a month, a carrier on the fiber; the trench has one spare pair fewer.
  const id = ev(offer('iru'));
  const o = J(ev, `S.hs.rs.o.find(x=>x.id==='${id}')`);
  assert.ok(o.up > 20 * o.mo, `mostly up front: ${o.up} then ${o.mo}/mo`);
  ev('after()');
  const cash = ev('S.cash');
  ev(`ACT.hsrTake({id:'${id}'})`);
  const b = J(ev, "S.biz.find(b=>b.type==='dfpair')");
  assert.equal(b.link, 'df1');
  assert.equal(b.gh, 1);
  assert.equal(b.rate, o.mo);
  assert.ok(b.te - ev('S.day') >= 3600, 'a 10 to 20 year term');
  assert.equal(ev('S.cash') - cash, o.up);
  assert.equal(ev("hsrPairs(S.links[0])"), 2);
  // Two pairs sold: one more you can still light, then none.
  ev(`ACT.hsrTake({id:${offer('iru')}})`);
  assert.equal(ev("S.biz.filter(b=>b.type==='dfpair').length"), 2);
  ev("const L=S.links[0];L.pairs=2;L.ch=Array(chMax(L)).fill('zr4');S.log=[];ACT.addPair({id:'df1'})");
  assert.equal(ev('S.links[0].pairs'), 2, 'that pair is the carrier\'s');
  assert.match(ev('JSON.stringify(S.log)'), /sold as an IRU/);
  assert.deepEqual(errors, []);
});

test('a route of your own cable system with its unlit pair sold lights a spare one, at the price on its button', (t) => {
  const { ev, errors } = net(t);
  ev("for(const g of GOALS)S.done[g.id]=0;S.lvl=10;ACT.buildPop({city:'lis'});ACT.buildPop({city:'nyc'});ACT.buildSys({lands:['lis','nyc'],routes:'lis-nyc:2'});S.day=S.links.find(l=>l.cs).ready+1");
  ev("after();window.L=S.links.find(l=>l.cs);L.ch=[Object.keys(OPT).find(k=>optG(k,L)>0)];L.ch=Array(chMax(L)).fill(L.ch[0]);S.biz.push({id:'i1',type:'dfpair',link:L.id})");
  const q = J(ev, 'sysLitQuote(L)'), cash = ev('S.cash');
  assert.deepEqual([q.why, q.own, q.take], ['', false, []]);
  ev('ACT.addPair({id:L.id})');
  assert.deepEqual(J(ev, '[L.fp,L.pairs]'), [3, 2]);
  assert.equal(ev('S.cash'), cash - q.cost);
  assert.deepEqual(errors, []);
});

test('never transit, never an L2VPN, never a tenant; priced well below tenants; never counts toward levels or goals', (t) => {
  const { ev, errors } = net(t);
  ev("S.offers=[];for(let d=0;d<60;d++){hsrSpawn(S.day+d);for(const o of S.hs.rs.o.slice())ACT.hsrTake({id:o.id});S.hs.rs.o=[];compute()}");
  const types = J(ev, '[...new Set(S.biz.map(b=>b.type))].sort()');
  assert.ok(types.length >= 1 && types.every((k) => k === 'dfpair' || k === 'mwave'), types.join());
  assert.ok(ev("S.biz.every(b=>BIZ_T[b.type].fiber&&!BIZ_T[b.type].l2&&b.type!=='transit'&&b.type!=='cloud')"));
  assert.equal(ev('hsTen().length'), 0, 'carriers, not tenants');
  assert.ok(ev("S.offers.every(o=>o.type==='cloud')"));
  // A 100G wave earns a small fraction of what 100G of tenants pays.
  const per = ev("hsrPrice(S.links[0],'w',100).mo/100"), ten = ev("Math.min(...Object.values(CLOUD_TENANTS).map(K=>cloudRate(K.p)))");
  assert.ok(per < ten / 4, `${per}/Gbps vs ${ten}/Gbps`);
  // Levels and goals: the same with or without the sales, however much they bring in.
  ev('compute()');
  const lv = ev('custLevel()'), gs = J(ev, 'goals().map(g=>!!g.ok())'), peak = ev('R.served'), btw = ev('R.hs.btw');
  ev("for(const b of S.biz)b.rate*=1000;compute()");
  assert.ok(ev('R.rev.business') > 2e5, 'rich: ' + ev('R.rev.business'));
  assert.equal(ev('custLevel()'), lv);
  assert.deepEqual(J(ev, 'goals().map(g=>!!g.ok())'), gs);
  assert.equal(ev('R.served'), peak);
  assert.ok(ev('R.hs.btw') <= btw + 1e-9);
  // The capacity market does not trade a Hyperscaler's fiber, and its tab is not there.
  ev("S.biz=[];S.cm.p.spec.on=S.cm.p.w100.on=S.cm.p.w400.on=S.cm.p.iru.on=true;S.cm.p.spec.min=S.cm.p.w100.min=S.cm.p.iru.min=1;cmRelist();for(let i=0;i<200;i++)cmDay(S.day+i)");
  assert.equal(ev('S.biz.length'), 0);
  assert.doesNotMatch(ev('dashTabs()'), /dashTab.*"market"/);
  // Waves sold to other players: only on fiber you built.
  assert.deepEqual(J(ev, 'fedWaveLit()'), ['fra|par']);
  assert.equal(ev("fedWaveRoom('ams','fra',100)"), false);
  assert.deepEqual(errors, []);
});

test('the intern asks about the Spare Pair Affair every month; a launch freeze holds sales; saves', (t) => {
  const { ev, dom, errors } = net(t);
  ev(`ACT.hsrTake({id:${offer('iru')}});S.log=[];S.hs.rs.mo=-1;hsrDay(S.day)`);
  assert.match(ev('JSON.stringify(S.log)'), /Spare Pair Affair/);
  ev('S.log=[];hsrDay(S.day)');
  assert.doesNotMatch(ev('JSON.stringify(S.log)'), /Spare Pair Affair/, 'once a month');
  ev('S.day+=31;hsrDay(S.day)');
  assert.match(ev('JSON.stringify(S.log)'), /Spare Pair Affair/);
  // Frozen: no sales.
  const id = ev(offer('w', 100));
  ev("CX_FREEZE.push(()=>({show:'a test',until:S.day+1}))");
  ev(`ACT.hsrTake({id:'${id}'})`);
  assert.ok(ev(`S.hs.rs.o.some(o=>o.id==='${id}')`), 'refused during the freeze');
  ev('CX_FREEZE.pop()');
  // The card offers it, in rows of two buttons, on a phone and a desktop.
  for (const w of [1280, 360]) {
    ev(`window.innerWidth=${w};renderAll()`);
    const card = ev('hsCard()');
    assert.match(card, /Glass Half Full Wholesale: 1 sale/);
    assert.match(card, /Photon Express: 1× 100G managed wave on your Frankfurt–Paris fiber/);
    const d = dom.window.document.createElement('div');
    d.innerHTML = card;
    for (const b of d.querySelectorAll('.btns')) assert.ok(b.querySelectorAll('button').length <= 2);
  }
  ev("selectLink('df2');renderPanel()");
  assert.match(ev("$('panel').textContent"), /Leased glass is not yours to resell/);
  // Saves: a round trip keeps it; junk is repaired; an old save gets the defaults.
  const s = J(ev, 'S');
  const back = J(ev, `(()=>{const r=parseSave(${lit(JSON.stringify(s))});return migrate(r.s);})()`);
  assert.deepEqual(back.hs.rs, s.hs.rs);
  assert.equal(back.biz.find((b) => b.type === 'dfpair').gh, 1);
  const old = { ...s, hs: { ...s.hs } };
  delete old.hs.rs;
  assert.deepEqual(J(ev, `migrate(${JSON.stringify(old)}).hs.rs`), { o: [], nx: s.day + 60, mo: -1 });
  const junk = { ...s, hs: { ...s.hs, rs: { o: [{ id: 'a', l: 'df2', k: 'iru' }, { id: 'b', l: 'df1', k: 'zz', g: 7, up: -5, mo: 'x' }, { id: 'b', l: 'df1' }, 'x', { l: 'df1' }], nx: 'soon', mo: 'may' } } };
  const m = J(ev, `migrate(${JSON.stringify(junk)}).hs.rs`);
  assert.deepEqual(m.o.map((o) => [o.id, o.k, o.g, o.up, o.mo]), [['b', 'w', 100, 0, 1]]);
  assert.deepEqual([m.nx, m.mo], [0, -1]);
  ev(`S=migrate(${JSON.stringify(junk)});compute();for(let i=0;i<3;i++)dayTick()`);
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-slot-holders ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #491: a region counts its compute slots, but the player could not tell which customers hold them, so freeing slots
// for an AI run meant dropping customers at random. Each cloud tenant holds one slot in its home region (b.rg), wherever
// it is based; other customers hold none. The tenant's rows say where its slot is, and the region says who holds its slots.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function net(t) {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;ACT.buildPop({city:'par'});" +
    "for(const c in S.pops)S.pops[c].rgen=RG_TOP;ACT.buyTransit({city:S.home,net:'cog',tier:3});ACT.buyTransit({city:'par',net:'cog',tier:3});S.offers=[];" +
    // A tenant based in Paris whose servers (and slot) are in Frankfurt, and one at home in Frankfurt.
    "for(const [c,n] of [['par','Paris Pastries'],['fra','Wurst Case']]){const K=CLOUD_TENANTS.startup,o=hsOffer('startup',c,K.opts[0],1);o.name=n;const b=offerCustomer(o);b.rg='fra';S.biz.push(clSign(b));}" +
    'compute()');
  return h;
}

test('#491 each tenant says which region holds its compute slot, and the region says who holds its slots', (t) => {
  const { ev, errors } = net(t);
  assert.equal(ev("S.hs.rg.fra?1:0"), 1);
  assert.equal(ev("hsSlotsUsed('fra')"), 2, 'both tenants hold a slot in Frankfurt');
  // The Paris city panel lists the tenant based there, with its slot in Frankfurt.
  const parRow = ev("hsTenBody('par',hsTen().filter(b=>b.city==='par'))");
  assert.match(parRow, /Paris Pastries/);
  assert.match(parRow, /1 compute slot in Frankfurt/);
  // Frankfurt's region explains its count, and lists the guest from Paris with its slot and a way to drop it.
  assert.match(ev("hsRgBody('fra')"), /Tenants hold 2, training runs 0/);
  const run = ev("hsRunSpec('fra').body()");
  assert.match(run, /Paris Pastries/);
  assert.match(run, /1 compute slot in Frankfurt/);
  assert.match(run, /data-act="dropBiz"/);
  // The customers list says it too; a customer that is not a tenant holds no slot and says nothing.
  ev("S.biz.push(clSign(offerCustomer({id:uid(),city:'par',city2:'fra',link:null,slots:0,what:'',name:'Photon Express',type:'mwave',bw:1,rate:1000,reqs:[],exp:S.day+1})))");
  ev("window.innerWidth=390;UI.tab='dash';renderAll()");
  const cs = ev("custSection()");
  const rowOf = (n) => cs.split('data-cid=').find((r) => r.includes(n)) || '';
  assert.match(rowOf('Wurst Case'), /1 compute slot in Frankfurt/);
  assert.ok(rowOf('Photon Express') && !/compute slot/.test(rowOf('Photon Express')), 'other customers hold none');
  assert.deepEqual(errors, []);
});

})();

// ─── hyper-win ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Hyperscaler's goals and win, phase 4 (37-hyper.js HYPER_GOALS, 38-hyper-win.js): the goal ladder from launching at
// home to Cloud Nine, Tier 1 as a side achievement with its badge (never the win, never selling transit, over a long
// seeded run of the reference bot), and Cloud Nine reached by setting up its four conditions one by one.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { install } = require('../scripts/lib/hyper-bot');

const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
function start(t) {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;compute()");
  return h;
}

test('the goal ladder: about ten goals from launching at home to Cloud Nine, which is the only win', (t) => {
  const { ev, errors } = start(t);
  const ids = J(ev, 'goals().map(g=>g.id)');
  assert.deepEqual(ids, ['hs_launch', 'hs_door', 'hs_tenant', 'hs_region', 'hs_edge', 'hs_cc5', 'hs_rep', 'hs_cont3', 'hs_ai', 'hs_drill', 'hs_cable', 'hs_survive', 'hs_win']);
  assert.deepEqual(J(ev, 'goals().filter(g=>g.win).map(g=>[g.id,!!g.cloud9])'), [['hs_win', true]]);
  assert.ok(ev('goals().every(g=>g.t&&g.d&&!/^hyper/.test(g.t)&&!/^hyper/.test(g.d))'), 'every goal is named and described');
  // The new goals, each from its own fact.
  const ok = (id) => ev(`goals().find(g=>g.id==='${id}').ok()`);
  assert.equal(ok('hs_ai'), false);
  ev('S.hs.jd=1');
  assert.equal(ok('hs_ai'), true);
  assert.equal(ok('hs_drill'), false);
  ev("S.hs.drill['fra|par']=3");
  assert.equal(ok('hs_drill'), true);
  assert.equal(ok('hs_survive'), false);
  ev('S.hs.fsv=1');
  assert.equal(ok('hs_survive'), true);
  assert.equal(ok('hs_cable'), false);
  ev("S.links.push({id:'seat',a:'lon',b:'nyc',kind:'df',own:true,sub:true,seat:true,pairs:1,ch:[],km:6000,ready:0,cut:0,mo:1,trench:'seat'})");
  assert.equal(ok('hs_cable'), true, 'a seat on a consortium cable counts as your own subsea cable');
  assert.equal(ev('hsC9().cab'), false, 'but not as your own cable across an ocean');
  assert.equal(ok('hs_rep'), false);
  ev("ACT.buildPop({city:'par'});S.hs.rg.par={t:0,ready:0,mw:5};S.links.push({id:'w',a:'fra',b:'par',kind:'wave',tier:3,km:480,mo:1,cut:0,ready:0,trench:'w'});ACT.buyTransit({city:'fra',net:'cog',tier:1});S.hs.cc.DE={d:90,since:0};compute()");
  assert.equal(ok('hs_rep'), true);
  assert.deepEqual(errors, []);
});

test('Tier 1 is a side achievement: a toast, S.hs.t1, the badge, its own cables; never the win, never transit sold', (t) => {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  install(ev);
  ev("beginGame('Cloud Bot','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();ACT.charter({k:'hyper'});UI.speed=0;closeModal();__hsBot.start()");
  // A long seeded run of the reference bot, checking every day that nothing but cloud tenants is offered or signed.
  const bad = J(ev, `(()=>{const bad=[];for(let i=0;i<210;i++){__hsBot.day();dayTick();closeModal();
    if(i===200){window.__t1=isTier1;isTier1=()=>true;}if(i===201)window.__t1log=(S.log||[]).map(x=>x.t).join(' ');
    for(const o of S.offers.concat(S.biz))if(o.type!=='cloud')bad.push(S.day+':'+o.type);}return bad;})()`);
  assert.deepEqual(bad, [], 'no transit customer, no classic kind, ever');
  assert.equal(ev('S.hs.t1'), 202, 'Tier 1 recorded the day it came');
  assert.equal(ev('S.won'), false, 'never the classic win');
  assert.equal(ev('S.hs.won'), 0, 'nor Cloud Nine');
  assert.notEqual(ev("S.ach&&S.ach.hs_t1"), undefined, 'the badge: Transit? Never Heard of Her');
  assert.equal(ev("BADGES.find(b=>b.id==='hs_t1').t"), 'Transit? Never Heard of Her');
  assert.match(ev('window.__t1log'), /You're Tier 1 now, as a side hustle/);
  assert.equal(ev('cabOpen()'), true, 'a Tier 1 lays its own cables, as a Tier 1 win would let it');
  assert.equal(ev("$('modal').hidden"), true, 'no win window');
  assert.ok(ev("S.fedp?!S.fedp.rates.transit:true"), 'no transit card to publish');
  ev('isTier1=window.__t1');
  assert.deepEqual(errors, []);
});

test('Cloud Nine: five continents with regions, every pair drilled, an own cable across an ocean, 10 Tbps between regions', (t) => {
  const { ev, errors } = start(t);
  const card = () => ev('hsC9Card()');
  assert.match(card(), /Regions on 1 of 5 continents/);
  // Regions on five continents (Frankfurt, New York, São Paulo, Singapore, Johannesburg), each paired with the next.
  ev("for(const c of ['nyc','sao','sin','jnb']){ACT.buildPop({city:c});S.hs.rg[c]={t:1,ready:0,mw:20};}S.hs.rep={fra:'nyc',nyc:'fra',sao:'nyc',sin:'fra',jnb:'fra'};compute();checkGoals()");
  assert.equal(ev('hsC9().ct'), 5);
  assert.match(card(), /✅ Regions on 5 of 5 continents/);
  assert.deepEqual(J(ev, 'hsPairs()'), ['fra|jnb', 'fra|nyc', 'fra|sin', 'nyc|sao']);
  assert.match(card(), /Region pairs drilled: 0 of 4/);
  ev("for(const k of ['fra|jnb','fra|nyc','fra|sin'])S.hs.drill[k]=1;checkGoals()");
  assert.equal(ev('S.hs.won'), 0);
  ev("S.hs.drill['nyc|sao']=2;checkGoals()");
  assert.match(card(), /✅ Region pairs drilled: 4 of 4/);
  assert.equal(ev('S.hs.won'), 0, 'not yet: no cable, no traffic');
  ev("S.links.push({id:'atl',a:'lon',b:'nyc',kind:'df',own:true,sub:true,ch:[],km:5600,ready:S.day+30,cut:0,mo:1,trench:'atl'});checkGoals()");
  assert.equal(ev('hsC9().cab'), false, 'a cable still at sea is not yours yet');
  ev("S.links.find(l=>l.id==='atl').ready=0;checkGoals()");
  assert.match(card(), /✅ Your own subsea cable across an ocean/);
  assert.equal(ev('S.hs.won'), 0);
  ev('S.hs.bpk=9000;checkGoals()');
  assert.equal(ev('S.hs.won'), 0);
  assert.match(card(), /▫️ Between regions at peak: 9.00 Tbps of 10.0 Tbps/);
  // The peak comes from the routing, kept from day to day.
  ev('R.hs.btw=10000;hsDay(S.day);R.hs.btw=10;hsDay(S.day)');
  assert.equal(ev('S.hs.bpk'), 10000);
  ev('checkGoals()');
  assert.equal(ev('S.hs.won'), ev('S.day') || 1);
  assert.notEqual(ev("S.done.hs_win"), undefined);
  assert.equal(ev('S.won'), false, 'Cloud Nine is not Tier 1');
  assert.notEqual(ev("S.ach&&S.ach.cloud9"), undefined, 'its badge');
  assert.match(ev("(S.log||[]).map(x=>x.t).join(' ')"), /Head in the clouds/);
  assert.match(card(), /Cloud Nine, reached on/);
  // Won once: losing a condition later takes nothing back.
  ev("S.hs.drill={};checkGoals()");
  assert.ok(ev('S.hs.won') >= 1);
  assert.deepEqual(errors, []);
});
})();

// ─── hyper-zones-users ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A big country's users are not all in its biggest city (37-hyper.js hsZones): they are spread over its biggest cities
// by eyeballs, each part enters at the front door nearest it, latency is from where those users are, and the backbone
// hauls each part from its region to its door. A country with one city behaves as before.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
function us() {
  const g = load({ seed: 5 });
  g.ev("UI.startCity='nyc';ACT.start({});if(UI.pendGame)ACT.pitchSkip();ACT.charter({k:'hyper'});S.cash=1e10;S.lvl=10;S.nextFail=S.nextEvent=1e9;" +
    "S.pops.nyc.rgen=RG_TOP;ACT.buyTransit({city:'nyc',net:'lvl',tier:3});ACT.hsLaunch({cc:'US'});S.hs.cc.US.d=600;" +
    "S.hs.rg.nyc={t:3,ready:0,mw:HS_T[3].mw};S.hs.pw.nyc=hsPwDef('nyc');S.hs.pw.nyc.cap=5000;compute()");
  return g;
}

test('the US is many cities: users enter at the door nearest them, and far doors cost latency and haul', () => {
  const { ev, errors } = us();
  const z = J(ev, "hsZones('US')");
  assert.equal(z.length, 8, 'the eight biggest US cities');
  assert.equal(z[0][0], 'nyc');
  assert.ok(Math.abs(z.reduce((a, x) => a + x[1], 0) - 1) < 1e-9, 'shares add up');
  assert.ok(z.some(([c]) => c === 'lax') && z.some(([c]) => c === 'chi'));
  // One door: everyone comes in at New York, and the West Coast is far away.
  assert.deepEqual(J(ev, 'R.hs.cc.US.vs'), [['nyc', 1]]);
  const q1 = ev("hsQ(R,'US')");
  // A door in Los Angeles: the West takes it, the backbone hauls to it, and quality goes up once the haul fits.
  ev("ACT.buildPop({city:'lax'});S.pops.lax.rgen=RG_TOP;ACT.buyTransit({city:'lax',net:'lvl',tier:3});S.links.push({id:'nl',a:'nyc',b:'lax',kind:'wave',tier:4,km:Math.round(kmBetween('nyc','lax')),mo:1,cut:0,ready:0,trench:'nl',day:-30});compute()");
  const vs = J(ev, 'R.hs.cc.US.vs');
  assert.deepEqual(vs.map((x) => x[0]), ['nyc', 'lax']);
  assert.ok(vs[1][1] > 0.3, 'the West enters at Los Angeles: ' + vs[1][1]);
  assert.ok(ev('R.hs.cc.US.want') > 100, 'hauled over the backbone to Los Angeles');
  // A region in the West: the West Coast is served close by, and the US as a whole far better than from New York.
  ev("S.hs.rg.lax={t:3,ready:0,mw:HS_T[3].mw};S.hs.pw.lax=hsPwDef('lax');S.hs.pw.lax.cap=5000;compute()");
  assert.ok(q1 < 0.95, 'one coast cannot serve a continent well: ' + q1);
  assert.ok(ev("hsQ(R,'US')") > 0.98, `a region on each coast: ${ev("hsQ(R,'US')")}`);
  // The panel says where they come in.
  ev("window.innerWidth=360;selectCity('nyc');UI.tab='cust';renderAll()");
  assert.match(ev("document.getElementById('panelBody').textContent"), /Users enter at New York \d+%, Los Angeles \d+%/);
  assert.deepEqual(errors, []);
});

})();
