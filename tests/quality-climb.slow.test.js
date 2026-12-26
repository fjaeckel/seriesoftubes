// Levels 17 to 32 can be reached, and none is met on arrival: a careful player climbs the whole ladder from a healthy
// level-13 network (60-features/99-quality-trials.js; the moves are in helpers/quality-climb.page.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');

test('a careful player climbs from level 16 to 32, and no test is met on arrival', () => {
  const { ev, errors } = load();
  ev(fs.readFileSync(path.join(__dirname, 'helpers', 'quality-climb.page.js'), 'utf8'));
  const ref = JSON.parse(ev('JSON.stringify(qxRef())'));
  assert.equal(ref.regions, 6);
  assert.ok(ref.pops >= 80);
  const room = JSON.parse(ev('JSON.stringify(qxRoomRef())'));
  assert.ok(room.srv >= ev('QL_G0'), 'the marks of level 13');
  assert.deepEqual(room.under, [], 'every city served');
  const log = JSON.parse(ev('JSON.stringify(qxClimb())'));
  const kinds = JSON.parse(ev('JSON.stringify(QX_KINDS)'));
  assert.equal(log.length, kinds.length, log.join('\n'));
  log.forEach((line, i) => {
    assert.match(line, new RegExp(`^${16 + i}->${17 + i} ${kinds[i]} arrivalOk=false `), line);
  });
  assert.equal(ev('S.lvl'), 32);
  assert.equal(ev("BADGES.find(b=>b.id==='lv32').ok()"), true);
  assert.deepEqual(errors, []);
});

// The same climb with a year of profit in the bank and normal chaos: every move is paid for, orders take their days, and
// the constellation is bought at its full price (orders take a month: time a move waits earns nothing). Long, so only
// with QX_CLIMB_REAL=1.
test('with real money and normal chaos the climb still reaches level 32', { skip: !process.env.QX_CLIMB_REAL, timeout: 3600000 }, () => {
  const { ev, errors } = load();
  ev(fs.readFileSync(path.join(__dirname, 'helpers', 'quality-climb.page.js'), 'utf8'));
  ev("qxRef();qxRoomRef();S.cash=12*Math.max(0,(R.revMo||0)-(R.costMo||0));S.rules.chaos='normal';window.qxWait=30;window.d0=S.day");
  const log = JSON.parse(ev('JSON.stringify(qxClimb(32,true))'));
  console.log(log.join('\n') + `\n${((ev('S.day') - ev('d0')) / 365).toFixed(1)} years`);
  log.forEach((line) => assert.match(line, /arrivalOk=false /, line));
  assert.equal(ev('S.lvl'), 32, log.join('\n'));
  assert.deepEqual(errors, []);
});
