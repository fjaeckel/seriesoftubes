/* Ports are finite. Every transit, IX, PNI, fabric and cache port, every wave and every fibre channel
   takes a router port, except a channel sold whole as managed waves (mwChans()). 10G ports ride a breakout cable, four to a port. */
const PORT_SLOT=i=>i===0?0.25:1;
// Cache boxes sit behind an aggregation switch: one router port carries as many 100G boxes as its speed holds
// (a 3.2T port takes 32), per site (#252).
const portG=g=>{const s=RG[g].pn;return parseFloat(s)*(s.endsWith('T')?1000:1);};
const cachePerPort=(c,g)=>{const p=S.pops[c];return p?Math.max(1,Math.floor(portG(g===undefined?(p.rgen||0):g)/CACHE_CAP)):1;};
// Boxes come in 100G and, behind 400G or faster router ports, 400G: cheaper per Gbps.
const cacheG=x=>x.g===CACHE_BIG?CACHE_BIG:CACHE_CAP,cacheMo=x=>x.g===CACHE_BIG?CACHE_BIG_MO:CACHE_MO,cachesMo=()=>S.caches.reduce((a,x)=>a+cacheMo(x),0);
const cacheBox=c=>{const p=S.pops[c];return p&&portG(p.rgen||0)>=CACHE_BIG?{g:CACHE_BIG}:{};};
/* Cache boxes by city (#534): a big network racks tens of thousands, and asking about one POP's ports must not walk
   them all. Boxes only ever join with push() and leave with filter() (a new array), and never move city, so the index
   is rebuilt when the array or its length changes; it holds the boxes themselves, so a site or size changed in place
   counts as it is. */
const CBY={a:null,n:-1,m:null};
function cachesAt(c){const A=S.caches;if(CBY.a!==A||CBY.n!==A.length){const m=new Map();for(const x of A){const b=m.get(x.city);if(b)b.push(x);else m.set(x.city,[x]);}CBY.a=A;CBY.n=A.length;CBY.m=m;}
  return CBY.m.get(c)||[];}
function cachePorts(c,extra=[],g){const n={a:0,b:0,c:0,d:0};for(const x of cachesAt(c))n[x.site||'a']+=cacheG(x);for(const x of extra)n[x.site||'a']+=cacheG(x);
  return cachePortsOf(c,n,g);}
// n: the Gbps of boxes per site.
function cachePortsOf(c,n,g){const p=S.pops[c],k=p?portG(g===undefined?(p.rgen||0):g):CACHE_CAP;return Math.ceil(n.a/k-1e-9)+Math.ceil(n.b/k-1e-9)+Math.ceil(n.c/k-1e-9)+Math.ceil(n.d/k-1e-9);}
const cachePortsAdd=(c,adds)=>cachePorts(c,adds)-cachePorts(c);
/* A dark fiber channel takes as many router ports at each end as the optic's speed needs (#256): a pluggable sits
   in one port, but a 1.6T transponder shelf hands off to an 800G router as two 800G clients.
   Real optics (optRw(), given the fiber l): a pluggable is the port, and a transponder hands over what it runs at,
   less sold: the Gbps of its channel sold as managed waves (on rented spectrum, a noisy neighbour's slower mode). */
const chPorts=(o,c,g,l,sold=0)=>{const p=S.pops[c];if(!p||!OPT[o])return 1;const k=portG(g===undefined?(p.rgen||0):g);
  if(l&&optRw())return OPT[o].sys!=='roadm'?1:Math.max(sold?0:1,Math.ceil(((l.kind==='spec'?rsOptG(o,l):optG(o,l))-sold)/k-1e-9));return Math.max(1,Math.ceil(OPT[o].g/k-1e-9));};
/* Managed waves sold on a fiber (mwG()) hand off to the buyer at the transponder, not on your router (#519): the channels
   they fill whole, biggest first, take no router ports. A channel only partly sold still feeds your router.
   Returns optic -> channels sold whole. Real optics: waves ride transponders only (a pluggable sold in an old save keeps
   its port), and m.part = {o, g} is the channel partly sold and its Gbps sold. */
function mwChans(l){let w=mwG(l);const n=new Map(),m=new Map(),rw=optRw();if(!w)return m;for(const o of l.ch||[])if(!rw||OPT[o]&&OPT[o].sys==='roadm')n.set(o,(n.get(o)||0)+1);
  const os=[...n.keys()].sort((a,b)=>optG(b,l)-optG(a,l));
  for(const o of os){const x=optG(o,l);if(x<=0)continue;const k=Math.min(n.get(o),Math.floor(w/x+1e-9));if(k>0){m.set(o,k);w-=k*x;}}
  if(rw&&w>1e-9){const o=os.find(o=>optG(o,l)>0&&n.get(o)>(m.get(o)||0));if(o)m.part={o,g:w};}
  return m;}
function portsUsed(c,g){return portsAt([c],g).get(c);}
/* The router ports in use at each of the cities cs, in one pass over the network: the intern sizes every POP each day,
   and a pass per POP was a pass over every link, PNI and cache box for each. Each city's count adds the same things in
   the same order as on its own. g: another router model at those cities (what would fit). */
function portsAt(cs,g){const u=new Map(),box=new Map();for(const c of cs){u.set(c,0);box.set(c,{a:0,b:0,c:0,d:0});}
  const add=(c,v)=>{const x=u.get(c);if(x!==undefined)u.set(c,x+v);};
  for(const l of S.links){if(l.kind==='vxc')continue;for(const c of l.a===l.b?[l.a]:[l.a,l.b]){if(!u.has(c))continue;
    if(l.kind!=='df'&&l.kind!=='spec'){add(c,1);continue;}for(const o of l.ch||[])add(c,chPorts(o,c,g,l));
    if(mwG(l)){const s=mwChans(l);for(const [o,k] of s)add(c,-k*chPorts(o,c,g,l));if(s.part)add(c,chPorts(s.part.o,c,g,l,s.part.g)-chPorts(s.part.o,c,g,l));}}}
  // A puzzle's content origin (t.pz) hands off on a port of its own: it takes none of yours.
  for(const t of S.transit)if(!t.pz)add(t.city,PORT_SLOT(t.tier)*(t.n||1));
  for(const x of S.pni)add(x.city,PORT_SLOT(x.tier)*(x.n||1));
  for(const c of u.keys()){for(const x of ixIdsIn(c))if(S.ixp[x]!==undefined&&!S.myIx[x])add(c,PORT_SLOT(S.ixp[x])*((S.ixn||{})[x]||1));
    if(myIxAt(c))add(c,1);}
  // A few cities ask the index; the intern's daily pass over every POP walks the boxes once.
  if(cs.length<=8)for(const [c,n] of box)for(const x of cachesAt(c))n[x.site||'a']+=cacheG(x);
  else for(const x of S.caches){const n=box.get(x.city);if(n)n[x.site||'a']+=cacheG(x);}
  for(const x of S.nni||[])add(x.city,PORT_SLOT(x.tier)*(x.n||1));
  // Wholesale: a transit customer's port (49-transit-sales.js).
  if(txOn())for(const b of txCusts())if(b.pt)add(b.city,txPortSlots(b.pt));
  for(const c of u.keys())add(c,cachePortsOf(c,box.get(c),g)+(lpOn()?lpPortsAt(c,g):0));
  return u;}
function portsMax(c,g,rt){const p=S.pops[c];if(!p)return 0;return RG[g===undefined?(p.rgen||0):g].ports*(rt||p.routers||1);}
// Whether add more ports fit at c, and what to say when they don't. u: the ports in use there, if known (portsAt).
const portRoom=(c,add,u)=>!S.pops[c]||add<=0||(u===undefined?portsUsed(c):u)+add<=portsMax(c)+1e-9;
const portFullTxt=c=>tr('ports.no_free_router_ports_in_city',{city:esc(CITY[c].name),u:fmtPorts(portsUsed(c)),m:portsMax(c)});
function portGate(c,add){if(portRoom(c,add))return true;toast(portFullTxt(c),'bad');sfx('err');return false;}
// Nothing depends on this POP yet: no broadband, nothing plugged in, no customer. Work here bothers nobody (#105).
const popIdle=c=>{const p=S.pops[c];return !!p&&!p.bb&&portsUsed(c)===0&&!S.biz.some(b=>b.city===c||b.city2===c||(b.sites||[]).includes(c));};
const fmtPorts=u=>Number.isInteger(u)?String(u):u.toFixed(2).replace(/0+$/,'');
function modelFits(c,g){const G=RG[g],p=S.pops[c];if(!p)return '';
  if(S.links.some(l=>(l.a===c||l.b===c)&&l.kind==='wave'&&l.tier>G.maxLT))return tr('ports.a_wave_here_is_faster_than',{pn:G.pn});
  if([...S.transit,...S.pni,...(S.nni||[])].some(t=>t.city===c&&!t.pz&&t.tier>G.maxP)||ixIdsIn(c).some(x=>S.ixp[x]!==undefined&&!S.myIx[x]&&S.ixp[x]>G.maxP)||txOn()&&txCusts().some(b=>b.city===c&&b.pt&&b.pt[0]>G.maxP))return tr('ports.a_port_here_is_bigger_than',{pn:G.pn});
  if(S.links.some(l=>(l.a===c||l.b===c)&&(l.kind==='df'||l.kind==='spec')&&(l.ch||[]).some(o=>OPT[o]&&OPT[o].rg>G.cls))||lpOn()&&(lpIx().ends.get(c)||[]).some(k=>OPT[k.x.o].rg>G.cls))return tr('ports.a_fibre_here_uses_optics_this');
  if(portsUsed(c,g)>portsMax(c,g))return tr('ports.you_use_u_ports_here_and',{u:fmtPorts(portsUsed(c,g)),r:p.routers||1,model:G.n,max:portsMax(c,g)});return '';}
