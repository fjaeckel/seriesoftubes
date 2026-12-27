/* Your own cable systems. A system has 2 to OWNSYS_MAX landings in order along its trunk. A middle landing is in line
   (the trunk comes ashore and leaves again, festoon style) or on a branch: a branching unit (BU) at sea where the trunk
   passes nearest, and a leg from it to the shore. A stub is a BU laid with the trunk and no leg yet, so a branch can be
   added later without touching the trunk; without one, a ship has to cut the live trunk to splice a BU in.
   S.cabsys[id] = {id, name, tr: the trench every route carries ('own:'+id; a cable older than systems keeps its own),
   lands/kinds: the landings in trunk order and how each lands ('e' an end, 'in' in line, 'br' on a branch), bus: [{p:
   [lon,lat], c: its branch's landing, null on a stub}], segs: [{a, b: a landing city or a BU index; pts: the path from a
   to b; km; cap: fiber pairs; l: 1 on a leg}], bk/bs: the km and segments of the build under way (or the last one),
   paid: what the glass cost (0 on a one-route cable, whose link keeps it in l.paid as always), design}.
   A route is an ordinary dark fiber link (own, sub) with cs: its system and cg: its segments in order from l.a to l.b;
   its seaPath is theirs joined, and l.fp: the fiber pairs it owns on every segment it runs over, wired POP to POP at the
   BUs when the system is built (fibre-pair switching). It lights l.pairs of them; no other route can take them. The
   routes' fp over a segment fit its cap, and pairs no route was given are spare: a new route, a branch or a remote BU
   reconfiguration (OWNSYS_PAIR_FEE, no ship, no outage) can take them only where they are spare all the way. A cut
   names one segment ('own:'+id+':'+i) and downs only the routes over it; on a system of one segment it names the
   trench, as every cable of your own always did, and the trench still downs every route of the system.
   One build at a time: the routes of a build share its ready day, its ships and its delays (setCableReady).
   Prices: the glass by the km and a landing station per landing as for any cable of your own, a ROADMaster per route,
   OWNSYS_PAIR_FEE for each pair a route is given beyond the 8 of a plain cable of your own (sysPairFee, the same
   per pair as giving it more later, so there is no cheaper way round), OWNSYS_BU for each BU laid with the trunk and OWNSYS_STUB for a stub (a BU with a capped stub of cable). Splicing a BU
   into a live trunk later adds a ship visit, mobilisation and about a week at sea (OWNSYS_SEA days at LAY_DAY).
   A city beyond an end of the trunk (its splice point within OWNSYS_EXT_KM of that end landing) can instead have the
   cable extended to it: new trunk from that landing, which becomes in line; no BU, no splice, no outage. */
// OWNSYS_PAIRS: fiber pairs in the glass of a system laid now (older glass keeps its 8, the cap stored per segment).
const OWNSYS_PAIRS=24,OWNSYS_MAX=8,OWNSYS_BU=2000000,OWNSYS_STUB=2500000,OWNSYS_SEA=8,OWNSYS_SPLICE=4,OWNSYS_PAIR_FEE=250000,OWNSYS_EXT_KM=50;
// A spare branching unit goes near the coast: open sea (a navigable grid node) within SP_COAST km of the city. A system
// may land in an inland hub within SP_INLAND km of the sea (Paris, Milan, Berlin), coming ashore and running on overland,
// as real ones backhaul from Le Havre, Genoa or Rostock (#552); farther in (Frankfurt, Johannesburg) it lands at the coast.
// A plain cable of two landings may still backhaul to any hub (#416).
// A few rings of the sea grid round the city, worked out once per city.
// A country with no coastal city in the game lands its cables at the inland city that stands in for it (Cairo for
// Alexandria and Suez, Santiago for Valparaíso, Dhaka for Cox's Bazar): the one most catalog cables land at counts as coastal.
const SP_INLAND=200,spLand=c=>spCoast(c)||(seaPorts(c)[0]?.d??Infinity)<=SP_INLAND;
const sysFar=c=>tr('own_sys.city_is_too_far_from_the_sea',{city:CITY[c].name,km:SP_INLAND});
const SP_COAST=65,SP_COAST_C=new Map(),SP_SHORE_C=new Map();
function spCoast(c){let v=SP_COAST_C.get(c);if(v!==undefined)return v;
  v=spShore(c);if(!v){const cc=CITY[c].cc,ls=CITIES.filter(x=>x.cc===cc&&landing(x.id));
    if(!ls.some(x=>spShore(x.id))){const n=x=>CABLE_PAIRS.filter(q=>q.a===x||q.b===x).length;v=ls.map(x=>x.id).sort((a,b)=>n(b)-n(a)||(a<b?-1:1))[0]===c;}}
  SP_COAST_C.set(c,v);return v;}
function spShore(c){let v=SP_SHORE_C.get(c);if(v!==undefined)return v;const C=CITY[c],k=SEA_NAV.step*111*Math.max(0.2,Math.cos(C.lat*Math.PI/180));
  const cx=Math.round((seaLon(C.lon)+180)/SEA_NAV.step)%SEA_NAV.nx,cy=Math.round((C.lat+80)/SEA_NAV.step);v=false;seaLand(C.lon,C.lat);
  for(let r=0;r<=Math.ceil(SP_COAST/k)+1&&!v;r++)for(let dy=-r;dy<=r&&!v;dy++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
    const x=(cx+dx+SEA_NAV.nx)%SEA_NAV.nx,y=cy+dy,id=y*SEA_NAV.nx+x;if(seaWater(x,y)&&seaNode(x,y)&&hav(C.lon,C.lat,...seaPoint(id))<=SP_COAST&&seaOpen(id)){v=true;break;}}
  SP_SHORE_C.set(c,v);return v;}
// A system by id, or null: ids come from saves, the agent facade and data-args, so never a key inherited from Object.
const sysGet=id=>typeof id==='string'&&S&&S.cabsys&&own(S.cabsys,id)?S.cabsys[id]:null;
const sysOf=l=>l&&sysGet(l.cs);
// Bumped wherever a system gains or loses glass, a BU or a landing (lay, branch, call-off, prune), for the map's caches.
let SYS_V=0;
const sysKey=(id,i)=>'own:'+id+':'+i;
const sysKm=(s,cg)=>cg.reduce((k,i)=>k+s.segs[i].km,0);
const sysCity=(s,n)=>typeof n==='string'?n:s.bus[n]&&s.bus[n].c||null;
// The segments from landing a to landing b in order (a system is a tree: there is one way), or null.
function sysPath(s,a,b){if(a===b)return null;const prev=new Map([[a,-1]]),q=[a];
  while(q.length&&!prev.has(b)){const u=q.shift();s.segs.forEach((g,i)=>{const v=g.a===u?g.b:g.b===u?g.a:undefined;if(v!==undefined&&!prev.has(v)){prev.set(v,i);q.push(v);}});}
  if(!prev.has(b))return null;const out=[];for(let u=b;u!==a;){const i=prev.get(u),g=s.segs[i];out.unshift(i);u=g.a===u?g.b:g.a;}return out;}
// A route's path on the map: its segments' points joined, from a.
function sysPts(s,cg,a){let at=a;const out=[];for(const i of cg){const g=s.segs[i],fw=g.a===at,P=fw?g.pts:g.pts.slice().reverse();at=fw?g.b:g.a;for(let j=out.length?1:0;j<P.length;j++)out.push(P[j].slice());}return out;}
// The trunk's nodes in order from its first landing (legs left out).
function sysTrunk(s){const T=s.segs.filter(g=>!g.l),deg=new Map();for(const g of T)for(const n of [g.a,g.b])deg.set(n,(deg.get(n)||0)+1);
  let at=s.lands&&deg.get(s.lands[0])===1?s.lands[0]:([...deg].find(([n,d])=>d===1&&typeof n==='string')||[])[0];const out=[at],seen=new Set(out);
  for(;;){const g=T.find(g=>g.a===at&&!seen.has(g.b)||g.b===at&&!seen.has(g.a));if(!g)break;at=g.a===at?g.b:g.a;seen.add(at);out.push(at);}return out;}
// Landings and how each lands, read off the glass.
// A route is two-way (a fiber pair is one fiber each way), so a–b and b–a are the same route. New routes keep their
// ends in landing order (sysOrd); sysRoute finds a route either way round.
const sysOrd=(lands,a,b)=>lands.indexOf(a)<=lands.indexOf(b)?[a,b]:[b,a];
const sysRoute=(id,a,b)=>S.links.find(l=>l.cs===id&&(l.a===a&&l.b===b||l.a===b&&l.b===a));
function sysLands(s){const t=sysTrunk(s),lands=[],kinds=[];
  t.forEach((n,i)=>{if(typeof n==='string'){lands.push(n);kinds.push(i===0||i===t.length-1?'e':'in');}else if(s.bus[n]&&s.bus[n].c){lands.push(s.bus[n].c);kinds.push('br');}});
  s.lands=lands;s.kinds=kinds;return s;}
// The fiber pairs a route owns, and the pairs given to routes on each segment (routes under construction too).
const sysFp=l=>Math.max(1,l.fp|0);
// Those it lights: none while it is being built.
const sysLit=l=>l.ready>S.day?0:Math.max(1,l.pairs|0);
function sysAlloc(s){const u=s.segs.map(()=>0);for(const l of S.links)if(l.cs===s.id&&Array.isArray(l.cg))for(const i of l.cg)if(u[i]!==undefined)u[i]+=sysFp(l);return u;}
// Pairs spare on every segment of cg: what a new route, a branch or more pairs for a route may take.
const sysSpare=(s,cg)=>{const u=sysAlloc(s);return cg.length?Math.min(...cg.map(i=>s.segs[i].cap-u[i])):0;};
// The most pairs a route may light: its own (pairsMax, 10-catalog/50-dark-fiber.js).
const sysPairsMax=sysFp;
// A number of pairs asked for: 1 unless a whole number, at most a segment's.
const sysN=n=>n==null?1:Number.isInteger(+n)&&+n>=1?Math.min(+n,OWNSYS_PAIRS):1;
// What a new route's n pairs cost beyond the glass: the first SUB_PAIRS_MAX come with it, the rest are paid by the pair.
const sysPairFee=n=>Math.max(0,n-SUB_PAIRS_MAX)*Math.round(OWNSYS_PAIR_FEE*hwMul('build'));
// Why k spare pairs on where are not enough.
const sysShort=(where,name,k,cap)=>k<1?tr('own_sys.no_free_fiber_pairs_on_where',{where,name,n:cap}):trn('own_sys.only_n_spare_on_where',k,{where,name});
// A route's cut units (65-cut-units.js), one per segment, or null on a system of one segment (the trench, as ever).
const SYS_U=new WeakMap();
function sysUnits(l){const s=sysOf(l);if(!s||s.segs.length<2||!Array.isArray(l.cg))return null;let u=SYS_U.get(l.cg);if(!u){u=l.cg.map(i=>sysKey(l.cs,i));SYS_U.set(l.cg,u);}return u;}
// What a ref 'own:'+id+':'+i names: {s, i, g}, or null.
function sysSeg(ref){const m=typeof ref==='string'&&/^own:([^:]+):(\d+)$/.exec(ref),s=m&&sysGet(m[1]),i=m?+m[2]:-1;return s&&s.segs[i]?{s,i,g:s.segs[i]}:null;}
// The landings either side of a trunk segment (a BU counts as its branch's landing, a stub as nothing), or a leg's one.
function sysEnds(s,i){const g=s.segs[i];if(g.l)return [sysCity(s,g.b)||sysCity(s,g.a)];const t=sysTrunk(s);let p=Math.min(t.indexOf(g.a),t.indexOf(g.b)),q=p+1;
  while(p>0&&!sysCity(s,t[p]))p--;while(q<t.length-1&&!sysCity(s,t[q]))q++;return [sysCity(s,t[p]),sysCity(s,t[q])];}
// A segment in words: "the Melbourne branch (of X)", "the trunk (of X) between Perth and Sydney". '' for any other ref.
function sysWhere(ref,full){const o=sysSeg(ref);if(!o)return '';const cable=o.s.name||tr('common.your_cable'),e=sysEnds(o.s,o.i).map(c=>CITY[c].name);
  if(o.g.l)return full?tr('cut_where.the_city_branch_of_cable',{city:e[0],cable}):tr('cut_where.the_city_branch',{city:e[0]});
  return full?tr('cut_where.the_trunk_of_cable_between_a_and_b',{cable,a:e[0],b:e[1]}):tr('cut_where.the_trunk_between_a_and_b',{a:e[0],b:e[1]});}
// Which parts of its system a route runs over, for its link panel: '' on a system of one segment.
function sysViaNote(l){const s=sysOf(l);if(!sysUnits(l))return '';const parts=[];
  for(const i of l.cg){const g=s.segs[i],x=g.l?tr('cut_where.the_city_branch',{city:CITY[sysEnds(s,i)[0]].name}):tr('cut_where.the_trunk');if(parts[parts.length-1]!==x)parts.push(x);}
  let list;try{list=new Intl.ListFormat(LANG,{type:'conjunction'}).format(parts);}catch(e){list=parts.join(', ');}
  return `<p class="note">${esc(tr('cut_where.route_on_this_cable_list',{list}))}</p>`;}
// A cut on one segment (50-cable-ships.js shipSeg): where it lies along the route's drawn line, its length, and the
// landing at each of its ends in the route's direction (null at a BU).
function sysShipSeg(i,l){const o=sysSeg(i.ref);if(!o||o.s.id!==l.cs||!Array.isArray(l.cg))return null;const k=l.cg.indexOf(o.i);if(k<0)return null;const s=o.s;
  let at=l.a,x=0;for(let j=0;j<k;j++){const g=s.segs[l.cg[j]];x+=g.pts.length-1;at=g.a===at?g.b:g.a;}
  const g=linkGeom(l),c=g.cum,e=Math.min(c.length-1,x+o.g.pts.length-1),to=o.g.a===at?o.g.b:o.g.a;
  return {t0:c[Math.min(x,c.length-1)],t1:c[e],km:o.g.km,c0:typeof at==='string'?CITY[at]:null,c1:typeof to==='string'?CITY[to]:null};}
// The routes being built with the system (its build under way): they share a ready day.
const sysBuilding=s=>S.links.filter(l=>l.cs===s.id&&l.ready>S.day);
// Day tick: only the first route of a build rolls for delays, and setCableReady moves the rest with it.
const sysFollow=(l,d)=>!!l.cs&&S.links.find(x=>x.cs===l.cs&&x.ready>d)!==l;
// Upkeep: each segment's by the km, shared by the routes over it (a segment with none bills the system's first route).
function sysRecost(s){const R=S.links.filter(l=>l.cs===s.id&&Array.isArray(l.cg));if(!R.length)return;const mo=new Map(R.map(l=>[l,0]));
  s.segs.forEach((g,i)=>{const on=R.filter(l=>l.cg.includes(i)),w=g.km*OWNCAB_OM;if(on.length)for(const l of on)mo.set(l,mo.get(l)+w/on.length);else mo.set(R[0],mo.get(R[0])+w);});
  for(const l of R)l.mo=Math.round(mo.get(l));}
// Amp huts: each segment's are powered once, their upkeep shared by the finished routes over it, as its glass is
// (sysRecost). Map of route -> its share a month; a route of no system is not in it (it pays ampCount(l.km) as ever).
// Real optics: your own land trench is a system of one segment and the pairs lit in it are its routes, so its huts
// (HUT_MO per 100 km) are paid once: n pairs pay a share of 1/n each, one chain in all, however many are lit.
// Fibers that share a trench since a join of some of its pairs share its huts too (trHuts()).
function sysAmpMo(day){const out=new Map(),by=new Map(),rw=optRw();let tu=null;const use=()=>tu||(tu=trUse());if(!S.cabsys&&!rw)return out;
  for(const l of S.links){if(rw&&l.kind==='df'&&l.own&&!l.sub&&!l.cs&&!(l.ready>day)){out.set(l,ampCount(l.km)*HUT_MO*hutX(l)*trHuts(l,use));continue;}
   if(!l.cs||!Array.isArray(l.cg)||l.ready>day)continue;const s=sysGet(l.cs);if(!s)continue;let a=by.get(s);if(!a)by.set(s,a=[]);a.push(l);}
  for(const [s,R] of by)s.segs.forEach((g,i)=>{const on=R.filter(l=>l.cg.includes(i));if(!on.length)return;const w=ampCount(g.km)*AMP_MO/on.length;for(const l of on)out.set(l,(out.get(l)||0)+w);});
  for(const [l,w] of out)out.set(l,Math.round(w));return out;}
// The amp huts along a route (on a system, every segment's it runs over) and what it pays for them a month.
function linkAmps(l){const s=sysOf(l);if(!s||!Array.isArray(l.cg)){const x=l.sub?1:hutX(l);return {n:x?ampCount(l.km):0,mo:ampCount(l.km)*(l.own&&!l.sub&&optRw()?HUT_MO*trHuts(l,trUse):AMP_MO)*x};}
  const n=l.cg.reduce((k,i)=>k+(s.segs[i]?ampCount(s.segs[i].km):0),0),m=sysAmpMo(Math.max(S.day,l.ready||0)).get(l);return {n,mo:m===undefined?n*AMP_MO:m};}
// A system with no route left is given up.
function sysPrune(){if(!S.cabsys)return;for(const k of Object.keys(S.cabsys))if(!S.links.some(l=>l.cs===k)){delete S.cabsys[k];SYS_V++;}}
// A one-route cable keeps its price on its link; once it grows, the system holds it.
function sysOwnPaid(s){if(s.paid>0)return;const r=S.links.find(l=>l.cs===s.id);s.paid=r&&r.paid>0?r.paid:ownCabCost(r?r.km:0);if(r)delete r.paid;}
// The upgrades a route of this length needs to be lit at all, or null when nothing can light it.
const sysUps=km=>{const k=seaLack(km,{});return k.includes('design')?null:Object.fromEntries(k.map(x=>[x,true]));};
const sysUpsCost=(up,km)=>Object.keys(SUB_UPGRADES).reduce((c,k)=>c+(up[k]?subUpgradeCost({km},k):0),0);
const sysTooFar=km=>tr('own_cable.km_km_is_more_than_any',{km:Math.round(km).toLocaleString(),max:Math.round(SUB_MAXKM()).toLocaleString()});
const sysName=()=>{const used=new Set(S.links.map(l=>l.cname).filter(Boolean));return OWNCAB_NAMES.find(n=>!used.has(n))||`${pick(OWNCAB_NAMES)} ${used.size+1}`;};

/* ---------- planning a system ---------- */
// A leg's survey: the planner's marine router from a point at sea instead of a city (standard design). Remembered.
const SYS_SURVEY=new Map();
function sysSurvey(p,c){seaSync();const k=p[0].toFixed(3)+','+p[1].toFixed(3)+'|'+c+'|'+[...SEA_NAV.closed].join(',');if(SYS_SURVEY.has(k))return SYS_SURVEY.get(k);
  let r=null;const s=seaSnap(p),PC=seaPorts(c),C=CITY[c];
  if(s!=null&&PC.length)for(const [pen,m,all] of [[1,0.5,false],[0,0,true]]){const ends=all?PC:seaNear(PC);if(!ends.length)continue;
    const raw=seaSearch([{id:s,d:hav(...p,...seaPoint(s))}],ends,[C.lon,C.lat],pen);if(!raw)continue;
    const pts=seaDensify(seaGreat([p,...seaSimplify(raw,m),[C.lon,C.lat]],m));r={pts,km:seaLength(pts)};break;}
  SYS_SURVEY.set(k,r);return r;}
// A plan, tidied: {lands: in trunk order, br: the middle landings on a branch (the rest are in line), routes: [[a,b,n]]
// or "a-b:n,c-d" (n: the fiber pairs the route owns, 1 if left out), stubs: cities (or [lon,lat]) a stub goes nearest, design, up: {terminal, engineering} or null for "what
// each route needs"}.
function sysPlan(p){p=p&&typeof p==='object'?p:{};const lands=Array.isArray(p.lands)?p.lands.filter(c=>isCity(c)):[],n=lands.length,br=Array.isArray(p.br)?p.br:[];
  const kinds=lands.map((c,i)=>i===0||i===n-1?'e':br.includes(c)?'br':'in'),seen=new Set(),routes=[];
  for(const r of typeof p.routes==='string'?p.routes.split(',').map(x=>{const [ab,n]=x.trim().split(':');return n===undefined?ab.split('-'):[...ab.split('-'),n];}):Array.isArray(p.routes)?p.routes:[]){
    if(!Array.isArray(r)||r.length<2||r.length>3||r[0]===r[1]||!lands.includes(r[0])||!lands.includes(r[1]))continue;const k=[r[0],r[1]].sort().join('|');if(!seen.has(k)){seen.add(k);routes.push([...sysOrd(lands,r[0],r[1]),sysN(r[2])]);}}
  const stubs=(Array.isArray(p.stubs)?p.stubs:[]).filter(x=>isCity(x)||Array.isArray(x)&&x.length===2&&x.every(Number.isFinite)).slice(0,OWNSYS_MAX);
  const up=p.up&&typeof p.up==='object'?{terminal:!!p.up.terminal,engineering:!!p.up.engineering}:null;
  return {lands,kinds,routes,stubs,design:own(SEA_DESIGNS,p.design)?p.design:'standard',up};}
// Where on a path a BU goes: the point at sea nearest ll, strictly between lo and hi, not one taken. -1 if none.
function sysAt(T,ll,lo,hi,taken){let bi=-1,bd=Infinity;for(let i=lo+1;i<hi;i++){const p=T[i];if(taken&&taken.has(i)||seaLand(p[0],p[1]))continue;const d=hav(p[0],p[1],ll[0],ll[1]);if(d<bd){bd=d;bi=i;}}return bi;}
// The glass of a plan: the trunk from landing to in-line landing on the planner's marine routes, a BU on it nearest each
// branch landing (in order), the legs, the stubs. {segs, bus, km: glass, pay: km priced (a design pays for at least the
// shortest survey, as seaQuote() does)} or {why}.
function sysGeom(P){const {lands,kinds,design}=P,n=lands.length,an=[],T=[],nodes=[],pieces=[];let pay=0;
  for(let i=0;i<n;i++)if(kinds[i]!=='br')an.push(i);
  for(let j=0;j+1<an.length;j++){const a=lands[an[j]],b=lands[an[j+1]];
    const w=n===2?ownCabWhy(a,b):!seaReady(a,b)?tr('own_cable.surveying_a_sea_route'):!seaRoutes(a,b).length?tr('own_cable.no_navigable_sea_route_connects'):'';if(w)return {why:w};
    const q=seaQuote(a,b,design);if(!q.pts)return {why:tr('own_cable.no_navigable_sea_route_connects')};
    const s0=T.length?T.length-1:0;T.push(...q.pts.slice(T.length?1:0).map(p=>p.slice()));pieces.push({s:s0,e:T.length-1,km:q.km});nodes.push({i:s0,n:a});pay+=Math.max(seaRoutes(a,b)[0].km,q.km);}
  nodes.push({i:T.length-1,n:lands[n-1]});
  const bus=[],taken=new Set(nodes.map(o=>o.i));let last=-1,lp=-1;
  for(let k=1;k<n-1;k++){if(kinds[k]!=='br')continue;const j=an.findIndex((x,m)=>x<k&&an[m+1]>k),pc=pieces[j],C=CITY[lands[k]];if(j!==lp){lp=j;last=pc.s;}
    const bi=sysAt(T,[C.lon,C.lat],last,pc.e,taken);if(bi<0)return {why:tr('own_sys.no_spot_at_sea_for_a',{city:C.name})};
    const leg=sysSurvey(T[bi],lands[k]);if(!leg)return {why:tr('own_cable.no_navigable_sea_route_connects')};bus.push({i:bi,c:lands[k],leg});taken.add(bi);last=bi;}
  for(const x of P.stubs){const ll=typeof x==='string'?[CITY[x].lon,CITY[x].lat]:x,bi=sysAt(T,ll,0,T.length-1,taken);if(bi<0)return {why:tr('own_sys.no_spot_at_sea_for_a_stub')};bus.push({i:bi,c:null});taken.add(bi);}
  bus.sort((x,y)=>x.i-y.i);bus.forEach((b,k)=>nodes.push({i:b.i,n:k}));nodes.sort((x,y)=>x.i-y.i);
  const segs=[];for(let k=0;k+1<nodes.length;k++){const u=nodes[k],v=nodes[k+1],pts=T.slice(u.i,v.i+1).map(p=>p.slice());segs.push({a:u.n,b:v.n,pts,km:seaLength(pts),cap:OWNSYS_PAIRS,s:u.i});}
  // each piece of trunk keeps the survey's length exactly, whatever the rounding of its parts
  for(const pc of pieces){const in_=segs.filter(g=>g.s>=pc.s&&g.s<pc.e),d=pc.km-in_.reduce((k,g)=>k+g.km,0);in_[in_.length-1].km=Math.max(1,in_[in_.length-1].km+d);}
  for(const g of segs)delete g.s;
  bus.forEach((b,k)=>{if(b.leg)segs.push({a:k,b:b.c,pts:b.leg.pts.map(p=>p.slice()),km:b.leg.km,cap:OWNSYS_PAIRS,l:1});});
  const legs=segs.filter(g=>g.l).reduce((k,g)=>k+g.km,0);
  return {segs,bus:bus.map(b=>({p:T[b.i].slice(),c:b.c})),km:segs.reduce((k,g)=>k+g.km,0),pay:pay+legs};}
// What a plan costs and takes. {plan, cost (without new POPs), pop (new POPs), days, km (all the glass), mo, segs, bus,
// routes: [{a, b, n, cg, km, ms}], up, why: '' or the reason it cannot be laid}; segs[i].used: the pairs the routes take
// on it (filled in when it refuses for too many). Two landings and one route price exactly as seaQuote() does.
// Geopolitics (ownCabWhy() for a plain cable): no landing in a state gateway's country next to another country's, and no
// US landing on the same glass as a foreign adversary's. Between every pair of landings, or between c and each of them.
const sysGeoWhy=(xs,c)=>{for(const a of xs)for(const b of c?[c]:xs){if(a===b)continue;const g=geoGateCc(a,b);if(g)return isleWhyAB(a,b)||tr('geopolitics.own_cable_gate',{country:ccName(g)});const f=geoOwnCabWhy(a,b);if(f)return f;}return '';};
function sysQuote(p){const P=sysPlan(p),{lands,routes}=P,n=lands.length,o={plan:P,cost:0,pop:0,days:0,km:0,mo:0,segs:[],bus:[],routes:[],up:{},why:''},no=w=>(o.why=w,o);
  if(!cabOpen())return no(tr('own_cable.your_own_subsea_cable_needs_level',{n:CAB_LV}));
  if(n<2||n>OWNSYS_MAX||new Set(lands).size!==n)return no(tr('own_sys.a_system_has_2_to_n_landings',{n:OWNSYS_MAX}));
  for(const c of lands){if(!landing(c))return no(tr('own_cable.city_has_no_cable_landing_station',{city:CITY[c].name}));if(n>2&&!spLand(c))return no(sysFar(c));if(cnCity(c))return no(tr('own_cable.nobody_gives_a_foreign_network_a'));if(!S.pops[c]&&!cityOn(c))return no(popOffWhy(c));}
  if(n===2?!S.pops[lands[0]]:!lands.some(c=>S.pops[c]))return no(linkFromWhy(lands[0]));
  if(!routes.length)return no(tr('own_sys.light_at_least_one_route'));
  for(const [a,b] of routes){const nt=noTalk(a,b);if(nt)return no(tr(nt));}
  {const w=sysGeoWhy(lands);if(w)return no(w);}
  const G=sysGeom(P);if(G.why)return no(G.why);
  const use=G.segs.map(()=>0),up={terminal:false,engineering:false};
  for(const [a,b,k] of routes){const cg=sysPath(G,a,b),km=sysKm(G,cg);for(const i of cg)use[i]+=k;
    if(P.up){const lack=seaLack(km,P.up);if(lack.length)return no(lack[0]==='design'?tr('own_cable.this_design_s_route_is_km',{km:km.toLocaleString()}):tr('own_cable.km_km_is_too_far_for',{km:km.toLocaleString(),what:lack.length>1?tr('own_cable.a_and_b',{a:tr(SUB_UPGRADES[lack[0]].n),b:tr(SUB_UPGRADES[lack[1]].n)}):tr(SUB_UPGRADES[lack[0]].n)}));}
    else{const u=sysUps(km);if(!u)return no(sysTooFar(km));for(const k in u)up[k]=true;}
    o.routes.push({a,b,n:k,cg,km,ms:linkLat({a,b,kind:'df',own:true,sub:true,km,seaDesign:P.design})});}
  o.km=G.km;o.segs=G.segs.map((g,i)=>({...g,used:use[i]}));o.bus=G.bus;
  const over=use.findIndex((x,i)=>x>G.segs[i].cap);
  if(over>=0){const g=G.segs[over],e=sysEnds({lands,segs:G.segs,bus:G.bus},over).map(c=>c?CITY[c].name:'?');
    return no(tr('own_sys.routes_over_where_want_n_pairs',{where:g.l?tr('cut_where.the_city_branch',{city:e[0]}):tr('cut_where.the_trunk_between_a_and_b',{a:e[0],b:e[1]}),n:use[over],cap:g.cap}));}
  o.up=P.up||up;const D=SEA_DESIGNS[P.design],nBr=G.bus.filter(b=>b.c).length,nSt=G.bus.length-nBr;
  o.cost=Math.round(Math.round((n*OWNCAB_LAND+G.pay*OWNCAB_KM+routes.length*DF_SYS.roadm.cost+nBr*OWNSYS_BU+nSt*OWNSYS_STUB)*hwMul('build'))*D.cost);
  o.days=Math.round(ownCabDays(G.pay)*D.time)+Math.max(0,...o.routes.map(r=>geoSurveyDays(r.a,r.b)));
  for(const k of Object.keys(SUB_UPGRADES))if(o.up[k]){for(const r of o.routes)o.cost+=subUpgradeCost({km:r.km},k);o.days+=leadDays(SUB_UPGRADES[k].days);}
  for(const r of o.routes)o.cost+=sysPairFee(r.n);
  o.pop=lands.reduce((c,x)=>c+(S.pops[x]?0:popCost(x)),0);
  // amp huts by the segment, powered once however many routes cross it (sysAmpMo)
  o.mo=Math.round(G.km*OWNCAB_OM)+G.segs.reduce((c,g,i)=>c+(o.routes.some(r=>r.cg.includes(i))?ampCount(g.km)*AMP_MO:0),0);return o;}
// Lay a quoted system (the caller has checked and paid): POPs, the system, its routes. Returns the system.
function sysLay(q,name){const P=q.plan,id=uid(),s={id,name:String(name||sysName()).slice(0,60),tr:'own:'+id,lands:[],kinds:[],bus:q.bus.map(b=>({p:b.p.slice(),c:b.c})),
    segs:q.segs.map(({used,...g})=>({...g,pts:g.pts.map(p=>p.slice())})),bk:q.km,bs:q.segs.map((g,i)=>i),paid:0,design:P.design};
  sysLands(s);if(!S.cabsys)S.cabsys={};S.cabsys[id]=s;SYS_V++;
  for(const c of P.lands)if(!S.pops[c]){S.pops[c]={day:S.day,bb:null,boost:0,down:0,routers:1,gen:false,rgen:0};popStdApply(c);}
  const ready=S.day+q.days;
  q.routes.forEach((r,k)=>{const l={id:k?uid():id,a:r.a,b:r.b,kind:'df',own:true,sub:true,seaDesign:P.design,seaPath:sysPts(s,r.cg,r.a),sys:'roadm',ch:[],km:r.km,cable:null,cname:s.name,mo:0,trench:s.tr,cut:0,day:S.day,ready,spares:false,pairs:1,fp:r.n||1,cs:id,cg:r.cg.slice()};
    for(const k of Object.keys(SUB_UPGRADES))if(q.up[k])l['sub'+k]=ready;S.links.push(l);});
  // one route: the price stays on its link, as on every cable of your own before systems
  if(q.routes.length===1)S.links[S.links.length-1].paid=q.cost;else s.paid=q.cost;
  sysRecost(s);return s;}

/* ---------- growing a system ---------- */
// Lighting one more route between two landings with n pairs of its own: a ROADMaster at each end and n pairs spare on
// every segment it crosses. A route over glass still being laid joins that build; otherwise it is lit at once.
// {cost, pop, days, ready, km, cg, n, up, why}.
function sysLightQuote(id,a,b,n=1){n=sysN(n);const s=sysGet(id),o={cost:0,pop:0,days:0,ready:S.day,km:0,cg:null,n,up:{},why:''},no=w=>(o.why=w,o);
  if(!s)return no(tr('own_sys.that_is_not_one_of_your'));const name=s.name||tr('common.your_cable');
  if(!s.lands.includes(a)||!s.lands.includes(b)||a===b)return no(tr('own_sys.pick_two_landings_of_name',{name}));
  [a,b]=sysOrd(s.lands,a,b);if(sysRoute(id,a,b))return no(tr('own_sys.a_b_is_already_lit',{a:CITY[a].name,b:CITY[b].name,name}));
  const nt=noTalk(a,b);if(nt)return no(tr(nt));for(const c of [a,b])if(!S.pops[c]&&!cityOn(c))return no(popOffWhy(c));
  const cg=sysPath(s,a,b),u=sysAlloc(s);if(!cg)return no(tr('own_sys.pick_two_landings_of_name',{name}));
  for(const i of cg)if(s.segs[i].cap-u[i]<n)return no(sysShort(sysWhere(sysKey(id,i),false),name,s.segs[i].cap-u[i],s.segs[i].cap));
  const km=sysKm(s,cg),up=sysUps(km);if(!up)return no(sysTooFar(km));
  const b0=sysBuilding(s)[0],ready=b0&&cg.some(i=>(s.bs||[]).includes(i))?b0.ready:S.day;
  Object.assign(o,{cg,km,up,ready,days:ready-S.day,pop:[a,b].reduce((c,x)=>c+(S.pops[x]?0:popCost(x)),0),cost:Math.round(DF_SYS.roadm.cost*hwMul('build'))+sysUpsCost(up,km)+sysPairFee(n)});return o;}
// Light it (checked and paid by the caller). Returns the new link.
function sysLightGo(id,a,b,q){const s=sysGet(id);[a,b]=sysOrd(s.lands,a,b);const b0=q.ready>S.day?sysBuilding(s)[0]:null;sysOwnPaid(s);
  for(const c of [a,b])if(!S.pops[c]){S.pops[c]={day:S.day,bb:null,boost:0,down:0,routers:1,gen:false,rgen:0};popStdApply(c);}
  const l={id:uid(),a,b,kind:'df',own:true,sub:true,seaDesign:s.design||'standard',seaPath:sysPts(s,q.cg,a),sys:'roadm',ch:[],km:q.km,cable:null,cname:s.name,mo:0,trench:s.tr,cut:0,day:b0?b0.day:S.day,ready:q.ready,spares:false,pairs:1,fp:q.n||1,paid:q.cost,cs:id,cg:q.cg.slice()};
  if(b0){if(b0.ship2)l.ship2=1;if(b0.lay)l.lay={...b0.lay};}
  for(const k of Object.keys(SUB_UPGRADES))if(q.up[k])l['sub'+k]=Math.max(q.ready,S.day+leadDays(SUB_UPGRADES[k].days));
  l.cut=Math.max(0,...S.inc.filter(i=>LINKCUT_TR.includes(i.type)&&cutHits(l,i.ref)).map(i=>i.until));
  S.links.push(l);sysRecost(s);return l;}
// More pairs for a route: n of those spare on every segment it crosses, switched over at the BUs from shore (no ship, no
// outage), for a fee per pair. Pairs once given are never taken back. {cost, n, spare, why}.
// A route's first SUB_PAIRS_MAX pairs are free whenever it gets them, as at build: only those beyond are paid for.
function sysPairsQuote(lid,n=1){n=sysN(n);const l=S.links.find(x=>x.id===lid),s=sysOf(l),f=l&&s?sysFp(l):0,o={cost:sysPairFee(f+n)-sysPairFee(f),n,spare:0,why:''};
  if(!s||!Array.isArray(l.cg)){o.why=tr('own_sys.that_is_not_one_of_your');return o;}const u=sysAlloc(s),name=s.name||tr('common.your_cable');
  o.spare=Math.max(0,sysSpare(s,l.cg));for(const i of l.cg)if(s.segs[i].cap-u[i]<n){o.why=sysShort(sysWhere(sysKey(s.id,i),false),name,s.segs[i].cap-u[i],s.segs[i].cap);break;}return o;}
// Give them (checked and paid by the caller).
function sysPairsGo(l,q){const s=sysOf(l);sysOwnPaid(s);s.paid+=q.cost;l.fp=sysFp(l)+q.n;}
// Where a branch to ll would be spliced in: the trunk point at sea nearest it. {j: the segment, idx, p, d: km} or null.
function sysSpliceAt(s,ll){let o=null;s.segs.forEach((g,j)=>{if(g.l)return;const i=sysAt(g.pts,ll,0,g.pts.length-1);if(i<0)return;
  const d=hav(g.pts[i][0],g.pts[i][1],ll[0],ll[1]);if(!o||d<o.d)o={j,idx:i,p:g.pts[i].slice(),d};});return o;}
// The end landing the cable would be extended from to reach c: the one its splice point lies within OWNSYS_EXT_KM of
// (c lies beyond that end, so a BU there would sit just off it). null when c is better reached by a branch.
function sysExtFrom(s,c){if(!s||!isCity(c))return null;const C=CITY[c],sp=sysSpliceAt(s,[C.lon,C.lat]);if(!sp)return null;const T=sysTrunk(s);
  const e=[T[0],T[T.length-1]].filter(x=>typeof x==='string').map(x=>({x,d:hav(sp.p[0],sp.p[1],CITY[x].lon,CITY[x].lat)})).sort((a,b)=>a.d-b.d)[0];
  return e&&e.d<=OWNSYS_EXT_KM?e.x:null;}
// Apply a branch to a system (or to a copy, for a quote): a BU spliced into trunk segment j at point idx (it splits in
// two: j keeps the side of its a, a new segment the side of its b) or a stub BU taken; then the leg. An extension
// (bu 'ext') adds trunk from end landing ext instead, and a new first landing stays first. {m: the leg or the new trunk,
// n: the new trunk half or -1, a0: segment j's old a}.
function sysGraft(s,q){let bu=q.bu,n=-1,a0=null;
  if(bu==='ext'){if(sysTrunk(s)[0]===q.ext)s.lands=[q.c,...s.lands];const m=s.segs.length;s.segs.push({a:q.ext,b:q.c,pts:q.leg.pts.map(p=>p.slice()),km:q.leg.km,cap:OWNSYS_PAIRS});return {m,n,a0};}
  if(q.j>=0){const g=s.segs[q.j],P=g.pts,k1=Math.min(g.km-1,Math.max(1,seaLength(P.slice(0,q.idx+1))));bu=s.bus.length;s.bus.push({p:q.p.slice(),c:q.c});a0=g.a;
    n=s.segs.length;s.segs.push({a:bu,b:g.b,pts:P.slice(q.idx).map(p=>p.slice()),km:g.km-k1,cap:g.cap});s.segs[q.j]={...g,b:bu,pts:P.slice(0,q.idx+1).map(p=>p.slice()),km:k1};}
  else s.bus[bu]={...s.bus[bu],c:q.c};
  const m=s.segs.length;s.segs.push({a:bu,b:q.c,pts:q.leg.pts.map(p=>p.slice()),km:q.leg.km,cap:OWNSYS_PAIRS,l:1});return {m,n,a0};}
// A branch to c: from stub BU bu (no outage, the leg only), by extending the cable from an end landing (bu 'ext', when
// sysExtFrom offers it: new trunk, no BU, no outage) or, without either, spliced into the trunk where it passes
// nearest c (the routes over that segment are down for OWNSYS_SPLICE days, and the ship visit costs more). New routes from
// c to each landing in to (default: both trunk ends), each with n pairs: spare ones first, then where a segment is short,
// pairs the routes over it own but do not light (the most unlit first; a lit pair is never taken). {cost, pop, bu$,
// days, ready, km: the leg (or new trunk), p, j, idx, bu, ext: the landing extended from, splice, leg, n, routes: [{a, b, n, cg, km, ms}], take: [{lid, n}] the pairs
// taken from routes, up, down: ids of the routes the splice takes down, out: its days, why}.
function sysBranchQuote(id,c,bu,to,n=1){n=sysN(n);const s=sysGet(id),o={cost:0,pop:0,bu$:0,days:0,ready:S.day,km:0,p:null,j:-1,idx:-1,bu:-1,ext:'',splice:false,leg:null,n,routes:[],take:[],up:{},down:[],out:0,lands:[],near:[],why:''},no=w=>(o.why=w,o);
  if(!s)return no(tr('own_sys.that_is_not_one_of_your'));const name=s.name||tr('common.your_cable');
  if(!cabOpen())return no(tr('own_cable.your_own_subsea_cable_needs_level',{n:CAB_LV}));
  if(sysBuilding(s).length)return no(tr('own_sys.a_ship_is_already_working_on',{name}));
  if(!isCity(c)||s.lands.includes(c))return no(tr('own_sys.pick_a_city_that_is_not',{name}));
  if(s.lands.length>=OWNSYS_MAX)return no(tr('own_sys.a_system_has_2_to_n_landings',{n:OWNSYS_MAX}));
  if(!landing(c))return no(tr('own_cable.city_has_no_cable_landing_station',{city:CITY[c].name}));if(!spLand(c))return no(sysFar(c));if(cnCity(c))return no(tr('own_cable.nobody_gives_a_foreign_network_a'));
  if(!S.pops[c]&&!cityOn(c))return no(popOffWhy(c));
  const T=sysTrunk(s),ends=[T[0],T[T.length-1]],dst=[...new Set(Array.isArray(to)&&to.length?to:ends)];if(!dst.every(x=>s.lands.includes(x)))return no(tr('own_sys.pick_two_landings_of_name',{name}));
  for(const x of dst){const nt=noTalk(x,c);if(nt)return no(tr(nt));}
  {const w=sysGeoWhy(s.lands,c);if(w)return no(w);}
  const C=CITY[c],ll=[C.lon,C.lat];
  if(bu==='ext'){const e=sysExtFrom(s,c);if(!e)return no(tr('own_sys.city_is_not_beyond_an_end',{city:C.name,name}));o.bu='ext';o.ext=e;o.p=[CITY[e].lon,CITY[e].lat];}
  else if(bu!=null&&bu!==-1){const B=Number.isInteger(bu)&&s.bus[bu];if(!B||B.c)return no(tr('own_sys.that_branching_unit_already_has_a'));o.bu=bu;o.p=B.p.slice();}
  else{const sp=sysSpliceAt(s,ll);if(!sp)return no(tr('own_sys.no_spot_at_sea_for_a',{city:C.name}));o.j=sp.j;o.idx=sp.idx;o.p=sp.p;o.splice=true;}
  const leg=sysSurvey(o.p,c);if(!leg)return no(tr('own_cable.no_navigable_sea_route_connects'));o.leg=leg;o.km=leg.km;o.c=c;
  // the routes, on a copy of the system with the branch in place
  const X={...s,bus:s.bus.map(b=>({...b})),segs:s.segs.map(g=>({...g}))},u=sysAlloc(s),r=sysGraft(X,o);if(r.n>=0)u[r.n]=u[o.j];u[r.m]=0;const add=u.map(()=>0);
  // the landings in order once the branch is in, and the landings either side of its BU (the nearer one first)
  o.lands=sysLands(X).lands;if(!o.ext){const i=o.lands.indexOf(c),nb=[o.lands[i-1],o.lands[i+1]].filter(Boolean).map(x=>({c:x,km:Math.round(hav(o.p[0],o.p[1],CITY[x].lon,CITY[x].lat))})).sort((a,b)=>a.km-b.km);o.near=nb;}
  for(const x of dst){const cg=sysPath(X,x,c),km=sysKm(X,cg),up=sysUps(km);if(!up)return no(sysTooFar(km));for(const i of cg){u[i]+=n;add[i]+=n;}for(const k in up)o.up[k]=true;
    o.routes.push({a:x,b:c,n,cg,km,ms:linkLat({a:x,b:c,kind:'df',own:true,sub:true,km,seaDesign:s.design||'standard'}),up});}
  // short somewhere: take unlit pairs from the routes over it (each route's segments on the copy: a spliced one runs over both halves)
  const R=S.links.filter(l=>l.cs===id&&Array.isArray(l.cg)).map(l=>({l,cg:r.n>=0&&l.cg.includes(o.j)?[...l.cg,r.n]:l.cg,k:0})),free=x=>sysFp(x.l)-x.k-Math.max(1,x.l.pairs|0);
  for(let i=0;i<X.segs.length;i++){let need=u[i]-X.segs[i].cap;if(need<=0)continue;
    for(const x of R.filter(x=>x.cg.includes(i)&&free(x)>0).sort((a,b)=>free(b)-free(a)||(String(a.l.id)<String(b.l.id)?-1:1))){if(need<=0)break;const t=Math.min(need,free(x));x.k+=t;need-=t;for(const j of x.cg)u[j]-=t;}}
  for(let i=0;i<X.segs.length;i++)if(u[i]>X.segs[i].cap)return no(sysShort(i===r.m?o.ext?tr('cut_where.the_trunk_between_a_and_b',{a:CITY[o.ext].name,b:C.name}):tr('cut_where.the_city_branch',{city:C.name}):sysWhere(sysKey(id,i<s.segs.length?i:o.j),false),name,X.segs[i].cap-u[i]+add[i],X.segs[i].cap));
  o.take=R.filter(x=>x.k>0).map(x=>({lid:x.l.id,n:x.k}));
  const hw=hwMul('build');o.bu$=o.splice?Math.round((OWNSYS_BU+SHIP_MOB+OWNSYS_SEA*LAY_DAY)*hw):0;
  o.cost=o.bu$+Math.round((OWNCAB_LAND+leg.km*OWNCAB_KM+dst.length*DF_SYS.roadm.cost)*hw)+o.routes.reduce((k,x)=>k+sysUpsCost(x.up,x.km)+sysPairFee(x.n),0);
  o.days=ownCabDays(leg.km)+(o.splice?leadDays(OWNSYS_SEA):0);o.ready=S.day+o.days;o.pop=S.pops[c]?0:popCost(c);
  if(o.splice){o.out=OWNSYS_SPLICE;o.down=S.links.filter(l=>l.cs===id&&Array.isArray(l.cg)&&l.cg.includes(o.j)).map(l=>l.id);}
  return o;}
// Lay it (checked and paid by the caller): the BU, the leg, the new routes; on a splice the routes over the cut segment
// learn the new half and go down while the ship works. Returns the new routes.
function sysBranchGo(id,q){const s=sysGet(id);sysOwnPaid(s);const c=q.c,bt=[];
  for(const t of q.take||[]){const l=S.links.find(x=>x.id===t.lid);if(!l)continue;const f=sysFp(l);l.fp=Math.max(Math.max(1,l.pairs|0),f-t.n);if(f>l.fp)bt.push({lid:l.id,n:f-l.fp});}
  if(!S.pops[c]){S.pops[c]={day:S.day,bb:null,boost:0,down:0,routers:1,gen:false,rgen:0};popStdApply(c);}
  const r=sysGraft(s,q);
  if(r.n>=0)for(const l of S.links){if(l.cs!==id||!Array.isArray(l.cg))continue;const k=l.cg.indexOf(q.j);if(k<0)continue;
    let at=l.a;for(let j=0;j<k;j++){const g=s.segs[l.cg[j]];at=g.a===at?g.b:g.a;}const cg=l.cg.slice();cg.splice(at===r.a0?k+1:k,0,r.n);l.cg=cg;}
  sysLands(s);SYS_V++;s.bk=q.km;s.bs=[r.m];s.paid+=q.cost;s.bc=q.cost;if(q.bu$>0)s.bb=q.bu$;else delete s.bb;if(bt.length)s.bt=bt;else delete s.bt;
  const out=q.routes.map(x=>{const [a,b]=sysOrd(s.lands,x.a,c),cg=a===x.a?x.cg.slice():x.cg.slice().reverse(),l={id:uid(),a,b,kind:'df',own:true,sub:true,seaDesign:s.design||'standard',seaPath:sysPts(s,cg,a),sys:'roadm',ch:[],km:x.km,cable:null,cname:s.name,mo:0,trench:s.tr,cut:0,day:S.day,ready:q.ready,spares:false,pairs:1,fp:x.n||1,cs:id,cg};
    for(const k of Object.keys(SUB_UPGRADES))if(x.up[k])l['sub'+k]=q.ready;S.links.push(l);return l;});
  if(r.n>=0){const ref=sysKey(id,q.j),hit=S.links.filter(l=>l.ready<=S.day&&cutHits(l,ref));
    if(hit.length){const until=S.day+OWNSYS_SPLICE;for(const l of hit)l.cut=Math.max(l.cut||0,until);
      S.inc.push({id:uid(),type:'splice',ref,start:S.day,until,cost:0,msg:tr('own_sys.ship_cuts_where_to_splice_in',{ship:layName({id}),where:sysWhere(ref,true),city:CITY[c].name,n:OWNSYS_SPLICE})});}}
  sysRecost(s);return out;}
/* Calling off a branch under way, when its last new route is given up (or the system panel's button gives them all up):
   its new glass (a leg, or an extension's trunk) leaves the system, the last segment as sysGraft appended it, so no other
   segment moves. Its BU stays on the seabed as a spare (a spliced one is in the trunk for good), an extension's old end is
   an end again, the unlit pairs it took (s.bt) go back where the segments still have room, and 75% of the unbuilt share
   of what it cost (s.bc) comes back, as for a cable called off mid-build (cabBack). A spliced BU (and the ship visit
   that put it in, s.bb) stays bought: that part comes back neither, or a splice and cancel would sell a spare BU cheap. */
const sysBrSeg=s=>{if(!s||!(s.bc>0)||!Array.isArray(s.bs)||s.bs.length!==1)return -1;const m=s.bs[0];return m>0&&m===s.segs.length-1&&typeof s.segs[m].b==='string'?m:-1;};
const sysOver=(s,m)=>S.links.filter(l=>l.cs===s.id&&Array.isArray(l.cg)&&l.cg.includes(m));
const sysBrBack=(s,l)=>Math.round(Math.max(0,s.bc-(s.bb||0))*0.75*Math.min(1,Math.max(0,l.ready-S.day)/Math.max(1,l.ready-(l.day||0))));
// The branch builds that giving up the routes in lids calls off (of system only, or of any): [{s, c: its landing, back}].
// Worked out before the routes go.
function sysBrOff(lids,only){const out=[];for(const s of only?[only]:Object.values(S.cabsys||{})){const m=sysBrSeg(s);if(m<0)continue;
  const R=sysOver(s,m),b=R.find(l=>l.ready>S.day);if(b&&R.every(l=>lids.has(l.id)))out.push({s,c:s.segs[m].b,back:sysBrBack(s,b)});}return out;}
// The routes of the branch under way on s (over its new glass), or [] when none is being built.
const sysBrRoutes=s=>{const m=sysBrSeg(s),R=m<0?[]:sysOver(s,m);return R.some(l=>l.ready>S.day)?R:[];};
// Take its glass out, once sysBrOff named it and its routes are gone (the caller pays back).
function sysBrDrop(s){const m=sysBrSeg(s);if(m<0||sysOver(s,m).length)return;const g=s.segs[m],c=g.b,ref=sysKey(s.id,m);
  if(typeof g.a==='number'&&s.bus[g.a])s.bus[g.a]={...s.bus[g.a],c:null};s.segs.pop();S.inc=S.inc.filter(i=>i.ref!==ref);s.lands=s.lands.filter(x=>x!==c);sysLands(s);
  const u=sysAlloc(s);for(const t of s.bt||[]){const l=S.links.find(x=>x.id===t.lid&&x.cs===s.id);if(!l||!Array.isArray(l.cg)||!l.cg.length)continue;
    const k=Math.max(0,Math.min(t.n,...l.cg.map(i=>s.segs[i].cap-u[i])));if(k){l.fp=sysFp(l)+k;for(const i of l.cg)u[i]+=k;}}
  s.bs=[];s.paid=Math.max(0,s.paid-Math.max(0,s.bc-(s.bb||0)));delete s.bt;delete s.bc;delete s.bb;SYS_V++;sysRecost(s);}
// The BUs of your systems, for the map: [{x, y, stub}] (projected), worked out again only when the systems change
// (another S.cabsys, a loaded game, or SYS_V bumped).
let SYS_BUS={C:null,n:-1,v:[]};
function sysBus(){const C=S&&S.cabsys||null,n=SYS_V;
  if(!C)return [];if(SYS_BUS.C!==C||SYS_BUS.n!==n){const v=[];for(const s of Object.values(C))for(const b of s.bus){const p=proj(b.p[0],b.p[1]);v.push({x:p[0],y:p[1],stub:!b.c});}SYS_BUS={C,n,v};}
  return SYS_BUS.v;}

/* ---------- saves ---------- */
// A saved system, checked: a tree of segments whose trunk is one line between two landings, every BU on it, a stub with
// no leg, a branch BU with exactly one leg to its landing. Anything off and it is dropped (null).
// A system's id: a key of S.cabsys, so never one of Object's own names ('__proto__', 'constructor').
const sysIdOk=k=>typeof k==='string'&&/^[^:]{1,40}$/.test(k)&&!(k in Object.prototype);
function sysClean(o,k){if(!o||typeof o!=='object'||!sysIdOk(k))return null;
  const LL=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
  if(!Array.isArray(o.bus)||o.bus.length>2*OWNSYS_MAX||!o.bus.every(b=>b&&LL(b.p)&&(b.c==null||isCity(b.c))))return null;
  const bus=o.bus.map(b=>({p:b.p.slice(),c:b.c==null?null:b.c})),node=n=>typeof n==='number'?Number.isInteger(n)&&n>=0&&n<bus.length:isCity(n);
  if(!Array.isArray(o.segs)||!o.segs.length||o.segs.length>4*OWNSYS_MAX)return null;const segs=[];
  for(const g of o.segs){if(!g||!node(g.a)||!node(g.b)||g.a===g.b||!Array.isArray(g.pts)||g.pts.length<2||g.pts.length>2048||!g.pts.every(LL)||!(Number.isFinite(g.km)&&g.km>=1&&g.km<1e5))return null;
    const x={a:g.a,b:g.b,pts:g.pts.map(p=>p.slice()),km:Math.round(g.km),cap:int(g.cap,1,OWNSYS_PAIRS,SUB_PAIRS_MAX)};if(g.l)x.l=1;segs.push(x);}
  const deg=new Map(),tdeg=new Map(),add=(m,n)=>m.set(n,(m.get(n)||0)+1);for(const g of segs){add(deg,g.a);add(deg,g.b);if(!g.l){add(tdeg,g.a);add(tdeg,g.b);}}
  if(deg.size!==segs.length+1)return null;
  const s={id:k,segs,bus};{const seen=new Set([segs[0].a]),q=[segs[0].a];while(q.length){const u=q.shift();for(const g of segs){const v=g.a===u?g.b:g.b===u?g.a:undefined;if(v!==undefined&&!seen.has(v)){seen.add(v);q.push(v);}}}if(seen.size!==deg.size)return null;}
  const cities=[...deg.keys()].filter(n=>typeof n==='string');if(cities.length<2||cities.length>OWNSYS_MAX)return null;
  for(let i=0;i<bus.length;i++){const b=bus[i],legs=segs.filter(g=>g.l&&(g.a===i||g.b===i));if(tdeg.get(i)!==2)return null;
    if(b.c?legs.length!==1||deg.get(i)!==3||!legs.some(g=>g.a===b.c||g.b===b.c):deg.get(i)!==2)return null;}
  for(const g of segs){if(!g.l)continue;const bi=typeof g.a==='number'?g.a:g.b,c=typeof g.a==='number'?g.b:g.a;if(typeof bi!=='number'||typeof c!=='string'||bus[bi].c!==c||deg.get(c)!==1)return null;}
  for(const c of cities)if((tdeg.get(c)||0)>2||!tdeg.get(c)&&deg.get(c)!==1)return null;
  if([...tdeg.values()].filter(d=>d===1).length!==2)return null;
  s.lands=Array.isArray(o.lands)?o.lands.slice(0,1):[];sysLands(s);
  const tot=segs.reduce((a,g)=>a+g.km,0);
  Object.assign(s,{name:typeof o.name==='string'?o.name.slice(0,60):'',tr:typeof o.tr==='string'&&o.tr&&o.tr.length<=60?o.tr:'own:'+k,
    bk:Number.isFinite(o.bk)&&o.bk>0&&o.bk<1e5?Math.round(o.bk):tot,bs:Array.isArray(o.bs)?[...new Set(o.bs.filter(i=>Number.isInteger(i)&&i>=0&&i<segs.length))]:[],
    paid:Number.isFinite(o.paid)&&o.paid>=0?Math.round(o.paid):0,design:own(SEA_DESIGNS,o.design)?o.design:'standard'});
  // a branch under way: what it cost and the pairs it took (sysBrOff); sysSanitize drops them once nothing is being built
  if(Number.isFinite(o.bc)&&o.bc>0&&o.bc<1e12)s.bc=Math.round(o.bc);if(s.bc&&Number.isFinite(o.bb)&&o.bb>0&&o.bb<=s.bc)s.bb=Math.round(o.bb);
  if(s.bc&&Array.isArray(o.bt)){const bt=o.bt.filter(t=>t&&(typeof t.lid==='string'||Number.isFinite(t.lid))&&Number.isInteger(t.n)&&t.n>=1&&t.n<=OWNSYS_PAIRS).slice(0,4*OWNSYS_MAX).map(t=>({lid:t.lid,n:t.n}));if(bt.length)s.bt=bt;}
  return s;}
// Every system of a save, and the links that are its routes (80-simulation/50-sanitize.js). A route whose system is gone
// becomes a cable of its own again; every cable of your own from before systems becomes a system of two landings and one
// segment (its seaPath, its km, its trench) whose route owns every pair, so it plays as it always did. Systems with no
// route left are given up. Each route owns at least the pairs it lights; the routes over a segment fit its cap.
function sysSanitize(s){const C=s.cabsys&&typeof s.cabsys==='object'&&!Array.isArray(s.cabsys)?s.cabsys:{},out={};
  for(const k of Object.keys(C)){const o=sysClean(C[k],k);if(o)out[k]=o;}
  const base=l=>l.kind==='df'&&l.own&&l.sub&&!l.seat&&!l.cable;
  for(const l of s.links){if(l.cs===undefined&&l.cg===undefined)continue;const o=base(l)&&typeof l.cs==='string'&&own(out,l.cs)&&out[l.cs]||null,cg=o&&sysPath(o,l.a,l.b);
    if(!cg){delete l.cs;delete l.cg;delete l.fp;continue;}l.cg=cg;l.trench=o.tr;}
  for(const l of s.links){if(l.cs||!base(l))continue;let id=String(l.id);if(own(out,id)||!sysIdOk(id))id=uid();
    const A=CITY[l.a],B=CITY[l.b],pts=Array.isArray(l.seaPath)?l.seaPath.map(p=>p.slice()):[[A.lon,A.lat],[B.lon,B.lat]],km=Math.max(1,Math.round(l.km)||1);
    out[id]={id,name:l.cname||'',tr:l.trench||l.id,lands:[l.a,l.b],kinds:['e','e'],bus:[],segs:[{a:l.a,b:l.b,pts,km,cap:SUB_PAIRS_MAX}],bk:km,bs:[0],paid:0,design:own(SEA_DESIGNS,l.seaDesign)?l.seaDesign:'standard'};
    l.trench=out[id].tr;l.cs=id;l.cg=[0];l.fp=SUB_PAIRS_MAX;}
  for(const k of Object.keys(out)){const R=s.links.filter(l=>l.cs===k);if(!R.length){delete out[k];continue;}
    if(!R.some(l=>l.ready>s.day)){delete out[k].bc;delete out[k].bb;delete out[k].bt;}else if(out[k].bt){out[k].bt=out[k].bt.filter(t=>R.some(l=>l.id===t.lid));if(!out[k].bt.length)delete out[k].bt;}
    // more pairs lit than a segment holds (a doctored save): trim the routes over it, the most pairs first
    const o=out[k];o.segs.forEach((g,i)=>{const on=R.filter(l=>l.cg.includes(i));let used=on.reduce((a,l)=>a+Math.max(1,l.pairs|0),0);
      while(used>g.cap){const l=on.filter(x=>(x.pairs|0)>1).sort((x,y)=>y.pairs-x.pairs)[0];if(!l)break;l.pairs--;used--;}});
    // optics past what the pairs left can carry (a dropped system's routes are back to 8) go on the spares shelf, as with rmCh
    for(const l of R)if(Array.isArray(l.ch)&&l.ch.length>chMax(l)){const sp=s.spares&&typeof s.spares==='object'&&!Array.isArray(s.spares)?s.spares:(s.spares={});
      for(const o of l.ch.splice(chMax(l)))sp[o]=(+sp[o]||0)+1;}
    // a route alone on its system owns the whole cable unless told otherwise; never fewer pairs than it lights
    const lit=l=>Math.max(1,l.pairs|0);for(const l of R)l.fp=Math.max(lit(l),int(l.fp,1,OWNSYS_PAIRS,R.length===1?Math.min(...l.cg.map(i=>o.segs[i].cap)):1));
    // more pairs given out than a segment holds: take back what the routes over it do not light, the most first
    o.segs.forEach((g,i)=>{const on=R.filter(l=>l.cg.includes(i));let used=on.reduce((a,l)=>a+l.fp,0);
      while(used>g.cap){const l=on.filter(x=>x.fp>lit(x)).sort((x,y)=>y.fp-lit(y)-(x.fp-lit(x)))[0];if(!l)break;l.fp--;used--;}});}
  s.cabsys=out;}
