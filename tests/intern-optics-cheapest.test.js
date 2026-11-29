// #509: told "most Gbps per dollar", the intern adds the optic that is cheapest per Gbps on that fiber, even when the
// fiber already carries another kind. A spare on the shelf is cheapest of all; on a long span the 800G drops to 400G.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit: js } = require('../scripts/lib/js-literal');

const BASE = "ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;S.lvl=4;S.nextFail=S.nextEvent=1e9;UI.speed=0;S.rules=makeRules('freeze');" +
  "ACT.launchBB({city:'fra'});S.pops.fra.rgen=2;ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buildPop({city:'ams'});S.pops.ams.rgen=2;compute();" +
  "ACT.opsHire({id:'kevin'});S.ops.floor=0;closeModal()";
// A fiber Frankfurt–Amsterdam lit with `ch`, `km` long, running at `hot` of what it carries.
function game(t, { ch = ['zr4'], km = 450, hot = 0.95, sys = 'lite', p = {}, cap, pre = '' } = {}) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(BASE);
  h.ev(`${pre}S.links.push({id:'f',a:'fra',b:'ams',kind:'df',sys:${js(sys)},ch:${js(ch)},km:${km},sub:false,ready:0,cut:0,mo:1,trench:'f'});compute();R.load.f=dfCap(S.links.at(-1))*${hot}`);
  h.ev(`S.ops.on.optics=true;S.ops.p.optics=${js(p)};${cap === undefined ? '' : `S.ops.cap.optics=${cap};`}opsDay(S.day)`);
  return h;
}
const lit = (ev) => JSON.parse(ev("JSON.stringify(S.links.find(l=>l.id==='f').ch)"));

test('#509 hot fiber lit with 400G gets the 800G, the most Gbps per dollar', (t) => {
  const { ev, errors } = game(t);
  assert.ok(ev("optG('zr8',S.links.at(-1))/optCost('zr8')>optG('zr4',S.links.at(-1))/optCost('zr4')"), 'the 800G is cheaper per Gbps here');
  assert.deepEqual(lit(ev), ['zr4', 'zr8']);
  assert.deepEqual(errors, []);
});

test('#509 a spare on the shelf is cheaper than buying new', (t) => {
  const { ev, errors } = game(t, { pre: 'S.spares={zr4:1};' });
  assert.deepEqual(lit(ev), ['zr4', 'zr4']);
  assert.equal(ev('S.spares.zr4'), 0);
  assert.deepEqual(errors, []);
});

test('#509 on a span where the 800G only runs at 400G, more 400G', (t) => {
  const { ev, errors } = game(t, { km: 1200 });
  assert.equal(ev("optG('zr8',S.links.at(-1))"), 400);
  assert.deepEqual(lit(ev), ['zr4', 'zr4']);
  assert.deepEqual(errors, []);
});

test('#509 the cheapest per Gbps it can afford: under the budget for an 800G, a 400G', (t) => {
  const { ev, errors } = game(t, { cap: 50000, pre: 'S.ops.spent.optics=35000;' });
  assert.deepEqual(lit(ev), ['zr4', 'zr4']);
  assert.deepEqual(errors, []);
});

test('#509 told to go big, lit fiber still gets more of what is lit (#262)', (t) => {
  const { ev, errors } = game(t, { p: { pick: 'big' } });
  assert.deepEqual(lit(ev), ['zr4', 'zr4']);
  assert.deepEqual(errors, []);
});
