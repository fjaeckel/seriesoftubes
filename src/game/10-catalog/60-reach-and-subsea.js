/* Reach (#17, #30). Coherent optics trade speed for distance: past full-rate reach they drop to a
   slower, more robust modulation, and a bigger optic can always fall back to anything a smaller one does (#107). Regeneration sites go further: each one turns the light back into
   bits and sends it on fresh, so every optical span is shorter. Each site needs a regen card per channel. */
const REGEN_COST=30000,REGEN_MO=900,REGEN_CH=0.5,REGEN_MAX=8;
const spanKm=l=>Math.ceil(l.km/((l.regen|0)+1));
/* Subsea glass is engineered end to end for one route: ultra-low-loss, large-area fiber and a repeater every
   ~70 km, no regens in the middle of the sea (#66, #68), and none on a consortium seat either: the consortium runs the
   cable and its landing stations, and a seat's pairs go end to end in the cable's own design. Optics reach about half as far again as on land, and the same physics caps
   every wave on a cable, leased or your own: transatlantic gets 1.6T, transpacific 800G. */
const SUB_REACH=1.5,reachOn=(r,sub)=>sub?Math.round(r*SUB_REACH):r;
/* Real optics (optRw(), docs/optical-rework.md Proposal 5): reach closer to what ships. Full rate reaches about half as far
   and every optic gains a middle mode, so speed falls off in steps. Land figures: subsea keeps ×1.5 and its upgrades, so
   ~6,000 km of Atlantic runs 800G per carrier, 1.2T with Premium submarine terminals. An optic without a row reaches
   like the one of its rate and kind. OPT[*].modes stays the classic table. */
const REACH_RW={zr4:[[400,800],[300,1500],[200,3000]],zr8:[[800,600],[600,1200],[400,2000],[200,3600]],tp16:[[1600,1500],[1200,3000],[800,5500],[400,12000]],tp32:[[3200,600],[1600,1500],[1200,3000],[800,5500],[400,12000]]};
/* A fiber bought before its save first ran with the new table keeps the classic one until S.reachGrace (that load's day
   + 90; 0 for a game that began with it, sanitize()): time to add regens before capacity drops. Asked of a real fiber
   (an id); a quote for one not yet bought gets the new table. */
const REACH_GRACE=90,rchOld=l=>S.reachGrace>S.day&&!!l.id&&!(l.day>=S.reachGrace-REACH_GRACE),rchNew=l=>optRw()&&!rchOld(l);
const rchModes=(o,nw)=>nw&&(REACH_RW[o]||REACH_RW[Object.keys(REACH_RW).find(k=>OPT[k].g===OPT[o].g&&OPT[k].sys===OPT[o].sys)])||OPT[o].modes||[[OPT[o].g,OPT[o].reach]];
const SUB_MAXKM=()=>subReach(1,1);
// Upgrades improve long-haul modes, not the nominal 1.6T/3.2T rate.
const SUB_UPGRADES={terminal:{n:N_('reach_and_subsea.premium_submarine_terminals'),cost:5000000,days:30},engineering:{n:N_('common.optical_engineering'),cost:12000000,days:180}};
// A consortium seat takes premium terminals in the landing stations (#541), like any pair owner's own gear, but not optical
// engineering: the cable under the sea is the consortium's design.
const subUps=l=>Object.keys(SUB_UPGRADES).filter(k=>!l.seat||k==='terminal');
const subUpgradeReady=(l,k)=>l.kind==='df'&&l.sub&&l.own&&Number.isFinite(l['sub'+k])&&l['sub'+k]<=S.day;
const subUpgradeCost=(l,k)=>SUB_UPGRADES[k].cost+(k==='engineering'?Math.round(l.km*1000):0);
// Pending transmission work follows the construction schedule. Keep the actual
// shift (the last crew purchase can save fewer than 30 days) and completed work.
// The routes of one build on your own cable system (82-own-systems.js) share it all: the others follow, ships included.
let SYS_SYNC=0;
function setCableReady(l,ready,day=S.day){const shift=ready-l.ready,was=l.ready;layHold(l,shift,day);
  if(l.kind==='df'&&l.own&&l.sub)for(const k of Object.keys(SUB_UPGRADES)){
    const f='sub'+k;if(Number.isFinite(l[f])&&l[f]>day)l[f]=Math.max(day+1,l[f]+shift);
  }l.ready=ready;
  if(l.cs&&!SYS_SYNC&&was>day){SYS_SYNC=1;try{for(const x of S.links)if(x!==l&&x.cs===l.cs&&x.ready===was){if(l.ship2)x.ship2=1;setCableReady(x,ready,day);}}finally{SYS_SYNC=0;}}
}
// Crews hurry a build on land. At sea only a cable ship does (85-incidents/50-cable-ships.js).
const crewCost=l=>Math.round(15000+l.km*6);
// Permits and rights of way set the pace: crews cut at most half of the planned build (#203).
const crewFloor=l=>Math.max(S.day+1,Number.isFinite(l.day)?l.day+Math.ceil(dfBuildDays(l.km,l.straight)/2):0);
const crewSteps=l=>Math.max(0,Math.ceil((l.ready-crewFloor(l))/30));
// Old saves lack purchase dates. Only shorten dates beyond any valid remaining
// commissioning window. Credit elapsed time since the actual cable finish;
// recent purchases and installed upgrades stay untouched.
function repairSubUpgradeDates(l,day){if(l.kind!=='df'||!l.own||!l.sub)return;
  for(const [k,U] of Object.entries(SUB_UPGRADES)){const f='sub'+k;
    if(Number.isFinite(l[f])&&l[f]>Math.max(day,l.ready)+U.days)l[f]=l.ready+U.days;
  }
}
// y: the line system of the pair it rides (Real optics, l.sysP), l.sys if not given; its reachX scales every mode.
function optModes(o,l,y){const al=alien(o,l,y),Y=optRw()&&DF_SYS[y||l.sys],x=(Y&&Y.reachX||1)*(al?ALIEN_X:1);return rchModes(o,rchNew(l)).map(([g,r])=>{
  const reach=modeReach(o,g,r,l);return [g,x===1?reach:Math.round(reach*x)];});}
// One mode's reach (g at r km on land) on fiber l: subsea reaches SUB_REACH as far, and the cable's upgrades stretch the
// slower transponder modes. Express waves (39-optical-grid.js) ask it per span.
function modeReach(o,g,r,l){let reach=reachOn(r,l.sub);
  if(l.sub&&['tp16','tp32','tp16k'].includes(o)&&g<=1200){
    if(subUpgradeReady(l,'terminal'))reach=Math.max(reach,({1200:9000,800:13500,400:20000})[g]||reach);
    if(subUpgradeReady(l,'engineering'))reach=Math.round(reach*1.25);
  }
  return reach;}
function optMode(o,l,y){const km=spanKm(l);for(const [g,r] of optModes(o,l,y))if(km<=r)return {g,reach:r,full:g===OPT[o].g};return null;}
// The same cable with both subsea upgrades in service: if an optic still falls short, no upgrade can stretch it.
const withSubUps=l=>({...l,subterminal:0,subengineering:0});
// The longest subsea span any optic lights with these upgrades in service, and the cheapest upgrades a length needs
// (null: nothing can light it). The length limit, the order screen and refunds all use these, so they agree.
const SUBR=[],subReach=(t,e)=>SUBR[(t?1:0)+(e?2:0)+(optRw()?4:0)]??(SUBR[(t?1:0)+(e?2:0)+(optRw()?4:0)]=Math.max(...Object.keys(OPT).flatMap(o=>optModes(o,{kind:'df',own:true,sub:true,subterminal:t?0:undefined,subengineering:e?0:undefined}).map(m=>m[1])))),
  subNeed=km=>km<=subReach(0,0)?[]:km<=subReach(1,0)?['terminal']:km<=subReach(0,1)?['engineering']:km<=subReach(1,1)?['terminal','engineering']:null;
/* Real optics (optRw(), Proposal 2): a subsea pair carries at most what the power reaching its repeaters allows, by the
   length of the route it lights (l.km: every segment it crosses, l.cg on a branched system): 28 Tbps up to 3,000 km,
   24 at 6,000, 18 from 10,000, in a straight line between. Premium submarine terminals and Optical engineering add 10%
   and 20%. Only your own glass (cables, system routes, seats): a seller's power is not modelled. O(1): dfLit() asks. */
const subPwrKm=km=>km<=3000?28000:km<=6000?28000-(km-3000)*4/3:km<10000?24000-(km-6000)*1.5:18000,
  subPairCap=l=>Math.round(subPwrKm(l.km)*(1+(subUpgradeReady(l,'terminal')?0.1:0)+(subUpgradeReady(l,'engineering')?0.2:0))),
  pwrOn=l=>!!(l.sub&&l.own&&l.kind==='df'&&optRw()),pwrMax=l=>subPairCap(l)*Math.max(1,l.pairs|0);
// Upgrades a cable of this length still needs on top of the chosen ones; ['design'] when nothing can light it.
const seaLack=(km,up)=>{const n=subNeed(km);return n?n.filter(k=>!up[k]):['design'];};
const submarineRate=l=>Math.max(0,...Object.keys(OPT).filter(o=>OPT[o].lvl<=glassLvl()&&(OPT[o].sys!=='roadm'||isRdm(l.sys||'roadm'))).map(o=>optG(o,l)));
// The fastest single carrier any optic can run over this much subsea cable.
const subCarrier=km=>Math.max(0,...Object.keys(OPT).map(o=>{const m=rchModes(o,optRw()).find(([,r])=>km<=reachOn(r,true));return m?m[0]:0;}));
// A big leased wave is several carriers (6.4T = 4×1.6T), so each carrier has to make it across on its own. With Real optics
// the seller fits the carriers to the route (km): 6.4T across the Atlantic is 8 × 800G, refused only where none gets across.
const waveCar=(i,km)=>{const c=LT[i].car||LT[i].g;return km&&optRw()?Math.min(c,subCarrier(km)||c):c;};
function subWaveWhy(i,km,sub){if(!sub)return '';const c=subCarrier(km);return (optRw()?!c:waveCar(i)>c)?tr('common.km_km_of_cable_carries_at',{km:Math.round(km).toLocaleString(),g:fmtCap(c)}):'';}
const subMaxTier=km=>{let t=0;LT.forEach((T,i)=>{if(!subWaveWhy(i,km,true))t=i;});return t;};
// What an optic carries depends only on the optic, the span length and subsea or not; the map and compute() ask a lot.
// Cached per optic, span and cable state: subsea, which submarine upgrades are in service (#78), the reach table, an alien
// wave, and the pair's line system (y, Real optics).
const OPTG={},SYS_I=Object.fromEntries(Object.keys(DF_SYS).map((k,i)=>[k,i]));const optG=(o,l,y)=>{const km=spanKm(l),rw=optRw(),fl=(l.sub?1+(subUpgradeReady(l,'terminal')?2:0)+(subUpgradeReady(l,'engineering')?4:0):0)+(rchNew(l)?8:0)+(alien(o,l,y)?16:0)+(rw?32*(SYS_I[y||l.sys]|0):0),c=OPTG[o]||(OPTG[o]=[]),m=c[fl]||(c[fl]=new Map());let g=m.get(km);if(g===undefined){const x=optMode(o,l,y);m.set(km,g=x?x.g:0);}return g;};
// Whether upgrade k changes what any optic carries on a subsea cable this long (#198). has: the other upgrade is
// already in; otherwise k also counts when it only helps together with the other one.
const subOther=k=>k==='terminal'?'engineering':'terminal',subHelps=(km,k,has)=>{const j=subOther(k),c=(on,o)=>({kind:'df',own:true,sub:true,km,['sub'+k]:on?0:undefined,['sub'+j]:o?0:undefined});
  return (has?[1]:[0,1]).some(o=>Object.keys(OPT).some(x=>optG(x,c(1,o))!==optG(x,c(0,o))));};
/* Can anything ever light l (#535, #584, #585)? Every optic in the game, whatever its level, at its slowest mode, on l at
   its best: a fiber on land with all the regen sites it takes, your own cable under the sea with both upgrades in (a
   consortium seat: terminals only). Rented spectrum takes no regens. w: the widest channel allowed (a host's limit, the
   blocks rented). optLv: the lowest customer level with an optic that lights it, 0 if none; optTop: the fastest
   carrier any optic runs over it. Both go through optG(), cached per span. */
const optBest=l=>{const up=l.kind==='df'&&l.own&&l.sub;return {kind:l.kind,own:l.own,sub:l.sub,seat:l.seat,km:l.km,sys:l.sys,id:l.id,day:l.day,
  regen:l.kind==='df'&&!l.sub?REGEN_MAX:l.regen|0,subterminal:up?0:l.subterminal,subengineering:up&&!l.seat?0:l.subengineering};};
const optLv=(l,w=Infinity)=>{const b=optBest(l);let v=0;for(const o in OPT)if(optOk(o)&&optGhz(o,b)<=w&&optG(o,b)>0&&!(v&&v<=OPT[o].lvl))v=OPT[o].lvl;return v;},
  optTop=l=>{const b=optBest(l);let g=0;for(const o in OPT)if(optOk(o))g=Math.max(g,optG(o,b));return g;};
// The order screens for land fiber and pairs on a cable (#535): '' or why nothing could ever light this much glass.
const glassNoWhy=(km,sub,own)=>optLv({kind:'df',own,sub,km})?'':tr('fiber_modals.no_optic_ever_reaches',{km:Math.round(km).toLocaleString()});
const regenNeed=(o,l,y)=>Math.max(0,Math.ceil(l.km/optModes(o,l,y)[0][1])-1);
// The map asks for every fiber's capacity several times per frame (width, colour, label, up or down), each time over
// all its channels. Nothing changes while a frame is drawn, so draw() keeps the answers in DFC for that frame.
let DFC=null;
const dfCap=l=>{if(!DFC)return dfCap0(l);let g=DFC.get(l);if(g===undefined)DFC.set(l,g=dfCap0(l));return g;};
// dfLit: everything the optics carry (on subsea glass of your own in Real optics, at most what its lit pairs' power allows); dfCap0: what is left for your own traffic once managed waves sold on it (mwG(),
// the capacity market) are carved out. A fiber's channels come in runs of one optic (a big one: a thousand of them):
// optG() once per run, added up in order. A line-system firmware incident (chFail.al) takes out every alien wave.
const dfLit=l=>{if(l.ready>S.day||l.eqDown>S.day)return 0;if(l.sysP&&sysMix(l))return dfLitP(l);const ch=l.ch||[];let g=0,o=null,x=0;for(const c of ch){if(c!==o){o=c;x=optG(c,l);}g+=x;}const f=l.chFail&&l.chFail.until>S.day?l.chFail:null;if(f&&f.al){o=null;for(const c of ch){if(c!==o){o=c;x=alien(c,l)?optG(c,l):0;}g-=x;}}else if(f){const fo=f.o&&ch.includes(f.o)?f.o:ch.slice().sort((a,b)=>optG(a,l)-optG(b,l))[0];if(fo)g-=optG(fo,l);}return Math.max(0,pwrOn(l)?Math.min(g,pwrMax(l)-lpGOn(l)):g);};
// The same over a fiber's pairs where they differ (sysPack()): each piece at its own system's reach.
function dfLitP(l){const {G}=sysPack(l),f=l.chFail&&l.chFail.until>S.day?l.chFail:null;let g=0,fo=f&&!f.al?(f.o&&(l.ch||[]).includes(f.o)?f.o:G.map(x=>x[0]).sort((a,b)=>optG(a,l)-optG(b,l))[0]):null;
  for(const [o,y,k] of G){if(f&&f.al&&alien(o,l,y))continue;const x=optG(o,l,y);g+=k*x;if(o===fo){g-=x;fo=null;}}return Math.max(0,g);}
const dfCap0=l=>Math.max(0,dfLit(l)-mwG(l));
// Whether a fiber carries anything for you (linkDown() asks of every fiber, often): dfCap(l)>0 without adding up every
// channel. An optic out of service, or managed waves sold on it, take the sum.
const dfOn=l=>{if(l.ready>S.day||l.eqDown>S.day)return false;if(l.chFail&&l.chFail.until>S.day||mwG(l)>0||l.sysP&&sysMix(l))return dfCap(l)>0;let o=null;for(const c of l.ch||[])if(c!==o){o=c;if(optG(c,l)>0)return true;}return false;};
const capOf=l=>(l.kind==='vxc'?VXC[l.vt].g:l.kind==='df'?dfCap(l):l.kind==='lp'?lpRate(l):l.kind==='spec'?rsLit(l):LT[l.tier].g)*(l.deg>S.day?0.5:1)*(l.loss&&l.loss.until>S.day?l.loss.f:1);
// A sick LAG (LACP trouble) keeps only part of its capacity until the incident clears.
const lagF=o=>o&&o.lacp&&o.lacp.until>S.day?o.lacp.f:1,ixLagF=x=>lagF(S.ev&&S.ev.ixlacp&&{lacp:S.ev.ixlacp[x]});
const tierW=l=>{if(l.kind==='wave')return l.tier;if(l.kind==='vxc')return 0;const g=l.kind==='spec'?rsLit(l):dfCap(l);return g>=6400?4:g>=1600?3:g>=400?2:g>=100?1:0;};
const capName=l=>l.kind==='lp'?fmtCap(lpRate(l))+' λ':l.kind==='vxc'?VXC[l.vt].n:l.kind==='spec'?(l.ready>S.day?tr('common.building'):(l.ch||[]).length?tr('spectrum.cap_rented',{cap:fmtCap(rsLit(l))}):tr('common.dark')):l.kind==='df'?(l.ready>S.day?tr('common.building'):(l.ch||[]).length?fmtCap(dfCap(l)||(l.ch||[]).reduce((a,c)=>a+optG(c,l),0))+' DF':tr('common.dark')):LT[l.tier].n;

