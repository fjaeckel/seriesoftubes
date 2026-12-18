/* ---------- Rival ISPs on the map (60-features/38-rival-isps.js, 38-rival-moves.js) ----------
   You watch the rivals grow: each rival's links (rvNet()) are thin lines in its colour (RV_COL), under your tubes and
   beside them on a shared route: its own fiber solid, its leased waves dashed, subsea along the cable it rides, a link
   still being built dotted and fainter. One you saw being built pulses once when it lights up. A copy of one of your
   routes carries a small © close in. Its POPs are coloured dots beside the city (rvBadge, 93-ui/57-rival-isps.js).
   Zoomed out only lit links show, thinner. Settings › Show rival networks hides it all.
   What to draw is worked out once a day, or when a rival's links or footprint change (RVL; the geometry is kept in
   GEO), so a frame only projects the lines (2D) or makes one draw per world copy (the card, from a buffer built once
   per RVL). Nothing at all without the modifier. */
const RVL={S:null,day:-1,n:-1,L:[],grp:[],box:null,bld:new Set(),pulse:[],ping:[],gl:null,glN:0,glLive:0,glFor:null,vao:null};
const rvlOn=()=>!!S&&!!S.rv&&!pzOn()&&rvOn()&&pref('rvNet');
// How a rival's line looks: w its width (CSS px, before the zoom), dash (LDASH), a its opacity.
const rvlStyle=o=>({w:o.k==='sub'?3:2.8,dash:!o.live?2:o.k==='lit'?6:0,a:o.live?0.95:0.65});
/* A rival's line between a and b: beside the line your first link there takes (the same curve, or the shortest cable
   for subsea), pushed a little to one side per rival, so a copy reads as a parallel route and never as your own. */
function rvlGeom(a,b,k,w){const key='rvg|'+a+'|'+b+'|'+k+'|'+w;let g=GEO.get(key);if(g)return g;const off=-(2.5+2*w);let pts=null;
  if(k==='sub'){const c0=cablesFor(a,b).slice().sort((x,y)=>x.km-y.km)[0],cp=c0&&cablePair(c0.cid,a,b);if(cp)pts=besideLine(cp.pts,off);
    // No cable there: a sea route already surveyed for your own cable (never surveyed here: that is slow), else a curve.
    else{const r=SEA_NAV.routes.get(seaKey(a,b));if(r&&r[0])pts=besideLine(seaMapPoints(a<b?r[0].pts:r[0].pts.slice().reverse(),a,b),off);}}
  if(!pts){const q=bezGeom({id:'rv:'+(a<b?a+'|'+b:b+'|'+a),a,b},0),s=[];for(let j=0;j<=20;j++)s.push(qpt(q,j/20));pts=besideLine(s,off);}
  const cum=[0];let L=0;for(let j=1;j<pts.length;j++){L+=Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1]);cum.push(L);}for(let j=0;j<cum.length;j++)cum[j]/=L||1;
  g={pts,cum,len:L,bb:ptsBox(pts),cp:null};GEO.set(key,g);return g;}
// The lines to draw (null: none), rebuilt when the day, the game or a rival's network changes.
function rvlGet(){if(!rvlOn())return null;let n=S.links.length;for(const x of S.rv.r)n=(n*131+(x.out?1:2)+x.l.length*7+x.cities.length*1031)%1e9;
  if(RVL.S===S&&RVL.day===S.day&&RVL.n===n)return RVL;
  if(RVL.S!==S){RVL.bld=new Set();RVL.pulse.length=0;RVL.ping.length=0;}
  const L=[],mine=new Set(S.links.map(l=>l.a<l.b?l.a+'|'+l.b:l.b+'|'+l.a));let x0=0,x1=W;
  for(const o of rvNet()){const id=o.w+'|'+o.a+'|'+o.b,g=rvlGeom(o.a,o.b,o.k,o.w);L.push({...o,id,g,col:RV_COL[o.key]||'#8A91A8',mine:mine.has(o.a<o.b?o.a+'|'+o.b:o.b+'|'+o.a)});
    if(g.bb[0]<x0)x0=g.bb[0];if(g.bb[2]>x1)x1=g.bb[2];
    // Seen being built and lit now: one pulse (a few at most at once).
    if(!o.live)RVL.bld.add(id);else if(RVL.bld.delete(id)&&RVL.S===S&&RVL.pulse.length<6)RVL.pulse.push({o:L[L.length-1],t:-1});}
  // Live lines first: zoomed out, the card draws only those.
  L.sort((a,b)=>(b.live?1:0)-(a.live?1:0));
  // The 2D map strokes the lines by look.
  const G=new Map();for(const o of L){const s=rvlStyle(o),k=o.col+'|'+s.dash+'|'+s.w+'|'+s.a;let g=G.get(k);if(!g)G.set(k,g={col:o.col,s,live:o.live,L:[]});g.L.push(o);}
  Object.assign(RVL,{S,day:S.day,n,L,grp:[...G.values()],box:[x0,x1],gl:null});return RVL;}
// For the tests and the tap: the lines as the layer has them now ([] without rivals or with the layer off).
const rvMapLines=()=>{const M=rvlGet();return M?M.L:[];};
// The card's buffer: per live line a casing (dark under solid lines, light under dashes, so the gaps read on land and
// sea) and the colour, live lines first (glLive instances).
function rvlGlBuild(M){const A=[],ink=glColor('#1E2640'),seg=(g,w,dash,c,a)=>{const s0=A.length/LINE_STRIDE;for(let j=0;j+1<g.pts.length;j++)glSeg(A,g.pts[j],g.pts[j+1],g.cum[j]*g.len,w,dash,LINE_ROUND,[c[0],c[1],c[2],a]);glJoin(A,s0,A.length/LINE_STRIDE,false);};
  const lt=glColor('#FFFFFF');let live=0;for(const o of M.L){const s=rvlStyle(o);if(o.live)s.dash?seg(o.g,5,0,lt,0.6):seg(o.g,5,0,ink,0.4);seg(o.g,s.w,s.dash,glColor(o.col),s.a);if(o.live)live=A.length/LINE_STRIDE;}
  const F=new Float32Array(A),gl=GLX.gl;if(!M.vao||M.glFor!==GLX.lv)M.vao=glVao(gl,[4,4,4,4]);
  gl.bindBuffer(gl.ARRAY_BUFFER,M.vao.b);gl.bufferData(gl.ARRAY_BUFFER,F,gl.DYNAMIC_DRAW);Object.assign(M,{glN:F.length/LINE_STRIDE,glLive:live,gl:M.L,glFor:GLX.lv});}
let RX=new Float64Array(64),RY=new Float64Array(64);
// Projects a line for world copy k into RX/RY: false when it is off screen.
function rvlProj(g,k){const b=g.bb,z=cam.z;if((b[2]+k*W-cam.x)*z+CW/2<-20||(b[0]+k*W-cam.x)*z+CW/2>CW+20||(b[3]-cam.y)*z+CH/2<-20||(b[1]-cam.y)*z+CH/2>CH+20)return false;
  const n=g.pts.length;if(RX.length<n){RX=new Float64Array(n*2);RY=new Float64Array(n*2);}
  for(let i=0;i<n;i++){const p=g.pts[i];RX[i]=(p[0]+k*W-cam.x)*z+CW/2;RY[i]=(p[1]-cam.y)*z+CH/2;}return true;}
/* Adds the projected line to a path, only the parts on screen: zoomed in, a long line runs far off screen, and the
   canvas would dash and stroke all of it. */
function rvlAdd(path,n){let on=false;for(let i=1;i<n;i++){const x0=RX[i-1],y0=RY[i-1],x1=RX[i],y1=RY[i];
  if(Math.max(x0,x1)<-20||Math.min(x0,x1)>CW+20||Math.max(y0,y1)<-20||Math.min(y0,y1)>CH+20){on=false;continue;}
  if(!on){path.moveTo(x0,y0);on=true;}path.lineTo(x1,y1);}}
function rvlPath(n){ctx.beginPath();rvlAdd(ctx,n);}
/* The lines, under your tubes (drawFrame() calls this before them): on the card one draw per world copy, behind the
   tubes' depth; in 2D one path per look, stroked for its casing and its colour. Then the © of copies (close in) and the pulses. */
function rvlDraw(G,sc,far,now){const M=rvlGet();if(!M||!M.L.length){if(M&&RVL.ping.length)rvlPulse(spanKs([0,W]),sc,now);return;}const wm=sc*(far?0.6:1),ks=spanKs(M.box);
  if(G){try{const gl=GLX.gl,P=GLX.line;if(M.gl!==M.L||M.glFor!==GLX.lv)rvlGlBuild(M);const n=far?M.glLive:M.glN;
      if(n){gl.useProgram(P.p);gl.bindVertexArray(M.vao.v);gl.uniform1i(P.u.uPass,LP.plain);gl.uniform1f(P.u.uBusy,0);
        gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(false);
        for(const k of ks){glSet(gl,P,k,wm);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);}
        gl.depthMask(true);gl.bindVertexArray(null);}}catch(e){throw glErr(e);}}
  else{ctx.lineCap='round';ctx.lineJoin='round';
    // One path per look (a rival's colour, kind and state): the casings first, then the colours, a few strokes a frame.
    // The casings in two strokes (dark under the solid lines, light under the dashed ones), built with the lines' paths;
    // none zoomed out, where the lines are thin and a phone pays most for them.
    const P=[],cs=[null,null];for(const grp of M.grp){if(far&&!grp.live)continue;let path=null;const ci=grp.s.dash?1:0;
      for(const o of grp.L)for(const k of ks){if(!rvlProj(o.g,k))continue;if(!path)path=new Path2D();const n=o.g.pts.length;rvlAdd(path,n);if(grp.live&&!far)rvlAdd(cs[ci]||(cs[ci]=new Path2D()),n);}
      if(path)P.push([grp,path]);}
    ctx.setLineDash([]);ctx.lineWidth=5*wm;cs.forEach((c,i)=>{if(!c)return;ctx.globalAlpha=i?0.6:0.4;ctx.strokeStyle=i?'#FFFFFF':'#1E2640';ctx.stroke(c);});
    for(const [grp,path] of P){ctx.setLineDash(LDASH[grp.s.dash]);ctx.globalAlpha=grp.s.a;ctx.strokeStyle=grp.col;ctx.lineWidth=grp.s.w*wm;ctx.stroke(path);}
    ctx.setLineDash([]);ctx.globalAlpha=1;}
  // A copy of your route (while it is still yours): a small © on it, a third of the way along (your own label sits at the middle).
  if(!far&&cam.z>=0.9){const s=Math.min(1.3,sc);for(const o of M.L){if(!o.c||!o.mine)continue;const g=o.g,m=g.cp||(g.cp=polyAt(g.pts,g.cum,0.36));
    for(const k of ks){const x=(m[0]+k*W-cam.x)*cam.z+CW/2,y=(m[1]-cam.y)*cam.z+CH/2;if(x<-10||x>CW+10||y<-10||y>CH+10)continue;
      stamp('rvcp|'+o.col,18,18,9,9,s,x,y,g=>{g.fillStyle='#fff';g.strokeStyle=o.col;g.lineWidth=2;g.beginPath();g.arc(0,0,6,0,7);g.fill();g.stroke();
        g.strokeStyle='#1E2640';g.lineWidth=1.5;g.beginPath();g.arc(0,0,2.8,0.8,5.5);g.stroke();});}}}
  rvlPulse(ks,sc,now);}
// A link that lights up: its line flashes wide in the rival's colour and fades, once (1.6 s), unless animations are off.
// A rival's new POP: a ring in its colour pings out from the city, once (1.4 s).
function rvlPulse(ks,sc,now){const P=RVL.pulse,Q=RVL.ping;if(!P.length&&!Q.length)return;if(!animOn()){P.length=0;Q.length=0;return;}ctx.lineCap='round';ctx.lineJoin='round';
  for(let i=Q.length-1;i>=0;i--){const p=Q[i],C=CITY[p.c];if(p.t<0)p.t=now;const a=(now-p.t)/1400;if(!C||a>=1||a<0){Q.splice(i,1);continue;}
    for(const k of ks){const x=(C.x+k*W-cam.x)*cam.z+CW/2,y=(C.y-cam.y)*cam.z+CH/2;if(x<-40||x>CW+40||y<-40||y>CH+40)continue;
      ctx.globalAlpha=0.9*(1-a);ctx.strokeStyle=p.col;ctx.lineWidth=3*sc*(1-a)+1;ctx.beginPath();ctx.arc(x,y,(6+26*a)*sc,0,7);ctx.stroke();}}
  for(let i=P.length-1;i>=0;i--){const p=P[i];if(p.t<0)p.t=now;const a=(now-p.t)/1600;if(a>=1||a<0){P.splice(i,1);continue;}const g=p.o.g,n=g.pts.length;
    for(const k of ks){if(!rvlProj(g,k))continue;rvlPath(n);ctx.globalAlpha=0.85*(1-a)*(1-a);ctx.strokeStyle=p.o.col;ctx.lineWidth=(2+9*a)*sc;ctx.stroke();}}
  ctx.globalAlpha=1;}
// The rival line under a tap (x,y in client px), within tol px (more for a finger than a mouse), or null. Lit lines only when zoomed out, as drawn.
function rvlHit(cx,cy,tol=8){const M=RVL.S===S&&rvlOn()?RVL:null;if(!M||!M.L.length)return null;const r=cv.getBoundingClientRect(),x=cx-r.left,y=cy-r.top,far=lodFar();let best=null,bd=tol;
  for(const k of spanKs(M.box))for(const o of M.L){if(far&&!o.live||!rvlProj(o.g,k))continue;for(let i=1;i<o.g.pts.length;i++){const d=segDist(x,y,[RX[i-1],RY[i-1]],[RX[i],RY[i]]);if(d<bd){bd=d;best=o;}}}
  return best;}
const RVL_KIND={df:N_('rivals_map.k_df'),lit:N_('rivals_map.k_lit'),sub:N_('rivals_map.k_sub')};
// Tapping a rival's line says whose it is and what, with a way to the scoreboard on that rival.
function rvlTap(o){sfx('click');const v={rival:esc(rvName(o.w)),a:esc(CITY[o.a].name),b:esc(CITY[o.b].name)},x=S.rv.r[o.w],L=x&&x.l.find(y=>y.a===o.a&&y.b===o.b);
  const kind=tr(RVL_KIND[o.k]||RVL_KIND.df),st=o.live?tr('rivals_map.lit'):tr('rivals_map.building',{date:dateStr(L?L.d:S.day)});
  const f=o.mine&&o.live?rvRtF(o.a,o.b):1;
  toast(`${rvIcon(o.w)} ${tr('rivals_map.tap',v)}<br>${kind} · ${st}${o.c?'<br>'+tr('rivals_map.copy'):''}${f<0.995?'<br>📉 '+tr('rivals_map.yours_cheaper',{p:pct(1-f)}):''}`,'',[{l:tr('rivals_ui.board'),act:'rvOpen',args:{w:o.w}}]);}
