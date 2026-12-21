// Peering and transit: IX ports, PNIs, route servers, Tier 1s, caches and the networks. (part 1 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── direct-egress ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const port = (ev, carrier, city) => ev(`S.transit.find(t=>t.net==='${carrier}'${city ? `&&t.city==='${city}'` : ''}).id`);
const via = (ev, id, dest) => ev(`((R.tNet['${id}']||{})['${dest}'])||0`);

// New York with eyeballs, and Level Tree and Tell-Ya ports in the same POP.
function newYork(lvlTier = 1, demand = 800) {
  const g = load();
  g.ev(`ACT.pickStart({city:'nyc'});ACT.start({});S.cash=1e9;ACT.launchBB({city:'nyc'});S.pops.nyc.bb.d=${demand};
    ACT.buyTransit({city:'nyc',net:'lvl',tier:${lvlTier}});ACT.buyTransit({city:'nyc',net:'tly',tier:1});compute()`);
  g.lvl = port(g.ev, 'lvl'); g.tly = port(g.ev, 'tly');
  return g;
}

// Chicago has the eyeballs; Level Tree is in New York, Tell-Ya in Chicago, and a 100G wave joins them.
function twoPops() {
  const g = load();
  g.ev(`ACT.pickStart({city:'nyc'});ACT.start({});S.cash=1e9;ACT.buildPop({city:'chi'});
    UI.via=null;UI.route='same';UI.lmode=null;openLinkModal('nyc','chi');ACT.buildLink({tier:1});closeModal();
    ACT.launchBB({city:'chi'});S.pops.chi.bb.d=80;
    ACT.buyTransit({city:'nyc',net:'lvl',tier:1});ACT.buyTransit({city:'chi',net:'tly',tier:1});compute()`);
  g.lvl = port(g.ev, 'lvl'); g.tly = port(g.ev, 'tly');
  g.link = g.ev("S.links[0].id");
  return g;
}

test('at its own POP a carrier\'s port takes the traffic bound for that carrier, not an even split', () => {
  // Both ports with room: New York's traffic to the US eyeballs in Level Tree's cone alone would fill its port (#48).
  const { ev, lvl, tly, errors } = newYork(1, 150);
  assert.ok(via(ev, lvl, 'lvl') > 1, 'Level Tree traffic goes out of the Level Tree port');
  assert.equal(via(ev, tly, 'lvl'), 0, 'and none of it out of Tell-Ya');
  assert.ok(via(ev, tly, 'tly') > 1 && via(ev, lvl, 'tly') === 0, 'the same for Tell-Ya');
  assert.ok(via(ev, lvl, 'ntt') > 1 && via(ev, tly, 'ntt') > 1, 'traffic for a carrier you have no port of still shares both ports');
  assert.deepEqual(errors, []);
});

test('when the carrier\'s own port is full, the rest spills onto the other transit ports', () => {
  const { ev, lvl, tly, errors } = newYork(0);   // a 10G Level Tree port
  assert.ok(ev(`R.useT['${lvl}']`) > 9.99, 'the small port is full');
  assert.ok(via(ev, lvl, 'lvl') > 9, 'mostly with Level Tree traffic');
  assert.ok(via(ev, tly, 'lvl') > 1, 'and the rest of Level Tree\'s traffic goes out of Tell-Ya');
  assert.deepEqual(errors, []);
});

test('Prefer, Backup only and RouteScript keep the say they had', () => {
  // A Prefer-marked port of another carrier takes everything first, as it always did.
  let g = newYork(1, 150);
  g.ev(`ACT.setPref({kind:'t',id:'${g.tly}',v:'high'});compute()`);
  assert.ok(via(g.ev, g.tly, 'lvl') > 1 && via(g.ev, g.lvl, 'lvl') === 0, 'Prefer on Tell-Ya sends Level Tree traffic there too');
  assert.deepEqual(g.errors, []);
  // A port set to Backup only is the last resort, even for its own traffic.
  g = newYork(1, 150);
  g.ev(`ACT.setPref({kind:'t',id:'${g.lvl}',v:'low'});compute()`);
  assert.equal(via(g.ev, g.lvl, 'lvl'), 0, 'Level Tree on backup carries none of its own traffic while Tell-Ya has room');
  assert.ok(via(g.ev, g.tly, 'lvl') > 1);
  assert.deepEqual(g.errors, []);
  // RouteScript's avoid transit is policy, and beats the shorter path.
  g = newYork(1, 150);
  g.ev("S.te={on:true,script:'avoid transit level tree'};S.core={lv:2,run:2,legacy:true};compute()");
  assert.ok(g.ev("!!teRules()"), 'the script is active');
  assert.equal(via(g.ev, g.lvl, 'lvl'), 0, 'avoid transit level tree keeps even its own traffic off it');
  assert.ok(via(g.ev, g.tly, 'lvl') > 1);
  assert.deepEqual(g.errors, []);
});

test('the carry setting is saved, repaired and optional', () => {
  const { ev, errors } = twoPops();
  ev(`ACT.setCarry({id:'${port(ev, 'lvl')}',on:1});save(true)`);
  const saved = ev('slotRaw(UI.slot)');
  const again = load({ storage: { 'sot-save-v1': saved } });
  assert.equal(again.ev("S.transit.find(t=>t.net==='lvl').carry"), true, 'survives a reload');
  assert.equal(again.ev("S.transit.find(t=>t.net==='tly').carry"), undefined, 'and is off for the others');
  // Hand-edited or imported garbage is dropped; an old save without the field just loads.
  const bad = JSON.parse(saved);
  bad.transit.forEach((t, i) => { t.carry = i ? 'yes' : 1; });
  const fixed = load({ storage: { 'sot-save-v1': JSON.stringify(bad) } });
  assert.equal(fixed.ev("S.transit.some(t=>'carry' in t)"), false);
  const old = JSON.parse(saved);
  old.transit.forEach((t) => { delete t.carry; });
  assert.equal(load({ storage: { 'sot-save-v1': JSON.stringify(old) } }).ev("S.transit.length"), 2);
  assert.deepEqual([...errors, ...again.errors, ...fixed.errors], []);
});
})();

// ─── gin-and-transit ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Gin & Transit (AS3257) is a Tier 1 that sold its fiber and kept transit and DDoS protection, as its real namesake
// did in 2021. So it sells transit and a cheaper clean pipe, no longer wavelengths; the waves went to EXAggerated
// Infrastructure. It counts for the Tier 1 goal in games started after the change; older saves keep their set.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('new games need Gin & Transit for Tier 1; saves from before keep their nine', () => {
  const { ev, errors } = load();
  ev("ACT.start({})");
  assert.equal(ev("S.t1v"), 5);
  assert.equal(ev("t1Need().some(n=>n.id==='gnt')"), true);
  ev("S.t1v=4;S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev("S.t1v"), 4, 'an older save keeps its version through a load');
  assert.equal(ev("t1Need().some(n=>n.id==='gnt')"), false);
  assert.equal(ev("t1Need().length"), 9);
  assert.deepEqual(errors, []);
});

test('Gin & Transit sells transit and a clean pipe at half the usual price', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;ACT.launchBB({city:'fra'});S.transit=[]");
  ev("ACT.buyTransit({city:'fra',net:'gnt',tier:1});ACT.buyTransit({city:'fra',net:'lvl',tier:1})");
  const id = (n) => ev(`S.transit.find(t=>t.net==='${n}').id`);
  assert.ok(id('gnt') && id('lvl'), 'both transits bought');
  ev(`ACT.cleanPipe({id:'${id('gnt')}'});ACT.cleanPipe({id:'${id('lvl')}'})`);
  assert.equal(ev("S.transit.every(t=>t.clean)"), true);
  const mo = (n) => ev(`cleanMo(S.transit.find(t=>t.net==='${n}'))`);
  assert.equal(mo('gnt') * 2, mo('lvl'));
  assert.deepEqual(errors, []);
});
})();

// ─── glowball-sakura-lager ─────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('buying transit from it reaches the whole internet', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e8;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'gsl',tier:1});compute()");
  assert.equal(ev("S.transit.length"), 1);
  assert.ok(ev("R.reach") > 0.999, 'transit reaches every network');
  assert.ok(ev("R.served") > 0);
  assert.ok(ev("Object.values(R.useT).reduce((a,b)=>a+b,0)") > 0);
  assert.deepEqual(errors, []);
});

test('it takes a PNI and open peering at an exchange, and carries its own traffic over them', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e8;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});S.pops.fra.bb.d=400");
  assert.equal(ev("peerOk('gsl','pni','fra').ok"), true);
  assert.equal(ev("peerOk('gsl','ix','fra').ok"), true);
  ev("ACT.pni({city:'fra',net:'gsl',tier:1});for(const p of S.pni)p.ready=0;compute()");
  assert.equal(ev("S.pni.length"), 1, 'the PNI order went through');
  assert.ok(ev("R.netEg.gsl.p") > 0, 'traffic for it goes over the PNI');
  ev("S.pni=[];ACT.buyIx({city:'fra',tier:1,signed:true});ACT.rs({city:'fra'});compute()");
  assert.equal(ev("ixSessions('fra').has('gsl')"), true, 'the route server session comes up by itself');
  assert.ok(ev("R.netEg.gsl.ix") > 0, 'traffic for it goes over the exchange');
  assert.deepEqual(errors, []);
});

test('a game saved before it existed gets the courtesy route to it', () => {
  const a = load();
  a.ev("ACT.start({});S.day=40;S.seen=S.seen.filter(x=>x!=='gsl');save(true)");
  const b = load({ storage: { 'sot-save-v1': a.ev("slotRaw(UI.slot)") } });
  assert.equal(b.ev("S.grace.nets.includes('gsl')"), true);
  assert.equal(b.ev("S.seen.includes('gsl')"), true);
  assert.equal(b.ev("R.reachable.gsl"), true, 'reachable through the courtesy route until you find your own way');
  assert.deepEqual(a.errors, []);
  assert.deepEqual(b.errors, []);
});
})();

// ─── ix-downgrade ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e8;S.nextFail=1e9;S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1})";

test('an exchange port steps down one size at a time, and stops at the smallest', () => {
  const { ev, errors } = load();
  ev(start);
  ev("ACT.buyIx({city:'fra',tier:1,signed:1})");
  assert.equal(ev("S.ixp.fra"), 1, 'joined at 100G');
  assert.ok(ev("ixPortMo('fra',0)") < ev("ixPortMo('fra',1)"));
  assert.match(ev("ixSection('fra')"), /Downgrade 10G/, 'one button, naming the next size down');
  const cash = ev("S.cash");
  ev("ACT.downIx({city:'fra'})");
  assert.equal(ev("S.ixp.fra"), 0, 'down to 10G');
  assert.ok(ev("S.cash") >= cash - 1e6, 'a downgrade costs nothing up front');
  assert.doesNotMatch(ev("ixSection('fra')"), /Downgrade/, 'nothing below the smallest port');
  ev("ACT.downIx({city:'fra'})");
  assert.equal(ev("S.ixp.fra"), 0, 'the smallest port stays');
  ev("ACT.downIx({city:'ams'})");
  assert.equal(ev("S.ixp.ams"), undefined, 'a port you do not have stays that way');
  ev("compute()");
  assert.ok(ev("ixCap('fra')") <= 10 * ev("(S.ixn||{}).fra||1"), 'capacity follows the smaller port');
  assert.deepEqual(errors, []);
});

test('a PNI steps down one size at a time, but not while an augment is on order', () => {
  const { ev, errors } = load();
  ev(start);
  ev("S.pops.fra.rgen=3;S.pni.push({id:'pt1',net:'cog',city:'fra',tier:2});UI.tab='peer';compute()");
  assert.match(ev("cityPanel('fra')"), /Downgrade 100G/, 'one button, naming the next size down');
  ev("ACT.downP({id:'pt1'})");
  assert.equal(ev("S.pni.find(p=>p.id==='pt1').tier"), 1, 'down one size');
  ev("S.pni.find(p=>p.id==='pt1').up={tier:1,n:2,ready:S.day+30};ACT.downP({id:'pt1'})");
  assert.equal(ev("S.pni.find(p=>p.id==='pt1').tier"), 1, 'an augment on order blocks it');
  ev("S.pni.find(p=>p.id==='pt1').up=null;ACT.downP({id:'pt1'})");
  assert.equal(ev("pniMin('cog')"), 1, 'Cogentle, a Tier 1, sells no 10G PNIs');
  assert.equal(ev("S.pni.find(p=>p.id==='pt1').tier"), 1, 'so its PNI stops at 100G');
  assert.doesNotMatch(ev("cityPanel('fra')"), /Downgrade 10G/, 'and offers no 10G step');
  ev("S.pni.push({id:'pt2',net:'cmc',city:'fra',tier:0});ACT.downP({id:'pt2'})");
  assert.equal(ev("S.pni.find(p=>p.id==='pt2').tier"), 0, 'the smallest port stays');
  ev("S.pni.find(p=>p.id==='pt1').tier=1;S.pni.find(p=>p.id==='pt1').ready=S.day+9;ACT.downP({id:'pt1'})");
  assert.equal(ev("S.pni.find(p=>p.id==='pt1').tier"), 1, 'a PNI that is not up yet stays');
  assert.deepEqual(errors, []);
});
})();

// ─── nni ───────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Fabric ports (NNI) are ports like any other (#140): 10G, 100G or 400G as far as the router takes it, bundled into a
// LAG up to LAG_MAX, a router port per member. A customer coming in over the fabric is only accepted, by hand or automatically, when its
// own bandwidth fits on the port as well as what is booked there already (#307).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Frankfurt, with a POP, money, and a fabric that is there; the router as given (Rusty Router: 100G at most).
function open(rg) {
  const h = load({ seed: 140 });
  h.ev("ACT.start({});S.cash=1e9;S.lvl=6;for(const g of GOALS)S.done[g.id]=0;window.FB=FABS.find(f=>f.cities.includes('fra')).id;S.pops.fra.rgen=0;S.pops.fra.routers=1");
  if (rg !== undefined) h.ev(`S.pops.fra.rgen=${rg}`);
  return h;
}
const fast = (maxP) => `RG.findIndex(r=>r.maxP>=${maxP}&&r.ports>=40)`;
const port = (ev) => JSON.parse(ev("JSON.stringify(nniPort('fra',FB)||null)"));
const live = (id, bw) => `S.biz.push({id:'${id}',type:'fabip',city:'fra',prov:FB,bw:${bw},rate:110,reqs:['nni'],mood:100,since:S.day,name:'Fab ${id}'});compute()`;
const offer = (id, bw) => `S.offers.push({id:'${id}',type:'fabip',city:'fra',prov:FB,bw:${bw},rate:110,reqs:['nni'],exp:S.day+30,name:'Offer ${id}',start:S.day,dur:365})`;

test('a fabric port bundles into a LAG: same speed, a router port each, 95% of the sum, every member billed', () => {
  const { ev, errors } = open(undefined);
  ev(`S.pops.fra.rgen=${fast(2)};ACT.buyNni({city:"fra",prov:FB,tier:2})`);
  const before = JSON.parse(ev("JSON.stringify({u:portsUsed('fra'),c:R.cost.nni})"));
  for (let i = 0; i < 3; i++) ev('ACT.lagNni({city:"fra",prov:FB,d:1})');
  ev('compute()');
  assert.equal(port(ev).n, 4);
  assert.equal(ev('nniCap(nniPort("fra",FB))'), 400 * 4 * 0.95);
  assert.equal(ev("portsUsed('fra')"), before.u + 3, 'a router port per member');
  assert.equal(ev('R.cost.nni'), 4 * 3000, 'four members, four monthly prices');
  for (let i = 0; i < 10; i++) ev('ACT.lagNni({city:"fra",prov:FB,d:1})');
  assert.equal(port(ev).n, ev('LAG_MAX'), 'up to LAG_MAX, like every LAG');
  assert.equal(ev('nniCap(nniPort("fra",FB))'), 400 * ev('LAG_MAX') * 0.95, 'more than 400G is more members');
  assert.deepEqual(errors, []);
});

test('a fabric customer is only accepted when its own bandwidth fits on the port too (#307)', () => {
  const { ev, errors } = open();
  ev('ACT.buyNni({city:"fra",prov:FB,tier:1})');
  ev(live('b1', 80));
  ev(offer('o1', 30));
  assert.equal(ev("reqOk(S.offers.find(o=>o.id==='o1'))"), false, '80G booked + 30G asked > 100G');
  assert.equal(ev("autoOffer(S.offers.find(o=>o.id==='o1'))"), null, 'so it is not auto-accepted');
  ev(offer('o2', 20));
  assert.equal(ev("reqOk(S.offers.find(o=>o.id==='o2'))"), true, '80G + 20G fits');
  // Once accepted, a customer counts once, not twice.
  ev("ACT.accept({id:'o2'});compute()");
  assert.equal(ev("reqOk(S.biz.find(b=>b.id==='o2'))"), true);
  assert.equal(ev("nniUsed('fra',FB)"), 100);
  // A LAG member makes room for the one that did not fit.
  ev('ACT.lagNni({city:"fra",prov:FB,d:1})');
  assert.equal(ev("reqOk(S.offers.find(o=>o.id==='o1'))"), true);
  assert.deepEqual(errors, []);
});

test('saves: fabric ports that make no sense are dropped, LAGs are kept in bounds, old ports are unchanged', () => {
  const { ev, errors } = open();
  ev('ACT.buyNni({city:"fra",prov:FB,tier:1})');
  const s = JSON.parse(ev('JSON.stringify(S)'));
  s.nni.push({ id: 'x1', city: 'fra', prov: 'nope', tier: 0 }, { id: 'x2', city: 'zzz', prov: s.nni[0].prov, tier: 0 },
    { id: 'x3', city: 'fra', prov: s.nni[0].prov, tier: 99 }, { id: 'x4', city: 'fra', prov: s.nni[0].prov, tier: '1' }, null);
  s.nni[0].n = 50;
  ev(`S=migrate(${JSON.stringify(s)});compute()`);
  const n = JSON.parse(ev('JSON.stringify(S.nni)'));
  assert.equal(n.length, 1, 'only the real port is left');
  assert.equal(n[0].tier, 1);
  assert.equal(n[0].n, ev('LAG_MAX'));
  s.nni = [{ id: 'old', city: 'fra', prov: s.nni[0].prov, tier: 0 }];
  ev(`S=migrate(${JSON.stringify(s)});compute()`);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.nni)')), [{ id: 'old', city: 'fra', prov: s.nni[0].prov, tier: 0 }]);
  assert.equal(ev('R.cost.nni'), 500, 'a 10G port from before costs what it did');
  assert.deepEqual(errors, []);
});
})();

// ─── peering-desk ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

function setup(ev) {
  ev("ACT.start({});S.cash=1e9;S.lvl=6;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});ACT.buildPop({city:'ams'});S.pops.ams.rgen=3;ACT.buyIx({city:'ams',tier:1});compute()");
}
// Math.random returns these, then 0.5: [ask?, which IX, a real network?, (which one), fresh PeeringDB?]
const seq = (ev, a) => ev(`(()=>{const q=${lit(a)};Math.random=()=>q.length?q.shift():0.5;})()`);
const REAL = [0.01, 0.01, 0.01, 0.01, 0.01], STALE = [0.01, 0.01, 0.9, 0.1], FRESH = [0.01, 0.01, 0.9, 0.9];

test('peering requests are answered by policy: Open accepts all, Selective the worthwhile ones, Closed none', () => {
  const { ev, errors } = load();
  setup(ev);
  assert.equal(ev('ppol()'), 'open', 'open by default, as before');
  const day = () => ev('peeringDeskDay(S.day)');
  const peers = () => ev("Object.keys(S.peers).filter(k=>k.endsWith('@ams')).length");
  let n = peers();
  seq(ev, REAL); day();
  assert.equal(peers(), n + 1, 'Open: a real network on the exchange gets its session at once');
  assert.ok(ev("ixSessions('ams').size") > 0);
  seq(ev, STALE); day();
  assert.deepEqual(JSON.parse(ev('JSON.stringify([S.pdesk.a,S.pdesk.d])')), [2, 0], 'Open even takes the stale newcomer');
  ev("ACT.peerPol({p:'selective'})");
  assert.equal(ev('ppol()'), 'selective');
  n = peers(); seq(ev, REAL); day();
  assert.equal(peers(), n + 1, 'Selective: a real small network is worth it');
  seq(ev, STALE); day();
  seq(ev, FRESH); day();
  assert.deepEqual(JSON.parse(ev('JSON.stringify([S.pdesk.a,S.pdesk.d])')), [4, 1], 'stale PeeringDB declined, up-to-date one accepted');
  ev("ACT.peerPol({p:'closed'})");
  n = peers(); seq(ev, REAL); day(); seq(ev, FRESH); day();
  assert.equal(peers(), n, 'Closed: nobody gets a session');
  assert.equal(ev('S.pdesk.d'), 3);
  ev("ACT.peerPol({p:'nope'})");
  assert.equal(ev('ppol()'), 'closed', 'junk is ignored');
  assert.deepEqual(errors, []);
});

test('old saves with inbox, max-prefix and Large Peering Model state load and play', () => {
  const { ev, errors } = load();
  setup(ev);
  const net = ev("ixMembers('ams').find(id=>{const n=NET[id];return n.type!=='cdn'&&n.type!=='t1'&&n.pol!=='paid'&&n.share<=0.006;})");
  ev(`S.peers['${net}@ams']=true;delete S.ppol;delete S.pdesk;delete S.pdeskRep;
    S.inbox={items:[{id:1,k:'mp',key:'${net}@ams',net:'${net}',ix:'ams',day:S.day,lim:50,got:999999,leak:true,yrs:3},{id:2,k:'req',ix:'ams',nm:'D',asn:4,day:S.day,say:0,yrs:1}],
      down:{'${net}@ams':S.day+30},tiny:{'4':{nm:'D',ix:'ams'}},rep:-8,bot:true,pol:'selective',log:[{d:1,m:'peering_inbox.fire_the_ai',a:{}}],seq:2};
    S.rules={...S.rules,inbox:true};S.ev.ixdown={ams:S.day+2};
    S.inc.push({id:'m1',type:'maxpfx',ref:'ams',until:S.day+2,msg:'A member leaked the table.',cost:0,start:S.day});
    S.log.unshift({id:'l1',t:'Peering request',h:'Peering request',k:'',o:{a:'inbox'},ts:Date.now()})`);
  ev('S=migrate(JSON.parse(JSON.stringify(S)));compute()');
  assert.equal(ev('S.inbox'), undefined, 'the inbox is gone');
  assert.equal(ev('ppol()'), 'selective', 'the policy is kept');
  assert.equal(ev("'inbox' in S.rules"), false);
  assert.equal(ev("S.inc.find(i=>i.id==='m1').type"), 'ixloop', 'a max-prefix outage in flight becomes an ordinary IX outage');
  assert.equal(ev("S.inc.some(i=>i.type==='maxpfx')"), false);
  assert.deepEqual(JSON.parse(ev("JSON.stringify(S.log.find(e=>e.id==='l1').o)")), { a: 'tab', v: 'nets' });
  assert.equal(ev(`ixSessions('ams').has('${net}')`), true, 'no session stays down on an old max-prefix limit');
  const extras = ev('R.cost.extras');
  assert.ok(extras < 20e6 / 12, 'the Large Peering Model no longer bills');
  ev("ACT.logOpen({id:'l1'})");
  assert.equal(ev('UI.left'), 'nets');
  ev('for(let i=0;i<40;i++)dayTick()');
  assert.ok(ev('S.inc.every(i=>i.type!=="maxpfx")'));
  assert.ok(ev('S.pdesk&&S.pdesk.w>=0'));
  // garbage in the new fields is repaired
  ev("const o=JSON.parse(JSON.stringify(S));o.ppol='weird';o.pdesk={w:'x',a:-5,d:1e9,ix:['ams','ams','nowhere',3]};o.pdeskRep=[1];sanitize(o);window.__o=o");
  assert.equal(ev('__o.ppol'), 'open');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(__o.pdesk)')), { w: 0, a: 0, d: 1e5, ix: ['ams'] });
  assert.equal(ev('__o.pdeskRep'), null);
  assert.deepEqual(errors, []);
});
})();

// ─── pni-global ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function setup(ev) {
  ev("ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;S.pops.fra.rgen=RG_TOP;compute()");
}

test('global PNIs cover every eligible network and shared POP, including the long tail, in one transaction', () => {
  const { dom, ev, errors } = load();
  setup(ev);
  ev(`ACT.buildPop({city:'ams'});S.pops.ams.rgen=RG_TOP;
    S.pni.push({id:'small',net:'cfl',city:'fra',tier:0,n:2,site:'ab',pref:'high'},
      {id:'big',net:'drz',city:'ams',tier:2},
      {id:'pending',net:'nfx',city:'fra',tier:1,ready:S.day+30});
    compute();for(const n of NETS)R.demTo[n.id]=1e4`);
  const before = ev('JSON.stringify(S)');
  const batch = JSON.parse(ev('JSON.stringify(pniBatch(null,1))'));
  assert.equal(ev('JSON.stringify(S)'), before, 'global preview changes no game state');
  assert.ok(batch.orders.some(q => q.net === 'cfl' && q.city === 'fra' && q.ex));
  assert.ok(batch.orders.some(q => q.net === 'cfl' && q.city === 'ams' && !q.ex));
  assert.ok(batch.orders.some(q => ev(`NET['${q.net}'].tail`)), 'small networks are included');
  assert.equal(batch.orders.some(q => q.net === 'drz' && q.city === 'ams'), false, 'no downgrade');
  assert.equal(batch.orders.some(q => q.net === 'nfx' && q.city === 'fra'), false, 'keep pending orders');
  const cash = ev('S.cash');
  ev("const originalAfter=after;window.after=()=>{window.afterCount=(window.afterCount||0)+1;originalAfter()};ACT.pniAll({net:null,tier:1})");
  assert.equal(ev('window.afterCount'), 1);
  assert.equal(ev('S.cash'), cash - batch.cost);
  assert.equal(ev('S.pni.length'), 3 + batch.orders.filter(q => !q.ex).length);
  assert.equal(ev('new Set(S.pni.map(p=>p.net+"@"+p.city)).size'), ev('S.pni.length'));
  assert.equal(ev("S.pni.every(p=>S.pops[p.city]&&NET[p.net].pops.includes(p.city))"), true);
  assert.equal(ev("S.pni.find(p=>p.id==='small').up.n"), 2, 'LAG members stay together');
  assert.equal(ev("S.pni.find(p=>p.id==='small').pref"), 'high');
  assert.equal(ev("S.pni.find(p=>p.id==='big').tier"), 2);
  assert.equal(ev('Object.keys(S.pops).every(c=>portsUsed(c)<=portsMax(c))'), true);
  ev('S=migrate(JSON.parse(JSON.stringify(packSave(S))));compute()');
  assert.equal(ev('S.pni.length'), 3 + batch.orders.filter(q => !q.ex).length);
  assert.equal(ev("S.pni.find(p=>p.id==='small').up.tier"), 1);
  const count = ev('S.pni.length');
  ev('ACT.pniAll({net:null,tier:1})');
  assert.equal(ev('S.cash'), cash - batch.cost, 'repeat clicks spend nothing');
  assert.equal(ev('S.pni.length'), count);
  assert.deepEqual(errors, []);
  dom.window.close();
});

test('global PNIs require the full budget and reject unsupported sizes and an empty POP list', () => {
  const { dom, ev, errors } = load();
  setup(ev);
  ev('S.cash=pniBatch(null,1).cost-1;ACT.pniAllOpen({net:null})');
  const cash = ev('S.cash');
  assert.equal(dom.window.document.querySelector('#modalCard [data-act="pniAll"]').disabled, true);
  ev('ACT.pniAll({net:null,tier:1})');
  assert.equal(ev('S.cash'), cash);
  assert.equal(ev('S.pni.length'), 0, 'no partial purchase');
  for (const tier of [-2, -1, 0.5, 99, NaN, Infinity]) ev(`ACT.pniAll({net:null,tier:${tier}})`);
  ev('ACT.pniAll({tier:1});S.pops={};ACT.pniAllOpen({net:null})');
  assert.equal(ev('S.cash'), cash);
  assert.equal(ev('S.pni.length'), 0);
  assert.match(dom.window.document.getElementById('modalCard').textContent, /No shared POPs/);
  assert.equal(dom.window.document.querySelector('#modalCard [data-act="pniAll"]').disabled, true);
  assert.deepEqual(errors, []);
  dom.window.close();
});
})();

// ─── pni-nearest-peering ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #298: a PNI is peering like an IX port. Traffic leaves at the nearest one instead of crossing an ocean to a PNI,
// and where both are in the same city the PNI goes first.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Frankfurt (home), London and New York; a NetChill PNI in London and a NetChill session at the New York IX.
const net = `ACT.start({});S.nextFail=1e9;S.nextEvent=1e9;S.cash=1e10;S.lvl=6;for(const g of GOALS)S.done[g.id]=0;
  for(const c of ['lon','nyc'])ACT.buildPop({city:c});for(const c of ['fra','lon','nyc'])ACT.launchBB({city:c});ACT.buyIx({city:'nyc',tier:1,signed:true});
  S.transit=[];S.links=[{id:'fl',a:'fra',b:'lon',kind:'wave',tier:3,km:640,cut:0,mo:1},{id:'ln',a:'lon',b:'nyc',kind:'wave',tier:3,km:5570,cut:0,mo:1}];
  S.peers['nfx@nyc']=true;S.pni=[{id:'pl',net:'nfx',city:'lon',tier:2,ready:0}];compute()`;
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m}: ${a} vs ${b}`);

test('#298 traffic leaves at the nearest peering, not over the Atlantic to a PNI', () => {
  const { ev, dom, errors } = load();
  try {
    ev(net);
    const nyc = ev('R.useIx.nyc'), pni = ev('R.usePni.pl');
    assert.ok(nyc > 0, 'New York sends NetChill traffic out at its own IX');
    assert.ok(pni > 0, 'Frankfurt and London still use the London PNI');
    near(ev('R.load.ln||0'), 0, 'nothing crosses the Atlantic');
    near(nyc + pni, ev('R.netEg.nfx.p+R.netEg.nfx.ix'), 'all of it is served by peering');
    // Backup only still means backup only: the PNI takes nothing while the IX has room.
    ev("S.pni[0].pref='low';compute()");
    near(ev('R.usePni.pl||0'), 0, 'a backup-only PNI waits');
    // RouteScript can still pull every gigabit onto the PNI, the way local-pref would.
    ev("S.pni[0].pref='normal';S.core={lv:2,run:2,legacy:true};S.te={on:true,script:'prefer pni for netchill'};compute()");
    assert.ok(ev('teRules()'), 'the rule is active');
    near(ev('R.useIx.nyc||0'), 0, 'prefer pni hauls New York to London again');
    assert.ok(ev('R.load.ln') > 0);
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});
})();

// ─── tier1-cone ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Tier 1 by customer cone (#85): peering with every Tier 1 reaches their customers and their customers' customers,
// so the long tail stops mattering for the win; networks in nobody's cone still need peering of their own.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A transit-free network in Frankfurt with a PNI to every Tier 1 it needs.
const t1Club = (ev) => {
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;for(const g of GOALS)S.done[g.id]=0;delete S.done.t1;ACT.launchBB({city:'fra'});S.pops.fra.bb.d=500");
  ev("S.transit=[];S.ixp={};S.peers={};S.pni=[];S.grace=null;for(const n of t1Need())S.pni.push({id:'p'+n.id,net:n.id,city:'fra',tier:2});compute()");
};

test('cones are built once at load and hold customers of customers', () => {
  const { ev, errors } = load();
  assert.equal(ev("CONE.voc.includes('ddo')&&CONE.voc.includes('spn')"), true, 'Hocus Pocus brings its own customers');
  // Doodoo buys from Hocus Pocus, which buys from Not That Telecom: two levels down
  assert.equal(ev("NET.ddo.up.includes('voc')&&NET.voc.up.includes('ntt')"), true);
  assert.equal(ev("CONE_S.ntt.has('ddo')"), true, 'the Tier 1 cone is transitive');
  assert.equal(ev("CONE.ntt[0]"), 'ntt', 'a network is first in its own cone');
  assert.equal(ev("PNI_NETS===CONE"), true);
  assert.equal(ev("ANC.ddo[0]"), 'voc', 'nearest upstream first');
  assert.equal(ev("NETS.filter(n=>n.tail).every(n=>n.up&&n.up.length&&n.up.every(u=>NET[u]))"), true, 'the long tail buys transit');
  assert.equal(ev("NETS.filter(n=>n.tail).every(n=>ANC[n.id].some(u=>NET[u].type==='t1'))"), true, 'from a Tier 1, directly or through a carrier');
  assert.equal(ev("NET.tail45.up.join()"), 'mag', 'Auckland has no Tier 1: Hobbit Hole buys from a carrier that is there');
  assert.equal(ev("NETS.filter(n=>n.tail).map(n=>n.up.join('+')).join()"), ev("NETS.filter(n=>n.tail).map(n=>tailUp(n.name,n.pops).join('+')).join()"), 'stable: picked by name');
  // Australia's big ISPs buy only from Australian carriers, so a Tier 1 PNI is no back door to them.
  assert.equal(ev("['opt','tpr','abb','npt','lpt','lnt','pnt','stb','blg','inp'].some(id=>t1Need().some(t=>CONE_S[t.id].has(id)))"), false);
  // The smaller ones that buy from a Tier 1 or a carrier of one do come along, and these are exactly the ones.
  const au = "NETS.filter(n=>n.type==='eye'&&n.pops.length&&n.pops.every(c=>CITY[c].au)&&t1Need().some(t=>CONE_S[t.id].has(n.id))).map(n=>n.id).sort().join()";
  assert.equal(ev(au), 'ddo,ext,spn,tail44', 'Doodoo, Lintel, Spin2wintel, Kangaroo Courier');
  assert.equal(ev("[NET.tail44.name,NET.tail44.up.join(),NET.ddo.up.join(),NET.spn.up.join(),NET.ext.up.join(),NET.voc.up.join(),NET.spl.up.join()].join('|')"), 'Kangaroo Courier|cog|voc|voc|spl|ntt,tly|tly');
  assert.deepEqual(errors, []);
});

test('a transit-free network with PNIs to every Tier 1 reaches the long tail through their cones', () => {
  const { ev, errors } = load();
  t1Club(ev);
  const tail = ev("NETS.find(n=>n.tail&&n.pops.includes('akl')).id");
  for (const id of ['tail0', 'tail38', tail, 'sky', 'kys', 'tim']) {
    assert.equal(ev(`!!R.reachable.${id}`), true, `${id} is reachable`);
    assert.equal(ev(`!!R.nt.${id}`), true, `${id} without transit`);
    assert.equal(ev(`!!R.cone.${id}`), true, `${id} through a peer's cone`);
  }
  // the traffic really goes over the PNI with the upstream, not some made-up exit
  const up = ev("NET.tail0.up[0]");
  assert.ok(ev("(R.netEg.tail0||{}).p") > 0, 'over a PNI');
  assert.ok(ev(`R.usePni['p${up}']`) > 0, 'the PNI with its upstream carries it');
  // the traceroute shows the hand-off to the customer and an AS path one hop longer
  const tr = JSON.parse(ev("JSON.stringify(traceroute('fra',{net:'tail0'}))"));
  assert.match(tr.text, /hands it to its customer/);
  assert.equal(tr.asPath.length, 3, 'you, the Tier 1, the customer');
  assert.equal(tr.asPath[1], ev(`NET.${up}.asn`), 'through the upstream it buys transit from');
  assert.match(tr.why, /customers come after direct peers/);
  assert.deepEqual(errors, []);
});

test('a network in nobody\'s cone still needs reaching directly', () => {
  const { ev, errors } = load();
  t1Club(ev);
  // Comecast buys from no one: no Tier 1 PNI reaches it
  assert.equal(ev("(NET.cmc.up||[]).length"), 0);
  assert.equal(ev("R.reachable.cmc"), false);
  assert.equal(ev("isTier1()"), false);
  assert.match(ev('t1Why()'), /nobody you peer with sells transit to/);
  // peer with every island directly and the win comes
  ev("for(const n of NETS)if(!R.reachable[n.id])S.pni.push({id:'i'+n.id,net:n.id,city:n.pops[0],tier:0});for(const n of NETS)if(n.pops.length&&!S.pops[n.pops[0]])S.pops[n.pops[0]]={day:0,bb:null,boost:0,down:0,routers:1,gen:false};compute()");
  assert.ok(ev("R.reach") > 0.999, `reach ${ev('R.reach')}`);
  assert.equal(ev("isTier1()"), true);
  assert.deepEqual(errors, []);
});

test('players you cannot reach do not cost you customers, covenants or the reach you see', () => {
  const { ev, errors } = load();
  t1Club(ev);
  ev("for(const n of NETS)if(!R.reachable[n.id]){if(!S.pops[n.pops[0]])S.pops[n.pops[0]]={day:0,bb:null,boost:0,down:0,routers:1,gen:false};S.pni.push({id:'i'+n.id,net:n.id,city:n.pops[0],tier:0});}compute()");
  // Two player Tier 1s: in nobody's cone, so together they take the reach the rules see below 99%.
  const net = (k, name) => `{k:${JSON.stringify(k)},name:'${name}',asn:64512,home:'FR',pops:['par'],ix:[],mix:[300,300,400],tr:5e6,cust:3,pol:'open',q:1000,st:'active',ai:false,t1:true,bid:'',at:1}`;
  ev(`S.fedn=fednClean({nets:[${net('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ', 'Alice Net')},${net('bbcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ', 'Bob Net')}]});compute()`);
  assert.ok(ev("R.reach") < 0.99, 'the players carry demand you cannot reach');
  assert.ok(ev("reachSolo()") > 0.999, 'without them you still reach everyone');
  ev("S.biz.push({id:'h',name:'Host',type:'host',city:'fra',bw:1,rate:100,reqs:[],mood:0.5,day:0});compute()");
  assert.doesNotMatch(ev("bizWhy(S.biz.find(b=>b.id==='h')).join(' ')"), /whole internet/, 'no reach complaint');
  ev("renderAll()");
  assert.notEqual(ev("document.getElementById('hReach').style.color"), 'var(--bad)', 'the HUD is not red');
  assert.equal(ev("document.getElementById('hReach').textContent"), '100%', 'nor does it show the reach drop');
  ev("S.loans=[{id:'l',bank:'b',start:0,amount:1,got:1,bal:1,apr:0.05,apr0:0.05,pay:1,left:12,term:12,share:0,covs:['reach99']}]");
  assert.equal(ev("COVS.reach99.ok(S.loans[0])"), true, 'the bank covenant holds');
  assert.deepEqual(errors, []);
});

test('a peer\'s cone comes after direct peering and before transit, so peering widely still pays', () => {
  const { ev, errors } = load();
  t1Club(ev);
  ev("ACT.buyTransit({city:'fra',net:'cog',tier:2});S.pni=S.pni.filter(p=>p.net!=='cog');compute()");
  // a Cogentle customer is reached through another Tier 1's cone only if it buys from one; transit is the fallback
  const id = ev("NETS.find(n=>n.tail&&n.up.length===1&&n.up[0]==='tly').id");
  assert.ok(ev(`(R.netEg.${id}||{}).p`) > 0, 'over the PNI with its upstream, not over transit');
  assert.equal(ev(`(R.netEg.${id}||{}).t||0`), 0);
  // a direct session beats the cone: peer with it at the exchange and its traffic moves there
  // eight Tier 1 PNIs and the transit port fill the router (#194): a second one makes room for the exchange port
  ev(`S.pops.fra.bb.d=500;S.pops.fra.routers=2;ACT.buyIx({city:'fra',tier:1,signed:true});ACT.rs({city:'fra'});compute()`);
  if (ev(`ixSessions('fra').has('${id}')`)) {
    assert.ok(ev(`(R.netEg.${id}||{}).ix`) > 0, 'direct peering wins over the cone');
    assert.equal(ev(`(R.netEg.${id}||{}).p||0`), 0);
  }
  // an IX session also brings the member's customers along
  assert.equal(ev("ixSessions('fra').has('gsl')"), true);
  const down = ev("DOWN.gsl.find(id=>!t1Need().some(t=>CONE_S[t.id].has(id))&&!ixSessions('fra').has(id))||''");
  if (down) assert.equal(ev(`R.reachable.${down}`), true, `${down} comes along with Glowball Sakura Lager's session`);
  assert.deepEqual(errors, []);
});

test('old saves keep their win: cones only ever add reach', () => {
  const { ev, errors } = load();
  t1Club(ev);
  ev("for(const n of NETS)if(!R.reachable[n.id]){if(!S.pops[n.pops[0]])S.pops[n.pops[0]]={day:0,bb:null,boost:0,down:0,routers:1,gen:false};S.pni.push({id:'i'+n.id,net:n.id,city:n.pops[0],tier:0});}compute()");
  ev("S.won=true;S.done.t1=S.day;S.t1Now=true");
  // a save from before 2.0, with an older Tier 1 set and no record of cones, loads and is still Tier 1
  ev("const o=JSON.parse(JSON.stringify(S));o.t1v=2;S=migrate(o);compute()");
  assert.equal(ev("S.won"), true);
  assert.equal(ev("isTier1()"), true);
  assert.equal(ev("tierLabel()"), 'Tier 1');
  // and reach with cones is never lower than reach without: every exit still reaches what it did
  const before = ev("R.reach");
  ev("for(const id of NET_IDS){CONE_S[id]=new Set([id]);DOWN[id]=[];}compute()");
  assert.ok(ev("R.reach") <= before + 1e-9, 'switching cones off can only lose reach');
  assert.deepEqual(errors, []);
});
})();

// ─── tier1-incumbents ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #194: Doitsche Telekomm and Tangerine Telecom are Tier 1s, as in real life. They count for the Tier 1 goal
// in games started after the change; older saves keep the Tier 1s they were playing for.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('#194 new games need both for Tier 1, old saves keep their set', () => {
  const { ev, errors } = load();
  ev("ACT.start({})");
  const need = () => ev("t1Need().map(n=>n.id).sort().join()");
  assert.equal(need(), 'att,cog,dtk,gnt,lvl,ntt,skl,tat,tly,tng', 'new games need all ten, Gin & Transit included');
  ev("S.t1v=4");
  assert.equal(need(), 'att,cog,dtk,lvl,ntt,skl,tat,tly,tng', 'saves from before Gin & Transit keep nine');
  ev("S.t1v=3");
  assert.equal(need(), 'att,cog,lvl,ntt,skl,tat,tly', 'saves from 1.x and 2.x keep seven');
  ev("S.t1v=4;const o=JSON.parse(JSON.stringify(S));S=migrate(o)");
  assert.equal(ev("S.t1v"), 4, 'the version survives a save');
  ev("delete S.t1v");
  assert.equal(ev("t1Need().length"), 5, 'the oldest saves keep five');
  assert.deepEqual(errors, []);
});
})();

// ─── supplier-terms ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Supplier contracts have terms (#561): transit is signed for 12, 24 or 36 months (cheaper a month the longer), and
// leaving before the term ends owes an early termination fee, shown before the second tap.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "UI.mods=['contracts'];ACT.start({});S.cash=1e8;S.nextFail=1e9;S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})";

test('cancelling transit mid-term owes the rest of the term, said on the button before the second tap', () => {
  const { ev, errors } = load();
  ev(start + ";ACT.buyTransit({city:'fra',net:'cog',tier:1});compute()");
  const id = ev("S.transit[0].id");
  for (let i = 0; i < 61; i++) ev('dayTick()');
  const fee = ev(`etfT(S.transit[0])`);
  // Ten months left of twelve, 60% of the committed bill.
  assert.equal(fee, Math.round(10 * ev("transitMo({...S.transit[0],clean:false},0)") * 0.6));
  ev("UI.sel={type:'city',id:'fra'};UI.tab='up';renderPanel()");
  ev(`ACT.cancelTransit({id:'${id}'})`);
  assert.equal(ev(`S.transit.some(t=>t.id==='${id}')`), true, 'a fee asks first');
  assert.ok(ev("$('panel').textContent").includes(ev(`fmt$(${fee})`)), 'and says what it costs');
  const cash = ev('S.cash');
  ev(`ACT.cancelTransit({id:'${id}'})`);
  assert.equal(ev(`S.transit.some(t=>t.id==='${id}')`), false);
  assert.equal(ev('S.cash'), cash - fee, 'the fee is paid');
  assert.equal(ev('UI.undo||null'), null, 'money moved: no Undo');
  assert.deepEqual(errors, []);
});

test('a longer transit term is cheaper a month; a game without Fine Print signs no terms at all', () => {
  const { ev, errors } = load();
  ev(start + ";ACT.buyTransit({city:'fra',net:'cog',tier:1,term:12});ACT.buyTransit({city:'fra',net:'ntt',tier:1,term:36});S.transit[1].net='cog';compute()");
  const [a, b] = JSON.parse(ev("JSON.stringify(S.transit.map(t=>transitMo(t,50)))"));
  assert.ok(Math.abs(b - a * 0.8) < 1, '36 months: 20% off');
  const B = load();
  B.ev("ACT.start({});S.cash=1e8;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1,term:36});compute()");
  assert.equal(B.ev("modeOn('contracts')"), false);
  assert.equal(B.ev("etfT(S.transit[0])"), 0, 'no fee to leave');
  assert.equal(B.ev("tmX(S.transit[0])"), 1, 'and no discount for a term that binds nothing');
  assert.deepEqual(errors, []);
  assert.deepEqual(B.errors, []);
});
})();

// ─── transit-contracts ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Milan and Rome with broadband and a 100G transit port each: Milan on Cogentle, Rome on `rome`. Real economics on, or not.
function italy(rome, mods = ['economics']) {
  const g = load();
  g.ev(`UI.mods=${JSON.stringify(mods)};ACT.pickStart({city:'mil'});ACT.start({});S.cash=1e9;S.nextFail=1e9;S.nextEvent=1e9;ACT.launchBB({city:'mil'});ACT.buyTransit({city:'mil',net:'cog',tier:1});
    ACT.buildPop({city:'rom'});ACT.launchBB({city:'rom'});ACT.buyTransit({city:'rom',net:'${rome}',tier:1});compute()`);
  return g;
}

test('every port with one carrier is one contract, and a port in it pays less than it would alone', () => {
  const { ev, errors } = italy('cog');
  assert.equal(ev('Object.keys(R.txc.cog.qs).length'), 2);
  assert.ok(Math.abs(ev('R.txc.cog.q') - ev('S.transit.reduce((a,t)=>a+R.p95[t.id],0)')) < 1e-6, 'its volume is what its ports bill');
  assert.ok(Math.abs(ev('R.cost.transit') - ev('S.transit.reduce((a,t)=>a+transitMo(t,R.p95[t.id]),0)')) < 1e-6, 'the bill is the sum of its ports');
  // Alone, Rome would carry its own commit at a small contract's price.
  assert.ok(ev("(t=>transitMo(t,R.p95[t.id],null)-transitMo(t,R.p95[t.id]))(S.transit.find(t=>t.city==='rom'))") > 0);
  assert.deepEqual(errors, []);
});

test('a small contract pays more per Gbps than a big one', () => {
  const { ev, errors } = italy('tly');
  assert.ok(ev('R.txc.cog.q') > 0 && ev('R.txc.tly.q') > 0);
  ev('S.pops.mil.bb.d*=4;compute()');
  assert.ok(ev('R.txc.cog.q') > ev('R.txc.tly.q'));
  assert.ok(ev('R.txc.tly.vd') > ev('R.txc.cog.vd'), 'Tell-Ya carries less of your traffic, so each Gbps costs more');
  assert.deepEqual(errors, []);
});

test('the commit sits on the cheapest of the biggest ports whichever was bought first, and the bill before traffic counts it', () => {
  const { ev, errors } = load({ agent: true });
  ev(`UI.mods=['economics'];ACT.pickStart({city:'fra'});ACT.start({});S.cash=1e9;S.nextFail=1e9;S.nextEvent=1e9;ACT.buildPop({city:'sao'});
    ACT.buyTransit({city:'sao',net:'cog',tier:1});ACT.buyTransit({city:'fra',net:'cog',tier:1});compute()`);
  const holds = () => ev('S.transit.find(t=>t.id===R.txc.cog.big).city'), bill = ev('R.cost.transit'), ops = ev('opsMoNow()');
  assert.equal(holds(), 'fra');
  ev('S.transit.reverse();compute()');
  assert.equal(holds(), 'fra');
  assert.equal(ev('R.cost.transit'), bill);
  ev("for(const c of ['fra','sao']){ACT.launchBB({city:c});S.pops[c].bb.d=60;}compute()");
  assert.ok(ev('R.txc.cog.q>R.txc.cog.cm'), 'traffic past the commit');
  assert.ok(Math.abs(ev('opsMoNow()') - ops) < 1e-6, 'traffic does not hide the commit');
  assert.equal(ev("apiNetwork('cog').transitPerGbps"), ev('TX_MUL*NET.cog.price'), 'and agents read the price of this game');
  assert.deepEqual(errors, []);
});

test('moving traffic off transit saves what the re-priced contract says, for one port or several', () => {
  const { ev, errors } = italy('cog');
  ev('for(const c in S.pops)S.pops[c].bb.d=60;compute()');
  const f = ev('R.cost.transit'), saved = ev("txSaved(S.transit.map(t=>[t,R.p95[t.id],20]))");
  const q = "Object.fromEntries(S.transit.map(t=>[t.id,R.p95[t.id]-20]))";
  assert.ok(Math.abs(saved - (f - ev(`(q=>{const K=txDeals(q);return S.transit.reduce((a,t)=>a+transitMo(t,q[t.id],K[txKey(t)]),0);})(${q})`))) < 1e-6);
  assert.ok(saved < ev("S.transit.reduce((a,t)=>a+transitMo(t,R.p95[t.id])-transitMo(t,R.p95[t.id]-20),0)"), 'the rest of the contract gets dearer');
  assert.deepEqual(errors, []);
});

test('with Fine Print, giving up every port of a contract owes its whole commitment, one at a time or at once', () => {
  const { ev, errors } = italy('cog', ['contracts', 'economics']);
  const all = Math.round(12 * 0.6 * ev('txBill(S.transit)')), near = (a, b, m) => assert.ok(Math.abs(a - b) <= 2, `${m}: ${a}, not ${b}`);
  assert.equal(ev("decomImpact(['mil','rom']).sup"), all, 'both POPs shut down');
  // A bigger port carries a bigger commit, and a downgrade gives that up.
  ev("S.transit[0].tier=2;compute()");
  const down = ev('etfTo(S.transit[0],{tier:1})');
  near(down, 12 * 0.6 * ev('txBill(S.transit)') - all, 'the downgrade');
  ev('ACT.downT({id:S.transit[0].id})');
  const cash = ev('S.cash');
  ev('for(const t of S.transit.slice())ACT.cancelTransit({id:t.id,ok:1})');
  assert.equal(ev('S.transit.length'), 0);
  near(cash - ev('S.cash'), all, 'one after another');
  assert.deepEqual(errors, []);
});

test('without Real economics every port bills alone at the classic price', () => {
  const { ev, errors } = italy('cog', []);
  assert.equal(ev('R.txc'), undefined, 'no contracts');
  const classic = ev("S.transit.reduce((a,t)=>a+Math.max(R.p95[t.id],PORT[t.tier].g*(t.n||1)*0.2)*NET[t.net].price*netMult(NET[t.net],t.city)*S.priceMul+PORT[t.tier].tmo*(t.n||1),0)");
  assert.ok(Math.abs(ev('R.cost.transit') - classic) < 1e-6);
  assert.equal(ev("BIZ_T.isp.rate"), 15);
  assert.deepEqual(errors, []);
});
})();

// ─── users-waiting-for-a-way-out ───────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('a city whose only way out is full transit in another city is named in the NOC', () => {
  const { ev, errors } = load();
  ev(`ACT.pickStart({city:'mil'});ACT.start({});S.cash=1e9;S.nextFail=1e9;S.nextEvent=1e9;ACT.launchBB({city:'mil'});ACT.buyTransit({city:'mil',net:'cog',tier:0});
    UI.pending={a:'mil',b:'zrh'};ACT.buildLink({tier:1});ACT.launchBB({city:'zrh'});S.pops.zrh.bb.d=60;compute()`);
  assert.deepEqual(JSON.parse(ev("JSON.stringify(txStarved('zrh'))")), ['mil']);
  assert.deepEqual(JSON.parse(ev("JSON.stringify(txStarved('mil'))")), [], 'a city with transit of its own sees its own port');
  ev("UI.left='noc';renderLeft()");
  assert.ok(ev("document.getElementById('leftBody').innerHTML").includes(ev("tr('hud_and_panels.users_waiting_for_a_way_out')")));
  ev("ACT.buyTransit({city:'zrh',net:'cog',tier:1});compute()");
  assert.deepEqual(JSON.parse(ev("JSON.stringify(txStarved('zrh'))")), []);
  assert.deepEqual(errors, []);
});

test('the NOC blames a full port only on cities whose traffic can get to it', () => {
  const { ev, errors } = load();
  ev(`ACT.pickStart({city:'mil'});ACT.start({});S.cash=1e9;S.nextFail=1e9;S.nextEvent=1e9;ACT.launchBB({city:'mil'});ACT.buyTransit({city:'mil',net:'cog',tier:0});S.pops.mil.bb.d=60;
    ACT.buildPop({city:'hnl'});ACT.launchBB({city:'hnl'});UI.pending={a:'mil',b:'zrh'};ACT.buildLink({tier:1});ACT.launchBB({city:'zrh'});S.pops.zrh.bb.d=60;compute()`);
  const st = (c) => JSON.parse(ev(`JSON.stringify(txStarved('${c}'))`));
  assert.deepEqual([st('zrh'), st('hnl')], [['mil'], []], 'Honolulu has no link at all');
  ev('S.links[0].cut=S.day+5;compute()');
  assert.deepEqual(st('zrh'), [], 'nor does Zurich once its only link is cut');
  assert.deepEqual(errors, []);
});
})();

// ─── transit-and-content ─────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('in Real economics content reached through transit is handed over at the nearest hub, and peering here fixes it', () => {
  const g = load(), { ev, errors } = g;
  ev(`UI.mods=['economics'];ACT.pickStart({city:'mil'});ACT.start({});S.cash=1e9;S.nextFail=1e9;S.nextEvent=1e9;
    ACT.buildPop({city:'hnl'});ACT.launchBB({city:'hnl'});ACT.buyTransit({city:'hnl',net:'lvl',tier:1});compute()`);
  // Honolulu is no hub: Level Tree hands Akamaybe over in San Jose, though Akamaybe is in Honolulu too.
  assert.equal(ev("handoff('hnl','lvl','akm').to"), 'sjc');
  assert.equal(ev("handoff('mil','lvl','akm')"), null, 'in a hub the carrier meets it right there');
  assert.equal(ev('R.latFar.hnl.ho'), true);
  assert.equal(ev('R.latFar.hnl.to'), 'sjc');
  const f0 = ev('R.latF.hnl');
  assert.ok(f0 < 0.97, `${f0}: the detour is slow service`);
  ev("UI.sel={type:'city',id:'hnl'};UI.tab='up';renderPanel()");
  assert.match(ev("document.getElementById('panelBody').textContent"), /San Jose/);
  // Peering at Poke-IX through its route server meets the open content networks in Honolulu.
  ev("ACT.buyIx({city:'hnl',tier:1,signed:true});ACT.rs({city:'hnl'});compute()");
  assert.ok((ev('R.latF.hnl') ?? 1) > f0);
  assert.deepEqual(errors, []);
});

test('in Real economics content in town never makes transit worse, and the detour alone never drives homes away', () => {
  const g = load(), { ev, errors } = g;
  ev(`UI.mods=['economics'];ACT.pickStart({city:'mil'});ACT.start({});S.cash=1e12;S.nextFail=1e9;S.nextEvent=1e9;ACT.launchBB({city:'mil'});
    window.serve=(c,t,ix)=>{const p=S.pops.mil||Object.values(S.pops)[0];S.pops={[c]:p};S.home=c;p.bb.d=8;S.transit=[{id:'t',city:c,net:t,tier:2,down:0}];S.ixp=ix?{[c]:2}:{};S.rs=ix?{[c]:true}:{};compute();return sfOf(R,c);}`);
  const bad = JSON.parse(ev(`(()=>{const bad=[],cd=NETS.filter(n=>n.type==='cdn'),all=cd.map(n=>n.pops);
    // Remote cities, one near a hub (Berlin), and Vladivostok, where most traffic is content.
    for(const c of ['dxb','khi','hnl','lag','vvo','ber'])for(const n of NETS.filter(n=>sellsAt(n,c))){
      const here=serve(c,n.id),ix=isIx(c)&&serve(c,n.id,1);
      cd.forEach((x,i)=>x.pops=all[i].filter(p=>p!==c));hoReset();const none=serve(c,n.id);cd.forEach((x,i)=>x.pops=all[i]);hoReset();
      if(here<none-1e-9||here<0.9||(ix!==false&&ix<=here))bad.push([c,n.id,none,here,ix]);}
    return JSON.stringify(bad);})()`));
  assert.deepEqual(bad, []);
  assert.ok(ev("serve('dxb','ntt')") < ev("serve('ber','ntt')") - 0.02, 'far from every hub it still shows');
  assert.deepEqual(errors, []);
});

test('in Real economics transit to the big content networks is congested at peak, Cogentle most, and peering skips it', () => {
  const g = load(), { ev, errors } = g;
  ev(`ACT.pickStart({city:'mil'});ACT.start({});S.cash=1e9;S.nextFail=1e9;S.nextEvent=1e9;ACT.launchBB({city:'mil'});ACT.buyTransit({city:'mil',net:'cog',tier:1});
    ACT.buildPop({city:'rom'});ACT.launchBB({city:'rom'});ACT.buyTransit({city:'rom',net:'lvl',tier:1});compute()`);
  assert.equal(ev('R.eve'), undefined, 'not without the challenge');
  ev("S.rules.mods=['economics'];compute()");
  const m = ev('R.eve.mil'), r = ev('R.eve.rom');
  assert.ok(r > 0 && m > 2 * r, `Cogentle ${m}, Level Tree ${r}`);
  assert.ok(ev("sfOf(R,'mil')") < 1 - m + 1e-9, 'it is lost service');
  ev("ACT.buyIx({city:'mil',tier:1,signed:true});ACT.rs({city:'mil'});compute()");
  assert.ok((ev('R.eve&&R.eve.mil') || 0) < m, 'content over the exchange skips the queue');
  assert.deepEqual(errors, []);
});
})();
