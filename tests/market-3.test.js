// Wholesale: sellers fight back. A seller that loses customers
// to you in a city cuts its price there; the street price and your quotes follow, and the cut eases when you stop winning.

// ─── price cuts ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// A Wholesale game in Frankfurt at customer level 2, buying transit from two Tier 1s, so it reaches everything.
const WHOLE = "beginGame('W','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();closeModal();";
const SETUP = "S.cash=1e9;S.lvl=2;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;" +
  "ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyTransit({city:'fra',net:'lvl',tier:1});S.offers=[];compute()";
const game = t => { const h = load(); t.after(() => h.dom.window.close()); h.ev(WHOLE + SETUP); return h; };
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
// A seller you buy transit from in Frankfurt, and the networks there that buy from it and could buy from you.
const rivals = ev => J(ev, "(()=>{const s=S.transit.map(t=>t.net).find(s=>NETS.filter(n=>txKind(n)&&txUpAt(n,'fra')===s).length>1);" +
  "return [s,NETS.filter(n=>txKind(n)&&txUpAt(n,'fra')===s).map(n=>n.id)];})()");
// A prospect made by hand (who becomes one is another suite's business) and signed as a player would.
const sign = (ev, id) => ev(`S.offers.push({id:'tx_${id}',city:'fra',city2:null,name:NET['${id}'].name,type:'tcust',net:'${id}',bw:10,rate:txC(txQuote('fra',10,'${id}')),mk:mkt(),reqs:[],exp:S.day+40});
  ACT.accept({id:'tx_${id}'});compute()`);
const cut = (ev, s) => ev(`(S.tx.war['${s}|fra']||{p:0}).p`);
const prices = ev => J(ev, 'txPx().p');

test('a seller that loses two customers to you in a city within a year cuts its price there, and only there', t => {
  const { ev, errors } = game(t);
  const [s, [a, b]] = rivals(ev), step = ev('TX_WAR_STEP');
  const p0 = prices(ev), q0 = ev("txQuote('fra',100,null)"), s0 = ev(`txSeller('${s}','fra',100)`);
  const mine = () => J(ev, `[transitMo(S.transit.find(t=>t.net==='${s}'),50),fedCeil('fra'),transitPerG(NET['${s}'],'fra',false)]`), m0 = mine();
  sign(ev, a);
  assert.equal(ev(`!!txCust('${a}')`), true, 'signed');
  assert.equal(cut(ev, s), 0, 'one loss: no cut yet');
  assert.deepEqual(prices(ev), p0);
  sign(ev, b);
  assert.equal(cut(ev, s), step, 'two losses: one step');
  const p1 = prices(ev);
  assert.ok(Math.abs(p1.fra - p0.fra * (1 - step)) < 1e-9, 'the street price there follows the cut');
  assert.ok(ev("txQuote('fra',100,null)") < q0, 'and so do your quotes');
  assert.ok(ev(`txSeller('${s}','fra',100)`) < Math.min(s0, ev("txPx().q.fra[0]*txSize(100)")), 'the seller goes under the cheapest there');
  for (const c of Object.keys(p0)) if (c !== 'fra') assert.equal(p1[c], p0[c], `${c} is untouched`);
  assert.deepEqual(mine(), m0, 'your own transit bill, the price list and the Multimode ceiling are unchanged');
  const said = ev('S.log[0].t');
  assert.ok(said.includes(ev(`NET['${s}'].name`)) && said.includes(ev('CITY.fra.name')) && said.includes(`${step * 100}%`), 'the log names the seller, the city and the cut');
  assert.deepEqual(errors, []);
});

test('a cut stops at the largest, holds while the seller keeps losing, and eases a step a year once it stops', t => {
  const { ev, errors } = game(t);
  const [s, [a]] = rivals(ev), step = ev('TX_WAR_STEP'), max = ev('TX_WAR_MAX'), p0 = prices(ev).fra;
  const year = () => ev('S.day+=TX_WAR_HOLD;txDay(S.day)'), near = (x, y, m) => assert.ok(Math.abs(x - y) < 1e-9, m);
  for (let i = 0; i < 12; i++) ev(`txLoss('${a}','fra')`);
  assert.equal(cut(ev, s), max, 'a dozen losses: the largest cut and no deeper');
  near(prices(ev).fra, p0 * (1 - max));
  // Still fighting: a loss eleven months later restarts the year.
  ev(`S.day+=330;txDay(S.day);txLoss('${a}','fra');S.day+=330;txDay(S.day)`);
  assert.equal(cut(ev, s), max, 'less than a year after its last loss it holds');
  ev('S.day+=TX_WAR_HOLD-330;txDay(S.day)');
  near(cut(ev, s), max - step, 'a quiet year: one step back');
  assert.ok(prices(ev).fra > p0 * (1 - max) && prices(ev).fra < p0, 'the street price recovers a little');
  assert.ok(ev('S.log[0].t').includes(ev(`NET['${s}'].name`)), 'and the log says so');
  // One loss in the meantime counts towards the next cut and stops the easing, then peace takes the rest.
  ev(`txLoss('${a}','fra')`);
  near(cut(ev, s), max - step, 'one more loss alone cuts no deeper');
  for (let i = 0; i < 4; i++) year();
  assert.equal(ev(`S.tx.war['${s}|fra']`), undefined, 'eased to nothing: no entry');
  near(prices(ev).fra, p0, 'and the street price is back');
  // A single loss is forgotten after a year.
  ev(`txLoss('${a}','fra')`); year(); ev(`txLoss('${a}','fra')`);
  assert.equal(cut(ev, s), 0, 'two losses more than a year apart are no fight');
  assert.deepEqual(errors, []);
});

test('a running cut survives saving and loading, with its street price', t => {
  const { ev, errors } = game(t);
  const [s, [a]] = rivals(ev);
  ev(`for(let i=0;i<4;i++)txLoss('${a}','fra')`);
  const war = J(ev, 'S.tx.war'), p = prices(ev).fra;
  assert.equal(war[`${s}|fra`].p, 2 * ev('TX_WAR_STEP'));
  ev(`S=migrate(JSON.parse(${lit(JSON.stringify(J(ev, 'packSave(S)')))}));compute()`);
  assert.deepEqual(J(ev, 'S.tx.war'), war);
  assert.equal(prices(ev).fra, p);
  assert.deepEqual(errors, []);
});

test('a network that leaves and signs again within a year is no new loss for its seller, even after a reload; a year on it is', t => {
  const { ev, errors } = game(t);
  const [s, [a]] = rivals(ev);
  const n = () => ev(`(S.tx.war['${s}|fra']||{n:0}).n`);
  const leave = () => ev(`(()=>{const b=txCust('${a}');ACT.dropBiz({id:b.id});ACT.dropBiz({id:b.id});})()`);
  sign(ev, a);
  assert.equal(n(), 1, 'its first signing is a loss');
  leave();
  assert.equal(ev(`!!txCust('${a}')`), false, 'it left');
  ev(`S=migrate(JSON.parse(${lit(JSON.stringify(J(ev, 'packSave(S)')))}));S.day+=200;compute()`);
  sign(ev, a);
  assert.equal(n(), 1, 'back within a year: no new loss');
  leave(); ev('S.day+=TX_WAR_HOLD;compute()'); sign(ev, a);
  assert.equal(n(), 2, 'a year after its last signing it counts again');
  assert.deepEqual(errors, []);
});

test("the sellers' prices are kept for a game, and worked out again for another price level or another game", t => {
  const { ev, errors } = game(t);
  const q = () => J(ev, 'txPx().q'), fresh = () => J(ev, 'txSellers(S.priceMul)');
  const q0 = q();
  ev('for(let i=0;i<3;i++)dayTick()');
  assert.deepEqual(q(), q0, 'days on');
  assert.deepEqual(q0, fresh());
  ev('S.priceMul=1.3;txPx(true)');
  assert.ok(q().fra[0] > q0.fra[0] * 1.29, 'a dearer world');
  assert.deepEqual(q(), fresh());
  ev(WHOLE + SETUP);
  assert.deepEqual(q(), q0, 'a new game starts over');
  assert.deepEqual(errors, []);
});

test('the city panel and Transit Authority say who cut, and a classic game has none of it', t => {
  const { ev, errors } = game(t);
  const [s, [a]] = rivals(ev), name = ev(`NET['${s}'].name`), q = "document.querySelector('#modalCard .ta-war [data-act=taGo]')";
  ev("ACT.taOpen({t:'home'})");
  assert.equal(ev(`${q}===null`), true, 'no cut, no section');
  assert.ok(!ev("txCitySec('fra',S.pops.fra)").includes(name));
  ev(`closeModal();txLoss('${a}','fra');txLoss('${a}','fra')`);
  assert.ok(ev("txCitySec('fra',S.pops.fra)").includes(name), "the city's Transit tab names the seller");
  assert.ok(!ev("txCitySec('ams',null)").includes(name), 'another city does not');
  ev("ACT.taOpen({t:'home'})");
  assert.ok(ev("document.querySelector('#modalCard .ta-war').textContent").includes(name), 'so does the market window');
  ev(`${q}.click()`);
  assert.deepEqual(J(ev, 'UI.sel'), { type: 'city', id: 'fra' }, '"go there" opens the city');
  // Classic: no loss is counted and nothing is shown.
  ev("beginGame('C','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();closeModal();" + SETUP + `;txLoss('${a}','fra');txLoss('${a}','fra');txWarDay(S.day+999)`);
  assert.deepEqual(J(ev, '[txOn(),S.tx.war,txCitySec("fra",S.pops.fra)]'), [false, {}, '']);
  assert.deepEqual(errors, []);
});
})();
