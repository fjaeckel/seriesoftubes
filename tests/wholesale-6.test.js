// Wholesale: seeing the market. The city panel's selling lines.
// One block per area, each in a function of its own so their names never clash.

// ─── city panel ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const GAME = mods => `beginGame('W','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();` +
  "S.cash=1e9;S.lvl=2;S.nextFail=S.nextEvent=1e9;ACT.buyTransit({city:'fra',net:'cog',tier:1});compute()";

test('the city panel counts who could buy here, and a new peer stops counting at once; a classic game shows nothing', t => {
  const h = load(); t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  ev(GAME(['wholesale']));
  const ids = () => JSON.parse(ev("JSON.stringify(txBuyers('fra').map(n=>n.id))"));
  assert.ok(ids().includes('rsh'), 'a small network in Frankfurt that pays an upstream could buy');
  assert.ok(ev("txCitySec('fra',S.pops.fra).length>0") && ev("txCitySec('ams',null).length>0"), 'with and without a POP');
  // Peering is an action the same day: the panel's cached list must follow it.
  ev("ACT.buyIx({city:'fra',tier:0,signed:true});ACT.peer({city:'fra',net:'rsh'});compute()");
  assert.equal(ids().includes('rsh'), false, 'a peer reaches you for free');
  const c = load(); t.after(() => c.dom.window.close());
  c.ev(GAME([]));
  assert.equal(c.ev("txCitySec('fra',S.pops.fra)+txCitySec('ams',null)"), '');
  assert.deepEqual(errors.concat(c.errors), []);
});
})();
