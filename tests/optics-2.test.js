// Dark fiber, optics, routers and ports, and the capacity market (Lambda Bazaar). (part 2 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── bazaar-presets ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Lambda Bazaar's quick setups (Products tab): the one that matches how the broker sells is the highlighted one, and
// none is when the products were set by hand (#520).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('#520 the highlighted quick setup follows the one chosen', () => {
  const { ev, errors } = load();
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e9;S.lvl=6;S.offers=[];S.biz=[];S.inc=[]");
  ev(`for(const c of ['fra','ams'])if(!S.pops[c])ACT.buildPop({city:c});closeModal();
    S.links.push({id:'f',a:'fra',b:'ams',kind:'df',own:true,sys:'cl',ch:Array(8).fill('tp16'),km:Math.round(kmBetween('fra','ams')*1.05),ready:0,day:0,cut:0,mo:100,trench:'own:f',pairs:1});compute();`);
  const lit = () => JSON.parse(ev(`JSON.stringify([...$('modalCard').querySelectorAll('.bz-pre')].filter(b=>b.classList.contains('on')).map(b=>JSON.parse(b.dataset.args).v))`));
  const pressed = () => JSON.parse(ev(`JSON.stringify([...$('modalCard').querySelectorAll('.bz-pre')].map(b=>b.getAttribute('aria-pressed')))`));
  ev("ACT.marketOpen({t:'prod'})");
  assert.deepEqual(lit(), ['stop'], 'nothing sold yet: Stop selling is the setup in use');
  for (const v of ['all', 'careful', 'stop', 'careful']) {
    ev(`ACT.mktPreset({v:'${v}'})`);
    assert.deepEqual(lit(), [v], `after ${v}`);
    assert.deepEqual(pressed(), ['all', 'careful', 'stop'].map(x => String(x === v)));
  }
  // One product changed by hand: no quick setup describes it any more.
  ev("ACT.mktCfg({p:'spec',k:'floor',v:60})");
  assert.deepEqual(lit(), []);
  assert.deepEqual(errors, []);
});
})();

// ─── capacity-deals ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})";
// Jump to a conference's day and run just the conference part of the daily tick.
const confAt = (ev, find) => ev(`(()=>{const cf=CONFS.find(${find});const d=confDay(cf,0);S.day=d;confTick(d);return d;})()`);

test('#168 a capacity conference brings big deals you can sign before you build', () => {
  const { ev, dom, errors } = load();
  ev(start);
  const key = ev("confKey(CONFS.find(c=>c.n==='Capacity Europe'),0)");
  ev("S.day=confDay(CONFS.find(c=>c.n==='Capacity Europe'),0)-20;S.lvl=1");
  ev(`ACT.confGo({key:'${key}'})`);
  assert.equal(ev(`S.confReg['${key}']||null`), null, 'needs customer level 3');
  ev(`S.lvl=3;ACT.confGo({key:'${key}'})`);
  assert.equal(ev(`S.confReg['${key}']`), true);
  const d = confAt(ev, "c=>c.n==='Capacity Europe'");
  assert.ok(ev('S.capDeal&&S.capDeal.at') > d);
  ev('S.offers=[];S.day=S.capDeal.at;capDealTick(S.day)');
  const offers = JSON.parse(ev("JSON.stringify(S.offers)"));
  assert.ok(offers.length >= 2, 'several carriers call');
  assert.ok(offers.every(o => ev(`!!BIZ_T['${o.type}'].cap`) && o.win >= 180), 'long delivery windows');
  ev("ACT.leftTab({t:'deals'});renderAll()");
  assert.match(dom.window.document.body.innerHTML, /deliver within \d+ days of signing/);

  // Sign one with no POPs on the route yet: it waits and pays nothing.
  ev("S.offers=[capOffer('chi','ash','capfib',()=>'Test Fiber Co.')];window.__o=S.offers[0].id;ACT.accept({id:__o})");
  assert.ok(ev("S.biz.some(b=>b.id===__o&&capPend(b))"), 'signed and pending');
  // Even with the fiber in place, a deal pays nothing until it is handed over.
  ev("S.biz.find(b=>b.id===__o).link='tmp';S.links.push({id:'tmp',a:'chi',b:'ash',kind:'df',own:true,km:950,sys:'roadm',ch:[],ready:0,mo:500,day:0,cut:0});compute()");
  const rev = ev('R.revMo');
  ev("S.biz.find(b=>b.id===__o).live=true;compute()");
  assert.ok(ev('R.revMo') > rev, 'it only pays once live');
  ev("const b=S.biz.find(b=>b.id===__o);b.live=false;delete b.link;S.links=S.links.filter(l=>l.id!=='tmp');compute()");
  ev("ACT.custOpen({});renderAll()");
  assert.match(dom.window.document.body.innerHTML, /Build your own fiber between Chicago and/);

  // Build the fiber and it is handed over.
  ev("S.links.push({id:'own1',a:'ash',b:'chi',kind:'df',own:true,km:950,sys:'roadm',ch:[],ready:0,mo:500,day:0,cut:0});dayTick()");
  assert.ok(ev("S.biz.find(b=>b.id===__o).live"), 'delivered on the next day');
  assert.equal(ev("S.biz.find(b=>b.id===__o).link"), 'own1');
  assert.equal(ev("pairFree(S.links.find(l=>l.id==='own1'))"), false, 'the trench is sold');
  assert.equal(ev("pairFree(S.links.find(l=>l.id==='own1'),fiberUse())"), false, 'also with the per-day lookups');
  assert.equal(ev("fiberOk(S.biz.find(b=>b.id===__o),linkIds())"), true);
  assert.deepEqual(errors, []);
});

test('#168 saves keep sponsorships and pending deals, and old saves still load', () => {
  const { ev, errors } = load();
  ev(start);
  ev("S.offers=[capOffer('lon','fra','capw',()=>'Wave Co.')];window.__o=S.offers[0].id;ACT.accept({id:__o})");
  ev("S.confReg={'RIPE@ams@0':'sp','NANOG@chi@0':true,'x':'junk'};S.conf={until:S.day+5,reg:'EU',name:'RIPE',sp:true};S.capDeal={at:S.day+3,c:'lon'}");
  ev("window.__t=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev("__t.confReg['RIPE@ams@0']"), 'sp');
  assert.equal(ev("__t.confReg['x']"), true);
  assert.equal(ev('__t.conf.sp'), true);
  assert.equal(ev('__t.capDeal.c'), 'lon');
  assert.ok(ev("__t.biz.some(b=>b.id===__o&&b.due>0&&!b.live)"), 'the pending deal survives');
  ev("const s=JSON.parse(JSON.stringify(S));delete s.capDeal;delete s.conf;s.capDeal={at:'x',c:'nowhere'};window.__t=migrate(s)");
  assert.equal(ev('__t.capDeal'), null, 'bad data is dropped');
  ev("const s=JSON.parse(JSON.stringify(S));delete s.capDeal;s.biz=s.biz.filter(b=>!BIZ_T[b.type].cap);window.__t=migrate(s)");
  assert.equal(ev('__t.capDeal'), null, 'an old save gets the default');
  assert.deepEqual(errors, []);
});
})();

// ─── capacity-market ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The capacity market, Lambda Bazaar (37-fiber-market.js): products from spectrum to 1.6T waves and dark pairs, demand
// that moves and grows, thresholds, managed waves carved out of your own capacity, customers moving up a size, the
// Cable broker's fee and forecast, and saves.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev) => ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e9;S.lvl=6;S.offers=[];S.biz=[];S.inc=[]");
const fiber = (ev, id, a, b, ch = 'tp16', n = 8) => ev(`for(const c of ['${a}','${b}'])if(!S.pops[c])ACT.buildPop({city:c});closeModal();
  S.links.push({id:'${id}',a:'${a}',b:'${b}',kind:'df',own:true,sys:'cl',ch:Array(${n}).fill('${ch}'),km:Math.round(kmBetween('${a}','${b}')*1.05),ready:0,day:0,cut:0,mo:100,trench:'own:${id}',pairs:1});compute();`);
const route = (k) => `cmRoutes().get('${k}')`;

test('prices: a 400G wave is 2.7 times a 100G one on land and 3.8 on subsea, short straight routes earn more, and floors hold', () => {
  const { ev, errors } = load();
  start(ev);
  fiber(ev, 'f', 'fra', 'ams');
  const r = route('ams|fra');
  assert.ok(Math.abs(ev(`cmList(${r},'w400')/cmList(${r},'w100')`) - 2.7) < 1e-9);
  assert.ok(Math.abs(ev(`(()=>{const x={...${r},sub:true};return cmList(x,'w400')/cmList(x,'w100')})()`) - 3.8) < 1e-9);
  assert.ok(ev(`cmList(${r},'w1600')/16 < cmList(${r},'w100')`), 'a bit on a 1.6T wave is cheaper than on a 100G one');
  assert.ok(ev(`${r}.lp`) > ev(`({...${r},lp:0}, cmRoute('ams','fra',[{...S.links.find(l=>l.id==='f'),km:2000}]).lp)`), 'a long detour loses the latency premium');
  // Each unit sold makes the next cheaper, and the broker never sells below the floor.
  ev("for(const p of CM_P){S.cm.p[p].on=true;S.cm.p[p].floor=100;S.cm.p[p].min=1;}__reseed(5)");
  ev('for(let d=0;d<400;d++){S.day++;cmDay(S.day);}');
  const sales = JSON.parse(ev("JSON.stringify(S.biz.map(b=>({t:b.type,g:b.g||0})))"));
  assert.ok(sales.length > 0, 'something sold');
  assert.ok(ev(`(()=>{const rs=cmRoutes(),s=cmSold(rs).get('ams|fra');return CM_P.every(p=>!s[p]||cmIdx(rs.get('ams|fra'),p,s[p]-1,0,S.day)*100>=0)})()`));
  assert.deepEqual(errors, []);
});

test('auto-listing follows the thresholds and the share kept back; managed waves come out of your own capacity', () => {
  const { ev, errors } = load();
  start(ev);
  fiber(ev, 'f', 'fra', 'ams', 'zr4', 8);
  ev("S.cm.hold=50;S.cm.p.w400.on=true;S.cm.p.w400.min=1;S.cm.p.w400.floor=60;S.cm.p.w800.on=true;S.cm.p.w800.min=1;S.cm.p.w800.floor=60;cmRelist()");
  const L = () => JSON.parse(ev("JSON.stringify(S.links.find(l=>l.id==='f').list||{})"));
  assert.ok(L().m4 > 0 && L().m4 <= 4, `half of 3.2T kept back leaves at most four 400G waves (${L().m4})`);
  assert.equal(L().m8, undefined, 'no 800G wave on 400G optics');
  ev("S.cm.p.w400.min=16;cmRelist()");
  assert.equal(L().m4, undefined, 'below the minimum demand the broker takes it off');
  // A sold managed wave carves its capacity out of your own; when your optics cannot carry it, its customer suffers.
  ev("const l=S.links.find(x=>x.id==='f');cmSell(l,'w400',2,1000,0);compute()");
  assert.equal(ev("dfLit(S.links.find(l=>l.id==='f'))-dfCap(S.links.find(l=>l.id==='f'))"), 800);
  assert.equal(ev("fiberOk(S.biz.find(b=>b.type==='mwave'))"), true);
  ev("S.links.find(l=>l.id==='f').ch=['zr4']");
  assert.equal(ev("fiberOk(S.biz.find(b=>b.type==='mwave'))"), false, '400G lit cannot carry 800G sold');
  ev("ACT.mktCfg({p:'w400',k:'on',v:0})");
  assert.equal(ev("S.cm.p.w400.on"), false);
  assert.deepEqual(errors, []);
});

test('the market is kept in the save, checked, and old saves get the defaults', () => {
  const { ev, errors } = load();
  start(ev);
  fiber(ev, 'f', 'fra', 'ams');
  ev("S.cm.hold=10;S.cm.p.w1600.on=true;S.cm.p.w1600.min=2;S.cm.off['ams|fra']=1;cmNews('glut',{k:'ams|fra',a:'ams',b:'fra'},S.day);cmSell(S.links[S.links.length-1],'w800',1,500,0)");
  ev('const t=JSON.stringify(packSave(S));S=migrate(JSON.parse(t))');
  const cm = JSON.parse(ev('JSON.stringify(S.cm)'));
  assert.equal(cm.hold, 10);
  assert.deepEqual(cm.p.w1600, { on: true, min: 2, floor: 80 });
  assert.equal(cm.off['ams|fra'], 1);
  assert.equal(cm.sh[0].why, 'glut');
  assert.equal(ev("S.biz.find(b=>b.type==='mwave').g"), 800);
  ev("const o=JSON.parse(JSON.stringify(packSave(S)));o.cm={hold:33,p:{w100:{on:'yes',min:999,floor:-1}},off:{'zzz|ams':1},sh:[{why:'nope'},{why:'dc',c:'atlantis'}],news:'x'};o.biz.find(b=>b.type==='mwave').g=999;o.links.find(l=>l.id==='f').list={m8:'lots',m16:3};S=migrate(o)");
  const c2 = JSON.parse(ev('JSON.stringify(S.cm)'));
  assert.equal(c2.hold, 25);
  assert.deepEqual(c2.p.w100, { on: true, min: 4, floor: 80 });
  assert.deepEqual(c2.off, {});
  assert.deepEqual(c2.sh, []);
  assert.deepEqual(c2.news, []);
  assert.equal(ev("S.biz.find(b=>b.type==='mwave').g"), 100);
  assert.deepEqual(JSON.parse(ev("JSON.stringify(S.links.find(l=>l.id==='f').list)")), { w: 0, p: 0, m16: 3 });
  ev('const o=JSON.parse(JSON.stringify(packSave(S)));delete o.cm;S=migrate(o)');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.cm.p.spec)')), { on: false, min: 2, floor: 80 });
  assert.deepEqual(errors, []);
});
})();

// ─── cut-cable-waves ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// #489: a shark cut a subsea cable, and a new wave on that same cable came up working the same day.
test('#489 no new waves on a cable while it is cut', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=4;S.won=true;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});ACT.buildPop({city:'lon'});ACT.buildPop({city:'nyc'});S.pops.lon.rgen=S.pops.nyc.rgen=3;compute()");
  ev("window.__cab=cablesFor('lon','nyc')[0].cid;UI.pending={a:'lon',b:'nyc'};UI.via=__cab;ACT.buildLink({tier:0})");
  const w = "S.links.find(l=>l.kind==='wave'&&l.cable===__cab)";
  assert.ok(ev(`!!${w}`), 'the first wave is lit');
  // the shark: every link in the trench is cut, with its incident, as failureRun() does it
  ev(`const l=${w};l.cut=S.day+12;addInc({type:'cut',ref:l.trench,until:S.day+12,msg:'shark',cost:4000});compute()`);
  const n = () => ev('S.links.length');
  const before = n();
  ev("UI.pending={a:'lon',b:'nyc'};UI.via=__cab;ACT.buildLink({tier:0})");
  assert.equal(n(), before, 'no wave is sold on a cut cable');
  assert.ok(ev("!!soldOut('lon','nyc',0,__cab)"), 'the wave sheet shows the route as unavailable');
  assert.equal(ev("soldOut('lon','nyc',0,__cab).until-S.day"), 12, 'until the repair is done');
  assert.equal(ev("soldOut('lon','nyc',0,cablesFor('lon','nyc').find(c=>c.cid!==__cab).cid)"), null, 'another cable on the route still sells waves');
  ev(`ACT.upLink({id:${w}.id,tier:1})`);
  assert.equal(ev(`${w}.tier`), 0, 'nor can the cut wave be upgraded');
  // the sheet says why, in the player's words
  ev("openLinkModal('lon','nyc')");
  assert.match(ev("document.getElementById('modal').textContent"), /sold out for 12 days/i);
  ev('closeModal()');
  // mended: waves are on sale again
  ev("clearInc(S.inc.find(i=>i.type==='cut'));compute()");
  assert.equal(ev("soldOut('lon','nyc',0,__cab)"), null);
  ev("UI.pending={a:'lon',b:'nyc'};UI.via=__cab;ACT.buildLink({tier:0})");
  assert.equal(n(), before + 1, 'the repaired cable sells waves again');
  assert.deepEqual(errors, []);
});
})();

// ─── fiber-broker ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The capacity broker sells a listing as the route's market wants (#203).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev) => ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=4;for(const g of GOALS)S.done[g.id]=0;S.offers=[];S.biz=[]");
const fiber = (ev, id, a, b, km) => ev(`for(const c of ['${a}','${b}'])if(!S.pops[c])ACT.buildPop({city:c});S.links.push({id:'${id}',a:'${a}',b:'${b}',kind:'df',own:true,sys:'roadm',ch:['tp16'],km:${km},ready:0,day:0,cut:0,mo:100,trench:'own:${id}',pairs:1,spares:false});compute()`);

// The market moves (37-fiber-market.js): demand has its own cycle and grows, so days pass here; at its hottest a route
// wants CM_HMAX times its usual spectrum.
test('a listing sells over time, never past the market, and rent from a road to nowhere stays small', () => {
  const { ev, errors } = load();
  start(ev);
  fiber(ev, 'big', 'fra', 'ams', 450);
  fiber(ev, 'far', 'jed', 'gdx', 9089);
  ev("__reseed(7);ACT.listFiber({id:'big',w:60});ACT.listFiber({id:'far',w:60})");
  assert.equal(ev("S.biz.length"), 0, 'nothing sells the moment it is listed');
  ev('for(let d=0;d<720;d++){S.day++;brTick();}');
  const sold = (id) => ev(`S.biz.filter(b=>b.link==='${id}').reduce((a,b)=>a+(b.slots||0),0)`);
  assert.ok(sold('big') >= 3, `Frankfurt–Amsterdam sold ${sold('big')}`);
  assert.ok(sold('big') <= ev("brMarket('fra','ams')*0.5*CM_HMAX*Math.pow(cmGrowth(S.day),0.7)"), 'never more than the route wants at its hottest');
  assert.ok(sold('far') >= 1 && sold('far') <= 2, `Jeddah–Magadan: a wave or two, then the market is full (${sold('far')})`);
  assert.equal(ev("brFree(S.links.find(l=>l.id==='far'))"), 0);
  // random alien-wave offers respect the market too
  ev("S.offers=[];for(let i=0;i<400;i++)spawnOffer()");
  assert.equal(ev("S.offers.filter(o=>o.link==='far').length"), 0, 'no random offer for a full route');
  assert.deepEqual(errors, []);
});

test('a listing is kept in the save, checked, and can be taken off the market', () => {
  const { ev, errors } = load();
  start(ev);
  fiber(ev, 'big', 'fra', 'ams', 450);
  ev("ACT.listFiber({id:'big',w:4})");
  ev("const t=JSON.stringify(packSave(S));S=migrate(JSON.parse(t))");
  assert.deepEqual(JSON.parse(ev("JSON.stringify(S.links.find(l=>l.id==='big').list)")), { w: 4, p: 0, hw: 4 });
  ev("const o=JSON.parse(JSON.stringify(packSave(S)));o.links.find(l=>l.id==='big').list={w:'lots',p:-3};S=migrate(o)");
  assert.equal(ev("S.links.find(l=>l.id==='big').list===undefined"), true, 'junk is dropped');
  ev("ACT.listFiber({id:'big',w:2});ACT.unlistFiber({id:'big'})");
  assert.equal(ev("S.links.find(l=>l.id==='big').list===undefined"), true);
  assert.deepEqual(errors, []);
});
})();

// ─── lambda-bazaar ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Lambda Bazaar, the capacity market's own window (94-dashboard/56-lambda-bazaar.js): its tabs, what needs you and the
// one-tap fixes, the routes (sorting, filtering, paging, one card unfolded), a route's own rules (S.cm.rt) and how they
// change what the broker lists and sells, and that nothing changes while none is set; saves; the ways in; phones.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev) => ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e9;S.lvl=6;S.offers=[];S.biz=[];S.inc=[];S.cm.sh=[];S.cm.news=[]");
// Dark fiber between two cities (POPs built first), lit with n channels of optic ch.
const fiber = (ev, id, a, b, ch = 'tp16', n = 8) => ev(`for(const c of ['${a}','${b}'])if(!S.pops[c])ACT.buildPop({city:c});closeModal();
  S.links.push({id:'${id}',a:'${a}',b:'${b}',kind:'df',own:true,sys:'cl',ch:Array(${n}).fill('${ch}'),km:Math.round(kmBetween('${a}','${b}')*1.05),ready:0,day:0,cut:0,mo:100,trench:'own:${id}',pairs:1});compute();`);
const card = (ev) => ev("$('modalCard').textContent");
const has = (ev, sel) => ev(`!!$('modalCard').querySelector(${JSON.stringify(sel)})`);
const PAIRS = [['fra', 'ams'], ['fra', 'par'], ['ams', 'lon'], ['lon', 'par'], ['fra', 'mil'], ['mil', 'zrh'], ['zrh', 'fra'], ['par', 'bru'], ['bru', 'ams'], ['fra', 'muc'], ['muc', 'vie'], ['vie', 'mil'], ['bru', 'lon'], ['ams', 'ham']];

test('the first-run card sells everything wanted in one tap; the presets set only the products\' own settings', () => {
  const { ev, errors } = load();
  start(ev);
  fiber(ev, 'f', 'fra', 'ams');
  ev('ACT.marketOpen({})');
  assert.match(card(ev), /The broker is idle/);
  assert.equal(has(ev, '.bz-idle [data-act="mktPreset"]'), true);
  ev("ACT.mktPreset({v:'all'})");
  assert.equal(ev('CM_P.every(p=>S.cm.p[p].on&&S.cm.p[p].min===CM_MIN[p][0]&&S.cm.p[p].floor===CM_DEF[p].floor)'), true);
  assert.equal(ev("$('modal').className"), 'baz', 'the window stays open and is drawn again');
  assert.doesNotMatch(card(ev), /The broker is idle/);
  assert.match(card(ev), /Needs you/);
  ev("ACT.mktPreset({v:'careful'})");
  assert.equal(ev("CM_P.every(p=>S.cm.p[p].on&&S.cm.p[p].floor===(p==='iru'?120:100))"), true);
  ev("S.links[S.links.length-1].list={w:0,p:0,hw:0,m4:2};ACT.mktPreset({v:'stop'})");
  assert.equal(ev('CM_P.some(p=>S.cm.p[p].on)'), false);
  assert.equal(ev("(S.links.find(l=>l.id==='f').list||{}).m4||0"), 0, 'what the broker listed comes off');
  assert.equal(ev("S.cm.hold"), 25, 'the share kept back is left alone');
  ev("ACT.mktPreset({v:'nope'})");
  assert.deepEqual(errors, []);
});

test('a route\'s own rules change what the broker lists there, and only there; reset brings it back', () => {
  const { ev, errors } = load();
  start(ev);
  fiber(ev, 'a', 'fra', 'ams', 'zr4', 8);
  fiber(ev, 'b', 'fra', 'par', 'zr4', 8);
  ev("for(const p of ['spec','w400','w100']){S.cm.p[p].floor=60;}for(const p of ['spec','w400']){S.cm.p[p].on=true;S.cm.p[p].min=1;}cmDem=((f)=>(r,p,d,x)=>p==='w400'||p==='spec'?40:f(r,p,d,x))(cmDem);cmRelist()");
  const L = (id) => JSON.parse(ev(`JSON.stringify(S.links.find(l=>l.id==='${id}').list||{})`));
  const a0 = L('a'), b0 = L('b');
  assert.ok(a0.m4 > 0 && b0.m4 > 0);
  // Not on this route: the broker's 400G waves come off it; the other route keeps them.
  ev("ACT.mktRt({k:'ams|fra',f:'w400',v:'0'})");
  assert.deepEqual(JSON.parse(ev("JSON.stringify(S.cm.rt||{})")), { 'ams|fra': { p: { w400: 0 } } });
  assert.equal(L('a').m4 || 0, 0);
  assert.equal(L('b').m4, b0.m4);
  // Keep back half here: fewer waves listed on it.
  ev("ACT.mktRt({k:'ams|fra',f:'w400',v:''});ACT.mktRt({k:'ams|fra',f:'hold',v:'50'})");
  assert.ok(L('a').m4 < a0.m4, `keep back 50% here: ${L('a').m4} < ${a0.m4}`);
  assert.equal(ev("cmHold('ams|fra')"), 50);
  assert.equal(ev("cmHold('fra|par')"), 25);
  // Sell a product here that is off everywhere.
  ev("ACT.mktRt({k:'fra|par',f:'w100',v:1})");
  assert.ok(L('b').m1 > 0, 'managed 100G waves on this route only');
  assert.equal(L('a').m1 || 0, 0);
  // A floor of its own: below it, nothing listed here.
  ev("ACT.mktRt({k:'fra|par',f:'floor',v:120});const r=cmRoutes().get('fra|par');__pc=cmIdx(r,'w400',0,0,S.day)*100");
  if (ev('__pc') < 120) assert.equal(L('b').m4 || 0, 0, 'below its own floor');
  // Bad values change nothing.
  const before = ev('JSON.stringify(S.cm.rt||{})');
  ev("ACT.mktRt({k:'ams|fra',f:'hold',v:33});ACT.mktRt({k:'zzz|fra',f:'hold',v:10});ACT.mktRt({k:'ams|fra',f:'colour',v:1});ACT.mktRt({k:'ams|fra',f:'w400',v:2})");
  assert.equal(ev('JSON.stringify(S.cm.rt||{})'), before);
  // Reset: as everywhere again, and nothing kept.
  ev("ACT.mktRtReset({k:'fra|par'});ACT.mktRtReset({k:'ams|fra'})");
  assert.equal(ev("'rt' in S.cm"), false, 'no rules: nothing kept');
  assert.deepEqual(L('a'), a0);
  assert.deepEqual(L('b'), b0);
  // The fiber panel's reasons read the route's share kept back too.
  ev("ACT.mktRt({k:'ams|fra',f:'hold',v:0})");
  assert.equal(ev("cmSpare(S.links.find(l=>l.id==='a'),'spec')"), ev("Math.max(0,freeCh(S.links.find(l=>l.id==='a')))"));
  assert.deepEqual(errors, []);
});

test('saves keep a route\'s rules; old saves load without any, and garbage is dropped', () => {
  const { ev, errors } = load();
  start(ev);
  fiber(ev, 'a', 'fra', 'ams');
  ev("ACT.mktRt({k:'ams|fra',f:'hold',v:10});ACT.mktRt({k:'ams|fra',f:'floor',v:100});ACT.mktRt({k:'ams|fra',f:'iru',v:1})");
  ev('const t=JSON.stringify(packSave(S));S=migrate(JSON.parse(t))');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.cm.rt||{})')), { 'ams|fra': { hold: 10, floor: 100, p: { iru: 1 } } });
  // An old save, from before route rules.
  ev('const o=JSON.parse(JSON.stringify(packSave(S)));delete o.cm.rt;S=migrate(o)');
  assert.equal(ev("'rt' in S.cm"), false);
  assert.equal(ev("cmHold('ams|fra')"), 25);
  // Garbage: wrong keys, wrong values, empty rules, an array.
  ev(`const o=JSON.parse(JSON.stringify(packSave(S)));o.cm.rt={'ams|fra':{hold:33,floor:100,p:{w400:1,w100:'yes',nope:1}},'fra|ams':{hold:10},'zzz|ams':{hold:10},'ams|fra|x':{hold:10},'fra|par':{},'ams|par':[1],'ams|lon':{p:[]},'bru|fra':{hold:'10'}};S=migrate(o)`);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.cm.rt||{})')), { 'ams|fra': { floor: 100, p: { w400: 1 } } });
  ev("const o=JSON.parse(JSON.stringify(packSave(S)));o.cm.rt=[1,2];S=migrate(o)");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.cm.rt||{})')), {});
  assert.deepEqual(errors, []);
});

test('on a 360 px phone: a bottom sheet with every tab in view, every control within reach', () => {
  const { ev, errors } = load();
  ev('window.innerWidth=360;window.innerHeight=740');
  start(ev);
  PAIRS.slice(0, 4).forEach(([a, b], i) => fiber(ev, 'f' + i, a, b));
  ev("ACT.mktPreset({v:'all'});ACT.marketOpen({t:'routes'});ACT.bazRow({k:'ams|fra'})");
  assert.equal(ev('isPhone()'), true);
  assert.equal(ev("$('modal').className"), 'baz');
  assert.equal(has(ev, '.dhead .dtabs'), true, 'the tabs stay pinned at the top');
  assert.equal(has(ev, '.bz-r.open .bz-ctl'), true);
  // Selects and chips are big enough to tap; the stylesheet wraps the tabs on phones, so none hides under the close button.
  const css = ev("[...document.querySelectorAll('style')].map(s=>s.textContent).join('')");
  assert.match(css, /@media \(max-width:760px\)\{[^@]*#modal\.baz \.dtabs\{flex-wrap:wrap;/);
  assert.match(css, /\.bz-chip\{min-height:34px\}/);
  for (const t of ['home', 'routes', 'prod', 'news', 'scout']) { ev(`ACT.bazTab({t:'${t}'})`); assert.ok(card(ev).length > 50, t); }
  assert.deepEqual(errors, []);
});
test('buyers ask only for waves an optic can carry on the route: 1.6T demand on a long subsea route goes to 800G (#584)', () => {
  const { ev, errors } = load();
  start(ev);
  // Twelve years in, most buyers want 1.6T. Lisbon–New York on a cable of your own, 6,500 km: the fastest any optic runs
  // that far is 1.2T, whatever upgrades go in; Frankfurt–Amsterdam on land carries 1.6T.
  ev("S.day=365*12;for(const c of ['lis','nyc'])if(!S.pops[c])ACT.buildPop({city:c});closeModal();S.links.push({id:'s',a:'lis',b:'nyc',kind:'df',own:true,sub:true,sys:'roadm',ch:Array(8).fill('tp16'),km:6500,ready:0,day:0,cut:0,mo:100,trench:'own:s',pairs:1});compute()");
  fiber(ev, 'f', 'fra', 'ams');
  const dem = (k, p, raw) => ev(`(r=>cmDem(${raw ? '{...r,ls:[]}' : 'r'},'${p}',S.day))(cmRoutes().get('${k}'))`);
  assert.ok(dem('ams|fra', 'w1600') > 1, 'a short route wants 1.6T waves');
  assert.equal(dem('lis|nyc', 'w1600'), 0, 'nobody asks for 1.6T where none gets across');
  const bits = p => dem('lis|nyc', p) * ev(`CM_G['${p}']`), raw = p => dem('lis|nyc', p, true) * ev(`CM_G['${p}']`);
  assert.ok(Math.abs(bits('w800') - raw('w800') - raw('w1600')) < 1e-6, 'they take 800G waves instead, as many bits');
  ev("S.cm.p.w1600.on=S.cm.p.w800.on=true;S.cm.p.w1600.min=S.cm.p.w800.min=1");
  assert.notEqual(ev("bazData().by.get('lis|nyc').ps.find(q=>q.p==='w1600').st"), 'optic', 'so the Bazaar does not ask for a bigger optic');
  assert.deepEqual(errors, []);
});
})();

// ─── managed-wave-optics ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #440: managed waves sold on a dark fiber take their Gbps off what its optics light (dfCap0()). Taking optics
// out until the waves use all of it left your own traffic nothing, and the fiber went dark with no reason given.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const setup = (ev) => ev(`ACT.start({});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e9;S.lvl=6;S.offers=[];S.biz=[];S.inc=[];
  for(const c of ['qro','bcv'])if(!S.pops[c])ACT.buildPop({city:c});closeModal();
  S.links.push({id:'f',a:'qro',b:'bcv',kind:'df',own:true,sys:'cl',ch:Array(11).fill('zr4'),km:Math.round(kmBetween('qro','bcv')*1.05),ready:0,day:0,cut:0,mo:100,trench:'own:f',pairs:1});
  cmSell(S.links.find(l=>l.id==='f'),'w400',10,1000,0);compute();`);
const L = "S.links.find(l=>l.id==='f')";

test('#440 optics carrying sold managed waves cannot be taken out, so the fiber stays up', () => {
  const { ev, errors } = load();
  setup(ev);
  assert.equal(ev(`mwG(${L})`), 4000, 'ten 400G managed waves sold');
  assert.equal(ev(`linkDown(${L})`), false, '11 × 400G leaves 400G for your own traffic');
  for (const act of ["ACT.setChCount({id:'f',o:'zr4',n:10})", "ACT.rmCh({id:'f',o:'zr4'})"]) {
    ev(act);
    assert.equal(ev(`${L}.ch.length`), 11, `${act} is refused`);
    assert.equal(ev(`linkDown(${L})`), false, 'the fiber is still up');
    assert.match(ev("document.getElementById('toasts').textContent"), /managed waves/);
    ev("document.getElementById('toasts').innerHTML=''");
  }
  // Optics beyond what the waves need still come out.
  ev(`${L}.ch.push('zr4','zr4');compute();ACT.setChCount({id:'f',o:'zr4',n:11})`);
  assert.equal(ev(`${L}.ch.length`), 11);
  ev("ACT.rmCh({id:'f',o:'zr4'})");
  assert.equal(ev(`${L}.ch.length`), 11, 'the last spare 400G is your own traffic\'s share');
  // Without managed waves, every optic comes out as before.
  ev("S.biz=[];CM_V++;ACT.setChCount({id:'f',o:'zr4',n:0})");
  assert.equal(ev(`${L}.ch.length`), 0);
  assert.deepEqual(errors, []);
});
})();

// ─── market-route-early ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A route can be kept off the capacity market while its fiber is still being built. The broker starts trading on a
// route the day its fiber is handed over, so switching it off only once it was there left that first day open.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const setup = () => {
  const r = load();
  r.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;S.biz=[];S.offers=[];for(const c of ['lon','nyc'])if(!S.pops[c])ACT.buildPop({city:c})");
  // Every product on, no minimum, the lowest floor: the broker lists and sells whatever the route wants.
  r.ev("for(const p of CM_P)Object.assign(S.cm.p[p],{on:true,min:1,floor:60});S.cm.hold=0");
  r.ev("S.links.push({id:'f',a:'lon',b:'nyc',kind:'df',own:true,sys:'cl',ch:[],km:5570,ready:S.day+30,day:S.day,cut:0,mo:1,trench:'own:f',pairs:1});after()");
  return r;
};
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
// The fiber is handed over, then a few market days in which every buyer buys.
const handOver = ev => ev("(()=>{const l=S.links.find(x=>x.id==='f');l.ready=S.day;const r=Math.random;Math.random=()=>0;try{for(let i=0;i<5;i++)cmDay(S.day)}finally{Math.random=r}})()");
const traded = ev => J(ev, "[S.links.find(l=>l.id==='f').list||null,S.biz.filter(b=>b.link==='f').length]");

test('a route whose fiber is still being built can be kept off the market, and nothing on it sells at handover', () => {
  const { ev, errors } = setup();
  ev("ACT.mktRoute({k:'lon|nyc'})");
  assert.equal(ev("S.cm.off['lon|nyc']"), 1);
  handOver(ev);
  assert.deepEqual(traded(ev), [null, 0]);
  assert.deepEqual(errors, []);
});

test('the switch turns back on, refuses a route with no fiber, and survives a reload', () => {
  const { ev, errors } = setup();
  ev("ACT.mktRoute({k:'lon|nyc'});ACT.mktRoute({k:'lon|nyc'})");
  assert.equal(ev("!!S.cm.off['lon|nyc']"), false);
  ev("ACT.mktRoute({k:'lon|par'})");
  assert.equal(ev("!!S.cm.off['lon|par']"), false, 'no fiber between these cities');
  ev("ACT.mktRoute({k:'lon|nyc'});save();S=migrate(JSON.parse(slotRaw(UI.slot)));compute()");
  assert.equal(ev("S.cm.off['lon|nyc']"), 1);
  assert.deepEqual(errors, []);
});

// #344: one switch in Lambda Bazaar for every route at once, live fiber and fiber being built alike. A convenience over
// the per-route switch, so every game has it.
test('one switch leaves every route alone, or trades on all of them again', () => {
  const { ev, errors } = setup();
  ev("if(!S.pops.par)ACT.buildPop({city:'par'});S.links.push({id:'g',a:'lon',b:'par',kind:'df',own:false,sys:'roadm',ch:['zr4'],km:340,ready:0,day:0,cut:0,mo:1,trench:'g'});after()");
  const sw = () => J(ev, "(()=>{UI.bazTab='routes';bazModal();const b=$('modalCard').querySelector('[data-act=mktRouteAll]');return b&&{on:b.getAttribute('aria-checked'),args:JSON.parse(b.dataset.args)};})()");
  assert.deepEqual(sw(), { on: 'true', args: { v: 0 } });
  ev("$('modalCard').querySelector('[data-act=mktRouteAll]').click()");
  assert.deepEqual(J(ev, "[S.cm.off['lon|nyc'],S.cm.off['lon|par']]"), [1, 1]);
  assert.deepEqual(sw(), { on: 'false', args: { v: 1 } });
  handOver(ev);
  assert.deepEqual(traded(ev), [null, 0], 'nothing sells on the route being built');
  // one route back on by hand, then the switch puts every route on
  ev("ACT.mktRoute({k:'lon|par'})");
  assert.deepEqual(sw(), { on: 'false', args: { v: 1 } });
  ev("ACT.mktRouteAll({v:1})");
  assert.deepEqual(J(ev, 'Object.keys(S.cm.off)'), []);
  ev('closeModal()');
  assert.deepEqual(errors, []);
});
})();

// ─── optic-ports ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test=require('node:test');
const assert=require('node:assert/strict');
const {load}=require('./harness');
// #256: a 1.6T transponder on 800G routers hands off as two 800G clients, so it takes two ports at each end.
function setup(ev,g){ev(`ACT.start({});S.cash=1e9;S.lvl=13;S.day=100;for(const g of GOALS)S.done[g.id]=0;
 S.pops.fra.rgen=${g};S.pops.fra.routers=1;S.pops.ams={...S.pops.fra};
 S.links=[{id:'fiber',a:'fra',b:'ams',kind:'df',own:false,sys:'roadm',km:400,ch:[],ready:0,day:0,cut:0,mo:1}];compute();`);}
test('#256 a 1.6T optic takes two 800G router ports at each end, one 1.6T port',()=>{
 const {ev,dom,errors}=load();try{
 setup(ev,'mainRG(2)');
 assert.equal(ev("RG[S.pops.fra.rgen].pn"),'800G');
 ev("ACT.addCh({id:'fiber',o:'tp16'})");
 assert.equal(ev('portsUsed("fra")'),2,'two 800G clients');assert.equal(ev('portsUsed("ams")'),2);
 ev("ACT.addCh({id:'fiber',o:'zr8'})");
 assert.equal(ev('portsUsed("fra")'),3,'an 800ZR+ plugs into one port');
 ev("ACT.setChCount({id:'fiber',o:'tp16',n:3})");
 assert.equal(ev('portsUsed("fra")'),7);
 // the panel says so
 ev("UI.sel={type:'link',id:'fiber'};renderPanel()");
 assert.match(dom.window.document.getElementById('panel').textContent,/takes 2 router ports at each end/);
 // a 1.6T router carries the same optic in one port, and the swap is counted at the new speed
 assert.equal(ev('portsUsed("fra",mainRG(3))'),4);
 ev('S.pops.fra.rgen=S.pops.ams.rgen=mainRG(3)');
 assert.equal(ev('portsUsed("fra")'),4);
 assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});
})();

// ─── pop-standard ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const g = n => `RG.findIndex(r=>r.n===${lit(n)})`;
const start = "ACT.start({});S.cash=1e8;S.lvl=13;S.nextFail=1e9;S.nextEvent=1e9";

test('a standard POP: new POPs get its router model and count at once, without downtime (#240)', () => {
  const { ev, dom, errors } = load();
  ev(start + `;S.pops.fra.rgen=${g('Arrrhipster 7280R')};S.pops.fra.routers=2;selectCity('fra');UI.tab='links';renderPanel()`);
  assert.match(dom.window.document.getElementById('panelBody').textContent, /Make this the standard/);
  ev("ACT.popStdSet({city:'fra'})");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.popStd)')), { g: ev(g('Arrrhipster 7280R')), rt: 2 });
  const cash = ev('S.cash');
  ev("ACT.buildPop({city:'ams'})");
  assert.equal(ev('S.pops.ams.rgen'), ev(g('Arrrhipster 7280R')));
  assert.equal(ev('S.pops.ams.routers'), 2);
  assert.ok(ev('S.cash') < cash - ev("popCost('ams')"), 'the routers are paid for');
  assert.equal(ev("S.inc.some(i=>i.type==='maint'&&i.ref==='ams')"), false, 'no maintenance window on an empty POP');
  assert.deepEqual(errors, []);
});

test('without the cash or the level, a new POP gets what fits; clearing and saves', () => {
  const { ev, errors } = load();
  ev(start + `;S.popStd={g:${g('The Router at the End of the Universe')},rt:3};S.lvl=1;S.cash=1e6`);
  ev("ACT.buildPop({city:'ams'})");
  assert.equal(ev('S.pops.ams.rgen||0'), 0, 'the model is locked at level 1');
  ev("ACT.popStdClear()");
  assert.equal(ev('S.popStd'), null);
  ev(`S.popStd={g:${g('Disco 8K')},rt:99};S=sanitize(JSON.parse(JSON.stringify(S)))`);
  assert.equal(ev('S.popStd.rt'), ev('RMAX'), 'counts are clamped');
  ev("S.popStd={g:999};S=sanitize(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.popStd'), null, 'garbage is dropped');
  ev("delete S.popStd;S=sanitize(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.popStd'), null, 'old saves have none');
  assert.deepEqual(errors, []);
});
})();

// ─── router-art ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Every router model has its own picture, shown where you pick and compare models.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('every router model has a picture, and each one is valid SVG', () => {
  const { ev, dom } = load();
  assert.equal(ev('RG_ART.length'), ev('RG.length'), 'one picture per model, in RG order');
  const n = ev('RG.length');
  for (let g = 0; g < n; g++) {
    const s = ev(`rgArt(${g})`);
    const doc = new dom.window.DOMParser().parseFromString(s.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '), 'image/svg+xml');
    assert.equal(doc.getElementsByTagName('parsererror').length, 0, `model ${g} parses`);
    assert.ok(doc.querySelectorAll('path,rect,circle,ellipse').length > 8, `model ${g} draws something`);
  }
  assert.equal(new Set(Array.from({ length: n }, (_, g) => ev(`rgArt(${g})`))).size, n, 'no two models look the same');
  assert.equal(ev('rgArt(99)'), '');
});
})();

// ─── utilities ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

function setup(t, opts) {
  const h = load(opts);
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;UI.speed=0;compute()");
  return h;
}

test('redundancy kit matches normal purchases, including cash, monthly costs and save reload', t => {
  const a = setup(t), b = setup(t);
  const quote = JSON.parse(a.ev("JSON.stringify(utilityKit('fra'))"));
  const cash = a.ev('S.cash'), monthly = a.ev('R.costMo');
  a.ev("ACT.utilityKit({city:'fra',cost:utilityKit('fra').cost})");
  b.ev("ACT.addGen({city:'fra'});ACT.addSite({city:'fra'});ACT.addRouter({city:'fra'})");
  for (const expr of ['S.pops.fra', 'R.cost'])
    assert.deepEqual(JSON.parse(a.ev(`JSON.stringify(${expr})`)), JSON.parse(b.ev(`JSON.stringify(${expr})`)));
  assert.equal(a.ev('S.cash'), cash - quote.cost);
  assert.equal(a.ev('S.cash'), b.ev('S.cash'));
  assert.equal(a.ev('R.costMo'), monthly + quote.mo);
  const before = a.ev('JSON.stringify(S)');
  a.ev("ACT.utilityKit({city:'fra',cost:0})");
  assert.equal(a.ev('JSON.stringify(S)'), before, 'repeat does not buy more hardware');
  a.ev("save();S=migrate(JSON.parse(slotRaw(UI.slot)));compute()");
  assert.equal(a.ev('S.pops.fra.gen && S.pops.fra.site2 && S.pops.fra.routers===2'), true);
  assert.deepEqual(a.errors, []);
  assert.deepEqual(b.errors, []);
});

test('kit is all-or-nothing, rejects stale quotes and handles missing PoPs', t => {
  const { ev, errors } = setup(t);
  ev("window.quote=utilityKit('fra').cost;S.cash=quote-1");
  const before = ev('JSON.stringify(S.pops.fra)');
  ev("ACT.utilityKit({city:'fra',cost:quote})");
  assert.equal(ev('JSON.stringify(S.pops.fra)'), before);
  assert.equal(ev('S.cash'), ev('quote-1'));
  ev("S.cash=1e8;ACT.utilityKit({city:'fra',cost:quote+1,modal:true})");
  assert.equal(ev('JSON.stringify(S.pops.fra)'), before);
  assert.match(ev("document.getElementById('modalCard').textContent"), /quote changed/);
  ev("ACT.utilityKit({city:'not-a-city',cost:0});ACT.utilityKit({city:'ams',cost:0})");
  assert.deepEqual(errors, []);
});

test('bulk peering covers rival IXs, respects policy and is idempotent', t => {
  const { ev, errors } = setup(t);
  ev("ACT.buildPop({city:'ams'});ACT.buyIx({city:'fra',tier:0,signed:true});ACT.buyIx({city:'ams',tier:0});ACT.buyIx({city:'ams~3',tier:0});ACT.rs({city:'ams'});compute()");
  const expected = JSON.parse(ev("JSON.stringify(utilityPeers().flatMap(r=>r.requests.map(id=>id+'@'+r.ix)))"));
  assert.ok(expected.length > 0);
  assert.ok(expected.some(k => k.endsWith('@ams~3')));
  const blocked = JSON.parse(ev("JSON.stringify(utilityPeers().flatMap(r=>r.blocked.map(b=>b.id+'@'+r.ix)))"));
  assert.ok(blocked.length > 0);
  const cash = ev('S.cash'), ports = ev('JSON.stringify(S.ixp)'), pnis = ev('JSON.stringify(S.pni)');
  ev('ACT.utilityPeers()');
  for (const k of expected) assert.equal(ev(`S.peers[${lit(k)}]`), true, k);
  for (const k of blocked) assert.equal(ev(`!!S.peers[${lit(k)}]`), false, k);
  assert.equal(ev('S.cash'), cash);
  assert.equal(ev('JSON.stringify(S.ixp)'), ports);
  assert.equal(ev('JSON.stringify(S.pni)'), pnis);
  const peers = ev('JSON.stringify(S.peers)');
  ev('ACT.utilityPeers()');
  assert.equal(ev('JSON.stringify(S.peers)'), peers);
  assert.equal(ev('utilityPeers().reduce((n,r)=>n+r.requests.length,0)'), 0);
  assert.deepEqual(errors, []);
});

test('join all route servers preserves existing sessions and covers rival and remote IX ports', t => {
  const { ev, errors } = setup(t);
  ev("ACT.buyIx({city:'fra',tier:0,signed:true});ACT.rs({city:'fra'});window.fabric=FABS.find(f=>f.cities.includes('fra')&&f.cities.includes('ams')).id;S.links.push({id:'remote',a:'fra',b:'ams',kind:'vxc',prov:fabric,vt:1,km:kmBetween('fra','ams'),sub:false,mo:0,cut:0,day:S.day});ACT.buyIx({city:'ams',tier:0});ACT.buyIx({city:'ams~3',tier:0});compute()");
  assert.equal(ev("isRemote('ams')"), true);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(utilityRouteServers().sort())')), ['ams', 'ams~3']);
  const cash = ev('S.cash'), ports = ev('JSON.stringify(S.ixp)'), peers = ev('JSON.stringify(S.peers)');
  ev('ACT.utilityRouteServers()');
  assert.equal(ev("S.rs.fra && S.rs.ams && S.rs['ams~3']"), true);
  assert.equal(ev("ixSessions('ams').has('drz')"), true);
  assert.equal(ev('S.cash'), cash);
  assert.equal(ev('JSON.stringify(S.ixp)'), ports);
  assert.equal(ev('JSON.stringify(S.peers)'), peers);
  const rs = ev('JSON.stringify(S.rs)');
  ev('ACT.utilityRouteServers()');
  assert.equal(ev('JSON.stringify(S.rs)'), rs, 'repeat never toggles a session off');
  assert.equal(ev('utilityRouteServers().length'), 0);
  assert.deepEqual(errors, []);
});
})();

// ─── low-latency-builds ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Real optics (docs/optical-rework.md, Proposal 10): your own land fiber can be ordered straight (1.03× great circle
// instead of 1.1×) and, from level 8 on routes up to 1,000 km, in hollow core (×0.68 latency).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Speedy','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e12;S.lvl=LEVELS.length;S.inc=[];for(const g of GOALS)S.done[g.id]=0;for(const c of ['ams','mad'])if(!S.pops[c])ACT.buildPop({city:c});closeModal()`);
// Opens the order screen for your own fiber a–b, picks the options, orders it and returns the new link.
const order = (ev, b, st, hc) => JSON.parse(ev(`(()=>{UI.lmode='df';UI.dfSrc='build';UI.dfSys='roadm';openLinkModal('fra','${b}');
  ACT.dfStraight({v:${st}});ACT.dfHollow({v:${hc}});const c0=S.cash,n=S.links.length;ACT.orderDf({});const l=S.links[n];
  return JSON.stringify(l?{km:l.km,straight:!!l.straight,hc:!!l.hc,lat:linkLat(l),paid:c0-S.cash,days:l.ready-S.day}:null);})()`));
const btns = (ev, act) => JSON.parse(ev(`JSON.stringify([...document.querySelectorAll('[data-act=${act}]')].map(b=>b.disabled))`));

test('Real optics: straight builds and hollow core cut the latency of your own land fiber, at a price', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const base = ev("sysCost('roadm')+ampCount(kmBetween('fra','ams'))*ampUp(true)"), dig = ev("digCost(kmBetween('fra','ams'))");
  const days = ev("dfBuildDays(kmBetween('fra','ams'))");
  const std = order(ev, 'ams', false, false);
  assert.ok(Math.abs(std.lat - std.km * 1.1 / 200) < 1e-9);
  assert.equal(std.paid, base + dig);
  assert.equal(std.days, days);
  const st = order(ev, 'ams', true, false);
  assert.ok(st.straight && !st.hc);
  assert.ok(Math.abs(st.lat - st.km * 1.03 / 200) < 1e-9);
  assert.equal(st.paid, base + Math.round(dig * 1.6));
  assert.ok(st.days > days * 1.4, 'half again the build time');
  const hc = order(ev, 'ams', false, true);
  assert.ok(hc.hc && !hc.straight);
  assert.ok(Math.abs(hc.lat - hc.km * 1.1 / 200 * 0.68) < 1e-9);
  assert.equal(hc.paid, base + dig * 5);
  const both = order(ev, 'ams', true, true);
  assert.ok(Math.abs(both.lat - both.km * 1.03 / 200 * 0.68) < 1e-9);
  // The order screen shows both choices, and the panel of a hollow-core fiber what it saves.
  ev("UI.lmode='df';UI.dfSrc='build';openLinkModal('fra','ams')");
  assert.deepEqual(btns(ev, 'dfStraight'), [false, false]);
  assert.deepEqual(btns(ev, 'dfHollow'), [false, false]);
  ev("closeModal();UI.sel={type:'link',id:S.links.find(l=>l.hc&&!l.straight).id};renderPanel()");
  assert.match(ev("$('panel').innerHTML"), new RegExp((hc.km * 1.1 / 200 * 0.32).toFixed(2)));
  assert.deepEqual(errors, []);
});

test('Real optics: hollow core waits for level 8 and stops at 1,000 km', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  assert.ok(ev("kmBetween('fra','mad')") > 1000);
  assert.equal(order(ev, 'mad', true, true).hc, false, 'too long');
  ev("UI.lmode='df';UI.dfSrc='build';openLinkModal('fra','mad')");
  assert.deepEqual(btns(ev, 'dfHollow'), [false, true]);
  ev('closeModal();S.lvl=7');
  assert.equal(order(ev, 'ams', false, true).hc, false, 'level 7');
  ev("S.lvl=8");
  assert.equal(order(ev, 'ams', false, true).hc, true);
  // a leased fiber is neither straight nor hollow
  ev("UI.dfSrc='lease';UI.dfStr=UI.dfHc=true;UI.pending={a:'fra',b:'ams'};ACT.orderDf({})");
  assert.equal(ev("(l=>!!(l.straight||l.hc))(S.links.at(-1))"), false);
  assert.deepEqual(errors, []);
});

test('Real optics: a save keeps straight and hollow core only where they are allowed', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  ev(`S.links.push({id:'ok',a:'fra',b:'ams',kind:'df',own:true,sys:'roadm',ch:[],km:360,ready:0,day:0,cut:0,mo:1,trench:'ok',straight:true,hc:true},
    {id:'far',a:'fra',b:'mad',kind:'df',own:true,sys:'roadm',ch:[],km:1450,ready:0,day:0,cut:0,mo:1,trench:'far',straight:true,hc:true},
    {id:'iru',a:'fra',b:'ams',kind:'df',own:false,sys:'roadm',ch:[],km:360,ready:0,day:0,cut:0,mo:1,trench:'iru',straight:true,hc:true},
    {id:'odd',a:'fra',b:'ams',kind:'df',own:true,sys:'roadm',ch:[],km:360,ready:0,day:0,cut:0,mo:1,trench:'odd',straight:'yes',hc:1})`);
  const fixed = s => JSON.parse(ev(`JSON.stringify(Object.fromEntries(sanitize(${s}).links.filter(l=>['ok','far','iru','odd'].includes(l.id)).map(l=>[l.id,[!!l.straight,!!l.hc]])))`));
  assert.deepEqual(fixed('JSON.parse(JSON.stringify(S))'), { ok: [true, true], far: [true, false], iru: [false, false], odd: [false, false] });
  // the same save without Real optics loses both
  assert.deepEqual(fixed("(s=>{s.rules.mods=[];return s;})(JSON.parse(JSON.stringify(S)))"), { ok: [false, false], far: [false, false], iru: [false, false], odd: [false, false] });
  assert.deepEqual(errors, []);
});

test('without Real optics nothing is offered and nothing changes', () => {
  const { ev, errors } = load();
  start(ev, []);
  ev("UI.lmode='df';UI.dfSrc='build';openLinkModal('fra','ams')");
  assert.deepEqual(btns(ev, 'dfStraight'), []);
  assert.deepEqual(btns(ev, 'dfHollow'), []);
  ev("closeModal();UI.dfStr=UI.dfHc=true");
  const l = order(ev, 'ams', true, true);
  assert.deepEqual([l.straight, l.hc], [false, false]);
  assert.ok(Math.abs(l.lat - l.km * 1.1 / 200) < 1e-9);
  assert.deepEqual(errors, []);
});
})();

// ─── cheap-glass ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Real optics (docs/optical-rework.md, Proposal 4): 24 pairs in your own trench, its huts billed once per route and
// shared by its pairs (sysAmpMo, as #530 bills subsea segments), $12k amplifiers, and a bulk optics contract at PAIRS_LV.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Glassy','per',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e12;S.lvl=10;S.inc=[];S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;for(const c of ['mel','syd','bne','adl'])if(!S.pops[c])ACT.buildPop({city:c});closeModal()`);
const trench = (ev, pairs) => ev(`S.links=S.links.filter(l=>l.kind!=='df');S.links.push({id:'t',a:'syd',b:'mel',kind:'df',own:true,sys:'roadm',ch:[],km:850,ready:0,day:0,cut:0,mo:1,trench:'own:t',pairs:${pairs}});compute();R.cost.optical`);

test('Real optics: a four-pair trench pays its huts once, and a new pair only its amplifiers', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const amps = ev('ampCount(850)');
  assert.equal(amps, 8);
  assert.equal(trench(ev, 1), amps * 600);
  assert.equal(trench(ev, 4), amps * 600, 'four pairs share one chain of huts');
  assert.equal(ev("linkAmps(S.links.find(l=>l.id==='t')).mo"), amps * 600);
  assert.equal(ev("pairCost(S.links.find(l=>l.id==='t'))"), ev("DF_SYS.roadm.cost") + amps * 12000);
  // lighting the fifth pair costs its ROADM and amplifiers once, and nothing more a month
  const c0 = ev("(l=>{l.ch=Array(chMax(l)).fill('tp16');return S.cash;})(S.links.find(l=>l.id==='t'))");
  ev("ACT.addPair({id:'t'})");
  assert.equal(ev("S.links.find(l=>l.id==='t').pairs"), 5);
  assert.equal(c0 - ev('S.cash'), ev("DF_SYS.roadm.cost") + amps * 12000);
  ev('compute()');
  assert.equal(ev('R.cost.optical'), amps * 600);
  assert.deepEqual(errors, []);
});

test('Real optics: 24 pairs per trench, kept by a save; leases stay one pair', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  trench(ev, 23);
  assert.equal(ev("pairsMax(S.links.find(l=>l.id==='t'))"), 24);
  ev("(l=>{l.ch=Array(chMax(l)).fill('tp16');})(S.links.find(l=>l.id==='t'));ACT.addPair({id:'t'})");
  assert.equal(ev("S.links.find(l=>l.id==='t').pairs"), 24);
  ev("(l=>{l.ch=Array(chMax(l)).fill('tp16');})(S.links.find(l=>l.id==='t'));ACT.addPair({id:'t'})");
  assert.equal(ev("S.links.find(l=>l.id==='t').pairs"), 24, 'the 25th is refused');
  // the Hyperscaler's resale desk still sells no more than a classic trench holds
  trench(ev, 2);
  assert.equal(ev("hsrPairs(S.links.find(l=>l.id==='t'))"), ev('PAIRS_BIG') - 2);
  trench(ev, 24);
  const kept = (s) => ev(`sanitize(${s}).links.find(l=>l.id==='t').pairs`);
  assert.equal(kept('JSON.parse(JSON.stringify(S))'), 24);
  assert.equal(kept("(s=>{s.rules.mods=[];return s;})(JSON.parse(JSON.stringify(S)))"), 4, 'a classic save clamps as ever');
  // a leased pair has no pair button and stays one pair
  ev("S.links.push({id:'iru',a:'syd',b:'bne',kind:'df',own:false,sys:'roadm',ch:[],km:750,ready:0,day:0,cut:0,mo:1,trench:'iru'});ACT.addPair({id:'iru'})");
  assert.equal(ev("pairBtn(S.links.find(l=>l.id==='iru'))"), '');
  assert.equal(ev("S.links.find(l=>l.id==='iru').pairs"), undefined);
  assert.deepEqual(errors, []);
});

test('Real optics: from PAIRS_LV every optic is 15% cheaper, and the level says so', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const base = ev("S.lvl=PAIRS_LV-1;OPT.tp16.cost*techMul(OPT.tp16.lvl)*hwMul('opt')");
  assert.equal(ev('optCost("tp16")'), Math.round(base));
  ev('S.lvl=PAIRS_LV');
  assert.equal(ev('optCost("tp16")'), Math.round(ev("OPT.tp16.cost*techMul(OPT.tp16.lvl)*hwMul('opt')") * 0.85));
  assert.equal(ev("pairsMax({kind:'df',own:true,sys:'roadm',pairs:1})"), 24);
  assert.equal(ev('lvInfo(PAIRS_LV-1).unlock'), ev("tr('businesses.the_ai_agent_era_bulk_optics')"));
  assert.deepEqual(errors, []);
});

test('without Real optics pairs, hut bills, optics prices and own subsea cables are as before', () => {
  const sys = "ACT.buildSys({lands:['per','mel','syd','bne'],br:['mel','syd'],routes:'per-mel,per-syd,per-bne,mel-syd,syd-bne',stubs:['adl']});S.day=Math.max(...S.links.map(l=>l.ready))+1;";
  const subsea = (ev) => JSON.parse(ev(`(()=>{${sys}const m=sysAmpMo(S.day);return JSON.stringify(S.links.filter(l=>l.cs).map(l=>m.get(l)));})()`));
  const on = load();
  start(on.ev, ['optics']);
  const withRw = subsea(on.ev);
  const { ev, errors } = load();
  start(ev, []);
  assert.ok(withRw.length === 5 && withRw.every((m) => m > 0));
  assert.deepEqual(subsea(ev), withRw, 'Real optics leaves subsea huts alone');
  const amps = ev('ampCount(850)');
  assert.equal(trench(ev, 4), amps * 300 * 4, 'each pair its own chain, as ever');
  assert.equal(ev("sysAmpMo(S.day).has(S.links.find(l=>l.id==='t'))"), false);
  assert.equal(ev("pairCost(S.links.find(l=>l.id==='t'))"), ev("DF_SYS.roadm.cost") + amps * 8000);
  assert.equal(ev("S.lvl=PAIRS_LV-1;pairsMax(S.links.find(l=>l.id==='t'))"), 4);
  assert.equal(ev("S.lvl=PAIRS_LV;pairsMax(S.links.find(l=>l.id==='t'))"), 8);
  assert.equal(ev('optCost("tp16")'), Math.round(ev("OPT.tp16.cost*techMul(OPT.tp16.lvl)*hwMul('opt')")));
  assert.equal(ev('lvInfo(PAIRS_LV-1).unlock'), ev("tr('businesses.the_ai_agent_era_eyeballs_want')"));
  assert.deepEqual(errors, []);
  assert.deepEqual(on.errors, []);
});
})();

// ─── spectrum ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Real optics (optical rework step 2b, Proposal 1): a pair has a spectrum budget in GHz and each optic takes its width,
// alien waves 75 GHz a block. Classic games keep their channel slots.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Spectrum','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();` +
  "S.cash=1e9;S.lvl=10;S.nextFail=S.nextEvent=1e9;S.biz=[];S.offers=[];ACT.buildPop({city:'ams'});for(const c of ['fra','ams']){S.pops[c].rgen=13;S.pops[c].routers=4;}");
const fiber = (ev, id, sys, km = 400, ch = '[]') => ev(`S.links.push({id:'${id}',a:'fra',b:'ams',kind:'df',own:true,sys:'${sys}',ch:${ch},km:${km},ready:0,day:0,cut:0,mo:1,trench:'own:${id}',pairs:1});compute()`);
const L = id => `S.links.find(x=>x.id==='${id}')`;
const wave = (link, slots) => `S.biz.push({id:'w${link}',type:'wwave',link:'${link}',slots:${slots},rate:1000,name:'W',city:'fra',city2:'ams',bw:1,reqs:[],mood:80,since:0,day:0,what:'x'});`;

test('Real optics: a pair never takes more than its GHz, alien waves counted 75 GHz a block', t => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  start(ev, ['optics']);
  fiber(ev, 'f', 'roadm');
  assert.equal(ev(`ghzFit(${L('f')},'tp16')`), 27, '4,800 GHz holds 27 × 175 GHz');
  ev("ACT.setChCount({id:'f',o:'tp16',n:28})");
  assert.equal(ev(`${L('f')}.ch.length`), 0, 'asking for one too many is refused');
  ev("ACT.setChCount({id:'f',o:'tp16',n:27})");
  assert.equal(ev(`${L('f')}.ch.length`), 27);
  ev("ACT.addCh({id:'f',o:'tp16'})");
  assert.equal(ev(`${L('f')}.ch.length`), 27, 'addCh refuses an optic that no longer fits');
  assert.equal(ev(`ghzFit(${L('f')},'zr4')`), 1, 'the 75 GHz left takes one 400ZR+');
  ev(wave('f', 1));
  assert.equal(ev(`ghzFit(${L('f')},'zr4')+freeCh(${L('f')})`), 0, 'a block sold as an alien wave takes it');
  ev("ACT.addCh({id:'f',o:'zr4'})");
  assert.equal(ev(`ghzUsed(${L('f')})+soldGhz(${L('f')})`), 4800);
  assert.equal(ev(`dfOver(${L('f')})`), false);
  ev("ACT.addPair({id:'f'})");
  assert.equal(ev(`ghzMax(${L('f')})`), 9600, 'a full pair lets you light the next one');
  assert.deepEqual(errors, []);
});

test('Real optics: the fixed mux refuses a 175 GHz transponder and takes 800ZR+', t => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  start(ev, ['optics']);
  fiber(ev, 'm', 'lite');
  assert.match(ev(`chWhy(${L('m')},'tp16')`), /ROADMaster/);
  assert.equal(ev(`ghzFit(${L('m')},'tp16')`), 0);
  ev("ACT.setChCount({id:'m',o:'zr8',n:8})");
  assert.equal(ev(`${L('m')}.ch.length`), 8, '8 × 800ZR+ fill 1,200 GHz');
  ev("ACT.addCh({id:'m',o:'zr4'})");
  assert.equal(ev(`${L('m')}.ch.length`), 8);
  assert.deepEqual(errors, []);
});

test('Real optics: an old fiber with 64 × 1.6T on a ROADMaster loads over budget with every channel', t => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  start(ev, ['optics']);
  fiber(ev, 'o', 'roadm', 400, "Array(64).fill('tp16')");
  ev(`${wave('o', 2)}S=migrate(JSON.parse(JSON.stringify(S)));compute()`);
  assert.equal(ev(`${L('o')}.ch.length`), 64, 'nothing goes dark');
  assert.equal(ev(`dfLit(${L('o')})`), 64 * 1600);
  assert.equal(ev("S.biz.filter(b=>b.type==='wwave').length"), 1, 'its sold wave stays');
  assert.equal(ev(`dfOver(${L('o')})`), true);
  ev("ACT.addCh({id:'o',o:'zr4'});ACT.rmCh({id:'o',o:'tp16'})");
  assert.equal(ev(`${L('o')}.ch.length`), 63, 'adds are refused, removing still works');
  ev("ACT.addCh({id:'o',o:'tp16'})");
  assert.equal(ev(`${L('o')}.ch.length`), 63, 'what was removed comes back only if it fits');
  assert.equal(ev(`freeCh(${L('o')})`), 0, 'nothing more sells');
  ev(`UI.sel={t:'link',id:'o'};renderAll()`);
  assert.ok(ev(`document.body.textContent.includes(tr('action_helpers.over_budget_since_the_optical_rework'))`));
  assert.deepEqual(errors, []);
});

test('Real optics: alien spectrum only sells in blocks an optic that reaches can use (#535)', t => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  start(ev, ['optics']);
  fiber(ev, 'n', 'roadm', 400); fiber(ev, 'l', 'roadm', 5000); fiber(ev, 'x', 'lite', 5000);
  assert.deepEqual(JSON.parse(ev("JSON.stringify(['n','l','x'].map(i=>wwLo(S.links.find(x=>x.id===i))))")), [1, 3, null], 'only transponders reach 5,000 km, and none on a fixed mux');
  assert.equal(ev(`freeCh(${L('x')})`), 0);
  for (let i = 0; i < 20; i++) assert.ok(ev(`fiberOffer('wwave',${L('l')},()=>'B').slots`) >= 3, 'a wave on the long fiber is wide enough for a 1.6T');
  assert.deepEqual(errors, []);
});

test('Without Real optics too, alien spectrum sells only where some optic in the game reaches (#535)', t => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  start(ev, []);
  // Your own cable under the sea: 20,000 km reaches with both submarine upgrades, 30,000 km with nothing.
  for (const [id, km] of [['s', 20000], ['x', 30000]]) ev(`S.links.push({id:'${id}',a:'fra',b:'ams',kind:'df',own:true,sub:true,sys:'roadm',ch:[],km:${km},ready:0,day:0,cut:0,mo:1,trench:'own:${id}',pairs:1});compute()`);
  assert.ok(ev(`freeCh(${L('s')})`) > 0);
  assert.equal(ev(`freeCh(${L('x')})`), 0, 'no buyer brings optics that reach farther than any in the game');
  ev(`S.cm.p.spec.on=true;S.cm.p.spec.min=1;for(let d=0;d<200;d++)cmDay(S.day+d)`);
  assert.equal(ev("S.biz.some(b=>b.type==='wwave'&&b.link==='x')"), false);
  // A wave sold there before keeps running.
  ev(`${wave('x', 2)}S=migrate(JSON.parse(JSON.stringify(S)));compute()`);
  assert.equal(ev("S.biz.filter(b=>b.type==='wwave'&&b.link==='x').length"), 1);
  assert.deepEqual(errors, []);
});

test('Without Real optics, a fiber still holds channel slots', t => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  start(ev, []);
  fiber(ev, 'c', 'roadm');
  ev("ACT.setChCount({id:'c',o:'tp16',n:64})");
  assert.equal(ev(`${L('c')}.ch.length`), 64);
  assert.equal(ev(`dfLit(${L('c')})`), 64 * 1600);
  assert.equal(ev(`freeCh(${L('c')})+dfOver(${L('c')})`), 0);
  assert.match(ev(`chWhy(${L('c')},'zr4')`), /64 channels/);
  assert.deepEqual(errors, []);
});
})();

// ─── vendors-on-the-line ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Real optics (docs/optical-rework.md, Proposal 6): a transponder on another vendor's line system is an alien wave and
// loses 15% of every mode's reach; ZR+ pluggables (open standard) and the fixed mux (passive) never. A line-system
// firmware update now and then drops the alien waves, on mixed fibers only.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Vendors','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e12;S.lvl=LEVELS.length;S.inc=[];for(const g of GOALS)S.done[g.id]=0;for(const c of ['ams','par','lon'])if(!S.pops[c])ACT.buildPop({city:c});closeModal()`);
const fiber = (ev, id, b, sys, ch) => ev(`S.links.push({id:'${id}',a:'fra',b:'${b}',kind:'df',own:true,sys:'${sys}',ch:${JSON.stringify(ch)},km:Math.round(kmBetween('fra','${b}')*1.1),ready:0,day:0,cut:0,mo:100,trench:'own:${id}',pairs:1})`);
const modes = (ev, o, sys) => JSON.parse(ev(`JSON.stringify(optModes('${o}',{kind:'df',km:500,sys:'${sys}'}))`));
const base = (ev, o) => JSON.parse(ev(`JSON.stringify(rchModes('${o}',optRw()))`));
const offered = (ev, id) => JSON.parse(ev(`UI.sel={type:'link',id:'${id}'};renderPanel();JSON.stringify([...new Set([...$('panel').querySelectorAll('[data-act=addCh]')].map(b=>JSON.parse(b.dataset.args).o))])`));

test('Real optics: an alien transponder loses 15% of every mode, ZR+ and the fixed mux never', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const k = base(ev, 'tp16k');
  assert.deepEqual(modes(ev, 'tp16k', 'roadm'), k.map(([g, r]) => [g, Math.round(r * 0.85)]), 'Knockia on a Sienna ROADMaster');
  assert.deepEqual(modes(ev, 'tp16k', 'cl'), k.map(([g, r]) => [g, Math.round(r * 0.85)]));
  assert.deepEqual(modes(ev, 'tp16', 'roadm'), base(ev, 'tp16'), 'Sienna on Sienna');
  for (const o of ['zr4', 'zr8']) for (const sys of ['lite', 'roadm', 'cl']) assert.deepEqual(modes(ev, o, sys), base(ev, o), `${o} on ${sys}`);
  // A mixed fiber: its Knockia channels reach less, the panel says so, and the Knock-Knock is offered (and cheaper).
  fiber(ev, 'mx', 'ams', 'roadm', ['tp16', 'tp16k']);
  const full = base(ev, 'tp16')[0][1], km = Math.round(full * 0.9);
  assert.deepEqual(base(ev, 'tp16k'), base(ev, 'tp16'), 'the Knock-Knock borrows the WaveMagic 1.6T reach row');
  assert.equal(ev(`regenNeed('tp16k',{km:${km},sys:'roadm'})`), 1, '90% of full reach is past 85%');
  assert.equal(ev(`regenNeed('tp16',{km:${km},sys:'roadm'})`), 0);
  assert.equal(ev("OPT.tp16k.ghz"), ev("OPT.tp16.ghz"));
  assert.ok(offered(ev, 'mx').includes('tp16k'));
  assert.ok(ev('OPT.tp16k.cost<OPT.tp16.cost'));
  assert.equal(ev("[...$('panel').querySelectorAll('.orow')].filter(r=>/👽/.test(r.innerHTML)).length"), 1, 'one alien model on this fiber');
  assert.deepEqual(errors, []);
});

test('Real optics: a line-system firmware incident drops alien waves on mixed fibers only', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  fiber(ev, 'pure', 'ams', 'roadm', ['tp16', 'tp16']);
  fiber(ev, 'zr', 'par', 'lite', ['zr4', 'zr8']);
  ev('compute()');
  ev("__reseed(3);fireFailure('alienfw')");
  assert.equal(ev("S.inc.filter(i=>i.type==='alienfw').length"), 0, 'no mixed fiber, no incident');
  fiber(ev, 'mx', 'lon', 'roadm', ['tp16', 'tp16k', 'tp16k']);
  ev('compute()');
  const lit0 = JSON.parse(ev("JSON.stringify(Object.fromEntries(S.links.filter(l=>l.kind==='df').map(l=>[l.id,dfLit(l)])))"));
  for (const seed of [1, 2, 3, 4, 5]) {
    ev(`S.inc=[];for(const l of S.links)l.chFail=null;__reseed(${seed});fireFailure('alienfw')`);
    const i = JSON.parse(ev("JSON.stringify(S.inc.find(i=>i.type==='alienfw'))"));
    assert.deepEqual(i.links, ['mx']);
    const lit = JSON.parse(ev("JSON.stringify(Object.fromEntries(S.links.filter(l=>l.kind==='df').map(l=>[l.id,dfLit(l)])))"));
    assert.deepEqual(lit, { ...lit0, mx: lit0.mx - 2 * ev("optG('tp16k',S.links.find(l=>l.id==='mx'))") }, 'only the alien channels go dark');
  }
  // It clears with the incident.
  ev("clearInc(S.inc.find(i=>i.type==='alienfw'))");
  assert.equal(ev("dfLit(S.links.find(l=>l.id==='mx'))"), lit0.mx);
  assert.deepEqual(errors, []);
});

test('without Real optics there are no vendors on the line', () => {
  const { ev, errors } = load();
  start(ev, []);
  assert.deepEqual(modes(ev, 'tp16k', 'roadm'), base(ev, 'tp16k'));
  assert.equal(ev("techOk('opt','tp16k',OPT.tp16k.lvl)"), false);
  fiber(ev, 'f', 'ams', 'roadm', ['tp16']);
  assert.ok(!offered(ev, 'f').includes('tp16k'));
  assert.ok(offered(ev, 'f').includes('tp16'));
  assert.ok(ev("!!chWhy(S.links.find(l=>l.id==='f'),'tp16k')"), 'cannot be added');
  // even a Knockia shelf smuggled onto a ROADMaster is not alien, and no firmware incident comes
  ev("S.links.find(l=>l.id==='f').ch.push('tp16k');compute();__reseed(3);fireFailure('alienfw')");
  assert.equal(ev("S.inc.filter(i=>i.type==='alienfw').length"), 0);
  assert.deepEqual(errors, []);
});
})();

// ─── subsea-power ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Real optics (optical rework step 6, Proposal 2): a subsea pair of your own carries at most what its repeaters' power
// allows, by the length of the whole route (subPairCap()), and an optic that would only add stranded capacity is refused.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Power','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();` +
  "S.cash=1e10;S.lvl=10;S.won=1;S.nextFail=S.nextEvent=1e9;S.biz=[];S.offers=[];ACT.buildPop({city:'nyc'});for(const c of ['fra','nyc']){S.pops[c].rgen=13;S.pops[c].routers=8;}");
// A subsea cable of your own, 2,000 km: a 1.6T transponder runs at full rate, and 28 Tbps of power fills before 4,800 GHz does.
const cable = (ev, id, km = 2000) => ev(`S.links.push({id:'${id}',a:'fra',b:'nyc',kind:'df',own:true,sub:true,seaDesign:'standard',sys:'roadm',ch:[],km:${km},cable:null,ready:0,day:0,cut:0,mo:1,trench:'own:${id}',pairs:1});compute()`);
const L = id => `S.links.find(x=>x.id==='${id}')`;

test('Real optics: Perth–Sydney on a branched system gets the power cap of its whole sea path', t => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  start(ev, ['optics']);
  ev("for(const c of ['per','mel','syd','bne'])ACT.buildPop({city:c});ACT.buildSys({lands:['per','mel','syd','bne'],br:['mel','syd'],routes:'per-mel,per-syd,per-bne,mel-syd,syd-bne',stubs:['adl']})");
  const r = JSON.parse(ev("JSON.stringify((l=>({km:l.km,sea:sysKm(sysOf(l),l.cg),first:sysOf(l).segs[l.cg[0]].km,n:l.cg.length,cap:subPairCap(l)}))(S.links.find(l=>l.cs&&l.a==='per'&&l.b==='syd')))"));
  assert.ok(r.n > 2 && r.km === r.sea, 'the route crosses trunk and leg, its length all of them');
  assert.equal(r.cap, Math.round(ev(`subPwrKm(${r.km})`)), 'the cap of the whole path');
  assert.ok(r.cap < ev(`subPwrKm(${r.first})`), 'less than the Perth trunk segment alone would allow');
  assert.ok(r.cap > 24000 && r.cap < 28000, 'between 3,000 and 6,000 km the cap falls in a straight line');
  assert.deepEqual(errors, []);
});

test('Real optics: an optic past the power limit is refused, upgrades and another pair raise the cap', t => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  start(ev, ['optics']);
  cable(ev, 's');
  assert.deepEqual([+ev(`optG('tp16',${L('s')})`), +ev(`subPairCap(${L('s')})`)], [1600, 28000]);
  assert.equal(ev(`ghzFit(${L('s')},'tp16')`), 18, 'power, not spectrum (27), sets how many more fit');
  ev("ACT.setChCount({id:'s',o:'tp16',n:19})");
  assert.equal(ev(`${L('s')}.ch.length`), 0, 'asking for one past the power limit is refused');
  ev("ACT.setChCount({id:'s',o:'tp16',n:18})");
  assert.equal(ev(`dfLit(${L('s')})`), 28000, '18 × 1.6T light 28.8T, the pair carries 28T');
  assert.equal(ev(`chWhy(${L('s')},'zr4')`), ev("tr('action_helpers.pair_at_its_power_limit')"));
  ev("ACT.addCh({id:'s',o:'tp16'})");
  assert.equal(ev(`${L('s')}.ch.length`), 18, 'adding past the limit is refused');
  assert.ok(ev(`ghzFree(${L('s')})`) >= 75 && ev(`freeCh(${L('s')})`) === 0 && ev(`cmSpare(${L('s')},'spec')`) === 0, 'free spectrum without power sells nothing');
  assert.equal(ev(`dfOver(${L('s')})`), false, 'the last optic in may cross the cap');
  ev(`UI.sel={t:'link',id:'s'};renderAll()`);
  assert.ok(ev(`document.body.textContent.includes(tr('link_panels.repeater_power_up_to_t_a_pair',{t:'28T'}))`), 'the panel shows the cap');
  // Premium submarine terminals: +10%; Optical engineering +20% more.
  ev(`${L('s')}.subterminal=0;compute()`);
  assert.equal(ev(`subPairCap(${L('s')})`), 30800);
  assert.equal(ev(`dfLit(${L('s')})`), 28800, 'the stranded 0.8T comes back');
  ev(`${L('s')}.subengineering=0;compute()`);
  assert.equal(ev(`subPairCap(${L('s')})`), 36400);
  ev("ACT.setChCount({id:'s',o:'tp16',n:22})");
  assert.equal(ev(`dfLit(${L('s')})`), 22 * 1600);
  // Another pair: twice the power.
  ev(`${L('s')}.subterminal=${L('s')}.subengineering=undefined;compute()`);
  assert.equal(ev(`dfFull(${L('s')})`), true, 'a pair at its power limit is full');
  ev("ACT.addPair({id:'s'})");
  assert.deepEqual([+ev(`${L('s')}.pairs`), +ev(`pwrMax(${L('s')})`), +ev(`dfLit(${L('s')})`)], [2, 56000, 22 * 1600]);
  assert.deepEqual(errors, []);
});

test('Real optics: an old cable past its power keeps every optic and takes nothing new; seats show their cap', t => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  start(ev, ['optics']);
  assert.deepEqual([3000, 4500, 6000, 8000, 10000, 15000].map(km => +ev(`subPwrKm(${km})`)), [28000, 26000, 24000, 21000, 18000, 18000]);
  cable(ev, 'o');
  ev(`${L('o')}.ch=Array(27).fill('tp16');S=migrate(JSON.parse(JSON.stringify(S)));compute()`);
  assert.equal(ev(`${L('o')}.ch.length`), 27, 'nothing goes dark');
  assert.equal(ev(`dfLit(${L('o')})`), 28000, 'it carries what its power allows');
  assert.equal(ev(`dfOver(${L('o')})`), true);
  ev("ACT.addCh({id:'o',o:'zr4'})");
  assert.equal(ev(`${L('o')}.ch.length`), 27);
  ev(`S.links.push({...${L('o')},id:'seat',seat:true,trench:'seat:seat',cname:'Seaty',ch:[],pairs:1,km:6000});compute()`);
  assert.ok(ev(`seatPanel(${L('seat')})`).includes(ev("tr('specialist.up_to_t_per_pair',{t:'24T'})")), 'a seat says what its pair carries');
  assert.deepEqual(errors, []);
});

test('Without Real optics, subsea pairs have no power limit', t => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  start(ev, []);
  cable(ev, 'c');
  ev("ACT.setChCount({id:'c',o:'tp16',n:30})");
  assert.equal(ev(`${L('c')}.ch.length`), 30);
  assert.equal(ev(`dfLit(${L('c')})`), 30 * ev(`optG('tp16',${L('c')})`));
  assert.ok(ev(`dfLit(${L('c')})`) > 28000);
  assert.equal(ev(`pwrOn(${L('c')})`), false);
  assert.deepEqual(errors, []);
});
})();

// ─── a-menu-of-line-systems ────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Real optics (docs/optical-rework.md, Proposal 7): seven line systems, one per fiber pair (l.sysP), and migrating a lit
// pair: hitless where its channels fit on another pair, a night dark otherwise, booked a week ahead when customers ride
// the fiber (#537).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Menu','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e12;S.lvl=LEVELS.length;S.inc=[];S.biz=[];S.offers=[];S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;for(const c of ['ams','par','lon'])if(!S.pops[c])ACT.buildPop({city:c});for(const c of ['fra','ams','par','lon']){S.pops[c].rgen=13;S.pops[c].routers=8;}closeModal()`);
const fiber = (ev, id, o) => ev(`S.links.push(Object.assign({id:'${id}',a:'fra',b:'ams',kind:'df',own:true,sys:'roadm',ch:[],km:400,ready:0,day:0,cut:0,mo:100,trench:'own:${id}',pairs:1},${JSON.stringify(o)}));compute()`);
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

test('Real optics: Metro Gnome refuses a span past 120 km, Raman Noodle reaches 25% further', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  // Ordered: a 121 km route cannot have one; 120 km can.
  const n0 = ev("S.links.length");
  ev("UI.pending={a:'fra',b:'ams'};UI.dfSrc='build';UI.dfSys='metro';kmBetween=(k=>(a,b)=>a==='fra'&&b==='ams'?121:k(a,b))(kmBetween);ACT.orderDf()");
  assert.equal(ev("S.links.length"), n0, 'no Metro Gnome on 121 km');
  ev("kmBetween=(k=>(a,b)=>a==='fra'&&b==='ams'?120:k(a,b))(kmBetween);UI.pending={a:'fra',b:'ams'};UI.dfSys='metro';ACT.orderDf()");
  assert.deepEqual(J(ev, "[S.links.at(-1).sys,S.links.at(-1).sysP]"), ['metro', ['metro']]);
  // On a lit pair: refused past 120 km a span, and a regen cannot be taken out from under it.
  fiber(ev, 'm', { km: 121, sysP: ['roadm'] });
  assert.match(ev("pairSysWhy(S.links.at(-1),0,'metro')"), /120/);
  fiber(ev, 'r', { km: 200, regen: 1, sysP: ['metro'], sys: 'metro' });
  ev("ACT.regen({id:'r',d:-1})");
  assert.equal(ev("S.links.find(l=>l.id==='r').regen"), 1);
  // No huts on a Metro Gnome; double on a Raman pair.
  assert.equal(ev("linkAmps(S.links.find(l=>l.id==='r')).mo"), 0);
  // Raman: every mode 25% further; the order screen offers all seven.
  const base = J(ev, "rchModes('tp16',true)");
  assert.deepEqual(J(ev, "optModes('tp16',{kind:'df',km:500,sys:'raman',id:'x',day:S.day})"), base.map(([g, r]) => [g, Math.round(r * 1.25)]));
  fiber(ev, 'rm', { km: 1800, sys: 'raman', sysP: ['raman'], ch: ['tp16', 'tp16'] });
  const km = Math.round(base[0][1] * 1.2);
  ev(`S.links.find(l=>l.id==='rm').km=${km}`);
  assert.equal(ev("optG('tp16',S.links.find(l=>l.id==='rm'))"), 1600, 'full rate past the usual full-rate reach');
  assert.ok(ev("optG('tp16',{...S.links.find(l=>l.id==='rm'),sys:'roadm',sysP:['roadm']})") < 1600);
  assert.equal(ev("linkAmps(S.links.find(l=>l.id==='rm')).mo"), ev(`ampCount(${km})*HUT_MO*2`));
  // Raman pumps burn dirty connectors: an incident of their own takes that pair dark until it is cleaned.
  ev("compute();fireFailure('raman')");
  assert.deepEqual(J(ev, "[S.inc.at(-1).type,S.links.find(l=>l.id==='rm').pDown.p,dfLit(S.links.find(l=>l.id==='rm'))]"), ['raman', 0, 0]);
  ev("clearInc(S.inc.at(-1))");
  assert.ok(ev("dfLit(S.links.find(l=>l.id==='rm'))") > 0);
  ev("kmBetween=(k=>(a,b)=>k(a,b))(kmBetween);UI.pending={a:'fra',b:'par'};UI.lmode='df';UI.dfSrc='build';openLinkModal('fra','par')");
  assert.equal(ev("document.querySelectorAll('#modal [data-act=dfSys]').length"), 7);
  assert.deepEqual(errors, []);
});

test("Real optics: an old save's fibers keep their line system on every pair", () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  fiber(ev, 'c', { sys: 'cl', pairs: 3, ch: Array(60).fill('tp16') });
  fiber(ev, 'z', { sys: 'lite', own: false, ch: ['zr4', 'zr8'] });
  fiber(ev, 'x', { sys: 'raman', pairs: 2, sysP: ['raman', 'roadm'], ch: ['tp16'] });
  ev("for(const l of S.links)if(l.id==='c'||l.id==='z')delete l.sysP");
  const lit = J(ev, "['c','z'].map(id=>dfLit(S.links.find(l=>l.id===id)))");
  ev("const s=JSON.parse(JSON.stringify(S));s.links.find(l=>l.id==='x').sysP[1]='bogus';S=migrate(s);compute()");
  assert.deepEqual(J(ev, "['c','z','x'].map(id=>S.links.find(l=>l.id===id)).map(l=>[l.sys,l.sysP])"),
    [['cl', ['cl', 'cl', 'cl']], ['lite', ['lite']], ['raman', ['raman', 'roadm']]], 'unknown ids become the ROADMaster; pair 0 is l.sys');
  assert.deepEqual(J(ev, "['c','z'].map(id=>dfLit(S.links.find(l=>l.id===id)))"), lit, 'nothing lit goes dark');
  assert.deepEqual(errors, []);
});

test('Real optics: migrating a pair moves its waves to a pair with room, else books a night with a credit (#537)', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  fiber(ev, 'f', { pairs: 2, sysP: ['roadm', 'roadm'], ch: Array(20).fill('tp16') });
  ev("const f=fiberOffer('wwave',S.links.find(l=>l.id==='f'),()=>'Wave Co');f.slots=2;S.offers.push(f);ACT.accept({id:f.id})");
  assert.equal(ev("S.biz.filter(b=>b.type==='wwave').length"), 1);
  // Room on pair 2: pair 1 moves to Open Sesame with nothing going down.
  const lit = ev("dfLit(S.links.find(l=>l.id==='f'))");
  ev("ACT.pairSys({id:'f',p:0,y:'open'})");
  assert.deepEqual(J(ev, "(l=>[l.sys,l.sysP,!!l.pDown,!!l.mnt])(S.links.find(l=>l.id==='f'))"), ['open', ['open', 'roadm'], false, false]);
  assert.ok(ev("dfLit(S.links.find(l=>l.id==='f'))") > 0.9 * lit, 'still lit (Open Sesame reaches 5% less)');
  // Both pairs full: moving pair 2 needs a night, booked a week ahead because a customer rides the fiber.
  ev("ACT.setChCount({id:'f',o:'tp16',n:52});compute()");
  assert.equal(ev("migPlan(S.links.find(l=>l.id==='f'),1,'raman')"), 'night');
  const c0 = ev('S.cash');
  ev("ACT.pairSys({id:'f',p:1,y:'raman'})");
  const m = J(ev, "S.links.find(l=>l.id==='f').mnt");
  assert.deepEqual(m, { p: 1, y: 'raman', day: ev('S.day') + 7 });
  assert.equal(ev("S.links.find(l=>l.id==='f').sysP[1]"), 'roadm', 'nothing changes before the night');
  assert.ok(ev('S.cash') < c0, 'paid when booked');
  // The night: pair 2 dark, its customer kept whole and paid a day's credit.
  const rate = ev("S.biz.find(b=>b.type==='wwave').rate"), c1 = ev('S.cash');
  ev("S.day+=7;mntDay(S.day);compute()");
  const l = J(ev, "(l=>({sysP:l.sysP,d:l.pDown,mnt:l.mnt||null,lit:dfLit(l),p0:sysPack(l).P[0].n}))(S.links.find(l=>l.id==='f'))");
  assert.deepEqual([l.sysP, l.d.p, l.d.mnt, l.mnt], [['open', 'raman'], 1, 1, null]);
  assert.equal(l.lit, l.p0 * ev("optG('tp16',S.links.find(l=>l.id==='f'),'open')"), 'only the pair left lit carries');
  assert.equal(c1 - ev('S.cash'), Math.round(rate / 30));
  assert.ok(ev("fiberOk(S.biz.find(b=>b.type==='wwave'))"));
  ev("S.day++;compute()");
  assert.ok(ev("dfLit(S.links.find(l=>l.id==='f'))") > l.lit, 'back the next day');
  // The fiber sheet on a phone: a row per pair, the menu of seven under the one opened.
  ev("window.innerWidth=360;UI.sel={type:'link',id:'f'};pnSet('s:ls',true);ACT.pairSysOpen({id:'f',p:1})");
  assert.equal(ev("$('panel').querySelectorAll('[data-act=pairSysOpen]').length"), 3, 'two pairs and the next one');
  assert.equal(ev("$('panel').querySelectorAll('.sysm [data-act=pairSys]').length"), 7);
  assert.deepEqual(errors, []);
});

test('Real optics: while a migration is booked nothing goes in that would not fit after it, and one that no longer fits is called off', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  fiber(ev, 'f', { pairs: 2, sysP: ['roadm', 'roadm'], ch: Array(79).fill('zr4') });
  ev("S.biz.push({id:'cw',name:'Wave',city:'fra',city2:'ams',type:'wwave',link:'f',slots:1,bw:400,rate:3000});compute()");
  const L = "S.links.find(l=>l.id==='f')";
  // Pair 2 onto Rainbow-in-a-Box: 4,800 + 1,200 GHz, exactly what is lit and sold. A night, booked.
  ev("ACT.pairSys({id:'f',p:1,y:'lite'})");
  assert.equal(ev(`${L}.mnt.y`), 'lite');
  assert.equal(ev(`ghzMax(${L})`), 6000);
  assert.equal(ev(`chWhy(${L},'zr4')`), ev(`tr('line_systems.booked_no_room',{n:2,sys:DF_SYS.lite.n,date:dateStr(${L}.mnt.day)})`));
  ev("ACT.setChCount({id:'f',o:'zr4',n:127})");
  assert.equal(ev(`${L}.ch.length`), 79, 'nothing more goes in');
  // Whatever got in anyway (here by hand): on the night the move no longer fits, so it is called off and paid back.
  ev(`${L}.ch.push('zr4','zr4')`);
  const back = ev(`pairSysCost(${L},1,'lite')`), c0 = ev('S.cash');
  ev("S.day+=7;mntDay(S.day);compute()");
  assert.deepEqual(J(ev, `(l=>[l.sysP,!!l.mnt,!!l.pDown])(${L})`), [['roadm', 'roadm'], false, false]);
  assert.equal(ev('S.cash') - c0, back, 'its price back, no credit to pay');
  assert.ok(ev(`ghzUsed(${L})+soldGhz(${L})<=ghzMax(${L})`));
  assert.deepEqual(errors, []);
});

test('without Real optics the line systems are the three they were', () => {
  const { ev, errors } = load();
  start(ev, []);
  assert.deepEqual(J(ev, "Object.keys(DF_SYS).filter(sysOk)"), ['lite', 'roadm', 'cl']);
  assert.equal(ev("techOk('sys','metro',1)"), false);
  ev("UI.pending={a:'fra',b:'ams'};UI.lmode='df';UI.dfSrc='build';UI.dfSys='metro';openLinkModal('fra','ams')");
  assert.equal(ev("document.querySelectorAll('#modal [data-act=dfSys]').length"), 3);
  ev("ACT.orderDf()");
  assert.deepEqual(J(ev, "(l=>[l.sys,l.sysP===undefined])(S.links.at(-1))"), ['lite', true]);
  fiber(ev, 'o', { sys: 'raman', sysP: ['raman'], pairs: 2, pDown: { p: 0, until: 99 } });
  ev("S=migrate(JSON.parse(JSON.stringify(S)));compute()");
  assert.deepEqual(J(ev, "(l=>[l.sys,l.sysP===undefined,l.pDown===undefined])(S.links.find(l=>l.id==='o'))"), ['roadm', true, true]);
  // The ladder is as ever: a swap darkens the whole fiber for a day.
  ev("const l=S.links.find(l=>l.id==='o');l.sys='roadm';ACT.upSys({id:'o'})");
  assert.deepEqual(J(ev, "(l=>[l.sys,l.eqDown])(S.links.find(l=>l.id==='o'))"), ['cl', ev('S.day') + 1]);
  assert.deepEqual(errors, []);
});
})();

// ─── fiber-template ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #383: one of your fibers as the template for new ones: line system, optics and spares kit, in every game.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('a fiber template gives every new fiber its line system, optics and spares kit (#383)', () => {
  const { ev, errors } = load();
  ev("beginGame('Tpl','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e9;S.lvl=LEVELS.length;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;for(const c of ['ams','par','lon'])ACT.buildPop({city:c});for(const c of ['fra','ams','par','lon']){S.pops[c].rgen=13;S.pops[c].routers=8;}closeModal()");
  assert.equal(ev('S.fibTpl'), null, 'none in a new game');
  ev("S.links.push({id:'t',a:'fra',b:'ams',kind:'df',own:true,sys:'roadm',ch:['tp16','tp16','tp16','zr4'],km:400,ready:0,day:0,cut:0,mo:1,trench:'t',spares:true});compute()");
  ev("ACT.fibTpl({id:'t'})");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.fibTpl)')), { sys: 'roadm', o: 'tp16', n: 3, spares: true });
  ev("UI.dfSys=undefined;UI.pending={a:'fra',b:'par'};UI.lmode='df';UI.dfSrc='build';ACT.orderDf()");
  assert.deepEqual(JSON.parse(ev("(l=>JSON.stringify([l.sys,l.ch,l.spares]))(S.links.at(-1))")), ['roadm', ['tp16', 'tp16', 'tp16'], true]);
  // Kept in the save, repaired when broken, none in an old save.
  ev("S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.fibTpl.o'), 'tp16');
  ev("const s=JSON.parse(JSON.stringify(S));s.fibTpl={sys:'nope'};S=migrate(s)");
  assert.equal(ev('S.fibTpl'), null);
  ev("const s=JSON.parse(JSON.stringify(S));delete s.fibTpl;S=migrate(s)");
  assert.equal(ev('S.fibTpl'), null);
  // Cleared: orders start bare again.
  ev("ACT.fibTpl({id:'t'});ACT.fibTplClear();UI.dfSys='roadm';UI.pending={a:'fra',b:'par'};UI.lmode='df';UI.dfSrc='lease';ACT.orderDf()");
  assert.equal(ev("S.links.filter(l=>l.kind==='df').length"), 3);
  assert.deepEqual(JSON.parse(ev("(l=>JSON.stringify([l.ch,l.spares]))(S.links.at(-1))")), [[], false]);
  assert.deepEqual(errors, []);
});
})();

// ─── fiber-joins ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Real optics (optical rework step 5a, Proposal 8 "Joins", #58): two of your fibers that meet at a POP joined into one
// longer fiber, and back (20-world/67-fiber-joins.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Joins','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();` +
  "S.cash=1e10;S.lvl=10;S.won=1;S.nextFail=S.nextEvent=1e9;S.biz=[];S.offers=[];S.inc=[];S.spares={};for(const c of ['ams','lon'])if(!S.pops[c])ACT.buildPop({city:c});closeModal();for(const c of ['fra','ams','lon']){S.pops[c].rgen=13;S.pops[c].routers=8;}");
// fra–ams on a C+L system with two pairs, ams–lon on a ROADMaster with one: 900 km each, so a 1.6T runs at full rate on
// either and drops a mode over the joined 1,800 km.
const fibers = ev => ev("S.links.push({id:'f1',a:'fra',b:'ams',kind:'df',own:true,sys:'cl',pairs:2,ch:['tp16','tp16','tp16','tp16','zr8','zr8'],km:900,sub:false,cable:null,ready:0,day:0,cut:0,mo:100,trench:'f1'}," +
  "{id:'f2',a:'lon',b:'ams',kind:'df',own:true,sys:'roadm',pairs:1,ch:['tp16','tp16','tp16'],km:900,sub:false,cable:null,ready:0,day:0,cut:0,mo:200,trench:'f2'});compute()");
const L = id => `S.links.find(x=>x.id==='${id}')`;

test('Real optics: two fibers joined at a POP are one fiber end to end, and unjoin back', t => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  start(ev, ['optics']);
  fibers(ev);
  const lat = ev(`linkLat(${L('f1')})+linkLat(${L('f2')})`), ams = ev("portsUsed('ams')"), fra = ev("portsUsed('fra')"), lon = ev("portsUsed('lon')");
  assert.equal(ev(`optG('tp16',${L('f1')})`), 1600);
  // the panel offers the join at Amsterdam, at 360 px too
  ev("window.innerWidth=360;window.innerHeight=740;UI.sel={type:'link',id:'f1'};renderAll()");
  assert.ok(ev('isPhone()'));
  assert.ok(ev(`[...document.querySelectorAll('#panelBody [data-act="joinDf"]')].some(b=>JSON.parse(b.dataset.args).to==='f2'&&!b.disabled)`), 'a join button for ams–lon');
  ev('window.innerWidth=1280;window.innerHeight=800');
  ev("ACT.joinDf({id:'f1',to:'f2'})");
  const j = "S.links.find(x=>x.spans)";
  assert.equal(ev(`S.links.some(x=>x.id==='f1'||x.id==='f2')`), false, 'the two fibers are now one');
  assert.deepEqual(JSON.parse(ev(`JSON.stringify([${j}.a,${j}.b,${j}.km,${j}.sys,${j}.pairs|0])`)), ['fra', 'lon', 1800, 'roadm', 1], 'the weaker span: its line system and pairs');
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(${j}.ch)`)), ['tp16', 'tp16', 'tp16'], 'only optics lit on both spans run end to end');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.spares)')), { tp16: 4, zr8: 2 }, 'the rest go on the shelf');
  assert.equal(ev(`optG('tp16',${j})`), 1200, 'the 1.6T re-modes on the joined length');
  assert.equal(ev(`dfLit(${j})`), 3 * 1200);
  assert.ok(Math.abs(ev(`linkLat(${j})`) - lat) < 1e-9, 'latency is the sum of both spans');
  // ports only at the two ends: Amsterdam's routers no longer see it
  assert.equal(ev("portsUsed('ams')"), ams - 7 * ev("chPorts('tp16','ams')") - 2 * ev("chPorts('zr8','ams')"), 'every channel at the join is gone');
  assert.ok(ev("portsUsed('fra')") < fra && ev("portsUsed('lon')") === lon, 'the ends keep only the channels that run through');
  // a cut on either span takes it down, and lands on one of them
  for (const tr of ['f1', 'f2']) assert.equal(ev(`cutHits(${j},'${tr}')`), true);
  assert.ok(['f1', 'f2'].includes(ev(`cutUnit(${j})`)));
  ev(`S.inc.push({id:'c1',type:'cut',ref:'f2',until:S.day+5,msg:'x',cost:0});for(const x of S.links)if(cutHits(x,'f2'))x.cut=S.day+5;compute()`);
  assert.equal(ev(`linkDown(${j})`), true);
  assert.ok(ev("cutNote('f2')").includes('London'), 'the cut names its span');
  // a save keeps the join
  ev('S=migrate(JSON.parse(JSON.stringify(S)));compute()');
  assert.equal(ev(`${j}.spans.map(s=>s.id).join()`), 'f1,f2');
  // unjoin: both fibers back with the joined optics, the second set from the shelf; the open cut follows its span
  ev(`ACT.unjoinDf({id:${j}.id})`);
  assert.equal(ev('S.links.some(x=>x.spans)'), false);
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(['f1','f2'].map(id=>{const l=S.links.find(x=>x.id===id);return [l.a,l.b,l.km,l.sys,l.pairs,l.ch.length,l.cut>S.day];}))`)),
    [['fra', 'ams', 900, 'cl', 2, 3, false], ['lon', 'ams', 900, 'roadm', 1, 3, true]]);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.spares)')), { tp16: 1, zr8: 2 });
  assert.deepEqual(errors, []);
});

test('Real optics: a join asks before it ends the rentals on its fibers; sanitize drops a join whose spans are gone', t => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  start(ev, ['optics']);
  fibers(ev);
  ev("S.biz.push({id:'b1',type:'wwave',link:'f2',city:'lon',city2:'ams',slots:1,rate:1000,name:'X',bw:1,reqs:[]})");
  ev("S.biz.push({...S.biz[0],id:'b2',link:'other'})");
  ev("UI.sel={type:'link',id:'f1'};ACT.joinDf({id:'f1',to:'f2'})");
  assert.equal(ev('S.links.some(x=>x.spans)'), false, 'the first tap only asks');
  assert.equal(ev('S.biz.length'), 2);
  // one more customer signs between the taps: it asks again
  ev("S.biz.push({...S.biz[0],id:'b3',link:'f1'});ACT.joinDf({id:'f1',to:'f2'})");
  assert.equal(ev('S.links.some(x=>x.spans)'), false);
  ev("ACT.joinDf({id:'f1',to:'f2'})");
  assert.equal(ev('S.biz.map(b=>b.id).join()'), 'b2', 'only the customers on the two fibers go');
  const j = "S.links.find(x=>x.spans)";
  assert.ok(ev(`!!${j}`));
  // spans with a broken chain: the joined fiber goes, its optics to the shelf, nothing new appears
  ev(`${j}.spans[1].b='par';S=migrate(JSON.parse(JSON.stringify(S)));compute()`);
  assert.equal(ev(`S.links.filter(x=>x.kind==='df').length`), 0, 'no fiber made up from a broken join');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.spares)')), { tp16: 7, zr8: 2 }, 'its three optics are on the shelf');
  assert.deepEqual(errors, []);
});

test('Real optics: a join runs the weakest line system on every pair, Metro Gnome only within its span; unjoin restores each pair', t => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  start(ev, ['optics']);
  const push = (id, a, b, km, sysP, o = {}) => ev(`S.links.push(Object.assign({id:'${id}',a:'${a}',b:'${b}',kind:'df',own:true,sys:'${sysP[0]}',sysP:${JSON.stringify(sysP)},pairs:${sysP.length},ch:[],km:${km},sub:false,cable:null,ready:0,day:0,cut:0,mo:1,trench:'${id}'},${JSON.stringify(o)}));compute()`);
  push('x', 'fra', 'ams', 900, ['scl', 'roadm'], { ch: ['tp16', 'tp16'] });
  push('y', 'lon', 'ams', 900, ['cl', 'cl', 'cl'], { ch: ['tp16'] });
  ev("S.links.find(l=>l.id==='x').pDown={p:1,until:S.day+1}");
  assert.equal(ev(`jnWhy(${L('x')},${L('y')})`), ev("tr('joins.why_maint',{a:'Frankfurt',b:'Amsterdam'})"), 'not while a pair is down');
  ev("delete S.links.find(l=>l.id==='x').pDown;S.links.find(l=>l.id==='y').mnt={day:S.day+7,p:0}");
  assert.ok(ev(`jnWhy(${L('x')},${L('y')})`).length > 0, 'nor with a maintenance night booked');
  ev("delete S.links.find(l=>l.id==='y').mnt;ACT.joinDf({id:'x',to:'y'})");
  const j = 'S.links.find(x=>x.spans)';
  assert.deepEqual(JSON.parse(ev(`JSON.stringify([${j}.sys,${j}.pairs,${j}.sysP,${j}.ch])`)), ['roadm', 2, ['roadm', 'roadm'], ['tp16']], 'the weakest system on the smaller count of pairs');
  ev(`ACT.unjoinDf({id:${j}.id})`);
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(['x','y'].map(id=>{const l=S.links.find(z=>z.id===id);return [l.sysP,l.pairs,l.ch];}))`)),
    [[['scl', 'roadm'], 2, ['tp16']], [['cl', 'cl', 'cl'], 3, ['tp16']]], 'each span gets its own line systems back');
  // Metro Gnome has no huts: 120 km per optical span, the joined length counted
  push('m1', 'fra', 'par', 100, ['metro']);
  push('m2', 'par', 'lon', 100, ['roadm']);
  assert.match(ev(`jnWhy(${L('m1')},${L('m2')})`), /120/);
  ev("S.links.find(l=>l.id==='m2').regen=1;ACT.joinDf({id:'m1',to:'m2'})");
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(S.links.filter(x=>x.spans).map(x=>[x.sysP,x.regen]))`)), [[['metro'], 1]], 'a regen site at the join keeps its spans short');
  assert.deepEqual(errors, []);
});

test('Real optics: some spare pairs join one way and some another; the rest, its optics and its rentals stay', t => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  start(ev, ['optics']);
  fibers(ev);
  ev("ACT.buildPop({city:'par'});closeModal();S.pops.par.rgen=13;S.pops.par.routers=8;S.links.push({id:'f3',a:'ams',b:'par',kind:'df',own:true,sys:'roadm',pairs:1,ch:[],km:500,hc:true,sub:false,cable:null,ready:0,day:0,cut:0,mo:300,trench:'f3'});" +
    "S.biz.push({id:'b1',type:'wwave',link:'f2',city:'lon',city2:'ams',slots:1,rate:1000,name:'X',bw:1,reqs:[]});compute()");
  const J = x => JSON.parse(ev(`JSON.stringify(${x})`)), at = (a, b) => ev(`S.links.find(l=>l.spans&&edgeKey(l)===edgeKey({a:'${a}',b:'${b}'})).id`);
  const f2 = J(`(l=>[l.ch,l.pairs|0,l.mo])(${L('f2')})`), cash = ev('S.cash');
  ev("ACT.joinPairs({id:'f1',to:'f2',n:23})");
  assert.equal(ev('S.links.length'), 3, 'f1 has two pairs lit: 22 to spare');
  ev("ACT.joinPairs({id:'f1',to:'f2',n:4});ACT.joinPairs({id:'f3',to:'f2',n:2})");
  const fl = at('fra', 'lon'), pl = at('par', 'lon');
  assert.ok(ev('S.cash') < cash, 'a line system for each');
  assert.deepEqual(J(`['f1','f2','f3','${fl}','${pl}'].map(id=>trCap(S.links.find(l=>l.id===id)))`), [20, 18, 22, 4, 2]);
  assert.deepEqual(J(`(l=>[l.ch,l.pairs|0,l.mo])(${L('f2')})`), f2, 'what is lit stays');
  assert.equal(ev("S.biz.map(b=>b.link).join()"), 'f2', 'and so does its customer');
  // the trench's huts are paid once, however many fibers share it
  assert.equal(ev("(m=>S.links.reduce((n,l)=>n+m.get(l),0))(sysAmpMo(S.day))"), ev("S.links.filter(l=>!l.spans).reduce((n,l)=>n+ampCount(l.km)*HUT_MO,0)"));
  // one dig-up in the shared trench takes all three down, the fiber beside it stays up
  assert.deepEqual(J("S.links.map(l=>cutHits(l,'f2'))"), [false, true, false, true, true]);
  // it lights no more pairs than it holds, and has none to sell once they are lit
  ev(`{const l=${L(pl)};for(let i=0;i<4;i++){l.ch=Array(200).fill('zr8');ACT.addPair({id:l.id});}l.ch=['tp16'];}compute()`);
  assert.equal(ev(`pN(${L(pl)})`), 2);
  assert.equal(ev(`pairFree(${L(pl)})`), false);
  // a longer chain knows every trench under it, in hollow core where it was
  ev(`ACT.joinPairs({id:'${pl}',to:'f1',n:1})`);
  assert.equal(ev('S.links.length'), 5, 'no spare pair, no join');
  // a save keeps the shares; an edited one never gets more pairs than the trench holds
  ev('S=migrate(JSON.parse(JSON.stringify(S)));compute()');
  assert.deepEqual(J(`['f1','f2','f3','${fl}','${pl}'].map(id=>trCap(S.links.find(l=>l.id===id)))`), [20, 18, 22, 4, 2]);
  assert.ok(ev(`(()=>{const s=JSON.parse(JSON.stringify(S));for(const l of s.links){delete l.pc;}s.links.find(l=>l.id==='${fl}').spans[1].pc=23;const z=migrate(s);return z.links.flatMap(jnLeaves).filter(p=>digKey(p)==='f2').reduce((n,p)=>n+(p.pc||PAIRS_RW),0);})()`) <= 24);
  // unjoined, the pairs go back into their fibers with the optics; given up, they and the right of way go to what is left
  ev(`ACT.unjoinDf({id:'${pl}'})`);
  assert.deepEqual(J("['f2','f3'].map(id=>[trCap(S.links.find(l=>l.id===id)),S.links.find(l=>l.id===id).ch.filter(o=>o==='tp16').length])"), [[20, 4], [24, 1]]);
  ev("S.biz=[];ACT.rmLink({id:'f2'});ACT.rmLink({id:'f2'})");
  assert.equal(ev(`${L(fl)}.mo`), 200);
  assert.equal(ev(`trCap(${L(fl)}.spans[1])`), 24);
  assert.deepEqual(errors, []);
});

test('Real optics: a chain of joined fibers keeps every trench, and comes apart at an optical site too', t => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  start(ev, ['optics']);
  fibers(ev);
  ev(`${L('f1')}.hc=true;S.links.push({id:'f3',a:'lon',b:'par',kind:'df',own:true,sys:'roadm',pairs:1,ch:[],km:400,sub:false,cable:null,ready:0,day:0,cut:0,mo:1,trench:'f3'});ACT.buildPop({city:'par'});closeModal();compute()`);
  const lat = ev('S.links.reduce((a,l)=>a+linkLat(l),0)');
  ev("ACT.joinDf({id:'f1',to:'f2'});ACT.joinDf({id:S.links.find(l=>l.spans).id,to:'f3'})");
  assert.equal(ev('linkUnits(S.links[0]).sort().join()'), 'f1,f2,f3');
  assert.ok(Math.abs(ev('linkLat(S.links[0])') - lat) < 1e-9);
  ev("ACT.unjoinDf({id:S.links[0].id})");
  // Amsterdam becomes an optical site: the two spans end there dark, the optics are on the shelf, a customer is asked about
  ev("ACT.addCh({id:S.links.find(l=>l.spans).id,o:'tp16'});delete S.pops.ams;S.roadm={ams:{d:0,s:1}};compute()");
  const j = ev('S.links.find(l=>l.spans).id'), n = ev(`${L(j)}.ch.length`), sp = ev("S.spares.tp16|0");
  ev(`S.biz=[{id:'b1',type:'wwave',link:'${j}',city:'fra',city2:'lon',slots:1,rate:1000,name:'X',bw:1,reqs:[]}];ACT.unjoinDf({id:'${j}'})`);
  assert.equal(ev('S.links.some(l=>l.spans)'), true, 'the first tap only asks');
  ev(`ACT.unjoinDf({id:'${j}'})`);
  assert.deepEqual(JSON.parse(ev("JSON.stringify([S.links.some(l=>l.spans),S.biz.length,S.links.filter(l=>l.id!=='f3').map(l=>l.ch.length),S.spares.tp16])")), [false, 0, [0, 0], sp + n]);
  assert.deepEqual(errors, []);
});

test('Without Real optics no join is offered', t => {
  const { ev, errors, dom } = load();
  t.after(() => dom.window.close());
  start(ev, []);
  fibers(ev);
  assert.equal(ev(`jnCands(${L('f1')}).length`), 0);
  ev("UI.sel={type:'link',id:'f1'};renderAll()");
  assert.equal(ev(`document.querySelectorAll('#panelBody [data-act="joinDf"]').length`), 0);
  ev("ACT.joinDf({id:'f1',to:'f2'})");
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(S.links.filter(x=>x.kind==='df').map(x=>x.id))`)), ['f1', 'f2']);
  assert.deepEqual(errors, []);
});
})();

// ─── renting-spectrum ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Real optics (docs/optical-rework.md, Proposal 9): 75 GHz blocks rented on a computer-run carrier's line system and lit
// with your own optics, as its tenant. Frankfurt–Berlin's host runs a Sienna system that takes channels up to 300 GHz,
// Frankfurt–Milan's a Knockia one (300 GHz), Frankfurt–Amsterdam's a Sienna one that takes nothing over 150 GHz.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Tenant','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e12;S.lvl=LEVELS.length;S.inc=[];S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;
  for(const c of ['fra','ber','mil','ams'])if(!S.pops[c])ACT.buildPop({city:c});closeModal();for(const c in S.pops)S.pops[c].rgen=RG.length-1`);
const rent = (ev, b, blocks = 4, term = 1) => ev(`(()=>{ACT.orderSpec({a:'fra',b:'${b}',blocks:${blocks},term:${term}});const l=S.links.find(l=>l.kind==='spec'&&l.b==='${b}');if(l){S.day=l.ready;compute();}return l?l.id:null;})()`);
const L = id => `S.links.find(l=>l.id==='${id}')`;

test('Real optics: rented spectrum lights only what its blocks hold, with your optics and ports', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  assert.deepEqual(JSON.parse(ev("JSON.stringify(['ber','mil','ams'].map(b=>SPX_HOSTS[rsHost('fra',b)].w))")), [300, 300, 150]);
  const id = rent(ev, 'ber', 4);
  assert.ok(id, 'rented');
  assert.ok(ev(`(()=>{const r=${L(id)}.mo/(rsBlockMo('fra','ber',1)*4);return r>0.6&&r<1.6;})()`), 'priced per block from the route market (a week of heat later)');
  assert.equal(ev(`linkDown(${L(id)})`), true, 'dark until optics go in');
  const p0 = ev("portsUsed('ber')");
  ev(`ACT.addCh({id:'${id}',o:'tp16'});ACT.addCh({id:'${id}',o:'tp16'})`);
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(${L(id)}.ch)`)), ['tp16'], '300 GHz hold one 175 GHz transponder');
  ev(`ACT.addCh({id:'${id}',o:'zr4'});ACT.addCh({id:'${id}',o:'zr4'})`);
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(${L(id)}.ch)`)), ['tp16', 'zr4'], 'and one 75 GHz pluggable beside it');
  const lit = ev(`optG('tp16',${L(id)})+optG('zr4',${L(id)})`);
  assert.ok(lit > 0);
  assert.equal(ev(`capOf(${L(id)})`), lit);
  assert.equal(ev(`linkDown(${L(id)})`), false);
  assert.ok(ev("portsUsed('ber')") > p0, 'its optics take router ports');
  // Optics smuggled past the blocks light nothing more.
  ev(`${L(id)}.ch.push('tp16','tp32');compute()`);
  assert.equal(ev(`capOf(${L(id)})`), lit, 'capped by the blocks');
  // A narrow host refuses wide optics.
  const n = rent(ev, 'ams', 4);
  ev(`ACT.addCh({id:'${n}',o:'tp16'})`);
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(${L(n)}.ch)`)), [], 'no 175 GHz channel on a 150 GHz host');
  assert.ok(ev(`rsChWhy(${L(n)},'tp16')`));
  // Neither joined to your own fiber nor ridden by an express wave: the line system and its ROADMs are the host's.
  ev(`S.links.push({id:'own',a:'fra',b:'ber',kind:'df',own:true,sys:'roadm',ch:[],km:450,ready:0,day:0,cut:0,mo:1,trench:'own'})`);
  assert.equal(ev(`jnWhy(${L(id)},S.links.find(l=>l.id==='own'))`), null);
  assert.equal(ev(`pwrOn(${L(id)})||lpGOn(${L(id)})>0`), false, 'and never power-limited for express waves');
  assert.ok(ev(`!lpGraph(75).get('fra')||lpGraph(75).get('fra').every(([,f])=>f.kind==='df')`));
  assert.equal(ev(`rsChWhy(${L(n)},'zr8')`), '');
  assert.deepEqual(errors, []);
});

test('Real optics: the host\'s line system decides which of your transponders are alien', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  // The host's line system is one of the game's own: Frankfurt–Berlin a Sienna C+L, Washington–Ashburn a Knockia Metro
  // Gnome (short enough), Frankfurt–Milan Open Sesame (alien to nobody, a little less reach).
  const sys = (a, b) => ev(`rsSys(rsHost('${a}','${b}'),rsKm('${a}','${b}').km)`);
  assert.deepEqual([sys('fra', 'ber'), sys('ash', 'was'), sys('fra', 'mil')], ['cl', 'metro', 'open']);
  const link = (a, b) => `{kind:'spec',a:'${a}',b:'${b}',km:rsKm('${a}','${b}').km,host:rsHost('${a}','${b}'),sys:rsSys(rsHost('${a}','${b}'),rsKm('${a}','${b}').km),blocks:4,ch:[]}`;
  const modes = (a, b, o) => JSON.parse(ev(`JSON.stringify(optModes('${o}',${link(a, b)}))`));
  const base = (o, x = 1) => JSON.parse(ev(`JSON.stringify(rchModes('${o}',true))`)).map(([g, r]) => [g, Math.round(r * x)]);
  assert.deepEqual(modes('fra', 'ber', 'tp16'), base('tp16'), 'Sienna on a Sienna host');
  assert.deepEqual(modes('fra', 'ber', 'tp16k'), base('tp16k', 0.85), 'Knockia on a Sienna host');
  assert.deepEqual(modes('ash', 'was', 'tp16'), base('tp16', 0.85), 'Sienna on a Knockia host');
  assert.deepEqual(modes('ash', 'was', 'tp16k'), base('tp16k'));
  assert.deepEqual(modes('fra', 'mil', 'tp16'), base('tp16', 0.95), 'Open Sesame: nobody is alien, the reach is its own');
  assert.deepEqual(modes('ash', 'was', 'zr8'), base('zr8'), 'ZR+ is never alien');
  assert.deepEqual(errors, []);
});

test('Real optics: a maintenance window and a host cut take rented spectrum down; a noisy neighbour slows it', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const id = rent(ev, 'ber');
  ev(`ACT.addCh({id:'${id}',o:'tp16'});compute();__reseed(5)`);
  const full = ev(`capOf(${L(id)})`);
  // A window booked for tomorrow: down for that night only.
  ev(`${L(id)}.mw=S.day+1;dayTick()`);
  assert.equal(ev(`linkDown(${L(id)})`), true, 'down on the night of the window');
  assert.ok(ev("S.inc.some(i=>i.type==='specmw')"));
  ev('dayTick()');
  assert.equal(ev(`linkDown(${L(id)})`), false, 'back the next day');
  // The host's cut: no rush repair.
  ev(`S.inc=[];rsCut(${L(id)},3);compute()`);
  assert.equal(ev(`linkDown(${L(id)})`), true);
  const inc = JSON.parse(ev("JSON.stringify(S.inc.find(i=>i.type==='speccut'))"));
  assert.equal(inc.cost, 0);
  ev(`ACT.fixInc({id:'${inc.id}'})`);
  assert.equal(ev(`linkDown(${L(id)})`), true, 'a tenant cannot hurry it');
  ev(`S.day=${inc.until}-1;dayTick()`);
  assert.equal(ev(`linkDown(${L(id)})`), false, 'back when the host has fixed it');
  // A noisy neighbour: one mode down until it settles.
  ev(`rsNoise(${L(id)},4);compute()`);
  const lo = ev(`capOf(${L(id)})`);
  assert.ok(lo > 0 && lo < full, 'one mode slower');
  ev(`S.day=${L(id)}.noisy-1;dayTick()`);
  assert.equal(ev(`capOf(${L(id)})`), full);
  assert.deepEqual(errors, []);
});

test('Real optics: no spectrum for rent where geopolitics keeps dark fiber off the market', () => {
  const { ev, errors } = load();
  start(ev, ['optics', 'geopolitics']);
  ev("ACT.buildPop({city:'sgn'});closeModal()");
  assert.equal(ev("dfAllowed('sgn','pnh')"), false);
  assert.equal(ev("rsWhy('sgn','pnh')"), ev("dfNoWhy('sgn','pnh')"));
  ev("ACT.orderSpec({a:'sgn',b:'pnh',blocks:4,term:1})");
  assert.equal(ev("S.links.some(l=>l.kind==='spec')"), false);
  ev("openLinkModal('sgn','pnh');ACT.dfMode({m:'df'});ACT.dfSrc({v:'spec'})");
  assert.equal(ev("$('modalCard').querySelectorAll('[data-act=orderSpec],[data-act=rsPick]').length"), 0);
  assert.deepEqual(errors, []);
});

test('Real optics: a save keeps a sound rented link and drops a broken one', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const id = rent(ev, 'ber', 4, 2);
  ev(`ACT.addCh({id:'${id}',o:'tp16'})`);
  const good = JSON.parse(ev(`JSON.stringify(${L(id)})`));
  const bad = [{ host: (good.host + 1) % 6 }, { blocks: 5 }, { term: 9 }, { mo: 0 }, { ready: 'x' }].map((x, i) => ({ ...good, ...x, id: 'bad' + i }));
  ev(`S.links.push(...${JSON.stringify(bad)});${L(id)}.noisy='soon';S=sanitize(JSON.parse(JSON.stringify(S)));compute()`);
  assert.deepEqual(JSON.parse(ev("JSON.stringify(S.links.filter(l=>l.kind==='spec').map(l=>l.id))")), [id]);
  assert.equal(ev(`'noisy' in ${L(id)}`), false);
  assert.ok(ev(`capOf(${L(id)})`) > 0, 'the sound one still carries');
  // Loaded into a game without Real optics, rented spectrum is gone.
  ev("S.rules.mods=[];S=sanitize(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev("S.links.some(l=>l.kind==='spec')"), false);
  assert.deepEqual(errors, []);
});

test('Real optics: a save never rents for nothing, and its scenario field cannot split the mode', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const id = rent(ev, 'ber', 4, 1);
  ev(`ACT.addCh({id:'${id}',o:'tp16'});S.links.push({id:'own',a:'fra',b:'mil',kind:'df',own:true,sys:'roadm',pairs:24,sysP:Array(24).fill('roadm'),ch:[],km:700,ready:0,day:0,cut:0,mo:1,trench:'own'})`);
  // A broken scenario field, a rent of nearly nothing and a term to the end of time.
  ev(`(()=>{const s=JSON.parse(JSON.stringify(S));s.scn=1;const l=s.links.find(l=>l.id==='${id}');l.mo=0.01;l.end=1e9;S=sanitize(s);compute();})()`);
  assert.equal(ev("'scn' in S"), false, 'no scenario');
  assert.equal(ev("optRw()"), true, 'so the Normal game keeps its Real optics');
  assert.equal(ev("(l=>l.pairs<=pairsMax(l))(S.links.find(l=>l.id==='own'))"), true, 'and every pair it allows');
  assert.ok(ev(`${L(id)}.mo>=rsMoMin('fra','ber',1)*4&&rsMoMin('fra','ber',1)>1`), 'never below the cheapest price the route has had');
  assert.ok(ev(`${L(id)}.end<=Math.max(${L(id)}.ready,S.day)+365`), 'one term at most');
  assert.deepEqual(errors, []);
});

test('Real optics: a transponder on rented spectrum takes the router ports of the rate a noisy neighbour leaves it', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  const id = rent(ev, 'ber', 4, 1);
  ev(`ACT.addCh({id:'${id}',o:'tp16'});S.pops.ber.rgen=RG.findIndex((r,i)=>portG(i)===400);compute()`);
  const ports = () => ev(`chPorts('tp16','ber',undefined,${L(id)})`);
  assert.equal(ports(), 4, '1.6T on 400G ports');
  ev(`rsNoise(${L(id)},4);compute()`);
  assert.equal(ev(`rsOptG('tp16',${L(id)})`), 1200);
  assert.equal(ports(), 3, 'one mode down, one port fewer');
  assert.deepEqual(errors, []);
});

test('Real optics: spectrum no optic in the game can light is never rented; one signed before hands back free (#585)', () => {
  const { ev, errors } = load();
  start(ev, ['optics']);
  // Fortaleza–Barranquilla, 4,482 km on land: its host lets nothing over 150 GHz on, the ZR+ pluggables do not reach,
  // and the transponders that would are wider than that.
  ev("for(const c of ['for','baq'])if(!S.pops[c])ACT.buildPop({city:c});closeModal()");
  assert.equal(ev("SPX_HOSTS[rsHost('for','baq')].w"), 150);
  ev("UI.rsN=16;openLinkModal('for','baq');ACT.dfMode({m:'df'});ACT.dfSrc({v:'spec'})");
  assert.equal(ev("$('modalCard').querySelector('[data-act=orderSpec]').disabled"), true, 'the Rent button is off');
  ev("ACT.orderSpec({a:'for',b:'baq',blocks:16,term:3})");
  assert.equal(ev("S.links.some(l=>l.kind==='spec')"), false, 'and the order is refused');
  // One signed before the rule keeps loading, says no regen site can help, and goes back without the rest of the term.
  ev("S.links.push({id:'old',a:'for',b:'baq',kind:'spec',host:rsHost('for','baq'),blocks:8,term:3,ch:[],mo:30000,day:0,ready:0,end:900,cut:0});S=sanitize(JSON.parse(JSON.stringify(S)));compute()");
  assert.ok(ev(`${L('old')}`), 'kept');
  assert.doesNotMatch(ev(`rsChWhy(${L('old')},'zr8')`), /Add a regen site/, 'no regen site goes on rented spectrum');
  assert.equal(ev(`rsBreak(${L('old')})`), 0);
  // Where an optic fits, renting goes on as before.
  assert.ok(rent(ev, 'ber'));
  assert.deepEqual(errors, []);
});

test('without Real optics nothing is offered for rent', () => {
  const { ev, errors } = load();
  start(ev, []);
  assert.ok(ev("rsWhy('fra','ber')"));
  ev("openLinkModal('fra','ber');ACT.dfMode({m:'df'});ACT.dfSrc({v:'spec'})");
  assert.equal(ev("$('modalCard').querySelectorAll('[data-act=orderSpec]').length"), 0);
  assert.equal(ev("[...$('modalCard').querySelectorAll('[data-act=dfSrc]')].some(b=>JSON.parse(b.dataset.args).v==='spec')"), false);
  ev("ACT.orderSpec({a:'fra',b:'ber',blocks:4,term:1})");
  assert.equal(ev("S.links.some(l=>l.kind==='spec')"), false);
  assert.deepEqual(errors, []);
});
})();

// ─── pair-pressure ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Pair Pressure scenario plays with Real optics, its own cable open and quick lead times, and its goal is a max flow
// over your own lit glass: parallel routes add up, the thinnest stretch caps each, express waves on it count once, and
// leased glass and rented spectrum count for nothing.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('Pair Pressure: Real optics, and Tbps on your own glass from Dallas to Frankfurt', () => {
  const { ev, errors } = load();
  ev("ACT.startScn({id:'pp',sure:1});if(UI.pendGame)ACT.pitchSkip();closeModal()");
  assert.ok(ev('optRw()&&cabOpen()'), 'Real optics on, your own cable open');
  assert.equal(ev("S.rules.preset+' '+rule('lead')"), 'oncall real', 'M4: On-call underneath');
  assert.equal(ev('leadDays(100)'), 10, 'quick lead times');
  const fib = (id, a, b, n, own = true) => ev(`S.links.push({id:'${id}',a:'${a}',b:'${b}',kind:'df',own:${own},sys:'roadm',ch:Array(${n}).fill('tp16'),km:kmBetween('${a}','${b}'),trench:'${id}',cut:0,day:0,ready:0,pairs:2});compute()`);
  const cap = (id) => ev(`dfCap(S.links.find(l=>l.id==='${id}'))`);
  fib('d1', 'dal', 'nyc', 40); fib('t1', 'nyc', 'fra', 10);
  assert.equal(ev('ppFlow()'), Math.min(cap('d1'), cap('t1')), 'the thinnest stretch caps a route');
  fib('d2', 'dal', 'chi', 10); fib('t2', 'chi', 'fra', 20);
  assert.equal(ev('ppFlow()'), Math.min(cap('d1'), cap('t1')) + Math.min(cap('d2'), cap('t2')), 'parallel routes add up');
  const f = ev('ppFlow()');
  assert.ok(f > ev('Math.min(dfCap(S.links.find(l=>l.id==="d1")),dfCap(S.links.find(l=>l.id==="t1")))') && f < ev('PP_G'));
  fib('x', 'nyc', 'fra', 50, false);
  assert.equal(ev('ppFlow()'), f, 'a leased fiber does not count');
  ev("S.links.push({id:'sp',a:'nyc',b:'fra',kind:'spec',host:'x',sys:'roadm',blocks:40,term:1,ch:Array(10).fill('tp16'),km:6000,own:false,trench:'sp',cut:0,day:0,ready:0});compute()");
  assert.equal(ev('ppFlow()'), f, 'rented spectrum does not count');
  // Express waves: one over your own fibers adds what it runs at (its spectrum is out of theirs); one over a lease does not.
  ev("S.cash=1e9;for(const c of ['dal','chi','nyc','fra'])if(!S.pops[c])ACT.buildPop({city:c});closeModal();S.lps.push({id:'w1',a:'dal',b:'fra',path:['d2','t2'],o:'tp16',regen:[]},{id:'w2',a:'dal',b:'fra',path:['d1','x'],o:'tp16',regen:[]});LPV++;compute()");
  const w = ev("lpRate(lpIx().by.get('w1'))");
  assert.ok(w > 0 && !ev("linkDown(lpIx().by.get('w1'))"));
  assert.equal(ev('ppFlow()'), f + w, 'an express wave on your own glass counts once');
  assert.equal(ev("SCN.find(x=>x.id==='pp').ok()"), f + w >= ev('PP_G'));
  assert.equal(ev('scnProg().items.length'), 1);
  assert.deepEqual(errors, []);
});
})();
