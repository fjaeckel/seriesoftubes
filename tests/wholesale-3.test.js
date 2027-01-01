// Wholesale: transit prospects. Who would buy transit, the monthly decisions that turn them into offers (every
// network decides on its own day, txDecide(); the setups below let them all decide at once), the made-up ISPs
// gone from a Wholesale game, the Deals card, and signing by hand or at the sales desk.
// One block per area, each in a function of its own so their names never clash.

// ─── prospects ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A Wholesale game in Frankfurt at customer level 2, buying transit from two Tier 1s, so it reaches everything.
const WHOLE = "beginGame('W','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();closeModal();";
const SETUP = "S.cash=1e9;S.lvl=2;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;" +
  "ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyTransit({city:'fra',net:'lvl',tier:1});compute()";
const game = (t, opts) => { const h = load(opts); t.after(() => h.dom.window.close()); h.ev(WHOLE + SETUP); return h; };
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
const qual = ev => J(ev, 'txQual().map(x=>x.n.id)');
// The prospects open now: what a player sees of them.
const open = ev => J(ev, "S.offers.filter(o=>o.type==='tcust').map(o=>[o.net,o.city,o.bw,o.rate])");

test('a small network in your city that does not peer with you can buy; peers, Tier 1s, content and paid peering never do', t => {
  const { ev, errors } = game(t);
  assert.equal(ev('txOn()'), true);
  ev('S.tx.cut=TX_CUT.length-1');
  const q = qual(ev);
  assert.ok(q.includes('rsh'), 'a small open network in Frankfurt that buys transit qualifies');
  assert.ok(ev("['t1','cdn'].some(k=>NETS.some(n=>n.type===k&&n.pops.includes('fra')))&&NETS.some(n=>n.pol==='paid'&&n.pops.includes('fra'))"), 'the city has all three');
  assert.deepEqual(J(ev, `${JSON.stringify(q)}.filter(id=>NET[id].type==='t1'||NET[id].type==='cdn'||NET[id].pol==='paid'||!(NET[id].up||[]).length)`), [], 'none of them, nor anyone who buys from nobody');
  // A session on an exchange, or a PNI, reaches it for free: it stops being a buyer.
  ev("ACT.buyIx({city:'fra',tier:0,signed:true});ACT.peer({city:'fra',net:'rsh'});compute()");
  assert.equal(ev("ixSessions('fra').has('rsh')"), true);
  assert.equal(qual(ev).includes('rsh'), false, 'a peer does not buy');
  const p = q.find(id => id !== 'rsh' && J(ev, `!!pniQuote('fra','${id}',0)&&!pniQuote('fra','${id}',0).why`));
  ev(`ACT.pni({city:'fra',net:'${p}',tier:0});compute()`);
  assert.equal(qual(ev).includes(p), false, 'nor does a network with a PNI, ordered or lit');
  // A POP that drops traffic sells nothing.
  ev("R.cityDem.fra=10;R.citySrv.fra=5");
  assert.deepEqual(qual(ev), [], 'no buyer where you drop traffic');
  assert.deepEqual(errors, []);
});

test('a deeper wholesale rule only ever adds prospects', t => {
  const { ev, errors } = game(t);
  const by = [0, 1, 2, 3].map(c => { ev(`S.tx.cut=${c}`); return qual(ev); });
  for (let i = 1; i < by.length; i++) assert.deepEqual(by[i - 1].filter(id => !by[i].includes(id)), [], `rule ${i} keeps every buyer of rule ${i - 1}`);
  assert.ok(by[3].length > by[0].length, 'and wins more');
  // The larger network asks for more.
  const bw = J(ev, `Object.fromEntries(${JSON.stringify(by[3])}.map(id=>[id,txBw(NET[id])]))`);
  const ids = by[3].slice().sort((a, b) => ev(`NET['${a}'].share`) - ev(`NET['${b}'].share`));
  assert.ok(bw[ids[0]] < bw[ids.at(-1)], 'size follows the network');
  assert.deepEqual(errors, []);
});

test('the same seed and moves open the same prospects on the same days; none before customer level 2', () => {
  const play = lv => {
    const { ev, dom, errors } = load();
    try {
      ev(WHOLE + SETUP + `;S.lvl=${lv};S.tx.cut=2`);
      const seen = [];
      for (let i = 0; i < 120; i++) {
        ev('dayTick()'); for (const o of open(ev)) seen.push([ev('S.day'), ...o]);
        // Each new prospect is quoted its own price: its street price at its size, under the rule, to the cent.
        for (const [r, q] of J(ev, "S.offers.filter(o=>o.type==='tcust'&&o.exp===S.day+TX_DAYS).map(o=>[o.rate,txC(txQuote(o.city,o.bw,o.net))])")) assert.equal(r, q);
      }
      assert.deepEqual(errors, []);
      return { seen, n: ev("S.offers.filter(o=>o.type==='tcust').length"), lv: ev('lvl()') };
    } finally { dom.window.close(); }
  };
  const a = play(2), b = play(2);
  assert.ok(a.seen.length > 0, 'prospects come');
  assert.deepEqual(a.seen, b.seen, 'the same ones, on the same days');
  assert.ok(a.n <= 3, 'never more than TX_OPEN at once');
  const c = play(1);
  assert.equal(c.lv, 1);
  assert.deepEqual(c.seen, [], 'none at the first customer level');
});

test('open prospects never take the place of other offers', () => {
  // Two games on one seed: one with TX_OPEN prospects open, one with none (and everyone cooling down). Four other
  // offers are open in both, so the cap of five decides; the other offers that come must be the very same.
  const play = withTx => {
    const { ev, dom, errors } = load();
    try {
      ev(WHOLE + SETUP + ';S.tx.cut=3;S.offers=[];for(let i=0;i<4;i++)S.offers.push({id:"k"+i,city:"fra",city2:null,name:"Keep "+i,type:"dia",bw:1,rate:600,reqs:[],exp:1e6,mk:1});');
      if (withTx) ev('for(const n of txCands().flat()){S.tx.po=-1;txDecide(n,S.day);}for(const o of S.offers)o.exp=1e6');
      else ev('for(const n of NETS)S.tx.no[n.id]=1e6');
      assert.equal(ev("S.offers.filter(o=>o.type==='tcust').length"), withTx ? ev('TX_OPEN') : 0);
      ev('__reseed(77)');
      const got = [];
      for (let i = 0; i < 200; i++) { ev('dayTick()'); got.push(J(ev, "S.offers.filter(o=>o.type!=='tcust').map(o=>o.type+'@'+o.city).join()")); }
      assert.deepEqual(errors, []);
      return got;
    } finally { dom.window.close(); }
  };
  const a = play(true), b = play(false);
  assert.ok(b.some(x => x.split(',').length === 5), 'a fifth offer comes');
  assert.deepEqual(a, b, 'as it does with prospects open');
});
})();

// ─── no made-up ISPs ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('a Wholesale game never makes up a downstream ISP, and enterprise and hosting offers still come', () => {
  const { ev, dom, errors } = load();
  try {
    // São Paulo brings provedores and New York the dense market's ISPs in a classic game.
    ev("beginGame('W','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();closeModal();" +
      "S.cash=1e10;S.lvl=3;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;for(const c of ['sao','nyc'])ACT.buildPop({city:c});" +
      "for(const c of ['fra','sao','nyc'])ACT.buyTransit({city:c,net:'cog',tier:2});compute()");
    const kinds = new Set();
    for (let i = 0; i < 5 * 365; i++) { ev('dayTick()'); if (i % 5 === 0) for (const k of JSON.parse(ev('JSON.stringify([...S.offers,...S.biz].map(x=>x.type))'))) kinds.add(k); }
    assert.equal(kinds.has('isp') || kinds.has('provedor'), false, [...kinds].join());
    assert.ok(kinds.has('dia') && kinds.has('host'), 'enterprise and hosting still call');
    // The classic game on the same network does make them up: the test can see them.
    ev("S.rules.mods=[];const ts=new Set();for(let i=0;i<400;i++){S.offers=[];spawnOffer();for(const o of S.offers)ts.add(o.type);}window.__ts=[...ts]");
    assert.ok(J(ev, '__ts').includes('isp') && J(ev, '__ts').includes('provedor'));
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
})();

// ─── signing ─────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const WHOLE = "beginGame('W','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();closeModal();" +
  "S.cash=1e9;S.lvl=2;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;S.pops.fra.rgen=3;" +
  "ACT.buyTransit({city:'fra',net:'cog',tier:3});ACT.buyTransit({city:'fra',net:'lvl',tier:3});compute();S.tx.cut=3;S.offers=[];for(const n of txCands().flat()){S.tx.po=-1;txDecide(n,S.day);}";
const game = (t, opts) => { const h = load(opts); t.after(() => h.dom.window.close()); h.ev(WHOLE); return h; };
const first = "S.offers.find(o=>o.type==='tcust')";

test('accepting a prospect makes the network a transit customer and the offer goes', t => {
  const { ev, errors } = game(t);
  const o = JSON.parse(ev(`JSON.stringify(${first})`));
  assert.ok(o && o.net, 'a prospect is open');
  ev(`ACT.accept({id:'${o.id}'})`);
  assert.equal(ev(`S.offers.some(x=>x.id==='${o.id}')`), false, 'the offer is gone');
  const b = JSON.parse(ev(`JSON.stringify(S.biz.find(b=>b.type==='tcust'))`));
  assert.equal(b.net, o.net);
  assert.equal(b.city, o.city);
  assert.equal(ev(`txCust('${o.net}')&&txCust('${o.net}').id`), o.id, 'it is a live transit customer');
  // Declining another keeps it from asking again for a while.
  const d = JSON.parse(ev(`JSON.stringify(${first})`));
  ev(`ACT.decline({id:'${d.id}'})`);
  assert.ok(ev(`S.tx.no['${d.net}']`) > ev('S.day') + 90);
  assert.equal(ev(`txQual().some(x=>x.n.id==='${d.net}')`), false);
  assert.deepEqual(errors, []);
});

test('the sales desk signs a prospect it can serve, and leaves it to you when transit is off the desk', t => {
  const { ev, errors } = game(t);
  ev("ACT.salesHire({id:'eng'});closeModal();S.slAuto.on=true");
  assert.ok(ev("slKinds().includes('tcust')"), 'the desk lists the kind');
  const n0 = ev("S.offers.filter(o=>o.type==='tcust').length");
  ev("S.slAuto.no=['tcust'];slAutoDay(S.day)");
  assert.equal(ev("S.offers.filter(o=>o.type==='tcust').length"), n0, 'off the desk: they wait');
  ev('delete S.slAuto.no;slAutoDay(S.day)');
  assert.equal(ev("S.biz.filter(b=>b.type==='tcust'&&b.net).length"), 1, 'one trial a day, signed');
  assert.deepEqual(errors, []);
});

test('the Deals tab shows a prospect: network, city, Gbps, monthly price and why it came; so does the agent panel', t => {
  const { ev, errors } = game(t, { agent: true });
  const o = JSON.parse(ev(`JSON.stringify(${first})`));
  const html = ev('dealsTab()');
  for (const s of [ev(`NET['${o.net}'].name`), ev(`CITY['${o.city}'].name`), ev(`fmtG(${o.bw})`), ev(`fmt$(${o.bw * o.rate})`)]) assert.ok(html.includes(s), s);
  assert.ok(ev(`txWhy(${first})`).length > 0 && html.includes(ev(`txWhy(${first})`)), 'and why');
  const txt = JSON.stringify(JSON.parse(ev("JSON.stringify(TUBES.call('panel',{left:'deals'}))")));
  assert.ok(txt.includes(ev(`NET['${o.net}'].name`)) && txt.includes(ev(`fmt$(${o.bw * o.rate})`)), 'the agent reads it too');
  assert.deepEqual(errors, []);
});
// Selling on your terms (49-transit-sales.js): the switch, the pace, the size by level, the buyer's port.
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
const decide = "for(const n of txCands().flat())txDecide(n,S.day)";
const nOpen = ev => ev("S.offers.filter(o=>o.type==='tcust').length");

test('transit sales: one request every two weeks at most, more often once you are big, and none bigger than the level allows; off, none opens and the waiting ones go', t => {
  const { ev, errors } = game(t);
  ev(`S.offers=[];S.tx.no={};S.tx.po=-1;${decide}`);
  assert.equal(nOpen(ev), 1, 'every network decided on one day: one request');
  assert.ok(ev("S.offers.every(o=>o.type!=='tcust'||o.bw<=40)&&NETS.some(n=>txKind(n)&&n.share*TX_VOL>100)"), 'at level 2 a big network asks for 40 Gbps at most');
  ev(`S.day+=TX_PACE-1;${decide}`);
  assert.equal(nOpen(ev), 1, 'none the day before two weeks are over');
  ev(`S.day+=1;${decide}`);
  assert.equal(nOpen(ev), 2, 'the next one two weeks later');
  ev(`S.day+=2;R.demand=5*TX_PACE_G;${decide}`);
  assert.equal(nOpen(ev), 2, 'five times the traffic: not after two days');
  ev(`S.day+=1;${decide}`);
  assert.equal(nOpen(ev), 3, 'but after three');
  // Off: the waiting requests are withdrawn without a cool-down, nobody asks, and a customer stays.
  ev(`ACT.accept({id:${first}.id})`);
  const w = J(ev, "S.offers.filter(o=>o.type==='tcust').map(o=>o.net)");
  ev("ACT.txPol({k:'sell',v:'off',ok:1})");
  assert.equal(nOpen(ev), 0);
  assert.equal(ev(`${JSON.stringify(w)}.some(id=>S.tx.no[id]>S.day)`), false, 'no cool-down for a withdrawn request');
  ev(`S.day+=3*TX_PACE;${decide}`);
  assert.equal(nOpen(ev), 0, 'not selling: nobody asks');
  assert.equal(ev("S.biz.filter(b=>b.type==='tcust').length"), 1, 'the customer stays');
  ev(`ACT.txPol({k:'sell',v:'on',ok:1});${decide}`);
  assert.equal(nOpen(ev), 1, 'selling again: the next request');
  const s = J(ev, 'packSave(S)');
  ev(`S=migrate(JSON.parse(${JSON.stringify(JSON.stringify({ ...s, tx: { ...s.tx, po: 'x', pp: { ...s.tx.pp, sell: 7 } } }))}))`);
  assert.deepEqual(J(ev, '[S.tx.pp.sell,S.tx.po]'), ['on', -1], 'a damaged save sells, with no request opened yet');
  assert.deepEqual(errors, []);
});

test("a transit customer's port takes router ports, pays its setup once and its fee each month; without room the request waits", t => {
  const { ev, errors } = game(t);
  const o = J(ev, first), p = J(ev, `txPort('${o.city}',${o.bw})`), slots = ev(`txPortSlots(${JSON.stringify(p)})`);
  assert.ok(p && slots > 0, 'the router takes a port for it');
  // A full router: the request waits, and its card says so.
  const pad = ev(`(()=>{const c='${o.city}',k=Math.floor(portsMax(c)-portsUsed(c)-${slots})+1;for(let i=0;i<k;i++)S.nni.push({id:'pad'+i,city:c,tier:1,n:1});return k;})()`);
  assert.ok(pad > 0 && ev(`txPortLine(${first}).includes('⚠️')`));
  ev(`ACT.accept({id:'${o.id}'})`);
  assert.equal(ev("S.biz.some(b=>b.type==='tcust')"), false, 'no room: not signed');
  assert.equal(ev(`S.offers.some(x=>x.id==='${o.id}')`), true, 'the request waits');
  ev("S.nni=S.nni.filter(x=>!String(x.id).startsWith('pad'));compute()");
  const was = J(ev, `({cash:S.cash,used:portsUsed('${o.city}'),rev:R.rev.business})`);
  ev(`ACT.accept({id:'${o.id}'});compute()`);
  const b = J(ev, "S.biz.find(b=>b.type==='tcust')"), fee = ev(`${p[1]}*PORT[${p[0]}].tmo`);
  assert.deepEqual(b.pt, p);
  assert.equal(ev('S.cash') - was.cash, ev(`${p[1]}*PORT[${p[0]}].setup`), 'the setup, once');
  assert.equal(ev(`portsUsed('${o.city}')`) - was.used, slots, 'its port sits on your router');
  assert.equal(ev(`bizMo(S.biz.find(b=>b.type==='tcust'))`), b.bw * b.rate + fee, 'what it pays a month has the port in it');
  assert.ok(ev('R.rev.business') - was.rev >= fee, 'and so has the income');
  // Saved and loaded it keeps its port; a customer signed before the rule has none and pays none.
  ev(`S=migrate(JSON.parse(${JSON.stringify(JSON.stringify(J(ev, 'packSave(S)')))}))`);
  assert.deepEqual(J(ev, "S.biz.find(b=>b.type==='tcust').pt"), p);
  ev("delete S.biz.find(b=>b.type==='tcust').pt;compute()");
  assert.equal(ev(`portsUsed('${o.city}')`), was.used);
  assert.equal(ev("bizMo(S.biz.find(b=>b.type==='tcust'))"), b.bw * b.rate);
  assert.deepEqual(errors, []);
});
})();
