// The NOC intern, the optical team and the other standing orders and automation. (part 2 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── bulk-actions ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Late-game busywork: one policy or one button instead of many clicks, never a decision taken away.
// #316 the intern can leave new fiber dark, #119 the link panel stays open on a sibling, #317 the kit at every POP,
// #241 buy what a customer needs on signing, #315 POP standards by kind, #199 find a network at a POP.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

function setup(t, extra = '') {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;S.nextFail=S.nextEvent=1e9;UI.speed=0;compute();" + extra);
  return h;
}
const doc = h => h.dom.window.document;
const text = (h, sel) => [...doc(h).querySelectorAll(sel)].map(e => e.textContent).join('\n');
const reload = ev => ev("save();S=migrate(JSON.parse(slotRaw(UI.slot)));compute()");

/* ---------- #316: new fiber stays dark when the player says so ---------- */
const FIBER = "S.lvl=4;S.rules=makeRules('freeze');ACT.launchBB({city:'fra'});S.pops.fra.rgen=2;ACT.buildPop({city:'ams'});S.pops.ams.rgen=2;compute();" +
  "ACT.opsHire({id:'kevin'});S.ops.floor=0;closeModal();" +
  "S.links.push({id:'f',a:'fra',b:'ams',kind:'df',sys:'roadm',ch:[],km:450,sub:false,ready:0,cut:0,mo:1,trench:'f'});compute();S.ops.on.optics=true;";
const ch = ev => JSON.parse(ev("JSON.stringify(S.links.find(l=>l.id==='f').ch)"));

test('#316 by default the intern still lights new fiber, also in a save from before the switch', t => {
  const { ev, errors } = setup(t, FIBER);
  assert.equal(ev("opsP('optics','fresh')"), true);
  ev("S.ops.p.optics={}");
  reload(ev);
  assert.equal(ev("opsP('optics','fresh')"), true, 'an old save has no setting: the old behaviour');
  ev('opsDay(S.day)');
  assert.ok(ch(ev).length > 0);
  assert.deepEqual(errors, []);
});

/* ---------- #119: decommissioning one of several waves keeps the panel open ---------- */
/* ---------- #317: the redundancy kit at every POP ---------- */
const POPS = "for(const c of ['ams','lon','par'])ACT.buildPop({city:c});compute();";
test('#317 one button kits every POP, at the sum of the per-POP quotes', t => {
  const { ev, errors } = setup(t, POPS + 'S.lvl=2;');
  const q = JSON.parse(ev('JSON.stringify(utilityKitAll())'));
  assert.equal(q.cities.length, 4);
  assert.equal(q.cost, ev("Object.keys(S.pops).reduce((a,c)=>a+utilityKit(c).cost,0)"));
  ev("ACT.utilities({})");
  assert.match(ev("document.getElementById('modalCard').textContent"), /Kit all 4 POPs/);
  const cash = ev('S.cash');
  ev(`ACT.utilityKitAll({cost:${q.cost + 1}})`);
  assert.equal(ev('S.cash'), cash, 'a stale quote buys nothing');
  assert.match(ev("document.getElementById('modalCard').textContent"), /quote changed/);
  ev(`ACT.utilityKitAll({cost:${q.cost}})`);
  assert.equal(ev('S.cash'), cash - q.cost);
  assert.equal(ev("Object.values(S.pops).every(p=>p.gen&&p.site2&&p.routers>=2)"), true);
  assert.match(ev("document.getElementById('modalCard').textContent"), /Every POP has the full kit/);
  assert.deepEqual(errors, []);
});

/* ---------- #241: buy what the customer asks for, on signing ---------- */
const OFFER = (reqs, extra = {}) => `ACT.buildPop({city:'ams'});S.offers.push(${lit({ id: 'o1', city: 'fra', city2: 'ams', name: 'Needy Corp', type: 'l2vpn', bw: 1, rate: 900, reqs, exp: 30, ...extra })});compute();`;
test('#241 never silent: a stale price, too little cash or a deal that cannot be signed buys nothing', t => {
  const { ev, errors } = setup(t, OFFER(['metro']));
  const cost = ev("reqFix(S.offers[0]).cost");
  assert.equal(cost, ev('2*SITE2_COST'));
  ev(`ACT.acceptFix({id:'o1',cost:${cost - 1}})`);
  assert.equal(ev("!!S.pops.fra.site2||S.biz.length>0"), false);
  ev(`S.cash=${cost - 1};ACT.acceptFix({id:'o1',cost:${cost}})`);
  assert.equal(ev("!!S.pops.fra.site2||S.biz.length>0"), false);
  ev(`S.cash=1e8;S.offers[0].city2='lon';ACT.acceptFix({id:'o1',cost:${cost}})`);
  assert.equal(ev("!!S.pops.fra.site2||S.biz.length>0"), false, 'no POP in London: nothing is bought');
  assert.equal(ev("reqFixHtml(S.offers[0])"), '');
  ev("S.offers[0].city2='ams';S.offers[0].reqs=['nocog']");
  assert.equal(ev("reqFix(S.offers[0])"), null, 'only hardware at a POP is offered');
  assert.deepEqual(errors, []);
});

/* ---------- #315: POP standards by kind ---------- */
test('#315 save a standard, bring a POP up to it, then every POP of that kind at once', t => {
  const h = setup(t, POPS + "S.lvl=4;S.pops.fra.routers=2;S.pops.fra.rgen=1;compute();");
  const { ev, errors } = h;
  ev("UI.sel={type:'city',id:'fra'};UI.tab='links';window.innerWidth=390;renderAll()");
  assert.match(text(h, '#panel'), /POP standards/);
  // With a few POPs the standards are folded under the routers; one tap unfolds them.
  ev("ACT.panelFold({k:'std'})");
  assert.match(text(h, '#panel'), /Regional hub/);
  ev("ACT.ptSave({city:'fra',k:'medium'})");
  assert.equal(ev("JSON.stringify(S.popTiers.def.medium)"), JSON.stringify({ g: 1, rt: 2 }));
  assert.equal(ev('S.popTiers.at.fra'), 'medium');
  const q = JSON.parse(ev("JSON.stringify(ptPlan('ams','medium'))"));
  assert.deepEqual(q.steps, ['swap', 'add'], 'an empty POP swaps first, then adds');
  const cash = ev('S.cash');
  ev(`ACT.ptApply({city:'ams',k:'medium',cost:${q.cost}})`);
  assert.equal(ev('S.cash'), cash - q.cost, 'charged exactly the quote');
  assert.equal(ev("S.pops.ams.routers===2&&S.pops.ams.rgen===1&&S.popTiers.at.ams==='medium'"), true);
  // The standard grows: one button brings both medium POPs up.
  ev("S.pops.fra.routers=3;S.pops.fra.rgen=2;S.pops.fra.rupDay=-1;ACT.ptSave({city:'fra',k:'medium'});S.pops.fra.routers=2;S.pops.fra.rgen=1;S.pops.ams.rupDay=-1;compute()");
  const A = JSON.parse(ev("JSON.stringify({n:ptAll('medium').todo.length,cost:ptAll('medium').cost})"));
  assert.equal(A.n, 2);
  ev('ACT.utilities({})');
  assert.match(ev("document.getElementById('modalCard').textContent"), /Bring 2 POPs up/);
  ev(`ACT.ptAll({k:'medium',cost:${A.cost}})`);
  assert.equal(ev("['fra','ams'].every(c=>S.pops[c].routers===3&&S.pops[c].rgen===2)"), true);
  assert.equal(ev("ptAll('medium').todo.length"), 0);
  assert.deepEqual(errors, []);
});

test('#315 level 1 has no standards, and saves old and broken load', t => {
  const h = setup(t, POPS);
  const { ev, errors } = h;
  ev("UI.sel={type:'city',id:'fra'};UI.tab='links';renderAll()");
  assert.doesNotMatch(text(h, '#panel'), /POP standards/);
  ev("ACT.ptSave({city:'fra',k:'micro'})");
  assert.equal(ev('S.popTiers.def.micro'), null);
  ev('delete S.popTiers;S=migrate(JSON.parse(JSON.stringify(S)))');
  assert.equal(ev('JSON.stringify(S.popTiers)'), JSON.stringify({ def: { micro: null, medium: null, hub: null }, at: {} }));
  ev("S.popTiers={def:{micro:{g:999,rt:2},hub:{g:1,rt:99},bogus:{g:1,rt:1}},at:{fra:'hub',ams:'nope',xyz:'micro',ber:'hub'}};S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('JSON.stringify(S.popTiers)'), JSON.stringify({ def: { micro: null, medium: null, hub: { g: 1, rt: ev('RMAX') } }, at: { fra: 'hub' } }));
  assert.deepEqual(errors, []);
});

/* ---------- #199: find a network at a POP ---------- */
})();

// ─── fabric-order ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// The intern grows exchanges you founded: the next fabric when traffic outgrows Headroom, or when every seat is taken and a
// network is waiting to join. A hired intern, no cash floor, no fat fingers (Change Freeze), and your own exchange in Nantes.
const BASE = "ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;S.lvl=3;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');" +
  "ACT.launchBB({city:'fra'});ACT.buildPop({city:'nte'});compute()";
function game(t, own = true) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE);
  h.ev("ACT.opsHire({id:'kevin'});S.ops.floor=0;closeModal()");
  if (own) h.ev("ACT.foundIx({city:'nte'});compute()");
  return h;
}
const on = (ev, cap) => ev(`S.ops.on.fabric=true;S.ops.p.fabric={x:1.5};${cap === undefined ? '' : `S.ops.cap.fabric=${cap};`}`);
const shift = ev => ev('opsDay(S.day)');
const fab = ev => ev('S.myIx.nte.fab|0');
// Traffic on the exchange, as the day's routing would have left it.
const busy = (ev, g) => ev(`R.useIx=R.useIx||{};R.useIx.nte=${g}`);

test('traffic past Headroom gets the next fabric, at exactly what the click costs', t => {
  const A = game(t), B = game(t);
  on(A.ev); busy(A.ev, 300); // 400G fabric, 300G × 1.5 = 450G wanted
  const a0 = A.ev('S.cash'); shift(A.ev);
  assert.equal(fab(A.ev), 1, 'upgraded to 1.6T');
  const b0 = B.ev('S.cash'); B.ev("ACT.myIxUp({city:'nte'})");
  assert.equal(a0 - A.ev('S.cash'), b0 - B.ev('S.cash'), 'same price as the button');
  assert.ok(a0 - A.ev('S.cash') > 0);
  assert.match(A.ev('opsLine(S.ops.log[0])'), /upgraded the fabric of /);
  assert.match(A.ev('opsLine(S.ops.log[0])'), new RegExp(A.ev('S.myIx.nte.name').replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')));
  // One step a night: 1.6T carries 300G with room to spare, so nothing more.
  shift(A.ev);
  assert.equal(fab(A.ev), 1);
  assert.deepEqual(A.errors, []); assert.deepEqual(B.errors, []);
});

test('an old save without the order loads with it off, and a member still joins as before', t => {
  const A = game(t);
  const s = JSON.parse(A.ev('JSON.stringify(S)'));
  delete s.ops.on.fabric; delete s.ops.p.fabric; delete s.ops.cap.fabric; delete s.ops.spent.fabric;
  A.ev(`S=${JSON.stringify(s)};sanitize(S);compute()`);
  assert.equal(A.ev('S.ops.on.fabric'), false);
  assert.equal(A.ev('S.ops.spent.fabric'), 0);
  A.ev('S.myIx.nte.next=S.day');
  const n0 = A.ev('S.myIx.nte.members.length');
  A.ev('dayTick()');
  assert.equal(A.ev('S.myIx.nte.members.length'), n0 + 1, 'joining uses the same list of candidates');
  assert.deepEqual(A.errors, []);
});
})();

// ─── intern-optical-upgrade ────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The intern upgrades optical transport: line systems up a size (only where the traffic gets around the day-long swap; with
// a customer's waves on the fiber, on a night booked a week ahead), optics traded for bigger ones on full, hot fiber, or
// every fiber up to a chosen line system.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Frankfurt (transit) and Amsterdam (broadband) joined by a full Rainbow-in-a-Box fiber of 16×400G, and the long way
// round through Paris on two waves. Level 6: every line system and optic unlocked. Change Freeze: no fat fingers.
// Annie runs the shift: Kevin would swap two line systems a night (tests/intern-1.test.js).
const BASE = "ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0;S.lvl=6;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');" +
  "for(const c of ['ams','par'])ACT.buildPop({city:c});for(const c of ['fra','ams','par']){S.pops[c].rgen=mainRG(3);S.pops[c].routers=2;}ACT.launchBB({city:'ams'});" +
  "S.transit=[];ACT.buyTransit({city:'fra',net:'cog',tier:2});" +
  "S.links=[{id:'f',a:'fra',b:'ams',kind:'df',own:true,sys:'lite',ch:Array(16).fill('zr4'),km:450,trench:'t1',ready:0,cut:0,mo:1,pairs:1}," +
  "{id:'w1',a:'fra',b:'par',kind:'wave',tier:4,km:480,cut:0,mo:1},{id:'w2',a:'par',b:'ams',kind:'wave',tier:4,km:430,cut:0,mo:1}];compute();" +
  "ACT.opsHire({id:'annie'});S.ops.floor=0;S.ops.cap.optup=0;closeModal()";
function game(t, extra) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE);
  if (extra) h.ev(extra);
  return h;
}
const order = (ev, p) => ev(`S.ops.on.optup=true;S.ops.p.optup=${JSON.stringify(p)}`);
// The fiber runs at 90% of what it carries.
const heat = ev => ev("R.load.f=dfCap(S.links[0])*0.9");
const fiber = ev => JSON.parse(ev("JSON.stringify({sys:S.links[0].sys,ch:S.links[0].ch.join(),down:S.links[0].eqDown>S.day})"));

test('a full, hot fiber gets the next line system where the traffic gets around it, at the price of the click', t => {
  const { ev, errors } = game(t);
  order(ev, { at: 80 });
  const want = ev('sysUpCost(S.links[0])'), served = ev('R.served'), c0 = ev('S.cash');
  heat(ev);
  ev('opsDay(S.day)');
  assert.equal(fiber(ev).sys, 'roadm', 'up to the ROADMaster');
  assert.equal(c0 - ev('S.cash'), want, 'the shift paid exactly what Upgrade costs');
  assert.equal(fiber(ev).down, true, 'the swap takes the fiber down for the day, as by hand');
  assert.ok(ev('R.served') >= served - 1e-6, 'and every gigabit still gets through, the long way round');
  assert.match(ev('opsLine(S.ops.log[0])'), /upgraded the line system on Frankfurt–Amsterdam ⇧ROADM/);
  // Not hot enough, or not full: nothing.
  const { ev: ev2 } = game(t);
  order(ev2, { at: 80 });
  ev2('R.load.f=dfCap(S.links[0])*0.5;opsDay(S.day)');
  ev2('S.links[0].ch.pop();R.load.f=dfCap(S.links[0])*0.95;S.day++;opsDay(S.day)');
  assert.equal(fiber(ev2).sys, 'lite', 'a fiber with a free channel gets more optics from Light more fiber, not a new line system');
  assert.deepEqual(errors, []);
});

test('no way around, or a customer on the fiber: no swap; bigger optics instead, one channel at a time', t => {
  // Without the waves through Paris, Amsterdam would be cut off for the day.
  const { ev, errors } = game(t, "S.links=S.links.filter(l=>l.kind==='df');compute()");
  order(ev, { at: 80 });
  heat(ev);
  const c0 = ev('dfCap(S.links[0])'), cash0 = ev('S.cash');
  ev('opsDay(S.day)');
  assert.equal(fiber(ev).sys, 'lite', 'no outage');
  assert.equal(fiber(ev).down, false);
  assert.ok(ev('dfCap(S.links[0])') > c0, 'more capacity from bigger optics');
  assert.match(fiber(ev).ch, /zr8/, 'Sizzle 800ZR+ in place of some 400ZR+');
  assert.equal(ev("S.links[0].ch.length"), 16, 'still sixteen channels');
  assert.ok(ev("S.spares.zr4") > 0, 'the old optics went on the shelf');
  assert.ok(cash0 - ev('S.cash') > 0);
  assert.match(ev('opsLine(S.ops.log[0])'), /swapped \d+ optics for bigger ones \(Frankfurt–Amsterdam 400G→800G\)/);
  // A customer's wave on the fiber: no swap today, even with a way around (it is booked for a night, below).
  const { ev: ev2 } = game(t, "S.links[0].ch.length=15;S.biz.push({id:'cw',name:'Wave',city:'fra',city2:'ams',type:'wwave',link:'f',slots:1,bw:400,rate:1})");
  order(ev2, { at: 80, swap: false });
  heat(ev2);
  ev2('opsDay(S.day)');
  assert.equal(fiber(ev2).sys, 'lite');
  assert.equal(fiber(ev2).down, false);
  assert.deepEqual(errors, []);
});

// #537: in a classic game a customer's wave held its fiber on the old line system forever. Now, as with Real optics, the
// swap is booked for a night a week ahead, its customers credited a day and not counted down; dark pairs never hold it up.
test('classic: with a customer on the fiber, the line system moves on a maintenance night booked a week ahead (#537)', t => {
  const { ev, errors } = game(t, "S.links[0].ch.length=15;S.biz.push({id:'cw',name:'Wave',city:'fra',city2:'ams',type:'wwave',link:'f',slots:1,bw:400,rate:3000});compute()");
  order(ev, { at: 80, swap: false });
  heat(ev);
  const c0 = ev('S.cash');
  ev('opsDay(S.day)');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.links[0].mnt)')), { p: 0, y: 'roadm', day: ev('S.day') + 7 }, 'booked, not done');
  assert.equal(fiber(ev).sys, 'lite');
  assert.equal(fiber(ev).down, false, 'nothing dark today');
  assert.equal(c0 - ev('S.cash'), ev("sysCost('roadm')"), 'the price of the click');
  // A save keeps the booking.
  assert.equal(ev('migrate(JSON.parse(JSON.stringify(S))).links[0].mnt.y'), 'roadm');
  ev('S.day+=7;window.__c=S.cash;mntDay(S.day);compute()');
  assert.equal(fiber(ev).sys, 'roadm');
  assert.equal(fiber(ev).down, true, 'dark for the night');
  assert.equal(ev('__c-S.cash'), 100, "a day's credit");
  assert.ok(ev("fiberOk(S.biz.find(b=>b.id==='cw'))"), 'the customer knew: no outage counted against it');
  ev('S.day++;compute()');
  assert.equal(fiber(ev).down, false, 'back the next day');
  // A dark pair sold whole rides other glass: it does not hold the swap up.
  const { ev: ev2 } = game(t, "S.links[0].ch.length=16;S.biz.push({id:'dp',name:'Pair',city:'fra',city2:'ams',type:'dfpair',link:'f',bw:1,rate:3000});compute()");
  order(ev2, { at: 80, swap: false });
  heat(ev2);
  ev2('opsDay(S.day)');
  assert.equal(fiber(ev2).sys, 'roadm', 'swapped tonight, as without a customer');
  assert.equal(ev2('S.links[0].mnt'), undefined);
  assert.deepEqual(errors, []);
});

test('Real optics: with a customer on the fiber, the line system moves on a maintenance night booked a week ahead (#537)', t => {
  const { ev, errors } = game(t, "S.mode='normal';S.rules.mods=['optics'];S.links[0].ch.length=15;S.biz.push({id:'cw',name:'Wave',city:'fra',city2:'ams',type:'wwave',link:'f',slots:1,bw:400,rate:3000});compute()");
  order(ev, { at: 80, swap: false });
  heat(ev);
  const c0 = ev('S.cash');
  ev('opsDay(S.day)');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.links[0].mnt)')), { p: 0, y: 'roadm', day: ev('S.day') + 7 }, 'booked, not done');
  assert.equal(fiber(ev).sys, 'lite');
  assert.equal(c0 - ev('S.cash'), ev("sysCost('roadm')"), 'the price of the click');
  ev('S.day+=7;mntDay(S.day);compute()');
  assert.equal(fiber(ev).sys, 'roadm');
  assert.ok(ev("fiberOk(S.biz.find(b=>b.id==='cw'))"), 'the customer knew: no outage counted against it');
  assert.deepEqual(errors, []);
});

// #347: buyers on the capacity market the fiber cannot serve count like your own traffic running hot. Here your traffic
// fills 75% (under the order's 80%), and with a quarter kept back the broker has no 100G or 400G wave left to sell.
const market = "for(const p of CM_W)S.cm.p[p]={on:true,min:CM_MIN[p][0],floor:CM_FLOOR[0]};R.load.f=dfCap(S.links[0])*0.75";

// #533: the optics orders look at what is sold on every fiber once a run, not once per fiber: soldSlots() without a
// snapshot filters every customer, so it made big networks' nights cost fibers × customers.
test('the optical orders add up sold waves once a run, however many fibers there are', t => {
  const per = extra => {
    const { ev, errors } = game(t, extra);
    ev("S.ops.on.optup=S.ops.on.optics=S.ops.on.optmod=true;S.ops.p.optup={at:80};S.ops.p.optmod={to:'best'};" +
      "for(let i=0;i<300;i++)S.biz.push({id:'cw'+i,name:'Wave',city:'fra',city2:'ams',type:'wwave',link:'x',slots:1,bw:400,rate:1});" +
      "window.__ss=0;const ss=soldSlots;soldSlots=(l,u)=>{if(!u)window.__ss++;return ss(l,u);};opsDay(S.day)");
    assert.deepEqual(errors, []);
    return ev('window.__ss');
  };
  const cold = "for(let i=0;i<30;i++)S.links.push({id:'d'+i,a:'fra',b:'par',kind:'df',own:true,sys:'lite',ch:['zr4'],km:480,trench:'t'+i,ready:0,cut:0,mo:1,pairs:1})";
  assert.equal(per(cold), per(''), 'thirty more quiet fibers cost no more passes over the customers');
});
})();

// ─── intern-optics ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #262: the intern's "Light more fiber" order can be told to light new fiber with the biggest optic instead of the
// most Gbps per dollar. It is still an intern: once a fiber is lit it keeps adding what is in there, never swaps.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit: js } = require('../scripts/lib/js-literal');

const BASE = "ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;S.lvl=4;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');" +
  "ACT.launchBB({city:'fra'});S.pops.fra.rgen=2;ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buildPop({city:'ams'});S.pops.ams.rgen=2;compute();" +
  "ACT.opsHire({id:'kevin'});S.ops.floor=0;closeModal()";
// A ROADMaster fiber Frankfurt–Amsterdam, dark or lit with `ch`, running at `hot` of what it carries.
const fiber = (ch, hot) => `S.links.push({id:'f',a:'fra',b:'ams',kind:'df',sys:'roadm',ch:${js(ch)},km:450,sub:false,ready:0,cut:0,mo:1,trench:'f'});compute();R.load.f=dfCap(S.links.at(-1))*${hot}`;
function game(t, ch, hot, p, cap) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE);
  h.ev(fiber(ch, hot));
  h.ev(`S.ops.on.optics=true;S.ops.p.optics=${js(p)};${cap === undefined ? '' : `S.ops.cap.optics=${cap};`}opsDay(S.day)`);
  return h;
}
const lit = (ev) => JSON.parse(ev("JSON.stringify(S.links.find(l=>l.id==='f').ch)"));

test('#262 by default the intern lights new fiber with the most Gbps per dollar, as before', (t) => {
  const { ev, errors } = game(t, [], 0, {});
  assert.equal(ev("opsP('optics','pick')"), 'cheap');
  assert.deepEqual(lit(ev), ['zr8']);
  assert.deepEqual(errors, []);
});

test('#262 the biggest optic that fits the budget, and it never swaps what is already lit', (t) => {
  const a = game(t, [], 0, { pick: 'big' }, 50000);
  assert.deepEqual(lit(a.ev), ['zr8'], 'a 1.6T shelf is over budget, so the next biggest');
  assert.equal(a.ev("S.ops.log.some(e=>/budget/i.test(JSON.stringify(e)))"), false, 'asking is not running out of budget');
  const b = game(t, ['zr4'], 0.95, { pick: 'big' });
  assert.deepEqual(lit(b.ev), ['zr4', 'zr4'], 'hot fiber gets more of what is lit');
  assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, []);
});

// #536: each job's addition to the monthly bill was booked by adding up the whole network before and after it. A job
// now starts from the bill the last one left, unless the page ran in between (a click may have changed it).
test('#536 the shift books each optic onto the bill without two full bill passes per job', (t) => {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE);
  h.ev(fiber(['zr4'], 0));
  // With a spares shelf, every optic adds to the monthly bill.
  h.ev("S.links.at(-1).spares=true;R.load.f=dfCap(S.links.at(-1))*20;window.__m0=opsMoNow();window.__n=0;window.__mo=opsMoNow;opsMoNow=()=>{__n++;return __mo()};" +
    // A click while the day rests between two jobs: the fiber's lease goes up, and the page has run.
    "window.__q=opsQuiet;window.__s=0;opsQuiet=f=>{if(++__s===3){S.links.at(-1).mo+=1000;RW.gap++;}return __q(f)};" +
    "S.ops.on.optics=true;opsDay(S.day);opsQuiet=__q;opsMoNow=__mo");
  const jobs = h.ev("S.ops.log[0].r.find(r=>r[0]==='optics')[1]");
  assert.ok(jobs >= 4, 'several optics in one shift');
  assert.ok(h.ev('__n') <= jobs + 2, 'about one bill pass per job, not two');
  assert.ok(h.ev('S.ops.addMo.optics') > 0, 'the optics add to the bill');
  assert.equal(h.ev('S.ops.addMo.optics'), h.ev('opsMoNow()-__m0-1000'), 'what the optics added, and not the click');
  assert.deepEqual(h.errors, []);
});

})();

// ─── intern-optics-sold-out ────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #487: a fiber whose every lit Gbps is sold as managed waves carries nothing for you (dfCap() is 0) and goes offline.
// The "Light more fiber" order only lit fiber with no channels when it saw no capacity, so it never lit the one more
// optic that brings it back.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const BASE = "ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;S.lvl=4;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');" +
  "ACT.launchBB({city:'fra'});S.pops.fra.rgen=2;ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buildPop({city:'ams'});S.pops.ams.rgen=2;compute();" +
  "ACT.opsHire({id:'kevin'});S.ops.floor=0;closeModal();" +
  "S.links.push({id:'f',a:'fra',b:'ams',kind:'df',sys:'roadm',ch:['zr4','zr4'],km:450,sub:false,ready:0,cut:0,mo:1,trench:'f'});compute()";
// Managed waves of 100G on the fiber, `n` of them.
const sell = (n) => `S.biz.push({id:'mw',type:'mwave',link:'f',slots:${n},g:100,rate:5000,name:'Managed',city:'fra',city2:'ams',bw:1,reqs:[],mood:80,since:0,day:0,route:'normal',what:'x'});compute()`;
const nCh = "S.links.find(l=>l.id==='f').ch.length";

test('#487 the intern lights one more optic on a fiber sold out to managed waves', (t) => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  ev(BASE);
  const lit = ev("dfLit(S.links.find(l=>l.id==='f'))");
  ev(sell(Math.round(lit / 100)));
  assert.equal(ev("dfCap(S.links.find(l=>l.id==='f'))"), 0, 'every Gbps is sold');
  ev("S.ops.on.optics=true;opsDay(S.day);compute()");
  assert.equal(ev(nCh), 3, 'one more optic, for your own traffic');
  assert.ok(ev("dfCap(S.links.find(l=>l.id==='f'))") > 0, 'the fiber carries your traffic again');
  ev("opsDay(S.day+1)");
  assert.equal(ev(nCh), 3, 'and no more while it is not hot');
  assert.deepEqual(errors, []);
});

})();

// ─── intern-ports ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// The intern's "Keep peering headroom" order: PNI and IX ports above a multiple of today's traffic. One port at a POP with
// several routers gets a second in a LAG; anything else moves up a port size. Same setup as the other standing-order tests:
// a small network, a hired intern, no cash floor, no fat fingers (Change Freeze).
const BASE = "ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;S.lvl=3;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');" +
  "ACT.launchBB({city:'fra'});S.pops.fra.bb.d=300;S.pops.fra.rgen=1;ACT.buyTransit({city:'fra',net:'cog',tier:1});compute()";
function game(t, extra = '') {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE);
  if (extra) h.ev(extra);
  return h;
}
const hire = ev => ev("ACT.opsHire({id:'kevin'});S.ops.floor=0;closeModal()");
// Hiring recomputes, which would wipe the traffic a case stages: hire first, then stage.
function hired(t, extra) { const h = game(t); hire(h.ev); h.ev(extra); return h; }
const on = (ev, p = { x: 1.5 }, cap) => ev(`S.ops.on.ports=true;S.ops.p.ports=${lit(p)};${cap === undefined ? '' : `S.ops.cap.ports=${cap};`}`);
const shift = ev => ev('opsDay(S.day)');
const cash = ev => ev('S.cash');
// A 10G PNI with a small network at Frankfurt, carrying `use` Gbps today. PNIs are up the moment they are ordered, so the
// outcome does not wait on a lead time.
const pni = (tier, use, n = 1) => `S.rules.pnis='instant';S.pni.push({id:'p1',city:'fra',net:'drz',tier:${tier},n:${n},ready:0});compute();R.usePni.p1=${use}`;
const PNIS = "JSON.stringify(S.pni.map(p=>[p.net,p.tier,p.n||1,!!p.up]))";
// The same game twice: the intern's shift in one, the player's own clicks in the other. Both must cost the same and end the same.
function twins(t, extra, manual, pick, x = 1.5) {
  const A = game(t), B = game(t);
  hire(A.ev); hire(B.ev);
  A.ev(extra); B.ev(extra);
  on(A.ev, { x });
  const a0 = cash(A.ev); shift(A.ev); const a1 = cash(A.ev);
  const b0 = cash(B.ev); B.ev(manual); const b1 = cash(B.ev);
  assert.ok(a0 - a1 > 0, 'the order did some paid work');
  assert.equal(a0 - a1, b0 - b1, 'the shift cost exactly what the clicks cost');
  assert.equal(A.ev(pick), B.ev(pick), 'and left the network the same');
  assert.deepEqual(A.errors, []); assert.deepEqual(B.errors, []);
  return A;
}

test('a hot PNI at a one-router POP moves up a port size, exactly as the click would', t => {
  const A = twins(t, pni(0, 9), "ACT.pni({city:'fra',net:'drz',tier:1})", PNIS);
  assert.equal(A.ev('S.pni[0].tier'), 1);
  assert.equal(A.ev('S.pni[0].n||1'), 1, 'one port, not a LAG');
  assert.match(A.ev('opsEntry(S.ops.log[0])'), /Kevin topped up a peering port in Frankfurt 10G→100G/);
});

test('a single PNI port at a POP with several routers gets a second port in a LAG', t => {
  const A = twins(t, pni(0, 9) + ";S.pops.fra.routers=2;compute();R.usePni.p1=9", "ACT.lagP({id:'p1',d:1})", PNIS);
  assert.equal(A.ev('S.pni[0].tier'), 0, 'same size');
  assert.equal(A.ev('S.pni[0].n'), 2);
  assert.match(A.ev('opsEntry(S.ops.log[0])'), /Kevin topped up a peering port in Frankfurt \+1×10G/);
});

test('a PNI augment on order is waited for, not ordered twice', t => {
  const { ev, errors } = hired(t, "S.rules.pnis='wait';S.pni.push({id:'p1',city:'fra',net:'drz',tier:0,ready:0});compute();R.usePni.p1=9");
  on(ev);
  shift(ev);
  assert.equal(ev('S.pni[0].up&&S.pni[0].up.tier'), 1, 'the augment is ordered');
  assert.equal(ev('S.pni[0].tier'), 0, 'and lands later');
  const c1 = cash(ev), up = ev('JSON.stringify(S.pni[0].up)');
  ev('R.usePni.p1=9'); shift(ev);
  assert.equal(cash(ev), c1, 'a second shift buys nothing');
  assert.equal(ev('JSON.stringify(S.pni[0].up)'), up);
  assert.deepEqual(errors, []);
});

test('it keeps to the monthly budget, the cash floor and the per-POP switch', t => {
  const { ev, errors } = hired(t, pni(0, 9));
  on(ev, { x: 1.5 }, 10000);
  ev('S.ops.spent.ports=9000');
  shift(ev);
  assert.equal(ev('S.pni[0].tier'), 0, 'over the budget: left alone');
  assert.match(ev('opsEntry(S.ops.log[0])'), /stopped at the budget for Keep peering headroom/);
  ev('S.ops.spent.ports=0;S.ops.floor=1e8');
  ev('R.usePni.p1=9'); shift(ev);
  assert.equal(ev('S.pni[0].tier'), 0, 'under the cash floor: left alone');
  ev("S.ops.floor=0;ACT.opsPop({k:'ports',city:'fra'});closeModal();R.usePni.p1=9");
  shift(ev);
  assert.equal(ev('S.pni[0].tier'), 0, 'switched off at this POP');
  ev("ACT.opsPop({k:'ports',city:'fra'});closeModal();R.usePni.p1=9");
  shift(ev);
  assert.equal(ev('S.pni[0].tier'), 1, 'and on again');
  assert.deepEqual(errors, []);
});

test('it waits out a flood instead of buying ports for it', t => {
  const { ev, errors } = hired(t, pni(0, 9));
  on(ev);
  ev("S.ev.ddos={id:'a',city:'fra',tgt:'bb:fra',vec:'http',gbps:20,start:S.day,until:S.day+3};compute();R.usePni.p1=9");
  const c0 = cash(ev);
  shift(ev);
  assert.equal(cash(ev), c0);
  assert.equal(ev('S.pni[0].tier'), 0);
  ev("S.ev.ddos=null;compute();R.usePni.p1=9"); shift(ev);
  assert.equal(ev('S.pni[0].tier'), 1, 'the day after, it gets on with it');
  assert.deepEqual(errors, []);
});

test('an old save has the order off, and a new save keeps its dials', t => {
  const { ev, errors } = game(t);
  hire(ev); on(ev, { x: 2 }, 250000);
  ev("S.ops.skip.fra=['ports'];save();S=migrate(JSON.parse(slotRaw(UI.slot)))");
  assert.equal(ev("S.ops.on.ports&&S.ops.p.ports.x===2&&S.ops.cap.ports===250000&&S.ops.skip.fra[0]==='ports'"), true);
  ev("delete S.ops.on.ports;delete S.ops.p.ports;delete S.ops.cap.ports;delete S.ops.spent.ports;S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.ops.on.ports'), false, 'an intern hired before the order existed does not start doing it');
  assert.equal(ev('opsP("ports","x")'), 1.5);
  assert.equal(ev('S.ops.spent.ports'), 0);
  assert.deepEqual(errors, []);
});

})();

// ─── optical-team ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// The optical engineering team: a department from Big League on, at least $1.2M a year, that takes the intern's optical
// orders over, moves hot leased waves up a size, plans routes from Lambda Bazaar demand (asking first, or building on
// its own within a budget), and now and then gets something wrong. A network in Western Europe with plenty of cash, no
// failures and no fat fingers (Change Freeze).
const BASE = "ACT.start({});S.cash=5e8;for(const g of GOALS)S.done[g.id]=0;S.lvl=6;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');" +
  "for(const c of ['ams','par','lon','mad'])ACT.buildPop({city:c});ACT.launchBB({city:'fra'});for(const c in S.pops)S.pops[c].rgen=3;S.ops.floor=0;compute()";
function game(t) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE);
  return h;
}
const hire = (ev, size = 'm') => ev(`ACT.optxHire({size:'${size}'});closeModal()`);
// One day of the team only, and of the intern only, as dayTick runs them.
const teamDay = ev => ev('dayGo(optxRun(S.day),(g,v)=>g.next(v))');
const internDay = ev => ev('opsDay(S.day)');
// Leased dark fiber Frankfurt–Amsterdam, ready today with nothing lit yet.
const fiber = ev => ev("UI.pending={a:'fra',b:'ams'};UI.lmode='df';UI.dfSrc='lease';UI.dfSys='lite';ACT.orderDf();const l=S.links.at(-1);l.ready=S.day;closeModal();compute();l.id");
// A leased 100G wave Paris–Madrid.
const wave = ev => ev("UI.pending={a:'par',b:'mad'};UI.lmode='wave';ACT.buildLink({tier:1});closeModal();compute();S.links.at(-1).id");

test('the team opens at level 4, comes in three sizes of at least $1.2M a year, and its salary is a monthly cost', t => {
  const { ev, errors } = game(t);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(Object.keys(OPTX))')), ['s', 'm', 'l']);
  for (const k of ['s', 'm', 'l']) assert.ok(ev(`OPTX.${k}.mo`) * 12 >= 1.2e6, `${k} costs at least $1.2M a year`);
  assert.ok(ev('OPTX.s.proj<OPTX.m.proj&&OPTX.m.proj<OPTX.l.proj&&OPTX.s.err<OPTX.m.err&&OPTX.m.err<OPTX.l.err'), 'bigger teams run more projects and slip less');
  ev('S.lvl=3;S.done={}');
  assert.equal(ev('optxCanHire()'), false);
  hire(ev); assert.equal(ev('optxOn()'), false, 'locked below level 4');
  ev('S.lvl=6;for(const g of GOALS)S.done[g.id]=0');
  const c0 = ev('S.cash'); const x0 = ev('R.cost.extras');
  hire(ev, 's');
  assert.equal(ev('optxOn()'), true);
  assert.equal(c0 - ev('S.cash'), ev('OPTX.s.mo'), 'the first month up front');
  ev('compute()');
  assert.equal(ev('R.cost.extras') - x0, ev('OPTX.s.mo'), 'then a salary every month');
  ev("ACT.optxSize({size:'l'});compute()");
  assert.equal(ev('R.cost.extras') - x0, ev('OPTX.l.mo'), 'a bigger team, a bigger salary');
  assert.deepEqual(errors, []);
});

test('the optical orders move from the intern to the team, at the same price, and back when it is disbanded', t => {
  const A = game(t), B = game(t);
  for (const h of [A, B]) { h.ev("ACT.opsHire({id:'kevin'});S.ops.floor=0;closeModal()"); fiber(h.ev); h.ev('S.ops.on.optics=true'); }
  // A: the intern lights the new fiber. B: the team does, and the intern leaves it alone.
  const a0 = A.ev('S.cash'); internDay(A.ev); const a1 = A.ev('S.cash');
  hire(B.ev); assert.equal(B.ev("opsMine('optics')"), false); assert.equal(B.ev("opsTeam('optics')"), true);
  internDay(B.ev);
  assert.equal(B.ev("S.links.find(l=>l.kind==='df').ch.length"), 0, 'the intern no longer runs optics');
  const b0 = B.ev('S.cash'); teamDay(B.ev); const b1 = B.ev('S.cash');
  assert.ok(a0 - a1 > 0, 'lighting costs something');
  assert.equal(b0 - b1, a0 - a1, 'the team pays what the intern paid');
  assert.equal(B.ev("S.links.find(l=>l.kind==='df').ch.join()"), A.ev("S.links.find(l=>l.kind==='df').ch.join()"));
  assert.match(B.ev('optxLine(S.optx.log[0])'), /^The optical team /);
  // The sheets: the intern's no longer lists the order, the team's does, with the same controls.
  B.ev('ACT.opsOpen()');
  assert.ok(!B.ev("[...document.querySelectorAll('#modalCard [data-act=opsToggle]')].some(b=>b.dataset.args.includes('optics'))"), 'not in the intern sheet');
  B.ev('ACT.optxOpen()');
  assert.ok(B.ev("[...document.querySelectorAll('#modalCard [data-act=opsToggle]')].some(b=>b.dataset.args.includes('optics'))"), 'in the team sheet');
  B.ev("ACT.opsToggle({k:'optics'})");
  assert.equal(B.ev('S.ops.on.optics'), false, 'switched from the team sheet');
  assert.equal(B.ev("$('modal').className"), 'optx', 'and the team sheet stays open');
  // Disbanded: the intern has them again; the team-only wave order stays with nobody.
  B.ev('ACT.optxFire();ACT.optxFire()');
  assert.equal(B.ev('optxOn()'), false);
  assert.equal(B.ev("opsMine('optics')"), true);
  assert.equal(B.ev("opsMine('waveup')"), false);
  assert.deepEqual(A.errors, []); assert.deepEqual(B.errors, []);
});

test('on their own: they build within the year\'s budget and the cash floor, as many as the team runs at once', t => {
  const { ev, errors } = game(t);
  hire(ev, 'm');
  ev("ACT.optxMode({v:'auto'});S.optx.bud=1e6;S.day+=(9-S.day%7)%7");
  const plan = JSON.parse(ev('JSON.stringify(optxPlan())'));
  assert.ok(plan.length >= 3, 'enough routes worth building');
  teamDay(ev);
  const built = ev('S.optx.jobs.length');
  assert.equal(built, Math.min(2, built), 'two at a time for a medium team');
  assert.ok(built >= 1);
  assert.ok(ev('S.optx.spent') <= 1e6, 'within a $1M year');
  assert.match(ev('optxLine(S.optx.log[0])'), /broke ground on/);
  // A new year starts a fresh budget; a floor above the cash stops them.
  const n = ev('S.links.length');
  ev('S.optx.jobs=[];S.ops.floor=5e6;S.cash=5e6;S.day+=7');
  teamDay(ev);
  assert.equal(ev('S.links.length'), n, 'never below the cash floor');
  assert.deepEqual(errors, []);
});

test('saves: an old save has no team, a team survives a reload, and junk is repaired', t => {
  const { ev, errors } = game(t);
  const s = JSON.parse(ev('JSON.stringify(S)')); delete s.optx;
  ev(`S=${JSON.stringify(s)};sanitize(S)`);
  assert.equal(ev('optxOn()'), false);
  assert.equal(ev('S.optx.mode'), 'ask');
  hire(ev, 'l'); ev("ACT.optxMode({v:'auto'});ACT.optxBud({v:'2'});ACT.optxPay({v:'2'})");
  const keep = ev('JSON.stringify(S.optx)');
  ev('S=JSON.parse(JSON.stringify(S));sanitize(S)');
  assert.equal(ev('JSON.stringify(S.optx)'), keep, 'the same team after a reload');
  ev("S.optx={size:'xl',mode:'yolo',bud:-5,pay:7,jobs:['nope',3],prop:[{a:'zz',b:'fra'},{a:'ams',b:'fra',cost:'lots'}],log:[{d:1,r:[['hack',1,['<b>']]],m:{k:'boom',w:'x'}},'junk']};sanitize(S)");
  const o = JSON.parse(ev('JSON.stringify(S.optx)'));
  assert.deepEqual([o.size, o.mode, o.bud, o.pay, o.jobs, o.log], [null, 'ask', 5e6, 36, [], []]);
  assert.deepEqual(o.prop.map(p => [p.k, p.cost]), [['ams|fra', 0]]);
  assert.deepEqual(errors, []);
});

})();

// ─── twoup-fast ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// "Wants two different transit providers" is asked by the NOC intern for every seller in every city it shops in, once
// per customer with the requirement and twice per seller: on a very big network that was most of a game day. It now
// stops at the first port from a second provider instead of building a set of all transit, with the same answers.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

test('twoup answers exactly as the set of providers did', () => {
  const { ev, errors } = load({ seed: 11 });
  ev('ACT.start({});if(UI.pendGame)ACT.pitchSkip();');
  const cases = [
    [],
    ['cog'],
    ['cog', 'cog', 'cog'],
    ['cog', 'lvl'],
    ['lvl', 'lvl', 'lvl', 'cog'],
    ['cog', 'lvl', 'cog', 'ntt'],
    Array.from({ length: 400 }, () => 'cog'),
    [...Array.from({ length: 399 }, () => 'cog'), 'lvl'],
  ];
  for (const nets of cases) {
    const [now, old] = JSON.parse(ev(`(()=>{S.transit=${lit(nets)}.map((net,i)=>({id:'t'+i,net,city:'fra',tier:1,n:1}));
      return JSON.stringify([REQS.twoup.ok({}),new Set(S.transit.map(t=>t.net)).size>=2||S.transit.length===0]);})()`));
    assert.equal(now, old, nets.slice(0, 5).join(',') + (nets.length > 5 ? `… (${nets.length})` : ''));
  }
  assert.deepEqual(errors, []);
});
})();

// ─── intern-light-pair ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Real optics (#338): with 24 pairs per trench, "Light another pair" lights the next pair of a fiber of your own whose
// lit pairs are full and run hot, within its Above and Budget, through the same click as the pair button.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// The fiber starts full: 27 × 1.6T fill a ROADMaster pair's 4,800 GHz (step 2b).
const game = (t, mods) => {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(`beginGame('Pairs','fra',{mode:'normal',preset:'freeze',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();` +
    "S.cash=1e9;for(const g of GOALS)S.done[g.id]=0;S.lvl=6;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.inc=[];if(!S.pops.ams)ACT.buildPop({city:'ams'});" +
    "S.links=S.links.filter(l=>l.kind!=='df');S.links.push({id:'f',a:'fra',b:'ams',kind:'df',own:true,sys:'roadm',ch:Array(27).fill('tp16'),km:450,trench:'t1',ready:0,day:0,cut:0,mo:1,pairs:1});compute();" +
    "ACT.opsHire({id:'annie'});S.ops.floor=0;closeModal()");
  return h;
};
const pairs = ev => ev("S.links.find(l=>l.id==='f').pairs");
// The controls of the order on the Ops sheet: its switch and dials.
const onSheet = ev => ev("[...$('modalCard').querySelectorAll('[data-args]')].filter(b=>{try{return JSON.parse(b.dataset.args).k==='pair';}catch(e){return false;}}).length");
const hot = (ev, x) => ev(`R.load.f=dfCap(S.links.find(l=>l.id==='f'))*${x}`);

test('Real optics: a full, hot fiber of your own gets its next pair, at the price of the click', t => {
  const { ev, errors } = game(t, ['optics']);
  assert.equal(ev("opsUse('pair')"), true);
  ev("S.ops.on.pair=true;S.ops.p.pair={at:80}");
  hot(ev, 0.7);
  ev('opsDay(S.day)');
  assert.equal(pairs(ev), 1, 'under Above: nothing');
  const want = ev("pairCost(S.links.find(l=>l.id==='f'))"), c0 = ev('S.cash');
  hot(ev, 0.9);
  ev('opsDay(S.day)');
  assert.equal(pairs(ev), 2);
  assert.equal(c0 - ev('S.cash'), want, 'what the pair button costs');
  assert.match(ev('opsLine(S.ops.log[0])'), /Frankfurt–Amsterdam/);
  // the new pair is empty, so not full: no third pair however hot
  hot(ev, 0.99);
  ev('S.day++;opsDay(S.day)');
  assert.equal(pairs(ev), 2);
  // Budget: a pair costs more than the smallest budget
  ev("(l=>{l.ch=Array(chMax(l)).fill('tp16');})(S.links.find(l=>l.id==='f'));S.ops.cap.pair=10000");
  hot(ev, 0.99);
  ev('S.day++;opsDay(S.day)');
  assert.equal(pairs(ev), 2);
  assert.ok(S_log(ev).includes('pair'), 'the budget ran out');
  // the order is on the sheet with its two dials, Above and Budget
  ev("S.ops.p.pair={at:80};opsModal()");
  assert.ok(onSheet(ev) >= 3, 'its switch, Above and Budget');
  assert.deepEqual(errors, []);
});
const S_log = ev => JSON.parse(ev('JSON.stringify(S.ops.log[0].r.filter(x=>x[0]==="broke").flatMap(x=>x[2]))'));

test('without Real optics the order is not offered and never runs', t => {
  const { ev, errors } = game(t, []);
  assert.equal(ev("opsUse('pair')"), false);
  ev('opsModal()');
  assert.equal(onSheet(ev), 0);
  ev("S.ops.on.pair=true");
  hot(ev, 0.99);
  ev('opsDay(S.day)');
  assert.equal(pairs(ev), 1);
  assert.deepEqual(errors, []);
});
})();
