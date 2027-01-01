// Wholesale's policy card: charge for peering, your own exchange as
// the door, transit policy, Tier 1 held, and what only a Tier 1 can do.

// ─── state ─────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
const reload = (ev, s) => ev(`S=migrate(JSON.parse(${lit(JSON.stringify(s))}))`);
const start = (ev, mods = ['wholesale']) => ev(`beginGame('M2','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();` +
  "S.cash=1e9;S.lvl=2;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;S.pops.fra.rgen=3;ACT.buyTransit({city:'fra',net:'cog',tier:3});compute()");
// A game a few months in: an exchange of its own (in a city without a public one) with members, a PNI, a transit port.
const build = ev => ev("S.day=120;S.myIx.nte={name:'Mine',members:['ets','sgt'],next:S.day+400,fab:0};" +
  "S.pni.push({id:'p1',city:'fra',net:'ctc',tier:1,site:'a'});compute()");
// A Wholesale save without the policy card's fields.
const strip = s => {
  for (const k of ['pp', 'ixw', 'dl', 'tw', 't1', 'tb']) delete s.tx[k];
  for (const m of Object.values(s.myIx)) { delete m.j; delete m.f; delete m.lv; delete m.dk; }
  for (const x of s.pni) { delete x.fee; delete x.q; }
  for (const t of s.transit) delete t.tp;
  return s;
};

test("a save without the policy card's fields loads with the defaults and plays the same: Keep transit, nothing waiting or held", () => {
  const play = (old) => {
    const { ev, dom, errors } = load();
    try {
      start(ev); build(ev);
      if (old) reload(ev, strip(J(ev, 'packSave(S)')));
      const tx = J(ev, 'S.tx'), mine = J(ev, 'S.myIx.nte');
      const days = [];
      for (let i = 0; i < 60; i++) { ev('dayTick()'); days.push(ev('JSON.stringify([S.cash,R.served,S.biz.length,S.offers.length,Object.keys(S.peers).length])')); }
      assert.deepEqual(errors, []);
      return { tx, mine, days, day: ev('S.day') - 60 };
    } finally { dom.window.close(); }
  };
  const a = play(true), b = play(false);
  assert.deepEqual(a.tx.pp, { r: 0, pni: 'share', pf: 0, mf: 1, ms: 'list', pdb: 0, tr: 'keep', sell: 'on' }, 'every setting at its default');
  for (const k of ['ixw', 'tw']) assert.deepEqual(a.tx[k], {}, k);
  assert.deepEqual(a.tx.dl, []);
  assert.deepEqual(a.tx.t1, { r: 0, m: 0, l: 0 }, 'Tier 1 not held, nothing lost');
  assert.equal(a.tx.tb, 0, 'no tender day');
  assert.deepEqual(a.mine.j, { ets: a.day, sgt: a.day }, 'its members joined the day it was first loaded');
  assert.equal(a.mine.dk, undefined);
  assert.deepEqual(a.days, b.days, 'sixty days play exactly as the game that was never saved');
});

test('a Wholesale save without the count that has won holds Tier 1 at once; a classic one does not', () => {
  const { ev, errors } = load();
  start(ev);
  const s = strip(J(ev, 'packSave(S)'));
  reload(ev, { ...s, won: true });
  assert.deepEqual(J(ev, 'S.tx.t1'), { r: ev('T1_HOLD'), m: 0, l: 0 });
  reload(ev, { ...s, won: true, tx: { ...s.tx, t1: { r: 3, m: 2, l: 0 } } });
  assert.deepEqual(J(ev, 'S.tx.t1'), { r: 3, m: 2, l: 0 }, 'a save that has the hold keeps its count');
  reload(ev, { ...s, won: true, rules: { mods: [] } });
  assert.equal(ev('S.tx.t1.r'), 0);
  assert.deepEqual(errors, []);
});

test('a damaged save loads repaired: settings, cuts, declines, exchanges, PNIs, ports, holds and tenders', () => {
  const { ev, errors } = load();
  start(ev); build(ev);
  ev("S.myIx['fra~you']={name:'Mine',members:['ets','sgt'],next:S.day,fab:0};S.ixp['fra~you']=2");
  const day = ev('S.day'), s = J(ev, 'packSave(S)'), addon = ev('DK_ADDONS[0][0]');
  const tender = { ...J(ev, "S.biz[0]||{id:'b0',type:'dia',city:'fra',bw:1,rate:600,reqs:[]}"), id: 'tq', type: 'tender', name: 'Ministry of Silly Packets', city: 'fra', bw: 10, rate: 350 };
  s.tx.pp = { r: 9, pni: 'gratis', pf: -1, mf: 7, ms: 'dk', pdb: day + 50, tr: 'yolo' };
  s.tx.ixw = { fra: { n: 3, d: day, p: 0.9 }, nowhere: { n: 1, d: day, p: 0.1 }, 'fra~9': { n: 1, d: day, p: 0.1 }, 'fra~you': { n: 1, d: day, p: 0.1 } };
  s.tx.dl = [{ net: 'sgt', k: 'peer', d: day - 2 }, { net: 'sgt', k: 'pni', d: day - 40 }, { net: 'nope', k: 'peer', d: day }, { net: 'ctc', k: 'love', d: day }];
  s.tx.tw = { fra: { w: day + 999, b: -4, f: 20, u: 40, g: -3 }, oos: { w: day + 5, b: day + 60, f: 1 }, atlantis: { w: day + 5 } };
  s.tx.t1 = { r: -5, m: 99, l: day + 10 };
  s.tx.tb = day + 5000;
  s.tx.m = { sgt: { md: -10 }, ctc: { md: 0, gu: day + 40, gw: 'fee' }, ets: { md: 0, gu: day + 40, gw: 'spite' }, gone: { md: 5 } };
  s.myIx['fra~you'].dk = { h: 5, add: [{ n: addon, mo: 99999, d: day }, { n: addon, mo: 500, d: day }, { n: 'Free Lunch', mo: 500, d: day }] };
  s.myIx['fra~you'].j = { ets: -3, sgt: day + 99, gone: 5 };
  s.myIx['fra~you'].lv = { lvl: day - 10, ets: day - 5, ctc: day - 400, gone: day, cog: day + 3 };
  s.myIx['fra~you'].f = ['ets'];
  s.myIx['oos~you'] = { name: 'Nope', members: [], next: day, fab: 0 }; s.ixp['oos~you'] = 1;
  s.pni[0].fee = -50; s.pni[0].q = 'soon';
  s.pni.push({ ...s.pni[0], id: 'p2', fee: 5000.6, q: day + 31 });
  s.transit[0].tp = 1; s.transit.push({ ...s.transit[0], id: 't2', tp: 1, pref: 'low' }, { ...s.transit[0], id: 't3', tp: 'x', pref: 'low' });
  s.ppol = 'mine';
  s.pdesk = { ...s.pdesk, n: 4 }; s.pdeskRep = { w: 0, a: 1, d: 0, ix: [], n: -2, p: 'mine' };
  s.biz.push({ ...tender, id: 'tb' }); s.offers.push(tender);
  reload(ev, s);
  const tx = J(ev, 'S.tx');
  assert.deepEqual(tx.pp, { r: 2, pni: 'share', pf: 0, mf: 2, ms: 'dk', pdb: day, tr: 'keep', sell: 'on' }, 'an unknown setting back to its default, levels clamped');
  assert.deepEqual(tx.ixw, { fra: { n: 3, d: day, p: ev('TX_WAR_MAX') } }, 'a cut only for a public exchange that is there, no deeper than the most');
  assert.deepEqual(tx.dl, [{ net: 'sgt', k: 'peer', d: day - 2 }], 'declines of the last 30 days, of known networks and kinds');
  assert.deepEqual(tx.tw, { fra: { w: day + 365, b: 0, f: 8, u: 9 } }, 'a wait only where there is a POP, days, failures and days under the bar clamped, no negative peak');
  assert.deepEqual(tx.t1, { r: 0, m: ev('T1_GRACE') + 1, l: 0 }, 'negative days held to 0, a lost day in the future to none');
  assert.equal(tx.tb, day + 365);
  assert.deepEqual(tx.m, { sgt: { md: -10 }, ctc: { md: 0, gu: day + 40, gw: 'fee' } }, 'moods and grudges of known networks for known reasons');
  const mine = J(ev, "S.myIx['fra~you']");
  assert.deepEqual(mine.dk, { h: ev('TX_DKH_MAX'), add: [{ n: addon, mo: 1500, d: day }] }, 'a harmonisation over its cap, known add-ons once each');
  assert.deepEqual(mine.j, { ets: 0, sgt: day }, 'join days only for members, none in the future');
  assert.deepEqual(mine.lv, { lvl: day - 10 }, 'leaving days of the last year, only for known networks that are not members');
  assert.equal(mine.f, undefined, 'no flat fee once the price is off market at the list');
  assert.equal(ev("'fra~you' in S.ixp&&isIx('fra~you')"), true, 'your exchange next to a public one stays with its port');
  assert.equal(ev("'oos~you' in S.myIx||'oos~you' in S.ixp"), false, 'one where the city has no public exchange is dropped with its port');
  assert.deepEqual(J(ev, "S.pni.map(x=>[x.id,x.fee,x.q])"), [['p1', null, null], ['p2', 5001, day + 31]], 'a negative fee and a day that is no day dropped');
  assert.deepEqual(J(ev, "S.transit.map(t=>[t.id,t.tp])"), [[J(ev, 'S.transit[0].id'), null], ['t2', 1], ['t3', null]], "the policy's mark only on a backup port");
  assert.equal(ev('S.ppol'), 'mine');
  assert.deepEqual(J(ev, '[S.pdesk.n,S.pdeskRep.n,S.pdeskRep.p]'), [4, null, 'mine'], "the desk's count of declined asks, none below 0");
  assert.equal(ev("S.offers.some(o=>o.type==='tender')"), false, 'no tender offer while Tier 1 is not held');
  assert.equal(ev("S.biz.some(b=>b.type==='tender')"), true, 'a tender customer stays (the cure decides)');
  // Held, the offer stays; in a classic save neither does, and Only on my exchange is Selective.
  reload(ev, { ...s, tx: { ...s.tx, t1: { r: 30, m: 0, l: 0 } } });
  assert.equal(ev("S.offers.some(o=>o.type==='tender')"), true, 'a tender offer while Tier 1 is held');
  reload(ev, { ...s, rules: { mods: [] } });
  assert.equal(ev('S.ppol'), 'selective');
  assert.deepEqual(J(ev, '[S.pdesk.n,S.pdeskRep.p]'), [null, 'open']);
  assert.equal(ev("S.offers.some(o=>o.type==='tender')||S.biz.some(b=>b.type==='tender')"), false, 'no tender in a classic save');
  assert.equal(ev("'fra~you' in S.myIx&&'fra~you' in S.ixp&&isIx('fra~you')"), true, 'the rival exchange itself is in every game, without its market');
  assert.equal(ev("S.pni.some(x=>'fee' in x||'q' in x)||S.transit.some(t=>'tp' in t)||Object.values(S.myIx).some(m=>m.j||m.f||m.lv||m.dk)"), false);
  assert.equal(ev("bizKindOn('tender')"), false, 'the kind is only for Wholesale games');
  delete s.myIx['fra~you']; delete s.myIx['oos~you'];
  reload(ev, s);
  assert.equal(ev("bizKindOn('tender')"), true);
  assert.equal(ev("'fra~you' in S.ixp"), false, 'a port on an exchange of yours that did not load goes with it');
  assert.deepEqual(errors, []);
});

test("a classic game's seeded year is the same whether or not its save went through Wholesale's repairs", () => {
  const play = old => {
    const { ev, dom, errors } = load();
    try {
      // Events, failures and offers on: the year draws from the seeded random stream throughout.
      ev("beginGame('C','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=5e6;ACT.buyTransit({city:'fra',net:'cog',tier:2});compute()");
      if (old) reload(ev, strip(J(ev, 'packSave(S)')));
      const fp = [];
      for (let i = 0; i < 365; i++) {
        ev('for(const o of S.offers.slice())ACT.accept({id:o.id});dayTick()');
        if (i % 7 === 0) fp.push(ev('JSON.stringify([S.day,Math.round(S.cash),S.biz.map(b=>b.name+b.bw),S.offers.map(o=>o.name),S.log[0].t])'));
      }
      assert.deepEqual(errors, []);
      return { fp, tx: J(ev, 'S.tx'), fresh: J(ev, 'txNew()') };
    } finally { dom.window.close(); }
  };
  const a = play(false), b = play(true);
  assert.deepEqual(a.fp, b.fp);
  assert.ok(new Set(a.fp.map(f => JSON.stringify(JSON.parse(f).slice(1)))).size > 10, 'and a year in which things happen');
  assert.deepEqual(a.tx, a.fresh, 'a classic year writes none of the market\'s state');
});
})();

// ─── your own exchange as a market ───────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
const reload = (ev, s) => ev(`S=migrate(JSON.parse(${lit(JSON.stringify(s))}));compute()`);
// A Wholesale game in Frankfurt with broadband, so networks have traffic with you; no events, failures or chaos.
const start = (ev, mods = ['wholesale']) => ev(`beginGame('IX','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)},chaos:'none'}});if(UI.pendGame)ACT.pitchSkip();closeModal();` +
  "S.cash=1e12;S.lvl=LEVELS.length;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;S.tut=null;S.pops.fra.rgen=3;ACT.buyTransit({city:'fra',net:'cog',tier:3});ACT.launchBB({city:'fra'});compute()");
// An exchange of yours in city c (a POP there first) with these members, joined on day j; returns its id.
const mine = (ev, c, ids, j = 0) => ev(`(()=>{if(!S.pops['${c}'])ACT.buildPop({city:'${c}'});ACT.foundIx({city:'${c}'});const x=myIxAt('${c}'),M=S.myIx[x];` +
  `M.members=${JSON.stringify(ids)};M.j=Object.fromEntries(M.members.map(id=>[id,${j}]));if(!M.members.length)delete M.j;myIxBust();compute();return x;})()`);
// Day ticks through network id's next day of the month (it decides on the tick whose day is its slot).
const toSlot = (ev, id) => ev(`{const k=(TX_SLOT-txH('${id}','slot')%TX_SLOT)%TX_SLOT;do dayTick();while(S.day%TX_SLOT!==k);}`);
const days = (ev, n) => ev(`for(let i=0;i<${n};i++)dayTick()`);
// The big content networks, which every exchange would like to have.
const BIG = ['nfx', 'ggl', 'fbk', 'akm', 'cfl', 'amz'];

test('founding next to Frankfurt\'s public exchange leaves it as it was, the save keeps both, and a classic game founds it without the market', () => {
  const { ev, errors } = load();
  start(ev);
  ev("ACT.buyIx({city:'fra',tier:1,signed:true});closeModal();ACT.rs({city:'fra'});compute()");
  const before = () => J(ev, "{m:ixMembers('fra'),port:S.ixp.fra,ses:[...ixSessions('fra')].sort(),use:Math.round(R.useIx.fra||0)}");
  const was = before();
  assert.ok(was.ses.length > 3, 'sessions on the public exchange to keep');
  assert.equal(ev("foundIxWhy('fra')"), '', 'a Wholesale game may open one next to the public exchange');
  ev("ACT.foundIx({city:'fra'});compute()");
  assert.deepEqual(J(ev, 'Object.keys(S.myIx)'), ['fra~you']);
  assert.equal(ev("myIxAt('fra')"), 'fra~you');
  assert.deepEqual(before(), was, 'the public exchange keeps its members, your port and your sessions there');
  assert.notEqual(ev("foundIxWhy('fra')"), '', 'one of yours per city');
  // A month of play (the join loop that crashed on a c~you key, the market, the intern's fabric order), the panels.
  ev("S.myIx['fra~you'].members=['ets','sgt'];S.myIx['fra~you'].j={ets:S.day,sgt:S.day};myIxBust();myIxCands('fra~you');compute()");
  days(ev, 31);
  ev("UI.tab='peer';selectCity('fra')");
  assert.ok(ev("peerTabHtml('fra').includes(esc(S.myIx['fra~you'].name))&&ixSection('fra').includes(esc(S.myIx['fra~you'].name))"), 'the city panel shows both exchanges');
  ev('taModal();closeModal();renderDash()');
  const sv = J(ev, 'packSave(S)'), keep = J(ev, "(({name,members,j})=>({name,members,j}))(S.myIx['fra~you'])");
  reload(ev, sv);
  assert.deepEqual(J(ev, "(({name,members,j})=>({name,members,j}))(S.myIx['fra~you'])"), keep);
  assert.deepEqual(J(ev, "{ixp:S.ixp,pub:ixMembers('fra')}"), { ixp: { fra: 1, 'fra~you': 2 }, pub: was.m }, 'saved and loaded, both exchanges and their members are as they were');
  assert.deepEqual(errors, []);
  // A classic game founds the same rival exchange, on its own rules: a flat fee, no market.
  const c = load();
  start(c.ev, []);
  assert.equal(c.ev("foundIxWhy('fra')"), '');
  c.ev("ACT.foundIx({city:'fra'})");
  assert.deepEqual(J(c.ev, 'Object.keys(S.myIx)'), ['fra~you']);
  assert.equal(c.ev("txOn()||'j' in S.myIx['fra~you']"), false);
  assert.deepEqual(c.errors, []);
});

test('a busier exchange draws a network a quiet one does not, at the same price', () => {
  const { ev, errors } = load();
  start(ev);
  const busy = mine(ev, 'nte', BIG), quiet = mine(ev, 'bio', ['tail0']);
  ev(`ACT.myIxUp({city:'${busy}'});ACT.myIxUp({city:'${busy}'})`);// room for everyone it draws
  // A network both are open to that would pay the busy one's price and not the quiet one's.
  // The most eager of them: others joining first may grow what it would exchange there past its port size.
  const n = ev(`(NETS.filter(n=>txIxCan(n,'${busy}')&&txIxCan(n,'${quiet}')&&!S.myIx['${busy}'].members.includes(n.id)&&!txAskOf(n.id)&&!S.offers.some(o=>o.net===n.id)&&(L=>txIxIn(txIxGain(n,'${busy}',L),n.id)&&!txIxIn(txIxGain(n,'${quiet}',L),n.id))(txLedger(n))).map(n=>[n.id,txIxGain(n,'${busy}',txLedger(n)).g-thrIn(n.id)]).sort((a,b)=>b[1]-a[1])[0]||[])[0]`);
  assert.ok(n, 'such a network');
  const g = J(ev, `(L=>[txIxGain(NET['${n}'],'${busy}',L),txIxGain(NET['${n}'],'${quiet}',L)])(txLedger(NET['${n}']))`);
  assert.ok(g[0].V > g[1].V, 'the busier one is worth more to it');
  toSlot(ev, n);
  assert.ok(ev(`S.myIx['${busy}'].members.includes('${n}')`), 'it joins the busy one on its day');
  assert.ok(!ev(`S.myIx['${quiet}'].members.includes('${n}')`), 'and not the quiet one');
  assert.equal(ev(`S.myIx['${busy}'].j['${n}']`), ev('S.day'), 'its join day kept');
  ev('compute()');
  assert.equal(ev('R.rev.ix'), ev('myIxIncome()'));
  assert.ok(ev(`myIxBills('${busy}').v['${n}']`) > 0, 'and it pays its bill');
  assert.deepEqual(errors, []);
});

test('a network that meets every member on the public exchange, and you there, does not join', () => {
  const { ev, errors } = load();
  start(ev);
  // A city with one public exchange (not DE-KICKS), a port on it with its route server, and an open member there.
  const c = ev("CITIES.find(c=>c.reg==='EU'&&ixStatic(c.id).length===1&&!isDk(c.id)&&ixMembers(c.id).length>=10).id");
  ev(`ACT.buildPop({city:'${c}'});ACT.buyIx({city:'${c}',tier:1});ACT.rs({city:'${c}'});compute()`);
  const n = ev(`ixMembers('${c}').find(id=>NET[id].pol==='open'&&txIxCan(NET[id],'${c}~you')&&ixSesHas('${c}',id))`);
  assert.ok(n);
  const x = mine(ev, c, J(ev, `ixMembers('${c}').filter(id=>id!=='${n}'&&NET[id].type!=='t1').slice(0,8)`));
  assert.equal(x, `${c}~you`);
  assert.equal(ev(`txIxGain(NET['${n}'],'${x}',txLedger(NET['${n}'])).V`), 0, 'nothing there it does not already have');
  assert.ok(!J(ev, `ixWouldJoin('${x}',0)`).includes(n), 'not even at the cheapest level');
  toSlot(ev, n);
  assert.ok(!ev(`S.myIx['${x}'].members.includes('${n}')`));
  assert.deepEqual(errors, []);
});

test('premium raises the bill, and members it is not worth it to leave once their first months are over', () => {
  const { ev, errors } = load();
  start(ev);
  const x = mine(ev, 'nte', [...BIG, 'ets', 'sgt'], 0);
  ev(`for(const id of S.myIx['${x}'].members)S.myIx['${x}'].j[id]=S.day;myIxBust()`);
  const list = J(ev, `myIxBills('${x}').v`);
  ev('S.tx.pp.mf=2;compute()');
  const prem = J(ev, `myIxBills('${x}').v`);
  for (const id of Object.keys(list)) assert.ok(prem[id] > list[id], `${id} pays more at premium`);
  const dear = J(ev, `ixWouldLeave('${x}')`);
  assert.ok(dear.length > 0, 'some find it too dear');
  // The panel lists the members that would leave first, whatever their size: here the smallest one.
  const small = ev(`S.myIx['${x}'].members.slice().sort((a,b)=>NSH[a]-NSH[b])[0]`);
  ev(`window.__d=myIxDear;myIxDear=(x,id)=>id==='${small}'`);
  assert.equal(ev(`[...ixBlock('${x}',false).matchAll(/<div class="nm">([^<]*)<\\/div>/g)][0][1]`), ev(`esc(NET['${small}'].name)`), 'the panel lists a leaver first');
  ev('myIxDear=__d');
  const pv = J(ev, 'ixPrevMembers(1,"list")');
  assert.equal(pv.lost, J(ev, `ixWouldLeave('${x}',1,'list')`).length, 'the preview counts the same members');
  assert.ok(pv.mo1 <= ev('myIxIncome()'), 'and the income of those that stay');
  days(ev, ev('TX_IXSTAY') - 1);
  assert.ok(ev(`${JSON.stringify(Object.keys(list))}.every(id=>S.myIx['${x}'].members.includes(id))`), 'nobody leaves in the first months');
  // Then each leaves on its day if, that day, it finds it too dear (who else is there moves what it is worth).
  const left = [];
  for (let i = 0; i < 31; i++) {
    const w = J(ev, `ixWouldLeave('${x}')`), was = J(ev, `S.myIx['${x}'].members`);
    days(ev, 1);
    for (const id of was.filter(id => !ev(`S.myIx['${x}'].members.includes('${id}')`))) { assert.ok(w.includes(id), `${id} found it too dear`); left.push(id); }
  }
  assert.ok(left.length > 0, 'then they leave');
  assert.ok(ev(`${JSON.stringify(left)}.every(id=>S.log.some(l=>l.t.includes(NET[id].name)))`), 'each with a line in the log');
  assert.deepEqual(errors, []);
});

test('the update starts no exodus: an older save\'s members pay the flat fee and stay until the price is first changed', () => {
  const { ev, errors } = load();
  start(ev);
  const x = mine(ev, 'nte', [...BIG, 'ets', 'sgt'], 0);
  const s = J(ev, 'packSave(S)'); for (const m of Object.values(s.myIx)) delete m.j;
  reload(ev, s);
  const ids = J(ev, `S.myIx['${x}'].members`);
  assert.deepEqual(J(ev, `S.myIx['${x}'].f`), ids, 'every member of the older save keeps the flat fee');
  assert.equal(ev('R.rev.ix'), ids.length * ev('MYIX_FEE'), 'and pays what it paid before');
  days(ev, 200);
  assert.deepEqual(J(ev, `S.myIx['${x}'].members.slice(0,${ids.length})`), ids, 'two hundred days on, every one is still a member');
  reload(ev, J(ev, 'packSave(S)'));
  assert.deepEqual(J(ev, `S.myIx['${x}'].f`), ids, 'saved and loaded, they keep it');
  ev('S.tx.pp.mf=0'); days(ev, 1);
  assert.equal(J(ev, `S.myIx['${x}'].f||null`), null, 'the first price change ends it');
  ev('S.tx.pp.mf=1;compute()');
  assert.notEqual(ev('R.rev.ix'), ev(`S.myIx['${x}'].members.length*MYIX_FEE`), 'for good: back at market they pay the going rate');
  assert.deepEqual(errors, []);
});

test('a full fabric takes nobody, and says so, until it is upgraded', () => {
  const { ev, errors } = load();
  start(ev);
  ev('TX_IXL[0]=0.01;S.tx.pp.mf=0');// almost free: everybody would come
  const fill = J(ev, `NETS.filter(n=>txIxCan(n,'nte')&&!${JSON.stringify(BIG)}.includes(n.id)).map(n=>n.id)`);
  const x = mine(ev, 'nte', [...BIG, ...fill.slice(0, ev('MYIX_FAB[0].max') - BIG.length)], ev('S.day'));
  assert.equal(ev(`myIxRoom('${x}')`), false);
  assert.deepEqual(J(ev, `ixWouldJoin('${x}')`), [], 'no room, nobody');
  assert.ok(ev(`ixBlock('${x}',false).includes(tr('own_ix_market.full'))`), 'the panel says why');
  days(ev, 30);
  assert.equal(ev(`S.myIx['${x}'].members.length`), ev('MYIX_FAB[0].max'));
  ev(`ACT.myIxUp({city:'${x}'})`);
  assert.ok(J(ev, `ixWouldJoin('${x}')`).length > 0, 'room again: they would come');
  days(ev, 30);
  assert.ok(ev(`S.myIx['${x}'].members.length`) > ev('MYIX_FAB[0].max'), 'and they do');
  assert.deepEqual(errors, []);
});

test('a classic game\'s exchange draws members as before: by chance, at the flat fee, nobody leaving', () => {
  const { ev, errors } = load();
  start(ev, []);
  ev("ACT.buildPop({city:'nte'});ACT.foundIx({city:'nte'});compute()");
  assert.deepEqual(J(ev, 'Object.keys(S.myIx)'), ['nte']);
  for (let i = 0; i < 40; i++) ev("S.myIx.nte.next=Math.min(S.myIx.nte.next,S.day+1);dayTick()");
  const n = ev('S.myIx.nte.members.length');
  assert.ok(n >= 10, 'members joined day after day');
  assert.equal(ev('R.rev.ix'), n * ev('MYIX_FEE'));
  assert.equal(J(ev, "S.myIx.nte.j||null"), null, 'no join days in a classic game');
  days(ev, 200);
  assert.ok(ev('S.myIx.nte.members.length') >= n, 'nobody left');
  assert.deepEqual(errors, []);
});

test('DE-KICKS style: every bill at least the list bill, the bigger member\'s quote higher, extras on their hashed days, and back to the list', () => {
  const { ev, errors } = load();
  start(ev);
  const x = mine(ev, 'nte', [...BIG, 'ets', 'tail0'], 0);
  const list = J(ev, `myIxBills('${x}').v`);
  ev('S.tx.pp.ms="dk";compute()');
  const dk = J(ev, `myIxBills('${x}').v`);
  for (const id of Object.keys(list)) assert.ok(dk[id] >= list[id], `${id} pays at least the list bill`);
  const q = id => ev(`txIxBill('${id}','${x}')/Math.round(TX_IXL[1]*txIxPort('nte',txIxG(NET['${id}'],'${x}'))[2])`);
  assert.ok(q('nfx') > q('tail0'), 'the bigger member is quoted more over the list');
  // The exchange's harmonisation day and its first add-on day, from the hashes alone.
  const hd = ev(`(()=>{const k=txH('${x}','dkh')%365;let d=S.day+1;while(d%365!==k)d++;return d;})()`);
  const ad = ev(`(()=>{let d=S.day+1;while(txH('${x}|'+d,'dka')%150)d++;return d;})()`);
  const end = Math.max(hd, ad);
  let h = null, a = null;
  ev(`S.myIx['${x}'].j=Object.fromEntries(S.myIx['${x}'].members.map(id=>[id,S.day]))`);// nobody leaves meanwhile
  while (ev('S.day') < end) {
    ev(`S.myIx['${x}'].j=Object.fromEntries(S.myIx['${x}'].members.map(id=>[id,S.day]));dayTick()`);
    const k = J(ev, `S.myIx['${x}'].dk`);
    if (h === null && k.h > 1) h = ev('S.day');
    if (a === null && k.add.length) a = ev('S.day');
  }
  assert.equal(h, hd, 'harmonised on its own day');
  assert.equal(a, ad, 'an add-on on its hashed day');
  assert.ok(J(ev, `S.myIx['${x}'].members.map(id=>txMd(id))`).every(m => m < 0), 'every member\'s mood lower');
  assert.ok(ev(`myIxBills('${x}').t`) > Object.values(dk).reduce((s, v) => s + v, 0) * 0.99, 'more money per member');
  ev('S.tx.pp.ms="list"');
  days(ev, 1);
  assert.equal(J(ev, `S.myIx['${x}'].dk||null`), null, 'back to the list: the extras are gone');
  assert.deepEqual(J(ev, `myIxBills('${x}').v`), J(ev, `Object.fromEntries(S.myIx['${x}'].members.map(id=>[id,Math.round(TX_IXL[1]*txIxPort('nte',txIxG(NET[id],'${x}'))[2])]))`));
  assert.deepEqual(errors, []);
});

test('DE-KICKS style costs moods: price hunters and touchy members leave before loyal ones', () => {
  const { ev, errors } = load();
  start(ev);
  // Pairs whose own loyalty does not decide it already: a hunter and a touchy network at most as loyal as a loyal one.
  const [hunt, touchy, loyal] = J(ev, `(()=>{const c=NETS.filter(n=>txIxCan(n,'nte')&&!n.tail),k=p=>c.filter(n=>txPers(n.id).k===p),l=k('loyal').sort((a,b)=>txLoyal(a.id)-txLoyal(b.id)).pop();
    return [k('hunt').find(n=>txLoyal(n.id)<=txLoyal(l.id)).id,k('touchy').find(n=>txLoyal(n.id)<=txLoyal(l.id)).id,l.id];})()`);
  const x = mine(ev, 'nte', [hunt, touchy, loyal], -999);
  ev(`S.tx.pp.ms='dk';S.myIx['${x}'].dk={h:1,add:DK_ADDONS.slice(0,3).map(a=>({n:a[0],mo:300,d:S.day}))};myIxBust()`);
  // The same worth for all three, falling a little every month: who goes first is down to loyalty and mood.
  ev(`window.__G=0;const g0=txIxGain;txIxGain=(n,x,L,f)=>{const o=g0(n,x,L,f);return o&&{...o,g:-__G};}`);
  const out = {};
  for (let m = 0; m < 40 && Object.keys(out).length < 3; m++) {
    ev('__G+=0.01');
    days(ev, 30);
    for (const id of [hunt, touchy, loyal]) if (!(id in out) && !ev(`S.myIx['${x}'].members.includes('${id}')`)) out[id] = m;
  }
  assert.ok(out[hunt] < out[loyal], `the price hunter first (${JSON.stringify(out)})`);
  assert.ok(out[touchy] < out[loyal], 'the touchy one before the loyal one');
  assert.ok(ev(`txMd('${loyal}')`) < 0, 'moods fell');
  assert.deepEqual(errors, []);
});

test('a public exchange losing members to yours cuts its port price a step, to 30% at most, and eases after a quiet year', () => {
  const { ev, errors } = load();
  start(ev);
  const c = ev("CITIES.find(c=>c.reg==='EU'&&ixStatic(c.id).length===1&&!isDk(c.id)&&ixMembers(c.id).filter(id=>NET[id].type!=='t1').length>=13).id");
  ev(`ACT.buildPop({city:'${c}'});ACT.buyIx({city:'${c}',tier:1});compute()`);
  const x = mine(ev, c, []);
  const nets = J(ev, `ixMembers('${c}').filter(id=>NET[id].type!=='t1').slice(0,13)`);
  const port = () => ev(`ixPortMo('${c}',1)`), rate = () => ev(`goRate('${c}',1)`), other = () => J(ev, `[goRate('${c==='lys'?'tls':'lys'}',1),ixPortMo('ams',1),goRate('nte',1)].join()`);
  const p0 = port(), r0 = rate(), o0 = other();
  const join = id => ev(`myIxJoin(NET['${id}'],'${x}',S.day)`);
  nets.slice(0, 2).forEach(join);
  assert.equal(port(), p0, 'two losses: no cut yet');
  join(nets[2]);
  assert.deepEqual(J(ev, `S.tx.ixw['${c}']`), { n: 3, d: ev('S.day'), p: 0.1 }, 'the third within a year: a 10% cut');
  assert.ok(port() < p0 && rate() < r0, 'your port there and the going rate fall');
  const bill = ev(`myIxBills('${x}').v['${nets[0]}']`);
  // Leaving and coming back within a year is no new loss.
  ev(`myIxLeave(NET['${nets[0]}'],'${x}',{V:0,bill:0,pb:1},S.day)`); join(nets[0]);
  assert.equal(ev(`S.tx.ixw['${c}'].n`), 3, 'a return is no loss');
  for (const id of nets.slice(3)) join(id);
  assert.equal(ev(`S.tx.ixw['${c}'].p`), ev('TX_WAR_MAX'), 'thirteen losses: the deepest cut, no deeper');
  assert.ok(ev(`myIxBills('${x}').v['${nets[0]}']`) < bill, 'members pay less');
  assert.equal(other(), o0, 'other cities untouched');
  assert.ok(ev(`ixSection('${c}').includes('📉')`), 'the public exchange\'s panel says so');
  ev("taModal()"); assert.ok(ev("$('modalCard').innerHTML.includes('📉')"), 'and so does Transit Authority'); ev('closeModal()');
  // A quiet year: one step back.
  ev(`for(const id of S.myIx['${x}'].members)S.myIx['${x}'].j[id]=1e6;`);// nobody leaves meanwhile
  days(ev, ev('TX_WAR_HOLD'));
  assert.equal(ev(`S.tx.ixw['${c}'].p`), 0.2, 'eased a step after a year without a loss');
  assert.deepEqual(errors, []);
});

test('a classic game ignores a Wholesale cut, and keeps its own price war', () => {
  const { ev, errors } = load();
  start(ev, []);
  ev("S.ixCut={ams:0.9};S.tx.ixw={ams:{n:9,d:S.day,p:0.3}}");
  assert.equal(ev("ixCutMul('ams')"), 0.9);
  start(ev);
  ev("S.ixCut={ams:0.9};S.tx.ixw={ams:{n:9,d:S.day,p:0.3}}");
  assert.equal(ev("ixCutMul('ams')"), 0.7, 'the deeper of the two, not their product');
  assert.deepEqual(errors, []);
});
})();

// ─── the policy card, Only on my exchange and paid peering ──────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
// A Wholesale game in Frankfurt at customer level 4, with home users, transit from one seller and a port on DE-KICKS.
const WHOLE = "beginGame('PP','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();closeModal();" +
  "S.cash=1e9;S.lvl=4;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;S.pops.fra.rgen=3;ACT.launchBB({city:'fra'});" +
  "ACT.buyTransit({city:'fra',net:'cog',tier:3});ACT.buyIx({city:'fra',tier:2,signed:true});compute();S.offers=[]";
const game = (t, o) => { const h = load(o); t.after(() => h.dom.window.close()); h.ev(WHOLE); return h; };
// One network's month with g Gbps between you (the routing would put the real number back).
const decide = (ev, id, g) => ev(`R.demTo['${id}']=${g};txDecide(NET['${id}'],S.day)`);
// A lit PNI in Frankfurt, ordered by hand.
const pni = (ev, id) => ev(`S.pni.push({id:'p_${id}',city:'fra',net:'${id}',tier:1,site:'a',ready:0})`);
const P = (ev, id) => J(ev, `S.pni.find(p=>p.net==='${id}')`);
// bgs: a Tier 2 that buys transit and asks for PNIs (selective, 0.5% of the traffic); pst: a small eyeball network
// that does too; lvl: a Tier 1; rtc: a big selective Tier 2 that buys from nobody.

test('Only on my exchange ends exactly the public sessions of the networks in its reach; members keep theirs on your exchange; leaving it brings them back', t => {
  const { ev, errors } = game(t);
  // Every DE-KICKS member peers with you, and two of them are members of your own exchange in Nantes too.
  ev("for(const id of ixMembers('fra'))S.peers[id+'@fra']=true;S.myIx.nte={name:'Mine',members:['bgs','pst'],next:1e9,fab:0};S.ixp.nte=0");
  const open = J(ev, "[...ixSessions('fra')]"), mine = J(ev, "[...ixSessions('nte')]");
  assert.ok(open.length > 10 && mine.length === 2);
  const net = id => J(ev, `(n=>({up:(n.up||[]).length,share:n.share,type:n.type}))(NET['${id}'])`);
  const bar = ev('TX_BAR[S.tx.bar=1]');
  const reach = [n => n.up > 0 && n.share < bar, n => n.type === 'eye' || n.type === 'cdn', () => true];
  ev("tierLabel=()=>'Tier 2';TXRK=null");// you outrank the eyeball and content networks
  for (let r = 0; r < 3; r++) {
    ev(`S.ppol='mine';S.tx.pp.r=${r}`);
    const now = J(ev, "[...ixSessions('fra')]");
    assert.deepEqual(open.filter(id => !now.includes(id)), open.filter(id => reach[r](net(id))), `reach ${r}: exactly the networks within it`);
    assert.ok(now.every(id => open.includes(id)));
    assert.deepEqual(J(ev, "[...ixSessions('nte')]"), mine, `reach ${r}: your members peer with you on your exchange`);
  }
  ev("S.ppol='open'");
  assert.deepEqual(J(ev, "[...ixSessions('fra')]"), open, 'back to Open: every session is back');
  assert.deepEqual(errors, []);
});

test("each PNI setting's terms when a network asks: free, shared, paid, and join my exchange with and without one to join", t => {
  const { ev, errors } = game(t);
  // bgs peers with you at DE-KICKS and its traffic outgrew the exchange: it asks for a PNI. You answer yes.
  const ask = (k, g = 800) => {
    ev(`S.pni=[];S.tx.ask=[];S.tx.m={};S.tx.dl=[];S.tx.pp.pni='${k}';S.peers['bgs@fra']=true;S.day++`);
    decide(ev, 'bgs', g);
    const a = J(ev, "S.tx.ask.find(a=>a.net==='bgs')||null");
    if (!a) return null;
    const q = J(ev, 'txAskPni(S.tx.ask[0])'), cash = ev('S.cash');
    ev(`ACT.txAsk({id:'${a.id}',yes:true});S.pni[0].ready=S.day;compute()`);
    const p = P(ev, 'bgs');
    return { paid: cash - ev('S.cash'), cost: q.cost, sh: p.sh, fee: p.fee, mo: ev('pniMo(S.pni[0],0)'), full: ev(`pniMo({net:'bgs',tier:${p.tier}},0)`), pf: ev('R.rev.pf') };
  };
  const free = ask('free');
  assert.deepEqual([free.paid, free.sh, free.fee, free.mo], [free.cost, undefined, undefined, free.full], 'free: you pay all of it');
  const sh = ask('share');
  assert.deepEqual([sh.paid, sh.sh, sh.mo], [sh.cost / 2, 0.5, sh.full / 2], 'cost shared: half each (you do not outrank it)');
  ev('S.tx.pp.pf=1');
  const paid = ask('paid');
  assert.deepEqual([paid.paid, paid.sh, paid.fee, paid.mo, paid.pf], [0, 1, ev('TX_PNIF[1]'), 0, ev('TX_PNIF[1]')], 'paid: it pays all of it and the fee, your revenue shows it');
  const ix = ask('ix');
  assert.deepEqual([ix.sh, ix.fee], [0.5, undefined], 'join my exchange without one it could join: cost shared');
  ev("S.myIx.nte={name:'Mine',members:[],next:1e9,fab:0};S.ixp.nte=0");
  assert.equal(ask('ix'), null, 'with one: no PNI');
  assert.deepEqual(J(ev, 'S.tx.dl.map(e=>[e.net,e.k])'), [['bgs', 'pni']], 'the policy declined it');
  assert.deepEqual(errors, []);
});

test('Tier 1s and networks that charge never pay; a small network does not pay a fee worth more than its traffic, and the transit bill does not fall', t => {
  const { ev, errors } = game(t);
  ev("S.tx.pp.pni='paid';S.tx.pp.pf=0");
  assert.equal(ev("txPpG(NET.lvl,txLedger(NET.lvl))"), null, 'a Tier 1 never weighs a paid PNI');
  assert.equal(ev("txPniT(NET.vdp)"), 'share', 'a network that charges for peering itself is never asked to pay');
  pni(ev, 'vdp'); ev("txPpMonth(NET.vdp,txLedger(NET.vdp),S.day)");
  assert.deepEqual([P(ev, 'vdp').fee, ev("'q' in S.pni[0]")], [undefined, false], 'and its PNI stays as it was');
  // pst asks to peer at DE-KICKS, wins nothing from a $2,000 PNI with 20 Gbps between you: it asks for none, and gives no notice.
  ev("S.ppol='selective';S.tx.bar=2;S.tx.pp.pdb=1");// listed: it goes straight to its choice
  decide(ev, 'pst', 20);
  assert.ok(ev("txPpG(NET.pst,txLedger(NET.pst)).g") < 0);
  assert.deepEqual([J(ev, "S.tx.ask.filter(a=>a.net==='pst').length"), ev("!!txNotice('pst')")], [0, false]);
  // With a PNI: it stops using it a month later, its traffic leaves over transit, and you still pay the port.
  ev("S.pni=[]"); pni(ev, 'pst'); ev('compute()');
  const before = J(ev, '[R.cost.transit,R.cost.pni]');
  decide(ev, 'pst', 20);
  const q = P(ev, 'pst').q;
  assert.equal(q, ev('S.day+TX_NOTICE'));
  ev(`S.day=${q};compute()`);
  assert.equal(ev("R.usePni.p_pst||0"), 0, 'unused');
  assert.ok(ev('R.cost.transit') >= before[0], 'the transit bill the same or higher');
  assert.equal(ev('R.cost.pni'), before[1], 'its port still billed');
  assert.deepEqual(errors, []);
});

test('Real economics and Fine Print: a paid PNI is priced with the transit it saves, homes missing the hand-over close no market, and the policy pays no termination fee', t => {
  const { ev, errors } = game(t);
  const flat = ev('txPnif(1)');
  ev("S.rules.mods=['contracts','economics','wholesale'];S.transit=[];ACT.buyTransit({city:'fra',net:'cog',tier:1});compute()");
  assert.equal(ev('txPnif(1)'), flat * ev('TX_MUL'));
  // Homes in fra miss a tenth on the way to content, no port is full: a network still buys there, and the step waits for the term, not the service.
  ev('R.eve=R.eve||{};R.hoL=R.hoL||{};R.citySrv.fra=R.cityDem.fra;R.latF=R.latF||{};R.latF.fra=0.9;R.hoL.fra=0.1');
  assert.ok(ev("sfOf(R,'fra')<TX_SF&&sfBiz(R,'fra')>0.99"));
  assert.ok(ev("txLedger(NET.pst).sf>0.99"));
  const why = () => ev("tpWhy('fra',S.transit,tpAdj(),tpIncs(),true,1)");
  assert.equal(why(), 'term');
  ev('S.day=S.transit[0].tEnd');
  assert.notEqual(why(), 'term');
  assert.deepEqual(errors, []);
});

test('re-pricing: a network that finds the fee worth it pays, a small one stops using its PNI, and a lower price takes the notice back', t => {
  const { ev, errors } = game(t);
  pni(ev, 'bgs'); pni(ev, 'pst');
  ev("ACT.txPol({k:'pni',v:'paid',ok:1})");
  assert.deepEqual([P(ev, 'bgs').fee, P(ev, 'pst').fee], [undefined, undefined], 'nothing changes before their next decision');
  decide(ev, 'bgs', 800); decide(ev, 'pst', 20);
  assert.deepEqual([P(ev, 'bgs').fee, P(ev, 'bgs').sh], [ev('TX_PNIF[0]'), 1], 'it pays the fee and all of the PNI');
  assert.equal(P(ev, 'pst').q, ev('S.day+TX_NOTICE'), 'a month to go');
  assert.ok(ev("pniListHtml('fra')").includes(ev("tr('paid_peering.stops_on',{net:esc(NET.pst.name),date:dateStr(S.pni[1].q)})")), 'its row says so');
  // A higher level: bgs is asked again at its next decision; back to cost shared, the fee ends at once and pst comes
  // back at its next decision, before its notice ran out.
  ev("ACT.txPol({k:'pf',v:2,ok:1})");
  assert.equal(P(ev, 'bgs').fee, ev('TX_PNIF[0]'));
  ev("ACT.txPol({k:'pni',v:'share',ok:1})");
  assert.equal(P(ev, 'bgs').fee, undefined, 'no fee once you no longer charge');
  ev('S.day+=TX_SLOT'); decide(ev, 'pst', 20);
  assert.equal('q' in P(ev, 'pst'), false, 'the notice is withdrawn');
  ev('S.day+=5;compute()');
  assert.ok(ev('txPniUse(S.pni[1])'), 'and it carries traffic');
  assert.deepEqual(errors, []);
});

test('a network weighs the fees of all its PNIs together, not one at a time', t => {
  const { ev, errors } = game(t);
  const more = (id, n) => ev(`for(let i=0;i<${n};i++)S.pni.push({id:'${id}'+i,city:'fra',net:'${id}',tier:1,site:'a',ready:0})`);
  const count = () => J(ev, "['fee','q'].map(k=>S.pni.filter(p=>k in p).length)");
  // What the preview says your PNIs would earn: the income line's second amount.
  const says = (id, n) => assert.ok(ev(`(()=>{const V={kv:[],note:[]};R.demTo['${id}']=800;txPrevPni(V);return JSON.stringify(V.kv)})()`).includes(ev(`' → '+tr('common.price_mo',{price:fmt$(${n}*TX_PNIF[0])})`)), `the preview: ${n} fees`);
  // bgs peers over a dozen PNIs: it pays for as many as their traffic is worth, and stops using the rest.
  ev("S.tx.pp.pni='paid';S.tx.pp.pf=0"); more('bgs', 12); ev('R.demTo.bgs=800');
  const L = 'const L=txLedger(NET.bgs)', worth = ev(`(()=>{${L};return txPpG(NET.bgs,L,[S.pni[0]]).v})()`), one = ev(`(()=>{${L};return txPpG(NET.bgs,L,[S.pni[0]]).cost})()`), n = Math.floor(worth / one);
  assert.ok(n > 0 && n < 12);
  says('bgs', n); decide(ev, 'bgs', 800);
  assert.deepEqual(count(), [n, 12 - n]);
  // With that settled, its months are its own again.
  assert.equal(ev("txPpMonth(NET.bgs,txLedger(NET.bgs),S.day+TX_SLOT)"), false);
  // Ordered one after the other comes to the same.
  ev('S.pni=[]'); pni(ev, 'bgs'); decide(ev, 'bgs', 800);
  assert.deepEqual(count(), [1, 0]);
  more('bgs', 11); says('bgs', n); decide(ev, 'bgs', 800);
  assert.deepEqual(count(), [n, 12 - n]);
  // rtc is big: it gives notice over a price at which it would pay for none, and withdraws at one at which it pays for some.
  ev('S.pni=[];S.tx.m={};TX_PNIF[2]=1e6;S.tx.pp.pf=2'); more('rtc', 12); decide(ev, 'rtc', 800);
  assert.deepEqual([J(ev, 'S.tx.m.rtc').gw, ...count()], ['fee', 0, 0]);
  ev('S.tx.pp.pf=0;S.day+=TX_SLOT'); decide(ev, 'rtc', 800);
  assert.equal(ev("!!txNotice('rtc')"), false);
  const [f] = count(); assert.ok(f > 0 && f < 12, 'some paid, not all');
  assert.deepEqual(errors, []);
});

test('a Tier 1 asked to pay gives notice and goes dark; a big network pushed off with nowhere to go gives notice; a small one never does', t => {
  const { ev, errors } = game(t);
  pni(ev, 'lvl');
  ev("S.tx.pp.pni='paid'");
  decide(ev, 'lvl', 40);
  const e = J(ev, 'S.tx.m.lvl');
  assert.deepEqual([e.gw, e.ga], ['fee', ev('S.day+TX_NOTICE')], 'notice over the fee');
  assert.equal(ev("txDark('lvl')"), false, 'it still peers while the notice runs');
  ev(`S.day=${e.ga};compute()`);
  assert.deepEqual([ev("txDark('lvl')"), ev('R.usePni.p_lvl||0'), ev('pniMo(S.pni[0],0)')], [true, 0, 0], 'dark, carrying nothing, unbilled');
  // Only on my exchange for everyone: rtc (big) has traffic enough to peer at DE-KICKS but not for a PNI, and you run
  // no exchange; pst (small) neither.
  ev("S.tx.pp.pni='share';S.ppol='mine';S.tx.pp.r=2;S.peers['rtc@fra']=true;S.peers['pst@fra']=true");
  decide(ev, 'rtc', 30); decide(ev, 'pst', 10);
  assert.equal(J(ev, 'S.tx.m.rtc').gw, 'push');
  assert.equal(ev("!!txNotice('pst')||!!txGrudge('pst')"), false, 'a small network goes around instead');
  // Narrowing the reach before the notice runs out: it peers there again and withdraws.
  ev("S.tx.pp.r=0;S.day+=TX_SLOT"); decide(ev, 'rtc', 30);
  assert.equal(ev("!!txNotice('rtc')"), false);
  assert.ok(ev("ixSessions('fra').has('rtc')"));
  assert.deepEqual(errors, []);
});

test('unlisted, the policy declines a refused request the same day; listed, the network asks for nothing refused and chooses at once; cancelling stops the fee', t => {
  const { ev, errors } = game(t);
  // Two small networks your price would win (your cheapest rule), refused under Selective at its highest bar.
  const [a, b] = J(ev, "(S.tx.cut=TX_CUT.length-1,ixMembers('fra').map(id=>NET[id]).filter(n=>txKind(n)&&n.share<TX_BAR[2]&&txLedger(n).g.tx>0.45&&!n.minPni).map(n=>n.id))");
  assert.ok(a && b);
  ev("S.ppol='selective';S.tx.bar=2;S.pdesk=pdeskNew(Math.floor(S.day/7))");
  decide(ev, a, 5000);
  assert.deepEqual(J(ev, `[S.tx.ask.length,S.offers.length,txMd('${a}'),S.tx.m['${a}'].na,S.pdesk.n,S.tx.dl]`),
    [0, 0, ev('TX_MOOD.auto'), ev('S.day+TX_NO_ASK'), 1, [{ net: a, k: 'peer', d: ev('S.day') }]], 'declined, a little sore, quiet, counted and listed');
  assert.ok(ev('pdeskLine({...S.pdesk,p:ppol()})').includes(ev("trn('peering_desk.n_own_asks_declined',1)")), "in the desk's weekly line");
  ev('S.day+=TX_SLOT'); decide(ev, a, 5000);
  assert.equal(ev(`S.offers.some(o=>o.net==='${a}')`), true, 'a month later it comes to buy');
  ev('ACT.txPdb({on:1});S.tx.po=-1');
  decide(ev, b, 5000);
  assert.deepEqual(J(ev, `[S.offers.some(o=>o.net==='${b}'),txMd('${b}'),S.tx.dl.length]`), [true, 0, 1], 'listed: it comes to buy at once, nothing declined');
  assert.equal(ev('R.cost.pdb'), ev('TX_PDB'));
  ev('ACT.txPdb({on:0})');
  assert.deepEqual([ev('S.tx.pp.pdb'), ev('R.cost.pdb')], [0, 0], 'cancelled: no fee');
  assert.deepEqual(errors, []);
});

test('letting a network in overrides every setting until taken back', t => {
  const { ev, errors } = game(t);
  ev("S.peers['bgs@fra']=true;S.myIx.nte={name:'Mine',members:[],next:1e9,fab:0};S.ixp.nte=0");
  pni(ev, 'bgs');
  ev("S.ppol='mine';S.tx.pp.r=2;S.tx.pp.pni='paid';S.tx.pp.pf=2;compute()");
  decide(ev, 'bgs', 30);
  assert.ok(P(ev, 'bgs').q > ev('S.day') && !ev("ixSessions('fra').has('bgs')"), 'refused at DE-KICKS, its PNI on notice');
  ev("ACT.txLetIn({net:'bgs'})");
  assert.deepEqual([ev("ixSessions('fra').has('bgs')"), 'q' in P(ev, 'bgs'), ev('txLetCan(NET.bgs)')], [true, false, false], 'it peers, its PNI stays');
  ev("S.ppol='closed';S.day+=TX_SLOT"); decide(ev, 'bgs', 30);
  assert.deepEqual([ev("ixSessions('fra').has('bgs')"), 'q' in P(ev, 'bgs'), P(ev, 'bgs').fee], [true, false, undefined], 'under any setting');
  ev("ACT.txExcept({net:'bgs',clear:1})");
  assert.equal(ev("ixSessions('fra').has('bgs')"), false, 'taken back: the policy again');
  assert.deepEqual(errors, []);
});

test('the preview of turning to paid names the PNI income, who would stop or give notice and the transit cost of a Tier 1 going dark; changes that end nothing apply at once', t => {
  const { ev, errors } = game(t);
  pni(ev, 'bgs'); pni(ev, 'pst'); pni(ev, 'lvl');
  ev("compute();R.demTo.bgs=800;R.demTo.pst=20;R.demTo.lvl=40");
  ev("ACT.txPol({k:'pni',v:'paid'})");
  assert.equal(ev('S.tx.pp.pni'), 'share', 'nothing changes before you confirm');
  const m = ev("$('modalCard').innerHTML"), v = J(ev, "txPolPrev({k:'pni',v:'paid'})"), kv = Object.fromEntries(v.kv);
  const L = k => ev(`tr('paid_peering.${k}')`);
  assert.deepEqual([kv[L('nets_asked')], kv[L('nets_pay')], kv[L('nets_stop')]], [`3 · ${ev("trn('paid_peering.n_pnis',3)")}`, ev("tr('city_panel.a_of_b',{a:1,b:3})"), ev("tr('city_panel.a_of_b',{a:1,b:3})")]);
  assert.ok(kv[L('notice_from')].includes(ev('esc(NET.lvl.name)')) && L('dark_transit') in kv, 'the Tier 1 by name, and its transit cost dark');
  assert.ok(kv[L('pni_income')].endsWith(ev("tr('common.price_mo',{price:fmt$(TX_PNIF[0])})")), 'the income it expects');
  assert.ok(m.includes(ev('esc(NET.lvl.name)')) && m.includes('&quot;ok&quot;:1'), 'the window asks for a yes');
  ev('closeModal()');
  // Only on my exchange with an exchange of yours: the networks it sends there.
  ev("S.myIx.nte={name:'Mine',members:[],next:1e9,fab:0};S.ixp.nte=0;for(const id of ixMembers('fra'))S.peers[id+'@fra']=true");
  const w = Object.fromEntries(J(ev, "txPolPrev({p:'mine',bar:S.tx.bar})").kv);
  assert.ok(w[L('sent')] > 0, 'sent to your exchange');
  // Settings that end nothing: at once, no window.
  ev("ACT.txPol({k:'mf',v:2});ACT.txPol({k:'ms',v:'dk'});ACT.txPdb({on:1})");
  assert.deepEqual(J(ev, '[S.tx.pp.mf,S.tx.pp.ms,S.tx.pp.pdb>0,$("modal").hidden]'), [2, 'dk', true, true]);
  assert.deepEqual(errors, []);
});

test('the preview of Only on my exchange counts the networks it sends to your exchange and how many would join at its price', t => {
  const { ev, errors } = game(t);
  // Your exchange next to DE-KICKS; every member peers with you there; 50 Gbps with each.
  ev("ACT.foundIx({city:'fra'});for(const id of ixMembers('fra'))S.peers[id+'@fra']=true;S.tx.pp.r=2;compute()");
  const x = ev('Object.keys(S.myIx)[0]'), L = k => ev(`tr('paid_peering.${k}')`);
  const prev = mf => {
    ev(`S.tx.pp.mf=${mf};for(const id of ixMembers('fra'))R.demTo[id]=50`);
    const kv = Object.fromEntries(J(ev, "txPolPrev({p:'mine',bar:S.tx.bar}).kv"));
    return [kv[L('sent')], kv[L('would_join')]];
  };
  const [sent, cheap] = prev(0), [, market] = prev(1), [, dear] = prev(2);
  assert.ok(sent > 0 && cheap <= sent && cheap <= ev(`myFab('${x}').max`), 'no more than it sends, nor than the fabric takes');
  assert.ok(cheap >= market && market >= dear && cheap > dear, 'fewer at a dearer member price');
  ev(`S.tx.pp.mf=1;for(const id of ixMembers('fra'))R.demTo[id]=50;ACT.peerPol({p:'mine'})`);
  assert.ok(ev("$('modalCard').innerHTML").includes(L('would_join')), 'in the window before you confirm');
  assert.deepEqual(errors, []);
});

test("Transit Authority's peering fees are one row per network with its PNIs and monthly total, most first, the first few shown", t => {
  const { ev, errors } = game(t);
  // bgs: two paying PNIs and one it stopped using; pst: one paying; and more networks than the block shows.
  ev("S.tx.pp.pni='paid';const f=TX_PNIF[0],P=(net,i,x)=>S.pni.push({id:net+i,city:'fra',net,tier:1,site:'a',ready:0,sh:1,...x});" +
    "P('bgs',1,{fee:f});P('bgs',2,{fee:f});P('bgs',3,{q:S.day-1});P('pst',1,{fee:2000});" +
    "NETS.filter(n=>!n.fed&&n.id!=='bgs'&&n.id!=='pst').slice(0,TA_PF).forEach((n,i)=>P(n.id,0,{fee:100+i}));compute()");
  const rows = J(ev, 'taPfNets()');
  assert.equal(rows.length, ev('TA_PF') + 2, 'one entry per network');
  assert.deepEqual([rows[0].net, rows[0].n, rows[0].mo, rows[0].q], ['bgs', 3, 2 * ev('TX_PNIF[0]'), 1], 'its PNIs, what the ones in use pay, and the one it stopped using');
  assert.deepEqual([rows[1].net, rows[1].mo], ['pst', 2000]);
  assert.ok(rows.every((r, i) => !i || rows[i - 1].mo >= r.mo), 'most money first');
  ev('ACT.taOpen({})');
  const blk = ev("document.querySelector('#modalCard .ta-pf').innerHTML");
  assert.equal((blk.match(/class="row ta-c"/g) || []).length, ev('TA_PF'), 'the first few');
  assert.ok(blk.includes(ev("trn('pm.n_more',2)")), 'and how many more');
  assert.deepEqual(errors, []);
});

test('the card, the PNI row, the network panel and Transit Authority show the settings, fees and declines on a phone; a classic card is unchanged', t => {
  const { ev, dom, errors } = game(t, { agent: true });
  dom.window.innerWidth = 360;
  ev("UI.fold={ppol:true};UI.left='nets';renderAll()");
  const card = ev('netsTab()');
  assert.equal((card.match(/data-act="ppFold"/g) || []).length, 6, 'six rows (transit sales and transit too), each its own fold');
  assert.ok(!card.includes('data-act="txPol"'), 'folded');
  ev("ACT.ppFold({k:'pni'})");
  assert.ok(ev('netsTab()').includes('data-act="txPol"'), 'one row open');
  // A paying PNI and a declined network.
  pni(ev, 'bgs'); ev("S.tx.pp.pni='paid';S.pni[0].fee=TX_PNIF[0];S.pni[0].sh=1;S.tx.dl=[{net:'pst',k:'peer',d:S.day}];S.ppol='selective';S.tx.bar=2;compute()");
  const fee = ev("tr('paid_peering.paid_line',{net:esc(NET.bgs.name),price:tr('common.price_mo',{price:fmt$(TX_PNIF[0])})})");
  assert.ok(ev("pniListHtml('fra')").includes(fee), 'the PNI row');
  ev("ACT.netFocus({id:'bgs'})");
  assert.ok(ev('netsTab()').includes(fee), "the network's panel");
  ev('ACT.taOpen({})');
  const ta = ev("$('modalCard').innerHTML");
  assert.ok(ta.includes(ev('esc(NET.bgs.name)')) && ta.includes('data-act="txLetIn"') && ta.includes(ev('esc(NET.pst.name)')), 'Transit Authority: fees and the declined list with Let in');
  assert.equal(ev("pniListHtml('fra')").includes(ev("tr('pni_list.shared_all',{net:esc(NET.bgs.name)})")), false, 'a paid PNI is not called shared');
  ev('closeModal()');
  const st = J(ev, "TUBES.call('status',{})");
  assert.equal((st.result || st).monthly.revenueBy.pf, ev('TX_PNIF[0]'), 'the agent sees the fee as revenue');
  assert.ok(ev('dashRev()').includes(ev("tr('paid_peering.ta_income')")), "and the dashboard's income list");
  // A classic game: three choices, no rows, and no Only on my exchange.
  ev("beginGame('C','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();closeModal();ACT.peerPol({p:'mine'})");
  const c = ev('ppolPick()');
  assert.deepEqual([(c.match(/data-act="peerPol"/g) || []).length, c.includes('pprow'), ev('S.ppol')], [3, false, 'open']);
  assert.deepEqual(errors, []);
});
})();

// ─── the transit policy, Tier 1 held, Tier 1 tenders ─────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
const df = (id, a, b, tr = id) => `S.links.push({id:'${id}',a:'${a}',b:'${b}',kind:'df',own:true,sys:'roadm',ch:Array(8).fill('zr4'),km:kmBetween('${a}','${b}'),sub:false,cable:null,mo:0,trench:'${tr}',cut:0,day:0,ready:0});`;
/* A Wholesale network: Frankfurt (home, 300 Gbps of users), Amsterdam, Paris and London on links in trenches of their
   own, Madrid on two links in one trench, Brussels on one link; at Frankfurt a PNI (port tier pt) with every Tier 1 and
   with every network their cones miss, and a 100G transit port in every city. The market's own moves (asks, disputes)
   are held still, so a test sees only what it sets up: the day's market step runs only the tenders. */
const net = (ev, pt = 2, mods = "['wholesale']") => {
  ev(`beginGame('T1','fra',{mode:'normal',preset:'oncall',rules:{mods:${mods}}});if(UI.pendGame)ACT.pitchSkip();closeModal();` +
    "S.cash=1e9;S.lvl=6;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;delete S.done.t1;ACT.launchBB({city:'fra'});S.pops.fra.bb.d=300;" +
    "for(const c of ['ams','par','lon','mad','bru'])ACT.buildPop({city:c});for(const c in S.pops){S.pops[c].rgen=3;S.pops[c].routers=4;}");
  ev(df('l1', 'fra', 'ams') + df('l2', 'fra', 'par') + df('l3', 'ams', 'par') + df('l4', 'par', 'lon') + df('l5', 'ams', 'lon') + df('l6', 'mad', 'par', 'tx') + df('l7', 'mad', 'lon', 'tx') + df('l8', 'bru', 'ams'));
  ev(`for(const n of t1Need())S.pni.push({id:'p'+n.id,net:n.id,city:'fra',tier:${pt},site:'a'});compute();` +
    `for(const n of NETS)if(!R.reachable[n.id]&&!n.fed)S.pni.push({id:'i'+n.id,net:n.id,city:'fra',tier:${pt},site:'a'});` +
    "for(const c in S.pops)ACT.buyTransit({city:c,net:'cog',tier:1});txDay=d=>t1bDay(d);S.log=[];compute()");
};
const hire = ev => ev("ACT.opsHire({id:'kevin'});closeModal();S.ops.floor=0;for(const k in S.ops.on)S.ops.on[k]=false;S.ops.on.transit=true");
// Each city's transit: n normal, b backup set by the policy, h backup set by hand, - none.
const ports = ev => J(ev, "Object.fromEntries(Object.keys(S.pops).map(c=>{const ts=S.transit.filter(t=>t.city===c);return [c,!ts.length?'-':ts.every(t=>t.pref==='low')?(ts.some(t=>t.tp)?'b':'h'):'n'];}))");
const days = (ev, n) => ev(`for(let i=0;i<${n};i++)dayTick()`);

test('Go transit-free steps at most two cities a week, each through backup first, never a city on one link or one trench', () => {
  const { ev, errors } = load();
  net(ev); hire(ev);
  ev("S.tx.pp.tr='free'");
  const seen = { fra: 'n', ams: 'n', par: 'n', lon: 'n', mad: 'n', bru: 'n' }, order = {};
  for (let w = 0; w < 6; w++) {
    days(ev, 7);
    const p = ports(ev), moved = Object.keys(p).filter(c => p[c] !== seen[c]);
    assert.ok(moved.length <= 2, `week ${w + 1}: ${moved.join(', ')}`);
    for (const c of moved) (order[c] = order[c] || []).push(p[c]);
    Object.assign(seen, p);
  }
  for (const c of ['ams', 'fra', 'lon', 'par']) assert.deepEqual(order[c], ['b', '-'], `${c}: backup, then cancelled`);
  assert.equal(seen.mad, 'n', 'two links in one trench: Madrid keeps its transit');
  assert.equal(seen.bru, 'n', 'one link: Brussels keeps its transit');
  assert.match(ev("tpCityLine('bru')"), /second link/);
  assert.ok(ev('S.ops.log.some(e=>e.r.some(x=>x[0]==="tpb"))&&S.ops.log.some(e=>e.r.some(x=>x[0]==="tpc"))'), 'each step a line in the shift log');
  assert.ok(ev('R.served/R.demand') > 0.97);
  assert.deepEqual(errors, []);
});

test('a city is not ready while a city next door is under 97% or a network with a PNI there has given notice', () => {
  const { ev, errors } = load();
  net(ev);
  ev("window.__sf={};const sf0=sfOf;sfOf=(r,c)=>__sf[c]??sf0(r,c)");
  const why = c => ev(`tpWhy('${c}',S.transit.filter(t=>t.city==='${c}'),tpAdj(),tpIncs(),false,opsP('transit','x'))`);
  assert.equal(why('ams'), '');
  ev("__sf={par:0.95}");
  assert.equal(why('ams'), 'nb', 'the watch would count Paris at once: Amsterdam waits');
  ev("S.tx.pp.tr='free'");
  assert.match(ev("tpCityLine('ams')"), /cities next door/);
  ev("__sf={};S.tx.m.lvl={md:0,gu:S.day+200,gw:'ratio',ga:S.day+20}");
  assert.equal(why('fra'), 'notice', "Level Tree's PNI in Frankfurt goes dark soon");
  assert.match(ev("tpCityLine('fra')"), /given notice/);
  assert.equal(why('ams'), '', 'a city without that PNI may step');
  assert.deepEqual(errors, []);
});

test("a Wholesale game's Tier 1 goal describes the held state, for the player and the agent; a classic one is unchanged", () => {
  const goal = mods => {
    const { ev, errors } = load({ agent: true });
    ev(`beginGame('G','fra',{mode:'normal',preset:'oncall',rules:{mods:${mods}}});if(UI.pendGame)ACT.pitchSkip();closeModal();for(const g of GOALS)if(g.id!=='t1')S.done[g.id]=0;delete S.done.t1;UI.left='goals';renderAll()`);
    const st = J(ev, "TUBES.call('status',{})");
    const r = { what: (st.result || st).goal.what, list: ev("document.querySelector('.goal.cur .gd').textContent") };
    assert.deepEqual(errors, []);
    return r;
  };
  const w = goal("['wholesale']"), c = goal('[]');
  for (const t of [w.what, w.list]) assert.match(t, /Hold Tier 1 for 30 days.*at most 2% of your traffic over transit and at least 97% served/);
  for (const t of [c.what, c.list]) assert.match(t, /cancel every transit port/);
});

test('the watch puts a step back and waits, twice as long the second time; a city under 90% gets transit back within budget', () => {
  const { ev, errors } = load();
  net(ev); hire(ev);
  ev("S.tx.pp.tr='free';window.__sf={};const sf0=sfOf;sfOf=(r,c)=>__sf[c]??sf0(r,c)");
  const at = (d, sf = {}) => ev(`S.day=${d};__sf=${JSON.stringify(sf)};window.__X=opsShift();tpDay(__X)`);
  at(7);
  assert.equal(ports(ev).ams, 'b', 'Amsterdam steps to backup');
  at(8, { par: 0.95 });
  assert.equal(ports(ev).ams, 'b', 'one day under 97% next door is an incident, not the step');
  at(9, { par: 0.95 });
  assert.equal(ports(ev).ams, 'n', 'two days in a row put it back');
  assert.deepEqual(J(ev, 'S.tx.tw.ams'), { w: 0, b: 9 + 60, f: 1, u: 0 }, 'and it waits 60 days');
  ev('S.tx.tw.ams.b=0');at(14);at(15, { par: 0.9 });at(16, { par: 0.9 });
  assert.equal(J(ev, 'S.tx.tw.ams.b') - 16, 120, 'the second failure waits twice as long');
  // London lost its transit under Go transit-free; it falls under 90% for three days.
  ev("S.transit=S.transit.filter(t=>t.city!=='lon');S.tx.tw.lon={w:0,b:0,f:0,g:80}");
  ev('S.ops.floor=S.cash+1');at(30, { lon: 0.8 });at(31, { lon: 0.8 });at(32, { lon: 0.8 });
  assert.equal(ports(ev).lon, '-', 'the cash floor stops the buy-back');
  assert.match(ev("opsLine({d:32,i:'kevin',r:[...__X.r].map(([k,x])=>[k,x.n,x.w])})"), /London/, 'and the shift log names the city');
  ev('S.ops.floor=0');at(33, { lon: 0.8 });
  assert.equal(ports(ev).lon, 'n', 'over the floor it buys transit back');
  assert.equal(J(ev, "S.transit.find(t=>t.city==='lon').tier"), 1, 'sized to the peak it carried (80 Gbps: 100G)');
  assert.equal(J(ev, 'S.tx.tw.lon.f'), 1);
  // A held Tier 1 rides out a cut next door while its grace lasts.
  ev("S.transit=S.transit.filter(t=>t.city!=='lon');S.tx.tw.lon={w:0,b:0,f:0,g:80};S.tx.t1={r:30,m:3,l:0};S.inc.push({id:'cut1',type:'cut',ref:'l4',until:200})");
  for (let d = 40; d < 46; d++) at(d, { lon: 0.8 });
  assert.equal(ports(ev).lon, '-', 'no transit while the cut is repaired');
  assert.deepEqual(errors, []);
});

test('transit-free, a Tier 1 about to go dark has backup transit bought first, and a city at 94% gets its transit back', () => {
  const { ev, errors } = load();
  net(ev); hire(ev);
  ev("S.transit=[];for(const c in S.pops)S.tx.tw[c]={w:0,b:0,f:0,g:80};S.tx.pp.tr='free';S.biz.push({id:uid(),city:'fra',name:'Belt & Braces',type:'host',bw:1,rate:1,since:S.day,te:S.day+3650,mood:100,reqs:['twoup']});compute();S.day=101;S.tx.m.lvl={md:0,gu:S.day+200,gw:'ratio',ga:S.day+20}");
  days(ev, 7);
  assert.equal(ev('S.transit.length'), 0, 'three weeks ahead the notice may still be withdrawn');
  ev("window.__ga=S.tx.m.lvl.ga;S.tx.m.lvl.ga=S.day+5;S.ops.floor=S.cash-PORT[1].setup-10;tpDay(opsShift());S.ops.floor=0;S.tx.m.lvl.ga=__ga");
  assert.equal(ev('S.transit.length'), 0, 'money for one provider only would break the promise of two: nothing is bought');
  days(ev, 8);
  assert.deepEqual(ports(ev), { fra: 'b', ams: '-', par: '-', lon: '-', mad: '-', bru: '-' }, "a backup port, where Level Tree's PNI is");
  assert.equal(ev("S.biz.every(b=>!(b.reqs||[]).includes('twoup')||REQS.twoup.ok(b))"), true, 'from two providers, as a customer was promised');
  days(ev, 20);
  assert.equal(ev("txDark('lvl')&&!R.nt.lvl"), true, 'it is dark, and nothing but transit reaches it');
  assert.ok(ev('reachSolo()') > 0.99, 'the port reaches it');
  assert.ok(ev('Math.min(...Object.keys(S.pops).map(c=>sfBiz(R,c)))') > 0.95, 'and no customer starts to leave');
  assert.equal(ports(ev).fra, 'b', 'the weekly steps leave the port while it is needed');
  ev("delete S.tx.m.lvl;compute()");
  days(ev, 14);
  assert.equal(ev('S.transit.length'), 0, 'Level Tree is back: the port goes');
  // Between 90 and 95% customers leave too; with an incident next door the repair ends it.
  ev("window.__sf={lon:0.94};const sf0=sfOf;sfOf=(r,c)=>__sf[c]??sf0(r,c)");
  const at = d => ev(`S.day=${d};tpDay(opsShift())`);
  ev("S.tx.tw.lon={w:0,b:0,f:0,g:80};S.inc.push({id:'cut1',type:'cut',ref:'l4',until:202})");
  for (let d = 197; d < 202; d++) at(d);
  assert.equal(ports(ev).lon, '-', 'not while a cut next door is repaired');
  for (let d = 202; d < 205; d++) at(d);
  assert.equal(ports(ev).lon, 'n', 'three days at 94% bring its transit back');
  assert.deepEqual(errors, []);
});

test('nothing moves without an intern; Keep restores what the policy moved and leaves a port set to backup by hand', () => {
  const { ev, errors } = load();
  net(ev);
  ev("S.tx.pp.tr='free'");days(ev, 15);
  assert.deepEqual(Object.values(ports(ev)), Array(6).fill('n'), 'no intern, no step');
  hire(ev);
  ev(`ACT.setPref({kind:'t',id:S.transit.find(t=>t.city==='fra').id,v:'low'});S.tx.pp.tr='backup';S.day=20`);days(ev, 2);
  assert.deepEqual(ports(ev), { fra: 'h', ams: 'b', par: 'n', lon: 'b', mad: 'n', bru: 'n' }, 'Amsterdam and London step; Frankfurt was backup already');
  assert.match(J(ev, "txPolPrev({k:'tr',v:'keep'}).note.join(' ')"), /2 transit ports/);
  ev("ACT.txPol({k:'tr',v:'keep'})");
  assert.deepEqual(ports(ev), { fra: 'h', ams: 'n', par: 'n', lon: 'n', mad: 'n', bru: 'n' });
  assert.deepEqual(errors, []);
});

test("the card's transit row: picked through txPol with its preview, and no such row in a classic game", () => {
  const { ev, errors } = load();
  net(ev);
  assert.match(ev('ppolPick()'), /Keep transit/);
  const v = J(ev, "txPolPrev({k:'tr',v:'free'})");
  assert.match(v.note.join(' '), /4 cities could step now, carrying \$[\d.,]+k?\/mo of transit/);
  assert.match(v.note.join(' '), /NOC intern carries this out/, 'without an intern the preview says who carries it out');
  assert.equal(ev("S.tx.pp.tr"), 'keep', 'a preview changes nothing');
  ev("ACT.txPol({k:'tr',v:'free'})");
  assert.equal(ev("S.tx.pp.tr"), 'free');
  assert.match(ev("ppolPick()"), /hire one in Ops first/);
  hire(ev);ev('S.day=20');days(ev, 2);
  assert.equal(Object.values(ports(ev)).filter(x => x === 'b').length, 2, 'and the intern carries it out');
  ev("ACT.txPol({k:'tr',v:'yolo'})");
  assert.equal(ev("S.tx.pp.tr"), 'free', 'an unknown value is refused');
  const c = load();
  net(c.ev, 2, '[]');
  assert.doesNotMatch(c.ev('ppolPick()'), /Keep transit|Go transit-free/);
  c.ev("ACT.txPol({k:'tr',v:'free'})");
  assert.equal(c.ev("S.tx.pp.tr"), 'keep', 'no transit setting in a classic game');
  assert.deepEqual(c.errors, []);
  assert.deepEqual(errors, []);
});

test('Tier 1 is held for a month at 97%: the reckless click does not win, the careful plan wins on the thirtieth day', () => {
  const reckless = load();
  net(reckless.ev, 0);
  reckless.ev('S.transit=[];compute()');
  days(reckless.ev, 31);
  assert.equal(reckless.ev('!!S.won||isTier1()'), false, 'every transit port cancelled at once, the PNIs too small');
  assert.ok(reckless.ev('t1Sf()') < 0.8);
  assert.match(reckless.ev('t1Why()'), /your network serves \d+(\.\d)?%; Tier 1 asks 97%/);
  const { ev, errors } = load();
  net(ev);
  ev("for(const t of S.transit)t.pref='low';compute()");
  assert.ok(ev('txTShare()') <= 0.02, 'backup ports carry next to nothing');
  days(ev, 18);
  assert.match(ev('t1Why()'), /held 18 of 30 days: Tier 1 in 12 days/);
  days(ev, 11);
  assert.equal(ev('!!S.won||isTier1()'), false, 'not on day 29');
  days(ev, 1);
  assert.equal(ev('S.won===true&&isTier1()&&tierLabel()'), 'Tier 1', 'on day 30');
  assert.deepEqual(errors, []);
  assert.deepEqual(reckless.errors, []);
});

test('brief lapses are forgiven: grace while held, a pause on the way, and the label (not the win) goes after 14 days', () => {
  const { ev, errors } = load();
  net(ev);
  const dark = on => ev(on ? "S.tx.ovr.lvl={k:'cut',d:S.day}" : 'delete S.tx.ovr.lvl');
  days(ev, 20);dark(true);days(ev, 2);dark(false);
  assert.deepEqual(J(ev, 'S.tx.t1'), { r: 20, m: 2, l: 0 }, 'two days missed pause the count');
  days(ev, 9);
  assert.equal(ev('isTier1()'), false);
  days(ev, 1);
  assert.equal(ev('isTier1()&&S.won'), true, 'ten more days and it is held');
  dark(true);days(ev, 5);
  assert.equal(ev('isTier1()'), true, 'five days without a Tier 1 PNI keep the label');
  assert.match(ev('t1Why()'), /9 days of grace left/);
  dark(false);days(ev, 1);
  assert.equal(ev('S.tx.t1.m'), 0);
  dark(true);days(ev, 14);
  assert.equal(ev('isTier1()'), true, 'fourteen days of grace');
  days(ev, 1);
  assert.equal(ev('isTier1()'), false, 'the fifteenth day ends it');
  assert.equal(ev('S.won'), true, 'and the win stays');
  assert.match(ev('t1Why()'), /no PNI with Level Tree/);
  assert.deepEqual(errors, []);
});

test("why not Tier 1 names the cities, the share and the traffic left; a classic game keeps its rule", () => {
  const { ev, errors } = load();
  net(ev);
  // The biggest network the Tier 1s' cones miss: without its PNI, Frankfurt's transit carries its traffic.
  ev("const x=S.pni.filter(p=>p.id[0]==='i').sort((a,b)=>NSH[b.net]-NSH[a.net])[0];S.pni=S.pni.filter(p=>p!==x);compute()");
  const why = ev('t1Why()');
  assert.match(why, /only transit reaches/);
  assert.match(why, /1 city still sends [\d.]+% of your traffic \([\d.]+ (G|T)bps\) over transit: Frankfurt/);
  assert.match(ev('t1Card()'), /Traffic over transit/);
  const c = load();
  net(c.ev, 2, '[]');
  c.ev('S.transit=[];compute()');
  assert.equal(c.ev('isTier1()'), true, 'a classic game is Tier 1 the day its last transit port goes');
  assert.deepEqual(c.errors, []);
  assert.deepEqual(errors, []);
});

test('a held Tier 1 gets a tender within a month, with the requirement met; nothing before it is held, nothing in a classic game', () => {
  const { ev, errors } = load();
  net(ev);
  ev("for(const t of S.transit)t.pref='low'");
  days(ev, 29);
  assert.equal(ev('S.offers.some(t1bIs)||!!S.tx.tb'), false, 'held 29 days: no tender yet');
  days(ev, 31);
  const o = J(ev, 'S.offers.find(t1bIs)||S.biz.find(t1bIs)||null');
  assert.ok(o, 'a tender within 30 days of Tier 1');
  assert.equal(o.reqs[0], 'tier1');
  assert.ok(['gen', 'routers', 'scrubbed'].includes(o.reqs[1]));
  assert.ok(o.bw >= 10 && o.bw <= 200 && ev(`txFits('${o.city}',${o.bw})`), 'a size the city has room for');
  assert.match(ev('reqList(S.offers.find(t1bIs))'), /✓<\/b> Only signs with a Tier 1 carrier/);
  const c = load();
  net(c.ev, 2, '[]');
  c.ev('S.transit=[];compute()');
  days(c.ev, 120);
  assert.equal(c.ev('isTier1()&&![...S.offers,...S.biz].some(x=>x.type==="tender")'), true, 'a classic Tier 1 never gets one');
  assert.deepEqual(c.errors, []);
  assert.deepEqual(errors, []);
});

test('tenders follow the seed, stop at six signed in seven years, and never come from the offer bag or the desk', () => {
  const run = () => {
    const { ev, errors } = load();
    net(ev);
    ev('S.tx.t1={r:30,m:0,l:0};window.__got=[];window.__max=0');
    ev(`for(let d=S.day+1,end=S.day+7*365;d<end;d++){S.day=d;t1bDay(d);const o=S.offers.find(t1bIs);
      if(o){__got.push([d,o.name,o.city,o.bw,o.reqs.join()]);S.offers=S.offers.filter(x=>x!==o);S.biz.push(offerCustomer(o));}__max=Math.max(__max,S.biz.filter(t1bIs).length);}`);
    const r = { got: J(ev, '__got'), max: ev('__max') };
    ev("S.offers=[];for(let i=0;i<3000;i++)spawnOffer()");
    r.bag = ev("S.offers.some(o=>o.type==='tender'||(o.reqs||[]).includes('tier1'))");
    r.desk = J(ev, "slKinds().includes('tender')");
    assert.deepEqual(errors, []);
    return r;
  };
  const a = run(), b = run();
  assert.deepEqual(a.got, b.got, 'the same tenders on the same days');
  assert.equal(a.max, 6, 'six signed');
  assert.equal(a.got.length, 6, 'and no seventh offered');
  for (let i = 1; i < a.got.length; i++) assert.ok(a.got[i][0] - a.got[i - 1][0] >= 45, 'one every 45 to 90 days');
  assert.equal(a.bag, false, 'never in the offer bag');
  assert.equal(a.desk, false, 'never a sales desk kind');
});

test('losing Tier 1 withdraws the open tender and tells the customers once; they pay through the cure and stay or leave', () => {
  const setup = () => {
    const g = load();
    net(g.ev);
    g.ev("for(const t of S.transit)t.pref='low';S.tx.t1={r:30,m:0,l:0};compute()");
    g.ev("S.day=10;for(let i=0;i<3;i++){S.tx.tb=S.day;t1bDay(S.day);const o=S.offers.find(t1bIs);S.offers=S.offers.filter(x=>x!==o);S.biz.push(offerCustomer(o));}");
    g.ev("S.biz.push({id:'dia1',name:'Plain DIA',type:'dia',city:'fra',bw:1,rate:600,reqs:[],mood:100,since:S.day});S.tx.tb=S.day;t1bDay(S.day);S.log=[]");
    assert.equal(g.ev('S.offers.filter(t1bIs).length+S.biz.filter(t1bIs).length'), 4, 'three signed and one open');
    g.ev("S.tx.ovr.lvl={k:'cut',d:S.day}");
    days(g.ev, 15);
    return g;
  };
  const { ev, errors } = setup();
  const lost = ev('S.day');
  assert.equal(ev('isTier1()||S.offers.some(t1bIs)'), false, 'the label went and the open tender with it');
  assert.equal(ev('S.tx.t1.l'), lost);
  assert.equal(ev("S.log.filter(e=>/re-tender/.test(e.t)).length"), 1, 'one notice');
  assert.match(ev("S.log.find(e=>/re-tender/.test(e.t)).t"), new RegExp(ev(`dateStr(${lost}+T1B_CURE)`)));
  assert.match(ev('reqList(S.biz.find(t1bIs))'), /var\(--warn\)/, 'their requirement turns amber with the date');
  ev('delete S.tx.ovr.lvl');days(ev, 30);
  assert.equal(ev('isTier1()&&S.tx.t1.l'), 0, 'Tier 1 again within the cure');
  assert.equal(ev('S.biz.filter(t1bIs).length'), 3, 'and they stay');
  const g = setup();
  g.ev(`while(S.day<${lost}+T1B_CURE-1)dayTick()`);
  assert.equal(g.ev('S.biz.filter(t1bIs).length'), 3, 'they pay through the cure');
  assert.ok(g.ev('S.biz.filter(t1bIs).every(b=>REQS.tier1.ok(b))'), 'the requirement met all along: no mood lost over it');
  days(g.ev, 1);
  assert.equal(g.ev('S.biz.filter(t1bIs).length'), 0, 'past the cure they leave');
  assert.equal(g.ev("S.biz.some(b=>b.id==='dia1')"), true, 'other customers stay');
  assert.equal(g.ev("S.log.filter(e=>/re-tendered/.test(e.t)).length"), 3, 'each with a log line');
  assert.deepEqual(g.errors, []);
  assert.deepEqual(errors, []);
});
})();

// ─── Scrub Shift ───────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
test('a flood on a transit customer is fought as one on a network, and its fight can be handed over', () => {
  const { ev, errors } = load();
  ev(`beginGame('Both','fra',{mode:'normal',preset:'oncall',rules:{mods:['scrubshift','wholesale']}});if(UI.pendGame)ACT.pitchSkip();closeModal();
    S.cash=1e9;S.lvl=4;S.nextFail=S.nextEvent=1e9;S.stats.wrQ=1;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});
    const n=NETS.find(n=>!n.fed&&n.type==='eye');S.biz.push({id:'t',type:'tcust',net:n.id,name:n.name,city:'fra',bw:10,rate:20,mood:80,since:0,reqs:[]});S.day=60;compute();
    const a={id:'x1',city:'fra',tgt:'t',vec:'ntp',gbps:1,start:S.day,until:S.day+2,bh:false,carpet:false};wrNewAttack(a);S.ev.ddos=a;compute();runNow(ddosNewsRun());`);
  assert.equal(ev('wrActive()&&wrFight().tk'), 'isp');
  ev('wrTick(5);renderAll();wrHandAll();dayTick()');
  assert.equal(ev('wrActive()'), false);
  assert.ok(ev("S.biz.some(b=>b.id==='t')"), 'the customer is still there');
  assert.deepEqual(errors, []);
});
})();
