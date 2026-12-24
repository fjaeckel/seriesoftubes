// Wholesale: Transit Authority, the transit market's window (94-dashboard/57-transit-authority.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods = ['wholesale']) => ev(`beginGame('Wholesale','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();compute();UI.left='deals';UI.leftOpen=true;renderAll()`);
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
const entry = "!!document.querySelector('#leftBody [data-act=taOpen]')";
const open = "!$('modal').hidden&&$('modal').className==='ta'";
const click = (ev, sel) => ev(`document.querySelector(${JSON.stringify('#modalCard ' + sel)}).click()`);

test('the window is in the Deals tab of a Wholesale game only, and opens there', () => {
  const { ev, errors } = load();
  start(ev, []);
  assert.equal(ev(entry), false);
  ev('ACT.taOpen({})');
  assert.equal(ev(open), false, 'a classic game has no Transit Authority');
  start(ev);
  assert.equal(ev(entry), true);
  ev("document.querySelector('#leftBody [data-act=taOpen]').click()");
  assert.equal(ev(open), true);
  for (const t of ['cust', 'where', 'home']) { click(ev, `[data-act=taTab][data-args*='"${t}"']`); assert.equal(ev('UI.taTab'), t); assert.equal(ev(open), true); }
  assert.deepEqual(errors, []);
});

test('the rule changes in the window, which redraws with the new quotes', () => {
  const { ev, errors } = load();
  start(ev);
  ev("ACT.taOpen({t:'where'})");
  const before = ev("$('modalCard').innerHTML");
  ev("ACT.taOpen({t:'home'})");
  click(ev, `[data-act=txCut][data-args='{"i":2}']`);
  assert.equal(ev('S.tx.cut'), 2);
  assert.equal(ev(open), true, 'the window stays open');
  assert.equal(ev("document.querySelector('#modalCard [data-act=txCut][aria-pressed=true]').dataset.args"), '{"i":2}');
  ev("ACT.taTab({t:'where'})");
  assert.notEqual(ev("$('modalCard').innerHTML"), before, 'your price in the dearest cities follows the rule');
  assert.deepEqual(errors, []);
});

test('"go there" closes the window and goes to the dearest city without a POP', () => {
  const { ev, errors } = load();
  start(ev);
  ev("ACT.taOpen({t:'where'})");
  const city = J(ev, "JSON.parse(document.querySelector('#modalCard [data-act=taGo]').dataset.args).city");
  const P = J(ev, 'txPx().p');
  assert.equal(ev(`!!S.pops['${city}']`), false);
  assert.ok(J(ev, `CITIES.filter(C=>!S.pops[C.id]&&taSells(C)).every(C=>txPx().p[C.id]<=${P[city]})`), 'the first row is the dearest');
  // Only cities a prospect could come from: none behind a wall, none without a network that could buy.
  const rows = J(ev, "[...document.querySelectorAll('#modalCard [data-act=taGo]')].map(b=>JSON.parse(b.dataset.args).city)");
  assert.deepEqual(J(ev, `${JSON.stringify(rows)}.filter(c=>CITY[c].cn||CITY[c].kr||CITY[c].cc==='KP'||!NETS.some(n=>n.pops.includes(c)&&txCan(n,txFree())))`), [], rows.join());
  assert.ok(J(ev, "CITIES.some(C=>!C.off&&!S.pops[C.id]&&!taSells(C)&&txPx().p[C.id]>" + P[city] + ")"), 'a dearer walled or buyerless city is left out');
  click(ev, '[data-act=taGo]');
  assert.equal(ev(open), false);
  assert.deepEqual(J(ev, 'UI.sel'), { type: 'city', id: city });
  assert.equal(ev(`cam.x===CITY['${city}'].x&&cam.y===CITY['${city}'].y`), true);
  assert.deepEqual(errors, []);
});

test('customers are listed with the cone they bring', () => {
  const { ev, errors } = load();
  start(ev);
  // A network with customers of its own, and one without.
  const [a, b] = J(ev, "[NETS.find(n=>DOWN[n.id].length>1&&n.up&&n.up.length).id,NETS.find(n=>!DOWN[n.id].length&&n.up&&n.up.length).id]");
  ev(`for(const id of ${JSON.stringify([a, b])})S.biz.push(clSign(offerCustomer({id:uid(),city:'fra',city2:null,name:NET[id].name,type:'tcust',net:id,bw:100,rate:12,reqs:[],exp:S.day+30})))`);
  ev("ACT.taOpen({t:'cust'})");
  assert.equal(ev("document.querySelectorAll('#modalCard .ta-c').length"), 2);
  const cone = J(ev, 'taCone(txCusts())');
  assert.equal(cone.n, new Set(J(ev, `[...CONE['${a}'],...CONE['${b}']]`)).size);
  assert.ok(cone.sh > 0 && cone.sh < 1);
  assert.deepEqual(errors, []);
});

test('a policy change that ends sessions asks first, then comes back to the window', () => {
  const { ev, errors } = load();
  start(ev);
  ev("S.cash=1e9;S.lvl=6;ACT.launchBB({city:'fra'});ACT.buildPop({city:'ams'});S.pops.ams.rgen=3;ACT.buyIx({city:'ams',tier:1});ACT.rs({city:'ams'});compute();ACT.taOpen({})");
  const ends = ev("txPolPreview('closed',S.tx.bar).end");
  assert.ok(ends > 0, 'the exchange has sessions to lose');
  click(ev, `[data-act=peerPol][data-args*='"closed"']`);
  assert.equal(ev(open), false, 'the preview asks first');
  assert.equal(ev('ppol()'), 'open');
  ev("document.querySelector('#modalCard [data-act=peerPol]').click()");
  assert.equal(ev('ppol()'), 'closed');
  assert.equal(ev(open), true, 'back in Transit Authority');
  assert.deepEqual(errors, []);
});
