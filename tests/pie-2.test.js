// Pie in the Sky: rockets, the orbit network, its incidents, offers and globe. (part 2 of 3)
// One block per area, each in a function of its own so their names never clash.

// ─── pie-fix-home ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie Control's Bottlenecks tab: customers that go short because their country wants its data kept home (the Data stays
// home spat) are told so, with a dish to build in that country, not that no dish nearby has room.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('a Data stays home spat is named in Bottlenecks, with a dish in that country to build', t => {
  const h = load();
  t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9;S.offers=[];S.biz=[]");
  ev("for(const c of ['lon','par'])if(!S.pops[c])ACT.buildPop({city:c});S.links=S.links.filter(l=>0);"
    + "S.links.push({id:'lp',a:'lon',b:'par',kind:'wave',tier:3,km:344,sub:true,cut:0,mo:1});for(const c of ['lon','par'])ACT.buyTransit({city:c,net:'cog',tier:1})");
  ev("ACT.pieFound();ACT.pieDish({city:'lon'});S.pie.lic.GB={state:'ok',until:1e6};S.pie.dishes[0].ant=4;"
    + "S.pie.crusts.short.cohorts=[{n:CRUSTS.short.full,day:S.day,las:false}];"
    + "S.biz.push({id:'p',type:'pizza',city:'par',name:'p',bw:20,rate:1000,mood:100,since:0,reqs:[]});compute()");
  assert.equal(ev("R.pie.gs.p"), 'lon', 'without the spat it lands in London');
  ev("S.pie.spat.home={st:'on',cc:'FR',until:S.day+30};compute()");
  assert.equal(ev("R.pie.sf.p||0"), 0, 'with it, nowhere');
  const fx = JSON.parse(ev("JSON.stringify(pieFixList(R.pie).map(x=>({k:x.k,c:x.c,t:x.t,b:x.b})))"));
  assert.equal(fx.length, 1);
  assert.equal(fx[0].k, 'home');
  assert.equal(fx[0].c, 'par');
  assert.match(fx[0].t, /France/);
  assert.match(fx[0].b, /data-act="pieDish"[^>]*par/);
  assert.match(ev("pieShortWhy(S.biz[0])"), /France/);
  assert.deepEqual(errors, []);
});

})();

// ─── pie-globe ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie in the Sky globe (src/game/96-map/89-pie-globe.js): a loop only while open, nothing left behind once closed,
// a capped sample of pies, the night view, and no surprises from empty or broken data.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const DATA = `({crusts:[{id:'short',alt:550,inc:53,n:1584,las:true},{id:'frozen',alt:560,inc:97.6,n:260,las:false},{id:'upper',alt:1100,inc:60,n:5000,las:true},{id:'flaky',alt:340,inc:42,n:3,las:false}],
  dishes:[{city:'fra',up:true},{city:'nyc',up:false},{city:'sin',lat:1.3,lon:103.8,up:true},{city:'nowhere'}],
  pads:[{city:'mia'},{city:'nowhere'}],launches:[{city:'mia',at:1},{id:7,rk:'punch',cr:'short',n:20,day:3,pad:'lis'},{pad:'mia'},{pad:'nowhere'}]})`;

// A page with a canvas in the document, rAF and listeners counted.
const open = [];
test.afterEach(() => { for (const p of open.splice(0)) { try { p.ev('pieGlobeClose()'); } catch (e) {} p.dom.window.close(); } });
function page(opts) {
  const p = load(opts);
  open.push(p);
  p.ev(`window.__raf=0;window.__caf=0;const _r=requestAnimationFrame,_c=cancelAnimationFrame;
    window.requestAnimationFrame=f=>{__raf++;return _r(f);};window.cancelAnimationFrame=i=>{__caf++;return _c(i);};
    const cvs=document.createElement('canvas');cvs.id='pgTest';document.body.appendChild(cvs);window.__ls=0;
    const a=cvs.addEventListener.bind(cvs),r=cvs.removeEventListener.bind(cvs);cvs.addEventListener=(k,f)=>{__ls++;a(k,f);};cvs.removeEventListener=(k,f)=>{__ls--;r(k,f);};
    window.__pgData=()=>${DATA};`);
  return p;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('opening starts one loop, closing stops it and removes every listener', async () => {
  const { ev, errors } = page();
  assert.equal(ev('PG.raf'), 0, 'nothing runs before it is opened');
  assert.equal(ev("pieGlobeOpen($('pgTest'),__pgData)"), true);
  assert.ok(ev('PG.raf') > 0);
  assert.ok(ev('__ls') >= 4, 'pointer listeners on the canvas');
  assert.equal(ev("$('pgTest').style.touchAction"), 'none');
  ev("pieGlobeOpen($('pgTest'),__pgData)"); // opening twice keeps one loop
  assert.ok(ev('__ls') >= 4 && ev('__ls') <= 6); // pointer events and the wheel (zoom)
  await wait(120);
  assert.ok(ev('__raf') >= 2, 'the loop keeps itself going while open');
  ev('pieGlobeClose()');
  assert.equal(ev('PG.raf'), 0);
  assert.equal(ev('PG.cv'), null);
  assert.equal(ev('__ls'), 0, 'every listener removed');
  const n = ev('__raf');
  await wait(120);
  assert.equal(ev('__raf'), n, 'no frame is requested once closed');
  ev('pieGlobeClose()'); // closing twice is fine
  assert.deepEqual(errors, []);
});

test('empty, missing or broken data never throws', () => {
  const { ev, errors } = page();
  for (const d of ['null', '{}', '({crusts:[],dishes:[],pads:[],launches:[]})', '({crusts:[null,{id:"x",n:"lots"},{n:NaN},{id:"short",n:-5}],dishes:[null,{}],pads:7,launches:"x"})', '(()=>{throw new Error("boom")})()']) {
    ev(`pieGlobeOpen($('pgTest'),()=>${d})`);
    assert.equal(ev('pgFrame(1000,true)'), true, d);
    assert.equal(ev('PG.sm.length'), 0, d);
    ev('pieGlobeClose()');
  }
  ev("pieGlobeOpen($('pgTest'))");
  assert.equal(ev('pgFrame(1000,true)'), true);
  ev('pieGlobeClose()');
  assert.equal(ev('pieGlobeOpen(null,()=>({}))'), false);
  assert.equal(ev('PG.raf'), 0);
  assert.deepEqual(errors, []);
});

test('closed, it does no work at all; a canvas that leaves the page closes it', async () => {
  const { ev, errors } = page();
  ev("pieGlobeOpen($('pgTest'),__pgData);pgFrame(1000,true)");
  ev('pieGlobeClose()');
  const calls = ev("$('pgTest').__ctx.calls.n");
  assert.equal(ev('pgFrame(5000,true)'), false, 'a stray frame after closing draws nothing');
  await wait(80);
  assert.equal(ev("$('pgTest').__ctx.calls.n"), calls);
  // The panel was rebuilt and the canvas thrown away without a close: the next frame cleans up.
  ev("pieGlobeOpen($('pgTest'),__pgData);$('pgTest').remove()");
  assert.equal(ev('pgFrame(6000,true)'), false);
  assert.equal(ev('PG.cv'), null);
  assert.equal(ev('PG.raf'), 0);
  assert.equal(ev('__ls'), 0);
  // A hidden tab draws nothing.
  ev("const c2=document.createElement('canvas');c2.id='pg2';document.body.appendChild(c2);pieGlobeOpen(c2,__pgData);Object.defineProperty(document,'hidden',{configurable:true,get:()=>true})");
  assert.equal(ev('pgFrame(7000,true)'), false);
  ev('pieGlobeClose()');
  assert.deepEqual(errors, []);
});

})();

// ─── pie-gov ───────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie in the Sky: government money (src/game/60-features/99-pie-subsidies.js, 85-pitcairn.js). The Rural Digital Pie
// Fund's auctions and awards, the Ex-Im Pie Bank's loan and its space covenants, and Pitcairn's satellite grant.
// Seeded; auctions, rival bids and days are set or driven directly, so nothing depends on luck.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// The backhaul world (tests/pie-1.test.js): a London – New York – Auckland backbone, a full lasered Shortcrust and
// Pitcairn on its own, with broadband and a dish, reaching the backbone only through orbit.
const pitcairn = (ev) => {
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9");
  ev("for(const c of ['lon','nyc','akl','pcn'])if(!S.pops[c])ACT.buildPop({city:c});S.links=[];"
    + "S.links.push({id:'ln',a:'lon',b:'nyc',kind:'wave',tier:3,km:5818,sub:true,cable:'grace',cut:0,mo:1},{id:'na',a:'nyc',b:'akl',kind:'wave',tier:3,km:14200,sub:true,cut:0,mo:1});for(const c of ['lon','nyc'])ACT.buyTransit({city:c,net:'cog',tier:1});ACT.buyTransit({city:'akl',net:'sgt',tier:1})");
  ev("ACT.pieFound();for(const c of ['lon','nyc','akl','pcn']){ACT.pieDish({city:c});S.pie.lic[CITY[c].cc]={state:'ok',until:1e6};}for(const x of S.pie.dishes)x.ant=PIE_ANT_MAX");
  ev("S.pops.pcn.bb={d:5};S.pie.crusts.short.cohorts=[{n:CRUSTS.short.full,day:S.day,las:true}];compute()");
};
// The spats world (tests/pie-1.test.js): a normal game with real chaos and open gates, dishes in NL, BE, DE, SG.
const sky = (ev) => {
  ev("beginGame('Sky','fra',{mode:'normal',preset:'oncall',rules:{gates:'open'}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e12;S.nextFail=1e9;S.nextEvent=1e9;S.monkey&&(S.monkey.next=1e9)");
  ev("for(const c of ['sin','ams','bru','lon'])ACT.buildPop({city:c});ACT.pieFound();ACT.pieFactory();ACT.piePad({city:'sin'});for(const c of ['ams','bru','fra','sin'])ACT.pieDish({city:c});for(const cc of ['NL','BE','DE','SG'])ACT.pieLic({cc})");
  ev('pieCohort(\'short\',1200,true);S.day=S.pie.born+120;compute();S.pie.stock=400');
};
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
// Days of the fund alone (no failures, no other randomness): the day counter and pieGovDay().
const govDays = (ev, n) => ev(`for(let i=0;i<${n};i++){S.day++;pieGovDay(S.day);}`);

test('Pitcairn served from orbit earns the UK satellite grant: less than the fiber grant, latency forgiven', () => {
  const { ev, errors } = load();
  pitcairn(ev);
  assert.ok(ev("sfOf(R,'pcn')") < 0.9, `orbit's latency keeps sfOf under the fiber bar (${ev("sfOf(R,'pcn')")})`);
  assert.equal(ev('grantOn(R)'), false, 'no fiber grant');
  assert.equal(ev('grantSky(R)'), true, 'but the satellite tier');
  assert.equal(ev('R.rev.grant'), ev('GRANT_SKY_MO'));
  assert.ok(ev('GRANT_SKY_MO') < ev('GRANT_MO'), 'it pays less');
  assert.equal(ev('R.pie.gov.sky'), ev('GRANT_SKY_MO'), 'and counts in the orbit\'s books');
  ev('S.pie.book.earned=0;R.pie.gov.rdf=0;pieGovDay(S.day)');
  assert.ok(Math.abs(ev('S.pie.book.earned') - ev('GRANT_SKY_MO') / 30) < 1e-6, 'a day of it is booked');
  assert.match(ev("grantFact('pcn')"), /satellite grant/);
  // Under the bar (a dish of one antenna for a big town) or no orbit at all: nothing.
  ev("S.pops.pcn.bb={d:300};S.pie.dishes.find(x=>x.city==='pcn').ant=1;compute()");
  assert.equal(ev('R.rev.grant'), 0, 'a full pipe is not service');
  ev("S.pops.pcn.bb={d:5};S.pie.dishes=S.pie.dishes.filter(x=>x.city!=='pcn');compute()");
  assert.equal(ev('R.rev.grant'), 0, 'no dish, no grant');
  assert.deepEqual(errors, []);
});

test('Rural Digital Pie Fund: a cut-off town is auctioned, the lowest ask wins and is paid monthly', () => {
  const { ev, errors } = load();
  pitcairn(ev);
  assert.ok(J(ev, 'pieRdfCands()').includes('pcn'), 'Pitcairn on backhaul is a candidate');
  assert.ok(!J(ev, 'pieRdfCands()').includes('akl'), 'a POP on the backbone is not');
  ev("pieRdfOpen('pcn')");
  assert.ok(ev('S.log[0].t').includes('Pitcairn') || ev('S.log[0].t').includes('Adamstown'), 'announced');
  assert.equal(J(ev, 'pieRdfCands()').includes('pcn'), false, 'one auction per town');
  // The rival asks 60%: asking 50% wins, at 50% of the reserve.
  ev("const a=S.pie.gov.auc[0];a.riv=0.6;ACT.pieBid({id:a.id,f:0.5})");
  assert.equal(ev('S.pie.gov.auc[0].bid'), 0.5);
  ev('ACT.pieBid({id:S.pie.gov.auc[0].id,f:0.33})');
  assert.equal(ev('S.pie.gov.auc[0].bid'), 0.5, 'only the offered bids');
  const ask = ev('S.pie.gov.auc[0].ask');
  govDays(ev, ev('PIE_RDF_DAYS'));
  assert.equal(ev('S.pie.gov.auc.length'), 0, 'closed');
  const w = J(ev, 'S.pie.gov.aw[0]');
  assert.equal(w.city, 'pcn');
  assert.equal(w.mo, Math.round(ask * 0.5));
  ev('compute()');
  assert.equal(ev('R.rev.gov'), w.mo, 'the subsidy is revenue');
  assert.equal(ev('R.pie.gov.rdf'), w.mo, 'and orbit income in the books');
  ev('S.pie.book.earned=0');
  govDays(ev, 3);
  assert.ok(Math.abs(ev('S.pie.book.earned') - 3 * (w.mo + ev('GRANT_SKY_MO')) / 30) < 1e-3, 'three days booked');
  // Served well past the deadline: still paid.
  govDays(ev, ev('PIE_RDF_DUE'));
  assert.equal(ev('S.pie.gov.aw.length'), 1, 'kept while served');
  assert.ok(ev("pieRdfSrv('pcn')") >= ev('PIE_RDF_NEED'));
  assert.deepEqual(errors, []);
});

test('Ex-Im Pie Bank: a cheap loan sized to the constellation, with space covenants', () => {
  const { dom, ev, errors } = load();
  sky(ev);
  ev("S.pie.crusts.short.cohorts=[{n:100,day:S.day,las:true}];pieGovDay(S.day)");
  const o = J(ev, 'S.pie.gov.ex');
  assert.ok(o, 'offered once there is a factory');
  assert.ok(J(ev, 'piePopCc()').includes(o.cc), 'by a country you have a POP in');
  assert.ok(o.amt >= ev('PIE_EXIM_MIN') && o.amt <= ev('pieEximCap()'), `${o.amt}`);
  assert.ok(o.apr >= 0.015 && o.apr <= 0.025, `cheap: ${o.apr}`);
  // Bigger constellation, bigger loan, never past the cap.
  ev("S.pie.gov.ex=null;pieCohort('short',200,true);pieGovDay(S.day)");
  assert.ok(ev('S.pie.gov.ex.amt') > o.amt, 'grows with the pies');
  ev("pieCohort('short',30000,true);S.pie.gov.ex=null;pieGovDay(S.day)");
  assert.equal(ev('S.pie.gov.ex.amt'), ev('pieEximCap()'));
  ev("S.pie.gov.ex.cc='GB'");
  const cash = ev('S.cash'), amt = ev('S.pie.gov.ex.amt');
  ev('ACT.pieExim()');
  const l = J(ev, "S.loans.find(l=>l.bank==='exim')");
  assert.ok(l, 'taken');
  assert.equal(ev('S.cash') - cash >= amt - 1, true, 'paid out');
  assert.deepEqual(l.covs, ['pielaunch', 'piedish']);
  assert.equal(l.pie.cc, 'GB');
  assert.equal(ev('S.pie.gov.ex'), null);
  ev('pieGovDay(S.day)');
  assert.equal(ev('S.pie.gov.ex'), null, 'one at a time');
  ev('compute()');
  assert.ok(ev('R.cost.loans') >= l.pay, 'billed like any loan');
  // Launches count; the dish covenant wants a dish in Britain.
  ev('for(const f of PIE_ON.launch)f({n:20,test:false},true)');
  assert.equal(ev("S.loans.find(l=>l.bank==='exim').pie.flown"), 20);
  assert.equal(ev("COVS.pielaunch.ok(S.loans.find(l=>l.bank==='exim'))"), true, 'before the deadline');
  assert.equal(ev("COVS.piedish.ok(S.loans.find(l=>l.bank==='exim'))"), false, 'no dish in GB');
  // The bank and Pie Control show it, on a phone.
  ev("window.innerWidth=360;UI.started=true;$('bankBox').hidden=false;renderBank()");
  const bank = dom.window.document.querySelector('#bankCard').textContent;
  assert.match(bank, /Ex-Im Pie Bank/);
  assert.match(bank, /Launch \d+ pies by .* \(20 so far\)/);
  assert.match(bank, /Keep a pie dish in/);
  ev("$('bankBox').hidden=true;ACT.pieGovOpen()");
  assert.equal(ev("$('bankBox').hidden"), false, 'the toast button opens the bank');
  assert.match(dom.window.document.querySelector('#bankGov').parentNode.textContent, /Ex-Im Pie Bank/);
  ev('ACT.bankClose()');
  assert.deepEqual(errors, []);
});

test('saves: the fund and the bank survive a round trip, garbage is repaired, old saves load', () => {
  const { ev, errors } = load();
  sky(ev);
  ev("pieRdfOpen('ams');S.pie.gov.aw.push({id:'w1',city:'bru',mo:5e6,start:S.day-10,due:S.day+80,end:S.day+1790,s:4.5,n:5,k:1,paid:1e6});pieGovDay(S.day);S.pie.gov.ex.cc='GB';ACT.pieExim()");
  const before = J(ev, 'S.pie.gov');
  ev('S=migrate(JSON.parse(JSON.stringify(S)))');
  assert.deepEqual(J(ev, 'S.pie.gov'), before);
  assert.equal(ev("S.loans.find(l=>l.bank==='exim').pie.cc"), 'GB');
  // Garbage.
  ev("S.pie.gov={auc:[{city:'nowhere'},{id:'x',city:'ams',ask:1e30,close:-5,riv:7,bid:0.42}],aw:'lots',ex:{cc:'XX'},told:'yes'};S.loans.find(l=>l.bank==='exim').pie={cc:'XX',n:-4};S.loans.find(l=>l.bank==='exim').covs=['golf'];S=migrate(JSON.parse(JSON.stringify(S)))");
  const g = J(ev, 'S.pie.gov');
  assert.equal(g.auc.length, 1);
  assert.equal(g.auc[0].bid, 0);
  assert.ok(g.auc[0].ask <= ev('PIE_RDF_MO*20'));
  assert.ok(g.auc[0].riv <= 1);
  assert.deepEqual(g.aw, []);
  assert.equal(g.ex, null);
  const l = J(ev, "S.loans.find(l=>l.bank==='exim')");
  assert.equal(l.pie.cc, 'DE', 'the home country');
  assert.equal(l.pie.n, 0);
  assert.deepEqual(l.covs, ['pielaunch', 'piedish']);
  // A save from before: no gov at all.
  ev('delete S.pie.gov;S=migrate(JSON.parse(JSON.stringify(S)));pieGovDay(S.day);compute()');
  assert.deepEqual(J(ev, 'S.pie.gov.aw'), []);
  assert.equal(ev('R.rev.gov'), 0);
  assert.deepEqual(errors, []);
});

})();

// ─── pie-in-the-sky ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie in the Sky (docs/plans/pie-in-the-sky.md): the rocket-company endgame. Seeded; state is set directly where luck would decide.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A transit-free network in Frankfurt with a PNI to every Tier 1 it needs (as in peering-1.test.js), one goal short of the win.
const t1Club = (ev) => {
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e11;S.lvl=6;for(const g of GOALS)S.done[g.id]=0;delete S.done.t1;ACT.launchBB({city:'fra'});S.pops.fra.bb.d=500");
  ev("S.transit=[];S.ixp={};S.peers={};S.pni=[];S.grace=null;for(const n of t1Need())S.pni.push({id:'p'+n.id,net:n.id,city:'fra',tier:2});S.nextFail=1e9;S.nextEvent=1e9;compute()");
  // and peer directly with the networks in nobody's cone (peering-1.test.js)
  ev("for(const n of NETS)if(!R.reachable[n.id]){if(!S.pops[n.pops[0]])S.pops[n.pops[0]]={day:0,bb:null,boost:0,down:0,routers:1,gen:false};S.pni.push({id:'i'+n.id,net:n.id,city:n.pops[0],tier:0});}compute()");
};
const won = (ev) => { t1Club(ev); ev('checkGoals()'); };
// A company with a factory, a pad in Singapore (1.4°N) and pies on the shelf.
const company = (ev) => ev("ACT.buildPop({city:'sin'});ACT.pieFound();ACT.pieFactory();ACT.piePad({city:'sin'});S.pie.stock=400");
const sandbox = (ev) => ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip()");

test('unlocks once, on the Tier 1 win, in a save of this version', () => {
  const { ev, errors } = load();
  t1Club(ev);
  assert.equal(ev('S.pieV'), 1);
  assert.equal(ev('S.pie'), null, 'locked before the win');
  assert.equal(ev('pieOn()'), false);
  ev('checkGoals()');
  assert.equal(ev('S.won'), true);
  assert.equal(ev('!!S.pie&&pieOn()&&pieCanBuild()'), true, 'unlocked on the transition');
  assert.ok(ev("S.log.some(e=>/Pie in the Sky is unlocked/.test(e.t))"), 'the player is told');
  const born = ev('S.pie.born');
  ev('S.day+=5;checkGoals();pieUnlock()');
  assert.equal(ev('S.pie.born'), born, 'only once');
  // reachable from the NOC tab
  ev("UI.started=true;UI.left='noc';UI.leftOpen=true;renderLeft()");
  assert.ok(ev("!!document.querySelector('[data-act=pieOpen]')"), 'the NOC tab has the Pie Control button');
  assert.deepEqual(errors, []);
});

test('an old won save stays locked, and so do puzzles and scenarios', () => {
  const { ev, errors } = load();
  won(ev);
  ev("window.__old=JSON.parse(JSON.stringify(S));delete __old.pieV;delete __old.pie");
  ev('S=migrate(JSON.parse(JSON.stringify(__old)));compute();checkGoals()');
  assert.equal(ev('S.pieV'), 0, 'missing pieV loads as 0');
  assert.equal(ev('S.pie'), null);
  assert.equal(ev('pieOn()'), false, 'already won: never unlocks');
  // even a hand-made pie in an old save is dropped
  ev("__old.pie={co:{name:'x'}};S=migrate(JSON.parse(JSON.stringify(__old)))");
  assert.equal(ev('S.pie'), null);
  // a scenario save never has it
  ev("const o=JSON.parse(JSON.stringify(__old));o.pieV=1;o.pie={};o.scn={id:'redsea'};S=migrate(o)");
  assert.equal(ev('S.pie'), null);
  assert.deepEqual(errors, []);
});

test('actions cost what they should', () => {
  const { ev, errors } = load();
  won(ev);
  ev("ACT.buildPop({city:'sin'})");
  const step = (code) => { const c = ev('S.cash'); ev(code); return Math.round(c - ev('S.cash')); };
  assert.equal(step('ACT.pieFound()'), ev('piePrice(PIE_CO)'));
  assert.equal(ev('S.pie.co.name'), 'pie.co_mid_life_crisis_aerospace', 'the default name, kept as a label');
  assert.equal(step('ACT.pieFactory()'), ev('piePrice(PIE_FAC)'));
  assert.equal(step("ACT.piePad({city:'sin'})"), ev('piePrice(PIE_PAD)'));
  assert.equal(step("ACT.piePad({city:'fra'})"), 0, 'Frankfurt is not on the coast');
  assert.equal(step("ACT.pieRd({k:'reuse'})"), ev('piePrice(PIE_REUSE)'));
  assert.equal(step("ACT.pieDish({city:'fra'})"), ev('piePrice(PIE_DISH+PIE_ANT)'));
  const id = ev('S.pie.dishes[0].id');
  assert.equal(step(`ACT.pieAnt({id:'${id}'})`), ev('piePrice(PIE_ANT)'));
  assert.equal(step("ACT.pieLic({cc:'DE'})"), ev("pieLicPrice('DE')"));
  assert.ok(ev("pieLicPrice('US')") > ev("pieLicPrice('LU')"), 'big markets cost more');
  assert.ok(ev("pieLicPrice('US')<=PIE_LIC_MAX") && ev("pieLicPrice('MH')") >= 10e6);
  assert.equal(ev("pieLicOk('DE')&&pieDishes().length"), 1, 'a licensed dish is live');
  // a launch: rocket with the equatorial discount, 20 pies, the party later
  ev('S.pie.stock=100');
  const want = ev("Math.round(piePrice(60e6)*(1-pieEq('sin'))+20*piePrice(PIE_PIE))");
  assert.equal(step("ACT.pieLaunch({rk:'falcon',cr:'short'})"), want);
  assert.ok(ev("pieEq('sin')") > 0.14 && ev("pieEq('lon')") === 0, 'near the equator is cheaper');
  assert.equal(ev('S.pie.stock'), 80, 'pies come off the shelf');
  // the pad is busy: the next launch waits for it
  ev("ACT.pieLaunch({rk:'falcon',cr:'short'})");
  assert.ok(ev('S.pie.q[1].day') >= ev('S.pie.q[0].day') + ev('leadDays(ROCKETS.falcon.gap)'), 'pad cadence');
  // insurance adds 8%
  ev('S.pie.opt.ins=true');
  const q = JSON.parse(ev("JSON.stringify(pieQuote('falcon','short',{ins:true}))"));
  assert.equal(q.cost - q.insured, Math.round(q.insured * 0.08));
  // running costs show up in the monthly bill
  ev('compute()');
  assert.equal(ev('R.cost.pie'), ev('PIE_CO_MO+PIE_FAC_MO+PIE_PAD_MO+PIE_DISH_MO'));
  assert.deepEqual(errors, []);
});

test('launches fill crusts, the party is billed, heavy test flights explode', () => {
  const { ev, errors } = load();
  won(ev);
  company(ev);
  ev("ACT.pieLaunch({rk:'falcon',cr:'short'})");
  const due = ev('S.pie.q[0].day');
  const spent = ev('S.pie.book.spent');
  ev(`while(S.day<${due})dayTick()`);
  assert.equal(ev('S.pie.q.length'), 0);
  assert.equal(ev("pieLive('short')"), 20, 'the pies are up (no failures in the first 90 days)');
  assert.ok(ev('S.pie.book.spent') - spent >= 2e6, 'the launch party is billed');
  assert.ok(ev('S.pie.founder.posts.length') >= 1);
  // the heavy rocket's first three flights carry nothing and explode
  ev("ACT.pieRd({k:'heavy'})");
  for (let i = 0; i < 3; i++) { ev("S.pie.pads[0].next=S.day;ACT.pieLaunch({rk:'heavy',cr:'short'})"); }
  assert.equal(ev('S.pie.q.filter(L=>L.test).length'), 3);
  ev("S.pie.pads[0].next=S.day;ACT.pieLaunch({rk:'heavy',cr:'short'})");
  assert.equal(ev('S.pie.q.filter(L=>L.test).length'), 3, 'the fourth is a real one');
  assert.equal(ev('S.pie.q[3].n'), 100);
  ev('for(let i=0;i<60;i++)dayTick()');
  assert.equal(ev('S.pie.rd.heavyTests'), 3);
  assert.equal(ev("pieLive('short')"), 120);
  assert.deepEqual(errors, []);
});

test('sanitize repairs a hand-broken S.pie', () => {
  const { ev, errors } = load();
  won(ev);
  company(ev);
  ev("S.pie.crusts.bogus={cohorts:[{n:5,day:0}]};S.pie.crusts.short.cohorts=[{n:'lots',day:-5},{n:1e9,day:S.day},null,{n:20,day:S.day,las:1}]");
  ev("S.pie.pads.push({city:'atlantis'},{city:'fra',next:'soon'},{city:'sin'},'x');S.pie.dishes=[{city:'fra',ant:999},{city:'fra',ant:2},{city:'ber'},{city:'zzz'}]");
  ev("S.pie.q=[{rk:'warp',cr:'short',pad:'sin'},{rk:'heavy',cr:'short',pad:'sin'},{rk:'falcon',cr:'nope',pad:'sin'},{rk:'falcon',cr:'short',pad:'sin',n:9999,day:'x'}]");
  ev("S.pie.lic={DE:{state:'ok',until:1e12},XX:{state:'ok'},FR:{state:'weird'}};S.pie.founder.posts=[{k:'evil.label',d:0},{k:'pie.fp_launch',n:-4,c:'hack'}];S.pie.book={spent:NaN,earned:'1'};S.pie.co={name:'  My   Rockets  '}");
  ev("S.pie.spat={nothing:{until:9}};S.pie.stock=1e9;S.pie.rd={heavyTests:99}");
  ev('S=migrate(JSON.parse(JSON.stringify(S)));compute()');
  const P = JSON.parse(ev('JSON.stringify(S.pie)'));
  assert.deepEqual(Object.keys(P.crusts).sort(), ['flaky', 'frozen', 'short', 'upper']);
  assert.ok(P.crusts.short.cohorts.every((k) => Number.isInteger(k.n) && k.n <= 3168 && k.n >= 1));
  assert.deepEqual(P.pads.map((p) => p.city), ['sin'], 'only pads at your coastal POPs');
  assert.deepEqual(P.dishes.map((d) => [d.city, d.ant]), [['fra', 16]], 'one dish per POP city, antennas capped');
  assert.deepEqual(P.q.map((L) => [L.rk, L.n]), [['falcon', 20]], 'no unknown rockets or crusts, no heavy without its research');
  assert.equal(P.lic.DE.until <= ev('S.day') + 3600, true);
  assert.equal(P.lic.XX, undefined);
  assert.equal(P.lic.FR.state, 'ok');
  assert.deepEqual(P.founder.posts.map((p) => p.k), ['pie.fp_launch']);
  assert.equal(P.founder.posts[0].c, undefined);
  assert.equal(P.book.spent, 0);
  assert.equal(P.co.name, 'My Rockets');
  assert.deepEqual(P.spat, {});
  assert.equal(P.stock, 480);
  assert.equal(P.rd.heavyTests, 0, 'no tests without the research');
  assert.equal(P.crusts.short.queued, 20);
  // a save from this version without a company loads too, and garbage becomes nothing
  ev("S.pie='pie';S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.pie'), null);
  assert.deepEqual(errors, []);
});

test('saves without a rocket company pay nothing', () => {
  const { ev, errors } = load();
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();compute()");
  assert.equal(ev('R.cost.pie'), undefined);
  assert.equal(ev("pieDay(S.day)"), undefined);
  assert.equal(ev('pieDishes().length+pieHubs().length'), 0);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(pieGlobeData())')), { crusts: [], dishes: [], pads: [], launches: [] });
  assert.equal(ev("pieNocBtn()"), '', 'no Pie Control button while locked');
  assert.deepEqual(errors, []);
});

})();

// ─── pie-incidents ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie in the Sky incidents (docs/plans/pie-in-the-sky.md, rule O5): seeded, and each incident is forced where luck would decide.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// An On-call network in Frankfurt with a rocket company: open gates (as in sandbox) but real chaos, so incidents can fire.
const sky = (ev, preset = 'oncall', o = {}) => {
  ev(`beginGame('Sky','fra',{mode:'normal',preset:'${preset}',rules:${JSON.stringify(Object.assign({ gates: 'open' }, o))}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e12;S.nextFail=1e9;S.nextEvent=1e9;S.monkey&&(S.monkey.next=1e9)`);
  ev("for(const c of ['sin','jkt','ams','bru'])ACT.buildPop({city:c});ACT.pieFound();ACT.pieFactory();ACT.piePad({city:'sin'});for(const c of ['sin','jkt','ams','bru','fra'])ACT.pieDish({city:c});for(const cc of ['SG','ID','NL','BE','DE'])ACT.pieLic({cc})");
  ev("pieCohort('short',1200,true);pieCohort('upper',300,false);S.day=S.pie.born+120;compute()");
};

test('solar storm: a crust loses 2 to 10% in a week, safe mode saves most of it', () => {
  const storm = (safe) => {
    const { ev, errors } = load();
    sky(ev);
    ev(`window.__n0={};for(const id in CRUSTS)__n0[id]=pieLive(id);S.pie.safe=${safe};Math.random=()=>0.99;pieIncFire('storm')`);
    const i = ev("JSON.stringify(S.inc.find(i=>i.type==='piestorm'))");
    const o = JSON.parse(i), cr = o.ref, n0 = ev(`__n0['${cr}']`);
    assert.ok(o.f >= 0.02 && o.f <= 0.1, `loss share ${o.f}`);
    assert.equal(o.until - ev('S.day'), 7, 'a week');
    assert.ok(ev("S.log.some(e=>/press office/i.test(e.t))"), 'the press office has a line');
    ev('for(let d=0;d<7;d++){S.day++;pieIncDay(S.day)}');
    const lost = 1 - ev(`pieLive('${cr}')`) / n0;
    assert.deepEqual(errors, []);
    return [lost, o.f];
  };
  const [open, f] = storm(false), [safe] = storm(true);
  assert.ok(Math.abs(open - f) < 0.02, `about ${f} lost without safe mode (${open})`);
  assert.ok(safe < open / 2, `safe mode saves most (${safe} vs ${open})`);
});

test('backhoe at the dish: its backhaul is down until fixed or healed', () => {
  const { ev, errors } = load();
  sky(ev);
  const n = ev('pieDishes().length');
  ev("Math.random=()=>0;pieIncFire('dig')");
  const i = JSON.parse(ev("JSON.stringify(S.inc.find(i=>i.type==='piedig'))"));
  assert.equal(ev('pieDishes().length'), n - 1, 'one dish carries nothing');
  assert.ok(i.cost > 0);
  ev(`ACT.fixInc({id:'${i.id}'})`);
  assert.equal(ev('pieDishes().length'), n, 'a rush splice brings it back');
  ev("pieIncFire('dig')");
  ev('for(let d=0;d<4;d++)dayTick()');
  assert.equal(ev('pieDishes().length'), n, 'or it heals by itself');
  assert.deepEqual(errors, []);
});

test('F4: the chaos monkey snips a laser link while it visits, healed within a week', () => {
  const { ev, errors } = load();
  sky(ev);
  assert.ok(ev("pieLiveLas('short')") > 0);
  ev("S.monkey={on:1,start:S.day,until:S.day+100,snip:1e9,n:0,hurt:0,c:'fra',next:0};Math.random=()=>0.01");
  assert.equal(ev('mkOn()'), true);
  ev('pieIncDay(S.day)');
  const i = JSON.parse(ev("JSON.stringify(S.inc.find(i=>i.type==='pielaser'))"));
  assert.ok(i, 'snipped');
  assert.ok(i.until - ev('S.day') <= 7, 'heals within a week');
  assert.equal(ev(`pieLiveLas('${i.ref}')`), 0, 'no lasers in that crust meanwhile');
  ev('Math.random=()=>0.99;for(let d=0;d<8;d++)dayTick()');
  assert.ok(ev(`pieLiveLas('${i.ref}')`) > 0, 'lasers back');
  // and never outside a monkey visit
  ev("S.monkey.on=0;S.inc=S.inc.filter(i=>i.type!=='pielaser');Math.random=()=>0.01;pieIncDay(S.day)");
  assert.equal(ev("S.inc.some(i=>i.type==='pielaser')"), false);
  assert.deepEqual(errors, []);
});

test('sanitize drops orbit incidents that make no sense, and old saves are untouched', () => {
  const { ev, errors } = load();
  sky(ev);
  ev("Math.random=()=>0;pieIncFire('storm');pieIncFire('dig')");
  ev("S.inc.push({id:'x1',type:'piestorm',ref:'nope',until:S.day+3,msg:'',cost:0},{id:'x2',type:'pierain',ref:'atlantis',until:S.day+3,msg:'',cost:0},{id:'x3',type:'piestorm',ref:'short',start:-5,until:1e9,f:9,msg:'',cost:0})");
  ev('S=migrate(JSON.parse(JSON.stringify(S)));compute()');
  assert.equal(ev("S.inc.filter(i=>i.type.startsWith('pie')).length"), 3);
  assert.ok(ev("S.inc.filter(i=>i.type==='piestorm').every(i=>i.f<=0.1&&i.until<=S.day+400)"), 'clamped');
  // an old save: no pie, no orbit incidents survive
  ev("const o=JSON.parse(JSON.stringify(S));delete o.pieV;delete o.pie;S=migrate(o)");
  assert.equal(ev("S.inc.some(i=>i.type.startsWith('pie'))"), false);
  assert.equal(ev('S.pie'), null);
  ev('for(let i=0;i<30;i++)dayTick()');
  assert.deepEqual(errors, []);
});

test('no single incident takes more than a tenth of a crust', () => {
  const { ev, errors } = load();
  sky(ev);
  ev("window.__n0={};for(const id in CRUSTS)__n0[id]=pieLive(id);Math.random=()=>0.9999;pieIncFire('food')");
  const i = JSON.parse(ev("JSON.stringify(S.inc.find(i=>i.type==='piefood'))")), n0 = ev(`__n0['${i.ref}']`), after = ev(`pieLive('${i.ref}')`);
  assert.ok(n0 - after > 0 && (n0 - after) / n0 <= ev('PIE_HIT') + 0.005, `a food fight took ${n0 - after} of ${n0}`);
  ev("S.inc=[];Math.random=()=>0.9999;pieIncFire('storm')");
  const s = JSON.parse(ev("JSON.stringify(S.inc.find(i=>i.type==='piestorm'))")), m0 = ev(`pieLive('${s.ref}')`);
  ev('for(let d=0;d<7;d++){S.day++;pieIncDay(S.day)}');
  const lost = 1 - ev(`pieLive('${s.ref}')`) / m0;
  assert.ok(s.f <= 0.1 && lost <= 0.1 + 0.005, `the worst storm took ${lost}`);
  assert.deepEqual(errors, []);
});
})();

// ─── pie-route-display ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A circuit routed through orbit shows its sky leg where its path is shown and moved (#379): the customer row in the
// city panel and the "Move to another path" dialog (60-features/37-customer-paths.js). Seeded; state is set directly.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// London, New York and Frankfurt on one backbone (Frankfurt reaches New York only through London), a lasered crust and
// a dish with landing rights at each POP.
const world = (ev) => {
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9");
  ev("for(const c of ['lon','nyc','fra'])if(!S.pops[c])ACT.buildPop({city:c});S.links=S.links.filter(l=>0);"
    + "S.links.push({id:'ln',a:'lon',b:'nyc',kind:'wave',tier:3,km:5818,sub:true,cable:'grace',cut:0,mo:1},{id:'lf',a:'lon',b:'fra',kind:'wave',tier:3,km:640,sub:false,cut:0,mo:1});for(const c of ['lon','nyc','fra'])ACT.buyTransit({city:c,net:'cog',tier:1})");
  ev("ACT.pieFound();for(const c of ['lon','nyc','fra']){ACT.pieDish({city:c});S.pie.lic[CITY[c].cc]={state:'ok',until:1e6};}for(const x of S.pie.dishes)x.ant=PIE_ANT_MAX");
  ev("S.pie.crusts.short.cohorts=[{n:CRUSTS.short.full,day:S.day,las:true}];compute()");
  ev("S.biz.push({id:'h1',type:'hft',city:'fra',city2:'nyc',bw:5,rate:1000,reqs:[],latMax:null,route:'fast',name:'Quick Trades',mood:100,since:0,sites:null});compute()");
};
const skyOf = (ev) => ev("Object.keys(R.ef).filter(k=>k.startsWith('pie:')&&R.ef[k].eg['l2:h1']>0).length>0");

test('a circuit through orbit shows the sky leg, and the fiber path is offered to move it to', () => {
  const { dom, ev, errors } = load();
  ev('window.innerWidth=360');
  world(ev);
  assert.equal(skyOf(ev), true, 'routing sends it through space');
  const crust = ev("tr(CRUSTS.short.n)");
  const sky = `Frankfurt → ${crust} in orbit → New York`;
  // the customer row in the panels
  const row = ev("pathCtl(S.biz.find(b=>b.id==='h1'))");
  assert.ok(row.includes(`Through orbit: ${sky}`), row);
  // the dialog: "Now on" is the orbit path, not the fiber one routing does not use
  ev("ACT.pathOpen({id:'h1'})");
  const card = dom.window.document.querySelector('#modalCard');
  const now = [...card.querySelectorAll('.kv')].find((k) => k.textContent.startsWith('Now on'));
  assert.equal(now.querySelector('b').textContent, sky);
  // its latency is routing's, the orbit hops included
  assert.match(card.textContent, new RegExp(`${ev("R.l2lat.h1").toFixed(1).replace('.', '\\.')} ms one-way`));
  assert.match(card.textContent, /Orbit is faster than any fiber path here/);
  // the fiber path is a choice of its own, and pinning it keeps the circuit on fiber
  const mv = [...card.querySelectorAll('[data-act="pathPin"]')].map((b) => JSON.parse(b.dataset.args).via);
  assert.deepEqual(mv, ['fra,lon,nyc']);
  ev("ACT.pathPin({id:'h1',via:'fra,lon,nyc'})");
  assert.equal(skyOf(ev), false, 'pinned to fiber: off orbit');
  const pinned = ev("pathCtl(S.biz.find(b=>b.id==='h1'))");
  assert.ok(pinned.includes('Frankfurt → London → New York') && !pinned.includes('Through orbit'), pinned);
  // letting routing choose again puts it back in orbit, and the panel says so again
  ev("ACT.pathAuto({id:'h1'})");
  assert.equal(skyOf(ev), true);
  assert.ok(ev("pathCtl(S.biz.find(b=>b.id==='h1'))").includes('Through orbit'));
  assert.deepEqual(errors, []);
});

})();

// ─── pie-scale ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie in the Sky, scaling up: factory lines, launch towers, every-pad launches, landing rights years ahead, bulk antennas
// and dishes, and the Dishes tab by country. Seeded; a sandbox, so costs are read from what it would have paid.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const company = (ev) => {
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9");
  ev("for(const c of ['sin','mia','fra','ams','lon','man'])if(!S.pops[c])ACT.buildPop({city:c});ACT.pieFound();ACT.pieFactory();ACT.piePad({city:'sin'});compute()");
};
const cost = (ev, code) => { const c = ev('S.pie.book.wouldHave'); ev(code); return Math.round(ev('S.pie.book.wouldHave') - c); };

test('production lines bake more pies and hold more on the shelf, up to six', () => {
  const { ev, errors } = load();
  company(ev);
  const mo = ev('pieMo()');
  assert.equal(cost(ev, 'ACT.pieLine()'), ev('piePrice(PIE_LINE)'));
  assert.equal(ev('S.pie.lines'), 2);
  assert.equal(ev('pieMo()') - mo, ev('PIE_LINE_MO'));
  ev('S.pie.stock=0;for(let d=1;d<=30;d++)pieDay(S.day+d)');
  assert.equal(Math.round(ev('S.pie.stock')), 2 * ev('PIE_FAC_MONTH'));
  ev('S.pie.stock=1e9;pieDay(S.day+31)');
  assert.equal(ev('S.pie.stock'), 2 * ev('PIE_STOCK_MAX'));
  for (let i = 0; i < 8; i++) ev('ACT.pieLine()');
  assert.equal(ev('S.pie.lines'), ev('PIE_LINE_MAX'));
  assert.equal(cost(ev, 'ACT.pieLine()'), 0, 'no seventh line');
  assert.deepEqual(errors, []);
});

test('towers let one pad fly more often, and every pad queues one launch per tower', () => {
  const { ev, errors } = load();
  company(ev);
  ev('S.pie.stock=400');
  assert.equal(cost(ev, "ACT.pieTower({city:'sin'})"), ev('piePrice(PIE_TOWER)'));
  assert.equal(ev("S.pie.pads[0].t"), 2);
  ev("ACT.pieLaunch({rk:'falcon',cr:'short'})");
  const gap = ev("leadDays(ROCKETS.falcon.gap)");
  assert.equal(ev("S.pie.pads[0].next-S.pie.q[0].day"), Math.ceil(gap / 2), 'half the gap with two towers');
  assert.equal(ev("pieSlots('short')"), 2);
  ev("ACT.piePad({city:'mia'});ACT.pieAll();closeModal()");
  assert.equal(ev('pieSlots("short")'), 3);
  ev("ACT.pieLaunch({rk:'falcon',cr:'short'})");
  assert.equal(ev('S.pie.q.length'), 4, 'one more launch per tower');
  ev("ACT.pieTower({city:'sin'});ACT.pieTower({city:'sin'})");
  assert.equal(ev("S.pie.pads[0].t"), ev('PIE_TOWER_MAX'), 'three at most');
  assert.equal(ev('PIE_PAD_MAX'), 6, 'six as before: towers are how a pad grows');
  assert.deepEqual(errors, []);
});

test('landing rights run for whole years at a time, never more than ten years ahead', () => {
  const { ev, errors } = load();
  company(ev);
  const p = ev("pieLicPrice('DE')");
  assert.equal(cost(ev, "ACT.pieLic({cc:'DE',y:5})"), 5 * p);
  assert.equal(ev("S.pie.lic.DE.until-S.day"), 5 * 360);
  assert.equal(cost(ev, "ACT.pieLic({cc:'DE',y:5})"), 0, 'already covered');
  assert.equal(cost(ev, "ACT.pieLic({cc:'DE',y:10})"), 5 * p);
  assert.equal(cost(ev, "ACT.pieLic({cc:'DE'})"), 0, 'the old one-year button stops at the cap');
  ev("S.pie.lic.GB={state:'ok',until:S.day+180}");
  assert.equal(cost(ev, "ACT.pieLic({cc:'GB',y:10})"), 9 * ev("pieLicPrice('GB')"), 'nine whole years fit under the cap');
  ev("S.pie.lic.NL={state:'refused',until:S.day+60}");
  assert.equal(cost(ev, "ACT.pieLic({cc:'NL',y:1})"), 0, 'refused rights are not for sale');
  // every country with a dish
  ev("for(const c of ['sin','mia','ams'])ACT.pieDish({city:c})");
  ev("S.pie.lic.FR={state:'ok',until:S.day+30}"); // rights, but no dish in France
  const q = JSON.parse(ev('JSON.stringify(pieLicAllQuote(10))'));
  assert.deepEqual(q.list.map((x) => x[0]).sort(), ['SG', 'US'], 'not the refused one, not the ones already covered, not one without a dish');
  assert.equal(cost(ev, 'ACT.pieLicAll({y:10})'), q.cost);
  assert.ok(ev("pieLicYears('SG',10)===0&&pieLicYears('US',10)===0"));
  ev('S=migrate(JSON.parse(JSON.stringify(S)))');
  assert.equal(ev("S.pie.lic.SG.until-S.day"), 3600, 'ten years survives a save');
  assert.deepEqual(errors, []);
});

test('saves keep lines and towers, repair bad values, and old saves load with one of each', () => {
  const { ev, errors } = load();
  company(ev);
  ev("ACT.pieLine();ACT.pieTower({city:'sin'});S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.pie.lines'), 2);
  assert.equal(ev('S.pie.pads[0].t'), 2);
  ev("const o=JSON.parse(JSON.stringify(S));o.pie.lines=99;o.pie.pads[0].t=-4;S=migrate(o)");
  assert.equal(ev('S.pie.lines'), ev('PIE_LINE_MAX'));
  assert.equal(ev('S.pie.pads[0].t'), 1);
  ev("const o=JSON.parse(JSON.stringify(S));delete o.pie.lines;delete o.pie.pads[0].t;o.pie.stock=1e9;S=migrate(o)");
  assert.equal(ev('S.pie.lines'), 1);
  assert.equal(ev('S.pie.pads[0].t'), 1);
  assert.equal(ev('S.pie.stock'), ev('PIE_STOCK_MAX'));
  assert.deepEqual(errors, []);
});

test('lasers are research: every pie launched afterwards has them, and lasered launches replace pies without', () => {
  const { ev, errors } = load();
  company(ev);
  ev("S.pie.stock=480;S.pie.crusts.short.cohorts=[{n:Math.floor(CRUSTS.short.full*PIE_SPARE),day:S.day,las:false}]");
  assert.match(ev("pieQuote('falcon','short',{las:false}).why||''"), /full/i, 'at its ceiling without lasers');
  assert.equal(cost(ev, "ACT.pieRd({k:'las'})"), ev('piePrice(PIE_RD.las.cost)'));
  ev("ACT.pieLaunch({rk:'falcon',cr:'short'})");
  assert.equal(ev('S.pie.q[0].las'), true, 'the new launch has lasers');
  // past the ceiling, the arrival deorbits as many pies without lasers
  ev("S.pie.crusts.short.cohorts=[{n:Math.floor(CRUSTS.short.full*PIE_SPARE),day:S.day,las:false}];S.pie.crusts.short.queued=0;pieFly(S.pie.q.shift())");
  assert.equal(ev('pieLive("short")'), ev('Math.floor(CRUSTS.short.full*PIE_SPARE)'), 'the crust stays at its ceiling');
  assert.equal(ev('pieLiveLas("short")'), 20, 'twenty lasered pies replaced twenty without');
  // fewer pies without lasers than a rocket carries: still a launch, the crust ends a few over its ceiling
  ev("S.pie.crusts.short.cohorts=[{n:Math.floor(CRUSTS.short.full*PIE_SPARE)-4,day:S.day,las:true},{n:4,day:S.day,las:false}];S.pie.q=[];S.pie.crusts.short.queued=0");
  assert.equal(ev("pieQuote('falcon','short',{las:true}).ok"), true, 'four left to replace is enough to launch');
  ev("ACT.pieLaunch({rk:'falcon',cr:'short'});pieFly(S.pie.q.shift())");
  assert.equal(ev('pieNoLas("short")'), 0, 'the last four are gone');
  assert.match(ev("pieQuote('falcon','short',{las:true}).why||''"), /full/i, 'and then it is full');
  // a save that flew lasered pies under the old toggle has the research
  ev("const o=JSON.parse(JSON.stringify(S));o.pie.rd.las=false;S=migrate(o)");
  assert.equal(ev('S.pie.rd.las'), true);
  assert.deepEqual(errors, []);
});

})();

// ─── pie-spill ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Pie in the Sky: a terminal customer bigger than a full dish spills onto the next dish in reach instead of going
// short with nothing to fix it (one dish tops out at 16 antennas, and pizza customers keep doubling).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// London and Paris (344 km apart, one bent-pipe hop) on a wave, each with a 40G dish under a baked Shortcrust.
function world(t, cities) {
  const h = load();
  t.after(() => h.dom.window.close());
  const { ev } = h;
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9;S.offers=[];S.biz=[]");
  ev("for(const c of ['lon','par'])if(!S.pops[c])ACT.buildPop({city:c});S.links=S.links.filter(l=>0);"
    + "S.links.push({id:'lp',a:'lon',b:'par',kind:'wave',tier:3,km:344,sub:true,cut:0,mo:1});for(const c of ['lon','par'])ACT.buyTransit({city:c,net:'cog',tier:1})");
  ev(`ACT.pieFound();for(const c of ${JSON.stringify(cities)}){ACT.pieDish({city:c});S.pie.lic[CITY[c].cc]={state:'ok',until:1e6};}for(const x of S.pie.dishes){x.ant=2;x.band=0;}`
    + "S.pie.crusts.short.cohorts=[{n:CRUSTS.short.full,day:S.day,las:false}];"
    + "S.biz.push({id:'big',type:'pizza',city:'lon',name:'big',bw:60,rate:1000,mood:100,since:0,reqs:[]});compute()");
  return h;
}

test('a customer bigger than its dish lands the rest on a dish nearby and is served in full', t => {
  const { ev, errors } = world(t, ['lon', 'par']);
  assert.equal(ev('pieDishes().every(d=>d.g===40)'), true);
  assert.deepEqual(JSON.parse(ev("JSON.stringify(R.pie.gx.big)")), [['lon', 40], ['par', 20]]);
  assert.equal(ev("R.pie.gs.big"), 'lon', 'its first dish is still the one it lands at');
  assert.ok(ev("R.pie.sf.big") > 0.95, `served ${ev('R.pie.sf.big')}`);
  assert.equal(ev("R.pie.term.lon+R.pie.term.par"), 60);
  assert.equal(ev("pieFixList(R.pie).length"), 0, 'nothing left to fix');
  assert.match(ev("pieLandHere('par')"), /big/, 'Paris lists it among what comes down there');
  assert.deepEqual(errors, []);
});

test('a dish cut off from the backbone comes last, even when it is the nearest', t => {
  const h = load();
  t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9;S.offers=[];S.biz=[]");
  // Brussels has a POP and a dish but no fiber yet; Paris is on the backbone, 264 km away.
  ev("for(const c of ['lon','par','bru'])if(!S.pops[c])ACT.buildPop({city:c});S.links=S.links.filter(l=>0);"
    + "S.links.push({id:'lp',a:'lon',b:'par',kind:'wave',tier:3,km:344,sub:true,cut:0,mo:1});for(const c of ['lon','par'])ACT.buyTransit({city:c,net:'cog',tier:1})");
  ev("ACT.pieFound();for(const c of ['par','bru']){ACT.pieDish({city:c});S.pie.lic[CITY[c].cc]={state:'ok',until:1e6};}for(const x of S.pie.dishes){x.ant=2;x.band=0;}"
    + "S.pie.crusts.short.cohorts=[{n:CRUSTS.short.full,day:S.day,las:false}];"
    + "S.biz.push({id:'b',type:'pizza',city:'bru',name:'b',bw:20,rate:1000,mood:100,since:0,reqs:[]});compute()");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(R.pie.isl)')), ['bru']);
  assert.equal(ev('R.pie.gs.b'), 'par', 'it lands on the dish whose traffic gets out');
  assert.ok(ev('R.pie.sf.b') > 0.95, `served ${ev('R.pie.sf.b')}`);
  assert.deepEqual(errors, []);
});
})();
