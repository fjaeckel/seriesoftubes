// The map: 2D and WebGL drawing, sprites, wrapping, labels and taps. (part 2 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── cable-labels ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Zoomed in, cable names sit on their cables. Where short cables crowd (the Philippine islands), a name that would
// land on another is left out, unless the cable touches the selected city.
const labels = (ev, sel) => JSON.parse(ev(`(()=>{ACT.start({});S.nextFail=1e9;S.nextEvent=1e9;UI.sel=${sel ? `{type:'city',id:'${sel}'}` : 'null'};
  cam.x=(CITY.mnl.x+CITY.dvo.x)/2;cam.y=(CITY.mnl.y+CITY.dvo.y)/2;cam.z=4.5;const out=[];
  const ts=textStamp;textStamp=(t,f,px,w,c,sk,lw,x,y)=>out.push({t,x,y,w});try{drawCables([0]);}finally{textStamp=ts;}return JSON.stringify(out);})()`));

test('cable names never sit on top of each other', () => {
  const { ev, errors } = load();
  const L = labels(ev);
  assert.ok(L.length > 5, 'names are drawn');
  assert.ok(L.some(l => l.t === 'Pan de Sal Cable Network'), 'the domestic cables are named');
  const hit = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 6 && Math.abs(a.y - b.y) < 14;
  const clash = [];
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (hit(L[i], L[j])) clash.push(`${L[i].t} / ${L[j].t}`);
  assert.deepEqual(clash, []);
  assert.deepEqual(errors, []);
});

test("a selected city's cables are always named", () => {
  const { ev, errors } = load();
  const plain = labels(ev).map(l => l.t), sel = labels(ev, 'ceb').map(l => l.t);
  for (const n of ['Pan de Sal Cable Network', 'Philippines Long Distance Relationship', 'Diverge VisMin Express']) assert.ok(sel.includes(n), n);
  assert.ok(sel.length >= plain.length);
  assert.deepEqual(errors, []);
});
})();

// ─── focus-link ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})";
// Where a world point lands on screen, in whichever wrapped copy of the map is nearest the middle.
const onScreen = (ev, x, y) => JSON.parse(ev(`JSON.stringify([-1,0,1].map(k=>toS(${x},${y},k)).sort((p,q)=>Math.abs(p[0]-CW/2)-Math.abs(q[0]-CW/2))[0])`));
const ends = (ev, id) => JSON.parse(ev(`JSON.stringify((()=>{const l=S.links.find(x=>x.id==='${id}');return [CITY[l.a],CITY[l.b]].map(c=>[c.x,c.y]);})())`));
const inBox = (p, b, why) => assert.ok(p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3], `${why}: ${p} not in ${b}`);

test('Inspect on a congested link moves the map to that link', () => {
  const { ev, errors, dom } = load();
  ev(start);
  ev("S.links.push({id:'hot',a:'fra',b:'ams',kind:'wave',tier:0,km:400,mo:100,cut:0});R.load.hot=capOf(S.links.find(l=>l.id==='hot'))*0.95");
  ev("const C=CITY.syd;cam.x=C.x;cam.y=C.y;cam.z=0.8;UI.left='noc';UI.leftOpen=true;renderLeft()");
  ev("document.querySelector('#leftBody [data-act=selLink][data-args*=hot]').click()");
  assert.equal(ev('UI.sel.id'), 'hot');
  assert.ok(ev('cam.z') >= 1.2, 'a short link zooms in like a city does');
  const box = [0, 0, ev('CW'), ev('CH')];
  for (const [x, y] of ends(ev, 'hot')) inBox(onScreen(ev, x, y), box, 'both cities are on screen');
  assert.deepEqual(errors, []);
  dom.window.close();
});

test('a long link zooms out to fit, and stays clear of a bottom sheet', () => {
  const { ev, errors, dom } = load();
  ev(start);
  ev("S.links.push({id:'far',a:'fra',b:'sin',kind:'wave',tier:0,km:10000,mo:100,cut:0})");
  // jsdom lays nothing out, so stand in for a phone's bottom sheet covering the lower 60% of the map.
  ev("$('panel').getBoundingClientRect=()=>({left:0,top:CH*0.4,width:CW,height:CH*0.6,right:CW,bottom:CH});cam.z=3");
  ev("ACT.selLink({id:'far'})");
  assert.ok(ev('cam.z') < 1.2, 'zoomed out for a long link');
  const box = [0, 0, ev('CW'), ev('CH*0.4')];
  for (const [x, y] of ends(ev, 'far')) inBox(onScreen(ev, x, y), box, 'both cities are above the sheet');
  // The drawn line, not just its ends, fits.
  for (const [x, y] of JSON.parse(ev("JSON.stringify(linkGeom(S.links.find(l=>l.id==='far')).pts)"))) inBox(onScreen(ev, x, y), box, 'the whole line is above the sheet');
  assert.deepEqual(errors, []);
  dom.window.close();
});

test('a puzzle keeps its own framing when a link is opened', () => {
  const { ev, errors, dom } = load();
  ev("ACT.pzStart({id:'hello'})");
  ev("S.links.push({id:'pz',a:'nyc',b:'lon',kind:'wave',tier:0,km:5600,mo:100,cut:0})");
  const before = ev('JSON.stringify(cam)');
  ev("ACT.selLink({id:'pz'})");
  assert.equal(ev('UI.sel.id'), 'pz');
  assert.equal(ev('JSON.stringify(cam)'), before, 'the camera stays on the whole puzzle');
  assert.deepEqual(errors, []);
  dom.window.close();
});
})();

// ─── map-2d-sprite-budget ──────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The 2D map keeps a canvas per picture (59-gl-sprites.js). A long zoom on a big network paints every city again at
// each step, and the list, capped only by its length, held up to 180 MB of pictures where a frame shows at most 23 MB.
// It is now held to SPRC_BUDGET bytes: past it, the pictures no frame used since the one before are let go, and those
// in use are always kept. The page's clock is set by hand, so nothing depends on how fast the test runs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');

// The big network on a 1280×800 screen at 2× in 2D. Canvases are counted as they are made; their contexts take any call.
function open() {
  const h = load({ seed: 777 });
  h.ev(`S=migrate(JSON.parse(${lit(SAVE)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();S.nextFail=S.day+999;S.nextEvent=S.day+999;compute();
    window.__T=100000;Object.defineProperty(performance,'now',{value:()=>__T,configurable:true});mapGl(false,false);
    DPR=2;CW=1280;CH=800;cam.x=CITY.fra.x;cam.y=CITY.fra.y;cam.z=0.6;window.__cv=0;
    const ce=document.createElement.bind(document);document.createElement=function(t){const e=ce(t);if(String(t).toLowerCase()==='canvas')__cv++;return e;};
    HTMLCanvasElement.prototype.getContext=function(){return this.__c||(this.__c=new Proxy({},{get(t,k){if(k in t)return t[k];
      if(k==='measureText')return s=>({width:String(s).length*7});if(k==='createLinearGradient')return ()=>({addColorStop(){}});return ()=>{};},set(t,k,v){t[k]=v;return true;}}));};
    window.__bytes=()=>{let b=0;for(const e of SPRC.values())b+=e.pw*e.ph*4;return b;};
    // What the last frame drew: its pictures and their bytes.
    window.__used=()=>{let n=0,b=0;for(const e of SPRC.values())if(e.f===SPR_F){n++;b+=e.pw*e.ph*4;}return {n,b};};`);
  return h;
}
// A pinch from 0.6 to 3.2 and back in 180 frames of 16 ms: the most bytes held, and the most a frame used.
const PINCH = `(()=>{let held=0,used=0,drift=0;for(let i=0;i<=180;i++){const f=i<=90?i/90:(180-i)/90;cam.z=0.6*Math.pow(3.2/0.6,f);__T+=16;draw(__T);
  const b=__bytes();held=Math.max(held,b);used=Math.max(used,__used().b);drift=Math.max(drift,Math.abs(b-SPRC_B));}return JSON.stringify({held,used,drift});})()`;

test('a long zoom on the 2D map holds its pictures to the budget, plus what one frame needs', () => {
  const { ev, errors } = open();
  const r = JSON.parse(ev(PINCH));
  const MB = 1048576, budget = ev('SPRC_BUDGET');
  assert.equal(r.drift, 0, 'the bytes counted are the bytes held');
  assert.ok(r.used > 5 * MB, `a frame uses a real share of it (${(r.used / MB).toFixed(1)} MB)`);
  // After a frame, over the budget only if that frame alone needs more.
  assert.ok(r.held <= Math.max(budget, r.used), `held ${(r.held / MB).toFixed(1)} MB, budget ${budget / MB} MB`);
  assert.ok(r.held < 80 * MB, `far under the 180 MB it held before (${(r.held / MB).toFixed(1)} MB)`);
  assert.deepEqual(errors, []);
});

})();

// ─── map-wrap-lines ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { load } = require('./harness');

// A line takes the short way round the map, so Seattle to Singapore runs off the left edge of Seattle's world copy.
// Zoomed in on Singapore that copy's world is off screen, and the line used to vanish with it (#446).
function game() {
  const t = load();
  t.ev("UI.startCity='sea';ACT.start({});if(UI.pendGame)ACT.pitchSkip();for(const g of GOALS)S.done[g.id]=0;");
  t.ev("ACT.buildPop({city:'sin'});S.links.push({id:'pac',a:'sea',b:'sin',kind:'wave',tier:1,km:13000,sub:true,cut:0,day:S.day,trench:'pac'});compute()");
  return t;
}
// Copies -3..3 in which some point of pts lands on screen.
const onScreen = (ev, pts) => JSON.parse(ev(`(()=>{const P=${lit(pts)},on=[];for(let k=-3;k<=3;k++)if(P.some(p=>{const [x,y]=toS(p[0],p[1],k);return x>=0&&x<=CW&&y>=0&&y<=CH;}))on.push(k);return JSON.stringify(on);})()`));
const views = ['CITY.sin.x+60,CITY.sin.y,3', 'CITY.sin.x-200,CITY.sin.y,1.5', 'CITY.sea.x,CITY.sea.y,3', 'CITY.sin.x+300,CITY.sin.y-100,6', 'CITY.sin.x,CITY.sin.y,0.5'];

test('#446 a line across the map edge is drawn in every copy where it shows', () => {
  const { ev, errors } = game();
  const pts = JSON.parse(ev("JSON.stringify(mapLinks(S.day).GM.find((g,i)=>mapLinks(S.day).LG[i].some(l=>l.id==='pac')).pts)"));
  assert.ok(Math.min(...pts.map(p => p[0])) < 0, 'the Pacific line leaves its copy of the world');
  for (const v of views) {
    ev(`(()=>{const [x,y,z]=[${v}];cam.x=x;cam.y=y;cam.z=z;wrapCam();})()`);
    const need = onScreen(ev, pts), have = JSON.parse(ev('JSON.stringify(spanKs(mapLinks(S.day).xs))'));
    for (const k of need) assert.ok(have.includes(k), `view ${v}: copy ${k} shows the line but is not drawn (${have})`);
    ev('drawFrame(performance.now())');
  }
  // Tapping the line near Singapore still finds it.
  ev('cam.x=CITY.sin.x+60;cam.y=CITY.sin.y;cam.z=3;wrapCam()');
  const p = pts[pts.length - 2], k = onScreen(ev, [p])[0];
  assert.equal(ev(`(()=>{const q=toS(${p[0]},${p[1]},${k});return hitLink(q[0],q[1]);})()`), 'pac');
  assert.deepEqual(errors, []);
});

test('#446 cables across the map edge are drawn in every copy where they show', () => {
  const { ev, errors } = game();
  const pts = JSON.parse(ev('JSON.stringify(CABLE_PAIRS.flatMap(c=>c.pts))'));
  for (const v of views) {
    ev(`(()=>{const [x,y,z]=[${v}];cam.x=x;cam.y=y;cam.z=z;wrapCam();})()`);
    const need = onScreen(ev, pts), have = JSON.parse(ev('JSON.stringify(cabKs())'));
    for (const k of need) assert.ok(have.includes(k), `view ${v}: copy ${k} shows a cable but is not drawn (${have})`);
  }
  assert.deepEqual(errors, []);
});
})();

// ─── webgl-coast ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The land on the card per zoom level (src/game/96-map/57-webgl-background.js): zoomed out, the coastlines are
// simplified so that no point moves more than COAST_TOL px on screen at that level, which takes most of the card's
// vertices away. The coastlines themselves (COAST, onLand()) and the 2D map stay as they were.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');

function open() {
  const h = load({ seed: 777 });
  h.ev(`S=migrate(JSON.parse(${lit(SAVE)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();S.nextFail=S.day+999;S.nextEvent=S.day+999;compute();`);
  return h;
}

const STUB = `(()=>{const calls=[];const gl=new Proxy({calls},{get(t,k){if(k in t)return t[k];if(typeof k==='string'&&/^[A-Z_0-9]+$/.test(k))return k;
  return (...a)=>{calls.push([k,...a]);return {};};}});
  const c=document.getElementById('mapgl'),f=document.getElementById('mapfx');
  const P=()=>({p:{},u:{}}),B=()=>({v:{},b:{}});
  Object.assign(GLX,{want:true,dead:false,gl,c,f,fx:f.getContext('2d'),line:P(),pk:P(),fill:P(),fan:P(),ell:P(),land:{},circ:P(),tex:{},lv:B(),hv:B(),pv:B(),cb:B(),wv:B(),dv:B(),cl:B(),empty:{},key:[],gpu:'stub'});return gl;})()`;

test('a simplified coastline never strays more than the tolerance from the full one', () => {
  const { ev, errors } = open();
  const r = JSON.parse(ev(`(()=>{const out=[];let worst=0,rings=0,kept=0,all=0;
    for(const lv of [-2,-1,0,1,3]){const tol=COAST_TOL/Math.pow(2,lv);
      COAST.forEach((ring,ri)=>{if(ring.length<3)return;const P=coastPts(ri),Q=coastSimplify(P,tol),at=new Map(P.map((p,i)=>[p,i]));rings++;kept+=Q.length;all+=P.length;
        if(Q[0]!==P[0]||Q[Q.length-1]!==P[P.length-1])out.push('ends '+ri);
        for(let j=0;j+1<Q.length;j++){const a=at.get(Q[j]),b=at.get(Q[j+1]);if(!(b>a))out.push('order '+ri);
          const ax=P[a][0],ay=P[a][1],dx=P[b][0]-ax,dy=P[b][1]-ay,L=dx*dx+dy*dy||1e-12;
          for(let i=a+1;i<b;i++){let t=((P[i][0]-ax)*dx+(P[i][1]-ay)*dy)/L;t=Math.max(0,Math.min(1,t));const d=Math.hypot(ax+t*dx-P[i][0],ay+t*dy-P[i][1])/tol;if(d>worst)worst=d;}}});}
    return JSON.stringify({bad:out.slice(0,5),worst,rings,share:kept/all});})()`));
  assert.deepEqual(r.bad, [], 'each ring keeps its ends and its order');
  assert.ok(r.worst <= 1 + 1e-9, `no point further than the tolerance (worst ${r.worst.toFixed(3)} of it)`);
  assert.ok(r.rings > 50);
  assert.ok(r.share < 0.6, `points are left out (${(r.share * 100).toFixed(0)} % kept)`);
  assert.deepEqual(errors, []);
});

test('each frame on the card fills the land from its zoom level’s geometry; the coastlines and the 2D map stay as they were', () => {
  const { ev, errors } = open();
  const coast = ev('JSON.stringify(COAST)');
  ev(STUB);
  const fans = JSON.parse(ev(`(()=>{const h=CITY[S.home];cam.x=h.x;cam.y=h.y;delete GLX.coastLv;const o=[];
    for(const z of [0.6,1.4,3.2]){cam.z=z;GLX.gl.calls.length=0;draw(1000);const want=glLandGeo(GLX.gl,lodFar(),coastLevel(z)).nFan;
      o.push(GLX.gl.calls.filter(c=>c[0]==='drawArrays'&&c[1]==='TRIANGLES').every(c=>c[3]===want));}return JSON.stringify(o);})()`));
  assert.deepEqual(fans, [true, true, true]);
  assert.equal(ev('JSON.stringify(COAST)'), coast, 'COAST is never changed (onLand() reads it)');
  let built = 0;
  ev(`mapGl(false);window.__lg=glLandGeo;glLandGeo=function(){__built++;return __lg.apply(this,arguments);};window.__built=0;cam.z=0.6;draw(1016);cam.z=3.2;draw(1032);`);
  built = ev('__built');
  assert.equal(built, 0, 'the 2D map does not use it');
  assert.deepEqual(errors, []);
});

// State and province borders (35-state-lines.js): on the map, and drawn only zoomed in, in 2D (paintWorld() on a
// recording canvas) and on the card (their lines built once, kept with the land).
test('state and province borders lie on the map and are drawn only zoomed in, in 2D and on the card', () => {
  const { ev, errors } = open();
  // On the map: across its width, and no further north or south than the coastline the projection draws.
  const r = JSON.parse(ev(`(()=>{let n=0,bad=0,y0=Infinity,y1=-Infinity;for(const p of COAST.flat()){y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);}
    for(const l of STATE_LINES)for(const [x,y] of l){n++;if(!(Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=W&&y>=y0&&y<=y1))bad++;}
    const paint=z=>{cam.z=z;let st=0;const c=new Proxy({},{get(t,k){if(k in t)return t[k];return k==='stroke'?()=>{if(t.strokeStyle===MAPC.state)st++;}:()=>{};},set(t,k,v){t[k]=v;return true;}});
      paintWorld(c,z,false);return st;};
    const h=CITY[S.home];cam.x=h.x;cam.y=h.y;const far=paint(0.3),near=paint(2);
    const iw=innerWidth,setW=w=>Object.defineProperty(window,'innerWidth',{value:w,configurable:true});cam.z=0.8;setW(1200);const kWide=wlKey(0.8);setW(500);const kPhone=wlKey(0.8);setW(iw);
    return JSON.stringify({lines:STATE_LINES.length,n,bad,far,near,keys:kWide!==kPhone});})()`));
  assert.ok(r.lines > 200 && r.n > 2000, `borders for many states (${r.lines} lines, ${r.n} points)`);
  assert.equal(r.bad, 0, 'every point finite and on the map');
  assert.equal(r.far, 0, 'zoomed out: not painted');
  assert.equal(r.near, 3, 'zoomed in: painted, once per copy of the world');
  assert.ok(r.keys, 'the world layer repaints when only the window width moves it across lodFar()');
  ev(STUB);
  const g = JSON.parse(ev(`(()=>{const k='states'+MAPC.k;cam.z=0.3;draw(1000);const far=!!GLX.land[k];cam.z=2;draw(1016);const G=GLX.land[k];
    cam.z=2.2;draw(1032);return JSON.stringify({far,near:!!G,n:G&&G.n,same:GLX.land[k]===G});})()`));
  assert.equal(g.far, false, 'the card builds no border lines zoomed out');
  assert.ok(g.near && g.n > 2000, 'zoomed in it builds them');
  assert.ok(g.same, 'once: the next frame reuses them');
  assert.deepEqual(errors, []);
});

/* Where two coastlines overlap, the land stays land, as the 2D map fills each coast on its own (nonzero). Timor is drawn
   twice (COAST[58] and the finer COAST[154], with Dili): the card counted only odd or even coverings over all the coasts,
   so the two cancelled out and most of the island was sea, its shadow too. The fan now winds every coast the same way
   and the stencil counts windings. w(x,y) is the winding the card counts at a point: the fan's triangles that cover it,
   +1 or -1 by the way they turn. */
const WIND = `window.__wind=(fan,x,y)=>{let w=0;const s=(ax,ay,bx,by)=>(bx-ax)*(y-ay)-(by-ay)*(x-ax);
  for(let i=0;i<fan.length;i+=6){const [ax,ay,bx,by,cx,cy]=fan.slice(i,i+6),d1=s(ax,ay,bx,by),d2=s(bx,by,cx,cy),d3=s(cx,cy,ax,ay);
    if(d1>0&&d2>0&&d3>0)w++;else if(d1<0&&d2<0&&d3<0)w--;}return w;};`;

test('two overlapping coastlines leave their overlap filled (Timor), at every zoom', () => {
  const { ev, errors } = open();
  ev(WIND);
  const r = JSON.parse(ev(`(()=>{const pt=[1692,600],o={both:[58,154].map(i=>inPoly(...pt,coastPts(i)))};
    for(const lv of [undefined,-1,0,1,2,3,4,5]){const tol=lv===undefined?0:COAST_TOL/Math.pow(2,lv),fan=[];
      COAST.forEach((ring,ri)=>{if(ring.length<3)return;const P=coastSimplify(coastPts(ri),tol);if(P.length>=4)coastFan(P,fan);});
      o['lv'+lv]=__wind(fan,...pt);}
    return JSON.stringify(o);})()`));
  assert.deepEqual(r.both, [true, true], 'the point is inside both of Timor’s coastlines');
  for (const lv of [undefined, -1, 0, 1, 2, 3, 4, 5]) assert.equal(r['lv' + lv], 2, `level ${lv}: counted twice, so land (an odd/even count gave 0, sea)`);
  assert.deepEqual(errors, []);
});

test('the card fills the land where the winding count is not zero, and leaves the stencil at zero', () => {
  const { ev, errors } = open();
  ev(STUB);
  const c = JSON.parse(ev(`(()=>{const h=CITY[S.home];cam.x=h.x;cam.y=h.y;cam.z=1.4;GLX.gl.calls.length=0;draw(1000);
    return JSON.stringify(GLX.gl.calls.filter(c=>/^stencil/.test(c[0])).map(c=>c.join(' ')));})()`));
  assert.ok(c.includes('stencilOpSeparate FRONT KEEP KEEP INCR_WRAP') && c.includes('stencilOpSeparate BACK KEEP KEEP DECR_WRAP'), 'counts windings, +1 one way and -1 the other');
  assert.ok(c.includes('stencilFunc NOTEQUAL 0 255'), 'fills where the count is not zero, on all 8 bits');
  assert.ok(c.includes('stencilOp ZERO ZERO ZERO'), 'and sets it back to zero');
  assert.ok(!c.some(s => /INVERT/.test(s)), 'no odd/even count left');
  assert.deepEqual(errors, []);
});
})();

// ─── webgl-line-joins ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Lines on the card are one instance per segment. Where two segments of a line meet, each keeps only its side of the
// corner (glJoin() tells it which way its neighbours run), so a see-through line is blended once there, as the 2D
// canvas strokes a path once: the selected tube's halo, the cables, the waves, the fiber's dots. Also: the link being
// dragged out is drawn on the card, under the cities as in 2D, not on the overlay above them.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');

function open() {
  const h = load({ seed: 777 });
  h.ev(`S=migrate(JSON.parse(${lit(SAVE)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();S.nextFail=S.day+999;S.nextEvent=S.day+999;compute();`);
  return h;
}

const STUB = `(()=>{const calls=[];const gl=new Proxy({calls},{get(t,k){if(k in t)return t[k];if(typeof k==='string'&&/^[A-Z_0-9]+$/.test(k))return k;
  return (...a)=>{calls.push([k,...a]);return {};};}});
  const c=document.getElementById('mapgl'),f=document.getElementById('mapfx');
  const P=()=>({p:{},u:{}}),B=()=>({v:{},b:{}});
  Object.assign(GLX,{want:true,dead:false,gl,c,f,fx:f.getContext('2d'),line:P(),pk:P(),fill:P(),fan:P(),ell:P(),land:{},circ:P(),tex:{},lv:B(),hv:B(),pv:B(),cb:B(),wv:B(),dv:B(),cl:B(),empty:{},key:[],gpu:'stub'});
  GLS.prog=P();GLS.vao={};GLS.buf={};GLS.tex={};GLS.size=4096;SPRS.clear();GLS.shx=GLS.shy=GLS.shh=0;return gl;})()`;

// For records A of segments: which neighbour directions are wrong. A segment whose start is where the previous one
// ended must point back along it; one that starts a line (or ends one) must say it has no neighbour there.
const CHECK = `const joins=(A,n,lines)=>{const S=LINE_STRIDE,bad=[];let joined=0;
  for(let i=0;i<n;i++){const o=i*S,first=lines?lines.has(i):!(i&&A[o]===A[o-S+2]&&A[o+1]===A[o-S+3]),last=lines?lines.has(i+1)||i+1===n:!(i+1<n&&A[o+2]===A[o+S]&&A[o+3]===A[o+S+1]);
    const pv=first?[0,0]:[Math.fround(A[o-S+2]-A[o-S]),Math.fround(A[o-S+3]-A[o-S+1])],nx=last?[0,0]:[Math.fround(A[o+S+2]-A[o+S]),Math.fround(A[o+S+3]-A[o+S+1])];
    const near=(a,b)=>Math.abs(a-b)<=1e-3*Math.max(1,Math.abs(b));if(!near(A[o+12],pv[0])||!near(A[o+13],pv[1])||!near(A[o+14],nx[0])||!near(A[o+15],nx[1]))bad.push(i);if(!first)joined++;}
  return {bad:bad.slice(0,5),joined,n};};`;

test('the tubes and the selected one’s halo are joined segment to segment, and only within a tube', () => {
  const { ev, errors } = open();
  ev(STUB);
  const r = JSON.parse(ev(`(()=>{${CHECK}const ML=mapLinks(S.day),{SEG}=glBuild(ML.LG,ML.GM,ML.looks),starts=new Set();let si=0;
    for(const gm of ML.GM){starts.add(si);si+=gm.pts.length-1;}
    const gi=ML.GM.findIndex(gm=>gm.pts.length>4),H=glHalo(ML.LG,ML.GM,ML.looks,ML.LG[gi][0].id);
    return JSON.stringify({tubes:joins(SEG,si,starts),halo:joins(H,H.length/LINE_STRIDE,new Set([0]))});})()`));
  assert.deepEqual(r.tubes.bad, [], 'every tube segment knows its neighbours, and no tube runs into the next');
  assert.ok(r.tubes.joined > r.tubes.n / 2, `most segments have a neighbour before them (${r.tubes.joined} of ${r.tubes.n})`);
  assert.deepEqual(r.halo.bad, []);
  assert.ok(r.halo.joined >= 3, 'the halo is one joined line');
  assert.deepEqual(errors, []);
});

test('the line shader takes the neighbours and splits each corner along its bisector', () => {
  const { ev } = open();
  const vs = ev('GL_LINE_VS'), fs_ = ev('GL_LINE_FS');
  assert.match(vs, /layout\(location=3\) in vec4 aN/);
  assert.match(fs_, /vEnd\.x>\.5&&x\*vK\.x\+y\*vK\.y<0\./);
  assert.match(fs_, /vEnd\.y>\.5&&\(x-vLen\)\*vK\.z\+y\*vK\.w>0\./);
  // The rule itself: at a corner, every point is painted by exactly one of the two segments that meet there.
  const r = JSON.parse(ev(`(()=>{const norm=v=>{const l=Math.hypot(v[0],v[1]);return [v[0]/l,v[1]/l];},dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
    let both=0,none=0,n=0;
    for(const deg of [5,30,60,90,135,170]){const r=deg*Math.PI/180,J=[0,0],tA=[1,0],tB=[Math.cos(r),Math.sin(r)],m=norm([tA[0]+tB[0],tA[1]+tB[1]]);
      for(let x=-12;x<=12;x+=0.37)for(let y=-12;y<=12;y+=0.41){const P=[x,y];
        // In capsule A (ending at J) or B (starting at J), half-width 6.
        const inA=Math.hypot(x>0?x:x<-20?x+20:0,y)<=6,
          pb=dot(P,tB),qb=Math.max(0,Math.min(20,pb)),inB=Math.hypot(x-qb*tB[0],y-qb*tB[1])<=6;
        if(!inA&&!inB)continue;n++;const ownA=inA&&dot(P,m)<=0,ownB=inB&&dot(P,m)>=0;if(ownA&&ownB&&dot(P,m)!==0)both++;if(!ownA&&!ownB)none++;}}
    return JSON.stringify({n,both,none});})()`));
  assert.ok(r.n > 1000);
  assert.equal(r.both, 0, 'no point is painted twice');
  assert.equal(r.none, 0, 'no point of the joined line is left out');
});

})();

// ─── webgl-map ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The WebGL map (src/game/96-map/56-webgl.js to 59-gl-sprites.js): jsdom has no WebGL, so these tests check what can be checked
// without a graphics card. A browser without WebGL2 keeps the 2D map; the instance data the card would draw says the
// same as the 2D map (points, colours, dashes, packets, painting order, selection); with a stand-in context the map
// sends its lines to the card and paints the rest on the overlay, and goes back to its own canvas afterwards.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');

function open() {
  const h = load({ seed: 777 });
  h.ev(`S=migrate(JSON.parse(${lit(SAVE)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();S.nextFail=S.day+999;S.nextEvent=S.day+999;compute();`);
  return h;
}

// A WebGL2 stand-in that records draws: enough for glBuild() and glFrame() to run.
const STUB = `(()=>{const calls=[];const gl=new Proxy({calls},{get(t,k){if(k in t)return t[k];if(typeof k==='string'&&/^[A-Z_0-9]+$/.test(k))return k;
  return (...a)=>{calls.push([k,...a]);return {};};}});
  const c=document.getElementById('mapgl'),f=document.getElementById('mapfx');
  const P=()=>({p:{},u:{}}),B=()=>({v:{},b:{}});
  Object.assign(GLX,{want:true,dead:false,gl,c,f,fx:f.getContext('2d'),line:P(),pk:P(),fill:P(),fan:P(),ell:P(),land:{},circ:P(),tex:{},lv:B(),hv:B(),pv:B(),cb:B(),wv:B(),dv:B(),cl:B(),empty:{},key:[],gpu:'stub'});return gl;})()`;

test('without WebGL2 the map stays 2D, and asking for WebGL changes nothing', () => {
  const { ev, errors } = open();
  ev(`mapGl(true);const h=CITY[S.home];cam.x=h.x;cam.y=h.y;cam.z=1.4;draw(1000);`);
  assert.equal(ev('GLX.dead'), true, 'a context that cannot compile shaders is given up');
  assert.equal(ev('glOn()'), false);
  assert.equal(ev(`document.getElementById('mapgl').hidden`), true, 'the layer stays hidden');
  assert.ok(ev('ctx===CTX0'), 'the map draws on its own canvas');
  assert.ok(ev(`cv.getContext('2d').calls.n`) > 1000, 'the 2D map drew its lines');
  assert.deepEqual(errors, []);
});

test('the instance data says what the 2D map draws: points, colours, dashes, packets and painting order', () => {
  const { ev } = open();
  ev(STUB);
  const r = JSON.parse(ev(`(()=>{const PI=pairIdx(),LG=linkGroups(),GM=LG.map(g=>linkGeom(g[0],PI.get(edgeKey(g[0]))));
    const sel=LG[3][0].id,looks=LG.map(g=>linkLook(g,S.day)),{SEG,PK,PT}=glBuild(LG,GM,looks),H=glHalo(LG,GM,looks,sel);let si=0,ki=0,pi=0,hi=0,bad=[];const deps=[];
    for(let gi=0;gi<LG.length;gi++){const gm=GM[gi],L=looks[gi],[r,g,b]=glColor(L.col),hot=LG[gi].some(x=>x.id===sel);
      for(let j=0;j<gm.pts.length;j++){if(PT[pi*4]!==Math.fround(gm.pts[j][0])||PT[pi*4+2]!==Math.fround(gm.cum[j]))bad.push('pt '+gi);pi++;}
      for(let j=0;j+1<gm.pts.length;j++){const o=si*LINE_STRIDE;
        if(SEG[o]!==Math.fround(gm.pts[j][0])||SEG[o+3]!==Math.fround(gm.pts[j+1][1]))bad.push('seg '+gi);
        if(SEG[o+6]!==L.dash||SEG[o+5]!==Math.fround(L.w0)||SEG[o+9]!==Math.fround(r)||SEG[o+11]!==Math.fround(b))bad.push('look '+gi);
        if((SEG[o+7]&1)===1||((SEG[o+7]&2)===2)!==(L.df&&!L.bld&&!L.dark))bad.push('flags '+gi);
        if(hot){const h=hi*LINE_STRIDE;for(let x=0;x<LINE_STRIDE;x++)if(x<12?H[h+x]!==(x===7?1:SEG[o+x]):Math.abs(H[h+x]-SEG[o+x])>1e-3*Math.max(1,Math.abs(SEG[o+x])))bad.push('halo '+gi);hi++;}
        if(j===0)deps.push(SEG[o+8]);si++;}
      const n=!L.cut&&L.load>0.01?clamp(Math.round(2+L.u*10),2,12):0;for(let i=0;i<n;i++){if(PK[ki*8+3]!==n||PK[ki*8+4]!==i)bad.push('pk '+gi);ki++;}}
    return JSON.stringify({bad:bad.slice(0,5),si,segs:SEG.length/LINE_STRIDE,ki,pks:PK.length/8,groups:LG.length,
      order:deps.every((d,i)=>!i||d<deps[i-1]),inRange:deps.every(d=>d>0&&d<1),sel:hi>0&&hi===GLX.nHalo,moving:looks.filter(L=>!L.cut&&L.load>0.01).length});})()`));
  assert.deepEqual(r.bad, []);
  assert.equal(r.si, r.segs, 'one instance per segment');
  assert.equal(r.ki, r.pks, 'one instance per packet');
  assert.ok(r.groups > 50 && r.moving > 20, 'a big map with traffic');
  assert.ok(r.order && r.inRange, 'later tubes are nearer, so they paint over earlier ones as in 2D');
  assert.equal(r.sel, true, 'the selected tube, and only it, gets its halo: its own segments at its own depth');
});

test('with WebGL the lines go to the card, the rest to the overlay, and the map gets its canvas back', () => {
  const { ev, errors } = open();
  ev(`mapGl(false);const h=CITY[S.home];cam.x=h.x;cam.y=h.y;cam.z=1.4;draw(1000);`);
  const flat = ev(`cv.getContext('2d').calls.n`);
  ev(STUB);
  ev(`cv.getContext('2d').calls.n=0;document.getElementById('mapfx').getContext('2d').calls.n=0;draw(1000);`);
  assert.equal(ev('glOn()'), true);
  const main = ev(`cv.getContext('2d').calls.n`), over = ev(`document.getElementById('mapfx').getContext('2d').calls.n`);
  assert.ok(main < flat / 2, `the map's own canvas only paints sea, land and cables (${main} calls, ${flat} in 2D)`);
  assert.ok(over > 100, 'labels and cities go on the 2D overlay');
  assert.ok(ev('ctx===CTX0'), 'draw() hands the 2D context back');
  assert.equal(ev(`document.getElementById('mapgl').hidden`), false, 'the WebGL layer shows');
  const draws = JSON.parse(ev(`JSON.stringify(GLX.gl.calls.filter(c=>c[0]==='drawArraysInstanced').map(c=>c[4]))`));
  assert.ok(draws.includes(ev('GLX.nSeg')) && draws.includes(ev('GLX.nPk')), 'every segment and every packet in instanced draws');
  // Nothing changed: the next frame reuses the buffers. A cut link changes routing, and the tubes are rebuilt.
  // The tubes' own buffers (segments, packets, points) are what must not be sent again on an ordinary frame; the waves and clouds move every frame by design.
  const uploads = () => ev(`GLX.gl.calls.filter(c=>c[0]==='bufferData'&&c[2]&&c[2].length===GLX.nSeg*LINE_STRIDE).length`);
  const u0 = uploads(); ev('draw(1016)'); assert.equal(uploads(), u0, 'a frame alone uploads no tube data');
  const id = ev(`(()=>{const l=S.links.find(l=>l.kind!=='vxc'&&!linkDown(l));l.cut=S.day+5;compute();draw(1032);return l.id;})()`);
  assert.ok(uploads() > u0, 'a cut rebuilds the tubes');
  assert.equal(ev(`linkLook(linkGroups().find(g=>g.some(x=>x.id===${lit(id)})),S.day).dash`), 1, 'drawn dashed like a cut');
  ev('mapGl(false);draw(1048)');
  assert.equal(ev(`document.getElementById('mapgl').hidden`), true, 'switching back hides the layers');
  assert.deepEqual(errors, []);
});

test('the labels and cities stay on the 2D overlay; the card draws the background and the tubes', () => {
  const { ev, errors } = open();
  ev(STUB);
  ev(`cv.getContext('2d').calls.n=0;document.getElementById('mapfx').getContext('2d').calls.n=0;draw(1000);`);
  assert.ok(ev(`document.getElementById('mapfx').getContext('2d').calls.n`) > 100, 'labels and cities are painted on the 2D overlay');
  assert.ok(ev(`GLX.gl.calls.filter(c=>c[0]==='drawArraysInstanced').length`) > 0, 'the tubes are still drawn on the card');
  assert.equal(ev(`document.getElementById('mapfx').hidden`), false, 'the 2D overlay shows');
  assert.deepEqual(errors, []);
});

test('the land is geometry on the card: one fan per coastline, its outlines, its hills; the far view leaves out islets', () => {
  const { ev, errors } = open();
  ev(STUB);
  const r = JSON.parse(ev(`(()=>{const all=glLandGeo(GLX.gl,false),far=glLandGeo(GLX.gl,true);
    const pts=COAST.reduce((a,p)=>a+p.length,0);
    GLX.gl.calls.length=0;cam.z=1.4;draw(1000);
    const fans=GLX.gl.calls.filter(c=>c[0]==='drawArrays'&&c[1]==='TRIANGLES').map(c=>c[3]);
    const lv=glLandGeo(GLX.gl,false,coastLevel(1.4));
    return JSON.stringify({nFan:all.nFan,nSeg:all.nSeg,farSeg:far.nSeg,pts,hills:all.nHill,again:glLandGeo(GLX.gl,false)===all,fans,lvFan:lv.nFan,
      wl:GLX.gl.calls.some(c=>c[0]==='texImage2D'&&c[6]===WL.cv)});})()`));
  assert.equal(r.nFan % 3, 0, 'whole triangles');
  assert.equal(r.nSeg, r.pts * 4, 'each curve of the coast in four segments');
  assert.ok(r.farSeg < r.nSeg, 'zoomed out, the islets are left out as in 2D');
  assert.equal(r.hills, ev('HILLS.length'));
  assert.ok(r.again, 'built once');
  assert.ok(r.fans.length >= 2 && r.fans.every(n => n === r.lvFan), 'shadow and grass are filled each frame from the same fan (the zoom level’s)');
  assert.equal(r.wl, false, 'no picture of the land is uploaded');
  assert.deepEqual(errors, []);
});

test('a city under attack never reuses its picture without the attack ring, and gets it back after', () => {
  const { ev, errors } = open();
  const r = JSON.parse(ev(`(()=>{const id=Object.keys(S.pops).find(c=>!S.pops[c].down||S.pops[c].down<=S.day),C=CITY[id],p=S.pops[id],t=cTier(id);
    const st={down:false,feed:false,sel:false,inc:false,ixDraw:false,ixHot:false,off:false,big:false};
    const spr=now=>{const ph=cityPhase(C,p,false,now);return [ph.dd,citySprite(C,p,t,1,1,ph,st)];};
    R.ddosHot={};const [d0,quiet]=spr(0);
    R.ddosHot={[id]:1};const [d1,hit0]=spr(0),[d2,hit3]=spr(90);
    R.ddosHot={};const [d3,after]=spr(0);
    // Animations off: the map's clock stays at 0, so the attack is always at step 0.
    R.ddosHot={[id]:1};const [d4,still]=spr(0);
    return JSON.stringify({dd:[d0,d1,d2,d3,d4],sameAtZero:quiet===hit0,step:hit0===hit3,back:after===quiet,still:still===hit0});})()`));
  assert.deepEqual(r.dd, [-1, 0, 3, -1, 0]);
  assert.equal(r.sameAtZero, false, 'step 0 of an attack is not the picture without one');
  assert.equal(r.step, false, 'the ring turns');
  assert.equal(r.back, true, 'once over, the plain picture is back');
  assert.equal(r.still, true, 'with animations off the attack keeps its own picture');
  assert.deepEqual(errors, []);
});

test('leaving a game hides the card’s layers, and the next game shows them again', () => {
  const { ev, errors } = open();
  ev(STUB);
  const shown = () => JSON.parse(ev(`JSON.stringify([GLX.shown,!document.getElementById('mapgl').hidden,!document.getElementById('mapfx').hidden])`));
  ev('draw(1000)');
  assert.deepEqual(shown(), [true, true, true], 'a game on the card');
  ev('ACT.toTitle();draw(1016)');
  assert.deepEqual(shown(), [false, false, false], 'back to the title: the old network is not left behind it');
  assert.ok(ev('ctx===CTX0'));
  ev(`S=migrate(JSON.parse(${lit(SAVE)}));UI.started=true;compute();draw(1032)`);
  assert.deepEqual(shown(), [true, true, true], 'the next game is on the card again');
  ev(`slotBroke(UI.slot||'x');draw(1048)`);
  assert.deepEqual(shown(), [false, false, false], 'a damaged save leaves the title with an empty map too');
  assert.deepEqual(errors, []);
});

// Faults injected into the card at each step of a frame: WebGL is given up once, the same frame is drawn in 2D, the
// layers are hidden, and the next frames are 2D without another try or another error.
for (const [where, inject] of [
  ['the pictures’ draw', `GLS.prog={p:{},u:{}};GLS.vao={};GLS.tex={};glsDraw=()=>{throw new Error('boom')};`],
]) {
  test(`a fault in ${where} falls back to 2D once and for all`, () => {
    const { ev, errors } = open();
    ev(STUB);
    ev(`draw(1000);${inject}window.__tries=0;const gb=glBegin;glBegin=function(){__tries++;return gb.apply(this,arguments);};
      window.__warn=0;console.warn=function(){__warn++;};`);
    const c0 = ev('CTX0.calls.n');
    ev('draw(1016);draw(1032);draw(1048)');
    assert.equal(ev('GLX.dead'), true, 'WebGL is given up');
    assert.equal(ev('__tries'), 1, 'and not tried again every frame');
    assert.equal(ev('__warn'), 1, 'said once');
    assert.ok(ev('ctx===CTX0'), 'the 2D context is back');
    assert.equal(ev('GLS.frame'), false);
    assert.equal(ev('GLS.n'), 0);
    assert.equal(ev(`document.getElementById('mapgl').hidden&&document.getElementById('mapfx').hidden`), true, 'the layers are hidden');
    assert.ok(ev('CTX0.calls.n') - c0 > 1000, 'the 2D map is drawn, from the frame that failed on');
    assert.deepEqual(errors, []);
  });
}

// A WebGL2 context that compiles everything and names its renderer: enough for glInit() to run to the end.
const FAKE_GL = (name) => `(()=>{window.CanvasRenderingContext2D=window.CanvasRenderingContext2D||class{};const c=document.getElementById('mapgl');c.getContext=(t)=>t!=='webgl2'?null:new Proxy({},{get(t,k){
  if(typeof k==='string'&&/^[A-Z_0-9]+$/.test(k))return k;
  if(k==='getExtension')return ()=>({UNMASKED_RENDERER_WEBGL:'REN'});
  if(k==='getParameter')return (p)=>p==='REN'?${lit(name)}:p==='ACTIVE_UNIFORMS'?0:4096;
  if(k==='getShaderParameter'||k==='getProgramParameter')return (x,p)=>p==='ACTIVE_UNIFORMS'?0:true;
  return ()=>({});}});})()`;

test('a graphics card drawn by the processor keeps the 2D map; a real one gets the card', () => {
  for (const [name, gl] of [['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', false],
    ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)', true]]) {
    const { ev } = open();
    ev(FAKE_GL(name));
    ev('console.warn=()=>{}');
    assert.equal(ev('glInit()'), gl, name);
    assert.equal(ev('GLX.dead'), !gl, name);
    assert.equal(ev('GLX.gpu'), name, 'the renderer is still named');
  }
});
})();

// ─── webgl-out-of-memory ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A graphics card short of memory may refuse a texture or a buffer without throwing: the call only leaves
// OUT_OF_MEMORY for getError(), and the atlas then drew every picture as a black box while the map stayed on the card.
// The big uploads now read it (glMem(), src/game/96-map/56-webgl.js): the atlas tries 2048 px before giving up, and
// any other refusal gives the card up for 2D in the same frame, or for a picture within a second. getError() is never
// read on an ordinary frame, and at most once a second while pictures are sent (each read waits for the card).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');

/* A WebGL2 context that compiles everything, as tests/map-2.test.js's, and that refuses memory as asked in
   window.__FAIL: atlas (the texture sizes refused), land (the first static buffer after setup), tubes (the tubes'
   points), sprites (every picture sent into the atlas). A refusal sets OUT_OF_MEMORY, read once by getError(); the
   reads are counted. It also counts the pictures sent (__SUB), what is deleted (__DEL) and the context let go (__LOST). */
const GL = `(()=>{window.CanvasRenderingContext2D=window.CanvasRenderingContext2D||class{};window.__GE=0;window.__ERR=0;window.__SUB=0;window.__DEL=[];window.__LOST=0;window.__LOSTEV=0;
  const F=window.__FAIL;let setup=true,lost=false;const c=document.getElementById('mapgl');c.addEventListener('webglcontextlost',()=>{__LOSTEV++;});
  c.getContext=(t)=>t!=='webgl2'?null:new Proxy({},{get(t,k){
    if(typeof k==='string'&&/^[A-Z_0-9]+$/.test(k))return k;
    if(k==='getExtension')return (n)=>n==='WEBGL_lose_context'?{loseContext:()=>{__LOST++;lost=true;c.dispatchEvent(new window.Event('webglcontextlost'));}}:{UNMASKED_RENDERER_WEBGL:'REN'};
    if(k==='isContextLost')return ()=>lost||!!window.__lostNow;
    if(k==='deleteTexture'||k==='deleteBuffer')return (x)=>{__DEL.push(x);};
    if(k==='texSubImage2D')return ()=>{__SUB++;if(F.sprites)__ERR='OUT_OF_MEMORY';};
    if(k==='getParameter')return (p)=>p==='REN'?'Stub GPU':p==='ACTIVE_UNIFORMS'?0:4096;
    if(k==='getShaderParameter'||k==='getProgramParameter')return (x,p)=>p==='ACTIVE_UNIFORMS'?0:true;
    if(k==='getError')return ()=>{__GE++;const e=__ERR;__ERR=0;return e;};
    if(k==='texImage2D')return (...a)=>{if(a[2]==='RGBA'&&(F.atlas||[]).includes(a[3]))__ERR='OUT_OF_MEMORY';if(a[2]==='RGBA32F'&&F.tubes)__ERR='OUT_OF_MEMORY';};
    if(k==='bufferData')return (...a)=>{if(a[2]==='STATIC_DRAW'&&F.land&&!setup){F.land=false;__ERR='OUT_OF_MEMORY';}};
    if(k==='useProgram')return ()=>{setup=false;};
    return ()=>({});}});})()`;

function open(fail) {
  const h = load({ seed: 777 });
  h.ev(`S=migrate(JSON.parse(${lit(SAVE)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();compute();
    window.__T=100000;Object.defineProperty(performance,'now',{value:()=>__T,configurable:true});console.warn=()=>{};
    window.__FAIL=${lit(fail)};`);
  h.ev(GL);
  return h;
}

test('a card without memory for a 4096 px atlas gets a 2048 px one, and keeps the map', () => {
  const { ev, errors } = open({ atlas: [4096] });
  assert.equal(ev('glInit()'), true);
  assert.equal(ev('GLS.size'), 2048);
  assert.equal(ev('GLX.dead'), false);
  assert.deepEqual(errors, []);
});

for (const what of ['land']) {
  test(`a card that refuses the ${what} without throwing gives the map to 2D in the same frame`, () => {
    const { ev, errors } = open({ [what]: true });
    assert.equal(ev('glInit()'), true);
    ev('UI.tickErr=false;__T+=16;draw(__T);');
    assert.equal(ev('GLX.dead'), true, 'the card is given up');
    assert.equal(ev('glOn()'), false);
    assert.equal(ev('document.getElementById("mapgl").hidden'), true);
    assert.equal(ev('ctx===CTX0&&!GLS.frame'), true);
    assert.equal(ev('!!UI.tickErr'), false, 'no glitch for the player: the frame is drawn again in 2D');
    // The next frames are plain 2D ones.
    ev('__T+=16;draw(__T);__T+=16;draw(__T);');
    assert.deepEqual(errors, []);
  });
}

/* A picture the card refused without throwing (texSubImage2D only leaves OUT_OF_MEMORY) was kept as sent, and drawn
   from an atlas that never got it. The frame now checks its new pictures before drawing them, and gives the map to 2D
   in that same frame: no picture is kept as sent. */
test('a picture the card refuses without throwing gives the map to 2D in the same frame', () => {
  const { ev, errors } = open({ sprites: true });
  assert.equal(ev('glInit()'), true);
  ev('UI.tickErr=false;const h=CITY[S.home];cam.x=h.x;cam.y=h.y;cam.z=1.4;__T+=16;draw(__T);');
  assert.ok(ev('__SUB') > 0, 'pictures were sent');
  assert.equal(ev('GLX.dead'), true, 'the card is given up');
  assert.equal(ev('SPRS.size'), 0, 'no picture is kept as sent to the card');
  assert.equal(ev('glOn()'), false);
  assert.equal(ev('document.getElementById("mapgl").hidden'), true);
  assert.ok(ev('SPRC.size') > 0, 'the same frame was drawn again in 2D, with its own pictures');
  assert.equal(ev('!!UI.tickErr'), false, 'no glitch for the player');
  ev('__T+=16;draw(__T);');
  assert.deepEqual(errors, []);
});

/* Given up for good while the context still lives (memory refused), the card kept the atlas (64 MB at 4096 px) and the
   rest while the 2D map began painting its own pictures. glKill() now deletes the biggest and lets the context go. */
test('giving the card up for good frees what it holds and lets the context go, and the frame is drawn in 2D', () => {
  const { ev, errors } = open({ tubes: true });
  assert.equal(ev('glInit()'), true);
  ev('window.__atlas=GLS.tex;window.__tubes=GLX.tex;window.__buf=GLS.buf;');
  ev('UI.tickErr=false;__T+=16;draw(__T);');
  assert.equal(ev('GLX.dead'), true);
  assert.equal(ev('__DEL.includes(__atlas)&&__DEL.includes(__tubes)&&__DEL.includes(__buf)'), true, 'the atlas, the tubes’ points and the pictures’ buffer are deleted');
  assert.equal(ev('__LOST'), 1, 'the context is let go');
  assert.equal(ev('__LOSTEV'), 1, 'its loss event came once');
  assert.equal(ev('GLS.tex===null&&GLS.buf===null&&GLX.tex===null&&GLX.gl===null&&GLX.ctx===null'), true, 'nothing on the card is referenced');
  assert.equal(ev('GLX.why'), 'the graphics card is out of memory (the tubes)', 'the loss it caused does not replace the reason');
  assert.equal(ev('!!UI.tickErr'), false, 'the frame was drawn again in 2D');
  ev('__T+=16;draw(__T);');
  assert.deepEqual(errors, []);
});

})();

// ─── router-season ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('the season changes the routers\' pictures, near and far, and they still draw', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});after()");
  const keys = () => JSON.parse(ev(`(()=>{const o=[];for(const z of [2.2,0.5]){cam.z=z;cam.x=CITY.fra.x;cam.y=CITY.fra.y;draw(1000);}
    for(const id of ['fra'])o.push(CKEY.get(id)&&CKEY.get(id).k,FKEY.get(id)&&FKEY.get(id).k);return JSON.stringify(o);})()`));
  ev('HAT=false');const off = keys();
  ev('HAT=true');const on = keys();
  assert.ok(off.every(k => k), 'every router was drawn');
  on.forEach((k, i) => assert.notEqual(k, off[i], 'its picture is a new one'));
  assert.deepEqual(errors, []);
});

test('the routers dress up only from the 1st to the 28th of December', () => {
  const { ev } = load();
  const at = (d) => ev(`(()=>{const D=Date;Date=class extends D{constructor(...a){super(...(a.length?a:['${d}']));}};try{hatSeason();return HAT;}finally{Date=D;}})()`);
  assert.equal(at('2026-11-30T12:00:00'), false);
  assert.equal(at('2026-12-01T12:00:00'), true);
  assert.equal(at('2026-12-28T23:00:00'), true);
  assert.equal(at('2026-12-29T00:30:00'), false);
});
})();

// ─── cities-by-zoom ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Zoomed out, a small state capital with nothing of yours is not drawn and not tappable; a POP there shows it at any
// zoom, and zooming in shows it anyway.
test('a small city appears as you zoom in, or at once where it matters to you', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e8;S.nextFail=1e9;S.nextEvent=1e9;S.offers=[];S.inc=[];UI.sel=null;UI.hover=null");
  // Any small capital that waits for a closer zoom (positions move with the projection, so none is named here).
  const id = ev("(()=>{const C=CITIES.find(C=>C.capital&&C.P<60&&!C.off&&!C.cn&&C.id!==S.home&&czAz(C)>0.6&&czAz(C)<2);return C&&C.id;})()");
  assert.ok(id, 'a small capital waits for a closer zoom');
  const at = z => JSON.parse(ev(`(()=>{const C=CITY.${id};cam.x=C.x;cam.y=C.y;cam.z=${z};const out=[],dc=drawCity;drawCity=(c,...a)=>{out.push(c.id);return dc(c,...a);};
    try{draw(1000);}finally{drawCity=dc;}const [x,y]=toS(C.x,C.y,0),h=hitCity(x,y+4);return JSON.stringify({drawn:out.includes(C.id),tap:!!h&&h.id===C.id});})()`));
  assert.deepEqual(at(0.5), { drawn: false, tap: false });
  assert.deepEqual(at(3), { drawn: true, tap: true });
  ev(`ACT.buildPop({city:'${id}'})`);
  assert.ok(ev(`!!S.pops.${id}`), 'the POP is built');
  assert.deepEqual(at(0.5), { drawn: true, tap: true });
  assert.deepEqual(errors, []);
});

// The grid finds the same city under the finger as looking at every city would, wherever and at whatever zoom.
test('a tap finds the same city through the grid as by looking at every city', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.nextFail=1e9;S.nextEvent=1e9");
  const bad = ev(`(()=>{let bad=0;for(let n=0;n<400;n++){cam.x=Math.random()*W;cam.y=Math.random()*H;cam.z=ZMIN*Math.pow(8/ZMIN,Math.random());
    const x=Math.random()*CW,y=Math.random()*CH,h=hitCity(x,y);let best=null,bd=28*iconScale();
    for(const C of CITIES){if(!cityShown(C))continue;for(const k of visibleKs()){const [sx,sy]=toS(C.x,C.y,k),d=Math.hypot(sx-x,sy+4-y);if(d<bd){bd=d;best=C.id;}}}
    if((h&&h.id)!==best)bad++;}return bad;})()`);
  assert.equal(bad, 0);
  assert.deepEqual(errors, []);
});
})();
