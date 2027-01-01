// Modes, presets, rules, levels, badges and the calendar. (part 2 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── autarky-mode ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = ev => ev("beginGame('Autarky','fra',{mode:'normal',preset:'oncall',rules:{mods:['autarky']}});if(UI.pendGame)ACT.pitchSkip()");

test('Autarky blocks leased waves and IRUs while allowing owned land-fiber builds', () => {
  const { ev, dom, errors } = load();
  start(ev);
  ev("S.cash=1e12;S.lvl=LEVELS.length;ACT.buildPop({city:'ams'});UI.pending={a:'fra',b:'ams'};ACT.buildLink({tier:0})");
  assert.equal(ev("S.links.some(l=>l.kind==='wave')"), false, 'a direct action cannot lease a wave');

  ev("openLinkModal('fra','ams')");
  const doc = dom.window.document;
  assert.equal(doc.querySelector('#modal [data-act="dfMode"][data-args*=\"wave\"]'), null, 'the modal has no wave tab');
  assert.equal(doc.querySelector('#modal [data-act="buildLink"]'), null, 'the modal has no leased-wave tiers');
  assert.equal(doc.querySelector('#modal [data-act="dfSrc"][data-args*=\"lease\"]'), null, 'the modal has no IRU option');

  ev("UI.dfSrc='lease';ACT.orderDf()");
  assert.equal(ev("S.links.some(l=>l.kind==='df'&&!l.own)"), false, 'a direct action cannot buy an IRU');
  ev("UI.dfSrc='build';ACT.orderDf()");
  assert.equal(ev("S.links.some(l=>l.kind==='df'&&l.own&&!l.seat)"), true, 'owned land fiber can still be built');

  ev("S.links.push({id:'old-wave',a:'fra',b:'ams',kind:'wave',tier:0,km:450,mo:1,mult:1,cable:null,sub:false});ACT.upLink({id:'old-wave',tier:1})");
  assert.equal(ev("S.links.find(l=>l.id==='old-wave').tier"), 0, 'a direct action cannot upgrade a leased wave');
  assert.equal(ev("opsCtl('waveup')"), false, 'the optical team cannot be configured to grow leased waves');
  assert.deepEqual(errors, []);
});

test('Autarky allows buying NNI ports but blocks virtual circuits over them', () => {
  const { ev, errors } = load();
  start(ev);
  ev("S.cash=1e12;S.lvl=LEVELS.length;ACT.buildPop({city:'ams'})");
  const fab = ev("FABS.find(f=>f.cities.includes('fra')&&f.cities.includes('ams')).id");
  ev(`ACT.buyNni({city:'fra',prov:'${fab}',tier:0});ACT.buyNni({city:'ams',prov:'${fab}',tier:0})`);
  assert.equal(ev(`S.nni.filter(p=>p.prov==='${fab}').length`), 2, 'NNI ports remain purchasable');
  ev("UI.tab='links'");
  assert.doesNotMatch(ev("cityPanel('fra')"), /data-act="openVxc"/, 'the city panel hides circuit creation');
  assert.match(ev("cityPanel('fra')"), /Autarky mode does not allow virtual circuits over fabric ports/);
  ev(`ACT.openVxc({from:'fra',prov:'${fab}'});ACT.buyVxc({a:'fra',b:'ams',prov:'${fab}',t:0})`);
  assert.equal(ev("S.links.some(l=>l.kind==='vxc')"), false, 'a direct action cannot create a fabric circuit');
  assert.deepEqual(errors, []);
});

})();

// ─── best-effort ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Best Effort (☕): the gentlest Normal preset. Change Freeze's quiet (rare outages, no DDoS, no chaos monkey, quick
// builds, no market) plus no cable ships, no conferences, patient customers, a rescue loan instead of game over and
// quiet notifications by default.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, preset) => ev(`beginGame('Soft Serve','mrs',{mode:'normal',preset:'${preset}'});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e8;for(const g of GOALS)S.done[g.id]=0`);
const J = (ev, code) => JSON.parse(ev(`JSON.stringify(${code})`));

test('Best Effort is a Normal preset with its own rules, kept through save and load', () => {
  const { ev, errors } = load();
  start(ev, 'soft');
  assert.equal(ev('rulePreset()'), 'soft');
  assert.deepEqual(J(ev, "['chaos','lead','market','sea','confs','broke','moods','pnis'].map(rule)"), ['calm', 'quick', false, 'timer', false, 'rescue', 'patient', 'instant']);
  assert.equal(ev('ddosOff()'), true, 'no DDoS');
  assert.equal(ev('mkElig()'), false, 'no chaos monkey');
  ev("S.rules.confs=true;S.rules.sea='ships';const t=JSON.stringify(packSave(S));S=migrate(JSON.parse(t))");
  assert.deepEqual(J(ev, "[rulePreset(),rule('confs'),rule('sea')]"), ['soft', false, 'timer'], 'an edited save gets its preset back');
  // Every other preset keeps the classic game's ships, conferences, game over and moods.
  for (const p of ['freeze', 'oncall', 'bgp']) {
    start(ev, p);
    assert.deepEqual(J(ev, "['sea','confs','broke','moods','pnis'].map(rule)"), ['ships', true, 'lose', 'normal', 'wait'], p);
  }
  assert.deepEqual(errors, []);
});

test('Best Effort: a subsea cut mends on its own clock, with no cable ship', () => {
  for (const [p, ships] of [['soft', false], ['freeze', true]]) {
    const { ev, errors } = load();
    start(ev, p);
    ev("ACT.buildPop({city:'bcn'});S.links=[{id:'med',a:'bcn',b:'mrs',kind:'wave',sub:true,tier:0,km:365,cable:'medusa',cut:0,mo:1000}];S.inc=[];S.fleet={};compute();fireFailure('cut')");
    const i = J(ev, "S.inc.find(i=>i.type==='cut')");
    assert.ok(i, p);
    assert.equal(i.ship != null || !!i.seaq, ships, `${p}: a ship sails out only with ships`);
    assert.equal(Object.keys(J(ev, 'S.fleet')).length > 0, ships, p);
    if (!ships) {
      assert.ok(i.until > ev('S.day') && i.until - ev('S.day') <= 17, 'mends in 10 to 17 days, like a cut on land');
      for (let k = 0; k < 18; k++) ev('dayTick()');
      assert.equal(ev("S.inc.some(i=>i.type==='cut')"), false, 'and is mended');
    }
    assert.deepEqual(errors, [], p);
  }
});

test('Best Effort: deep in the red, a rescue loan instead of game over', () => {
  const { ev, errors } = load();
  start(ev, 'soft');
  ev("ACT.launchBB({city:'mrs'});compute();S.cash=-250000;S.nextFail=S.nextEvent=1e9;dayTick()");
  assert.equal(ev('!!S.lost'), false);
  assert.ok(ev('S.cash') > 0, 'back in the black');
  const l = J(ev, "S.loans.find(l=>l.bank==='gov')");
  assert.ok(l && l.covs.length === 0 && l.term === 60 && l.pay > 0, 'a five-year state loan, no conditions');
  assert.match(ev("document.getElementById('toasts').textContent"), /Ministry of Tubes stepped in/);
  start(ev, 'freeze');
  ev("ACT.launchBB({city:'mrs'});compute();S.cash=-250000;S.nextFail=S.nextEvent=1e9;dayTick()");
  assert.equal(ev('!!S.lost'), true, 'the other presets still end the game');
  assert.deepEqual(errors, []);
});

test('quiet notifications: on by default in Best Effort, a setting everywhere, and the NOC log keeps everything', () => {
  const { ev, dom, errors } = load();
  const shown = () => ev("document.getElementById('toasts').textContent");
  ev("localStorage.removeItem('sot-prefs');PREFS={}");
  start(ev, 'soft');
  assert.equal(ev('quietOn()'), true);
  ev("document.getElementById('toasts').innerHTML='';UI.tick=true;toast('Quiet news','good');toast('Bad news','bad');toast('A milestone','goal');UI.tick=false");
  assert.doesNotMatch(shown(), /Quiet news/, 'good news from the day stays in the log');
  assert.match(shown(), /Bad news/);
  assert.match(shown(), /A milestone/);
  assert.equal(ev("S.log.some(e=>/Quiet news/.test(JSON.stringify(e)))"), true, 'the NOC log has it');
  ev("toast('You clicked','good')");
  assert.match(shown(), /You clicked/, 'what a click says still shows');
  start(ev, 'oncall');
  assert.equal(ev('quietOn()'), false, 'off elsewhere by default');
  // The setting, at 360 px.
  dom.window.innerWidth = 360;
  ev('UI.setOpen=true;openModal(settingsHtml())');
  const doc = dom.window.document;
  assert.match(doc.getElementById('modalCard').textContent, /Pop-ups/);
  doc.querySelector('#modalCard [data-act="ncSet"][data-args*="p:quiet"]').click();
  assert.equal(ev('quietOn()'), true, 'chosen on, on in every mode');
  start(ev, 'soft');
  ev("ACT.ncSet({v:'p:all'})");
  assert.equal(ev('quietOn()'), false, 'chosen off, off even in Best Effort');
  assert.deepEqual(errors, []);
});

})();

// ─── calendar ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test=require('node:test');
const assert=require('node:assert/strict');
const {load}=require('./harness');
// #257: months have their real lengths, and leap years come every four years (not every hundred, but every four hundred).
test('#257 the calendar has real months and leap years',()=>{
 const {ev,dom,errors}=load();try{
 ev("ACT.start({})");
 assert.equal(ev('dateStr(0)'),'Y1 · Jan 1');
 assert.equal(ev('dateStr(30)'),'Y1 · Jan 31','January has 31 days');
 assert.equal(ev('dateStr(31)'),'Y1 · Feb 1');
 assert.equal(ev('dateStr(58)'),'Y1 · Feb 28');
 assert.equal(ev('dateStr(59)'),'Y1 · Mar 1','no 29 February in Y1');
 assert.equal(ev('dateStr(364)'),'Y1 · Dec 31');
 assert.equal(ev('dateStr(365)'),'Y2 · Jan 1');
 const y4=ev('yearStart(4)');assert.equal(y4,3*365);
 assert.equal(ev(`dateStr(${y4}+59)`),'Y4 · Feb 29','Y4 is a leap year');
 assert.equal(ev(`dateStr(${y4}+365)`),'Y4 · Dec 31');
 assert.equal(ev(`dateStr(${y4}+366)`),'Y5 · Jan 1');
 assert.equal(ev('[100,200,400].map(leapY).join()'),'false,false,true');
 // every day is one date, in order: a round trip through dayOf over 401 years
 assert.equal(ev(`(()=>{for(let d=0;d<yearStart(402);d++){const c=cal(d);if(dayOf(c.y,c.m,c.d)!==d)return d;}return -1})()`),-1);
 assert.equal(ev('[0,31,59,90].map(monLen).join()'),'31,28,31,30');
 assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});
test('#257 loan statements and the intern budget follow calendar months',()=>{
 const {ev,dom}=load();try{
 ev("ACT.start({})");
 assert.equal(ev('monthiversary(30,58)'),true,'a loan taken on 31 January has its statement on 28 February');
 assert.equal(ev('monthiversary(30,59)'),false);
 assert.equal(ev('monthiversary(30,89)'),true,'and on 31 March');
 assert.equal(ev('monthiversary(30,30)'),false,'not on the day it starts');
 assert.equal(ev('[30,31,58,59].map(monthIdx).join()'),'0,1,1,2');
 // an old save, mid-month in 30-day months, keeps its intern budget month
 ev("const s=JSON.parse(JSON.stringify(S));delete s.calV;s.day=95;s.ops.mon=3;migrate(s);window.__s=s");
 assert.equal(ev('__s.ops.mon'),ev('monthIdx(95)'));assert.equal(ev('__s.calV'),1);
 assert.equal(ev('S.calV'),1,'new games start on the calendar');
 }finally{dom.window.close();}
});
})();

// ─── geopolitics-mode ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Diplomats','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e12;S.lvl=LEVELS.length;UI.via=''`);

test('Geopolitics freezes hostile borders and makes gatekeepers charge, only in its own games', () => {
  const { ev, errors } = load();
  start(ev, []);
  assert.equal(ev("noTalk('del','isb')"), '', 'a normal game sells India–Pakistan circuits');
  assert.ok(ev("dfAllowed('del','isb')&&dfAllowed('bom','khi')"), 'dark fiber too, over the border at Wagah');
  const plain = ev("waveRoute('sgn','pnh',1,false).wm"), plainDf = ev("dfAllowed('sgn','pnh')");
  start(ev, ['geopolitics']);
  assert.equal(ev("tr(noTalk('del','isb'))"), ev("tr('geopolitics.frozen_in_pk')"), 'India–Pakistan is frozen, with its reason');
  assert.ok(ev("!dfAllowed('del','isb')&&!dfAllowed('bom','khi')"), 'and sells no dark fiber over it');
  assert.ok(ev("['hav|mia','hkg|lax','fnj|tok','dac|del','bkk|pnh','kbl|isb'].every(p=>!!noTalk(...p.split('|')))"), 'Cuba–US, Hong Kong–US, North Korea, India–Bangladesh, Thailand–Cambodia and Afghanistan–Pakistan are frozen too');
  assert.equal(ev("noTalk('del','bom')"), '', 'a country still talks to itself');
  const why = (a, b) => ev(`noTalk('${a}','${b}')`);
  assert.equal(why('jer', 'jkt'), 'geopolitics.frozen_il_unrecognised', 'Israel has no circuits to countries that do not recognise it');
  assert.ok(why('jer', 'ist') && why('nic', 'ist'), 'nor to Turkey, which has none to Cyprus either');
  assert.equal(why('jer', 'fra'), '');
  assert.equal(why('thr', 'fra'), 'geopolitics.frozen_ir_sanctions', 'sanctions keep Europe away from Iran');
  assert.equal(why('thr', 'ist') + why('thr', 'gyd') + why('thr', 'mos'), '', 'its neighbours and Russia still sell to it');
  assert.equal(ev("geoMult('mos','tok')"), 2, 'sanctions paperwork reaches Japan too');
  ev("ACT.buildPop({city:'del'});UI.pending={a:'del',b:'isb'};ACT.buildLink({tier:0})");
  assert.equal(ev("S.links.some(l=>[l.a,l.b].includes('isb'))"), false, 'no wave is built across a frozen border');
  assert.equal(ev("waveRoute('sgn','pnh',1,false).wm/" + plain).toFixed(6), (2).toFixed(6), 'Cambodia\'s national gateway doubles the wave price');
  assert.equal(plainDf, true);
  assert.equal(ev("dfAllowed('sgn','pnh')"), false, 'no dark fiber crosses a gatekeeper\'s border');
  assert.equal(ev("dfNoWhy('bkk','nyt')"), ev("tr('geopolitics.df_gate',{country:ccName('MM')})"), 'and the fiber window names the gatekeeper, not China');
  assert.equal(ev("dfNoWhy('bkk','pnh')"), ev("tr('geopolitics.frozen_kh_th')"), 'a frozen border gives its own reason');
  assert.ok(ev("ownCabWhy('mia','ccs')"), 'Washington refuses a new US landing in Venezuela');
  assert.ok(ev("geoSurveyDays('sin','mnl')>0&&geoSurveyDays('ath','nic')>0&&geoSurveyDays('lis','nyc')===0"), 'surveys wait in the South China Sea and off Cyprus, nowhere else');
  assert.ok(ev("geoPermitDays({a:'sin',b:'mnl',sub:true})") >= 8, 'a cut there waits days for permits');
  assert.ok(ev("geoPermitDays({a:'jed',b:'jib',sub:true,cable:'smw5'})") >= 20 && ev("geoSurveyDays('jed','jib')") > 0, 'the Red Sea waits for Yemen');
  assert.equal(ev("geoSea('jib','mct','aae')"), '', 'the Gulf of Aden is not the Red Sea');
  // #661: a route over the date line stays in the Pacific.
  assert.equal(ev("geoSurveyDays('hnl','gum')+geoSea('hnl','gum','aag')"), '0', 'Honolulu–Guam does not pass the Red Sea');
  assert.equal(ev("geoThrough(geoPath('hnl','tok'),GEO_HORMUZ_BOX)"), false, 'nor Honolulu–Tokyo the Strait of Hormuz');
  assert.ok(ev("shipPlan({home:'hnl'},{st:0.5},{a:'cts',b:'jax'},{dist:new Map()}).km") < 8000, 'a fault halfway from Sapporo to Jacksonville is near Hawaii');
  assert.ok(!!ev("noTalk('nim','pto')"), 'Niger keeps its border with Benin shut');
  assert.match(ev("geoCityNote('pnh')"), /🗺️/, 'the city panel says who guards the border');
  // Hormuz: what runs through the Strait goes down at once, for weeks; what goes round does not.
  ev("S.day=100;for(const c of ['doh','fuj','bom'])ACT.buildPop({city:c});S.links.push({id:'hz',a:'doh',b:'fuj',kind:'wave',tier:1,cable:'aae',sub:true,km:600,ready:0,day:0,cut:0,mo:1,trench:'hz'},{id:'ok',a:'fuj',b:'bom',kind:'wave',tier:1,cable:'flag',sub:true,km:2000,ready:0,day:0,cut:0,mo:1,trench:'ok'});geoHormuz()");
  assert.ok(ev("S.links.find(l=>l.id==='hz').cut") >= 130, 'Doha–Fujairah is cut for at least 30 days');
  assert.equal(ev("S.links.find(l=>l.id==='ok').cut"), 0, 'Fujairah–Mumbai never enters the Strait');
  assert.deepEqual(errors, []);
});

test('Geopolitics shuts down POPs in shutdown-prone countries for days, never the home POP', () => {
  const { ev, errors } = load();
  start(ev, ['geopolitics']);
  assert.equal(ev("geoEvents().includes('geoshut')"), false, 'no POP there, no shutdown');
  ev("S.day=100;ACT.buildPop({city:'del'});geoShutdown()");
  assert.ok(ev("S.pops.del.down") >= ev("S.day+2"), 'a shutdown lasts at least two days');
  assert.equal(ev("S.inc.some(i=>i.type==='shutdown'&&i.ref==='del')"), true);
  assert.equal(ev("S.pops.fra.down>S.day"), false, 'the home POP stays up');
  ev("S.home='del';S.pops.del.down=0;S.inc=[]");
  assert.equal(ev("geoShutPops().length"), 0, 'a home POP in a shutdown country is never picked');
  assert.deepEqual(errors, []);
});
})();

// ─── levels ────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const fresh = ev => ev("ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
// Fake a network of n POPs spread over the given regions, without building anything.
const fake = (ev, n, regs, peak) => ev(`(()=>{const rs=${lit(regs)},pick=[];for(const r of rs){const c=CITIES.find(x=>x.reg===r&&!pick.includes(x.id));pick.push(c.id);}for(const c of CITIES){if(pick.length>=${n})break;if(!pick.includes(c.id)&&rs.includes(c.reg))pick.push(c.id);}S.pops={};for(const c of pick)S.pops[c]={day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:0};S.stats.peak=${peak};return custLevel();})()`);

test('thirty-two customer levels: thirteen of size, each harder than the last, then nineteen of quality', () => {
  const { ev, errors } = load();
  fresh(ev);
  assert.equal(ev('LEVELS.length'), 32);
  assert.equal(ev('LV_REQ.length'), 32);
  assert.equal(ev('LEVELS.every(L=>L.n&&L.req&&L.unlock&&L.q)'), true, 'every level has a name, a goal, an unlock and a joke');
  assert.equal(ev('LV_REQ.slice(2,13).every((q,i)=>q.pk>LV_REQ[i+1].pk&&q.pops>LV_REQ[i+1].pops)'), true);
  assert.equal(ev('LV_REQ.slice(13,17).map(q=>[q.pk,q.pops,q.ql].join()).join(" ")'), '50000,80,metro 50000,80,lat 50000,80,year 50000,80,flood', 'no more traffic asked for past level 13');
  assert.equal(fake(ev, 10, ['EU', 'AM', 'AS'], 3000), 4, 'level 4 is still where it was');
  assert.equal(fake(ev, 15, ['EU', 'AM', 'AS'], 6000), 4, 'level 5 needs a fourth continent');
  assert.equal(fake(ev, 15, ['EU', 'AM', 'AS', 'OC'], 6000), 5);
  assert.equal(fake(ev, 79, ['EU', 'AM', 'AS', 'OC', 'SA', 'AF'], 60000), 12, 'level 13 needs 80 POPs');
  assert.equal(fake(ev, 80, ['EU', 'AM', 'AS', 'OC', 'SA', 'AF'], 50000), 13);
  ev("S.lvl=8;S.pops={fra:S.pops.fra||{day:0,routers:1,rgen:0}};renderAll()");
  assert.equal(ev("lvlItems().map(x=>x.l+':'+x.max).join()"), 'Peak IP traffic:21000,POPs:40,Continents:6');
  assert.deepEqual(errors, []);
});

test('traffic eras raise the eyeball ceiling as you level up', () => {
  const { ev, errors } = load();
  fresh(ev);
  const P = ev('CITY.fra.P');
  ev('S.lvl=4');
  assert.equal(ev("eyeP('fra')"), P);
  ev('S.lvl=5');
  assert.ok(Math.abs(ev("eyeP('fra')") - P * 1.15) < 1e-6, '4K everything');
  ev('S.lvl=13');
  assert.ok(Math.abs(ev("eyeP('fra')") / P - 1.15 * 1.15 * 1.2 * 1.25) < 1e-6);
  // with great service, Frankfurt's eyeballs now grow past the old ceiling
  ev("S.pops.fra.bb.d=CITY.fra.P*0.99;R.cityDem={fra:1};R.citySrv={fra:1};const t=compute;compute=()=>{};for(let i=0;i<60;i++){S.day++;dayTick();R.cityDem={fra:1};R.citySrv={fra:1};}compute=t");
  assert.ok(ev('S.pops.fra.bb.d') > P * 1.05, `grew to ${ev('S.pops.fra.bb.d')} of ${P}`);
  assert.deepEqual(errors, []);
});

test('old saves keep their level; nonsense levels are clamped', () => {
  const { ev, errors } = load();
  fresh(ev);
  ev("S.lvl=4;S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.lvl'), 4);
  ev("S.lvl=99;S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.lvl'), 32);
  ev("UI.left='goals';UI.leftOpen=true;renderAll()");
  assert.match(ev("document.getElementById('leftBody').textContent"), /Customer level 32 of 32/);
  assert.match(ev("document.getElementById('leftBody').textContent"), /Series of Tubes/);
  assert.deepEqual(errors, []);
});

test('the level card says only IP traffic counts, and tells a network selling circuits why (#635)', () => {
  const { ev, errors } = load();
  fresh(ev);
  ev("UI.left='goals';UI.leftOpen=true;renderAll()");
  const body = () => ev("document.getElementById('leftBody').textContent");
  assert.ok(body().includes(ev("tr('progress.peak_ip_traffic')")));
  assert.match(ev('LEVELS[1].req'), /IP/);
  const why = ev("tr('progress.only_ip_traffic_counts_toward')");
  assert.ok(!body().includes(why), 'no note without circuits');
  ev("S.biz.push({id:'k',type:'l2vpn',name:'Big Circuit',city:'fra',city2:'ams',bw:100,rate:10,reqs:[],mood:80,since:0,day:0,route:'normal'});renderAll()");
  assert.ok(body().includes(why));
  assert.deepEqual(errors, []);
});

})();

// ─── lifeline-mode ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Lifeline','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e12;S.lvl=LEVELS.length;ACT.buildPop({city:'ams'});S.links.push({id:'w1',a:'fra',b:'ams',kind:'wave',tier:0,km:450,mo:1,mult:1,cable:null,sub:false});compute()`);

test('Lifeline keeps the home POP: no action, sheet row or button can decommission it', () => {
  const { ev, dom, errors } = load();
  start(ev, ['lifeline']);
  ev("UI.decom=new Set(['fra']);ACT.decomGo()");
  assert.equal(ev("!!S.pops.fra"), true, 'the home POP survives a direct decommission');
  ev("ACT.decomOpen({city:'fra'})");
  assert.equal(ev('UI.decom.size'), 0, 'opening the sheet for home selects nothing');
  ev("ACT.decomToggle({city:'fra'})");
  assert.equal(ev('UI.decom.size'), 0, 'the home row cannot be ticked');
  const doc = dom.window.document;
  assert.equal(doc.querySelector('#modal [data-act="decomToggle"][data-args*="fra"]').disabled, true, 'the home checkbox is disabled');
  ev("UI.decom=new Set(['fra','ams']);ACT.decomGo()");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(Object.keys(S.pops).sort())')), ['fra'], 'the other POPs in the same pick still go');
  ev("closeModal();UI.sel='fra';UI.tab='links';renderPanel()");
  assert.equal(doc.querySelector('[data-act="decomOpen"][data-args*="fra"]'), null, 'the city panel has no decommission button for home');
  assert.deepEqual(errors, []);
});

test('Lifeline: a POP with no live path to home serves 0%, and service returns with the path', () => {
  const { ev, errors } = load();
  start(ev, ['lifeline']);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(R.untethered)')), {}, 'a linked POP is not cut off');
  ev("S.links=[];compute()");
  assert.equal(ev("R.untethered.ams"), 1);
  assert.equal(ev("sfOf(R,'ams')"), 0);
  assert.equal(ev("R.untethered.fra"), undefined, 'home itself is never cut off');
  ev("S.links.push({id:'w2',a:'fra',b:'ams',kind:'wave',tier:0,km:450,mo:1,mult:1,cable:null,sub:false});compute()");
  assert.equal(ev("R.untethered.ams"), undefined);
  ev("S.links.find(l=>l.id==='w2').cut=S.day+3;compute()");
  assert.equal(ev("sfOf(R,'ams')"), 0, 'a cut link isolates it too');
  ev("S.links.find(l=>l.id==='w2').cut=0;S.pops.fra.down=S.day+2;compute()");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(R.untethered)')), {}, 'a home that is itself down cuts no one off');
  assert.deepEqual(errors, []);
});

test('Without Lifeline, home can be decommissioned and a disconnected POP is not zeroed', () => {
  const { ev, errors } = load();
  start(ev, []);
  ev("S.links=[];compute()");
  assert.equal(ev('R.untethered'), undefined, 'other games carry no Lifeline results at all');
  assert.equal(ev("sfOf(R,'ams')"), 1, 'a disconnected POP is not zeroed');
  ev("UI.decom=new Set(['fra']);ACT.decomGo()");
  assert.equal(ev("!!S.pops.fra"), false);
  assert.deepEqual(errors, []);
});
})();

// ─── master-badge ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const MODS = ['autarky', 'lifeline', 'outcast', 'perseverance'];
const start = (ev, home, mods) => ev(`beginGame('Master','${home}',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip()`);
const earned = ev => ev("S.won=true;checkBadges();(S.ach||{}).master!==undefined");

test('Master of the Internet: Tier 1 from Sydney with all four named modes on', () => {
  const { ev, errors } = load();
  assert.equal(ev("BADGES.find(b=>b.id==='master').r"), 'l', 'legendary');
  start(ev, 'syd', MODS);
  assert.equal(ev("(S.ach||{}).master"), undefined, 'not before Tier 1');
  assert.equal(earned(ev), true);
  assert.deepEqual(errors, []);
});

})();

// ─── rules ─────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const start = (ev, o) => ev(`beginGame('Rule Testers','fra',${lit(o)});if(UI.pendGame)ACT.pitchSkip()`);

test('an old save without rules loads as On-call, a sandbox save as Sandbox', () => {
  const { ev, errors } = load();
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip()");
  const old = JSON.parse(ev('JSON.stringify(S)')); delete old.rules;
  ev(`S=migrate(JSON.parse(${lit(JSON.stringify(old))}))`);
  assert.equal(ev('rulePreset()'), 'oncall');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.rules)')), JSON.parse(ev("JSON.stringify(makeRules('oncall'))")));
  assert.equal(ev("rule('chaos')"), 'normal');
  assert.equal(ev('chaosMul()'), 1);
  old.mode = 'sandbox';
  ev(`S=migrate(JSON.parse(${lit(JSON.stringify(old))}))`);
  assert.equal(ev('rulePreset()'), 'sandbox');
  assert.equal(ev("rule('money')"), 'infinite');
  assert.deepEqual(errors, []);
});

test('rules survive save and load, and junk is repaired', () => {
  const { ev, errors } = load();
  start(ev, { mode: 'normal', preset: 'bgp' });
  assert.equal(ev('rulePreset()'), 'bgp');
  ev("const t=JSON.stringify(packSave(S));S=migrate(JSON.parse(t))");
  assert.equal(ev('rulePreset()'), 'bgp');
  assert.equal(ev("rule('chaos')"), 'spicy');
  ev("S.rules={preset:'freeze',chaos:'apocalypse',lead:42,market:'yes',mods:['ok',7,'<b>']};sanitize(S)");
  assert.equal(ev('rulePreset()'), 'freeze');
  assert.equal(ev("rule('chaos')"), 'calm', 'a bad value falls back to the preset');
  assert.equal(ev("rule('lead')"), 'quick');
  assert.equal(ev("rule('market')"), false);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.rules.mods)')), []);
  ev("S.rules={preset:'nope'};sanitize(S)");
  assert.equal(ev('rulePreset()'), 'oncall');
  ev("S.rules='hello';sanitize(S)");
  assert.equal(ev('rulePreset()'), 'oncall');
  // a scenario always runs on On-call, whatever was asked for
  ev("beginGame('X','nyc',{scn:SCN.find(s=>s.id==='spat'),preset:'freeze'})");
  assert.equal(ev('rulePreset()'), 'oncall');
  assert.deepEqual(errors, []);
});

test('the title in three steps: Build a network, a company, a level; Sandbox, Puzzles and Scenarios from Home, at 360 px', () => {
  const { ev, dom, errors } = load();
  const doc = dom.window.document;
  const q = (s) => doc.querySelector('#modal ' + s);
  ev('window.innerWidth=360;showTitle()');
  assert.ok(q('.tbuild') && q('.door[data-door=puzzle]') && q('.door[data-door=scn]') && q('.tsb'));
  assert.equal(q('.preset'), null, 'no rules on Home');
  q('.tbuild').click();
  assert.equal(doc.querySelectorAll('#modal .tco').length, 4);
  assert.ok(q('#homeSel'));
  assert.ok(q('.tco[data-co=global].on'), 'Global backbone by default');
  q('.tco[data-co=broker]').click();
  q('.tgo .b').click();
  assert.deepEqual([...doc.querySelectorAll('#modal .tlv')].map(b => b.dataset.lv), ['relaxed', 'normal', 'realistic', 'extreme', 'custom']);
  assert.ok(q('.tlv[data-lv=normal].on'), 'Normal, the classic game, is the default');
  assert.equal(q('#tCust').hidden, true, 'the challenge switches show only for Custom');
  assert.equal(q('.preset'), null, 'no pace buttons');
  q('.tlv[data-lv=realistic]').click();
  q('.tgo .b').click();
  if (ev('!!UI.pendGame')) ev('ACT.pitchSkip()');
  assert.deepEqual(JSON.parse(ev('JSON.stringify([S.rules.preset,S.rules.mods.slice().sort(),S.rules.level,S.charter,S.chartSet])')), ['oncall', ['geopolitics', 'optics', 'rivals'], 'realistic', 'broker', true]);
  assert.notEqual(ev("$('modal').className"), 'charter', 'no charter picker: the company was picked on the title');
  assert.match(ev("$('hAsn').textContent"), new RegExp(ev("DIFF.realistic.n")));
  assert.doesNotMatch(ev("$('hAsn').textContent"), /Rival ISPs/, 'a level is named, not its challenges');
  // The next game: the last company, home and level come back, so Build, Next, Start is three taps.
  ev('gameClear();showTitle()');
  q('.tbuild').click();
  assert.ok(q('.tco[data-co=broker].on'));
  q('.tgo .b').click();
  assert.ok(q('.tlv[data-lv=realistic].on'));
  // Custom keeps the pace of the level picked before it, with its switches filled in from that level.
  q('.tlv[data-lv=extreme]').click();
  q('.tlv[data-lv=custom]').click();
  assert.equal(q('#tCust').hidden, false);
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  assert.match(q('#tCustIntro').textContent, new RegExp(reEsc(ev('DIFF.extreme.n')) + '.*' + reEsc(ev('PRESETS.bgp.n'))));
  for (const m of ['perseverance', 'lifeline', 'autarky']) assert.equal(q(`[data-mode-id=${m}]`).getAttribute('aria-checked'), String(m !== 'autarky'), m);
  q('[data-mode-id=lifeline]').click();
  q('.tgo .b').click();
  assert.deepEqual(JSON.parse(ev('JSON.stringify([S.rules.preset,S.rules.mods.includes("lifeline"),S.rules.level])')), ['bgp', false, 'custom']);
  assert.match(ev("$('hAsn').textContent"), /BGP at 3 a\.m\./);
  // Normal is the classic game, named in the HUD.
  ev('gameClear();showTitle()');
  q('.tbuild').click();
  q('.tgo .b').click();
  assert.ok(q('.tlv[data-lv=custom].on'), 'Custom is remembered');
  q('.tlv[data-lv=normal]').click();
  assert.equal(q('#tCust').hidden, true);
  q('.tgo .b').click();
  assert.deepEqual(JSON.parse(ev('JSON.stringify([S.rules.preset,S.rules.mods,S.rules.level])')), ['oncall', [], 'normal']);
  assert.match(ev("$('hAsn').textContent"), new RegExp(ev("DIFF.normal.n")));
  // Sandbox is a small row on Home with its chaos; Scenarios opens its list.
  ev('gameClear();showTitle()');
  q('.tsb').click();
  q('.chs[data-chaos=spicy]').click();
  q('.tgo .b').click();
  assert.equal(ev('S.mode'), 'sandbox');
  assert.equal(ev("rule('chaos')"), 'spicy');
  ev('gameClear();showTitle()');
  q('.door[data-door=scn]').click();
  assert.match(doc.getElementById('modalCard').textContent, /Weekly challenge/);
  assert.deepEqual(errors, []);
});

test('a Hyperscaler picked on the title has no rival ISPs or Real economics at any level, and levels survive a save only when they match', () => {
  const { ev, errors } = load();
  ev("showTitle();ACT.titleStep({s:'co'});ACT.titleCo({k:'hyper'});ACT.titleStep({s:'lvl'});ACT.titleLv({l:'extreme'})");
  assert.equal(ev("!!document.querySelector('[data-mode-id=rivals]')"), false, 'no Rival ISPs switch for a cloud');
  assert.equal(ev("!!document.querySelector('[data-mode-id=economics]')"), false, 'nor Real economics');
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip()");
  assert.deepEqual(JSON.parse(ev('JSON.stringify([S.charter,S.rules.preset,S.rules.level,S.rules.mods.includes("rivals"),S.rv,!!S.hs])')), ['hyper', 'bgp', 'extreme', false, null, true]);
  ev('S=migrate(JSON.parse(JSON.stringify(S)))');
  assert.equal(ev('S.rules.level'), 'extreme', 'a matching level loads as it was');
  ev("S.rules.mods.push('economics');delete S.rules.level;compute()");
  assert.deepEqual(JSON.parse(ev("JSON.stringify([realEco(),!!R.txc,!!R.eve,txMul(),ruleTags().some(t=>t.includes(GAME_MOD_NAME.economics))])")), [false, false, false, 1, false], 'a cloud whose save has it plays the classic game');
  ev("S.rules.mods.pop();S.rules.level='extreme'");
  ev("const o=JSON.parse(JSON.stringify(S));o.rules.mods=['optics'];S=migrate(o)");
  assert.equal(ev('S.rules.level'), 'custom', 'a level that no longer matches its rules is Custom');
  ev("const o=JSON.parse(JSON.stringify(S));delete o.rules.level;S=migrate(o)");
  assert.equal(ev("'level' in S.rules"), false, 'old saves have no level');
  ev("const o=JSON.parse(JSON.stringify(S));o.rules.level='godmode';S=migrate(o)");
  assert.equal(ev("'level' in S.rules"), false);
  assert.deepEqual(errors, []);
});

test('Sandbox lays its own subsea cable without being Tier 1, and passes the level gates', () => {
  const { ev, errors } = load();
  start(ev, { mode: 'sandbox' });
  assert.equal(ev('gatesOpen()'), true);
  assert.equal(ev('S.won'), false);
  assert.equal(ev('lvl()'), ev('LEVELS.length'));
  ev("ACT.buildPop({city:'lon'});ACT.buildPop({city:'nyc'});compute()");
  assert.equal(ev("ownCabWhy('lon','nyc')"), '');
  ev("UI.lmode='df';UI.via=null;openLinkModal('lon','nyc');ACT.ownCab()");
  assert.match(ev("document.getElementById('modalCard').textContent"), /frankly rude amount of money/);
  ev('ACT.orderCable()');
  assert.ok(ev("S.links.some(l=>l.own&&l.sub)"), 'the cable is being laid');
  // and the normal game still says Tier 1 only
  start(ev, { mode: 'normal' });
  assert.match(ev("ownCabWhy('lon','nyc')"), /Tier 1/);
  assert.equal(ev('lvl()'), 1);
  assert.deepEqual(errors, []);
});

test('chaos stretches spicy outages and leaves On-call ones alone', () => {
  const { ev, errors } = load();
  start(ev, { mode: 'normal', preset: 'bgp' });
  ev("S.day=10;S.pops.fra.down=12;addInc({type:'crash',ref:'fra',until:12,msg:'x',cost:0})");
  assert.equal(ev('S.inc[0].until'), 13);
  assert.equal(ev('S.pops.fra.down'), 13, 'what it holds down lasts as long');
  start(ev, { mode: 'normal' });
  ev("S.day=10;S.pops.fra.down=12;addInc({type:'crash',ref:'fra',until:12,msg:'x',cost:0})");
  assert.equal(ev('S.inc[0].until'), 12);
  assert.deepEqual(errors, []);
});

test('quick lead times: PNIs, dark fiber and own builds arrive in days (#151)', () => {
  const { ev, errors } = load();
  start(ev, { mode: 'normal', preset: 'freeze' });
  ev("S.cash=1e9;S.lvl=4;R.demTo.nfx=1e4;ACT.pni({city:'fra',net:'nfx',tier:1})");
  const p = JSON.parse(ev("JSON.stringify(S.pni.find(x=>x.net==='nfx'))"));
  assert.ok(p && p.ready - ev('S.day') <= 37, `PNI in days (${p && p.ready - ev('S.day')})`);
  assert.ok(ev('dfBuildDays(500)') <= 40);
  assert.equal(ev('leadDays(30)'), 3);
  // On-call: as quoted
  start(ev, { mode: 'normal' });
  assert.equal(ev('leadDays(30)'), 30);
  assert.equal(ev('dfBuildDays(500)'), 245);
  assert.deepEqual(errors, []);
});

test('Change Freeze: no hardware market, no sold-out routes', () => {
  const { ev, errors } = load();
  start(ev, { mode: 'normal', preset: 'freeze' });
  ev("S.cash=1e9;ACT.buyIx({city:'fra',tier:1,signed:true})");
  ev('S.day=2000');
  assert.equal(ev("hwMul('rt')"), 1, 'no inflation');
  assert.equal(ev("hwCard()"), '');
  assert.equal(ev("[0,1,2,3,4,5,6].some(t=>CITIES.slice(0,60).some(c=>soldOut('fra',c.id,t)))"), false);
  start(ev, { mode: 'normal' });
  ev('S.day=2000');
  assert.ok(ev("hwMul('rt')") > 1, 'On-call keeps the market');
  assert.deepEqual(errors, []);
});

test('no clock: dayTick advances no days, sends no bills, and the speed buttons hide', () => {
  const { ev, errors } = load();
  start(ev, { mode: 'normal' });
  ev("S.rules=makeRules('puzzle');S.mode='puzzle';const c=S.cash;window.__c=c;for(let i=0;i<50;i++)dayTick();renderHUD()");
  assert.equal(ev('S.day'), 0);
  assert.equal(ev('S.cash'), ev('__c'));
  assert.equal(ev("document.getElementById('sp1').hidden"), true);
  ev("ACT.speed({v:4})");
  assert.notEqual(ev('UI.speed'), 4);
  ev("window.innerWidth=360;renderTabbar()");
  assert.equal(ev("!!document.querySelector('#tabbar [data-act=phonePlay]')"), false);
  assert.deepEqual(errors, []);
});

})();

// ─── rules-locked ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The rules follow from the mode when a save loads: an edited or imported save cannot change them (2.0).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

test('a loaded save gets the rules of its mode, whatever its rules say', () => {
  const { ev, errors } = load();
  ev("beginGame('T','fra',{mode:'normal'});if(UI.pendGame)ACT.pitchSkip()");
  const base = JSON.parse(ev('JSON.stringify(packSave(S))'));
  const loadAs = (mut) => { const s = JSON.parse(JSON.stringify(base)); mut(s); ev(`S=migrate(JSON.parse(${lit(JSON.stringify(s))}))`); return JSON.parse(ev('JSON.stringify(S.rules)')); };
  const preset = (p, o) => JSON.parse(ev(`JSON.stringify(makeRules('${p}'${o ? ',' + lit(o) : ''}))`));
  // Normal games keep one of the three Normal presets, with nothing changed.
  for (const p of ['freeze', 'oncall', 'bgp']) assert.deepEqual(loadAs(s => { s.rules = { preset: p }; }), preset(p));
  assert.deepEqual(loadAs(s => { s.rules = { preset: 'oncall', money: 'infinite', gates: 'open', chaos: 'none', lead: 'quick' }; }), preset('oncall'), 'no free money or open gates in On-call');
  assert.deepEqual(loadAs(s => { s.rules = { preset: 'freeze', clock: false }; }), preset('freeze'), 'the clock always runs');
  assert.deepEqual(loadAs(s => { s.rules = { preset: 'puzzle' }; }), preset('oncall'), 'no puzzle rules (clock off for ever) in a Normal game');
  assert.deepEqual(loadAs(s => { s.rules = { preset: 'sandbox' }; }), preset('oncall'), 'no sandbox powers without the sandbox tag');
  assert.deepEqual(loadAs(s => { delete s.rules; }), preset('oncall'), 'a save from before 2.0 is On-call');
  // Sandboxes keep only their chaos.
  assert.deepEqual(loadAs(s => { s.mode = 'sandbox'; s.rules = { preset: 'sandbox', chaos: 'spicy', clock: false, money: 'normal' }; }), preset('sandbox', { chaos: 'spicy' }));
  assert.deepEqual(loadAs(s => { s.mode = 'sandbox'; s.rules = { preset: 'bgp' }; }), preset('sandbox'));
  // Scenarios and the weekly run on On-call.
  const scn = { id: 'pac', rules: {}, days: 1095, name: 'x', mods: [] };
  for (const r of [{ preset: 'bgp' }, { preset: 'oncall', chaos: 'none' }, { preset: 'sandbox' }, { preset: 'freeze' }])
    assert.deepEqual(loadAs(s => { s.mode = 'scenario'; s.scn = scn; s.rules = r; }), preset('oncall'), JSON.stringify(r));
  assert.deepEqual(loadAs(s => { s.mode = 'scenario'; s.scn = { ...scn, id: 'weekly', key: '2026-W44' }; s.rules = { preset: 'freeze' }; }), preset('oncall'), 'the weekly too');
  assert.deepEqual(errors, []);
});

test('a save that claims to be a puzzle loads as a Normal On-call game with the clock running', () => {
  const { ev, errors } = load();
  ev("beginGame('T','fra',{mode:'normal'});if(UI.pendGame)ACT.pitchSkip()");
  const s = JSON.parse(ev('JSON.stringify(packSave(S))'));
  s.mode = 'puzzle'; s.rules = { preset: 'puzzle' };
  ev(`S=migrate(JSON.parse(${lit(JSON.stringify(s))}));UI.started=true;compute()`);
  assert.equal(ev('S.mode'), 'normal');
  assert.equal(ev('pzOn()'), false);
  assert.equal(ev("rule('clock')"), true);
  ev('for(let i=0;i<3;i++)dayTick()');
  assert.equal(ev('S.day'), 3, 'days pass');
  ev(`UI.importing=JSON.parse(${lit(JSON.stringify(s))});ACT.importGo()`);
  assert.equal(ev('S.mode'), 'normal');
  assert.equal(ev('rulePreset()'), 'oncall');
  assert.deepEqual(errors, []);
});
})();

// ─── traffic-badges ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Traffic badges: the rate ladder (1 Tbps, 10 Tbps, then the old 100 Tbps and 1 Pbps) and the odometer, S.vol, the
// petabytes carried in a game, with badges at 1 PB, 100 PB, 1 EB and 1 ZB.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e9;S.nextFail=1e9;S.nextEvent=1e9;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});compute()";

test('every day adds a day of what was served: 1 Gbps for a day is 10.8 TB', () => {
  const { ev, errors } = load();
  ev(start);
  assert.equal(ev('S.vol'), 0, 'a new game starts at zero');
  // What a day adds, from the day's own served traffic, whatever it is.
  const r = JSON.parse(ev('(()=>{const out=[];for(let i=0;i<20;i++){const v0=S.vol;dayTick();out.push({add:S.vol-v0,srv:R.served});}return JSON.stringify(out);})()'));
  for (const x of r) assert.ok(Math.abs(x.add - x.srv * 0.0108) < 1e-9, `${x.add} PB for ${x.srv} Gbps`);
  assert.ok(r.some((x) => x.srv > 0), 'some traffic flowed');
  assert.equal(ev('fmtVol(0.0108)'), '11 TB');
  assert.equal(ev('fmtVol(1)'), '1.0 PB');
  assert.equal(ev('fmtVol(1500)'), '1.50 EB');
  assert.equal(ev('fmtVol(2e6)'), '2.00 ZB');
  assert.deepEqual(errors, []);
});

test('the ladders: each badge at its line, not before', () => {
  const { ev, errors } = load();
  ev(start);
  const got = () => JSON.parse(ev("JSON.stringify(['tera','tera10','peta','petabit','vol_pb','vol_100pb','vol_eb','vol_zb'].filter(k=>S.ach&&S.ach[k]!==undefined))"));
  const at = (served, vol) => { ev(`R.served=${served};S.vol=${vol};checkBadges()`); return got(); };
  assert.deepEqual(at(999, 0.99), []);
  assert.deepEqual(at(1000, 1), ['tera', 'vol_pb']);
  assert.deepEqual(at(9999, 99.9), ['tera', 'vol_pb']);
  assert.deepEqual(at(10000, 100), ['tera', 'tera10', 'vol_pb', 'vol_100pb']);
  assert.deepEqual(at(10000, 1000), ['tera', 'tera10', 'vol_pb', 'vol_100pb', 'vol_eb']);
  assert.deepEqual(at(1e6, 1e6), ['tera', 'tera10', 'peta', 'petabit', 'vol_pb', 'vol_100pb', 'vol_eb', 'vol_zb']);
  assert.deepEqual(errors, []);
});

test('saves: kept, repaired, and an old save starts from the history it still holds', () => {
  const { ev, errors } = load();
  ev(start);
  ev('S.vol=42;S.hist=[{d:1,srv:1000},{d:2,srv:2000}]');
  const s = JSON.parse(ev('JSON.stringify(packSave(S))'));
  const fix = (x) => JSON.parse(ev(`JSON.stringify(sanitize(JSON.parse(${JSON.stringify(JSON.stringify(x))})).vol)`));
  assert.equal(fix(s), 42);
  for (const bad of [-5, 'lots', null, Infinity]) assert.ok(Math.abs(fix({ ...s, vol: bad }) - 3000 * 0.0108) < 1e-9, `${bad} is rebuilt from the history`);
  delete s.vol;
  assert.ok(Math.abs(fix(s) - 3000 * 0.0108) < 1e-9, 'a save from before the odometer: 3,000 Gbps-days of history');
  s.hist = [{ d: 1, srv: 'x' }, { d: 2, srv: -1 }, null];
  assert.equal(fix(s), 0, 'junk history counts for nothing');
  assert.deepEqual(errors, []);
});
})();

// ─── autarky-islands ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Islands','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e12;S.lvl=LEVELS.length`);
// 150 days of offers to a network in Frankfurt and Cairo, many a day: how many touch Cairo alone, and how many join it to another city.
const cairoOffers = ev => JSON.parse(ev(`(()=>{ACT.buildPop({city:'cai'});S.nextFail=S.nextEvent=1e9;const sp=spawnOffer;spawnOffer=()=>{for(let i=0;i<20;i++)sp();};
  const c=compute;compute=()=>{};let alone=0,joined=0;for(let i=0;i<150;i++){S.offers=[];S.day++;dayTick();for(const o of S.offers){const cs=bCities(o);if(cs.includes('cai'))cs.length>1?joined++:alone++;}}
  compute=c;spawnOffer=sp;return JSON.stringify({alone,joined});})()`));

test('Autarky: a city nothing can ever link to gets no offers joining it, an honest reason, and is no Lifeline home (#553)', () => {
  const { ev, dom, errors } = load();
  const doc = dom.window.document;
  start(ev, ['autarky', 'geopolitics']);
  // The helper's claim holds: no dark fiber to or from these cities, and no cable of your own lands there.
  assert.deepEqual(JSON.parse(ev("JSON.stringify(['cai','pek','fra','hkg'].map(c=>isleOf(c)))")), ['gate', 'cn', '', '']);
  assert.equal(ev("Object.keys(CITY).filter(c=>isleOf(c)).every(c=>Object.keys(CITY).every(x=>x===c||!dfAllowed(c,x)&&(!seaCab(c,x)||!!ownCabWhy(c,x))))"), true);
  for (const [a, b] of [['fra', 'cai'], ['fra', 'pek'], ['thr', 'bnd']]) {
    const why = ev(`dfNoWhy('${a}','${b}')`);
    assert.match(why, /Nothing can ever link to/, `${a}–${b}`);
    assert.doesNotMatch(why, /Lease a wave/);
  }
  assert.match(ev("ownCabWhy('mrs','cai')||''"), /Nothing can ever link to Cairo/);
  ev("openLinkModal('fra','cai')");
  assert.match(doc.getElementById('modal').textContent, /Nothing can ever link to Cairo/);
  ev('closeModal()');
  const panel = ev("cityPanel('cai')");
  assert.match(panel, /Nothing can ever link to Cairo/);
  assert.doesNotMatch(panel, /bought from the state gateway/);

  // Offers: none joins Cairo to another city; Cairo's own customers still call.
  const isl = cairoOffers(ev);
  assert.equal(isl.joined, 0);
  assert.ok(isl.alone > 0, 'offers for Cairo alone stay');
  // Without Autarky nothing changes: offers still join Cairo to other cities, and the texts are as before.
  start(ev, ['geopolitics']);
  assert.equal(ev("isleOf('cai')"), '');
  assert.match(ev("dfNoWhy('fra','cai')"), /Lease a wave instead/);
  assert.ok(cairoOffers(ev).joined > 0);

  // The title: Cairo stays a home until Geopolitics, Autarky and Lifeline are all on; then the step says why it moved.
  ev("gameClear();UI.mods=[];UI.mode='normal';showTitle();ACT.titleStep({s:'co'});ACT.pickStart({city:'cai'});ACT.titleStep({s:'lvl'});ACT.titleLv({l:'normal'});ACT.titleLv({l:'custom'})");
  assert.equal(ev('UI.startCity'), 'cai');
  for (const m of ['geopolitics', 'autarky']) doc.querySelector(`[data-mode-id=${m}]`).click();
  assert.equal(ev('UI.startCity'), 'cai', 'without Lifeline a lone home in Cairo still works');
  doc.querySelector('[data-mode-id=lifeline]').click();
  assert.equal(ev('UI.startCity'), 'fra');
  assert.match(doc.getElementById('tSum').textContent, /Cairo can't be your home/);
  ev("ACT.titleStep({s:'co'})");
  assert.equal(doc.querySelector('#homeSel option[value=cai]'), null);
  ev("ACT.pickStart({city:'cai'})");
  assert.equal(ev('UI.startCity'), 'fra');
  ev("ACT.titleStep({s:'lvl'})");
  doc.querySelector('[data-mode-id=lifeline]').click();
  ev("ACT.titleStep({s:'co'})");
  assert.ok(doc.querySelector('#homeSel option[value=cai]'), 'Cairo is back without Lifeline');
  assert.deepEqual(errors, []);
});
})();

// ─── lifeline-sales ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Home in Frankfurt and a POP in Amsterdam with no link: under Lifeline, Amsterdam is cut off from home (#556).
const start = (ev, mods) => ev(`beginGame('Lifeline','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e12;S.lvl=LEVELS.length;ACT.buildPop({city:'ams'});S.links=[];compute()`);
// 300 quiet days (no outage takes home down), each starting with no offers so new ones keep coming: how many came for each city.
const days = (ev) => JSON.parse(ev("(()=>{const n={};for(let i=0;i<300;i++){S.offers=[];S.biz=[];S.cash=1e12;S.nextFail=S.nextEvent=S.day+99;dayTick();for(const o of S.offers)for(const c of bCities(o))n[c]=(n[c]||0)+1;}return JSON.stringify(n);})()"));
const offer = "S.offers=[{id:'o556',city:'ams',city2:null,name:'Stroopwafel Hosting',type:'dia',bw:1,rate:100,reqs:[],exp:S.day+40}];S.biz=[]";

test('Lifeline: no new offer comes for a POP cut off from home, and accepting an old one is refused', () => {
  const { ev, dom, errors } = load();
  start(ev, ['lifeline']);
  assert.equal(ev("R.untethered.ams"), 1);
  const n = days(ev);
  assert.ok((n.fra || 0) > 3, `offers still come for home (${JSON.stringify(n)})`);
  assert.equal(n.ams || 0, 0, 'none for the cut-off POP');
  ev(`${offer};ACT.accept({id:'o556'})`);
  assert.equal(ev("S.biz.length"), 0, 'not signed');
  assert.equal(ev("S.offers.length"), 1, 'the offer stays open');
  assert.deepEqual(JSON.parse(ev("JSON.stringify(cachePlan('ams'))")), [], 'no cache advice there');
  assert.equal(ev("opsPops('caches').includes('ams')"), false, 'the intern plans nothing there');
  ev("S.links.push({id:'w2',a:'fra',b:'ams',kind:'wave',tier:0,km:450,mo:1,mult:1,cable:null,sub:false,ready:S.day+9});S.links[0].cut=S.day+9;compute();UI.sel={type:'city',id:'ams'};UI.tab='cust';renderPanel()");
  assert.match(dom.window.document.getElementById('panel').textContent, /Frankfurt, 3\d\d km away/, 'the city panel names the way back');
  ev("S.links[0].cut=0;delete S.links[0].ready;compute();ACT.accept({id:'o556'})");
  assert.equal(ev("S.biz.length"), 1, 'signed once the path to home is back');
  assert.deepEqual(errors, []);
});

test('Without Lifeline, offers still come for a POP with no path to home, and sign', () => {
  const { ev, errors } = load();
  start(ev, []);
  assert.ok((days(ev).ams || 0) > 0);
  ev(`${offer};ACT.accept({id:'o556'})`);
  assert.equal(ev("S.biz.length"), 1);
  assert.deepEqual(errors, []);
});
})();

// ─── autarky-no-leases ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// #554: under Autarky the game offers nothing Autarky forbids; without it everything stays as it was.
test('Autarky offers nothing it forbids: no circuit button, no Leased lines tab, the right reason for spectrum rent', () => {
  for (const aut of [true, false]) {
    const { ev, dom, errors } = load();
    const mods = JSON.stringify(aut ? ['autarky', 'optics'] : ['optics']);
    ev(`beginGame('Autarky','fra',{mode:'normal',preset:'oncall',rules:{mods:${mods}}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e12;S.lvl=LEVELS.length`);
    const doc = dom.window.document, say = aut ? 'with Autarky' : 'without Autarky';
    // London from a Frankfurt start: an IX and a fabric, no POP of yours.
    assert.equal(ev("!!ixName('lon')&&FABS.some(f=>f.cities.includes('lon'))&&!S.pops.lon"), true);
    const city = ev("cityPanel('lon')");
    assert.equal(/data-act="openVxc"/.test(city), !aut, `the remote peering button ${say}`);

    ev('ACT.dash()');
    const tabs = () => [...doc.querySelectorAll('#dashCard .dtabs [data-act="dashTab"]')].map(b => JSON.parse(b.dataset.args).k);
    assert.equal(tabs().includes('lease'), !aut, `the Leased lines tab ${say}`);
    ev("ACT.dashTab({k:'lease'})");
    assert.equal(ev("UI.dtab||'overview'"), aut ? 'overview' : 'lease', `the tab's action ${say}`);
    ev("UI.dtab='lease';renderDash()");
    assert.equal(ev('UI.dtab'), aut ? 'overview' : 'lease', `a stale tab falls back ${say}`);
    assert.equal(ev("FIND_GO.some(g=>g.id==='d-lease'&&(!g.ok||g.ok()))"), !aut, `Find offers Leased lines ${say}`);

    if (aut) assert.equal(ev("rsWhy('fra','ams')"), ev("tr('spectrum.autarky_no_renting')"), 'spectrum rent names Autarky');
    else assert.equal(ev("rsWhy('fra','ams')"), '', 'spectrum can be rented without Autarky');
    assert.deepEqual(errors, []);
  }
});
})();

// ─── geopolitics-floors ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #557: under Geopolitics a frozen border closes the cable between too, so no offer gets a latency ceiling only that
// cable could meet; and money hurries the factory, never the survey and permits in contested waters.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Diplomats','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e12;S.lvl=LEVELS.length;S.day=200;S.nextFail=S.nextEvent=1e8;UI.via=''`);
const own = "S.links=[{id:'own',a:'mrs',b:'bom',kind:'df',own:true,sub:true,sys:'roadm',km:8000,ch:[],day:200,ready:900,cut:0,mo:1}];";

test('#557 Geopolitics: a frozen border closes the cable between too, and money cannot hurry a survey in contested waters', () => {
  const { ev, dom, errors } = load();
  start(ev, []);
  const plain = ev("latFloor('khi','bom')"), plainMin = ev(own + 'prepMin(S.links[0])');
  start(ev, ['geopolitics']);
  assert.ok(ev("latFloor('khi','bom')") > plain + 5, 'Karachi–Mumbai goes round through a third country, not over the direct cable');
  ev("LATF.clear();LATW=null;for(let i=0;i<5000&&!LATF.has('bom');i++)latWarm(1)");
  assert.ok(ev("latFloor('bom','khi')") > plain + 5, 'floors worked out ahead in idle frames follow the same rule');
  const survey = ev("geoSurveyDays('mrs','bom')");
  assert.ok(survey > 0, 'Marseille–Mumbai runs through the Red Sea');
  ev(own + "ACT.seaRush({id:'own',all:1})");
  assert.equal(ev('layStart(S.links[0])'), 200 + plainMin + survey, 'all the money in the world still waits for the permits');
  ev("S.links[0].ready=900;UI.sel={type:'link',id:'own'};renderPanel()");
  assert.ok(dom.window.document.querySelector('#panelBody').textContent.includes(ev(`tr('cable_ships.n_of_those_days_are_the',{n:${survey}})`)), 'the panel says which days money cannot buy');
  start(ev, []);
  assert.equal(ev("latFloor('khi','bom')"), plain, 'a normal game gets its old floor back');
  assert.equal(ev(own + 'prepMin(S.links[0])'), plainMin, 'and its old rush floor');
  assert.deepEqual(errors, []);
});
})();

// ─── challenge-help ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Helpful','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip()`);
// Each topic a challenge touches: its heading, its text without challenges, and the challenges that change it.
const TOPICS = [
  ["tr('help.ix_internet_exchange')", 'help.a_shared_switch_in_a_city', 'outcast'],
  ["tr('common.peering_policy')", 'help.every_ix_port_brings_requests', 'outcast'],
  ["'DE-KICKS'", 'help.the_group_behind_several_big', 'outcast'],
  ["tr('common.lags')", 'help.out_of_port_speed_bundle_up', 'outcast'],
  ["tr('common.remote_peering')", 'help.reach_an_ix_over_a_fabric', 'autarky outcast'],
  ["tr('common.nni_fabrics')", 'help.megapork_pocketfabric_and', 'autarky outcast'],
  ["tr('common.waves')", 'help.your_fiber_links_are_leased_waves', 'autarky'],
  ["tr('common.dark_fiber')", 'help.lease_an_iru_or_build_your', 'autarky'],
  ["tr('common.subsea_cables')", 'help.subsea_waves_can_only_follow_cable', 'autarky'],
  ["tr('common.wave_markets')", 'help.what_a_wave_costs_depends_on', 'autarky'],
  ["tr('common.failures')", 'help.things_break_all_the_time_fiber', 'perseverance'],
];
const help = ev => new Map(JSON.parse(ev('JSON.stringify(HELP_G())')));

test('Help only explains what this game allows: each challenge names itself on the topics it changes, a plain game reads as before (#558)', () => {
  const { ev, errors } = load();
  start(ev, []);
  const plain = help(ev), heads = TOPICS.map(([h]) => ev(h));
  for (const [h, label] of TOPICS) assert.equal(plain.get(ev(h)), ev(`tr('${label}')`), `${label}: unchanged without challenges`);
  for (const mod of ['autarky', 'outcast', 'perseverance']) {
    start(ev, [mod]);
    const got = help(ev), note = ev(`tr('help.challenge_note',{mode:tr('title.${mod}_mode'),t:''})`).trim();
    assert.deepEqual([...got.keys()], [...plain.keys()], `${mod}: the same topics, in the same order`);
    for (const [h, label, by] of TOPICS) {
      const t = got.get(ev(h));
      if (!by.split(' ').includes(mod)) { assert.equal(t, plain.get(ev(h)), `${label}: untouched by ${mod}`); continue; }
      assert.ok(t.includes(note), `${label}: names ${mod}`);
      assert.notEqual(t, plain.get(ev(h)), `${label}: changed by ${mod}`);
    }
    for (const [h, t] of got) if (!heads.includes(h)) assert.equal(t, plain.get(h), `${h}: no other topic changes under ${mod}`);
  }
  assert.ok(!help(ev).get(ev("tr('common.failures')")).includes(ev("tr('help.things_break_all_the_time_fiber')")), 'Perseverance: no paying to rush repairs');
  assert.deepEqual(errors, []);
});
})();

// ─── start-stats ─────────────────────────────────────────────────────────────
(() => {
// Every started game sends its mode, and a classic game its whole combination once the charter is signed, from fixed
// names only (stats.seriesoftub.es counts events by name).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const sent = (ev) => JSON.parse(ev('JSON.stringify(window.__sent)'));
const arm = (ev) => ev("ANALYTICS.host='https://stats.test';window.__sent=[];window.ridiculytics=n=>window.__sent.push(n)");

test('a classic game sends its preset and modifiers at start and the combination at the charter', (t) => {
  const { ev, dom, errors } = load();
  t.after(() => dom.window.close());
  arm(ev);
  ev("beginGame('Stats','fra',{mode:'normal',preset:'bgp',rules:{mods:['rivals','optics'],chaos:'calm'},fed:null});if(UI.pendGame)ACT.pitchSkip()");
  let s = sent(ev);
  for (const n of ['game_new', 'start_classic', 'preset_bgp', 'mod_optics', 'mod_rivals']) assert.ok(s.includes(n), n);
  assert.ok(!s.some(n => n.startsWith('combo_')), 'the combination waits for the charter');
  ev("ACT.charter({k:'broker'})");
  s = sent(ev);
  assert.ok(s.includes('start_broker'));
  assert.ok(s.includes('combo_broker.bgp.or.mp.x'), s.join(' '));
  assert.ok(!s.some(n => n.startsWith('level_')), 'no level without the title');
  assert.deepEqual(errors, []);
});

test('a game started from the title sends its level once, and its company with it', (t) => {
  const { ev, dom, errors } = load();
  t.after(() => dom.window.close());
  arm(ev);
  ev("showTitle();ACT.titleStep({s:'co'});ACT.titleCo({k:'boutique'});ACT.titleStep({s:'lvl'});ACT.titleLv({l:'extreme'});ACT.start({});if(UI.pendGame)ACT.pitchSkip()");
  const s = sent(ev);
  assert.equal(s.filter(n => n.startsWith('level_')).join(), 'level_extreme');
  assert.ok(s.includes('start_boutique') && s.includes('combo_boutique.bgp.glopr'), s.join(' '));
  assert.deepEqual(errors, []);
});

test('sandbox, scenarios and puzzles send their own mode, and names stay within the fixed set', (t) => {
  const { ev, dom, errors } = load();
  t.after(() => dom.window.close());
  arm(ev);
  ev("beginGame('Sb','fra',{mode:'sandbox',rules:{chaos:'spicy'}});if(UI.pendGame)ACT.pitchSkip()");
  ev("ACT.startScn({id:SCN[0].id})");
  ev("pzBegin(PZ[0]);pzBegin(pzWeekly())");
  const s = sent(ev);
  for (const n of ['start_sandbox', 'combo_sandbox.spicy', 'start_scenario', 'start_puzzle', 'start_weekly_puzzle']) assert.ok(s.includes(n), n);
  assert.ok(s.every(n => /^[a-z0-9_.\-]{1,64}$/.test(n)), s.join(' '));
  assert.deepEqual(errors, []);
});
})();
