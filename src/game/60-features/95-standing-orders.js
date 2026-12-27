/* ---------- Standing orders (#98) ----------
   A NOC intern runs the player's standing orders once per game day. Every job goes through the same action a click
   would (ACT.*, pniPlace, the #185/#192 planners), so it costs exactly what the click costs, with toasts and redraws
   muted and one recompute at the end. Without an intern nothing here runs and no random numbers are drawn. */
const INTERN_MO=6000,OPS_LOG=12,OPS_CAPS=[10000,50000,250000,1e6,5e6,0],OPS_CAPS_MO=[1000,2500,5000,10000,25000,0],OPS_FLOORS=[0,50000,250000,1e6,5e6];
// Every intern runs every order, the same way and at the same price; each is better at one part of the job (g: what).
// Annie peers: the IX order every day, the PNI order twice a week. Kevin does maintenance: two line systems a night,
// and never a fat finger. Tracy plans ahead: the capacity orders act as if traffic were OPS_AHEAD higher already.
const INTERNS={
 annie:{i:'📡',n:N_('ops.anycast_annie'),s:N_('ops.annie'),d:N_('ops.annie_d'),g:N_('ops.good_annie')},
 kevin:{i:'🌙',n:N_('ops.kevin_from_the_night_shift'),s:N_('ops.kevin'),d:N_('ops.kevin_d'),g:N_('ops.good_kevin')},
 tracy:{i:'🧭',n:N_('ops.tracy_route'),s:N_('ops.tracy'),d:N_('ops.tracy_d'),g:N_('ops.good_tracy')},
};
// Who is running orders right now (opsOrders()): the intern's quirks are theirs only, the optical team works by its size.
let OPS_WHO='intern';
const OPS_AHEAD=1.1,opsIs=id=>!!S&&!!S.ops&&S.ops.intern===id,opsAhead=()=>OPS_WHO==='intern'&&opsIs('tracy')?OPS_AHEAD:1;
// Deals are not the intern's: the sales desk signs them (39-sales-auto.js).
// The orders, in the order the panel shows them. pop: can be switched off per POP. cap: default monthly budget, of setup
// fees, or (mo) of the running costs the order adds, for caches, which are free to rack but cost rent every month.
const OPS=[
 {k:'transit',i:'📈',pop:1,cap:50000,t:N_('ops.o_transit'),d:N_('ops.o_transit_d'),p:{x:{d:1.5,v:[1.25,1.5,2,3],l:N_('ops.p_x'),f:v=>v+'×'},prov:{d:'cheap',ok:v=>v==='cheap'||v==='have'||(isNet(v)&&!!NET[v].price),l:N_('ops.p_prov')}}},
 {k:'ports',i:'🔌',pop:1,cap:50000,t:N_('ops.o_ports'),d:N_('ops.o_ports_d'),p:{x:{d:1.5,v:[1.25,1.5,2,3],l:N_('ops.p_x'),f:v=>v+'×'}}},
 {k:'routers',i:'🧠',pop:1,cap:250000,t:N_('ops.o_routers'),d:N_('ops.o_routers_desc'),p:{at:{d:80,v:[60,70,80,90],l:N_('ops.p_at'),f:v=>v+'%'},how:{d:'auto',v:['auto','add','swap'],l:N_('ops.p_how'),f:v=>tr({auto:N_('ops.how_auto'),add:N_('ops.how_add'),swap:N_('ops.how_swap')}[v])},
   // A model to standardize on: every POP on a smaller one is swapped to it, busiest first, within the budget.
   model:{d:'next',ok:v=>v==='next'||(Number.isInteger(v)&&!!RG[v]),l:N_('ops.p_model'),f:v=>v==='next'?tr('ops.model_next'):RG[v].n}}},
 {k:'caches',i:'📦',pop:1,cap:5000,mo:1,t:N_('ops.o_caches'),d:N_('ops.o_caches_d'),p:{g:{d:5,v:[1,5,10,25,50],l:N_('ops.p_g'),f:v=>fmtG(v)},
   // Undersized boxes (#373) made the size a new box would be, before any new box is asked for.
   up:{d:false,v:[false,true],l:N_('ops.p_up'),f:v=>v?tr('common.on'):tr('common.off')}}},
 // Exchanges you founded: the next fabric when traffic outgrows the headroom, or when every seat is taken and a network
 // is waiting to join (each member pays more than the bigger fabric's extra rent). Shown once you run one.
 {k:'fabric',i:'🧵',cap:250000,show:()=>!!S&&Object.keys(S.myIx||{}).length>0,t:N_('ops.o_fabric'),d:N_('ops.o_fabric_d'),p:{x:{d:1.5,v:[1.25,1.5,2,3],l:N_('ops.p_x'),f:v=>v+'×'}}},
 {k:'ix',i:'🔀',t:N_('ops.o_ix'),d:N_('ops.o_ix_d'),p:{}},
 {k:'pni',i:'🤝',pop:1,cap:50000,t:N_('ops.o_pni'),d:N_('ops.o_pni_d'),p:{g:{d:25,v:[5,10,25,50,100],l:N_('ops.p_g'),f:v=>fmtG(v)},tier:{d:0,v:PORT.map((x,i)=>i),l:N_('ops.p_tier'),f:v=>tr('ops.at_least_port',{port:PORT[v].n})},paid:{d:false,v:[false,true],l:N_('ops.p_paid'),f:v=>v?tr('common.on'):tr('common.off')}}},
 {k:'repair',i:'🔧',cap:50000,t:N_('ops.o_repair'),d:N_('ops.o_repair_d'),p:{}},
 {k:'optics',i:'🌈',team:1,cap:250000,t:N_('ops.o_optics'),d:N_('ops.o_optics_d'),p:{at:{d:70,v:[50,60,70,80,90],l:N_('ops.p_at'),f:v=>v+'%'},pick:{d:'cheap',v:['cheap','big'],l:N_('ops.p_pick'),f:v=>tr({cheap:N_('ops.pick_cheap'),big:N_('ops.pick_big')}[v])},
   // New fiber pulls traffic onto itself the day it is lit (#316): the player may want to light it by hand, when the
   // ports behind it are ready. Off: fiber without a channel stays dark; lit fiber still gets more optics when hot.
   fresh:{d:true,v:[true,false],l:N_('ops.p_fresh'),f:v=>v?tr('common.on'):tr('common.off')}}},
 // Line systems up to a bigger one, and optics swapped for bigger ones, on fiber that is full and runs hot, or every fiber up to
 // a chosen line system. A line system swap is a day without that fiber: only where the traffic gets around it.
 {k:'optup',i:'🔭',team:1,cap:250000,t:N_('ops.o_optup'),d:N_('ops.o_optup_d'),p:{at:{d:80,v:[60,70,80,90],l:N_('ops.p_at'),f:v=>v+'%'},
   sys:{d:'next',v:['next','roadm','cl'],l:N_('ops.p_sys'),f:v=>v==='next'?tr('ops.sys_next'):DF_SYS[v].n},swap:{d:true,v:[true,false],l:N_('ops.p_swap'),f:v=>v?tr('common.on'):tr('common.off')}}},
 // Real optics (#338): a fiber of your own whose lit pairs are full and run hot lights its next pair, ROADM and amplifiers.
 // Nothing goes down for it, so it goes ahead where a customer rides the fiber; the optics order then fills the new pair.
 {k:'pair',i:'🧶',team:1,cap:250000,show:()=>optRw(),t:N_('ops.o_pair'),d:N_('ops.o_pair_d'),p:{at:{d:80,v:[60,70,80,90],l:N_('ops.p_at'),f:v=>v+'%'}}},
 // Every lit fiber moved onto newer optics, room to spare or not: the chosen model, or the most that reaches on each
 // fiber (the optical team only). A model only replaces one that carries less on that fiber.
 {k:'optmod',i:'✨',team:1,only:1,cap:1e6,t:N_('ops.o_optmod'),d:N_('ops.o_optmod_d'),p:{to:{d:'best',v:['best',...Object.keys(OPT)],l:N_('ops.p_to'),f:v=>v==='best'?tr('ops.to_best'):OPT[v].n}}},
 // Leased waves that run hot move up a size, where no glass of your own is coming on that route (the optical team only).
 {k:'waveup',i:'🌊',team:1,only:1,cap:250000,t:N_('ops.o_waveup'),d:N_('ops.o_waveup_d'),p:{at:{d:80,v:[60,70,80,90],l:N_('ops.p_at'),f:v=>v+'%'}}},
 {k:'decom',i:'🧹',team:1,t:N_('ops.o_decom'),d:N_('ops.o_decom_d'),p:{keep:{d:true,v:[true,false],l:N_('ops.p_keep'),f:v=>v?tr('common.on'):tr('common.off')}}},
];
const OPSK=Object.fromEntries(OPS.map(o=>[o.k,o])),OPS_POP=OPS.filter(o=>o.pop).map(o=>o.k);
// Optical orders move to the optical team once there is one (96-optical-team.js); some only the team runs.
// Pie orders move to the pie staff once one is hired (99-pie-staff.js); the landing rights order only they run.
const opsTeam=k=>!!OPSK[k].team&&optxOn(),opsPst=k=>!!OPSK[k].pst&&pstOn(),opsMine=k=>!OPSK[k].only&&!opsTeam(k)&&!opsPst(k);
// Orders that belong to another charter, a disabled feature due to challenge modes, or a part of the game not reached yet neither show nor run (d.show).
const opsModeOff=k=>(k==='waveup'||k==='hswave')&&modeOn('autarky')||k==='repair'&&modeOn('perseverance');
const opsUse=k=>{const d=OPSK[k];return !opsModeOff(k)&&(!d.show||d.show());};
const opsCtl=k=>own(OPSK,k)&&!opsModeOff(k)&&(opsTeam(k)||opsPst(k)?true:opsMine(k)&&opsHired());
const OPS_TPL=['bb','transit','ix','kit'];
// What the shift log can say. One line per day: "{name} did this, that and the other."
const OPS_SAY={transit:N_('ops.l_transit'),ports:N_('ops.l_ports'),fabric:N_('ops.l_fabric'),routers:N_('ops.l_routers'),caches:N_('ops.l_caches'),rs:N_('ops.l_rs'),peer:N_('ops.l_peer'),pni:N_('ops.l_pni'),repair:N_('ops.l_repair'),optics:N_('ops.l_optics'),optup:N_('ops.l_optup'),pair:N_('ops.l_pair'),waveup:N_('ops.l_waveup'),build:N_('ops.l_build'),cacheup:N_('ops.l_cacheup'),optswap:N_('ops.l_optswap'),decom:N_('ops.l_decom'),broke:N_('ops.l_broke'),snag:N_('ops.l_snag'),freeze:N_('ops.l_freeze'),tpb:N_('ops.l_tpb'),tpc:N_('ops.l_tpc'),tpput:N_('ops.l_tpput'),tpcash:N_('ops.l_tpcash')};
// Fat fingers: rare, visible, harmless. Only the LAG one costs anything, and only a little.
const OPS_FF=[N_('ops.ff_desc'),N_('ops.ff_hostname'),N_('ops.ff_typo'),N_('ops.ff_lag'),N_('ops.ff_ping')];
const OPS_FF_RATE={oncall:1/150,bgp:1/60};
function opsNew(){return {intern:null,hired:0,on:Object.fromEntries(OPS.map(o=>[o.k,false])),p:{},cap:{},spent:Object.fromEntries(OPS.filter(o=>o.cap).map(o=>[o.k,0])),addMo:{},mon:0,skip:{},log:[],wk:null,rep:null,floor:50000,tpl:{bb:true,transit:true,ix:true,kit:true}};}
const opsO=()=>S.ops||(S.ops=opsNew());
const opsHired=()=>!!(S&&S.ops&&S.ops.intern&&own(INTERNS,S.ops.intern));
const opsCanHire=()=>lvl()>=2;
const opsName=(long)=>{const I=INTERNS[S.ops.intern];return I?tr(long?I.n:I.s):'';};
function opsP(k,p){const P=OPSK[k].p[p],v=S.ops.p[k]&&S.ops.p[k][p];return v!==undefined&&(P.ok?P.ok(v):P.v.includes(v))?v:P.d;}
// Every value a setting can take, in the order its list shows them: providers that sell where you have POPs, and router
// models you can buy (only your favourites when you pinned some, #404), smallest first. The current value is always on the list, so the list can show it.
function opsOpts(k,p){const cur=opsP(k,p),L=p==='prov'?['cheap','have',...NETS.filter(n=>n.price&&Object.keys(S.pops).some(c=>sellsAt(n,c))).map(n=>n.id)]
  :p==='to'?['best',...Object.keys(OPT).filter(o=>techOk('opt',o,OPT[o].lvl)).sort((a,b)=>OPT[a].g-OPT[b].g||(a<b?-1:1))]
  :p==='model'?['next',...RG.map((r,i)=>i).filter(i=>rgOpen(i)&&(!rgFavOn()||rgFav(i))).sort((a,b)=>RG[a].cls-RG[b].cls||RG[a].cap-RG[b].cap||a-b)]
  :p==='tier'?OPSK[k].p[p].v.filter(portShown):OPSK[k].p[p].v.slice();
  if(!L.includes(cur))L.push(cur);return L;}
const opsCaps=k=>OPSK[k].caps||(OPSK[k].mo?OPS_CAPS_MO:OPS_CAPS);
// A charter may keep an order's budget under a ceiling that rises with the level (d.capMax(): the largest budget allowed
// now, Infinity for any, "no limit" included). A saved budget over it is held at the ceiling until the level allows it.
const opsCapOk=(k,c)=>{const m=OPSK[k].capMax?OPSK[k].capMax():Infinity;return m===Infinity||c>0&&c<=m;};
const opsCapsNow=k=>opsCaps(k).filter(c=>opsCapOk(k,c));
function opsCap(k){const c=S.ops.cap[k],want=opsCaps(k).includes(c)?c:OPSK[k].cap||0;if(opsCapOk(k,want))return want;
  const L=opsCapsNow(k);return L.filter(x=>x<=(want||Infinity)).at(-1)??L[0]??want;}
const opsHere=(k,c)=>!(S.ops.skip[c]||[]).includes(k);
// Lifeline (#556): the intern spends nothing at a POP cut off from home.
const opsPops=k=>Object.keys(S.pops).filter(c=>opsHere(k,c)&&!homeCut(c));
// Saves are untrusted: rebuild ops from known orders, params, cities and log shapes. Runs after the POPs are repaired,
// so exceptions only survive for POPs that still exist. Old saves get no intern, and the #185 auto-repair toggle becomes
// the repair order. A sales order the intern was running moves to the sales desk (slAutoFrom); #185's auto-accept never
// ran without an intern, so it goes.
function opsSanitize(s){const o=s.ops&&typeof s.ops==='object'&&!Array.isArray(s.ops)?s.ops:{},n=opsNew(),ob=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
  n.intern=typeof o.intern==='string'&&own(INTERNS,o.intern)?o.intern:null;n.hired=int(o.hired,0,1e7,0);n.mon=int(o.mon,0,1e6,0);
  n.floor=OPS_FLOORS.includes(o.floor)?o.floor:n.floor;
  const on=ob(o.on),p=ob(o.p),cap=ob(o.cap),sp=ob(o.spent);
  for(const d of OPS){const k=d.k;n.on[k]=on[k]===true;const q=ob(p[k]),r={};
    for(const pk of Object.keys(d.p)){const P=d.p[pk];if(own(q,pk)&&(P.ok?P.ok(q[pk]):P.v.includes(q[pk])))r[pk]=q[pk];}n.p[k]=r;
    if(d.cap&&opsCaps(k).includes(cap[k]))n.cap[k]=cap[k];if(d.cap)n.spent[k]=Math.max(0,num(sp[k],0));
    {const v=num(ob(o.addMo)[k],0);if(v)n.addMo[k]=Math.max(-1e9,Math.min(1e9,v));}}
  {const t=ob(o.tpl);for(const k of OPS_TPL)if(typeof t[k]==='boolean')n.tpl[k]=t[k];}
  {const sk=ob(o.skip);for(const c of Object.keys(sk))if(isCity(c)&&own(s.pops,c)&&Array.isArray(sk[c])){const ks=[...new Set(sk[c].filter(k=>OPS_POP.includes(k)))];if(ks.length)n.skip[c]=ks;}}
  if(Array.isArray(o.log))n.log=o.log.map(opsLogOk).filter(Boolean).slice(0,OPS_LOG);
  n.wk=opsWkOk(o.wk);n.rep=opsWkOk(o.rep);
  slAutoFrom(s,on.sales===true&&!!n.intern,ob(p.sales));if(s.autoRepair===true)n.on.repair=true;delete s.autoSales;delete s.autoRepair;
  s.ops=n;}
// A log entry: {d, i: intern, r: [[kind, n, [where…]]], f: fat-finger index, c: its city, up: paid up front, mo: running costs added}.
const opsWhereOk=w=>typeof w==='string'&&w.length<=48&&/^[a-z0-9~|]+( [+\w.×→⇧]+)?$/i.test(w)&&w.split(' ')[0].split('|').every(x=>isIx(x)||own(OPSK,x)||isNet(x)||own(CRUSTS,x)||pieCcOk(x));
function opsLogOk(e){if(!e||typeof e!=='object'||!own(INTERNS,e.i))return null;const r0=Array.isArray(e.r)?e.r:[],r=r0.filter(x=>Array.isArray(x)&&own(OPS_SAY,x[0])&&Array.isArray(x[2])).map(x=>[x[0],int(x[1],1,1e6,1),x[2].filter(opsWhereOk).slice(0,3)]).slice(0,16);
  const f=Number.isInteger(e.f)&&OPS_FF[e.f]?e.f:undefined,up=int(e.up,0,1e12,0),mo=int(e.mo,-1e9,1e9,0);
  // A day that only signed or declined deals (the retired sales order) has nothing left to say.
  if(r0.length&&!r.length&&f===undefined&&!up&&!mo)return null;
  return {d:int(e.d,0,1e7,0),i:e.i,r,...(f!==undefined&&isCity(e.c)?{f,c:e.c}:{}),...(up?{up}:{}),...(mo?{mo}:{})};}
// A week's tally, for the shift report and the one NOC notice a week: {w: week, i: intern, n: {kind: count}, wh: {kind: [where…]}, up, mo, ff}.
function opsWkOk(x){if(!x||typeof x!=='object'||Array.isArray(x)||!own(INTERNS,x.i))return null;const n={},wh={},xn=x.n&&typeof x.n==='object'?x.n:{},xw=x.wh&&typeof x.wh==='object'?x.wh:{};
  for(const k of Object.keys(OPS_SAY)){if(own(xn,k)){const v=int(xn[k],0,1e6,0);if(v)n[k]=v;}if(own(xw,k)&&Array.isArray(xw[k])){const w=xw[k].filter(opsWhereOk).slice(0,3);if(w.length)wh[k]=w;}}
  // A tally of only the retired sales order says nothing any more.
  const ff=int(x.ff,0,7,0);if(Object.keys(xn).length&&!Object.keys(n).length&&!ff)return null;
  return {w:int(x.w,0,1e6,0),i:x.i,n,wh,up:int(x.up,0,1e12,0),mo:int(x.mo,-1e9,1e9,0),ff};}
const opsWkNew=w=>({w,i:S.ops.intern,n:{},wh:{},up:0,mo:0,ff:0});
const opsWkAny=x=>!!x&&(Object.keys(x.n).length>0||x.ff>0);
// "Kevin's week: topped up transit 2 times (Frankfurt +1×100G), rushed a repair. Week total: …"
function opsWeekLine(x){const I=INTERNS[x.i],name=I?tr(I.s):'',ks=Object.keys(x.n).sort((a,b)=>(a==='broke')-(b==='broke'));
  const parts=ks.map(k=>trn(OPS_SAY[k],x.n[k],{where:(x.wh[k]||[]).map(w=>opsWhere(w,k)).join(', ')}));
  if(x.ff)parts.push(trn('ops.w_oops',x.ff));
  return tr('ops.w_line',{name,list:parts.join(', ')})+(x.up||x.mo?' '+tr('ops.w_money',{cost:fmt$(x.up),mo:opsMo$(x.mo)}):'');}
// The intern's mood, from what the week has been like. No dice: the same day always reads the same.
function opsMood(){const O=S.ops,x=O.wk&&O.wk.w===Math.floor(S.day/7)?O.wk:null,n=x?x.n:{},jobs=Object.keys(n).filter(k=>k!=='broke').reduce((a,k)=>a+n[k],0);
  const k=S.day-O.hired<7?'new':x&&x.ff?'oops':n.snag?'snag':S.inc.some(i=>i.until>S.day&&i.type!=='ddos'&&incBroke(i))?'outage':n.broke?'broke':jobs>=5?'busy':S.day%2?'quiet':O.intern;
  // A change freeze (37-content-core.js) is all anyone talks about.
  {const z=chFrozen();if(z)return tr('ops.mood_frozen',{name:opsName(),show:z.show});}
  // A Hyperscaler's intern talks about regions, backlogs and protests on an ordinary day (95-hyper-orders.js).
  {const x=hsOpsMood(k);if(x)return x;}
  return tr({new:N_('ops.mood_new'),oops:N_('ops.mood_oops'),snag:N_('ops.mood_snag'),outage:N_('ops.mood_outage'),broke:N_('ops.mood_broke'),busy:N_('ops.mood_busy'),quiet:N_('ops.mood_quiet'),
    annie:N_('ops.mood_annie'),kevin:N_('ops.mood_kevin'),tracy:N_('ops.mood_tracy')}[k],{name:opsName()});}
// "fra +1×100G", "fra|ams", "ams~3", "transit" (an order, for the budget line) or "ggl" (a network).
// Peering is always at an exchange, and a city's first exchange has the city's id ("lon" is LYNX): name the exchange (#228).
function opsWhere(w,k){if((k==='peer'||k==='fabric')&&isIx(w)&&ixName(w))return ixName(w);if(k==='pie'&&own(CRUSTS,w))return tr(CRUSTS[w].n);if(k==='lic'&&pieCcOk(w))return pieLicCountry(w);const [a,x]=w.split(' '),nm=a.split('|').map(p=>own(OPSK,p)?tr(OPSK[p].t):isCity(p)?CITY[p].name:isNet(p)?NET[p].name:ixName(p)).join('–');return x?nm+' '+(isNet(x)?NET[x].name:x):nm;}
function opsLine(e){const I=INTERNS[e.i],name=I?tr(I.s):'',parts=e.r.map(([k,n,w])=>trn(OPS_SAY[k],n,{where:w.map(x=>opsWhere(x,k)).join(', ')}));
  return (parts.length?tr('ops.l_line',{name,list:parts.join(', ')}):tr('ops.l_quiet',{name}))+opsPaid(e);}
const opsMo$=v=>(v>0?'+':'')+fmt$(v);
const opsPaid=e=>e.up||e.mo?' '+tr('ops.l_paid',{cost:fmt$(e.up||0),mo:opsMo$(e.mo||0)}):'';
// What the network costs every month before traffic: what a job adds to the bill (ports, routers, rent, links, cache boxes).
// PNIs count from the day they are ordered, at the size they are going to be.
function opsMoNow(){let m=cachesMo();
  for(const c in S.pops){const p=S.pops[c],rt=p.routers||1;m+=(rt-1)*ROUTER_MO+cageMo(rt)+rt*RG[p.rgen||0].mo;}
  for(const l of S.links)m+=(l.mo||0)+(l.kind==='df'?(l.spares?Math.round(150+(l.ch||[]).length*80):0)+(l.regen|0)*REGEN_MO:0);
  if(realEco())m+=txBill(S.transit);else for(const t of S.transit)m+=transitMo(t,0);
  for(const p of S.pni){const q=p.up||p,N=NET[p.net],v=(q.g1?Math.round(PORT[0].pni/2):PORT[q.tier].pni)*(q.n||1)+(N.pol==='paid'&&!paidFree(N)?N.paidFee:0);m+=p.sh&&txOn()?Math.round(v*(1-p.sh)):v;}
  for(const c in S.ixp)if(!S.myIx[c])m+=ixPortMo(c,S.ixp[c])*((S.ixn||{})[c]||1);
  return m;}
const opsFFLine=e=>tr('ops.ff_line',{name:tr(INTERNS[e.i].s),what:tr(OPS_FF[e.f],{city:CITY[e.c].name})});
// Mute what a click would show (toasts, sounds, floaters, the full redraw) and keep the player's selection.
function opsQuiet(fn){const a=after,t=toast,s=sfx,f=floater,sel=UI.sel,cf=UI.confirm,tab=UI.tab;after=()=>{};toast=()=>{};sfx=()=>{};floater=()=>{};
  try{return fn();}finally{after=a;toast=t;sfx=s;floater=f;UI.confirm=cf;UI.tab=tab;UI.sel=sel&&(sel.type!=='link'||S.links.some(l=>l.id===sel.id))&&(sel.type!=='city'||isCity(sel.id))?sel:null;}}
// One shift's bookkeeping: what got done, and whether a job had to wait for next month's budget.
// dirty: a job changed the network, so R (loads, routing) is out of date until the next compute().
// up/mo: what this shift paid up front and added to the monthly bill.
// mb: the bill as the last job left it, the next job's starting point (#536): adding up a big network twice per job cost
// more than the jobs. Only while nothing else could have changed it: no booking outside a job, no routing, and no
// moment for the player to click (RW.gap, the day let the page run).
function opsShift(){const r=new Map(),broke=new Set();
  return {r,broke,dirty:false,up:0,mo:0,mb:null,did(k,w){this.dirty=true;const x=r.get(k)||{n:0,w:[]};x.n++;if(w&&x.w.length<3&&!x.w.includes(w))x.w.push(w);r.set(k,x);},
    // A job that costs nothing up front still has to pass the cash floor if it adds to the monthly bill.
    // quiet: only asking, so a no is not logged as the budget running out.
    can(k,cost,mo=0,quiet){const O=S.ops,cap=opsCap(k);if(cost<=0&&!(mo>0))return true;
      if(S.cash-Math.max(0,cost)<O.floor||(cap&&(OPSK[k].mo?(O.addMo[k]||0)+mo:(O.spent[k]||0)+cost)>cap)){if(!quiet)broke.add(k);return false;}return true;},
    book(k,d,dm){const O=S.ops;this.mb=null;if(d>0){this.up+=d;if(OPSK[k].cap)O.spent[k]=(O.spent[k]||0)+d;}if(dm){this.mo+=dm;O.addMo[k]=(O.addMo[k]||0)+dm;}},
    // Run a click and book what it really cost; false when the action refused (no ports, no cash, a quote changed).
    pay(k,fn){const b=this.mb,c0=S.cash,m0=b&&b.g===RW.gap?b.m:opsMoNow(),x=fn(),m1=opsMoNow();this.book(k,c0-S.cash,m1-m0);this.mb={m:m1,g:RW.gap};return x===undefined?c0-S.cash>0:x;}};}
// Never buy from a provider that breaks a promise: a customer's "no Cogentle" or "two upstreams", a bank's covenant,
// or Cogentle while it is not speaking to Goggle (the Spat scenario, a de-peering). Only met → failed counts. ks: the
// customers' promises to look at.
const OPS_TREQ=['nocog','twoup'];
function opsTransitOk(n,c,ks=OPS_TREQ){if(n.id==='cog'&&(scnRule('spat')||S.ev.depeer>S.day))return false;
  const bz=S.biz.filter(b=>(b.reqs||[]).some(k=>ks.includes(k))),ls=(S.loans||[]).filter(l=>(l.covs||[]).includes('nocog'));if(!bz.length&&!ls.length)return true;
  const chk=()=>bz.map(b=>b.reqs.every(k=>!ks.includes(k)||REQS[k].ok(b))).concat(ls.map(l=>COVS.nocog.ok(l)));
  const was=chk(),all=S.transit;S.transit=all.concat({net:n.id,city:c});try{const now=chk();return was.every((v,i)=>!v||now[i]);}finally{S.transit=all;}}
const cheapestTransit=c=>NETS.filter(n=>sellsAt(n,c)&&opsTransitOk(n,c)).sort((a,b)=>transitPerG(a,c,premOnlyAt(a,c))-transitPerG(b,c,premOnlyAt(b,c)))[0];
// 'cheap' and 'have' (Already connected) name no network: quote the cheapest seller (#249).
const opsProv=c=>{const pv=opsP('transit','prov'),n=isNet(pv)?NET[pv]:null;return n&&sellsAt(n,c)&&opsTransitOk(n,c)?n:cheapestTransit(c);};
// A busy POP's next step, as the intern takes it with "next model": swap to the next model up (a favourite of that class
// if you pinned one; unlocked, sold new or on the shelf, fits, and only
// with a second router to carry the traffic or nothing there yet), and/or add a router (up to RMAX). pick is what
// "auto" does when both are open: swap from four routers on, add before that. The NOC's Routers tab offers the same.
function rtrNext(c){const p=S.pops[c],rt=p.routers||1,nx=rgNext(p.rgen||0),swap=nx>=0&&rgOpen(nx)&&(rgNew(nx)||shelfN(nx)>=rt)&&!modelFits(c,nx)&&(rt>1||popIdle(c)),add=rt<rMax(c);
  return {nx,swap,add,pick:swap&&(rt>=4||!add)?'swap':add?'add':null};}
// How busy the intern finds a POP: forwarding load with its look-ahead, or the share of router ports in use (u, from
// portsAt()), whichever is higher. It works on POPs at or over its "at" setting.
const rtrLoad=(c,u)=>Math.max((R.nodeLoad[c]||0)*opsAhead()/(R.nodeCap[c]||nodeCap(c)||1),u/Math.max(1,portsMax(c)));
// The orders. Each takes the shift and does its jobs through the player's own actions. Most are generators: a yield
// after a job is only a place where a long shift may let a frame through (opsRun()), nothing changes there.
const OPS_RUN={
 *repair(X){purgeInc();for(const i of S.inc.slice())if(i.type!=='ddos'&&i.until>S.day&&i.cost>0&&!(i.slow&&i.rushed)&&X.can('repair',i.cost)&&X.pay('repair',()=>ACT.fixInc({id:i.id}))){X.did('repair');yield;}},
 // Ports in use are counted for every POP at once, after the model swaps: a router added or swapped here changes no other POP's count.
 *routers(X){const at=opsP('routers','at')/100,how=opsP('routers','how'),m=opsP('routers','model'),fix=m!=='next',cs=opsPops('routers'),load=rtrLoad;
   // A chosen model: swap every POP still on a smaller one to it, the busiest first, while the budget lasts. Never a
   // step down, never a model that is not unlocked or does not fit, and only with a second router or no traffic there.
   if(fix&&rgOpen(m)){const pu=portsAt(cs);for(const c of cs.slice().sort((a,b)=>load(b,pu.get(b))-load(a,pu.get(a)))){const p=S.pops[c],g=p.rgen||0;
     if(p.rupDay===S.day||g===m||RG[m].cap<=RG[g].cap||!(rgNew(m)||shelfN(m)>=(p.routers||1))||modelFits(c,m)||!((p.routers||1)>1||popIdle(c)))continue;
     const cost=swapCost(c,m);if(!X.can('routers',cost))continue;
     if(X.pay('routers',()=>ACT.upRouter({city:c,g:m}))){X.did('routers',c+' ⇧'+RG[m].pn);yield;}}}
   const pu=portsAt(cs);
   for(const c of cs){const p=S.pops[c];if(p.rupDay===S.day)continue;
     const ld=load(c,pu.get(c));if(ld<at)continue;
     const rt=p.routers||1,g=p.rgen||0,nr=rtrNext(c),nx=nr.nx;
     // A swap with one router is a maintenance window: the intern only swaps where a second router carries the traffic.
     // With a chosen model the swaps are the ones above; a busy POP only gets more routers.
     const swap=!fix&&nr.swap,add=nr.add;
     const doSwap=how==='swap'?swap:how==='add'?false:swap&&(rt>=4||!add);if(!doSwap&&(how==='swap'||!add))continue;
     const cost=doSwap?swapCost(c,nx):addCost(c);if(!X.can('routers',cost))continue;
     if(X.pay('routers',()=>doSwap?ACT.upRouter({city:c,g:nx}):ACT.addRouter({city:c})))X.did('routers',c+(doSwap?' ⇧'+RG[nx].pn:' +1'));yield;}},
 // Wholesale's transit policy steps first (tpDay(), 49-transit-policy.js); a port it set to backup (tp) is not grown for traffic.
 *transit(X){if(scnRule('noTransit'))return;const N=opsP('transit','x');tpDay(X);
   for(const c of opsPops('transit')){let ts=S.transit.filter(t=>t.city===c&&!t.tp);if(!ts.length)continue;
     // Thirty days of 95th-percentile-ish history per port; their peaks summed is a safe (high) estimate of the POP's peak.
     const peak=ts.reduce((a,t)=>a+(t.hist||[]).reduce((m,v)=>Math.max(m,v),0),0)*opsAhead();if(!(peak>0))continue;
     // "Already connected" (#227): only the providers you buy from here, the smallest first, never a new contract.
     const have=opsP('transit','prov')==='have',n=have?null:opsProv(c);if(!have&&!n)continue;
     const grow=t=>{const k=t.n||1,up=t.tier+1;
       if(k<4&&portOk(c,t.tier))return {cost:PORT[t.tier].setup,go:()=>ACT.lagT({id:t.id,d:1}),w:'+1×'+PORT[t.tier].n};
       if(PORT[up]&&portShown(up)&&portOk(c,up))return {cost:PORT[up].setup*k,go:()=>ACT.buyTransit({city:c,net:t.net,tier:up}),w:PORT[t.tier].n+'→'+PORT[up].n};
       if(k<LAG_MAX&&portOk(c,t.tier))return {cost:PORT[t.tier].setup,go:()=>ACT.lagT({id:t.id,d:1}),w:'+1×'+PORT[t.tier].n};return null;};
     for(let step=0;step<4;step++){const cap=ts.reduce((a,t)=>a+lagCap(PORT[t.tier].g,t.n),0);if(cap>=N*peak)break;
       let job=null;
       if(have){for(const t of ts.slice().sort((a,b)=>lagCap(PORT[a.tier].g,a.n)-lagCap(PORT[b.tier].g,b.n)||transitPerG(NET[a.net],c,!!a.premium)-transitPerG(NET[b.net],c,!!b.premium))){job=grow(t);if(job)break;}}
       else{const t=ts.find(x=>x.net===n.id);
         if(t)job=grow(t);
         else{const need=N*peak-cap,ok=PORT.map((P,i)=>i).filter(i=>portShown(i)&&portOk(c,i)),i=ok.find(i=>PORT[i].g>=need)??ok.at(-1);
           if(i!==undefined)job={cost:PORT[i].setup,go:()=>ACT.buyTransit({city:c,net:n.id,tier:i}),w:'+'+PORT[i].n};}}
       if(!job||!X.can('transit',job.cost)||!X.pay('transit',job.go))break;
       X.did('transit',c+' '+job.w);ts=S.transit.filter(t=>t.city===c&&!t.tp);yield;}}},
 // PNIs and IX ports keep Headroom times today's traffic, hottest first. One port at a POP with several routers gets a
 // second in a LAG, so it is not the only way out; anything else moves up to the smallest port size that fits. A PNI
 // augment lands weeks later, so that port waits for it. A flood fills ports for a day or two: not worth buying for.
 *ports(X){if(ddosAll().length||!X.can('ports',1,0,true))return;const N=opsP('ports','x'),L=[],
   // Router ports that pending PNI augments will take when they land are spoken for.
   // Both, by city, are worked out once between two jobs (a job may change them; KV is dropped after each), in the order
   // the PNIs come, as the sum over them was: the same numbers.
   KV={rv:null,pu:new Map()},
   resv=c=>{if(!KV.rv){KV.rv=new Map();for(const p of S.pni)if(p.up)KV.rv.set(p.city,(KV.rv.get(p.city)||0)+Math.max(0,PORT_SLOT(p.up.tier)*(p.up.n||1)-PORT_SLOT(p.tier)*(p.n||1)));}return KV.rv.get(c)||0;},
   used=c=>{let u=KV.pu.get(c);if(u===undefined)KV.pu.set(c,u=portsUsed(c));return u;},room=c=>portsMax(c)-used(c)+1e-9-resv(c);
   // Each port: cap() now, use today, lag() and ups() the jobs it could have as {cost, cap after, w for the log, go}, sig() to see a job took.
   for(const p of S.pni){const c=p.city,use=(R.usePni[p.id]||0)*opsAhead(),cap=()=>lagCap(pniG(p),p.n),n=()=>p.n||1;if(!pniOn(p)||p.up||!(use>0)||cap()>=N*use||!opsHere('ports',c))continue;
     L.push({city:c,at:c,use,u:use/cap(),cap,n,rt:(S.pops[c]||{}).routers||1,busy:()=>!!p.up,sig:()=>[p.tier,n(),!!p.g1,!!p.up].join(),
       lag:()=>n()<pniLagMax(c)&&!msfNope(p.net,c)&&PORT_SLOT(p.tier)<=room(c)?{cost:1500+PORT[p.tier].setup/2,cap:lagCap(pniG(p),n()+1),w:'+1×'+pniPN(p),go:()=>ACT.lagP({id:p.id,d:1})}:null,
       ups:()=>{const out=[];for(let t=p.g1?0:p.tier+1;t<PORT.length&&portShown(t);t++){const q=pniQuote(c,p.net,t,resv(c));if(q&&!q.why)out.push({cost:q.cost,cap:lagCap(PORT[t].g,n()),w:pniPN(p)+'→'+PORT[t].n,go:()=>ACT.pni({city:c,net:p.net,tier:t})});}return out;}});}
   // Nominal capacity, not ixCap(): a LACP fault or one building down halves a LAG for a day or two, not worth a bigger port.
  for(const x in S.ixp){if(modeOn('outcast'))continue;const c=ixCity(x),use=(R.useIx[x]||0)*opsAhead(),n=()=>(S.ixn||{})[x]||1,cap=()=>lagCap(PORT[S.ixp[x]].g,n())*(isRemote(x)?REMOTE_CAP:1),pop=S.pops[c];if(S.myIx[x]||!(use>0)||!(cap()>0)||cap()>=N*use||!opsHere('ports',c))continue;
     const g=()=>PORT[S.ixp[x]].g;
     L.push({city:c,at:x,use,u:use/cap(),cap,n,rt:pop?pop.routers||1:1,busy:()=>false,sig:()=>S.ixp[x]+','+n(),
       lag:()=>pop&&n()<LAG_MAX&&PORT_SLOT(S.ixp[x])<=room(c)?{cost:ixPortMo(x,S.ixp[x]),cap:cap()*lagCap(g(),n()+1)/lagCap(g(),n()),w:'+1×'+PORT[S.ixp[x]].n,go:()=>ACT.lagIx({city:x,d:1})}:null,
       // A remote port (no POP there) stops at 100G; at a POP the router has to take the bigger port.
       ups:()=>{const out=[],t0=S.ixp[x];for(let t=t0+1;t<PORT.length&&portShown(t);t++){if(pop?!portOk(c,t)||(PORT_SLOT(t)-PORT_SLOT(t0))*n()>room(c):t>1)continue;
         out.push({cost:ixPortMo(x,t)*n(),cap:cap()*lagCap(PORT[t].g,n())/lagCap(g(),n()),w:PORT[t0].n+'→'+PORT[t].n,go:()=>ACT.buyIx({city:x,tier:t})});}return out;}});}
   for(const o of L.sort((a,b)=>b.u-a.u))for(let step=0;step<3&&!o.busy()&&o.cap()<N*o.use;step++){
     const lag=o.lag(),wantLag=o.n()<2&&o.rt>1,ups=wantLag&&lag?null:o.ups(),fit=ups&&(ups.find(u=>u.cap>=N*o.use)||ups.at(-1)),job=wantLag?lag||fit:fit||lag,was=o.sig();
     if(!job||!X.can('ports',job.cost)||!X.pay('ports',()=>{job.go();return o.sig()!==was;})){KV.rv=null;KV.pu.clear();break;}
     KV.rv=null;KV.pu.clear();X.did('ports',o.at+' '+job.w);yield;}},
 // The optics orders add up what is sold on each fiber once per run (fiberUse(), #533), not once per fiber: optics never
 // change what is sold, and ACT.setChCount() still checks for itself.
 *optics(X){const at=opsP('optics','at')/100,big=opsP('optics','pick')==='big',fresh=opsP('optics','fresh'),gpd=(o,l)=>optG(o,l)/optCost(o),fu=fiberUse();
   for(const l of S.links){if(l.kind!=='df'||l.ready>S.day||l.eqDown>S.day||l.standby||l.cut>S.day||(!fresh&&!(l.ch||[]).length))continue;
     let cap=dfCap(l);const load=((R.load&&R.load[l.id])||0)*opsAhead();
     // New fiber gets its first channel; lit fiber gets more while it runs hot. Lit fiber sold out to managed waves
     // has nothing left for you (#487): one more optic brings it back.
     for(let step=0;step<8&&(cap<=0?!(l.ch||[]).length||mwG(l)>0:load>=cap*at);step++){if(dfRoom(l,fu)<=0)break;
       const cnt={};for(const k of l.ch||[])cnt[k]=(cnt[k]||0)+1;
       // The most Gbps per dollar it can afford, on lit fiber too (#509): what the next one really costs, so a spare on
       // the shelf wins, and a tie keeps what is lit. Told to go big (#262), lit fiber gets more of what is lit and new
       // fiber the most Gbps per channel it can afford.
       const fit=Object.keys(OPT).filter(o=>!chWhy(l,o,fu)),nx=o=>opticCountCost(l,o,(cnt[o]||0)+1),ok=o=>X.can('optics',nx(o),0,true),
         cheap=fit.map(o=>[o,optG(o,l)/Math.max(1,nx(o))]).sort((a,b)=>b[1]-a[1]||(cnt[b[0]]||0)-(cnt[a[0]]||0)).map(x=>x[0]),
         o=big?fit.filter(o=>cnt[o]).sort((a,b)=>cnt[b]-cnt[a])[0]||fit.slice().sort((a,b)=>optG(b,l)-optG(a,l)||gpd(b,l)-gpd(a,l)).find(ok)||cheap[0]:cheap.find(ok)||cheap[0];if(!o)break;
       const n=(cnt[o]||0)+1,cost=opticCountCost(l,o,n),before=(l.ch||[]).length;if(!X.can('optics',cost))break;
       X.pay('optics',()=>{ACT.setChCount({id:l.id,o,n});return (l.ch||[]).length>before;});if((l.ch||[]).length<=before)break;
       cap+=optG(o,l);X.did('optics',l.a+'|'+l.b);yield;}}},
 *optup(X){const at=opsP('optup','at')/100,goal=opsP('optup','sys'),swap=opsP('optup','swap');let ups=0,tries=0;
   const hot=l=>{const c=dfCap(l);return c>0&&((R.load&&R.load[l.id])||0)*opsAhead()>=c*at;},fu=fiberUse(),full=l=>dfRoom(l,fu)<=0,u=l=>((R.load&&R.load[l.id])||0)/Math.max(1,dfCap(l));
   // Buyers the fiber cannot serve count as much as your own traffic (#347): waves for bigger optics, spectrum too for a
   // bigger line system. The routes are worked out once a night; the line system swap still never darkens a fiber with
   // a customer on it (opsDark()).
   const rs=S.cm?cmRoutes():null,sold=rs&&cmSold(rs),press=(l,w)=>!!rs&&cmPress(l,rs,sold,w);
   const ls=S.links.filter(l=>l.kind==='df'&&!l.seat&&l.ready<=S.day&&!(l.eqDown>S.day)&&!(l.cut>S.day)).sort((a,b)=>u(b)-u(a));
   for(const l of ls){
     // Real optics: one pair at a time up the ladder, as a migration (39-line-systems.js): hitless where its channels move
     // to another pair or C grows into C+L; otherwise a night, booked a week ahead where customers' waves ride it (#537).
     if(optRw()&&!l.sub){const P=sysYs(l),p=P.findIndex(y=>SYS_RANK[y]!==undefined&&SYS_RANK[y]<(goal==='next'?2:SYS_RANK[goal]));
       if(p>=0&&(goal!=='next'||full(l)&&(hot(l)||press(l,false)))&&!l.mnt&&pDown(l)<0&&ups<OPTUP_MAX*opsUpX()&&tries<OPTUP_TRY*opsUpX()&&!(OPTUP_NO.get(l.id)>S.day)){
         const to=P[p]==='lite'?'roadm':'cl',cost=pairSysCost(l,p,to);
         if(!pairSysWhy(l,p,to)&&X.can('optup',cost)){tries++;let ok=true;
           if(migPlan(l,p,to)==='night')ok=mntRiders(l).length?opsAround(l):yield* opsDark(l,X);
           if(!ok)OPTUP_NO.set(l.id,S.day+OPTUP_WAIT);
           else if(X.pay('optup',()=>{ACT.pairSys({id:l.id,p,y:to});return sysYs(l)[p]===to||!!l.mnt;})){ups++;X.did('optup',l.a+'|'+l.b+' ⇧'+SYS_TAG[to]+(l.mnt?' '+dateStr(l.mnt.day):''));yield;continue;}}}}
     // The line system: one step at a time up to the chosen one, or the next one where the fiber is full and hot.
     const want=optRw()&&!l.sub?null:goal==='next'?(full(l)&&(hot(l)||press(l,false))?sysNext(l):null):SYS_RANK[l.sys]<SYS_RANK[goal]?goal:null;
     // With customers' waves on it, a night booked a week ahead (#537), as long as the traffic has a way around.
     if(want&&!l.mnt&&ups<OPTUP_MAX*opsUpX()&&tries<OPTUP_TRY*opsUpX()){const to=sysNext(l),cost=sysUpCost(l);
       if(to&&techOk('sys',to,DF_SYS[to].lvl)&&!(OPTUP_NO.get(l.id)>S.day)&&X.can('optup',cost)){tries++;const rs=opsRides(l)&&l.ready<=S.day,ok=rs?opsAround(l):yield* opsDark(l,X);if(!ok)OPTUP_NO.set(l.id,S.day+OPTUP_WAIT);
         if(ok&&rs){if(X.pay('optup',()=>{ACT.upSys({id:l.id});return !!l.mnt;})){ups++;X.did('optup',l.a+'|'+l.b+' ⇧'+SYS_TAG[to]+' '+dateStr(l.mnt.day));yield;}continue;}
         if(ok){const s0=l.sys,top=goal==='next'?to:goal;
           for(let k=0;k<2&&sysNext(l)&&SYS_RANK[l.sys]<SYS_RANK[top];k++){const nx=sysNext(l);
             if(!techOk('sys',nx,DF_SYS[nx].lvl)||!X.can('optup',sysUpCost(l))||!X.pay('optup',()=>{const s=l.sys;ACT.upSys({id:l.id});return l.sys!==s;}))break;}
           // The fiber is dark until tomorrow: its optics wait.
           if(l.sys!==s0){ups++;X.did('optup',l.a+'|'+l.b+' ⇧'+SYS_TAG[l.sys]);yield;continue;}}}}
     // Optics: a full, hot fiber trades its smallest channels for the biggest optic that fits, one at a time. Hitless, and
     // the old optics go on the shelf as spares.
     if(!swap)continue;
     for(let step=0;step<8&&full(l)&&(hot(l)||press(l,true));step++){const cnt={};for(const k of l.ch||[])cnt[k]=(cnt[k]||0)+1;
       const lit=Object.keys(cnt).sort((a,b)=>optG(a,l)-optG(b,l)),o1=lit[0];if(!o1)break;
       const ports=(o,c)=>S.pops[c]?chPorts(o,c,undefined,l):0,room=(o2,c)=>!S.pops[c]||portsUsed(c)+ports(o2,c)-ports(o1,c)<=portsMax(c)+1e-9;
       // Asked with one small channel already out: a full fiber refuses any optic.
       const ch0=l.ch,i1=ch0.indexOf(o1);l.ch=ch0.filter((k,i)=>i!==i1);let o2;
       try{o2=Object.keys(OPT).filter(o=>optG(o,l)>optG(o1,l)&&!chWhy(l,o,fu)&&room(o,l.a)&&room(o,l.b)).sort((a,b)=>optG(b,l)-optG(a,l)||optCost(a)-optCost(b))[0];}finally{l.ch=ch0;}if(!o2)break;
       const n2=(cnt[o2]||0)+1,cost=opticCountCost(l,o2,n2);if(!X.can('optup',cost))break;
       const was=dfCap(l);
       X.pay('optup',()=>{ACT.setChCount({id:l.id,o:o1,n:cnt[o1]-1});ACT.setChCount({id:l.id,o:o2,n:n2});
         if((l.ch||[]).filter(k=>k===o2).length===n2)return true;ACT.setChCount({id:l.id,o:o1,n:cnt[o1]});return false;});
       if(!(dfCap(l)>was))break;X.did('optswap',l.a+'|'+l.b+' '+fmtCap(optG(o1,l))+'→'+fmtCap(optG(o2,l)));yield;}}},
 // The hottest first, while the budget lasts; ACT.addPair refuses anything a click could not do (a pair not yet full).
 *pair(X){if(!optRw())return;const at=opsP('pair','at')/100,fu=fiberUse(),u=l=>((R.load&&R.load[l.id])||0)*opsAhead()/Math.max(1,dfCap(l));
   const ls=S.links.filter(l=>l.kind==='df'&&l.own&&!l.seat&&isRdm(l.sys)&&l.ready<=S.day&&!(l.eqDown>S.day)&&!(l.cut>S.day)&&dfCap(l)>0&&Math.max(1,l.pairs|0)<pairTop(l)&&dfFull(l,fu)&&u(l)>=at);
   for(const l of ls.sort((a,b)=>u(b)-u(a))){const n=Math.max(1,l.pairs|0);if(!X.can('pair',pairCost(l)))continue;
     if(X.pay('pair',()=>{ACT.addPair({id:l.id});return (l.pairs|0)>n;})){X.did('pair',l.a+'|'+l.b);yield;}}},
 // Modernize: on each lit fiber, the smallest optics first, each swapped for the chosen model (or the most Gbps that reaches
 // there) while it carries more on that fiber. Hitless, as by hand: one out to the spares shelf, the new one in. Capacity
 // only grows, so one routing a fiber is enough.
 *optmod(X){const to=opsP('optmod','to'),fu=fiberUse();
   for(const l of S.links){if(l.kind!=='df'||l.seat||l.ready>S.day||l.eqDown>S.day||l.cut>S.day||!(l.ch||[]).length)continue;
     const ports=(o,c)=>S.pops[c]?chPorts(o,c,undefined,l):0;let n=0;
     for(let step=0;step<chMax(l);step++){const cnt={};for(const k of l.ch)cnt[k]=(cnt[k]||0)+1;
       const lit=Object.keys(cnt).sort((a,b)=>optG(a,l)-optG(b,l)),o1=lit[0];if(!o1)break;
       const room=(o2,c)=>!S.pops[c]||portsUsed(c)+ports(o2,c)-ports(o1,c)<=portsMax(c)+1e-9;
       // Asked with one channel already out: a fiber with no free channel refuses any optic.
       const ch0=l.ch,i1=ch0.indexOf(o1);l.ch=ch0.filter((k,i)=>i!==i1);let o2;
       try{const ok=o=>own(OPT,o)&&optG(o,l)>optG(o1,l)&&!chWhy(l,o,fu)&&room(o,l.a)&&room(o,l.b);
         o2=to==='best'?Object.keys(OPT).filter(ok).sort((a,b)=>optG(b,l)-optG(a,l)||optCost(a)-optCost(b))[0]:ok(to)?to:null;}finally{l.ch=ch0;}if(!o2)break;
       const n2=(cnt[o2]||0)+1,cost=opticCountCost(l,o2,n2);if(!X.can('optmod',cost))break;
       if(!X.pay('optmod',()=>{ACT.setChCount({id:l.id,o:o1,n:cnt[o1]-1});if(l.ch.filter(k=>k===o1).length!==cnt[o1]-1)return false;ACT.setChCount({id:l.id,o:o2,n:n2});
         if(l.ch.filter(k=>k===o2).length===n2)return true;ACT.setChCount({id:l.id,o:o1,n:cnt[o1]});return false;}))break;
       n++;X.did('optswap',l.a+'|'+l.b+' '+fmtCap(optG(o1,l))+'→'+fmtCap(optG(o2,l)));}
     if(n)yield;}},
 // The boxes sorted by POP once: the boxes racked at one POP change no other POP's plan.
 *caches(X){const g=opsP('caches','g'),up=opsP('caches','up'),by=new Map();for(const x of S.caches){const a=by.get(x.city);if(a)a.push(x);else by.set(x.city,[x]);}
   for(const c of opsPops('caches')){
     if(up&&!hyper()){const sm=(by.get(c)||[]).filter(cacheSmall);if(sm.length){const fit=cacheUpFit(c,sm),mo=cacheUpMo(fit);
       if(fit.length){if(!X.can('caches',0,mo))return;cacheUpSet(fit);X.book('caches',0,mo);X.did('cacheup',c);yield;}}}
     const add=cachePlan(c,by.get(c)||[]);if(!add||!add.length)continue;
     const want=add.filter(x=>cacheDem(c,x.net)>=g),free=()=>portsMax(c)-portsUsed(c)+1e-9;
     for(const x of want){if(cachePortsAdd(c,[x])>free())continue;if(!X.can('caches',0,cacheMo(x)))return;S.caches.push({id:uid(),city:c,net:x.net,site:x.site,...(x.g?{g:x.g}:{})});X.book('caches',0,cacheMo(x));X.did('caches',c);}
     yield;}},
 // A flood is not traffic to build for; a full exchange still grows while networks wait at the door.
 *fabric(X){const N=opsP('fabric','x'),dd=ddosAll().length>0;
   for(const c of Object.keys(S.myIx)){const m=S.myIx[c],f=m.fab|0,nx=MYIX_FAB[f+1];if(!nx||nx.lvl>lvl())continue;
     const F=myFab(c),use=dd?0:((R.useIx&&R.useIx[c])||0)*opsAhead(),full=m.members.length>=F.max&&myIxCands(c).length>0;
     if(!(use>0&&F.g<N*use)&&!full)continue;
     if(!X.can('fabric',nx.cost)||!X.pay('fabric',()=>{ACT.myIxUp({city:c});return (m.fab|0)===f+1;}))continue;
     X.did('fabric',c);yield;}},
 // Weekly, like a person going through PeeringDB on a Monday: route servers, then every willing member (#192).
 ix(X){if(S.day%7&&!opsIs('annie'))return;for(const ix of utilityRouteServers()){S.rs[ix]=true;X.did('rs');}
   for(const row of utilityPeers())for(const id of row.requests){S.peers[id+'@'+row.ix]=true;X.did('peer',row.ix);}},
 // Weekly too: every willing network above the threshold, at its own minimum size and lead time (#181).
 *pni(X){if(S.day%7!==3&&!(opsIs('annie')&&S.day%7===6))return;
   // The batch a few networks at a time; if the player acted in between (an action routes), it is made again in one go.
   // A size no longer on sale (#544): the biggest one that is.
   let tier=opsP('pni','tier');while(tier>0&&!portShown(tier))tier--;
   const g0=RW.gen,it=pniBatchRun(null,tier);let b;for(;;){const s=it.next();if(s.done){b=s.value;break;}yield;}
   if(RW.gen!==g0)b=pniBatch(null,tier);if(!b)return;yield;const g=opsP('pni','g'),paid=opsP('pni','paid');
   // The traffic a PNI there would take over: what your users at that POP send to the network today over transit, an
   // exchange or a PNI elsewhere, the same figure the PNI list shows. Not the city's whole demand: a network's own
   // cache boxes in that POP already serve most of it (#244).
   // pniVal()'s want, without the rest pniVal() prices (the transit it saves, the port): all the order asks (pniWant()).
   const lv=new Map(),loc=q=>{let v=lv.get(q);if(v===undefined)lv.set(q,v=pniWant(q.city,q.net));return v;};
   // Each order quoted again just before it is placed: the player may have ordered the same PNI by hand while the shift
   // let a frame through or waited for a routing, and the batch's quote would order it a second time.
   for(const q0 of b.orders.filter(q=>opsHere('pni',q.city)&&loc(q)>=g&&(paid||NET[q.net].pol!=='paid'||paidFree(NET[q.net]))).sort((a,b)=>loc(b)-loc(a))){
     const q=pniRequote(q0);if(!q)continue;if(!X.can('pni',q.cost))break;if(X.pay('pni',()=>{if(!spend(q.cost))return false;pniPlace(q);return true;}))X.did('pni',q.city+' '+q.net);yield;}},
 // The next wave size up on a hot leased wave: the same click (upLink) and its price, a month of the new size. Never where
 // dark fiber of your own runs or is being built on the route: that glass takes over, and decommissioning hands it back.
 *waveup(X){if(modeOn('autarky'))return;const at=opsP('waveup','at')/100,glass=new Set(S.links.filter(l=>l.kind==='df').map(edgeKey));
   for(const l of S.links.slice()){if(l.kind!=='wave'||l.fwv||linkDown(l)||glass.has(edgeKey(l)))continue;const cap=capOf(l),load=((R.load&&R.load[l.id])||0)*opsAhead();if(!(cap>0)||load<cap*at||cktFull(l,at))continue;
     let t=l.tier+1;while(LT[t]&&(subWaveWhy(t,l.km,l.sub)||soldOut(l.a,l.b,t,l.cable)||!waveOk(l.a,l.b,t)))t++;if(!LT[t])continue;
     const nm=Math.round(waveMo(l.km,l.sub,t)*(l.mult||1));if(!X.can('waveup',nm,nm-(l.mo||0)))continue;
     if(X.pay('waveup',()=>{const t0=l.tier;ACT.upLink({id:l.id,tier:t});return l.tier!==t0;})){X.did('waveup',l.a+'|'+l.b+' '+LT[t].n);yield;}}},
 // Hand back smaller waves once a bigger link between the same cities carries the pair with a quarter to spare (#102),
 // only those past their term: the intern does not sign off early termination fees (#561).
 // Loads must include what this shift already did (a customer just signed, a repair): opsRun() routes first if a
 // job changed the network and anything could go (opsDecomWaits()).
 *decom(X){const keep=opsP('decom','keep');
   for(const ls of opsPairs().values()){if(ls.length<2)continue;const live=ls.filter(l=>!linkDown(l)),big=live.reduce((a,l)=>!a||capOf(l)>capOf(a)?l:a,null);if(!big)continue;
     let cap=live.reduce((a,l)=>a+capOf(l),0);const load=ls.reduce((a,l)=>a+((R.load&&R.load[l.id])||0),0);
     const small=live.filter(l=>l!==big&&l.kind==='wave'&&!l.standby&&!l.premium&&capOf(l)<capOf(big)&&!etfL(l)&&!S.biz.some(b=>b.link===l.id)).sort((a,b)=>capOf(b)-capOf(a));
     // The spare is there for when the big link's trench is cut, so it has to live in another trench.
     if(keep&&small.length){const bu=srlgsOf(big),i=small.findIndex(l=>!srlgsOf(l).some(r=>bu.includes(r)));small.splice(Math.max(0,i),1);}
     for(const l of small.reverse()){if(cap-capOf(l)<load*1.25)break;if(!opsDecomSafe(l))continue;cap-=capOf(l);UI.confirm=l.id;X.pay('decom',()=>ACT.rmLink({id:l.id}));if(!S.links.includes(l))X.did('decom',l.a+'|'+l.b);yield;}}},
};
// Line system swaps per shift, and how many fibers a shift may test for one: each test routes the whole network once,
// so a shift costs at most one routing more, and only on a night with a fiber to try. A fiber that failed the test is not tested again for a week
// (not saved: after a reload it is simply tested again).
const opsUpX=()=>OPS_WHO==='optx'?optxUp():opsIs('kevin')?2:1;
const OPTUP_MAX=1,OPTUP_TRY=1,OPTUP_WAIT=7,OPTUP_NO=new Map(),SYS_RANK={lite:0,roadm:1,cl:2},SYS_TAG={roadm:'ROADM',cl:'C+L'};
// Another live path between the fiber's two cities, without it: a plain walk, no routing.
function opsAround(l){const adj={};for(const x of S.links){if(x===l||linkDown(x))continue;(adj[x.a]=adj[x.a]||[]).push(x.b);(adj[x.b]=adj[x.b]||[]).push(x.a);}
  const seen=new Set([l.a]),q=[l.a];while(q.length){const u=q.pop();if(u===l.b)return true;for(const v of adj[u]||[])if(!seen.has(v)){seen.add(v);q.push(v);}}return false;}
// A day without this fiber: does every gigabit still get where it went today, and every circuit stay whole? Today's routing
// is the yardstick (routed again first if this shift already changed the network). Both routings are steps the day
// answers (OPS_ROUTE, then {dark}: opsDarkTrial(), in play in the route worker).
const OPS_ROUTE={route:true};
// Only customers whose waves ride its spectrum hold it up, not dark pairs sold whole (#537).
const opsRides=l=>S.biz.some(b=>b.link===l.id&&(b.type==='wwave'||b.type==='mwave'));
function* opsDark(l,X){if(opsRides(l)||!opsAround(l))return false;if(X.dirty){yield OPS_ROUTE;X.dirty=false;}
  return !!(yield {dark:l.id,s0:R.served,L0:R.l2||{}});}
// The test itself, on the game it is given: R is put back after.
function opsDarkTrial(y){const l=S.links.find(x=>x.id===y.dark);if(!l)return false;const R0=R,e0=l.eqDown,s0=y.s0,L0=y.L0;
  try{l.eqDown=S.day+1;compute();return R.served>=s0-1e-6*Math.max(1,s0)&&Object.keys(L0).every(id=>(R.l2[id]||0)>=L0[id]-1e-6);}
  finally{if(e0===undefined)delete l.eqDown;else l.eqDown=e0;R=R0;}}
// The same test overtaken by an action: its checks, and today's routing as the yardstick, as the game is now.
function opsDarkAgain(y){const l=S.links.find(x=>x.id===y.dark);if(!l||opsRides(l)||!opsAround(l))return false;
  return opsDarkTrial({dark:l.id,s0:R.served,L0:R.l2||{}});}
// A wave can carry a promise: diverse paths, no subsea, a latency budget. Try the network without it first.
function opsDecomSafe(l){const bz=S.biz.filter(b=>(b.reqs||[]).some(k=>k==='diverse'||k==='sharks'||k==='lat')&&b.city2);if(!bz.length)return true;
  const was=bz.filter(promiseCheck()),all=S.links;S.links=all.filter(x=>x!==l);try{return was.every(promiseCheck());}finally{S.links=all;}}
/* Those promises, asked for many customers on one network: each search is made once and shared (a diversity graph, the
   land islands, one latency search per city a customer starts from). Same answers as diversePaths(), terrestrialPath()
   and bestLat() asked one by one. */
function promiseCheck(){let dg=null,ti=null,lg=null;const dv=new Map(),ld=new Map();
  const div=(a,b)=>{const k=a+'>'+b;let r=dv.get(k);if(r===undefined)dv.set(k,r=divOn(dg||(dg=divGraph()),a,b));return r;};
  const land=(a,b)=>{if(a===b)return true;ti=ti||terrIslands();const A=ti.get(a);return A!==undefined&&A===ti.get(b);};
  const lat=(a,b)=>{lg=lg||latGraph();if(!ld.has(a))ld.set(a,latRun(lg,a));return latAt(lg,ld.get(a),a,b);};
  return b=>(b.reqs||[]).every(k=>k==='diverse'?div(b.city,b.city2):k==='sharks'?land(b.city,b.city2):k==='lat'?latOk(lat(b.city,b.city2),b.latMax):true);}
// The links between each pair of cities, VXCs left out.
function opsPairs(){const by=new Map();for(const l of S.links)if(l.kind!=='vxc'){const k=edgeKey(l);(by.get(k)||by.set(k,[]).get(k)).push(l);}return by;}
const opsDecomWaits=()=>[...opsPairs().values()].some(ls=>ls.length>1&&ls.some(l=>l.kind==='wave'));
const OPS_ORDER=['repair','routers','transit','ports','fabric','optup','pair','optmod','optics','waveup','caches','ix','pni','decom'];
// The shift: once per game day from dayTick, after outages and events have had their turn.
// One shift. Like a day (dayRun()), it is a generator: each yield is a compute() it needs, answered by the route worker
// in play, so the shift never routes on the page. opsDay() runs it in one go.
function opsDay(d){dayGo(opsRun(d),(g,v)=>g.next(v));}
// A new month: every order starts on a fresh budget, whichever crew runs it.
function opsMonth(d){const O=S.ops,m=monthIdx(d);if(m!==O.mon){O.mon=m;for(const k in O.spent)O.spent[k]=0;O.addMo={};}}
// One crew's orders, in OPS_ORDER (who: 'intern', 'optx' or 'pst'). Each order is a step of the day: a long shift lets the map
// draw between two (DAY_REST). One that trips over something (an odd save, a bug) is paused and noted; payday, goals and
// the save still happen. The interface the orders click through (selection, tab, confirmation) goes on from where the
// last order left it, as in one go; the player's own is back in between.
function* opsOrders(ks,X,who){const O=S.ops;let ui=null;
  // One step of an order, muted (opsQuiet()): a plain order all at once, a generator up to its next yield. A bare yield
  // is a rest; OPS_ROUTE or a {dark} test is a routing the day answers (v, passed back in).
  const step=(k,st,v)=>opsQuiet(()=>{if(ui){UI.sel=ui.sel;UI.confirm=ui.cf;UI.tab=ui.tab;}st.ask=undefined;OPS_WHO=who;
    try{if(!st.it){const r=OPS_RUN[k](X);if(r&&typeof r.next==='function')st.it=r;else st.done=true;}if(!st.done){const s=st.it.next(v);if(s.done)st.done=true;else st.ask=s.value;}}
    catch(err){O.on[k]=false;X.dirty=true;X.did('snag',k);console.error('[tubes] standing order failed',k,err);st.done=true;}
    finally{OPS_WHO='intern';}
    ui={sel:UI.sel,cf:UI.confirm,tab:UI.tab};});
  const order=function*(k){const st={it:null,done:false};let v;for(;;){step(k,st,v);v=undefined;if(st.done)return;
    if(st.ask===OPS_ROUTE){X.mb=null;yield;}else if(st.ask&&st.ask.dark){X.mb=null;v=yield st.ask;}else yield DAY_REST;}};
  // Every order but the last, decommissioning, which reads today's loads: routed first when a job changed them.
  for(const k of ks)if(k!=='decom'&&O.on[k]){yield* order(k);yield DAY_REST;}
  if(ks.includes('decom')&&O.on.decom){if(X.dirty&&opsDecomWaits()){X.mb=null;yield;X.dirty=false;}ui=null;yield* order('decom');}}
// A change freeze (chFrozen, 37-content-core.js): the intern touches nothing today and says so, in the log and the week's report.
function opsStill(d){if(!chFrozen())return false;const O=S.ops;O.log.unshift({d,i:O.intern,r:[['freeze',1,[]]]});O.log.length=Math.min(O.log.length,OPS_LOG);
  if(O.wk)O.wk.n.freeze=(O.wk.n.freeze||0)+1;return true;}
function* opsRun(d){if(!opsHired())return;const O=S.ops;opsMonth(d);
  // A new week: last week's tally becomes the shift report, and the one NOC notice of the week.
  const w=Math.floor(d/7);if(!O.wk||O.wk.w!==w){if(opsWkAny(O.wk)&&O.wk.w<w){O.rep=O.wk;logNote(`<b>${esc(tr('ops.shift_report',{name:opsName()}))}</b> ${esc(opsWeekLine(O.rep))}`,'',[],{a:'ops'});}O.wk=opsWkNew(w);}
  // A change freeze (37-content-core.js): hands off everything today.
  if(opsStill(d))return;
  const X=opsShift();
  yield* opsOrders(OPS_ORDER.filter(k=>opsMine(k)&&opsUse(k)),X,'intern');
  const e={d,i:O.intern,r:[]};for(const [k,x] of X.r)e.r.push([k,x.n,x.w]);if(X.broke.size)e.r.push(['broke',X.broke.size,[...X.broke]]);
  // Very rarely, and never under Change Freeze, the intern fat-fingers something harmless.
  // Kevin rolls the same dice (so a seeded game plays the same whoever is hired) and catches it before pressing Enter.
  const ff=OPS_FF_RATE[rulePreset()];if(ff&&Object.keys(S.pops).length&&Math.random()<ff){const c=pick(Object.keys(S.pops));let f=Math.floor(Math.random()*OPS_FF.length);
    if(!opsIs('kevin')){
    if(f===3){const t=O.on.transit&&opsHere('transit',c)&&!scnRule('noTransit')&&S.transit.find(t=>t.city===c&&(t.n||1)<LAG_MAX&&portOk(c,t.tier)&&PORT[t.tier].setup<=Math.min(20000,S.cash*0.05));if(!t||!opsQuiet(()=>X.pay('transit',()=>ACT.lagT({id:t.id,d:1}))))f=0;else X.dirty=true;}
    e.f=f;e.c=c;toast(esc(opsFFLine(e)),'',[{l:tr('ops.ops'),act:'opsOpen',args:{}}]);}}
  if(X.up)e.up=Math.round(X.up);if(Math.round(X.mo))e.mo=Math.round(X.mo);
  // Stopping at a budget changes nothing a route depends on: no recompute for that.
  if(X.dirty)yield;
  if(e.r.length||e.f!==undefined){O.log.unshift(e);O.log.length=Math.min(O.log.length,OPS_LOG);}
  // The day's detail stays in the Ops sheet; the NOC gets one notice a week (above).
  const W=O.wk;for(const [k,n,ws] of e.r){W.n[k]=(W.n[k]||0)+n;const a=W.wh[k]||(W.wh[k]=[]);for(const x of ws)if(a.length<3&&!a.includes(x))a.push(x);}
  W.up+=e.up||0;W.mo+=e.mo||0;if(e.f!==undefined)W.ff=Math.min(7,W.ff+1);}
// New POP from the template: price the whole bundle first, then click through it in one go.
function opsTplQuote(c){if(!S||S.pops[c]||!cityOn(c)||(cnCity(c)&&!cnOk()))return null;const T=S.ops.tpl,parts=[];let cost=popCost(c),net=null,ix=null,kit=null;
  if(T.bb&&!hyper()){cost+=bbCost(c);parts.push(tr('ops.tpl_bb'));}
  if(T.transit&&!scnRule('noTransit')){net=opsProv(c);if(net){cost+=PORT[0].setup;parts.push(tr('ops.tpl_transit'));}}
  // Priced as if the POP were already there (an IX port is dearer from afar). DE-KICKS wants a sales call first, so not those.
  // The standard routers go in first (#261), so they are in the price and the kit is priced for them.
  const sq=popStdQuote();if(sq){cost+=sq.cost;parts.push(tr('ops.tpl_std'));}
  S.pops[c]={day:S.day,bb:null,boost:0,down:0,routers:sq?sq.rt:1,gen:false,rgen:sq?sq.g:0};
  try{if(T.ix&&!modeOn('outcast')&&CITY[c].ix&&!isDk(c)&&S.ixp[c]===undefined){ix=c;cost+=ixPortMo(c,0);parts.push(tr('ops.tpl_ix'));}
    if(T.kit){kit=utilityKit(c);if(kit&&kit.cost){cost+=kit.cost;parts.push(tr('ops.tpl_kit'));}}}finally{delete S.pops[c];}
  return {cost,net:net&&net.id,ix,kit:!!(kit&&kit.cost),parts};}
// The Hyperscaler's own orders (95-hyper-orders.js loads before this file, so it registers them now).
hsOpsReg();
