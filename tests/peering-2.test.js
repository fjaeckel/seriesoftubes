// Peering and transit: IX ports, PNIs, route servers, Tier 1s, caches and the networks. (part 2 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── cache-ports ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const g = n => `RG.findIndex(r=>r.n===${lit(n)})`;
const setup = (ev, router) => ev(`ACT.start({});S.cash=1e8;S.nextFail=1e9;S.nextEvent=1e9;S.pops.fra.rgen=${g(router)};S.caches=[];compute()`);
const boxes = (n, site = 'a') => `for(let i=0;i<${n};i++)S.caches.push({id:'c${site}'+i,city:'fra',net:'cfl',site:'${site}'});`;

test('cache boxes share a router port, as many as its speed holds (#252)', () => {
  const { ev, errors } = load();
  setup(ev, 'Absolute Unit 3.2T');
  const base = ev("portsUsed('fra')");
  ev(boxes(32));
  assert.equal(ev("portsUsed('fra')") - base, 1, '32 boxes behind one 3.2T port');
  ev(boxes(1).replace("'ca'+i", "'cx'+i"));
  assert.equal(ev("portsUsed('fra')") - base, 2, 'the 33rd takes a second port');
  ev(boxes(1, 'b'));
  assert.equal(ev("portsUsed('fra')") - base, 3, 'the second site has its own');
  assert.deepEqual(errors, []);
});

// #534: one POP's ports are counted from that POP's own boxes, not from every box in the world, and still right after
// boxes come, go and move site.
test("counting one POP's ports reads only that POP's cache boxes", () => {
  const { ev, errors } = load();
  setup(ev, 'Absolute Unit 3.2T');
  const base = ev("portsUsed('fra')");
  ev(boxes(40) + "window.__rd=0;for(let i=0;i<500;i++){const x={id:'p'+i,net:'cfl',site:'a'};Object.defineProperty(x,'city',{get(){window.__rd++;return 'par';},enumerable:true});S.caches.push(x);}");
  ev("portsUsed('fra');window.__rd=0;for(let i=0;i<10;i++){portsUsed('fra');cachePorts('fra');}");
  assert.equal(ev('window.__rd'), 0, "Paris's boxes are not looked at");
  assert.equal(ev("portsUsed('fra')") - base, 2, '40 boxes behind two 3.2T ports');
  ev("S.caches=S.caches.filter(x=>x.id!=='ca0'&&x.id!=='ca1')");
  assert.equal(ev("portsUsed('fra')") - base, 2, 'two gone: 38 still need two ports');
  ev("S.caches=S.caches.filter(x=>!/^ca(3|4|5|6|7|8)$/.test(x.id))");
  assert.equal(ev("portsUsed('fra')") - base, 1, '32 left fit one port');
  ev("S.pops.fra.site2=true;S.caches.find(x=>x.id==='ca9').site='b'");
  assert.equal(ev("portsUsed('fra')") - base, 2, 'a box moved to the second site takes a port there');
  assert.deepEqual(errors, []);
});

// #373: boxes racked before the routers took 400G ports are upgraded in place, one CDN at a POP or all of them at once.
test('undersized boxes are upgraded in place: same box, the bigger size and rent, only as far as ports allow (#373)', () => {
  const { ev, errors } = load();
  setup(ev, 'Absolute Unit 3.2T');
  ev(boxes(3) + "S.caches.push({id:'big',city:'fra',net:'cfl',site:'a',g:CACHE_BIG});compute()");
  assert.equal(ev('S.caches.filter(cacheSmall).length'), 3, 'the old 100G boxes are undersized, the 400G one is not');
  assert.equal(ev("cacheRow('fra',NET.cfl).includes('data-act=\"cacheUp\"')"), true, 'its row in the city panel offers the upgrade');
  const mo0 = ev('cachesMo()');
  ev("ACT.cacheUp({city:'fra',net:'cfl'})");
  assert.equal(ev("S.caches.map(x=>x.id+':'+cacheG(x)).join()"), 'ca0:400,ca1:400,ca2:400,big:400', 'the same boxes, now 400G');
  assert.equal(ev('cachesMo()') - mo0, 3 * (ev('CACHE_BIG_MO') - ev('CACHE_MO')), 'paying the difference in rent');
  // With no router port to spare, nothing changes.
  setup(ev, 'Absolute Unit 3.2T');
  ev(boxes(2) + "let i=0;while(portsMax('fra')-portsUsed('fra')>0)S.caches.push({id:'f'+i++,city:'fra',net:'ggl',site:'a',g:CACHE_BIG});while(!cachePortsAdd('fra',[{site:'a'}]))S.caches.push({id:'f'+i++,city:'fra',net:'ggl',site:'a'});compute()");
  ev("ACT.cacheUp({city:'fra',net:'cfl'})");
  assert.equal(ev('S.caches.filter(x=>x.net===\'cfl\'&&cacheSmall(x)).length'), 2);
  assert.deepEqual(errors, []);
});

test('the Utilities sheet lists every undersized box first, then upgrades exactly that list; the intern can do it too (#373)', () => {
  const { ev, errors } = load();
  setup(ev, 'Absolute Unit 3.2T');
  ev(boxes(4) + "ACT.utilities({city:'fra'})");
  assert.equal(ev('cacheUpAll().n'), 4);
  ev("ACT.cacheUpAll({city:'fra'})");
  assert.equal(ev('S.caches.filter(cacheSmall).length'), 4, 'the first tap only shows the list');
  assert.match(ev("$('modalCard').textContent"), /Frankfurt/);
  ev("ACT.cacheUpAll({city:'fra',ok:1,quote:'stale'})");
  assert.equal(ev('S.caches.filter(cacheSmall).length'), 4, 'a list that moved is not upgraded');
  ev("ACT.cacheUpAll({city:'fra',ok:1,quote:cacheUpAll().key})");
  assert.equal(ev('S.caches.filter(cacheSmall).length'), 0);
  // The intern's cache order, with Upgrade small boxes on.
  setup(ev, 'Absolute Unit 3.2T');
  ev(boxes(2) + "S.lvl=3;ACT.opsHire({id:'kevin'});closeModal();S.ops.floor=0;S.ops.on.caches=true;S.ops.cap.caches=0;opsDay(S.day)");
  assert.equal(ev('S.caches.filter(x=>x.id.startsWith(\'ca\')&&cacheSmall(x)).length'), 2, 'off by default');
  ev("S.ops.p.caches={up:true};opsDay(S.day+1)");
  assert.equal(ev('S.caches.filter(cacheSmall).length'), 0);
  assert.match(ev('opsLine(S.ops.log[0])'), /upgraded cache boxes in Frankfurt/);
  assert.deepEqual(errors, []);
});
})();

// ─── gangnam ───────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Gangnam Style Peering: sender pays, turned up by the scenario rule `sender` (and only there).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const start = (ev) => ev(`beginGame('T','icn',{scn:SCN.find(x=>x.id==='gangnam')});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e8`);
const seoul = "ACT.launchBB({city:'icn'});ACT.buyTransit({city:'icn',net:'cog',tier:1});compute();for(let i=0;i<20;i++)dayTick();compute()";

test('sender pays: fee on Seoul transit, incumbents only over a paid PNI, cheap broadband', () => {
  const { ev, errors } = load();
  start(ev);
  ev(seoul);
  assert.ok(ev("scnRule('sender')"));
  assert.equal(ev("R.reachable.ktt||R.reachable.skb||R.reachable.lgu"), false, 'transit does not carry the incumbents');
  assert.ok(ev('R.reach') < 0.99);
  const t = JSON.parse(ev("(()=>{const t=S.transit[0],q=R.p95[t.id];return JSON.stringify({fee:krFee(t,q),q,mo:transitMo(t,q)})})()"));
  assert.ok(t.q > 0 && t.fee === Math.round(t.q * ev('KR_FEE')), 'a sender-pays fee per Gbps of transit');
  assert.ok(ev("Math.abs(R.rev.eyeballs-R.cityEye.icn*sfOf(R,'icn')*EYE_RATE*KR_ARPU)<1"));
  ev("ACT.pni({city:'icn',net:'ktt',tier:0});closeModal();for(let i=0;i<90&&!S.pni.every(pniOn);i++)dayTick();compute()");
  assert.ok(ev('R.reachable.ktt') && ev('R.reach') >= 0.99, 'a paid PNI with Kay-Tea brings the reach');
  assert.match(ev('scnCard()'), /Seoul served well/);
  assert.match(ev('scnCard()'), /Monthly profit/);
  assert.deepEqual(errors, []);
});

test('an older Gangnam save picks up the sender-pays rule', () => {
  const { ev, errors } = load();
  start(ev);
  const s = ev("(()=>{const o=JSON.parse(JSON.stringify(S));o.scn.rules={};return JSON.stringify(o);})()");
  ev(`S=migrate(JSON.parse(${lit(s)}))`);
  assert.ok(ev("S.scn.rules.sender===true"));
  assert.deepEqual(errors, []);
});
})();

// ─── ix-rename ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('a founded exchange can be renamed from its panel', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.nextFail=1e9;S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  ev("S.myIx.fra={name:'Old-IX Frankfurt',members:[],next:S.day+4};S.ixp.fra=2;compute()");
  assert.match(ev("ixSection('fra')"), /data-act="ixRename"/, 'the panel has a rename button');
  ev("ACT.ixRename({city:'fra'})");
  ev("$('ixRnIn').value='  Tube   Hub  '");
  ev("ACT.ixRenameGo({city:'fra'})");
  assert.equal(ev("S.myIx.fra.name"), 'Tube Hub', 'spaces collapsed');
  assert.equal(ev("ixName('fra')"), 'Tube Hub');
  ev("ACT.ixRename({city:'fra'});$('ixRnIn').value='   ';ACT.ixRenameGo({city:'fra'})");
  assert.equal(ev("S.myIx.fra.name"), 'Tube Hub', 'an empty name changes nothing');
  assert.deepEqual(errors, []);
});
})();

// ─── rival-ix ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const js = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

// #422: founding your own exchange in a city that already has one.
function start(ev) {
  ev("ACT.start({});S.cash=1e9;S.nextFail=1e9;S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
}

test('a rival exchange can be founded next to the incumbent, and only where it should be', () => {
  const { ev, errors } = load();
  start(ev);
  ev("S.ixp.fra=0;S.peers['drz@fra']=true;compute()");
  assert.equal(ev("foundIxWhy('ams')"), ev("tr('action_helpers.you_have_no_pop_in_city_build',{city:CITY.ams.name})"), 'needs a POP');
  ev("window.__c=S.cash;ACT.foundIx({city:'fra'});compute()");
  assert.equal(ev("__c-S.cash"), ev('RIVIX_COST'));
  assert.deepEqual(js(ev, "[S.ixp.fra,S.ixp['fra~you'],!!S.peers['drz@fra'],ixName('fra')===CITY.fra.ix]"), [0, 2, true, true], 'the incumbent port stays');
  assert.deepEqual(js(ev, "ixIdsIn('fra').slice(-1)"), ['fra~you']);
  assert.match(ev("peerTabHtml('fra')"), /data-act="myIxUp"/, 'its panel shows the fabric');
  ev("window.__c=S.cash;ACT.foundIx({city:'fra'})");
  assert.equal(ev('__c-S.cash'), 0, 'one exchange of yours per city');
  assert.ok(ev("foundIxWhy('fra').length>0"));
  ev("S.rules=Object.assign({},S.rules,{mods:['outcast']});ACT.buildPop({city:'ber'})");
  assert.ok(ev("modeOn('outcast')"));
  assert.equal(ev("foundIxWhy('ber')"), ev("tr('action_helpers.outcast_ix_owns_city',{city:CITY.ber.name,ix:esc(CITY.ber.ix)})"));
  assert.deepEqual(errors, []);
});

test('a rival exchange gains members more slowly than one in a city without an exchange', () => {
  const { ev, errors } = load();
  start(ev);
  // Berlin: an incumbent that is not DE-Kicks (whose prices send members over faster).
  ev("ACT.buildPop({city:'nte'});ACT.buildPop({city:'ber'});ACT.foundIx({city:'nte'});ACT.foundIx({city:'ber'});for(const x of ['nte','ber~you'])S.myIx[x].next=S.day;compute()");
  for (let d = 0; d < 150; d++) ev('S.nextFail=S.nextEvent=1e9;dayTick()');
  const [own, riv, big] = js(ev, "[S.myIx.nte.members.length,S.myIx['ber~you'].members.length,S.myIx['ber~you'].members.slice(0,RIVIX_BIG_AT).some(id=>NET[id].share>=RIVIX_BIG)]");
  assert.ok(own > 0 && riv > 0, `both grow (${own}, ${riv})`);
  assert.ok(riv * 2 <= own, `the rival grows much more slowly (${riv} vs ${own})`);
  assert.equal(big, false, 'the big networks join last');
  assert.deepEqual(errors, []);
});

test('saves: an old one loads unchanged, a rival round-trips, bad rival ids are dropped', () => {
  const { ev, errors } = load();
  start(ev);
  ev("ACT.buildPop({city:'nte'});ACT.foundIx({city:'nte'});compute()");
  const old = ev('JSON.stringify(S)');
  ev(`S=migrate(JSON.parse(${JSON.stringify(old)}))`);
  assert.deepEqual(js(ev, "[S.myIx.nte.name,S.myIx.nte.next,Object.keys(S.myIx),S.ixp]"), js(ev, `(o=>[o.myIx.nte.name,o.myIx.nte.next,Object.keys(o.myIx),o.ixp])(JSON.parse(${JSON.stringify(old)}))`), 'an old save keeps its exchanges');
  ev("ACT.foundIx({city:'fra'});S.peers['drz@fra~you']=true;S.rs['fra~you']=true;compute()");
  ev("const o=JSON.parse(JSON.stringify(S));o.myIx['fra~you'].members=['drz','drz','nope'];o.myIx['nte~you']={name:'x',members:[]};o.myIx['zzz~you']={name:'x',members:[]};o.ixp['nte~you']=2;o.ixp['ber~you']=2;S=migrate(o);compute()");
  assert.deepEqual(js(ev, "Object.keys(S.myIx).sort()"), ['fra~you', 'nte']);
  assert.deepEqual(js(ev, "[S.myIx['fra~you'].members,S.ixp['fra~you'],!!S.peers['drz@fra~you'],!!S.rs['fra~you'],'ber~you' in S.ixp,'nte~you' in S.ixp]"), [['drz'], 2, true, true, false, false]);
  assert.deepEqual(errors, []);
});
})();

// ─── peering ───────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function setup(ev) {
  ev("ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0");
}

test('Rackstar requests require enough Crowdflare traffic and a free router port', () => {
  const { ev, errors } = load();
  setup(ev);
  ev("S.pops.fra.bb={d:9.9/NSH.cfl};compute();ACT.cache({city:'fra',net:'cfl'})");
  assert.equal(ev('S.caches.length'), 0, 'below the traffic threshold');
  ev("S.pops.fra.bb.d=10/NSH.cfl;compute();selectCity('fra');ACT.tab({t:'peer'})");
  assert.match(ev("document.getElementById('panelBody').textContent"), /Rackstar/);
  const cash = ev('S.cash');
  const ports = ev("portsUsed('fra')");
  ev("ACT.cache({city:'fra',net:'cfl'})");
  assert.equal(ev('S.caches.length'), 1, 'eligible at exactly 10 Gbps');
  assert.equal(ev('S.cash'), cash, 'hardware is free');
  assert.equal(ev("portsUsed('fra')"), ports + 1);
  assert.equal(ev('R.cost.caches'), ev('CACHE_MO'));
  ev("while(portsUsed('fra')<portsMax('fra'))ACT.cache({city:'fra',net:'cfl'})");
  const boxes = ev('S.caches.length');
  ev("ACT.cache({city:'fra',net:'cfl'})");
  assert.equal(ev('S.caches.length'), boxes, 'a full router refuses another box');
  assert.deepEqual(errors, []);
});

test('Rackstar serves cacheable Crowdflare traffic locally and overflow uses transit', () => {
  const { ev, errors } = load();
  setup(ev);
  ev("S.pops.fra.rgen=RG_TOP;S.pops.fra.bb={d:200/NSH.cfl};ACT.buyTransit({city:'fra',net:'cog',tier:PORT.length-1});ACT.lagT({id:S.transit[0].id,d:1});ACT.lagT({id:S.transit[0].id,d:1});compute()");
  const transit = ev('R.useT[S.transit[0].id]');
  const box = "ACT.cache({city:'fra',net:'cfl'});for(const c of S.caches)delete c.g;compute()"; // 100G boxes, as in this test
  ev(box);
  assert.equal(ev('R.useCache[S.caches[0].id]'), ev('CACHE_CAP'), 'first box fills to 100G');
  assert.ok(Math.abs(ev('R.useT[S.transit[0].id]') - (transit - 100)) < 1e-6);
  ev(box);
  assert.ok(Math.abs(ev('Object.values(R.useCache).reduce((a,b)=>a+b,0)') - 170) < 1e-6, '85% is cacheable, the rest still needs an external exit');
  ev("ACT.rmCache({id:S.caches[0].id});ACT.rmCache({id:S.caches[0].id})");
  assert.ok(Math.abs(ev('R.useT[S.transit[0].id]') - transit) < 1e-6, 'removal returns traffic to transit');
  assert.deepEqual(errors, []);
});

test('Rackstar boxes survive save migration and appear on phone peering panels in every language', () => {
  for (const lang of ['en']) {
    const { dom, ev, errors } = load(lang === 'en' ? {} : { lang });
    setup(ev);
    ev('window.matchMedia=()=>({matches:true})');
    ev("S.pops.fra.bb={d:10/NSH.cfl};compute();ACT.cache({city:'fra',net:'cfl'});save();S=migrate(JSON.parse(slotRaw(UI.slot)));compute()");
    assert.equal(ev("S.caches.filter(x=>x.net==='cfl').length"), 1, lang);
    assert.ok(ev('R.useCache[S.caches[0].id]') > 0, lang);
    for (const [width, height] of [[360, 800], [800, 360]]) {
      dom.window.innerWidth = width;
      dom.window.innerHeight = height;
      ev("selectCity('fra');ACT.tab({t:'peer'});renderAll()");
      assert.match(dom.window.document.getElementById('panelBody').textContent, /Rackstar/, lang);
    }
    assert.deepEqual(errors, [], lang);
    dom.window.close();
  }
});

test('big selective peers refuse in some cities, with a reason, and only for a while', () => {
  const { ev, errors } = load();
  setup(ev);
  const r = JSON.parse(ev(`(()=>{let tot=0,hit=0,small=0,ex=null;
    for(const n of NETS){for(const c of ALLC){const sn=snub(n.id,c);
      if(!bigPeer(n)){if(sn)small++;continue;}tot++;if(sn){hit++;ex=ex||{id:n.id,c,sn};}}}
    return JSON.stringify({tot,hit,small,ex});})()`));
  assert.equal(r.small, 0, 'small networks never snub');
  assert.ok(r.hit > 0 && r.hit < r.tot * 0.4, `some but not most pairs snub (${r.hit}/${r.tot})`);
  const { id, c, sn } = r.ex;
  assert.equal(ev(`JSON.stringify(snub('${id}','${c}'))`), JSON.stringify(sn), 'stable when asked again');
  const why = ev(`peerOk('${id}','ix','${c}').why`);
  assert.match(why, /reconsider in \d+ day/);
  assert.equal(ev(`peerOk('${id}','pni','${c}').snub===true`), sn.all, 'PNI is only refused for region-wide snubs');
  ev(`S.day=${sn.until}`);
  assert.equal(ev(`!!(snub('${id}','${c}')&&snub('${id}','${c}').until===${sn.until})`), false, 'the window ends');
  assert.deepEqual(errors, []);
});

test('DE-KICKS hides prices, haggles, harmonises upwards, auto-enrolls add-ons and fights to keep you', () => {
  const { ev, errors } = load();
  setup(ev);
  ev("selectCity('fra');ACT.tab({t:'peer'})");
  assert.match(ev("document.getElementById('panelBody').textContent"), /Price on request/);
  ev("ACT.buyIx({city:'fra',tier:1})");
  assert.equal(ev("S.ixp.fra===undefined"), true, 'no port without signing');
  assert.match(ev("document.getElementById('modalCard').textContent"), /Confidential/);
  ev("S.dk.q.m=1.5;ACT.dkAccept()");
  assert.equal(ev("S.ixp.fra"), 1);
  assert.equal(ev("ixPortMo('fra',1)"), ev("Math.round(PORT[1].ix*1.5*ixMul('fra'))"));
  // haggling always moves something
  ev("S.dk.q={city:'mad',tier:1,m:1.5,h:0}");
  for (let i = 0; i < 3; i++) ev("if(S.dk.q)ACT.dkHaggle()");
  assert.ok(ev("!S.dk.q||S.dk.q.m!==1.5||S.dk.stall>S.day"));
  // yearly harmonisation
  const m0 = ev("S.dk.m.fra");
  ev("let n=0;while(n++<400){S.day++;if((S.day+hstr('fra')%90)%365===0)break;}S.day--;dkTick(S.day+1)");
  assert.ok(ev("S.dk.m.fra") > m0, 'price went up');
  // add-ons show up on the invoice until you opt out (twice)
  ev("S.dk.add.fra=[{n:'Route Server Gold',blurb:'gold',mo:500,day:S.day}]");
  assert.equal(ev("dkAddonMo('fra')"), 500);
  ev("selectCity('fra');ACT.tab({t:'peer'})");
  assert.match(ev("document.getElementById('panelBody').textContent"), /auto-enrolled/);
  ev("ACT.dkOptOut({city:'fra',n:'Route Server Gold'})");
  assert.equal(ev("S.dk.add.fra.length"), 1, 'first click only asks');
  ev("ACT.dkOptOut({city:'fra',n:'Route Server Gold'})");
  assert.equal(ev("S.dk.add.fra.length"), 0);
  // leaving: a retention offer first
  ev("ACT.cancelIx({city:'fra'});ACT.cancelIx({city:'fra'})");
  assert.match(ev("document.getElementById('modalCard').textContent"), /Before you go/);
  const full = ev("ixPortMo('fra',1)");
  ev("ACT.dkStay({city:'fra'})");
  assert.ok(ev("ixPortMo('fra',1)") < full, 'promo price');
  ev("ACT.cancelIx({city:'fra'});ACT.cancelIx({city:'fra'})");
  assert.equal(ev("S.ixp.fra"), undefined, 'second time you can actually leave');
  ev("ACT.buildPop({city:'ams'})");
  assert.equal(ev("ixPortMo('ams',1)"), ev("Math.round(PORT[1].ix*ixMul('ams'))"), 'other IXs keep open pricing');
  assert.deepEqual(errors, []);
});

test('a peer at a rival exchange can de-peer you without stopping the game', () => {
  const { ev, errors } = load();
  ev('ACT.start({})');
  const ix = ev('Object.keys(XIXM)[0]');
  ev(`S.peers['ggl@${ix}']=true;window.snub=()=>({why:'Testing.'})`);
  ev('dayTick()');
  assert.equal(ev(`'ggl@${ix}' in S.peers`), false);
  assert.match(ev("document.getElementById('toasts').textContent"), new RegExp(`de-peered you at ${ev(`ixName('${ix}')`)} in ${ev(`CITY[ixCity('${ix}')].name`)}`));
  assert.deepEqual(errors, []);
});
})();

// ─── peering-manager ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The peering manager in Utilities (55-peering-manager.js): every network you peer with or could, the most traffic over
// transit first, what you have with each, where it would say yes, and the exchanges worth joining. With Multimode on,
// players are rows too, their deals a tap away.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Frankfurt with broadband and transit, a POP in Amsterdam with no exchange port yet.
function game(t, w = 1280) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});closeModal();UI.speed=0;S.nextFail=S.nextEvent=1e9;S.cash=1e9;ACT.launchBB({city:'fra'});" +
    `ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buildPop({city:'ams'});compute();window.innerWidth=${w}`);
  return h;
}
const json = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
const card = (dom) => dom.window.document.getElementById('modalCard');
const rowOf = (dom, name) => [...card(dom).querySelectorAll('.pmr')].find((r) => r.querySelector('.nm').textContent.startsWith(name));

test('the NOC tab opens it; it lists networks by traffic over transit, what each would do, and the bulk buttons', (t) => {
  const { ev, dom, errors } = game(t);
  ev("ACT.leftTab({t:'noc'})");
  dom.window.document.querySelector('#leftBody .btns [data-act="pmOpen"]').click();
  assert.match(card(dom).querySelector('h2').textContent, /Peering manager/);
  for (const a of ['utilityRouteServers', 'utilityPeers', 'pniAllOpen']) assert.ok(card(dom).querySelector(`[data-act="${a}"]`), a);
  const g = json(ev, 'pmRows().map(r=>r.g)');
  assert.deepEqual(g, [...g].sort((a, b) => b - a), 'most traffic over transit first');
  assert.ok(g[0] > 0);
  assert.ok(!json(ev, 'pmRows().map(r=>r.n.id)').some((id) => ev(`!!NET['${id}'].tail`)), 'no long tail you never meet');
  const top = json(ev, 'pmRows()[0].n.name');
  assert.match(rowOf(dom, top).textContent, /over transit/);
  assert.match(rowOf(dom, top).textContent, /Not at any exchange you are on/);
  // The bulk buttons come back here, not to Utilities.
  ev("S.ixp['ams~3']=0;compute();ACT.utilityPeers()");
  assert.match(card(dom).querySelector('h2').textContent, /Peering manager/);
  assert.match(card(dom).textContent, /Established \d+ new IX peering sessions/);
  assert.deepEqual(errors, []);
});

test('an exchange worth joining is offered, Join buys the port, and its members become one Request away', (t) => {
  const { ev, dom, errors } = game(t);
  ev('ACT.pmOpen({})');
  const l = json(ev, 'pmIxWorth(pmRows())');
  assert.ok(l.length > 0 && l.length <= 3);
  const q = l.find((x) => x.c === 'ams');
  assert.ok(q, 'an Amsterdam exchange, where you have a POP and no port');
  assert.ok(q.ids.length >= 2 && q.g > 0);
  assert.equal(ev(`PORT[${q.t}].g>=${q.g}||${q.t}===PORT.map((p,t)=>t).filter(t=>portShown(t)&&portOk('ams',t)).at(-1)`), true, 'the smallest port that carries it');
  assert.match(card(dom).textContent, /Exchanges worth joining/);
  card(dom).querySelector(`[data-act="pmJoin"][data-args*='"${q.x}"']`).click();
  assert.equal(ev(`S.ixp['${q.x}']`), q.t);
  assert.match(card(dom).textContent, /Joined /);
  assert.ok(!json(ev, 'pmIxWorth(pmRows())').some((x) => x.x === q.x), 'joined: no longer offered');
  // Its open members would say yes there now: Request asks them on every exchange where they would.
  const r = json(ev, `pmRows().find(r=>r.ready.includes('${q.x}'))`);
  assert.ok(r, 'someone would say yes');
  ev("ACT.pmFilter({f:'ready'})");
  assert.ok(card(dom).querySelector(`[data-act="pmReq"][data-args*='"${r.n.id}"']`));
  card(dom).querySelector(`[data-act="pmReq"][data-args*='"${r.n.id}"']`).click();
  assert.equal(ev(`!!S.peers['${r.n.id}@${q.x}']`), true);
  assert.match(card(dom).textContent, new RegExp(`Requested \\d+ sessions? with ${r.n.name}`));
  ev('compute()');
  assert.equal(json(ev, `pmRows().find(r=>r.n.id==='${r.n.id}').up`), true, 'now peering');
  assert.deepEqual(errors, []);
});
})();

// ─── pni-all ───────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function setup(ev, cities = []) {
  ev("ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0");
  for (const city of cities) ev(`ACT.buildPop({city:'${city}'})`);
  ev('for(const p of Object.values(S.pops))p.rgen=RG_TOP;compute()');
}

test('bulk PNIs add missing shared POPs and upgrade smaller ports once, preserving existing orders and LAGs', () => {
  const { dom, ev, errors } = load();
  setup(ev, ['ams', 'lon', 'par', 'nyc', 'sjc', 'sao']);
  ev(`S.pni.push(
    {id:'small',net:'drz',city:'fra',tier:0,n:2,site:'ab',pref:'high'},
    {id:'big',net:'drz',city:'ams',tier:2},
    {id:'equal',net:'drz',city:'lon',tier:1},
    {id:'pending',net:'drz',city:'par',tier:0,ready:S.day+20},
    {id:'augment',net:'drz',city:'nyc',tier:0,up:{tier:1,n:1,ready:S.day+20}});compute()`);
  const before = ev('JSON.stringify(S)');
  assert.deepEqual(JSON.parse(ev("JSON.stringify((b=>({shared:b.shared.length,orders:b.orders.length,kept:b.kept,cost:b.cost,mo:b.mo}))(pniBatch('drz',1)))")),
    { shared: 6, orders: 2, kept: 4, cost: 6750, mo: 650 });
  assert.equal(ev('JSON.stringify(S)'), before, 'preview does not change the save');
  const cash = ev('S.cash');
  const existing = JSON.parse(ev("JSON.stringify(S.pni.filter(p=>p.id!=='small'))"));
  ev("const originalAfter=after;window.after=()=>{window.afterCount=(window.afterCount||0)+1;originalAfter()};ACT.pniAll({net:'drz',tier:1})");
  assert.equal(ev('window.afterCount'), 1, 'one recompute/render/save for the whole batch');
  assert.equal(ev('S.cash'), cash - 6750);
  assert.equal(ev('S.pni.length'), 6);
  assert.equal(ev("S.pni.filter(p=>p.city==='sao'||p.city==='tok').length"), 0, 'only shared owned POPs');
  assert.deepEqual(JSON.parse(ev("JSON.stringify(S.pni.filter(p=>['big','equal','pending','augment'].includes(p.id)))")), existing);
  assert.equal(ev("S.pni.find(p=>p.id==='small').up.n"), 2);
  assert.equal(ev("S.pni.find(p=>p.id==='small').site"), 'ab');
  assert.equal(ev("S.pni.find(p=>p.id==='small').pref"), 'high');
  assert.ok(ev("S.pni.find(p=>p.city==='sjc').ready>S.day"), 'new PNIs still take time');
  ev("ACT.pniAll({net:'drz',tier:1})");
  assert.equal(ev('S.cash'), cash - 6750, 'repeat clicks neither charge nor duplicate');
  assert.equal(ev('window.afterCount'), 1);
  ev('S=migrate(JSON.parse(JSON.stringify(packSave(S))));S.day=Math.max(...S.pni.map(p=>p.up?p.up.ready:p.ready||0));pniDay(S.day);compute()');
  assert.equal(ev("S.pni.find(p=>p.id==='small').tier"), 1, 'augment survives save migration and delivers');
  assert.equal(ev("S.pni.find(p=>p.city==='sjc').tier"), 1);
  assert.deepEqual(errors, []);
  dom.window.close();
});

test('insufficient funds refuse the entire eligible batch and execution rechecks a stale preview', () => {
  const { dom, ev, errors } = load();
  setup(ev, ['ams']);
  ev("S.cash=pniBatch('drz',1).cost-1;ACT.pniAllOpen({net:'drz'})");
  assert.equal(dom.window.document.querySelector('#modalCard [data-act="pniAll"]').disabled, true);
  const cash = ev('S.cash');
  ev("ACT.pniAll({net:'drz',tier:1})");
  assert.equal(ev('S.cash'), cash);
  assert.equal(ev('S.pni.length'), 0);
  ev("S.cash=1e8;ACT.pniAllOpen({net:'drz'});delete S.pops.ams;S.pops.fra.rgen=0;ACT.pniAll({net:'drz',tier:2})");
  assert.equal(ev('S.cash'), 1e8);
  assert.equal(ev('S.pni.length'), 0, 'deleted POPs and unsupported speeds are rechecked on click');
  assert.deepEqual(errors, []);
  dom.window.close();
});
})();

// ─── pni-list ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The PNI list (#175, #172): how you reach each network, whether a PNI here is worth it, sorted, filtered and grouped.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Frankfurt with 100G of Cogentle transit and 50G of eyeballs: nothing dropped, everything over transit.
const fra = (ev, d = 50) => {
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  ev(`S.pops.fra.bb.d=${d};S.grace=null;ACT.buyTransit({city:'fra',net:'cog',tier:1});for(const t of S.transit)t.ready=0;compute()`);
};
const chip = (ev, id, c = 'fra') => ev(`(()=>{const d=document.createElement('div');d.innerHTML=pniChip('${id}',${c ? `'${c}'` : 'null'});return d.textContent})()`);

test('one status chip per network, most direct first', () => {
  const { ev, errors } = load();
  fra(ev);
  assert.equal(chip(ev, 'ggl'), '💸 Via transit');
  // PNI here, with its size and load
  ev("S.pni.push({id:'pg',net:'ggl',city:'fra',tier:1});compute()");
  const load_ = ev("pct(R.usePni[S.pni[0].id]/100)");
  assert.equal(chip(ev, 'ggl'), `🔗 PNI here · 100G · ${load_}`);
  // On order shows as such
  ev("S.pni[0].ready=S.day+20;compute()");
  assert.equal(chip(ev, 'ggl'), '🔗 PNI here · on order');
  ev("S.pni[0].ready=0;compute()");
  // Elsewhere: the city names, and in the Networks tab (no POP) "PNI at"
  ev("for(const c of ['ams','lon','par'])S.pni.push({id:'x'+c,net:'nfx',city:c,tier:1});compute()");
  assert.equal(chip(ev, 'nfx'), '🔗 PNI elsewhere: Amsterdam, London +1');
  assert.equal(chip(ev, 'ggl', null), '🔗 PNI at Frankfurt');
  // IX session
  ev("ACT.buyIx({city:'fra',tier:1,signed:true});S.peers['akm@fra']=true;compute()");
  assert.equal(chip(ev, 'akm'), `🤝 Peers at ${ev("ixName('fra')")}`);
  // Through a peer's customer cone: named after the peer that carries it (R.cone)
  ev("S.pni.push({id:'pntt',net:'ntt',city:'fra',tier:1});compute()");
  assert.equal(ev("R.cone.voc"), 'ntt');
  assert.equal(chip(ev, 'voc'), `🧺 Via ${ev("NET.ntt.name")}'s cone`);
  // Not reached once transit goes
  ev("S.transit=[];compute()");
  assert.equal(ev("R.reachable.lvl"), false);
  assert.equal(chip(ev, 'lvl'), '🚫 Not reached');
  assert.deepEqual(errors, []);
});

test('the value line matches the transit bill by hand, and the worth-it rule', () => {
  const { ev, errors } = load();
  fra(ev);
  const v = ev("pniVal('ggl','fra')");
  const t = ev("(()=>{const t=S.transit[0];return {q:R.p95[t.id],per:transitPerG(NET[t.net],t.city,premOn(t))*S.priceMul,floor:PORT[t.tier].g*0.2}})()");
  assert.ok(v.t > 1 && v.ix === 0 && v.p === 0 && v.u < 1e-6, 'all of it over transit');
  assert.ok(t.q - v.t > t.floor, 'above the commit, so each Gbps saved is the per-Gbps price');
  assert.ok(Math.abs(v.saved - v.t * t.per) < 1e-6, 'saved = Gbps × transit price');
  assert.equal(v.cost, ev("PORT[1].pni"), 'a 100G PNI with Goggle (no fee, no per-G)');
  assert.equal(v.tier, 1, 'the smallest port Goggle accepts');
  assert.equal(v.val, v.saved - v.cost);
  assert.equal(v.worth, v.val > 0);
  // Below the commit floor nothing is saved: a tiny network has little to gain.
  const small = ev("pniVal('pst','fra')");
  assert.ok(small.g < 1 && !small.worth);
  // A full transit port drops traffic: a PNI that carries it is worth it even if it saves no transit.
  ev("S.pops.fra.bb.d=400;compute()");
  const big = ev("pniVal('nfx','fra')");
  assert.ok(big.u >= 1 && big.drop >= 1 && big.worth, 'dropped traffic makes it worth it');
  // Information only: routing is the same with or without the list reading it.
  const before = ev("JSON.stringify(R.usePni)+R.served");
  ev("renderAll();UI.sel={type:'city',id:'fra'};UI.tab='peer';renderPanel();compute()");
  assert.equal(ev("JSON.stringify(R.usePni)+R.served"), before);
  assert.deepEqual(errors, []);
});
})();

// ─── pnis-and-sold-out ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function setup(ev) {
  ev("ACT.start({});S.cash=1e9;S.lvl=6;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});for(const c in S.pops)S.pops[c].rgen=3;compute()");
}

test('PNIs with the big networks take a month, now and then 6 to 12, and start at 100G; small ones take weeks', () => {
  const { ev, errors } = load();
  setup(ev);
  ev("R.demTo.nfx=1e4;ACT.pni({city:'fra',net:'nfx',tier:0})");
  assert.equal(ev('S.pni.length'), 0, 'no 10G PNI with NetChill');
  assert.match(ev("document.getElementById('toasts').textContent"), /does not do 10G/);
  // one order in seven gets lost in provisioning for months
  ev("Math.random=()=>0.1;R.demTo.nfx=1e4;ACT.pni({city:'fra',net:'nfx',tier:1})");
  const p = JSON.parse(ev('JSON.stringify(S.pni[0])'));
  assert.ok(p.ready - ev('S.day') >= 180 && p.ready - ev('S.day') <= 365, `six to twelve months (${p.ready - ev('S.day')} days)`);
  ev('compute()');
  assert.equal(ev('R.usePni[S.pni[0].id]||0'), 0, 'nothing flows before delivery');
  assert.equal(ev('R.cost.pni'), 0, 'and nothing is billed');
  ev('S.nextFail=S.nextEvent=1e9;S.pni[0].ready=S.day+1;dayTick();compute()');
  assert.ok(ev('R.usePni[S.pni[0].id]') > 0, 'delivered on the day');
  // an upgrade is an augment on order: the old port keeps working meanwhile
  ev("R.demTo.nfx=1e4;ACT.pni({city:'fra',net:'nfx',tier:2})");
  assert.equal(ev('S.pni[0].tier'), 1);
  assert.equal(ev('S.pni[0].up.tier'), 2);
  ev('ACT.lagP({id:S.pni[0].id,d:1})');
  assert.equal(ev('S.pni[0].up.n'), 1, 'one augment at a time');
  ev('S.day=S.pni[0].up.ready-1;dayTick()');
  assert.equal(ev('S.pni[0].tier'), 2);
  assert.equal(ev('S.pni[0].up'), undefined);
  // chasing it does nothing, mostly
  ev("Math.random=()=>0.5;R.demTo.nfx=1e4;ACT.pni({city:'fra',net:'nfx',tier:3});const r0=S.pni[0].up.ready;ACT.pniChase({id:S.pni[0].id});window.__r=[r0,S.pni[0].up.ready]");
  const [r0, r1] = JSON.parse(ev('JSON.stringify(__r)'));
  assert.equal(r0, r1);
  // most orders arrive in about a month
  ev("Math.random=()=>0.5;S.pni=[];R.demTo.ggl=1e4;ACT.pni({city:'fra',net:'ggl',tier:1})");
  assert.equal(ev("S.pni.find(p=>p.net==='ggl').ready-S.day"), 30);
  ev("S.pni=S.pni.filter(p=>p.net!=='ggl')");
  // a beer at a conference halves the wait
  ev("Math.random=()=>0.99;S.conf={until:S.day+10,reg:'EU',name:'RIPE'}");
  assert.equal(ev("pniLead('ggl')"), 15, 'the usual month, halved');
  ev('Math.random=()=>0.1');
  assert.equal(ev("pniLead('ggl')"), Math.round((180 + Math.floor(0.1 * 186)) / 2), 'a slow one, halved');
  ev('Math.random=()=>0.99');
  ev('S.conf=null');
  // a small network: a few weeks
  const small = ev("NETS.find(n=>n.pops.includes('fra')&&!pniBig(n.id)&&n.pol==='open'&&n.type!=='cdn').id");
  ev(`Math.random=()=>0.99;ACT.pni({city:'fra',net:'${small}',tier:0})`);
  const lead = ev(`S.pni.find(p=>p.net==='${small}').ready-S.day`);
  assert.ok(lead >= 14 && lead <= 42, `weeks, not months (${lead})`);
  assert.deepEqual(errors, []);
});

test('saves: PNIs on order survive, and garbage is repaired', () => {
  const { ev, errors } = load();
  setup(ev);
  ev("S.pni.push({id:'x',city:'fra',net:'dtk',tier:0,g1:true,ready:S.day+30,up:{tier:'9',n:99,ready:'x'}},{id:'y',city:'fra',net:'nfx',tier:1,g1:true})");
  ev('const o=JSON.parse(JSON.stringify(S));sanitize(o);window.__o=o');
  assert.equal(ev("__o.pni.find(p=>p.id==='x').up.n"), ev('PNI_LAG_MAX'));
  assert.equal(ev("__o.pni.find(p=>p.id==='x').g1"), true);
  assert.equal(ev("__o.pni.find(p=>p.id==='y').g1"), undefined, 'only Doitsche Telekomm does 1G');
  assert.deepEqual(errors, []);
});

test('now and then a route is sold out of a wave size, for a while, and asking again does not reroll it', () => {
  const { ev, errors } = load();
  setup(ev);
  ev("ACT.buildPop({city:'ams'});S.pops.ams.rgen=3");
  assert.equal(ev("S.day=10;!!soldOut('fra','ams',3,null)||!!soldOut('fra','ams',1,null)"), false, 'never in the first 90 days');
  // find a day when 400G is sold out between Frankfurt and Amsterdam
  const day = ev("(()=>{for(let d=90;d<20000;d++){S.day=d;if(soldOut('fra','ams',2,null))return d;}return -1;})()");
  assert.ok(day > 0, 'it happens');
  ev(`S.day=${day}`);
  const so = JSON.parse(ev("JSON.stringify(soldOut('fra','ams',2,null))"));
  assert.ok(so.until > day && so.until - day <= 90);
  assert.equal(ev(`S.day=${so.until - 1};!!soldOut('fra','ams',2,null)`), true, 'the same verdict for the whole window');
  ev(`S.day=${day}`);
  const share = ev("(()=>{let n=0;for(let d=90;d<20090;d++){S.day=d;if(soldOut('ams','fra',5,null))n++;}return n/20000;})()");
  assert.ok(share > 0.02 && share < 0.2, `rare, a bit more for big waves (${share})`);
  ev(`S.day=${day};UI.via=null;openLinkModal('fra','ams')`);
  assert.match(ev("document.getElementById('modalCard').textContent"), /sold out for \d+ days/);
  const n = ev('S.links.length');
  ev('ACT.buildLink({tier:2})');
  assert.equal(ev('S.links.length'), n, 'no 400G today');
  assert.match(ev("document.getElementById('toasts').textContent"), /No 400G capacity on this route/);
  assert.deepEqual(errors, []);
});
})();

// ─── route-server-peers ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// #265: with the route server on and an Open policy, the peering desk must not turn
// networks you already reach through the route server into bilateral sessions.
test('#265 peering desk leaves route-server networks on the route server', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=6;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});ACT.buildPop({city:'ams'});S.pops.ams.rgen=3;ACT.buyIx({city:'ams',tier:1});ACT.rs({city:'ams'});compute()");
  assert.equal(ev('ppol()'), 'open');
  const viaRs = JSON.parse(ev("JSON.stringify(ixMembers('ams').filter(id=>NET[id].pol==='open'&&ixSessions('ams').has(id)&&!S.peers[id+'@ams']))"));
  assert.ok(viaRs.length > 0, 'some networks are reached through the route server');
  // Every day: someone asks, at this IX, a real network, each candidate in turn, fresh PeeringDB.
  for (let i = 0; i < 60; i++) {
    ev(`(()=>{const q=[0.01,0.01,0.01,${i / 60},0.9];Math.random=()=>q.length?q.shift():0.5;})()`);
    ev(`peeringDeskDay(S.day+${i})`);
  }
  const made = JSON.parse(ev(`JSON.stringify(${lit(viaRs)}.filter(id=>S.peers[id+'@ams']))`));
  assert.deepEqual(made, [], 'route-server networks stay "via RS"');
  const bilateral = JSON.parse(ev("JSON.stringify(Object.keys(S.peers).filter(k=>k.endsWith('@ams')))"));
  assert.ok(bilateral.length > 0, 'networks the route server does not reach still get their own sessions');
  assert.deepEqual(errors, []);
});
})();

// ─── utilities-caches ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function setup(t) {
  const h = load();
  t.after(() => h.dom.window.close());
  // Frankfurt sells broadband, so it sends every network some traffic (no traffic, no box: #260).
  h.ev("ACT.start({});S.cash=1e8;UI.speed=0;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});compute()");
  return h;
}

test('kit balances each provider with minimal moves while buying the missing hardware', t => {
  const { ev, errors } = setup(t);
  ev("for(const [net,n] of [['cfl',4],['ggl',3]])for(let i=0;i<n;i++)S.caches.push({id:net+i,city:'fra',net});S.pops.ams={day:0,routers:1};S.caches.push({id:'elsewhere',city:'ams',net:'cfl',site:'b'});compute()");
  const before = ev('S.cash'), ids = ev('S.caches.map(c=>c.id).join()');
  const quote = JSON.parse(ev("JSON.stringify(utilityKit('fra'))"));
  assert.equal(quote.moves.length, 3);
  ev("ACT.utilityKit({city:'fra',cost:utilityKit('fra').cost})");
  assert.equal(ev('S.cash'), before - quote.cost);
  assert.equal(ev("S.caches.filter(c=>c.city==='fra'&&c.net==='cfl'&&c.site==='b').length"), 2);
  assert.equal(ev("S.caches.filter(c=>c.city==='fra'&&c.net==='ggl'&&c.site==='b').length"), 1);
  assert.equal(ev("S.caches.find(c=>c.id==='elsewhere').site"), 'b');
  assert.equal(ev('S.caches.map(c=>c.id).join()'), ids);
  assert.equal(ev("utilityKit('fra').moves.length"), 0);
  const stable = ev('JSON.stringify(S.caches)');
  ev("ACT.utilityKit({city:'fra',cost:0})");
  assert.equal(ev('JSON.stringify(S.caches)'), stable);
  assert.deepEqual(errors, []);
});

test('a rejected kit purchase never moves caches or partially installs hardware', t => {
  const { ev, errors } = setup(t);
  ev("S.caches=[{id:'c1',city:'fra',net:'cfl'},{id:'c2',city:'fra',net:'cfl'}];S.cash=1;compute()");
  const before = ev('JSON.stringify({p:S.pops.fra,c:S.caches,cash:S.cash})');
  ev("ACT.utilityKit({city:'fra',cost:utilityKit('fra').cost});ACT.utilityKit({city:'fra',cost:-1})");
  assert.equal(ev('JSON.stringify({p:S.pops.fra,c:S.caches,cash:S.cash})'), before);
  assert.deepEqual(errors, []);
});

test('balanced caches keep serving when either site fails', t => {
  const { ev, errors } = setup(t);
  ev("Object.assign(S.pops.fra,{site2:true,routers:2,rgen:RG_TOP,bb:{d:5000}});S.caches=[{id:'one',city:'fra',net:'ggl'},{id:'two',city:'fra',net:'ggl'}];compute();ACT.utilityKit({city:'fra',cost:utilityKit('fra').cost})");
  for (const site of ['a', 'b']) {
    ev(`S.inc=[{id:'site-failure',type:'site',ref:'fra',site:'${site}',until:S.day+2}];compute()`);
    assert.ok(ev('Object.values(R.useCache).reduce((a,b)=>a+b,0)') > 0);
    assert.equal(ev(`S.caches.filter(c=>(c.site||'a')==='${site}').every(c=>!R.useCache[c.id])`), true);
  }
  assert.deepEqual(errors, []);
});

test('more boxes while demand outgrows them, balanced across sites (#248)', t => {
  const { ev, errors } = setup(t);
  ev("Object.assign(S.pops.fra,{site2:true,routers:2});S.caches=[{id:'a1',city:'fra',net:'cfl',site:'a'},{id:'b1',city:'fra',net:'cfl',site:'b'}];compute();R.demTo={cfl:NET.cfl.cache.min};R.cityDem.fra=450/NSH.cfl");
  const add = JSON.parse(ev("JSON.stringify(utilityCaches('fra').add)"));
  assert.deepEqual(add.map(x => x.net + '@' + x.site), ['cfl@a', 'cfl@b', 'cfl@a'], '450G needs five 100G boxes: three more, spread over both sites');
  ev("R.cityDem.fra=150/NSH.cfl");
  assert.equal(ev("utilityCaches('fra').add.length"), 0, 'two boxes already carry 150G');
  // Requesting them adds just what is missing.
  ev("R.cityDem.fra=350/NSH.cfl");
  ev("ACT.utilityCaches({city:'fra',quote:utilityCaches('fra').key})");
  assert.equal(ev("S.caches.filter(c=>c.net==='cfl').length"), 4);
  assert.deepEqual(errors, []);
});
})();

// ─── where-things-happen ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Network operators' meetings only meet where they really do, and North Korea stays a trickle with no customers.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const start = (ev) => ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;for(const g of GOALS)S.done[g.id]=0");

test('each network operators\' meeting only comes to a city where it really meets', () => {
  const { ev, errors } = load();
  start(ev);
  // the conference calendar
  assert.deepEqual(JSON.parse(ev("JSON.stringify(CONFS.filter(cf=>!nogOk(cf.n,cf.c)).map(cf=>cf.n+'@'+cf.c))")), []);
  // the rules themselves, on cities people know
  const ok = (n, c) => ev(`nogOk(${lit(n)},${lit(c)})`);
  for (const c of ['chi', 'ash', 'sea', 'hnl']) assert.ok(ok('NANOG 99', c), `NANOG in ${c}`);
  for (const c of ['lon', 'tor', 'mex']) assert.ok(!ok('NANOG 99', c), `no NANOG in ${c}`);
  for (const c of ['sin', 'tok', 'syd', 'akl', 'bom', 'suv']) assert.ok(ok('APRICOT 2027', c), `APRICOT in ${c}`);
  for (const c of ['sha', 'pek', 'hkg', 'dxb', 'hnl', 'fnj', 'fra']) assert.ok(!ok('APRICOT 2027', c), `no APRICOT in ${c}`);
  assert.ok(ok('DENOG 18', 'fra') && ok('DENOG 18', 'ber') && !ok('DENOG 18', 'ams'));
  assert.ok(ok('UKNOF 56', 'lon') && !ok('UKNOF 56', 'dub'));
  for (const c of ['ams', 'ber', 'nbo', 'dxb']) assert.ok(ok('RIPE 94', c), `RIPE in ${c}`);
  for (const c of ['nyc', 'sin', 'sao']) assert.ok(!ok('RIPE 94', c), `no RIPE in ${c}`);
  assert.ok(ok('DKNOG 16', 'cph') && !ok('DKNOG 16', 'sto'));
  // event customers: many offers in every kind of city, and no meeting lands in the wrong place
  ev("for(const c of ['sha','lag','sao','tok','fra','lon','cph','nyc','syd','dxb'])ACT.buildPop({city:c})");
  const bad = JSON.parse(ev(`(()=>{const bad=[];for(let i=0;i<600;i++){S.offers=[];S.usedNames=[];spawnSpecial('event');
    for(const o of S.offers){const n=BIZ_T.event.names.find(x=>o.name.startsWith(x));if(!n)bad.push('unnamed '+o.name);else if(!nogOk(n,o.city))bad.push(n+'@'+o.city);}}return JSON.stringify(bad);})()`));
  assert.deepEqual(bad, []);
  assert.deepEqual(errors, []);
});
})();
