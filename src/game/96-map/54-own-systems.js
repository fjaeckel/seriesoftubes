/* Your own cable systems on the map (95-modals/82-own-systems.js): every segment is stroked once, however many routes
   run over it, so a shared trunk is one tube rather than a stack of them. A segment looks like the routes over it (the
   fullest live one, else a cut, else dark glass, else a build); the routes keep their packets, labels and markers on
   their own paths. A system of one segment keeps an ordinary tube, as every cable of your own always was, with the same dots, taps and
   halo as the rest. */
// A segment's points on the map, kept on the segment (a laid segment never changes; a splice makes new ones).
const SYS_GEO=new WeakMap();
function sysSegGeom(g){let o=SYS_GEO.get(g);if(o)return o;const pts=seaMapPoints(g.pts,g.a,g.b),cum=[0];let L=0;
  for(let j=1;j<pts.length;j++){L+=Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1]);cum.push(L);}for(let j=0;j<cum.length;j++)cum[j]/=L||1;
  o={pts,cum,len:L,bb:ptsBox(pts)};SYS_GEO.set(g,o);return o;}
// Groups drawn as segments (looks[gi].sl), and the segments: [{pts,cum,len,bb,look,ids: the routes over it,sid,i: its number,col,hal}];
// .by: each system's {id,col,L: its segments,ends: [segment, 0|1] at a landing,bus: [{x,y,stub}]}; .t: a system of one
// segment, whose route stays an ordinary tube (its line, offset and all): the tube's geometry, for its halo, dots and taps.
// .bc: the systems by colour, so the landing dots are one path per colour.
function sysMapLines(LG,looks,GM){const by=new Map(),one=new Map();
  for(let gi=0;gi<LG.length;gi++){const l=LG[gi][0],s=sysOf(l);if(!s||!Array.isArray(l.cg))continue;
    if(s.segs.length<2){let o=one.get(s);if(!o)one.set(s,o={gi,ids:new Set()});for(const x of LG[gi])if(x.cs===s.id)o.ids.add(x.id);continue;}looks[gi].sl=1;
    let o=by.get(s);if(!o)by.set(s,o=s.segs.map(()=>({L:[],ids:new Set()})));for(const i of l.cg)if(o[i]){o[i].L.push(looks[gi]);o[i].ids.add(l.id);}}
  const out=[],M=new Map(),T=[],bc=new Map(),add=e=>{M.set(e.id,e);const c=bc.get(e.col);c?c.push(e):bc.set(e.col,[e]);};
  for(const [s,o] of by){const col=sysCol(s.id),hal=sysHal(col),e={id:s.id,col,L:[],ends:[],bus:s.bus.map(b=>{const p=proj(b.p[0],b.p[1]);return {x:p[0],y:p[1],stub:!b.c};})};add(e);
    // Glass no route runs over yet still looks like the build it belongs to while the ship lays it, not finished dark glass.
    const bl=o.flatMap(x=>x.L).find(x=>x.bld),bs=bl&&sysBuilding(s).length?new Set(s.bs||[]):null;
    s.segs.forEach((g,i)=>{const x={...sysSegGeom(g),look:!o[i].L.length&&bs&&bs.has(i)?{...bl,w0:2.5,df:true}:sysSegLook(o[i].L),ids:o[i].ids,sid:s.id,i,col,hal};out.push(x);e.L.push(x);for(const [n,j] of [[g.a,0],[g.b,1]])if(typeof n==='string')e.ends.push([x,j]);});}
  for(const [s,o] of one){const col=sysCol(s.id),g=GM[o.gi],x={pts:g.pts,cum:g.cum,len:g.len,bb:g.box||ptsBox(g.pts),look:looks[o.gi],ids:o.ids,sid:s.id,col,hal:sysHal(col),t:1};
    T.push(x);add({id:s.id,col,L:[x],ends:[[x,0],[x,1]],bus:[]});}
  out.by=M;out.t=T;out.bc=bc;return out;}
/* Each system has a colour of its own, as on a map of the world's cables, from its id: its landings, its BUs and its
   highlight when picked. Its line keeps the load colours (and cut, dark, building) every tube on the map uses, so a
   full trunk still turns red. None of these are a load colour or the selection's pink. */
const SYS_COLS=['#7B61FF','#2F80ED','#0F8B8D','#B5179E','#8D6E63','#3949AB'];
const sysCol=id=>{let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))|0;return SYS_COLS[(h>>>0)%SYS_COLS.length];};
const sysHal=c=>`rgba(${parseInt(c.slice(1,3),16)},${parseInt(c.slice(3,5),16)},${parseInt(c.slice(5,7),16)},.45)`;
// The system on show: the one picked (UI.sel type 'sys'), or the one under the selected route. Kept per selection (and
// per S.links, S.cabsys and SYS_V), with the selected route (.l) so a frame does not search S.links for it, and the segments
// of the stretch picked in the system's panel (.at).
let SEL_SYS={};
function sysSel(){const u=UI.sel;if(!u||!S||!S.cabsys||(u.type!=='sys'&&u.type!=='link')){SEL_SYS={};return null;}const k=u.type+':'+u.id+':'+(u.seg??'');
  if(SEL_SYS.k===k&&SEL_SYS.L===S.links&&SEL_SYS.C===S.cabsys&&SEL_SYS.n===S.links.length&&SEL_SYS.V===SYS_V)return SEL_SYS.v;
  const l=u.type==='link'&&S.links.find(x=>x.id===u.id)||null,v=u.type==='sys'?(sysGet(u.id)?u.id:null):sysOf(l)?l.cs:null;
  SEL_SYS={k,L:S.links,C:S.cabsys,n:S.links.length,V:SYS_V,v,l,at:v&&u.type==='sys'?(sysPicked(sysGet(v))||{}).segs:null};return v;}
// Is segment o one the selection is on: the picked route's, or the picked stretch's? For both maps, after sysSel(). A stretch's
// halo is stronger (PICK_A): it has to stand out from the system's own around it.
const PICK_A=.8;
const sysMarked=(o,selId)=>!o.t&&(selId?o.ids.has(selId):!!SEL_SYS.at&&o.sid===SEL_SYS.v&&SEL_SYS.at.includes(o.i));
function sysSegLook(L){if(!L.length)return {w0:2.5,col:'#5D6788',dash:0,df:true,bld:false,dark:true};
  const live=L.filter(x=>!x.bld&&!x.cut&&!x.dark),p=live.length?live.reduce((a,x)=>x.u>a.u?x:a):L.find(x=>x.cut)||L.find(x=>x.dark)||L[0];
  return {w0:Math.max(...L.map(x=>x.w0)),col:p.col,dash:p.dash,df:true,bld:p.bld,dark:p.dark};}
// The 2D map: casing, colour and fiber dots as drawFrame() strokes a tube, the selected route's or stretch's segments with the halo
// and the rest of the system on show (sid) with one in its colour. A one-segment system (SL.t) only gets that halo,
// under its tube; picked, its route's tube draws its own.
function sysDraw(SL,ks,sc,far,busy,selId,sid){for(const o of SL)sysDrawSeg(o,ks,sc,far,busy,selId,sid);
  if(sid)for(const o of SL.t)if(o.sid===sid&&!(selId&&o.ids.has(selId)))sysDrawSeg(o,ks,sc,far,busy,selId,sid);}
function sysDrawSeg(o,ks,sc,far,busy,selId,sid){const P=o.pts,np=P.length,b=o.bb,w=o.look.w0*sc*(far?0.5:1),sel=sysMarked(o,selId),on=!!sid&&o.sid===sid;
  if(SX.length<np){SX=new Float64Array(np*2);SY=new Float64Array(np*2);}
  for(const k of ks){if((b[2]+k*W-cam.x)*cam.z+CW/2<-40||(b[0]+k*W-cam.x)*cam.z+CW/2>CW+40||(b[3]-cam.y)*cam.z+CH/2<-40||(b[1]-cam.y)*cam.z+CH/2>CH+40)continue;
    for(let i=0;i<np;i++){SX[i]=(P[i][0]+k*W-cam.x)*cam.z+CW/2;SY[i]=(P[i][1]-cam.y)*cam.z+CH/2;}
    ctx.beginPath();ctx.moveTo(SX[0],SY[0]);for(let i=1;i<np;i++)ctx.lineTo(SX[i],SY[i]);ctx.lineCap='round';ctx.lineJoin='round';
    if(sel||on){ctx.strokeStyle=sel?`rgba(255,79,154,${selId?.35:PICK_A})`:o.hal;ctx.lineWidth=w+14;ctx.stroke();}if(o.t)continue;
    ctx.strokeStyle='#1E2640';ctx.lineWidth=w+4;ctx.setLineDash(LDASH[o.look.dash]);ctx.stroke();ctx.strokeStyle=o.look.col;ctx.lineWidth=w;ctx.stroke();ctx.setLineDash([]);
    if(!o.look.bld&&!o.look.dark&&!busy){ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=Math.max(1,w*0.25);ctx.setLineDash(LDASH[5]);ctx.stroke();ctx.setLineDash([]);}}}
// Where a landing's dot goes: d px out to sea from end e (0: its first point) of segment o, on copy k of the map (the
// city's own marker covers the end itself); at most halfway along, so a short leg's dot stays clear of its BU.
function sysEndAt(o,e,k,d){const P=o.pts,n=P.length,at=i=>{const p=P[e?n-1-i:i];return toS(p[0],p[1],k);};d=Math.min(d,o.len*cam.z/2);let a=at(0);
  for(let i=1;i<n;i++){const q=at(i),s=Math.hypot(q[0]-a[0],q[1]-a[1]);if(s>=d){const f=d/(s||1);return [a[0]+(q[0]-a[0])*f,a[1]+(q[1]-a[1])*f];}d-=s;a=q;}return a;}
/* The branching units of your systems (a small diamond close in, hollow on a spare one, no branch yet) and a round dot
   at each landing in its system's colour, both from BU_Z in. The system on show (sysSel) has its own at any zoom, its
   BUs filled in its colour; the selected route's BUs on top, larger and in the selection's pink. SL: mapLinks().sys. */
function sysDrawBus(ks,selId,SL){if(!S||!S.cabsys)return;const z=cam.z,box=(q,m)=>q[0]<-m||q[0]>CW+m||q[1]<-m||q[1]>CH+m,near=z>=BU_Z&&!arOn(),sid=sysSel(),M=SL&&SL.by;
  if(near){const B=sysBus();if(B.length)for(const stub of [false,true]){ctx.beginPath();let n=0;
    for(const u of B)if(u.stub===stub)for(const k of ks){const q=toS(u.x,u.y,k);if(box(q,6))continue;buPath(ctx,q,4);n++;}
    if(n){ctx.globalAlpha=0.9;ctx.strokeStyle='#1E2640';ctx.lineWidth=1.2;if(!stub){ctx.fillStyle='#fff';ctx.fill();}ctx.stroke();ctx.globalAlpha=1;}}}
  const e=sid&&M?M.get(sid):null;
  if(e&&e.bus.length)for(const stub of [false,true]){ctx.beginPath();let n=0;
    for(const u of e.bus)if(u.stub===stub)for(const k of ks){const q=toS(u.x,u.y,k);if(box(q,8))continue;buPath(ctx,q,5);n++;}
    if(n){ctx.fillStyle=stub?'#fff':e.col;ctx.strokeStyle=stub?e.col:'#1E2640';ctx.lineWidth=stub?2:1.5;ctx.fill();ctx.stroke();}}
  // the landing dots: one path per colour (a big network has many cables of its own), the system on show last and larger
  if(M&&(near||e)){const d=16*iconScale(),dot=(x,r)=>{let n=0;for(const [o,j] of x.ends)for(const k of ks){const q=sysEndAt(o,j,k,d);if(box(q,r+2))continue;ctx.moveTo(q[0]+r,q[1]);ctx.arc(q[0],q[1],r,0,7);n++;}return n;},
    ink=c=>{ctx.fillStyle=c;ctx.strokeStyle='#1E2640';ctx.lineWidth=1.3;ctx.fill();ctx.stroke();};
    if(near)for(const [c,X] of SL.bc){ctx.beginPath();let n=0;for(const x of X)if(x!==e)n+=dot(x,3.2);if(n)ink(c);}
    if(e){ctx.beginPath();if(dot(e,4.5))ink(e.col);}}
  const l=selId&&(SEL_SYS.l&&SEL_SYS.l.id===selId?SEL_SYS.l:S.links.find(x=>x.id===selId)),s=l&&sysOf(l);if(!s||!Array.isArray(l.cg))return;const at=new Set();
  for(const i of l.cg){const g=s.segs[i];if(!g)continue;for(const n of [g.a,g.b])if(typeof n==='number'&&s.bus[n])at.add(n);}if(!at.size)return;
  ctx.beginPath();let n=0;for(const i of at){const p=proj(s.bus[i].p[0],s.bus[i].p[1]);for(const k of ks){const q=toS(p[0],p[1],k);if(box(q,8))continue;buPath(ctx,q,6);n++;}}
  if(n){ctx.fillStyle='#FF4F9A';ctx.strokeStyle='#1E2640';ctx.lineWidth=1.5;ctx.fill();ctx.stroke();}}
// The system line under a tap at (x,y), within 12 px, and how far: {o: the line (an entry of SL or SL.t), d: px}, or null.
function sysHit(x,y,ML){const SL=ML.sys;let best=null,bd=12;if(!SL.length&&!SL.t.length)return null;const z=cam.z;
  for(const L of [SL,SL.t])for(const o of L){const b=o.bb,P=o.pts;for(const k of spanKs(ML.xs)){if((b[2]+k*W-cam.x)*z+CW/2<x-bd||(b[0]+k*W-cam.x)*z+CW/2>x+bd||(b[3]-cam.y)*z+CH/2<y-bd||(b[1]-cam.y)*z+CH/2>y+bd)continue;
    let a=toS(P[0][0],P[0][1],k);for(let i=1;i<P.length;i++){const q=toS(P[i][0],P[i][1],k),d=segDist(x,y,a,q);if(d<bd){bd=d;best=o;}a=q;}}}return best&&{o:best,d:bd};}
/* A tap on a system's line, at any zoom: {sys, seg} picks the stretch under the finger, so its panel lists the routes that share it,
   and {link} is the route where only one runs. Up to a dozen routes lie on one line, so picking one of them for the player
   would say nothing about why that one. l: what hitLink() found, ld: how far it is (px). A line nearer the finger that is not
   one of the system's routes (a wave rented on the same pair) wins: null. */
function sysTap(x,y,l,ld=-1){if(!S)return null;const h=sysHit(x,y,mapLinks(S.day));if(!h)return null;const o=h.o,L=l&&S.links.find(q=>q.id===l);
  if(l&&!(L&&L.cs===o.sid)&&(ld<0||ld<h.d))return null;return o.ids.size===1?{link:[...o.ids][0]}:{sys:o.sid,seg:o.i};}
