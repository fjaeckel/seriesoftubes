// The map: 2D and WebGL drawing, sprites, wrapping, labels and taps. (part 1 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── drag-link-tip ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Dragging a new link from one POP to another shows its length and price on a pill; city names were painted over it,
// so it could not be read (#454). It has to be drawn after every city and label.
test('#454 the new-link tooltip is drawn over city names', () => {
  const { ev, errors } = load();
  ev("UI.startCity='fra';ACT.start({});if(UI.pendGame)ACT.pitchSkip();for(const g of GOALS)S.done[g.id]=0;S.cash=1e8");
  ev("ACT.buildPop({city:'ams'});compute();cam.x=(CITY.fra.x+CITY.ams.x)/2;cam.y=(CITY.fra.y+CITY.ams.y)/2;cam.z=3;wrapCam()");
  const order = JSON.parse(ev(`(()=>{const log=[],p0=pill,d0=drawCity;
    pill=function(t){log.push(/ km/.test(t)?'tip':'pill');return p0.apply(this,arguments);};
    drawCity=function(){log.push('city');return d0.apply(this,arguments);};
    const [sx,sy]=toS(CITY.ams.x,CITY.ams.y,0);UI.drag={mode:'link',from:'fra',cx:sx,cy:sy};UI.snap={id:'ams',sx,sy};
    try{drawFrame(performance.now());}finally{pill=p0;drawCity=d0;UI.drag=null;UI.snap=null;}
    return JSON.stringify(log);})()`));
  assert.ok(order.includes('tip'), 'the tooltip is drawn');
  assert.ok(order.includes('city'), 'cities are drawn');
  assert.ok(order.lastIndexOf('city') < order.indexOf('tip'), `tooltip drawn before a city: ${order.join(',')}`);
  assert.deepEqual(errors, []);
});
})();

// ─── map-2d ────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The 2D map, for players who keep it (Settings › Map drawing › Always 2D, or no usable graphics card). The WebGL work
// changed it too: cities, labels and markers are painted once as pictures and reused (59-gl-sprites.js), and each
// tube's look is worked out once per day's routing (mapLinks(), 55-link-look.js). These tests hold the 2D map to what
// it drew before:
// - a frame drawn with the pictures kept from earlier states is, call for call, the frame painted from scratch: no
//   picture is ever shown for a state it was not painted for (on the big network here, and in the seeded random games
//   of tests/route-fuzz.slow.test.js, which draw the map on this checkout's page between moves: helpers/map-2d-kit.js);
// - every tube's width, colour, dash and packets follow the formulas main's 2D map used, after every move and day;
// - the 2D map never asks for WebGL, never draws a picture it has no canvas for, and keeps one canvas per picture;
// - every picture starts with the pen main's map had when it drew the same thing straight on the map (round line
//   ends, centred text), or its dashed rings and markers would come out differently.
// The page's clock is set by hand, so nothing depends on how fast the test runs. Comparing pixels with main needs a real
// browser, which npm test does not use: that was done by hand, in Chromium, for this change.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { rng } = require('../scripts/lib/route-fuzz');
const { KIT, problems } = require('./helpers/map-2d-kit');
const { lit } = require('../scripts/lib/js-literal');

const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');

// A card that records what it is asked (jsdom has no WebGL), as in tests/map-1.test.js.
const GLSTUB = `window.__GLSTUB=(()=>{const calls=[];const gl=new Proxy({calls},{get(t,k){if(k in t)return t[k];if(typeof k==='string'&&/^[A-Z_0-9]+$/.test(k))return k;
      return (...a)=>{calls.push(k);return {};};}});
    const c=document.getElementById('mapgl'),f=document.getElementById('mapfx');const P=()=>({p:{},u:{}}),B=()=>({v:{},b:{}});
    const fx=document.createElement('canvas').getContext('2d');
    Object.assign(GLX,{want:true,dead:false,gl,c,f,fx,line:P(),pk:P(),fill:P(),fan:P(),ell:P(),land:{},circ:P(),tex:{},lv:B(),hv:B(),pv:B(),cb:B(),wv:B(),dv:B(),cl:B(),empty:{},key:[],gpu:'stub'});
    GLS.prog=P();GLS.vao={};GLS.buf={};GLS.tex={};GLS.size=4096;SPRS.clear();GLS.shx=GLS.shy=GLS.shh=0;return gl;})();0`;

function open() {
  const h = load({ seed: 777 });
  h.ev(`S=migrate(JSON.parse(${lit(SAVE)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();S.nextFail=S.day+999;S.nextEvent=S.day+999;compute();
    window.__T=100000;Object.defineProperty(performance,'now',{value:()=>__T,configurable:true});mapGl(false);`);
  h.ev(KIT);
  return h;
}

test('the 2D map draws the same from kept pictures as from fresh ones, and tubes as main did, over random views of the big network', () => {
  const { ev, errors } = open();
  const r = rng(99), found = [];
  for (let i = 0; i < 12; i++) {
    // Now and then a day passes (failures and events on), so cuts, builds, floods and offers come and go.
    if (i % 6 === 5) ev('S.nextFail=S.day;S.nextEvent=S.day;dayTick();compute();');
    const u = Array.from({ length: 9 }, () => r());
    found.push(...problems(JSON.parse(ev(`JSON.stringify(__M2D.check(${lit(u)}))`)), `view ${i} (day ${ev('S.day')})`));
  }
  assert.deepEqual(found.slice(0, 5), []);
  assert.deepEqual(errors, []);
});

test('every picture starts with the pen the map had when it drew them itself: round line ends and corners, centred text', () => {
  const { ev, errors } = open();
  // Drawn straight on the map, main's dashed rings, cones and "zzz" took the state the tubes and labels left there.
  let n = 0;
  const pen = (spoil) => JSON.parse(ev(`(()=>{let o;spriteEntry('t-pen|${n++}',10,10,5,5,g=>{o={cap:g.lineCap,join:g.lineJoin,align:g.textAlign,base:g.textBaseline};
    ${spoil ? "g.lineCap='butt';g.lineJoin='miter';g.textAlign='start';g.textBaseline='alphabetic';" : ''}});return JSON.stringify(o);})()`));
  const want = { cap: 'round', join: 'round', align: 'center', base: 'middle' };
  assert.deepEqual(pen(true), want, 'a 2D picture');
  assert.deepEqual(pen(false), want, 'the next 2D picture');
  // On the card one canvas is reused for every picture: each starts from that pen again, whatever the last one did.
  ev(GLSTUB);
  ev('GLS.frame=true;');
  try {
    assert.deepEqual(pen(true), want, 'a picture on the card');
    assert.deepEqual(pen(false), want, 'the next picture on the card, on the same canvas');
    assert.ok(ev('!!GLS_PAD.cv&&SPRS.size>=2'), 'the card’s pictures went through its shared canvas');
  } finally { ev('GLS.frame=false;'); }
  assert.deepEqual(errors, []);
});
})();

// ─── webgl-context-restore ─────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A WebGL context can be lost and given back: a driver reset, or on a phone sometimes just leaving the app. The map
// gave the card up for the session at the first loss, so a phone that went to another app came back to the slower 2D
// map until the page was reloaded. It now draws in 2D while the context is away, and builds everything on the card
// again when the browser gives it back (webglcontextrestored), up to GL_LOSSES times a session. Settings › Map drawing
// › Always 2D lets the context go the same way (WEBGL_lose_context), and Auto asks for it back, so a map drawn in 2D
// does not hold 64 MB of atlas on the card. Switching for the GPU benchmark (mapGl(on,false)) keeps the context.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');

/* A WebGL2 context that compiles everything, as tests/map-2.test.js's. It can be lost by the "browser"
   (__browserLose(), __browserRestore()) or through WEBGL_lose_context (counted in __LOST and __RESTORE; without it when
   window.__noExt). Events come at once, which the real ones do not: the code must not rely on either order. Textures
   made are counted (__TEX), so a rebuild shows. */
const GL = `(()=>{window.CanvasRenderingContext2D=window.CanvasRenderingContext2D||class{};window.__LOST=0;window.__RESTORE=0;window.__TEX=0;
  let lost=false;const c=document.getElementById('mapgl'),fire=t=>c.dispatchEvent(new window.Event(t,{cancelable:true}));
  window.__browserLose=()=>{lost=true;fire('webglcontextlost');};window.__browserRestore=()=>{lost=false;fire('webglcontextrestored');};
  const ext={loseContext:()=>{__LOST++;if(lost)return;lost=true;fire('webglcontextlost');},restoreContext:()=>{__RESTORE++;if(!lost)return;lost=false;fire('webglcontextrestored');}};
  const gl=new Proxy({},{get(t,k){
    if(typeof k==='string'&&/^[A-Z_0-9]+$/.test(k))return k;
    if(k==='getExtension')return (n)=>n==='WEBGL_lose_context'?(window.__noExt?null:ext):{UNMASKED_RENDERER_WEBGL:'REN'};
    if(k==='isContextLost')return ()=>lost;
    if(k==='createTexture')return ()=>{__TEX++;return {};};
    if(k==='getParameter')return (p)=>p==='REN'?'Stub GPU':p==='ACTIVE_UNIFORMS'?0:4096;
    if(k==='getShaderParameter'||k==='getProgramParameter')return (x,p)=>p==='ACTIVE_UNIFORMS'?0:true;
    if(k==='getError')return ()=>0;
    return ()=>({});}});
  c.getContext=(t)=>t==='webgl2'?gl:null;})()`;

function open(storage) {
  const h = load({ seed: 777, storage });
  h.ev(`S=migrate(JSON.parse(${lit(SAVE)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();compute();
    window.__T=100000;Object.defineProperty(performance,'now',{value:()=>__T,configurable:true});console.warn=()=>{};
    const h=CITY[S.home];cam.x=h.x;cam.y=h.y;cam.z=1.4;`);
  h.ev(GL);
  return h;
}
const frame = (ev) => ev('__T+=16;draw(__T);JSON.stringify({gl:!!GLX.gl&&GLX.shown,dead:GLX.dead,lost:GLX.lost,sprs:SPRS.size,sprc:SPRC.size,err:!!UI.tickErr})');

test('a context the browser loses draws the map in 2D, then on the card again once it is back', () => {
  const { ev, errors } = open();
  assert.equal(JSON.parse(frame(ev)).gl, true, 'drawn on the card');
  ev('UI.tickErr=false;__browserLose();');
  let f = JSON.parse(frame(ev));
  assert.deepEqual([f.gl, f.dead, f.lost, f.err], [false, false, true, false], 'in 2D while it is away, without a glitch');
  assert.equal(f.sprs, 0, 'the card’s pictures are forgotten (its atlas went with the context)');
  assert.ok(f.sprc > 0, 'the 2D map paints its own');
  assert.equal(ev('document.getElementById("mapgl").hidden'), true);
  ev('window.__t0=__TEX;window.__built=0;const gb=glBuild;glBuild=function(){__built++;return gb.apply(this,arguments);};__browserRestore();');
  f = JSON.parse(frame(ev));
  assert.deepEqual([f.gl, f.dead, f.lost], [true, false, false], 'back on the card');
  assert.ok(ev('__TEX-__t0') >= 2, 'the atlas and the tubes’ points are made again');
  assert.equal(ev('__built'), 1, 'the tubes are built again');
  assert.ok(f.sprs > 0, 'the pictures are sent again');
  assert.equal(ev('GLX.losses'), 1);
  assert.deepEqual(errors, []);
});

test(`a card lost more than GL_LOSSES times is given up for the session`, () => {
  const { ev, errors } = open();
  frame(ev);
  const n = ev('GL_LOSSES');
  for (let i = 0; i < n; i++) { ev('__browserLose()'); frame(ev); ev('__browserRestore()'); assert.equal(JSON.parse(frame(ev)).gl, true, `back after loss ${i + 1}`); }
  ev('__browserLose()');
  let f = JSON.parse(frame(ev));
  assert.equal(f.dead, true, 'given up');
  assert.match(ev('GLX.why'), /lost 3 times/);
  assert.equal(ev('__LOST'), 0, 'nothing to let go: the browser already did');
  // A late restore does not bring it back.
  ev('__browserRestore()');
  f = JSON.parse(frame(ev));
  assert.deepEqual([f.gl, f.dead], [false, true]);
  assert.deepEqual(errors, []);
});

test('Always 2D lets the context go, Auto takes it back, and neither counts as a loss', () => {
  const { ev, errors } = open();
  frame(ev);
  ev("ACT.mapSet({v:'2d'})");
  assert.equal(ev('__LOST'), 1, 'the context is let go');
  assert.equal(ev('GLX.gl===null&&GLS.tex===null&&SPRS.size===0'), true, 'nothing on the card is held');
  let f = JSON.parse(frame(ev));
  assert.deepEqual([f.gl, f.dead], [false, false]);
  assert.equal(ev('localStorage.getItem("sot-map")'), '2d');
  ev("ACT.mapSet({v:'auto'})");
  assert.equal(ev('__RESTORE'), 1, 'asked back');
  f = JSON.parse(frame(ev));
  assert.deepEqual([f.gl, f.dead, f.lost], [true, false, false], 'on the card again');
  assert.equal(ev('GLX.losses'), 0, 'the player’s choice is not a failure');
  // Back and forth: still fine, still not counted.
  for (let i = 0; i < 4; i++) { ev("ACT.mapSet({v:'2d'})"); frame(ev); ev("ACT.mapSet({v:'auto'})"); }
  assert.equal(JSON.parse(frame(ev)).gl, true);
  assert.equal(ev('GLX.losses'), 0);
  assert.deepEqual(errors, []);
});

// Settings said whether the card could draw the map by setting it up: opening them on the title screen or in a puzzle
// made the context and its 64 MB atlas for a map drawn in 2D. It now says what is known without asking the card.
test('opening Settings never makes a context, and still says when the card cannot', () => {
  const { ev, errors } = open();
  ev('window.WebGL2RenderingContext=function(){};window.__made=0;const c=document.getElementById("mapgl"),gc=c.getContext;c.getContext=t=>{__made++;return gc(t);};');
  const note = () => ev("settingsHtml().includes(tr('settings.this_browser_cannot_so_the_map'))");
  ev('const s=S;S=null;window.__S=s;');
  assert.equal(note(), false, 'title screen: a card not tried yet counts as able');
  ev('S=__S;');
  assert.equal(note(), false);
  assert.equal(ev('__made'), 0, 'no context made by Settings');
  ev('glKill(new Error("no graphics card, only SwiftShader"))');
  assert.equal(note(), true, 'a card given up: Settings says so');
  ev('delete window.WebGL2RenderingContext;GLX.dead=false;');
  assert.equal(note(), true, 'no WebGL2 in this browser: Settings says so');
  assert.deepEqual(errors, []);
});

})();

// ─── webgl-frame-garbage ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A frame on the card makes little garbage (src/game/96-map/57-webgl-background.js, 59-gl-sprites.js, 80-cities.js):
// the keys of the pictures are kept per city and per label and built again only when the picture changes, and the
// waves and the clouds are written into arrays kept from frame to frame. What is drawn stays the same.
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

test('a city whose state changes gets a new picture, and its old one back after', () => {
  const { ev, errors } = open();
  ev(STUB);
  const r = JSON.parse(ev(`(()=>{const id=S.home,C=CITY[id],p=S.pops[id];cam.x=C.x;cam.y=C.y;cam.z=1.4;UI.sel=null;
    const pic=()=>{draw(1000);return CKEY.get(id).k;};const a=pic();const was=p.down;p.down=S.day+3;const b=pic();p.down=was;const c=pic();
    UI.sel={type:'city',id};const d=pic();UI.sel=null;
    const before=CKEY.get(id).k,gen=p.gen;p.gen=!gen;const e=pic();p.gen=gen;
    return JSON.stringify({a,b,c,d,e,before});})()`));
  assert.notEqual(r.b, r.a, 'down: another picture');
  assert.equal(r.c, r.a, 'back up: the same picture');
  assert.notEqual(r.d, r.a, 'selected: another picture');
  assert.notEqual(r.e, r.before, 'a generator: another picture');
  assert.deepEqual(errors, []);
});

})();

// ─── webgl-sprites ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The card's pictures (src/game/96-map/59-gl-sprites.js): painted on one reused canvas and sent to the atlas at once, so
// a long zoom does not leave the browser holding a canvas per picture (it lost the graphics context and fell back to 2D).
// The 2D map keeps a canvas per picture (checked on every frame of tests/map-1.test.js). jsdom has no WebGL: a
// stand-in context records what would go to the card.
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
  GLS.prog=P();GLS.vao={};GLS.buf={};GLS.tex={};GLS.size=4096;SPRS.clear();GLS.shx=GLS.shy=GLS.shh=0;
  // Counts the canvases the page makes from here on.
  const ce=document.createElement.bind(document);window.__canvases=0;document.createElement=function(t){if(String(t).toLowerCase()==='canvas')__canvases++;return ce.apply(document,arguments);};
  return gl;})()`;

// Frames over a zoom from far to near and back, as a player pinching would.
const ZOOM = `(()=>{const h=CITY[S.home];cam.x=h.x;cam.y=h.y;for(let i=0;i<=40;i++){cam.z=0.5*Math.pow(9,(1-Math.cos(i/40*Math.PI*2))/2);draw(1000+i*16);}})()`;

test('on the card, pictures are painted on one canvas and each goes into the atlas as it is painted', () => {
  const { ev, errors } = open();
  ev(STUB);
  ev(ZOOM);
  const r = JSON.parse(ev(`(()=>{const subs=GLX.gl.calls.filter(c=>c[0]==='texSubImage2D'),es=[...SPRS.values()];
    return JSON.stringify({canvases:__canvases,subs:subs.length,sprites:es.length,mine:es.filter(e=>e.cv).length,
      allUp:es.every(e=>e.up),rect:subs.every(c=>c.length===10&&c[9]===GLS_PAD.cv&&c[5]>0&&c[6]>0),
      fit:subs.every(c=>c[5]<=GLS_PAD.cv.width&&c[6]<=GLS_PAD.cv.height),keys:es.length>0&&SPRC.size===0});})()`));
  assert.ok(r.sprites > 50, `a zoom paints many pictures (${r.sprites})`);
  assert.ok(r.canvases <= 1, `one canvas for all of them, not one each (${r.canvases} made)`);
  assert.equal(r.mine, 0, 'no picture keeps a canvas of its own');
  assert.equal(r.allUp, true, 'every picture is in the atlas');
  assert.ok(r.subs >= r.sprites, 'each was sent once, when painted');
  assert.equal(r.rect, true, 'only its corner of the pad, from the pad');
  assert.equal(r.fit, true);
  assert.equal(r.keys, true, 'kept apart from the 2D map’s pictures');
  assert.deepEqual(errors, []);
});

// The card blends the texels around the point it reads: a picture drawn off whole pixels, or stretched while a zoom
// moves, read half a texel past its edge, and the map showed thin coloured lines around cities (its neighbour in the
// atlas, or a picture from before the last reset). So each picture goes in with a clear border, and never touches another.
test('on the card, every picture sits in the atlas in a clear border of its own', () => {
  const { ev, errors } = open();
  ev(STUB);
  // What the pad is asked to do for each picture: cleared, clipped to the picture, painted inside the border.
  ev(`(()=>{const P=glsPad(1,1),g=P.g;window.__pad=[];for(const k of ['clearRect','rect','setTransform'])g[k]=(...a)=>__pad.push([k,...a]);})()`);
  ev(ZOOM);
  const r = JSON.parse(ev(`(()=>{const A=GLS.size,G=GLS_GAP,es=[...SPRS.values()].filter(e=>e.up);
    const R=es.map(e=>({x0:Math.round(e.u0*A),y0:Math.round(e.v0*A),x1:Math.round(e.u1*A),y1:Math.round(e.v1*A),e}));
    const exact=R.every(q=>q.x1-q.x0===q.e.pw&&q.y1-q.y0===q.e.ph);
    const inside=R.every(q=>q.x0>=G&&q.y0>=G&&q.x1+G<=A&&q.y1+G<=A);
    let touch=0;for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++){const a=R[i],b=R[j];
      if(a.x0<b.x1+2*G&&b.x0<a.x1+2*G&&a.y0<b.y1+2*G&&b.y0<a.y1+2*G)touch++;}
    const subs=GLX.gl.calls.filter(c=>c[0]==='texSubImage2D').slice(-es.length);
    const sent=subs.every(c=>R.some(q=>c[3]===q.x0-G&&c[4]===q.y0-G&&c[5]===q.e.pw+2*G&&c[6]===q.e.ph+2*G));
    // Each picture: clearRect(0,0,W,H), then rect(G,G,W-2G,H-2G) for the clip, then the transform that paints inside it.
    const at=__pad.flatMap((c,i)=>c[0]==='clearRect'?[i]:[]),nx=(i,k)=>__pad[i+k]||[];
    return JSON.stringify({n:es.length,exact,inside,touch,sent,G,
      cleared:at.length>=es.length&&at.every(i=>nx(i,0)[1]===0&&nx(i,0)[2]===0),
      clipped:at.every(i=>{const c=nx(i,0),q=nx(i,1);return q[0]==='rect'&&q[1]===G&&q[2]===G&&q[3]===c[3]-2*G&&q[4]===c[4]-2*G;}),
      offset:at.every(i=>{const q=nx(i,2);return q[0]==='setTransform'&&q[5]===G&&q[6]===G;})});})()`));
  assert.ok(r.n > 50, `a zoom paints many pictures (${r.n})`);
  assert.ok(r.G >= 1, 'a border of at least one texel');
  assert.equal(r.exact, true, 'the picture’s own texels are read, no more');
  assert.equal(r.inside, true, 'with room for its border inside the atlas');
  assert.equal(r.touch, 0, 'no two pictures (with their borders) overlap or touch');
  assert.equal(r.sent, true, 'each was sent with its border');
  assert.equal(r.cleared, true, 'the pad is cleared from its corner, border included');
  assert.equal(r.clipped, true, 'painting is clipped to the picture, so the border stays clear');
  assert.equal(r.offset, true, 'and starts inside the border');
  assert.deepEqual(errors, []);
});

test('a full atlas starts again and the picture that did not fit goes into the new one at once', () => {
  const { ev, errors } = open();
  ev(STUB);
  const r = JSON.parse(ev(`(()=>{GLS.frame=true;GLS.n=0;ctx=GLX.fx;GLS.shy=GLS.size-4;GLS.shx=GLS.size-2;GLS.shh=4;
    const before=SPRS.size;let draws=0;const gd=glsDraw;glsDraw=function(){draws++;};
    const e=spriteEntry('big',40,40,20,20,g=>{g.fillRect(0,0,40,40);});blit(e,10,10,40,40);
    glsDraw=gd;const r={up:e.up,u0:e.u0,v0:e.v0,kept:SPRS.get('big')===e,size:SPRS.size,n:GLS.n,cv:!!e.cv,shy:GLS.shy};GLS.frame=false;GLS.n=0;ctx=CTX0;return JSON.stringify(r);})()`));
  assert.equal(r.up, true, 'the picture is in the atlas');
  assert.equal(r.u0, 1 / 4096, 'at the start of the new atlas, past its clear border'); assert.equal(r.v0, 1 / 4096);
  assert.equal(r.kept, true, 'and kept under its key after the restart');
  assert.equal(r.size, 1, 'the old pictures are gone');
  assert.equal(r.n, 1, 'drawn this frame');
  assert.equal(r.cv, false);
  assert.deepEqual(errors, []);
});

test('giving the card up drops its pictures; the 2D map paints its own', () => {
  const { ev, errors } = open();
  ev(STUB);
  ev(`const h=CITY[S.home];cam.x=h.x;cam.y=h.y;cam.z=1.4;draw(1000);`);
  assert.ok(ev('SPRS.size') > 10);
  ev(`window.__warn=0;console.warn=function(){__warn++;};glKill('test')`);
  assert.equal(ev('SPRS.size'), 0, 'no picture without a canvas is left behind');
  assert.equal(ev('GLS.shx+GLS.shy+GLS.shh'), 0, 'the atlas is forgotten');
  ev('draw(1016)');
  assert.ok(ev('SPRC.size') > 10);
  assert.equal(ev(`[...SPRC.values()].every(e=>e.cv)`), true, 'the 2D map’s pictures have their canvas');
  assert.ok(ev('ctx===CTX0'));
  assert.deepEqual(errors, []);
});

})();

// ─── webgl-zoom-sprites ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// While the zoom moves, the card keeps the pictures of cities at the scale they had when it began (stretched by up to
// 1.25× either way) and paints them again at the right step once the zoom rests (src/game/96-map/59-gl-sprites.js,
// sprQ()). A pinch used to repaint every city at every 1/24 step of its scale. The 2D map is unchanged.
// The page's clock is set by hand, so whether the zoom "rests" never depends on how fast the test runs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');

function open() {
  const h = load({ seed: 777 });
  h.ev(`S=migrate(JSON.parse(${lit(SAVE)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();S.nextFail=S.day+999;S.nextEvent=S.day+999;compute();
    window.__T=100000;Object.defineProperty(performance,'now',{value:()=>__T,configurable:true});`);
  return h;
}

const STUB = `(()=>{const calls=[];const gl=new Proxy({calls},{get(t,k){if(k in t)return t[k];if(typeof k==='string'&&/^[A-Z_0-9]+$/.test(k))return k;
  return (...a)=>{calls.push([k,...a]);return {};};}});
  const c=document.getElementById('mapgl'),f=document.getElementById('mapfx');
  const P=()=>({p:{},u:{}}),B=()=>({v:{},b:{}});
  Object.assign(GLX,{want:true,dead:false,gl,c,f,fx:f.getContext('2d'),line:P(),pk:P(),fill:P(),fan:P(),ell:P(),land:{},circ:P(),tex:{},lv:B(),hv:B(),pv:B(),cb:B(),wv:B(),dv:B(),cl:B(),empty:{},key:[],gpu:'stub'});
  GLS.prog=P();GLS.vao={};GLS.buf={};GLS.tex={};GLS.size=4096;SPRS.clear();GLS.shx=GLS.shy=GLS.shh=0;return gl;})()`;

// One POP's city pictures painted during frames from zoom z0 to z1 (the clock moving 16 ms a frame), by scale.
const ZOOM = (z0, z1, n) => `(()=>{const id=S.home,C=CITY[id];cam.x=C.x;cam.y=C.y;const seen=new Set(),bad=[];
  for(let i=0;i<=${n};i++){cam.z=${z0}+(${z1}-${z0})*i/${n};__T+=16;draw(__T);
    for(const k of SPRS.keys()){const p=k.split('|');if(p[0]==='city'&&p[1]===id)seen.add(+p[3]);}
    const k=cityScale(iconScale()),kq=[...SPRS.keys()].filter(x=>x.split('|')[0]==='city'&&x.split('|')[1]===id).map(x=>+x.split('|')[3]);
    if(kq.length&&!kq.some(q=>Math.max(q/k,k/q)<=1.25*(1+.5/24/0.7)))bad.push(i);}
  return JSON.stringify({steps:[...seen].sort(),bad});})()`;

test('on the card a zoom keeps each city’s picture for a while, and paints it at the right step once it rests', () => {
  const { ev, errors } = open();
  ev(STUB);
  ev(`cam.z=0.6;draw(__T);__T+=1000;draw(__T)`);
  const r = JSON.parse(ev(ZOOM(0.6, 1.6, 60)));
  // Without the hold, every 1/24 step between the two scales gets a picture.
  const plain = ev(`(()=>{const s=new Set();for(let i=0;i<=60;i++){cam.z=0.6+i/60;s.add(Math.round(cityScale(iconScale())*24)/24);}return s.size;})()`);
  assert.ok(plain >= 10, `the zoom crosses many steps (${plain})`);
  assert.ok(r.steps.length <= 4, `the city was painted at ${r.steps.length} scales during the zoom (${r.steps}), not ${plain}`);
  assert.deepEqual(r.bad, [], 'a picture is never stretched more than 1.25× either way (and half a step)');
  assert.equal(ev('zoomMoving()'), true);
  ev('__T+=300;draw(__T)');
  const rest = JSON.parse(ev(`(()=>{const id=S.home,want=Math.round(cityScale(iconScale())*24)/24;
    return JSON.stringify({f:ZH.f,want,has:[...SPRS.keys()].some(k=>{const p=k.split('|');return p[0]==='city'&&p[1]===id&&+p[3]===want;}),moving:zoomMoving()});})()`));
  assert.equal(rest.moving, false);
  assert.equal(rest.f, 1, 'at rest nothing is stretched');
  assert.equal(rest.has, true, 'the city is painted again at its own step');
  assert.deepEqual(errors, []);
});

test('a still map is drawn again when the zoom comes to rest, so the stretched pictures do not stay', () => {
  const { ev, errors } = open();
  ev(STUB);
  // Animations off: the loop skips frames while nothing changes.
  // mapStill() says how the map stands (MAP_MOVING, MAP_AMBIENT, MAP_STILL; 99-loop.js), not just whether it is still.
  ev(`cam.z=1;draw(__T);mapStill(0,__T);UI.drawnAt=__T;cam.z=1.3;__T+=16;mapStill(0,__T);draw(__T);UI.drawnAt=__T;`);
  ev(`__T+=16`);
  assert.equal(ev('mapStill(0,__T)'), ev('MAP_STILL'), 'nothing moved since the last frame');
  ev(`__T+=300`);
  assert.equal(ev('mapStill(0,__T)'), ev('MAP_MOVING'), 'the zoom has rested: one more frame');
  ev(`draw(__T);UI.drawnAt=__T;__T+=16`);
  assert.equal(ev('ZH.f'), 1);
  assert.equal(ev('mapStill(0,__T)'), ev('MAP_STILL'), 'and then the map stays still again');
  assert.deepEqual(errors, []);
});

})();

// ─── world-layer-firefox ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The 2D map's land picture (src/game/96-map/70-world-layer.js) is a software canvas (willReadFrequently) only in
// Firefox on Android, which garbled big paths on its graphics card (#43). Firefox on a computer had it too, and sent
// the whole picture to the card again on every frame: measured in Firefox on Windows, full screen 2560x1440, zoomed in
// the 2D map ran at a third of its speed (zoom 3.2 on the big network: 26 fps, 78 without it).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

test('only Firefox on Android gets the land as a software canvas', () => {
  const { ev } = load({ seed: 777 });
  const soft = (ua) => ev(`softCanvas(${lit(ua)})`);
  // Firefox on Android, phone and tablet.
  assert.equal(soft('Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0'), true);
  assert.equal(soft('Mozilla/5.0 (Android 13; Tablet; rv:128.0) Gecko/128.0 Firefox/128.0'), true);
  // Firefox on a computer, and the other browsers.
  assert.equal(soft('Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:159.0) Gecko/20100101 Firefox/159.0'), false);
  assert.equal(soft('Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0'), false);
  assert.equal(soft('Mozilla/5.0 (Macintosh; Intel Mac OS X 14.5; rv:131.0) Gecko/20100101 Firefox/131.0'), false);
  assert.equal(soft('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36'), false);
  assert.equal(soft('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/130.0 Mobile/15E148 Safari/605.1.15'), false);
});

})();
