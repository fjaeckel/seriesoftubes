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
