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
// One link, or none (orbit and backhaul edges): the edge's own latency.
function l2Take(LK,e,a){if(!e.links||e.links.length<2)return e.lat;
  let P=LK.get(e);if(!P){P=l2Links(e);LK.set(e,P);}
  let left=a,lat=0;for(const x of P){if(left<=1e-9)break;const t=Math.min(left,x.c-x.put);if(!(t>1e-9))continue;x.put+=t;left-=t;lat=Math.max(lat,x.lat);}
  return left>1e-6?Math.max(...P.map(x=>x.lat)):lat||P[0].lat;}
// C: [{b, parts: [[path, Gbps, te]…], lat0: the latency of a circuit TE found no room for, noPath}] in customer order.
// The sums go in the order each router always added them up, so a circuit on single links gets the very same number.
// Returns edge → its links with what circuits put on each.
function l2Place(C,R2){const LK=new Map(),ord=C.slice().sort((x,y)=>{const p=l2Budget(x.b),q=l2Budget(y.b);return p<q?-1:p>q?1:0;});
  for(const c of ord){if(c.noPath){R2.l2lat[c.b.id]=Infinity;continue;}let m=c.lat0;
    for(const [path,a,te] of c.parts){let t=0;if(te)for(const e of path)t+=l2Take(LK,e,a)+0.05;else{for(const e of path)t+=l2Take(LK,e,a);t+=path.length*0.05;}m=Math.max(m,t);}
    R2.l2lat[c.b.id]=m;}
  return LK;}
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
