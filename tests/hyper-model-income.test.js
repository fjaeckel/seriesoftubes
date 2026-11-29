// #500: a shipped model lifts what users pay by the +f its toast and card promise, no more: inference used to sell at a
// flat rate per user on top of that lift, so a big cloud's income nearly doubled while a model lasted and fell by
// $20M+ overnight when it ran out. Now the lift fades over the model's last HS_BOOST_FADE days, with a notice when it
// starts, and a flop is a dent in what users pay.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function cloud(t) {
  const h = load({ seed: 7 });
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});ACT.charter({k:'hyper'});HS_ZC.s=S;for(const k of ['DE','FR'])HS_ZC.m.set(k,[[ccInfo(k).main,1]]);S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;" +
    "ACT.buildPop({city:'par'});for(const c in S.pops)S.pops[c].rgen=RG_TOP;ACT.buyTransit({city:S.home,net:'cog',tier:3});ACT.buyTransit({city:'par',net:'cog',tier:3});" +
    "S.hs.rg.par={t:0,ready:0,mw:5};S.hs.cc.DE={d:300,since:0};S.hs.cc.FR={d:300,since:0};S.day=1000;compute()");
  return h;
}
const users = (ev) => ev('R.hs.urev'), total = (ev) => ev('R.rev.eyeballs');
const close = (a, b, msg) => assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), `${msg}: ${a} vs ${b}`);

test('#500 a model adds exactly the +f it promises, from what users pay', (t) => {
  const { ev, errors } = cloud(t);
  const base = total(ev), u = users(ev);
  assert.ok(u > 0 && ev('R.hs.ai') === 0);
  ev('S.hs.ai=1;S.hs.boost={until:S.day+180,f:0.35};compute()');
  close(ev('R.hs.urev'), u, 'what users pay themselves is unchanged');
  close(ev('R.hs.ai'), 0.35 * u, 'inference is +35% of it');
  close(total(ev), base + 0.35 * u, 'and nothing more on top');
  // A cloud whose users pay less (a busy country, stale data) sells less inference too: it follows what they pay.
  ev('S.hs.cc.DE.d=0;S.hs.cc.FR.d=0;compute()');
  assert.equal(ev('R.hs.ai'), 0, 'no users, no inference');
  assert.deepEqual(errors, []);
});

test('#500 the lift fades over the model\'s last 30 days, with a notice when it starts, instead of ending overnight', (t) => {
  const { ev, errors } = cloud(t);
  const u = users(ev);
  ev('S.hs.ai=1;S.hs.boost={until:S.day+60,f:0.4};S.log=[];hsTrafficDay(S.day);compute()');
  close(ev('R.hs.ai'), 0.4 * u, 'full lift with 60 days left');
  assert.doesNotMatch(ev('JSON.stringify(S.log)'), /getting old/);
  ev('S.day=S.hs.boost.until-30;hsTrafficDay(S.day);compute()');
  close(ev('R.hs.ai'), 0.4 * u, 'still full on the day the fade starts');
  assert.match(ev('JSON.stringify(S.log)'), /Your model is getting old/, 'the player hears about it');
  const date = ev('dateStr(S.hs.boost.until)');
  assert.ok(ev('JSON.stringify(S.log)').includes(date), 'with the day it is gone');
  ev('S.day=S.hs.boost.until-15;compute()');
  close(ev('R.hs.ai'), 0.2 * u, 'half way: half the lift');
  assert.ok(ev("cxMul('grow','DE')") > 1 && ev("cxMul('grow','DE')") < 1.8, 'growth fades with it');
  ev('S.day=S.hs.boost.until-1;compute()');
  assert.ok(ev('R.hs.ai') < 0.02 * u, 'almost nothing on the last day');
  ev('S.day=S.hs.boost.until;hsTrafficDay(S.day);compute()');
  assert.equal(ev('R.hs.ai'), 0);
  assert.equal(ev('S.hs.boost.until'), 0);
  assert.deepEqual(errors, []);
});

test('#500 a flop dents what users pay, and sells no inference', (t) => {
  const { ev, errors } = cloud(t);
  const u = users(ev);
  ev('S.hs.boost={until:S.day+30,f:-0.1};compute()');
  assert.equal(ev('R.hs.ai'), 0);
  close(ev('R.hs.urev'), 0.9 * u, 'users pay 10% less');
  ev('S.hs.boost.until=S.day+15;compute()');
  close(ev('R.hs.urev'), 0.95 * u, 'and the dent heals as the headline is forgotten');
  assert.deepEqual(errors, []);
});

test('#500 a model that shipped in an old save keeps its date and lift', (t) => {
  const { ev, errors } = cloud(t);
  ev('S.hs.ai=2;S.hs.boost={until:S.day+100,f:0.25};S=migrate(JSON.parse(JSON.stringify(S)));compute()');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.hs.boost)')), { until: ev('S.day') + 100, f: 0.25 });
  close(ev('R.hs.ai'), 0.25 * users(ev), 'inference from the old model');
  assert.deepEqual(errors, []);
});
