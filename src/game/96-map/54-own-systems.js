/* Your own cable systems on the map (95-modals/82-own-systems.js): every segment is stroked once, however many routes
   run over it, so a shared trunk is one tube rather than a stack of them. A segment looks like the routes over it (the
   fullest live one, else a cut, else dark glass, else a build); the routes keep their packets, labels and markers on
   their own paths. A system of one segment is an ordinary tube, as every cable of your own always was. */
// A segment's points on the map, kept on the segment (a laid segment never changes; a splice makes new ones).
const SYS_GEO=new WeakMap();
function sysSegGeom(g){let o=SYS_GEO.get(g);if(o)return o;const pts=seaMapPoints(g.pts,g.a,g.b),cum=[0];let L=0;
  for(let j=1;j<pts.length;j++){L+=Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1]);cum.push(L);}for(let j=0;j<cum.length;j++)cum[j]/=L||1;
  o={pts,cum,len:L,bb:ptsBox(pts)};SYS_GEO.set(g,o);return o;}
// Groups drawn as segments (looks[gi].sl), and the segments: [{pts,cum,len,bb,look,ids: the routes over it}].
function sysMapLines(LG,looks){const by=new Map();
  for(let gi=0;gi<LG.length;gi++){const l=LG[gi][0],s=sysOf(l);if(!s||s.segs.length<2||!Array.isArray(l.cg))continue;looks[gi].sl=1;
    let o=by.get(s);if(!o)by.set(s,o=s.segs.map(()=>({L:[],ids:new Set()})));for(const i of l.cg)if(o[i]){o[i].L.push(looks[gi]);o[i].ids.add(l.id);}}
  const out=[];for(const [s,o] of by)s.segs.forEach((g,i)=>out.push({...sysSegGeom(g),look:sysSegLook(o[i].L),ids:o[i].ids}));return out;}
function sysSegLook(L){if(!L.length)return {w0:2.5,col:'#5D6788',dash:0,df:true,bld:false,dark:true};
  const live=L.filter(x=>!x.bld&&!x.cut&&!x.dark),p=live.length?live.reduce((a,x)=>x.u>a.u?x:a):L.find(x=>x.cut)||L.find(x=>x.dark)||L[0];
  return {w0:Math.max(...L.map(x=>x.w0)),col:p.col,dash:p.dash,df:true,bld:p.bld,dark:p.dark};}
// The 2D map: casing, colour and fiber dots as drawFrame() strokes a tube, the selected route's segments with its halo.
function sysDraw(SL,ks,sc,far,busy,selId){for(const o of SL){const P=o.pts,np=P.length,b=o.bb,w=o.look.w0*sc*(far?0.5:1),sel=!!selId&&o.ids.has(selId);
  if(SX.length<np){SX=new Float64Array(np*2);SY=new Float64Array(np*2);}
  for(const k of ks){if((b[2]+k*W-cam.x)*cam.z+CW/2<-40||(b[0]+k*W-cam.x)*cam.z+CW/2>CW+40||(b[3]-cam.y)*cam.z+CH/2<-40||(b[1]-cam.y)*cam.z+CH/2>CH+40)continue;
    for(let i=0;i<np;i++){SX[i]=(P[i][0]+k*W-cam.x)*cam.z+CW/2;SY[i]=(P[i][1]-cam.y)*cam.z+CH/2;}
    ctx.beginPath();ctx.moveTo(SX[0],SY[0]);for(let i=1;i<np;i++)ctx.lineTo(SX[i],SY[i]);ctx.lineCap='round';ctx.lineJoin='round';
    if(sel){ctx.strokeStyle='rgba(255,79,154,.35)';ctx.lineWidth=w+14;ctx.stroke();}
    ctx.strokeStyle='#1E2640';ctx.lineWidth=w+4;ctx.setLineDash(LDASH[o.look.dash]);ctx.stroke();ctx.strokeStyle=o.look.col;ctx.lineWidth=w;ctx.stroke();ctx.setLineDash([]);
    if(!o.look.bld&&!o.look.dark&&!busy){ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=Math.max(1,w*0.25);ctx.setLineDash(LDASH[5]);ctx.stroke();ctx.setLineDash([]);}}}}
// The branching units of your systems: a small diamond close in, hollow on a spare one (no branch yet); the selected
// route's own at any zoom, larger and in the selection's pink.
function sysDrawBus(ks,selId){if(!S||!S.cabsys)return;const z=cam.z,box=(q,m)=>q[0]<-m||q[0]>CW+m||q[1]<-m||q[1]>CH+m;
  if(z>=BU_Z&&!arOn()){const B=sysBus();if(B.length)for(const stub of [false,true]){ctx.beginPath();let n=0;
    for(const u of B)if(u.stub===stub)for(const k of ks){const q=toS(u.x,u.y,k);if(box(q,6))continue;buPath(ctx,q,4);n++;}
    if(n){ctx.globalAlpha=0.9;ctx.strokeStyle='#1E2640';ctx.lineWidth=1.2;if(!stub){ctx.fillStyle='#fff';ctx.fill();}ctx.stroke();ctx.globalAlpha=1;}}}
  const l=selId&&S.links.find(x=>x.id===selId),s=l&&sysOf(l);if(!s||!Array.isArray(l.cg))return;const at=new Set();
  for(const i of l.cg){const g=s.segs[i];if(!g)continue;for(const n of [g.a,g.b])if(typeof n==='number'&&s.bus[n])at.add(n);}if(!at.size)return;
  ctx.beginPath();let n=0;for(const i of at){const p=proj(s.bus[i].p[0],s.bus[i].p[1]);for(const k of ks){const q=toS(p[0],p[1],k);if(box(q,8))continue;buPath(ctx,q,6);n++;}}
  if(n){ctx.fillStyle='#FF4F9A';ctx.strokeStyle='#1E2640';ctx.lineWidth=1.5;ctx.fill();ctx.stroke();}}
