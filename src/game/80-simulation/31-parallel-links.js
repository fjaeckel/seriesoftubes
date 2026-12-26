/* ---------- circuits on parallel links (#539) ----------
   compute() merges the links between two cities into one edge: summed capacity, the fastest link's latency. That is
   right for how much gets through, not for how fast a circuit is: a 3.2T contract cannot ride a 10G wave. Low-latency
   wholesale runs on a chosen wave, not hashed over a bundle, so once compute() has decided how much each circuit carries
   (unchanged), l2Place() puts it on the edge's links, fastest first: latency contracts before everything else, the
   tightest budget first, then the rest in customer order. A circuit's latency on an edge is the slowest link it needed;
   two circuits never share the same room. What each link holds (put) also tells R.load where circuits really run.
   The links of an edge are kept in a Map, not on the edge: a property only some edges have would slow all routing. */
// The latency budget l2Place() sorts by: a latency contract's, or none.
const l2Budget=b=>b.latMax>0&&(b.reqs||[]).includes('lat')?b.latMax:Infinity;
// An edge's links in the order they fill: the lowest metric first, standby last (fillRanks()), the fastest first among equals.
const l2Links=e=>{const r=fillRanks(e.links,e.id);return e.links.map((l,i)=>({l,ord:r[i],lat:linkLat(l),c:capOf(l),put:0})).sort((x,y)=>x.ord-y.ord||x.lat-y.lat);};
// Up to a of a circuit on edge e, in that order: the latency of the slowest link used, which need not be the last one
// (metrics and standby go before speed).
// One link, or none (orbit and backhaul edges): the edge's own latency. T, when given, notes what went on which link.
function l2Take(LK,e,a,T){if(!e.links||e.links.length<2)return e.lat;
  let P=LK.get(e);if(!P){P=l2Links(e);LK.set(e,P);}
  let left=a,lat=0;for(const x of P){if(left<=1e-9)break;const t=Math.min(left,x.c-x.put);if(!(t>1e-9))continue;x.put+=t;left-=t;lat=Math.max(lat,x.lat);if(T)T.push([x,t]);}
  return left>1e-6?Math.max(...P.map(x=>x.lat)):lat||P[0].lat;}
// C: [{b, parts: [[path, Gbps, te, cities]…], lat0: the latency of a circuit TE found no room for, noPath}] in customer order.
// The sums go in the order each router always added them up, so a circuit on single links gets the very same number.
// Returns edge → its links with what circuits put on each. sby: some link is on standby, so l2Standby() may want T.
function l2Place(C,R2,sby){const LK=new Map(),ord=C.slice().sort((x,y)=>{const p=l2Budget(x.b),q=l2Budget(y.b);return p<q?-1:p>q?1:0;});
  for(const c of ord){if(c.noPath){R2.l2lat[c.b.id]=Infinity;continue;}let m=c.lat0;const T=c.T=sby&&l2Budget(c.b)<Infinity?[]:null;
    for(const [path,a,te] of c.parts){let t=0;if(te)for(const e of path)t+=l2Take(LK,e,a,T)+0.05;else{for(const e of path)t+=l2Take(LK,e,a,T);t+=path.length*0.05;}m=Math.max(m,t);}
    R2.l2lat[c.b.id]=m;}
  return LK;}
// The slowest link a Gbps need on the fastest ones with room (own: what the circuit gives back there); Infinity: no room.
function l2Fast(P,a,own,active){let left=a;for(const x of P.filter(x=>!active||!x.l.standby).sort((x,y)=>x.lat-y.lat)){left-=Math.max(0,x.c-x.put+(own.get(x)||0));if(left<=1e-6)return x.lat;}return Infinity;}
// A path within lim ms for a circuit that may ride standby links: at(e) gives an edge's latency on any link (ms) and on active
// ones only (act). Standby only where the limit needs it (sb), active links wherever there is time for them. Null: too slow.
function l2Mix(path,at,lim){let ms=path.reduce((s,e)=>s+at(e).ms+0.05,0);if(ms>lim)return null;
  const gain=e=>at(e).act-at(e).ms,sb=new Set();for(const e of path.slice().sort((x,y)=>gain(x)<gain(y)?-1:1)){const g=gain(e);if(ms+g<=lim)ms+=g;else sb.add(e);}
  return {ms,sb};}
/* Links on standby fill after all others (#122), but a circuit with a latency limit that is late or short may ride them.
   Once every circuit has its place, the tightest limit first, and only with room nobody else holds, so no other circuit
   is worse off (IP traffic, routed later, can be: it gets what circuits leave). It moves only if one path then carries all of it in time; if not, all stays as it was. On Lowest latency any
   path will do; metrics and pins choose the cities, so there only the links change.
   R2.l2sb: for each that moved, the Gbps it had by edge before (was) and has by link now (on). */
function l2Standby(C,LK,{R2,adj,edges,HAS,NRES,NN,nodeTake,carry,drop}){const PS=new Map();
  for(const c of C.filter(c=>c.T&&c.A&&!c.b.sites&&!(latOk(R2.l2lat[c.b.id],c.b.latMax)&&R2.l2[c.b.id]>=c.b.bw-1e-6)).sort((x,y)=>x.b.latMax-y.b.latMax)){
    const {b,parts}=c,bw=b.bw,lim=b.latMax+0.049,src=CIDX[c.A],dst=CIDX[c.B],ek='l2:'+b.id,fast=b.route==='fast'&&!(b.pin&&pinRoute(b.pin,edges));// lim: what shows as in time is (latOk())
    if(parts.some(p=>p[0].some(e=>e.w===Infinity))||(!fast&&(parts.length!==1||parts[0][1]<bw-1e-6)))continue;
    // What it holds and would give back, by edge, city and link.
    const own=new Map(),add=(k,a)=>own.set(k,(own.get(k)||0)+a),full=(k,room)=>room+(own.get(k)||0)<bw-1e-6;
    for(const [path,a,,ni] of parts){for(const e of path)add(e,a);for(const i of ni)add(i,a);}for(const [x,t] of c.T)add(x,t);
    // An edge's latency for all of it: on any link (ms), on active ones (act). Where all are on standby, they count as active.
    const M=new Map(),at=e=>{let m=M.get(e);if(m)return m;if(e.links.length<2)m={P:null,ms:e.lat,act:e.lat};
      else{const P=LK.get(e)||PS.get(e)||l2Links(e),ms=l2Fast(P,bw,own);PS.set(e,P);m={P,ms,act:e.scap>0&&e.scap<e.cap?l2Fast(P,bw,own,true):ms};}M.set(e,m);return m;};
    const r=!fast?{path:parts[0][0],ni:parts[0][3]}:HAS[src]&&full(src,NRES[src])?null:
      l2TePath(adj,src,dst,(v,e)=>e.w===Infinity||full(e,e.res)||(HAS[v]&&full(v,NRES[v])),Infinity,lim,true,e=>at(e).ms+0.05);
    const mix=r&&l2Mix(r.path,at,lim);if(!mix||!mix.sb.size)continue;
    const {ms:lat,sb}=mix,on=[],was={};let had=0;(R2.l2sb||(R2.l2sb={}))[b.id]={was,on};for(const [x,t] of c.T)x.put=Math.max(0,x.put-t);
    for(const [,a,,ni] of parts){had+=a;for(const i of ni)if(HAS[i])nodeTake(i,-a);}
    for(const e of new Set(parts.flatMap(p=>p[0]))){const a=was[e.id]=own.get(e);e.res+=a;e.ld=Math.max(0,e.ld-a);drop(e,ek,NN+1,dst,a);}
    for(const i of r.ni)if(HAS[i])nodeTake(i,bw);
    for(const e of r.path){e.res-=bw;e.ld+=bw;carry(e,ek,NN+1,dst,bw);const {P,ms,act}=at(e);if(!P)continue;LK.set(e,P);
      let left=bw;for(const x of P){if(sb.has(e)?x.lat>ms:x.lat>act||(x.l.standby&&act>ms))continue;const t=Math.min(left,x.c-x.put);if(t>1e-9){x.put+=t;left-=t;on.push([x.l.id,t]);}}}
    R2.l2[b.id]=bw;R2.l2lat[b.id]=lat;R2.egT.l2+=bw-had;
    // Marked te like Auto-TE's paths, so scenic routing never takes it for its own of yesterday.
    if(fast){R2.l2route[b.id+'>'+c.A+'>'+c.B]=[{keys:r.path.map(e=>e.id),ns:r.ni.map(i=>CITIES[i].id),share:1,te:true}];delete R2.l2split[b.id];}}}
// An edge with circuits on it, or with links on different metrics: circuits stay on the links l2Place() put them on, and
// the rest of its load fills the room they left, one metric after the other, by room among links on the same one.
function l2Loads(e,P,R2){let pc=0;for(const x of P)pc+=x.put;let left=Math.max(0,(e.ld||0)-pc);
  for(let i=0,j;i<P.length;i=j){let room=0;for(j=i;j<P.length&&P[j].ord===P[i].ord;j++)room+=P[j].c-P[j].put;
    const a=j<P.length?Math.min(left,room):left;left-=a;
    for(let n=i;n<j;n++){const x=P[n];R2.load[x.l.id]=x.put+(room>0?a*(x.c-x.put)/room:0);if(x.put>1e-9)R2.l2put[x.l.id]=x.put;}}}
// A wave the circuits l2Place() put on fill while its route still has room: a whole circuit rides one wave (#539), so it is
// full by design, and nothing is lost. Not congested: neither an upgrade nor another parallel link would change it.
function cktFull(l,at=0.9){const c=capOf(l),p=(R.l2put&&R.l2put[l.id])||0;if(!(c>0)||p<c*at-1e-6)return false;
  let ld=0,cp=0;for(const x of pairLinks(l.a,l.b)){if(x.kind==='vxc'||linkDown(x))continue;ld+=(R.load&&R.load[x.id])||0;cp+=capOf(x);}
  return cp>0&&ld<cp*at;}
