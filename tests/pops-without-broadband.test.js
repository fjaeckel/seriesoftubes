// The NOC dashboard's Room to grow tab lists your own POPs that sell no broadband yet, above the cities with no POP:
// a big network opens POPs for transit and peering and forgets the homes.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function game(t, w = 1280) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});closeModal();window.innerWidth="+w+";UI.speed=0;S.nextFail=S.nextEvent=1e9;S.cash=1e9;ACT.launchBB({city:S.home});" +
    "for(const c of ['ams','lon','par','nyc'])ACT.buildPop({city:c});ACT.launchBB({city:'par'});compute();ACT.dash();ACT.dashTab({k:'pops'})");
  return h;
}
const json = (ev, code) => JSON.parse(ev(`JSON.stringify(${code})`));
const shown = (ev) => json(ev, "[...document.querySelectorAll('#bbSec [data-act=\"launchBB\"]')].map(b=>JSON.parse(b.dataset.args).city)");

test('lists exactly your POPs without broadband, most eyeballs first, above the cities without a POP', (t) => {
  const { ev, errors } = game(t);
  const c = shown(ev);
  assert.deepEqual([...c].sort(), ['ams', 'lon', 'nyc']);
  const eye = json(ev, `${JSON.stringify(c)}.map(eyeP)`);
  assert.deepEqual(eye, [...eye].sort((a, b) => b - a));
  assert.match(ev("$('bbSec').textContent"), /Your POPs without broadband \(3\)/);
  assert.ok(ev("$('bbSec').compareDocumentPosition($('popsSec'))&Node.DOCUMENT_POSITION_FOLLOWING"), 'it comes first');
  assert.match(ev("document.querySelector('#dashCard .dtabs .on').textContent"), /Room to grow/);
  const row = ev("[...document.querySelectorAll('#bbSec .row')].find(r=>r.textContent.includes(CITY.lon.name)).textContent");
  assert.ok(row.includes(ev("fmt$(bbCost('lon'))")) && row.includes(ev("fmtG(eyeP('lon'))")), 'the row says what it costs and how big it gets');
  assert.deepEqual(errors, []);
});

test('Launch starts broadband there and takes the POP off the list; none left hides the list', (t) => {
  const { ev, errors } = game(t);
  const cash = ev('S.cash');
  ev("document.querySelector('#bbSec [data-act=\"launchBB\"][data-args*=\"lon\"]').click()");
  assert.ok(ev('!!S.pops.lon.bb'));
  assert.equal(cash - ev('S.cash'), ev("bbCost('lon')"));
  assert.deepEqual([...shown(ev)].sort(), ['ams', 'nyc']);
  ev("ACT.launchBB({city:'ams'});ACT.launchBB({city:'nyc'})");
  assert.equal(ev("!!$('bbSec')"), false);
  assert.ok(ev("!!$('popsSec')"), 'the cities without a POP are still there');
  assert.deepEqual(errors, []);
});

test('Launch is off without the cash, Open goes to the POP, and it pages on a phone', (t) => {
  const { ev, errors } = game(t, 360);
  ev("S.cash=0;UI._dh=null;renderDash()");
  assert.equal(ev("document.querySelector('#bbSec [data-act=\"launchBB\"]').disabled"), true);
  ev("document.querySelector('#bbSec [data-act=\"dashPop\"]').click()");
  assert.equal(ev("$('dash').hidden"), true);
  assert.ok(ev("UI.sel&&UI.sel.type==='city'&&!S.pops[UI.sel.id].bb"));
  ev("S.cash=1e12;for(const C of CITIES)if(cityOn(C.id)&&!S.pops[C.id]&&!C.cn)S.pops[C.id]={day:0,routers:1};ACT.dash();ACT.dashTab({k:'pops'})");
  const n = ev("Object.keys(S.pops).filter(c=>!S.pops[c].bb).length");
  assert.ok(n > 40);
  assert.equal(shown(ev).length, 20, 'a phone-sized first page');
  ev("ACT.listMore({k:'bb'})");
  assert.equal(shown(ev).length, 60);
  assert.deepEqual(errors, []);
});

test('a Hyperscaler sells no broadband, so no list', (t) => {
  const { ev, errors } = game(t);
  ev("S.charter='hyper';UI._dh=null");
  assert.ok(ev('hyper()'));
  assert.equal(ev('bbSection()'), '');
  assert.deepEqual(errors, []);
});

test('Utilities: in the NOC tab, the menu and Find, no longer inside the intern\'s orders, and with no peering in it', (t) => {
  for (const w of [1280, 360]) {
    const { ev, dom, errors } = game(t, w);
    const d = dom.window.document;
    ev("ACT.dashClose&&ACT.dashClose();ACT.leftTab({t:'noc'});renderLeft()");
    const b = d.querySelector('#leftBody [data-act="utilities"]');
    assert.ok(b, `${w}px: a Utilities button in the NOC tab`);
    b.click();
    assert.match(d.getElementById('modalCard').textContent, /Utilities/);
    assert.equal(d.querySelector('#modalCard [data-act="pniAllOpen"]'), null, 'peering is in the peering manager now');
    assert.equal(d.querySelector('#modalCard [data-act="utilityPeers"]'), null);
    ev('closeModal();ACT.menu()');
    assert.ok(d.querySelector('#modalCard .mtile[data-act="utilities"]'), 'a menu tile');
    ev("closeModal();ACT.opsHire({id:'kevin'});opsModal()");
    assert.equal(d.querySelector('#modalCard [data-act="utilities"]'), null, 'not in the standing orders');
    ev('closeModal()');
    assert.ok(ev("FIND_GO.some(g=>g.act==='utilities')"), 'Find knows it');
    assert.deepEqual(errors, [], `${w}px`);
  }
});
