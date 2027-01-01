// Subsea cables: your own builds, ships, landings, upgrades and the real cables. (part 1 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── cable-ships ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Cable ships (src/game/20-world/70-cable-ships.js, src/game/85-incidents/50-cable-ships.js): a subsea cut sends a club
// ship from its port, the cut lasts until it has sailed out and spliced, the ship is busy until it is home again, and a
// cut waits when every ship of its zone's club is out, unless a private charter jumps the queue.
const start = "ACT.start({});S.cash=1e9;S.lvl=13;S.day=200;S.nextFail=S.nextEvent=1e8;for(const g of GOALS)S.done[g.id]=0;";
const wave = (id, a, b, cable, km) => `{id:'${id}',a:'${a}',b:'${b}',kind:'wave',sub:true,tier:0,km:${km},cable:'${cable}',cut:0,mo:1000}`;
// A cut with a known fault: t of the way from a, sw days of splicing, sp days of permits.
const cut = (id, link, t, sw = 4, sp = 0) => `(()=>{const l=S.links.find(x=>x.id==='${link}');S.inc.push({id:'${id}',type:'cut',ref:l.trench||l.id,until:S.day+15,msg:'cut',cost:4000,start:S.day});
  const i=S.inc[S.inc.length-1];i.sl=l.id;i.st=${t};i.sw=${sw};i.sp=${sp};shipAssign(i,l);})()`;
const J = (ev, code) => JSON.parse(ev(`JSON.stringify(${code})`));

test('a subsea cut sends the nearest free club ship, and lasts until it has sailed out and spliced', () => {
  const { ev, errors } = load();
  ev(start + `S.links=[${wave('med', 'bcn', 'mrs', 'medusa', 365)}];S.inc=[];` + cut('c1', 'med', 0.9));
  const i = J(ev, "S.inc[0]"), f = J(ev, "S.fleet[S.inc[0].ship]");
  assert.ok(['mend', 'tea'].includes(i.ship), 'a Mediterranean Mending Club ship from Marseille');
  // 10% of 365 km from Marseille: one day to sail, one to get going, four to splice.
  assert.equal(f.arr, 200 + 1 + 1);
  assert.equal(f.done, f.arr + 4);
  assert.equal(f.back, f.done + 1);
  assert.equal(i.until, f.done);
  assert.equal(ev("S.links[0].cut"), f.done);
  assert.equal(ev("linkDown(S.links[0])"), true);
  assert.match(ev("shipStatus(S.inc[0])"), /is sailing from Marseille: on site in 2d, cable back in about 6d/);
  // The cut ends with the splice; the ship sails home and only then takes another job.
  for (let d = 200; d < f.done; d++) ev('dayTick()');
  assert.equal(ev("S.inc.length"), 0);
  assert.equal(ev("linkDown(S.links[0])"), false);
  assert.ok(ev(`!shipFree(SHIP.${i.ship})`), 'still sailing home');
  ev('dayTick()');
  assert.ok(ev(`shipFree(SHIP.${i.ship})`));
  assert.equal(ev(`S.fleet.${i.ship}`), undefined);
  assert.deepEqual(errors, []);
});

test('with every club ship out the cut waits; a private charter jumps the queue, for millions', () => {
  const { ev, errors } = load();
  ev(start + `S.links=[${wave('med', 'bcn', 'mrs', 'medusa', 365)}];S.inc=[];`
    + "for(const id of ['mend','tea'])S.fleet[id]={inc:null,link:'x',t:0.5,e:'a',dep:190,arr:195,done:205,back:230,fx:0,fy:0};" + cut('c1', 'med', 0.5));
  const i = J(ev, "S.inc[0]");
  assert.equal(i.ship, null);
  assert.equal(i.seaq, 1);
  assert.equal(ev("linkDown(S.links[0])"), true);
  assert.match(ev("shipStatus(S.inc[0])"), /Every Mediterranean Mending Club ship is out on a job/);
  // The charter is the quickest free ship anywhere: from Cornwall, about 4,800 km away.
  assert.ok(i.cost >= 1000000 + 4000 * 200, `charter costs ${i.cost}`);
  assert.match(i.fix, /^Charter /);
  const cash = ev('S.cash');
  ev("ACT.fixInc({id:'c1'})");
  assert.equal(cash - ev('S.cash'), i.cost);
  const now = J(ev, "S.inc[0]"), f = J(ev, "S.fleet[S.inc[0].ship]");
  assert.ok(now.ship && !['mend', 'tea'].includes(now.ship), `chartered ${now.ship}`);
  assert.equal(now.seaq, undefined);
  assert.equal(now.until, f.done);
  assert.ok(f.done < 260, 'back well within the next weeks');
  assert.equal(ev("S.inc[0].cost"), 0, 'nothing more to buy');
  assert.deepEqual(errors, []);
});

test('ships and their jobs survive a save; broken or old saves are repaired', () => {
  const { ev, errors } = load();
  ev(start + `S.links=[${wave('med', 'bcn', 'mrs', 'medusa', 365)}];S.inc=[];` + cut('c1', 'med', 0.9));
  const before = J(ev, "[S.inc[0],S.fleet]");
  ev('S=migrate(JSON.parse(JSON.stringify(S)))');
  assert.deepEqual(J(ev, "[S.inc[0],S.fleet]"), before);
  // Unknown ships, nonsense numbers and a job that points nowhere.
  ev("S.fleet.titanic={dep:1,arr:2,done:3,back:9e9};S.fleet[S.inc[0].ship].arr='soon';S.inc[0].st=7;S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev("S.fleet.titanic"), undefined);
  assert.ok(ev("Number.isFinite(S.fleet[S.inc[0].ship].arr)"));
  assert.equal(ev("S.inc[0].st"), 0.97);
  ev("S.inc[0].ship='titanic';S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev("S.inc[0].ship"), null);
  assert.equal(ev("S.inc[0].seaq"), 1, 'a cut that lost its ship waits for the next one');
  // A save from before cable ships: no fleet, and a cut with no ship keeps working as it did.
  ev("const o=JSON.parse(JSON.stringify(S));delete o.fleet;o.inc=[{id:'old',type:'cut',ref:'med',until:o.day+5,msg:'old cut',cost:4000}];S=migrate(o)");
  assert.deepEqual(J(ev, 'S.fleet'), {});
  assert.equal(ev("S.inc[0].ship"), undefined);
  assert.equal(ev("shipSea(S.inc[0])"), false);
  ev('dayTick()');
  assert.deepEqual(errors, []);
});

test('your own subsea cable: survey and factory first, then a lay ship; a second one can be booked, crews cannot help', () => {
  const { ev, dom, errors } = load();
  ev(start + "S.links=[{id:'own',a:'lag',b:'bde',kind:'df',own:true,sub:true,sys:'roadm',km:6000,ch:[],day:200,ready:800,cut:0,mo:1}];");
  assert.equal(ev('layDays(S.links[0])'), 40);
  assert.equal(ev('layStart(S.links[0])'), 760);
  assert.deepEqual(J(ev, 'layQuote(S.links[0])'), { save: 20, cost: 3000000 + 20 * 150000 });
  ev("UI.sel={type:'link',id:'own'};renderPanel()");
  const panel = () => dom.window.document.querySelector('#panelBody').textContent;
  assert.match(panel(), /Survey, permits and the cable factory/);
  assert.match(panel(), /Laying starts in 560 days/);
  assert.match(panel(), /Book a second lay ship/);
  assert.doesNotMatch(panel(), /Hire extra crews|All the crews/);
  const cash = ev('S.cash');
  ev("ACT.crews({id:'own'})");
  assert.equal(ev('S.cash'), cash, 'no crews at sea');
  ev("ACT.layShip({id:'own'})");
  assert.equal(cash - ev('S.cash'), 6000000);
  assert.equal(ev('S.links[0].ready'), 780);
  assert.equal(ev('layStart(S.links[0])'), 760, 'laying starts the same day, two ships finish sooner');
  assert.equal(ev('layQuote(S.links[0])'), null, 'one second ship is all');
  ev("ACT.layShip({id:'own'})");
  assert.equal(cash - ev('S.cash'), 6000000);
  // At sea: both ships on the map, from both ends.
  ev("S.day=770;UI.sel={type:'link',id:'own'};renderPanel();const C=CITY.lag;cam.x=C.x;cam.y=C.y;cam.z=0.5;UI.speed=0;draw(0)");
  assert.match(panel(), /at sea, laying/);
  assert.match(panel(), /3,000 of 6,000 km/);
  assert.equal(ev("SHIP_HITS.filter(h=>h.it.lay).length>=1"), true);
  // Too late to book once laying has started.
  ev("S.links[0].ship2=undefined;S.links[0].ready=800");
  assert.equal(ev('layQuote(S.links[0])'), null);
  ev('S=migrate(JSON.parse(JSON.stringify(S)))');
  assert.deepEqual(errors, []);
});
})();

// ─── lay-ship-delay ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// #322: a construction delay that hits your own subsea cable while the lay ship is at sea holds the ship where it is.
// It used to move the whole laying stretch later: the ship vanished, the laid km went back to zero and the survey and
// factory could be hurried (and paid for) all over again.
const start = "ACT.start({});S.cash=1e9;S.lvl=13;S.day=200;S.nextFail=S.nextEvent=1e8;for(const g of GOALS)S.done[g.id]=0;";
const own = "S.links=[{id:'own',a:'cpt',b:'bue',kind:'df',own:true,sub:true,sys:'roadm',km:6000,ch:[],day:200,ready:800,cut:0,mo:1}];";

test('#322 a delay while laying holds the lay ship; it does not start over', () => {
  const { ev, dom, errors } = load();
  ev(start + own);
  assert.equal(ev('layStart(S.links[0])'), 760);
  ev("S.day=770");
  const laid = ev('layDone(S.links[0],S.day)');
  assert.equal(laid, 0.25);
  // A storm: 20 days late, as the daily construction delay does it.
  ev("setCableReady(S.links[0],S.links[0].ready+20)");
  assert.equal(ev('S.links[0].ready'), 820);
  assert.ok(ev('S.day>=layStart(S.links[0])'), 'still laying: the ship stays on the map');
  assert.equal(ev('layDone(S.links[0],S.day)'), laid, 'nothing laid is lost');
  assert.equal(ev('prepSteps(S.links[0])'), 0, 'no paying for the survey and factory again');
  assert.equal(ev('layQuote(S.links[0])'), null);
  ev("UI.sel={type:'link',id:'own'};renderPanel()");
  const panel = () => dom.window.document.querySelector('#panelBody').textContent;
  assert.match(panel(), /at sea, laying/);
  assert.match(panel(), /1,500 of 6,000 km/);
  assert.doesNotMatch(panel(), /Survey, permits and the cable factory|Hurry/);
  // The ship waits out the delay, then lays the other 30 days' worth, never going backwards.
  let prev = laid;
  for (let d = 770; d < 820; d++) {
    ev('S.day=' + d);
    const q = ev('layDone(S.links[0],S.day)');
    assert.ok(q >= prev, `day ${d}: ${q} < ${prev}`);
    assert.ok(ev('S.day>=layStart(S.links[0])'), `day ${d}: the ship is at sea`);
    if (d <= 790) assert.equal(q, laid, `day ${d}: waiting out the storm`);
    prev = q;
  }
  assert.equal(ev('layDone(S.links[0],819.5)') < 1, true);
  assert.equal(ev('layDone(S.links[0],820)'), 1);
  // A second delay during the wait adds to it.
  ev(start + own + "S.day=770;setCableReady(S.links[0],810);S.day=780;setCableReady(S.links[0],820)");
  assert.equal(ev('S.links[0].lay.t'), 790, 'held until 780, then 10 days more');
  assert.equal(ev('layDone(S.links[0],790)'), 0.25);
  assert.ok(ev('layDone(S.links[0],791)') > 0.25);
  assert.equal(ev('layDone(S.links[0],820)'), 1);
  assert.deepEqual(errors, []);
});

test('#322 a held lay ship survives a save, and bad saved values are repaired', () => {
  const { ev, errors } = load();
  ev(start + own + "S.day=770;setCableReady(S.links[0],820)");
  const q = ev('layDone(S.links[0],795)');
  ev('S=migrate(JSON.parse(JSON.stringify(S)))');
  assert.equal(ev('layDone(S.links[0],795)'), q);
  assert.equal(ev('layDone(S.links[0],770)'), 0.25);
  // Junk from an edited save, or on a cable that is not your own subsea build, goes away.
  ev("S.links[0].lay={s:'x',q:7,t:-5};S=migrate(JSON.parse(JSON.stringify(S)))");
  const l = JSON.parse(ev('JSON.stringify(S.links[0].lay)'));
  assert.ok(l.q >= 0 && l.q <= 1 && l.s <= 770 && l.t <= 820, JSON.stringify(l));
  ev("S.links[0].lay=[1];S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.links[0].lay'), undefined);
  ev("S.links[0].sub=false;S.links[0].lay={s:760,q:.5,t:790};S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.links[0].lay'), undefined);
  // A finished cable drops it.
  ev(start + own + "S.day=770;setCableReady(S.links[0],820);S.day=819;dayTick()");
  assert.equal(ev('S.links[0].ready<=S.day'), true);
  assert.equal(ev('S.links[0].lay'), undefined);
  // Old saves (no lay field) lay as before.
  ev(start + own + "S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('layStart(S.links[0])'), 760);
  assert.equal(ev('layDone(S.links[0],780)'), 0.5);
  assert.deepEqual(errors, []);
});
})();

// ─── landing-towns ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Cables land where they really do: Israel's at Tel Aviv, Iran's at Bandar Abbas. A wave an older save holds on a cable
// that used to land in Jerusalem keeps its cable (CAB_MOVED): the new landing, then overland.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('Tel Aviv and Bandar Abbas are landing towns, and old Jerusalem waves keep their cable', () => {
  const { ev, errors } = load();
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip()");
  assert.ok(ev("cablesFor('nic','tlv').length>=2&&cablesFor('nic','jer').length===0"), 'Cyprus cables come ashore at Tel Aviv');
  assert.ok(ev("['dxb','fuj','mct'].every(c=>cablesFor('bnd',c).length>0)"), 'Bandar Abbas has the Gulf cables and the line to Oman');
  ev("const o=JSON.parse(JSON.stringify(S));o.pops.nic=o.pops.nic||JSON.parse(JSON.stringify(o.pops[o.home]));o.pops.jer=o.pops.jer||JSON.parse(JSON.stringify(o.pops[o.home]));o.links.push({id:'old',a:'nic',b:'jer',kind:'wave',tier:1,cable:'medn',km:400,ready:0,day:0,cut:0,mo:100});window.__m=migrate(o)");
  assert.equal(ev("__m.links.find(l=>l.id==='old').cable"), 'medn', 'the old wave keeps its cable');
  assert.ok(ev("cablePair('medn','nic','jer').km") > ev("cablePair('medn','nic','tlv').km"), 'and runs on overland from Tel Aviv');
  assert.deepEqual(errors, []);
});

test('#496 Namibia\'s cables land at Swakopmund, and old Windhoek waves keep theirs', () => {
  const { ev, errors } = load();
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip()");
  const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
  assert.deepEqual(J("CABLE_PAIRS.filter(p=>p.a==='swk'||p.b==='swk').map(p=>p.cid+':'+(p.a==='swk'?p.b:p.a)).sort()"), ['equi:cpt', 'equi:jam', 'equi:lag', 'wacs:cpt', 'wacs:lad']);
  assert.ok(ev("!landing('wdh')&&overland('swk','wdh')&&dfAllowed('swk','wdh')"), 'Windhoek is reached over land');
  const old = [['equi', 'lag', 'wdh'], ['equi', 'wdh', 'cpt'], ['equi', 'jam', 'wdh'], ['wacs', 'lad', 'wdh'], ['wacs', 'wdh', 'cpt']];
  ev(`window.__o=JSON.parse(JSON.stringify(S));for(const c of ['lag','wdh','cpt','jam','lad'])__o.pops[c]=__o.pops[c]||JSON.parse(JSON.stringify(__o.pops[__o.home]));${JSON.stringify(old)}.forEach(([cable,a,b],i)=>__o.links.push({id:'old'+i,a,b,kind:'wave',tier:1,cable,km:2000,ready:0,day:0,cut:0,mo:100}));window.__m=migrate(__o)`);
  old.forEach(([cable, a, b], i) => {
    assert.deepEqual(J(`(l=>[l.cable,l.a,l.b,linkUnits(l)])(__m.links.find(l=>l.id==='old${i}'))`), [cable, a, b, J(`cablePair('${cable}','${a === 'wdh' ? 'swk' : a}','${b === 'wdh' ? 'swk' : b}').units`)]);
  });
  // a repair ship comes in by Swakopmund, as it does for a wave that ends there, not round by the far end
  const sea = (b) => J(`(()=>{const km=cablePair('equi','lag','${b}').km,l={a:'lag',b:'${b}',cable:'equi',km},i={st:1-(100+(${b === 'wdh'}?kmBetween('swk','wdh'):0))/km},D=shipFrom(i,l),s=SHIPS.find(x=>x.home==='cpt');return [Math.round(D.dist.get('cpt')/10),shipEnd(s,l,D)];})()`);
  assert.deepEqual(sea('wdh'), sea('swk'));
  assert.equal(sea('wdh')[1], 'b');
  assert.deepEqual(errors, []);
});

test('the cable from Cyprus lands at Tartus, and an old Damascus wave keeps it (#441)', () => {
  const { ev, errors } = load();
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip()");
  assert.deepEqual([...ev("['tts','dam'].map(c=>cablesFor('nic',c).map(p=>p.cid).join())")], ['ugar', '']);
  assert.ok(ev("overland('tts','dam')"), 'Damascus is joined over land');
  ev("const o=JSON.parse(JSON.stringify(S));o.pops.nic=JSON.parse(JSON.stringify(o.pops[o.home]));o.pops.dam=JSON.parse(JSON.stringify(o.pops[o.home]));o.links.push({id:'old',a:'nic',b:'dam',kind:'wave',tier:1,cable:'ugar',km:400,ready:0,day:0,cut:0,mo:100});window.__m=migrate(o)");
  assert.equal(ev("__m.links.find(l=>l.id==='old').cable"), 'ugar', 'the old wave keeps its cable');
  assert.ok(ev("cablePair('ugar','dam','nic').km") > ev("cablePair('ugar','nic','tts').km"), 'and runs on overland from Tartus');
  assert.deepEqual(errors, []);
});
})();

// ─── own-cable-landing ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #305, #308: your own subsea cable lands on the city's dot, also where the map nudges a city off its exact spot.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('#305 an own subsea cable ends on both cities, nudged or not', () => {
  const { ev, dom, errors } = load();
  try {
    ev("ACT.start({});S.cash=1e12;S.lvl=13;S.won=true;for(const g of GOALS)S.done[g.id]=0");
    // Fujairah and Barcelona are drawn a few pixels away from their exact lon/lat.
    for (const [a, b] of [['fuj', 'bom'], ['bcn', 'mrs']]) {
      ev(`for(const city of ['${a}','${b}'])if(!S.pops[city])ACT.buildPop({city});UI.lmode='df';UI.dfSrc='cable';UI.pending={a:'${a}',b:'${b}'};UI.seaDesign='standard';ACT.orderCable()`);
      const l = JSON.parse(ev('JSON.stringify(S.links.at(-1))'));
      assert.deepEqual([l.a, l.b, l.own, l.sub, Array.isArray(l.seaPath)], [a, b, true, true, true], `${a}–${b} cable ordered`);
      ev('GEO.clear()');
      const g = JSON.parse(ev('JSON.stringify(linkGeom(S.links.at(-1)).pts)'));
      const A = JSON.parse(ev(`JSON.stringify([CITY.${a}.x,CITY.${a}.y])`)), B = JSON.parse(ev(`JSON.stringify([CITY.${b}.x,CITY.${b}.y])`));
      const W = ev('W'), at = (p, c) => Math.abs(p[1] - c[1]) < 1e-9 && Math.abs(((p[0] - c[0]) % W + W + W / 2) % W - W / 2) < 1e-9;
      assert.ok(at(g[0], A), `${a}–${b} starts on ${a}: ${g[0]} vs ${A}`);
      assert.ok(at(g[g.length - 1], B), `${a}–${b} ends on ${b}: ${g[g.length - 1]} vs ${B}`);
      // The map line keeps the surveyed route in between, and the saved path stays the real one.
      assert.equal(g.length, l.seaPath.length);
      const ll = JSON.parse(ev(`JSON.stringify([CITY.${a}.lon,CITY.${a}.lat])`));
      assert.ok(Math.abs(l.seaPath[0][0] - ll[0]) < 1e-9 && Math.abs(l.seaPath[0][1] - ll[1]) < 1e-9, 'saved path starts at the real landing');
    }
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});

// #416: inland hubs where the game's cables land (Nairobi, Johannesburg, Khartoum, Atlanta, Montreal) had no sea within
// reach of their marker, so a cable of your own could not start there. It now starts from the shore where their cables
// come ashore, the overland leg counted in its length. Bogotá's cables now land on the coast (tests/world.test.js).
test('#416 an own subsea cable lands in inland cable hubs, and every cable landing has a sea route', () => {
  const { ev, errors, dom } = load();
  try {
    ev("ACT.start({});S.cash=1e12;S.lvl=13;S.won=true;for(const g of GOALS)S.done[g.id]=0");
    assert.deepEqual(JSON.parse(ev('JSON.stringify(CITIES.filter(c=>landing(c.id)&&!seaPorts(c.id).length).map(c=>c.id))')), [], 'every landing city has a port');
    for (const [a, b] of [['mrs', 'nbo'], ['jed', 'krt'], ['mia', 'ctg']]) assert.equal(ev(`ownCabWhy('${a}','${b}')`), '', `${a}–${b} can be laid`);
    // Marseille–Nairobi: comes ashore near Mombasa, about as long as an older save's EASSy wave on that route.
    const km = ev("seaRoutes('mrs','nbo')[0].km"), have = ev("cablePair('eassy','nbo','mrs').km");
    assert.ok(km > 0.7 * have && km < 1.4 * have, `${Math.round(km)} km against the cable's ${Math.round(have)} km`);
    ev("for(const city of ['mrs','nbo'])if(!S.pops[city])ACT.buildPop({city});UI.lmode='df';UI.dfSrc='cable';UI.pending={a:'mrs',b:'nbo'};UI.seaDesign='standard';ACT.orderCable()");
    const l = JSON.parse(ev('JSON.stringify(S.links.at(-1))'));
    assert.deepEqual([l.a, l.b, l.own, l.sub], ['mrs', 'nbo', true, true], 'ordered');
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});
})();

// ─── sea-cable-rules ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #484: which two cities may have your own subsea cable. Across the sea always; on one landmass when a real cable
// runs there or the sea lies between them (Jerusalem to Athens, Cairo to Singapore), never between two inland hubs;
// and Istanbul reaches the Mediterranean through the Turkish Straits.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('#484 a cable may join landing stations the sea lies between, on one landmass too', () => {
  const { ev, dom, errors } = load();
  try {
    ev("ACT.start({});S.cash=1e12;S.lvl=13;S.won=true;for(const g of GOALS)S.done[g.id]=0");
    const why = (a, b) => ev(`ownCabWhy('${a}','${b}')`);
    // The issue's routes, which used to be "on land": each now has a sea route and may be laid (Israel's from Tel Aviv,
    // where its cables land since Jerusalem stopped standing in for it).
    for (const [a, b] of [['tlv', 'ath'], ['bey', 'ath'], ['ist', 'cai'], ['ist', 'ath'], ['cai', 'sin']]) {
      assert.equal(ev(`landmass(CITY['${a}'],CITY['${b}'])`), true, `${a}–${b} shares a landmass`);
      assert.equal(why(a, b), '', `${a}–${b}: ${why(a, b)}`);
      assert.ok(ev(`ownCabKm('${a}','${b}')`) < 2 * ev(`kmBetween('${a}','${b}')`), `${a}–${b} goes by a sensible sea route`);
    }
    // Those that already worked still do.
    for (const [a, b] of [['tlv', 'mla'], ['jib', 'sin'], ['mrs', 'bcn']]) assert.equal(why(a, b), '', `${a}–${b}`);
    // Two inland hubs, or a coast with land in between, still dig fiber.
    for (const [a, b] of [['fra', 'par'], ['mrs', 'ham'], ['lis', 'bio'], ['mad', 'bcn']]) {
      assert.equal(ev(`seaCab('${a}','${b}')`), false, `${a}–${b}`);
      assert.match(why(a, b), /on land/);
    }
    // A sea route far longer than the land one is refused, and says why.
    ev("SEA_SHARES.set('ham|mrs',true)");
    assert.match(why('mrs', 'ham'), /more than twice the 1,189 km over land/);
    // The Turkish Straits: from Istanbul the route leaves through the Aegean, not round the Black Sea's shores.
    const p = JSON.parse(ev("JSON.stringify(seaRoutes('ist','cai')[0].pts)"));
    assert.ok(p.some(([lon, lat]) => lon > 23 && lon < 28 && lat > 35 && lat < 40), 'through the Aegean');
    // The link window offers it: Jerusalem to Athens shows the own-cable button and the cable can be ordered.
    ev("for(const city of ['tlv','ath'])if(!S.pops[city])ACT.buildPop({city});UI.lmode='df';UI.dfSrc='build';openLinkModal('tlv','ath')");
    assert.match(ev("$('modalCard').innerHTML"), /Lay your own subsea cable/);
    ev("UI.dfSrc='cable';UI.pending={a:'tlv',b:'ath'};UI.seaDesign='standard';ACT.orderCable()");
    const l = JSON.parse(ev('JSON.stringify(S.links.at(-1))'));
    assert.deepEqual([l.a, l.b, l.own, l.sub], ['tlv', 'ath', true, true]);
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});
})();

// ─── ship-clearance ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Cable ships at anchor keep clear of their port's marker, so a tap on the city picks the city; and the map zooms in
// further than before, for dense regions like Boston or Washington.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, code) => JSON.parse(ev(`JSON.stringify(${code})`));
// Marseille has two club ships in port. Zoomed out, a few km of sea is no distance on screen.
const view = (ev, z) => ev(`ACT.start({});S.fleet=S.fleet||{};UI.sel=null;const C=CITY.mrs;cam.x=C.x;cam.y=C.y;cam.z=${z};draw(0)`);
const city = ev => J(ev, "(()=>{const C=CITY.mrs,[x,y]=toS(C.x,C.y,0);return {x,y}})()");
const ships = ev => J(ev, "SHIP_HITS.filter(h=>h.it.s&&h.it.s.home==='mrs').map(h=>({x:h.x,y:h.y,r:h.r}))");

test("a tap on the city's marker picks the city, even with a ship close by", () => {
  const { ev, errors } = load();
  view(ev, 1.2);
  const c = city(ev);
  // Put a ship's hit circle right over the city, as the old anchorage could.
  ev(`SHIP_HITS.unshift({x:${c.x},y:${c.y + 6},r:20,it:SHIP_HITS.find(h=>h.it.s).it})`);
  ev(`(()=>{const r=cv.getBoundingClientRect();UI.drag={mode:'pan',moved:false,sx:${c.x}+r.left,sy:${c.y}+r.top};endPtr({pointerId:1,clientX:${c.x}+r.left,clientY:${c.y}+r.top})})()`);
  assert.deepEqual(J(ev, 'UI.sel'), { type: 'city', id: 'mrs' });
  assert.deepEqual(errors, []);
});
})();

// ─── subsea-upgrade-timing ─────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A 15,000 km cable of your own: 100 days of laying at the end of the build, and a second lay ship saves 50.
function setup(ev, sub = true) {
  ev(`ACT.start({});S.cash=1e11;S.lvl=13;S.day=100;for(const g of GOALS)S.done[g.id]=0;
    S.links=[{id:'cable',a:'lag',b:'bde',kind:'df',own:true,sub:${sub},sys:'roadm',km:15000,ch:[],day:100,ready:1000,cut:0,mo:1}];`);
}

// Crews cut a land build to half its planned time at most (#203): plan these builds long enough that crews can still
// bring them to tomorrow, so the tests below check the price and the one-click purchase.
function plannedLong(ev) {
  ev('S.links[0].day=101-Math.ceil(dfBuildDays(S.links[0].km)/2)');
}

function dates(ev) {
  return JSON.parse(ev('JSON.stringify([S.links[0].ready,S.links[0].subterminal,S.links[0].subengineering])'));
}

test('upgrades queued during construction follow a second lay ship and keep their 30/180-day commissioning time', () => {
  const { ev, dom, errors } = load();
  try {
    setup(ev);
    ev("ACT.subUpgrade({id:'cable',k:'terminal'});ACT.subUpgrade({id:'cable',k:'engineering'})");
    assert.deepEqual(dates(ev), [1000, 1030, 1180]);
    const paid = ev('S.links[0].paid');
    ev("ACT.layShip({id:'cable'})");
    assert.deepEqual(dates(ev), [950, 980, 1130]);
    const cash = ev('S.cash');
    ev("ACT.layShip({id:'cable'})");
    assert.equal(ev('S.cash'), cash, 'one second ship: a second booking charges nothing');
    assert.deepEqual(dates(ev), [950, 980, 1130], 'commissioning cannot be rushed further through the cable');
    ev("UI.sel={type:'link',id:'cable'};renderPanel()");
    assert.equal(dom.window.document.querySelector('#panelBody [data-act=layShip]'), null);
    assert.equal(ev('S.links[0].paid'), paid, 'no second upgrade charge');
    ev('S=migrate(JSON.parse(JSON.stringify(S)))');
    assert.deepEqual(dates(ev), [950, 980, 1130], 'save round trip preserves commissioning windows');
    ev('S.day=979');assert.equal(ev("subUpgradeReady(S.links[0],'terminal')"), false);
    ev('S.day=980');assert.equal(ev("subUpgradeReady(S.links[0],'terminal')"), true);
    ev('S.day=1129');assert.equal(ev("subUpgradeReady(S.links[0],'engineering')"), false);
    ev('S.day=1130');assert.equal(ev("subUpgradeReady(S.links[0],'engineering')"), true);
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});

test('old saves repair excessive pending waits without changing valid dates, charges or installed upgrades', () => {
  const { ev, dom } = load();
  try {
    setup(ev);
    ev(`const incoming=JSON.parse(JSON.stringify(S));incoming.day=500;const template=incoming.links[0];incoming.links=[
      {...template,id:'finished',ready:101,subterminal:1030,subengineering:1180,paid:8e7},
      {...template,id:'building',ready:600,subterminal:1030,subengineering:1180},
      {...template,id:'recently-finished',ready:490,subterminal:1030,subengineering:1180},
      {...template,id:'recent',ready:101,subterminal:520,subengineering:650},
      {...template,id:'installed',ready:101,subterminal:80,subengineering:400},
      {...template,id:'bundled',ready:600,subterminal:600,subengineering:600},
      {...template,id:'bare',ready:101}
    ];S=migrate(incoming);`);
    const result = JSON.parse(ev('JSON.stringify(S.links.map(l=>[l.subterminal,l.subengineering]))'));
    assert.deepEqual(result, [[131, 281], [630, 780], [520, 670], [520, 650], [80, 400], [600, 600], [null, null]]);
    assert.equal(ev('S.links[0].paid'), 8e7);
    assert.equal(ev('S.links[0].ready'), 101);
    assert.equal(ev("subUpgradeReady(S.links[0],'terminal')&&subUpgradeReady(S.links[0],'engineering')"), true, 'elapsed commissioning time is credited');
    ev('S=migrate(JSON.parse(JSON.stringify(S)))');
    assert.deepEqual(JSON.parse(ev('JSON.stringify(S.links.map(l=>[l.subterminal,l.subengineering]))')), result, 'loading again does not restart or shorten legitimate timers');
    ev('S.day=510;S=migrate(JSON.parse(JSON.stringify(S)))');
    assert.deepEqual(JSON.parse(ev('JSON.stringify(S.links.map(l=>[l.subterminal,l.subengineering]))')), result, 'elapsed repair time is retained');
  } finally { dom.window.close(); }
});

test('one-click completion on land costs the same as repeated crew hires', () => {
  const { ev, dom, errors } = load();
  try {
    setup(ev, false);
    plannedLong(ev);
    ev("UI.sel={type:'link',id:'cable'};renderPanel()");
    const button = [...dom.window.document.querySelectorAll('#panelBody [data-act=crews]')].find(b => JSON.parse(b.dataset.args).all);
    assert.ok(button && !button.disabled, 'one-click option is available');
    const cash = ev('S.cash');
    assert.ok(button.textContent.includes(ev('fmt$(30*Math.round(15000+15000*6))')), 'full price is shown before purchase');
    button.click();
    const bulkReady = ev('S.links[0].ready'), bulkCash = ev('S.cash');
    assert.equal(bulkReady, 101);
    assert.equal(cash - bulkCash, 30 * 105000);
    const after = [...dom.window.document.querySelectorAll('#panelBody [data-act=crews]')];
    assert.ok(after.every(b => b.disabled), 'both options stop at one day');
    ev("ACT.crews({id:'cable',all:1})");
    assert.equal(ev('S.cash'), bulkCash, 'repeat submission cannot charge again');
    setup(ev, false);
    plannedLong(ev);
    ev("for(let i=0;i<30;i++)ACT.crews({id:'cable'})");
    assert.equal(ev('S.links[0].ready'), bulkReady);
    assert.equal(ev('S.cash'), bulkCash);
    // At sea crews cannot help: no crew buttons, and the action does nothing.
    setup(ev);
    ev("UI.sel={type:'link',id:'cable'};renderPanel();ACT.crews({id:'cable',all:1})");
    assert.equal(dom.window.document.querySelector('#panelBody [data-act=crews]'), null);
    assert.equal(ev('S.links[0].ready'), 1000);
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});
})();

// ─── wave-premium-crossing ─────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A wave across the China border keeps whether it was bought as a premium crossing: its panel says which crossing
// it is and how much it loses there, and the city panel tags premium ones, so the choice is visible after buying.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e9;S.lvl=13;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;";
const panel = ev => ev("document.getElementById('panel').textContent");
const pop = c => `S.pops.${c}={day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:3};`;

test('a premium crossing bought in the link modal shows in the wave and city panels', () => {
  const { ev, errors } = load();
  ev(start + "" + pop('hkg') + pop('sha') + 'compute()');
  ev("S.cnLic={state:'ok'};openLinkModal('hkg','sha');UI.cnPrem=true;ACT.buildLink({tier:0})");
  const id = ev("(S.links.find(l=>l.a!==l.b&&[l.a,l.b].sort().join()==='hkg,sha')||{}).id");
  assert.ok(id, 'the wave was bought');
  assert.equal(ev(`S.links.find(l=>l.id==='${id}').premium`), true);
  ev(`selectLink('${id}')`);
  assert.match(panel(ev), /China border crossing/);
  assert.match(panel(ev), /Premium · ~3% loss/);
  ev("UI.tab='links';selectCity('hkg')");
  assert.match(panel(ev), /Shanghai[^→]* premium 10G/);
  assert.deepEqual(errors, []);
});
})();
