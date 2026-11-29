const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Perseverance','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9`);
const cut = ev => ev("addInc({type:'cut',ref:'x',until:S.day+5,msg:'Snip',cost:5000,fix:'Rush it'});const i=S.inc[S.inc.length-1];i.id");

test('Perseverance: outages carry no rush repair, and the intern has no repair order', () => {
  const { ev, errors } = load();
  start(ev, ['perseverance']);
  const id = cut(ev);
  assert.equal(ev(`S.inc.find(i=>i.id===${JSON.stringify(id)}).cost`), 0, 'no price on the repair');
  const cash = ev('S.cash');
  ev(`S.inc.find(i=>i.id===${JSON.stringify(id)}).cost=5000;ACT.fixInc({id:${JSON.stringify(id)}})`);
  assert.equal(ev('S.cash'), cash, 'a direct fixInc is refused');
  assert.equal(ev("opsCtl('repair')"), false);
  assert.equal(ev("opsUse('repair')"), false, 'the order neither shows nor runs');

  start(ev, []);
  const id2 = cut(ev);
  assert.equal(ev(`S.inc.find(i=>i.id===${JSON.stringify(id2)}).cost`), 5000, 'other games keep the rush repair');
  assert.equal(ev("opsUse('repair')"), true);
  assert.deepEqual(errors, []);
});

test('Perseverance: the chaos monkey cannot be sent home with a banana', () => {
  const { ev, errors } = load();
  const monkey = "S.monkey.on=1;S.monkey.start=S.day;S.monkey.until=S.day+60;S.monkey.n=0;S.monkey.hurt=0";
  start(ev, ['perseverance']);
  ev(monkey);
  assert.equal(ev('mkOn()'), true);
  assert.equal(ev("mkCard().includes('mkBanana')"), false, 'no banana button on the card');
  const cash = ev('S.cash');
  ev('ACT.mkBanana({})');
  assert.equal(ev('S.cash'), cash);
  assert.equal(ev('mkOn()'), true, 'the monkey stays');

  start(ev, []);
  ev(monkey);
  assert.equal(ev("mkCard().includes('mkBanana')"), true);
  ev('ACT.mkBanana({})');
  assert.equal(ev('mkOn()'), false, 'a banana still works elsewhere');
  assert.deepEqual(errors, []);
});
