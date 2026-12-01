// A Hyperscaler may build regions past the comfortable line (hsRgMax, it only costs more to run), so a save keeps
// every region it has, with its availability zones and their extras: none dropped after the 40th (#522).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('#522 a save with more than 40 regions loads all of them, and their zones', () => {
  const { ev, errors } = load();
  ev("ACT.start({});UI.tutLater=true;ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=12");
  // 45 metro regions (the home one included), each built and with one zone.
  ev(`(()=>{const cs=Object.keys(HS_SITES).filter(c=>c!==S.home&&hsMetro(c)).slice(0,44);
    for(const c of cs){if(!S.pops[c])ACT.buildPop({city:c});closeModal();S.hs.rg[c]={t:1,ready:0,mw:HS_T[1].mw};}
    for(const c of Object.keys(S.hs.rg)){S.hs.az[c]=[{t:0,r:0}];S.hs.azo[c]=1;}})()`);
  const n = ev('Object.keys(S.hs.rg).length');
  assert.ok(n > 40, `the save holds ${n} regions`);
  const azN = ev('Object.keys(S.hs.az).length');
  ev('S=migrate(parseSave(JSON.stringify(S)).s)');
  assert.equal(ev('Object.keys(S.hs.rg).length'), n, 'every region loads');
  assert.equal(ev('Object.keys(S.hs.az).length'), azN, 'and every region keeps its zones');
  assert.equal(ev('Object.keys(S.hs.azo).length'), azN, 'and their extras');
  assert.deepEqual(errors, []);
});
