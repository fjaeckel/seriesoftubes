// The optical grid (Real optics, docs/optical-rework.md Proposals 8 and 10): ROADMs at POPs, optical sites and express
// waves, one optic over several fibers with router ports only at its two ends.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Glass','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e12;S.lvl=LEVELS.length;S.inc=[];for(const g of GOALS)S.done[g.id]=0;for(const c of ['muc','vie','ams'])if(!S.pops[c])ACT.buildPop({city:c});closeModal();for(const c in S.pops){S.pops[c].routers=4;S.pops[c].rgen=mainRG(4);}`);
// Your own ROADMaster fiber a–b, built and in service; lit with n 400ZR+ when asked (so it routes on its own).
const fib = (ev, a, b, n = 0) => ev(`(()=>{UI.lmode='df';UI.dfSrc='build';UI.dfSys='roadm';UI.pending={a:'${a}',b:'${b}'};const k=S.links.length;ACT.orderDf({});const l=S.links[k];l.ready=S.day;for(let i=0;i<${n};i++)ACT.addCh({id:l.id,o:'zr4'});return l.id;})()`);
// The planner from a to b with optic o: light path i.
const express = (ev, a, b, o, i = 0) => ev(`ACT.lpPlan({a:'${a}'});ACT.lpTo({v:'${b}'});ACT.lpOpt({v:'${o}'});ACT.lpBuild({i:${i}});S.lps.length?S.lps.at(-1).id:null`);
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

test('an express wave takes its spectrum on every span and router ports only at its two ends', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const f1 = fib(ev, 'fra', 'muc'), f2 = fib(ev, 'muc', 'vie'), f3 = fib(ev, 'fra', 'ams');
  const ports = () => JSON.parse(ev("JSON.stringify(['fra','muc','vie'].map(c=>portsUsed(c)))"));
  const p0 = ports();
  // The planner on a phone: the three paths and a button to light one.
  ev("window.innerWidth=360;ACT.lpPlan({a:'fra'});ACT.lpTo({v:'vie'})");
  assert.ok(ev("!!$('modal').querySelector('[data-act=lpBuild]')"));
  ev("closeModal();window.innerWidth=1280");
  const id = express(ev, 'fra', 'vie', 'tp16');
  assert.ok(id, 'the planner lights it');
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(S.lps[0].path)`)), [f1, f2]);
  const w = ev("OPT.tp16.ghz");
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(['${f1}','${f2}','${f3}'].map(id=>ghzUsed(S.links.find(l=>l.id===id))))`)), [w, w, 0]);
  const p1 = ports(), per = ev("lpPorts(lpIx().all[0],'fra')");
  assert.ok(per >= 1);
  assert.deepEqual(p1, [p0[0] + per, p0[1], p0[2] + ev("lpPorts(lpIx().all[0],'vie')")], 'nothing at Munich, which it only passes');
  assert.equal(ev("[...portsAt(['fra','muc','vie']).values()].join()"), p1.join(), 'the pass over every city agrees');
  // In routing it is a link Frankfurt–Vienna at its optic's running rate.
  ev('compute()');
  assert.equal(ev("capOf(lpIx().all[0])"), 1600);
  assert.ok(ev(`R.load['lp:${id}']!==undefined`), 'routing handed it a load');
  assert.deepEqual(errors, []);
});

test('a cut on one span takes it down, and its latency is the glass with no router between', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const f1 = fib(ev, 'fra', 'muc'), f2 = fib(ev, 'muc', 'vie');
  express(ev, 'fra', 'vie', 'tp16');
  assert.ok(Math.abs(ev(`linkLat(lpIx().all[0])-S.links.filter(l=>['${f1}','${f2}'].includes(l.id)).reduce((s,l)=>s+linkLat(l),0)`)) < 1e-9);
  ev("compute()");
  assert.equal(ev("linkDown(lpIx().all[0])"), false);
  ev(`S.links.find(l=>l.id==='${f2}').cut=S.day+2;compute()`);
  assert.equal(ev("linkDown(lpIx().all[0])"), true, 'the Munich–Vienna cut takes it down');
  assert.equal(ev("R.load['lp:'+S.lps[0].id]"), undefined, 'and routing leaves it out');
  // A dead degree card at the pass-through POP does too, while Munich's routers are fine.
  ev(`S.links.find(l=>l.id==='${f2}').cut=0;fireFailure('rdeg');compute()`);
  assert.equal(ev("S.inc.at(-1).type"), 'rdeg');
  assert.match(ev("S.inc.at(-1).msg"), /Frankfurt → Munich → Vienna/, 'the NOC names the path');
  assert.equal(ev("linkDown(lpIx().all[0])"), true);
  ev("clearInc(S.inc.at(-1));compute()");
  assert.equal(ev("linkDown(lpIx().all[0])"), false);
  assert.deepEqual(errors, []);
});

test('diversity sees the spans an express wave shares with your fiber', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const f1 = fib(ev, 'fra', 'muc', 1);
  fib(ev, 'muc', 'vie', 1);
  ev('compute()');
  assert.equal(ev("diversePaths('fra','muc')"), false, 'one fiber is one way');
  express(ev, 'fra', 'vie', 'tp16');
  ev('compute()');
  assert.ok(ev(`linkUnits(lpIx().all[0]).includes(S.links.find(l=>l.id==='${f1}').trench)`));
  assert.equal(ev("diversePaths('fra','muc')"), false, 'Frankfurt–Vienna–Munich rides the same Frankfurt–Munich trench');
  assert.deepEqual(errors, []);
});

test('saves: an old one has no express waves; a broken one loses only what is broken', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const f1 = fib(ev, 'fra', 'muc');
  fib(ev, 'muc', 'vie');
  express(ev, 'fra', 'vie', 'tp16');
  ev("const s=JSON.parse(JSON.stringify(S));delete s.lps;delete s.roadm;window.__t=migrate(s)");
  assert.equal(ev("JSON.stringify(__t.lps)+JSON.stringify(__t.roadm)"), '[]{}');
  ev("window.__t=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev("__t.lps.length"), 1, 'a good one survives the round trip');
  ev(`const s=JSON.parse(JSON.stringify(S));s.lps.push({id:'x',a:'fra',b:'vie',path:['nope'],o:'tp16',regen:[]},{id:'y',a:'fra',b:'vie',path:['${f1}'],o:'tp16'},7);s.roadm.muc={d:99,s:'?'};window.__t=migrate(s)`);
  assert.equal(ev("__t.lps.length"), 1);
  assert.equal(ev("rdmDeg('muc')<=RDM_DEG_MAX&&__t.roadm.muc.d"), 6);
  // Handing back a span drops the express wave over it, and its optic goes back on the shelf.
  const sp = ev("(S.spares.tp16|0)");
  ev(`UI.confirm='${f1}';ACT.rmLink({id:'${f1}'})`);
  assert.equal(ev("S.lps.length"), 0);
  assert.equal(ev("S.spares.tp16"), sp + 1);
  assert.deepEqual(errors, []);
});

test('an optical site carries express waves through a city with no router', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  ev("ACT.osBuild({city:'stg'})");
  assert.ok(ev("osOn('stg')&&!S.pops.stg"));
  fib(ev, 'fra', 'stg');
  fib(ev, 'muc', 'stg');
  assert.ok(!ev("S.pops.stg"), 'ordering fiber to it opens no POP');
  assert.ok(ev("chWhy(S.links.at(-1),'zr4')"), 'no optic plugs in where there is no router');
  assert.ok(express(ev, 'fra', 'muc', 'tp16'), 'Frankfurt–Stuttgart–Munich on glass alone');
  ev('compute()');
  assert.equal(ev("linkDown(lpIx().all[0])"), false);
  ev("UI.sel={type:'city',id:'stg'};renderPanel()");
  assert.ok(ev("!!$('panel').querySelector('[data-act=rdmCard]')"));
  assert.deepEqual(errors, []);
});

test('fiber starts at an optical site too: from its panel, by a drag on the map and by a typed order (#559)', () => {
  const { ev, errors } = load({ agent: true });
  start(ev, ['optics']);
  ev("ACT.osBuild({city:'prg'});ACT.osBuild({city:'bud'});ACT.osBuild({city:'stg'})");
  // Its own button, all the way to the order.
  ev("UI.dfSrc='spec';UI.sel={type:'city',id:'prg'};renderPanel();$('panel').querySelector('[data-act=findLink]').click();$('findIn').value='Budapest';findDraw();$('findList').querySelector('[data-act=linkTo]').click()");
  assert.deepEqual(J(ev, 'UI.pending'), { a: 'prg', b: 'bud' });
  assert.equal(ev("!$('modal').hidden&&!!$('modal').querySelector('[data-act=orderDf]')"), true);
  assert.equal(ev("[...$('modal').querySelectorAll('[data-act=dfSrc],[data-act=dfMode]')].some(b=>/spec|wave/.test(b.dataset.args))"), false, 'nothing that needs a router there');
  ev("ACT.dfSrc({v:'build'});ACT.dfSys({v:'roadm'});$('modal').querySelector('[data-act=orderDf]').click()");
  assert.deepEqual(J(ev, 'S.links.slice(-1).map(l=>[l.a,l.b,l.kind])'), [['prg', 'bud', 'df']]);
  assert.equal(ev('!!S.pops.prg||!!S.pops.bud'), false, 'and no POP opens at either end');
  // With a fiber from a POP to each, an express wave rides all three.
  ev('S.links.at(-1).ready=S.day');
  fib(ev, 'fra', 'prg');
  fib(ev, 'vie', 'bud');
  assert.ok(express(ev, 'fra', 'vie', 'tp16'), 'Frankfurt–Prague–Budapest–Vienna on glass alone');
  // The same window from a drag.
  ev(`closeModal();UI.sel=null;UI.pending=null;cv.setPointerCapture=()=>{};cam.x=CITY.prg.x;cam.y=CITY.prg.y;cam.z=6;
    {const at=(t,c)=>{const [x,y]=toS(CITY[c].x,CITY[c].y,0);cv.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:1,clientX:x,clientY:y-4}));};
    at('pointerdown','stg');at('pointermove','prg');at('pointerup','prg');}`);
  assert.deepEqual(J(ev, 'UI.pending'), { a: 'stg', b: 'prg' });
  assert.equal(ev("!$('modal').hidden"), true);
  ev('closeModal()');
  // An agent's order is quoted without a POP, and not refused.
  const q = J(ev, "TUBES.call('act',{action:'orderDf',args:{a:'stg',b:'prg',source:'build',system:'roadm'},dryRun:true})");
  assert.equal(q.outcome, 'quote');
  assert.deepEqual(q.quote.blocked || [], []);
  assert.deepEqual(errors, []);
});

test('traceroute, latency, path checks and the land islands see express waves and no hop through an optical site', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  // Frankfurt–Munich–Vienna, Munich with only an express wave passing; Frankfurt–Stuttgart, Stuttgart an optical site.
  ev("ACT.osBuild({city:'stg'})");
  fib(ev, 'fra', 'stg');
  const f1 = fib(ev, 'fra', 'muc'), f2 = fib(ev, 'muc', 'vie');
  assert.equal(ev("pathExists('fra','vie')||bestLat('fra','vie')<Infinity"), false, 'dark fiber alone carries nothing');
  assert.ok(express(ev, 'fra', 'vie', 'tp16'));
  ev('compute()');
  const k = 'lpIx().rt[0]';
  assert.ok(ev(`capName(${k})`), 'it has a name for its capacity');
  assert.equal(ev("trPaths('fra','normal').path('vie').map(h=>h.l.kind).join()"), 'lp', 'the trace gets there on the express wave');
  ev("traceroute('fra',{city:'vie'})");
  assert.ok(Math.abs(ev("bestLat('fra','vie')") - ev(`linkLat(${k})-0`)) < 0.06, 'one hop of its glass');
  assert.equal(ev("pathExists('fra','vie')&&fastPath('fra','vie',1600)&&!fastPath('fra','vie',3200)"), true);
  assert.equal(ev("terrIslands().get('fra')===terrIslands().get('vie')"), true);
  // A fiber to an optical site ends at no router: no hop to Stuttgart, nor through it.
  for (const [i, a, b] of [[1, 'fra', 'stg'], [2, 'stg', 'vie']]) ev(`S.links.push({id:'os${i}',a:'${a}',b:'${b}',kind:'df',own:true,sys:'roadm',ch:['zr4'],km:500,ready:0,day:0,cut:0,mo:1,trench:'own:os${i}'})`);
  ev(`S.lps=[];LPV++;compute()`);
  assert.equal(ev("bestLat('fra','vie')"), Infinity);
  assert.equal(ev("pathExists('fra','vie')||terrIslands().has('stg')"), false);
  assert.deepEqual(errors, []);
});

test('Lambda Bazaar sells a managed wave through a POP: spectrum on every span, no router ports', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const f1 = fib(ev, 'fra', 'muc'), f2 = fib(ev, 'muc', 'vie');
  const p0 = ev("portsUsed('fra')+portsUsed('vie')");
  ev("S.cm.hold=0;bazModal()");
  assert.ok(ev("!!$('modal').querySelector('[data-act=lpSell]')"), 'the window offers it');
  assert.ok(ev("lpBazRows()===lpBazRows()"), 'drawn again, its paths are not searched again');
  ev("compute()");
  assert.ok(ev("(r=>(compute(),r!==lpBazRows()))(lpBazRows())"), 'routed again, they are');
  ev("closeModal();ACT.lpSell({a:'fra',b:'vie',g:400})");
  assert.equal(ev("S.lps.length"), 1);
  assert.ok(ev("S.lps[0].sold&&S.biz.some(b=>b.id===S.lps[0].sold&&b.type==='mwave'&&b.lp===S.lps[0].id)"));
  assert.equal(ev("portsUsed('fra')+portsUsed('vie')"), p0);
  assert.ok(ev(`ghzUsed(S.links.find(l=>l.id==='${f1}'))>0&&ghzUsed(S.links.find(l=>l.id==='${f2}'))>0`));
  ev('compute()');
  assert.ok(ev("fiberOk(S.biz.find(b=>b.lp))"), 'its customer is served');
  // Its customer leaves: the wave goes dark the next day and its optic back on the shelf.
  ev("S.biz=S.biz.filter(b=>!b.lp);lpPrune()");
  assert.equal(ev("S.lps.length"), 0);
  assert.deepEqual(errors, []);
});

test('without Real optics nothing is offered and nothing changes', () => {
  const { ev, errors } = load();
  start(ev, []);
  fib(ev, 'fra', 'muc');
  fib(ev, 'muc', 'vie');
  ev("ACT.lpPlan({a:'fra'});ACT.osBuild({city:'stg'});ACT.rdmCard({city:'muc'});ACT.lpSell({a:'fra',b:'vie',g:400})");
  assert.equal(ev("S.lps.length+Object.keys(S.roadm).length"), 0);
  assert.equal(ev("$('modal').hidden"), true);
  ev("UI.sel={type:'city',id:'muc'};UI.tab='links';renderPanel()");
  assert.ok(!ev("!!$('panel').querySelector('[data-act=lpPlan]')"));
  ev("const s=JSON.parse(JSON.stringify(S));s.lps=[{id:'x',a:'fra',b:'vie',path:[S.links[0].id,S.links[1].id],o:'tp16',regen:[]}];window.__t=migrate(s)");
  assert.equal(ev("__t.lps.length"), 0);
  assert.deepEqual(errors, []);
});

test('an express wave over two joined fibers rides the join as one span, and splits with it', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const f1 = fib(ev, 'fra', 'muc'), f2 = fib(ev, 'muc', 'vie');
  express(ev, 'fra', 'vie', 'tp16');
  ev(`ACT.joinDf({id:'${f1}',to:'${f2}'})`);
  const j = ev("S.links.find(l=>l.spans)?.id");
  assert.ok(j, 'joined');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.lps[0].path)')), [j]);
  assert.equal(ev(`ghzUsed(S.links.find(l=>l.id==='${j}'))`), ev('OPT.tp16.ghz'));
  ev('compute()');
  assert.equal(ev('linkDown(lpIx().all[0])'), false);
  ev(`ACT.unjoinDf({id:'${j}'})`);
  assert.equal(ev('S.lps.length'), 1);
  assert.deepEqual(JSON.parse(ev("JSON.stringify(lpIx().all[0].cs)")), ['fra', 'muc', 'vie']);
  assert.deepEqual(errors, []);
});

// Your own subsea cable lis–nyc, as a W9-style route of one segment (upgrades: 0 = in service).
const sea = (ev, km, up) => ev(`(()=>{for(const c of ['lis','nyc'])if(!S.pops[c]){ACT.buildPop({city:c});closeModal();S.pops[c].routers=8;S.pops[c].rgen=13;}
  S.links.push({id:'sea',a:'lis',b:'nyc',kind:'df',own:true,sub:true,seaDesign:'standard',sys:'cl',ch:[],km:${km},cable:null,ready:0,day:0,cut:0,mo:1,trench:'own:sea',pairs:1${up ? ',subterminal:0' : ''}});return 'sea';})()`);

test('express waves take their share of a subsea pair\'s power, and none goes in past it', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  sea(ev, 6000);
  fib(ev, 'fra', 'lis');
  ev("S.pops.fra.rgen=13;S.pops.fra.routers=8");
  assert.ok(express(ev, 'fra', 'nyc', 'tp16'), 'Frankfurt–Lisbon–New York on glass');
  const L = "S.links.find(l=>l.id==='sea')";
  const g = ev("lpRate(lpIx().all[0])");
  assert.ok(g > 0);
  assert.equal(ev(`lpGOn(${L})`), g);
  assert.equal(ev(`pwrSum(${L})`), g, 'it counts against the cable\'s power');
  // Fill the pair with optics: what they light and the express wave never pass its power.
  ev(`for(let i=0;i<60;i++)ACT.addCh({id:'sea',o:'tp16'})`);
  assert.ok(ev(`dfLit(${L})+lpGOn(${L})<=pwrMax(${L})`));
  assert.ok(ev(`pwrFull(${L})`), 'the optics filled what was left');
  const why = ev("lpOffer('fra','nyc','tp16',[])[0].why");
  assert.equal(why, ev(`tr('optical_grid.no_power_on',{a:CITY.lis.name,b:CITY.nyc.name,g:fmtCap(${g})})`), 'a second one is refused');
  assert.deepEqual(errors, []);
});

test('an express wave on a subsea span reaches as far as the cable\'s upgrades let its optics', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  sea(ev, 6000);
  ev("ACT.lpPlan({a:'lis'});ACT.lpTo({v:'nyc'});ACT.lpOpt({v:'tp16'});ACT.lpBuild({i:0})");
  const L = "S.links.find(l=>l.id==='sea')";
  const k = 'lpRate(lpIx().all[0])';
  assert.equal(ev(k), ev(`optG('tp16',${L})`), 'as an optic lit on the cable itself');
  ev(`${L}.subterminal=0`);
  assert.equal(ev(k), ev(`optG('tp16',${L})`));
  assert.ok(ev(k) > 800, 'Premium submarine terminals stretch it past 800G');
  assert.deepEqual(errors, []);
});

test('unjoining leaves room on every span for the express waves through it, and needs the degrees at the join', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const f1 = fib(ev, 'fra', 'muc'), f2 = fib(ev, 'muc', 'vie');
  ev(`ACT.joinDf({id:'${f1}',to:'${f2}'})`);
  const j = ev("S.links.find(l=>l.spans).id");
  // The joined pair grows into C+L, an express wave rides it on to Amsterdam, and optics fill the rest.
  ev(`ACT.pairSys({id:'${j}',p:0,y:'cl'})`);
  fib(ev, 'vie', 'ams');
  assert.ok(express(ev, 'fra', 'ams', 'tp16'));
  ev(`ACT.setChCount({id:'${j}',o:'tp16',n:ghzFit(S.links.find(l=>l.id==='${j}'),'tp16')})`);
  // Another express wave passes through Munich on fibers of its own: its ROADM's two degrees are in use.
  ev("ACT.buildPop({city:'zrh'});closeModal();S.pops.zrh.routers=4;S.pops.zrh.rgen=mainRG(4)");
  fib(ev, 'zrh', 'muc');
  fib(ev, 'muc', 'vie');
  assert.ok(express(ev, 'zrh', 'vie', 'tp16'));
  assert.deepEqual([ev("rdmUsed('muc')"), ev("rdmDeg('muc')")], [2, 2]);
  const why = ev(`jnSplit(S.links.find(l=>l.id==='${j}')).why`);
  assert.equal(why, ev("tr('optical_grid.no_degree_in',{city:CITY.muc.name,n:2})"));
  ev(`ACT.unjoinDf({id:'${j}'})`);
  assert.ok(ev(`S.links.some(l=>l.id==='${j}')`), 'refused');
  ev("ACT.rdmCard({city:'muc'});ACT.rdmCard({city:'muc'})");
  ev(`ACT.unjoinDf({id:'${j}'})`);
  assert.ok(!ev(`S.links.some(l=>l.id==='${j}')`), 'unjoined with four degrees');
  assert.equal(ev("rdmUsed('muc')"), 4);
  assert.deepEqual(J(ev, "S.links.filter(l=>l.kind==='df'&&ghzUsed(l)>ghzMax(l)).map(l=>l.a+'-'+l.b)"), [], 'no span over its spectrum');
  ev('compute()');
  assert.ok(ev('lpIx().all.every(k=>!linkDown(k))'));
  assert.deepEqual(errors, []);
});

test('a pair carrying an express wave keeps a ROADM; dark, it takes the wave down; a broken one goes to the shelf', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const f1 = fib(ev, 'fra', 'muc'), f2 = fib(ev, 'muc', 'vie');
  assert.ok(express(ev, 'fra', 'vie', 'tp16'));
  const F = `S.links.find(l=>l.id==='${f1}')`;
  assert.equal(ev(`pairSysWhy(${F},0,'lite')`), ev("tr('line_systems.express_needs_roadm')"));
  ev(`ACT.pairSys({id:'${f1}',p:0,y:'lite'})`);
  assert.deepEqual(J(ev, `${F}.sysP`), ['roadm']);
  // Its only pair dark for a night (a migration, a Raman connector): the wave is down with it.
  ev(`${F}.pDown={p:0,until:S.day+1};compute()`);
  assert.equal(ev('linkDown(lpIx().all[0])'), true);
  ev(`delete ${F}.pDown;compute()`);
  assert.equal(ev('linkDown(lpIx().all[0])'), false);
  // A save where the pair lost its ROADM anyway: both waves, the routed one and a sold one, go; optics to the shelf,
  // and the managed-wave customer ends with its wave.
  ev("ACT.lpSell({a:'fra',b:'vie',g:400})");
  assert.equal(ev('S.lps.length'), 2);
  ev(`const s=JSON.parse(JSON.stringify(S)),l=s.links.find(l=>l.id==='${f1}');l.sys='lite';l.sysP=['lite'];window.__n=Object.values(s.spares||{}).reduce((a,b)=>a+b,0);window.__t=migrate(s)`);
  assert.equal(ev('__t.lps.length'), 0);
  assert.equal(ev('Object.values(__t.spares).reduce((a,b)=>a+b,0)-__n'), ev('S.lps.reduce((a,x)=>a+1+x.regen.length,0)'));
  assert.equal(ev("__t.biz.filter(b=>b.type==='mwave').length"), 0);
  assert.deepEqual(errors, []);
});

test('an express wave needs routers that take its optic at both ends, and keeps them', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  fib(ev, 'fra', 'muc');
  fib(ev, 'muc', 'vie');
  ev("S.pops.fra.rgen=0");
  assert.equal(ev("lpOffer('fra','vie','tp32',[])[0].why"), ev("tr('action_helpers.needs_routers_with_pn_ports_or',{pn:RG[mainRG(OPT.tp32.rg)].pn,city:CITY.fra.name})"));
  assert.equal(express(ev, 'fra', 'vie', 'tp32'), null);
  ev("closeModal();for(const c of ['fra','vie'])S.pops[c].rgen=mainRG(4)");
  assert.ok(express(ev, 'fra', 'vie', 'tp32'));
  assert.equal(ev("modelFits('fra',0)"), ev("tr('ports.a_fibre_here_uses_optics_this')"), 'no swap to routers that cannot take it');
  assert.deepEqual(errors, []);
});

test('a managed wave is only sold between two POPs, never to an optical site', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  ev("ACT.osBuild({city:'stg'})");
  fib(ev, 'fra', 'muc');
  fib(ev, 'muc', 'stg');
  assert.equal(ev("lpOffer('fra','stg','tp16',[],true)[0].why"), ev("tr('optical_grid.sold_end_needs_pop',{city:CITY.stg.name})"));
  ev("ACT.lpSell({a:'fra',b:'stg',g:400})");
  assert.equal(ev("S.lps.length+S.biz.filter(b=>b.type==='mwave').length"), 0);
  assert.deepEqual(errors, []);
});

test('nothing is sold on a fiber that ends at an optical site, by the market, an offer or by hand', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  ev("ACT.osBuild({city:'stg'})");
  const f = fib(ev, 'muc', 'stg'), g = fib(ev, 'fra', 'muc');
  ev("S.biz=[];S.offers=[];for(const p of ['spec','iru'])Object.assign(S.cm.p[p],{on:true,min:1,floor:60})");
  ev(`S.links.find(l=>l.id==='${f}').list={w:4,p:1,hw:4,hp:1};ACT.listFiber({id:'${f}',w:4})`);
  ev("for(let i=0;i<200;i++){S.day++;cmDay(S.day);}for(let i=0;i<10;i++)for(const t of ['wwave','dfpair','pairs'])spawnSpecial(t)");
  assert.equal(ev(`S.biz.concat(S.offers).filter(b=>b.link==='${f}').length`), 0);
  assert.equal(ev(`S.links.find(l=>l.id==='${f}').list`), undefined, 'an old listing comes off');
  assert.ok(ev(`S.biz.some(b=>b.link==='${g}')`), 'fiber between two POPs still sells');
  ev(`UI.sel={type:'link',id:'${f}'};renderAll()`);
  assert.equal(ev(`document.querySelectorAll('#panelBody [data-act="listFiber"]').length`), 0);
  assert.deepEqual(errors, []);
});

test('the Gbps express waves put on a fiber follow a line system changed the same day', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  ev("S.links.push({id:'long',a:'fra',b:'vie',kind:'df',own:true,sys:'roadm',sysP:['roadm'],ch:[],km:2800,sub:false,cable:null,ready:0,day:0,cut:0,mo:1,trench:'own:long',pairs:1});compute()");
  assert.ok(express(ev, 'fra', 'vie', 'tp16'));
  const L = "S.links.find(l=>l.id==='long')";
  const g0 = ev(`lpGOn(${L})`);
  assert.equal(g0, ev('lpRate(lpIx().all[0])'));
  ev("ACT.pairSys({id:'long',p:0,y:'scl'})");
  assert.ok(ev('lpRate(lpIx().all[0])') < g0, 'Triple Band reaches less far');
  assert.equal(ev(`lpGOn(${L})`), ev('lpRate(lpIx().all[0])'));
  assert.deepEqual(errors, []);
});

test('an express wave reaches by each span\'s own line system: Raman helps on its spans, Triple Band hurts only on its', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const two = (y1, km1, y2, km2) => ev(`(()=>{S.links=S.links.filter(l=>l.id!=='s1'&&l.id!=='s2');
    S.links.push({id:'s1',a:'fra',b:'muc',kind:'df',own:true,sys:'${y1}',sysP:['${y1}'],ch:[],km:${km1},sub:false,cable:null,ready:0,day:0,cut:0,mo:1,trench:'own:s1',pairs:1},
      {id:'s2',a:'muc',b:'vie',kind:'df',own:true,sys:'${y2}',sysP:['${y2}'],ch:[],km:${km2},sub:false,cable:null,ready:0,day:0,cut:0,mo:1,trench:'own:s2',pairs:1});
    return lpRateOf('tp16',S.links.slice(-2),['fra','muc','vie'],[]);})()`);
  // 3,300 km is past the 1.2T reach on ROADMasters; a Raman Noodle on the 2,500 km span brings it within.
  assert.equal(two('roadm', 2500, 'roadm', 800), 800);
  assert.equal(two('raman', 2500, 'roadm', 800), 1200);
  // Triple Band on a 100 km span costs 10% of that span's reach only, not of the whole path.
  assert.equal(two('roadm', 2650, 'scl', 100), 1200);
  assert.equal(two('roadm', 2650, 'scl', 1000), 800);
  assert.deepEqual(errors, []);
});

test('a sold express wave whose fiber is gone ends its managed-wave customer with it', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const f1 = fib(ev, 'fra', 'muc');
  fib(ev, 'muc', 'vie');
  ev("ACT.lpSell({a:'fra',b:'vie',g:400})");
  assert.equal(ev("S.lps.length+S.biz.filter(b=>b.type==='mwave'&&b.lp).length"), 2);
  const n0 = ev('Object.values(S.spares||{}).reduce((a,b)=>a+b,0)'), back = ev('1+S.lps[0].regen.length');
  ev(`S.links=S.links.filter(l=>l.id!=='${f1}');lpPrune()`);
  assert.equal(ev("S.lps.length+S.biz.filter(b=>b.type==='mwave').length"), 0);
  assert.equal(ev('Object.values(S.spares).reduce((a,b)=>a+b,0)') - n0, back, 'its optic back on the shelf');
  assert.deepEqual(errors, []);
});

test('an express wave regenerates at its fibers\' own regen sites, not only at the POPs on the way (#560)', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  // 2,000 km Frankfurt–Munich with one regen site (two 1,000 km spans), then 300 km to Vienna: full 1.6T all the way.
  const f1 = fib(ev, 'fra', 'muc');
  fib(ev, 'muc', 'vie');
  const F = `S.links.find(l=>l.id==='${f1}')`;
  ev(`${F}.km=2000;${F}.regen=1;S.links.find(l=>l.a==='muc'&&l.b==='vie').km=300`);
  const [q] = J(ev, "lpOffer('fra','vie','tp16',[]).map(q=>({g:q.g,regen:q.regen,cost:q.cost}))");
  assert.equal(q.g, 1600, 'the site in the fiber keeps every span within full-rate reach');
  assert.deepEqual(q.regen, [], 'no regen card needed at Munich');
  assert.equal(q.cost, ev("Math.round(optCost('tp16')*(1+REGEN_CH))"), 'a card at the fiber\'s site, as a channel lit on it pays');
  express(ev, 'fra', 'vie', 'tp16');
  assert.equal(ev('lpRate(lpIx().all[0])'), 1600);
  // Without the site the wave lights 2,300 km of glass in one go and falls back to a slower mode.
  ev(`ACT.regen({id:'${f1}',d:-1})`);
  assert.equal(ev(`${F}.regen`), 0);
  assert.equal(ev('lpRate(lpIx().all[0])'), 1200);
  assert.deepEqual(errors, []);
});
