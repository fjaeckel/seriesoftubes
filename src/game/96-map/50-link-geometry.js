/* Parallel waves on the same cable (or in the same trench) draw as one line with a combined label (#19). */
// Links drawn as one line share a key; the map spaces lines apart by drawn line, not by link (#64).
const gKey=l=>{const pr=l.a<l.b?l.a+'|'+l.b:l.b+'|'+l.a;return l.kind==='wave'?pr+'|'+(l.sub?'c:'+(l.cable||''):'t:'+(l.trench||l.id)):l.id;};
const lineIdx=(l,pl)=>{const ks=[];for(const x of pl||pairLinks(l.a,l.b)){const k=gKey(x);if(!ks.includes(k))ks.push(k);}return ks.indexOf(gKey(l));};
// pairLinks() for every pair at once (same links, same order), for code that asks about all of them.
function pairIdx(){const m=new Map();for(const l of S.links){const k=edgeKey(l),a=m.get(k);if(a)a.push(l);else m.set(k,[l]);}return m;}
function linkGroups(){const m=new Map();for(const l of S.links){const key=gKey(l);const g=m.get(key);if(g)g.push(l);else m.set(key,[l]);}return [...m.values()];}
// Mixed sizes are spelled out per size ("2×800G + 400G"): "2 × 1.2T" read like two 1.2T waves (#56).
function groupLabel(grp,up){const n=[];for(const x of grp)n[x.tier]=(n[x.tier]||0)+1;let s='';for(let t=n.length-1;t>=0;t--)if(n[t])s+=(s?' + ':'')+(n[t]>1||n[t]===grp.length?n[t]+'×':'')+LT[t].n;return s+(up.length<grp.length?` · ${up.length}/${grp.length} ${tr('common.up')}`:'');}
function linkGeom(l,pl){const i=lineIdx(l,pl);const key=l.id+'|'+i+'|'+(l.cable||'');const h=GEO.get(key);if(h)return h;
  let pts=l.kind==='df'&&l.own&&l.sub&&Array.isArray(l.seaPath)?seaMapPoints(l.seaPath,l.a,l.b):null;if(!pts&&l.cable){const cp=cablePair(l.cable,l.a,l.b);if(cp){pts=cp.pts.map(p=>p.slice());const same=pairLinks(l.a,l.b).filter(x=>x.cable===l.cable).indexOf(l);if(same>0)for(let j=1;j<pts.length-1;j++){pts[j][1]+=same*5;}}}
  // Your own subsea cable (#64) follows the shortest commercial cable on the same route, drawn alongside it; with
  // none, a gentle curve. Its shape must not depend on how many waves already run between the two cities.
  if(!pts&&l.kind==='df'&&l.own&&l.sub){const k=pairLinks(l.a,l.b).filter(x=>x.kind==='df'&&x.own&&x.sub).indexOf(l),c0=cablesFor(l.a,l.b).slice().sort((x,y)=>x.km-y.km)[0],cp=c0&&cablePair(c0.cid,l.a,l.b);
    if(cp)pts=besideLine(cp.pts,2+k*1.5);
    else{const g=bezGeom(l,k);pts=[];for(let j=0;j<=20;j++)pts.push(qpt(g,j/20));}}
  if(!pts&&l.spans)pts=jnPts(l);// a joined fiber runs through the POPs where it was joined (20-world/67-fiber-joins.js)
  if(!pts){const g=bezGeom(l);pts=[];for(let j=0;j<=20;j++)pts.push(qpt(g,j/20));}
  const cum=[0];let L=0;for(let j=1;j<pts.length;j++){L+=Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1]);cum.push(L);}for(let j=0;j<cum.length;j++)cum[j]/=L||1;
  const g={pts,cum,len:L};GEO.set(key,g);return g;}
// A path running beside another: resampled, pushed sideways by d, easing to zero at both cities so it still lands there.
function besideLine(sp,d){const c=[0];for(let j=1;j<sp.length;j++)c.push(c[j-1]+Math.hypot(sp[j][0]-sp[j-1][0],sp[j][1]-sp[j-1][1]));const L=c[c.length-1]||1,N=24,out=[];
  for(let j=0;j<=N;j++){const t=j/N,q=polyAt(sp,c.map(v=>v/L),t),a=polyAt(sp,c.map(v=>v/L),Math.max(0,t-.02)),b=polyAt(sp,c.map(v=>v/L),Math.min(1,t+.02)),dx=b[0]-a[0],dy=b[1]-a[1],n=Math.hypot(dx,dy)||1,f=d*Math.sin(Math.PI*t);out.push([q[0]+dy/n*f,q[1]-dx/n*f]);}return out;}
function polyAt(sp,cum,t){let i=1;while(i<cum.length-1&&cum[i]<t)i++;const t0=cum[i-1],t1=cum[i],f=t1>t0?(t-t0)/(t1-t0):0;return [sp[i-1][0]+(sp[i][0]-sp[i-1][0])*f,sp[i-1][1]+(sp[i][1]-sp[i-1][1])*f];}
// polyAt() on screen points kept in two arrays (draw() reuses them for every link instead of making new points).
function polyAtXY(X,Y,cum,t){let i=1;while(i<cum.length-1&&cum[i]<t)i++;const t0=cum[i-1],t1=cum[i],f=t1>t0?(t-t0)/(t1-t0):0;return [X[i-1]+(X[i]-X[i-1])*f,Y[i-1]+(Y[i]-Y[i-1])*f];}
let SX=new Float64Array(64),SY=new Float64Array(64);
function segDist(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy||1;const t=clamp(((x-a[0])*dx+(y-a[1])*dy)/L,0,1);return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);}
// `cached`: the cables are already painted into the world layer. Zoomed in, the layer is painted without
// them (#49), so they are drawn here every frame instead.
// Cable names are drawn in one font, so each width is measured once.
const LBW=new Map(),labW=t=>{let w=LBW.get(t);if(w===undefined)LBW.set(t,w=ctx.measureText(t).width);return w;};
try{document.fonts&&document.fonts.ready.then(()=>LBW.clear());}catch(e){}
// The cables' x span over all their waypoints (they never change), for spanKs(): ocean cables cross the map's edge too.
let CAB_XS=null;const cabKs=()=>spanKs(CAB_XS||(CAB_XS=(()=>{let a=0,b=W;for(const cl of CAB_LINES)for(const p of cl.pts){if(p[0]<a)a=p[0];if(p[0]>b)b=p[0];}return [a,b];})()));
/* What the map strokes for the cable systems: a flat cable pair by pair, a branched one (60-cables.js) once per segment,
   so a shared trunk is one line rather than a stack of copies. `pr`: the [a,b] pairs running over the line (the
   highlight and the architect view); `lp`, only on the line that carries the cable's name: the pairs that light that
   name. A branched cable is named once, on the segment most of its pairs share (the longest of those). */
const CAB_LINES=CABLES.flatMap(c=>{const ps=CABLE_PAIRS.filter(p=>p.cid===c.id),out=ps.filter(p=>!p.segs).map(p=>({cid:c.id,pts:p.pts,pr:[[p.a,p.b]],lp:[[p.a,p.b]]}));
  if(!c.segs)return out;let best=null;
  for(const s of CABLE_SEGS)if(s.cid===c.id){const pr=ps.filter(p=>p.segs&&p.segs.includes(s.i)).map(p=>[p.a,p.b]),cl={cid:c.id,si:s.i,pts:s.pts,pr,lp:null,km:s.km};out.push(cl);
    if(!best||pr.length>best.pr.length||(pr.length===best.pr.length&&s.km>best.km))best=cl;}
  if(best)best.lp=ps.map(p=>[p.a,p.b]);return out;});
// Does a line touch the selected city (one of its pairs ends there)?
function cabHot(pr,c){if(!c)return false;for(const p of pr)if(p[0]===c||p[1]===c)return true;return false;}
// The selected link's way over a branched cable: its segments light up and the branching units it passes show at any
// zoom, so a wave from New York to Bilbao reads as trunk, BU, branch. {id,cid,segs,bus}, or null.
let SEL_CAB=null;
function selCab(){const sl=UI.sel&&UI.sel.type==='link'?UI.sel.id:null;if(!sl)return null;if(SEL_CAB&&SEL_CAB.id===sl)return SEL_CAB.v;
  const l=S&&S.links.find(x=>x.id===sl),p=l&&l.cable&&CAB[l.cable]&&CAB[l.cable].segs?cablePair(l.cable,l.a,l.b):null;let v=null;
  if(p&&p.segs){const ids=new Set();for(const i of p.segs){const g=CSEG.get('cab:'+l.cable+':'+i);if(g){ids.add(g.a);ids.add(g.b);}}v={cid:l.cable,segs:new Set(p.segs),bus:BUS.filter(u=>u.cid===l.cable&&ids.has(u.id))};}
  SEL_CAB={id:sl,v};return v;}
const cabSelHot=(cl,sc)=>!!sc&&cl.cid===sc.cid&&cl.si!==undefined&&sc.segs.has(cl.si);
const buPath=(c,q,r)=>{c.moveTo(q[0],q[1]-r);c.lineTo(q[0]+r,q[1]);c.lineTo(q[0],q[1]+r);c.lineTo(q[0]-r,q[1]);c.closePath();};
// Branching units show from this zoom in.
const BU_Z=2.2;
function drawCables(ks){const G=glOn(),z=cam.z,selC=UI.drag&&UI.drag.mode==='link'?UI.drag.from:(UI.sel&&UI.sel.type==='city'?UI.sel.id:null),cached=!!(WL.cv&&WL.key&&WL.cab)&&!G,sc=selCab();
  // On the card the cables are drawn by glBegin(); here only their labels are left.
  if(!selC&&!sc&&z<1.7&&cached)return;if(G&&!selC&&!sc&&z<1.7)return;
  ctx.font='800 10px Nunito, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  // Labels that would sit on another, or on a segment shorter than the name, are left out (a selected city's always show).
  // Placed labels go in a 64px grid, so each check only looks at its neighbours.
  const LG=new Map(),lbOk=(x,y,w,sp,hot)=>{const b=[x-w/2-3,y-7,x+w/2+3,y+7],c0=Math.floor(b[0]/64),c1=Math.floor(b[2]/64),r0=Math.floor(b[1]/64),r1=Math.floor(b[3]/64);
    if(!hot){const a=sp[0],z=sp[sp.length-1];let L=Math.hypot(z[0]-a[0],z[1]-a[1]);if(L<w*0.8)for(const q of sp)L=Math.max(L,Math.hypot(q[0]-a[0],q[1]-a[1]));if(L<w*0.8)return false;
      for(let cx=c0;cx<=c1;cx++)for(let cy=r0;cy<=r1;cy++){const o=LG.get(cx*8192+cy);if(o)for(const q of o)if(b[0]<q[2]&&b[2]>q[0]&&b[1]<q[3]&&b[3]>q[1])return false;}}
    for(let cx=c0;cx<=c1;cx++)for(let cy=r0;cy<=r1;cy++){const k=cx*8192+cy;let o=LG.get(k);if(!o)LG.set(k,o=[]);o.push(b);}return true;};
  const ar=arOn();for(const cl of CAB_LINES){const C=CAB[cl.cid],hot=cabHot(cl.pr,selC)||cabSelHot(cl,sc),lh=!!cl.lp&&(hot||cabHot(cl.lp,selC));if(!hot&&!lh&&(cached||G)&&z<1.7)continue;if(ar&&!hot&&!cl.pr.some(p=>arKind(p[0])&&arKind(p[1])))continue;const col=cableCol(C);
    for(const k of ks){const sp=cl.pts.map(p=>toS(p[0],p[1],k));let mn=Infinity,mx=-Infinity;for(const q of sp){if(q[0]<mn)mn=q[0];if(q[0]>mx)mx=q[0];}if(mx<-20||mn>CW+20)continue;
      if(!G&&(hot||!cached)){ctx.globalAlpha=hot?0.95:0.4;ctx.strokeStyle=col;ctx.lineWidth=hot?3:1.6;ctx.lineJoin='round';ctx.setLineDash(C.age==='old'?[6,5]:[]);ctx.beginPath();ctx.moveTo(sp[0][0],sp[0][1]);for(let i=1;i<sp.length;i++)ctx.lineTo(sp[i][0],sp[i][1]);ctx.stroke();ctx.setLineDash([]);}
      if(cl.lp&&(lh||(z>=1.7&&!ar))&&lbOk(sp[Math.floor(sp.length/2)][0],sp[Math.floor(sp.length/2)][1]-8,labW(C.name),sp,lh)){const m=sp[Math.floor(sp.length/2)];ctx.globalAlpha=lh?1:0.75;textStamp(C.name,ctx.font,10,labW(C.name),col,'rgba(255,255,255,.85)',3,m[0],m[1]-8);}
      ctx.globalAlpha=1;}}
  // Branching units: a small plain diamond where a branch leaves the trunk, only close in (one path for all of them).
  if(z>=BU_Z&&!ar){ctx.beginPath();let n=0;for(const u of BUS)for(const k of ks){const q=toS(u.x,u.y,k);if(q[0]<-6||q[0]>CW+6||q[1]<-6||q[1]>CH+6)continue;
      buPath(ctx,q,4);n++;}
    if(n){ctx.globalAlpha=0.9;ctx.fillStyle='#fff';ctx.strokeStyle='#1E2640';ctx.lineWidth=1.2;ctx.fill();ctx.stroke();ctx.globalAlpha=1;}}
  if(sc){ctx.beginPath();let n=0;for(const u of sc.bus)for(const k of ks){const q=toS(u.x,u.y,k);if(q[0]<-8||q[0]>CW+8||q[1]<-8||q[1]>CH+8)continue;buPath(ctx,q,6);n++;}
    if(n){ctx.globalAlpha=1;ctx.fillStyle=cableCol(CAB[sc.cid]);ctx.strokeStyle='#1E2640';ctx.lineWidth=1.5;ctx.fill();ctx.stroke();}}}
function bezGeom(l,at){const A=CITY[l.a],B=CITY[l.b];const i=at!==undefined?at:lineIdx(l);const key=l.id+'|b'+i;const hit=GEO.get(key);if(hit)return hit;
  const bx=A.x+wrapDx(A.x,B.x),by=B.y;const dx=bx-A.x,dy=by-A.y,len=Math.hypot(dx,dy)||1;let nx=-dy/len,ny=dx/len;if(ny>0){nx=-nx;ny=-ny;}
  // Puzzles bow diverse paths well apart, so two routes never read as one.
  const wide=!!S&&pzOn(),base=Math.max(4,Math.min(len*0.1,90)),step=wide?Math.min(30,len*.14):Math.min(16,len*.06),off0=i<=0?base:(i%2?-1:1)*(base*(i%2?(wide?0.9:0.2):1)+Math.ceil(i/2)*step);
  const mx=(A.x+bx)/2,my=(A.y+by)/2;
  const sg=Math.sign(off0)||1,mag=Math.abs(off0);
  // Bend around cities in the way, but gently: short links need less room, no curve bows out more than about a
  // third of its length, and when nothing clears, a modest curve beats a giant loop around the neighbourhood.
  const need=Math.min(24,Math.max(7,len*0.2)),cap=Math.max(mag,len*0.32),lim=o=>Math.sign(o)*Math.min(Math.abs(o),cap);
  const cand=[1,1.5,2.1,2.9,3.8].map(k=>lim(sg*mag*k)).concat([1,1.5,2.1,2.9,3.8].map(k=>lim(-sg*Math.max(mag,base)*k)));
  /* Only cities that could come within `need` of a candidate curve count: a curve stays inside the box of its end and
     control points, so a city further than `need` outside the box of all of them only ever measures as clear, and
     min(clearance, need) comes out the same without it (the map's first frame did this for every city and link). */
  let x0=Math.min(A.x,bx),x1=Math.max(A.x,bx),y0=Math.min(A.y,by),y1=Math.max(A.y,by);
  for(const off of cand){const cx=mx+nx*off,cy=my+ny*off;if(cx<x0)x0=cx;if(cx>x1)x1=cx;if(cy<y0)y0=cy;if(cy>y1)y1=cy;}
  const obs=[];for(const c of CITIES){if(c.id===l.a||c.id===l.b)continue;const ox=mx+wrapDx(mx,c.x),oy=c.y;if(ox>=x0-need&&ox<=x1+need&&oy>=y0-need&&oy<=y1+need)obs.push([ox,oy]);}
  const clear=(cx,cy)=>{let m=Infinity;const g={ax:A.x,ay:A.y,bx,by,cx,cy};for(let t=0.08;t<0.93;t+=0.06){const [px,py]=qpt(g,t);for(const [ox,oy] of obs){const d=Math.hypot(px-ox,py-oy);if(d<m)m=d;}}return m;};
  let best=null,bs=-Infinity;
  for(const off of cand){const cx=mx+nx*off,cy=my+ny*off,c=clear(cx,cy);if(c>=need){best=[cx,cy];break;}const sc=Math.min(c,need)-Math.abs(off)*0.35;if(sc>bs){bs=sc;best=[cx,cy];}}
  const g={ax:A.x,ay:A.y,bx,by,cx:best[0],cy:best[1],len};GEO.set(key,g);return g;}
const qpt=(g,t)=>[(1-t)*(1-t)*g.ax+2*(1-t)*t*g.cx+t*t*g.bx,(1-t)*(1-t)*g.ay+2*(1-t)*t*g.cy+t*t*g.by];
const utilCol=u=>u<=0.001?'#AFC0D6':u<0.65?'#22C47A':u<0.9?'#FFAA1F':'#FF4D5E';
// How many separate paths (trenches or cables) join this tube's two cities.
const arPaths=l=>new Set(pairLinks(l.a,l.b).map(gKey)).size;
const AR_PILLS=[]; // filled while the links are drawn, painted after the cities
