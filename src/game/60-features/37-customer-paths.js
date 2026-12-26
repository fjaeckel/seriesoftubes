/* ---------- moving a customer to another path between the same two POPs ---------- */
/* Fiber customers (an alien wave, leased pairs) sit on one fiber, b.link, so they move to a parallel one. Circuits have
   no link of their own: routing picks their path every day. Moving one pins it to a list of cities, b.pin. While a link
   on the pin is down it follows routing, as a protected wave would, and it comes back by itself. */
const PATH_ALT=3,PATH_FAR=1000;
const pathKind=b=>{const T=BIZ_T[b.type];if(pzOn()||!T||capPend(b)||!b.city2)return '';return T.fiber?(b.link?'fiber':''):T.l2&&!b.sites?'circuit':'';};
const pathCity=c=>CITY[c].name,pathStr=p=>p.map(pathCity).join(' → ');
const samePair=(l,a,b)=>(l.a===a&&l.b===b)||(l.a===b&&l.b===a);
const fibLab=l=>tr('customer_paths.fiber_label',{name:l.cname?esc(l.cname):capName(l),km:Math.round(l.km).toLocaleString()});
// Why this fiber cannot take this customer, in the same terms as the market that sold it: waves only where the broker
// could sell them, after the share kept back for your own traffic.
function fiberNo(b,l){const n=b.slots||1,hold=cmHoldL(l);
  if(b.type==='wwave'){const free=freeCh(l),spare=cmSpare(l,'spec');return spare>=n?'':free<n?tr('customer_paths.not_enough_free_channels',{free:Math.max(0,free),n}):tr('customer_paths.not_enough_spare_channels',{free:spare,n,hold});}
  // A managed wave rides one channel of your lit capacity, so it needs an optic that big and that many Gbps spare.
  if(b.type==='mwave'){const g=b.g||100,free=Math.max(0,cmFreeG(l));if(cmOptG(l)<g)return tr('customer_paths.needs_a_g_channel',{g:fmtCap(g)});
    return free>=n*g?'':tr('customer_paths.not_enough_spare_capacity',{free:fmtCap(free),g:fmtCap(n*g),hold});}
  if(!l.own)return tr('customer_paths.only_your_own_fiber_rents_pairs');
  if(b.type==='dfpair')return pairFree(l)?'':tr('customer_paths.its_spare_pairs_are_taken');
  if(trPart(l)&&(b.type==='pairs'||jnSpare(l)<n))return tr('customer_paths.its_spare_pairs_are_taken');
  return S.biz.some(x=>x!==b&&x.link===l.id&&['pairs','capfib','dfpair'].includes(x.type))?tr('customer_paths.its_spare_pairs_are_taken'):'';}
// The working fibers it could go to, those on another trench first.
function fiberTargets(b){const cur=S.links.find(l=>l.id===b.link),t=new Set(cur?srlgsOf(cur):[]);
  return S.links.filter(l=>l.kind==='df'&&l.id!==b.link&&samePair(l,b.city,b.city2)&&l.ready<=S.day&&!(l.cut>S.day)&&!(l.eqDown>S.day))
    .map(l=>({l,diverse:!srlgsOf(l).some(r=>t.has(r)),no:fiberNo(b,l)})).sort((x,y)=>(y.diverse-x.diverse)||(!!x.no-!!y.no)||x.l.km-y.l.km);}
// The live backbone by city pair, as compute() sees it: every link of a pair, express waves too, is one edge. It costs what
// routing pays for it, and is as fast as the links that fill first: one on standby does not make it faster.
function pathEdges(){const E={},N={},TRX=teRules(),rem=remoteCities(),ok=c=>popUp(c)||rem.includes(c);for(const l of lpAll()){if(linkDown(l)||!ok(l.a)||!ok(l.b))continue;const k=edgeKey(l);let e=E[k];
    if(!e){e=E[k]={k,a:l.a,b:l.b,w:Infinity,km:Infinity,lat:Infinity,cap:0,load:0,ts:new Set(),link:null,lc:-1,ls:[],own:false};(N[l.a]=N[l.a]||[]).push(e);(N[l.b]=N[l.b]||[]).push(e);}
    e.ls.push(l);if(l.met!==undefined)e.own=true;e.w=Math.min(e.w,linkW(l,k));e.cap+=capOf(l);e.load+=(R.load&&R.load[l.id])||0;for(const r of srlgsOf(l))e.ts.add(r);
    if(capOf(l)>e.lc){e.link=l.id;e.lc=capOf(l);}}   // e.link: the biggest of the pair's links, the one to show when the span is tight
  for(const k in E){const e=E[k],q=pairLead(e.ls,k);if(e.own)e.w=q.w;if(TRX&&TRX.avoid.has(k))e.w*=60;for(const l of q.first){e.km=Math.min(e.km,l.km);e.lat=Math.min(e.lat,linkLat(l));}}
  return {E,N};}
// The latency of a Gbps of circuit b over edge e: on parallel links, that of the slowest it needs after the circuits placed before it (l2Place(), #539).
// ms and act are for l2Mix(): on any link and on active ones, in the room b finds when l2Standby() gets to it, after the
// circuits with a tighter limit that moved to standby links (R.l2sb).
function hopLat(b,e,a){if(e.ls.length<2)return {lat:e.lat,ms:e.lat,act:e.lat};
  const t=R.efg&&R.efg[e.k],mv=R.l2sb||{},X={id:e.k,links:e.ls},LK=new Map(),T=new Map(),none=new Map();let lat=0;
  const C=S.biz.filter(x=>x===b||mv[x.id]||(t&&t.get('l2:'+x.id)>0)).sort((x,y)=>{const p=l2Budget(x),q=l2Budget(y);return p<q?-1:p>q?1:0;});
  for(const x of C){const T1=[],m=mv[x.id],v=l2Take(LK,X,x===b?a:m?m.was[e.k]||0:t.get('l2:'+x.id),T1);T.set(x,T1);if(x===b)lat=v;}
  const P=LK.get(X),back=x=>{for(const [k,v] of T.get(x))k.put-=v;};
  for(const x of C){if(x===b)break;if(!mv[x.id])continue;back(x);for(const [id,v] of mv[x.id].on){const k=P.find(k=>k.l.id===id);if(k)k.put+=v;}}
  back(b);const ms=l2Fast(P,a,none);return {lat,ms,act:P.some(x=>x.l.standby)&&P.some(x=>!x.l.standby)?l2Fast(P,a,none,true):ms};}
const hopKey=(a,b)=>a<b?a+'|'+b:b+'|'+a;
// The cheapest path from a to b, as a list of cities.
function pathWalk(G,a,b,cost){const dist={[a]:0},prev={},done=new Set();for(;;){let u=null,ud=Infinity;for(const k in dist)if(!done.has(k)&&dist[k]<ud){u=k;ud=dist[k];}if(u===null||u===b)break;done.add(u);
    for(const e of G.N[u]||[]){const v=e.a===u?e.b:e.a,nd=ud+cost(e);if(nd<(dist[v]??Infinity)){dist[v]=nd;prev[v]=u;}}}
  if(dist[b]===undefined)return null;const p=[b];while(p[0]!==a)p.unshift(prev[p[0]]);return p;}
const pathHops=(G,p)=>{const o=[];for(let i=1;i<p.length;i++){const e=G.E[hopKey(p[i-1],p[i])];if(!e)return null;o.push(e);}return o;};
// The panels ask for every pinned customer: one graph per routing (a new R), not one per customer.
let PIN_G=null;
const pinG=()=>{const c=PIN_G;if(!c||c.R!==R||c.S!==S||c.d!==S.day||c.n!==S.links.length)PIN_G={R,S,d:S.day,n:S.links.length,G:pathEdges()};return PIN_G.G;};
const pinUp=b=>!!pathHops(pinG(),b.pin);
// Where the circuit runs today, as routing left it: the path it remembers (scenic, Auto-TE), or the edges the circuit is on.
// One Auto-TE found no room for is on none: the path it would take, the shortest of its kind.
function pathNow(b,G){if(b.pin&&pathHops(G,b.pin))return b.pin;
  const r=R.l2route&&R.l2route[b.id+'>'+b.city+'>'+b.city2];if(r&&r[0]){const p=r[0].ns.slice();if(p[0]!==b.city)p.reverse();if(pathHops(G,p))return p;}
  const on=e=>R.efg&&R.efg[e.k]&&R.efg[e.k].get('l2:'+b.id)!==undefined;
  return pathWalk(G,b.city,b.city2,e=>on(e)?1:Infinity)||pathWalk(G,b.city,b.city2,b.route==='fast'?e=>e.lat+0.05:e=>e.w);}
// Paths that avoid what is in use: each one is priced as if every trench already used were nearly unusable, so the next
// one is the most diverse there is, sharing a trench only if there is no way round it.
// A circuit routing sent through orbit (R.pie.flows, kind 'c', #379): fiber paths between the same POPs only list the
// cities, so the panels name the sky leg from the flow itself. Its fiber legs, for the diversity of the paths offered.
const pathSky=b=>{const P=R&&R.pie;if(b.pin||!P||!P.flows)return null;const f=P.flows.find(x=>x.k==='c'&&x.id===b.id);return f&&f.hops.some(h=>h.k!=='f')?f:null;};
function skyStr(f){const o=[pathCity(f.a)];let c=f.a,up=false;const to=x=>{if(x!==c){o.push(pathCity(x));c=x;}};
  for(const h of f.hops){if(h.k==='f'||h.k==='down'){if(h.k==='down')up=false;to(h.city);}
    else if(!up){up=true;c=null;o.push(h.cr&&CRUSTS[h.cr]?tr('customer_paths.through_crust',{crust:tr(CRUSTS[h.cr].n)}):tr('customer_paths.through_orbit'));}}
  to(f.b);return o.join(' → ');}
const skyLegs=f=>{const o=[];let c=f.a;for(const h of f.hops){if(h.k==='f'){o.push(hopKey(c,h.city));c=h.city;}else if(h.k==='down')c=h.city;}return o;};
// Where a path loses bandwidth: each span, and each POP's routers, with less room than the customer wants, tightest first. Room is what is left
// after everything else on it, plus what this customer already takes there (it goes with the customer). Paths are lists of cities, so span i joins p[i] and p[i+1].
function pathBottleneck(b,p,hops,own,ownN,got){const out=[];
  hops.forEach((e,i)=>{const room=Math.max(0,e.cap-e.load+(own.has(e.k)?got:0));if(room<b.bw)out.push({a:p[i],z:p[i+1],room,cap:e.cap,link:e.link});});
  for(const c of p){const cap=R.nodeCap&&R.nodeCap[c];if(!(cap>0))continue;const room=Math.max(0,cap-((R.nodeLoad&&R.nodeLoad[c])||0)+(ownN.has(c)?got:0));if(room<b.bw)out.push({c,room,cap});}
  return out.sort((x,y)=>x.room-y.room);}
function circuitTargets(b){const G=pathEdges(),sky=pathSky(b),now=pathNow(b,G);if(!now)return {now:null,sky,alts:[],bn:[]};
  // Through orbit, the fiber path pathNow() names is not in use: it is offered like any other.
  const hops=sky?skyLegs(sky).map(k=>G.E[k]).filter(Boolean):pathHops(G,now)||[],used=new Set(),seen=new Set(sky?[]:[now.join()]),own=new Set(hops.map(e=>e.k)),got=R.l2&&R.l2[b.id]||0,alts=[];
  const nowT=new Set(),ownN=new Set(sky?[b.city,b.city2]:now),bn=sky?[]:pathBottleneck(b,now,hops,own,ownN,got);for(const e of hops)for(const t of e.ts){nowT.add(t);used.add(t);}
  for(let i=0;i<PATH_ALT+1&&alts.length<PATH_ALT;i++){const p=pathWalk(G,b.city,b.city2,e=>{for(const t of e.ts)if(used.has(t))return (e.w+1)*PATH_FAR;return e.w+1;});if(!p)break;
    const h=pathHops(G,p);for(const e of h)for(const t of e.ts)used.add(t);if(seen.has(p.join()))continue;seen.add(p.join());
    // Full routers stop a circuit as surely as a full span (compute() reserves both), so they count in its room too.
    const bn=pathBottleneck(b,p,h,own,ownN,got),room=Math.max(0,Math.min(bn.length?bn[0].room:Infinity,...h.map(e=>e.cap-e.load+(own.has(e.k)?got:0)))),at=new Map(h.map(e=>[e,hopLat(b,e,Math.min(b.bw,room))]));
    let lat=h.reduce((a,e)=>a+at.get(e).lat+0.05,0);
    // Over its limit there: routing lets it ride standby links if that is enough (l2Standby()).
    if(l2Budget(b)<Infinity&&!latOk(lat,b.latMax)&&room>=b.bw-1e-6){const m=l2Mix(h,e=>at.get(e),b.latMax+0.049);if(m&&m.sb.size)lat=m.ms;}
    alts.push({p,shared:h.filter(e=>[...e.ts].some(t=>nowT.has(t))).length,km:h.reduce((a,e)=>a+e.km,0),lat,room,bn});}
  // Today's latency is routing's own figure, the one contracts are held to and the panels show. Through orbit, or split
  // over several paths (the circuit is as slow as its slowest one), there is no single path to give the km of.
  const split=!sky&&R.l2split&&R.l2split[b.id]>1?R.l2split[b.id]:0,mine=sky||split,rl=R.l2lat&&R.l2lat[b.id];
  const km=mine?null:hops.reduce((a,e)=>a+e.km,0),lat=mine||isFinite(rl)?rl:hops.reduce((a,e)=>a+e.lat+0.05,0);
  alts.sort((x,y)=>x.shared-y.shared||x.lat-y.lat);return {now,sky,alts,bn,km,lat,split};}
// Why a circuit runs over several paths, as its Route line says it (routeCtl()): Auto-TE spreads it, a scenic one takes two.
const splitWhy=(b,n)=>S.te&&S.te.on&&S.te.l2&&coreTE()?tr('routing.l2_split_paths',{n}):b.route==='scenic'?tr('sites_and_service.split_over_two_equally_quiet_paths'):'';
// A bottleneck in words: the span (or the POP's routers) and how much of it is free. Today's path lists the three tightest;
// on an alternative's line, the two tightest are enough.
const BN_SHOWN=3,BN_ALT=2;
const bnTxt=x=>x.c?tr('customer_paths.bottleneck_routers',{city:esc(pathCity(x.c)),free:fmtG(x.room),cap:fmtG(x.cap)}):tr('customer_paths.bottleneck_hop',{a:esc(pathCity(x.a)),b:esc(pathCity(x.z)),free:fmtG(x.room),cap:fmtG(x.cap)});
const bnBtn=x=>x.c?btn(tr('common.show_me'),'pathShow',{city:x.c},'ghost sm'):x.link?btn(tr('common.show_me'),'pathShow',{link:x.link},'ghost sm'):'';
// The pin as compute() walks it. Null while a link on it is down, and routing takes over.
function pinRoute(p,edges){const path=[];for(let i=1;i<p.length;i++){const e=edges[hopKey(p[i-1],p[i])];if(!e)return null;path.push(e);}return {path,ni:p.map(x=>CIDX[x]),share:1};}
// Under a customer in the panels.
function pathCtl(b){if(!pathKind(b))return '';
  const pin=b.pin?`<div class="meta">${tr('customer_paths.pinned_to_path',{path:esc(pathStr(b.pin))})}${pinUp(b)?'':` · <b style="color:var(--bad)">${tr('customer_paths.that_path_is_down')}</b>`}</div>`:'';
  const sky=pathSky(b),orb=sky?`<div class="meta">${tr('customer_paths.rides_orbit',{path:esc(skyStr(sky))})}</div>`:'';
  return `${pin}${orb}<div class="btns">${btn(tr('customer_paths.move_to_another_path'),'pathOpen',{id:b.id},'ghost sm')}</div>`;}
function pathModal(b){const a=pathCity(b.city),z=pathCity(b.city2),k=pathKind(b);let h=`<div style="display:flex;align-items:center"><h2 style="font-size:24px">${tr('customer_paths.move_name',{name:esc(b.name)})}</h2><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div>`;
  const row=(nm,meta,tag,button)=>`<div class="row"><div class="grow"><div class="nm">${nm}${tag?` <span class="tag st">${tag}</span>`:''}</div>${meta?`<div class="meta">${meta}</div>`:''}</div>${button}</div>`;
  if(k==='fiber'){const cur=S.links.find(l=>l.id===b.link),T=fiberTargets(b);
    h+=`<p class="lead" style="margin-top:6px">${tr('customer_paths.this_customer_rides_one_fiber',{a,b:z})}</p>`;
    if(cur)h+=`<div class="kv"><span>${tr('customer_paths.now_on')}</span><b>${fibLab(cur)}</b></div>`;
    if(!T.length)h+=`<p class="empty">${tr('customer_paths.no_other_working_fiber',{a,b:z})}</p>`;
    for(const t of T)h+=row(fibLab(t.l),t.no,t.diverse?tr('customer_paths.fully_diverse'):tr('customer_paths.same_trench'),btn(tr('customer_paths.move'),'pathMove',{id:b.id,link:t.l.id},'sm',!!t.no));}
  else{const {now,sky,alts,bn,km,lat,split}=circuitTargets(b);
    h+=`<p class="lead" style="margin-top:6px">${tr('customer_paths.routing_chooses_this_circuit',{a,b:z})}</p>`;
    if(sky)h+=`<div class="kv"><span>${tr('customer_paths.now_on')}</span><b>${esc(skyStr(sky))}</b></div>${isFinite(lat)?`<p class="meta">${tr('common.ms_ms_one_way',{ms:lat.toFixed(1)})}</p>`:''}<p class="meta">${tr('customer_paths.orbit_is_faster')}</p>`;
    else if(now)h+=`<div class="kv"><span>${tr('customer_paths.now_on')}</span><b>${esc(pathStr(now))}</b></div><p class="meta">${split?[isFinite(lat)?tr('common.ms_ms_one_way',{ms:lat.toFixed(1)}):'',splitWhy(b,split)].filter(Boolean).join(' · '):tr('customer_paths.path_facts',{km:Math.round(km).toLocaleString(),ms:lat.toFixed(1)})}</p>`;
    // Where today's path is short of what the customer pays for: the tightest spans and routers, each with a way to open it.
    if(bn.length){h+=`<p class="meta" style="margin:10px 0 0"><b>${tr('customer_paths.bottlenecks')}</b></p>`;
      for(const x of bn.slice(0,BN_SHOWN))h+=row(`<b style="color:var(--bad)">${bnTxt(x)}</b>`,'','',bnBtn(x));}
    if(b.pin)h+=`<div class="btns">${btn(tr('customer_paths.let_routing_choose_again'),'pathAuto',{id:b.id},'ghost sm')}</div>`;
    if(!alts.length)h+=`<p class="empty">${tr('customer_paths.no_other_path',{a,b:z})}</p>`;
    for(const t of alts){const warn=[t.room<b.bw?`<b style="color:var(--bad)">${tr('customer_paths.fits_only_g_of_bw',{g:fmtG(t.room),bw:fmtG(b.bw)})}</b>`:'',b.latMax&&!latOk(t.lat,b.latMax)?`<b style="color:var(--bad)">${tr('customer_paths.over_the_ms_budget',{ms:b.latMax})}</b>`:''].filter(Boolean).join(' · ');
      const bnLine=t.bn.length?`<span style="display:block">${tr('customer_paths.bottleneck_at',{list:t.bn.slice(0,BN_ALT).map(bnTxt).join('; ')})}</span>`:'';
      h+=row(esc(pathStr(t.p)),tr('customer_paths.path_facts',{km:Math.round(t.km).toLocaleString(),ms:t.lat.toFixed(1)})+(warn?' · '+warn:'')+bnLine,t.shared?trn('customer_paths.shares_n_spans',t.shared):tr('customer_paths.fully_diverse'),btn(tr('customer_paths.move'),'pathPin',{id:b.id,via:t.p.join()},'sm'));}}
  openModal(h);}
