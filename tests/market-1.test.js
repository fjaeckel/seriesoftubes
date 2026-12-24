// Wholesale: every network keeps a ledger, a personality, a mood and
// grudges, and decides once a month on a day of its own.

// ─── state ─────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const start = ev => ev("beginGame('Market','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip()");
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
const reload = (ev, s) => ev(`S=migrate(JSON.parse(${lit(JSON.stringify(s))}))`);

test('a save without market state loads as one with no history, and a damaged one loads repaired', () => {
  const { ev, errors } = load();
  start(ev);
  const s = J(ev, 'packSave(S)');
  for (const k of ['m', 'war', 'ask', 'ovr']) delete s.tx[k];
  reload(ev, s);
  assert.deepEqual(J(ev, 'S.tx'), J(ev, 'txNew()'), 'every field empty');
  const sells = ev("NET.cog.pops.find(c=>sellsAt(NET.cog,c))"), not = ev("CITIES.find(C=>!sellsAt(NET.cog,C.id)).id");
  const eyes = J(ev, "NETS.filter(n=>n.type==='eye'&&!n.fed).slice(0,8).map(n=>n.id)"), day = ev('S.day');
  s.tx.m = { [eyes[0]]: { md: 500, gu: day + 90, gw: 'dep', na: day - 1 }, nope: { md: -20, gu: day + 90, gw: 'dep' }, [eyes[1]]: { md: 0, gu: day - 1, gw: 'dep' }, [eyes[2]]: { md: -30, gu: day + 9, gw: 'spite' } };
  s.tx.war = { [`cog|${sells}`]: { n: 2, d: day, p: 0.9 }, [`cog|${not}`]: { n: 2, d: day, p: 0.1 }, 'cog|nowhere': { n: 1, d: 0, p: 0.1 } };
  s.tx.ask = eyes.map((net, i) => ({ id: 'a' + i, net, k: 'peer', city: 'fra', exp: day + 30, g: 5, r: 120 }));
  s.tx.ovr = { [eyes[3]]: { k: 'cut', d: day }, [eyes[4]]: { k: 'love', d: day }, nope: { k: 'peer', d: 0 } };
  reload(ev, s);
  const tx = J(ev, 'S.tx');
  assert.deepEqual(tx.m[eyes[0]], { md: 100, gu: day + 90, gw: 'dep' }, 'mood clamped, a quiet day that passed dropped');
  assert.equal(tx.m.nope, undefined, 'a grudge for an unknown network is dropped');
  assert.equal(tx.m[eyes[1]], undefined, 'a mood back at 0 with its grudge over is no entry');
  assert.deepEqual(tx.m[eyes[2]], { md: -30 }, 'a grudge for no known reason is dropped, the mood stays');
  assert.deepEqual(Object.keys(tx.war), [`cog|${sells}`], 'a cut only where the seller sells');
  assert.equal(tx.war[`cog|${sells}`].p, ev('TX_WAR_MAX'), 'and no deeper than the most');
  assert.equal(tx.ask.length, ev('TX_ASK'), 'eight requests: the first few stay');
  assert.deepEqual(tx.ovr, { [eyes[3]]: { k: 'cut', d: day } }, 'exceptions of a known kind for known networks');
  assert.deepEqual(errors, []);
});

test('moods and grudges survive saving and loading', () => {
  const { ev, errors } = load();
  start(ev);
  const id = ev("NETS.find(n=>n.type==='eye'&&n.up&&n.up.length).id");
  ev(`S.tx.m['${id}']={md:-70};txGrudgeStart('${id}','dep')`);
  const m = J(ev, 'S.tx.m');
  assert.ok(m[id].gu > ev('S.day'));
  reload(ev, J(ev, 'packSave(S)'));
  assert.deepEqual(J(ev, 'S.tx.m'), m);
  assert.ok(ev(`!!txGrudge('${id}')`));
  assert.deepEqual(errors, []);
});
})();

// ─── personality, growth and mood ──────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, name = 'Market') => ev(`beginGame(${JSON.stringify(name)},'fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip()`);
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

test("a network's personality holds for the game, follows the weights of its type, and differs between games", () => {
  const { ev, errors } = load();
  start(ev);
  const pers = () => J(ev, "Object.fromEntries(NETS.map(n=>[n.id,txPers(n.id).k]))");
  const a = pers();
  ev('S.day+=200;txLedgerDay(S.day);S.name="Renamed"');
  assert.deepEqual(pers(), a, 'the same on another day, after a rename');
  for (const t of ['eye', 't2']) {
    const ids = J(ev, `NETS.filter(n=>n.type==='${t}').map(n=>n.id)`), w = J(ev, `TX_PERS.map(p=>[p.k,p.w.${t}])`);
    for (const [k, wt] of w) {
      const got = ids.filter(id => a[id] === k).length / ids.length * 100;
      assert.ok(Math.abs(got - wt) <= 8, `${t} ${k}: ${got.toFixed(1)}% for a weight of ${wt}`);
    }
  }
  start(ev, 'Another');
  const b = pers();
  assert.ok(Object.keys(a).some(id => a[id] !== b[id]), 'another game, other characters');
  assert.deepEqual(errors, []);
});

test('networks grow: what one buys never shrinks over the years', () => {
  const { ev, errors } = load();
  start(ev);
  ev('S.lvl=5');
  const r = J(ev, "NETS.filter(n=>n.up&&n.up.length).map(n=>[txBwAt(n,0),txBwAt(n,365),txBwAt(n,4*365),txGrow(n.id)])");
  for (const [y0, y1, y4, g] of r) { assert.ok(y0 <= y1 && y1 <= y4); assert.ok(g >= 0.05 && g <= 0.25); }
  assert.ok(r.some(([y0, , y4]) => y4 > y0), 'some buy more after four years');
  assert.deepEqual(errors, []);
});

test('mood moves by event, stays within ±100, fades back over months, and leaves no entry at 0', () => {
  const { ev, errors } = load();
  start(ev);
  const id = ev("NETS.find(n=>n.type==='eye'&&n.up&&n.up.length).id");
  assert.equal(ev(`txMood('${id}','sign')`), 15);
  for (let i = 0; i < 10; i++) ev(`txMood('${id}','sign')`);
  assert.equal(ev(`txMd('${id}')`), 100);
  assert.equal(ev(`txMood('${id}','nonsense')`), 100, 'an unknown event changes nothing');
  ev(`S.tx.m['${id}'].md=-60`);
  const before = ev(`txMd('${id}')`);
  for (let i = 0; i < 12; i++) ev(`txFade('${id}')`);
  assert.ok(ev(`txMd('${id}')`) > before, 'a year later it is closer to neutral');
  for (let i = 0; i < 400; i++) ev(`txFade('${id}')`);
  assert.equal(ev(`S.tx.m['${id}']`), undefined, 'back at 0: no entry');
  // A higher mood asks less to come, more to leave.
  const t0 = ev(`thrIn('${id}')`);
  ev(`txMood('${id}','yes')`);
  assert.ok(ev(`thrIn('${id}')`) < t0 && ev(`thrOut('${id}')`) > ev(`thrIn('${id}')`));
  assert.deepEqual(errors, []);
});

test('after a depeer a touchy network always holds a grudge, any other only when its mood was already low', () => {
  const { ev, errors } = load();
  start(ev);
  const of = k => ev(`NETS.find(n=>n.up&&n.up.length&&txPers(n.id).k==='${k}').id`);
  const touchy = of('touchy'), hunt = of('hunt'), loyal = of('loyal');
  assert.equal(ev(`txHurt('${touchy}','dep')`), true);
  assert.equal(ev(`txGrudge('${touchy}').gu-S.day`), 365);
  assert.equal(ev(`txHurt('${hunt}','dep')`), false, 'a neutral price hunter falls to −40 and stays willing');
  assert.equal(ev(`txGrudge('${hunt}')`), null);
  ev(`S.tx.m['${loyal}']={md:-40}`);
  assert.equal(ev(`txHurt('${loyal}','hike')`), true, 'already unhappy, it holds one');
  assert.equal(ev(`txGrudge('${loyal}').gw`), 'hike');
  // A dispute: a notice first, then the grudge for TX_DISPUTE days.
  ev(`txGrudgeStart('${hunt}','ratio',S.day+30)`);
  assert.ok(ev(`!!txNotice('${hunt}')&&!txGrudge('${hunt}')`), 'under notice, not yet in effect');
  ev('S.day+=30');
  assert.equal(ev(`txGrudge('${hunt}').gu-S.day`), ev('TX_DISPUTE'));
  assert.deepEqual(errors, []);
});

test('a month of service moves a customer’s mood, a quality-first network’s furthest', () => {
  const { ev, errors } = load();
  start(ev);
  const of = k => ev(`NETS.find(n=>n.up&&n.up.length&&txPers(n.id).k==='${k}').id`);
  const q = of('qual'), h = of('hunt');
  for (const id of [q, h]) ev(`txSvcMonth({net:'${id}',mood:40})`);
  assert.ok(ev(`txMd('${q}')`) < ev(`txMd('${h}')`) && ev(`txMd('${h}')`) < 0);
  ev(`txSvcMonth({net:'${h}',mood:95});txSvcMonth({net:'${h}',mood:95})`);
  assert.ok(ev(`txMd('${h}')`) > -5, 'served well it rises');
  assert.deepEqual(errors, []);
});
})();

// ─── the ledger and the monthly driver ─────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
const WHOLE = "beginGame('W','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();closeModal();" +
  "S.cash=1e9;S.lvl=2;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;S.pops.fra.rgen=3;" +
  "ACT.buyTransit({city:'fra',net:'cog',tier:3});ACT.buyTransit({city:'fra',net:'lvl',tier:3});compute();S.offers=[]";

test('a network on a dear seller pays more and gains more from you; peering is worth more with more traffic', () => {
  const { ev, errors } = load();
  ev(WHOLE);
  // One network, as if it bought from the cheapest and from the dearest seller in its city.
  const id = ev("NETS.find(n=>txKind(n)&&txCity(n)==='fra'&&n.pol==='open').id");
  const [lo, hi] = J(ev, "(()=>{const s=NETS.filter(n=>sellsAt(n,'fra')).sort((a,b)=>transitPerG(a,'fra')-transitPerG(b,'fra'));return [s[0].id,s[s.length-1].id];})()");
  const led = up => J(ev, `txLedger({...NET['${id}'],up:['${up}']})`);
  const a = led(lo), b = led(hi);
  assert.equal(a.bw, b.bw);
  assert.ok(b.pay > a.pay, `the dear seller's customer pays more: ${b.pay} vs ${a.pay}`);
  assert.ok(b.g.tx > a.g.tx, 'and gains more by switching to you');
  // A contract, not the list price: the street price and its share (TX_PREM, quality first TX_PREM_Q) of the premium.
  const list = ev(`txSeller('${hi}','fra',${b.bw})`), prem = ev(`txPers('${id}').k==='qual'?TX_PREM_Q:TX_PREM`);
  assert.ok(Math.abs(b.pay - (b.st + (list - b.st) * prem)) < 1e-9 && b.pay < list, `pays ${b.pay} of a list price of ${list}`);
  ev(`R.demTo['${id}']=1`);
  const p1 = ev(`txLedger(NET['${id}']).peer`);
  ev(`R.demTo['${id}']=5`);
  assert.ok(ev(`txLedger(NET['${id}']).peer`) > p1 && p1 > 0, 'peering saves more with more traffic');
  assert.deepEqual(errors, []);
});

test('over a month every candidate decides once, spread over the days, and a year of it changes no network', () => {
  const { ev, errors } = load();
  ev(WHOLE);
  const fixed = () => ev('JSON.stringify([NETS,NSH,CONE])');
  const before = fixed();
  ev('window.__seen={};window.__days=[];const dc=txDecide;txDecide=(n,d)=>{__seen[n.id]=(__seen[n.id]||0)+1;__days[d%TX_SLOT]=(__days[d%TX_SLOT]||0)+1;return dc(n,d);}');
  ev('window.__r=0;const mr=Math.random;Math.random=()=>{__r++;return mr();};const d0=S.day;for(let d=d0;d<d0+TX_SLOT;d++){S.day=d;txLedgerDay(d);}Math.random=mr');
  const seen = J(ev, '__seen'), days = J(ev, '__days'), n = ev('txCands().flat().length');
  assert.equal(Object.keys(seen).length, n, 'every candidate decided');
  assert.ok(Object.values(seen).every(x => x === 1), 'exactly once');
  assert.ok(n > 200, `the networks that buy transit and the big ones: ${n}`);
  assert.ok(Math.max(...days) <= 2 * n / ev('TX_SLOT'), `no day carries twice the average: ${Math.max(...days)}`);
  assert.equal(ev('__r'), 0, 'no draw from the classic random stream');
  ev('for(let d=S.day;d<S.day+365;d++){txLedgerDay(d);if(d%30===0)for(const n of NETS)txLedger(n);}');
  assert.equal(fixed(), before, 'NETS, NSH and CONE as they were');
  assert.deepEqual(errors, []);
});

test('a classic game never runs the market', () => {
  const { ev, errors } = load();
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();closeModal();window.__n=0;const L=txLedgerDay;txLedgerDay=d=>{__n++;return L(d);};for(let i=0;i<40;i++)dayTick()");
  assert.equal(ev('__n'), 0);
  assert.deepEqual(J(ev, 'S.tx'), J(ev, 'txNew()'));
  assert.deepEqual(errors, []);
});

test('a network in a grudge needs TX_GRUDGE more gain: it comes when your price beats that, not below it', () => {
  const { ev, errors } = load();
  ev(WHOLE);
  // One that comes at your shallowest cut and gains less than the grudge's extra there, but more at your deepest cut.
  const gain = (id, i) => ev(`(()=>{S.tx.cut=${i};return txLedger(NET['${id}']).g.tx-thrIn('${id}');})()`);
  const id = J(ev, "(()=>{const f=txFree();return NETS.filter(n=>txCan(n,f)).map(n=>n.id);})()")
    .find(id => { const a = gain(id, 0), b = gain(id, ev('TX_CUT.length-1')); return a > 0 && a < ev('TX_GRUDGE') && b > ev('TX_GRUDGE'); });
  assert.ok(id, 'such a network is in Frankfurt');
  ev(`S.tx.cut=0;S.tx.m['${id}']={md:0,gu:S.day+200,gw:'hike'}`);
  const thr = ev(`thrIn('${id}')`);
  ev(`delete S.tx.m['${id}']`);
  assert.ok(Math.abs(thr - ev(`thrIn('${id}')`) - ev('TX_GRUDGE')) < 1e-9, 'the grudge raises what it needs by TX_GRUDGE');
  ev(`S.tx.m['${id}']={md:0,gu:S.day+200,gw:'hike'};window.__ch=0;const ch=txChoose;txChoose=(...a)=>{__ch++;return ch(...a);}`);
  ev(`txDecide(NET['${id}'],S.day)`);
  assert.equal(ev('__ch'), 1, 'it still decides in its month');
  assert.equal(ev(`S.offers.some(o=>o.net==='${id}')`), false, 'at the street price the gain is under the higher threshold');
  ev(`S.tx.cut=TX_CUT.length-1;txDecide(NET['${id}'],S.day)`);
  assert.ok(ev(`!!txGrudge('${id}')`), 'still in its grudge');
  assert.equal(ev(`S.offers.filter(o=>o.type==='tcust'&&o.net==='${id}').length`), 1, 'at your deepest cut it comes as a prospect');
  assert.deepEqual(errors, []);
});
})();

// ─── how they see you ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const WHOLE = "beginGame('W','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();closeModal();" +
  "S.cash=1e9;S.lvl=2;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;S.pops.fra.rgen=3;" +
  "ACT.buyTransit({city:'fra',net:'cog',tier:3});compute();S.offers=[]";

test("a network's panel says how it sees you, on a phone too and in the agent's read; a classic game shows none of it", () => {
  const { ev, dom, errors } = load({ agent: true });
  ev(WHOLE);
  const id = ev("NETS.find(n=>txKind(n)&&txCity(n)==='fra').id");
  ev(`S.tx.m['${id}']={md:-80};txHurt('${id}','dep')`);
  dom.window.innerWidth = 360;
  ev(`ACT.netFocus({id:'${id}'});renderAll()`);
  const html = ev('netsTab()'), t = x => ev(`tr(${JSON.stringify(x)})`);
  assert.ok(html.includes(t('net_ledger.how_they_see_you')));
  assert.ok(html.includes(ev(`tr(txPers('${id}').l)`)), 'its personality');
  assert.ok(html.includes(ev(`tr('net_ledger.grudge_until',{date:dateStr(txGrudge('${id}').gu),why:tr('net_ledger.g_dep')})`)), 'its grudge, why and until when');
  assert.ok(html.includes(ev(`txFmt(txLedger(NET['${id}']).payB)`)), 'what it pays for the part it would buy');
  const r = JSON.parse(ev(`JSON.stringify(TUBES.call('network',{network:'${id}'}))`)), m = (r.result || r).you.market;
  assert.equal(m.mood, ev(`txMd('${id}')`));
  assert.equal(m.grudge.why, 'dep');
  assert.ok(m.ledger.paysPerGbps > 0 && m.ledger.buysUnderPerGbps > 0);
  // A classic game: none of it, whatever a save claims (an exception, a request).
  ev(`txGrudgeEnd('${id}');S.tx.ovr['${id}']={k:'cut',d:S.day};S.tx.ask=[{id:'x',net:'${id}',k:'peer',city:'fra',exp:S.day+9,g:1,r:0}]`);
  const acts = h => ['txExcept', 'txDepeer', 'txAsk'].filter(a => h.includes(`data-act="${a}"`));
  assert.deepEqual(acts(ev('netsTab()')), ['txExcept', 'txAsk'], 'in Wholesale: your exception with its undo, and the request');
  ev("S.rules.mods=[];compute()");
  assert.deepEqual(acts(ev('netsTab()')), []);
  assert.ok(!ev('netsTab()').includes(t('net_ledger.how_they_see_you')));
  assert.equal((JSON.parse(ev(`JSON.stringify(TUBES.call('network',{network:'${id}'}))`)).result || {}).you?.market, undefined);
  assert.deepEqual(errors, []);
});
})();
