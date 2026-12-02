// Cuts, repairs and sold-out waves on branched subsea cables: a cut takes out one segment, so only the links that run
// over it go down (src/game/85-incidents/*, src/game/70-rules/70-sold-out.js, units from 20-world/65-cut-units.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { load } = require('./harness');
const { assemble } = require('../scripts/lib/page');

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

// No Red Sea cable is branched yet in this tree, so the test gives SEE-ME-WAVE 6 a branched layout of its own: a trunk
// from Marseille through Suez and the Red Sea to a branching unit in the Gulf of Aden, then legs to Mumbai and on east
// to Singapore. A Mumbai to Singapore wave never enters the Red Sea.
function redSeaPage() {
  const html = assemble({ dev: false }).html;
  const line = html.split('\n').find((l) => l.startsWith(' {"id":"smw6"'));
  const all = JSON.parse(line.slice(line.indexOf('"pairs":') + 8, line.lastIndexOf('}')));
  const mid = (a, b) => all.find((p) => p[0] === a && p[1] === b)[2];
  const ms = mid('mrs', 'sin'), mb = mid('mrs', 'bom');
  const iB = ms.findIndex((q) => q[0] >= 51.25), iC = ms.findIndex((q) => q[0] >= 80.75);
  const segs = [['mrs', 'b1', ms.slice(0, iB)], ['b1', 'bom', mb.filter((q) => q[0] > 51.5)], ['b1', 'b2', ms.slice(iB + 1, iC)], ['b2', 'sin', ms.slice(iC + 1)]];
  const def = `"bu":{"b1":[51.25,12.5],"b2":[80.75,5.25]},"segs":${JSON.stringify(segs)},"pairs":[["mrs","bom"],["mrs","sin"],["bom","sin"]]},`;
  const out = html.replace(line, line.slice(0, line.indexOf('"pairs":')) + def);
  assert.notEqual(out, html);
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sot-redsea-')), 'index.html');
  fs.writeFileSync(f, out);
  return f;
}

test('a Red Sea event cuts only the Red Sea segments of a branched cable; the Baltic still cuts flat cables whole', () => {
  const file = redSeaPage();
  const { ev, errors } = load({ file });
  assert.deepEqual(J(ev, "segsIn('smw6',EV_SEAS.redsea.box)"), ['cab:smw6:0'], 'only the trunk through the Red Sea');
  setup(ev, 'smw6', [['mrs', 'bom'], ['mrs', 'sin'], ['bom', 'sin']]);
  // the event of our choosing, as tests/day-steps.test.js forces one
  ev("window.__fire=eval('('+fireEvent.toString().replace('const e=pick(opts);','const e=window.__e;')+')')");
  const fire = (e) => ev(`window.__e='${e}';__fire()`);
  fire('redsea');
  assert.deepEqual(J(ev, "S.inc.filter(i=>i.type==='redsea').map(i=>i.ref)"), ['cab:smw6:0']);
  assert.deepEqual(J(ev, "S.links.filter(l=>l.cut>S.day).map(l=>l.a+'-'+l.b).sort()"), ['mrs-bom', 'mrs-sin'], 'Mumbai to Singapore stays up');
  assert.equal(ev("soldOut('bom','sin',1,'smw6')"), null);
  assert.ok(ev("!!soldOut('mrs','sin',1,'smw6')"));
  ev("clearInc(S.inc.find(i=>i.type==='redsea'))");
  assert.deepEqual(J(ev, "S.links.filter(l=>l.cut>S.day).length"), 0);
  // A flat cable in the Baltic goes whole, as before.
  ev("ACT.buildPop({city:'hel'});ACT.buildPop({city:'fra'});S.pops.hel.rgen=S.pops.fra.rgen=3;UI.via='clion';openLinkModal('fra','hel');ACT.buildLink({tier:1});closeModal();UI.via=null");
  fire('baltic');
  assert.deepEqual(J(ev, "S.inc.filter(i=>i.type==='redsea').map(i=>i.ref)"), ['cab:clion']);
  assert.deepEqual(J(ev, "S.links.filter(l=>l.cut>S.day).map(l=>l.cable)"), ['clion']);
  assert.deepEqual(errors, []);
  fs.rmSync(path.dirname(file), { recursive: true, force: true });
});
