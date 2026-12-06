// Puzzles, Architect runs and the weekly content. (part 1 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── puzzle-sheet ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The puzzle sheet on phones: a status bar that stays put, the one thing to fix next, delivered flows as chips, and a
// map that leaves out what the puzzle does not need (far cities gone, idle stepping stones as nameless dots).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A tour of West Africa, after the first 2026-W45 (kept here, as published weeks get re-solved when prices move): content
// in Abidjan, eyeballs in Niamey, Accra and Dakar, Lagos as a stepping stone.
const W45 = JSON.stringify({ v: 2, key: '2026-W45', theme: 'tour', cities: ['abj', 'nim', 'acc', 'dkr'], src: ['abj'], dem: [{ t: 'eye', a: 'nim', g: 20 }, { t: 'eye', a: 'acc', g: 10 }, { t: 'eye', a: 'dkr', g: 30 }], via: ['lag'], avoid: [], budget: 1850000, twist: {}, name: { l: 'puzzles_weekly.name_tour_de_reg', p: { reg: 'AF' } }, joke: { l: 'puzzles_weekly.joke_a_road_trip_for_photons', p: {} }, ref: { one: 1687496, three: 1800000 } });
const begin = (ev) => ev(`pzBegin(pzWkValid(${W45},'2026-W45'));ACT.pzPop({city:'abj'})`);
const L = (ev, a, b) => ev(`ACT.pzLinkTo({a:'${a}',b:'${b}'});ACT.pzLink({tier:1});closeModal()`);
const tree = (ev) => { L(ev, 'abj', 'acc'); L(ev, 'acc', 'lag'); L(ev, 'lag', 'nim'); L(ev, 'abj', 'dkr'); ev('if(UI.pzMk)ACT.pzMkSkip();pzRender()'); };
const box = (dom) => dom.window.document.getElementById('pzBox');

test('the sheet is three goals in plain words, one per star, and the one to work on says what to do and shows where', () => {
  const { ev, dom, errors } = load();
  begin(ev);
  const top = () => box(dom).querySelector('.pztop');
  assert.ok(top().querySelector('[data-act="pzUndo"]') && top().querySelector('[data-act="puzzleMenu"]'), 'undo and the menu stay in the bar');
  const goals = () => [...top().querySelectorAll('.pzgoal')];
  const cur = () => top().querySelector('.pzgoal.cur');
  assert.equal(goals().length, 3);
  assert.match(goals()[1].textContent, /Stay under budget.*of \$1\.85M/, 'the budget goal carries spent of budget');
  assert.match(cur().textContent, /Get all the traffic there.*Nothing reaches (Niamey|Accra|Dakar) yet/, 'first: what does not arrive');
  assert.ok(JSON.parse(cur().querySelector('.pzshow').dataset.args).c, 'Show me points at that city');
  assert.equal(ev('UI.pzMark.cities.length'), 1, 'and the map rings it');
  tree(ev);
  assert.equal(goals().filter((g) => g.classList.contains('done')).length, 2, 'delivered and within budget: two stars');
  assert.match(cur().textContent, /Survive any one cut.*If .+ is cut, [\d.]+ Gbps is lost on the way to .*(Niamey|Accra)/, 'then the worst cut and who it hurts');
  const look = JSON.parse(cur().querySelector('.pzshow').dataset.args);
  assert.ok(look.u, 'Show me points at the cut');
  assert.ok(ev('!!UI.pzMark.link&&UI.pzMark.cities.length>=1'), 'the map marks the link and rings the cities');
  ev('cam.x=0;cam.y=0');
  cur().querySelector('.pzshow').click();
  assert.ok(ev('Math.abs(cam.x)>100'), 'a tap brings it into view');
  ev('draw(0)');
  ev("S.pz.budget=1000;UI.pzEv=null;pzRender()");
  assert.match(cur().textContent, /Stay under budget.*You are .+ over/, 'the budget comes before the cut, in star order');
  assert.equal(ev('UI.pzMark'), null, 'nothing to mark for money');
  assert.deepEqual(errors, []);
});

test('the map leaves out far cities and quiets idle stepping stones, but not the puzzle\'s own or yours', () => {
  const { ev, errors } = load();
  begin(ev);
  assert.equal(ev("pzKind('tip')"), null, 'Tripoli is far from the puzzle: not a city here');
  assert.equal(ev("pzHide('tip')"), true, 'and not drawn');
  assert.equal(ev("pzKind('dla')"), 'off', 'Douala is close: a stepping stone');
  assert.equal(ev("pzQuiet('dla')"), true, 'a nameless dot while it has no part');
  assert.equal(ev("pzQuiet('nim')||pzQuiet('abj')"), false, 'the puzzle\'s cities keep their names');
  ev("UI.sel={type:'city',id:'dla'}");
  assert.equal(ev("pzQuiet('dla')"), false, 'picked: named');
  ev("UI.sel=null;ACT.pzPop({city:'dla'})");
  assert.equal(ev("pzQuiet('dla')"), false, 'a POP there: named');
  ev("ACT.pzUndo();cam.z=UI.pzZ0*2.5");
  assert.equal(ev("pzQuiet('dla')"), false, 'zoomed in close: named');
  ev('cam.z=UI.pzZ0;draw(0)');
  assert.deepEqual(errors, []);
});

})();

// ─── puzzles ───────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Puzzle mode (#190), with traffic: small builds that carry real flows, routed by the game's own compute(), with stars,
// no clock, and a main save that is never touched.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const SV = require('../scripts/lib/puzzle-solver');
const { lit } = require('../scripts/lib/js-literal');

/* Reference solutions, played through the player's own actions. A link is [a, b, route ('land' or a cable id), tier
   (0 = 10G, 1 = 100G, 2 = 400G), same]: a further overland link on a pair takes a diverse route, or with same = k
   goes into the k-th trench already there (added from the link panel). ['@rt', city, model, count] sets a POP's
   routers (RG index), ['@route', flow, 'fast'] sends a circuit the lowest-latency way. `one` earns the delivery star,
   `three` all three: the three-star ones are the cheapest builds the solver (scripts/lib/puzzle-solver.js) found. */
const REF = {
  hello: { one: [['nyc', 'lon', 'grace', 0]], three: [['nyc', 'lon', 'grace', 0], ['nyc', 'lon', 'amitie', 0]] },
  eurotrip: { one: [['ams', 'lon', 'nshuttle', 1], ['ams', 'fra', 'land', 1]], three: [['ams', 'lon', 'concerto', 1], ['ams', 'lon', 'nshuttle', 1], ['ams', 'fra', 'land', 1], ['ams', 'fra', 'land', 1]] },
  bigboat: { one: [['fra', 'par', 'land', 1], ['fra', 'par', 'land', 1]], three: [['fra', 'par', 'land', 1], ['fra', 'par', 'land', 1], ['fra', 'par', 'land', 1]] },
  shining: { one: [['nyc', 'chi', 'land', 1], ['dal', 'sjc', 'land', 1], ['nyc', 'dal', 'land', 1]], three: [['nyc', 'chi', 'land', 1], ['nyc', 'chi', 'land', 1], ['chi', 'sjc', 'land', 1], ['dal', 'sjc', 'land', 1], ['nyc', 'dal', 'land', 1]] },
  downunder: { one: [['syd', 'mel', 'land', 1], ['syd', 'bne', 'land', 1], ['mel', 'adl', 'land', 1]], three: [['syd', 'mel', 'land', 1], ['syd', 'bne', 'land', 1], ['mel', 'adl', 'land', 1], ['bne', 'adl', 'land', 1]] },
  edgelord: { one: [['@rt', 'ams', 5, 1], ['@rt', 'lon', 5, 1], ['ams', 'lon', 'nshuttle', 2], ['ams', 'lon', 'circe', 1]], three: [['@rt', 'ams', 5, 1], ['@rt', 'lon', 5, 1], ['ams', 'lon', 'concerto', 2], ['ams', 'lon', 'nshuttle', 2], ['ams', 'lon', 'circe', 1]] },
  hubcap: { one: [['@rt', 'lon', 5, 1], ['lon', 'par', 'pasdc', 1], ['lon', 'ams', 'concerto', 1], ['lon', 'ams', 'circe', 1], ['lon', 'ams', 'nshuttle', 1], ['lon', 'par', 'pasdc', 1], ['ams', 'fra', 'land', 1], ['ams', 'fra', 'land', 1]], three: [['@rt', 'lon', 5, 1], ['lon', 'par', 'chn', 1], ['lon', 'par', 'pasdc', 1], ['ams', 'fra', 'land', 1], ['lon', 'ams', 'concerto', 1], ['lon', 'ams', 'circe', 1], ['lon', 'ams', 'nshuttle', 1], ['lon', 'par', 'chn', 1], ['lon', 'par', 'pasdc', 1], ['ams', 'fra', 'land', 1], ['ams', 'fra', 'land', 1], ['lon', 'ams', 'uly', 1]] },
  flash: { one: [['nyc', 'lon', 'hibx', 1]], three: [['nyc', 'lon', 'grace', 1], ['nyc', 'lon', 'hibx', 0]] },
  baltic: { one: [['fra', 'hel', 'clion', 1], ['tll', 'hel', 'elisa', 1], ['@route', 1, 'fast']], three: [['fra', 'hel', 'clion', 1], ['tll', 'hel', 'elisa', 1], ['fra', 'tll', 'land', 1], ['@route', 1, 'fast']] },
  fjord: { one: [['par', 'lon', 'pasdc', 1], ['svg', 'lon', 'tampn', 1], ['@route', 1, 'fast']], three: [['par', 'lon', 'pasdc', 1], ['svg', 'lon', 'tampn', 1], ['par', 'cph', 'land', 1], ['cph', 'svg', 'land', 1], ['@route', 1, 'fast']] },
  braces: { one: [['nyc', 'dub', 'havf', 1], ['lon', 'dub', 'celtix', 1]], three: [['nyc', 'lon', 'grace', 1], ['nyc', 'dub', 'havf', 1], ['lon', 'dub', 'celtix', 1]] },
  sharks: { one: [['lis', 'mad', 'land', 1], ['lis', 'bcn', 'land', 1], ['par', 'mil', 'land', 1], ['par', 'mrs', 'land', 1], ['bcn', 'mrs', 'land', 1]], three: [['lis', 'mad', 'land', 1], ['lis', 'mad', 'land', 1], ['lis', 'bcn', 'land', 1], ['mad', 'bcn', 'land', 1], ['par', 'mil', 'land', 1], ['par', 'mrs', 'land', 1], ['mil', 'bcn', 'land', 1], ['bcn', 'mrs', 'land', 1]] },
  nofra: { one: [['ams', 'dus', 'land', 1], ['ams', 'dus', 'land', 1], ['ber', 'ham', 'land', 1], ['muc', 'zrh', 'land', 1], ['muc', 'dus', 'land', 1], ['ham', 'dus', 'land', 1]], three: [['ams', 'ham', 'land', 1], ['ams', 'dus', 'land', 1], ['ams', 'dus', 'land', 1], ['ber', 'ham', 'land', 1], ['ber', 'ham', 'land', 1], ['muc', 'zrh', 'land', 1], ['muc', 'dus', 'land', 1], ['zrh', 'dus', 'land', 1], ['ham', 'dus', 'land', 1]] },
  fire: { one: [['tok', 'hkg', 'adc', 1], ['hkg', 'sin', 'sjc2', 1], ['sin', 'syd', 'indigo', 1], ['syd', 'tok', 'guam', 1]], three: [['tok', 'hkg', 'adc', 1], ['hkg', 'sin', 'sjc2', 1], ['sin', 'syd', 'indigo', 1], ['syd', 'tok', 'guam', 1]] },
  suez: { one: [['fra', 'mrs', 'land', 1], ['sin', 'mrs', 'peace', 1]], three: [['fra', 'mrs', 'land', 1], ['fra', 'mrs', 'land', 0], ['sin', 'mrs', 'peace', 1], ['sin', 'bom', 'smw6', 0], ['mrs', 'bom', 'twoaf', 0]] },
  kiwi: { one: [['sea', 'lax', 'land', 1], ['akl', 'syd', 'tasman', 1], ['akl', 'hnl', 'hwk', 1], ['hnl', 'lax', 'seaus', 1]], three: [['sea', 'hnl', 'hwk', 1], ['sea', 'lax', 'land', 1], ['akl', 'syd', 'scx', 1], ['akl', 'syd', 'tasman', 1], ['akl', 'hnl', 'hwk', 1], ['akl', 'suv', 'scx', 1], ['hnl', 'suv', 'scx', 1], ['hnl', 'lax', 'seaus', 1]] },
  samba: { one: [['mia', 'for', 'monet', 1], ['sao', 'rio', 'land', 1], ['sao', 'for', 'land', 1]], three: [['mia', 'for', 'monet', 1], ['mia', 'for', 'sam1', 1], ['sao', 'rio', 'land', 1], ['sao', 'for', 'land', 1], ['rio', 'for', 'land', 1]] },
  ports: { one: [['@rt', 'zrh', 4, 1], ['zrh', 'mil', 'land', 0], ['zrh', 'mil', 'land', 0], ['zrh', 'muc', 'land', 0], ['zrh', 'muc', 'land', 0], ['zrh', 'fra', 'land', 0], ['zrh', 'fra', 'land', 0], ['zrh', 'par', 'land', 0], ['zrh', 'par', 'land', 0], ['zrh', 'vie', 'land', 0], ['zrh', 'vie', 'land', 0], ['zrh', 'prg', 'land', 0], ['zrh', 'prg', 'land', 0]], three: [['@rt', 'zrh', 5, 1], ['zrh', 'mil', 'land', 0], ['zrh', 'mil', 'land', 0], ['zrh', 'mil', 'land', 0], ['zrh', 'muc', 'land', 0], ['zrh', 'muc', 'land', 0], ['zrh', 'muc', 'land', 0], ['zrh', 'fra', 'land', 0], ['zrh', 'fra', 'land', 0], ['zrh', 'fra', 'land', 0], ['zrh', 'par', 'land', 0], ['zrh', 'par', 'land', 0], ['zrh', 'par', 'land', 0], ['zrh', 'vie', 'land', 0], ['zrh', 'vie', 'land', 0], ['zrh', 'vie', 'land', 0], ['zrh', 'prg', 'land', 0], ['zrh', 'prg', 'land', 0], ['zrh', 'prg', 'land', 0]] },
};

function build(ev, steps) {
  for (const s of steps) {
    if (s[0] === '@rt') { const [, c, g, n] = s; if (!ev(`!!S.pops['${c}']`)) ev(`ACT.pzPop({city:'${c}'})`); if (g) ev(`ACT.pzRtModel({city:'${c}',g:${g}})`); for (let i = 1; i < n; i++) ev(`ACT.pzRtAdd({city:'${c}'})`); continue; }
    if (s[0] === '@route') { ev(`ACT.pzRoute({i:${s[1]},m:'${s[2]}'})`); continue; }
    const [a, b, via, tier, same] = s;
    if (!ev(`!!S.pops['${a}']`)) ev(`ACT.pzPop({city:'${a}'})`);
    if (same) ev(`(()=>{const ls=S.links.filter(l=>edgeKey(l)===edgeKey({a:'${a}',b:'${b}'})&&!l.cable),ts=[...new Set(ls.map(pzUnit))],l=ls.find(x=>pzUnit(x)===ts[${same - 1}]);ACT.pzAddPar({id:l.id,div:0});ACT.pzLink({tier:${tier}})})()`);
    else ev(`ACT.pzLinkTo({a:'${a}',b:'${b}'});ACT.pzVia({v:'${via}'});ACT.pzDiv({v:1});ACT.pzLink({tier:${tier || 0}})`);
  }
  ev('closeModal()');
}
const evalP = (ev) => JSON.parse(ev('JSON.stringify(pzEval())'));
const links = (steps) => steps.filter((s) => s[0] !== '@rt');

test('puzzle data: every puzzle is valid, carries traffic, its references earn their stars through the real routing, and budgets follow the teaching curve', () => {
  const { ev, errors } = load();
  SV.install(ev);
  const ids = JSON.parse(ev('JSON.stringify(PZ.map(p=>p.id))'));
  assert.ok(ids.length >= 16 && ids.length <= 20, '16 to 20 puzzles');
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
  assert.deepEqual(Object.keys(REF).sort(), ids.slice().sort(), 'every puzzle has a reference solution');
  assert.ok(ev("PZ.every(p=>PZ_PACKS.some(k=>k.id===p.pack)&&p.n&&p.j&&p.dem.length>=1&&pzCities(p).length>=2&&pzCities(p).length<=7&&[...pzCities(p),...(p.via||[]),...(p.avoid||[])].every(pzCityOk))"), 'cities exist and are playable');
  assert.ok(ev("PZ.every(p=>p.dem.every(f=>f.g>0&&(f.t==='eye'?(p.src||[]).length>0&&!p.src.includes(f.a):f.t==='l2'&&f.a!==f.b)))"), 'eyeballs have an origin, circuits two ends');
  assert.ok(ev("PZ.every(p=>!p.budget||(p.budget>=100000&&p.budget<=5e6))"), 'budgets are sane');
  assert.ok(ev("PZ_PACKS[0].need===0&&PZ_PACKS.every((k,i)=>!i||k.need>PZ_PACKS[i-1].need)"), 'packs unlock in order');
  assert.ok(ev("PZ_PACKS.every(k=>PZ.filter(p=>p.pack===k.id).length>=3)"), 'every pack has at least three puzzles');
  assert.ok(ev("PZ.filter(p=>p.pack==='hello'&&!p.budget).length>=2"), 'the first puzzles give the budget star away');
  // Slack over the cheapest 3-star build found: roomy first, tight at the end. Traffic Cops is tight on purpose: the
  // routing trick (a circuit on the lowest-latency path) is what brings it under budget.
  const SLACK = { hello: [0.15, 0.22], rodeo: [0.09, 0.13], cops: [0.03, 0.06], n1: [0.05, 0.08], final: [0.04, 0.07] };
  const meta = JSON.parse(ev('JSON.stringify(Object.fromEntries(PZ.map(p=>[p.id,{pack:p.pack,budget:p.budget}])))'));
  for (const id of ids) {
    ev(`pzBegin(pzDef('${id}'))`);
    build(ev, REF[id].one);
    let e = evalP(ev);
    assert.ok(e.goal, `${id}: the one-star reference delivers everything (${lit(e.flows.map((x) => [x.g, x.ms]))})`);
    ev('ACT.pzReset({})');
    assert.equal(evalP(ev).stars, 0, `${id}: reset clears it`);
    build(ev, REF[id].three);
    e = evalP(ev);
    assert.equal(e.stars, 3, `${id}: three stars (spend ${e.spend} of ${ev('S.pz.budget')}, n1 ${e.n1}, worst cut ${lit(e.worst)})`);
    const { pack, budget } = meta[id];
    if (!budget) continue;
    // The routers in the reference are the cheapest that carry it: the solver prices the same build the same.
    const L = links(REF[id].three), j = SV.judge(ev, L);
    assert.ok(j.three && Math.abs(j.spend - e.spend) < 1, `${id}: solver ${j.spend} vs game ${e.spend}`);
    const slack = budget / e.spend - 1, [lo, hi] = SLACK[pack];
    assert.ok(slack >= lo && slack <= hi, `${id}: ${(slack * 100).toFixed(1)}% slack, want ${lo * 100}-${hi * 100}%`);
  }
  assert.match(ev("PZ_PACKS[0].d"), /Roomy budgets/, 'the first pack does not promise "no budget"');
  assert.deepEqual(errors, []);
});

test('stars come from traffic: capacity, latency caps, best effort and N-1 under load', () => {
  const { ev, errors } = load();
  // Connected is not delivered: a 10G wave for 30G of London eyeballs gets 10G there.
  ev("pzBegin(pzDef('eurotrip'))");
  build(ev, [['ams', 'lon', 'nshuttle', 0], ['ams', 'fra', 'land', 1]]);
  let e = evalP(ev);
  assert.ok(!e.goal && Math.abs(e.flows[0].g - 10) < 0.1, `10G of 30G (${e.flows[0].g})`);
  assert.match(ev("document.getElementById('pzBox').textContent"), /Eyeballs in London(9\.\d|10\.0) Gbps \/ 30\.0 Gbps/);
  ev("ACT.pzTier({id:S.links[0].id,tier:1})");
  assert.ok(evalP(ev).goal, 'a 100G wave carries it');
  // N-1 under load: two trenches into Paris are connected after a cut, but one 100G wave cannot carry 150G.
  ev("pzBegin(pzDef('bigboat'))");
  build(ev, [['fra', 'par', 'land', 1], ['fra', 'par', 'land', 1, 1], ['fra', 'par', 'land', 1]]);
  e = evalP(ev);
  assert.ok(e.goal && !e.n1, 'still connected after a cut, but short');
  assert.equal(Math.round(e.worst.g), 50, 'cutting the trench with two waves leaves 100G for 150G: 50G drop');
  assert.match(ev("document.getElementById('pzBox').textContent"), /If Frankfurt ⇄ Paris is cut, 50\.\d Gbps is lost on the way to Paris/);
  build(ev, [['fra', 'par', 'land', 1, 2]]);
  assert.ok(evalP(ev).n1, 'two waves in each trench: either one carries Paris alone');
  // A latency cap: Grace Hopscotch is too slow for the traders; the eyeballs are best effort and may drop on a cut.
  ev("pzBegin(pzDef('flash'))");
  build(ev, [['nyc', 'lon', 'grace', 1]]);
  e = evalP(ev);
  assert.ok(!e.goal && e.flows[0].full && !e.flows[0].fast, 'all of the circuit, but at 29 ms');
  build(ev, [['nyc', 'lon', 'hibx', 0]]);
  e = evalP(ev);
  assert.equal(e.stars, 3, 'the fast cable for the circuit; when the big one is cut, only best effort drops');
  // A circuit follows the metrics unless told otherwise: the road to Tallinn is shorter, the light via Helsinki faster.
  ev("pzBegin(pzDef('baltic'))");
  build(ev, links(REF.baltic.three).filter((s) => s[0] !== '@route'));
  e = evalP(ev);
  assert.ok(!e.goal && e.flows[1].ms > 8.8, `the metric path is too slow (${e.flows[1].ms})`);
  assert.ok(ev("!!document.querySelector('#pzBox [data-act=pzRoute]')"), 'the card has the circuit\'s route switch');
  ev("document.querySelector('#pzBox [data-act=pzRoute][data-args*=fast]').click()");
  e = evalP(ev);
  assert.ok(e.goal && e.flows[1].ms <= 8.8, 'lowest latency goes via Helsinki');
  ev('ACT.pzUndo({})');
  assert.equal(ev("S.biz[0].route"), 'normal', 'undo takes the route back');
  // The main game's metric control works in a puzzle and moves the traffic: Backup only on the road pushes the
  // eyeballs through Helsinki too.
  ev("ACT.pzRoute({i:1,m:'fast'});ACT.selLink({id:S.links.find(l=>edgeKey(l)==='fra|tll').id})");
  assert.match(ev("document.getElementById('panelBody').textContent"), /Routing metric/);
  ev("ACT.setMetric({id:S.links.find(l=>edgeKey(l)==='fra|tll').id,v:'backup'})");
  assert.ok(ev("(R.load[S.links.find(l=>edgeKey(l)==='fra|tll').id]||0)<0.01"), 'nothing on a backup-only link while the others are up');
  ev('ACT.pzUndo({})');
  assert.ok(ev("!S.pairMet['fra|tll']"), 'undo takes the metric back');
  // Over budget loses the second star only.
  ev("pzBegin(pzDef('braces'))");build(ev, REF.braces.three);
  assert.equal(evalP(ev).stars, 3);
  ev('S.pz.budget=1000');
  assert.equal(evalP(ev).stars, 2);
  // A cable fails as a whole: two waves on one cable are one cut.
  ev("pzBegin(pzDef('kiwi'))");
  build(ev, [['akl', 'syd', 'scx', 1], ['akl', 'suv', 'scx', 1]]);
  assert.equal(ev("new Set(S.links.map(pzUnit)).size"), 1, 'one cable, one failure unit');
  assert.deepEqual(errors, []);
});

test('routers in a puzzle: ports, wave sizes and capacity as in the main game, priced into the budget', () => {
  const { ev, errors } = load();
  ev("pzBegin(pzDef('edgelord'))");
  build(ev, [['ams', 'lon', 'nshuttle', 0]]);
  // A Rusty Router lights 100G at most.
  ev("ACT.pzLinkTo({a:'ams',b:'lon'});ACT.pzVia({v:'concerto'})");
  assert.match(ev("document.querySelector('#modalCard .tierbtn[data-args*=\"2\"]').textContent"), /needs 400G routers/);
  assert.equal(ev("document.querySelector('#modalCard .tierbtn[data-args*=\"2\"]').disabled"), true);
  ev('closeModal()');
  // Eight ports: the ninth wave is refused, a second router makes room, and it is in the bill.
  for (let i = 0; i < 7; i++) ev("ACT.pzLinkTo({a:'ams',b:'lon'});ACT.pzVia({v:'nshuttle'});ACT.pzLink({tier:0})");
  assert.equal(ev('S.links.length'), 8);
  ev("ACT.pzLinkTo({a:'ams',b:'lon'})");
  assert.match(ev("document.getElementById('modalCard').textContent"), /No free router ports in Amsterdam, London/);
  ev("ACT.pzVia({v:'nshuttle'});ACT.pzLink({tier:0})");
  assert.equal(ev('S.links.length'), 8, 'no port, no wave');
  const sp0 = evalP(ev).spend;
  ev("ACT.pzRtAdd({city:'ams'});ACT.pzRtAdd({city:'lon'})");
  assert.equal(evalP(ev).spend - sp0, ev('2*pzRtCost(0,2)'), 'two second routers, priced as the main game prices them');
  ev("ACT.pzLinkTo({a:'ams',b:'lon'});ACT.pzVia({v:'nshuttle'});ACT.pzLink({tier:0})");
  assert.equal(ev('S.links.length'), 9);
  ev("ACT.pzRtRm({city:'ams'})");
  assert.equal(ev('S.pops.ams.routers'), 2, 'cannot drop a router whose ports are in use');
  // The city panel shows the POP: model, load against capacity, ports.
  ev("selectCity('lon')");
  const panel = ev("document.getElementById('panelBody').textContent");
  assert.match(panel, /2 × Rusty Router 9000/);
  assert.match(panel, /Ports9 of 16 used/);
  assert.match(panel, /Router load90\.0 Gbps \/ 800 Gbps/);
  // Capacity: a Rusty Router moves 400G. Three 400G waves on Sonic routers bring 1.2T, but a Rusty-sized POP would
  // stop at 400G of the 500G London wants.
  ev("pzBegin(pzDef('edgelord'))");
  build(ev, [['@rt', 'ams', 5, 1], ['@rt', 'lon', 5, 1], ['ams', 'lon', 'concerto', 2], ['ams', 'lon', 'nshuttle', 2]]);
  assert.equal(Math.round(evalP(ev).flows[0].g), 500);
  ev("ACT.pzRtModel({city:'lon',g:0})");
  assert.equal(ev('S.pops.lon.rgen'), 5, 'a Rusty Router cannot take a 400G wave: the swap is refused');
  ev("S.pops.lon.rgen=4;UI.pzEv=null");// a Mikrowtik moves 300G (set directly: it refuses 400G waves too)
  assert.ok(Math.abs(evalP(ev).flows[0].g - 300) < 5, 'the router is the bottleneck');
  assert.deepEqual(errors, []);
});

test('the whole world is open: an off-plan city can get a POP and links, and it counts in the budget', () => {
  const { ev, errors } = load();
  ev("pzBegin(pzDef('bigboat'))");
  assert.equal(ev("pzKind('bru')"), 'off');
  ev("selectCity('bru')");
  assert.match(ev("document.getElementById('panelBody').textContent"), /Not in the plan/);
  ev("ACT.pzPop({city:'bru'})");
  assert.ok(ev('!!S.pops.bru'));
  const sp = evalP(ev).spend;
  assert.equal(sp, ev("pzPopCost('bru')"));
  ev("ACT.pzLinkTo({a:'bru',b:'par'});ACT.pzVia({v:'land'});ACT.pzLink({tier:1})");
  ev("ACT.pzLinkTo({a:'bru',b:'fra'});ACT.pzVia({v:'land'});ACT.pzLink({tier:1})");
  const e = evalP(ev);
  assert.ok(e.spend > sp && Math.round(e.flows[0].g) === 100, 'Paris gets 100G through Brussels');
  assert.equal(ev("pzKind('pek')"), null, 'cities that need a licence stay out');
  ev("pzBegin(pzDef('nofra'));ACT.pzPop({city:'fra'})");
  assert.equal(ev('!!S.pops.fra'), false, 'a city to avoid stays off limits');
  assert.deepEqual(errors, []);
});

test('progress: the puzzle set with traffic starts the stars again once, with the old ones framed', () => {
  const { ev, errors } = load();
  ev("localStorage.setItem('sot-puzzles',JSON.stringify({s:{hello:{st:3,sp:1},eurotrip:{st:2},gone:{st:3}},wk:{'2026-W40':{st:3,sp:9}},streak:{last:'2026-W40',n:2,best:4}}))");
  let p = JSON.parse(ev('JSON.stringify(pzLoad())'));
  assert.deepEqual(p.s, {}, 'old stars do not count in the new set');
  assert.equal(p.old, 8);
  assert.deepEqual(p.wk, { '2026-W40': { st: 3, sp: 9 } }, 'weekly results stay');
  assert.equal(p.streak.best, 4, 'and so does the streak');
  ev('ACT.puzzleMenu({})');
  assert.match(ev("document.getElementById('modalCard').textContent"), /Puzzles got traffic!.*Your old 8 ⭐ are framed on the wall/);
  ev('closeModal();ACT.puzzleMenu({})');
  assert.doesNotMatch(ev("document.getElementById('modalCard').textContent"), /Puzzles got traffic!/, 'the note shows once');
  assert.match(ev("document.getElementById('modalCard').textContent"), /Framed on the wall: 8 ⭐/);
  // New stars are kept under the new set.
  ev("pzBegin(pzDef('hello'))");build(ev, REF.hello.three);
  p = JSON.parse(ev("localStorage.getItem('sot-puzzles')"));
  assert.equal(p.set, 2);
  assert.equal(p.s.hello.st, 3);
  assert.equal(JSON.parse(ev('JSON.stringify(pzLoad())')).old, 8);
  // Bad data is ignored.
  ev("localStorage.setItem('sot-puzzles',JSON.stringify({set:2,s:{hello:{st:99,sp:'x'},nope:{st:3}},old:'<b>',wk:{bad:{st:3}},streak:{n:-4,last:'<b>'}}))");
  p = JSON.parse(ev('JSON.stringify(pzLoad())'));
  assert.deepEqual(p.s, { hello: { st: 3, sp: null } });
  assert.equal(p.old, null);
  assert.deepEqual(p.wk, {});
  assert.deepEqual(p.streak, { last: null, n: 0, best: 0 });
  ev("localStorage.setItem('sot-puzzles','{nope')");
  assert.equal(ev('pzStarsTotal(pzLoad())'), 0);
  // Packs unlock by the new stars.
  ev("localStorage.removeItem('sot-puzzles')");
  assert.equal(ev("pzPackOpen('rodeo')"), false);
  ev("ACT.pzStart({id:'edgelord'})");
  assert.notEqual(ev('S.pz.id'), 'edgelord', 'a locked puzzle does not start');
  ev("localStorage.setItem('sot-puzzles',JSON.stringify({set:2,s:{hello:{st:3},eurotrip:{st:3},bigboat:{st:2},shining:{st:2}}}))");
  assert.equal(ev("pzPackOpen('rodeo')"), true, '10 stars open pack 2');
  ev('ACT.puzzleMenu({})');
  assert.match(ev("document.getElementById('modalCard').textContent"), /Next pack, Traffic Cops, unlocks at 18/);
  assert.deepEqual(errors, []);
});

test('results card: stars, the next puzzle, a retry, a share line and stars left in the pack', () => {
  const { ev, errors } = load();
  ev("localStorage.removeItem('sot-puzzles');pzBegin(pzDef('eurotrip'))");
  build(ev, REF.eurotrip.one);
  assert.ok(ev("$('modal').hidden||!document.querySelector('#modalCard .pzres')"), 'two stars: no results card, play goes on');
  assert.match(ev("document.getElementById('toasts').textContent"), /One chaos monkey away/, 'a cheer with the next step instead');
  assert.ok(ev("!!document.querySelector('[data-act=pzFinish]')"), 'and a Finish button on the card');
  ev("document.querySelector('[data-act=pzFinish]').click()");
  let card = ev("document.getElementById('modalCard').textContent");
  assert.match(card, /Your stars so far/);
  assert.equal(evalP(ev).stars, 2, 'delivered, and the budget star is on the house');
  assert.match(card, /One chaos monkey away/);
  assert.match(card, /13 ⭐ left in this pack/);
  assert.ok(ev("!!document.querySelector('#modalCard [data-act=pzRetry]')"));
  build(ev, [['ams', 'lon', 'concerto', 1], ['ams', 'fra', 'land', 1]]);
  card = ev("document.getElementById('modalCard').textContent");
  assert.match(card, /A chaos monkey walks into your network/);
  assert.equal(ev("document.querySelectorAll('#modalCard .pzbig.on').length"), 3);
  assert.ok(ev("document.querySelector('#modalCard .btns.cta').classList.contains('pzdone')"));
  assert.match(ev("document.querySelector('#modalCard .pznext').textContent"), /Next puzzle →/);
  assert.equal(ev("document.querySelector('#modalCard [data-act=pzRetry]')"), null, 'no retry after three stars');
  assert.match(ev('pzShareText(pzEval())'), /^Series of Tubes puzzle Euro Trip ⭐⭐⭐ \$[\d.]+[kM] · seriesoftub\.es$/);
  // The last puzzle points back to the list.
  ev("localStorage.setItem('sot-puzzles',JSON.stringify({set:2,s:Object.fromEntries(PZ.map(p=>[p.id,{st:3}]))}));pzBegin(pzDef('samba'))");
  build(ev, REF.samba.three);
  assert.match(ev("document.querySelector('#modalCard .pznext').textContent"), /More puzzles/);
  assert.match(ev("document.getElementById('modalCard').textContent"), /Every star in this pack is yours/);
  assert.deepEqual(errors, []);
});

test('weekly puzzle (seeded stand-in): stable per week, carries traffic, its reference ring earns three stars, streak', () => {
  const { ev, errors } = load();
  const a = ev("JSON.stringify(pzWeekly(new Date(2026,9,28)))"), b = ev("JSON.stringify(pzWeekly(new Date(2026,10,1)))"), c = ev("JSON.stringify(pzWeekly(new Date(2026,10,2)))");
  assert.equal(a, b, 'same week, same puzzle');
  assert.notEqual(a, c, 'next week, a new one');
  const w = JSON.parse(a);
  assert.equal(w.key, '2026-W44');
  assert.ok(w.cities.length >= 4 && w.dem.length === w.cities.length - 1 && w.src[0] === w.cities[0]);
  ev("localStorage.removeItem('sot-puzzles');pzBegin(pzWeekly(new Date(2026,9,28)))");
  build(ev, w.ref.map((x, j) => [x, w.ref[(j + 1) % w.ref.length], w.refVia[j], 0]));
  assert.match(ev('pzShareText(pzEval())'), /^Series of Tubes puzzle 2026-W44 ⭐⭐⭐ \$[\d.]+[kM] · seriesoftub\.es$/);
  assert.equal(ev("JSON.parse(localStorage.getItem('sot-puzzles')).streak.n"), 1);
  ev("const p=pzLoad();pzStreak(p,'2026-W45');pzStreak(p,'2026-W45');pzStreak(p,'2026-W46');window.__p=p");
  assert.equal(ev('__p.streak.n'), 3);
  ev("pzStreak(__p,'2026-W49')");
  assert.equal(ev('__p.streak.n'), 1);
  assert.equal(ev('__p.streak.best'), 3);
  assert.deepEqual(errors, []);
});

test('no clock in a puzzle: days never pass, nothing breaks, no bills', () => {
  const { ev, errors } = load();
  ev("pzBegin(pzDef('hello'))");
  build(ev, REF.hello.three);
  ev('ACT.speed({v:8});ACT.phonePlay({});for(let i=0;i<50;i++)frame(performance.now()+i*3000)');
  assert.equal(ev('S.day'), 0);
  assert.equal(ev('UI.speed'), 0);
  assert.equal(ev('S.inc.length'), 0);
  assert.equal(ev('S.cash'), ev('START_CASH'), 'nothing is charged');
  assert.equal(ev("document.getElementById('left').hidden"), true, 'no goals/deals/NOC/networks drawer');
  assert.equal(ev("document.getElementById('pzBox').hidden"), false);
  assert.deepEqual(errors, []);
});

test('the main save is byte-identical before and after playing and solving a puzzle', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e7;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});ACT.buildPop({city:'ams'});save(true);window.__slot=UI.slot");
  let before = ev("slotRaw(UI.slot||window.__slot)");
  const name = ev('S.name'), day = ev('S.day');
  ev('ACT.puzzleMenu({})');
  assert.match(ev("document.getElementById('modalCard').textContent"), /Hello, World/);
  ev("ACT.pzStart({id:'hello'})");
  assert.equal(ev('S.mode'), 'puzzle');
  before = ev("slotRaw(window.__slot)");// entering saves the network once more (a new stamp, the same game)
  assert.equal(JSON.parse(before).name, name);
  build(ev, REF.hello.three);
  ev("save(true);for(let i=0;i<5;i++)frame(performance.now()+6000*i);window.dispatchEvent(new Event('pagehide'));ACT.exportSave({})");
  assert.equal(ev("slotRaw(UI.slot||window.__slot)"), before, 'untouched while in the puzzle');
  assert.equal(ev("JSON.parse(localStorage.getItem('sot-puzzles')).s.hello.st"), 3, 'the stars are kept');
  ev('ACT.pzLeave({})');
  assert.equal(ev('S.mode'), 'normal');
  assert.equal(ev('S.name'), name);
  assert.equal(ev('S.day'), day);
  assert.ok(ev('!!S.pops.ams'));
  assert.equal(ev('UI.started'), true);
  assert.equal(ev("slotRaw(UI.slot||window.__slot)"), before, 'and after');
  assert.deepEqual(errors, []);
});

test('leaving a puzzle with no game goes back to the title screen', () => {
  const { ev, errors } = load();
  assert.ok(ev("!!document.querySelector('#modalCard .door[data-door=puzzle]')"), 'the title screen has a Puzzles door');
  ev("document.querySelector('#modalCard .door[data-door=puzzle]').click()");
  ev("document.querySelector('#modalCard [data-act=pzStart]').click()");
  assert.equal(ev('S.mode'), 'puzzle');
  ev('ACT.pzLeave({})');
  assert.equal(ev('S'), null);
  assert.equal(ev("slotIdx(true).length"), 0, 'no network was saved');
  assert.match(ev("document.getElementById('modalCard').textContent"), /Series/);
  assert.deepEqual(errors, []);
});

test('main-game toasts and leftover buttons do nothing in a puzzle', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e7;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});ACT.buildPop({city:'ams'});save(true)");
  ev("toast('main game news','bad',[{l:'Fix',act:'opsOpen',args:{}}]);save(true)");
  assert.ok(ev("document.querySelectorAll('#toasts .toast').length") > 0);
  ev("window.__slot=UI.slot;ACT.pzStart({id:'hello'})");
  const before = ev("slotRaw(__slot)");
  assert.equal(ev("[...document.querySelectorAll('#toasts .toast')].filter(t=>/main game news/.test(t.textContent)).length"), 0, 'main-game toasts are cleared');
  ev("ACT.pzPop({city:'lon'})");
  const st = () => ev("JSON.stringify({p:S.pops,l:S.links.length,c:S.cash,m:S.mode,te:!!S.te,ops:S.ops,sc:S.scrubs.length,dash:$('dash').hidden,bank:$('bankBox').hidden,left:$('left').hidden,modal:$('modal').hidden,cam:[cam.x,cam.y]})");
  const s0 = st();
  for (const a of ["opsOpen({})", "peerPol({p:'closed'})", "leftTab({t:'noc'})", "focusCity({city:'par'})", "fixInc({id:'x'})", "custGo({id:'x'})", "bank({})", "dash({})",
    "exportSave({})", "launchBB({city:'lon'})", "ad({city:'lon'})", "addRouter({city:'lon'})", "upRouter({city:'lon'})", "addSite({city:'lon'})", "buyTE({})",
    "buildScrub({city:'lon',tier:0})", "buildPop({city:'par'})", "buyTransit({city:'lon',net:'cog',tier:1})", "scenarios({})", "share({})", "importGo({})", "cont({})", "start({})", "newgame({})"]) {
    ev('ACT.' + a);
    assert.equal(st(), s0, `${a} does nothing in a puzzle`);
  }
  assert.equal(ev('S.mode'), 'puzzle');
  // A leftover toast button is a no-op too, through the real click path.
  ev("toast('stray','',[{l:'Go',act:'opsOpen',args:{}}]);document.querySelector('#toasts [data-act=opsOpen]').click()");
  assert.equal(st(), s0);
  ev("toast('puzzle news','good')");
  ev('ACT.pzLeave({})');
  assert.equal(ev("document.querySelectorAll('#toasts .toast').length"), 0, 'puzzle toasts do not follow you home');
  assert.equal(ev("slotRaw(__slot)"), before);
  // Back in the main game, the same actions work again.
  ev("ACT.addRouter({city:'ams'})");
  assert.equal(ev('S.pops.ams.routers'), 2);
  assert.deepEqual(errors, []);
});

})();

// ─── puzzles-phone ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Puzzles on a phone are fixed overlays that never scroll: a bar pinned at the top with the puzzle's state, the one
// thing to do and a chip per flow; a city or a link opens a card at the bottom split into tabs. Architect runs get the
// same bar. A desktop keeps the side card.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const phone = (ev, w = 360, h = 740) => ev(`innerWidth=${w};innerHeight=${h};dispatchEvent(new Event('resize'))`);
const q = (dom, s) => dom.window.document.querySelector(s);
const qa = (dom, s) => [...dom.window.document.querySelectorAll(s)];

test('the bar: name, three stars, the money, undo and the menu; the goal to work on; a chip per flow', () => {
  const { ev, dom, errors } = load();
  phone(ev);
  ev("pzBegin(pzDef('baltic'))");
  const box = q(dom, '#pzBox');
  assert.ok(box.classList.contains('dock'));
  assert.equal(qa(dom, '#pzBox .pzd-bar .pzd-st').length, 3, 'three stars');
  assert.ok(q(dom, '#pzBox .pzd-bar [data-act="pzUndo"]') && q(dom, '#pzBox .pzd-bar [data-act="puzzleMenu"]'));
  assert.match(q(dom, '#pzBox .pzd-bar .pzd-bud').textContent, /\$/, 'the money');
  assert.equal(qa(dom, '#pzBox .pzd-st.cur').length, 1, 'the goal being worked on is marked');
  assert.ok(q(dom, '#pzBox .pzd-goal [data-act="pzLook"]'), 'Show me');
  const flows = ev('S.pz.dem.length');
  assert.equal(qa(dom, '#pzBox .pzd-chips [data-act="pzCity"]').length, flows, 'one chip per flow');
  assert.ok(qa(dom, '#pzBox .pzd-chip.none').length > 0, 'nothing built: the chips say nothing arrives');
  assert.equal(q(dom, '#pzBox .pztop'), null, 'not the desktop card');
  assert.deepEqual(errors, []);
});

test('a chip opens its city’s card; the card’s tabs switch, and the choice is kept for the next city', () => {
  const { ev, dom, errors } = load();
  phone(ev);
  ev("pzBegin(pzDef('baltic'));ACT.pzPop({city:'fra'})");
  const c = ev("S.pz.dem[0].a");
  ev(`document.querySelector('#pzBox [data-act="pzCity"]').click()`);
  assert.equal(ev("UI.sel&&UI.sel.id"), c, 'the chip picked its city');
  ev("selectCity('fra')");
  const tabs = qa(dom, '#panelBody .pzd-tabs button').map((b) => b.dataset.args);
  assert.ok(tabs.length >= 2, 'tabs');
  assert.ok(q(dom, '#panelBody [data-act="pzLinkTo"]'), 'Links first: where to lease a wave');
  assert.equal(q(dom, '#panelBody .pzd-models'), null, 'the models wait in their own tab');
  ev(`document.querySelector('#panelBody .pzd-tabs button:nth-child(2)').click()`);
  assert.equal(qa(dom, '#panelBody .pzd-model').length, ev('PZ_RG.length'), 'every router model, in a grid');
  assert.equal(q(dom, '#panelBody [data-act="pzLinkTo"]'), null);
  ev("ACT.pzPop({city:'tll'});selectCity('tll')");
  assert.ok(q(dom, '#panelBody .pzd-models'), 'the next city opens on the same tab');
  ev("ACT.pzTab({k:'city',t:'nonsense'})");
  assert.ok(q(dom, '#panelBody [data-act="pzLinkTo"]'), 'an unknown tab falls back to Links');
  assert.deepEqual(errors, []);
});

test('turning a tablet-sized window into a phone redraws the puzzle in the bar, and back', () => {
  const { ev, dom, errors } = load();
  ev("innerWidth=1280;innerHeight=800;dispatchEvent(new Event('resize'));pzBegin(pzDef('baltic'))");
  assert.equal(q(dom, '#pzBox').classList.contains('dock'), false);
  phone(ev);
  assert.equal(q(dom, '#pzBox').classList.contains('dock'), true);
  ev("innerWidth=1280;innerHeight=800;dispatchEvent(new Event('resize'))");
  assert.equal(q(dom, '#pzBox').classList.contains('dock'), false);
  assert.deepEqual(errors, []);
});
})();
