// Rival ISPs (the 'rivals' game modifier, 60-features/38-rival-isps.js): three rivals from the roster bid on your
// offers, poach unhappy customers at renewal, and one may go bust and sell you its customers.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const J = (ev, c) => JSON.parse(ev(`JSON.stringify(${c})`));
function game(t, mods = ['rivals'], preset = 'oncall') {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(`beginGame('Rivalry','fra',{mode:'normal',preset:'${preset}',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal();` +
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
  // A save from before the game's seed keeps rolling on its AS number (the same luck as before).
  const noSd = { ...s, rv: { ...s.rv } }; delete noSd.rv.sd; delete noSd.rv.ks;
  const m2 = J(ev, `migrate(JSON.parse(${lit(JSON.stringify(noSd))})).rv`);
  assert.equal(m2.sd, s.asn);
  assert.deepEqual(m2.ks, ks);
  // A save without the field, from before the modifier, loads with rivals made for it.
  const old = { ...s }; delete old.rv;
  assert.equal(J(ev, `migrate(JSON.parse(${lit(JSON.stringify(old))})).rv.r`).length, 3);
  assert.deepEqual(errors, []);
});

test('a bid: you fit better and sign at your price, or match theirs; wait too long and the rival signs them', (t) => {
  const h = game(t);
  const { ev, errors } = h;
  ev("S.rv.r[0].cities.push('fra','ams','nyc')");
  ev(offer('o1') + ";S.rv.of.o1={w:0,bid:500,d:S.day+5}");
  // Its fit counts its own POP and glass in the city and how much cheaper it is; yours a POP, your glass, happy customers.
  ev("rvFit=(o,x)=>({you:1,them:0,win:true,miss:[]})");
  assert.equal(ev("rvFit(S.offers[0],S.rv.of.o1).win"), true);
  assert.ok(ev('bRisk(S.offers[0])').includes(ev('fmt$(2500)')), 'the bid on the card');
  ev("ACT.accept({id:'o1'})");
  assert.equal(ev("S.biz.find(b=>b.id==='o1').rate"), 600, 'your own price');
  assert.equal(ev('S.rv.r[0].bt'), 1);
  // New York: no POP there. The rival fits better; Match signs at its price (once you have a POP).
  ev(offer('o2', 'nyc') + ";S.rv.of.o2={w:0,bid:450,d:S.day+5}");
  ev("rvFit=(o,x)=>({you:0,them:1,win:false,miss:[]})");
  assert.ok(!ev("bRisk(S.offers.find(o=>o.id==='o2'))").includes('data-act=\"rvMatch\"'), 'no POP: nothing to match with');
  ev("ACT.buildPop({city:'nyc'});S.rv.of.o2.d=S.day+5");
  assert.ok(ev("bRisk(S.offers.find(o=>o.id==='o2'))").includes('data-act=\"rvMatch\"'), 'a POP: Match');
  // On the offer card: only Match (Accept would sign at the rival's price too), and the countdown is to the rival's day.
  ev("ACT.leftTab({t:'deals'});UI.leftOpen=true;renderAll()");
  const card = [...h.dom.window.document.querySelectorAll('#leftBody .dl-o')].find((e) => e.textContent.includes('Offer o2'));
  assert.ok(card.querySelector('[data-act="rvMatch"]') && !card.querySelector('[data-act="accept"]'), 'Match, no Accept');
  assert.match(card.querySelector('.dl-d').textContent, /^5\D.*⚔️/);
  ev("ACT.rvMatch({id:'o2'})");
  assert.equal(ev("S.biz.find(b=>b.id==='o2').rate"), 450, 'matched');
  // Let one wait past the rival's day: it is gone, with a headline.
  ev(offer('o3') + ";S.rv.of.o3={w:0,bid:500,d:S.day};S.log=[];rvDay(S.day)");
  assert.equal(ev("S.offers.some(o=>o.id==='o3')"), false);
  assert.equal(ev('S.rv.r[0].lt'), 1);
  assert.ok(ev(`JSON.stringify(S.log).includes(${lit(ev('rvName(0)'))})`));
  assert.deepEqual(errors, []);
});

test('renewal: courted by price gap and rival strength, warned first, then poached; counted once', (t) => {
  const { ev, errors } = game(t);
  ev("S.rv.r.forEach((x,i)=>{x.cities=i===1?['fra']:x.cities.filter(c=>c!=='fra');})");
  // A dozen unhappy customers and a dozen delighted ones renewing in Frankfurt, where rival 1 is.
  ev("for(let i=0;i<24;i++){S.offers.push({id:'c'+i,city:'fra',city2:null,name:'Offer c'+i,type:'dia',bw:5,rate:600,reqs:[],exp:S.day+40});S.rv.of['c'+i]={w:-1};ACT.accept({id:'c'+i});const b=S.biz.find(x=>x.id==='c'+i);b.te=S.day+20;b.mood=i<12?10:100;}rvRenew(S.day)");
  const warned = J(ev, 'Object.keys(S.rv.wn)');
  assert.ok(warned.length >= 1, 'some are courted');
  assert.ok(warned.filter((id) => +id.slice(1) >= 12).length < warned.filter((id) => +id.slice(1) < 12).length, 'unhappy ones far more often');
  ev("S.day=S.day+18;rvRenew(S.day)");
  const left = J(ev, "Array.from({length:24},(_,i)=>'c'+i).filter(id=>!S.biz.some(b=>b.id===id))");
  assert.ok(left.length >= 1 && left.every((id) => warned.includes(id)), 'poached only after a warning');
  assert.equal(ev('S.rv.r[1].lt'), left.length, 'each counted once');
  assert.deepEqual(errors, []);
});

test('bust: a rival out of cash offers its customers, and buying them signs them', (t) => {
  const { ev, errors } = game(t);
  const w = ev("S.rv.r.findIndex(x=>RV_ROSTER[x.k].bust)");
  ev(`S.rv.r[${w}].cities.push('fra','ams');S.rv.r[${w}].n=12;S.rv.r[${w}].cash=-1;S.rv.r[${w}].sb=1;rvBurn(S.day,${w})`);
  const B = J(ev, 'S.rv.bust');
  assert.equal(B.w, w);
  assert.ok(B.n >= 3 && B.price > 0, JSON.stringify(B));
  // Not all the smallest everyday deal: its own mix of kinds and sizes.
  assert.ok(new Set(J(ev, 'rvBustList(S.rv.bust,S.rv.bust.n).map(b=>b.type+b.bw)')).size > 1);
  assert.equal(ev(`S.rv.r[${w}].out`), 1);
  // Nine months of the bills it buys, and the same customers on the day it is offered and the day it is bought.
  const mo = ev('rvBustList(S.rv.bust,S.rv.bust.n).reduce((a,b)=>a+bizMo(b),0)');
  assert.equal(B.price, Math.round(9 * mo / 1000) * 1000);
  assert.deepEqual(J(ev, 'rvBustList(S.rv.bust).map(b=>b.name)'), B.L.map((y) => y.name));
  ev('S.usedNames.push("Something new")');
  assert.deepEqual(J(ev, 'rvBustList(S.rv.bust).map(b=>b.id)'), B.L.map((y) => y.id));
  const n0 = ev('S.biz.length');
  ev('ACT.rvBuy()');
  assert.equal(ev('S.biz.length'), n0 + B.n);
  assert.ok(J(ev, `S.biz.slice(-${B.n}).map(b=>b.te-S.day)`).every((d) => d > 300), 'on a fresh term');
  assert.equal(ev('S.rv.bust'), null);
  assert.equal(ev(`S.rv.r[${w}].cities.length`), 0);
  // A bust rival never bids again.
  ev(offer('o9') + ';rvDay(S.day)');
  assert.notEqual(ev("(S.rv.of.o9||{}).w"), w);
  assert.deepEqual(errors, []);
});

test('passing on a bust rival: its customers scatter, a few call you, and a new rival moves into its slot', (t) => {
  const { ev, errors } = game(t);
  const w = ev("S.rv.r.findIndex(x=>RV_ROSTER[x.k].bust)");
  const ks = J(ev, 'S.rv.r.map(x=>x.k)');
  const n0 = J(ev, 'S.rv.r.map(x=>x.n)');
  ev(`S.rv.r[${w}].cities.push('fra','ams');S.rv.r[${w}].n=20;S.rv.r[${w}].cash=-1;S.rv.r[${w}].sb=1;rvBurn(S.day,${w});ACT.rvPass()`);
  const n1 = J(ev, 'S.rv.r.map(x=>x.n)');
  const got = n1.reduce((a, n, i) => a + (i === w ? 0 : n - n0[i]), 0);
  assert.ok(got <= 4, `most scatter: the others got ${got} of 20`);
  assert.ok(ev('S.rv.sc.n') > 0, 'some will call you');
  // Weeks go by: the orphans call (offers that say where they come from), then a newcomer from the rest of the roster.
  const ex = J(ev, `(()=>{const ex=new Set();for(let i=0;i<160;i++){S.day++;rvDay(S.day);for(const o of S.offers)if(o.rvK==='ex'){ex.add(o.id);if(ex.size===1)window.__note=bRisk(o);}}return [...ex];})()`);
  assert.ok(ex.length >= 1, 'an orphan called');
  assert.match(ev('__note'), /went bust/);
  const x = J(ev, `S.rv.r[${w}]`);
  assert.ok(!ks.includes(x.k) && !x.out, `a new rival in the slot: ${x.k}`);
  assert.ok(x.n <= 6 && x.cities.length > 0, 'it starts small');
  assert.deepEqual(J(ev, 'S.rv.ks'), [...ks, x.k]);
  assert.ok(ev("S.offers.every(o=>o.rvK!=='ex')"), 'leftover orphans are ordinary offers now');
  const s = J(ev, 'S');
  assert.deepEqual(J(ev, `migrate(JSON.parse(${lit(JSON.stringify(s))})).rv`), s.rv);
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
  // The Deals tab carries the war while it needs an answer; matched, it folds into the rivals line (a count) that opens
  // the scoreboard. The map draws the rivals' cities.
  ev("closeModal();S.rv.st.m=0;ACT.leftTab({t:'deals'})");
  assert.ok(doc.querySelector('#leftBody [data-act="rvOpen"]') && doc.querySelector('#leftBody [data-act="rvWar"]'));
  ev("S.rv.st.m=1;renderAll()");
  assert.ok(doc.querySelector('#leftBody [data-act="rvOpen"]') && !doc.querySelector('#leftBody [data-act="rvWar"]'));
  ev("const h=CITY[S.home];cam.x=h.x;cam.y=h.y;cam.z=1.4;draw(1000)");
  assert.ok(J(ev, "CM.rv.get('fra')").includes(ev('S.rv.r.find(x=>x.cities.includes(\'fra\')).k')));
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

test('the title offers Rival ISPs as a switch under Customise', (t) => {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev("showTitle();ACT.titleStep({s:'co'});ACT.titleStep({s:'lvl'});ACT.titleLv({l:'normal'});ACT.titleLv({l:'custom'})");
  const b = h.dom.window.document.querySelector('[data-mode-id="rivals"]');
  assert.ok(b, 'the switch');
  assert.equal(b.getAttribute('role'), 'switch');
  assert.match(b.closest('.add-opt').textContent, /Rival ISPs/);
  b.click();
  assert.ok(h.ev("UI.mods.includes('rivals')"));
  assert.deepEqual(h.errors, []);
});

// Round two (60-features/38-rival-moves.js): rivals build, copy your routes, answer your moves, corner the supply chain.
const DF = "S.links.push({id:'df1',a:'fra',b:'ams',kind:'df',own:true,sys:'roadm',ch:[],km:landKm('fra','ams'),sub:false,cable:null,mo:50,trench:'df1',cut:0,day:0,ready:0,spares:false})";
const WAVE = "S.biz.push({id:'w1',city:'fra',city2:'ams',link:'df1',type:'wwave',slots:2,what:'2 slots',name:'Wave Co',rate:20000,bw:1,reqs:[],mood:90,since:-100,te:S.day+900,mk:mkt()})";
// A rival that lays glass of its own (Orbitrary has the sky instead).
const LAYER = 'S.rv.r.findIndex(x=>!RV_NET[x.k].sat)';

test('rivals build: links from their footprint, readable for the map', (t) => {
  const { ev, errors } = game(t);
  const w = ev(LAYER);
  assert.ok(ev(`S.rv.r[${w}].l.length`) >= 1, 'a footprint comes with its links');
  ev(`const x=S.rv.r[${w}];x.cities.push(OFFC.filter(c=>!x.cities.includes(c)).sort((a,b)=>kmBetween(a,x.cities[0])-kmBetween(b,x.cities[0]))[0]);x.lk=S.day+1;dayTick()`);
  const L = J(ev, `rvLinks(${w})`);
  const c = ev(`S.rv.r[${w}].cities.at(-1)`);
  assert.ok(L.some((l) => l.a === c || l.b === c), 'its newest city gets a link');
  assert.ok(L.every((l) => l.a < l.b && ['lit', 'df', 'sub'].includes(l.k) && typeof l.live === 'boolean'));
  assert.deepEqual(J(ev, `rvPops(${w})`), J(ev, `S.rv.r[${w}].cities`));
  assert.ok(J(ev, 'rvNet()').length >= L.length);
  assert.deepEqual(errors, []);
});

test('copying your profitable route lowers what it sells for, and the carrier on it is courted', (t) => {
  const { ev, errors } = game(t);
  ev(`${DF};${WAVE};compute()`);
  const w = ev(LAYER);
  const before = J(ev, "[fiberOffer('dfpair',S.links.find(l=>l.id==='df1'),()=>'X').rate,cmList(cmRoute('ams','fra',[S.links.find(l=>l.id==='df1')]),'spec')]");
  assert.equal(ev("rvRtF('fra','ams')"), 1);
  // Only proven income: not while the carrier is new.
  ev(`RV_NET[S.rv.r[${w}].k].cp=1;S.biz.find(b=>b.id==='w1').since=S.day-30;S.rv.r[${w}].lk=S.day+1;S.rv.cx=1e9;dayTick()`);
  assert.equal(J(ev, `S.rv.r[${w}].l.filter(L=>L.c).length`), 0, 'not yet proven');
  // It copies when it builds next (the roll made certain), announces it, and lights it when built, after the honeymoon.
  // (It needs POPs at both ends: room under its caps for them, given here.)
  ev(`{const x=S.rv.r[${w}];for(const c of ['ams','fra'])if(!x.cities.includes(c)){x.cities.push(c);x.ad[c]=0;}}`);
  ev(`S.biz.find(b=>b.id==='w1').since=S.day-200;S.rv.r[${w}].lk=S.day+1;dayTick()`);
  const L = J(ev, `S.rv.r[${w}].l.find(L=>L.c)`);
  assert.deepEqual([L.a, L.b], ['ams', 'fra']);
  assert.ok(L.d >= 180, 'lit no sooner than six months after yours');
  assert.equal(ev("rvRtF('fra','ams')"), 1, 'nothing changes until it is lit');
  ev(`S.rv.r[${w}].l.find(L=>L.c).d=S.day;RVE.S=null`);
  assert.ok(ev("rvRtF('fra','ams','spec')") < 1 && ev("rvDemF('fra','ams')") < 1);
  assert.ok(ev("rvRtF('fra','ams','w1600')") > ev("rvRtF('fra','ams','w400')"), 'the big waves are harder to copy');
  const after = J(ev, "[fiberOffer('dfpair',S.links.find(l=>l.id==='df1'),()=>'X').rate,cmList(cmRoute('ams','fra',[S.links.find(l=>l.id==='df1')]),'spec')]");
  assert.ok(after[0] < before[0] && after[1] < before[1]);
  // The carrier on the route is courted: match the price, and it stays at less.
  ev("S.rv.cx=0;S.biz.find(b=>b.id==='w1').mood=80;dayTick()");
  assert.equal(ev('S.rv.cf&&S.rv.cf.id'), 'w1');
  const r0 = ev("S.biz.find(b=>b.id==='w1').rate");
  ev("ACT.rvCf({a:'match'})");
  const r1 = ev("S.biz.find(b=>b.id==='w1').rate");
  assert.ok(r1 < r0);
  assert.equal(ev('S.rv.cf'), null);
  // Renewal after renewal it pays the route's price, once, never compounded; once the rival's glass is gone it recovers.
  const ren = () => ev("{const b=S.biz.find(b=>b.id==='w1');b.mood=100;b.te=S.day+2;delete S.rv.pc[b.id];delete S.rv.wn[b.id];rvRenew(S.day);b.rate}");
  const f = ev("rvRtF('fra','ams','w400')");
  const rs = [ren(), ren(), ren(), ren()];
  assert.ok(rs.every((r) => r === Math.round(r0 * f)), JSON.stringify([r0, f, rs]));
  ev(`S.rv.r.forEach(x=>{x.l=x.l.filter(L=>!(L.a==='ams'&&L.b==='fra'))});RVE.S=null`);
  assert.equal(ren(), r0, 'back to its own price');
  assert.deepEqual(errors, []);
});

test('a rival answers a new POP a few days later: it builds next door, opens second and cuts its prices there', (t) => {
  const { ev, errors } = game(t);
  ev('for(let i=0;i<35;i++)dayTick();RV_RX.pop=1;S.rv.rx=0;S.rv.q=[];S.rv.ls=S.day;rvCeil=()=>99;S.rv.r.forEach(x=>{x.bd=[];x.sl=[];x.g=1e9;})');
  ev("ACT.buildPop({city:'par'});UI.via=null;UI.route=null;openLinkModal('fra','par');ACT.buildLink({tier:1});closeModal();for(let i=0;i<12;i++)dayTick()");
  const w = ev("S.rv.r.findIndex(x=>x.bd.some(b=>b.c==='par'&&b.q==='n'))");
  assert.ok(w >= 0, 'a rival is building next door');
  assert.ok(ev('S.rv.rx') > ev('S.day'), 'the next answer waits');
  ev(`for(let i=0;i<200&&!S.rv.r[${w}].cities.includes('par');i++)dayTick()`);
  assert.ok(ev(`S.rv.r[${w}].cities.includes('par')`), 'it opens');
  assert.ok(ev('S.rv.ctc.par') > ev('S.day'), 'and cuts its prices there for a while');
  assert.equal(ev("rvInc('par')"), -1, 'you were there first');
  assert.deepEqual(errors, []);
});

test('a fire sale: buy a rival\'s fiber cheap', (t) => {
  const { ev, errors } = game(t);
  const w = ev(LAYER);
  ev(`S.rv.r[${w}].l.push({a:'ams',b:'fra',k:'df',d:0});S.rv.fs={w:${w},a:'ams',b:'fra',km:landKm('ams','fra'),price:50000,until:S.day+10}`);
  const cash = ev('S.cash');
  ev('ACT.rvFsBuy()');
  assert.equal(ev("S.links.filter(l=>l.kind==='df'&&l.own&&edgeKey(l)==='ams|fra'&&l.ready<=S.day).length"), 1);
  assert.ok(ev('S.cash') < cash, 'paid for (less any goal it completes)');
  assert.equal(ev(`S.rv.r[${w}].l.some(L=>L.a==='ams'&&L.b==='fra')`), false, 'the rival no longer has it');
  assert.equal(ev('S.rv.fs'), null);
  assert.deepEqual(errors, []);
});

test('the supply chain: a cornered vendor, your reserved allocation, a booked cable ship', (t) => {
  const { ev, errors } = game(t);
  const p0 = ev('optCost("zr4")');
  ev("rvCorner(S.day,0,'opt')");
  assert.ok(ev('optCost("zr4")') > p0, 'optics cost more');
  ev('ACT.rvHwRes()');
  assert.equal(ev('optCost("zr4")'), p0, 'not for you once reserved');
  ev("rvBookShip(S.day,0,'lon')");
  assert.equal(ev('shipFree(SHIP[S.rv.sh.id])'), false);
  assert.deepEqual(errors, []);
});

test('an older rival save loads: links seeded from the footprint, the rest defaulted', (t) => {
  const { ev, errors } = game(t);
  const s = J(ev, 'S');
  for (const x of s.rv.r) { delete x.l; delete x.sk; delete x.lk; }
  for (const k of ['q', 'rx', 'ls', 'mc', 'cx', 'ct', 'ctc', 'cf', 'fs', 'hw', 'sh']) delete s.rv[k];
  const m = J(ev, `migrate(JSON.parse(${lit(JSON.stringify(s))})).rv`);
  assert.ok(m.r.every((x) => Array.isArray(x.l) && x.sk === 0 && Number.isFinite(x.lk)));
  assert.ok(m.r.some((x) => x.l.length), 'links from the cities it had');
  assert.deepEqual([m.q, m.cf, m.fs, m.hw, m.sh], [[], null, null, null, null]);
  // Junk is dropped.
  s.rv.r[0].l = [{ a: 'zzz', b: 'fra', k: 'df', d: 0 }, { a: 'fra', b: 'ams', k: 'lit', d: 0 }, 'x'];
  s.rv.fs = { w: 7 }; s.rv.q = [{ k: 'nope', w: 0 }];
  const m2 = J(ev, `migrate(JSON.parse(${lit(JSON.stringify(s))})).rv`);
  assert.deepEqual(m2.r[0].l, []);
  assert.deepEqual([m2.fs, m2.q], [null, []]);
  assert.deepEqual(errors, []);
});

test('the map draws the rivals\' networks from rvNet(): lines, a pulse when one lights, nothing when off', (t) => {
  const { ev, errors } = game(t);
  ev("S.rv.r[0].l.push({a:'ams',b:'fra',k:'df',d:S.day-1,c:1},{a:'fra',b:'par',k:'lit',d:S.day+1});const h=CITY.fra;cam.x=h.x;cam.y=h.y;cam.z=1.4;draw(1000)");
  const ids = (c) => J(ev, `${c}.map(o=>o.w+'|'+o.a+'|'+o.b)`).sort();
  assert.deepEqual(ids('rvMapLines()'), ids('rvNet()'));
  assert.ok(ids('rvMapLines()').includes('0|ams|fra'));
  // The link being built lights up the next day: it pulses once.
  ev('dayTick();draw(2000)');
  assert.ok(J(ev, "RVL.pulse.map(p=>p.o.id)").includes('0|fra|par'));
  ev("setPref('rvNet',false);draw(3000)");
  assert.deepEqual(J(ev, 'rvMapLines()'), []);
  assert.equal(ev('CM.rv'), null);
  ev("setPref('rvNet',true)");
  assert.deepEqual(errors, []);
  const off = game(t, []);
  off.ev('draw(1000)');
  assert.deepEqual(J(off.ev, 'rvMapLines()'), []);
  assert.deepEqual(off.errors, []);
});

test('a tap on a rival\'s line is answered at once, ahead of the notices that wait; several answers go under the message', (t) => {
  const { ev, errors } = game(t);
  ev("S.rv.r[0].l.push({a:'ams',b:'fra',k:'df',d:S.day-1,c:1});const a=CITY.ams,b=CITY.fra;cam.x=(a.x+b.x)/2;cam.y=(a.y+b.y)/2;cam.z=3;draw(1000)");
  // A point on the line that is no city and no link of yours, tapped as the map's own handler sees a tap.
  const p = J(ev, "(()=>{const o=RVL.L.find(o=>o.w===0&&o.a==='ams'&&o.b==='fra');if(!o||!rvlProj(o.g,0))return null;" +
    "for(let i=1;i<o.g.pts.length-1;i++){const x=RX[i],y=RY[i];if(!pickCity(x,y)&&!hitLinkAt(x,y)&&rvlHit(x,y))return [x,y];}return null;})()");
  assert.ok(p, 'a point on the rival\'s line');
  ev("toast('Router trouble in Frankfurt','bad');toast('More trouble in Amsterdam','bad')");
  ev(`UI.drag={mode:'pan',sx:${p[0]},sy:${p[1]},camx:cam.x,camy:cam.y,moved:false};endPtr({pointerId:1,pointerType:'mouse',clientX:${p[0]},clientY:${p[1]}})`);
  assert.ok(ev('toastCur().textContent.includes(rvName(0))'), 'whose line it is shows now');
  assert.ok(ev("toastWaiting().some(t=>t.textContent.includes('Router trouble'))"), 'and the day\'s notices wait behind it');
  assert.equal(ev("toastCur().classList.contains('tmany')"), false, 'one answer stays beside the message');
  // A rival's threat has three answers.
  const many = "toast('Pay up','',[{l:'Pay',act:'rvDepeer',args:{a:'pay'}},{l:'Reroute',act:'rvDepeer',args:{a:'route'}},{l:'Bluff',act:'rvDepeer',args:{a:'bluff'}}])";
  assert.equal(ev(`${many}.classList.contains('tmany')`), true);
  assert.deepEqual(errors, []);
});

test('the tallies: a courted customer let go and a carrier poached at renewal count once each', (t) => {
  const { ev, errors } = game(t);
  ev("S.rv.r.forEach(x=>{x.cities=x.cities.filter(c=>c!=='fra')});S.rv.r[0].cities.push('fra')");
  ev(offer('c1') + ";S.offers[0].bw=50;S.rv.of.c1={w:-1};ACT.accept({id:'c1'})");
  const n0 = ev('S.rv.r[0].n');
  ev("rvCourt(S.day,0,S.biz.find(b=>b.id==='c1'),0.85,RV_COURT);ACT.rvCf({a:'go'})");
  assert.deepEqual(J(ev, '[S.rv.r[0].lt,S.rv.r[0].n]'), [1, n0 + 1]);
  // A carrier on a route the rival has lit, poached at renewal.
  ev(`${DF};${WAVE};S.biz.find(b=>b.id==='w1').mood=1;S.biz.find(b=>b.id==='w1').te=S.day+20;S.rv.r[0].l.push({a:'ams',b:'fra',k:'df',d:0,c:1});RVE.S=null;rvKeep=()=>100`);
  ev('rvRenew(S.day);S.day+=18;rvRenew(S.day)');
  assert.equal(ev("S.biz.some(b=>b.id==='w1')"), false);
  assert.equal(ev('S.rv.r[0].lt'), 2);
  assert.deepEqual(errors, []);
});

// Transit at home, waves to Paris and Munich with broadband in both, and rivals that sit still (no growth, no answers, no stunts).
const SERVED = "{const n=NETS.filter(n=>n.price&&sellsAt(n,'fra')).sort((a,b)=>a.price-b.price)[0];ACT.buyTransit({city:'fra',net:n.id,tier:1});}" +
  "RV_RX.pop=0;S.rv.nx=1e9;S.rv.r.forEach(x=>{x.g=1e9;x.bd=[];});" +
  "for(const c of ['par','muc']){ACT.buildPop({city:c});UI.via=null;UI.route=null;for(let k=0;k<2;k++){openLinkModal('fra',c);ACT.buildLink({tier:1});closeModal();}ACT.launchBB({city:c});}compute()";

test('first come, first served: the incumbent keeps its broadband, a rival arriving after you takes less than one arriving first', (t) => {
  const { ev, errors } = game(t);
  // Telekomedy opens in Paris before you; you open in Paris and Munich; it follows you into Munich a day later.
  ev("S.rv.r[0].k='tk';{const x=S.rv.r[0];x.cities=x.cities.filter(c=>c!=='par'&&c!=='muc');x.cities.push('par');x.ad.par=S.day;}S.rv.r.forEach((x,w)=>{if(w)x.cities=x.cities.filter(c=>c!=='par'&&c!=='muc');});dayTick()");
  ev(SERVED + ";dayTick();dayTick();S.rv.r[0].cities.push('muc');S.rv.r[0].ad.muc=S.day;rvBbDirty();dayTick()");
  assert.deepEqual(J(ev, "[rvInc('par'),rvInc('muc')]"), [0, -1]);
  assert.ok(ev("rvBbCap('par')") < 0.3 && ev("rvBbCap('muc')") > 0.98, 'a challenger starts small, an incumbent keeps nearly all');
  assert.ok(ev("rvBbArpu('muc')") <= 1);
  const p0 = ev('S.rv.bs.par');
  const sums = () => J(ev, "['par','muc'].map(c=>{const m=rvBbSplit(c);return m.you+m.r.reduce((a,x)=>a+x.p,0);})");
  assert.ok(sums().every((t) => t <= 1 + 1e-9), 'shares add up');
  ev('for(let i=0;i<240;i++)dayTick()');
  assert.ok(sums().every((t) => t <= 1 + 1e-9));
  const [par, muc] = J(ev, '[S.rv.bs.par,S.rv.bs.muc]');
  assert.ok(muc > 0.82, `a rival arriving after you takes much less than the old fixed cut (${muc})`);
  assert.ok(par < muc && par < 0.82, `arriving after the incumbent leaves you less (${par})`);
  assert.ok(par > p0, 'with good service you win subscribers over, slowly');
  assert.ok(ev("rvBbCap('par')") < ev("rvBbCap('muc')"));
  // The incumbent's edge on business deals there: the same offer fits the rival better where it came first.
  ev(offer('o1', 'par'));
  const them = () => ev("rvFit(S.offers.find(o=>o.id==='o1'),{w:0,bid:500}).them");
  const first = them();
  ev('S.rv.r[0].ad.par=S.day');
  assert.ok(first > them(), 'the incumbent fits better');
  const sh = J(ev, 'rvShare()');
  assert.ok(Math.abs(sh.reduce((a, x) => a + x.p, 0) - 1) < 1e-9 && sh.find((x) => x.w === 0).v > ev('S.rv.r[0].n*rvArpu(S.rv.r[0])'), 'shares of revenue, broadband included');
  // The rival leaves Paris: its subscribers need a new provider, and your share climbs back within weeks.
  ev("S.rv.r[0].cities=S.rv.r[0].cities.filter(c=>c!=='par');for(let i=0;i<30;i++)dayTick()");
  assert.ok(ev("rvBbShare('par')") > 0.9);
  assert.deepEqual(errors, []);
});

test('a weak incumbent leaves you more: arriving after Orbitrary costs less than after Telekomedy', (t) => {
  const { ev, errors } = game(t);
  const start = (k) => ev(`S.rv.r[0].k='${k}';rvBbStart('par')`);
  ev("{const x=S.rv.r[0];x.cities.push('par');x.ad.par=S.day;}S.rv.r.forEach((x,w)=>{if(w)x.cities=x.cities.filter(c=>c!=='par');});dayTick();" + SERVED + ';dayTick()');
  assert.equal(ev("rvInc('par')"), 0);
  assert.ok(start('ob') > start('tk') + 0.3);
  assert.ok(ev("{const m=rvBbSplit('par');m.you+m.r.reduce((a,x)=>a+x.p,0)}") <= 1 + 1e-9);
  assert.deepEqual(errors, []);
});

test('rivals expand at a human pace: builds announced first, paid for, capped; open there first and you are the incumbent', (t) => {
  const { ev, errors } = game(t);
  // Two years under the caps: parallel builds, starts in any 30 days, a share of the ceiling (none of them starts above it).
  const bad = J(ev, `(()=>{const bad=[];for(let i=0;i<730;i++){dayTick();closeModal();S.rv.r.forEach((x,w)=>{if(x.out)return;const E=rvExp(x);
    if(x.bd.length>E.par)bad.push(S.day+' par '+x.k);if(x.sl.filter(t=>t>S.day-30).length>E.mon)bad.push(S.day+' mon '+x.k);
    if(x.cities.length+x.bd.length>Math.max(RV_ROSTER[x.k].d0,Math.floor(rvCeil(S.day)*E.cf))+2)bad.push(S.day+' ceil '+x.k+' '+x.cities.length);});}return bad;})()`);
  assert.deepEqual(bad, []);
  assert.ok(ev('S.rv.r.some(x=>!x.out&&x.cities.length>RV_ROSTER[x.k].d0)'), 'they do grow');
  assert.ok(ev('S.rv.r.every(x=>x.out||x.cities.length<=rvCeil(S.day)+2)'), 'never past what a strong player has by now');
  // A build: paid for when it starts, announced (scoreboard, city panel), and not open until its day.
  ev("rvCeil=()=>99;S.rv.r.forEach(x=>{x.bd=[];x.sl=[];x.g=1e9;});RV_RX.pop=0");
  const w = ev('S.rv.r.findIndex(x=>!x.out&&RV_ROSTER[x.k].bust)');
  // The free European city nearest Frankfurt (your link there is quick), not the first by id: new cities move that.
  const near = "sort((a,b)=>kmBetween('fra',a)-kmBetween('fra',b)||(a<b?-1:1))[0]";
  const c = ev(`OFFC.filter(c=>!S.pops[c]&&!S.rv.r.some(x=>x.cities.includes(c))&&CITY[c].reg==='EU'&&CITY[c].land===CITY.fra.land).${near}`);
  ev(`S.rv.r[${w}].cash=1e8;window.__b=rvStart(S.day,${w},'${c}')`);
  assert.equal(ev(`S.rv.r[${w}].cash`), 1e8 - ev(`rvCost(S.rv.r[${w}],'${c}')`), 'it pays what you would');
  assert.ok(ev('__b.d') > ev('S.day') && ev(`!S.rv.r[${w}].cities.includes('${c}')`), 'announced before it opens');
  assert.deepEqual(J(ev, `rvBds('${c}').map(b=>b.w)`), [w]);
  assert.ok(ev(`rvCityFact('${c}')`).length > 0 && ev(`rvBuilding(S.rv.r[${w}])`).length > 0, 'shown in the city panel and the scoreboard');
  // An empty POP wins nothing: you arrive when it is connected.
  ev(`ACT.buildPop({city:'${c}'});for(let i=0;i<3;i++)dayTick()`);
  assert.equal(ev(`rvYa('${c}')`), undefined);
  assert.equal(ev(`rvInc('${c}')`), null, 'not there yet');
  // You race it there and win, connecting your POP before it opens: it opens second (or gives up), and you are the incumbent.
  ev(`UI.via=null;UI.route=null;openLinkModal('fra','${c}');ACT.buildLink({tier:1});closeModal();for(let i=0;i<120;i++)dayTick()`);
  assert.equal(ev(`S.rv.r[${w}].bd.length`), 0);
  assert.equal(ev(`rvInc('${c}')`), -1);
  assert.ok(ev(`rvEdge(${w},'${c}')`) <= 0);
  // An unconnected POP loses the race: the rival opens first and stays the incumbent once you connect later.
  const c2 = ev(`OFFC.filter(c=>!S.pops[c]&&!S.rv.r.some(x=>x.cities.includes(c)||x.bd.some(b=>b.c===c))&&CITY[c].reg==='EU'&&CITY[c].land===CITY.fra.land).${near}`);
  ev(`S.rv.r[${w}].cash=1e8;rvStart(S.day,${w},'${c2}');ACT.buildPop({city:'${c2}'});for(let i=0;i<120;i++)dayTick()`);
  assert.equal(ev(`rvInc('${c2}')`), w);
  ev(`UI.via=null;UI.route=null;openLinkModal('fra','${c2}');ACT.buildLink({tier:1});closeModal();for(let i=0;i<3;i++)dayTick()`);
  assert.equal(ev(`rvInc('${c2}')`), w, 'it was there first');
  assert.deepEqual(errors, []);
});

test('a 5.15.0 save with rivals loads: footprints kept, arrivals filled in, broadband share where the old cut left it', (t) => {
  const h = load();
  t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  const raw = require('node:fs').readFileSync(require('node:path').join(__dirname, 'fixtures', 'rivals-5.15.0.json'), 'utf8');
  const old = JSON.parse(raw);
  ev(`S=migrate(JSON.parse(${lit(raw)}));UI.started=true;compute()`);
  const V = J(ev, 'S.rv');
  V.r.forEach((x, i) => {
    if (old.rv.r[i].out) return;
    assert.deepEqual(x.cities, old.rv.r[i].cities, 'nothing taken away');
    assert.equal(x.ad[x.cities[0]], 0);
    assert.ok(x.cities.slice(1).every((c) => x.ad[c] === old.day));
    assert.deepEqual([x.bd, x.sl], [[], []]);
  });
  for (const c of Object.keys(V.bs)) assert.ok(V.bs[c] >= 0.4 && V.bs[c] < 1);
  assert.ok(Object.keys(old.pops).every((c) => V.ya[c] === old.pops[c].day), 'your POPs count as connected since they opened');
  // Tampered builds and starts are clamped: nothing waits forever, nothing blocks growth forever.
  const bad = JSON.parse(raw);
  const x0 = bad.rv.r.find((x) => !x.out);
  Object.assign(x0, { bd: [{ c: 'par', s: -5, d: 1e300 }, { c: 'atlantis', s: 0, d: 1 }], sl: [1e300, -1e300] });
  const m = J(ev, `migrate(JSON.parse(${lit(JSON.stringify(bad))})).rv.r[${bad.rv.r.indexOf(x0)}]`);
  if (!x0.cities.includes('par')) assert.deepEqual(m.bd, [{ c: 'par', s: 0, d: old.day + 365 }]);
  assert.ok(m.sl.every((t) => t >= 0 && t <= old.day));
  ev('for(let i=0;i<60;i++){dayTick();closeModal();}');
  assert.ok(J(ev, 'S.rv.r.map((x,i)=>x.out||x.cities.length+x.bd.length<=Math.max(' + JSON.stringify(old.rv.r.map((x) => x.cities.length)) + '[i],rvCeil(S.day)))').every(Boolean), 'they wait for the ceiling to catch up');
  assert.deepEqual(errors, []);
});

test('depeering: a sane fee; called and real, your subscribers in its cities go partly unserved; rerouted, they are served', (t) => {
  const { ev, errors } = game(t);
  ev("ACT.launchBB({city:'fra'});S.pops.fra.bb.d=100;S.rv.r[0].cities.push('fra');compute();S.rv.st=null;S.rv.nx=S.day;S.biz.push({id:'b1',city:'fra',city2:null,type:'dia',bw:5,rate:600,name:'B1',reqs:[],mood:90,since:0,te:S.day+300},{id:'b2',city:'fra',city2:null,type:'dia',bw:5,rate:600,name:'B2',reqs:[],mood:90,since:0,te:S.day+300},{id:'b3',city:'fra',city2:null,type:'dia',bw:5,rate:600,name:'B3',reqs:[],mood:90,since:0,te:S.day+300})");
  ev("S.rv.st={k:'dp',w:0,from:S.day,until:S.day+7,fee:Math.max(15000,Math.round(rvStake(0)*RV_DP_FEE/1000)*1000),rc:10000,ph:'ask'};rvBbDirty()");
  assert.ok(ev('S.rv.st.fee') <= Math.max(15000, ev('0.2*R.revMo') + 1000));
  ev("rvCall=function(){S.rv.st.ph='off';S.rv.st.until=S.day+12;rvBbDirty();};ACT.rvDepeer({a:'bluff'});compute()");
  assert.ok(ev("rvBbSf('fra')") < 1, 'part of them unserved');
  ev('rvStuntDay(S.day)');
  assert.ok(J(ev, "S.biz.filter(b=>b.city==='fra').map(b=>b.mood)").every((m) => m <= 60), 'and customers sulk');
  ev("S.rv.st={k:'dp',w:0,from:S.day,until:S.day+7,fee:30000,rc:10000,ph:'ask'};rvBbDirty();const c=S.cash;ACT.rvDepeer({a:'route'});window.__c=c-S.cash");
  assert.equal(ev('S.rv.st.ph'), 'off');
  assert.equal(ev("rvBbSf('fra')"), 1, 'rerouted: everyone served');
  assert.ok(ev('__c') >= 10000);
  assert.deepEqual(errors, []);
});

test('fire sale: priced near a full build with the far POP, never copied back by the seller', (t) => {
  const { ev, errors } = game(t);
  const w = ev(LAYER);
  ev(`S.rv.r[${w}].l.push({a:'ber',b:'fra',k:'df',d:0});rvSale(S.day,${w},S.rv.r[${w}].l.at(-1))`);
  const F = J(ev, 'S.rv.fs');
  const full = ev(`digCost(${F.km})+sysCost(rvFsSys(${F.km}))+ampCount(${F.km})*AMP_COST`);
  assert.ok(F.price >= 0.7 * full + ev("popCost('ber')") - 1000 && F.price <= 0.9 * full + ev("popCost('ber')") + 1000, JSON.stringify([F, full]));
  ev('ACT.rvFsBuy()');
  assert.ok(ev("!!S.pops.ber"), 'the far POP comes with it');
  assert.ok(J(ev, `S.rv.r[${w}].nc`).includes('ber|fra'));
  ev(`S.rv.q=[];S.rv.ls=S.day-1;rvSpot(S.day);rvCopy(S.day,${w},'ber','fra')`);
  assert.equal(ev("S.rv.q.some(q=>q.k==='fib')"), false, 'not taken for new glass');
  assert.equal(ev(`S.rv.r[${w}].l.some(L=>L.a==='ber'&&L.b==='fra')`), false, 'the seller does not copy it');
  assert.deepEqual(errors, []);
});

test('no market, no squeeze; a bust rival takes its squeeze and ship with it; a takeover only of who still has a POP', (t) => {
  const soft = game(t, ['rivals'], 'freeze');
  soft.ev("rvCorner(S.day,0,'build')");
  assert.equal(soft.ev('S.rv.hw'), null);
  assert.equal(soft.ev('rvLead()'), 0);
  const { ev, errors } = game(t);
  const w = ev("S.rv.r.findIndex(x=>RV_ROSTER[x.k].bust)");
  ev(`rvCorner(S.day,${w},'opt');rvBookShip(S.day,${w},'lon');S.rv.r[${w}].cities.push('fra','ams');S.rv.r[${w}].n=12;S.rv.r[${w}].cash=-1;S.rv.r[${w}].sb=1;rvBurn(S.day,${w})`);
  assert.deepEqual(J(ev, '[S.rv.hw,S.rv.sh]'), [null, null]);
  const B = J(ev, 'S.rv.bust');
  const keep = B.L.filter((y) => y.c === 'fra').length;
  ev("S.pops.ams.down=0;delete S.pops.ams");
  const n0 = ev('S.biz.length');
  ev('ACT.rvBuy()');
  assert.equal(ev('S.biz.length'), n0 + keep, 'only those that still have a POP');
  assert.deepEqual(errors, []);
});

test('a Hyperscaler game keeps no rivals; the late game: a merger and an offer for your customers', (t) => {
  const { ev, errors } = game(t);
  ev("ACT.charter({k:'hyper'})");
  assert.equal(ev('S.rv'), null);
  const g = game(t);
  g.ev("S.day=1000;S.rv.mx=0;S.rv.r.forEach((x,i)=>{x.mood=i===0?10:60;x.out=0;});rvMerge(S.day)||rvMerge(S.day+1)||rvMerge(S.day+2)||rvMerge(S.day+3)");
  assert.equal(g.ev('S.rv.r.filter(x=>x.mg).length'), 1, 'one merged away');
  const s = J(g.ev, 'S');
  assert.deepEqual(J(g.ev, `migrate(JSON.parse(${lit(JSON.stringify(s))})).rv.r.map(x=>!!x.mg)`), s.rv.r.map((x) => !!x.mg));
  g.ev("const w=S.rv.r.findIndex(x=>!x.out);S.rv.r[w].mood=70;S.rv.r[w].cities.push('fra');for(let i=0;i<3;i++)S.biz.push({id:'s'+i,city:'fra',city2:null,type:'dia',bw:5,rate:600,name:'S'+i,reqs:[],mood:70,since:0,te:S.day+300});rvSellAsk(S.day)");
  assert.ok(g.ev('!!rvOb()'));
  const c0 = g.ev('S.cash');
  g.ev("ACT.rvSell({a:'yes'})");
  assert.ok(g.ev('S.cash') > c0 && g.ev("S.biz.filter(b=>/^s\\d/.test(b.id)).length") < 3);
  assert.deepEqual([errors, g.errors], [[], []]);
});

test('an offer for your customers says what they pay and who they are, and its price follows the ones still with you', (t) => {
  const { ev, errors, dom } = game(t);
  ev("const w=S.rv.r.findIndex(x=>!x.out);S.rv.r[w].cities.push('fra');S.biz=[0,1,2].map(i=>({id:'s'+i,city:'fra',city2:null,type:'dia',bw:5,rate:600,name:'Sold '+i,reqs:[],mood:[40,70,90][i],since:0,te:S.day+300}));" +
    "S.rv.ob={w,ids:['s0','s1','s2'],price:126000,until:S.day+14};rvOpenBoard()");
  const card = () => dom.window.document.querySelector('#modalCard .rv-al:has([data-act="rvSell"])');
  const txt = card().textContent;
  for (const x of ['$126k', '$9.0k', '15.0 Gbps', '14 months', 'Sold 0', 'Happiness 40%', '$3.0k/mo', ev("dateStr(S.day+300)")]) assert.ok(txt.includes(x), `${x} in: ${txt}`);
  ev("S.biz=S.biz.filter(b=>b.id!=='s2');renderAll()");
  assert.match(card().textContent, /\$84/, 'two of three left: two thirds of the price');
  ev('S=migrate(JSON.parse(JSON.stringify(S)));renderAll()');
  assert.match(card().textContent, /\$84/, 'also after a save and a reload');
  card().querySelector('[data-act="custGo"]').click();
  assert.ok(ev("$('modal').hidden&&UI.tab==='cust'"), 'a name opens the customer, not behind the scoreboard');
  const c0 = ev('S.cash');
  ev("ACT.rvSell({a:'yes'})");
  assert.equal(ev('S.cash') - c0, 84000, 'and pays what the card said');
  assert.deepEqual(errors, []);
});

test('the agent reads rivals worked out: shares, bids with who fits, cuts on your routes; city() lists them', (t) => {
  const h = load({ agent: true });
  t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  ev("beginGame('Rivalry','fra',{mode:'normal',preset:'oncall',rules:{mods:['rivals']}});if(UI.pendGame)ACT.pitchSkip();closeModal();" +
    "S.cash=1e9;S.nextFail=S.nextEvent=1e9;S.offers=[];ACT.buildPop({city:'ams'});compute()");
  ev(offer('o1') + ";S.rv.of.o1={w:0,bid:450,d:S.day+5}");
  const r = J(ev, "API_CATALOG_TABLE('rivals')");
  assert.equal(r.rivals.length, 3);
  assert.ok(Math.abs(r.you.sharePct + r.rivals.reduce((a, x) => a + x.sharePct, 0) - 100) < 1, 'shares add up');
  assert.equal(r.bids.length, 1);
  assert.equal(r.bids[0].offer, 'o1');
  assert.equal(typeof r.bids[0].youFitBetter, 'boolean');
  const c = S0 => J(ev, `apiCity('${S0}')`).rivals;
  assert.ok(Array.isArray(c(J(ev, 'S.rv.r[0].cities[0]'))) && c(J(ev, 'S.rv.r[0].cities[0]')).length >= 1);
  assert.deepEqual(errors, []);
});

test('no rival read without the modifier', (t) => {
  const h = load({ agent: true });
  t.after(() => h.dom.window.close());
  h.ev("beginGame('Calm','fra',{mode:'normal',preset:'oncall',rules:{mods:[]}});if(UI.pendGame)ACT.pitchSkip();closeModal()");
  assert.equal(h.ev("API_CATALOG_TABLE('rivals')"), null);
  assert.equal(h.ev("apiCity('fra').rivals"), undefined);
});
