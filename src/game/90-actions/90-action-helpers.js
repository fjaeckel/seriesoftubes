// Overland routes already dug between two cities, in the order they were built (#77). The first is the
// main route; every other one was a diverse route and keeps that price when you add waves to it.
// A joined fiber runs through several trenches by way of other cities, so no wave between its ends can join it.
function landTrenches(a,b){const out=[];for(const l of pairLinks(a,b)){if(l.kind==='vxc'||l.cable||l.sub||l.spans)continue;const k=l.trench||l.id;let t=out.find(x=>x.k===k);if(!t)out.push(t={k,n:0,caps:[]});t.n++;t.caps.push(capName(l));}return out;}
// Which route a new wave joins: null = a new diverse route. 'same' is the old two-way choice (the main route).
function routeJoin(a,b){const ts=landTrenches(a,b),r=UI.route||'';if(r==='same')return ts[0]||null;if(r.startsWith('t:'))return ts.find(t=>t.k===r.slice(2))||null;return null;}
function pairLinks(a,b){return S.links.filter(l=>(l.a===a&&l.b===b)||(l.a===b&&l.b===a));}
// The same with your express waves, which follow the pair's metric: what routing sees.
const pairHops=(a,b)=>{const k=edgeKey({a,b});return lpAll().filter(l=>edgeKey(l)===k);};
// The metric of a link: its own while there are others next to it (#437), the pair's when it is the only one, so the
// next link between the two cities starts on the same metric.
function putPairMet(k,m,s=S){const p=s.pairMet||(s.pairMet={});if(m==='normal')delete p[k];else p[k]=m;}
function putMet(l,m){delete l.met;if(pairHops(l.a,l.b).length<2)putPairMet(edgeKey(l),m);else if(linkMet(l)!==m)l.met=m;}
// A link left alone between its cities hands its own metric to the pair, so the next one starts on what it shows.
function soloMet(s){const n={};for(const l of s.links.concat((s.lps||[]).filter(x=>!x.sold))){const k=edgeKey(l);n[k]=(n[k]||0)+1;}
  for(const l of s.links)if(l.met!==undefined&&n[edgeKey(l)]===1){putPairMet(edgeKey(l),l.met,s);delete l.met;}}
// A city pair's metric goes with its last link, so a new link between the same cities starts on normal.
function prunePairMet(){lpPrune();soloMet(S);const m=S.pairMet;if(!m)return;const k=new Set(lpAll().map(edgeKey));for(const x of Object.keys(m))if(!k.has(x))delete m[x];}
// Short, busy subsea routes (London–Amsterdam, London–Paris) sell dark fiber pairs too.
function subDfCable(a,b){return cablesOk(a,b).filter(c=>CAB[c.cid].df).sort((x,y)=>x.km-y.km)[0]||null;}
// Mainland China sells foreign networks waves, never glass: only the state carriers own fiber there.
// Why no dark fiber is sold between two cities, for the fiber window and typed orders: the most specific reason first.
function dfNoWhy(a,b){const nt=noTalk(a,b);if(nt)return tr(nt);{const w=isleWhyAB(a,b);if(w)return w;}if(cnCity(a)||cnCity(b))return modeOn('autarky')?tr('fiber_modals.autarky_no_way_into_china'):tr('fiber_modals.dark_fiber_across_the_chinese_border');
  if(geoDfNo(a,b)){const g=GEO_GATE[CITY[a].cc]?CITY[a].cc:CITY[b].cc;return tr('geopolitics.df_gate',{country:ccName(g)});}
  return modeOn('autarky')?tr('lease_swaps.autarky_nobody_lets_you_dig'):tr('lease_swaps.nobody_lets_you_dig_on_this');}
function dfAllowed(a,b){if(noTalk(a,b)||cnCity(a)||cnCity(b)||geoDfNo(a,b))return false;if(isSub(a,b))return !!subDfCable(a,b);return cnCity(a)===cnCity(b)&&!uaePair(a,b)&&!landX(a,b);}
// A link starts at one of your POPs; a typed order (the agent API) names both ends, so it is checked here too.
// Dark fiber (df) may also start at an optical site of yours (Real optics, 39-optical-grid.js): the link window sells nothing else there.
function linkFromWhy(a,df){return S.pops[a]||df&&osOn(a)?'':tr('action_helpers.you_have_no_pop_in_city',{city:CITY[a].name});}
function linkFromOk(a,df){const w=linkFromWhy(a,df);if(w){toast(w,'bad');sfx('err');}return !w;}
// ...and ends at a city you could build a POP in (#203): a typed order can name one the map does not show.
function linkToOk(b){if(S.pops[b]||cityOn(b))return true;toast(popOffWhy(b),'bad');sfx('err');return false;}
// A retired small city (off: true) takes no new POP; the nearest open city in its country stands in for it.
function popOffWhy(c){if(cnPark(CITY[c]))return tr('action_helpers.city_s_data_center_parks_are',{city:CITY[c].name});const C=CITY[c],near=CITIES.filter(o=>!o.off&&o.cc===C.cc).sort((x,y)=>kmBetween(c,x.id)-kmBetween(c,y.id))[0];
  return tr('action_helpers.city_is_off_the_map_small',{city:C.name,near:near?near.name:''});}
// Why a city takes no exchange of your own. The reasons a POP would not fix come first.
function foundIxWhy(c){const C=CITY[c];if(C.cn)return tr('link_panels.running_an_exchange_in_mainland');
  {const x=myIxAt(c);if(x)return tr('action_helpers.you_already_run_ix_in_city',{ix:esc(S.myIx[x].name),city:C.name});}
  // Outcast keeps you off the public one and out of competing with it (#555): its exchanges are the mode's wall.
  // Elsewhere a city with an exchange takes a rival of yours (#422).
  if(C.ix&&modeOn('outcast'))return tr('action_helpers.outcast_ix_owns_city',{city:C.name,ix:esc(C.ix)});
  return S.pops[c]?'':tr('action_helpers.you_have_no_pop_in_city_build',{city:C.name});}
/* Optics you unplug go on a spares shelf instead of in the bin (#45): the next channel of that type uses a spare
   for free (only the regen sites' transponders are new), or you sell it on eBuy for part of the price. */
const SPARE_RESALE=0.4,spareN=o=>(S&&S.spares&&S.spares[o])|0,spareValue=o=>Math.round(optCost(o)*SPARE_RESALE);
// A fiber given up (a cancelled IRU, a cable called off, a decommissioned POP) keeps its optics: they go on the shelf too (#229).
const chBack=links=>{let n=0;for(const l of links)for(const o of (l&&l.ch)||[])if(OPT[o]){S.spares=S.spares||{};S.spares[o]=(S.spares[o]||0)+1;n++;}return n;};
function chCost(l,o){const r=REGEN_CH*(l.regen|0);return Math.round(optCost(o)*(spareN(o)>0?r:1+r));}
function optCost(o){return Math.round(OPT[o].cost*techMul(OPT[o].lvl)*hwMul('opt')*(S&&S.ev&&S.ev.tariff>S.day?1.4:1)*(optRw()&&glassLvl()>=PAIRS_LV?OPT_BULK:1));}
// Line systems upgrade in place: Rainbow → ROADMaster → C+L. Every lit pair gets the new gear.
const sysNext=l=>l.sys==='lite'?'roadm':l.sys==='roadm'?'cl':null,sysUpCost=l=>{const t=sysNext(l);return t?sysCost(t)*(t==='cl'&&l.own?Math.max(1,l.pairs|0):1):0;};
// Another pair is lit once the lit ones are full; until then, what to do first.
const pairFillWhy=l=>optRw()?tr('fiber_and_hardware.fill_this_pair_first_ghz',{free:ghzFree(l).toLocaleString()}):tr('fiber_and_hardware.fill_this_pair_first_light_all',{max:chMax(l)});
function pairBtn(l,cls){if(!l.own||!(isRdm(l.sys)||optRw()&&!l.sub)||l.ready>S.day)return '';if(sysOf(l))return sysLitBtn(l,cls);const n=Math.max(1,l.pairs|0);
  if(n>=pairTop(l))return `<span class="meta" style="align-self:center">${trPart(l)?trn('action_helpers.n_fiber_pairs_lit_all_this_route_has',n):tr('action_helpers.n_fiber_pairs_lit_the_trench',{n})}</span>`;
  // Real optics: the next pair's line system is chosen from the menu under it (pairRows()).
  if(optRw()&&!l.sub){const o=UI.pairSys&&UI.pairSys.id===l.id&&UI.pairSys.p===n;return btn(tr('action_helpers.light_fiber_pair_n_price',{n:n+1,price:fmt$(pairCost(l,pSys(l,n-1)))}),'pairSysOpen',{id:l.id,p:n},o?'pink sm':'ghost sm',!dfFull(l));}
  const full=dfFull(l),c=pairCost(l);cls=cls||(full?'pink sm':'ghost sm');return btn(l.sub||optRw()?tr('action_helpers.light_fiber_pair_n_price',{n:n+1,price:fmt$(c)}):tr('action_helpers.light_fiber_pair_n_price_mo',{n:n+1,price:fmt$(c),mo:fmt$(ampCount(l.km)*AMP_MO)}),'addPair',{id:l.id},cls,!full||S.cash<c);}
function chWhy(l,o,u){const O=OPT[o];{const c=[l.a,l.b].find(c=>!S.pops[c]&&osOn(c));if(c)return tr('optical_grid.no_router_at_site',{city:CITY[c].name});}if(!techOk('opt',o,O.lvl))return tr('action_helpers.unlocks_at_customer_level_n',{n:O.lvl});if(optRw()?optGhz(o,l)>sysWmax(l):O.sys==='roadm'&&!isRdm(l.sys))return tr('action_helpers.needs_a_roadmaster_9000_line_system');const y=optRw()?sysFor(l,o):undefined;if(!optMode(o,l,y)){const mx=optModes(o,l,y).at(-1)[1];if(l.sub&&l.own&&!l.seat){const v={max:mx.toLocaleString(),span:spanKm(l).toLocaleString()};
    // Terminals and engineering only stretch the long-haul transponders: where they cannot help this optic, say what reaches instead.
    if(!optMode(o,withSubUps(l))){const alt=Object.keys(OPT).filter(x=>optOk(x)&&(OPT[x].sys!=='roadm'||isRdm(l.sys))&&optMode(x,withSubUps(l))).map(x=>OPT[x].n);if(alt.length)return tr('action_helpers.upgrades_cannot_stretch_this_optic',{...v,optics:alt.join(', ')});}
    return tr('action_helpers.this_channel_reaches_max_km_on',v);}return tr('action_helpers.too_far_even_at_its_slowest',{span:spanKm(l).toLocaleString(),max:mx.toLocaleString()});}
  // Real optics: the optic's width must fit in what the fiber has free, and on subsea glass the pair's power must have
  // room for more than stranded capacity; one over budget from before takes nothing new.
  if(optRw()){const f=ghzFree(l,u),w=optGhz(o,l),mw=mntWhy(l,o);if(mw)return mw;if(f>=0&&pwrFull(l,u))return tr('action_helpers.pair_at_its_power_limit');if(f<w||!ghzFit(l,o,u))return f<0?tr('action_helpers.over_budget_since_the_optical_rework'):tr('action_helpers.no_room_for_its_ghz',{sys:DF_SYS[l.sys].n,free:Math.max(0,f).toLocaleString(),w:w.toLocaleString()});}
  else if((l.ch||[]).length+soldSlots(l,u)>=chMax(l))return soldSlots(l,u)?tr('action_helpers.sys_is_full_max_channels_sold',{sys:DF_SYS[l.sys].n,max:chMax(l),sold:soldSlots(l,u)}):tr('action_helpers.sys_is_full_max_channels',{sys:DF_SYS[l.sys].n,max:chMax(l)});
  for(const c of [l.a,l.b]){const p=S.pops[c];if(p&&RG[p.rgen||0].cls<O.rg)return tr('action_helpers.needs_routers_with_pn_ports_or',{pn:RG[mainRG(O.rg)].pn,city:CITY[c].name});}return '';}
function bbCost(c){return 15000+CITY[c].P*20;}
/* A click that changes nothing routing reads (the log, offers, cash, names, settings…) keeps the routing it has:
   compute() gives the same R again for the same state (tests/route-cache.slow.test.js), so it is skipped. The key is the save
   without the fields routing never reads (tests/route-skip checks each one); any other change routes again. */
const RK_SKIP=new Set(['qx','name','log','offers','usedNames','stats','cash','seen','tut','ach','achP','won','loanOffers','loanStrikes','uiSpeed','cam','richTold','demo','nextEvent','nextFail','done','confReg','auNews','calV','solWon','seatOff','chartSet','t1Now','ltv','capDeal','auV','pdeskRep','sv','ddosLog','wr','ql']);
function routeKey(){const o={};for(const k in S)if(!RK_SKIP.has(k))o[k]=S[k];return JSON.stringify(o);}
function routeIfChanged(){const k=S&&!pzOn()?routeKey():null;if(k&&k===UI.rk&&R===UI.rkR)return false;compute();UI.rk=k;UI.rkR=R;return true;}
function after(){if(pzOn()){pzAfter();return;}NOC.dirty=true;if(S)purgeInc();routeIfChanged();checkGoals();renderAll();if(S&&!$('dash').hidden)renderDash();save();}
/* after() for a change the player did not make (multiplayer's snapshot of other networks, rebuilt after a sync): its
   routing runs in the route worker (rwRouteOff) and the rest of after() follows when R is back, so a big network does
   not stall the game each time a sync lands. Without a worker (tests, a failed one) it is after(). */
function afterOff(){if(pzOn()||!S){after();return;}const s=S;if(!rwRouteOff(()=>{if(S===s)after();}))after();}
const isTablet=()=>innerWidth>760&&innerWidth<=1200;
function selectLink(id){UI.sel={type:'link',id};UI.confirm=null;if(isTablet()||isPhone())UI.leftOpen=false;$('panel').classList.remove('full');renderPanel();renderLeft();}
// The part of the map the side panel leaves free, above a phone's bottom sheet or left of the panel: [left, right, top, bottom].
function mapFree(){const P=$('panel'),r=P&&!P.hidden&&P.getBoundingClientRect(),F=[0,CW,70,CH];
  if(r&&r.width>0){if(r.width>CW*0.6)F[3]=Math.min(F[3],r.top);else F[1]=Math.min(F[1],r.left);}return F;}
// Frame the whole drawn line (cables bend far from the straight one) in the part of the map the panel leaves free:
// above a phone's bottom sheet, left of the side panel. Long links zoom out to fit; short ones zoom in like a city.
// A puzzle keeps its own framing beside the puzzle card (pzCam).
function focusLink(id){if(pzOn())return;const l=S.links.find(x=>x.id===id);if(!l||!CITY[l.a]||!CITY[l.b])return;const pts=linkGeom(l).pts;
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(const [x,y] of pts){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
  const [fl,fr,ft,fb]=mapFree();
  // Phones leave a thin strip above the sheet: a fixed margin would eat most of it.
  const m=(a,b)=>Math.max(40,b-a-Math.min(100,(b-a)*0.3)),fw=m(fl,fr),fh=m(ft,fb),z=clamp(Math.min(fw/Math.max(1,x1-x0),fh/Math.max(1,y1-y0),Math.max(cam.z,1.2)),ZMIN,ZMAX);
  cam.z=z;cam.x=(x0+x1)/2-((fl+fr)/2-CW/2)/z;cam.y=(y0+y1)/2-((ft+fb)/2-CH/2)/z;wrapCam();}
function selectCity(c){UI.sel={type:'city',id:c};UI.confirm=null;UI.offerAt=null;if(isTablet()||isPhone())UI.leftOpen=false;const P=$('panel');if(P)P.classList.remove('full');if(!S.pops[c])UI.tab='cust';renderPanel();}

