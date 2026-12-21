const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');
const fs = require('node:fs');
const path = require('node:path');

function start(ev) { ev("ACT.start({});S.cash=1e9;S.lvl=4;for(const g of GOALS)S.done[g.id]=0"); }

test('South America: no land route over the Darién Gap, the Andes cost double, IX.brrr is cheap', () => {
  const { ev } = load();
  start(ev);
  assert.equal(ev("isSub('pan','bog')"), true, 'Panama to Bogotá is subsea');
  assert.equal(ev("isSub('mia','sao')"), true);
  assert.equal(ev("isSub('bue','sao')"), false);
  assert.equal(ev("landMult('scl','bue')"), 2);
  assert.equal(ev("landMult('bue','sao')"), 1);
  assert.match(ev("landWhy('scl','bue')"), /Andes/);
  assert.equal(ev("regionMult('sao')"), 1.6);
  ev("ACT.buildPop({city:'sao'})");
  assert.ok(ev("ixPortMo('sao',1)") < ev("PORT[1].ix*0.5"), 'nonprofit IX ports are cheap');
  ev("selectCity('sao');ACT.tab({t:'peer'})");
  assert.match(ev("document.getElementById('panelBody').textContent"), /Run by a nonprofit/);
});

test('UAE: duopoly fiber only, no dark fiber, free-zone license', () => {
  const { ev, errors } = load();
  start(ev);
  assert.equal(ev("dfAllowed('dxb','auh')"), false);
  assert.equal(ev("dfAllowed('dxb','ruh')"), true);
  assert.equal(ev("landMult('dxb','fuj')"), 3);
  assert.equal(ev("popCost('auh')-popCost('fra')"), ev('UAE_LIC'));
  ev("ACT.buildPop({city:'dxb'});UI.lmode='df';openLinkModal('dxb','auh')");
  assert.match(ev("document.getElementById('modalCard').textContent"), /No dark fiber inside the UAE/);
  ev("UI.lmode='wave';openLinkModal('dxb','auh')");
  assert.match(ev("document.getElementById('modalCard').textContent"), /licensed operators/);
  ev("closeModal()");
  assert.deepEqual(errors, []);
});

test('metro diversity: a second site keeps half the POP up and uplinks follow their site', () => {
  const { ev, errors } = load();
  start(ev);
  ev("ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyTransit({city:'fra',net:'lvl',tier:1});compute()");
  const cap0 = ev("nodeCap('fra')");
  ev("ACT.addSite({city:'fra'})");
  assert.ok(ev("S.pops.fra.site2"));
  ev("ACT.siteSet({k:'t',id:S.transit[1].id,s:'b'})");
  assert.equal(ev("S.transit[1].site"), 'b');
  // a power cut in site A: the POP stays up at half capacity, only site-B transit works
  ev("addInc({type:'site',ref:'fra',site:'a',until:S.day+3,msg:'x',cost:0});compute()");
  assert.equal(ev("popUp('fra')"), true);
  assert.equal(ev("nodeCap('fra')"), cap0 / 2);
  assert.equal(ev("R.useT[S.transit[0].id]||0"), 0, 'site A transit is dark');
  assert.ok(ev("R.useT[S.transit[1].id]") > 0, 'site B transit carries traffic');
  // the incident path also uses the second site
  ev("S.inc=[];S.pops.fra.gen=false;for(let i=0;i<500&&!S.inc.some(x=>x.type==='site'||x.type==='ring');i++){fireFailure();S.inc=S.inc.filter(x=>x.type==='site'||x.type==='ring');for(const c in S.pops)S.pops[c].down=0;}");
  assert.ok(ev("S.inc.some(x=>x.type==='site'||x.type==='ring')"), 'site outages and ring cuts happen');
  ev("selectCity('fra');ACT.tab({t:'infra'})");
  assert.match(ev("document.getElementById('panelBody').textContent"), /Metro diversity/);
  ev("selectCity('fra');ACT.tab({t:'up'})");
  assert.match(ev("document.getElementById('panelBody').textContent"), /Site:/);
  assert.deepEqual(errors, []);
});

test('#8 ports can be split across both buildings, so one dark site only halves them', () => {
  const { ev, errors } = load();
  start(ev);
  ev("ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyIx({city:'fra',tier:1,signed:true});ACT.rs({city:'fra'});ACT.addSite({city:'fra'});compute()");
  const full = ev("ixCap('fra')");
  const cash0 = ev("S.cash");
  ev("ACT.siteSet({k:'ix',id:'fra',s:'ab'})");
  assert.equal(ev("(S.ixn||{}).fra"), 2, 'choosing Both adds a second member');
  assert.equal(ev("S.ixSite.fra"), 'ab');
  assert.ok(ev("S.cash") < cash0, 'and charges for it');
  const two = ev("ixCap('fra')");
  ev("addInc({type:'site',ref:'fra',site:'a',until:S.day+3,msg:'x',cost:0});compute()");
  assert.ok(ev("ixCap('fra')") > 0 && ev("ixCap('fra')") < two, 'site A dark: the IX port runs on its site-B half');
  assert.ok(ev("R.useIx.fra||0") > 0, 'and still carries traffic');
  ev("ACT.siteSet({k:'t',id:S.transit[0].id,s:'ab'});compute()");
  assert.equal(ev("S.transit[0].n"), 2);
  assert.ok(ev("R.useT[S.transit[0].id]||0") > 0, 'split transit survives the dark site');
  ev("ACT.lagT({id:S.transit[0].id,d:-1})");
  assert.equal(ev("S.transit[0].site"), 'a', 'one member left: back in one building');
  ev("selectCity('fra');ACT.tab({t:'infra'})");
  assert.match(ev("document.getElementById('panelBody').textContent"), /split/);
  assert.ok(full > 0);
  assert.deepEqual(errors, []);
});

test('routers: wave and port sizes match what the box can actually take', () => {
  const { ev } = load();
  start(ev);
  assert.equal(ev("LT.map(t=>t.n).join()"), '10G,100G,400G,800G,1.6T,6.4T,12.8T');
  assert.equal(ev("PORT[RG[3].maxP].n"), '1.6T', 'the 1.6T router has 1.6T ports');
  assert.equal(ev("LT[RG[2].maxLT].n"), '800G', 'an 800G router stops at 800G waves');
  assert.equal(ev("LT[RG[3].maxLT].n"), '6.4T');
  // an old save with a 1.6T wave (old tier 3) keeps its 1.6T wave after migration
  const old = ev("(()=>{const s=JSON.parse(JSON.stringify(S));delete s.ltv;s.links=[{id:'x',a:'fra',b:'ams',kind:'wave',tier:3,km:364,mo:1,cut:0}];s.pops.ams={day:0,routers:1};return JSON.stringify(s)})()");
  assert.equal(ev(`LT[migrate(JSON.parse(${lit(old)})).links[0].tier].n`), '1.6T');
});

test('#10 your own IX fabric can be upgraded, and grows', () => {
  const { ev, errors } = load();
  start(ev);
  ev("ACT.buildPop({city:'mex'});ACT.foundIx({city:'mex'});compute()");
  assert.equal(ev("ixCap('mex')"), 400);
  ev("ACT.myIxUp({city:'mex'});compute()");
  assert.equal(ev("ixCap('mex')"), 1600);
  assert.equal(ev("myFab('mex').max"), 20);
  ev("selectCity('mex');ACT.tab({t:'peer'})");
  assert.match(ev("document.getElementById('panelBody').textContent"), /Your own fabric · 1.6T/);
  assert.deepEqual(errors, []);
});

test('several exchanges per city: overlapping members, cheaper challengers, separate ports', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;ACT.buildPop({city:'ams'})");
  assert.deepEqual(JSON.parse(ev("JSON.stringify(ixIdsIn('ams'))")), ['ams', 'ams~2', 'ams~3']);
  const a = JSON.parse(ev("JSON.stringify(ixMembers('ams'))")), b = JSON.parse(ev("JSON.stringify(ixMembers('ams~2'))"));
  assert.ok(a.some(x => b.includes(x)), 'shared members');
  assert.ok(b.some(x => !a.includes(x)) && a.some(x => !b.includes(x)), 'and different ones');
  assert.ok(ev("ixPortMo('ams~2',1)") < ev("ixPortMo('ams',1)"), 'challenger is cheaper');
  ev("ACT.buyIx({city:'ams~2',tier:1});ACT.rs({city:'ams~2'});compute()");
  assert.equal(ev("S.ixp['ams~2']"), 1);
  assert.equal(ev("S.ixp.ams"), undefined);
  assert.ok(ev("ixSessions('ams~2').size") > 3);
  assert.ok(ev("R.sessions") > 3);
  ev("ACT.peerAll({city:'ams~2'})");
  ev("selectCity('ams');ACT.tab({t:'peer'})");
  const t = ev("document.getElementById('panelBody').textContent");
  assert.match(t, /3 exchanges compete/);
  assert.match(t, /NL-Nyx/);
  ev("save();load2=JSON.parse(slotRaw(UI.slot));sanitize(load2)");
  assert.equal(ev("load2.ixp['ams~2']"), 1, 'saves keep challenger ports');
  ev("ACT.cancelIx({city:'ams~2'});ACT.cancelIx({city:'ams~2'})");
  assert.equal(ev("S.ixp['ams~2']"), undefined);
  assert.equal(ev("Object.keys(S.peers).some(k=>k.endsWith('@ams~2'))"), false);
  assert.deepEqual(errors, []);
});

test('router ports are finite: plugging in fills them, more routers or bigger models add room', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=4;for(const g of GOALS)S.done[g.id]=0;ACT.buildPop({city:'ams'})");
  assert.equal(ev("portsMax('ams')"), 8, 'one Rusty has 8 ports');
  ev("for(const n of ['cog','lvl','tly','ntt','drz','tng'])ACT.buyTransit({city:'ams',net:n,tier:1});ACT.buyIx({city:'ams',tier:1});ACT.buyIx({city:'ams~2',tier:1})");
  assert.equal(ev("portsUsed('ams')"), 8);
  ev("ACT.buyIx({city:'ams~3',tier:1})");
  assert.equal(ev("S.ixp['ams~3']"), undefined, 'no ninth port');
  assert.match(ev("document.getElementById('toasts').textContent"), /No free router ports/);
  ev("ACT.buyIx({city:'ams~3',tier:0})");
  assert.equal(ev("S.ixp['ams~3']"), undefined, 'not even a 10G breakout');
  ev("ACT.addRouter({city:'ams'})");
  assert.equal(ev("portsMax('ams')"), 16);
  ev("ACT.buyIx({city:'ams~3',tier:0})");
  assert.equal(ev("S.ixp['ams~3']"), 0);
  assert.equal(ev("portsUsed('ams')"), 8.25, '10G rides a breakout');
  ev("ACT.rmRouter({city:'ams'})");
  assert.equal(ev("S.pops.ams.routers"), 2, 'cannot remove a router whose ports are in use');
  const arr = ev("RG.findIndex(r=>/Arrrhipster 7280/.test(r.n))");
  assert.ok(arr > 0);
  ev(`ACT.upRouter({city:'ams',g:${arr}})`);
  assert.equal(ev("S.pops.ams.rgen"), arr, 'swapped to the Arrrhipster');
  assert.equal(ev("portsMax('ams')"), 96);
  assert.equal(ev("bootMin('ams')") < 30, true, 'boots fast');
  ev("selectCity('ams');ACT.tab({t:'infra'});ACT.models()");
  assert.match(ev("document.getElementById('panelBody').textContent"), /Knockia/);
  const mk = ev("RG.findIndex(r=>/Mikrowtik/.test(r.n))");
  ev("ACT.buyTransit({city:'ams',net:'cog',tier:2})");
  assert.equal(ev("S.transit.find(t=>t.net==='cog'&&t.city==='ams').tier"), 2);
  ev(`ACT.upRouter({city:'ams',g:${mk}})`);
  assert.equal(ev("S.pops.ams.rgen"), arr, 'a smaller model that cannot fit is refused');
  assert.ok(ev("RG.every(r=>r.ports>0&&r.cls>=0&&r.maxP<PORT.length)"));
  assert.deepEqual(errors, []);
});

test('Sparkly Seabone is a Tier 1 now, but old saves keep the five they played for', () => {
  const { ev, errors } = load();
  ev("ACT.start({})");
  assert.equal(ev("NET.skl.type"), 't1');
  assert.ok(ev("NET.skl.pops.includes('nyc')&&NET.skl.pops.includes('sao')&&NET.skl.pops.includes('pmo')"));
  assert.equal(ev("t1Need().length"), 10, 'new games need all ten, AT&Tease (#155), Doitsche and Tangerine (#194) and Gin & Transit included');
  ev("S.t1v=4");
  assert.equal(ev("t1Need().length"), 9, 'saves from before Gin & Transit keep nine');
  ev("S.t1v=3");
  assert.equal(ev("t1Need().length"), 7, 'saves from before Doitsche and Tangerine keep seven');
  ev("S.t1v=2");
  assert.equal(ev("t1Need().length"), 6, 'saves from before AT&Tease keep six');
  ev("delete S.t1v");
  assert.equal(ev("t1Need().length"), 5, 'older saves keep five');
  assert.deepEqual(errors, []);
});

test('Australia: hard mode start in Sydney, dear transit and waves, cheap IX ports, NBN takes its cut', () => {
  const { ev, errors } = load();
  ev("showTitle();ACT.titleStep({s:'co'})");
  assert.ok(ev("!!document.querySelector('#homeSel optgroup:first-child option[value=syd]')"), 'Sydney is among the suggested homes');
  ev("ACT.titleStep({s:'home'});UI.tco=null;ACT.pickStart({city:'syd'});ACT.start({});S.cash=1e9;S.lvl=4;for(const g of GOALS)S.done[g.id]=0");
  assert.equal(ev('S.home'), 'syd');
  assert.equal(ev("regionMult('syd')"), 3, 'transit into Australia costs more than Asia');
  assert.ok(ev("regionMult('syd')>regionMult('sin')&&regionMult('syd')<regionMult('icn')"));
  assert.ok(ev("regionMult('akl')") < ev('AU_TRANSIT'), 'Auckland is not priced like Australia');
  assert.equal(ev("regionMult('akl')"), ev("Math.round(1.8*txComp('akl')*10)/10"), 'Auckland pays the Oceania price, adjusted for its market');
  assert.equal(ev("waveMarket('syd','lax',true).reg"), 2.6, 'any subsea wave touching Australia');
  assert.equal(ev("waveMarket('mel','syd',false).reg"), 1.8);
  assert.ok(ev("ixPortMo('syd',1)<PORT[1].ix"), 'IX ports are the cheap exception');
  ev("ACT.buildPop({city:'fra'});ACT.buyTransit({city:'syd',net:'tsy',tier:1});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.launchBB({city:'syd'});ACT.launchBB({city:'fra'});compute()");
  assert.ok(ev("R.cityEye.fra*sfOf(R,'fra')") > 0, 'Frankfurt homes pay too, with no cut');
  const syd = ev("R.cityEye.syd*sfOf(R,'syd')*EYE_RATE*AU_ARPU");
  assert.ok(syd > 0);
  assert.ok(Math.abs(ev('R.cost.wholesale') - syd * ev('AU_WHOLESALE')) < 1e-6, 'the wholesale cut only comes off Australian homes');
  assert.equal(ev("eyeP('syd')"), ev("CITY.syd.P*eraMul()"), 'no extra volume cut on top of city size');
  assert.deepEqual(errors, []);
});

test('Fibre to the Basement: own fibre skips the wholesale cut but pays the levy, and the goal needs five cities and two cables out', () => {
  const { ev, errors } = load();
  ev("ACT.startScn({id:'fttb',sure:1})");
  assert.equal(ev('S.scn.id'), 'fttb');
  assert.equal(ev('S.home'), 'syd');
  ev("S.cash=1e9;S.lvl=4;ACT.buyTransit({city:'syd',net:'tsy',tier:1});ACT.launchBB({city:'syd'});compute()");
  const rev = ev("R.cityEye.syd*sfOf(R,'syd')*EYE_RATE*AU_ARPU");
  assert.ok(rev > 0);
  assert.equal(ev('R.cost.wholesale'), 0, 'no wholesale cut on your own fibre');
  assert.ok(Math.abs(ev('R.cost.levy') - rev * ev('AU_LEVY')) < 1e-6, 'the levy instead');
  assert.equal(ev("SCN.find(s=>s.id==='fttb').ok()"), false);
  ev("for(const c of ['mel','bne','adl','per']){ACT.buildPop({city:c});ACT.launchBB({city:c});}");
  assert.equal(ev("SCN.find(s=>s.id==='fttb').ok()"), false, 'still needs cables overseas');
  ev("S.links.push({id:'x1',a:'syd',b:'tok',km:8000,sub:true,cable:'sushi',kind:'wave',tier:1,mo:1},{id:'x2',a:'per',b:'sin',km:4000,sub:true,cable:'avo',kind:'wave',tier:1,mo:1},{id:'x3',a:'mel',b:'hba',km:600,sub:true,cable:'ferry',kind:'wave',tier:1,mo:1})");
  assert.equal(ev('auExits()'), 2, 'Bass Strait does not count as overseas');
  assert.equal(ev("SCN.find(s=>s.id==='fttb').ok()"), false, 'still needs the traffic');
  ev('R.served=FTTB_G');
  assert.equal(ev("SCN.find(s=>s.id==='fttb').ok()"), true);
  assert.equal(ev("SCN_PROG.fttb().length"), 7);
  assert.deepEqual(errors, []);
});

test('old owned cables keep their latency and premium designs work without a leased route', () => {
  const { ev, dom, errors } = load();
  try {
    ev('ACT.start({})');
    assert.equal(ev("linkLat({kind:'df',own:true,sub:true,km:6405})"), 6405 * 1.1 / 200);
    assert.equal(ev("linkLat({kind:'df',own:true,sub:false,seaDesign:'express',km:6405})"), 6405 * 1.1 / 200, 'land fiber is unchanged');
    const q = JSON.parse(ev("JSON.stringify(['standard','optimized','express'].map(d=>seaQuote('cbo','nyc',d)))"));
    assert.ok(q[0].ms > q[1].ms && q[1].ms > q[2].ms);
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});

test('new subsea builds include chosen transmission packages in the quote and saved order', () => {
  const { ev, dom, errors } = load();
  try {
    ev("ACT.start({});S.cash=1e9;S.lvl=4;S.won=true;for(const g of GOALS)S.done[g.id]=0;ACT.buildPop({city:'sin'});ACT.buildPop({city:'lax'});UI.lmode='df';UI.dfSrc='cable';openLinkModal('sin','lax')");
    // Across the Pacific, where the two packages together lift it from 400G to 800G (#198).
    const baseline = JSON.parse(ev("JSON.stringify(seaQuote('sin','lax'))"));
    ev("document.querySelector('#modalCard [data-act=seaPackage][data-args*=terminal]').click();document.querySelector('#modalCard [data-act=seaPackage][data-args*=engineering]').click()");
    const quote = JSON.parse(ev("JSON.stringify(seaQuote('sin','lax','standard',{terminal:true,engineering:true}))"));
    assert.equal(quote.days, baseline.days + 210);
    assert.equal(quote.cost, baseline.cost + 5000000 + 12000000 + baseline.km * 1000);
    assert.equal(quote.ms, baseline.ms);
    const cash = ev('S.cash');
    ev('ACT.orderCable()');
    const cable = JSON.parse(ev('JSON.stringify(S.links[S.links.length-1])'));
    assert.equal(cash - ev('S.cash'), quote.cost);
    assert.equal(cable.ready - ev('S.day'), quote.days);
    assert.equal(cable.subterminal, cable.ready);
    assert.equal(cable.subengineering, cable.ready);
    assert.equal(ev("subUpgradeReady(S.links[S.links.length-1],'terminal')"), false);
    ev('S=migrate(JSON.parse(JSON.stringify(S)));S.day=S.links[S.links.length-1].ready');
    assert.equal(ev("subUpgradeReady(S.links[S.links.length-1],'terminal')"), true);
    assert.equal(ev("subUpgradeReady(S.links[S.links.length-1],'engineering')"), true);
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});

test('own subsea cables after #78: refunds of what was paid, upgrades a route needs, fresh choices', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e11;S.lvl=13;S.won=true;for(const g of GOALS)S.done[g.id]=0;for(const c of ['lon','nyc','syd'])if(!S.pops[c])ACT.buildPop({city:c})");
  const open = (a, b) => ev(`UI.pending=null;openLinkModal('${a}','${b}');ACT.ownCab()`);
  const q = (sel) => ev(`(()=>{const e=document.querySelector('#modalCard ${sel}');return e?e.textContent:null;})()`);
  // a low-latency cable called off at once returns 75% of what it really cost, not of a standard cable
  open('lon', 'nyc');
  assert.equal(ev("document.querySelectorAll('#modalCard button.start[data-act=seaDesign]').length"), 3, 'each design is one tappable card');
  ev("document.querySelector('#modalCard [data-act=seaDesign][data-args*=express]').click()");
  assert.match(q('button.start.on'), /Low latency/);
  const c0 = ev('S.cash'); ev('ACT.orderCable()');
  const lon = JSON.parse(ev("JSON.stringify(S.links.at(-1))")), paid = c0 - ev('S.cash');
  assert.equal(lon.seaDesign, 'express'); assert.equal(lon.paid, paid);
  assert.equal(ev('cabBack(S.links.at(-1))'), Math.round(paid * 0.75));
  assert.equal(ev('UI.seaDesign'), 'standard', 'the next order starts from the standard design');
  // its latency is worked out once per route, and stays the same
  const ms = ev('linkLat(S.links.at(-1))'); assert.equal(ev('linkLat(S.links.at(-1))'), ms); assert.ok(ev('SEA_XF.size') >= 1);
  // New York to Sydney needs premium terminals: the screen says so and will not order without them
  open('nyc', 'syd');
  assert.match(q('.why'), /Add Premium submarine terminals/);
  assert.doesNotMatch(ev("document.getElementById('modalCard').textContent"), /A leased .* wave on this route/, 'no leased wave reaches that far, so no comparison with one');
  assert.equal(ev("document.querySelector('#modalCard [data-act=orderCable]').disabled"), true);
  const n = ev('S.links.length'); ev('ACT.orderCable()'); assert.equal(ev('S.links.length'), n, 'the order itself checks too');
  ev("document.querySelector('#modalCard [data-act=seaPackage][data-args*=terminal]').click()");
  assert.equal(q('.why'), null); assert.match(q('[data-act=seaPackage][data-args*=terminal]'), /\+30 days/);
  // leaving and coming back to another route starts fresh
  open('lon', 'nyc'); assert.equal(ev('!!UI.seaterminal'), false);
  open('nyc', 'syd'); ev("document.querySelector('#modalCard [data-act=seaPackage][data-args*=terminal]').click();ACT.orderCable()");
  const syd = JSON.parse(ev("JSON.stringify(S.links.at(-1))"));
  assert.equal(syd.b, 'syd'); assert.equal(syd.subterminal, syd.ready);
  ev('S.day=S.links.at(-1).ready'); assert.equal(ev("optG('tp16',S.links.at(-1))"), 400, 'lit across 18,387 km');
  // engineering adds nothing once the terminals light it (#198); upgrades bought later count toward the price
  ev("S.links.at(-1).subengineering=undefined;ACT.subUpgrade({id:S.links.at(-1).id,k:'engineering'})");
  assert.equal(ev('S.links.at(-1).paid'), syd.paid);
  ev("S.links.at(-1).subterminal=undefined;ACT.subUpgrade({id:S.links.at(-1).id,k:'engineering'})");
  assert.ok(ev('S.links.at(-1).paid') > syd.paid);
  // sanitize keeps a sane price and drops junk
  ev("S.links.at(-1).paid='lots';S.links[0].paid=-5;S=sanitize(S)");
  assert.equal(ev('S.links.at(-1).paid'), undefined); assert.equal(ev('S.links[0].paid'), undefined);
  // advice about upgrades only on cables you own
  ev("S.links.push({id:'iru',a:'lon',b:'nyc',kind:'df',own:false,sub:true,km:30000,sys:'roadm',ch:[],ready:0,cut:0,mo:1})");
  assert.doesNotMatch(ev("chWhy(S.links.at(-1),'tp16')"), /submarine terminals/);
  assert.deepEqual(errors, []);
});

test('an old save with Australian POPs is told once that Australia changed', () => {
  const a = load();
  start(a.ev);
  a.ev("ACT.buildPop({city:'syd'});for(let d=0;d<3;d++)dayTick();delete S.auV;save()");
  const sv = a.ev("slotRaw(UI.slot)");
  const { ev, errors } = load({ storage: { 'sot-save-v1': sv } });
  assert.match(ev("S.log.map(e=>e.t).join(' | ')"), /Australia got more Australian/);
  assert.equal(ev("S.auV"), 1);
  assert.equal(ev("S.auNews"), undefined, 'only once');
  const again = load({ storage: { 'sot-save-v1': ev("save();slotRaw(UI.slot)") } });
  assert.equal(again.ev("S.log.filter(e=>/Australia got more Australian/.test(e.t)).length"), 1, 'not told twice');
  // a new game never sees it, and neither does a save without Australia
  const b = load(); start(b.ev); b.ev("for(let d=0;d<3;d++)dayTick();delete S.auV;save()");
  const c = load({ storage: { 'sot-save-v1': b.ev("slotRaw(UI.slot)") } });
  assert.doesNotMatch(c.ev("S.log.map(e=>e.t).join(' | ')"), /Australia got more/);
  assert.deepEqual(errors, []);
});

// Cities PeeringDB really lists a facility for: CITY_PDB entries that were pulled, not estimated (no "// est.").
const PDB_FAC = fs.readdirSync(path.join(__dirname, '../src/game/20-world')).filter((f) => /city-pdb/.test(f))
  .flatMap((f) => fs.readFileSync(path.join(__dirname, '../src/game/20-world', f), 'utf8').split('\n'))
  .filter((l) => !/est\./.test(l)).map((l) => l.match(/^ ([a-z0-9]+):\[([1-9]\d*),/)).filter(Boolean).map((m) => m[1]);
// A small city (P < 60) never sits within 300 km of a bigger city in the same country, unless it is a cable landing, a
// capital, a data-center campus town (campus: there for its power and land, not its people) or a real interconnection
// market: PeeringDB shows an exchange there (`ix`) or at least one facility (PDB_FAC).
const crowded = (ev) => JSON.parse(ev(`JSON.stringify((()=>{const ctry=c=>c.cc||(c.br&&'BR')||(c.au&&'AU')||(c.ca&&'CA')||'land:'+c.land,out=[],fac=new Set(${JSON.stringify(PDB_FAC)});
    for(const c of CITIES){if(c.off||c.P>=60||c.capital||c.campus||landing(c.id)||c.ix||fac.has(c.id))continue;
      for(const o of CITIES)if(o!==c&&!o.off&&o.P>c.P&&ctry(o)===ctry(c)&&kmBetween(c.id,o.id)<300)out.push(c.id+' near '+o.id+' ('+kmBetween(c.id,o.id)+' km)');}
    return out;})())`));

test('city density: a small town near a big city stays only as a real interconnection market', () => {
  const { ev, errors } = load();
  assert.ok(ev("CITY.dvn.P<60&&!CITY.dvn.capital&&kmBetween('dvn','chi')<300"), 'Davenport is small and near Chicago');
  assert.ok(!crowded(ev).some((b) => b.startsWith('dvn ')), 'the Quad Cities exchange keeps Davenport');
  ev("CITIES.push({id:'zzq',name:'Nowhere',land:'am',reg:'AM',cc:'US',st:'US-IL',P:5,ix:'',dc:'Shed',lon:-88,lat:41.6});CITY.zzq=CITIES[CITIES.length-1];CITY_LL.zzq=[-88,41.6]");
  assert.ok(crowded(ev).some((b) => b.startsWith('zzq near chi ')), 'a town with no exchange and no facility does not');
  assert.deepEqual(errors, []);
});

test('city density: no small city crowds a bigger one, Brazil is slimmer than Europe, and old saves keep retired cities', () => {
  const { ev, errors } = load();
  const bad = crowded(ev);
  // Towns kept on purpose although Tallinn is near: sorted by id, each with its reason. One that no longer needs it fails.
  const DENSE_OK = {
    hpa: 'Haparanda: the border crossing to Tornio, where the land route from Sweden into Finland runs',
    jhv: 'Jõhvi: the last stop on the land route from Tallinn towards Narva',
    trt: 'Tartu: Estonia\'s second city and its university and research network town',
  };
  const kept = bad.filter((b) => !DENSE_OK[b.split(' ')[0]]);
  assert.deepEqual(kept, [], 'add a bigger city, a capital flag or a cable landing, or mark it off');
  assert.deepEqual(Object.keys(DENSE_OK).filter((id) => !bad.some((b) => b.startsWith(id + ' '))), [], 'a stale exception');
  const br = ev("CITIES.filter(c=>c.br&&!c.off).length"), eu = ev("CITIES.filter(c=>c.reg==='EU'&&!c.off).length");
  assert.ok(br < eu * 0.7, `Brazil (${br}) well below Europe (${eu})`);
  // a new game never shows or offers a retired city
  ev("ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0");
  assert.equal(ev("cityOn('cpv')"), false);
  assert.equal(ev("OFFC.includes('cpv')"), false);
  assert.equal(ev("NETS.some(n=>{const p=netPlaces(n.id);return p.x.includes('cpv')||p.p.includes('cpv');})"), false);
  // an old save with a POP there keeps it, on the map and in routing
  ev("ACT.buildPop({city:'rec'});S.pops.cpv={day:0,bb:{d:5},boost:0,down:0,routers:1,gen:false};const o=JSON.parse(JSON.stringify(S));S=migrate(o);compute()");
  assert.ok(ev("!!S.pops.cpv&&cityOn('cpv')"));
  assert.ok(ev("R.cityDem.cpv>0"));
  ev('cam.x=CITY.cpv.x;cam.y=CITY.cpv.y;cam.z=6;draw(0)');
  assert.deepEqual(errors, []);
});
