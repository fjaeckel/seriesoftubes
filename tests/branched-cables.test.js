// Branched subsea cables: a trunk and legs joined at branching units on the seabed (20-world/60-cables.js), cut one
// segment at a time (65-cut-units.js). One block per area, each in a function of its own so their names never clash.

// ─── geometry and cut units ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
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

// The geometry of every branched cable: each pair and each segment has a sane length, no line jumps across the ±180°
// seam, and no stretch runs more than 160 km over land with sea on both sides (a line cutting across a coast). Suez
// and the Dardanelles are shorter than that. The cable lines are drawn from CABLE_SEGS, the routes from CABLE_PAIRS.
test('branched cables stay at sea, keep sane lengths and do not jump the seam', () => {
  const { ev, errors } = load();
  const lines = 'CABLE_PAIRS.filter(p=>p.segs).concat(CABLE_SEGS)';
  assert.ok(ev(`${lines}.length`) > 100, 'many branched cables');
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(${lines}.filter(p=>!(p.km>0&&p.km<25000)||p.pts.some(q=>!isFinite(q[0])||!isFinite(q[1]))).map(p=>p.cid+':'+p.a+'-'+p.b))`)), [], 'lengths');
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(${lines}.filter(p=>p.pts.some((q,i)=>i&&Math.abs(q[0]-p.pts[i-1][0])>W/3)).map(p=>p.cid+':'+p.a+'-'+p.b))`)), [], 'seam');
  const cross = JSON.parse(ev(`JSON.stringify((()=>{const big=COAST.filter(p=>ringArea(p)>=40).map(p=>{let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const [x,y] of p){a=Math.min(a,x);b=Math.max(b,x);c=Math.min(c,y);d=Math.max(d,y);}return {p,a,b,c,d};});
    const on=(x,y)=>{x=((x%W)+W)%W;return big.some(q=>x>=q.a&&x<=q.b&&y>=q.c&&y<=q.d&&inPoly(x,y,q.p));};const out=[];
    for(const p of ${lines}){const s=[];
      for(let i=1;i<p.pts.length;i++){const [x0,y0]=p.pts[i-1],[x1,y1]=p.pts[i];const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)/1.5));for(let k=(i===1?0:1);k<=n;k++)s.push([x0+(x1-x0)*k/n,y0+(y1-y0)*k/n]);}
      const L=s.map(q=>on(q[0],q[1]));let i=0;while(i<L.length){if(!L[i]){i++;continue;}let j=i;while(j+1<L.length&&L[j+1])j++;const km=(j-i+1)*p.km/s.length;if(i>0&&j<L.length-1&&km>160)out.push(p.cid+':'+p.a+'-'+p.b+' '+Math.round(km)+' km');i=j+1;}}
    return out;})())`));
  assert.deepEqual(cross, [], 'cables cutting across land');
  assert.deepEqual(errors, []);
});

// Asia-Pacific landings as built: Singapore–Jakarta has many cables, the long-haul ones reach Jakarta on a branch off
// their trunk (a cut on the Jakarta leg spares Singapore–Perth), and IAX sells Mumbai–Singapore straight through.
test('Asia-Pacific: several cables between Singapore and Jakarta, Jakarta on a branch, India straight to Singapore', () => {
  const { ev, errors } = load();
  const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
  assert.ok(J("cablesFor('sin','jkt').length") >= 5, 'Singapore–Jakarta is a real choice');
  for (const c of ['indigo', 'avo', 'echo', 'darwin']) {
    const leg = J(`CABLE_SEGS.find(s=>s.cid==='${c}'&&(s.a==='jkt'||s.b==='jkt')).i`);
    assert.ok(J(`cablePair('${c}','sin','jkt').segs`).includes(leg), `${c}: Singapore–Jakarta runs down the Jakarta leg`);
    assert.ok(!J(`CABLE_PAIRS.filter(p=>p.cid==='${c}'&&p.a!=='jkt'&&p.b!=='jkt').some(p=>p.segs.includes(${leg}))`), `${c}: no other pair rides it`);
  }
  assert.ok(J("cablesFor('bom','sin').map(p=>p.cid)").includes('iax'));
  assert.deepEqual(errors, []);
});

// Caribbean landings as built: the busy pairs to Florida are a real choice, ARCOS is the whole ring round to Cancún
// (Venezuela and Central America on it, each landing on its own leg), and Cuba stays on two cables.
test('Caribbean: real choices to Florida and Bermuda, ARCOS the whole ring, Cuba still thin', () => {
  const { ev, errors } = load();
  const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
  for (const [a, b, n] of [['mia', 'sju', 4], ['mia', 'sdq', 2], ['sju', 'sdq', 4], ['bda', 'nyc', 2], ['ctg', 'pan', 3]]) assert.ok(J(`cablesFor('${a}','${b}').length`) >= n, `${a}–${b} is a real choice`);
  assert.ok(J("['ccs','mga','tgu','bcv'].every(c=>CABLE_PAIRS.some(p=>p.cid==='arcos'&&(p.a===c||p.b===c)))"), 'ARCOS lands in Venezuela and Central America');
  const leg = J("CABLE_SEGS.find(s=>s.cid==='arcos'&&(s.a==='mga'||s.b==='mga')).i");
  assert.ok(!J(`cablePair('arcos','mia','nas').segs`).includes(leg), 'a cut off Nicaragua spares Miami–Nassau');
  assert.ok(J("cablePair('arcos','sjo','gua').segs").length > 2, 'Costa Rica to Guatemala runs up the coast');
  assert.equal(J("new Set(CABLE_PAIRS.filter(p=>p.a==='hav'||p.b==='hav').map(p=>p.cid)).size"), 2);
  assert.deepEqual(errors, []);
});

test('landings off the trunk: no trunk drawn twice, a branch cut spares the trunk, and moved landings keep old waves', () => {
  const { ev, errors } = load();
  const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
  // a tree: one segment fewer than its ends, so no stretch of trunk has a second line beside it
  for (const c of ['wacs', 'smw6', 'aae', 'equi', 'ace']) assert.equal(J(`(()=>{const s=CABLE_SEGS.filter(s=>s.cid==='${c}');return new Set(s.flatMap(s=>[s.a,s.b])).size-s.length;})()`), 1, c);
  // Equiano: Lagos hangs off a BU on one leg of its own, so a cut there leaves the trunk past it up
  assert.equal(J("CABLE_SEGS.filter(s=>s.cid==='equi'&&(s.a==='lag'||s.b==='lag')).length"), 1);
  // a wave an older save holds on a pair that moved keeps its cable and hangs on the new pair's segments
  ev("ACT.start({});for(const [a,b,c] of [['mad','lag','equi'],['nbo','mrs','eassy'],['cpt','bom','safe'],['lag','lad','ace']])S.links.push({id:'m'+c,kind:'wave',a,b,cable:c,tier:0,mo:0,cut:0,km:kmBetween(a,b)})");
  ev('S=migrate(JSON.parse(JSON.stringify(S)))');
  // turned round, a moved pair runs its segments the other way too
  assert.deepEqual(J("cablePair('equi','mad','lag').segs"), J("cablePair('equi','lag','mad').segs").reverse());
  assert.deepEqual(J("S.links.filter(l=>/^m/.test(l.id)).map(l=>[l.cable,linkUnits(l).every(u=>u.startsWith('cab:'+l.cable+':'))])"), [['equi', true], ['eassy', true], ['safe', true], ['ace', true]]);
  // the rest of the way from the new landing to the old city is drawn at sea or overland, never one straight line across
  // a sea and a desert (EASSy's old Marseille end)
  assert.deepEqual(J(`(()=>{const o=[];for(const cid in CAB_MOVED)for(const from in CAB_MOVED[cid]){const to=[].concat(CAB_MOVED[cid][from])[0];
    for(const c of CABLE_PAIRS.filter(x=>x.cid===cid&&(x.a===to||x.b===to))){const q=c.a===to?c.b:c.a,p=cablePair(cid,q,from),n=cablePair(cid,q,to).ll.length;
      for(let i=n;i<p.ll.length;i++)if(hav(...p.ll[i-1],...p.ll[i])>1000)o.push(cid+':'+q+'-'+from);}}return [...new Set(o)];})()`), []);
  assert.deepEqual(errors, []);
});
})();

// ─── cuts, repairs and sold-out waves ────────────────────────────────────────────────────────────────────────────────────
(() => {
// Cuts, repairs and sold-out waves on branched subsea cables: a cut takes out one segment, so only the links that run
// over it go down (src/game/85-incidents/*, src/game/70-rules/70-sold-out.js, units from 20-world/65-cut-units.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, s) => JSON.parse(ev(`JSON.stringify(${s})`));
function setup(ev, cab = 'grace', pairs = [['nyc', 'lon'], ['nyc', 'bio']]) {
  const cs = [...new Set(pairs.flat())];
  ev(`ACT.start({});S.cash=1e9;S.lvl=6;S.day=200;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;for(const c of ${JSON.stringify(cs)})ACT.buildPop({city:c});for(const c in S.pops)S.pops[c].rgen=3`);
  for (const [a, b] of pairs) ev(`UI.via='${cab}';openLinkModal('${a}','${b}');ACT.buildLink({tier:1});closeModal();UI.via=null`);
  return (a, b) => ev(`S.links.find(l=>l.cable==='${cab}'&&((l.a==='${a}'&&l.b==='${b}')||(l.a==='${b}'&&l.b==='${a}'))).id`);
}
const down = (ev) => J(ev, "S.links.filter(l=>l.cut>S.day).map(l=>l.b).sort()");

test('a random cut on Grace Hopscotch takes out one segment: a branch downs one leg, the trunk both', () => {
  const { ev, errors } = load();
  setup(ev);
  const seen = {};
  for (let seed = 1; seed <= 40; seed++) {
    ev(`__reseed(${seed});fireFailure('cut')`);
    const i = J(ev, "S.inc.find(i=>i.type==='cut')");
    const exp = { 'cab:grace:0': ['bio', 'lon'], 'cab:grace:1': ['lon'], 'cab:grace:2': ['bio'] }[i.ref];
    assert.ok(exp, `the cut is on one segment, not ${i.ref}`);
    assert.deepEqual(down(ev), exp, `seed ${seed}: ${i.ref}`);
    seen[i.ref] = (seen[i.ref] || 0) + 1;
    // The cable ship sails to a fault inside that segment of the drawn line.
    const g = J(ev, `(()=>{const i=S.inc.find(i=>i.type==='cut'),l=S.links.find(x=>x.id===i.sl),g=shipSeg(i,l);return {st:i.st,t0:g.t0,t1:g.t1};})()`);
    assert.ok(g.st >= g.t0 && g.st <= g.t1, `seed ${seed}: fault at ${g.st}, segment ${g.t0}..${g.t1}`);
    // Repaired: exactly those links come back.
    ev("clearInc(S.inc.find(i=>i.type==='cut'));S.fleet={}");
    assert.deepEqual(down(ev), []);
  }
  assert.deepEqual(Object.keys(seen).sort(), ['cab:grace:0', 'cab:grace:1', 'cab:grace:2'], JSON.stringify(seen));
  assert.ok(seen['cab:grace:0'] > seen['cab:grace:2'], 'the long trunk is cut more often than the short Bilbao branch');
  assert.deepEqual(errors, []);
});

test('a branch cut and a trunk cut overlap: each repair restores only what no other cut still holds', () => {
  const { ev, errors } = load();
  const id = setup(ev);
  const lon = id('nyc', 'lon');
  // Bilbao branch, mended by a ship: London stays up throughout.
  ev(`(()=>{const l=S.links.find(x=>x.cable==='grace'&&x.b==='bio');l.cut=S.day+12;addInc({type:'cut',ref:'cab:grace:2',until:S.day+12,msg:'shark',cost:4000});shipCut(S.inc[S.inc.length-1],l);})()`);
  assert.deepEqual(down(ev), ['bio']);
  const f = J(ev, "S.fleet[S.inc[0].ship]");
  assert.equal(ev(`S.links.find(l=>l.b==='bio').cut`), f.done, 'the Bilbao leg is down until the splice');
  assert.equal(ev(`S.links.find(l=>l.id==='${lon}').cut`), 0, 'London never notices');
  // Now the trunk goes too, for longer: both down. Mending the branch leaves Bilbao held down by the trunk cut.
  ev("addInc({type:'cut',ref:'cab:grace:0',until:S.day+40,msg:'anchor',cost:4000});for(const l of S.links)if(cutHits(l,'cab:grace:0'))l.cut=Math.max(l.cut||0,S.day+40)");
  assert.deepEqual(down(ev), ['bio', 'lon']);
  ev("shipUntil(S.inc[0],S.day+3);clearInc(S.inc[0])");
  assert.deepEqual(J(ev, "S.links.map(l=>l.cut-S.day)"), [40, 40], 'the trunk cut still holds both');
  ev("clearInc(S.inc.find(i=>i.ref==='cab:grace:0'))");
  assert.deepEqual(down(ev), []);
  // A cut whose links are all gone is dropped; one on a segment a link still uses is kept.
  ev("addInc({type:'cut',ref:'cab:grace:2',until:S.day+9,msg:'x',cost:0});addInc({type:'cut',ref:'cab:grace:1',until:S.day+9,msg:'y',cost:0});S.links=S.links.filter(l=>l.b!=='bio');purgeInc()");
  assert.deepEqual(J(ev, "S.inc.filter(i=>i.type==='cut').map(i=>i.ref)"), ['cab:grace:1']);
  assert.deepEqual(errors, []);
});

test("an old save's cut on the whole cable ('cab:grace') still cuts and clears every link on it", () => {
  const { ev, errors } = load();
  setup(ev);
  ev("for(const l of S.links)l.cut=S.day+10;S.inc.push({id:'old',type:'cut',ref:'cab:grace',until:S.day+10,msg:'old',cost:0,start:S.day});S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev("S.inc.find(i=>i.id==='old').ref"), 'cab:grace');
  assert.deepEqual(down(ev), ['bio', 'lon']);
  assert.ok(ev("!!soldOut('nyc','bio',1,'grace')&&!!soldOut('nyc','lon',1,'grace')"), 'nothing sells on the cut cable');
  ev("shipUntil(S.inc.find(i=>i.id==='old'),S.day+2)");
  assert.deepEqual(J(ev, "S.links.map(l=>l.cut-S.day)"), [2, 2], 'a ship on it holds every link until the splice');
  ev("clearInc(S.inc.find(i=>i.id==='old'))");
  assert.deepEqual(down(ev), []);
  assert.deepEqual(errors, []);
});

test('sold out per leg: a branch cut stops selling only the pairs that run over it', () => {
  const { ev, errors } = load();
  setup(ev);
  ev("addInc({type:'cut',ref:'cab:grace:2',until:S.day+12,msg:'shark',cost:4000})");
  assert.equal(ev("soldOut('nyc','bio',1,'grace').until-S.day"), 12);
  assert.equal(ev("soldOut('bio','nyc',1,'grace').until-S.day"), 12, 'either way round');
  assert.equal(ev("soldOut('nyc','lon',1,'grace')"), null, 'New York to London still sells');
  ev("addInc({type:'cut',ref:'cab:grace:0',until:S.day+5,msg:'anchor',cost:4000})");
  assert.equal(ev("soldOut('nyc','lon',1,'grace').until-S.day"), 5, 'the trunk cut stops both');
  assert.equal(ev("soldOut('nyc','bio',1,'grace').until-S.day"), 12, 'until the later repair');
  // a flat cable is untouched by another cable's segment cut
  assert.equal(ev("cabCut('marea','ash','bio')"), null);
  assert.deepEqual(errors, []);
});

test('the chaos monkey snips one segment, and a link hanging off a cut-off branch is a weak spot', () => {
  const { ev, errors } = load();
  setup(ev);
  // With both legs on Grace only, a trunk cut leaves nyc-lon no way round, so it is a weak spot.
  assert.equal(ev("mkWeak(S.links.find(l=>l.b==='lon'))"), true);
  ev("S.monkey={on:1,start:S.day,until:S.day+60,snip:S.day,n:0,hurt:0,c:S.home,next:S.day};hsDirAsk=()=>true;__reseed(7);mkSnip()");
  const i = J(ev, "S.inc.find(i=>i.type==='cut')");
  assert.match(i.ref, /^cab:grace:[012]$/);
  assert.deepEqual(down(ev), J(ev, `S.links.filter(l=>cutHits(l,'${i.ref}')).map(l=>l.b).sort()`));
  assert.deepEqual(errors, []);
});

test('a Red Sea event cuts only the Red Sea segments of a branched cable; the Baltic still cuts flat cables whole', () => {
  // SEE-ME-WAVE 6 is branched: its trunk runs from Marseille through Suez and the Red Sea to a BU in the Gulf of Aden,
  // where it splits for Mumbai and Singapore. A Mumbai to Singapore wave never enters the Red Sea.
  const { ev, errors } = load();
  const rs = J(ev, "segsIn('smw6',EV_SEAS.redsea.box)");
  assert.ok(rs.length && rs.every((u) => /^cab:smw6:\d+$/.test(u)), 'only segments, not the whole cable');
  assert.ok(!J(ev, "cablePair('smw6','bom','sin').units").some((u) => rs.includes(u)), 'nothing east of Bab-el-Mandeb');
  assert.ok(J(ev, "cablePair('smw6','mrs','bom').units").some((u) => rs.includes(u)));
  setup(ev, 'smw6', [['mrs', 'bom'], ['mrs', 'sin'], ['bom', 'sin']]);
  // the event of our choosing, as tests/day-steps.test.js forces one
  ev("window.__fire=eval('('+fireEvent.toString().replace('const e=pick(opts);','const e=window.__e;')+')')");
  const fire = (e) => ev(`window.__e='${e}';__fire()`);
  fire('redsea');
  const refs = J(ev, "S.inc.filter(i=>i.type==='redsea').map(i=>i.ref)");
  assert.ok(refs.length && refs.every((u) => rs.includes(u)), 'one incident per Red Sea segment your links use');
  assert.deepEqual(J(ev, "S.links.filter(l=>l.cut>S.day).map(l=>l.a+'-'+l.b).sort()"), ['mrs-bom', 'mrs-sin'], 'Mumbai to Singapore stays up');
  assert.equal(ev("soldOut('bom','sin',1,'smw6')"), null);
  assert.ok(ev("!!soldOut('mrs','sin',1,'smw6')"));
  ev("for(const i of S.inc.filter(i=>i.type==='redsea'))clearInc(i)");
  assert.deepEqual(J(ev, "S.links.filter(l=>l.cut>S.day).length"), 0);
  // A flat cable in the Baltic goes whole, as before.
  ev("ACT.buildPop({city:'hel'});ACT.buildPop({city:'fra'});S.pops.hel.rgen=S.pops.fra.rgen=3;UI.via='clion';openLinkModal('fra','hel');ACT.buildLink({tier:1});closeModal();UI.via=null");
  fire('baltic');
  assert.deepEqual(J(ev, "S.inc.filter(i=>i.type==='redsea').map(i=>i.ref)"), ['cab:clion']);
  assert.deepEqual(J(ev, "S.links.filter(l=>l.cut>S.day).map(l=>l.cable)"), ['clion']);
  assert.deepEqual(errors, []);
});

test('Geopolitics: a cut on SEA-ME-WE 6 waits for Red Sea permits only on a segment in the Red Sea', () => {
  const { ev, errors } = load();
  ev("beginGame('Diplomats','mrs',{mode:'normal',preset:'oncall',rules:{mods:['geopolitics']}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e12;S.lvl=LEVELS.length");
  ev("S.links.push({id:'w6',kind:'wave',a:'mrs',b:'sin',cable:'smw6',sub:true,tier:1,mo:1,cut:0,km:cablePair('smw6','mrs','sin').km})");
  const days = (ref) => ev(`geoPermitDays(S.links.find(l=>l.id==='w6'),'${ref}')`);
  assert.ok(days('cab:smw6:3') >= 20, 'off Jeddah: weeks of permits');
  assert.equal(days('cab:smw6:18'), 0, 'in the Bay of Bengal: none');
  assert.ok(days('cab:smw6') >= 20, 'a whole-cable cut (an old save) still waits as before');
  assert.deepEqual(errors, []);
});

test('Geopolitics sees where a branched cable runs: Hormuz cuts only its segments in the Strait', () => {
  // Falcon Punch is branched: Cairo to Dubai runs up the Red Sea and through Hormuz, Fujairah to Mumbai stays outside.
  const { ev, errors } = load();
  assert.ok(ev("geoPath('cai','dxb','falcon').length") > 2, 'the pair follows its segments, not a straight line');
  setup(ev, 'falcon', [['cai', 'dxb'], ['fuj', 'bom']]);
  ev('geoHormuz()');
  const refs = J(ev, "S.inc.filter(i=>i.type==='redsea').map(i=>i.ref)");
  assert.ok(refs.length && refs.every((u) => /^cab:falcon:\d+$/.test(u)), 'segments, not the whole cable');
  assert.deepEqual(J(ev, "S.links.filter(l=>l.cut>S.day).map(l=>l.a+'-'+l.b)"), ['cai-dxb']);
  assert.deepEqual(errors, []);
});

test('Geopolitics sees where your own system runs: Hormuz cuts only its segments in the Strait', () => {
  // Doha to Muscat runs out through Hormuz, Muscat to Karachi stays in the Arabian Sea.
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e10;S.lvl=10;S.won=1;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;for(const c of ['doh','mct','khi'])ACT.buildPop({city:c})");
  const plan = "{lands:['doh','mct','khi'],routes:'doh-mct,mct-khi'}";
  assert.equal(ev(`sysQuote(${plan}).why`), '');
  ev(`ACT.buildSys(${plan})`);
  const id = ev('Object.keys(S.cabsys)[0]');
  ev('S.day=Math.max(...S.links.map(l=>l.ready))+1;compute();geoHormuz()');
  const refs = J(ev, "S.inc.filter(i=>i.type==='redsea').map(i=>i.ref)");
  assert.ok(refs.length && refs.every((u) => u.startsWith(`own:${id}:`) && ev(`!!sysSeg('${u}')`)), 'segments, not the trench');
  assert.deepEqual(J(ev, "S.links.filter(l=>l.cut>S.day).map(l=>l.a+'-'+l.b)"), ['doh-mct']);
  assert.deepEqual(errors, []);
});
})();

// ─── diversity and puzzles ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Diversity on branched subsea cables: two legs of one cable share a risk only where they share a segment (the trunk),
// a flat cable is still one risk as a whole, and "two paths that share no trench" names the shared segment.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A link for disjointRoutes()/divGraph(): on a cable (its pair's cut units) or in a trench of its own.
const L = (id, a, b, cable) => ({ id, a, b, kind: 'wave', cable: cable || null, trench: cable ? 'cab:' + cable : 't:' + id });
const div = (ev, a, b, links) => ev(`disjointRoutes('${a}','${b}',${JSON.stringify(links)})`);

test('Grace Hopscotch: New York to London and New York to Bilbao share the trunk, so they are not diverse', (t) => {
  const h = load(); t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  // New York to Bilbao direct on Grace, or round through London (Grace to London, then a trench on to Bilbao).
  assert.equal(div(ev, 'nyc', 'bio', [L('g1', 'nyc', 'lon', 'grace'), L('g2', 'nyc', 'bio', 'grace'), L('t', 'lon', 'bio')]), false, 'both legs cross the trunk');
  // The same detour on another cable shares nothing with Grace.
  assert.equal(div(ev, 'nyc', 'bio', [L('a1', 'nyc', 'lon', 'amitie'), L('g2', 'nyc', 'bio', 'grace'), L('t', 'lon', 'bio')]), true);
  assert.deepEqual(errors, []);
});

test('Hibernia Express-o and Grace: links that share no segment are diverse, links that share one are not', (t) => {
  const h = load(); t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  // hibx: nyc-b1 (0), b1-hfx (1), b1-lon (2). Halifax to London on hibx [1,2]; the other way round is Grace to New
  // York and a trench up to Halifax.
  assert.equal(div(ev, 'hfx', 'lon', [L('h', 'hfx', 'lon', 'hibx'), L('g', 'nyc', 'lon', 'grace'), L('t', 'nyc', 'hfx')]), true);
  // Round through New York on hibx itself: New York to Halifax [0,1] shares the Halifax branch.
  assert.equal(div(ev, 'hfx', 'lon', [L('h', 'hfx', 'lon', 'hibx'), L('g', 'nyc', 'lon', 'grace'), L('h2', 'nyc', 'hfx', 'hibx')]), false);
  // New York to London on hibx [0,2] shares the London leg with Halifax to London [1,2].
  assert.equal(div(ev, 'hfx', 'lon', [L('h', 'hfx', 'lon', 'hibx'), L('h3', 'nyc', 'lon', 'hibx'), L('t', 'nyc', 'hfx')]), false);
  assert.deepEqual(errors, []);
});

// Every two pairs of one cable with four different ends, each joined to A at one end and to B at the other by trenches
// of their own: two diverse paths exactly when the pairs share no cut unit. On a flat cable that is never; on a
// branched one, when the legs share no segment. This holds for every cable the catalog converts.
test('two pairs of one cable are diverse exactly when they share no segment; a flat cable is one risk', (t) => {
  const h = load(); t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  const bad = JSON.parse(ev(`(()=>{const bad=[];let flat=0,br=0;const by={};for(const p of CABLE_PAIRS)(by[p.cid]||(by[p.cid]=[])).push(p);
    const L=(id,a,b,cable)=>({id,a,b,kind:'wave',cable:cable||null,trench:cable?'cab:'+cable:'t:'+id});
    for(const cid in by){const ps=by[cid];for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++){const p=ps[i],q=ps[j];if(p.a===q.a||p.a===q.b||p.b===q.a||p.b===q.b)continue;
      const ls=[L('p',p.a,p.b,cid),L('q',q.a,q.b,cid),L('t1','A',p.a),L('t2','A',q.a),L('t3',p.b,'B'),L('t4',q.b,'B')];
      const want=!p.units.some(u=>q.units.includes(u));if(CAB[cid].segs)br++;else{flat++;if(want)bad.push(cid+' flat but '+p.units);}
      if(disjointRoutes('A','B',ls)!==want)bad.push(cid+' '+p.a+'-'+p.b+' / '+q.a+'-'+q.b);}}
    return JSON.stringify({bad,flat,br});})()`));
  assert.deepEqual(bad.bad, []);
  assert.ok(bad.flat > 100, 'flat cables were checked');
  assert.deepEqual(errors, []);
});

// No cable in the catalog has two legs that share nothing yet (the conversions bring them), so a made-up one shows
// what that means: a trunk from New York to a branching unit with legs to London and Bilbao, and a festoon of its own
// between London and Bilbao. London to Bilbao on that festoon and round through New York share nothing, though every
// link is on the one cable; New York to London does not, as both ways cross the trunk.
test('legs of one cable that share no segment are diverse in the catalog graph too', (t) => {
  const h = load(); t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  ev("CAB_PK.set('tst|nyc|lon',['cab:tst:0','cab:tst:1']);CAB_PK.set('tst|nyc|bio',['cab:tst:0','cab:tst:2']);CAB_PK.set('tst|lon|bio',['cab:tst:3'])");
  const ls = [L('x', 'nyc', 'lon', 'tst'), L('y', 'nyc', 'bio', 'tst'), L('z', 'lon', 'bio', 'tst')];
  assert.equal(div(ev, 'lon', 'bio', ls), true, 'the festoon and the two legs share no segment');
  assert.equal(div(ev, 'nyc', 'lon', ls), false, 'both ways cross the trunk');
  // The same three links on a flat cable are one risk.
  const flat = ls.map((l) => ({ ...l, cable: 'tat', trench: 'cab:tat' }));
  assert.equal(div(ev, 'lon', 'bio', flat), false);
  // The catalog graph (offers ask diversityPossible()) builds its risks the same way: with only these three cities and
  // every real cable between them banned, it is the made-up cable alone.
  const r = JSON.parse(ev(`(()=>{const keep=['nyc','lon','bio'],orig=CABLE_PAIRS.slice();
    CABLE_PAIRS.length=0;for(const [a,b] of [['nyc','lon'],['nyc','bio'],['lon','bio']])CABLE_PAIRS.push({cid:'tst',a,b,units:CAB_PK.get('tst|'+a+'|'+b)});
    try{const rules={banCities:CITIES.map(c=>c.id).filter(c=>!keep.includes(c))},g=diversityBuild('t',rules,false);let s;while(!(s=g.next()).done);const M=s.value,q=(a,b)=>disjointOn(M.adj,M.ix.get(a),M.ix.get(b),M.mu);
      return JSON.stringify({lb:q('lon','bio'),nl:q('nyc','lon'),fab:FABS.filter(f=>keep.filter(c=>f.cities.includes(c)).length>1).map(f=>f.id)});}
    finally{CABLE_PAIRS.length=0;CABLE_PAIRS.push(...orig);}})()`));
  assert.equal(r.lb, true);
  // New York and London share fabrics, which are a way round of their own; without them the trunk decides.
  assert.equal(r.nl, r.fab.length > 0);
  assert.deepEqual(errors, []);
});

test('the reason under the red cross names the shared trunk, not the whole cable', (t) => {
  const h = load({ seed: 4242 }); t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  const pop = (c) => `S.pops.${c}={day:0,bb:null,boost:0,down:0,routers:2,gen:false,rgen:3};`;
  const wave = (id, a, b, cable) => `S.links.push({id:'${id}',a:'${a}',b:'${b}',kind:'wave',tier:0,km:500,sub:${!!cable},cable:${cable ? `'${cable}'` : 'null'},mo:1,trench:'${cable ? 'cab:' + cable : 't' + id}',cut:0,day:0});`;
  ev("ACT.start({});S.cash=1e9;S.lvl=13;S.nextFail=S.nextEvent=1e9;UI.speed=0;for(const g of GOALS)S.done[g.id]=0;S.links=[];"
    + ['nyc', 'lon', 'bio'].map(pop).join('') + wave('g2', 'nyc', 'bio', 'grace') + wave('a1', 'nyc', 'lon', 'amitie') + wave('t', 'lon', 'bio')
    + "S.biz.push({id:'k',type:'l2vpn',name:'Twin Brains',city:'nyc',city2:'bio',bw:1,rate:10,reqs:['diverse'],mood:80,since:0,day:0,route:'normal'});compute()");
  const reqs = () => ev("(()=>{DIVWHY=null;const d=document.createElement('div');d.innerHTML=reqList(S.biz.find(b=>b.id==='k'));return d.textContent})()");
  assert.match(reqs(), /✓ Two paths that share no trench/, 'Grace to Bilbao and Amitie round through London share nothing');
  // Move the London wave onto Grace: both ways now cross Grace's trunk, and only the trunk.
  ev("Object.assign(S.links.find(l=>l.id==='a1'),{cable:'grace',trench:'cab:grace'});compute()");
  const txt = reqs();
  assert.match(txt, /✗ Two paths/);
  assert.match(txt, /Every path between New York and Bilbao runs through Grace Hopscotch \(New York\):/);
  assert.doesNotMatch(txt, /Bilbao\)/, 'the Bilbao branch has a way round');
  assert.deepEqual(errors, []);
});

test('a puzzle cut takes out one segment: a branched cable is not one failure, a flat cable is', (t) => {
  const h = load(); t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
  ev("ACT.start({});S.links=[" + [['nyc', 'lon', 'grace'], ['nyc', 'bio', 'grace'], ['nyc', 'ams', 'tat']].map(([a, b, c], i) => `{id:'p${i}',a:'${a}',b:'${b}',kind:'wave',cable:'${c}',trench:'cab:${c}'}`).join(',') + "]");
  assert.deepEqual(J('pzUnits()'), ['cab:grace:0', 'cab:grace:1', 'cab:grace:2', 'cab:tat']);
  const hit = (u) => J(`S.links.filter(l=>pzHit(l,'${u}')).map(l=>l.id)`);
  assert.deepEqual(hit('cab:grace:0'), ['p0', 'p1'], 'the trunk');
  assert.deepEqual(hit('cab:grace:2'), ['p1'], 'the Bilbao branch');
  assert.deepEqual(hit('cab:grace'), ['p0', 'p1'], 'a whole-cable cut (what the weekly generators count) still takes both');
  assert.deepEqual(hit('cab:tat'), ['p2']);
  // pzUnit() still names the cable a link is on, as the weekly generators expect.
  assert.equal(ev("pzUnit({cable:'x',a:'a',b:'b'})"), 'cab:x');
  assert.equal(ev("pzUnit(S.links[1])"), 'cab:grace');
  assert.deepEqual(errors, []);
});
})();

// ─── map and panels ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Branched subsea cables on the map and in the panels: a shared trunk is drawn once, branching units show close in,
// a cut says which part of the cable it hit, and a link on a branched cable says which parts it runs over.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function setup(ev) {
  ev("ACT.start({});S.cash=1e9;S.lvl=6;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;for(const c of ['nyc','lon','bio','hfx'])ACT.buildPop({city:c});for(const c in S.pops)S.pops[c].rgen=3");
  for (const [a, b] of [['nyc', 'lon'], ['nyc', 'bio']]) ev(`UI.via='grace';openLinkModal('${a}','${b}');ACT.buildLink({tier:1});closeModal();UI.via=null`);
}

test('cutWhere names a branch, the trunk, or the whole cable', () => {
  const { ev, errors } = load();
  ev('ACT.start({})');
  assert.equal(ev("cutWhere('cab:grace:2')"), 'the Bilbao branch of Grace Hopscotch');
  assert.equal(ev("cutWhere('cab:grace:0')"), 'the trunk of Grace Hopscotch', 'New York to the branching unit');
  assert.equal(ev("cutWhere('cab:grace:1')"), 'the trunk of Grace Hopscotch', 'on to London, the longest run');
  assert.equal(ev("cutWhere('cab:hibx:1')"), 'the Halifax branch of Hibernia Express-o');
  assert.equal(ev("cutWhere('cab:hibx:2')"), 'the trunk of Hibernia Express-o');
  assert.equal(ev("cutWhere('cab:grace')"), 'Grace Hopscotch', 'a whole-cable ref is just the cable');
  assert.equal(ev("cutWhere('cab:aag:0')"), 'the Bandar Seri Begawan–Singapore section of Asia-America Gateaux', 'a part the trunk never reaches is not the trunk');
  assert.equal(ev("cutWhere('cab:marea')"), 'Marea Carey');
  assert.equal(ev("cutWhere('t1')"), '', 'a trench is not a cable');
  // the note a cut incident adds: only for one segment of a branched cable
  assert.equal(ev("cutNote('cab:grace:2')"), ' Cut location: the Bilbao branch of Grace Hopscotch.');
  assert.equal(ev("cutNote('cab:grace')"), '');
  assert.equal(ev("cutNote('t1')"), '');
  assert.deepEqual(errors, []);
});

test('the map draws a shared trunk once and marks branching units close in', () => {
  const { ev, errors } = load();
  ev('ACT.start({});S.nextFail=S.nextEvent=1e9');
  const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
  // one line per segment of a branched cable, none per pair; a flat cable keeps one line per pair
  assert.equal(ev("CAB_LINES.filter(l=>l.cid==='grace').length"), 3);
  assert.deepEqual(J("CAB_LINES.filter(l=>l.cid==='grace').map(l=>l.pts)"), J("CABLE_SEGS.filter(s=>s.cid==='grace').map(s=>s.pts)"));
  assert.equal(ev("CAB_LINES.filter(l=>l.cid==='marea').length"), ev("CABLE_PAIRS.filter(p=>p.cid==='marea').length"));
  assert.deepEqual(J("CAB_LINES.find(l=>l.cid==='grace').pr"), [['nyc', 'lon'], ['nyc', 'bio']], 'the trunk carries both pairs');
  assert.equal(ev("CAB_LINES.filter(l=>l.cid==='grace'&&l.lp).length"), 1, 'one name per branched cable');
  // the world layer strokes Grace's trunk (a waypoint, then its branching unit) in exactly one path per world copy
  const paths = ev(`(()=>{const q=proj(-62.76,43.86),u=BUS.find(b=>b.cid==='grace'),at=(x,y,p)=>Math.abs(x-p[0])<1e-6&&Math.abs(y-p[1])<1e-6;let n=0,f=0;
    const c=new Proxy({},{get(t,k){if(k in t)return t[k];
      if(k==='beginPath')return ()=>{f=0;};if(k==='lineTo'||k==='moveTo')return (x,y)=>{if(at(x,y,q))f|=1;if(f&1&&at(x,y,[u.x,u.y])&&!(f&2)){f|=2;n++;}};return ()=>{};},set(t,k,v){t[k]=v;return true;}});
    paintWorld(c,1,true);return n;})()`);
  assert.equal(paths, 3, 'once per copy of the world (three copies), not once per pair');
  // branching units: diamonds close in, none far out
  const marks = (z) => ev(`(()=>{const u=BUS.find(b=>b.cid==='grace');cam.x=u.x;cam.y=u.y;cam.z=${z};UI.sel=null;const q=toS(u.x,u.y,0);let n=0;
    const mt=ctx.moveTo;ctx.moveTo=function(x,y){if(Math.abs(x-q[0])<1e-6&&Math.abs(y-(q[1]-4))<1e-6)n++;return mt.apply(this,arguments);};
    try{drawCables([0]);}finally{ctx.moveTo=mt;}return n;})()`);
  assert.equal(marks(3), 1, 'Grace Hopscotch shows its branching unit');
  assert.equal(marks(1), 0, 'not from far out');
  assert.deepEqual(errors, []);
});

test('the link panel and the link modal say which parts of a branched cable a link runs over', () => {
  const { ev, dom, errors } = load();
  setup(ev);
  const doc = dom.window.document;
  const note = () => [...doc.querySelectorAll('#panelBody p.note')].map(p => p.textContent).find(t => t.startsWith('Route on this cable'));
  const open = (b) => ev(`UI.sel={type:'link',id:S.links.find(l=>l.cable==='grace'&&l.b==='${b}').id};renderPanel()`);
  open('bio');
  assert.equal(note(), 'Route on this cable: the trunk and the Bilbao branch.');
  open('lon');
  assert.equal(note(), 'Route on this cable: the trunk.', 'the trunk is named once');
  // on a phone the note is its own line under the cable's name
  ev('window.innerWidth=360;window.innerHeight=740;renderAll()');
  open('bio');
  assert.ok(ev('isPhone()'));
  const p = [...doc.querySelectorAll('#panelBody p.note')].find(x => x.textContent.startsWith('Route on this cable'));
  assert.ok(p && p.previousElementSibling.classList.contains('kv'), 'right under the cable system row');
  ev('window.innerWidth=1280;window.innerHeight=800');
  // a flat cable says nothing more
  assert.equal(ev("cabViaNote('marea','ash','bio')"), '');
  // buying a wave: the modal names the parts too, once the branched cable is picked
  ev("UI.via='hibx';openLinkModal('hfx','lon')");
  assert.match(doc.getElementById('modal').textContent, /Route on this cable: the Halifax branch and the trunk\./);
  ev('closeModal();UI.via=null');
  assert.deepEqual(errors, []);
});

test('renting a wave shows when it goes over a branched system', () => {
  const { ev, dom, errors } = load();
  setup(ev);
  const doc = dom.window.document;
  // the route picker tags each branched option with the branching units it passes; flat ones say nothing
  assert.equal(ev("cabBuN('grace','nyc','bio')"), 1);
  assert.equal(ev("cabBuN('marea','ash','bio')"), 0);
  ev("UI.via='grace';openLinkModal('nyc','bio')");
  const opt = [...doc.querySelectorAll('#modal [data-act="via"]')].map(b => b.textContent).find(t => t.startsWith('Grace Hopscotch'));
  assert.match(opt, /via 1 branching unit/);
  ev('closeModal();UI.via=null');
  // a selected wave lights up only the segments it runs over, and its branching unit at any zoom
  const sel = (b) => ev(`UI.sel={type:'link',id:S.links.find(l=>l.cable==='grace'&&l.b==='${b}').id};JSON.stringify([...selCab().segs].sort())`);
  assert.equal(sel('bio'), '[0,2]', 'New York to the BU, then the Bilbao branch');
  assert.equal(sel('lon'), '[0,1]');
  assert.equal(ev("selCab().bus.map(u=>u.id).join()"), 'b1');
  const big = ev(`(()=>{const u=BUS.find(b=>b.cid==='grace');cam.x=u.x;cam.y=u.y;cam.z=1;const q=toS(u.x,u.y,0);let n=0;
    const mt=ctx.moveTo;ctx.moveTo=function(x,y){if(Math.abs(x-q[0])<1e-6&&Math.abs(y-(q[1]-6))<1e-6)n++;return mt.apply(this,arguments);};
    try{drawCables([0]);}finally{ctx.moveTo=mt;}return n;})()`);
  assert.equal(big, 1, 'the BU shows far out when its wave is selected');
  ev('UI.sel=null');
  assert.equal(ev('selCab()'), null);
  assert.deepEqual(errors, []);
});
})();

// ─── own cable systems ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Your own cable systems (95-modals/82-own-systems.js): landings in line or on branches, routes over segments, a cut per
// segment, fiber pairs per segment, branches added later from a stub or by a splice, and older cables as systems.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, s) => JSON.parse(ev(`JSON.stringify(${s})`));
const START = "ACT.start({});S.cash=1e10;S.lvl=10;S.won=1;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;";
// Perth to Brisbane round the south coast, with Melbourne and Sydney on branches and a stub off Adelaide. Five routes lit.
function perth(ev) {
  ev(START + "for(const c of ['per','mel','syd','bne'])ACT.buildPop({city:c})");
  ev("ACT.buildSys({lands:['per','mel','syd','bne'],br:['mel','syd'],routes:'per-mel,per-syd,per-bne,mel-syd,syd-bne',stubs:['adl']})");
  const id = ev('Object.keys(S.cabsys)[0]');
  const R = (a, b) => ev(`S.links.find(l=>l.cs==='${id}'&&l.a==='${a}'&&l.b==='${b}').id`);
  return { id, R };
}
const live = (ev) => ev("S.day=Math.max(...S.links.map(l=>l.ready))+1;for(const l of S.links)l.ch=[Object.keys(OPT).find(k=>optG(k,l)>0)];compute()");
const down = (ev) => J(ev, "S.links.filter(l=>l.cut>S.day).map(l=>l.a+'-'+l.b).sort()");
// The routes a ref takes down, by their ends.
const hits = (ev, ref) => J(ev, `S.links.filter(l=>cutHits(l,'${ref}')).map(l=>l.a+'-'+l.b).sort()`);
// The key of the segment of system id whose ends are a and b (a BU is its branch's landing, a stub null).
const seg = (ev, id, a, b) => ev(`(()=>{const s=S.cabsys['${id}'];const i=s.segs.findIndex((g,i)=>{const e=sysEnds(s,i);return g.l?e[0]==='${a}'&&'${b}'==='leg':e[0]==='${a}'&&e[1]==='${b}';});return sysKey('${id}',i);})()`);

test('a system with branches: one cable, one build, routes over its segments, and a cut on one segment downs only the routes over it', () => {
  const { ev, errors } = load();
  const { id } = perth(ev);
  const s = J(ev, `S.cabsys['${id}']`);
  assert.deepEqual([s.lands, s.kinds], [['per', 'mel', 'syd', 'bne'], ['e', 'br', 'br', 'e']]);
  assert.deepEqual(s.bus.map((b) => b.c).sort(), ['mel', 'syd', null].sort(), 'two branching units and a stub');
  assert.equal(s.segs.length, 6, 'four trunk segments and two legs');
  assert.ok(J(ev, `S.cabsys['${id}'].bus.every(b=>!seaLand(b.p[0],b.p[1]))`), 'every BU at sea');
  const L = J(ev, `S.links.filter(l=>l.cs==='${id}').map(l=>({a:l.a,b:l.b,km:l.km,ready:l.ready,trench:l.trench,cg:l.cg,pairs:l.pairs}))`);
  assert.equal(L.length, 5);
  assert.equal(new Set(L.map((l) => l.ready)).size, 1, 'one build, one ready day');
  assert.ok(L.every((l) => l.trench === 'own:' + id && l.pairs === 1));
  for (const l of L) assert.equal(l.km, J(ev, `sysKm(S.cabsys['${id}'],${JSON.stringify(l.cg)})`), 'a route is as long as its segments');
  assert.ok(ev('S.cash') < 1e10 && ev('S.stats.ownCab') === 1);
  live(ev);
  // the Melbourne leg, the trunk between the two BUs, and the trunk from Perth
  const leg = seg(ev, id, 'mel', 'leg'), mid = seg(ev, id, 'mel', 'syd');
  assert.deepEqual(hits(ev, leg), ['mel-syd', 'per-mel']);
  assert.deepEqual(hits(ev, mid), ['mel-syd', 'per-bne', 'per-syd']);
  assert.deepEqual(hits(ev, 'own:' + id), ['mel-syd', 'per-bne', 'per-mel', 'per-syd', 'syd-bne'], 'the whole cable hits every route');
  assert.equal(ev(`cutWhere('${leg}')`), ev(`tr('cut_where.the_city_branch_of_cable',{city:'Melbourne',cable:S.cabsys['${id}'].name})`));
  assert.equal(ev(`cutWhere('${mid}')`), ev(`tr('cut_where.the_trunk_of_cable_between_a_and_b',{cable:S.cabsys['${id}'].name,a:'Melbourne',b:'Sydney'})`));
  // diverse: Perth to Melbourne and Sydney to Brisbane share no glass; Perth to Melbourne and Perth to Sydney share the trunk
  const risks = (a, b) => J(ev, `srlgsOf(S.links.find(l=>l.a==='${a}'&&l.b==='${b}'))`);
  assert.ok(!risks('per', 'mel').some((r) => risks('syd', 'bne').includes(r)));
  assert.ok(risks('per', 'mel').some((r) => risks('per', 'syd').includes(r)));
  // real failures: each picks one segment of a route, downs exactly the routes over it, and the ship's fault lies on it
  const seen = new Set();
  for (let seed = 1; seed <= 24; seed++) {
    ev(`__reseed(${seed});fireFailure('cut')`);
    const i = J(ev, "S.inc.find(i=>i.type==='cut')");
    assert.match(i.ref, new RegExp(`^own:${id}:\\d+$`), `seed ${seed}: a segment, not ${i.ref}`);
    seen.add(i.ref);
    // a BU beside a trunk cut may fail to switch power and darken its leg too (25-branch-faults.js)
    const pw = J(ev, "(S.inc.find(i=>i.type==='bupow')||{}).ref||null");
    assert.deepEqual(down(ev), [...new Set([...hits(ev, i.ref), ...(pw ? hits(ev, pw) : [])])].sort(), `seed ${seed}`);
    const g = J(ev, `(()=>{const i=S.inc.find(i=>i.type==='cut'),l=S.links.find(x=>x.id===i.sl),g=shipSeg(i,l);return g&&{st:i.st,t0:g.t0,t1:g.t1};})()`);
    assert.ok(g && g.st >= g.t0 - 1e-9 && g.st <= g.t1 + 1e-9, `seed ${seed}: fault inside its segment`);
    ev("for(const i of S.inc.slice())clearInc(i);S.fleet={}");
    assert.deepEqual(down(ev), []);
  }
  assert.ok(seen.size >= 3, 'cuts land on several segments');
  assert.deepEqual(errors, []);
});

// Perth to Brisbane with Melbourne and Sydney on branches and a stub off Adelaide, its pairs given out POP to POP: the
// trunk between the two BUs carries Perth-Sydney 12, Perth-Brisbane 6 and Melbourne-Brisbane 6, so its 24 are full.
function perth8(ev) {
  ev(START + "for(const c of ['per','mel','syd','bne','adl'])ACT.buildPop({city:c})");
  const plan = "{lands:['per','mel','syd','bne'],br:['mel','syd'],routes:'per-syd:12,per-bne:6,mel-bne:6',stubs:['adl']}";
  const q = J(ev, `(()=>{const q=sysQuote(${plan});return {why:q.why,routes:q.routes.map(r=>r.n),used:q.segs.map(g=>g.used),cap:q.segs.map(g=>g.cap)};})()`);
  ev(`ACT.buildSys(${plan})`);
  const id = ev('Object.keys(S.cabsys)[0]');
  const R = (a, b) => ev(`S.links.find(l=>l.cs==='${id}'&&l.a==='${a}'&&l.b==='${b}').id`);
  return { id, R, q };
}
const fp = (ev, id) => ev(`S.links.find(l=>l.id==='${id}').fp`);

test('fiber pairs go POP to POP: each route owns its pairs, a full segment refuses one more, and a route lights its own pairs first', () => {
  const { ev, errors } = load();
  const { id, R, q } = perth8(ev);
  assert.equal(q.why, '');
  assert.deepEqual(q.routes, [12, 6, 6]);
  assert.equal(Math.max(...q.used), 24, 'the trunk between the BUs: 24 of 24');
  assert.deepEqual([fp(ev, R('per', 'syd')), fp(ev, R('per', 'bne')), fp(ev, R('mel', 'bne'))], [12, 6, 6]);
  assert.equal(ev(`pairsMax(S.links.find(l=>l.id==='${R('per', 'syd')}'))`), 12);
  assert.deepEqual(J(ev, `sysAlloc(S.cabsys['${id}'])`), J(ev, `sysQuote({lands:['per','mel','syd','bne'],br:['mel','syd'],routes:'per-syd:12,per-bne:6,mel-bne:6',stubs:['adl']}).segs.map(g=>g.used)`));
  // one more pair on the full trunk is refused, in the plan and on the built system
  const over = J(ev, "sysQuote({lands:['per','mel','syd','bne'],br:['mel','syd'],routes:'per-syd:13,per-bne:6,mel-bne:6'})");
  assert.equal(over.why, ev(`tr('own_sys.routes_over_where_want_n_pairs',{where:tr('cut_where.the_trunk_between_a_and_b',{a:'Melbourne',b:'Sydney'}),n:25,cap:24})`));
  assert.equal(Math.max(...over.segs.map((g) => g.used)), 25, 'the plan still shows where it does not fit');
  // Melbourne to Sydney has spare on both legs but none on the trunk between: refused
  assert.equal(ev(`sysLightQuote('${id}','mel','syd').why`), ev(`tr('own_sys.no_free_fiber_pairs_on_where',{where:tr('cut_where.the_trunk_between_a_and_b',{a:'Melbourne',b:'Sydney'}),name:S.cabsys['${id}'].name,n:24})`));
  live(ev);
  // Perth-Sydney lights up to its own 12 and no further; the others keep theirs
  const ps = `S.links.find(l=>l.id==='${R('per', 'syd')}')`, fill = `${ps}.ch=Array(chMax(${ps})).fill(${ps}.ch[0])`;
  ev(`${ps}.pairs=11;${fill}`);
  const cash = ev('S.cash');
  ev(`ACT.addPair({id:'${R('per', 'syd')}'})`);
  assert.equal(ev(`${ps}.pairs`), 12);
  assert.ok(ev('S.cash') < cash);
  assert.deepEqual(J(ev, `S.links.filter(l=>l.cs==='${id}').map(l=>pairsMax(l))`), [12, 6, 6]);
  assert.deepEqual(J(ev, `S.links.filter(l=>l.cs==='${id}').map(l=>l.pairs)`), [12, 1, 1]);
  assert.deepEqual(errors, []);
});

test('a full route with no pair left takes a spare one, or else the unlit one of the route that misses it least, never a lit or rented one', () => {
  const { ev, errors } = load();
  const { id, R } = perth8(ev);
  live(ev);
  const ps = R('per', 'syd'), pb = R('per', 'bne'), mb = R('mel', 'bne'), L = (x) => `S.links.find(l=>l.id==='${x}')`;
  const fill = () => ev(`(()=>{const l=${L(ps)};l.ch=Array(chMax(l)).fill(l.ch[0]);compute();})()`);
  const quote = () => J(ev, `sysLitQuote(${L(ps)})`), sum = () => ev(`(()=>{const s=S.cabsys['${id}'],u=sysAlloc(s);return s.segs.every((g,i)=>u[i]<=g.cap);})()`);
  ev(`${L(ps)}.pairs=12;compute()`);
  assert.ok(quote().why && !quote().full, 'the lit ones first');
  fill();
  // none spare on the trunk between the BUs: both others own five unlit pairs, and Melbourne to Brisbane carries less
  ev(`R.load['${pb}']=5;R.load['${mb}']=1`);
  const q = quote(), cash = ev('S.cash');
  assert.deepEqual([q.why, q.take, q.fee], ['', [{ lid: mb, n: 1 }], ev("Math.round(OWNSYS_PAIR_FEE*hwMul('build'))")]);
  assert.ok(ev(`pairBtn(${L(ps)})`).includes(ev("sysAB('mel','bne')")), 'the button names who gives');
  ev(`S.cash=${q.cost}-1;ACT.addPair({id:'${ps}'})`);
  assert.deepEqual([fp(ev, ps), fp(ev, mb)], [12, 6], 'not enough money: nothing moves');
  ev(`S.cash=${cash};ACT.addPair({id:'${ps}'})`);
  assert.deepEqual([fp(ev, ps), fp(ev, pb), fp(ev, mb), ev(`${L(ps)}.pairs`)], [13, 6, 5, 13]);
  assert.equal(ev('S.cash'), cash - q.cost);
  assert.ok(sum());
  // a save keeps it
  assert.deepEqual(J(ev, `migrate(parseSave(JSON.stringify(S)).s).links.filter(l=>l.cs==='${id}').map(l=>[l.fp,l.pairs])`), J(ev, `S.links.filter(l=>l.cs==='${id}').map(l=>[l.fp,l.pairs])`));
  // a route whose pairs a customer rents gives none, nor does one still being built; then the reason says so
  fill();
  ev(`S.biz.push({id:'r1',type:'dfpair',link:'${mb}'})`);
  assert.deepEqual(quote().take, [{ lid: pb, n: 1 }]);
  ev(`${L(pb)}.ready=S.day+9`);
  const where = "{n:24,where:tr('cut_where.the_trunk_between_a_and_b',{a:'Melbourne',b:'Sydney'})}";
  assert.equal(quote().why, ev(`tr('own_sys.unlit_pairs_on_where_are_rented',${where})`));
  ev("S.biz=S.biz.filter(b=>b.id!=='r1')");
  assert.deepEqual(quote().take, [{ lid: mb, n: 1 }]);
  // every pair lit: no more to be had, but giving up a route nobody uses would free some
  ev(`for(const x of [${L(pb)},${L(mb)}]){x.ready=0;x.pairs=x.fp;R.load[x.id]=0;}`);
  assert.equal(quote().why, ev(`tr('own_sys.all_n_pairs_on_where_are_lit',${where})+' '+trn('own_sys.n_unused_routes_hold_pairs',2)`));
  ev(`ACT.addPair({id:'${ps}'})`);
  assert.equal(fp(ev, ps), 13);
  assert.deepEqual(errors, []);
});

test('who gives a pair: one route for two gaps before two routes, a route at 80% last, then the one with the most unlit', () => {
  const { ev, errors } = load();
  perth8(ev);
  live(ev);
  // segments 0 and 1 one pair short; routes as [name, its segments, pairs owned, how full]
  const take = (routes) => J(ev, `(()=>{const l0=S.links.find(l=>l.cs);return sysTake(${JSON.stringify(routes)}.map(([id,cg,fp,u])=>{const l={...l0,id,fp,pairs:1};R.load[id]=capOf(l)*u;return {l,cg};}),[{cap:4},{cap:4}],[5,5]).map(x=>x.lid+x.n).sort();})()`);
  assert.deepEqual(take([['a', [0], 5, 0], ['b', [1], 5, 0], ['c', [0, 1], 2, 0.5]]), ['c1']);
  assert.deepEqual(take([['a', [0], 5, 0], ['b', [1], 5, 0], ['c', [0, 1], 9, 0.95]]), ['a1', 'b1']);
  assert.deepEqual(take([['a', [0, 1], 2, 0], ['b', [0, 1], 4, 0.3], ['c', [0, 1], 1, 0]]), ['b1']);
  assert.deepEqual(errors, []);
});

test('spare pairs go to a new route, more pairs or a branch only where they are spare all the way', () => {
  const { ev, errors } = load();
  const { id, R } = perth8(ev);
  live(ev);
  // Sydney to Brisbane: 12 spare on the Sydney leg and the trunk to Brisbane
  assert.match(ev(`sysLightQuote('${id}','syd','bne',13).why`), /12/);
  ev(`ACT.sysLight({id:'${id}',a:'syd',b:'bne'})`);
  const sb = R('syd', 'bne');
  assert.equal(fp(ev, sb), 1);
  // eleven more for it from shore: free up to the 8 every route has, the fee for each past them, no ship, nothing down,
  // nobody else's pairs move
  assert.equal(ev(`sysPairsQuote('${sb}',12).why`), ev(`trn('own_sys.only_n_spare_on_where',11,{where:tr('cut_where.the_city_branch',{city:'Sydney'}),name:S.cabsys['${id}'].name})`));
  const pq = J(ev, `sysPairsQuote('${sb}',11)`);
  assert.deepEqual([pq.why, pq.spare, pq.cost], ['', 11, 4 * ev("Math.round(OWNSYS_PAIR_FEE*hwMul('build'))")]);
  const cash = ev('S.cash'), before = J(ev, `S.links.filter(l=>l.id!=='${sb}').map(l=>l.fp)`);
  ev(`ACT.sysPairs({id:'${sb}',n:11})`);
  assert.equal(ev('S.cash'), cash - pq.cost);
  assert.equal(fp(ev, sb), 12);
  assert.deepEqual(J(ev, `S.links.filter(l=>l.id!=='${sb}').map(l=>l.fp)`), before);
  assert.deepEqual(down(ev), []);
  assert.match(ev(`sysPairsQuote('${R('per', 'bne')}').why`), /No free fiber pairs/, 'none spare on the full trunk');
  // a branch from the stub off Adelaide to both ends: the trunk between the BUs and on to Brisbane is full, so with every
  // pair lit it is refused, and with one of Perth-Brisbane's two unlit it takes that one and nothing lit
  const stub = ev(`S.cabsys['${id}'].bus.findIndex(b=>!b.c)`);
  ev(`for(const l of S.links)if(l.cs==='${id}')l.pairs=l.fp`);
  assert.match(ev(`sysBranchQuote('${id}','adl',${stub}).why`), /No free fiber pairs/);
  ev(`S.links.find(l=>l.id==='${R('per', 'bne')}').pairs=1`);
  const bq = J(ev, `sysBranchQuote('${id}','adl',${stub})`);
  assert.deepEqual([bq.why, bq.take], ['', [{ lid: R('per', 'bne'), n: 1 }]]);
  ev(`UI.sb={id:'${id}',c:'adl',bu:${stub},to:[],n:1};sysBranchModal()`);
  assert.ok(ev("$('modalCard').textContent").includes(ev(`trn('own_sys.takes_n_unlit_pairs_from_route',1,{route:sysAB('per','bne'),k:5})`)));
  const lit = J(ev, `S.links.filter(l=>l.cs==='${id}').map(l=>l.pairs)`);
  ev(`ACT.sysBranch({id:'${id}',c:'adl',bu:${stub},n:1})`);
  assert.equal(fp(ev, R('per', 'bne')), 5);
  assert.deepEqual(J(ev, `S.links.filter(l=>l.cs==='${id}'&&l.a!=='adl'&&l.b!=='adl').map(l=>l.pairs)`), lit, 'no lit pair taken');
  assert.ok(J(ev, `S.links.filter(l=>l.cs==='${id}').every(l=>l.fp>=l.pairs)`));
  assert.deepEqual(J(ev, `(()=>{const s=S.cabsys['${id}'],u=sysAlloc(s);return s.segs.every((g,i)=>u[i]<=g.cap);})()`), true);
  assert.deepEqual(errors, []);
});

test('a cable of your own from an older save becomes a system of one segment and plays as before', () => {
  const { ev, errors } = load();
  ev(START + "for(const c of ['mrs','ath'])ACT.buildPop({city:c})");
  const q = J(ev, "seaQuote('mrs','ath','standard')");
  ev("UI.lmode='df';UI.dfSrc='cable';UI.pending={a:'mrs',b:'ath'};UI.seaDesign='standard';ACT.orderCable()");
  const l0 = J(ev, "S.links.find(l=>l.own&&l.sub)");
  assert.equal(l0.km, q.km);
  assert.equal(l0.ready - l0.day, q.days);
  assert.equal(l0.paid, q.cost, 'a one-route cable keeps its price on its link');
  assert.deepEqual([l0.cs, l0.cg, l0.trench, l0.fp], [l0.id, [0], 'own:' + l0.id, 8], 'one route owns every pair');
  // the same cable as an older save has it: no system, no cs/cg
  const old = ev("(()=>{const s=JSON.parse(JSON.stringify(S));delete s.cabsys;for(const l of s.links){delete l.cs;delete l.cg;}return JSON.stringify(s);})()");
  ev(`S=migrate(parseSave(${JSON.stringify(old.replace(/,"fp":8/g, ''))}).s)`);
  const l = J(ev, 'S.links.find(l=>l.own&&l.sub)'), s = J(ev, `S.cabsys['${l0.id}']`);
  assert.deepEqual([l.cs, l.cg, l.trench, l.km, l.ready, l.paid, l.fp], [l0.id, [0], l0.trench, l0.km, l0.ready, l0.paid, 8]);
  // all 8 pairs light as on any cable of your own, and then the button says so
  live(ev);
  ev("(()=>{const l=S.links.find(l=>l.own&&l.sub);l.pairs=8;l.ch=Array(chMax(l)).fill(l.ch[0]);})()");
  assert.ok(ev('pairBtn(S.links.find(l=>l.own&&l.sub))').includes(ev("tr('own_sys.all_n_pairs_on_where_are_lit',{n:8,where:tr('cut_where.the_trunk_between_a_and_b',{a:'Marseille',b:'Athens'})})")));
  assert.deepEqual([s.lands, s.segs.length, s.segs[0].km], [['mrs', 'ath'], 1, l0.km]);
  assert.deepEqual(J(ev, 'linkUnits(S.links.find(l=>l.own&&l.sub))'), [l0.trench], 'it hangs on its trench, as before');
  // a cut rolls no dice for where on a one-segment cable
  assert.equal(ev("(()=>{let n=0;const r=Math.random;Math.random=()=>{n++;return r();};const u=cutUnit(S.links.find(l=>l.own&&l.sub));Math.random=r;return u+'|'+n;})()"), l0.trench + '|0');
  // its route owns every pair: with all 8 lit a branch is refused, with 3 lit it takes an unlit one and keeps the rest
  ev("ACT.buildPop({city:'pmo'})");
  assert.match(ev(`sysBranchQuote('${l0.id}','pmo').why`), /No free fiber pairs/);
  ev("S.links.find(l=>l.own&&l.sub).pairs=3");
  const bq = J(ev, `sysBranchQuote('${l0.id}','pmo')`);
  assert.deepEqual([bq.why, bq.take], ['', [{ lid: l0.id, n: 1 }]]);
  ev(`ACT.sysBranch({id:'${l0.id}',c:'pmo'})`);
  assert.deepEqual(J(ev, `(()=>{const l=S.links.find(l=>l.id==='${l0.id}');return [l.fp,l.pairs,S.links.filter(x=>x.a==='pmo'||x.b==='pmo').length];})()`), [7, 3, 2]);
  assert.deepEqual(errors, []);
});

test('a branch from a stub lands with no outage; a splice downs the routes over its segment for a few days', () => {
  const { ev, errors } = load();
  const { id } = perth(ev);
  live(ev);
  ev("ACT.buildPop({city:'adl'})");
  const stub = ev(`S.cabsys['${id}'].bus.findIndex(b=>!b.c)`);
  const q = J(ev, `sysBranchQuote('${id}','adl',${stub})`);
  assert.equal(q.why, '');
  assert.equal(q.splice, false);
  assert.deepEqual(q.down, []);
  const segs = ev(`S.cabsys['${id}'].segs.length`), cash = ev('S.cash');
  ev(`ACT.sysBranch({id:'${id}',c:'adl',bu:${stub}})`);
  assert.equal(ev('S.cash'), cash - q.cost);
  assert.equal(ev(`S.cabsys['${id}'].segs.length`), segs + 1, 'only the leg is new');
  assert.deepEqual(J(ev, `S.cabsys['${id}'].lands`), ['per', 'adl', 'mel', 'syd', 'bne']);
  assert.deepEqual(down(ev), [], 'nothing went down');
  assert.equal(ev("S.inc.filter(i=>i.type==='splice').length"), 0);
  assert.deepEqual(J(ev, `S.links.filter(l=>l.a==='adl'||l.b==='adl').map(l=>l.a==='adl'?l.b:l.a).sort()`), ['bne', 'per']);
  assert.ok(J(ev, `S.links.filter(l=>l.b==='adl').every(l=>l.ready===S.day+${q.days})`));
  assert.match(ev(`sysBranchQuote('${id}','hob').why`), /already working/, 'one build at a time');
  assert.deepEqual(errors, []);
});

test('splicing a branch into a live cable: the routes over that segment go down for days and come back, an old whole-cable ref still hits them all', () => {
  const { ev, errors } = load();
  ev(START + "for(const c of ['mrs','ath','pmo'])ACT.buildPop({city:c})");
  ev("UI.lmode='df';UI.dfSrc='cable';UI.pending={a:'mrs',b:'ath'};UI.seaDesign='standard';ACT.orderCable()");
  const ab = J(ev, 'S.links.find(l=>l.own&&l.sub)'), id = ab.cs;
  live(ev);
  const q = J(ev, `sysBranchQuote('${id}','pmo')`);
  assert.equal(q.why, '');
  assert.equal(q.splice, true);
  assert.deepEqual(q.down, [ab.id]);
  assert.ok(q.bu$ > 0, 'the ship visit is paid for');
  const cash = ev('S.cash');
  ev(`ACT.sysBranch({id:'${id}',c:'pmo'})`);
  assert.equal(ev('S.cash'), cash - q.cost);
  const s = J(ev, `S.cabsys['${id}']`);
  assert.deepEqual([s.lands, s.kinds], [['mrs', 'pmo', 'ath'], ['e', 'br', 'e']]);
  const ab2 = J(ev, `S.links.find(l=>l.id==='${ab.id}')`);
  assert.deepEqual(ab2.cg, [0, 1], 'the cable is split in two at the BU');
  assert.equal(s.segs[0].km + s.segs[1].km, ab.km, 'and keeps its length');
  assert.equal(ab2.km, ab.km);
  const inc = J(ev, "S.inc.find(i=>i.type==='splice')");
  assert.equal(inc.ref, `own:${id}:0`);
  assert.equal(inc.until - ev('S.day'), 4);
  assert.deepEqual(down(ev), ['mrs-ath'], 'the route over the spliced segment is down');
  assert.deepEqual(hits(ev, `own:${id}:2`), ['mrs-pmo', 'pmo-ath'], 'the leg carries the new routes only, named in landing order');
  assert.deepEqual(hits(ev, ab.trench), ['mrs-ath', 'mrs-pmo', 'pmo-ath'], 'an old ref to the whole cable hits every route');
  for (let d = 0; d < 4; d++) ev('dayTick()');
  assert.equal(ev("S.inc.filter(i=>i.type==='splice').length"), 0);
  assert.deepEqual(down(ev), [], 'back once the splice is done');
  assert.deepEqual(errors, []);
});

test('rushing a system moves every route of the build: night shifts, a second ship and delays alike', () => {
  const { ev, errors } = load();
  const { id, R } = perth(ev);
  const ready = () => [...new Set(J(ev, `S.links.filter(l=>l.cs==='${id}').map(l=>l.ready)`))];
  const r0 = ready();
  assert.equal(r0.length, 1);
  const cash = ev('S.cash'), pc = ev(`prepCost(S.links.find(l=>l.id==='${R('per', 'mel')}'))`);
  assert.equal(ev(`layKm(S.links.find(l=>l.id==='${R('per', 'mel')}'))`), ev(`S.cabsys['${id}'].bk`), 'the ships lay the whole system');
  ev(`ACT.seaRush({id:'${R('per', 'mel')}'})`);
  const r1 = ready();
  assert.equal(r1.length, 1, 'all routes together');
  assert.ok(r1[0] < r0[0]);
  assert.equal(ev('S.cash'), cash - pc, 'paid once');
  ev(`ACT.layShip({id:'${R('syd', 'bne')}'})`);
  const r2 = ready();
  assert.equal(r2.length, 1);
  assert.ok(r2[0] < r1[0]);
  assert.equal(ev(`S.links.filter(l=>l.cs==='${id}'&&l.ship2).length`), 5, 'the second ship lays for every route');
  ev(`setCableReady(S.links.find(l=>l.id==='${R('per', 'bne')}'),${r2[0] + 30})`);
  assert.deepEqual(ready(), [r2[0] + 30], 'a delay holds the whole system');
  assert.deepEqual(errors, []);
});

test('saves keep a system and drop a broken one; its routes become cables of their own again', () => {
  const { ev, errors } = load();
  const { id, R } = perth(ev);
  const rt = (fix) => J(ev, `(()=>{const s=JSON.parse(JSON.stringify(S));${fix};const m=migrate(parseSave(JSON.stringify(s)).s);return {sys:Object.keys(m.cabsys).length,cs:[...new Set(m.links.map(l=>l.cs))].length,segs:Object.values(m.cabsys).map(x=>x.segs.length)};})()`);
  assert.deepEqual(rt(''), { sys: 1, cs: 1, segs: [6] });
  // a route with a wrong segment list is set right from the glass
  assert.equal(ev(`(()=>{const s=JSON.parse(JSON.stringify(S));s.links.find(l=>l.id==='${R('per', 'syd')}').cg=[0];const m=migrate(parseSave(JSON.stringify(s)).s);return JSON.stringify(m.links.find(l=>l.id==='${R('per', 'syd')}').cg)===JSON.stringify(S.links.find(l=>l.id==='${R('per', 'syd')}').cg);})()`), true);
  // a route with no fp owns what it lights; pairs given out past a segment's cap are taken back, never below what is lit
  const fx = (fix) => J(ev, `(()=>{const s=JSON.parse(JSON.stringify(S));${fix};const m=migrate(parseSave(JSON.stringify(s)).s);const o=m.cabsys['${id}'];const u=o.segs.map((g,i)=>m.links.filter(l=>l.cs==='${id}'&&l.cg.includes(i)).reduce((a,l)=>a+l.fp,0));return {fp:m.links.find(l=>l.id==='${R('per', 'syd')}').fp,ok:u.every((x,i)=>x<=o.segs[i].cap)};})()`);
  assert.deepEqual(fx(`for(const l of s.links)delete l.fp;s.links.find(l=>l.id==='${R('per', 'syd')}').pairs=3`), { fp: 3, ok: true });
  assert.deepEqual(fx(`s.links.find(l=>l.id==='${R('per', 'syd')}').fp=24;s.links.find(l=>l.id==='${R('per', 'syd')}').pairs=2`), { fp: 22, ok: true });
  // a system that does not hold together is dropped: each route is a cable of its own again
  assert.deepEqual(rt(`s.cabsys['${id}'].segs[0].a='nowhere'`), { sys: 5, cs: 5, segs: [1, 1, 1, 1, 1] });
  assert.deepEqual(rt(`s.cabsys['${id}'].bus[0].c='lon'`).sys, 5);
  // a system with no route left is given up
  assert.deepEqual(rt(`s.links=s.links.filter(l=>l.cs!=='${id}')`), { sys: 0, cs: 0, segs: [] });
  assert.deepEqual(errors, []);
});
})();

// ─── planning and growing own cable systems ─────────────────────────────────────────────────────────────────────────────
(() => {
// The cable-system planner, a system route's link panel and its windows (95-modals/83-sys-planner.js), the map drawing
// each segment of a system once (96-map/54-own-systems.js), and amp huts billed by the segment.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, s) => JSON.parse(ev(`JSON.stringify(${s})`));
const START = "ACT.start({});S.cash=1e10;S.lvl=10;S.won=1;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;";
const press = (ev, where, act, args) => {
  const b = [...ev('document').querySelectorAll(`${where} [data-act]`)].find((b) => b.dataset.act === act && (!args || JSON.stringify(JSON.parse(b.dataset.args)) === JSON.stringify(args)));
  if (!b || b.disabled) return false;
  b.click();
  return true;
};
const click = (ev, act, args) => press(ev, '#modalCard', act, args);
const live = (ev) => ev("S.day=Math.max(...S.links.map(l=>l.ready))+1;for(const l of S.links)l.ch=[Object.keys(OPT).find(k=>optG(k,l)>0)];compute()");
// The planner is on the side panel, the windows it comes from and goes back to are modals.
const pick = (ev, act, args) => press(ev, '#panelBody', act, args);
const open = (ev) => ev("!$('panel').hidden&&UI.sel.type==='plan'&&!!$('panelBody').querySelector('[data-plan]')");
// The planner, opened from the own-cable order between Perth and Sydney.
function planner(ev) {
  ev(START + "for(const c of ['per','syd'])ACT.buildPop({city:c})");
  ev("UI.lmode='df';UI.dfSrc='cable';openLinkModal('per','syd')");
  assert.ok(click(ev, 'sysPlan', { a: 'per', b: 'syd' }), 'the order offers the planner');
  assert.deepEqual([open(ev), ev("$('modal').hidden")], [true, true]);
}

test('the planner: landings in trunk order, branches, routes and a spare BU, quoted as sysQuote and laid as one system', () => {
  const { ev, errors } = load();
  planner(ev);
  assert.deepEqual(J(ev, 'UI.sp.routes'), [['per', 'syd']], 'the pair it came from is lit');
  // the search box starts with the closest cities to a landing, each with its distance and the landing it counts from
  assert.ok(pick(ev, 'cpOpen', { act: 'spAdd' }));
  const km = J(ev, "[...$('findList').querySelectorAll('[data-act=cpPick]')].map(b=>JSON.parse(b.dataset.args).v).map(c=>Math.min(kmBetween(c,'per'),kmBetween(c,'syd')))");
  assert.ok(km.length > 5);
  assert.deepEqual(km, km.slice().sort((a, b) => a - b), 'closest first');
  assert.match(ev("$('findList').querySelector('.findrow').textContent"), /[\d,.\s]+ km from (Perth|Sydney)/);
  // a new landing goes where it lengthens the trunk least, and the box stays open for the next one
  for (const c of ['mel', 'bne']) {
    ev(`$('findIn').value=CITY.${c}.name;$('findIn').dispatchEvent(new Event('input',{bubbles:true}))`);
    assert.ok(pick(ev, 'cpPick', { act: 'spAdd', v: c }), c);
  }
  assert.deepEqual(J(ev, 'UI.sp.lands'), ['per', 'mel', 'syd', 'bne']);
  assert.ok(pick(ev, 'spKind', { i: 1, k: 'br' }) && pick(ev, 'spKind', { i: 2, k: 'br' }));
  assert.ok(pick(ev, 'spRoute', { a: 'per', b: 'mel' }) && pick(ev, 'spRoute', { a: 'per', b: 'bne' }));
  ev("ACT.spStub({v:'adl'})");
  const plan = "{lands:UI.sp.lands,br:UI.sp.br,routes:UI.sp.routes,stubs:UI.sp.stubs,design:UI.sp.design}";
  const q = J(ev, `(()=>{const q=sysQuote(${plan});return {why:q.why,cost:q.cost+q.pop,segs:q.segs.length,routes:q.routes.length};})()`);
  assert.equal(q.why, '');
  assert.deepEqual([q.segs, q.routes], [6, 3]);
  assert.ok(ev("$('panelBody').textContent").includes(ev(`fmt$(${q.cost})`)), 'the price shows');
  // pairs per segment: the Perth trunk carries all three routes
  assert.ok(ev("$('panelBody').textContent").includes(ev("tr('own_sys.n_of_cap_pairs',{n:3,cap:24})")));
  const cash = ev('S.cash');
  assert.ok(pick(ev, 'spBuild'));
  assert.deepEqual([ev('UI.sel.type'), ev('SPM')], ['link', null], 'on to the route it laid');
  assert.equal(ev('S.cash'), cash - q.cost);
  const s = J(ev, 'Object.values(S.cabsys)[0]');
  assert.deepEqual([s.lands, s.kinds, s.bus.filter((b) => !b.c).length], [['per', 'mel', 'syd', 'bne'], ['e', 'br', 'br', 'e'], 1]);
  assert.deepEqual(J(ev, `S.links.filter(l=>l.cs==='${s.id}').map(l=>[l.a,l.b].sort().join('-')).sort()`), ['bne-per', 'mel-per', 'per-syd']);
  // without a landing the planner refuses, and the build button with it
  planner(ev);
  ev("ACT.spDel({i:1})");
  assert.equal(ev("$('panelBody').querySelector('[data-act=spBuild]').disabled"), true);
  assert.ok(pick(ev, 'spBack'));
  assert.equal(ev("$('modalCard').querySelector('[data-act=orderCable]')!==null"), true, 'back to the simple order');
  assert.deepEqual(errors, []);
});

test('a system route\'s panel: its system, another route lit, a branch from a spare BU, and a splice warns what goes down', () => {
  const { ev, errors } = load();
  ev(START + "for(const c of ['per','mel','syd','bne','adl'])ACT.buildPop({city:c})");
  ev("ACT.buildSys({lands:['per','mel','syd','bne'],br:['mel','syd'],routes:'per-mel,per-syd,per-bne,mel-syd,syd-bne',stubs:['adl']})");
  const id = ev('Object.keys(S.cabsys)[0]');
  live(ev);
  // amp huts: each segment's billed once, however many routes share it
  const huts = ev(`S.cabsys['${id}'].segs.reduce((k,g)=>k+ampCount(g.km)*AMP_MO,0)`), perRoute = ev(`S.links.reduce((k,l)=>k+ampCount(l.km)*AMP_MO,0)`);
  assert.ok(Math.abs(ev('R.cost.optical') - huts) <= 5, `${ev('R.cost.optical')} vs ${huts}`);
  assert.ok(perRoute > huts * 1.5, 'routes alone would have billed the shared trunk again and again');
  const pm = ev(`S.links.find(l=>l.cs==='${id}'&&l.a==='per'&&l.b==='mel').id`);
  ev(`UI.sel={type:'link',id:'${pm}'};renderPanel()`);
  const panel = ev("$('panelBody').textContent");
  assert.ok(panel.includes(ev(`S.cabsys['${id}'].name`)) && panel.includes(ev("tr('own_sys.city_on_a_branch',{city:'Melbourne'})")));
  assert.ok(ev(`$('panelBody').innerHTML`).includes(ev(`sysViaNote(S.links.find(l=>l.id==='${pm}'))`)));
  // light Melbourne to Brisbane, the one pair not lit
  ev(`ACT.sysLightOpen({id:'${id}'})`);
  assert.ok(click(ev, 'sysLight', { id, a: 'mel', b: 'bne', n: 1 }));
  assert.equal(ev("$('modal').hidden"), true);
  assert.ok(ev(`S.links.some(l=>l.cs==='${id}'&&l.a==='mel'&&l.b==='bne')`));
  // a branch to Adelaide: the spare BU by default, nothing goes down
  ev(`ACT.sysBranchOpen({id:'${id}'});ACT.sbCity({v:'adl'})`);
  const stub = ev(`S.cabsys['${id}'].bus.findIndex(b=>!b.c)`);
  assert.equal(ev('UI.sb.bu'), stub);
  assert.ok(ev("$('modalCard').textContent").includes(ev("tr('own_sys.from_a_spare_nothing_goes_down')")));
  // a splice instead: the window names every route it takes down and for how long
  ev('ACT.sbBu({bu:-1})');
  const q = J(ev, `sysBranchQuote('${id}','adl',-1,UI.sb.to)`);
  assert.ok(q.splice && q.down.length > 0 && q.out === ev('OWNSYS_SPLICE'));
  const why = ev("$('modalCard').querySelector('p.why').textContent");
  for (const x of q.down) assert.ok(why.includes(ev(`(()=>{const l=S.links.find(l=>l.id==='${x}');return sysAB(l.a,l.b);})()`)), why);
  assert.ok(why.includes(String(q.out)));
  // back to the spare, and lay it
  ev(`ACT.sbBu({bu:${stub}})`);
  assert.ok(click(ev, 'sysBranch'));
  assert.equal(ev("S.inc.filter(i=>i.type==='splice').length"), 0);
  assert.ok(J(ev, `S.cabsys['${id}'].lands`).includes('adl'));
  assert.deepEqual(errors, []);
});

test('the map strokes each segment of a system once, its routes keep their packets, and its BUs show (a spare one hollow)', () => {
  const { ev, errors } = load();
  ev(START + "for(const c of ['per','mel','syd','bne'])ACT.buildPop({city:c})");
  ev("ACT.buildSys({lands:['per','mel','syd','bne'],br:['mel','syd'],routes:'per-mel,per-syd,per-bne,mel-syd,syd-bne',stubs:['adl']})");
  const id = ev('Object.keys(S.cabsys)[0]');
  live(ev);
  const M = J(ev, `(()=>{const M=mapLinks(S.day);return {sys:M.sys.map(o=>[...o.ids].length),sl:M.LG.filter((g,i)=>M.looks[i].sl).map(g=>g[0].cs)};})()`);
  assert.equal(M.sys.length, ev(`S.cabsys['${id}'].segs.length`), 'one line per segment');
  assert.equal(M.sl.length, 5, 'no route strokes a line of its own');
  assert.ok(M.sl.every((x) => x === id));
  assert.equal(Math.max(...M.sys), 3, 'the shared trunk is one line for its three routes');
  assert.deepEqual(J(ev, 'sysBus().map(u=>u.stub).sort()'), [false, false, true]);
  // a 2D frame close in, with a route selected: the segments go to sysDraw, the BUs to sysDrawBus
  const pm = ev(`S.links.find(l=>l.cs==='${id}'&&l.a==='per'&&l.b==='mel').id`);
  const f = J(ev, `(()=>{UI.sel={type:'link',id:'${pm}'};const c=CITY.mel;cam.x=c.x;cam.y=c.y;cam.z=3;const o={};const s0=sysDraw,b0=sysDrawBus;
    sysDraw=function(SL,ks,sc,far,busy,sel){o.n=SL.length;o.sel=sel;return s0.apply(this,arguments);};sysDrawBus=function(){o.bus=1;return b0.apply(this,arguments);};
    try{draw(performance.now());}finally{sysDraw=s0;sysDrawBus=b0;}return o;})()`);
  assert.deepEqual(f, { n: M.sys.length, sel: pm, bus: 1 });
  assert.deepEqual(errors, []);
});

test('days pass under the planner: the build button wakes up when the money is there, and the search box in use stays', () => {
  const { ev, errors } = load();
  planner(ev);
  const price = ev('(()=>{const q=sysQuote(UI.sp);return q.cost+q.pop;})()');
  // money comes in by the day, as revenue would bring it
  ev(`S.cash=${price}*0.9;window.__tick=dayTick;dayTick=function(){__tick();S.cash+=${price}*0.05;};renderPanel()`);
  const play = (days) => ev(`(()=>{const n=Math.ceil(${days}*DAY_MS/200);for(let i=0;i<n;i++){window.__now=(window.__now||performance.now())+200;frame(__now);}return S.day;})()`);
  const build = () => ev("$('panelBody').querySelector('[data-act=spBuild]').disabled");
  ev("setSpeed(1);ACT.cpOpen({act:'spAdd'});window.__sel=$('findIn');__sel.value='auck'");
  assert.equal(build(), true, 'too little cash');
  const d0 = ev('S.day');
  assert.ok(play(6) >= d0 + 4, 'days pass under the planner');
  assert.ok(open(ev), 'which stays open');
  assert.equal(build(), false, 'the cash is there');
  assert.equal(ev("__sel.isConnected&&document.activeElement===__sel&&__sel.value"), 'auck', 'the search box in use was left alone');
  assert.ok(pick(ev, 'spBuild'));
  assert.equal(ev('Object.keys(S.cabsys).length'), 1);
  assert.deepEqual(errors, []);
});

test('the city search box: names before typos, the landing to measure from, keys only, and typing survives a redraw', () => {
  const { ev, errors } = load();
  planner(ev);
  const type = (q) => ev(`$('findIn').value='${q}';$('findIn').dispatchEvent(new Event('input',{bubbles:true}))`);
  const key = (k) => ev(`$('findIn').dispatchEvent(new KeyboardEvent('keydown',{key:'${k}',bubbles:true}))`);
  const rows = () => J(ev, "[...$('findList').querySelectorAll('[data-act=cpPick]')].map(b=>JSON.parse(b.dataset.args).v)");
  assert.ok(pick(ev, 'cpOpen', { act: 'spAdd' }));
  type('melborne');
  assert.equal(rows()[0], 'mel', 'a missing letter');
  type('new zeland');
  assert.ok(rows().includes('akl'), 'and one in a country');
  type('MEL');
  assert.ok(rows().every((c) => ev(`cityScore(findIndex().find(e=>e.id==='${c}'),'mel')`) >= 0), 'no typo matches while a name fits');
  type('frankfurt');
  assert.deepEqual([rows(), ev("$('findList').textContent")], [[], ev('sysFar("fra")')], 'a city that cannot be picked says why');
  // measured from Perth, although Sydney is nearer to most of these
  type('');
  assert.ok(pick(ev, 'cpFrom', { c: 'per' }));
  const near = rows(), km = near.map((c) => ev(`kmBetween('per','${c}')`));
  assert.deepEqual(km, km.slice().sort((a, b) => a - b));
  assert.ok(ev("[...$('findList').querySelectorAll('[data-act=cpPick]')].every(b=>b.textContent.includes('from Perth'))"));
  // a sea survey coming back redraws the planner around the box
  type('auck');
  ev("window.__in=$('findIn');$('findIn').setSelectionRange(2,2);__in.style.caretColor='red';UI.sp.lands.reverse();renderPanel()");
  assert.deepEqual(J(ev, "[__in===$('findIn')&&__in.isConnected,document.activeElement===__in,__in.value,__in.selectionStart]"), [true, true, 'auck', 2]);
  ev('UI.sp.lands.reverse();renderPanel()');
  // a city taken with a finger or the mouse: a row more above the box, and still the same box with the focus in it
  type('nouméa');
  ev("byKeys=false");
  assert.ok(pick(ev, 'cpPick', { act: 'spAdd', v: 'nou' }));
  assert.deepEqual(J(ev, "[UI.sp.lands.includes('nou'),__in===$('findIn')&&__in.isConnected,document.activeElement===__in,__in.value]"), [true, true, true, '']);
  ev("ACT.spDel({i:UI.sp.lands.indexOf('nou')})");
  assert.equal(ev("__in===$('findIn')&&document.activeElement===__in"), true);
  type('auck');
  // arrows and Enter; Enter again on the empty box adds nothing
  key('Enter'); key('Enter');
  assert.deepEqual(J(ev, '[UI.sp.lands,$("findIn").value]'), [['per', 'syd', 'akl'], '']);
  const first = rows()[0];
  key('ArrowDown'); key('Enter');
  assert.ok(ev(`UI.sp.lands.includes('${first}')`));
  // Escape closes the box and leaves the planner; with no landing left it still offers cities
  key('Escape');
  assert.deepEqual([ev("!!$('findIn')"), open(ev)], [false, true]);
  // the find box over the planner is another box
  ev("ACT.cpOpen({act:'spAdd'});findOpen()");
  assert.equal(ev("document.querySelectorAll('#findIn').length===1&&$('modalCard').contains($('findIn'))"), true);
  ev('closeModal()');
  ev("while(UI.sp.lands.length)ACT.spDel({i:0});ACT.cpOpen({act:'spAdd'})");
  assert.ok(rows().length > 5 && !/ km from /.test(ev("$('findList').textContent")));
  assert.deepEqual(rows().slice(0, 2).sort(), ['per', 'syd'], 'your own POPs first');
  assert.deepEqual(errors, []);
});

test('the planner fits a 360 px phone: a bottom sheet with full-width search boxes and the build button kept in reach', () => {
  const { ev, errors } = load();
  planner(ev);
  ev('window.innerWidth=360;renderAll()');
  assert.ok(ev('isPhone()'));
  ev("ACT.spAdd({v:'mel'});ACT.spKind({i:1,k:'br'})");
  assert.deepEqual(J(ev, "[...$('panelBody').querySelectorAll('[data-act=cpOpen]')].map(b=>JSON.parse(b.dataset.args).act)"), ['spAdd', 'spStub'], 'no endless drop-down');
  assert.ok(ev("!!$('panelBody').querySelector('.scroll~.spfoot [data-act=spBuild]')"), 'the build button sits below the list');
  const wide = J(ev, "[...$('panelBody').querySelectorAll('[style]')].map(e=>e.getAttribute('style')).filter(s=>/(min-)?width:\\s*(\\d+)px/.test(s)&&+s.match(/width:\\s*(\\d+)px/)[1]>300)");
  assert.deepEqual(wide, [], 'nothing wider than the phone');
  assert.ok(J(ev, "[...$('panelBody').querySelectorAll('[data-act=spMove],[data-act=spDel]')].every(b=>b.getAttribute('aria-label'))"), 'the sign buttons are named');
  // a list from the tab bar takes the sheet's place, and the planner is back when it closes
  ev("ACT.phoneTab({t:'deals'})");
  assert.deepEqual([ev("$('panel').hidden"), ev('UI.leftOpen')], [true, true]);
  ev("ACT.phoneTab({t:'deals'})");
  assert.ok(open(ev));
  assert.deepEqual(errors, []);
});

// A tap on the map at a city, as a finger or a mouse makes it.
const tap = (ev, c) => ev(`(()=>{const C=CITY['${c}'],[x,y]=toS(C.x,C.y,0),o={bubbles:true,pointerId:1,clientX:x,clientY:y-4};cv.setPointerCapture=()=>{};
  cv.dispatchEvent(new PointerEvent('pointerdown',o));cv.dispatchEvent(new PointerEvent('pointerup',o));})()`);

test('the planner beside the map: a tap on a city adds a stop, never a panel or a link', () => {
  const { ev, errors } = load();
  planner(ev);
  ev('cam.x=CITY.syd.x;cam.y=CITY.syd.y;cam.z=6');
  tap(ev, 'mel');
  assert.deepEqual(J(ev, 'UI.sp.lands'), ['per', 'mel', 'syd']);
  tap(ev, 'mel');
  assert.deepEqual(J(ev, 'UI.sp.lands'), ['per', 'mel', 'syd'], 'a tap on a stop does not take it out');
  // from a POP a drag pans, where it would pull out a link
  ev("(()=>{const [x,y]=toS(CITY.syd.x,CITY.syd.y,0),o={bubbles:true,pointerId:1,clientX:x,clientY:y};cv.dispatchEvent(new PointerEvent('pointerdown',o));cv.dispatchEvent(new PointerEvent('pointermove',{...o,clientX:x+90}));})()");
  assert.equal(ev('UI.drag.mode'), 'pan');
  ev("cv.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1,clientX:0,clientY:0}))");
  // a city no system can land in says why
  ev('cam.x=CITY.jnb.x;cam.y=CITY.jnb.y');
  tap(ev, 'jnb');
  assert.equal(ev('UI.sp.lands.length'), 3);
  assert.ok(ev("$('toasts').textContent").includes(ev("sysFar('jnb')")));
  assert.ok(open(ev));
  // the map draws it, in 2D too, and shows a landing's number
  assert.deepEqual(J(ev, "[...SPM.n].map(([c,o])=>c+o.i)"), ['per1', 'mel2', 'syd3']);
  ev('draw(performance.now())');
  assert.ok(ev('SPM.G.length') > 0 && ev("!SPM.G.some(g=>g.est)"), 'along the surveyed route');
  // the search box beside the map: the highlighted result lights up on it, and a city picked out of view comes into it
  ev("ACT.cpOpen({act:'spAdd',q:'auckland'})");
  ev("$('findIn').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true}))");
  assert.equal(ev('UI.hover'), 'akl');
  ev("$('findIn').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))");
  assert.ok(ev("UI.sp.lands.includes('akl')&&Math.abs(cam.y-CITY.akl.y)<CH/cam.z"));
  tap(ev, 'akl');
  assert.deepEqual([ev("!!$('findIn')"), ev('UI.sp.lands.length')], [true, 4], 'a tap on the map leaves the box open');
  assert.deepEqual(errors, []);
});

test('a cable plan is not lost: the planner is back after other windows and panels, and a closed plan opens where it was', () => {
  const { ev, errors } = load();
  planner(ev);
  ev("ACT.spAdd({v:'mel'})");
  // a window over it, then a city's panel in its place: the plan stays on the map, and the planner is back when that closes
  ev("ACT.keys();ACT.helpClose()");
  assert.ok(open(ev));
  ev("ACT.focusCity({city:'bne'})");
  assert.deepEqual([ev('UI.sel.type'), ev('spOn()'), ev('spPick()')], ['city', true, false]);
  ev('ACT.closePanel()');
  assert.ok(open(ev));
  // the War Room covers it, and takes the map with it
  ev("UI.wrOpen=true;S.wr={f:[{}]};renderPanel()");
  assert.deepEqual([open(ev), ev('spOn()'), ev('spPick()')], [false, true, false]);
  ev('S.wr.f=[];renderPanel()');
  assert.ok(open(ev));
  // more money and the price can be paid at once
  ev('S.cash=0;after()');
  assert.equal(ev("$('panelBody').querySelector('[data-act=spBuild]').disabled"), true);
  ev('S.cash=1e10;after()');
  assert.equal(ev("$('panelBody').querySelector('[data-act=spBuild]').disabled"), false);
  // closed with Escape: off the map, and back from its toast or from the same pair's order
  ev("dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");
  assert.deepEqual([ev("$('panel').hidden"), ev('SPM')], [true, null]);
  assert.ok(press(ev, '#toasts', 'spOpen'));
  assert.deepEqual([open(ev), J(ev, 'UI.sp.lands')], [true, ['per', 'mel', 'syd']]);
  assert.ok(pick(ev, 'spBack') && click(ev, 'sysPlan', { a: 'per', b: 'syd' }));
  assert.deepEqual(J(ev, 'UI.sp.lands'), ['per', 'mel', 'syd']);
  // a plan that lost one of the two cities is not gone on with: planning them starts with both, and their route
  ev("ACT.spDel({i:UI.sp.lands.indexOf('syd')});ACT.closePanel();ACT.sysPlan({a:'per',b:'syd'})");
  assert.deepEqual(J(ev, '[UI.sp.lands,UI.sp.routes]'), [['per', 'syd'], [['per', 'syd']]]);
  // another game has no plan
  ev('ACT.start({})');
  assert.deepEqual([ev('spOn()'), ev('spDraft()'), open(ev)], [false, false, false]);
  assert.deepEqual(errors, []);
});
})();

// ─── own cable systems on the map, like a map of the world's cables ──────────────────────────────────────────────────────
(() => {
// 96-map/54-own-systems.js: a colour per system, a dot at each landing, a tap close in picks the whole system, and the
// system on show is drawn whole with its BUs and landings at any zoom.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, s) => JSON.parse(ev(`JSON.stringify(${s})`));
const START = "ACT.start({});S.cash=1e10;S.lvl=10;S.won=1;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;";
function perth(ev) {
  ev(START + "for(const c of ['per','mel','syd','bne'])ACT.buildPop({city:c})");
  ev("ACT.buildSys({lands:['per','mel','syd','bne'],br:['mel','syd'],routes:'per-mel,per-syd,per-bne,mel-syd,syd-bne',stubs:['adl']})");
  ev("S.day=Math.max(...S.links.map(l=>l.ready))+1;for(const l of S.links)l.ch=[Object.keys(OPT).find(k=>optG(k,l)>0)];compute()");
  return ev('Object.keys(S.cabsys)[0]');
}
// sysDrawBus() at zoom z over Melbourne: the colours its round dots were filled with, and how many dots.
const dots = (ev, z) => J(ev, `(()=>{const c=CITY.mel;cam.x=c.x;cam.y=c.y;cam.z=${z};const ML=mapLinks(S.day),o={n:0,fill:[]};
  ctx.arc=function(){o.n++;};ctx.fill=function(){o.fill.push(ctx.fillStyle);};try{sysDrawBus(spanKs(ML.xs),UI.sel&&UI.sel.type==='link'?UI.sel.id:'',ML.sys);}finally{delete ctx.arc;delete ctx.fill;}return o;})()`);

test('a system on the map: its own colour, a dot at every landing close in, none far out, all of it on show when picked', () => {
  const { ev, errors } = load();
  const id = perth(ev);
  assert.equal(ev('glOn()'), false, 'the 2D map');
  const col = ev(`sysCol('${id}')`);
  assert.equal(col, ev(`sysCol('${id}')`), 'the same colour every time');
  assert.ok(!['#22C47A', '#FFAA1F', '#FF4D5E', '#FF4F9A'].includes(col), 'not a load colour or the pink');
  const ends = ev(`mapLinks(S.day).sys.by.get('${id}').ends.length`);
  assert.equal(ends, 4, 'Perth, Brisbane and the two branch landings');
  ev('UI.sel=null');
  const near = dots(ev, 3), far = dots(ev, 1);
  assert.ok(near.n >= 1 && near.fill.includes(col), 'landing dots close in, in the system colour');
  assert.ok(!far.fill.includes(col) && far.n === 0, 'nothing far out');
  // picked, far out: the landings and the BUs (in its colour) show, and its segments get a halo in its colour
  ev(`UI.sel={type:'sys',id:'${id}'}`);
  const on = dots(ev, 1);
  assert.ok(on.n >= 1 && on.fill.includes(col));
  const hal = ev(`mapLinks(S.day).sys[0].hal`);
  const f = J(ev, `(()=>{const c=CITY.mel;cam.x=c.x;cam.y=c.y;cam.z=1;const o={st:[]};ctx.stroke=function(){o.st.push(ctx.strokeStyle);};
    try{draw(performance.now());}finally{delete ctx.stroke;}return o;})()`);
  assert.equal(f.st.filter((s) => s === hal).length, ev(`S.cabsys['${id}'].segs.length`), 'every segment of it highlighted');
  // the card's halo: the same segments, flagged for the system's colour
  const gh = J(ev, `(()=>{const g0=GLX.gl,h0=GLX.hv;GLX.gl=new Proxy({},{get:(t,k)=>typeof k==='string'&&/^[A-Z_0-9]+$/.test(k)?k:()=>{}});GLX.hv={b:{}};
    try{const ML=mapLinks(S.day),H=glHalo(ML.LG,ML.GM,ML.looks,'',ML.sys,'${id}'),c=glColor(sysCol('${id}')),n=H.length/LINE_STRIDE;let own=0;
      for(let i=0;i<n;i++){const o=i*LINE_STRIDE;if(H[o+7]===(LINE_SEL|LINE_OWN)&&Math.abs(H[o+9]-c[0])<1e-6)own++;}
      return {n,own,segs:ML.sys.reduce((k,o)=>k+o.pts.length-1,0)};}finally{GLX.gl=g0;GLX.hv=h0;}})()`);
  assert.ok(gh.n === gh.segs && gh.own === gh.n, JSON.stringify(gh));
  // a route picked shows its system too: its own segments in pink, the rest in the system colour
  const pm = ev(`S.links.find(l=>l.cs==='${id}'&&l.a==='per'&&l.b==='mel').id`);
  ev(`UI.sel={type:'link',id:'${pm}'}`);
  assert.equal(ev('sysSel()'), id);
  assert.deepEqual(errors, []);
});

test('a tap on a system line, near or far out, picks the stretch under it, and the route where only one runs', () => {
  const { ev, errors } = load();
  const id = perth(ev);
  // the trunk between the two BUs, which three routes share
  const tap = (z) => ev(`(()=>{const ML=mapLinks(S.day),o=ML.sys.find(o=>o.ids.size===3),p=o.pts[Math.floor(o.pts.length/2)];cam.x=p[0];cam.y=p[1];cam.z=${z};UI.sel=null;
    const r=cv.getBoundingClientRect(),q=toS(p[0],p[1],0);UI.drag={mode:'pan',moved:false,sx:q[0],sy:q[1]};endPtr({pointerId:1,clientX:q[0]+r.left,clientY:q[1]+r.top});return JSON.stringify(UI.sel);})()`);
  const near = JSON.parse(tap(3));
  assert.equal(near.type + near.id, 'sys' + id);
  assert.equal(ev(`S.links.filter(l=>l.cg.includes(${near.seg})).length`), 3, 'the stretch under the finger');
  assert.deepEqual(JSON.parse(tap(1)), near, 'the same far out');
  // picked, the map marks that stretch only
  const mark = J(ev, `(()=>{UI.sel=${JSON.stringify(near)};sysSel();return mapLinks(S.day).sys.filter(o=>sysMarked(o,'')).map(o=>o.i);})()`);
  assert.deepEqual(mark, J(ev, `sysStretch(S.cabsys['${id}'],${near.seg}).segs`), 'both sides of a spare unit');
  // Melbourne's branch with one route left on it: that route
  ev("S.links=S.links.filter(l=>!(l.a==='mel'&&l.b==='syd'));compute()");
  const leg = J(ev, `(()=>{const o=mapLinks(S.day).sys.find(o=>o.ids.size===1),p=polyAt(o.pts,o.cum,.5);cam.x=p[0];cam.y=p[1];return {got:sysTap(...toS(p[0],p[1],0),null),want:{link:[...o.ids][0]}};})()`);
  assert.deepEqual(leg.got, leg.want);
  assert.deepEqual(errors, []);
});
})();

// ─── own systems: fiber pairs per route, the system panel ───────────────────────────────────────────────────────────
(() => {
// The planner's pair steppers, the system panel (95-modals/85-sys-panel.js) and the pair counts of the windows that grow
// a system (83-sys-planner.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, s) => JSON.parse(ev(`JSON.stringify(${s})`));
const START = "ACT.start({});S.cash=1e10;S.lvl=10;S.won=1;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;";
// A button by action (and exact args) in the window or the panel, clicked if it is enabled.
const press = (ev, where, act, args) => {
  const b = [...ev('document').querySelectorAll(`${where} [data-act]`)].find((b) => b.dataset.act === act && (!args || JSON.stringify(JSON.parse(b.dataset.args)) === JSON.stringify(args)));
  if (!b || b.disabled) return false;
  b.click();
  return true;
};
const live = (ev) => ev("S.day=Math.max(...S.links.map(l=>l.ready))+1;compute()");
// Perth to Brisbane with Melbourne and Sydney on branches: Perth to Sydney 4 pairs, Perth to Brisbane 2, Melbourne to
// Brisbane 1, so the trunk out of Perth is given 6 of its 8 and the trunk between the two BUs 7.
function perth(ev) {
  ev(START + "for(const c of ['per','mel','syd','bne'])ACT.buildPop({city:c})");
  ev("ACT.buildSys({lands:['per','mel','syd','bne'],br:['mel','syd'],routes:'per-syd:4,per-bne:2,mel-bne:1'})");
  const id = ev('Object.keys(S.cabsys)[0]');
  return { id, R: (a, b) => ev(`S.links.find(l=>l.cs==='${id}'&&l.a==='${a}'&&l.b==='${b}').id`) };
}

test('the planner gives each route its pairs: the stepper changes the quote, and too many for a segment are refused', () => {
  const { ev, errors } = load();
  ev(START + "for(const c of ['per','syd'])ACT.buildPop({city:c})");
  ev("UI.lmode='df';UI.dfSrc='cable';openLinkModal('per','syd')");
  assert.ok(press(ev, '#modalCard', 'sysPlan', { a: 'per', b: 'syd' }));
  ev("ACT.spAdd({v:'mel'});ACT.spAdd({v:'bne'});ACT.spKind({i:1,k:'br'});ACT.spKind({i:2,k:'br'});ACT.spRoute({a:'per',b:'bne'})");
  assert.deepEqual(J(ev, 'UI.sp.lands'), ['per', 'mel', 'syd', 'bne']);
  // one pair each to start; the steppers are named for screen readers
  assert.ok(J(ev, "[...$('panelBody').querySelectorAll('[data-act=spN]')].every(b=>b.getAttribute('aria-label'))"));
  assert.equal(ev("$('panelBody').querySelectorAll('[data-act=spN]').length"), 4, 'a stepper on each ticked route only');
  for (let k = 0; k < 3; k++) assert.ok(press(ev, '#panelBody', 'spN', { a: 'per', b: 'syd', d: 1 }));
  const plan = "{lands:UI.sp.lands,br:UI.sp.br,routes:UI.sp.routes,stubs:UI.sp.stubs,design:UI.sp.design}";
  let q = J(ev, `(()=>{const q=sysQuote(${plan});return {why:q.why,n:q.routes.map(r=>r.n),used:q.segs.map(g=>g.used)};})()`);
  assert.equal(q.why, '');
  assert.deepEqual(q.n.slice().sort(), [1, 4]);
  assert.equal(Math.max(...q.used), 5, 'the trunk out of Perth carries both routes');
  assert.ok(ev("$('panelBody').textContent").includes(ev("tr('own_sys.n_of_cap_pairs',{n:5,cap:24})")));
  // Perth to Brisbane up to 21: 25 on a segment of 24 is refused, and the build with it
  for (let k = 0; k < 20; k++) press(ev, '#panelBody', 'spN', { a: 'per', b: 'bne', d: 1 });
  q = J(ev, `(()=>{const q=sysQuote(${plan});return {why:q.why,used:q.segs.map(g=>g.used)};})()`);
  assert.ok(q.why && Math.max(...q.used) === 25, q.why);
  assert.ok(ev("$('panelBody').querySelector('p.why').textContent").length > 0);
  assert.equal(ev("$('panelBody').querySelector('[data-act=spBuild]').disabled"), true);
  // one fewer and it is laid, each route with its own pairs
  assert.ok(press(ev, '#panelBody', 'spN', { a: 'per', b: 'bne', d: -1 }));
  assert.ok(press(ev, '#panelBody', 'spBuild'));
  const id = ev('Object.keys(S.cabsys)[0]');
  assert.deepEqual(J(ev, `S.links.filter(l=>l.cs==='${id}').map(l=>[l.a,l.b].sort().join('-')+':'+l.fp).sort()`), ['bne-per:20', 'per-syd:4']);
  assert.deepEqual(errors, []);
});

test('the system panel: the line with the pairs of each stretch, the routes by load, and those over the stretch picked', () => {
  const { ev, errors } = load();
  const { id, R } = perth(ev);
  live(ev);
  ev('for(const l of S.links)l.ch=[Object.keys(OPT).find(k=>optG(k,l)>0)];compute()');
  const ps = R('per', 'syd'), pb = R('per', 'bne'), pm = R('mel', 'bne');
  const load1 = (o) => ev(`Object.assign(R.load,${JSON.stringify(o)});UI.sysL=null;renderPanel()`);
  // from a route's link panel: its pairs, one more from the spare, and Show the system
  ev(`selectLink('${ps}')`);
  assert.ok(ev("$('panelBody').textContent").includes(ev(`trn('own_sys.n_pairs_m_lit',4,{m:1})`)));
  const q = J(ev, `sysPairsQuote('${ps}',1)`), cash = ev('S.cash');
  assert.ok(press(ev, '#panelBody', 'sysPairs', { id: ps, n: 1 }));
  assert.equal(ev(`S.links.find(l=>l.id==='${ps}').fp`), 5);
  assert.equal(ev('S.cash'), cash - q.cost);
  assert.ok(press(ev, '#panelBody', 'sysOpen', { id }));
  // the line: every landing in trunk order, and pairs lit + unlit + spare are all the pairs of each stretch
  const P = (s) => ev(`$('panelBody').${s}`), rows = () => J(ev, "[...$('panelBody').querySelectorAll('[data-route]')].map(e=>e.dataset.route)");
  assert.deepEqual(J(ev, `sysLine(S.cabsys['${id}']).filter(x=>x.c).map(x=>x.c+(x.leg<0?'':'*'))`), ['per', 'mel*', 'syd*', 'bne']);
  assert.ok(ev(`sysPairUse(S.cabsys['${id}']).every((u,i)=>u.lit+u.unlit+u.spare===S.cabsys['${id}'].segs[i].cap)`));
  const out = J(ev, `sysPairUse(S.cabsys['${id}'])[sysLine(S.cabsys['${id}'])[1].segs[0]]`);
  assert.deepEqual(out, { lit: 2, unlit: 5, spare: 17 }, 'the trunk out of Perth');
  assert.ok(P("querySelector('.syl').textContent").includes(ev(`sysPairUseTxt(${JSON.stringify(out)})`)));
  // no traffic at all: every route is folded away. With traffic the fullest is first, and it stays where it is when the load moves
  assert.deepEqual(rows(), []);
  load1({ [pm]: ev(`capOf(S.links.find(l=>l.id==='${pm}'))`) * 0.3, [pb]: ev(`capOf(S.links.find(l=>l.id==='${pb}'))`) * 0.9 });
  assert.deepEqual(rows(), [pb, pm]);
  ev(`R.load['${pb}']=0;renderPanel()`);
  assert.deepEqual(rows(), [pb, pm]);
  assert.ok(press(ev, '#panelBody', 'panelFold', { k: 'sysrest' }));
  assert.deepEqual(rows(), [pb, pm, ps]);
  // Melbourne's branch picked: its one route; tapped again, all of them
  const leg = ev(`sysLine(S.cabsys['${id}']).find(x=>x.c==='mel').leg`);
  const pick = () => ev(`(()=>{const b=$('panelBody').querySelector('.syl-go.leg');b.focus();b.click();return document.activeElement===b;})()`);
  assert.ok(pick(), 'the keyboard stays on it');
  assert.deepEqual(rows(), [pm]);
  // the second half of a double tap buys nothing the first one brought under the finger
  const tap = (ago) => ev(`(()=>{const b=$('panelBody').querySelector('.syr .btns button');UI.panelAt=performance.now()-${ago};PD={t:performance.now(),b};return tapOk({isTrusted:true,detail:1},b);})()`);
  assert.deepEqual([tap(200), tap(600)], [false, true]);
  assert.ok(pick());
  assert.equal(rows().length, 3);
  // a pick does not outlive a change of the cable's segments
  assert.equal(ev(`(()=>{ACT.sysOpen({id:'${id}',seg:${leg}});const s=S.cabsys['${id}'],on=!!sysPicked(s);s.segs.push({...s.segs[0]});const off=sysPicked(s);s.segs.pop();ACT.sysOpen({id:'${id}'});return on&&off===null;})()`), true);
  // a little traffic on a huge route is still traffic: listed, and never called unused
  const big = `S.links.find(l=>l.id==='${ps}')`;
  ev(`window.__ch=${big}.ch;${big}.ch=Array(chMax(${big})).fill(${big}.ch[0])`);
  load1({ [ps]: ev(`capOf(${big})`) * 0.004 });
  assert.deepEqual([J(ev, 'UI.sysL.top').includes(ps), ev(`sysIdle(${big},0)`)], [true, false]);
  ev(`${big}.ch=window.__ch`);
  load1({ [ps]: 0 });
  assert.equal(ev(`sysIdle(${big},0)`), true);
  // a customer's fiber makes a route with no traffic of yours a rented one, not an unused one
  const row = `querySelector('[data-route="${ps}"]').textContent`;
  assert.ok(P(row).includes(ev("tr('own_sys.unused')")));
  ev(`S.biz.push({id:'rent1',link:'${ps}'});renderPanel()`);
  assert.ok(P(row).includes(ev("trn('own_sys.n_customers_rent_on_it',1)")) && !P(row).includes(ev("tr('own_sys.unused')")));
  ev('S.biz=S.biz.filter(b=>b.id!=="rent1")');
  // Light another route and Add a branch open their windows, each with a pair stepper that the quote follows
  assert.ok(press(ev, '#panelBody', 'sysLightOpen', { id }));
  assert.ok(press(ev, '#modalCard', 'slN', { d: 1 }));
  assert.equal(ev('UI.sl.n'), 2);
  assert.ok(ev("[...$('modalCard').querySelectorAll('[data-act=sysLight]')].every(b=>JSON.parse(b.dataset.args).n===2)"));
  ev('closeModal()');
  // every pair lit, so a branch has no unlit pairs to take either
  ev(`for(const l of S.links)if(l.cs==='${id}')l.pairs=l.fp`);
  assert.ok(press(ev, '#panelBody', 'sysBranchOpen', { id }));
  ev("ACT.sbCity({v:'adl'})");
  for (let k = 0; k < 16; k++) assert.ok(press(ev, '#modalCard', 'sbN', { d: 1 }));
  // 17 pairs to each trunk end do not fit past the trunk between the BUs, and the window says so
  assert.equal(ev('UI.sb.n'), 17);
  const bq = J(ev, `sysBranchQuote('${id}','adl',UI.sb.bu,UI.sb.to,17)`);
  assert.ok(bq.why && ev("$('modalCard').querySelector('p.why').textContent") === bq.why, bq.why);
  ev('closeModal()');
  // a system gone (given up) leaves nothing selected
  ev(`delete S.cabsys['${id}'];renderPanel()`);
  assert.equal(ev('UI.sel'), null);
  assert.equal(ev("$('panel').hidden"), true);
  assert.deepEqual(errors, []);
});

test('each route in the system panel has one step: an optic, then a pair, or what is in the way; a cut one says so on top', () => {
  const { ev, errors } = load();
  const { id, R } = perth(ev);
  live(ev);
  ev('for(const c in S.pops)S.pops[c].rgen=RG_TOP;for(const l of S.links)l.ch=[Object.keys(OPT).find(k=>optG(k,l)>0)];compute()');
  const ps = R('per', 'syd'), pb = R('per', 'bne'), L = (x) => `S.links.find(l=>l.id==='${x}')`;
  ev(`for(const l of S.links)R.load[l.id]=capOf(l)*(l.id==='${pb}'?.9:.3);ACT.sysOpen({id:'${id}'})`);
  // the row's step: its action, whether it can be pressed and is in the strong colour, or the reason
  const step = (x) => J(ev, `(()=>{renderPanel();const r=$('panelBody').querySelector('[data-route="${x}"]'),b=r.querySelector('.btns button:not([data-act=selLink])'),w=r.querySelector('.why');return {act:b&&b.dataset.act,off:b&&b.disabled,pink:b&&b.classList.contains('pink'),why:w&&w.innerHTML};})()`);
  assert.deepEqual(step(ps), { act: 'addCh', off: false, pink: false, why: null });
  assert.equal(step(pb).pink, true, 'nine tenths full: the strong colour');
  ev('window.__cash=S.cash;S.cash=0');
  assert.equal(step(ps).off, true, 'no money');
  // no router port left in Perth: the reason, not a button that would be refused
  ev("S.cash=window.__cash;window.__pm=portsMax;portsMax=(c,...a)=>c==='per'?portsUsed(c):window.__pm(c,...a)");
  assert.deepEqual([step(ps).act, step(ps).why], [null, ev("portFullTxt('per')")]);
  // Real optics: the wide kind it has lit does not fit again, a narrow one does: that one, not a fiber pair yet
  ev(`portsMax=window.__pm;S.mode='normal';S.rules={...S.rules,mods:['optics']};(l=>{l.ch=[];while(!chWhy(l,'tp16k'))l.ch.push('tp16k');})(${L(ps)})`);
  assert.equal(step(ps).act, 'addCh');
  const o = ev(`JSON.parse($('panelBody').querySelector('[data-route="${ps}"] [data-act=addCh]').dataset.args).o`);
  assert.ok(ev(`optG('${o}',${L(ps)})<optG('tp16k',${L(ps)})`), o);
  ev(`S.rules.mods=[];${L(ps)}.ch=[Object.keys(OPT).find(k=>optG(k,${L(ps)})>0)];${L(ps)}.ch=Array(chMax(${L(ps)})).fill(${L(ps)}.ch[0])`);
  assert.equal(step(ps).act, 'addPair', 'its lit pair is full');
  // cut: it says so where it stands, and is on top the next time the panel opens
  const rows = () => J(ev, "[...$('panelBody').querySelectorAll('[data-route]')].map(e=>e.dataset.route)");
  ev(`${L(ps)}.cut=S.day+5`);
  assert.deepEqual(step(ps), { act: null, off: null, pink: null, why: null });
  assert.ok(ev(`$('panelBody').querySelector('[data-route="${ps}"]').textContent`).includes(ev("tr('common.cut')")));
  assert.equal(rows()[0], pb);
  ev(`ACT.sysOpen({id:'${id}'})`);
  assert.equal(rows()[0], ps);
  assert.deepEqual(errors, []);
});

test('the system panel shows the build\'s progress and rushes it whole', () => {
  const { ev, errors } = load();
  const { id } = perth(ev);
  const ready = () => [...new Set(J(ev, `S.links.filter(l=>l.cs==='${id}').map(l=>l.ready)`))];
  const r0 = ready();
  ev(`ACT.sysOpen({id:'${id}'})`);
  assert.ok(ev("!!$('panelBody').querySelector('.bar.me')"), 'with its progress bar');
  assert.ok(ev(`sysPairUse(S.cabsys['${id}']).every(u=>u.lit===0&&u.unlit>0)`), 'nothing is lit yet');
  assert.ok(press(ev, '#panelBody', 'seaRush', { id: ev(`sysBuilding(S.cabsys['${id}'])[0].id`), all: 1 }));
  const r1 = ready();
  assert.equal(r1.length, 1, 'every route together');
  assert.ok(r1[0] < r0[0]);
  assert.deepEqual(errors, []);
});

test('the system panel fits a 360 px phone as a bottom sheet', () => {
  const { ev, errors } = load();
  const { id } = perth(ev);
  live(ev);
  ev('window.innerWidth=360;window.innerHeight=740');
  assert.ok(ev('isPhone()'));
  ev(`ACT.sysOpen({id:'${id}'})`);
  assert.equal(ev("$('panel').hidden"), false);
  assert.ok(ev(`!!$('panelBody').querySelector('.scroll[data-sys="${id}"]')`));
  const wide = J(ev, "[...$('panelBody').querySelectorAll('[style]')].map(e=>e.getAttribute('style')).filter(s=>/width:\\s*\\d{3,}px/.test(s))");
  assert.deepEqual(wide, [], 'nothing of a fixed width');
  assert.deepEqual(errors, []);
});
})();

// ─── a cable of one segment on the map, and alien waves on a branch ──────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, s) => JSON.parse(ev(`JSON.stringify(${s})`));
const START = "ACT.start({});S.cash=1e10;S.lvl=10;S.won=1;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;";
const live = (ev) => ev("S.day=Math.max(...S.links.map(l=>l.ready))+1;for(const l of S.links)l.ch=[Object.keys(OPT).find(k=>optG(k,l)>0)];compute()");

test('a cable of one segment keeps its tube, and gets landing dots, a tap that opens its route and its halo', () => {
  const { ev, errors } = load();
  ev(START + "for(const c of ['mrs','ath'])ACT.buildPop({city:c})");
  ev("UI.lmode='df';UI.dfSrc='cable';UI.pending={a:'mrs',b:'ath'};UI.seaDesign='standard';ACT.orderCable()");
  live(ev);
  const id = ev("S.links.find(l=>l.own&&l.sub).cs");
  const M = J(ev, `(()=>{const M=mapLinks(S.day);return {n:M.sys.length,t:M.sys.t.length,sl:M.looks.filter(x=>x.sl).length,ends:M.sys.by.get('${id}').ends.length};})()`);
  assert.deepEqual(M, { n: 0, t: 1, sl: 0, ends: 2 }, 'its route draws its own tube, the system only adds to it');
  // close in over the middle of its tube: dots in its colour, and a tap there opens the system
  const col = ev(`sysCol('${id}')`);
  const at = J(ev, `(()=>{const o=mapLinks(S.day).sys.t[0],m=polyAt(o.pts,o.cum,.5);cam.x=m[0];cam.y=m[1];cam.z=3;const x=CW/2,y=CH/2;
    const f=[];ctx.fill=function(){f.push(ctx.fillStyle);};try{sysDrawBus(spanKs(mapLinks(S.day).xs),'',mapLinks(S.day).sys);}finally{delete ctx.fill;}return {f,tap:sysTap(x,y,hitLink(x,y))};})()`);
  assert.ok(at.f.includes(col), 'landing dots in the system colour');
  assert.deepEqual(at.tap, { link: ev("S.links.find(l=>l.own&&l.sub).id") }, 'a plain cable opens its route (optics) straight away');
  ev(`ACT.sysOpen({id:'${id}'})`);
  assert.deepEqual(J(ev, 'UI.sel'), { type: 'sys', id });
  const hal = ev('mapLinks(S.day).sys.t[0].hal');
  const st = J(ev, "(()=>{const o=[];ctx.stroke=function(){o.push(ctx.strokeStyle);};try{draw(performance.now());}finally{delete ctx.stroke;}return o;})()");
  assert.equal(st.filter((s) => s === hal).length, 1, 'its tube gets the system halo');
  const gh = J(ev, `(()=>{const g0=GLX.gl,h0=GLX.hv;GLX.gl=new Proxy({},{get:(t,k)=>typeof k==='string'&&/^[A-Z_0-9]+$/.test(k)?k:()=>{}});GLX.hv={b:{}};
    try{const ML=mapLinks(S.day),H=glHalo(ML.LG,ML.GM,ML.looks,'',ML.sys,'${id}');let own=0;for(let i=0;i<H.length;i+=LINE_STRIDE)if(H[i+7]===(LINE_SEL|LINE_OWN))own++;
      return {own,n:ML.sys.t[0].pts.length-1};}finally{GLX.gl=g0;GLX.hv=h0;}})()`);
  assert.equal(gh.own, gh.n, 'and on the card too');
  assert.deepEqual(errors, []);
});

test('an alien wave on a route over a branch rides that leg: its cut takes the wave down, another branch leaves it be', () => {
  const { ev, errors } = load();
  ev(START + "for(const c of ['per','mel','syd','bne'])ACT.buildPop({city:c})");
  ev("ACT.buildSys({lands:['per','mel','syd','bne'],br:['mel','syd'],routes:'per-mel,per-syd,per-bne,mel-syd,syd-bne'})");
  live(ev);
  const id = ev('Object.keys(S.cabsys)[0]');
  const leg = (c) => ev(`(()=>{const s=S.cabsys['${id}'];return sysKey('${id}',s.segs.findIndex((g,i)=>g.l&&sysEnds(s,i)[0]==='${c}'));})()`);
  const lid = ev(`S.links.find(l=>l.cs==='${id}'&&l.a==='per'&&l.b==='mel').id`);
  ev(`cmSell(S.links.find(l=>l.id==='${lid}'),'spec',1,1000,0);compute()`);
  const bid = ev(`S.biz.find(b=>b.type==='wwave'&&b.link==='${lid}').id`);
  const sf = () => ev(`bizSf(S.biz.find(b=>b.id==='${bid}'))`);
  const cut = (ref) => ev(`addInc({type:'cut',ref:'${ref}',until:S.day+9,msg:'anchor',cost:0});for(const l of S.links)if(cutHits(l,'${ref}'))l.cut=Math.max(l.cut||0,S.day+9);compute()`);
  assert.equal(sf(), 1);
  // the link panel says which parts of the system the wave rides
  ev(`UI.sel={type:'link',id:'${lid}'};renderPanel()`);
  const note = ev("$('panelBody').textContent");
  assert.ok(note.includes(ev("tr('cut_where.the_city_branch',{city:'Melbourne'})")) && note.includes(ev("tr('link_panels.waves_sold_ride_list',{list:'X'})").split('X')[0]), 'the panel names the Melbourne branch');
  cut(leg('syd'));
  assert.equal(ev(`linkDown(S.links.find(l=>l.id==='${lid}'))`), false);
  assert.equal(sf(), 1, 'the Sydney branch does not carry it');
  cut(leg('mel'));
  assert.equal(ev(`linkDown(S.links.find(l=>l.id==='${lid}'))`), true);
  assert.equal(sf(), 0, 'the Melbourne branch does');
  assert.deepEqual(errors, []);
});
})();

// ─── extending a system from an end, and landing near the sea ──────────────────────────────────────────────────────────
(() => {
// A city beyond an end of the trunk is reached by extending the cable from that end (82-own-systems.js sysExtFrom), and
// the pickers and quotes of a system offer coastal cities and inland hubs near the sea (#552).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, s) => JSON.parse(ev(`JSON.stringify(${s})`));
const START = "ACT.start({});S.cash=1e10;S.lvl=10;S.won=1;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;";
const press = (ev, where, act, args) => {
  const b = [...ev('document').querySelectorAll(`${where} [data-act]`)].find((b) => b.dataset.act === act && (!args || JSON.stringify(JSON.parse(b.dataset.args)) === JSON.stringify(args)));
  if (!b || b.disabled) return false;
  b.click();
  return true;
};
const click = (ev, act, args) => press(ev, '#modalCard', act, args);
// A live cable of your own from a to b; returns its system id.
function cable(ev, a, b, more) {
  ev(START + `for(const c of ${JSON.stringify([a, b, ...more])})ACT.buildPop({city:c})`);
  ev(`UI.lmode='df';UI.dfSrc='cable';UI.pending={a:'${a}',b:'${b}'};UI.seaDesign='standard';ACT.orderCable()`);
  ev("S.day=Math.max(...S.links.map(l=>l.ready))+1;for(const l of S.links)l.ch=[Object.keys(OPT).find(k=>optG(k,l)>0)];compute()");
  return ev('S.links.find(l=>l.own&&l.sub).cs');
}

test('a city beyond an end is reached by extending the cable from it: new trunk, no branching unit, nothing goes down', () => {
  const { ev, errors } = load();
  const id = cable(ev, 'dar', 'mba', ['mgq']);
  ev(`ACT.sysBranchOpen({id:'${id}'});ACT.sbCity({v:'mgq'})`);
  assert.equal(ev('UI.sb.bu'), 'ext', 'the extension is the default');
  assert.match(ev("$('modalCard').textContent"), /continues from Mombasa to Mogadishu/);
  const q = J(ev, `sysBranchQuote('${id}','mgq','ext')`);
  assert.deepEqual([q.why, q.ext, q.splice, q.bu$, q.down], ['', 'mba', false, 0, []]);
  assert.deepEqual(q.lands, ['dar', 'mba', 'mgq']);
  const cash = ev('S.cash');
  assert.ok(click(ev, 'sysBranch'));
  assert.equal(ev('S.cash'), cash - q.cost);
  const s = J(ev, `S.cabsys['${id}']`);
  assert.deepEqual([s.lands, s.kinds, s.bus], [['dar', 'mba', 'mgq'], ['e', 'in', 'e'], []]);
  assert.ok(!s.segs[1].l && s.segs[1].a === 'mba' && s.segs[1].b === 'mgq', 'trunk, not a leg');
  assert.equal(ev("S.inc.filter(i=>i.type==='splice').length"), 0);
  assert.equal(ev('S.links.filter(l=>l.cut>S.day).length'), 0, 'nothing went down');
  assert.deepEqual(J(ev, `S.links.filter(l=>l.cs==='${id}').map(l=>[l.a,l.b,l.cg])`), [['dar', 'mba', [0]], ['dar', 'mgq', [0, 1]], ['mba', 'mgq', [1]]]);
  const r = J(ev, "S.links.find(l=>l.a==='dar'&&l.b==='mgq')");
  assert.deepEqual([r.seaPath[0], r.seaPath[r.seaPath.length - 1]].map(p => p.map(Math.round)), [[39, -7], [45, 2]], 'drawn from Dar es Salaam to Mogadishu');
  assert.ok(ev(`!!layQuote(S.links.find(l=>l.id==='${r.id}'))`), 'a second ship can rush it');
  const ready = r.ready;
  ev(`ACT.seaRush({id:'${r.id}'})`);
  assert.ok(J(ev, `S.links.filter(l=>l.b==='mgq').every(l=>l.ready<${ready})`), 'the night shift moves both new routes');
  assert.equal(ev(`(()=>{const o=JSON.parse(JSON.stringify(S));sanitize(o);return o.cabsys['${id}'].lands.join()})()`), 'dar,mba,mgq', 'saves keep it');
  assert.deepEqual(errors, []);
});

test('extending from the first end keeps the new landing first; a city along the trunk still gets a branching unit', () => {
  const { ev, errors } = load();
  let id = cable(ev, 'mba', 'mgq', ['dar']);
  assert.equal(ev(`sysExtFrom(S.cabsys['${id}'],'dar')`), 'mba');
  ev(`ACT.sysBranch({id:'${id}',c:'dar',ext:true})`); // as the agent's sysBranch ext sends it
  assert.deepEqual(J(ev, `S.cabsys['${id}'].lands`), ['dar', 'mba', 'mgq']);
  const l2 = load();
  id = cable(l2.ev, 'dar', 'mgq', ['mba']);
  assert.equal(l2.ev(`sysExtFrom(S.cabsys['${id}'],'mba')`), null);
  assert.match(l2.ev(`sysBranchQuote('${id}','mba','ext').why`), /beyond an end/);
  l2.ev(`ACT.sysBranchOpen({id:'${id}'});ACT.sbCity({v:'mba'})`);
  assert.equal(l2.ev('UI.sb.bu'), -1);
  assert.equal(l2.ev(`sysBranchQuote('${id}','mba').splice`), true);
  assert.deepEqual([errors, l2.errors], [[], []]);
});

test('#552 a system lands in inland hubs near the sea (Paris), not far inland (Frankfurt), and the planner says why', () => {
  const { ev, errors } = load();
  ev(START + "for(const c of ['per','syd','mba','par','lon','fra','hel'])ACT.buildPop({city:c})");
  ev("ACT.sysPlan({a:'per',b:'syd'})");
  assert.ok(press(ev, '#panelBody', 'cpOpen', { act: 'spAdd' }) && press(ev, '#panelBody', 'cpMore'));
  const opts = J(ev, "[...$('findList').querySelectorAll('[data-act=cpPick]')].map(b=>JSON.parse(b.dataset.args).v)");
  for (const c of ['mba', 'lon', 'par', 'mil', 'cai', 'scl']) assert.ok(opts.includes(c), c);
  for (const c of ['fra', 'jnb', 'nbo']) assert.ok(!opts.includes(c), c);
  ev("ACT.sysPlan({a:'par',b:'lon'})");
  assert.deepEqual(J(ev, 'UI.sp.lands'), ['par', 'lon'], 'the planner keeps Paris from the order it came from');
  assert.equal(ev("sysQuote({lands:['bio','bod','nte','par','ams'],routes:'bio-ams'}).why"), '');
  ev("ACT.sysPlan({a:'fra',b:'hel'})");
  assert.deepEqual(J(ev, 'UI.sp.lands'), ['fra', 'hel'], 'and Frankfurt too, though only as a plain cable');
  assert.ok(ev("sysQuote({lands:['fra','ham','hel'],routes:'fra-hel'}).why").includes(ev('CITY.fra.name')));
  const id = cable(ev, 'dar', 'mba', []);
  assert.notEqual(ev(`sysBranchQuote('${id}','nbo').why`), '');
  assert.deepEqual(errors, []);
});

test('glass no route uses yet is drawn as a build while the ship lays it, not as finished glass', () => {
  const { ev, errors } = load();
  // Cairo, Jeddah in line, Djibouti, with only Jeddah to Djibouti lit: the Cairo stretch has no route over it
  ev(START + "for(const c of ['jed','jib','cai'])ACT.buildPop({city:c});ACT.buildSys({lands:['cai','jed','jib'],routes:[['jed','jib']]})");
  const looks = () => J(ev, `mapLinks(S.day).sys.map(o=>o.look.bld)`);
  assert.deepEqual(looks(), [true, true], 'both stretches are being laid');
  ev('for(const l of S.links)if(l.cs)l.ready=S.day;S.day++;compute()');
  assert.deepEqual(looks(), [false, false], 'and both are finished glass once the build is done');
  assert.deepEqual(errors, []);
});
})();

// ─── calling off a branch under way ─────────────────────────────────────────────────────────────────────────────────────
(() => {
// Giving up the last route of a branch still being laid calls the branch off (82-own-systems.js sysBrOff/sysBrDrop): its
// new glass leaves the system, its BU stays as a spare, taken pairs go back, and 75% of the unbuilt share comes back.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, s) => JSON.parse(ev(`JSON.stringify(${s})`));
const START = "ACT.start({});S.cash=1e10;S.lvl=10;S.won=1;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;";
const live = (ev) => ev("S.day=Math.max(...S.links.map(l=>l.ready))+1;for(const l of S.links)l.ch=[Object.keys(OPT).find(k=>optG(k,l)>0)];compute()");
const rm = (ev, id) => ev(`ACT.rmLink({id:'${id}'});ACT.rmLink({id:'${id}'})`);
const to = (ev, c) => J(ev, `S.links.filter(l=>l.a==='${c}'||l.b==='${c}').map(l=>l.id)`);
const view = (ev, id) => J(ev, `(()=>{const s=S.cabsys['${id}'];return {lands:s.lands,kinds:s.kinds,bus:s.bus.map(b=>b.c),segs:s.segs.length,bc:s.bc,bt:s.bt};})()`);
// Perth to Brisbane, Melbourne and Sydney on branches, a stub off Adelaide, the trunk between the BUs full; live.
function perth8(ev) {
  ev(START + "for(const c of ['per','mel','syd','bne','adl'])ACT.buildPop({city:c})");
  ev("ACT.buildSys({lands:['per','mel','syd','bne'],br:['mel','syd'],routes:'per-syd:12,per-bne:6,mel-bne:6',stubs:['adl']})");
  const id = ev('Object.keys(S.cabsys)[0]');
  live(ev);
  return id;
}

test('a branch from a spare BU called off mid-build: leg, landing and routes gone, BU spare again, pairs and 75% of the unbuilt share back', () => {
  const { ev, errors } = load();
  const id = perth8(ev);
  const before = view(ev, id), others = J(ev, `S.links.map(l=>({id:l.id,fp:l.fp,cg:l.cg,ready:l.ready}))`);
  const stub = ev(`S.cabsys['${id}'].bus.findIndex(b=>!b.c)`);
  const q = J(ev, `sysBranchQuote('${id}','adl',${stub})`);
  assert.equal(q.why, '');
  assert.equal(q.take.length, 1, 'the full trunk gives up an unlit pair');
  const pb = q.take[0].lid, fp0 = ev(`S.links.find(l=>l.id==='${pb}').fp`);
  ev(`ACT.sysBranch({id:'${id}',c:'adl',bu:${stub}})`);
  assert.deepEqual([ev(`S.links.find(l=>l.id==='${pb}').fp`), view(ev, id).bc, view(ev, id).bt], [fp0 - q.take[0].n, q.cost, q.take]);
  // the saves keep what the branch cost and took while it is laid
  assert.deepEqual(J(ev, `(()=>{const o=JSON.parse(JSON.stringify(S));sanitize(o);const s=o.cabsys['${id}'];return [s.bc,s.bt];})()`), [q.cost, q.take]);
  const [r1, r2] = to(ev, 'adl');
  const day0 = ev('S.day');
  ev('S.day+=10');
  // the system panel offers to call it off, with what comes back
  const back = Math.round(q.cost * 0.75 * (q.ready - day0 - 10) / (q.ready - day0));
  ev(`UI.sel={type:'sys',id:'${id}'};renderPanel()`);
  assert.ok(ev("$('panel').textContent").includes(ev("tr('own_sys.cancel_the_branch_to_city',{city:'Adelaide'})")));
  assert.ok(ev("$('panel').textContent").includes(ev(`fmt$(${back})`)));
  // the first route goes as any route does; the last one calls the branch off
  let cash = ev('S.cash');
  rm(ev, r1);
  assert.equal(ev('S.cash'), cash);
  assert.equal(view(ev, id).segs, before.segs + 1, 'the leg is still there for the other route');
  assert.equal(ev(`cabBack(S.links.find(l=>l.id==='${r2}'))`), back);
  rm(ev, r2);
  assert.equal(ev('S.cash'), cash + back);
  assert.ok(back > 0.5 * q.cost * 0.75 && back < q.cost * 0.75);
  assert.deepEqual(view(ev, id), before, 'leg and landing gone, the BU a spare again, nothing left of the build');
  assert.deepEqual(J(ev, `S.links.map(l=>({id:l.id,fp:l.fp,cg:l.cg,ready:l.ready}))`), others, 'the pair taken is back, every other route as it was');
  assert.ok(J(ev, `(()=>{const s=S.cabsys['${id}'],u=sysAlloc(s);return s.segs.every((g,i)=>u[i]<=g.cap);})()`));
  // and a branch can be laid from that BU again
  assert.equal(ev(`sysBranchQuote('${id}','adl',${stub}).why`), '');
  // a POP decommission that takes the branch's routes calls it off too
  ev(`ACT.sysBranch({id:'${id}',c:'adl',bu:${stub}})`);
  cash = ev('S.cash');
  ev("decommission(['adl'])");
  assert.ok(ev('S.cash') > cash);
  assert.deepEqual(view(ev, id), before);
  assert.deepEqual(errors, []);
});

test('a spliced branch called off from the system panel leaves its BU as a spare and the trunk working', () => {
  const { ev, errors } = load();
  ev(START + "for(const c of ['mrs','ath','pmo'])ACT.buildPop({city:c})");
  ev("UI.lmode='df';UI.dfSrc='cable';UI.pending={a:'mrs',b:'ath'};UI.seaDesign='standard';ACT.orderCable()");
  const ab = J(ev, 'S.links.find(l=>l.own&&l.sub)'), id = ab.cs;
  live(ev);
  const q = J(ev, `sysBranchQuote('${id}','pmo')`);
  assert.equal(q.splice, true);
  ev(`ACT.sysBranch({id:'${id}',c:'pmo'})`);
  const cash = ev('S.cash');
  ev(`ACT.sysBranchCancel({id:'${id}'})`);
  assert.equal(to(ev, 'pmo').length, 2, 'the first press only asks');
  ev(`ACT.sysBranchCancel({id:'${id}'})`);
  // the BU stays in the trunk, so its part of the price (and the ship visit that spliced it) does not come back
  assert.ok(q.bu$ > 0);
  assert.equal(ev('S.cash'), cash + Math.round((q.cost - q.bu$) * 0.75));
  assert.deepEqual(to(ev, 'pmo'), []);
  assert.deepEqual(view(ev, id), { lands: ['mrs', 'ath'], kinds: ['e', 'e'], bus: [null], segs: 2 }, 'the trunk halves and a spare BU stay');
  assert.deepEqual(J(ev, `S.links.find(l=>l.id==='${ab.id}').cg`), [0, 1]);
  for (let d = 0; d < 5; d++) ev('dayTick()');
  assert.equal(ev('S.links.filter(l=>l.cut>S.day).length'), 0, 'the trunk is back once the splice is done');
  assert.equal(ev(`sysBranchQuote('${id}','pmo',0).splice`), false, 'a later branch uses the spare BU');
  assert.deepEqual(errors, []);
});

test('an extension called off makes the old end an end again; once built, giving its routes up refunds nothing and the glass stays', () => {
  const { ev, errors } = load();
  ev(START + "for(const c of ['dar','mba','mgq'])ACT.buildPop({city:c})");
  ev("UI.lmode='df';UI.dfSrc='cable';UI.pending={a:'dar',b:'mba'};UI.seaDesign='standard';ACT.orderCable()");
  const id = ev('S.links.find(l=>l.own&&l.sub).cs');
  live(ev);
  ev(`ACT.sysBranch({id:'${id}',c:'mgq',ext:true})`);
  let cash = ev('S.cash');
  for (const r of to(ev, 'mgq')) rm(ev, r);
  assert.ok(ev('S.cash') > cash);
  assert.deepEqual(view(ev, id), { lands: ['dar', 'mba'], kinds: ['e', 'e'], bus: [], segs: 1 });
  assert.equal(ev(`sysExtFrom(S.cabsys['${id}'],'mgq')`), 'mba');
  // built to the end: removing its routes is an ordinary removal
  ev(`ACT.sysBranch({id:'${id}',c:'mgq',ext:true})`);
  live(ev);
  cash = ev('S.cash');
  for (const r of to(ev, 'mgq')) rm(ev, r);
  assert.equal(ev('S.cash'), cash);
  assert.deepEqual(J(ev, `[S.cabsys['${id}'].lands,S.cabsys['${id}'].segs.length]`), [['dar', 'mba', 'mgq'], 2]);
  assert.deepEqual(errors, []);
});
})();

// ─── branch faults ───────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Faults of a branched cable's BUs and legs (85-incidents/25-branch-faults.js): a BU failing on the seabed, a trunk cut
// whose BU does not switch power, a misconfigured ROADM BU, and a shunt fault that may give way into a cut.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, s) => JSON.parse(ev(`JSON.stringify(${s})`));
const START = "ACT.start({});S.cash=1e10;S.lvl=10;S.won=1;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;";
const live = (ev) => ev("S.day=Math.max(...S.links.map(l=>l.ready))+1;for(const l of S.links)l.ch=[Object.keys(OPT).find(k=>optG(k,l)>0)];compute()");
const down = (ev) => J(ev, "S.links.filter(l=>l.cut>S.day).map(l=>l.a+'-'+l.b).sort()");
const hits = (ev, ref) => J(ev, `S.links.filter(l=>cutHits(l,'${ref}')).map(l=>l.a+'-'+l.b).sort()`);
const inc = (ev, t) => J(ev, `S.inc.find(i=>i.type==='${t}')||null`);
// Perth to Brisbane with Melbourne and Sydney on branches: five routes, lit.
function perth(ev) {
  ev(START + "for(const c of ['per','mel','syd','bne'])ACT.buildPop({city:c})");
  ev("ACT.buildSys({lands:['per','mel','syd','bne'],br:['mel','syd'],routes:'per-mel,per-syd,per-bne,mel-syd,syd-bne'})");
  live(ev);
  return ev('Object.keys(S.cabsys)[0]');
}
// Waves on Grace Hopscotch: New York to London over the trunk, New York to Bilbao over the Bilbao leg.
function grace(ev) {
  ev(START + "S.lvl=6;S.day=200;for(const c of ['nyc','lon','bio'])ACT.buildPop({city:c});for(const c in S.pops)S.pops[c].rgen=3");
  for (const [a, b] of [['nyc', 'lon'], ['nyc', 'bio']]) ev(`UI.via='grace';openLinkModal('${a}','${b}');ACT.buildLink({tier:1});closeModal();UI.via=null`);
  ev('compute()');
}

test('a BU failing on your own system downs only the routes over its leg, and a ship sails to the BU end of it', () => {
  const { ev, errors } = load();
  const id = perth(ev);
  ev('__reseed(3);fireFailure("bufault")');
  const i = inc(ev, 'bufault');
  assert.ok(i, 'a BU fault');
  assert.ok(J(ev, `sysSeg('${i.ref}').g.l`) === 1 && i.ref.startsWith(`own:${id}:`), 'on a leg of the system');
  assert.deepEqual(down(ev), hits(ev, i.ref));
  assert.ok(!down(ev).includes('per-bne'), 'the express route stays up');
  assert.ok(i.ship != null || i.seaq, 'a cable ship is on it');
  assert.ok(i.sw >= 8 && i.sw <= 14 && i.sp === 0, 'deep water: a long job, no permit');
  const g = J(ev, `(()=>{const i=S.inc.find(i=>i.type==='bufault'),l=S.links.find(x=>x.id===i.sl),g=shipSeg(i,l);return {st:i.st,t0:g.t0,t1:g.t1,c0:!!g.c0,c1:!!g.c1};})()`);
  const atT1 = Math.abs(g.st - g.t1) < Math.abs(g.st - g.t0);
  assert.equal(atT1 ? g.c1 : g.c0, false, 'the fault is at the BU end of the leg, not the landing');
  assert.deepEqual(errors, []);
});

test('a BU fault or a misconfigured ROADM BU on Grace Hopscotch downs only the Bilbao wave', () => {
  const { ev, errors } = load();
  grace(ev);
  for (const t of ['bufault', 'buwss']) {
    ev(`__reseed(5);fireFailure('${t}')`);
    const i = inc(ev, t);
    assert.equal(i.ref, 'cab:grace:2', `${t}: on the Bilbao leg`);
    assert.deepEqual(down(ev), ['nyc-bio'], t);
    if (t === 'buwss') assert.equal(i.until, ev('S.day') + 1, 'rolled back in a day');
    ev(`clearInc(S.inc.find(i=>i.type==='${t}'));S.fleet={}`);
    assert.deepEqual(down(ev), []);
  }
  assert.deepEqual(errors, []);
});

test("a trunk cut next to a BU now and then darkens its leg for a day or three, and the cut stays the newest incident", () => {
  const { ev, errors } = load();
  perth(ev);
  let pow = 0, plain = 0;
  for (let seed = 1; seed <= 60; seed++) {
    ev(`__reseed(${seed});fireFailure('cut')`);
    const cut = inc(ev, 'cut'), p = inc(ev, 'bupow');
    assert.equal(J(ev, 'S.inc[S.inc.length-1].type'), 'cut', `seed ${seed}`);
    if (p) {
      pow++;
      const d = p.until - ev('S.day');
      assert.ok(d >= 1 && d <= 3, `seed ${seed}: dark for ${d} days`);
      assert.ok(J(ev, `(()=>{const o=sysSeg('${cut.ref}'),h=sysSeg('${p.ref}');return !o.g.l&&h.g.l===1&&[o.g.a,o.g.b].some(e=>typeof e==='number'&&(e===h.g.a||e===h.g.b));})()`), `seed ${seed}: the leg hangs off the cut segment's BU`);
      assert.deepEqual(down(ev), [...new Set([...hits(ev, cut.ref), ...hits(ev, p.ref)])].sort(), `seed ${seed}`);
    } else plain++;
    ev("for(const i of S.inc.slice())clearInc(i);S.fleet={}");
    assert.deepEqual(down(ev), []);
  }
  assert.ok(pow > 0 && plain > pow, `${pow} of 60 cuts darkened a leg too`);
  assert.deepEqual(errors, []);
});

test('a trunk cut that already takes down the Bilbao wave never bills a dark leg on top of it', () => {
  const { ev, errors } = load();
  grace(ev);
  const pows = (ref) => {let n = 0;
    for (let seed = 1; seed <= 40; seed++) { ev(`S.inc=[];for(const l of S.links)l.cut=0;__reseed(${seed});buPow('${ref}')`); n += J(ev, "S.inc.filter(i=>i.type==='bupow').length"); }
    return n;};
  // New York to the BU carries both waves: the Bilbao leg has nothing left to lose
  assert.equal(pows('cab:grace:0'), 0);
  // the BU on to London: the Bilbao wave is still up, so its leg can go dark too
  assert.ok(pows('cab:grace:1') > 0);
  assert.deepEqual(errors, []);
});

test("a shunt fault on a consortium's leg costs your share, what a fault there costs, not a ship of your own", () => {
  const { ev, errors } = load();
  grace(ev);
  ev('__reseed(3);fireFailure("shunt")');
  const i = inc(ev, 'shunt');
  assert.equal(i.ref, 'cab:grace:2');
  assert.equal(i.cost, ev("buCost('cab:grace:2')"));
  assert.ok(i.cost < ev('SHIP_FIX') * 0.05, `${i.cost} to chip in`);
  assert.deepEqual(errors, []);
});

test('a shunt fault downs nothing, may give way into a cut on its leg, and can be repaired for a price', () => {
  const { ev, errors } = load();
  perth(ev);
  ev('__reseed(2);fireFailure("shunt")');
  let i = inc(ev, 'shunt');
  assert.ok(i && i.until > ev('S.day') + 50, 'a shunt fault with a repair window');
  assert.deepEqual(down(ev), [], 'no outage');
  // its luck runs out tomorrow: a cut on the same leg, with a ship
  ev(`S.inc.find(i=>i.type==='shunt').fail=S.day+1;dayTick()`);
  assert.equal(inc(ev, 'shunt'), null);
  const c = inc(ev, 'cut');
  assert.equal(c.ref, i.ref);
  assert.deepEqual(down(ev), hits(ev, i.ref));
  ev("for(const i of S.inc.slice())clearInc(i);S.fleet={}");
  // a fresh one, paid for: gone, and the cash with it
  ev('__reseed(9);fireFailure("shunt")');
  i = inc(ev, 'shunt');
  assert.ok(i.cost > 0);
  const cash = ev('S.cash');
  ev(`ACT.fixInc({id:'${i.id}'})`);
  assert.equal(inc(ev, 'shunt'), null);
  assert.equal(ev('S.cash'), cash - i.cost);
  assert.deepEqual(errors, []);
});

test('an odd save: a shunt with a bad fail day and a BU fault with bad ship fields come back sane', () => {
  const { ev, errors } = load();
  grace(ev);
  const o = J(ev, `(()=>{const o=JSON.parse(JSON.stringify(S));o.fleet={};o.inc.push({type:'shunt',ref:'cab:grace:2',until:o.day+60,fail:'soon',cost:1,msg:'x',id:'s1'},{type:'shunt',ref:'cab:grace:7',until:o.day+60,cost:1,msg:'z',id:'s7'},{type:'bufault',ref:'cab:grace:2',until:o.day+20,st:7,sw:99,sp:-3,ship:'nope',sl:5,cost:1,msg:'y',id:'b1'});sanitize(o);return o.inc;})()`);
  const s = o.find((i) => i.type === 'shunt'), b = o.find((i) => i.type === 'bufault');
  assert.equal(s.fail, undefined, 'a fail day it cannot read: it does not give way');
  assert.equal(o.find((i) => i.id === 's7'), undefined, 'a fault on a leg the catalog no longer has is dropped, not spread over the whole cable');
  assert.deepEqual([b.st, b.sw, b.sp, b.ship, b.seaq, typeof b.sl], [0.97, 30, 0, null, 1, 'string']);
  assert.deepEqual(errors, []);
});
})();

// ─── branch faults and cable ships: review fixes ───
(() => {
// A shunt fault is no outage for whatever counts crises; a ship finds the right end of a reversed link; the Hyperscaler's
// sea events and the puzzles' N-1 checks look at the segments a cable is cut in, not the cable as a whole.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, s) => JSON.parse(ev(`JSON.stringify(${s})`));
const START = "ACT.start({});S.cash=1e10;S.lvl=10;S.won=1;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;";
const inc = (ev, t) => J(ev, `S.inc.find(i=>i.type==='${t}')||null`);
const via = (ev, cab, a, b) => ev(`UI.via='${cab}';openLinkModal('${a}','${b}');ACT.buildLink({tier:1});closeModal();UI.via=null`);
const lit = (ev) => ev('S.day=Math.max(S.day,...S.links.map(l=>l.ready||0))+1;compute()');
// Waves on Grace Hopscotch: New York to London over the trunk, New York to Bilbao over the Bilbao leg.
function grace(ev) {
  ev(START + "S.lvl=6;S.day=200;for(const c of ['nyc','lon','bio'])ACT.buildPop({city:c});for(const c in S.pops)S.pops[c].rgen=3");
  for (const [a, b] of [['nyc', 'lon'], ['nyc', 'bio']]) via(ev, 'grace', a, b);
  lit(ev);
}

test('an open shunt fault is no crisis: the HUD and the Hyperscaler director count only what is broken', () => {
  const { ev, errors } = load();
  grace(ev);
  ev('S.inc=[];__reseed(2);fireFailure("shunt")');
  assert.ok(inc(ev, 'shunt'));
  ev('renderHUD()');
  assert.equal(ev("$('hNoc').classList.contains('hot')"), false);
  assert.equal(ev('hsDirInc()'), false);
  ev("addInc({type:'cut',ref:'cab:grace:0',until:S.day+5,msg:'x',cost:1});renderHUD()");
  assert.equal(ev("$('hNoc').classList.contains('hot')"), true);
  assert.equal(ev('hsDirInc()'), true);
  assert.deepEqual(errors, []);
});

test('a cable ship on a link built the other way round finds the landing at the cut end of the leg', () => {
  const { ev, errors } = load();
  grace(ev);
  const g = (a, b) => J(ev, `(g=>[g.t0,g.t1,g.c0&&g.c0.id,g.c1&&g.c1.id])(shipSeg({ref:'cab:grace:2'},{a:'${a}',b:'${b}',cable:'grace'}))`);
  const fw = g('nyc', 'bio'), bw = g('bio', 'nyc');
  assert.deepEqual([fw[2], fw[3]], [null, 'bio']);
  assert.deepEqual([bw[2], bw[3]], ['bio', null]);
  assert.ok(Math.abs(bw[1] - (1 - fw[0])) < 1e-9, 'the same stretch of the line, from the other end');
  assert.deepEqual(errors, []);
});

test('sea events and N-1 checks go by the segments cut: Red Sea news skips Singapore to Hong Kong, and units that cut the same links count once', () => {
  const { ev, errors } = load();
  ev(START + "S.day=200;for(const c of ['sin','hkg','mrs'])ACT.buildPop({city:c});for(const c in S.pops)S.pops[c].rgen=3");
  via(ev, 'aae', 'sin', 'hkg');
  lit(ev);
  assert.equal(ev("hsEvOk('redsea')"), false, 'no segment of yours in the Red Sea');
  assert.equal(J(ev, 'pzUnits()').length, 1);
  via(ev, 'aae', 'mrs', 'hkg');
  lit(ev);
  assert.equal(ev("hsEvOk('redsea')"), true);
  // nine segments under Marseille to Hong Kong, two of them shared with Singapore to Hong Kong: three ways to cut
  const u = J(ev, 'pzUnits()'), sets = J(ev, 'pzUnits().map(u=>S.links.filter(l=>pzHit(l,u)).map(l=>l.a).join())');
  assert.equal(new Set(sets).size, u.length);
  assert.deepEqual(sets.slice().sort(), ['mrs', 'sin', 'sin,mrs'].sort());
  assert.deepEqual(errors, []);
});
})();

// ─── own systems: review fixes ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Fiber pairs above 8 kept by saves, ids that are names of Object's own (a doctored save, the agent facade), a tap
// near your own cable on a line rented beside it, and a spliced branch called off.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, s) => JSON.parse(ev(`JSON.stringify(${s})`));
const START = "ACT.start({});S.cash=1e10;S.lvl=10;S.won=1;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;";
const live = (ev) => ev("S.day=Math.max(...S.links.map(l=>l.ready))+1;for(const l of S.links)if(l.kind==='df')l.ch=[Object.keys(OPT).find(k=>optG(k,l)>0)];compute()");
// Perth to Brisbane with Melbourne and Sydney on branches: Perth to Sydney 4 pairs, Perth to Brisbane 2, Melbourne to
// Brisbane 1.
function perth(ev) {
  ev(START + "for(const c of ['per','mel','syd','bne'])ACT.buildPop({city:c})");
  ev("ACT.buildSys({lands:['per','mel','syd','bne'],br:['mel','syd'],routes:'per-syd:4,per-bne:2,mel-bne:1'})");
  const id = ev('Object.keys(S.cabsys)[0]');
  return { id, R: (a, b) => ev(`S.links.find(l=>l.cs==='${id}'&&l.a==='${a}'&&l.b==='${b}').id`) };
}
// Your own Marseille to Athens cable, live.
function mrsAth(ev) {
  ev(START + "for(const c of ['mrs','ath','pmo'])ACT.buildPop({city:c})");
  ev("UI.lmode='df';UI.dfSrc='cable';UI.pending={a:'mrs',b:'ath'};UI.seaDesign='standard';ACT.orderCable()");
  return J(ev, "(()=>{const l=S.links.find(l=>l.own&&l.sub);return {id:l.cs,lid:l.id};})()");
}

test('a route lighting more than 8 fiber pairs keeps them, and its optics, through a save', () => {
  const { ev, errors } = load();
  const { R } = perth(ev);
  live(ev);
  const ps = R('per', 'syd');
  ev(`(()=>{const l=S.links.find(l=>l.id==='${ps}');l.fp=12;l.pairs=12;const o=l.ch[0];l.ch=Array(11*DF_SYS[l.sys].max+1).fill(o);})()`);
  const before = J(ev, `(()=>{const l=S.links.find(l=>l.id==='${ps}');return {pairs:l.pairs,fp:l.fp,ch:l.ch.length,max:chMax(l)};})()`);
  assert.ok(before.ch > 8 * before.max / 12 && before.ch <= before.max);
  ev('S=migrate(parseSave(JSON.stringify(S)).s);compute()');
  assert.deepEqual(J(ev, `(()=>{const l=S.links.find(l=>l.id==='${ps}');return {pairs:l.pairs,fp:l.fp,ch:l.ch.length,max:chMax(l)};})()`), before);
  assert.deepEqual(errors, []);
});

test('a dropped system\'s route lighting more than 8 pairs comes back as a cable with the optics it can carry', () => {
  const { ev, errors } = load();
  const { id, R } = perth(ev);
  live(ev);
  const ps = R('per', 'syd');
  const o = ev(`(()=>{const l=S.links.find(l=>l.id==='${ps}');l.fp=12;l.pairs=12;const o=l.ch[0];l.ch=Array(chMax(l)).fill(o);return o;})()`);
  const n = ev(`S.links.find(l=>l.id==='${ps}').ch.length+(S.spares['${o}']||0)`);
  ev(`(()=>{const s=JSON.parse(JSON.stringify(S));s.cabsys['${id}'].segs[0].a='nowhere';S=migrate(parseSave(JSON.stringify(s)).s);compute();})()`);
  const r = J(ev, `(()=>{const l=S.links.find(l=>l.id==='${ps}'),c=S.cabsys[l.cs];return {segs:c.segs.length,cap:c.segs[0].cap,fp:l.fp,pairs:l.pairs,ch:l.ch.length,max:chMax(l),shelf:S.spares['${o}']||0};})()`);
  assert.equal(ev(`S.links.filter(l=>l.own&&l.sub).every(l=>S.cabsys[l.cs].segs.length===1)`), true, 'the broken system is dropped');
  assert.deepEqual([r.segs, r.cap, r.fp], [1, 8, 8], 'a plain own cable of 8 pairs');
  assert.ok(r.pairs <= 8 && r.ch <= r.max && r.ch > 0);
  assert.equal(r.ch + r.shelf, n, 'the optics that no longer fit go on the spares shelf');
  assert.deepEqual(errors, []);
});

test('ids named like Object\'s own keys: a save with them loads, and nothing opens or acts on them', () => {
  const { ev, errors } = load();
  const { id, R } = perth(ev);
  live(ev);
  const ps = R('per', 'syd');
  // a route pointing at system 'constructor', and systems saved under '__proto__' and 'constructor'
  const txt = ev(`(()=>{const s=JSON.parse(JSON.stringify(S));s.links.find(l=>l.id==='${ps}').cs='constructor';const o=JSON.stringify(s.cabsys['${id}']);
    return JSON.stringify(s).replace('"cabsys":{','"cabsys":{"__proto__":'+o+',"constructor":'+o+',');})()`);
  assert.ok(txt.includes('"__proto__":{'));
  ev(`S=migrate(parseSave(${JSON.stringify(txt)}).s);compute()`);
  assert.equal(ev('Object.getPrototypeOf(S.cabsys)===Object.prototype'), true);
  assert.ok(J(ev, 'Object.keys(S.cabsys)').every((k) => k !== '__proto__' && k !== 'constructor'));
  assert.ok(J(ev, 'S.links.filter(l=>l.cs).map(l=>l.cs)').every((k) => ev(`own(S.cabsys,${JSON.stringify(k)})`)), 'every route on a system of the save');
  // the panel, the windows and the actions ignore them
  for (const k of ['__proto__', 'constructor', 'toString']) {
    const cash = ev('S.cash'), n = ev('S.links.length');
    ev(`ACT.sysOpen({id:'${k}'});renderPanel()`);
    assert.notEqual(ev('UI.sel&&UI.sel.id'), k);
    ev(`UI.sel={type:'sys',id:'${k}'};renderPanel()`);
    assert.equal(ev('UI.sel'), null, 'a stale selection is dropped');
    ev(`ACT.sysLightOpen({id:'${k}'});ACT.sysBranchOpen({id:'${k}'});ACT.sysLight({id:'${k}',a:'per',b:'mel'});ACT.sysBranch({id:'${k}',c:'adl'});ACT.sysBranchCancel({id:'${k}'})`);
    assert.equal(ev('!!UI.sb'), false);
    assert.deepEqual([ev('S.cash'), ev('S.links.length')], [cash, n]);
    assert.equal(ev(`sysSeg('own:${k}:0')`), null);
  }
  assert.deepEqual(errors, []);
});

test('close in, a tap on a line rented beside your own cable picks that line, a tap on the cable its route', () => {
  const { ev, errors } = load();
  const { lid } = mrsAth(ev);
  ev("UI.lmode='wave';UI.pending={a:'mrs',b:'ath'};ACT.buildLink({tier:0})");
  live(ev);
  const w = ev("S.links.find(l=>l.kind==='wave').id");
  // walk along the wave, close in, to a point where both lines are within reach but the wave is nearer
  const at = J(ev, `(()=>{const w=S.links.find(l=>l.id==='${w}');cam.z=3;for(let t=0.002;t<1;t+=0.002){const g=linkGeom(w,pairIdx().get(edgeKey(w))),p=polyAt(g.pts,g.cum,t);cam.x=p[0];cam.y=p[1];
    const x=CW/2,y=CH/2,h=hitLinkAt(x,y),s=sysHit(x,y,mapLinks(S.day));if(h&&h.id===w.id&&s&&h.d<s.d)return {tap:sysTap(x,y,h.id,h.d)};}return null;})()`);
  assert.ok(at, 'the two lines run close somewhere');
  assert.equal(at.tap, null, 'the wave under the finger wins');
  // on the cable's own line it still opens its route
  const on = J(ev, `(()=>{const o=mapLinks(S.day).sys.t[0],m=polyAt(o.pts,o.cum,.5);cam.x=m[0];cam.y=m[1];cam.z=3;const x=CW/2,y=CH/2,h=hitLinkAt(x,y);return sysTap(x,y,h&&h.id,h?h.d:-1);})()`);
  assert.deepEqual(on, { link: lid });
  assert.deepEqual(errors, []);
});

test('a spliced branch called off: its BU stays bought, the rest of the unbuilt share comes back', () => {
  const { ev, errors } = load();
  const { id } = mrsAth(ev);
  live(ev);
  const paid0 = ev(`(sysOwnPaid(S.cabsys['${id}']),S.cabsys['${id}'].paid)`), bus0 = ev('sysBus().length');
  const q = J(ev, `sysBranchQuote('${id}','pmo')`);
  assert.equal(q.splice, true);
  ev(`ACT.sysBranch({id:'${id}',c:'pmo'})`);
  assert.equal(ev('sysBus().length'), bus0 + 1, 'the map learns the new BU');
  // the same day: everything but the BU and its splice comes back, and the system keeps having paid for those
  const cash = ev('S.cash');
  ev(`ACT.sysBranchCancel({id:'${id}'});ACT.sysBranchCancel({id:'${id}'})`);
  assert.equal(ev('S.cash') - cash, Math.round((q.cost - q.bu$) * 0.75));
  assert.equal(ev(`S.cabsys['${id}'].paid`), paid0 + q.bu$);
  assert.deepEqual(J(ev, `sysBus().map(b=>b.stub)`), [true], 'a spare BU on the map');
  assert.deepEqual(errors, []);
});

test('fiber pairs past the 8 a plain cable has are paid by the pair, the same at build as later', () => {
  const { ev, errors } = load();
  const { id, R } = perth(ev);
  live(ev);
  const fee = ev("Math.round(OWNSYS_PAIR_FEE*hwMul('build'))");
  const plan = (k) => ev(`sysQuote({lands:['per','mel','syd','bne'],br:['mel','syd'],routes:'per-syd:${k},per-bne:2,mel-bne:1'}).cost`);
  // up to 8 come with the glass, as on a plain cable of your own; each one past that costs the fee
  assert.equal(plan(1), plan(8));
  assert.equal(plan(12) - plan(8), 4 * fee);
  assert.equal(ev("sysQuote({lands:['mrs','ath'],routes:[['mrs','ath',SUB_PAIRS_MAX]]}).cost"), ev("sysQuote({lands:['mrs','ath'],routes:[['mrs','ath',1]]}).cost"), 'a plain cable costs what it did');
  // no way round it: 12 at build cost what its 4 at build and 8 more later do
  assert.equal(plan(12) - plan(8), ev(`sysPairsQuote('${R('per', 'syd')}',8).cost`));
  // a route lit later, and a branch, pay the same way
  assert.equal(ev(`sysLightQuote('${id}','mel','syd',10).cost`) - ev(`sysLightQuote('${id}','mel','syd',8).cost`), 2 * fee);
  assert.equal(ev(`sysLightQuote('${id}','mel','syd',8).cost`), ev(`sysLightQuote('${id}','mel','syd',1).cost`));
  // a route given 1 pair gets the rest of its 8 free later too, and pays only past them
  const one = R('mel', 'bne'), f1 = ev(`S.links.find(l=>l.id==='${one}').fp`);
  assert.equal(ev(`sysPairsQuote('${one}',8-${f1}).cost`), 0);
  assert.equal(ev(`sysPairsQuote('${one}',9-${f1}).cost`), fee);
  assert.deepEqual(errors, []);
});
})();
