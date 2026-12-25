// Wholesale: transit customers in saves and in the lists. A save keeps them; a damaged or foreign one loses only them;
// every customer list names the network, links to its panel, and the panel and the agent's network read say since when.

// ─── saves ───────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// A Wholesale game in Frankfurt at customer level 2 with prospects open; the first is signed, the rest stay offers.
const WHOLE = "beginGame('W','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();closeModal();" +
  "S.cash=1e9;S.lvl=2;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;S.pops.fra.rgen=3;" +
  "ACT.buyTransit({city:'fra',net:'cog',tier:3});ACT.buyTransit({city:'fra',net:'lvl',tier:3});compute();S.tx.cut=3;S.offers=[];for(const n of txCands().flat()){S.tx.po=-1;txDecide(n,S.day);};" +
  "ACT.accept({id:S.offers.find(o=>o.type==='tcust').id});S.tx.cut=2;" +
  "S.biz.push({id:'dia1',city:'fra',city2:null,reqs:[],name:'Keep Me GmbH',type:'dia',bw:5,rate:600,mood:100,since:S.day});compute()";
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
const saved = ev => J(ev, 'packSave(S)');
// What an import does: the file's text, checked by parseSave(), then repaired by migrate().
const reload = (ev, s) => ev(`(()=>{const r=parseSave(${lit(JSON.stringify(s))});if(r.err)throw new Error(r.err);S=migrate(r.s);compute();})()`);
const KEYS = ['id', 'type', 'net', 'name', 'city', 'bw', 'rate', 'since', 'te', 'mk'];
const pick = b => Object.fromEntries(KEYS.filter(k => b[k] !== undefined).map(k => [k, b[k]]));
const tx = ev => ({ biz: J(ev, "S.biz.filter(b=>b.type==='tcust')").map(pick), offers: J(ev, "S.offers.filter(o=>o.type==='tcust')").map(pick) });

test('a save and reload keeps the transit customer, its terms, the open prospects and the rule', t => {
  const { ev, dom, errors } = load(); t.after(() => dom.window.close());
  ev(WHOLE);
  const before = tx(ev);
  assert.equal(before.biz.length, 1, 'one customer');
  assert.ok(before.offers.length >= 1, 'and at least one prospect still open');
  assert.ok(before.biz[0].te, 'signed for a term');
  const net = before.biz[0].net;
  reload(ev, saved(ev));
  assert.deepEqual(tx(ev), before);
  assert.equal(ev('S.tx.cut'), 2);
  assert.equal(ev(`txCust('${net}').id`), before.biz[0].id, 'still a live customer');
  assert.deepEqual(errors, []);
});

test('a damaged import loses only the transit customers and prospects it cannot keep', t => {
  const { ev, dom, errors } = load(); t.after(() => dom.window.close());
  ev(WHOLE);
  const s = saved(ev), good = s.biz.find(b => b.type === 'tcust'), off = s.offers.find(o => o.type === 'tcust');
  // Another network of the map that buys from no one of these: the bad entries borrow the good one's shape.
  const other = J(ev, `NETS.find(n=>n.type==='eye'&&!n.tail&&n.id!=='${good.net}'&&n.id!=='${off.net}'&&!S.offers.some(o=>o.net===n.id)).id`);
  const bad = [
    { ...good, id: 'unknown', net: 'no-such-net' },
    { ...good, id: 'merged', net: 'cxc' },
    { ...good, id: 'twice', net: good.net },
    { ...good, id: 'negbw', net: other, bw: -100 },
    { ...good, id: 'nanrate', net: other, rate: 'lots' },
    { ...good, id: 'nocity', net: other, city: 'atlantis' },
    { ...good, id: 'nonet', net: undefined },
  ];
  s.biz.push(...bad);
  s.offers.push({ ...off, id: 'offer-unknown', net: 'nope' }, { ...off, id: 'offer-of-customer', net: good.net });
  s.merged = { cxc: 365 };
  const keep = ev => J(ev, "[S.biz.filter(b=>b.type!=='tcust').map(b=>b.id),S.offers.filter(o=>o.type!=='tcust').map(o=>o.id),S.links.length,Object.keys(S.pops),S.transit.length,S.tx.cut]");
  const want = keep(ev);
  reload(ev, s);
  assert.deepEqual(J(ev, "S.biz.filter(b=>b.type==='tcust').map(b=>b.id)"), [good.id], 'only the good customer is left');
  assert.deepEqual(J(ev, "S.offers.filter(o=>o.type==='tcust').map(o=>o.id)"), s.offers.filter(o => o.type === 'tcust' && !o.id.startsWith('offer-')).map(o => o.id), 'and the good prospects');
  assert.deepEqual(keep(ev), want, 'nothing else is lost');
  // The same entries in a classic game, or in a Wholesale game that became a Hyperscaler, are dropped altogether.
  for (const f of [x => { x.rules.mods = []; }, x => { x.charter = 'hyper'; }]) {
    const c = saved(ev); f(c);
    reload(ev, c);
    assert.equal(ev("S.biz.concat(S.offers).some(b=>b.type==='tcust')"), false);
    assert.ok(ev("S.biz.some(b=>b.id==='dia1')"), 'the other customer stays');
  }
  assert.deepEqual(errors, []);
});
})();

// ─── the lists ───────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const WHOLE = "beginGame('W','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();closeModal();" +
  "S.cash=1e9;S.lvl=2;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;S.pops.fra.rgen=3;" +
  "ACT.buyTransit({city:'fra',net:'cog',tier:3});ACT.buyTransit({city:'fra',net:'lvl',tier:3});compute();S.tx.cut=3;S.offers=[];for(const n of txCands().flat()){S.tx.po=-1;txDecide(n,S.day);};" +
  "ACT.accept({id:S.offers.find(o=>o.type==='tcust').id});compute()";

test('a transit customer shows in the customer lists under its name, links to its network, whose panel and agent read say since when', t => {
  const { ev, dom, errors } = load({ agent: true }); t.after(() => dom.window.close());
  ev(WHOLE);
  const b = JSON.parse(ev("JSON.stringify(S.biz.find(b=>b.type==='tcust'))"));
  const name = ev(`NET['${b.net}'].name`), go = `data-act="netFocus" data-args='{"id":"${b.net}"}'`;
  assert.equal(b.name, name, 'named as the network');
  // The dashboard's customers and the city panel's customers: the row, and a button to the network.
  for (const html of [ev('custSection()'), ev("UI.tab='cust';cityPanel('fra')")]) {
    assert.ok(html.includes(name), 'listed by name');
    assert.ok(html.includes(go) || html.includes(`data-act="netFocus" data-args="${JSON.stringify({ id: b.net }).replace(/"/g, '&quot;')}"`), 'with the way to its panel');
  }
  // The network's own panel says it is your customer and since when; a network that is not says nothing of the kind.
  ev(`ACT.netFocus({id:'${b.net}'})`);
  const since = ev(`tr('transit_market.your_transit_customer_since',{date:dateStr(${b.since})})`);
  assert.ok(ev('netsTab()').includes(since));
  const peer = ev(`NETS.find(n=>!txCust(n.id)&&n.type==='eye').id`);
  ev(`ACT.netFocus({id:'${peer}'})`);
  assert.ok(!ev('netsTab()').includes(ev("tr('transit_market.your_customer')")));
  // The agent's network read.
  const r = JSON.parse(ev(`JSON.stringify(TUBES.call('network',{network:'${b.net}'}))`));
  const you = (r.result || r).you;
  assert.ok(you.transitCustomer, 'the read says it is a customer');
  assert.equal(you.transitCustomer.since, ev(`dateStr(${b.since})`));
  assert.equal(you.transitCustomer.gbps, b.bw);
  const r2 = JSON.parse(ev(`JSON.stringify(TUBES.call('network',{network:'${peer}'}))`));
  assert.equal((r2.result || r2).you.transitCustomer, undefined);
  assert.deepEqual(errors, []);
});

test('a network panel gives no peering advice the policy refuses: none for a customer, no route server for a refused network', t => {
  const { ev, dom, errors } = load(); t.after(() => dom.window.close());
  ev(WHOLE + ";ACT.buyIx({city:'fra',tier:0,signed:true});compute()");
  const cu = ev("S.biz.find(b=>b.type==='tcust').net");
  assert.equal(ev(`offTransitHint('${cu}')`), ev("tr('sold_out.they_buy_transit_from_you')"));
  ev(`UI.netFocus='${cu}'`);
  assert.ok(!ev(`netMore(NET['${cu}'],netWhereIdx(),true,false)`).includes(ev("tr('meet_a_network.where_to_meet_them')")), 'no places to meet a customer');
  // An open network on your exchange that buys transit: the route server under Open, a PNI once Closed refuses its session.
  const id = ev("NETS.find(n=>n.pol==='open'&&n.up&&n.up.length&&!txCust(n.id)&&!n.tail&&n.pops.includes('fra')&&ixMembers('fra').includes(n.id)).id");
  const rs = ev(`offTransitHint('${id}')`);
  assert.ok(rs.includes(ev("ixName('fra')")), 'under Open: the route server');
  ev("S.ppol='closed';compute()");
  assert.equal(ev(`txRefuses('${id}')`), true);
  assert.ok(!ev(`offTransitHint('${id}')`).includes(ev("ixName('fra')")), 'under Closed: not the exchange');
  // A classic game keeps its advice.
  ev("S.rules.mods=[];compute()");
  assert.equal(ev(`offTransitHint('${id}')`), rs);
  assert.deepEqual(errors, []);
});
})();
