/* ---------- Cache boxes upgraded in place (#373) ----------
   A box is undersized when the POP's routers now take a bigger one than it is (cacheBox(): 400G behind 400G or faster
   router ports). An upgrade keeps the box (its network, building and id) and makes it the size a new box would be,
   paying the difference in rent, on the same rules as a new box: it needs the router ports the bigger box takes. */
const cacheSmall=x=>!!S.pops[x.city]&&cacheG(x)<cacheG(cacheBox(x.city));
const cacheUpMo=xs=>xs.reduce((a,x)=>a+cacheMo(cacheBox(x.city))-cacheMo(x),0);
// Router ports the boxes xs (all at city c) would take on top of today's, once upgraded.
function cacheUpPorts(c,xs){const up=new Set(xs),n={a:0,b:0},b=cacheBox(c);for(const x of cachesAt(c))n[x.site==='b'?'b':'a']+=cacheG(up.has(x)?b:x);return cachePortsOf(c,n)-cachePorts(c);}
// The undersized boxes at c that fit the free router ports, in their order: a city with too few ports gets what fits.
function cacheUpFit(c,xs){const free=portsMax(c)-portsUsed(c)+1e-9;let k=xs.length;while(k>0&&cacheUpPorts(c,xs.slice(0,k))>free)k--;return xs.slice(0,k);}
const cacheUpSet=xs=>{for(const x of xs){const b=cacheBox(x.city);if(b.g)x.g=b.g;else delete x.g;}};
/* Every undersized box on the network: [{city, ids, mo}] for what fits, cities where none fit (full), the boxes and
   the rent they add in all, and a key of the ids, so a confirmation upgrades exactly the list it showed. */
function cacheUpAll(){const by=new Map();for(const x of S.caches)if(cacheSmall(x)){const a=by.get(x.city);if(a)a.push(x);else by.set(x.city,[x]);}
  const list=[],full=[];let n=0,mo=0;
  for(const c of [...by.keys()].sort((a,b)=>CITY[a].name.localeCompare(CITY[b].name))){const xs=cacheUpFit(c,by.get(c));
    if(xs.length<by.get(c).length)full.push(c);if(!xs.length)continue;const m=cacheUpMo(xs);list.push({city:c,ids:xs.map(x=>x.id),n:xs.length,mo:m});n+=xs.length;mo+=m;}
  return {list,full,n,mo,key:list.map(x=>x.ids.join(',')).join(';')};}
