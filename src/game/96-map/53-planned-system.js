/* The cable system being planned (95-modals/83-sys-planner.js) on the map: a pink dashed line on a white bed, unlike any
   tube, its landings numbered in trunk order (a branch's number is white), its branching units, and, while the planner
   is the panel in front, a soft pad under the cities that can still join. All of it is worked out when the planner is
   drawn (spModel()); a frame only draws. */
// The plan as the map shows it, or null while none is planned.
let SPM=null;
const spSet=m=>{SPM=m;FRAME.length=0;};
// A plan is on the map; its planner waits behind a phone's list or the War Room; and the planner is the panel in front,
// so taps on the map pick its cities (85-plan-picks.js).
const spOn=()=>!!SPM&&SPM.s===S&&!pzOn(),spWait=()=>isPhone()&&!!UI.leftOpen||!!UI.wrOpen&&wrActive();
const spPick=()=>spOn()&&!!UI.sel&&UI.sel.type==='plan'&&!spWait();
// The planner steps aside for what covers it, and is back once nothing stands in front of it: whether that changed the panel.
function spTurn(){if(!spOn()||UI.sel&&UI.sel.type!=='plan')return false;const was=!!UI.sel,wait=spWait();if(was===wait)UI.sel=wait?null:{type:'plan'};return was===wait;}
const spStop=c=>spOn()&&SPM.n.has(c);
// q: the plan's quote. {s: the game it belongs to, n: landing -> {i: its number, br}, add: the cities that can join, G:
// [{pts, br: a leg, est: no survey yet}], bus: [{x,y,stub}], xs: the lines' x span, A: the lines for the card}.
function spModel(q){const P=UI.sp,L=P.lands,n=new Map(L.map((c,i)=>[c,{i:i+1,br:i>0&&i<L.length-1&&P.br.includes(c)}]));
  const add=new Set(L.length<OWNSYS_MAX?CITIES.filter(c=>!n.has(c.id)&&spOk(c.id)).map(c=>c.id):[]);let G=[],bus=[];
  if(L.length>1){const g=q.segs.length?q:sysGeom(sysPlan(P));
    if(g.segs&&g.segs.length){G=g.segs.map(s=>({pts:seaMapPoints(s.pts,s.a,s.b),br:!!s.l,est:false}));bus=g.bus.map(b=>{const p=proj(b.p[0],b.p[1]);return {x:p[0],y:p[1],stub:!b.c};});}
    else ({G,bus}=spGuess(P));}
  let a=0,b=W;for(const g of G)for(const p of g.pts){if(p[0]<a)a=p[0];if(p[0]>b)b=p[0];}
  return {s:S,n,add,G,bus,xs:[a,b],A:null};}
// Without the whole survey (still out, or a plan that cannot be laid as it is): each stretch along the survey it has,
// else straight across, and every branch from the nearest point of its stretch.
function spGuess(P){const L=P.lands,n=L.length,G=[],bus=[],T=[];seaSync();
  const line=(A,B)=>{const dx=wrapDx(A[0],B[0]),out=[];for(let j=0;j<=24;j++)out.push([A[0]+dx*j/24,A[1]+(B[1]-A[1])*j/24]);return out;},xy=c=>[CITY[c].x,CITY[c].y];
  const off=(pts,c,stub)=>{const [x,y]=xy(c);let bi=0,bd=Infinity;for(let j=1;j<pts.length-1;j++){const d=Math.hypot(wrapDx(pts[j][0],x),pts[j][1]-y);if(d<bd){bd=d;bi=j;}}const p=pts[bi];bus.push({x:p[0],y:p[1],stub});if(!stub)G.push({pts:line(p,[x,y]),br:true,est:true});};
  const an=L.map((c,i)=>i).filter(i=>i===0||i===n-1||!P.br.includes(L[i]));
  for(let j=0;j+1<an.length;j++){const a=L[an[j]],b=L[an[j+1]],r=(SEA_NAV.routes.get(seaKey(a,b))||[]).length?seaRoutes(a,b)[0]:null,pts=r?seaMapPoints(r.pts,a,b):line(xy(a),xy(b));
    G.push({pts,br:false,est:!r});T.push(...pts);for(let k=an[j]+1;k<an[j+1];k++)off(pts,L[k],false);}
  for(const c of P.stubs)if(isCity(c))off(T,c,true);return {G,bus};}
const SPM_PINK='#FF4F9A',spDash=g=>g.br?4:3,spW=g=>g.br?3.2:4.5;
// The lines under the cities, on the card (G) or the 2D canvas, then the branching units (hollow: a spare one).
function spDrawLines(G){if(!spOn())return;const ks=spanKs(SPM.xs);
  if(SPM.G.length){if(G)try{spGl(ks);}catch(e){throw glErr(e);}
    else{ctx.lineCap='round';ctx.lineJoin='round';for(const bed of [true,false])for(const g of SPM.G){ctx.globalAlpha=g.est?0.5:1;ctx.strokeStyle=bed?'#FFFFFF':SPM_PINK;ctx.lineWidth=spW(g)+(bed?5:0);ctx.setLineDash(bed?[]:LDASH[spDash(g)]);
      for(const k of ks){ctx.beginPath();for(let i=0;i<g.pts.length;i++){const q=toS(g.pts[i][0],g.pts[i][1],k);i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]);}ctx.stroke();}}
      ctx.setLineDash([]);ctx.globalAlpha=1;}}
  for(const u of SPM.bus)for(const k of ks){const [x,y]=toS(u.x,u.y,k);if(x<-10||x>CW+10||y<-10||y>CH+10)continue;
    stamp('spbu|'+(u.stub?1:0),20,20,10,10,1,x,y,g=>{g.beginPath();buPath(g,[0,0],7);g.fillStyle=u.stub?'#FFFFFF':SPM_PINK;g.strokeStyle=u.stub?SPM_PINK:'#1E2640';g.lineWidth=u.stub?2.6:1.8;g.fill();g.stroke();});}}
// The same lines as plain ones on the card (58-webgl-links.js), in the drag preview's buffer: sent once per plan, and
// again after a link was dragged out (glDrag()). A solid bed's pieces overlap: joined, a dark dot shows at each seam.
function spGl(ks){const gl=GLX.gl,v=GLX.dv,pink=glColor(SPM_PINK),bed=glColor('#FFFFFF');
  if(!SPM.A){let i=0;SPM.A=new Float32Array(SPM.G.reduce((k,g)=>k+g.pts.length-1,0)*2*LINE_STRIDE);
    for(const top of [false,true])for(const g of SPM.G){const s0=i;let cum=0;for(let j=0;j+1<g.pts.length;j++){const p=g.pts[j],q=g.pts[j+1];
      glSegAt(SPM.A,i++,p[0],p[1],q[0],q[1],cum,spW(g)+(top?0:5),top?spDash(g):0,LINE_ROUND,g.est?0.5:1,top?pink:bed);cum+=Math.hypot(q[0]-p[0],q[1]-p[1]);}if(top||g.est)glJoin(SPM.A,s0,i,false);}}
  if(v.sp!==SPM.A){gl.bindBuffer(gl.ARRAY_BUFFER,v.b);gl.bufferData(gl.ARRAY_BUFFER,SPM.A,gl.DYNAMIC_DRAW);v.sp=SPM.A;}
  gl.disable(gl.DEPTH_TEST);glLines(gl,v.v,SPM.A.length/LINE_STRIDE,ks);gl.bindVertexArray(null);}
// Where a city can still join: a pad under it. Far out only the bigger cities have one, and a city that is only a dot
// for want of room has none until you zoom in, so a crowded coast stays quiet; the one pointed at always shows.
function spDrawPads(vis,sc,far){if(!spPick())return;const T=cam.z<0.5?3:2;
  for(const v of vis){const c=v.C.id;if(!SPM.add.has(c))continue;const hov=UI.hover===c,t=cTier(c);if(!hov&&(far?t<T:v.dem))continue;
    if(far){stamp('spadf|'+t+(hov?1:0),32,32,16,16,1,v.sx,v.sy,g=>{g.beginPath();g.arc(0,0,FAR_R[t]+(hov?6:3.5),0,7);g.fillStyle='rgba(255,79,154,.3)';g.strokeStyle=SPM_PINK;g.lineWidth=1.6;g.fill();g.stroke();});continue;}
    const w=(S.pops[c]?24:SKY_W[t]/2*CSC[t]+9);
    stamp('spad|'+Math.round(w)+(hov?1:0),90,40,45,20,sc,v.sx,v.sy+7*sc,g=>{g.beginPath();g.ellipse(0,0,w,w*0.38,0,0,7);g.fillStyle=hov?'rgba(255,79,154,.6)':'rgba(255,79,154,.28)';g.strokeStyle=SPM_PINK;g.lineWidth=hov?2.6:1.8;g.fill();g.stroke();},true);}}
// The landings' numbers, beside their cities and over everything on them.
function spDrawNums(vis,sc,far){if(!spOn())return;
  for(const v of vis){const o=SPM.n.get(v.C.id);if(!o)continue;const p=S.pops[v.C.id],x=far?v.sx-13:v.sx-((p?20:SKY_W[cTier(v.C.id)]/2)+9)*sc,y=far?v.sy-9:v.sy-9*sc;
    stamp('spn|'+o.i+(o.br?'b':''),26,26,13,13,1,x,y,g=>{g.beginPath();g.arc(0,0,10,0,7);g.fillStyle=o.br?'#FFFFFF':SPM_PINK;g.strokeStyle='#1E2640';g.lineWidth=2.2;g.fill();g.stroke();
      g.fillStyle=o.br?'#D6246F':'#FFFFFF';g.font='800 13px "Baloo 2", sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(String(o.i),0,1);});}}
