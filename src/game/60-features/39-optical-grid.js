/* ---------- the optical grid (Real optics, docs/optical-rework.md Proposals 8 and 10) ----------
   A ROADM at a POP joins one fiber's line system to another's, so an express wave runs from city to city on glass alone:
   one optic end to end, its width of spectrum on every span, router ports only at its two ends. S.lps holds them
   ({id, a, b, path: fiber ids from a to b, o: the optic, regen: cities with an OEO regen card, sold?: the managed-wave
   customer it was sold to}); S.roadm[city] = {d: degree cards, s: 1 for an optical site (a hut and a ROADM, no router),
   f: a degree card dead until that day}. Rainbow-in-a-Box and Metro Gnome are terminals: an express wave rides a pair
   of any other line system. Spans are the fibers' own cut units (trench, cable segment, own-system segment), so cuts,
   diversity and repairs see them unchanged. */
const RDM_DEG=2,RDM_DEG_MAX=8,RDM_CARD=40000,OS_COST=15000,OS_MO=600,LP_MAX=500,LP_HOPS=24;
const rdmOf=c=>S&&S.roadm&&S.roadm[c]||null,osOn=c=>!!(rdmOf(c)||{}).s,osOnly=c=>osOn(c)&&!S.pops[c],rdmNode=c=>!!S.pops[c]||osOn(c),
  rdmDeg=c=>Math.min(RDM_DEG_MAX,RDM_DEG+((rdmOf(c)||{}).d|0)),rdmFail=c=>(rdmOf(c)||{}).f>S.day,
  osCost=c=>Math.round(OS_COST*colo(c))+DF_SYS.roadm.cost,osMo=c=>Math.round(OS_MO*colo(c)),
  lpSysOk=y=>!!DF_SYS[y]&&y!=='lite'&&y!=='metro',lpGridOn=()=>optRw()&&glassLvl()>=DF_SYS.roadm.lvl;
// A fiber that ends at an optical site: nothing is handed over there, so nothing on it is sold (37-fiber-market.js).
const osEnd=l=>osOnly(l.a)||osOnly(l.b),osNoSale=l=>tr('optical_grid.no_sale_at_site',{city:CITY[osOnly(l.a)?l.a:l.b].name});
// The line system an express wave of width w rides on fiber l: the first pair whose system is a ROADM passing it.
function lpRide(l,w){for(const y of l.sysP||[l.sys])if(lpSysOk(y)&&(DF_SYS[y].wmax||Infinity)>=w)return y;return null;}
/* The express waves as links, and what each fiber carries of them, kept while S.lps, S.links and LPV are the same
   (an action that changes an express wave bumps LPV). f: fiber id -> its express waves; ghz: fiber id -> their width;
   thru: city -> fiber id -> waves passing through there (the ROADM's degrees in use); ends: city -> routed waves ending
   there; rt: the routed ones (not sold), the links compute() adds to S.links. */
let LPV=0,LPX=null;
function lpIx(){const s=S,L=s.lps||[];if(LPX&&LPX.s===s&&LPX.L===L&&LPX.n===L.length&&LPX.v===LPV&&LPX.ls===s.links&&LPX.ln===s.links.length)return LPX;
  const ids=new Map();for(const l of s.links)if(l.kind==='df')ids.set(l.id,l);
  const X={s,L,n:L.length,v:LPV,ls:s.links,ln:s.links.length,all:[],rt:[],f:new Map(),ghz:new Map(),thru:new Map(),ends:new Map(),by:new Map()},put=(m,k,v)=>{const a=m.get(k);a?a.push(v):m.set(k,[v]);};
  for(const x of L){const fs=x.path.map(id=>ids.get(id));if(!OPT[x.o]||fs.some(f=>!f))continue;const cs=[x.a];let c=x.a,km=0;
    for(const f of fs){c=f.a===c?f.b:f.a;cs.push(c);km+=f.km;}
    const k={id:'lp:'+x.id,kind:'lp',a:x.a,b:x.b,km,x,fs,cs,u:null};X.all.push(k);X.by.set(x.id,k);const w=OPT[x.o].ghz;
    for(let i=0;i<fs.length;i++){const f=fs[i];put(X.f,f.id,k);X.ghz.set(f.id,(X.ghz.get(f.id)||0)+w);
      if(i){const t=X.thru.get(cs[i])||X.thru.set(cs[i],new Map()).get(cs[i]);for(const g of [fs[i-1],f])t.set(g.id,(t.get(g.id)||0)+1);}}
    if(!x.sold){X.rt.push(k);put(X.ends,x.a,k);put(X.ends,x.b,k);}}
  return LPX=X;}
const lpOn=()=>!!(S&&S.lps&&S.lps.length),lpGhzOn=l=>lpOn()?lpIx().ghz.get(l.id)||0:0,lpsOn=l=>lpOn()&&lpIx().f.get(l.id)||[];
// What routing sees: your links and the express waves you did not sell.
const lpAll=()=>lpOn()?S.links.concat(lpIx().rt):S.links;
// The same, as a hop: an optical site has no router, so a fiber ending there is no hop (compute() has no node there).
function lpHops(){const L=lpAll(),r=S.roadm;if(!r)return L;for(const c in r)if(osOnly(c))return L.filter(l=>!osOnly(l.a)&&!osOnly(l.b));return L;}
/* An express wave's segments, end to end and between regens: land and sea km (sea reaches SUB_REACH as far), each
   span's line-system reach factor (rx), and alien or not. Vendors at a junction: the first segment is lit by the optic itself,
   one past a regen by a card of its first line's vendor; a span on another vendor's line is alien (Proposal 6), open
   line systems and ZR+ pluggables never. A fiber's own regen sites (l.regen) cut it into equal optical spans, as they do
   for the optics lit on it (spanKm()), so the wave regenerates there too (#560). */
const lpCut=f=>{const n=(f.regen|0)+1;return n>1?Array.from({length:n},()=>({...f,km:spanKm(f)})):[f];};
function lpSegs(o,fs,cs,regen){const O=OPT[o],w=O.ghz,rg=new Set(regen||[]),out=[];let s=null;
  for(let i=0;i<fs.length;i++){const f=fs[i],Y=DF_SYS[lpRide(f,w)||f.sys],P=lpCut(f);
    for(let j=0;j<P.length;j++){if(!s||j||rg.has(cs[i])){s={fs:[],rx:[],al:false,v:s?null:O.open?null:O.v,card:!!s};out.push(s);}
      s.fs.push(P[j]);s.rx.push(Y.reachX||1);
      if(s.card&&!s.v&&!Y.open)s.v=Y.v;if(s.v&&!Y.open&&!O.open&&Y.v!==s.v)s.al=true;}}
  return out;}
// How much of one mode's reach spans take: each at its own reach (modeReach(): sea and its cable's upgrades).
// rx: each span's line-system reach factor (Raman's +25% on its own spans only, Triple Band's -10% on its own).
const lpUse=(o,g,r,fs,rx)=>{let u=0;for(let i=0;i<fs.length;i++)u+=fs[i].km/(modeReach(o,g,r,fs[i])*(rx?rx[i]:1));return u;};
// The rate one segment runs at: the best mode whose reach covers it.
const lpSegG=(o,s)=>{const x=s.al?ALIEN_X:1;for(const [g,r] of rchModes(o,true))if(lpUse(o,g,r,s.fs,s.rx)<=x+1e-9)return g;return 0;};
// Its running rate: the slowest segment's.
function lpRateOf(o,fs,cs,regen){let g=Infinity;for(const s of lpSegs(o,fs,cs,regen))g=Math.min(g,lpSegG(o,s));return g===Infinity?0:g;}
const lpRate=k=>lpRateOf(k.x.o,k.fs,k.cs,k.x.regen);
// Regen cards where a full-rate segment would run out of reach (greedy, at the ROADMs along the way). A fiber's own
// regen sites start the count again: past the last one only its last span counts.
function lpRegens(o,fs,cs){const [g,r]=rchModes(o,true)[0],out=[];let u=0;
  for(let i=0;i<fs.length;i++){const f=fs[i],n=(f.regen|0)+1,v=(n>1?spanKm(f):f.km)/(modeReach(o,g,r,f)*(DF_SYS[lpRide(f,OPT[o].ghz)||f.sys].reachX||1));
    if(i&&u&&u+v>1+1e-9){out.push(cs[i]);u=v;}else u=n>1?v:u+v;}
  return out;}
// The regen cards it takes at its fibers' own regen sites: one per site, at the share a channel lit on the fiber pays (chCost()).
const lpRgIn=fs=>fs.reduce((n,f)=>n+(f.regen|0),0);
// What one more regen site on fiber l pays in cards: one for each optic lit on it and each express wave through it.
const rgCards=l=>Math.round(((l.ch||[]).reduce((a,c)=>a+optCost(c),0)+lpsOn(l).reduce((a,k)=>a+optCost(k.x.o),0))*REGEN_CH);
// Whether an express wave through l would go dark with n regen sites on it.
const lpRgDark=(l,n)=>lpsOn(l).some(k=>!lpRateOf(k.x.o,k.fs.map(f=>f===l?{...l,regen:n}:f),k.cs,k.x.regen));
/* The Gbps express waves run on each fiber, for subsea power (pwrOn(): they take their share of what reaches the
   repeaters). Worked out once a day per index: a cable's upgrades come into service on a day. */
// Rented spectrum carries no express wave (lpGraph()), so it never shares power with one.
function lpGOn(l){if(!lpOn()||l.kind==='spec')return 0;const X=lpIx();if(X.gd!==S.day){X.gd=S.day;X.gb=new Map();for(const k of X.all){const r=lpRate(k);for(const f of k.fs)X.gb.set(f.id,(X.gb.get(f.id)||0)+r);}}return X.gb.get(l.id)||0;}
// Down: a span cut, building or with its amplifiers out, a border shut, a ROADM on the way gone or with a dead card, or
// the pair it rides dark (a migration night, a Raman connector) with no room for it on another ROADM pair (sysPack()).
function lpDown(k){for(const f of k.fs)if(f.cut>S.day||f.ready>S.day||f.eqDown>S.day||borderShut(f)||pDown(f)>=0&&sysPack(f).xd.some(z=>z.x.id===k.x.id))return true;
  for(let i=1;i<k.cs.length-1;i++)if(!rdmNode(k.cs[i])||rdmFail(k.cs[i]))return true;return false;}
// Latency (Proposal 10): the spans' glass; routing adds its 0.05 ms per hop only at the ends, where a router handles it.
const lpLat=k=>{let t=0;for(const f of k.fs)t+=linkLat(f);return t;};
// Its cut units: every span's (shared array kept on the link).
const lpUnits=k=>k.u||(k.u=[...new Set(k.fs.flatMap(f=>linkUnits(f)))]);
// Router ports at one end: a pluggable is one, a transponder hands over its running rate. A sold wave takes none.
const lpPorts=(k,c,g)=>{const p=S.pops[c];if(!p||k.x.sold)return 0;return OPT[k.x.o].sys!=='roadm'?1:Math.max(1,Math.ceil(lpRate(k)/portG(g===undefined?(p.rgen||0):g)-1e-9));};
const lpPortsAt=(c,g)=>{let u=0;for(const k of lpIx().ends.get(c)||[])u+=lpPorts(k,c,g)*(k.a===k.b?2:1);return u;};
// The ROADM's degrees in use at c: every fiber an express wave passes through there on.
const rdmUsed=c=>lpOn()?(lpIx().thru.get(c)||new Map()).size:0;
// Optical sites a month (computeMoney()).
const osMoAll=()=>{let m=0;for(const c in S.roadm||{})if(S.roadm[c].s)m+=osMo(c);return m;};
/* ---------- planning: three paths for two ends ---------- */
// Fibers an express wave of width w may ride: ready dark fiber between two ROADMs (a POP or an optical site) with a
// ROADM pair that passes it and the spectrum left for it. Never rented spectrum (kind 'spec'): the ROADMs on it are the
// host's, not yours, so nothing of yours can add or drop an express wave there.
function lpGraph(w,avoid){const adj=new Map(),add=(c,v,f)=>(adj.get(c)||adj.set(c,[]).get(c)).push([v,f]),av=new Set(avoid||[]);
  for(const f of S.links){if(f.kind!=='df'||f.ready>S.day||!rdmNode(f.a)||!rdmNode(f.b)||av.has(f.a)||av.has(f.b)||!lpRide(f,w)||ghzFree(f)<w)continue;add(f.a,f.b,f);add(f.b,f.a,f);}
  return adj;}
// Dijkstra on that graph: [fibers, cities] or null. wt(f): the weight of a fiber; skip: fibers to leave out.
function lpPath(adj,a,b,wt,skip){const d=new Map([[a,0]]),prev=new Map(),done=new Set();
  for(;;){let u=null,du=Infinity;for(const [c,v] of d)if(!done.has(c)&&v<du){du=v;u=c;}if(u===null)return null;if(u===b)break;done.add(u);
    for(const [v,f] of adj.get(u)||[]){if(skip&&skip.has(f.id)||done.has(v)||v===a)continue;const nd=du+wt(f);if(nd<(d.has(v)?d.get(v):Infinity)){d.set(v,nd);prev.set(v,[u,f]);}}}
  const fs=[],cs=[b];for(let c=b;c!==a;){const [u,f]=prev.get(c);fs.unshift(f);cs.unshift(u);c=u;}return fs.length>LP_HOPS?null:{fs,cs};}
// What one path would be: km, regens, rate, latency, glass it shares with your other ways between a and b, and why not.
function lpQuote(o,P,a,b,sold){const fs=P.fs,cs=P.cs,regen=lpRegens(o,fs,cs),g=lpRateOf(o,fs,cs,regen),km=fs.reduce((s,f)=>s+f.km,0),
    mine=new Set(lpAll().filter(l=>edgeKey(l)===(a<b?a+'|'+b:b+'|'+a)).flatMap(l=>srlgsOf(l))),units=new Set(fs.flatMap(f=>linkUnits(f)));
  return {o,fs,cs,regen,g,km,lat:fs.reduce((s,f)=>s+linkLat(f),0),shared:[...units].filter(u=>mine.has(u)).length,cost:Math.round(optCost(o)*(1+regen.length+REGEN_CH*lpRgIn(fs))),why:lpWhy(o,fs,cs,g,sold)};}
// The three offered paths (shortest, fewest regens, most diverse), told apart by .tag: fewer when they coincide.
function lpOffer(a,b,o,avoid,sold){if(!OPT[o]||!rdmNode(a)||!rdmNode(b)||a===b)return [];const w=OPT[o].ghz,adj=lpGraph(w,avoid),p1=lpPath(adj,a,b,f=>f.km);if(!p1)return [];
  const cand=[p1];for(const f of p1.fs){const p=lpPath(adj,a,b,f=>f.km,new Set([f.id]));if(p)cand.push(p);}
  const mine=new Set(lpAll().filter(l=>edgeKey(l)===(a<b?a+'|'+b:b+'|'+a)).flatMap(l=>srlgsOf(l))),pd=lpPath(adj,a,b,f=>f.km*(linkUnits(f).some(u=>mine.has(u))?20:1));if(pd)cand.push(pd);
  const Q=[],key=new Set();for(const p of cand){const k=p.fs.map(f=>f.id).join(',');if(key.has(k))continue;key.add(k);Q.push(lpQuote(o,p,a,b,sold));}
  const pick=(f,tag)=>{const q=Q.slice().sort(f)[0];(q.tags=q.tags||[]).push(tag);return q;},
    out=[pick((x,y)=>x.km-y.km,'short'),pick((x,y)=>x.regen.length-y.regen.length||y.g-x.g||x.km-y.km,'regen'),pick((x,y)=>x.shared-y.shared||x.km-y.km,'div')];
  return [...new Set(out)];}
// Why an express wave cannot go on this path ('' when it can).
function lpWhy(o,fs,cs,g,sold){const O=OPT[o],w=O.ghz,a=cs[0],b=cs[cs.length-1];if(!lpGridOn())return tr('optical_grid.needs_real_optics');
  if(!techOk('opt',o,O.lvl))return tr('action_helpers.unlocks_at_customer_level_n',{n:O.lvl});if(!g)return tr('optical_grid.too_far');
  for(const f of fs)if(!lpRide(f,w))return tr('optical_grid.no_roadm_on',{a:CITY[f.a].name,b:CITY[f.b].name});
  for(const f of fs)if(ghzFree(f)<w)return tr('optical_grid.no_spectrum_on',{a:CITY[f.a].name,b:CITY[f.b].name,w});
  for(const f of fs){const m=mntWhy(f,null,w);if(m)return m;}
  // Subsea power: its Gbps must fit what is left on every span that counts it (no stranded wave: it runs whole or not).
  for(const f of fs)if(pwrOn(f)&&pwrFree(f)<g)return tr('optical_grid.no_power_on',{a:CITY[f.a].name,b:CITY[f.b].name,g:fmtCap(g)});
  for(let i=1;i<cs.length-1;i++){const c=cs[i];if(!rdmNode(c))return tr('optical_grid.no_roadm_in',{city:CITY[c].name});
    const t=new Set((lpIx().thru.get(c)||new Map()).keys());t.add(fs[i-1].id);t.add(fs[i].id);if(t.size>rdmDeg(c))return tr('optical_grid.no_degree_in',{city:CITY[c].name,n:rdmDeg(c)});}
  // Sold or routed, it is handed over in a POP at each end: an optical site has no router and no customer.
  for(const c of [a,b])if(!S.pops[c])return sold?tr('optical_grid.sold_end_needs_pop',{city:CITY[c].name}):tr('optical_grid.end_needs_pop',{city:CITY[c].name});
  if(!sold){for(const c of [a,b])if(RG[S.pops[c].rgen||0].cls<O.rg)return tr('action_helpers.needs_routers_with_pn_ports_or',{pn:RG[mainRG(O.rg)].pn,city:CITY[c].name});
    const need=k=>OPT[o].sys!=='roadm'?1:Math.max(1,Math.ceil(g/portG(S.pops[k].rgen||0)-1e-9));for(const c of [a,b])if(portsUsed(c)+need(c)>portsMax(c))return tr('optical_grid.no_ports_in',{city:CITY[c].name});}
  return '';}
// Optics an express wave could use: unlocked, and of the vendors and widths this game sells.
const lpOpts=()=>Object.keys(OPT).filter(o=>optOk(o)&&techOk('opt',o,OPT[o].lvl));
// Add one (the actions and the market): pays the optic and its regen cards, takes the spectrum on every span.
function lpAdd(q,a,b,sold){if(q.why||!spend(q.cost))return null;const x={id:uid(),a,b,path:q.fs.map(f=>f.id),o:q.o,regen:q.regen.slice()};if(sold)x.sold=sold;S.lps.push(x);LPV++;return x;}
// Drop the express waves whose fibers, ROADMs or buyer are gone (a fiber handed back, a POP or site closed, a contract
// ended); their optics go back on the spares shelf.
function lpPrune(){if(!lpOn())return;const X=lpIx(),biz=new Set(S.biz.map(b=>b.id)),keep=[];
  for(const x of S.lps){const k=X.by.get(x.id);const ok=k&&k.cs.slice(1,-1).every(rdmNode)&&(x.sold?biz.has(x.sold):!!S.pops[x.a]&&!!S.pops[x.b]);
    if(ok)keep.push(x);else{S.spares=S.spares||{};S.spares[x.o]=(S.spares[x.o]||0)+1+(x.regen||[]).length;}}
  if(keep.length!==S.lps.length){S.lps=keep;LPV++;
    // A managed wave sold on one that is gone has nothing to ride: its customer ends with it, as lpSanitize() does on load.
    const has=new Set(keep.map(x=>x.id)),n=S.biz.length;S.biz=S.biz.filter(b=>b.lp===undefined||has.has(b.lp)||b.type!=='mwave'||b.link);if(S.biz.length!==n)CM_V++;}}
// Saves (sanitize()): ROADM cards and sites, and express waves whose fibers, ROADMs and ends are all there and well formed.
// One dropped goes on the spares shelf with its regen cards; a managed wave sold on it ends with it.
function lpSanitize(s,rw){const R0=s.roadm&&typeof s.roadm==='object'&&!Array.isArray(s.roadm)?s.roadm:{},L0=Array.isArray(s.lps)?s.lps:[];s.roadm={};s.lps=[];
  const drop=x=>{if(!x||typeof x!=='object'||!own(OPT,x.o))return;if(!s.spares||typeof s.spares!=='object')s.spares={};
    s.spares[x.o]=Math.min(999,(s.spares[x.o]|0)+1+(Array.isArray(x.regen)?Math.min(x.regen.length,LP_HOPS):0));};
  const end=()=>{const has=new Set(s.lps.map(x=>x.id));s.biz=s.biz.filter(b=>b.lp===undefined||typeof b.lp==='string'&&has.has(b.lp)||b.type!=='mwave'||b.link);
    for(const b of s.biz)if(b.lp!==undefined&&!(typeof b.lp==='string'&&has.has(b.lp)))delete b.lp;};
  if(!rw){L0.forEach(drop);end();return;}
  for(const c of Object.keys(R0).slice(0,2000)){const r=R0[c];if(!isCity(c)||!r||typeof r!=='object')continue;const o={};const d=int(r.d,0,RDM_DEG_MAX-RDM_DEG,0);if(d)o.d=d;
    if(r.s===1||r.s===true)o.s=1;if(Number.isFinite(r.f)&&r.f>s.day)o.f=Math.min(Math.round(r.f),s.day+5);if(o.d||o.s||o.f)s.roadm[c]=o;}
  const ids=new Map(s.links.map(l=>[l.id,l])),node=c=>!!s.pops[c]||!!(s.roadm[c]&&s.roadm[c].s),seen=new Set(),buy=new Set(s.biz.filter(b=>b.type==='mwave').map(b=>b.id));
  for(const x of L0){if(s.lps.length>=LP_MAX){drop(x);continue;}if(!x||typeof x!=='object'||!own(OPT,x.o)||!isCity(x.a)||!isCity(x.b)||x.a===x.b||!Array.isArray(x.path)||!x.path.length||x.path.length>LP_HOPS){drop(x);continue;}
    const id=String(x.id==null?'':x.id).slice(0,40);if(!id||seen.has(id))continue;const sold=typeof x.sold==='string'&&buy.has(x.sold)?x.sold:null;if(x.sold!=null&&!sold){drop(x);continue;}
    let c=x.a,ok=node(c);const cs=[c],path=[];for(const fid of x.path){const f=ids.get(fid);if(!f||f.kind!=='df'||f.a!==c&&f.b!==c||!lpRide(f,OPT[x.o].ghz)){ok=false;break;}c=f.a===c?f.b:f.a;if(cs.includes(c)||!node(c)){ok=false;break;}cs.push(c);path.push(f.id);}
    if(!ok||c!==x.b||!s.pops[x.a]||!s.pops[x.b]){drop(x);continue;}
    const via=new Set(cs.slice(1,-1)),o={id,a:x.a,b:x.b,path,o:x.o,regen:Array.isArray(x.regen)?[...new Set(x.regen.filter(r=>via.has(r)))]:[]};if(sold)o.sold=sold;seen.add(id);s.lps.push(o);}
  // A managed wave sold on an express path keeps it; one whose path is gone has nothing to ride, and ends.
  end();}
/* ---------- the map ---------- */
// Thin lines along each express wave's spans, over the fibers; the one selected with the selection's halo, as #530
// lights a route's segments. Optical sites: a small diamond under the city.
const LP_GI=new WeakMap();
function lpDraw(ML,ks,sc,far){if(!lpOn())return;let M=LP_GI.get(ML);if(!M){M=new Map();ML.LG.forEach((g,i)=>{for(const l of g)M.set(l.id,i);});LP_GI.set(ML,M);}
  const sel=UI.sel&&UI.sel.type==='lp'?UI.sel.id:null,X=lpIx();
  for(const k of X.all){const on=k.x.id===sel,dn=lpDown(k);for(const f of k.fs){const gi=M.get(f.id);if(gi===undefined)continue;const gm=ML.GM[gi],P=gm.pts,w=(ML.looks[gi].w0||3)*sc*(far?0.5:1);
    for(const q of ks){ctx.beginPath();for(let i=0;i<P.length;i++){const s=toS(P[i][0],P[i][1],q);i?ctx.lineTo(s[0],s[1]):ctx.moveTo(s[0],s[1]);}ctx.lineCap='round';ctx.lineJoin='round';
      if(on){ctx.strokeStyle='rgba(255,79,154,.35)';ctx.lineWidth=w+14;ctx.stroke();}
      ctx.strokeStyle=dn?'#FF4D5E':k.x.sold?'#16A866':'#7B61FF';ctx.lineWidth=on?2.5:1.5;ctx.setLineDash(dn?[3,4]:[8,5]);ctx.stroke();ctx.setLineDash([]);}}}}
function lpDrawSites(ks){if(!S.roadm)return;for(const c in S.roadm){if(!S.roadm[c].s||S.pops[c])continue;const C=CITY[c];
  for(const k of ks){const q=toS(C.x,C.y,k);if(q[0]<-10||q[0]>CW+10||q[1]<-10||q[1]>CH+10)continue;ctx.beginPath();buPath(ctx,q,6);ctx.fillStyle=rdmFail(c)?'#FF4D5E':'#7B61FF';ctx.strokeStyle='#1E2640';ctx.lineWidth=1.5;ctx.fill();ctx.stroke();}}}
// "Frankfurt → Munich → Vienna": the path, as the NOC and the panels name it.
const lpPathName=k=>k.cs.map(c=>CITY[c].name).join(' → ');
// Joins (67-fiber-joins.js): an express wave over both spans rides the joined fiber as one span, and is split again
// with it, each span in the order the wave walks them.
function lpJoin(x,y,l){if(!lpOn())return;for(const w of S.lps){const i=w.path.indexOf(x.id),j=w.path.indexOf(y.id);if(i<0||j<0||Math.abs(i-j)!==1)continue;w.path.splice(Math.min(i,j),2,l.id);LPV++;}}
function lpUnjoin(l,p,r){if(!lpOn())return;const X=lpIx();for(const w of S.lps){const i=w.path.indexOf(l.id);if(i<0)continue;const k=X.by.get(w.id),c=k?k.cs[i]:w.a,f=p.a===c||p.b===c?p:r;w.path.splice(i,1,f.id,f===p?r.id:p.id);LPV++;}}
