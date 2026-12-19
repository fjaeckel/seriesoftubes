const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

function base(ev) {
  ev("ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
}

test('#4 several transits in one city share the load instead of filling one by one', () => {
  const { ev, errors } = load();
  base(ev);
  ev("ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyTransit({city:'fra',net:'lvl',tier:1});compute()");
  const u = JSON.parse(ev("JSON.stringify(S.transit.map(t=>R.useT[t.id]||0))"));
  assert.equal(u.length, 2);
  assert.ok(u[0] > 0 && u[1] > 0, `both carry traffic (${u})`);
  assert.ok(Math.abs(u[0] - u[1]) / (u[0] + u[1]) < 0.35, `roughly balanced (${u})`);
  // local exits still win over far ones: a transit in London is not used while Frankfurt has room
  ev("ACT.buildPop({city:'lon'});UI.via=null;openLinkModal('fra','lon');ACT.buildLink({tier:3});closeModal();ACT.buyTransit({city:'lon',net:'tly',tier:1});compute()");
  assert.equal(ev("R.useT[S.transit.find(t=>t.city==='lon').id]||0"), 0, 'remote transit stays idle');
  // backup-only still means backup only
  ev("S.transit[1].pref='low';compute()");
  assert.equal(ev("R.useT[S.transit[1].id]||0"), 0);
  assert.deepEqual(errors, []);
});

test('#5 export writes a file and import restores it, with checks', () => {
  const { ev, dom, errors } = load();
  const window = dom.window;
  base(ev);
  ev("S.name='Export Me';S.cash=1234567;compute()");
  let blobText = null;
  window.URL.createObjectURL = b => { blobText = b; return 'blob:x'; };
  window.URL.revokeObjectURL = () => {};
  window.HTMLAnchorElement.prototype.click = function () { window.__dl = this.download; };
  ev("ACT.exportSave()");
  assert.match(window.__dl, /^series-of-tubes-export-me-\d{4}-\d\d-\d\d\.json$/);
  const txt = ev("JSON.stringify({app:'series-of-tubes',version:APP_VERSION,S})");
  assert.ok(blobText);
  ev("S.cash=1;S.name='Other'");
  assert.match(ev(`parseSave('{"nope":1}').err`), /does not look/);
  assert.match(ev(`parseSave('not json').err`), /not valid JSON/);
  assert.match(ev(`parseSave(JSON.stringify(Object.assign(JSON.parse(${lit(txt)}).S,{lost:true}))).err`), /bankrupt/);
  ev(`UI.importing=parseSave(${lit(txt)}).s;ACT.importGo()`);
  assert.equal(ev("S.name"), 'Export Me');
  assert.equal(ev("S.cash"), 1234567);
  assert.equal(ev("JSON.parse(slotRaw(UI.slot)).name"), 'Export Me', 'saved on this device');
  ev("showHelp()");
  assert.match(ev("document.getElementById('modalCard').textContent"), /Export save.*Import a save/);
  assert.deepEqual(errors, []);
});

test('badges unlock with a rarity, persist across games, and secret ones stay hidden', () => {
  const { ev, errors } = load();
  base(ev);
  ev("localStorage.removeItem('sot-badges');S.ach={};compute();checkGoals();ACT.leftTab({t:'goals'});ACT.leftFold({k:'badges'})");
  let txt = ev("document.body.textContent");
  assert.match(txt, /Badges/);
  assert.match(txt, /\?\?\?/, 'secret badges are hidden');
  ev("ACT.buyIx({city:'fra',tier:1,signed:true});ACT.rs({city:'fra'});compute();checkGoals()");
  assert.ok(ev("S.ach.hello!==undefined"), 'first peering badge');
  assert.ok(ev("!!JSON.parse(localStorage.getItem('sot-badges')).hello"), 'remembered across games');
  ev("S.stats.sharks=3;checkGoals()");
  assert.ok(ev("S.ach.bait!==undefined&&S.ach.shark!==undefined"));
  ev("ACT.leftTab({t:'goals'})");
  txt = ev("document.body.textContent");
  assert.match(txt, /Legendary/);
  assert.equal(ev("GOALS.some(g=>g.id==='gi')&&GOALS.some(g=>g.id==='t10')"), true);
  assert.equal(ev("document.getElementById('hBank').className"), 'badge');
  assert.deepEqual(errors, []);
});

test('#17 #30 very long dark fiber runs in long-haul mode, and regen sites bring full speed back', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=4;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  // a 4,500+ km terrestrial dark fiber with a ROADM, like the one in #30
  ev("ACT.buildPop({city:'mos'});S.links.push({id:'lf',a:'lis',b:'mos',kind:'df',km:4551,sys:'roadm',ch:[],ready:0,mo:1000,day:0,cut:0});ACT.buildPop({city:'lis'});S.pops.lis.rgen=3;S.pops.mos.rgen=3;compute()");
  assert.equal(ev("chWhy(S.links.find(l=>l.id==='lf'),'tp16')"), '', 'the transponder fits now');
  ev("ACT.addCh({id:'lf',o:'tp16'});compute()");
  assert.equal(ev("dfCap(S.links.find(l=>l.id==='lf'))"), 1200, 'long-haul mode: 1.2T per channel');
  ev("ACT.regen({id:'lf',d:1});compute()");
  const l = "S.links.find(l=>l.id==='lf')";
  assert.equal(ev(`${l}.regen`), 1);
  assert.equal(ev(`spanKm(${l})`), 2276);
  assert.equal(ev(`dfCap(${l})`), 1600, 'one regen site: full 1.6T again');
  assert.ok(ev("R.cost.optical") >= ev("REGEN_MO"), 'regen huts cost rent');
  assert.match(ev("chWhy({km:20000,regen:0,sys:'roadm',ch:[],a:'lis',b:'mos'},'zr4')"), /regen site/, 'hopeless spans say what to do');
  // removing a regen site that optics still need is refused
  ev("S.links.find(l=>l.id==='lf').km=15000;ACT.regen({id:'lf',d:-1})");
  assert.equal(ev(`${l}.regen`), 1);
  ev("ACT.selLink({id:'lf'})");
  assert.match(ev("document.getElementById('panelBody').textContent"), /Regen sites/);
  assert.deepEqual(errors, []);
});

test('LACP trouble, partial packet loss and PMTUD black holes fire, hurt and clear', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=4;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  ev("ACT.buildPop({city:'ams'});UI.via=null;openLinkModal('fra','ams');ACT.buildLink({tier:1});closeModal();ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.lagT({id:S.transit[0].id,d:1});ACT.buyIx({city:'ams',tier:1});ACT.lagIx({city:'ams',d:1});S.day=100;compute()");
  const src = ev('failureRun.toString()').replace(/^function\* failureRun/, 'function*').replace('let tot=opts.reduce', "opts.splice(0,opts.length,['funny',1]);let tot=opts.reduce");
  const fire = (t) => { ev('window.__ff=' + src.replace('type=pick(f);}', `type='${t}';}`)); ev('runNow(__ff());compute()'); };
  for (let i = 0; i < 12; i++) { fire('lacp'); }
  assert.ok(ev("S.inc.some(i=>i.type==='lacp')"), 'LACP incidents fire');
  assert.ok(ev("S.transit[0].lacp||S.ev.ixlacp"), 'a LAG is degraded');
  fire('loss');
  const l = "S.links.find(l=>l.loss)";
  if (ev(`!!${l}`)) assert.ok(ev(`capOf(${l})<LT[${l}.tier].g`), 'loss cuts goodput');
  const dem = ev('R.served');
  fire('pmtud');
  assert.ok(ev("!!S.ev.pmtud&&S.inc.some(i=>i.type==='pmtud')"));
  assert.ok(ev('R.served') <= dem + 1e-6, 'some traffic never completes');
  for (const t of ['lacp', 'loss', 'pmtud']) assert.notEqual(ev(`incTitle('${t}')`), 'Incident');
  ev("for(const i of S.inc.slice())clearInc(i);compute()");
  assert.equal(ev("!!(S.transit[0].lacp||S.ev.pmtud||S.links.some(l=>l.loss)||(S.ev.ixlacp&&Object.keys(S.ev.ixlacp).length))"), false, 'everything clears');
  assert.deepEqual(errors, []);
});

test('decommissioning POPs, one or several, removes what is there and charges for the customers', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e8;S.lvl=4;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  ev("for(const c of ['ams','par','lon'])ACT.buildPop({city:c});const L=(a,b)=>{UI.via=null;openLinkModal(a,b);ACT.buildLink({tier:1});closeModal();};L('fra','ams');L('fra','par');L('ams','lon');ACT.buyTransit({city:'ams',net:'cog',tier:1});ACT.buyIx({city:'ams',tier:1});ACT.peerAll({city:'ams'});compute()");
  ev("S.biz.push({id:'b1',type:'l2vpn',name:'Tulip Bank',city:'ams',city2:'fra',bw:10,rate:300,reqs:[],mood:100,start:S.day},{id:'b2',type:'l2vpn',name:'Croissant Co',city:'par',city2:'fra',bw:5,rate:200,reqs:[],mood:100,start:S.day})");
  ev("selectCity('ams');ACT.tab({t:'infra'})");
  assert.match(ev("document.getElementById('panelBody').textContent"), /Decommission/);
  ev("ACT.decomOpen({city:'ams'})");
  assert.match(ev("document.getElementById('modalCard').textContent"), /Tulip Bank/);
  const cash = ev('S.cash');
  ev("ACT.decomToggle({city:'lon'});ACT.decomGo();compute()");
  assert.equal(ev("!!S.pops.ams||!!S.pops.lon"), false, 'both gone');
  assert.equal(ev("S.links.some(l=>[l.a,l.b].some(c=>c==='ams'||c==='lon'))"), false);
  assert.equal(ev("S.transit.length+Object.keys(S.ixp).length"), 0, 'ports and exchange go with them');
  assert.equal(ev("S.biz.map(b=>b.id).join()"), 'b2', 'only the Amsterdam customer is let go');
  assert.equal(cash - ev('S.cash'), 10 * 300 * 3, 'three months of the contract');
  // never the last one
  ev("ACT.decomOpen({});for(const c of Object.keys(S.pops))ACT.decomToggle({city:c});ACT.decomGo()");
  assert.ok(ev("Object.keys(S.pops).length") >= 1);
  assert.deepEqual(errors, []);
});

test('#13 #15 unhappy customers warn early, furious ones pause the game (optional)', () => {
  const { ev, errors } = load();
  base(ev);
  ev("S.biz.push({id:'b1',city:'fra',city2:null,reqs:[],name:'Llama Logistics',type:'dia',bw:5,rate:100,mood:100,since:-100});compute();ACT.speed({v:4})");
  const toasts = () => ev("document.getElementById('toasts').textContent");
  // service collapses: happiness falls through 60% (warning) then 30% (furious, paused)
  ev("bizSf=()=>0.6");
  for (let i = 0; i < 3; i++) ev('dayTick()');
  assert.match(toasts(), /Llama Logistics is getting unhappy/);
  assert.match(toasts(), /getting only 60%/, 'the warning says why');
  assert.equal(ev('UI.speed'), 4, 'a warning does not pause');
  for (let i = 0; i < 4 && ev('UI.speed') !== 0; i++) ev('dayTick()');
  assert.match(toasts(), /Llama Logistics is furious/);
  assert.equal(ev('UI.speed'), 0, 'furious pauses the game');
  assert.match(toasts(), /Game paused/);
  assert.equal(ev('UI.resumeSpeed'), 4, 'Resume goes back to the old speed');
  // the setting turns it off
  ev("ACT.ncSet({v:'z:cust'});setPref('warnUnhappy',false);S.biz.push({id:'b2',city:'fra',city2:null,reqs:[],name:'Snack Overflow',type:'dia',bw:5,rate:100,mood:100,since:-100});ACT.speed({v:2})");
  for (let i = 0; i < 5; i++) ev('dayTick()');
  assert.ok(ev("S.biz.find(b=>b.id==='b2').mood") < 30);
  assert.equal(ev('UI.speed'), 2, 'no pause with the setting off');
  assert.doesNotMatch(toasts(), /Snack Overflow is getting unhappy/);
  assert.equal(ev("JSON.parse(localStorage.getItem('sot-prefs')).npz.cust"), false, 'stored per device');
  assert.deepEqual(errors, []);
});

test('#45 unplugged optics go on a spares shelf, get reused for free, or sold for 40%', () => {
  const { ev, errors } = load();
  base(ev);
  ev("S.lvl=4;ACT.buildPop({city:'ams'});S.pops.fra.rgen=S.pops.ams.rgen=RG_TOP;S.links.push({id:'df1',a:'fra',b:'ams',kind:'df',km:450,sys:'roadm',ch:[],ready:0,mo:500,day:0,cut:0});compute()");
  const o = ev("Object.keys(OPT).find(k=>!chWhy(S.links[0],k))");
  const c0 = ev('S.cash');
  ev(`ACT.addCh({id:'df1',o:'${o}'})`);
  const price = c0 - ev('S.cash');
  assert.ok(price > 0);
  ev(`ACT.rmCh({id:'df1',o:'${o}'})`);
  assert.equal(ev(`S.spares['${o}']`), 1, 'the optic goes on the shelf');
  const c1 = ev('S.cash');
  ev(`ACT.addCh({id:'df1',o:'${o}'})`);
  assert.equal(ev('S.cash'), c1, 'plugging it back in is free');
  assert.equal(ev(`S.spares['${o}']`), 0);
  ev(`ACT.rmCh({id:'df1',o:'${o}'});ACT.sellSpare({o:'${o}'})`);
  assert.equal(ev('S.cash') - c1, Math.round(price * 0.4), 'sold for 40% of its price');
  ev(`ACT.sellSpare({o:'${o}'})`);
  assert.equal(ev('S.cash') - c1, Math.round(price * 0.4), 'nothing to sell twice');
  // the shelf survives a save and junk is cleaned
  ev(`S.spares={'${o}':2,nope:5,x:-1};S=migrate(JSON.parse(JSON.stringify(S)))`);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.spares)')), { [o]: 2 });
  // the whole stock of one optic sells at once, at the same price each
  const c2 = ev('S.cash');
  ev(`S.spares['${o}']=5;ACT.sellSpares({o:'${o}'})`);
  assert.equal(ev(`spareN('${o}')`), 0);
  assert.equal(ev('S.cash') - c2, 5 * ev(`spareValue('${o}')`));
  assert.deepEqual(errors, []);
});

test('#35 your own trench can light another fiber pair once a ROADMaster is full', () => {
  const { ev, errors } = load();
  base(ev);
  ev("S.lvl=4;ACT.buildPop({city:'ams'});S.pops.fra.rgen=S.pops.ams.rgen=RG_TOP;S.pops.fra.routers=S.pops.ams.routers=RMAX;S.links.push({id:'own1',a:'fra',b:'ams',kind:'df',own:true,km:450,sys:'roadm',ch:[],ready:0,mo:500,day:0,cut:0});compute()");
  assert.equal(ev("chMax(S.links[0])"), 64);
  ev("ACT.addPair({id:'own1'})");
  assert.equal(ev("S.links[0].pairs||1"), 1, 'not before the first pair is full');
  ev("S.links[0].ch=Array(64).fill('zr4');compute()");
  assert.match(ev("chWhy(S.links[0],'zr4')"), /full/);
  const c0 = ev('S.cash'), mo0 = ev('R.cost.optical');
  ev("ACT.addPair({id:'own1'})");
  assert.equal(ev('S.links[0].pairs'), 2);
  assert.equal(ev('chMax(S.links[0])'), 128);
  assert.equal(c0 - ev('S.cash'), ev('pairCost(S.links[0])'), 'a ROADMaster plus a chain of amplifiers');
  assert.ok(ev('R.cost.optical') > mo0, 'the new amplifier huts cost monthly');
  assert.ok(!/full/.test(ev("chWhy(S.links[0],'zr4')")), 'room for more channels');
  // leased fiber and the smaller line system stay at one pair
  ev("S.links.push({id:'iru',a:'fra',b:'ams',kind:'df',own:false,km:450,sys:'roadm',ch:Array(64).fill('zr4'),ready:0,mo:500,day:0,cut:0});ACT.addPair({id:'iru'})");
  assert.equal(ev("S.links[1].pairs||1"), 1);
  ev("S.links[0].pairs=99;S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.links[0].pairs'), 4, 'saves are clamped to four pairs');
  assert.deepEqual(errors, []);
});

test('save migration checks diversity using the imported cable unlock', () => {
  const { ev, dom, errors } = load();
  base(ev);
  ev(`window.__save=JSON.parse(JSON.stringify(S));__save.offers=[
    {id:'bad',type:'hyper',city:'jam',city2:'den',name:'x',bw:1600,rate:1,reqs:['diverse','netchill'],exp:40},
    {id:'good',type:'hyper',city:'fra',city2:'den',name:'y',bw:1600,rate:1,reqs:['diverse'],exp:40}
  ];__save.biz=[{...__save.offers[0],id:'existing',mood:100,since:0}];S.won=true;__save.won=false`);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(migrate(JSON.parse(JSON.stringify(__save))).offers.map(o=>o.reqs))')), [['netchill'], ['diverse']]);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(migrate(JSON.parse(JSON.stringify(__save))).biz[0].reqs)')), ['netchill']);
  ev('__save.won=true;S.won=false');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(migrate(__save).offers[0].reqs)')), ['diverse', 'netchill']);
  assert.deepEqual(errors, []);
  dom.window.close();
});

test('#82 router swaps trade in the old gear, one swap a day, and requirements name the speed', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e8;S.lvl=4;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});S.pops.fra.rgen=1;S.pops.fra.routers=2");
  const c0 = ev('S.cash'), back = ev('tradeIn(1,2)');
  assert.equal(back, Math.round(ev('RG[1].cost') * 2 * 0.3));
  ev("ACT.upRouter({city:'fra',g:2})");
  assert.equal(ev('S.pops.fra.rgen'), 2);
  assert.equal(c0 - ev('S.cash'), ev('RG[2].cost') * 2 - back, 'you pay the new routers minus the old ones sold on eBuy');
  // a double click does not chain a second upgrade
  ev("ACT.upRouter({city:'fra',g:3})");
  assert.equal(ev('S.pops.fra.rgen'), 2, 'one swap a day');
  ev("S.day++;ACT.upRouter({city:'fra',g:3})");
  assert.equal(ev('S.pops.fra.rgen'), 3);
  // removing a router sells it too
  const c1 = ev('S.cash');
  ev("ACT.rmRouter({city:'fra'})");
  assert.equal(ev('S.cash') - c1, ev('tradeIn(3,1)'));
  // requirements say the speed, not one model
  ev("ACT.buildPop({city:'ams'});S.pops.ams.rgen=0;S.links.push({id:'df',a:'fra',b:'ams',kind:'df',km:450,sys:'roadm',ch:[],ready:0,mo:1,day:0,cut:0});compute()");
  assert.match(ev("chWhy(S.links.find(l=>l.id==='df'),'tp16')"), /routers with 800G ports or bigger/);
  assert.equal(ev('waveNeed(4)'), '1.6T routers');
  assert.deepEqual(errors, []);
});

test('#88 no subsea cable longer than any optic can light, and a refund for calling one off', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e10;S.lvl=13;S.won=true;for(const g of GOALS)S.done[g.id]=0");
  // New York to Sydney is too long for plain optics; since #78 premium terminals light it, so the order screen asks
  // for them instead of refusing. Only a length beyond even both upgrades is refused.
  assert.equal(ev("ownCabWhy('nyc','syd')"), '');
  assert.deepEqual(JSON.parse(ev("JSON.stringify(subNeed(ownCabKm('nyc','syd')))")), ['terminal']);
  assert.equal(ev('subNeed(26000)'), null, 'nothing lights 26,000 km');
  assert.equal(ev("ownCabWhy('lax','syd')"), '', 'Los Angeles to Sydney still works');
  assert.ok(ev("subCarrier(ownCabKm('lax','syd'))") > 0);
  // half-way through laying it: most of the unlaid part comes back
  ev("S.day=100;S.links.push({id:'oc',a:'lax',b:'syd',kind:'df',own:true,sub:true,sys:'roadm',ch:[],km:ownCabKm('lax','syd'),cname:'Kraken-1',mo:1,trench:'own:oc',cut:0,day:0,ready:200,pairs:1})");
  const want = ev("Math.round(ownCabCost(ownCabKm('lax','syd'))*0.75*0.5)");
  assert.equal(ev("cabBack(S.links.find(l=>l.id==='oc'))"), want);
  const c0 = ev('S.cash');
  ev("ACT.rmLink({id:'oc'});ACT.rmLink({id:'oc'})");
  assert.equal(ev("S.links.some(l=>l.id==='oc')"), false);
  assert.equal(ev('S.cash') - c0, want);
  // a finished cable that works is yours for good; one nothing can light (old saves) goes back in full
  assert.equal(ev("cabBack({kind:'df',own:true,sub:true,km:ownCabKm('lax','syd'),ready:0})"), 0);
  assert.equal(ev("cabBack({kind:'df',own:true,sub:true,km:26000,ready:0})"), ev('ownCabCost(26000)'));
  assert.equal(ev("cabBack({kind:'df',own:true,sub:true,km:26000,ready:0,paid:5e8})"), 5e8, 'what was really paid');
  assert.equal(ev("cabBack({kind:'df',own:true,sub:true,km:18387,ready:0})"), 0, 'a finished cable upgrades can light is yours for good');
  assert.deepEqual(errors, []);
});

test('#36 your own IX moves between buildings, or runs a switch in both', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=4;for(const g of GOALS)S.done[g.id]=0;ACT.buildPop({city:'beg'});ACT.launchBB({city:'beg'});ACT.foundIx({city:'beg'});ACT.addSite({city:'beg'});compute()");
  assert.ok(ev("!!S.myIx.beg"));
  const mo = ev("ixMo('beg')"), cap = ev("ixCap('beg')");
  assert.ok(cap > 0);
  // no LAG for a switch you own
  ev("UI.sel={type:'city',id:'beg'};UI.tab='peer';renderPanel()");
  assert.equal(ev("!!document.querySelector('#panel [data-act=lagIx]')"), false, 'no LAG button');
  // move it to B: a dark A no longer matters
  ev("ACT.siteSet({k:'ix',id:'beg',s:'b'})");
  assert.equal(ev("S.ixSite.beg"), 'b');
  ev("addInc({type:'site',ref:'beg',site:'a',until:S.day+3,msg:'x',cost:0});compute()");
  assert.equal(ev("ixCap('beg')"), cap, 'B is up');
  // both buildings: a second switch for half the fabric's fee, survives either one going dark
  ev("ACT.siteSet({k:'ix',id:'beg',s:'ab'})");
  assert.equal(ev("S.ixSite.beg"), 'ab');
  assert.equal(ev("ixMo('beg')"), Math.round(mo * 1.5));
  assert.equal(ev("(S.ixn||{}).beg||1"), 1, 'no LAG member bought');
  ev("S.inc=[];addInc({type:'site',ref:'beg',site:'b',until:S.day+3,msg:'x',cost:0});compute()");
  assert.equal(ev("ixCap('beg')"), cap);
  ev("addInc({type:'site',ref:'beg',site:'a',until:S.day+3,msg:'x',cost:0});compute()");
  assert.equal(ev("ixCap('beg')"), 0, 'both dark');
  assert.deepEqual(errors, []);
});

test('#107 a bigger optic never carries less than a smaller one at the same distance', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  // every optic on the same line system, at every distance, on land and subsea
  const bad = ev(`(()=>{const out=[],ks=Object.keys(OPT);for(const sub of [false,true])for(let km=100;km<=19000;km+=50){const l={km,sub,regen:0};
    for(const a of ks)for(const b of ks){const A=OPT[a],B=OPT[b];if(A.sys!==B.sys||A.g<=B.g)continue;const ga=optMode(a,l),gb=optMode(b,l);
      if(gb&&(!ga||ga.g<gb.g))out.push(a+'<'+b+'@'+km+(sub?'s':''));}}return out.slice(0,5).join()})()`);
  assert.equal(bad, '', 'bigger optic falls back to whatever the smaller one manages');
  assert.equal(ev("optMode('tp32',{km:4500,sub:false,regen:0}).g"), 1200);
  assert.equal(ev("optMode('tp32',{km:7000,sub:true,regen:0}).g"), 1200);
  assert.deepEqual(errors, []);
});

test('#111 #121 #12 the road to Tier 1: what is missing, and where to meet each network', () => {
  const { ev, errors, dom } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=6;for(const g of GOALS)if(g.id!=='t1')S.done[g.id]=0");
  ev("for(const c of ['fra','ams','nyc']){ACT.buildPop({city:c});S.pops[c].rgen=3;}ACT.buyTransit({city:'fra',net:'cog',tier:2});for(const x of ixIdsIn('ams'))ACT.buyIx({city:x,tier:2,signed:true});compute();ACT.peerAll({city:'ams'});compute()");
  const body = () => dom.window.document.getElementById('leftBody').textContent;
  // transit hides how much you would lose without it
  assert.ok(ev('R.reach') > 0.99 && ev('R.reachNT') < ev('R.reach'), 'reach without transit is counted separately');
  assert.equal(ev("NETS.filter(n=>R.nt[n.id]).reduce((a,n)=>a+NSH[n.id],0).toFixed(6)"), ev('R.reachNT.toFixed(6)'));
  // #111: the goal card lists the missing Tier 1 PNIs and the networks out of reach
  ev("UI.left='goals';UI.leftOpen=true;UI.sel=null;renderLeft()");
  assert.match(body(), /Road to Tier 1/);
  assert.match(body(), new RegExp(`PNIs with every Tier 1\\s*0 / ${ev('t1Need().length')}`));
  assert.match(body(), /Transit ports to cancel\s*1/);
  assert.match(body(), new RegExp(ev('t1Need()[0].name')));
  assert.match(body(), /Tier 1s only take a PNI from a network with/);
  assert.match(body(), /out of reach/);
  // the filter lists exactly the networks you reach only through transit, biggest first
  ev("ACT.netFilter({f:'out'})");
  const shown = JSON.parse(ev("JSON.stringify(ntLost().map(n=>n.id))"));
  assert.ok(shown.length > 0 && shown.length === ev("NETS.filter(n=>!R.nt[n.id]).length"));
  const reached = ev("NETS.find(n=>R.nt[n.id]&&!n.tail).name");
  assert.ok(!body().includes(reached + ' AS'), 'networks you already reach are not on the list');
  assert.ok(ev("ntLost().every((n,i,a)=>!i||NSH[a[i-1].id]>=NSH[n.id])"));
  // #12, #121: every place to meet a network, your POPs first, then the nearest
  const far = ev("NETS.find(n=>!n.tail&&n.ix!=='ALL'&&n.pops.length&&n.pops.every(c=>!S.pops[c])).id");
  const spots = JSON.parse(ev(`JSON.stringify(meetSpots('${far}').map(x=>x.c))`));
  assert.ok(spots.length >= 1);
  const near = JSON.parse(ev("JSON.stringify(popNear())"));
  assert.ok(spots.every((c, i) => !i || near[spots[i - 1]] <= near[c]), 'nearest first');
  assert.ok(ev(`NET['${far}'].pops.every(c=>meetSpots('${far}').some(x=>x.c===c&&x.pni))`), 'every PNI city is listed');
  assert.match(ev(`offTransitHint('${far}')`), new RegExp('Nearest: ' + ev(`CITY['${spots[0]}'].name`)));
  ev(`ACT.netFocus({id:'${far}'})`);
  assert.match(body(), /Where to meet them/);
  assert.match(body(), new RegExp(ev(`CITY['${spots[0]}'].name`)));
  ev(`ACT.meetGo({city:'${spots[0]}'})`);
  assert.equal(ev('UI.sel&&UI.sel.id'), spots[0]);
  // the NOC to-do list has a way to the network's entry
  ev("for(const c of Object.keys(S.pops))ACT.launchBB({city:c});for(let i=0;i<3;i++)dayTick();$('dash').hidden=false;UI.dtab='traffic';renderDash()");
  assert.match(dom.window.document.getElementById('dash').innerHTML, /data-act="netFocus"/);
  // Tier 1 reached: the card goes away
  ev("S.transit=[];for(const n of t1Need())S.pni.push({id:'t'+n.id,net:n.id,city:n.pops[0],tier:0});compute();R.reach=1;R.reachNT=1;for(const n of NETS)R.reachable[n.id]=R.nt[n.id]=1;UI.left='goals';renderLeft()");
  assert.equal(ev('isTier1()'), true);
  assert.doesNotMatch(body(), /Road to Tier 1/);
  // phones: the same views in the bottom sheet
  dom.window.innerWidth = 360; ev("ACT.netFilter({f:'out'});renderAll&&renderAll()");
  assert.deepEqual(errors, []);
});

test('#219 splitting a one-member PNI across both sites splits it when the augment lands', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e8;UI.speed=0;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;Object.assign(S.pops.fra,{site2:true,routers:4});S.pni.push({id:'x',net:'nfx',city:'fra',tier:1,ready:0});compute()");
  const cash = ev('S.cash');
  ev("ACT.siteSet({k:'p',id:'x',s:'ab'})");
  assert.equal(ev('S.pni[0].up.n'), 2, 'second member ordered');
  assert.equal(ev('S.pni[0].up.site'), 'ab', 'remembers the split');
  assert.ok(ev('S.cash') < cash, 'paid once');
  // clicking again while it is on order buys nothing more
  const paid = ev('S.cash');
  ev("ACT.siteSet({k:'p',id:'x',s:'ab'})");
  assert.equal(ev('S.cash'), paid);
  // the panel shows Both as chosen meanwhile
  ev("selectCity('fra');ACT.tab({t:'peer'})");
  assert.equal(ev(`[...document.querySelectorAll('[data-act=siteSet].pink')].filter(b=>JSON.parse(b.dataset.args).k==='p').map(b=>JSON.parse(b.dataset.args).s).join()`), 'ab', 'Both is shown as chosen');
  assert.equal(ev("(()=>{const m=siteCtl('p','x','fra',S.pni[0].up&&S.pni[0].up.site==='ab'?'ab':S.pni[0].site).match(/<button[^>]*class=\"[^\"]*pink[^>]*>(.*?)<\\/button>/);return m&&m[1].includes(tr('common.site'))?'':m&&m[1]})()").startsWith('Both'), true);
  // survives a save and load
  ev('S=migrate(JSON.parse(JSON.stringify(S)));compute()');
  assert.equal(ev('S.pni[0].up.site'), 'ab');
  ev('S.day=S.pni[0].up.ready-1;dayTick()');
  assert.equal(ev('S.pni[0].n'), 2);
  assert.equal(ev('S.pni[0].site'), 'ab', 'one member in each building');
  assert.equal(ev("liveN('fra','ab',2)"), 2);
  assert.deepEqual(errors, []);
});

test('#210 candidate exits on saturated shortest paths are skipped to avoid fallback churn', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e8;UI.speed=0;for(const g of GOALS)S.done[g.id]=0;");
  ev("ACT.buyTransit({city:'fra',net:'cog',tier:1});");
  ev("ACT.buildPop({city:'par'});ACT.launchBB({city:'par'});");
  ev("S.links.push({id:'x1',a:'fra',b:'par',kind:'wave',tier:0,km:450,mult:1,mo:1000,ready:0,cut:0});");
  ev("compute();");
  assert.ok(ev("R.load['x1'] >= 10 - 1e-6"), 'intercity wave is saturated');
  assert.ok(ev("R.load['x1'] <= 10 + 1e-6"), 'and carries no more than it can');
  // Skipping exits behind the full wave changes nothing: routing again gives the same answer.
  const first = ev('JSON.stringify([R.served,R.citySrv,R.load])');
  ev("compute();");
  assert.equal(ev('JSON.stringify([R.served,R.citySrv,R.load])'), first);
  assert.deepEqual(errors, []);
});

test('#588 disjointRoutes finds two disjoint paths regardless of link order', () => {
  const { ev, errors } = load();
  base(ev);
  ev(`(() => {
    const cities = CITIES.slice(0, 12).map(c => c.id);
    for (const c of cities) if (!S.pops[c]) ACT.buildPop({ city: c });
    const [a,b,c,d,e,f,g,h,i,j,k,l] = cities;
    const pairs = [
      [a,b],[b,c],[c,d],[d,e],[e,f],[f,g],
      [a,h],[h,i],[i,j],[j,e],
      [d,k],[k,l],[l,g],
    ];
    for (const [idx, [u, v]] of pairs.entries()) {
      S.links.push({ id: 't588-' + idx, a: u, b: v, kind: 'wave', tier: 0, km: 100, mult: 1, mo: 100, ready: 0, cut: 0 });
    }
    compute();
    globalThis.__t588 = [a, g];
  })()`);
  assert.equal(ev("disjointRoutes(__t588[0], __t588[1], S.links.filter(l => l.id.startsWith('t588-')))"), true);
  assert.equal(ev("diversePaths(__t588[0], __t588[1])"), true);
  assert.deepEqual(errors, []);
});
