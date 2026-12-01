// Lambda Bazaar's quick setups (Products tab): the one that matches how the broker sells is the highlighted one, and
// none is when the products were set by hand (#520).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('#520 the highlighted quick setup follows the one chosen', () => {
  const { ev, errors } = load();
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e9;S.lvl=6;S.offers=[];S.biz=[];S.inc=[]");
  ev(`for(const c of ['fra','ams'])if(!S.pops[c])ACT.buildPop({city:c});closeModal();
    S.links.push({id:'f',a:'fra',b:'ams',kind:'df',own:true,sys:'cl',ch:Array(8).fill('tp16'),km:Math.round(kmBetween('fra','ams')*1.05),ready:0,day:0,cut:0,mo:100,trench:'own:f',pairs:1});compute();`);
  const lit = () => JSON.parse(ev(`JSON.stringify([...$('modalCard').querySelectorAll('.bz-pre')].filter(b=>b.classList.contains('on')).map(b=>JSON.parse(b.dataset.args).v))`));
  const pressed = () => JSON.parse(ev(`JSON.stringify([...$('modalCard').querySelectorAll('.bz-pre')].map(b=>b.getAttribute('aria-pressed')))`));
  ev("ACT.marketOpen({t:'prod'})");
  assert.deepEqual(lit(), ['stop'], 'nothing sold yet: Stop selling is the setup in use');
  for (const v of ['all', 'careful', 'stop', 'careful']) {
    ev(`ACT.mktPreset({v:'${v}'})`);
    assert.deepEqual(lit(), [v], `after ${v}`);
    assert.deepEqual(pressed(), ['all', 'careful', 'stop'].map(x => String(x === v)));
  }
  // One product changed by hand: no quick setup describes it any more.
  ev("ACT.mktCfg({p:'spec',k:'floor',v:60})");
  assert.deepEqual(lit(), []);
  assert.deepEqual(errors, []);
});
