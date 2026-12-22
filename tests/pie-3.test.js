// Pie in the Sky: rockets, the orbit network, its incidents, offers and globe. (part 3 of 3)
// One block per area, each in a function of its own so their names never clash.

// ─── pie-clock ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie Control is a management panel, like the NOC dashboard: the clock keeps running while it is open, and its
// numbers follow the days without rebuilding the sheet (scroll, focus and the globe stay put). Other windows still stop it (#376).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load: load0 } = require('./harness');

// The globe in the panel keeps a frame loop going: every page is closed after its test.
const open = [];
test.afterEach(() => { for (const p of open.splice(0)) { try { p.ev('closeModal()'); } catch (e) {} p.dom.window.close(); } });
const load = () => { const p = load0(); open.push(p); return p; };

const company = (ev) => ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9;ACT.launchBB({city:'fra'});ACT.buildPop({city:'sin'});ACT.pieFound();ACT.pieFactory();compute()");
// Real time at 1× speed, a frame at a time, as the browser would run it (long frames: drawing is slow in jsdom).
const play = (ev, ms) => ev(`(()=>{setSpeed(1);const n=Math.ceil(${ms}/200);for(let i=0;i<n;i++){window.__now=(window.__now||1000)+200;frame(__now);}return S.day;})()`);

test('#376 days keep passing with Pie Control open', () => {
  const { ev, errors } = load();
  company(ev);
  assert.equal(ev('pieOn()&&!!S.pie.co'), true);
  ev('ACT.pieOpen()');
  assert.equal(ev("!$('modal').hidden&&$('modal').className"), 'pie');
  const d0 = ev('S.day');
  play(ev, 3 * ev('DAY_MS') + 200);
  assert.ok(ev('S.day') >= d0 + 2, `the clock ran under Pie Control (day ${d0} → ${ev('S.day')})`);
  assert.equal(ev("$('modal').className"), 'pie', 'and the panel stays open');
  assert.deepEqual(errors, []);
});

test('#376 other windows still stop the clock', () => {
  const { ev, errors } = load();
  company(ev);
  ev("openModal('<p>x</p>','keys')");
  const d0 = ev('S.day');
  play(ev, 3 * ev('DAY_MS') + 200);
  assert.equal(ev('S.day'), d0);
  ev("closeModal();ACT.pieOpen();S.lost=true");
  play(ev, 3 * ev('DAY_MS') + 200);
  assert.equal(ev('S.day'), d0, 'a lost game stays stopped');
  assert.deepEqual(errors, []);
});
})();

// ─── pie-cross ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Orbit customers move between the NOC's customer list, Pie Control's Customers tab and the POP they land at
// (93-ui/90-pie-cross.js, 90-actions/99-pie-cross.js), and can be dropped from Pie Control. Seeded; state set directly.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// London and New York with a carrying crust, a full dish at each, and a home on Pitcairn that lands at one of them.
const world = (ev) => {
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9");
  ev("for(const c of ['lon','nyc'])if(!S.pops[c])ACT.buildPop({city:c});S.links=S.links.filter(l=>0);"
    + "S.links.push({id:'ln',a:'lon',b:'nyc',kind:'wave',tier:3,km:5818,sub:true,cable:'grace',cut:0,mo:1});for(const c of ['lon','nyc'])ACT.buyTransit({city:c,net:'cog',tier:1})");
  ev("ACT.pieFound();for(const c of ['lon','nyc']){ACT.pieDish({city:c});S.pie.lic[CITY[c].cc]={state:'ok',until:1e6};}for(const x of S.pie.dishes)x.ant=PIE_ANT_MAX");
  ev("S.pie.crusts.short.cohorts=[{n:CRUSTS.short.full,day:S.day,las:true}];compute()");
  ev("S.biz.push({id:'pz',type:'pizza',city:'pcn',city2:null,bw:50,rate:BIZ_T.pizza.rate,reqs:[],latMax:null,route:'normal',name:'Home pz',mood:100,since:0,sites:null});compute()");
};
// Pie Control's globe runs a frame loop while open: shut it, or the test never ends.
const open = [];
test.afterEach(() => { for (const p of open.splice(0)) { try { p.ev('pieGlobeClose();closeModal()'); } catch (e) {} p.dom.window.close(); } });
const start = () => { const p = load(); open.push(p); world(p.ev); return p; };

test('Pie Control drops a customer only on the second tap', () => {
  const { ev, errors } = start();
  ev("ACT.pieCust({id:'pz'})");
  ev("ACT.pieDrop({id:'pz'})");
  assert.equal(ev("S.biz.some(b=>b.id==='pz')"), true);
  assert.equal(ev("document.querySelector('#modal .pft-row.on + .pft-acts [data-act=pieDrop]').textContent"), 'Really drop?');
  ev("ACT.pieDrop({id:'pz'})");
  assert.equal(ev("S.biz.some(b=>b.id==='pz')"), false);
  assert.equal(ev("UI.pieHi"), null);
  assert.deepEqual(errors, []);
});
})();

// ─── pie-dish-close ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie in the Sky: taking a dish down with its antennas, to free a slot under PIE_DISH_MAX. Seeded; a sandbox.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const doc = (dom) => dom.window.document;
const company = (ev) => {
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9");
  ev("for(const c of ['lon','man','fra'])if(!S.pops[c])ACT.buildPop({city:c});ACT.pieFound();ACT.pieDish({city:'lon'});ACT.pieDish({city:'man'});ACT.pieAnt({id:S.pie.dishes[0].id});compute()");
};
// In a sandbox a refund comes off what it would have paid.
const refunded = (ev, code) => { const w = ev('S.pie.book.wouldHave'); ev(code); return Math.round(w - ev('S.pie.book.wouldHave')); };

test('a dish is taken down with its antennas after asking, for a quarter of what they cost', () => {
  const { ev, dom, errors } = load();
  company(ev);
  ev("ACT.pieTab({t:'dish'});ACT.pieCc({cc:'GB'})");
  const bin = doc(dom).querySelectorAll('#modal .pie-ccb [data-act=pieDishClose]');
  assert.equal(bin.length, 2, 'one bin per dish');
  ev("ACT.pieDishClose({city:'lon'})");
  assert.equal(ev('S.pie.dishes.length'), 2, 'the first tap only asks');
  const box = doc(dom).querySelector('#modal .pie-confirm');
  assert.match(box.textContent, /London and its 2 antennas/);
  assert.ok(box.querySelector('[data-act=pieDishClose].red'), 'the confirm button');
  ev("ACT.pieDishKeep()");
  assert.equal(doc(dom).querySelector('#modal .pie-confirm'), null, 'cancel keeps it');
  const back = ev("Math.round((piePrice(PIE_DISH)+2*pieAntPrice(0))*PIE_SALVAGE)");
  const mo = ev('pieMo()');
  assert.equal(refunded(ev, "ACT.pieDishClose({city:'lon',ok:true})"), back);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.pie.dishes.map(x=>x.city))')), ['man']);
  assert.equal(mo - ev('pieMo()'), ev('PIE_DISH_MO'), 'its monthly cost goes too');
  ev('closeModal()');
  assert.deepEqual(errors, []);
});

})();

// ─── pie-founder ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Founder's antics and the market's jitters (src/game/60-features/99-pie-jitters.js): seeded; each antic is forced
// with pieAntic(k), the clock moved with dayTick().
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// On-call with open gates: real chaos, everything buildable. Dishes in Amsterdam, Brussels, Frankfurt and Singapore, a
// baked Shortcrust, the 90 quiet days over, and 40 orbit customers in Frankfurt and Amsterdam.
const sky = (ev, o = {}) => {
  ev(`beginGame('Sky','fra',{mode:'normal',preset:'oncall',rules:${JSON.stringify(Object.assign({ gates: 'open' }, o))}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e12;S.nextFail=1e9;S.nextEvent=1e9;S.monkey&&(S.monkey.next=1e9)`);
  ev("for(const c of ['sin','ams','bru'])ACT.buildPop({city:c});ACT.pieFound();ACT.pieFactory();ACT.piePad({city:'sin'});for(const c of ['ams','bru','fra','sin'])ACT.pieDish({city:c});for(const cc of ['NL','BE','DE','SG'])ACT.pieLic({cc})");
  ev("for(const x of S.pie.dishes)x.ant=PIE_ANT_MAX;pieCohort('short',1200,true);S.day=S.pie.born+120;compute();S.pie.stock=400");
  ev("for(const c of ['fra','ams'])ACT.buyTransit({city:c,net:'cog',tier:1});for(let i=0;i<40;i++)S.biz.push({id:'o'+i,type:'pizza',city:i%2?'fra':'ams',city2:null,bw:1,rate:BIZ_T.pizza.rate,reqs:[],latMax:null,route:'normal',name:'o'+i,mood:80,since:0,sites:null});compute()");
  // No antic of its own while a test drives them; no other orbit incidents or spats by chance.
  ev('S.pie.founder.next=1e9;for(const f of [pieIncDay,pieSpatDayAll])PIE_ON.day.splice(PIE_ON.day.indexOf(f),1)');
};
const F = (ev) => JSON.parse(ev('JSON.stringify(S.pie.founder)'));
const days = (ev, n) => ev(`for(let i=0;i<${n};i++)dayTick()`);
const orbitMood = (ev) => ev("S.biz.filter(b=>BIZ_T[b.type].orbit).reduce((a,b)=>a+b.mood,0)/S.biz.filter(b=>BIZ_T[b.type].orbit).length");

test('the kid is named once: orbit billing stops for 3 to 5 days, then comes back from backup, and he is remembered', () => {
  const { ev, errors } = load();
  sky(ev);
  const rev = ev('R.pie.rev');
  assert.ok(rev > 0, 'orbit earns before');
  assert.equal(ev("pieAntic('kid')"), true);
  const f = F(ev), kid = ev('pieKid().n'), n = f.bill - ev('S.day') - 1;
  assert.ok(n >= 3 && n <= 5, `billing down 3 to 5 days (${n})`);
  assert.match(kid, /'\);/, 'a name that injects');
  assert.match(ev('S.log[0].t'), /Ooooh\. Uuuuuh\./);
  assert.ok(ev("S.log[0].t.includes(pieKid().n)"), 'the toast says his name');
  for (let i = 0; i < n; i++) {
    days(ev, 1);
    assert.equal(ev('R.pie.rev'), 0, `no orbit income on day ${i + 1}`);
    assert.ok(ev('R.pie.billOff') > 0, 'what it would have been is kept');
  }
  assert.equal(F(ev).bill, 0, 'billing is back after the last day');
  assert.equal(ev('S.pie.founder.posts[0].k'), 'pie.fp_backup', 'restored from backup');
  assert.match(ev('pieFpText(S.pie.founder.posts[0])'), / Tables /, 'the post calls him by his nickname');
  days(ev, 1);
  assert.ok(ev('R.pie.rev') > 0, 'orbit earns again');
  // Once a game, and later posts bring him back.
  assert.equal(ev("pieAntic('kid')"), false, 'never twice');
  assert.equal(ev("PIE_ANTIC_KEYS.filter(x=>PIE_ANTICS[x].ok(S.pie.founder)).includes('kid')"), false, 'not in the draw any more');
  ev("pieAntic('spree')");
  assert.equal(ev('S.pie.founder.posts[0].k'), 'pie.fp_spree_kid');
  assert.ok(ev('pieFpText(S.pie.founder.posts[0]).includes(pieKid().k)'), 'the running gag');
  assert.deepEqual(errors, []);
});

test('jitters stack up to 1 and fade to nothing over 30 days, nudging offers and moods while high', () => {
  const { ev, errors } = load();
  sky(ev);
  ev("pieAntic('leak');pieAntic('spree');pieAntic('leak')");
  assert.equal(F(ev).jit, 1, 'capped at 1');
  ev('S.pie.founder.nerv=0');
  assert.equal(ev('pieOfferMul()'), 0.7);
  ev("for(const b of S.biz)b.mood=100");
  days(ev, 10);
  assert.ok(Math.abs(orbitMood(ev) - (100 - 25 * 20 / 30)) < 1, `the happiest are held under 100 while jitters are high (${orbitMood(ev)})`);
  assert.ok(orbitMood(ev) > 50, 'never low enough to cancel at renewal');
  assert.ok(Math.abs(F(ev).jit - 20 / 30) < 0.01, 'a thirtieth a day');
  days(ev, 20);
  assert.equal(F(ev).jit, 0);
  assert.equal(ev('pieOfferMul()'), 1);
  days(ev, 15);
  assert.equal(orbitMood(ev), 100, 'and back to happy');
  // The orbit sales desk rolls its odds through pieOfferMul().
  assert.match(ev("PIE_ON.day.map(String).join()"), /PIE_OFFER_RATE\*pieOfferMul\(\)/);
  assert.deepEqual(errors, []);
});

test('saves keep the antics, old saves load calm, and junk is repaired', () => {
  const { ev, errors } = load();
  sky(ev);
  ev("pieAntic('kid');pieAntic('spree');pieAntic('leak');pieAntic('mars');S.pie.founder.next=S.day+50");
  const before = F(ev);
  ev('S=migrate(JSON.parse(JSON.stringify(S)));compute()');
  assert.deepEqual(F(ev), before, 'a round trip keeps everything');
  assert.equal(ev('R.pie.rev'), 0, 'billing still down after loading');
  // A save from before the antics: no fields at all.
  ev("{const o=JSON.parse(JSON.stringify(S));for(const k of ['jit','next','kid','bill','nerv','hype','leak','mars'])delete o.pie.founder[k];S=migrate(o);compute()}");
  const old = F(ev);
  for (const k of ['jit', 'next', 'kid', 'bill', 'nerv', 'hype', 'leak', 'mars']) assert.equal(old[k], 0, `${k} defaults to 0`);
  assert.ok(ev('R.pie.rev') > 0);
  assert.equal(ev('pieKid()'), null);
  // Junk.
  ev("{const o=JSON.parse(JSON.stringify(S)),F=o.pie.founder;Object.assign(F,{jit:7,next:'x',kid:99,bill:S.day-3,nerv:1e9,hype:-5,leak:'soon',mars:S.day+12345});S=migrate(o)}");
  const j = F(ev), d = ev('S.day');
  assert.equal(j.jit, 1);
  assert.equal(j.next, 0);
  assert.ok(j.kid >= 0 && j.kid <= ev('PIE_KIDS.length'));
  assert.ok(ev('!S.pie.founder.kid||!!pieKid()'), 'a kid that exists');
  assert.equal(j.bill, 0, 'a pause in the past is over');
  assert.ok(j.nerv <= d + 14);
  assert.equal(j.hype, 0);
  assert.equal(j.leak, 0);
  assert.equal(j.mars, 0, 'a Mars promise that is not due is dropped');
  ev("{const o=JSON.parse(JSON.stringify(S));o.pie.founder.posts.push({d:1,k:'pie.fp_kid'},{d:1,k:'pie.fp_nonsense'});S=migrate(o)}");
  assert.ok(ev("S.pie.founder.posts.some(p=>p.k==='pie.fp_kid')"), 'antic posts survive');
  assert.equal(ev("S.pie.founder.posts.some(p=>p.k==='pie.fp_nonsense')"), false);
  assert.deepEqual(errors, []);
});

})();

// ─── pie-ops ───────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The intern's launch order: keeps crusts topped up through the Crusts tab's own quote and queue, within a monthly budget.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A normal game with open gates (real money), a company, a factory, a pad in Singapore and a hired intern.
const BASE = "ACT.start({});S.cash=1e11;for(const g of GOALS)S.done[g.id]=0;S.lvl=3;S.nextFail=S.nextEvent=1e9;UI.speed=0;" +
  "S.rules=makeRules('sandbox');S.rules.preset='freeze';S.mode='normal';for(const c of ['sin','fra'])if(!S.pops[c])ACT.buildPop({city:c});compute()";
const COMPANY = "ACT.pieFound();ACT.pieFactory();ACT.piePad({city:'sin'});S.pie.stock=400;compute()";
const HIRE = "ACT.opsHire({id:'kevin'});S.ops.floor=0;closeModal()";
function game(t, company = true) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE); if (company) h.ev(COMPANY); h.ev(HIRE);
  return h;
}

test('the intern books launches to a crust, paying exactly what the Crusts tab charges', t => {
  const h = game(t), { ev } = h;
  ev("S.ops.on.pie=true;S.ops.p.pie={cr:'short'};S.ops.cap.pie=0");
  const c0 = ev('S.cash');
  ev('opsDay(S.day)');
  const n = ev('S.pie.q.length');
  assert.ok(n >= 2, 'several launches booked');
  assert.equal(ev("S.pie.q.every(L=>L.cr==='short'&&L.rk==='falcon'&&!L.test)"), true);
  assert.equal(ev('S.pie.q.every(L=>L.day<=S.day+leadDays(PIE_PREP+PIE_OPS_AHEAD))'), true, 'nothing booked months ahead');
  const paid = ev('S.pie.q.reduce((a,L)=>a+L.paid,0)');
  assert.equal(c0 - ev('S.cash'), paid);
  assert.equal(ev('S.ops.spent.pie'), paid, 'booked against the order');
  // The same launches by hand cost the same.
  const B = game(t);
  const b0 = B.ev('S.cash');
  for (let i = 0; i < n; i++) B.ev("ACT.pieLaunch({rk:'falcon',cr:'short'})");
  assert.equal(b0 - B.ev('S.cash'), paid);
  assert.match(ev('opsLine(S.ops.log[0])'), /booked \d+ launches \(Shortcrust/);
  // The next day the pad is booked up: nothing more.
  ev('opsDay(S.day+1)');
  assert.equal(ev('S.pie.q.length'), n);
  assert.deepEqual(h.errors, []); assert.deepEqual(B.errors, []);
});

test('the monthly budget stops it, and a full crust needs nothing', t => {
  const h = game(t), { ev } = h;
  ev("S.ops.on.pie=true;S.ops.p.pie={cr:'short'};S.ops.cap.pie=100e6;opsDay(S.day)");
  assert.equal(ev('S.pie.q.length'), 1, 'one launch fits under 100M');
  assert.equal(ev("JSON.stringify(S.ops.log[0].r.find(x=>x[0]==='broke')[2])"), '["pie"]');
  const B = game(t);
  B.ev("pieCohort('short',CRUSTS.short.full,false);S.ops.on.pie=true;S.ops.p.pie={cr:'short',goal:100};S.ops.cap.pie=0;opsDay(S.day)");
  assert.equal(B.ev('S.pie.q.length'), 0);
  B.ev("S.ops.p.pie.goal=60;S.pie.crusts.short.cohorts=[{n:Math.ceil(CRUSTS.short.full*0.6),day:S.day,las:false}];opsDay(S.day)");
  assert.equal(B.ev('S.pie.q.length'), 0, 'at 60% with a 60% goal');
  assert.deepEqual(h.errors, []); assert.deepEqual(B.errors, []);
});

test('saves: junk settings are repaired, an old save loads with the order off', t => {
  const h = game(t), { ev } = h;
  ev("S.ops.p.pie={cr:'pluto',goal:300,rk:'catapult'};S.ops.cap.pie=123;S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev("opsP('pie','cr')+opsP('pie','goal')+opsP('pie','rk')"), 'all100cheap');
  assert.equal(ev("opsCap('pie')"), 250e6);
  ev("delete S.ops.on.pie;delete S.ops.spent.pie;S.ops.log=[{d:1,i:'kevin',r:[['pie',2,['short','pluto']]]}];S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.ops.on.pie'), false);
  assert.equal(ev("JSON.stringify(S.ops.log[0].r[0][2])"), '["short"]');
  assert.deepEqual(h.errors, []);
});
})();

// ─── pie-staff ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie staff (#375): a specialist takes the launch order over from the intern and runs landing rights, each with their own judgement.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A normal game with open gates (real money), a company, a factory, a pad in Singapore, 400 pies on the shelf; no intern.
const BASE = "ACT.start({});S.cash=1e11;for(const g of GOALS)S.done[g.id]=0;S.lvl=3;S.nextFail=S.nextEvent=1e9;UI.speed=0;" +
  "S.rules=makeRules('sandbox');S.rules.preset='freeze';S.mode='normal';for(const c of ['sin','fra'])if(!S.pops[c])ACT.buildPop({city:c});compute();" +
  "ACT.pieFound();ACT.pieFactory();ACT.piePad({city:'sin'});S.pie.stock=400;S.ops.floor=0;compute()";
function game(t, who) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE);
  if (who) h.ev(`ACT.pstHire({who:'${who}'});closeModal();S.ops.on.pie=true;S.ops.on.lic=true;S.ops.p.pie={cr:'short'};S.ops.cap.pie=0;S.ops.cap.lic=0`);
  return h;
}
const day = (ev) => ev('dayGo(pstRun(S.day),(g,v)=>g.next(v))');

test('each specialist books launches their own way, at the price a click pays', t => {
  const D = game(t, 'dir'), R = game(t, 'reg'), C = game(t, 'cmp');
  assert.equal(D.ev("pstOn()&&!opsMine('pie')&&opsPst('lic')&&S.pst.who"), 'dir');
  const c0 = R.ev('S.cash'); day(R.ev);
  const nR = R.ev('S.pie.q.length');
  assert.ok(nR >= 2, 'the Registrar books like the intern');
  assert.equal(c0 - R.ev('S.cash'), R.ev('S.pie.q.reduce((a,L)=>a+L.paid,0)'), 'paid exactly what was booked');
  assert.equal(R.ev('S.pie.q.every(L=>L.day<=S.day+leadDays(PIE_PREP+PIE_OPS_AHEAD)&&!L.ins)'), true);
  assert.match(R.ev('pstLine(S.pst.log[0])'), /^Rita booked \d+ launches \(Shortcrust/);
  // The Director books further ahead, as pads free up.
  day(D.ev);
  assert.ok(D.ev('S.pie.q.length') > nR, 'the Director books more of the coming months');
  assert.equal(D.ev('S.pie.q.some(L=>L.day>S.day+leadDays(PIE_PREP+PIE_OPS_AHEAD))'), true);
  // Heavy research bought: the Director flies one test flight at a time; the others never do.
  D.ev("S.pie.rd.heavy=true;S.pie.pads[0].next=S.day");day(D.ev);
  assert.equal(D.ev('S.pie.q.filter(L=>L.test).length'), 1);
  R.ev("S.pie.rd.heavy=true");day(R.ev);
  assert.equal(R.ev('S.pie.q.some(L=>L.test)'), false);
  // The Comptroller insures every launch, keeps a reserve and holds launches in safe mode.
  C.ev('S.pie.safe=true');day(C.ev);
  assert.equal(C.ev('S.pie.q.length'), 0, 'nothing in safe mode');
  C.ev('S.pie.safe=false;S.cash=pstReserve()+1');day(C.ev);
  assert.equal(C.ev('S.pie.q.length'), 0, 'nothing that would dip into the reserve');
  C.ev('S.cash=1e11');day(C.ev);
  assert.ok(C.ev('S.pie.q.length') >= 2);
  assert.equal(C.ev('S.pie.q.every(L=>L.ins)&&S.pie.stock>=PST_STOCK'), true, 'insured, and pies left on the shelf');
  for (const h of [D, R, C]) assert.deepEqual(h.errors, []);
});

test('landing rights: renewed ahead of time by everyone, new countries only by the Registrar, never while refused', t => {
  const R = game(t, 'reg'), C = game(t, 'cmp');
  for (const { ev } of [R, C]) ev("S.ops.on.pie=false;ACT.pieDish({city:'sin'});ACT.pieDish({city:'fra'});S.pie.lic.SG={state:'ok',until:S.day+60};compute()");
  day(C.ev);
  assert.equal(C.ev('S.pie.lic.SG.until-S.day'), 60, 'the Comptroller waits until 30 days are left');
  assert.equal(C.ev('!S.pie.lic.DE'), true, 'and buys no country that never had rights');
  C.ev('S.pie.lic.SG.until=S.day+20');day(C.ev);
  assert.equal(C.ev('S.pie.lic.SG.until-S.day'), 380, 'renewed for a year from when it ran out');
  const c0 = R.ev('S.cash'); day(R.ev);
  assert.equal(R.ev('S.pie.lic.SG.until-S.day'), 420);
  assert.equal(R.ev("S.pie.lic.DE&&S.pie.lic.DE.until-S.day"), 360, 'the Registrar buys where a dish needs rights');
  assert.equal(c0 - R.ev('S.cash'), R.ev("pieLicPrice('SG')+pieLicPrice('DE')"), 'at the Dishes tab price');
  assert.match(R.ev('pstLine(S.pst.log[0])'), /landing rights 2 times \(Germany, Singapore\)/);
  R.ev("S.pie.lic.DE={state:'refused',until:S.day+20};S.ops.p.lic={y:5}");day(R.ev);
  assert.equal(R.ev("S.pie.lic.DE.state"), 'refused', 'a refusal is waited out');
  for (const h of [R, C]) assert.deepEqual(h.errors, []);
});

test('the Comptroller keeps the Ex-Im covenants clear: the launch target booked early, a dish and rights in its country', t => {
  const C = game(t, 'cmp'), R = game(t, 'reg');
  for (const { ev } of [C, R]) ev("S.ops.p.pie={cr:'short',goal:60};pieCohort('short',CRUSTS.short.full,false);ACT.buildPop({city:'lis'});" +
    "S.pie.gov.ex={cc:'PT',amt:5e8,apr:0.02,term:60,n:100,exp:S.day+90};pieEximTake();compute()");
  day(C.ev);
  // Over the goal, as many as the pad can fly within the booking window; the rest in the days after.
  assert.ok(C.ev('S.pie.q.length') >= 2, 'the launch target is booked over the goal');
  assert.equal(C.ev('100-pstEximNeed()'), C.ev('S.pie.q.reduce((a,L)=>a+L.n,0)'));
  assert.equal(C.ev("pieEximDishOk(pieEximLoan())&&pieLicOk('PT')"), true, 'a dish in Portugal, with rights');
  day(R.ev);
  assert.equal(R.ev('S.pie.q.length'), 0, 'the others keep to the goal');
  assert.equal(R.ev("pieEximDishOk(pieEximLoan())"), false);
  for (const h of [C, R]) assert.deepEqual(h.errors, []);
});

test('saves keep the specialist and their log; junk is repaired; without a company there is nobody', t => {
  const h = game(t, 'cmp'), { ev } = h;
  day(ev);
  ev("S.pst.log.push({d:1,r:[['lic',1,['ZZ','SG']],['nope',1,[]]]});S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.pst.who'), 'cmp');
  assert.equal(ev("JSON.stringify(S.pst.log.at(-1).r)"), '[["lic",1,["SG"]]]');
  ev("S.pst.who='boss';S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.pst.who'), null);
  ev("S.pst.who='dir';S.pie.co=null;S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('pstOn()'), false);
  ev("delete S.pst;S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev("JSON.stringify(S.pst)"), '{"who":null,"hired":0,"log":[]}');
  assert.deepEqual(h.errors, []);
});
})();

// ─── pie-pace ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie in the Sky, the early game: the Launch tab's pace forecast and pad nudge (piePace, piePadTip), patchy-sky customers
// who pay before a crust carries anything (60-features/99-pie-patchy.js), and the Dishes tab's hint to wait.
// Seeded; state is set directly where luck would decide.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A sandbox rocket company (with real lead times, as on On-call) with a factory and a pad in Lisbon (39°N), 20 pies on the shelf.
const company = (ev) => {
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9;S.rules.lead='real'");
  ev("for(const c of ['fra','sin','lis'])if(!S.pops[c])ACT.buildPop({city:c});ACT.pieFound();ACT.pieFactory();ACT.piePad({city:'lis'});S.pie.stock=20;compute()");
};
const cover = (ev, cov, id = 'short') => ev(`S.pie.crusts.${id}.cohorts=[{n:Math.ceil(CRUSTS.${id}.full*${cov}),day:S.day,las:false}];compute()`);
const dish = (ev, c) => ev(`ACT.pieDish({city:'${c}'});S.pie.lic[CITY['${c}'].cc]={state:'ok',until:1e6};compute()`);

test('the pace counts the factory: pads that outrun it fly from the shelf, then at its pace, and get no nudge', () => {
  const { ev, errors } = load();
  company(ev);
  ev("ACT.pieRd({k:'reuse'});ACT.piePad({city:'sin'});ACT.buildPop({city:'mia'});ACT.piePad({city:'mia'});S.pie.stock=200;ACT.pieLaunch({rk:'again',cr:'short'})");
  const f = JSON.parse(ev("JSON.stringify(piePace('short'))"));
  // Three reusable pads lift 6 a day, the factory bakes 4: 180 pies on the shelf and 20 queued last 100 days at 6 a day.
  assert.equal(f.rk, 'again');
  assert.equal(f.pad, false, 'the factory sets the pace');
  assert.equal(f.mo, 120);
  assert.equal(f.days, Math.ceil(100 + (1584 - 600) / 4));
  // Nothing to forecast without a factory, or once the crust is full.
  cover(ev, 1);
  ev("ACT.pieTab({t:'crust'})");
  assert.equal(ev("document.querySelectorAll('#modal .pie-pace').length"), 0);
  ev("S.pie.fac=false");
  assert.equal(ev("piePace('short')"), null);
  ev('closeModal()');
  assert.deepEqual(errors, []);
});

test('patchy-sky customers pay a little from 10% coverage and hand over to regular orbit customers from 40% to 60%', () => {
  const { ev, errors } = load();
  company(ev);
  const mo = (cov) => { cover(ev, cov); return ev('R.pie.patchy.mo'); };
  assert.equal(mo(0.25), 0, 'nothing without a working dish');
  dish(ev, 'sin');
  const at = [0.05, 0.1, 0.2, 0.3, 0.4, 0.45, 0.5, 0.55, 0.6, 0.8].map((c) => [c, mo(c)]);
  const v = Object.fromEntries(at);
  assert.equal(v[0.05], 0);
  assert.ok(v[0.1] < 0.1e6, 'from 10%');
  assert.ok(Math.abs(v[0.4] - 30e6) < 0.2e6, `the most it pays is tens of $M a month (${v[0.4]})`);
  for (let i = 1; i < at.length; i++) {
    const [c, x] = at[i], p = at[i - 1][1];
    if (c <= 0.4) assert.ok(x >= p, `grows up to 40% (${c}: ${x} < ${p})`);
    else assert.ok(x <= p, `shrinks from 40% (${c}: ${x} > ${p})`);
  }
  assert.equal(v[0.6], 0, 'gone once the crust is baked');
  assert.equal(v[0.8], 0);
  // No double counting: what is left of it plus the share the crust carries is the whole sky, never more.
  cover(ev, 0.5);
  assert.ok(Math.abs(ev("piePatchyShare('short')+pieCarry('short')") - 1) < 1e-9);
  // It is orbit income: in R.pie.rev, the month's revenue and the books, and never a flow, so routing is unchanged.
  cover(ev, 0.3);
  const r = JSON.parse(ev("JSON.stringify({rev:R.pie.rev,p:R.pie.patchy.mo,flows:R.pie.flows.length,cr:R.pie.patchy.cr})"));
  assert.ok(r.p > 15e6 && r.p < 25e6, `${r.p}`);
  assert.equal(r.rev, r.p, 'no other orbit customers yet');
  assert.equal(r.flows, 0);
  assert.deepEqual(Object.keys(r.cr), ['short']);
  assert.ok(ev('R.revMo') >= r.p);
  const e0 = ev('S.pie.book.earned');
  ev('dayTick()');
  assert.ok(Math.abs(ev('S.pie.book.earned') - e0 - r.p / 30) < r.p / 300, 'booked day by day');
  // Safe mode, a crust down for a storm: nothing.
  ev("S.pie.safe=true;compute()");
  assert.equal(ev('R.pie.patchy.mo'), 0);
  ev("S.pie.safe=false;S.pie.crusts.short.down=S.day+5;compute()");
  assert.equal(ev('R.pie.patchy.mo'), 0);
  ev("S.pie.crusts.short.down=0;compute()");
  assert.ok(ev('R.pie.patchy.mo') > 0);
  ev('closeModal()');
  assert.deepEqual(errors, []);
});

test('a crust that starts carrying traffic gets a grand opening: a call a day for 30 days, then the usual pace', () => {
  const { ev, errors } = load({ seed: 5 });
  company(ev);
  dish(ev, 'sin');
  ev('S.pie.dishes[0].ant=16'); // 320 Gbps: room for every size of orbit customer
  cover(ev, 0.3);
  ev('dayTick()');
  assert.equal(ev("S.pie.crusts.short.open"), undefined, 'nothing opens while the crust carries nothing');
  cover(ev, 0.7);
  const open = (n) => ev(`(()=>{let k=0;for(let i=0;i<${n};i++){S.offers=S.offers.filter(o=>!BIZ_T[o.type].orbit);dayTick();k+=S.offers.filter(o=>BIZ_T[o.type].orbit).length;}return k;})()`);
  const d0 = ev('S.day');
  const first = open(10);
  assert.ok([d0, d0 + 1].includes(ev("S.pie.crusts.short.open")), 'the opening day is kept (the day tick moves the date first)');
  assert.ok(first >= 7, 'nearly every day of the opening brings a call (a type that fits nowhere spawns nothing): ' + first);
  ev(`S.day=${d0}+40`);
  const later = open(30);
  assert.ok(later < 20, 'after the opening, about one call in three days: ' + later);
  // The opening day survives a save, and garbage is dropped.
  ev(`S.pie.crusts.short.open=${d0};S=migrate(JSON.parse(JSON.stringify(S)))`);
  assert.equal(ev("S.pie.crusts.short.open"), d0);
  ev("S.pie.crusts.short.open='soon';S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(typeof ev("S.pie.crusts.short.open"), 'number');
  assert.deepEqual(errors, []);
});
})();

// ─── pie-plan ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie in the Sky: the Dishes tab's planner (93-ui/87-pie-plan.js). Seeded; a sandbox, state set directly.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// London, Frankfurt, Manchester and New York on one backbone; dishes with rights in Europe; a baked crust without lasers.
const world = (ev) => {
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9");
  ev("for(const c of ['lon','fra','man','nyc'])if(!S.pops[c])ACT.buildPop({city:c});S.links=S.links.filter(l=>0);"
    + "S.links.push({id:'lf',a:'lon',b:'fra',kind:'wave',tier:3,km:640,sub:false,cut:0,mo:1},{id:'lm',a:'lon',b:'man',kind:'wave',tier:3,km:260,sub:false,cut:0,mo:1},{id:'ln',a:'lon',b:'nyc',kind:'wave',tier:3,km:5818,sub:true,cable:'grace',cut:0,mo:1});for(const c of ['lon','fra','man','nyc'])ACT.buyTransit({city:c,net:'cog',tier:1})");
  ev("ACT.pieFound();for(const c of ['lon','fra','man']){ACT.pieDish({city:c});S.pie.lic[CITY[c].cc]={state:'ok',until:1e6};}");
  ev("S.pie.crusts.short.cohorts=[{n:CRUSTS.short.full,day:S.day,las:false}];compute()");
};
const term = (ev, id, city, bw) => ev(`S.biz.push({id:'${id}',type:'pizza',city:'${city}',city2:null,bw:${bw},rate:BIZ_T.pizza.rate,reqs:[],latMax:null,route:'normal',name:'Home ${id}',mood:100,since:0,sites:null});compute()`);
const plan = (ev) => JSON.parse(ev('JSON.stringify(piePlan(R.pie),(k,v)=>v===Infinity?1e99:v)'));

test('suggestions come best first: idle dishes moved and new dishes where cities are out of reach', () => {
  const { ev, errors } = load();
  world(ev);
  // London carries a little; Manchester and Frankfurt carry nothing and London reaches their cities too.
  term(ev, 'a', 'lon', 5);
  const p = plan(ev);
  const pays = p.items.map((x) => x.pay);
  assert.deepEqual(pays, pays.slice().sort((a, b) => a - b), 'sorted by payback');
  const mv = p.items.find((x) => x.k === 'move');
  assert.ok(mv, 'an idle dish moves');
  assert.ok(['man', 'fra'].includes(mv.from));
  assert.notEqual(mv.from, mv.to);
  assert.ok(mv.n >= 2, 'to where it reaches cities no dish reaches');
  assert.equal(mv.cost, ev(`pieDishPrice()+${mv.lic}+${mv.pop}-pieDishSalvage(S.pie.dishes.find(x=>x.city==='${mv.from}'))`), 'net of the salvage');
  const ny = p.items.find((x) => x.to === 'nyc');
  assert.ok(ny, 'a dish at New York reaches America');
  assert.equal(ny.lic, ev("pieLicPrice('US')"), 'with a year of landing rights');
  assert.ok(p.r1 > p.r0, 'the plan reaches more cities');
  assert.deepEqual(errors, []);
});

test('coverage never rounds up to 100% while a city is out of reach', () => {
  const { ev } = load();
  assert.equal(ev('piePlanPct(410,411)'), '99%');
  assert.equal(ev('piePlanPct(411,411)'), '100%');
  assert.equal(ev('piePlanPct(1,3)'), '33%');
});

const args = (it) => { const a = { k: it.k }; for (const f of { ant: ['c', 'ant'], band: ['c'], add: ['to'], move: ['from', 'to'], drop: ['from'] }[it.k]) a[f] = it[f]; return a; };
const leave = (ev) => ev("S.mode='normal';S.rules.gates='open'");

test('a dish an orbit customer lands on is never suggested for taking down', () => {
  const { ev, errors } = load();
  world(ev);
  term(ev, 'a', 'lon', 5);
  const from = plan(ev).items.find((x) => x.k === 'move').from;
  // Pretend a customer lands there (a terminal with nothing carried still counts).
  ev(`R.pie.gs.zz='${from}'`);
  assert.ok(!plan(ev).items.some((x) => x.from === from));
  assert.deepEqual(errors, []);
});

test('arguments must match a current suggestion of that kind exactly', () => {
  const { ev, errors } = load();
  world(ev);
  term(ev, 'a', 'lon', 5);
  const mv = plan(ev).items.find((x) => x.k === 'move');
  const before = ev('JSON.stringify(S.pie.dishes)'), cash = ev('S.cash');
  // A drop with a to (the move's arguments under another kind) does nothing at all.
  ev(`ACT.piePlanDo({k:'drop',from:'${mv.from}',to:'${mv.to}',ok:true})`);
  ev(`ACT.piePlanDo({k:'move',from:'${mv.from}',to:'${mv.to}',c:'lon',ok:true})`);
  ev("ACT.piePlanDo({k:'nuke',from:'lon',ok:true})");
  ev("ACT.piePlanDo({k:'ant',c:'lon',ant:16})");
  ev(`ACT.piePlanDo({k:'drop',from:'lon',ok:true})`);
  assert.equal(ev('JSON.stringify(S.pie.dishes)'), before);
  assert.equal(ev('S.cash'), cash);
  assert.deepEqual(errors, []);
});

test('a stale suggestion and the same line clicked twice do nothing the second time', () => {
  const { ev, errors } = load();
  world(ev);
  term(ev, 'a', 'lon', 18);
  const ant = plan(ev).items.find((x) => x.k === 'ant');
  leave(ev);
  ev('S.cash=1e9');
  ev(`ACT.piePlanDo(${JSON.stringify(args(ant))})`);
  assert.equal(ev("S.pie.dishes.find(x=>x.city==='lon').ant"), 2);
  const cash = ev('S.cash');
  ev(`ACT.piePlanDo(${JSON.stringify(args(ant))})`);
  assert.equal(ev("S.pie.dishes.find(x=>x.city==='lon').ant"), 2, 'clicked twice: once');
  assert.equal(ev('S.cash'), cash, 'and paid once');
  // A dish built by hand where the plan wanted one makes that line stale.
  const add = plan(ev).items.find((x) => x.k === 'add' && !x.pop);
  if (add) {
    const stale = args(add);
    ev(`ACT.pieDish({city:'${add.to}'})`);
    const n = ev('S.pie.dishes.length'), c2 = ev('S.cash');
    ev(`ACT.piePlanDo(${JSON.stringify(stale)})`);
    assert.equal(ev('S.pie.dishes.length'), n);
    assert.equal(ev('S.cash'), c2);
  }
  assert.deepEqual(errors, []);
});

test('short of cash outside the sandbox: the line is greyed and the action pays nothing', () => {
  const { ev, dom, errors } = load();
  world(ev);
  term(ev, 'a', 'lon', 5);
  leave(ev);
  ev('S.cash=10');
  const p = plan(ev), np = p.items.find((x) => x.pop > 0);
  ev("ACT.pieOpen();ACT.pieTab({t:'dish'});ACT.piePlanOpen()");
  const btns = [...dom.window.document.querySelectorAll('#modal .pie-plan [data-act=piePlanDo]')];
  p.items.forEach((it, i) => { if (it.cost > 10) assert.equal(btns[i].disabled, true, `${it.k} ${it.to || it.c || it.from} greyed`); });
  const pops = ev('Object.keys(S.pops).length'), dishes = ev('S.pie.dishes.length'), spent = ev('S.pie.book.spent');
  ev(`ACT.piePlanDo(${JSON.stringify({ ...args(np), ok: true })})`);
  assert.equal(ev('Object.keys(S.pops).length'), pops, 'no POP');
  assert.equal(ev('S.pie.dishes.length'), dishes, 'no dish');
  assert.equal(ev('S.pie.book.spent'), spent, 'nothing spent');
  assert.ok(ev('S.cash') >= 10);
  ev('closeModal()');
  assert.deepEqual(errors, []);
});

})();

// ─── pie-room ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie in the Sky (#380): a latency circuit only flies where the sky has room for it. Launching pies must not take a
// circuit that its fiber carried in full and leave it on a dish full of terminals or of earlier circuits.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A sandbox with London and New York on an 800G transatlantic wave; pies() adds a baked, lasered Shortcrust over
// dishes of `ant` antennas at both ends.
const world = (ev) => {
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9");
  ev("for(const c of ['lon','nyc'])if(!S.pops[c])ACT.buildPop({city:c});S.links=S.links.filter(l=>0);"
    + "S.links.push({id:'ln',a:'lon',b:'nyc',kind:'wave',tier:3,km:5818,sub:true,cable:'grace',cut:0,mo:1});for(const c of ['lon','nyc'])ACT.buyTransit({city:c,net:'cog',tier:1})");
};
const pies = (ev, ant) => ev(`ACT.pieFound();for(const c of ['lon','nyc']){ACT.pieDish({city:c});S.pie.lic[CITY[c].cc]={state:'ok',until:1e6};}for(const x of S.pie.dishes)x.ant=${ant};`
  + "S.pie.crusts.short.cohorts=[{n:CRUSTS.short.full,day:S.day,las:true}];compute()");
const circuit = (ev, id, bw) => ev(`S.biz.push({id:'${id}',type:'hft',city:'lon',city2:'nyc',bw:${bw},rate:1000,reqs:[],latMax:null,route:'fast',name:'${id}',mood:100,since:0,sites:null});compute()`);
const sky = (ev, id) => ev(`Object.keys(R.ef).some(k=>k.startsWith('pie:')&&R.ef[k].eg['l2:${id}']>0)`);

test('circuits that fit fly; the one the dishes cannot hold keeps its fiber and stays whole', () => {
  const { ev, errors } = load();
  world(ev);
  circuit(ev, 'a', 40);
  circuit(ev, 'b', 40);
  const fiber = ev('R.l2lat.b');
  assert.equal(ev('R.l2.a+R.l2.b'), 80, 'on fiber both are carried in full');
  pies(ev, 2); // 40G a dish
  assert.equal(ev('pieDishes().every(d=>d.g===40)'), true);
  assert.equal(sky(ev, 'a'), true, 'the first circuit fits in orbit and flies');
  assert.ok(ev('R.l2lat.a') < fiber, 'faster up there');
  assert.equal(sky(ev, 'b'), false, 'the dishes are full: the second stays on the fiber');
  assert.equal(ev('R.l2.b'), 40, 'and is still carried in full');
  assert.ok(Math.abs(ev('R.l2lat.b') - fiber) < 1e-6);
  assert.ok(ev('R.pie.used.lon') <= 40 + 1e-6);
  assert.deepEqual(errors, []);
});

test('local terminals fill the dish first: the circuit they leave too little room for keeps its fiber', () => {
  const { ev, errors } = load();
  world(ev);
  circuit(ev, 'c', 20);
  pies(ev, 2);
  assert.equal(sky(ev, 'c'), true, 'an empty sky has room');
  ev("S.biz.push({id:'pz',type:'pizza',city:'nyc',city2:null,bw:30,rate:BIZ_T.pizza.rate,reqs:[],latMax:null,route:'normal',name:'pz',mood:100,since:0,sites:null});compute()");
  assert.ok(ev('R.pie.term.nyc') > 25, 'homes near New York take most of the dish');
  assert.equal(sky(ev, 'c'), false, 'too little room left: back on the fiber');
  assert.equal(ev('R.l2.c'), 20);
  assert.deepEqual(errors, []);
});
})();

// ─── pie-callers ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Terminals are bought by people: a town's chance of an orbit caller follows its people (P), not one draw per town,
// so a country split into many small provinces does not get more callers than its people would bring.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('orbit callers come from towns by their people, not one draw per town', () => {
  const { ev, errors } = load({ seed: 3 });
  const n = JSON.parse(ev("(()=>{const a=[{id:'big',P:90},{id:'s1',P:5},{id:'s2',P:5}],n={big:0,s1:0,s2:0};for(let i=0;i<4000;i++)n[piePickP(a).id]++;return JSON.stringify(n)})()"));
  assert.ok(n.big > 3300 && n.big < 3900, `the big town about 90%: ${n.big}`);
  assert.ok(n.s1 > 100 && n.s2 > 100, 'small towns still get some');
  assert.deepEqual(errors, []);
});
})();
