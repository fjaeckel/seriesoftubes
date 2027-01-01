// Wholesale: big networks depeer you when the traffic
// drifts off their policy, with a month's notice; you depeer one network, and take your exceptions back.

// ─── conditions and the pair, Multimode's shapes ───────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

test("txPair() gives the traffic and ratio fedPair() would give for the same traffic and mixes, without Multimode", () => {
  const { ev, errors } = load();
  ev("beginGame('Market','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();S.biz.push({id:uid(),city:'fra',name:'Host',type:'host',bw:40,rate:1,since:S.day,te:S.day+365,mood:100,reqs:[]});compute()");
  assert.equal(ev('!!S.fed'), false, 'no Multimode state');
  assert.deepEqual(J(ev, 'txMyMix()'), J(ev, 'fedMixNow()'), 'the same mix without transit customers');
  const ids = J(ev, "NETS.filter(n=>!n.fed&&(R.demTo[n.id]||0)>0.05).map(n=>n.id)");
  assert.ok(ids.length > 20);
  for (const id of ids) {
    const a = J(ev, `txPair(NET['${id}'])`), b = J(ev, `fedPair({...NET['${id}'],fmix:[txCont(NET['${id}'])]})`);
    for (const k of ['in', 'out', 'mbps', 'ratio']) assert.equal(a[k], b[k], `${id} ${k}`);
  }
  assert.deepEqual(errors, []);
});
})();

// ─── drift: notice, withdrawal, dispute ────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
// Frankfurt with a backbone, Amsterdam with a port on AMS-IX, transit in Frankfurt. Tangerine (tng, a big selective
// Tier 1) peers with you at AMS-IX and over a PNI in Frankfurt.
function setup(ev) {
  ev(`beginGame('Disputes','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;
    ACT.launchBB({city:'fra'});ACT.buildPop({city:'ams'});S.pops.ams.rgen=3;ACT.buyIx({city:'ams',tier:1});ACT.buyTransit({city:'fra',net:'cog',tier:1});
    S.peers['tng@ams']=true;S.pni.push({id:'pk',city:'fra',net:'tng',tier:1,ready:0});compute()`);
  assert.equal(ev("ixSessions('ams').has('tng')"), true);
}
// Your content share (per mille), with one hosting customer sized for it; then a month of its traffic at g Gbps.
const mix = (ev, c) => ev(`S.biz=S.biz.filter(b=>b.name!=='Host');{const e=Object.values(R.cityEye).reduce((a,b)=>a+b,0);
  if(${c})S.biz.push({id:uid(),city:'fra',name:'Host',type:'host',bw:e*${c}/(1000-${c}),rate:1,since:S.day,te:S.day+365,mood:100,reqs:[]});}txMyMix().content`);
const decide = (ev, id, g) => ev(`compute();R.demTo['${id}']=${g};txDecide(NET['${id}'],S.day)`);

test('a restrictive Tier 1 you send mostly content gives notice; an eyeball-heavy player keeps peering', () => {
  const { ev, errors } = load();
  setup(ev);
  ev("S.pni.push({id:'pl',city:'fra',net:'lvl',tier:1,ready:0});compute()");
  mix(ev, 0);
  decide(ev, 'lvl', 40);
  assert.equal(ev("!!S.tx.m.lvl"), false, 'eyeballs receive more than they send');
  // Its 2:1 times TX_DRIFT: notice from about 350 per mille of your traffic being content.
  mix(ev, 400);
  decide(ev, 'lvl', 40);
  const e = J(ev, 'S.tx.m.lvl');
  assert.equal(e.gw, 'ratio');
  assert.equal(e.ga, ev('S.day+TX_NOTICE'), 'a notice about a month ahead');
  assert.equal(ev("!!txNotice('lvl')&&!txGrudge('lvl')&&!txDark('lvl')"), true, 'it still peers while the notice runs');
  assert.deepEqual(errors, []);
});

test('a small swing does nothing, nor does an open or a small network however far off', () => {
  const { ev, errors } = load();
  setup(ev);
  mix(ev, 750);
  decide(ev, 'tng', 40);
  assert.equal(ev("txOff(NET.tng,true)"), 'ratio', 'over its 4:1');
  assert.equal(ev("!!S.tx.m.tng"), false, 'but not by half again: no notice');
  mix(ev, 950);
  for (const id of J(ev, "[ixMembers('ams').find(id=>NET[id].pol==='open'&&NET[id].share>=TX_BIG&&!merged(id)),NETS.find(n=>n.pol==='selective'&&(n.type==='t2'||n.type==='t1')&&n.share<TX_BIG&&!n.fed).id]")) {
    ev(`S.pni.push({id:'p_${id}',city:'fra',net:'${id}',tier:1,ready:0})`);
    decide(ev, id, 40);
    assert.equal(ev(`!!S.tx.m['${id}']`), false, `${id} keeps peering`);
  }
  assert.deepEqual(errors, []);
});

test('bringing the ratio back before the notice runs out withdraws it', () => {
  const { ev, errors } = load();
  setup(ev);
  mix(ev, 900);
  decide(ev, 'tng', 40);
  assert.equal(ev("!!txNotice('tng')"), true);
  mix(ev, 200);
  ev('S.day+=TX_SLOT');
  decide(ev, 'tng', 40);
  assert.equal(ev("!!txNotice('tng')||!!txGrudge('tng')"), false);
  ev('S.day=S.day+TX_NOTICE;compute()');
  assert.equal(ev("ixSessions('ams').has('tng')&&R.usePni.pk>0"), true, 'peering goes on');
  assert.deepEqual(errors, []);
});

test('when the notice runs out its sessions end and its PNI goes dark, and both come back after the dispute', () => {
  const { ev, errors } = load();
  setup(ev);
  mix(ev, 900);
  ev('compute()');
  const bill = ev("pniMo(S.pni[0],0)");
  assert.ok(bill > 0);
  decide(ev, 'tng', 40);
  const e = J(ev, "S.tx.m.tng");
  ev(`S.day=${e.ga};compute()`);
  assert.equal(ev("ixSessions('ams').has('tng')"), false, 'the session is down');
  assert.equal(ev("peerOk('tng','pni','fra').ok"), false, 'and no new PNI');
  assert.equal(ev("S.pni.length"), 1, 'the PNI stays yours');
  assert.equal(ev("R.usePni.pk||0"), 0, 'it carries nothing');
  assert.deepEqual(J(ev, "[pniStat('tng','fra').k,pniStat('tng',null).k].filter(k=>k==='here'||k==='else')"), [], 'nor shows as a way to reach it');
  assert.equal(ev("R.cost.pni"), 0, 'and is not billed');
  ev(`S.day=${e.gu};compute()`);
  assert.equal(ev("ixSessions('ams').has('tng')"), true, 'peace: the session is back');
  assert.ok(ev("R.usePni.pk") > 0, 'the PNI carries traffic');
  assert.equal(ev("R.cost.pni"), bill, 'and is billed again');
  assert.deepEqual(errors, []);
});
})();

// ─── size and money in a dispute over the ratio ────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
// Frankfurt with a PNI with Level Tree and with Gin & Transit (a small Tier 1), sending nine times the content you pull.
function setup(ev) {
  ev(`beginGame('Settle','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;
    ACT.launchBB({city:'fra'});S.pops.fra.rgen=3;ACT.buyTransit({city:'fra',net:'cog',tier:1});for(const id of ['lvl','gnt'])S.pni.push({id:'p'+id,city:'fra',net:id,tier:2,ready:0});compute();
    {const e=Object.values(R.cityEye).reduce((a,b)=>a+b,0);S.biz.push({id:uid(),city:'fra',name:'Host',type:'host',bw:e*9,rate:1,since:S.day,te:S.day+3650,mood:100,reqs:[]});}compute()`);
}
// A decision while you carry t Tbps of internet traffic.
const decide = (ev, id, t) => ev(`compute();R.demand=${t * 1000};R.demTo['${id}']=40;txDecide(NET['${id}'],S.day)`);

test('a network smaller than you does not hold you to its ratio, and a dispute from before ends at its next decision', () => {
  const { ev, errors } = load();
  setup(ev);
  decide(ev, 'gnt', 1.5);
  assert.equal(ev("!!txNotice('gnt')"), true, 'bigger than you, it gives notice');
  ev('S.day+=TX_NOTICE;compute()');
  assert.equal(ev("txDark('gnt')&&!(R.usePni.pgnt>0)"), true);
  decide(ev, 'gnt', 20);
  assert.equal(ev("!!S.tx.m.gnt"), false, 'ten times its size: over at once');
  decide(ev, 'gnt', 20);
  assert.equal(ev("!!S.tx.m.gnt"), false, 'and it does not start again');
  decide(ev, 'lvl', 10);
  assert.equal(ev("!!txNotice('lvl')"), true, 'about its size, Level Tree still minds');
  // Its notice said "unless", so its last day counts too, whatever day of the month the network decides on.
  ev("S.day=S.tx.m.lvl.ga-1;txDisputeDay(S.day)");
  assert.equal(ev("!!txNotice('lvl')"), true, 'still off on the last day');
  ev('R.demand=60000;txDisputeDay(S.day)');
  assert.equal(ev("!!S.tx.m.lvl"), false, 'you outgrew it by then: it never goes dark');
  assert.deepEqual(errors, []);
});

test('paying for the traffic over the ratio ends a notice or a dispute; it is billed, survives a reload and can be stopped', () => {
  const { ev, errors } = load();
  setup(ev);
  decide(ev, 'lvl', 1);
  assert.match(ev("txDepB(NET.lvl)"), /txSettle/, 'its panel offers it');
  assert.match(ev("taDisputes()"), /txSettle/, 'and so does Transit Authority');
  ev('S.day+=TX_NOTICE;compute()');
  assert.equal(ev("txDark('lvl')"), true);
  const q = J(ev, 'txSettleQ(NET.lvl)');
  assert.ok(q.mo > 0 && q.r > 0);
  ev("ACT.txSettle({net:'lvl'})");
  assert.equal(ev("txDark('lvl')"), false, 'it peers again at once');
  assert.ok(ev('R.usePni.plvl') > 0);
  ev('compute()');
  assert.ok(ev('R.cost.settle') > 0, 'on the bill');
  ev("{const b=S.biz.find(b=>b.name==='Host');window.__bw=b.bw;b.bw*=30;S.pops.fra.bb.d*=30;S.biz.push({...b,id:uid(),name:'H2',bw:12000});}compute();compute()");
  assert.ok(ev('txBigger(NET.lvl)') > 1);
  const bill = ev('R.cost.settle');
  ev('R=emptyR();compute()');
  assert.equal(ev('R.cost.settle'), bill, 'the first routing after a load bills the same');
  ev("S.biz=S.biz.filter(b=>b.name!=='H2');S.biz.find(b=>b.name==='Host').bw=__bw;S.pops.fra.bb.d/=30;compute()");
  ev("Object.assign(S.tx.m.lvl,{gu:S.day+200,gw:'push',ga:S.day+20})");
  assert.ok(ev("txNoticeL(NET.lvl).includes(txSettleL('lvl'))&&txNoticeL(NET.lvl).includes(txWant(NET.lvl,'push'))"), 'a notice over something else still shows');
  ev("txGrudgeEnd('lvl')");
  assert.match(ev('moneyTab()'), new RegExp(ev("tr('peering_disputes.cost_row')")));
  decide(ev, 'lvl', 1);
  assert.equal(ev("!!txNotice('lvl')"), false, 'no new notice while you pay');
  const r = ev('S.tx.m.lvl.sr');
  ev(`S=migrate(JSON.parse(${lit(ev('JSON.stringify(packSave(S))'))}));compute()`);
  assert.equal(ev('S.tx.m.lvl.sr'), r);
  ev("ACT.txSettle({net:'lvl',stop:1})");
  assert.equal(ev("!!txSettled('lvl')"), false);
  assert.equal(ev("txDark('lvl')&&!(R.usePni.plvl>0)"), true, 'it was dark when you agreed: dark again at once');
  // Agreed during a notice, the notice runs on with the days it had left, so paying now and then buys no time.
  ev("txGrudgeEnd('lvl')"); decide(ev, 'lvl', 1);
  ev("S.day+=20;ACT.txSettle({net:'lvl'})");
  ev(`S.day+=40;S=migrate(JSON.parse(${lit(ev('JSON.stringify(packSave(S))'))}));compute();ACT.txSettle({net:'lvl',stop:1})`);
  assert.equal(ev("txNotice('lvl').ga-S.day"), ev('TX_NOTICE') - 20);
  // A notice over something else that would end later does not hold this one up.
  ev("ACT.txSettle({net:'lvl'});txGrudgeStart('lvl','push',S.day+TX_NOTICE);ACT.txSettle({net:'lvl',stop:1})");
  assert.deepEqual(J(ev, "[txNotice('lvl').gw,txNotice('lvl').ga-S.day]"), ['ratio', ev('TX_NOTICE') - 20]);
  // The bill ends by itself once the traffic fits.
  ev("ACT.txSettle({net:'lvl'});S.biz=S.biz.filter(b=>b.name!=='Host')");
  decide(ev, 'lvl', 1);
  assert.equal(ev("!!S.tx.m.lvl"), false);
  assert.deepEqual(errors, []);
});
})();

// ─── your depeer and your exceptions ───────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
// Home users in Frankfurt and a POP on AMS-IX, with a big transit port: room in Frankfurt for a network that comes to buy.
function setup(ev) {
  ev(`beginGame('Depeer','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;
    ACT.launchBB({city:'fra'});ACT.buildPop({city:'ams'});S.pops.ams.rgen=3;ACT.buyIx({city:'ams',tier:1});S.pops.fra.rgen=3;ACT.buyTransit({city:'fra',net:'cog',tier:2});compute()`);
}
// An AMS-IX member that buys transit, peering with you, of a personality: the game's salt is tried in a fixed order.
function member(ev, k) {
  const id = ev(`(()=>{for(let i=0;i<50;i++){S.tx.sl='salt'+i;const id=ixMembers('ams').find(id=>txDepKind(NET[id])&&NET[id].pol==='open'&&txPers(id).k==='${k}');if(id)return id;}})()`);
  assert.ok(id, k);
  ev(`S.peers['${id}@ams']=true;compute()`);
  assert.equal(ev(`ixSessions('ams').has('${id}')`), true);
  return id;
}

test('depeering a touchy network ends its sessions and starts a grudge; it survives a reload', () => {
  const { ev, errors } = load();
  setup(ev);
  const id = member(ev, 'touchy');
  ev(`ACT.txDepeer({net:'${id}'})`);
  assert.equal(ev("$('modal').hidden"), false, 'a preview first');
  assert.equal(ev(`!!S.tx.ovr['${id}']`), false, 'nothing done yet');
  assert.equal(ev(`txDepPreview('${id}').end`), 1);
  ev(`ACT.txDepeer({net:'${id}',ok:1})`);
  assert.equal(ev(`S.tx.ovr['${id}'].k`), 'cut');
  assert.equal(ev(`ixSessions('ams').has('${id}')`), false);
  assert.ok(ev(`txMd('${id}')`) < 0);
  assert.equal(ev(`txGrudge('${id}').gw`), 'dep');
  ev(`S=migrate(JSON.parse(${lit(ev('JSON.stringify(packSave(S))'))}));compute()`);
  assert.equal(ev(`txDark('${id}')&&!ixSessions('ams').has('${id}')`), true, 'still depeered after a reload');
  assert.deepEqual(errors, []);
});

test('a hike grudge leaves sessions and PNIs up; only a dispute or your depeer makes a network dark', () => {
  const { ev, errors } = load();
  setup(ev);
  const id = member(ev, 'touchy');
  ev(`S.pni.push({id:'ph',city:'fra',net:'${id}',tier:1,ready:0});compute()`);
  assert.equal(ev(`txGrudgeStart('${id}','hike')&&txGrudge('${id}').gw`), 'hike');
  ev('compute()');
  assert.equal(ev(`txDark('${id}')`), false, 'not dark');
  assert.equal(ev(`ixSessions('ams').has('${id}')&&txFree().has('${id}')`), true, 'its session stays up');
  assert.ok(ev(`pniMo(S.pni.find(p=>p.id==='ph'),0)`) > 0, 'and its PNI is billed as any');
  ev(`txGrudgeEnd('${id}');txGrudgeStart('${id}','ratio')`);
  ev('compute()');
  assert.equal(ev(`txDark('${id}')&&!ixSessions('ams').has('${id}')`), true, 'a dispute takes them down');
  assert.deepEqual(errors, []);
});

test('a price hunter you depeer comes to buy transit the same day; a touchy one holds a grudge that raises what it needs', () => {
  for (const k of ['hunt', 'touchy']) {
    const { ev, errors } = load();
    setup(ev);
    const id = member(ev, k);
    // At the street price its saving beats what it needs even after the depeer's mood (TX_MOOD.dep, before it fades).
    assert.ok(ev(`txLedger(NET['${id}']).g.tx>thrIn('${id}')-TX_MOOD.dep/400`), `${k}: your price would win it`);
    assert.equal(ev(`S.offers.some(o=>o.net==='${id}')`), false);
    ev(`ACT.txDepeer({net:'${id}',ok:1})`);
    const offers = ev(`S.offers.filter(o=>o.type==='tcust'&&o.net==='${id}').length`);
    if (k === 'hunt') {
      assert.equal(ev(`!!txGrudge('${id}')`), false);
      assert.equal(offers, 1, 'a prospect at once');
    } else {
      assert.equal(ev(`txGrudge('${id}').gw`), 'dep');
      assert.ok(ev(`txLedger(NET['${id}']).g.tx<thrIn('${id}')`), 'the grudge (TX_GRUDGE) puts your price out of its reach');
      assert.equal(offers + ev(`txQual().filter(x=>x.n.id==='${id}').length`), 0, 'no prospect at this price');
    }
    assert.deepEqual(errors, []);
  }
});

test('letting in a network the policy refuses makes it peer, and taking it back ends that and it minds; one the policy declined is let in the same way', () => {
  const { ev, errors } = load();
  setup(ev);
  // Two small open members; Selective at its highest bar refuses both. The first peered with you under Open.
  const [a, b] = J(ev, "ixMembers('ams').filter(id=>txKind(NET[id])&&NET[id].pol==='open'&&NET[id].share<TX_BAR[2])");
  assert.ok(a && b);
  ev(`S.peers['${a}@ams']=true;compute()`);
  assert.equal(ev(`ixSessions('ams').has('${a}')`), true, 'a session under Open');
  ev("ACT.peerPol({p:'selective',bar:2,ok:1})");
  assert.equal(ev(`ixSessions('ams').has('${a}')`), false, 'refused');
  ev(`ACT.txExcept({net:'${a}'})`);
  assert.deepEqual(J(ev, `S.tx.ovr['${a}']`), { k: 'peer', d: ev('S.day') });
  assert.equal(ev(`ixSessions('ams').has('${a}')`), true, 'it peers despite the policy');
  // The other asks to peer (its traffic would save it more than it needs): the policy declines it, and you let it in
  // from the declined list; at its next decision it peers.
  ev(`R.demTo['${b}']=5000;txDecide(NET['${b}'],S.day)`);
  assert.deepEqual(J(ev, 'S.tx.dl.map(e=>e.net)'), [b]);
  ev(`ACT.txLetIn({net:'${b}'})`);
  assert.deepEqual(J(ev, `S.tx.ovr['${b}']`), J(ev, `S.tx.ovr['${a}']`), 'the same exception');
  ev(`S.day+=TX_SLOT;R.demTo['${b}']=5000;txDecide(NET['${b}'],S.day)`);
  assert.equal(ev(`ixSessions('ams').has('${b}')`), true);
  const md = ev(`txMd('${a}')`);
  ev(`ACT.txExcept({net:'${a}',clear:1})`);
  assert.equal(ev(`!!S.tx.ovr['${a}']||ixSessions('ams').has('${a}')`), false, 'back to what the policy says');
  assert.equal(ev(`txMd('${a}')`), md + ev('TX_MOOD.back'), 'and it minds');
  assert.equal(ev(`ixSessions('ams').has('${b}')`), true, 'the other exception stands');
  assert.deepEqual(errors, []);
});

test('no depeer is offered for a Tier 1 or a content network', () => {
  const { ev, errors } = load();
  setup(ev);
  for (const id of ['tng', 'nfx']) {
    ev(`S.peers['${id}@ams']=true;compute()`);
    assert.equal(ev(`ixSessions('ams').has('${id}')`), true, id);
    assert.equal(ev(`txDepB(NET['${id}']).includes('txDepeer')`), false, `${id}: no button`);
    ev(`ACT.txDepeer({net:'${id}',ok:1})`);
    assert.equal(ev(`!!S.tx.ovr['${id}']||!ixSessions('ams').has('${id}')`), false, `${id}: the action does nothing`);
  }
  assert.deepEqual(errors, []);
});

test('taking a depeer back restores what the policy says', () => {
  const { ev, errors } = load();
  setup(ev);
  const id = member(ev, 'loyal');
  assert.equal(ev(`txDepB(NET['${id}']).includes('txDepeer')`), true, 'its panel offers a depeer');
  ev(`ACT.txDepeer({net:'${id}',ok:1})`);
  assert.equal(ev(`!!txGrudge('${id}')`), false, 'a loyal network at mood 0 holds no grudge');
  assert.equal(ev(`ixSessions('ams').has('${id}')`), false);
  ev(`ACT.taOpen({t:'home'})`);
  assert.equal(ev(`[...$('modal').querySelectorAll('[data-act=txExcept]')].some(b=>JSON.parse(b.dataset.args).net==='${id}')`), true, 'Transit Authority lists it with an undo');
  ev(`ACT.txExcept({net:'${id}',clear:1})`);
  assert.deepEqual(J(ev, 'S.tx.ovr'), {});
  assert.equal(ev(`ixSessions('ams').has('${id}')`), true, 'it peers again');
  ev(`ACT.peerPol({p:'closed',ok:1})`);
  assert.equal(ev(`ixSessions('ams').has('${id}')`), false, 'as the policy allows');
  assert.deepEqual(errors, []);
});

test('asked about one network, sessions, members and who reaches you for free are what the whole lists say', () => {
  const { ev, errors } = load();
  setup(ev);
  // Every exchange in Frankfurt and Amsterdam and a remote port in London, sessions with half the members, two route
  // servers; then a transit customer, a dispute (with a PNI), a notice, your depeer and your exception.
  ev(`for(const x of [...ixIdsIn('fra'),...ixIdsIn('ams'),'lon'])if(S.ixp[x]===undefined)S.ixp[x]=1;S.rs.ams=S.rs.fra=true;
    for(const c in S.ixp)for(const id of ixMembers(c))if(hstr(id+c)%2)S.peers[id+'@'+c]=true;
    {const [a,b,c,d,e]=ixMembers('ams').filter(id=>NET[id].up&&NET[id].up.length&&!NET[id].fed&&id!=='tng');
     S.biz.push({id:uid(),city:'fra',name:NET[a].name,type:'tcust',net:a,bw:10,rate:1,since:S.day,te:S.day+365,mood:100,reqs:[]});
     S.tx.m[b]={md:-30,gu:S.day+90,gw:'ratio'};S.pni.push({id:'pd',city:'fra',net:b,tier:1,ready:0});
     S.tx.m[c]={md:-5,gu:S.day+200,gw:'vol',ga:S.day+20};S.tx.ovr[d]={k:'cut',d:S.day};S.tx.ovr[e]={k:'peer',d:S.day};}compute()`);
  assert.equal(ev("isRemote('lon')"), true);
  const r = J(ev, `(()=>{const bad=[],free={};for(const p of ['open','selective','closed']){S.ppol=p;const f=txFree();free[p]=f.size;
    for(const {id} of NETS){if(txFreeOf(id)!==f.has(id))bad.push([p,id,'free']);
      for(const c in S.ixp){if(ixMember(c,id)!==ixMembers(c).includes(id))bad.push([p,id,c,'member']);if(ixSesHas(c,id)!==ixSessions(c).has(id))bad.push([p,id,c,'session']);}}}
    return {bad,free};})()`);
  assert.deepEqual(r.bad, []);
  assert.ok(r.free.open > r.free.selective && r.free.selective > r.free.closed && r.free.closed > 10, JSON.stringify(r.free));
  assert.deepEqual(errors, []);
});
})();
