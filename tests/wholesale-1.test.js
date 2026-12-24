// Wholesale: named networks buy transit from the player.

// ─── the option ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const start = (ev, mods = ['wholesale']) => ev(`beginGame('Wholesale','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip()`);

test('a Wholesale game is on until it picks the Hyperscaler charter, which switches it off', () => {
  const { ev, errors } = load();
  start(ev);
  assert.equal(ev('txOn()'), true);
  ev("ACT.charter({k:'hyper'})");
  assert.equal(ev('hyper()'), true);
  assert.equal(ev("modeOn('wholesale')"), true, 'the option stays locked in the save');
  assert.equal(ev('txOn()'), false, 'a cloud sells no transit (M7)');
  assert.deepEqual(errors, []);
});

test('a classic game and an old save are not Wholesale games', () => {
  const { ev, errors } = load();
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip()");
  assert.equal(ev('txOn()'), false);
  const old = JSON.parse(ev('JSON.stringify(S)')); delete old.tx; delete old.rules;
  ev(`S=migrate(JSON.parse(${lit(JSON.stringify(old))}))`);
  assert.equal(ev('txOn()'), false);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.rules.mods)')), []);
  assert.deepEqual(errors, []);
});

test('the wholesale state survives a save without it and one with values out of range', () => {
  const { ev, errors } = load();
  start(ev);
  const def = JSON.parse(ev('JSON.stringify(txNew())'));
  const s = JSON.parse(ev('JSON.stringify(packSave(S))')); delete s.tx;
  ev(`S=migrate(JSON.parse(${lit(JSON.stringify(s))}))`);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.tx)')), def);
  assert.equal(ev('txOn()'), true);
  s.tx = { cut: 9, bar: -4, no: { cog: 400.4, nope: 12, hrt: 'soon', ['__proto__']: 3 } };
  ev(`S=migrate(JSON.parse(${lit(JSON.stringify(s))}))`);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.tx)')), { ...def, cut: 3, bar: 0, no: { cog: 400 } });
  s.tx = 'junk';
  ev(`S=migrate(JSON.parse(${lit(JSON.stringify(s))}))`);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.tx)')), def);
  assert.deepEqual(errors, []);
});
})();

// ─── street price and the wholesale rule ───────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods = ['wholesale']) => ev(`beginGame('Wholesale','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip()`);
const close = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m}: ${a} vs ${b}`);

test("a network's street price is the cheapest transit in its city, at its size, in the market the player buys in", () => {
  const { ev, errors } = load();
  start(ev);
  // What the player could buy per Gbps in a city, from the city panel's own price.
  const cheapest = (c, not) => ev(`Math.min(...NETS.filter(n=>n.id!==${JSON.stringify(not || '')}&&sellsAt(n,'${c}')).map(n=>transitPerG(n,'${c}',premOnlyAt(n,'${c}'))*S.priceMul))`);
  close(ev("txStreet('fra',100,null)"), cheapest('fra'), 'a 100G network pays what the player pays');
  const top = ev("txPx().q.fra[1]");
  close(ev(`txStreet('fra',100,'${top}')`), cheapest('fra', top), 'the cheapest seller buys from the next one');
  assert.ok(ev("txStreet('fra',10,null)") > ev("txStreet('fra',400,null)"), 'a 10G network pays more per Gbps than a 400G one');
  assert.ok(ev("txSize(1)") > ev("txSize(5)") && ev("txSize(5)") > ev("txSize(10)") && ev("txSize(400)") === ev("txSize(1600)"), 'smaller pays more, down to a floor');
  const dear = ev("CITIES.find(C=>!C.off&&regionMult(C.id)>=2&&NETS.some(n=>sellsAt(n,C.id))).id");
  assert.ok(ev(`txStreet('${dear}',10,null)`) > ev("txStreet('fra',10,null)"), 'a dear region is dearer for the same size');
  close(ev('street("fra")'), ev(`txStreet('fra',TX_REF,null)`), "a city's street price is a 10G network's");
  close(ev('txPx().p.fra'), ev('street("fra")'), 'the daily table holds it');
  const p0 = ev('street("fra")');
  ev('S.day=6*365');
  assert.ok(ev('mkt()') < 1, 'the bandwidth market has fallen');
  close(ev('txPx(true).p.fra'), p0, 'and transit with it does not');
  ev('dayTick()');
  assert.equal(ev('TXPX.d'), ev('S.day'), 'the day refreshes the table before anything reads it');
  assert.deepEqual(errors, []);
});

test('a deeper wholesale rule lowers the quoted price, and only a Wholesale game can set one', () => {
  const { ev, errors } = load();
  start(ev);
  const p0 = ev("txQuote('fra',10,null)");
  close(p0, ev("street('fra')"), 'at the street price');
  ev('ACT.txCut({i:2})');
  assert.equal(ev('S.tx.cut'), 2);
  close(ev("txQuote('fra',10,null)"), p0 * 0.8, '20% under');
  for (const i of [4, -1, 1.5, '1']) { ev(`ACT.txCut({i:${JSON.stringify(i)}})`); assert.equal(ev('S.tx.cut'), 2, `refuses ${i}`); }
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();ACT.txCut({i:3})");
  assert.equal(ev('S.tx.cut'), 0, 'a classic game keeps the street price');
  assert.deepEqual(errors, []);
});

test('transit customers are found by network, only in a Wholesale game, and loyalty spans -5% to +25%', () => {
  const { ev, errors } = load();
  start(ev);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(txCusts())')), []);
  ev("S.biz.push({id:uid(),type:'tcust',net:'hrt',name:NET.hrt.name,city:'fra',bw:100,rate:15,mood:80,since:S.day,reqs:[]})");
  assert.equal(ev("txCust('hrt').net"), 'hrt', 'a new customer is seen at once');
  assert.equal(ev('txCusts().length'), 1);
  ev("S.biz=S.biz.filter(b=>b.net!=='hrt')");
  assert.equal(ev("txCust('hrt')"), undefined, 'and gone once it leaves');
  const L = JSON.parse(ev('JSON.stringify(NETS.map(n=>txLoyal(n.id)))'));
  assert.ok(L.every((v) => v >= -0.05 && v <= 0.25) && new Set(L).size > 10, 'a spread of loyalties in range');
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.biz.push({id:uid(),type:'tcust',net:'hrt',city:'fra',bw:100,rate:15})");
  assert.equal(ev("txCusts().length+(txCust('hrt')?1:0)"), 0, 'a classic game has none');
  assert.deepEqual(errors, []);
});
})();
