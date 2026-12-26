Object.assign(ACT,{
 dfMode:({m})=>{if(modeOn('autarky')&&m==='wave')return;UI.lmode=m;if(UI.pending)openLinkModal(UI.pending.a,UI.pending.b);},
 seaPackage:({k})=>{const p=UI.pending;if(!own(SUB_UPGRADES,k)||!p)return;const km=seaQuote(p.a,p.b,own(SEA_DESIGNS,UI.seaDesign)?UI.seaDesign:'standard').km,up=seaUps(km);
   if(!up[k]&&!subHelps(km,k,up[subOther(k)]))return;UI.seaterminal=up.terminal;UI.seaengineering=up.engineering;UI['sea'+k]=!up[k];openLinkModal(p.a,p.b);},
 subUpgrade:({id,k})=>{const l=S.links.find(l=>l.id===id);if(!l||l.kind!=='df'||!l.own||!l.sub||!own(SUB_UPGRADES,k)||!subUps(l).includes(k)||glassLvl()<4||l['sub'+k]!==undefined||!subHelps(l.km,k,l['sub'+subOther(k)]!==undefined))return;if(!spend(subUpgradeCost(l,k)))return;if(!l.seat){const s=sysOf(l);l.paid=(l.paid>0?l.paid:s&&s.paid>0?0:ownCabCost(l.km))+subUpgradeCost(l,k);}l['sub'+k]=Math.max(S.day,l.ready||0)+leadDays(SUB_UPGRADES[k].days);after();},
 seaDesign:({v})=>{if(!own(SEA_DESIGNS,v))return;UI.seaDesign=v;if(UI.pending)openLinkModal(UI.pending.a,UI.pending.b);},
 ownCab:()=>{UI.lmode='df';UI.dfSrc='cable';UI.seaDesign='standard';UI.seaterminal=UI.seaengineering=false;if(UI.pending)openLinkModal(UI.pending.a,UI.pending.b);},
 dfSrc:({v})=>{if(modeOn('autarky')&&v==='lease')return;UI.dfSrc=v;if(UI.pending)openLinkModal(UI.pending.a,UI.pending.b);},
 dfSys:({v})=>{UI.dfSys=v;if(UI.pending)openLinkModal(UI.pending.a,UI.pending.b);},
 // Real optics: a straight route and hollow-core glass for a fiber of your own (50-dark-fiber.js STRAIGHT, HC).
 dfStraight:({v})=>{if(!optRw())return;UI.dfStr=!!v;if(UI.pending)openLinkModal(UI.pending.a,UI.pending.b);},
 dfHollow:({v})=>{if(!optRw())return;UI.dfHc=!!v;if(UI.pending)openLinkModal(UI.pending.a,UI.pending.b);},
 orderCable:()=>{const p=UI.pending;if(!p||noTalk(p.a,p.b))return;const {a,b}=p;if(ownCabWhy(a,b)||!linkFromOk(a)||!linkToOk(b))return;const design=own(SEA_DESIGNS,UI.seaDesign)?UI.seaDesign:'standard',up=seaUps(seaQuote(a,b,design).km);
   // a cable of your own is a system of two landings and one route that owns every pair (95-modals/82-own-systems.js)
   const q=sysQuote({lands:[a,b],routes:[[a,b,SUB_PAIRS_MAX]],design,up});if(q.why||!spend(q.cost+q.pop))return;
   const s=sysLay(q),id=s.id,km=q.km,ship=layName({id}),days=q.days;UI.seaDesign='standard';UI.seaterminal=UI.seaengineering=false;
   S.stats.ownCab=(S.stats.ownCab||0)+1;UI.dfSrc='lease';closeModal();UI.sel={type:'link',id};
   toast(tr('fiber_and_hardware.the_ship_sets_sail_name_your',{ship,name:s.name,km:km.toLocaleString(),a:CITY[a].name,b:CITY[b].name,n:days}),'goal');sfx('build');after();},
 // Your own cable system (82-own-systems.js): 2 to 8 landings, in line or on branches, stubs for later, the routes lit.
 buildSys:({lands,br,routes,stubs,design,name})=>{if(pzOn())return;const q=sysQuote({lands,br,routes,stubs,design});if(q.why){toast(esc(q.why),'bad');sfx('err');return;}if(!spend(q.cost+q.pop))return;
   const s=sysLay(q,name);S.stats.ownCab=(S.stats.ownCab||0)+1;closeModal();UI.sel={type:'link',id:s.id};
   toast(tr('own_sys.ship_sets_sail_to_lay_name',{ship:layName({id:s.id}),name:esc(s.name),n:s.lands.length,km:q.km.toLocaleString(),d:q.days}),'goal');sfx('build');after();},
 sysLight:({id,a,b,n})=>{if(pzOn())return;const q=sysLightQuote(id,a,b,n);if(q.why){toast(esc(q.why),'bad');sfx('err');return;}if(!spend(q.cost+q.pop))return;const l=sysLightGo(id,a,b,q);closeModal();UI.sel={type:'link',id:l.id};
   toast(tr('own_sys.a_b_is_lit_on_name',{a:CITY[a].name,b:CITY[b].name,name:esc(sysGet(id).name)}),'good');sfx('build');after();},
 sysBranch:({id,c,bu,ext,to,n})=>{if(pzOn())return;const q=sysBranchQuote(id,c,ext?'ext':bu,to,n);if(q.why){toast(esc(q.why),'bad');sfx('err');return;}if(!spend(q.cost+q.pop))return;const ls=sysBranchGo(id,q),s=sysGet(id);closeModal();UI.sel={type:'link',id:ls[0].id};
   const v={ship:layName({id}),name:esc(s.name),city:CITY[c].name,n:q.days};toast(q.ext?tr('own_sys.ship_sails_to_extend_name',{...v,from:CITY[q.ext].name}):q.splice?tr('own_sys.ship_sails_to_splice_the_city',v):tr('own_sys.ship_sails_to_lay_the_city',v),'goal');sfx('build');after();},
 // Call off the branch under way (82-own-systems.js sysBrOff): its routes go, its glass leaves the system, part of its price comes back.
 sysBranchCancel:({id})=>{const s=sysGet(id);if(pzOn()||!s)return;const R=sysBrRoutes(s),lids=new Set(R.map(l=>l.id)),o=R.length&&sysBrOff(lids,s)[0];if(!o)return;
   const k='brc:'+id;if(UI.confirm!==k){UI.confirm=k;renderPanel();return;}UI.confirm=null;
   const n=chBack(R);S.links=S.links.filter(l=>!lids.has(l.id));prunePairMet();sysBrDrop(s);sysRecost(s);sysPrune();S.cash+=o.back;
   if(UI.sel&&UI.sel.type==='link'&&lids.has(UI.sel.id))UI.sel=sysGet(id)?{type:'sys',id}:null;
   toast(tr('own_sys.branch_to_city_is_called_off',{city:CITY[o.c].name,price:fmt$(o.back)}),'good');if(n)toast(trn('links.n_optic_back_on_the_spares_shelf',n),'good');after();},
 // More pairs for a route of a system, from those spare all the way: a remote BU reconfiguration, no ship, no outage.
 sysPairs:({id,n})=>{if(pzOn())return;const l=S.links.find(x=>x.id===id),q=sysPairsQuote(id,n);if(q.why){toast(esc(q.why),'bad');sfx('err');return;}if(!spend(q.cost))return;sysPairsGo(l,q);
   toast(tr('own_sys.a_b_now_owns_n_fiber_pairs',{a:CITY[l.a].name,b:CITY[l.b].name,n:l.fp,name:esc(sysOf(l).name)}),'good');sfx('build');after();},
 // The planner (83-sys-planner.js): picks only change UI.sp, buildSys lays it.
 sysPlan:({a,b})=>{if(pzOn()||!cabOpen())return;const L=[a,b].filter(c=>isCity(c)&&landing(c)&&!cnCity(c)&&cityOn(c));
   // the plan for this pair that was closed or left with Back goes on where it was, unless one of the two was taken out of it
   if(L.length===2&&spDraft()&&UI.sp.from&&L.every(c=>UI.sp.from.includes(c)&&UI.sp.lands.includes(c))){if(own(SEA_DESIGNS,UI.seaDesign))UI.sp.design=UI.seaDesign;spShow();return;}
   UI.spS=S;UI.sp={lands:L,br:[],routes:L.length===2?[[L[0],L[1]]]:[],stubs:[],design:own(SEA_DESIGNS,UI.seaDesign)?UI.seaDesign:'standard',from:L.length===2?L.slice():null};spShow();},
 spAdd:({v})=>{const P=UI.sp;if(!P||!isCity(v)||!spOk(v)||P.lands.includes(v)||P.lands.length>=OWNSYS_MAX)return;P.lands.splice(spInsertAt(P.lands,v),0,v);P.stubs=P.stubs.filter(c=>c!==v);renderPanel();},
 spMove:({i,d})=>{const P=UI.sp,j=i+d;if(!P||!Number.isInteger(i)||(d!==1&&d!==-1)||i<0||j<0||j>=P.lands.length)return;[P.lands[i],P.lands[j]]=[P.lands[j],P.lands[i]];renderPanel();},
 spDel:({i})=>{const P=UI.sp;if(!P||!Number.isInteger(i)||!P.lands[i])return;const c=P.lands[i];P.lands.splice(i,1);P.br=P.br.filter(x=>x!==c);P.routes=P.routes.filter(r=>!r.includes(c));renderPanel();},
 spKind:({i,k})=>{const P=UI.sp,c=P&&P.lands[i];if(!c)return;P.br=P.br.filter(x=>x!==c);if(k==='br')P.br.push(c);renderPanel();},
 spRoute:({a,b})=>{const P=UI.sp;if(!P||!P.lands.includes(a)||!P.lands.includes(b)||a===b)return;const n=P.routes.length;P.routes=P.routes.filter(r=>!(r[0]===a&&r[1]===b||r[0]===b&&r[1]===a));if(P.routes.length===n)P.routes.push([a,b]);renderPanel();},
 spStub:({v})=>{const P=UI.sp;if(!P||!isCity(v)||P.lands.includes(v)||P.stubs.includes(v)||P.stubs.length>=OWNSYS_MAX-P.lands.length)return;P.stubs.push(v);renderPanel();},
 spStubDel:({i})=>{const P=UI.sp;if(!P||!Number.isInteger(i))return;P.stubs.splice(i,1);renderPanel();},
 spDesign:({v})=>{const P=UI.sp;if(!P||!own(SEA_DESIGNS,v))return;P.design=v;renderPanel();},
 spBuild:()=>{const P=UI.sp;if(!P)return;const n=Object.keys(S.cabsys||{}).length;ACT.buildSys({lands:P.lands,br:P.br,routes:P.routes,stubs:P.stubs,design:P.design});if(Object.keys(S.cabsys||{}).length>n){UI.sp=null;spEnd();}},
 // The plan put aside (its panel closed), from the toast.
 spOpen:()=>{if(!pzOn()&&spDraft())spShow();},
 spBack:()=>{const P=UI.sp,f=P&&P.from;if(!f)return;spEnd();UI.sel=null;renderPanel();renderLeft();UI.seaDesign=P.design;UI.lmode='df';UI.dfSrc='cable';openLinkModal(f[0],f[1]);},
 // Growing a system from a route's panel: another route lit, or a branch.
 sysLightOpen:({id})=>{if(pzOn()||!sysGet(id))return;sysLightModal(id);},
 sysBranchOpen:({id})=>{const s=sysGet(id);if(pzOn()||!s)return;const T=sysTrunk(s);UI.sb={id,c:'',bu:-1,to:[T[0],T[T.length-1]].filter(x=>typeof x==='string')};sysBranchModal();},
 sbCity:({v})=>{const o=UI.sb,s=o&&sysGet(o.id);if(!s||!isCity(v)||!spOk(v)||s.lands.includes(v))return;o.c=v;const C=CITY[v];let bd=Infinity;o.bu=-1;
   s.bus.forEach((b,i)=>{if(b.c)return;const d=hav(b.p[0],b.p[1],C.lon,C.lat);if(d<bd){bd=d;o.bu=i;}});if(sysExtFrom(s,v))o.bu='ext';sysBranchModal();},
 sbBu:({bu})=>{const o=UI.sb,s=o&&sysGet(o.id);if(!s||!(bu===-1||bu==='ext'&&sysExtFrom(s,o.c)||Number.isInteger(bu)&&s.bus[bu]&&!s.bus[bu].c))return;o.bu=bu;sysBranchModal();},
 sbTo:({c})=>{const o=UI.sb,s=o&&sysGet(o.id);if(!s||!s.lands.includes(c))return;o.to=o.to.includes(c)?o.to.filter(x=>x!==c):[...o.to,c];if(!o.to.length)o.to=[c];sysBranchModal();},
 orderDf:()=>{const p=UI.pending;if(!p||noTalk(p.a,p.b))return;const {a,b}=p;if(modeOn('autarky')&&(UI.dfSrc!=='build'||isSub(a,b)))return;if(!dfAllowed(a,b)||!linkFromOk(a,1)||!linkToOk(b))return;const sc=isSub(a,b)?subDfCable(a,b):null,km=sc?sc.km:landKm(a,b);
   const own=UI.dfSrc==='build'&&!sc,sys=DF_SYS[UI.dfSys]&&techOk('sys',UI.dfSys,DF_SYS[UI.dfSys].lvl)?UI.dfSys:tplSys();if(glassLvl()<2)return;
   const st=own&&!!UI.dfStr&&optRw(),hc=own&&!!UI.dfHc&&hcOk(km);
   if(!sysSpanOk(sys,km)){toast(tr('line_systems.spans_km_at_most',{sys:DF_SYS[sys].n,max:DF_SYS[sys].maxSpan,km:km.toLocaleString()}),'bad');sfx('err');return;}
   {const why=glassNoWhy(km,!!sc,own);if(why){toast(esc(why),'bad');sfx('err');return;}}
   const up=(own?Math.round(digCost(km)*dfDigX(st,hc)):0)+sysCost(sys)+ampCount(km)*ampUp(own)*sysHx(sys)+(S.pops[b]||osOn(b)?0:popCost(b));if(!spend(up))return;
   if(!S.pops[b]&&!osOn(b)){S.pops[b]={day:S.day,bb:null,boost:0,down:0,routers:1,gen:false,rgen:0};popStdApply(b);}
   const sib=pairLinks(a,b).filter(l=>l.kind!=='vxc'),id=uid();
   const l={id,a,b,kind:'df',own,sys,ch:[],km,sub:!!sc,cable:sc?sc.cid:null,mo:own?Math.round(km*0.15):dfLeaseAB(a,b,km),trench:sc?'cab:'+sc.cid:id,cut:0,day:S.day,ready:S.day+(own?dfBuildDays(km,st):leadDays(IRU_DAYS)),spares:false};if(!own)Object.assign(l,termOf('df',l.ready));if(optRw()&&!sc)l.sysP=[sys];if(st)l.straight=true;if(hc)l.hc=true;UI.dfStr=UI.dfHc=false;
   S.links.push(l);tplApply(l);closeModal();UI.sel={type:'link',id};
   toast(own?tr('fiber_and_hardware.groundbreaking_your_own_fiber_from_a',{a:CITY[a].name,b:CITY[b].name,n:dfBuildDays(km,st)}):tr('fiber_and_hardware.dark_fiber_iru_signed_a_b',{a:CITY[a].name,b:CITY[b].name}),'goal');after();},
 regen:({id,d})=>{d=+d;const l=S.links.find(x=>x.id===id);if(!l||l.kind!=='df'||l.sub||(d!==1&&d!==-1))return;const n=(l.regen|0)+d;if(n<0||n>REGEN_MAX)return;
   if(d<0&&((l.ch||[]).some(o=>!optMode(o,Object.assign({},l,{regen:n})))||lpRgDark(l,n))){toast(tr('fiber_and_hardware.those_optics_need_the_regen_site'),'bad');sfx('err');return;}
   // A Metro Gnome has no huts: its spans stay short (Real optics).
   if(d<0){const L={...l,regen:n},y=[...new Set(l.sysP||[l.sys])].find(y=>!sysSpanOk(y,spanKm(L)));if(y){toast(tr('line_systems.spans_km_at_most',{sys:DF_SYS[y].n,max:DF_SYS[y].maxSpan,km:spanKm(L).toLocaleString()}),'bad');sfx('err');return;}}
   if(d>0&&!spend(REGEN_COST+rgCards(l)))return;l.regen=n;toast(d>0?tr('fiber_and_hardware.regen_site_n_is_up_optical',{n,a:CITY[l.a].name,b:CITY[l.b].name,km:spanKm(l).toLocaleString()}):tr('fiber_and_hardware.regen_site_removed'),'good');sfx('build');after();},
 addCh:({id,o})=>{const l=S.links.find(x=>x.id===id),O=OPT[o];if(!l||!O||l.kind!=='df')return;const why=chWhy(l,o);if(why){toast(tr('fiber_and_hardware.can_t_add_optic_why',{optic:O.n,why:esc(why)}),'bad');sfx('err');return;}if(!portGate(l.a,chPorts(o,l.a,undefined,l))||!portGate(l.b,chPorts(o,l.b,undefined,l)))return;const sp=spareN(o)>0;if(!spend(chCost(l,o)))return;if(sp)S.spares[o]--;(l.ch=l.ch||[]).push(o);floater((CITY[l.a].x+CITY[l.b].x)/2,(CITY[l.a].y+CITY[l.b].y)/2-20,`+${O.n}`,'#FF4F9A');after();},
 rmCh:({id,o})=>{const l=S.links.find(x=>x.id===id);if(!l||!OPT[o])return;const i=(l.ch||[]).lastIndexOf(o);if(i<0)return;const why=mwShort(l,l.ch.filter((_,j)=>j!==i));if(why){toast(why,'bad');sfx('err');return;}l.ch.splice(i,1);S.spares=S.spares||{};S.spares[o]=(S.spares[o]||0)+1;floater((CITY[l.a].x+CITY[l.b].x)/2,(CITY[l.a].y+CITY[l.b].y)/2-20,tr('fiber_and_hardware.optic_to_spares',{optic:OPT[o].n}),'#7B61FF');after();},
 hwLock:()=>{if(hwLock())return;const c=hwLockCost();if(!spend(c))return;S.hw=S.hw||{};S.hw.lock={until:S.day+HW_LOCK_DAYS,mul:hwTrend(S.day)};toast(tr('fiber_and_hardware.prices_locked_until_date_your_vendor',{date:dateStr(S.hw.lock.until)}),'good');after();},
 buySpare:({o})=>{if(!OPT[o]||!techOk('opt',o,OPT[o].lvl)||spareN(o)>=64)return;if(!spend(optCost(o)))return;S.spares=S.spares||{};S.spares[o]=(S.spares[o]||0)+1;sfx('build');after();},
 // The whole stock of one optic at once, at the same eBuy price each.
 sellSpares:({o})=>{const n=OPT[o]?spareN(o):0;if(n<1)return;S.spares[o]=0;const v=spareValue(o)*n;S.cash+=v;toast(trn('fiber_and_hardware.sold_n_spare_optics_on_ebuy',n,{optic:OPT[o].n,price:fmt$(v),p:pct(SPARE_RESALE)}),'good');sfx('coin');after();},
 sellSpare:({o})=>{if(!OPT[o]||spareN(o)<1)return;S.spares[o]--;const v=spareValue(o);S.cash+=v;toast(tr('fiber_and_hardware.sold_a_spare_optic_on_ebuy',{optic:OPT[o].n,price:fmt$(v),p:pct(SPARE_RESALE)}),'good');sfx('coin');after();},
 addPair:({id,sys})=>{const l=S.links.find(x=>x.id===id);if(!l||l.kind!=='df'||!l.own||!(isRdm(l.sys)||optRw()&&!l.sub)||l.ready>S.day)return;const n=Math.max(1,l.pairs|0);if(n>=pairTop(l))return;
  // Real optics: each pair its own line system (sys, or the one the last pair runs).
  if(optRw()&&!l.sub)return pairAdd(l,n,sys||pSys(l,n-1));if(!dfFull(l)){toast(optRw()?tr('fiber_and_hardware.fill_this_pair_first_ghz',{free:ghzFree(l).toLocaleString()}):tr('fiber_and_hardware.fill_this_pair_first_light_all',{max:chMax(l)}),'bad');sfx('err');return;}if(!spend(pairCost(l)))return;l.pairs=n+1;toast(optRw()?tr('fiber_and_hardware.fiber_pair_n_is_lit_ghz',{n:n+1,a:CITY[l.a].name,b:CITY[l.b].name,g:sysGhz(l).toLocaleString()}):tr('fiber_and_hardware.fiber_pair_n_is_lit_a',{n:n+1,a:CITY[l.a].name,b:CITY[l.b].name,m:DF_SYS[l.sys].max}),'good');sfx('build');after();},
 upSys:({id})=>{const l=S.links.find(x=>x.id===id),to=l&&sysNext(l);if(to&&optRw()&&!l.sub){ACT.pairSys({id,p:0,y:to});return;}if(!to||l.mnt||!techOk('sys',to,DF_SYS[to].lvl))return;if(!spend(sysUpCost(l)))return;const r=sysUpSet(l,to);
   if(r==='book')toast(tr('line_systems.fiber_booked_for_date',{a:CITY[l.a].name,b:CITY[l.b].name,sys:DF_SYS[to].n,date:dateStr(l.mnt.day)}),'good');else if(r==='night')toast(tr('fiber_and_hardware.line_system_swap_all_channels_are'),'bad');after();},
 spares:({id})=>{const l=S.links.find(x=>x.id===id);if(!l)return;l.spares=!l.spares;sfx('click');after();},
 // The template for new fibers (#383, 60-features/39-fiber-template.js): this fiber's line system, optics and spares kit.
 fibTpl:({id})=>{const l=S.links.find(x=>x.id===id);if(!l||l.kind!=='df'||l.sub)return;S.fibTpl=tplOf(l);UI.dfSys=S.fibTpl.sys;toast(tr('fiber_template.new_fibers_start_as',{what:esc(tplWhat(S.fibTpl))}),'good');sfx('click');after();},
 fibTplClear:()=>{if(!S.fibTpl)return;S.fibTpl=null;sfx('click');after();if(UI.pending&&UI.lmode==='df')openLinkModal(UI.pending.a,UI.pending.b);},
 // Your own subsea cable: book a second lay ship before laying starts; it lays from the other end (50-cable-ships.js).
 seaRush:({id,all})=>{const l=S.links.find(x=>x.id===id);if(!l)return;const k=prepSteps(l);if(!k)return;const n=all?k:1;if(!spend(n*prepCost(l)))return;const ready=Math.max(prepFloor(l),l.ready-PREP_STEP*n),saved=l.ready-ready;setCableReady(l,ready);toast(trn('cable_ships.the_factory_runs_a_night_shift',saved,{n:saved}),'good');sfx('build');after();},
 layShip:({id})=>{const l=S.links.find(x=>x.id===id);const q=l&&layQuote(l);if(!q||!spend(q.cost))return;l.ship2=1;setCableReady(l,l.ready-q.save);
   toast(trn('cable_ships.second_lay_ship_booked',q.save,{ship:esc(layName(l,1)),n:q.save}),'good');sfx('coin');after();},
 crews:({id,all})=>{const l=S.links.find(x=>x.id===id);if(!l||l.kind!=='df'||!l.own||l.sub||!crewSteps(l))return;const n=all?crewSteps(l):1,c=n*crewCost(l);if(!spend(c))return;const ready=Math.max(crewFloor(l),l.ready-30*n),saved=l.ready-ready;setCableReady(l,ready);toast(trn('fiber_and_hardware.more_crews_on_site_construction_is',saved,{n:saved}),'good');after();},
 addGen:({city})=>{const p=S.pops[city];if(!p||p.gen)return;if(!spend(GEN_COST))return;p.gen=true;floater(CITY[city].x,CITY[city].y-30,tr('common.generator'),'#FF8A3D');after();},
});
