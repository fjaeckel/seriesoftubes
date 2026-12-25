const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// ─── Wholesale: a transit customer's port and its bill ───
(() => {
  // A Wholesale game in Frankfurt with one transit port and no peering: kzt (Kazakh carrier, in Frankfurt) and its cone
  // (kcl, kgt, onk) are reached only over transit until kzt signs.
  const start = (ev, tier = 1) => ev(`beginGame('Wholesaler','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();
    S.cash=1e12;S.lvl=LEVELS.length;S.nextFail=S.nextEvent=1e9;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:${tier}});compute()`);
  const sign = (ev, bw, rate) => ev(`S.biz.push(Object.assign(offerCustomer({id:'tc1',city:'fra',name:NET.kzt.name,type:'tcust',bw:${bw},rate:${rate}}),{net:'kzt'}));compute()`);
  const viaTransit = (ev, id) => ev(`S.transit.reduce((a,t)=>a+((R.tNet[t.id]||{})['${id}']||0),0)`);

  test('a transit customer and its cone are reached on its port, not over transit', () => {
    const { ev, errors } = load();
    start(ev);
    assert.equal(ev('txOn()'), true);
    const cone = JSON.parse(ev("JSON.stringify(DOWN.kzt)"));
    assert.ok(cone.length > 0, 'kzt has customers of its own');
    for (const id of ['kzt', ...cone]) assert.ok(viaTransit(ev, id) > 0, `${id} leaves over transit before`);
    const before = JSON.parse(ev('JSON.stringify({served:R.served,sessions:R.sessions,pni:R.cost.pni})'));
    sign(ev, 10, 20);
    assert.ok(ev("R.usePni['tx:tc1']") > 0, 'the customer port carries traffic');
    assert.ok(ev('R.netEg.kzt.p') > 0);
    for (const id of ['kzt', ...cone]) {
      assert.equal(viaTransit(ev, id), 0, `${id}: nothing on the transit bill`);
      assert.equal(ev(`!!R.nt.${id}`), true, `${id} is reached without transit`);
    }
    assert.equal(ev('R.sessions'), before.sessions, 'no peering session');
    assert.equal(ev('R.cost.pni'), before.pni, 'no PNI bill');
    // The customer's own 10 Gbps is carried and served.
    assert.ok(ev('R.served') - before.served > 9, 'served traffic rises by what it buys');
    // The trace names the port, for the customer and for a network behind it.
    const t1 = ev("traceroute('fra',{net:'kzt'})"), lab = ev("tr('fedplay.ex_customer',{net:NET.kzt.name})");
    assert.ok(t1.why.includes(lab), 'the exit is the customer port');
    assert.equal(t1.why.includes(ev("tr('common.prefer')")), false, 'not a Prefer the player set');
    const t2 = ev(`traceroute('fra',{net:'${cone[0]}'})`);
    assert.ok(t2.why.includes(lab));
    assert.deepEqual(JSON.parse(ev(`JSON.stringify(traceroute('fra',{net:'${cone[0]}'}).asPath.slice(0,2))`)), [ev('S.asn'), ev('NET.kzt.asn')], 'through the customer');
    assert.deepEqual(errors, []);
  });

  test('a transit customer pays Gbps times its price when served, less when starved', () => {
    const { ev, errors } = load();
    start(ev);
    let base = ev('R.rev.business');
    sign(ev, 10, 20);
    assert.ok(ev("sfOf(R,'fra')") >= 0.95);
    assert.equal(Math.round(ev('R.rev.business') - base), 200, '10 Gbps × $20');
    // A 10G transit port cannot carry 60 Gbps more: the POP is starved and the customer pays less, and sours.
    const s = load();
    start(s.ev, 0);
    base = s.ev('R.rev.business');
    sign(s.ev, 60, 20);
    assert.ok(s.ev("sfOf(R,'fra')") < 0.95, 'starved');
    assert.ok(s.ev('R.rev.business') - base < 60 * 20, 'pays less');
    s.ev("S.biz.find(b=>b.id==='tc1').since=S.day-30;dayTick()");
    assert.ok(s.ev("S.biz.find(b=>b.id==='tc1').mood") < 100, 'its mood falls');
    assert.deepEqual(errors, []);
    assert.deepEqual(s.errors, []);
  });
})();
