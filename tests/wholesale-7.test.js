// Wholesale: a transit customer's life after signing. Signing ends its exchange sessions, and at the end of its term
// it leaves to peer. Renewal prices, haggles and the other departures are in tests/market-4.test.js.

// ─── end of a term ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A Wholesale game in Frankfurt at customer level 2 with transit from two Tier 1s; ix: also a port on AMS-IX with its
// route server, from a POP in Amsterdam.
const game = (t, ix) => {
  const h = load(); t.after(() => h.dom.window.close());
  h.ev(`beginGame('W','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();closeModal();
    S.cash=1e9;S.lvl=2;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;S.pops.fra.rgen=3;
    ACT.buyTransit({city:'fra',net:'cog',tier:3});ACT.buyTransit({city:'fra',net:'lvl',tier:3});
    ${ix ? "ACT.buildPop({city:'ams'});S.pops.ams.rgen=3;ACT.buyIx({city:'ams',tier:1});ACT.rs({city:'ams'});" : ''}S.offers=[];compute()`);
  assert.equal(h.ev('txOn()'), true);
  return h;
};
// A prospect for network id at today's price, accepted the way the player does it; returns the customer.
const sign = (ev, id, city) => {
  ev(`S.offers.push({id:'tx_${id}',city:'${city}',city2:null,name:NET['${id}'].name,type:'tcust',net:'${id}',bw:10,rate:txC(txQuote('${city}',10,'${id}')),mk:mkt(),reqs:[],exp:S.day+40});
    ACT.accept({id:'tx_${id}'});compute()`);
  return JSON.parse(ev(`JSON.stringify(txCust('${id}')||null)`));
};
// Its term ends today.
const end = (ev, id) => ev(`(()=>{const b=txCust('${id}');S.day=b.te;clDay(S.day);})()`);
const lost = (ev, why) => ev(`S.cl.mo.reduce((a,e)=>a+(e.lost['${why}']||0),0)`);

test('signing ends the network\'s exchange sessions and keeps its requests; at the end of the term it leaves to peer and gets them back', t => {
  const { ev, errors } = game(t, true);
  // An open AMS-IX member that buys transit, with a session of its own.
  const id = ev("ixMembers('ams').find(id=>{const n=NET[id];return n.up&&n.up.length&&(n.type==='eye'||n.type==='t2')&&n.pol==='open'&&!txWall(n);})");
  ev(`S.peers['${id}@ams']=true;compute()`);
  assert.ok(ev(`ixSessions('ams').has('${id}')`), 'it peers before');
  const b = sign(ev, id, 'ams');
  assert.ok(b && b.net === id, 'signed');
  assert.equal(ev(`ixSessions('ams').has('${id}')`), false, 'no session while it is a customer');
  assert.equal(ev(`S.peers['${id}@ams']`), true, 'its request is kept');
  // Mid-term nothing changes, even under Open.
  ev(`for(let d=S.day;d<txCust('${id}').te-1;d+=30)clDay(d)`);
  assert.ok(ev(`!!txCust('${id}')`), 'still a customer mid-term');
  end(ev, id);
  assert.equal(ev(`!!txCust('${id}')`), false, 'gone at the end of the term');
  assert.equal(lost(ev, 'peer'), 1, 'and it says it peers instead');
  assert.ok(ev(`ixSessions('ams').has('${id}')`), 'the session it had is back');
  assert.deepEqual(errors, []);
});

test('the policy preview counts as possible buyers exactly the networks the weekly round could then offer', t => {
  const { ev, errors } = game(t, true);
  ev('S.tx.cut=3');
  for (const [p, bar] of [['selective', 0], ['closed', 0]]) {
    const q0 = JSON.parse(ev('JSON.stringify(txQual().map(x=>x.n.id))'));
    const v = JSON.parse(ev(`JSON.stringify(txPolPreview('${p}',${bar}))`));
    ev(`ACT.peerPol({p:'${p}',bar:${bar},ok:1});compute()`);
    const add = JSON.parse(ev('JSON.stringify(txQual().map(x=>x.n.id))')).filter(id => !q0.includes(id));
    assert.ok(v.buy >= 1, `${p}: someone may buy`);
    assert.equal(v.buy, add.length, `${p}: the ones that now qualify`);
  }
  assert.deepEqual(errors, []);
});
test('a transit customer that merges into another network ends with its brand, and so does an open prospect', t => {
  const { ev, errors } = game(t, false);
  ev(`S.biz.push(clSign(Object.assign(offerCustomer({id:'tc_cxc',city:'fra',name:NET.cxc.name,type:'tcust',bw:10,rate:20}),{net:'cxc'})));
    S.offers.push({id:'tx_ftr',city:'fra',city2:null,name:NET.ftr.name,type:'tcust',net:'ftr',bw:10,rate:20,mk:mkt(),reqs:[],exp:9999})`);
  assert.ok(ev("!!txCust('cxc')"));
  ev('mergerDay(365)');
  assert.equal(ev("!!txCust('cxc')"), false, 'the customer is gone in the running game');
  assert.equal(lost(ev, 'acq'), 1, 'counted as acquired');
  ev('mergerDay(730)');
  assert.equal(ev("S.offers.some(o=>o.net==='ftr')"), false, 'the prospect is gone');
  assert.deepEqual(errors, []);
});
})();
