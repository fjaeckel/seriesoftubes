// CapAIcity (96-capaicity.js): a paid capacity planner in three models. It forecasts when links, ports and routers
// fill up from the growth of your demand, ships the fix a player would press, ranks customers by margin and services
// by profit, and now and then adds a made-up forecast at 99% that its own row contradicts.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const BIG = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
function big(t, w = 1280) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(`S=migrate(JSON.parse(${lit(BIG)}));sanitize(S);UI.started=true;UI.speed=0;closeModal();S.cash=1e10;compute();renderAll();window.innerWidth=${w}`);
  return h;
}
const json = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
const card = (dom) => dom.window.document.getElementById('modalCard');
// Demand growing exactly 1% a day for the last 40 days, so the fit is known.
const grow = (ev, r = 0.01) => ev(`S.hist=Array.from({length:40},(_,i)=>({d:S.day-39+i,dem:100*Math.pow(${1 + r},i),srv:1,c:0,p:0,ix:0,t:0,l2:0}));CAI_C=null`);

test('a new game has none, old saves load without it, and a bad save is repaired', (t) => {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev('ACT.start({});closeModal()');
  assert.deepEqual(json(h.ev, 'S.cai'), { m: null, hired: -1 });
  assert.equal(h.ev('caiOn()'), false);
  assert.equal(h.ev('caiMo()'), 0);
  const fix = (v) => json(h.ev, `(()=>{const s=JSON.parse(JSON.stringify(S));${v===undefined?'delete s.cai':`s.cai=${lit(v)}`};sanitize(s);return s.cai;})()`);
  assert.deepEqual(fix(undefined), { m: null, hired: -1 }, 'an old save');
  assert.deepEqual(fix({ m: 'gpt', hired: 'x', evil: 1 }), { m: null, hired: -1 });
  assert.deepEqual(fix({ m: 'max', hired: 42 }), { m: 'max', hired: 42 });
  assert.deepEqual(fix({ m: 'nano' }), { m: 'nano', hired: 0 });
  assert.deepEqual(fix({ hired: 42 }), { m: null, hired: -1 }, 'no model, nothing hired');
  assert.deepEqual(h.errors, []);
});

test('locked before level 10; a model bills a base fee plus every POP, switching changes the bill, unplugging asks twice', (t) => {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});closeModal();S.cash=1e9;ACT.caiOpen()");
  assert.equal(h.ev('caiCanHire()'), false);
  assert.match(card(h.dom).textContent, new RegExp(`Unlocks at ${h.ev('LEVELS[CAI_LV-1].n')}`));
  h.ev("S.lvl=9;ACT.caiHire({m:'pro'})");
  assert.equal(h.ev('caiOn()'), false, 'not at level 9');
  h.ev('S.lvl=10');
  assert.equal(h.ev('caiCanHire()'), true, 'from level 10, Backbone of backbones');
  h.ev('S.lvl=1');
  const { ev, dom, errors } = big(t);
  const pops = ev('Object.keys(S.pops).length'), price = (m) => ev(`CAI_M.${m}.mo`) + ev(`CAI_M.${m}.pop`) * pops, want = price('pro');
  assert.ok(price('nano') < price('pro') && price('pro') < price('max'));
  ev('ACT.caiOpen()');
  assert.match(card(dom).textContent, /forecasts your capacity|capacity planner/);
  const cash = ev('S.cash'), cost0 = ev('R.costMo');
  assert.equal(card(dom).querySelectorAll('[data-act="caiHire"]').length, 3, 'three models to choose from');
  card(dom).querySelector(`[data-act="caiHire"][data-args*='"pro"']`).click();
  assert.equal(ev('S.cai.m'), 'pro');
  assert.equal(ev('caiOn()'), true);
  assert.equal(cash - ev('S.cash'), want, 'the first month up front');
  ev('compute()');
  assert.ok(Math.abs(ev('R.costMo') - cost0 - want) < 1, 'and every month after');
  const c1 = ev('S.cash');
  card(dom).querySelector(`[data-act="caiModel"][data-args*='"max"']`).click();
  assert.equal(ev('S.cai.m'), 'max');
  assert.equal(ev('S.cash'), c1, 'a switch bills from the next month');
  ev('compute()');
  assert.ok(Math.abs(ev('R.costMo') - cost0 - price('max')) < 1);
  ev('ACT.caiFire()');
  assert.equal(ev('caiOn()'), true, 'asks first');
  ev('ACT.caiFire()');
  assert.equal(ev('caiOn()'), false);
  ev('compute()');
  assert.ok(Math.abs(ev('R.costMo') - cost0) < 1);
  assert.deepEqual(errors, []);
});

test('the forecast: growth from the history, each row when it reaches 90%, soonest first', (t) => {
  const { ev, dom, errors } = big(t);
  ev("S.cai={m:'pro',hired:S.day}");
  grow(ev, 0.01);
  const g = json(ev, 'caiGrowth()');
  assert.ok(Math.abs(g.rate - 0.01) < 1e-9 && Math.abs(g.r2 - 1) < 1e-9, 'a clean 1% a day');
  // Weeks with no made-up row only: find one.
  let w = 0; while (ev(`caiR(${w}+'|h')<1/CAI_M.pro.hal`)) w++;
  ev(`S.day=${w}*7;CAI_C=null`);grow(ev, 0.01);
  const rows = json(ev, 'caiForecast().rows');
  assert.ok(rows.length > 0 && rows.length <= 8);
  assert.ok(rows.every((r) => !r.h && r.conf === 99), 'R² 1 is 99% sure');
  for (const r of rows) assert.equal(r.days, r.u >= 0.9 ? 0 : Math.ceil(Math.log(0.9 / r.u) / Math.log(1.01)), r.lab);
  assert.deepEqual(rows.map((r) => r.days), rows.map((r) => r.days).sort((a, b) => a - b));
  ev('ACT.caiOpen()');
  assert.match(card(dom).textContent, /Your traffic grows 35% a month/);
  assert.equal(card(dom).querySelectorAll('.cai-r').length, rows.length);
  // Too little history says so.
  ev('S.hist=S.hist.slice(-5);CAI_C=null;ACT.caiOpen()');
  assert.match(card(dom).textContent, /Not enough vibes yet/);
  assert.deepEqual(errors, []);
});

test('Ship it presses the same button a player would: a LAG member, a router or the next wave', (t) => {
  const { ev, dom, errors } = big(t);
  ev("S.cai={m:'pro',hired:S.day}");
  grow(ev, 0.03);
  const rows = json(ev, 'caiForecast().rows.filter(r=>!r.h&&caiFix(r))');
  assert.ok(rows.length > 0);
  const r = rows[0], f = json(ev, `caiFix(caiForecast().rows.find(x=>x.k===${lit(r.k)}&&x.id===${lit(r.id)}))`);
  const before = ev(`JSON.stringify([S.links,S.transit,S.ixn,S.pni,S.pops].map(x=>JSON.stringify(x)))`), cash = ev('S.cash');
  ev('ACT.caiOpen()');
  card(dom).querySelector(`.cai-r [data-act="caiShip"][data-args*=${JSON.stringify(JSON.stringify(r.id).slice(1, -1))}]`).click();
  assert.notEqual(ev(`JSON.stringify([S.links,S.transit,S.ixn,S.pni,S.pops].map(x=>JSON.stringify(x)))`), before, `${f.act} changed the network`);
  assert.ok(ev('S.cash') < cash, 'and cost what the button costs');
  assert.match(card(dom).textContent, /Vibecoded .* Shipped straight to production/);
  // A stale or unknown row ships nothing.
  const s2 = ev('S.cash');
  ev("ACT.caiShip({k:'l',id:'nope'});ACT.caiShip({k:'zz',id:'x'})");
  assert.equal(ev('S.cash'), s2);
  // Inspect goes to the link or the city.
  ev(`ACT.caiGo({k:${lit(r.k)},id:${lit(r.id)}})`);
  assert.equal(ev("$('modal').hidden"), true);
  assert.ok(ev('!!UI.sel'));
  assert.deepEqual(errors, []);
});

test('it hallucinates in about one week in three, at 99%, and its row shows the real usage', (t) => {
  const { ev, errors } = big(t);
  ev("S.cai={m:'pro',hired:S.day}");
  let hal = 0;const N = 60;
  for (let w = 0; w < N; w++) {
    ev(`S.day=${w}*7`);grow(ev, 0.002);
    const h = json(ev, 'caiForecast().rows.filter(r=>r.h)');
    assert.ok(h.length <= 1);
    if (h.length) {
      hal++;
      assert.equal(h[0].conf, 99);
      assert.ok(h[0].u < 0.4, 'nowhere near full');
      assert.ok(h[0].days >= 10 && h[0].days < 40);
      assert.ok(ev(`caiThings().some(x=>x.k===${lit(h[0].k)}&&x.id===${lit(h[0].id)}&&Math.abs(x.u-${h[0].u})<1e-12)`), 'the usage on the row is the real one');
    }
    const again = json(ev, 'caiForecast().rows.filter(r=>r.h).map(r=>r.id)');
    ev('CAI_C=null');
    assert.deepEqual(json(ev, 'caiForecast().rows.filter(r=>r.h).map(r=>r.id)'), again, 'the same all week: a hash, not luck');
  }
  assert.ok(hal >= N / 6 && hal <= N / 2, `${hal} of ${N} weeks`);
  assert.deepEqual(errors, []);
});

test('customers by margin at the average cost per Gbps, and services by profit', (t) => {
  const { ev, dom, errors } = big(t);
  ev("S.cai={m:'pro',hired:S.day}");
  const cpg = ev('R.costMo/R.served'), cs = json(ev, 'caiCust().map(x=>({id:x.b.id,m:x.m,rev:x.rev,bw:x.b.bw}))');
  assert.ok(cs.length > 3);
  for (const x of cs.slice(0, 5)) assert.ok(Math.abs(x.m - (x.rev - x.bw * cpg)) < 1e-6);
  assert.deepEqual(cs.map((x) => x.m), cs.map((x) => x.m).sort((a, b) => b - a));
  const sv = json(ev, 'caiServices()');
  assert.ok(sv.some((o) => o.k === 'bb'), 'home broadband is a service too');
  const n = sv.filter((o) => o.k !== 'bb').reduce((a, o) => a + o.n, 0);
  assert.equal(n, cs.length, 'every customer in one service');
  ev('ACT.caiOpen()');
  const txt = card(dom).textContent;
  assert.match(txt, /Best payers/);
  assert.match(txt, /Money pits/);
  assert.ok(txt.includes(ev(`S.biz.find(b=>b.id===${lit(cs[0].id)}).name`)), 'the best payer is listed');
  assert.ok(card(dom).querySelector(`[data-act="custGo"][data-args*=${JSON.stringify(cs[0].id)}]`));
  assert.deepEqual(errors, []);
});

test('its card is in the NOC tab, Find knows it, and the sheet fits a phone in every language', (t) => {
  for (const lang of ['en', 'it', 'ja']) {
    const h = load(lang === 'en' ? {} : { lang });
    t.after(() => h.dom.window.close());
    h.ev(`S=migrate(JSON.parse(${lit(BIG)}));sanitize(S);UI.started=true;UI.speed=0;closeModal();S.cash=1e10;compute();renderAll();window.innerWidth=360;ACT.leftTab({t:'noc'})`);
    const d = h.dom.window.document;
    assert.ok(d.querySelector('#leftBody .cai-card [data-act="caiOpen"]'), lang);
    h.ev("ACT.caiHire({m:'nano'});renderLeft()");
    assert.match(d.querySelector('#leftBody .cai-card').textContent, /CapAIcity/);
    h.ev('ACT.caiOpen()');
    assert.doesNotMatch(card(h.dom).textContent, /cai\./, `${lang}: every label translated`);
    assert.ok(h.ev("FIND_GO.some(g=>g.act==='caiOpen')"));
    assert.deepEqual(h.errors, [], lang);
  }
});

test('models differ: Nano looks two months ahead with fewer rows, ranks nobody and ships nothing; Ultra Max sees a year', (t) => {
  const { ev, dom, errors } = big(t);
  ev("S.cai={m:'pro',hired:S.day}");
  let w = 0; while (ev(`caiR(${w}+'|h')<1/2`)) w++;
  ev(`S.day=${w}*7`);
  const rows = (m) => { ev(`S.cai.m='${m}';CAI_C=null`); grow(ev, 0.003); return json(ev, 'caiForecast().rows'); };
  const nano = rows('nano'), pro = rows('pro'), max = rows('max');
  assert.ok(nano.length <= 4 && pro.length <= 8 && max.length <= 12);
  assert.ok(nano.every((r) => r.days <= 60) && pro.every((r) => r.days <= 180) && max.every((r) => r.days <= 365));
  assert.ok(max.length >= pro.length && pro.length >= nano.length);
  ev("S.cai.m='nano';CAI_C=null;ACT.caiOpen()");
  assert.equal(card(dom).querySelector('[data-act="caiShip"]'), null, 'Nano ships nothing');
  assert.doesNotMatch(card(dom).textContent, /Best payers/);
  assert.match(card(dom).textContent, /come with CapAIcity Pro and up/);
  const r = json(ev, 'caiForecast().rows.find(x=>caiFix(x))');
  if (r) { const c = ev('S.cash'); ev(`ACT.caiShip({k:${lit(r.k)},id:${lit(r.id)}})`); assert.equal(ev('S.cash'), c, 'not even by hand'); }
  ev("S.cai.m='max';ACT.caiOpen()");
  assert.match(card(dom).textContent, /Best payers/);
  assert.equal(json(ev, 'caiGrowth(CAI_M.max.fit).n'), Math.min(120, ev('S.hist.filter(r=>r.dem>0).length')));
  // Ultra Max makes things up less often than Nano.
  let a = 0, b = 0;
  for (let k = 0; k < 80; k++) { ev(`S.day=${k}*7`); grow(ev, 0.002); ev("S.cai.m='nano';CAI_C=null"); a += ev('caiForecast().rows.some(r=>r.h)') ? 1 : 0; ev("S.cai.m='max';CAI_C=null"); b += ev('caiForecast().rows.some(r=>r.h)') ? 1 : 0; }
  assert.ok(a > b * 2, `nano ${a}, max ${b}`);
  assert.deepEqual(errors, []);
});
