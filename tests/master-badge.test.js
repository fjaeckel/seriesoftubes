const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const MODS = ['autarky', 'lifeline', 'outcast', 'perseverance'];
const start = (ev, home, mods) => ev(`beginGame('Master','${home}',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip()`);
const earned = ev => ev("S.won=true;checkBadges();(S.ach||{}).master!==undefined");

test('Master of the Internet: Tier 1 from Sydney with all four named modes on', () => {
  const { ev, errors } = load();
  assert.equal(ev("BADGES.find(b=>b.id==='master').r"), 'l', 'legendary');
  start(ev, 'syd', MODS);
  assert.equal(ev("(S.ach||{}).master"), undefined, 'not before Tier 1');
  assert.equal(earned(ev), true);
  assert.deepEqual(errors, []);
});

test('Master of the Internet needs Sydney and every one of the four modes', () => {
  const { ev, errors } = load();
  start(ev, 'fra', MODS);
  assert.equal(earned(ev), false, 'another home city');
  for (const off of MODS) {
    start(ev, 'syd', MODS.filter(m => m !== off));
    assert.equal(earned(ev), false, `without ${off}`);
  }
  start(ev, 'syd', []);
  assert.equal(earned(ev), false, 'a plain game');
  assert.deepEqual(errors, []);
});
