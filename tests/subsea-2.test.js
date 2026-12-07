// Subsea cables: your own builds, ships, landings, upgrades and the real cables. (part 2 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── badge-cape-horn ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #272: "The Long Way Round" asks for a link round Cape Horn. Your own subsea cable from Buenos Aires to Santiago
// goes round the Horn too, not only a wave leased on the old ring.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const horn = (ev) => ev("BADGES.find(b=>b.id==='horn').ok()");
const start = (ev) => ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=5e9;S.lvl=4;S.won=true;for(const g of GOALS)S.done[g.id]=0;ACT.buildPop({city:'bue'});ACT.launchBB({city:'bue'})");

test('#272 your own subsea cable from Buenos Aires to Santiago earns The Long Way Round', () => {
  const { ev, errors } = load();
  start(ev);
  assert.equal(horn(ev), false, 'no link round the Horn yet');
  assert.equal(ev("ownCabWhy('bue','scl')"), '', 'a cable can be laid Buenos Aires–Santiago');
  ev("UI.lmode='df';UI.dfSrc='lease';openLinkModal('bue','scl');ACT.ownCab();ACT.orderCable()");
  assert.ok(ev("S.links.some(l=>l.own&&l.sub&&!l.cable&&[l.a,l.b].includes('scl'))"), 'the cable is ordered');
  assert.equal(horn(ev), true, 'it goes round Cape Horn');
  ev('checkBadges()');
  assert.notEqual(ev("S.ach.horn"), undefined, 'and the badge is earned');
  assert.deepEqual(errors, []);
});
})();

// ─── link-modal-no-cable ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #321: a subsea link to or from a coast where no cable lands yet (Iqaluit, Adamstown, Murmansk) said
// "Cables from Iqaluit reach . Hop through one of those." It now says what can actually reach that city.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const card = (ev, a, b) => ev(`UI.lmode='wave';openLinkModal('${a}','${b}');const t=$('modalCard').textContent;closeModal();t`);

test('#321 no cable lands in Iqaluit: no empty list, the only way in is your own cable', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=1;for(const g of GOALS)S.done[g.id]=0");
  assert.ok(!ev("cabOpen()"));
  for (const [a, b] of [['yfb', 'nuk'], ['nuk', 'yfb'], ['nyc', 'pcn']]) {
    const t = card(ev, a, b), city = ev(`CITY['${b === 'nuk' ? a : b}'].name`);
    assert.doesNotMatch(t, /reach \.|Hop through/, `${a}→${b}: ${t}`);
    assert.ok(t.includes(ev(`tr('link_modal.no_subsea_cable_lands_in_city_own',{city:'${city}'})`)), `${a}→${b}: ${t}`);
    assert.match(t, /level 9 or Tier 1/, `${a}→${b} points at the level that unlocks your own cable`);
  }
  // once you can lay one, the button to do it is right there
  ev("S.lvl=9");
  assert.ok(ev("cabOpen()"));
  assert.match(card(ev, 'yfb', 'nuk'), /Lay your own subsea cable|Surveying/);
  assert.deepEqual(errors, []);
});
})();

// ─── sea-optic-hint ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// An own subsea cable between Perth and Cape Town (8,891 km with the standard design), lit and ready, with its two POPs.
function cable(opts = {}) {
  const g = load(opts);
  g.ev(`ACT.start({});S.cash=1e10;S.lvl=13;for(const g of GOALS)S.done[g.id]=0;S.won=true;ACT.launchBB({city:'fra'});
    for(const c of ['per','cpt']){ACT.buildPop({city:c});S.pops[c].rgen=RG.length-1;}
    const q=seaQuote('per','cpt','standard');
    S.links.push({id:'sea1',a:'per',b:'cpt',kind:'df',own:true,sub:true,seaDesign:'standard',seaPath:q.pts.map(p=>p.slice()),sys:'roadm',ch:[],km:q.km,cable:null,cname:'Test',mo:1,trench:'own:sea1',cut:0,day:S.day,ready:0,spares:false,pairs:1});compute()`);
  g.km = g.ev('S.links[0].km');
  g.why = (o) => g.ev(`chWhy(S.links[0],'${o}')`);
  return g;
}

test('a plug-in optic that is too short for a subsea cable is not sent to upgrades that cannot stretch it (#253)', () => {
  const { ev, why, km, errors } = cable();
  assert.equal(km, 8891, 'Perth to Cape Town');
  for (const [o, max] of [['zr8', '5,400'], ['zr4', '4,500']]) {
    const w = why(o);
    assert.match(w, new RegExp(`reaches ${max} km on this cable; the route is 8,891 km`), `${o}: still says how far it reaches`);
    assert.doesNotMatch(w, /Consider submarine terminals/, `${o}: no advice that cannot help`);
    assert.match(w, /do not stretch this optic/, `${o}: says so`);
    assert.match(w, /These reach it: Sienna WaveMagic 1\.6T, Sienna WaveMagic 3\.2T\./, `${o}: and names what does reach`);
  }
  assert.equal(why('tp16'), '', 'the 1.6T transponder lights it, in its 800G mode');
  assert.equal(ev("optMode('tp16',S.links[0]).g"), 800);
  // The upgrades change nothing for the plug-ins, installed or not.
  ev("S.links[0].subterminal=0;S.links[0].subengineering=0");
  assert.match(why('zr8'), /do not stretch this optic/, 'with both upgrades installed the advice is the same');
  assert.deepEqual(errors, []);
});

test('a consortium seat and a leased line keep their own message', () => {
  const { ev, why, errors } = cable();
  ev("S.links[0].seat=true");
  assert.match(why('zr8'), /Too far even at its slowest setting/);
  ev("S.links[0].seat=false;S.links[0].own=false");
  assert.match(why('zr8'), /Too far even at its slowest setting/);
  assert.deepEqual(errors, []);
});
})();

// ─── sea-routing ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// Check the surveyed part independently against the original coastline segments.
// City markers may sit inland: their two short shore approaches are excluded.
// The overland passages (beside the Suez Canal, across Panama) are the only places a surveyed route may cross land.
// A piece lies on a passage when both its ends sit on the straight line between that passage's two sea cells.
const onLine = (x, [p, q]) => { const dx = q[0] - p[0], dy = q[1] - p[1], t = ((x[0] - p[0]) * dx + (x[1] - p[1]) * dy) / (dx * dx + dy * dy); return t > -1e-6 && t < 1 + 1e-6 && Math.hypot(p[0] + t * dx - x[0], p[1] + t * dy - x[1]) < 1e-6; };
const isPass = (a, b, passes) => passes.some(P => onLine(a, P) && onLine(b, P));
function assertMarine(path, start, end, coast, passes = []) {
  const at = p => path.findIndex(q => Math.abs(p[0] - q[0]) < 1e-8 && Math.abs(p[1] - q[1]) < 1e-8);
  const first = at(start), last = at(end);
  assert.ok(first >= 0 && last >= first, 'both shore approaches appear in the saved path');
  const edges = coast.flatMap(poly => poly.map((p, i) => [p, poly[(i + 1) % poly.length]]));
  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = first + 1; i <= last; i++) {
    const a = path[i - 1], b = [...path[i]];
    b[0] += 360 * Math.round((a[0] - b[0]) / 360);
    if (isPass(path[i - 1], path[i], passes)) continue;
    // (the message is built only on a crossing: building it for each of millions of edge checks took most of the test)
    for (const [p, q] of edges) {
      const shift = 360 * Math.round((a[0] - p[0]) / 360), c = [p[0] + shift, p[1]], d = [q[0] + shift, q[1]];
      if (turn(a, b, c) * turn(a, b, d) < -1e-12 && turn(c, d, a) * turn(c, d, b) < -1e-12) assert.fail(`sea segment ${lit([a, b])} crosses a coastline`);
    }
  }
}

test('surveyed designs avoid land, use real path lengths and improve latency', () => {
  const { ev, dom, errors } = load();
  try {
    const coast = JSON.parse(ev('JSON.stringify(COAST_LL)'));
    const passes = JSON.parse(ev('JSON.stringify([...seaPasses().entries()].flatMap(([u,L])=>L.map(P=>[seaPoint(u),seaPoint(P.to)])))'));
    for (const [a, b] of [['lag', 'bde'], ['cbo', 'nyc'], ['lax', 'tok'], ['mrs', 'sin'], ['cai', 'pmo']]) {
      const quotes = JSON.parse(ev(`JSON.stringify(Object.keys(SEA_DESIGNS).map(d=>seaQuote('${a}','${b}',d)))`));
      for (let i = 0; i < quotes.length; i++) {
        const q = quotes[i];
        assert.ok(Number.isFinite(q.km) && q.pts.length > 2);
        // the fastest design may follow the corridor of an existing cable instead, which is drawn as that cable is
        if (!q.cor) assertMarine(q.pts, ...q.shore, coast, passes);
        assert.equal(q.km, ev(`seaLength(${lit(q.pts)})`));
        if (i) {
          assert.ok(q.km <= quotes[i - 1].km, 'premium surveys never lengthen the route');
          assert.ok(q.ms < quotes[i - 1].ms, 'premium latency is strictly lower');
          assert.ok(q.cost > quotes[i - 1].cost && q.days > quotes[i - 1].days);
        }
      }
      const reverse = JSON.parse(ev(`JSON.stringify(seaQuote('${b}','${a}'))`));
      assert.equal(reverse.km, quotes[0].km);
      assert.deepEqual(reverse.pts, [...quotes[0].pts].reverse(), 'reverse direction uses the same survey');
    }
    assert.ok(ev("seaQuote('cai','pmo').km<3000"), 'Cairo approaches the Mediterranean rather than routing out of the Red Sea');
    assert.equal(ev("cablesFor('cbo','nyc').length"), 0, 'route works without an existing cable');
    assert.ok(ev("seaQuote('cbo','nyc').km > kmBetween('cbo','nyc')*1.1"), 'the route detours through the Mediterranean');
    // Europe to Asia crosses Egypt beside the Suez Canal, like real cables, instead of sailing round Africa
    assert.ok(ev("seaQuote('mrs','sin').km") < 13000, `Marseille–Singapore via Suez (${ev("seaQuote('mrs','sin').km")} km)`);
    assert.ok(ev("seaQuote('mrs','sin').pts.some(p=>p[0]>31.5&&p[0]<33.5&&p[1]>29.5&&p[1]<31.5)"), 'the route crosses at Suez');
    assert.equal(JSON.stringify(ev("subNeed(ownCabKm('mrs','sin'))")), '[]', 'no upgrades needed for Marseille–Singapore');
    // the Caribbean and the Pacific meet across Panama
    assert.ok(ev("seaQuote('mia','lim').km") < 6000, `Miami–Lima via Panama (${ev("seaQuote('mia','lim').km")} km)`);
    assert.ok(ev("seaQuote('mia','lim').pts.some(p=>p[0]>-80.5&&p[0]<-79&&p[1]>8.5&&p[1]<9.8)"), 'the route crosses Panama');
    assert.ok(ev("seaQuote('lax','tok').pts.some((p,i,a)=>i&&Math.abs(p[0]-a[i-1][0])>180)"), 'Pacific route wraps the date line');
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});

test('orders, previews, saved paths and map geometry agree; legacy cables retain their values', () => {
  const { ev, dom, errors } = load();
  try {
    ev("ACT.start({});S.cash=1e11;S.lvl=13;S.won=true;for(const g of GOALS)S.done[g.id]=0;for(const city of ['lag','bde'])ACT.buildPop({city});UI.lmode='df';UI.dfSrc='cable';openLinkModal('lag','bde')");
    for (const design of ['standard', 'optimized', 'express']) {
      const q = JSON.parse(ev(`JSON.stringify(seaQuote('lag','bde','${design}'))`));
      assert.ok(dom.window.document.getElementById('modalCard').textContent.includes(q.ms.toFixed(1) + ' ms one-way'));
      ev(`UI.pending={a:'lag',b:'bde'};UI.seaDesign='${design}';ACT.orderCable()`);
      const l = JSON.parse(ev('JSON.stringify(S.links.at(-1))'));
      assert.deepEqual(l.seaPath, q.pts);
      assert.equal(l.km, q.km);
      assert.equal(l.paid, q.cost);
      assert.equal(l.ready - l.day, q.days);
      assert.equal(ev('linkLat(S.links.at(-1))'), q.ms);
      ev('S=migrate(JSON.parse(JSON.stringify(S)));GEO.clear()');
      assert.deepEqual(JSON.parse(ev('JSON.stringify(S.links.at(-1).seaPath)')), q.pts);
      assert.deepEqual(JSON.parse(ev('JSON.stringify(linkGeom(S.links.at(-1)).pts)')),
        JSON.parse(ev('JSON.stringify(seaMapPoints(S.links.at(-1).seaPath,"lag","bde"))')));
      ev("UI.dfSrc='cable';openLinkModal('lag','bde')");
    }
    ev("S.links.push({id:'legacy',a:'lag',b:'bde',kind:'df',own:true,sub:true,seaDesign:'optimized',sys:'roadm',km:7515,ch:[],ready:0,mo:1,cut:0});S=migrate(JSON.parse(JSON.stringify(S)))");
    assert.equal(ev('S.links.at(-1).seaPath'), undefined);
    assert.equal(ev('S.links.at(-1).km'), 7515);
    assert.equal(ev('linkLat(S.links.at(-1))'), 37.575);
    ev('S.links.at(-1).seaPath=[[0,0],[NaN,1]];S=sanitize(S)');
    assert.equal(ev('S.links.at(-1).seaPath'), undefined, 'invalid path data is discarded');
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});

test('failed surveys refuse construction instead of falling back to a line through land', () => {
  const { ev, dom } = load();
  try {
    ev("ACT.start({});S.cash=1e11;S.won=true;SEA_NAV.routes.set('bde|lag',[]);UI.pending={a:'lag',b:'bde'}");
    assert.match(ev("ownCabWhy('lag','bde')"), /No navigable sea route/);
    const count = ev('S.links.length'), cash = ev('S.cash');
    ev('ACT.orderCable()');
    assert.equal(ev('S.links.length'), count);
    assert.equal(ev('S.cash'), cash);
  } finally { dom.window.close(); }
});
})();

// ─── sea-rush ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #258: money hurries the survey, permits and factory of your own subsea cable, 30 days a step, but never below what the
// factory needs to make the cable (two months plus a day per 80 km); the lay ships still sail after that.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e9;S.lvl=13;S.day=200;S.nextFail=S.nextEvent=1e8;for(const g of GOALS)S.done[g.id]=0;";
const own = (km, ready) => `S.links=[{id:'own',a:'lag',b:'bde',kind:'df',own:true,sub:true,sys:'roadm',km:${km},ch:[],day:200,ready:${ready},cut:0,mo:1}];`;

test('#258 paying hurries the permits and the factory, 30 days a step, down to what the factory needs', () => {
  const { ev, dom, errors } = load();
  ev(start + own(6000, 800));
  // 6000 km: 60 + 72 days to make it, then 40 days at sea.
  assert.equal(ev('prepMin(S.links[0])'), 132);
  assert.equal(ev('prepFloor(S.links[0])'), 200 + 132 + 40);
  assert.equal(ev('prepSteps(S.links[0])'), 15);
  ev("UI.sel={type:'link',id:'own'};renderPanel()");
  const panel = () => dom.window.document.querySelector('#panelBody').textContent;
  assert.match(panel(), /Hurry the permits and the factory/);
  assert.match(panel(), /As fast as money goes/);
  assert.match(panel(), /132 days from the order at the soonest/);
  const step = ev('prepCost(S.links[0])'), cash = ev('S.cash');
  ev("ACT.seaRush({id:'own'})");
  assert.equal(ev('S.links[0].ready'), 770, 'one step: 30 days sooner');
  assert.equal(cash - ev('S.cash'), step);
  ev("ACT.seaRush({id:'own',all:1})");
  assert.equal(ev('S.links[0].ready'), 372, 'all the way: the factory floor, then the ships');
  assert.equal(cash - ev('S.cash'), 15 * step);
  assert.equal(ev('layStart(S.links[0])'), 332);
  assert.equal(ev('prepSteps(S.links[0])'), 0, 'no faster than that');
  ev("ACT.seaRush({id:'own'})");
  assert.equal(cash - ev('S.cash'), 15 * step, 'and nothing more is charged');
  // The second lay ship still halves the time at sea on top.
  ev("ACT.layShip({id:'own'})");
  assert.equal(ev('S.links[0].ready'), 352);
  assert.deepEqual(errors, []);
});
})();

// ─── useless-subsea-upgrades ───────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// #198: submarine upgrades that change nothing on a cable can't be bought.
function cable(ev, km) {
  ev(`ACT.start({});S.cash=1e11;S.lvl=13;S.day=100;S.won=true;for(const g of GOALS)S.done[g.id]=0;
    S.links=[{id:'c',a:'atn',b:'syd',kind:'df',own:true,sub:true,sys:'roadm',km:${km},ch:['tp16'],day:0,ready:50,cut:0,mo:1}];
    UI.sel={type:'link',id:'c'};renderPanel()`);
}
const installBtn = (dom, k) => dom.window.document.querySelector(`#panelBody [data-act=subUpgrade][data-args*="${k}"]`);

test('#198 upgrades that do nothing on a long Pacific cable are disabled and refused', () => {
  const { ev, dom, errors } = load();
  try {
    cable(ev, 17500); // about Atlanta to Sydney: 400G per channel with or without upgrades
    for (const k of ['terminal', 'engineering']) {
      assert.equal(installBtn(dom, k).disabled, true, `${k} button disabled`);
      const cash = ev('S.cash');
      ev(`ACT.subUpgrade({id:'c',k:'${k}'})`);
      assert.equal(ev('S.cash'), cash, `${k}: no charge`);
      assert.equal(ev(`S.links[0].sub${k}`), undefined, `${k}: not installed`);
    }
    assert.match(dom.window.document.getElementById('panelBody').textContent, /Makes no difference on this cable/);
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});

test('#198 ordering a cable: useless upgrades can not be picked, and stale picks are not charged', () => {
  const { ev, dom, errors } = load();
  try {
    ev("ACT.start({});S.cash=1e11;S.lvl=13;S.won=true;for(const g of GOALS)S.done[g.id]=0;ACT.buildPop({city:'lon'});ACT.buildPop({city:'nyc'});UI.lmode='df';UI.dfSrc='cable';UI.seaDesign='standard';openLinkModal('lon','nyc')");
    // A transatlantic cable already runs every optic at its long-haul best.
    const btn = k => dom.window.document.querySelector(`#modalCard [data-act=seaPackage][data-args*="${k}"]`);
    assert.equal(btn('terminal').disabled, true);
    assert.equal(btn('engineering').disabled, true);
    ev("ACT.seaPackage({k:'terminal'})");
    assert.equal(ev('!!UI.seaterminal'), false, 'refused');
    // Picks left over from a longer route (or a different design) neither show as picked nor get charged.
    ev("UI.seaterminal=true;UI.seaengineering=true;ACT.seaDesign({v:'standard'})");
    assert.equal(btn('terminal').textContent.includes('✓'), false);
    assert.equal(btn('engineering').textContent.includes('✓'), false);
    const cash = ev('S.cash'), cost = ev("seaQuote('lon','nyc','standard').cost");
    ev('ACT.orderCable()');
    assert.equal(cash - ev('S.cash'), cost, 'no upgrade charged');
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});
})();

// ─── survey-redraw ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #552: in a dark fiber window (Paris to London: an IRU on a real cable), "lay your own subsea cable" is greyed out
// while the sea survey runs in its worker, and stayed so until something else redrew the window.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('#552 the dark fiber window redraws its own-cable button when the sea survey comes back', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e10;S.lvl=10;S.won=1;for(const g of GOALS)S.done[g.id]=0;for(const city of ['par','lon'])ACT.buildPop({city})");
  // a worker that answers only when told to, as a browser's does a moment later
  ev("URL.createObjectURL=()=>'blob:x';URL.revokeObjectURL=()=>{};window.__q=[];window.Worker=class{postMessage(m){__q.push([this,m]);}terminate(){}}");
  ev("UI.lmode='df';UI.dfSrc='lease';UI.pending={a:'par',b:'lon'};openLinkModal('par','lon')");
  const own = () => [...ev('document').querySelectorAll('#modalCard [data-act="ownCab"]')][0];
  assert.ok(own().disabled, 'greyed out while surveying');
  ev("for(const [w,m] of __q.splice(0))w.onmessage({data:{key:m.key,routes:seaRoutes(m.a,m.b)}})");
  assert.equal(own().disabled, false, 'ready once the survey is back, with no other click');
  assert.deepEqual(errors, []);
});
})();
