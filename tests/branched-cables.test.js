// Branched subsea cables: a trunk and legs joined at branching units on the seabed (60-cables.js), and the cut units a
// link hangs on (65-cut-units.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function setup(ev) {
  ev("ACT.start({});S.cash=1e9;S.lvl=6;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;for(const c of ['nyc','lon','bio'])ACT.buildPop({city:c});for(const c in S.pops)S.pops[c].rgen=3");
  for (const [a, b] of [['nyc', 'lon'], ['nyc', 'bio']]) ev(`UI.via='grace';openLinkModal('${a}','${b}');ACT.buildLink({tier:1});closeModal();UI.via=null`);
}

test('Grace Hopscotch is a trunk to a branching unit, split to London and Bilbao, and its pairs follow the segments', () => {
  const { ev, errors } = load();
  const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
  assert.deepEqual(J("CABLE_SEGS.filter(s=>s.cid==='grace').map(s=>[s.i,s.a,s.b])"), [[0, 'nyc', 'b1'], [1, 'b1', 'lon'], [2, 'b1', 'bio']]);
  assert.deepEqual(J("BUS.filter(u=>u.cid==='grace').map(u=>[u.id,u.ll])"), [['b1', [-20, 48.5]]]);
  const seg = J("CABLE_SEGS.filter(s=>s.cid==='grace')");
  const lon = J("cablePair('grace','nyc','lon')"), bio = J("cablePair('grace','nyc','bio')");
  assert.deepEqual(lon.segs, [0, 1]);
  assert.deepEqual(bio.segs, [0, 2]);
  assert.equal(lon.km, seg[0].km + seg[1].km, 'a pair is as long as its segments');
  assert.equal(bio.km, seg[0].km + seg[2].km);
  // the shared joint point is drawn once, and the two branches share the trunk point for point
  assert.equal(lon.pts.length, seg[0].pts.length + seg[1].pts.length - 1);
  assert.deepEqual(lon.pts.slice(0, seg[0].pts.length), seg[0].pts);
  assert.deepEqual(bio.pts.slice(0, seg[0].pts.length), seg[0].pts);
  assert.deepEqual(lon.ll[0], [ev('CITY.nyc.lon'), ev('CITY.nyc.lat')]);
  assert.deepEqual(lon.ll[lon.ll.length - 1], [ev('CITY.lon.lon'), ev('CITY.lon.lat')]);
  // turned round, it runs the other way over the same segments
  const back = J("cablePair('grace','bio','nyc')");
  assert.deepEqual(back.pts, bio.pts.slice().reverse());
  assert.deepEqual(back.segs, [2, 0]);
  // Hibernia Express-o: the trunk runs straight from New York to London, Halifax hangs off a BU on a short branch,
  // so the express route stays the fastest across (the low-latency cable of your own competes with it)
  assert.deepEqual(J("cablePair('hibx','nyc','lon').segs"), [0, 2]);
  assert.deepEqual(J("cablePair('hibx','nyc','hfx').segs"), [0, 1]);
  assert.deepEqual(J("cablePair('hibx','hfx','lon').segs"), [1, 2]);
  assert.ok(ev("cablePair('hibx','nyc','lon').km") < ev("cablePair('hibx','nyc','hfx').km+cablePair('hibx','hfx','lon').km"));
  // a flat cable is untouched: no segments, the whole cable as its one cut unit
  assert.deepEqual(J("cablePair('marea','ash','bio').units"), ['cab:marea']);
  assert.equal(ev("cablePair('marea','ash','bio').segs"), undefined);
  // where cables come ashore still includes the branched ones
  assert.ok(ev("CITY.bio.shore.some(q=>q[0]===-3.2&&q[1]===43.55)"));
  assert.deepEqual(errors, []);
});

test('a branch cut hits only that leg, a trunk cut both, and a whole-cable cut (old saves, sea events) everything', () => {
  const { ev, errors } = load();
  setup(ev);
  const id = (b) => ev(`S.links.find(l=>l.cable==='grace'&&l.b==='${b}').id`);
  const L = (b) => `S.links.find(l=>l.id==='${id(b)}')`;
  assert.equal(ev(`${L('lon')}.trench`), 'cab:grace', 'the link still records its cable as its trench');
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(linkUnits(${L('lon')}))`)), ['cab:grace:0', 'cab:grace:1']);
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(linkUnits(${L('bio')}))`)), ['cab:grace:0', 'cab:grace:2']);
  const hits = (ref) => ['lon', 'bio'].filter((b) => ev(`cutHits(${L(b)},'${ref}')`));
  assert.deepEqual(hits('cab:grace:2'), ['bio'], 'the Bilbao branch');
  assert.deepEqual(hits('cab:grace:1'), ['lon'], 'the London leg');
  assert.deepEqual(hits('cab:grace:0'), ['lon', 'bio'], 'the trunk');
  assert.deepEqual(hits('cab:grace'), ['lon', 'bio'], 'the whole cable');
  assert.deepEqual(hits('cab:hibx:0'), [], 'another cable');
  // the pair is found either way round, and a link on no cable hangs on its own trench
  assert.deepEqual(JSON.parse(ev("JSON.stringify(linkUnits({cable:'grace',a:'bio',b:'nyc'}))")), ['cab:grace:0', 'cab:grace:2']);
  assert.deepEqual(JSON.parse(ev("JSON.stringify(linkUnits({id:'x',trench:'t1'}))")), ['t1']);
  assert.equal(ev("cutHits({id:'x',trench:'t1'},'t1')"), true);
  // a cable link on a pair the catalog does not have (a test fixture, a moved landing) falls back to the whole cable
  assert.deepEqual(JSON.parse(ev("JSON.stringify(linkUnits({cable:'grace',a:'fra',b:'nyc'}))")), ['cab:grace']);
  // what a ref names, for the panels, and which segments lie in a sea box
  assert.deepEqual(JSON.parse(ev("JSON.stringify(segName('cab:grace:2'))")), { cid: 'grace', i: 2, a: 'b1', b: 'bio' });
  assert.deepEqual(JSON.parse(ev("JSON.stringify(segName('cab:grace'))")), { cid: 'grace', i: null, a: null, b: null });
  assert.equal(ev("segName('cab:grace:9')"), null);
  assert.deepEqual(JSON.parse(ev("JSON.stringify(segsIn('grace',[-6,43,0,45]))")), ['cab:grace:2'], 'only the Bilbao branch is in the Bay of Biscay');
  assert.deepEqual(JSON.parse(ev("JSON.stringify(segsIn('marea',[-80,35,-60,45]))")), ['cab:marea']);
  assert.deepEqual(errors, []);
});

test('a saved cut on a segment the catalog no longer has falls back to the whole cable', () => {
  const { ev, errors } = load();
  setup(ev);
  ev("S.inc.push({id:'i1',type:'cut',ref:'cab:grace:2',until:S.day+5,msg:'',cost:0},{id:'i2',type:'cut',ref:'cab:grace:9',until:S.day+5,msg:'',cost:0},{id:'i3',type:'redsea',ref:'cab:grace:x',until:S.day+5,msg:'',cost:0},{id:'i4',type:'cut',ref:'cab:grace',until:S.day+5,msg:'',cost:0})");
  ev('S=migrate(JSON.parse(JSON.stringify(S)))');
  assert.deepEqual(JSON.parse(ev("JSON.stringify(S.inc.filter(i=>/^i\\d$/.test(i.id)).map(i=>i.ref))")), ['cab:grace:2', 'cab:grace', 'cab:grace', 'cab:grace']);
  assert.deepEqual(errors, []);
});
