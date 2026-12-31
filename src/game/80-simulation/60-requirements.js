const GRACE_DAYS=60;
const REQS={
 lat:{only:true,l2:true,bonus:0,l:o=>tr('requirements.one_way_latency_within_max_ms',{max:o.latMax,best:(()=>{const v=latOf(o);return isFinite(v)?v.toFixed(1)+' ms':tr('common.no_path')})()}),ok:b=>latOk(latOf(b),b.latMax)},
 nni:{only:true,bonus:0,l:o=>tr('requirements.comes_in_over_fab_needs_your',{fab:FAB[o.prov]?FAB[o.prov].name:'?',city:CITY[o.city].name,bw:fmtG(o.bw)}),ok:b=>{const pt=nniPort(b.city,b.prov);return !!pt&&nniUsed(b.city,b.prov)+(S.biz.includes(b)?0:b.bw)<=nniCap(pt)+1e-9;}},
 diverse:{l:tr('requirements.two_paths_that_share_no_trench'),bonus:.25,l2:true,can:(b,s=S)=>diversityPossible(b.city,b.city2,s),ok:b=>R.div[b.id]!==undefined?!!R.div[b.id]:diversePaths(b.city,b.city2)},
 // Asked of every circuit offer the day brings (pathReqs()), never rolled at random.
 path:{only:true,l2:true,bonus:0,can:b=>!!(b.city2||b.sites),l:pathLabel,ok:b=>!pathLost(b).length},
 sharks:{l:tr('requirements.afraid_of_sharks_needs_a_path'),bonus:.2,l2:true,ok:b=>terrestrialPath(b.city,b.city2),can:b=>!!b.city2&&!isSub(b.city,b.city2)},
 nocog:{l:tr('requirements.refuses_cogentle_transit_anywhere_on'),bonus:.15,ok:()=>!S.transit.some(t=>t.net==='cog')},
 ipv6:{l:tr('requirements.ipv6_or_bust_you_must_peer'),bonus:.1,ok:()=>Object.keys(S.ixp).some(c=>ixSessions(c).has('drz'))||S.pni.some(p=>p.net==='drz'&&pniOn(p))},
 // A Hyperscaler sends NetChill nothing, so it gets neither a cache nor a PNI: its tenants never ask (#628).
 netchill:{l:tr('requirements.wants_netchill_on_net_a_cache'),bonus:.15,can:(b,s=S)=>!hsfIs(s),ok:()=>S.caches.some(c=>c.net==='nfx')||S.pni.some(p=>p.net==='nfx'&&pniOn(p))},
 gen:{l:tr('requirements.backup_generator_in_every_city_they'),bonus:.15,ok:b=>[b.city,b.city2].filter(Boolean).every(c=>S.pops[c]&&S.pops[c].gen)},
 routers:{l:tr('requirements.insists_on_two_routers_in_their'),bonus:.15,ok:b=>((S.pops[b.city]&&S.pops[b.city].routers)||1)>=2},
 local:{l:tr('requirements.local_breakout_transit_or_an_ix'),bonus:.2,ip:true,ok:b=>S.transit.some(t=>t.city===b.city)||hasIxAt(b.city)||(isTier1()&&S.pni.some(p=>p.city===b.city))},
 metro:{l:tr('requirements.two_data_centers_in_every_metro'),bonus:.2,only:true,ok:b=>[b.city,b.city2].filter(Boolean).every(c=>S.pops[c]&&S.pops[c].site2)},
 // Two providers or more (or no transit at all): any port from another provider than the first. The intern asks this for
  // every seller in every city it shops in, so it must not build a set of all transit each time.
  twoup:{l:tr('requirements.wants_two_different_transit'),bonus:.15,ip:true,ok:()=>{const T=S.transit;if(!T.length)return true;const n0=T[0].net;for(let i=1;i<T.length;i++)if(T[i].net!==n0)return true;return false;}},
 china:{l:tr('requirements.needs_low_loss_reach_into_china'),bonus:.3,ip:true,ok:()=>S.transit.some(premOn)||S.links.some(l=>l.premium)||S.pni.some(p=>NET[p.net].cn&&pniOn(p))},
 scrubbed:{l:tr('requirements.will_only_sign_with_a_network'),bonus:.15,ok:()=>hasScrub()},
 scrubnear:{l:tr('requirements.wants_a_scrubbing_center_on_its'),bonus:.15,ip:true,ok:b=>S.scrubs.some(x=>CITY[x.city].reg===CITY[b.city].reg)},
 // Levels 14 up: no busy metro may be known to take another city down with it (60-features/99-quality-levels.js).
 metros:{only:true,ip:true,bonus:0,l:tr('quality.req_metros'),ok:()=>qlSafe()},
 // The shark's orbit promise (99-pie-sales.js): a full sky, a crust at least PIE_PROMISE in orbit. Never on an ordinary offer.
 skyfull:{only:true,bonus:0,l:()=>tr('requirements.promised_a_full_sky',{p:pct(PIE_PROMISE)}),ok:()=>pieHubs().some(id=>pieCov(id)>=PIE_PROMISE)},
 puns:{l:tr('requirements.their_ceo_hates_puns_please_do'),bonus:.05,ok:()=>true},
 // A Tier 1 tender's (49-transit-policy.js): met while Tier 1 is held and through the cure after it is lost (amber then,
 // with the day it re-tenders). Never on an ordinary offer.
 tier1:{only:true,ip:true,bonus:0,l:()=>t1Cure()?tr('requirements.tier1_cure',{date:dateStr(S.tx.t1.l+T1B_CURE)}):tr('requirements.only_signs_with_a_tier_1'),ok:()=>t1Holds(),amb:()=>t1Cure()},
};
/* terrestrialPath() asked for many customers at once (the daily mood check, 10-day-tick.js): the islands the live land
   links make, worked out the first time one asks (TERR.m: city -> island), and two cities with a land path are two
   cities of one island. Walking the links is what costs (a dark fiber's capacity, every one of them), not the question.
   TERR names the game and the routing count it was made for: an action between two steps of the day changes a link
   only through after(), which routes, so the islands are worked out again; another game, and each question walks. */
let TERR=null;
const lpSub=l=>l.kind==='lp'?l.fs.some(f=>f.sub):l.sub;
function terrIslands(){const adj={};for(const l of lpHops())if(!lpSub(l)&&!linkDown(l)){(adj[l.a]=adj[l.a]||[]).push(l.b);(adj[l.b]=adj[l.b]||[]).push(l.a);}
  const m=new Map();let n=0;for(const c in adj){if(m.has(c))continue;const q=[c];m.set(c,n);for(let h=0;h<q.length;h++)for(const v of adj[q[h]])if(!m.has(v)){m.set(v,n);q.push(v);}n++;}return m;}
function terrestrialPath(a,b){if(TERR&&TERR.S===S){if(TERR.gen!==RW.gen||!TERR.m){TERR.gen=RW.gen;TERR.m=terrIslands();}
    if(a===b)return true;const A=TERR.m.get(a);return A!==undefined&&A===TERR.m.get(b);}const ls=lpHops().filter(l=>!lpSub(l)&&!linkDown(l));const adj={};for(const l of ls){(adj[l.a]=adj[l.a]||[]).push(l.b);(adj[l.b]=adj[l.b]||[]).push(l.a);}const seen=new Set([a]),q=[a];while(q.length){const u=q.shift();if(u===b)return true;for(const v of adj[u]||[])if(!seen.has(v)){seen.add(v);q.push(v);}}return false;}
const reqOk=b=>(b.reqs||[]).every(k=>REQS[k]&&REQS[k].ok(b));
// Some requirements only make sense for some customers: nobody can reach another continent without getting wet.
const reqCan=(k,b)=>!REQS[k].can||REQS[k].can(b);
function reqList(o){return (o.reqs||[]).map(k=>{const ok=REQS[k].ok(o),am=ok&&!!REQS[k].amb&&REQS[k].amb(o),lab=typeof REQS[k].l==='function'?REQS[k].l(o):REQS[k].l;return `<div class="meta"><b style="color:${am?'var(--warn)':ok?'var(--eye)':'var(--bad)'}">${am?'!':ok?'✓':'✗'}</b> ${esc(lab)}</div>${!ok&&k==='diverse'?divWhy(o):''}`;}).join('');}
/* diversePaths(): a shortest path by hops over the live links (and VXCs to remote cities), then another one that shares
   none of its risks. divGraph() numbers the cities and the risks and lists each city's links once, in list order, as
   disjointOn() reads them; divOn() asks it, so many pairs on one network (spots0(), opsDecomSafe()) share one graph. The
   second search skips the first path's risks rather than rebuilding the graph without them: the same lists in the same
   order, so the same answer. */
// What a link's traffic shares with others (65-cut-units.js): its trench, a whole flat cable, or on a branched cable
// each segment it runs over, so two legs of one cable clash only where they share glass; a VXC, its fabric.
const srlgsOf=l=>l.kind==='vxc'?['fab:'+l.prov]:linkUnits(l);
/* Risk numbers: one per risk; a link on several (a branched cable's legs) gets a number of its own that stands for
   the set, and mu[r] lists that set's risks (mu stays null while there is none, so the search keeps its fast path). */
function riskIds(){const rk=new Map(),cb=new Map(),o={n:0,mu:null},one=s=>{let r=rk.get(s);if(r===undefined)rk.set(s,r=o.n++);return r;};
  o.of=us=>{if(us.length===1)return one(us[0]);const k=us.join('|');let r=cb.get(k);if(r===undefined){const m=us.map(one);cb.set(k,r=o.n++);(o.mu||(o.mu=[]))[r]=m;}return r;};
  return o;}
function divGraph(live){if(!live){const rem=remoteCities(),ok=c=>popUp(c)||rem.includes(c);live=lpAll().filter(l=>!linkDown(l)&&ok(l.a)&&ok(l.b));}
  const ix=new Map(),rs=riskIds(),adj=[],id=c=>{let i=ix.get(c);if(i===undefined){ix.set(c,i=adj.length);adj.push([]);}return i;};
  for(const l of live){const r=rs.of(srlgsOf(l)),u=id(l.a),v=id(l.b);adj[u].push(v,r);adj[v].push(u,r);}return {ix,adj,mu:rs.mu};}
function divOn(g,a,b){if(a===b)return true;const i=g.ix.get(a),j=g.ix.get(b);return i!==undefined&&j!==undefined&&disjointOn(g.adj,i,j,g.mu);}
function diversePaths(a,b){return divOn(divGraph(),a,b);}
function disjointRoutes(a,b,live){return divOn(divGraph(live),a,b);}
// Check buildable geography, not today's POPs, capacity or outages. Parallel land
// routes can use separate trenches; a cable's legs share a risk wherever they share a segment.
let diversityMap=null;
function diversityPossible(a,b,state=S){
  if(!CITY[a]||!CITY[b]||a===b)return false;
  const rules=state.scn&&state.scn.rules||{},key=JSON.stringify([!!state.won,rules]);
  if(!diversityMap||diversityMap.key!==key){if(!DIVW||DIVW.key!==key)DIVW={key,g:diversityBuild(key,rules,!!state.won)};
    for(;;){const s=DIVW.g.next();if(s.done){diversityMap=s.value;DIVW=null;break;}}}
  const pair=[a,b].sort().join(':'),M=diversityMap;
  return M.answers[pair]??(M.answers[pair]=M.ix.has(a)&&M.ix.has(b)&&disjointOn(M.adj,M.ix.get(a),M.ix.get(b),M.mu,(u,seen)=>divRow(M,u,seen)));
}
/* Built once per ruleset, over every city pair, so it runs on the first load of every save. Nodes are city indices
   (CIDX). Each pair fiber can join overland has two trenches, each a risk of its own: those are landGraph()'s pairs,
   about 350 a city, so they are not copied here (divRow() reads them). adj[i] lists every other link [neighbour, risk]:
   a cable's pair by the cut units it runs over (65-cut-units.js: the whole cable, or the segments of a branched one),
   your own cable on its own, one fabric the same everywhere, in order of the pair and then as they were added. It only
   follows from the catalog and the key, so idle frames build it (diversityWarm()) before the first offer asks; one that
   asks first finishes it. */
let DIVW=null;
function* diversityBuild(key,rules,won){
    while(!landStep())yield;const G=LANDG,n=CITIES.length,ban=rules.banPairs||[],no=new Uint8Array(n);for(const c of rules.banCities||[])if(CIDX[c]!==undefined)no[CIDX[c]]=1;
    const ix=new Map();for(let i=0;i<n;i++)if(!no[i])ix.set(CITIES[i].id,i);
    // The other links by pair (pairK()), then in pair order: cables, your own cable, fabrics.
    const by=new Map(),at=(i,j)=>{const k=pairK(i,j);let x=by.get(k);if(!x)by.set(k,x={cs:null,own:false,fab:[]});return x;},ok=(i,j)=>i>=0&&j>=0&&i!==j&&!no[i]&&!no[j]&&!noTalk(CITIES[i].id,CITIES[j].id);
    for(const c of CABLE_PAIRS){const i=CIDX[c.a],j=CIDX[c.b];if(!ok(i,j))continue;const x=at(i,j);(x.cs||(x.cs=[])).push(c);}
    yield;if(won){const L=[];for(let i=0;i<n;i++)if(!no[i]&&landing(CITIES[i].id)&&!cnCity(CITIES[i].id))L.push(i);
      for(let p=0;p<L.length;p++){if(!(p&15))yield;for(let q=p+1;q<L.length;q++){const i=L[p],j=L[q],a=CITIES[i].id,b=CITIES[j].id;if(!ok(i,j))continue;
        const x=by.get(pairK(i,j));if(x&&x.cs||!overland(CITY[a],CITY[b])||seaBetween(a,b))at(i,j).own=true;}}}
    for(const f of FABS){const I=f.cities.map(c=>CIDX[c]).filter(i=>i!==undefined);for(let p=0;p<I.length;p++)for(let q=p+1;q<I.length;q++)if(ok(I[p],I[q]))at(I[p],I[q]).fab.push(f);}
    yield;const adj=Array.from({length:n},()=>[]),rs=riskIds();let links=0;const add=(i,j,g)=>{const r=g===undefined?rs.n++:rs.of(g);adj[i].push(j,r);adj[j].push(i,r);links++;};
    let t=0;for(const k of [...by.keys()].sort((x,y)=>x-y)){if(!(++t&255))yield;const x=by.get(k),i=Math.floor(k/n),j=k%n,a=CITIES[i].id,b=CITIES[j].id;
      if(x.cs)for(const c of x.cs)if(!ban.some(p=>p===c.cid+':'+a+'-'+b||p===c.cid+':'+b+'-'+a))add(i,j,c.units);
      if(x.own)add(i,j);for(const f of x.fab)add(i,j,['fab:'+f.id]);}
    for(let i=0;i<n;i++){if(!(i&511))yield;if(!no[i])for(let e=G.off[i];e<G.off[i+1];e++){const j=G.nb[e];if(j>i&&!no[j])links+=2;}}
    return {key,ix,adj,land:G,no,mu:rs.mu,links,answers:{}};}
// A city's links in the catalog graph, [neighbour, risk…] as a list of every possible link would give them: by
// neighbour, a pair's two trenches first (from landGraph(), each its own risk: negative numbers, apart from riskIds()'),
// then adj's. Written into one scratch list, read before the next city's. The searches skip a city they have already
// reached (seen[v]>=0), so its links are left out: late in a search nearly all of them.
let DIVROW=new Float64Array(0);
function divRow(M,u,seen){const G=M.land,X=M.adj[u],e1=G.off[u+1],need=(e1-G.off[u])*4+X.length;if(DIVROW.length<need)DIVROW=new Float64Array(need*2);
  const B=DIVROW;let o=0,x=0;
  for(let e=G.off[u];e<e1;e++){const v=G.nb[e];if(M.no[v]||seen[v]>=0)continue;while(x<X.length&&X[x]<v){B[o++]=X[x++];B[o++]=X[x++];}const r=-2*pairK(u,v)-1;B[o++]=v;B[o++]=r;B[o++]=v;B[o++]=r-1;}
  while(x<X.length){B[o++]=X[x++];B[o++]=X[x++];}return B.subarray(0,o);}
// A frame's spare time on it: at most ms, until it is built for the game's current rules.
function diversityWarm(ms){if(!S||!S.pops)return;const rules=S.scn&&S.scn.rules||{},key=JSON.stringify([!!S.won,rules]);
  if(diversityMap&&diversityMap.key===key)return;if(!DIVW||DIVW.key!==key)DIVW={key,g:diversityBuild(key,rules,!!S.won)};
  const t=performance.now();for(;;){const s=DIVW.g.next();if(s.done){diversityMap=s.value;DIVW=null;return;}if(performance.now()-t>ms)return;}}
// disjointRoutes() on such a graph: a shortest path by hops, then another one that shares none of its risks (mu: the
// risks behind a number that stands for several, from riskIds()). When the shortest path blocks every second one (it
// borrows a hop from each of two routes that would do, #588), two units of flow find the pair it hid.
function disjointOn(adj,a,b,mu,row){const N=adj.length,at=row||(u=>adj[u]),hit=(skip,r)=>{const m=mu&&mu[r];if(!m)return skip.has(r);for(const x of m)if(skip.has(x))return true;return false;},
  bfs=skip=>{const prev=new Int32Array(N).fill(-1),pl=new Float64Array(N),q=[a];prev[a]=a;
    for(let h=0;h<q.length;h++){const u=q[h];if(u===b)break;const L=at(u,prev);for(let k=0;k<L.length;k+=2){const v=L[k];if(prev[v]<0&&!(skip&&hit(skip,L[k+1]))){prev[v]=u;pl[v]=L[k+1];q.push(v);}}}
    if(prev[b]<0)return null;const used=new Set();for(let v=b;v!==a;v=prev[v]){const r=pl[v],m=mu&&mu[r];if(m)for(const x of m)used.add(x);else used.add(r);}return used;};
  const p1=bfs(null);return !!p1&&(!!bfs(p1)||disjointFlow(adj,a,b,mu,row));}
/* Two edge-disjoint paths by unit flow: a hop (its two cities and its risk, so parallel links in one trench are one hop)
   carries one path either way, and a second path may run a hop of the first backwards to hand it back. Risk-disjoint
   paths are edge-disjoint, so no second unit means no pair; the paths the flow takes still must not share a risk. */
function disjointFlow(adj,a,b,mu,row){const N=adj.length,at=row||(u=>adj[u]),F=new Map(),key=(u,v,r)=>u<v?u+','+v+','+r:v+','+u+','+r,dir=(u,v)=>u<v?1:-1,
  aug=()=>{const prev=new Int32Array(N).fill(-1),pl=new Float64Array(N),q=[a];prev[a]=a;
    for(let h=0;h<q.length&&prev[b]<0;h++){const u=q[h],L=at(u,prev);for(let k=0;k<L.length;k+=2){const v=L[k];if(v===u||prev[v]>=0||(F.get(key(u,v,L[k+1]))||0)===dir(u,v))continue;prev[v]=u;pl[v]=L[k+1];q.push(v);}}
    if(prev[b]<0)return false;for(let v=b;v!==a;v=prev[v]){const u=prev[v],k=key(u,v,pl[v]),f=(F.get(k)||0)+dir(u,v);if(f)F.set(k,f);else F.delete(k);}return true;};
  if(!aug()||!aug())return false;
  const out=new Map();for(const [k,f] of F){const [x,y,r]=k.split(',').map(Number),[u,v]=f>0?[x,y]:[y,x];(out.get(u)||out.set(u,[]).get(u)).push(v,r);}
  const walk=()=>{const rs=new Set();for(let u=a,n=0;u!==b;n++){const L=out.get(u);if(!L||!L.length||n>N*2)return null;const r=L.pop(),v=L.pop(),m=mu&&mu[r];if(m)for(const x of m)rs.add(x);else rs.add(r);u=v;}return rs;};
  const r1=walk(),r2=walk();if(!r1||!r2)return false;for(const r of r2)if(r1.has(r))return false;return true;}
// Big networks have thousands of links and customers: callers that ask about all of them (compute(), the daily mood
// check, new offers) look links up and add up what is sold in one pass (linkIds(), fiberUse()), not once per item.
const linkIds=()=>{const m=new Map();for(const l of S.links)if(!m.has(l.id))m.set(l.id,l);return m;};
function fiberUse(){const sold=new Map(),dfp=new Map(),pairs=new Set();
  for(const b of S.biz){if(b.type==='wwave')sold.set(b.link,(sold.get(b.link)||0)+(b.slots||0));else if(b.type==='dfpair')dfp.set(b.link,(dfp.get(b.link)||0)+1);else if(b.type==='pairs'||b.type==='capfib')pairs.add(b.link);}
  return {sold,dfp,pairs};}
function fiberOk(b,ids){if(b.lp!==undefined){const k=lpOn()&&lpIx().by.get(b.lp);return !!k&&!lpDown(k);}const l=ids?ids.get(b.link):S.links.find(x=>x.id===b.link);if(!l)return false;if(b.type==='dfpair'||b.type==='pairs'||b.type==='capfib')return l.ready<=S.day&&!(l.cut>S.day);// A booked maintenance night (l.mntDn) was announced a week ahead and credited: no outage, unless something else broke too.
  const mn=l.mntDn>S.day;return l.ready<=S.day&&!(l.cut>S.day)&&!(l.eqDown>S.day&&!(mn&&l.mntDn>=l.eqDown))&&(b.type!=='mwave'||dfLit(l)>=mwG(l)||mn||!!(l.pDown&&l.pDown.mnt&&l.pDown.until>S.day));}
function soldSlots(l,u){return u?u.sold.get(l.id)||0:S.biz.filter(b=>b.type==='wwave'&&b.link===l.id).reduce((a,b)=>a+(b.slots||0),0);}
// Spare capacity other carriers can rent on a dark fiber (#51): free channels for alien waves, and on your own build
// a spare pair in the trench. Random offers and broker listings follow the same rules and the same prices.
// In Real optics games (optRw()) free channels are free 75 GHz blocks, and only where an optic of the wave's width
// reaches (#535): a buyer's transponders follow the same physics as yours, and on subsea glass the pair's power too.
// Classic games: free channel slots, on a fiber some optic in the game can light (optLv()).
const chLeft=(l,u)=>chMax(l)-(l.ch||[]).length-soldSlots(l,u);
const freeCh=(l,u)=>{if(!optRw())return wwLo(l)<Infinity?chLeft(l,u):0;const n=Math.max(0,Math.min(Math.floor(ghzFree(l,u)/WW_GHZ),pwrOn(l)?Math.floor(pwrFree(l,u)/pwrBlk(l)):Infinity));return n>=wwLo(l)?n:0;},pairFree=(l,u)=>!!l.own&&(u?u.dfp.get(l.id)||0:S.biz.filter(b=>b.type==='dfpair'&&b.link===l.id).length)<2&&(!trPart(l)||pN(l)<pairTop(l))&&!(u?u.pairs.has(l.id):S.biz.some(b=>(b.type==='pairs'||b.type==='capfib')&&b.link===l.id));
// Real optics: the spectrum a fiber has left after its optics and the alien waves sold on it (each stored slot one
// WW_GHZ block), and how many more of optic o fit. Over budget (an old fiber from before the rule): it keeps everything
// and takes nothing new until it fits. Worked out when asked, never saved.
const soldGhz=(l,u)=>soldSlots(l,u)*WW_GHZ,ghzFree=(l,u)=>ghzMax(l)-ghzUsed(l)-soldGhz(l,u),
  ghzFit=(l,o,u)=>{const w=optGhz(o,l);if(w>sysWmax(l))return 0;const n=Math.max(0,Math.min(Math.floor(ghzFree(l,u)/w),pwrFit(l,o,u)));if(!(l.sysP&&sysMix(l)))return n;
    // Pairs of different line systems: what fits on each pair that passes it, never more than the spectrum left.
    let k=0;for(const q of sysPack(l).P)if(w<=q.w)k+=Math.floor(q.room/w);return Math.min(n,k);},
  // The line system the next optic o would ride: the first pair that passes it and has room (l.sys on one system).
  sysFor=(l,o)=>{if(!(l.sysP&&sysMix(l)))return l.sys;const w=optGhz(o,l);for(const q of sysPack(l).P)if(w<=q.w&&q.room>=w)return q.y;return l.sys;},
  dfOver=(l,u)=>optRw()&&l.kind==='df'&&(ghzFree(l,u)<0||pwrOver(l,u)),
  /* Subsea power (pwrOn(), subPairCap()): what your optics would carry, the power a sold 75 GHz block takes (the pair's
     power spread over its spectrum) and what is left. An optic that would only add stranded capacity does not fit:
     the last one in may cross the cap, none after it (pwrFit). Over from before: a whole optic or more stranded. */
  pwrSum=l=>{let g=lpGOn(l),o=null,x=0;for(const c of l.ch||[]){if(c!==o){o=c;x=OPT[c]?optG(c,l):0;}g+=x;}return g;},
  pwrBlk=l=>subPairCap(l)*WW_GHZ/sysGhz(l),pwrFree=(l,u)=>pwrMax(l)-pwrSum(l)-soldSlots(l,u)*pwrBlk(l),
  pwrFit=(l,o,u)=>{if(!pwrOn(l))return Infinity;const f=pwrFree(l,u),g=optG(o,l);return f<=0?0:g>0?Math.ceil(f/g):Infinity;},
  pwrFull=(l,u)=>pwrOn(l)&&pwrFree(l,u)<=0,
  pwrOver=(l,u)=>{if(!pwrOn(l))return false;let m=0;for(const o of new Set(l.ch||[]))if(OPT[o])m=Math.max(m,optG(o,l));return m>0&&-pwrFree(l,u)>=m;},
  // The fewest blocks an alien wave needs for an optic that reaches on this fiber (Infinity: none reaches). Classic games:
  // one slot, where any optic in the game could light the fiber at its best (#535).
  wwLo=l=>{if(!optRw())return optLv(l)?1:Infinity;let m=Infinity;for(const o in OPT)if(optGhz(o,l)<=sysWmax(l)&&optG(o,l)>0)m=Math.min(m,Math.ceil(optGhz(o,l)/WW_GHZ));return m;},
  // Alien waves a fiber could hold at most: channels, or blocks of its spectrum.
  wwMax=l=>optRw()?Math.floor(ghzMax(l)/WW_GHZ):chMax(l),
  // Room for your own optics: free channels, or free spectrum in the narrowest optic's width.
  dfRoom=(l,u)=>optRw()?(pwrFull(l,u)?0:Math.floor(ghzFree(l,u)/WW_GHZ)):chLeft(l,u),
  // A pair is full when nothing more fits: no more channels, or in Real optics none more of the optics it carries (or no power left).
  dfFull=(l,u)=>{if(!optRw())return chLeft(l,u)<=0;if(pwrFull(l,u))return true;const f=ghzFree(l,u);let w=Infinity;for(const o of new Set(l.ch||[]))if(OPT[o])w=Math.min(w,optGhz(o,l));return f<(w===Infinity?WW_GHZ:w);};
const wwWhat=(l,n)=>trn('requirements.n_400g_alien_wave_on_your',n,{a:CITY[l.a].name,b:CITY[l.b].name});
function fiberOffer(t,l,nm,cut=1){cut*=rvRtF(l.a,l.b,t==='wwave'?'spec':'iru');// rivals' glass on the route (38-rival-moves.js)

  if(t==='wwave'){const lo=wwLo(l),slots=lo+Math.floor(Math.random()*(Math.min(4,freeCh(l))-lo+1));
    return {id:uid(),city:l.a,city2:l.b,link:l.id,slots,what:wwWhat(l,slots),name:nm(),type:t,bw:1,rate:wwRate(l,slots,cut),reqs:[],exp:S.day+30};}
  return {id:uid(),city:l.a,city2:l.b,link:l.id,what:tr('requirements.a_spare_fiber_pair_in_your',{a:CITY[l.a].name,b:CITY[l.b].name}),name:nm(),type:t,bw:1,rate:Math.round(dfLeaseMo(l.km)*0.9*cut),reqs:[],exp:S.day+30};}
