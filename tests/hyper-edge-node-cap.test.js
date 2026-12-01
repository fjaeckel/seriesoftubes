// Edge nodes in partner networks: at the most there can be (HSF_NE_MAX), the city panel says so on a phone and a
// desktop, Add a node is disabled, and the action explains itself instead of doing nothing silently (#521).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('#521 at the edge node cap, Add a node is disabled and says why', () => {
  for (const [w, h] of [[360, 640], [1280, 800]]) {
    const { ev, errors } = load({ seed: 5 });
    ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=1e9;ACT.hsLaunch({cc:'DE'});ACT.buyTransit({city:S.home,net:'cog',tier:1});S.hs.cc.DE.d=100;compute()");
    const net = JSON.parse(ev("JSON.stringify(hsfNpcHosts('fra'))"))[0][0];
    // The cap filled elsewhere (the save holds only the city and ISP, as a real one would).
    ev(`S.hs.ne=Array.from({length:HSF_NE_MAX},()=>({c:'ham',net:'${net}',ready:0}));compute()`);
    ev(`innerWidth=${w};innerHeight=${h};UI.sel={type:'city',id:'fra'};renderPanel()`);
    const msg = ev("tr('hyper_fed.ne_max',{n:HSF_NE_MAX})");
    assert.ok(ev("$('panel').textContent").includes(msg), 'the panel says the cap is reached');
    const adds = JSON.parse(ev(`JSON.stringify([...document.querySelectorAll('#panel [data-act="hsfNpcEdge"]')].map(b=>b.disabled))`));
    assert.ok(adds.length >= 1 && adds.every(Boolean), 'every Add a node is disabled');
    const cash = ev('S.cash');
    ev(`S.log=[];ACT.hsfNpcEdge({city:'fra',net:'${net}'})`);
    assert.equal(ev('S.hs.ne.length'), ev('HSF_NE_MAX'), 'no node past the cap');
    assert.equal(ev('S.cash'), cash, 'and nothing charged');
    assert.ok(ev(`toastClear();ACT.hsfNpcEdge({city:'fra',net:'${net}'});$('toasts').textContent`).includes(msg), 'the action explains itself');
    // One removed: the button works again.
    ev(`S.hs.ne.pop();renderPanel()`);
    assert.equal(ev("$('panel').textContent").includes(msg), false);
    ev(`ACT.hsfNpcEdge({city:'fra',net:'${net}'})`);
    assert.equal(ev(`S.hs.ne.filter(x=>x.c==='fra').length`), 1);
    assert.deepEqual(errors, []);
  }
});
