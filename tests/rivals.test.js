// Rival ISPs (the 'rivals' game modifier, 60-features/38-rival-isps.js): three rivals from the roster bid on your
// offers, poach unhappy customers at renewal, and one may go bust and sell you its customers.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
function game(t, mods = ['rivals']) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(`beginGame('Rivalry','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();` +
    "S.cash=1e9;S.nextFail=S.nextEvent=1e9;S.offers=[];ACT.buildPop({city:'ams'});compute()");
  return h;
}
// A DIA offer in city c (with a POP of yours when c is fra or ams).
const offer = (id, c = 'fra') => `S.offers.push({id:'${id}',city:'${c}',city2:null,name:'Offer ${id}',type:'dia',bw:5,rate:600,reqs:[],exp:S.day+40})`;

test('off by default: no rivals, no bids, the same game', (t) => {
  const { ev, errors } = game(t, []);
  assert.equal(ev('S.rv'), null);
  ev(offer('o1') + ';for(let i=0;i<30;i++)dayTick()');
  assert.equal(ev("bRisk(S.offers.find(o=>o.id==='o1')||{type:'dia'})"), '');
  assert.equal(ev("GAME_MODS.includes('rivals')&&MODE_OPTIONS.rivals.length"), 3);
  assert.deepEqual(errors, []);
});

test('three rivals from the roster, seeded on the network and kept by saves; junk repaired', (t) => {
  const { ev, errors } = game(t);
  const ks = J(ev, 'S.rv.r.map(x=>x.k)');
  assert.equal(ks.length, 3);
  assert.equal(new Set(ks).size, 3);
  assert.ok(ks.some((k) => ev(`!!RV_ROSTER['${k}'].bust`)), 'one of them can go bust');
  assert.deepEqual(J(ev, 'rvPick(S)'), ks, 'the same pick every time');
  assert.ok(J(ev, 'S.rv.r.map(x=>x.cities.length)').every((n) => n >= 2));
  const s = J(ev, 'S');
  assert.deepEqual(J(ev, `migrate(JSON.parse(${lit(JSON.stringify(s))})).rv`), s.rv);
  const junk = { ...s, rv: { ...s.rv, r: [{ k: 'nope', cities: ['atlantis'] }, s.rv.r[1], 'x'], of: { gone: { w: 1 } }, st: { k: 'war', w: 9, reg: 'MOON' }, bust: { w: 0 } } };
  const m = J(ev, `migrate(JSON.parse(${lit(JSON.stringify(junk))})).rv`);
  assert.equal(new Set(m.r.map((x) => x.k)).size, 3);
  assert.ok(m.r.every((x) => ev(`own(RV_ROSTER,'${x.k}')`) && x.cities.length));
  assert.deepEqual([m.of, m.st, m.bust], [{}, null, null]);
  // A save without the field, from before the modifier, loads with rivals made for it.
  const old = { ...s }; delete old.rv;
  assert.equal(J(ev, `migrate(JSON.parse(${lit(JSON.stringify(old))})).rv.r`).length, 3);
  assert.deepEqual(errors, []);
});

test('a bid: you fit better and sign at your price, or match theirs; wait too long and the rival signs them', (t) => {
  const { ev, errors } = game(t);
  ev("S.rv.r[0].cities.push('fra','ams','nyc')");
  ev(offer('o1') + ";S.rv.of.o1={w:0,bid:500,d:S.day+5}");
  assert.equal(ev("rvFit(S.offers[0],S.rv.of.o1).win"), true);
  assert.match(ev('bRisk(S.offers[0])'), /bid \$2\.5k\/mo/);
  ev("ACT.accept({id:'o1'})");
  assert.equal(ev("S.biz.find(b=>b.id==='o1').rate"), 600, 'your own price');
  assert.equal(ev('S.rv.r[0].bt'), 1);
  // New York: no POP there. The rival fits better; Match signs at its price (once you have a POP).
  ev(offer('o2', 'nyc') + ";S.rv.of.o2={w:0,bid:450,d:S.day+5}");
  assert.equal(ev("rvFit(S.offers.find(o=>o.id==='o2'),S.rv.of.o2).win"), false);
  assert.match(ev("bRisk(S.offers.find(o=>o.id==='o2'))"), /you lack a POP there/);
  ev("ACT.buildPop({city:'nyc'});S.rv.of.o2.d=S.day+5;Object.assign(S.rv.of.o2,{w:0});rvFit=(o,x)=>({you:0,them:1,win:false,miss:[]})");
  assert.match(ev("bRisk(S.offers.find(o=>o.id==='o2'))"), /Match \$2\.3k/);
  ev("ACT.rvMatch({id:'o2'})");
  assert.equal(ev("S.biz.find(b=>b.id==='o2').rate"), 450, 'matched');
  // Let one wait past the rival's day: it is gone, with a headline.
  ev(offer('o3') + ";S.rv.of.o3={w:0,bid:500,d:S.day};S.log=[];rvDay(S.day)");
  assert.equal(ev("S.offers.some(o=>o.id==='o3')"), false);
  assert.equal(ev('S.rv.r[0].lt'), 1);
  assert.ok(ev(`JSON.stringify(S.log).includes(${lit(ev('rvName(0)'))})`));
  assert.deepEqual(errors, []);
});

test('renewal: an unhappy customer in a rival city is warned about, then poached', (t) => {
  const { ev, errors } = game(t);
  ev("S.rv.r.forEach((x,i)=>{x.cities=i===1?['fra']:x.cities.filter(c=>c!=='fra');})");
  ev(offer('c1') + ";S.rv.of.c1={w:-1};ACT.accept({id:'c1'});const b=S.biz.find(x=>x.id==='c1');b.te=S.day+20;b.mood=30;S.log=[];rvRenew(S.day)");
  assert.match(ev('JSON.stringify(S.log)'), /is courting Offer c1/);
  ev("S.day=S.biz.find(x=>x.id==='c1').te-2;rvRenew(S.day)");
  assert.equal(ev("S.biz.some(x=>x.id==='c1')"), false);
  assert.equal(ev('S.rv.r[1].lt'), 1);
  assert.deepEqual(errors, []);
});

test('bust: a rival out of cash offers its customers, and buying them signs them', (t) => {
  const { ev, errors } = game(t);
  const w = ev("S.rv.r.findIndex(x=>RV_ROSTER[x.k].bust)");
  ev(`S.rv.r[${w}].cities.push('fra','ams');S.rv.r[${w}].cash=-1;S.rv.r[${w}].sb=1;rvBurn(S.day,${w})`);
  const B = J(ev, 'S.rv.bust');
  assert.equal(B.w, w);
  assert.ok(B.n >= 3 && B.price > 0, JSON.stringify(B));
  assert.equal(ev(`S.rv.r[${w}].out`), 1);
  // Two years of the bills it buys.
  const mo = ev('rvBustList(S.rv.bust,S.rv.bust.n).reduce((a,b)=>a+bizMo(b),0)');
  assert.equal(B.price, Math.round(24 * mo / 1000) * 1000);
  const n0 = ev('S.biz.length');
  ev('ACT.rvBuy()');
  assert.equal(ev('S.biz.length'), n0 + B.n);
  assert.equal(ev('S.rv.bust'), null);
  assert.equal(ev(`S.rv.r[${w}].cities.length`), 0);
  // A bust rival never bids again.
  ev(offer('o9') + ';rvDay(S.day)');
  assert.notEqual(ev("(S.rv.of.o9||{}).w"), w);
  assert.deepEqual(errors, []);
});

test('a played year with rivals: stunts, bids and the offer card on a phone, no errors', (t) => {
  const { ev, dom, errors } = game(t);
  ev("S.rv.nx=S.day+5;for(let i=0;i<365;i++){dayTick();for(const o of S.offers.slice())if(o.exp-S.day<30&&bHas(o))ACT.accept({id:o.id});}");
  assert.ok(ev('S.rv.r.reduce((a,x)=>a+x.lt+x.bt,0)') > 0, 'the rivals took part');
  ev('window.innerWidth=360;renderAll()');
  assert.ok(dom.window.document.body.innerHTML.length > 0);
  assert.deepEqual(errors, []);
});

test('the scoreboard: you and three rivals on a phone, the price war with its buttons, the map badges', (t) => {
  const { ev, dom, errors } = game(t);
  const doc = dom.window.document;
  ev("window.innerWidth=360;S.rv.r[1].cities.push('fra');S.rv.st={k:'war',w:1,reg:'EU',from:S.day,until:S.day+30,f:0.2,m:0};renderAll();ACT.rvOpen()");
  assert.equal(ev("$('modal').className"), 'rivals');
  const card = doc.getElementById('modalCard');
  assert.equal(card.querySelectorAll('.rv-r').length, 4, 'you and the three rivals');
  for (let w = 0; w < 3; w++) assert.ok(card.textContent.includes(ev(`rvName(${w})`)));
  assert.ok(card.querySelector('[data-act="rvWar"]'), 'the price war can be matched from here');
  card.querySelector('[data-act="rvWar"]').click();
  assert.equal(ev('S.rv.st.m'), 1);
  assert.ok(doc.getElementById('modalCard').querySelector('[data-act="rvWar"][data-args*="0"]'), 'the window follows: stop matching');
  // The Deals tab carries the war and opens the scoreboard; the map draws the rivals' cities.
  ev("closeModal();ACT.leftTab({t:'deals'})");
  assert.ok(doc.querySelector('#leftBody [data-act="rvOpen"]') && doc.querySelector('#leftBody [data-act="rvWar"]'));
  ev("const h=CITY[S.home];cam.x=h.x;cam.y=h.y;cam.z=1.4;draw(1000)");
  assert.equal(ev("CM.rv.get('fra')"), ev('S.rv.r.find(x=>x.cities.includes(\'fra\')).k'));
  assert.deepEqual(errors, []);
});

test('a depeering threat and a takeover open their windows once; Buy signs the customers and closes it', (t) => {
  const { ev, dom, errors } = game(t);
  const doc = dom.window.document;
  ev("S.rv.r[0].cities.push('fra','ams');S.rv.st={k:'dp',w:0,from:S.day,until:S.day+7,fee:40000,ph:'ask'};renderAll()");
  assert.equal(ev("$('modal').className"), 'rvdp');
  assert.equal(doc.querySelectorAll('#modalCard [data-act="rvDepeer"]').length, 3);
  ev("closeModal();renderAll()");
  assert.equal(ev("$('modal').hidden"), true, 'Decide later: it does not come back by itself');
  ev("ACT.rvAskOpen({k:'dp'})");
  doc.querySelector('#modalCard [data-act="rvDepeer"][data-args*="bluff"]').click();
  assert.equal(ev("$('modal').hidden"), true, 'answered: the window closes');
  // A startup goes bust: the takeover window, its price, Buy.
  const w = ev("S.rv.r.findIndex(x=>RV_ROSTER[x.k].bust)");
  ev(`S.rv.st=null;S.rv.r[${w}].cities.push('fra','ams');S.rv.r[${w}].cash=-1;S.rv.r[${w}].sb=1;rvBurn(S.day,${w});renderAll()`);
  assert.equal(ev("$('modal').className"), 'rvbust');
  const B = JSON.parse(ev('JSON.stringify(S.rv.bust)'));
  assert.ok(doc.getElementById('modalCard').textContent.includes(ev(`fmt$(${B.price})`)));
  const n0 = ev('S.biz.length');
  doc.querySelector('#modalCard [data-act="rvBuy"]').click();
  assert.equal(ev('S.biz.length'), n0 + B.n);
  assert.equal(ev("$('modal').hidden"), true);
  assert.equal(ev('S.rv.bust'), null);
  assert.deepEqual(errors, []);
});

test('the title screen offers Rival ISPs as a switch', (t) => {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev("showTitle();const d=document.querySelector('details.add-options');if(d)d.open=true");
  const b = h.dom.window.document.querySelector('[data-mode-id="rivals"]');
  assert.ok(b, 'the switch');
  assert.equal(b.getAttribute('role'), 'switch');
  assert.match(b.closest('.add-opt').textContent, /Rival ISPs/);
  b.click();
  assert.ok(h.ev("UI.mods.includes('rivals')"));
  assert.deepEqual(h.errors, []);
});
