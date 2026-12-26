// dark fiber & optical gear
const DF_SYS={
 lite:{n:'Rainbow-in-a-Box DWDM',v:'generic',open:1,max:16,ghz:1200,wmax:150,cost:25000,lvl:2,blurb:tr('dark_fiber.fixed_mux_plus_amplifiers_up_to')},
 metro:{n:'Metro Gnome DCI',v:'knockia',rw:1,max:64,ghz:4800,maxSpan:120,hutX:0,cost:15000,lvl:2,blurb:tr('dark_fiber.metro_gnome_blurb')},
 roadm:{n:'ROADMaster 9000',v:'sienna',max:64,ghz:4800,cost:60000,lvl:3,blurb:tr('dark_fiber.full_c_band_remotely_reconfigurable')},
 open:{n:'Open Sesame OLS',v:'knockia',open:1,rw:1,max:64,ghz:4800,reachX:0.95,cost:50000,lvl:3,blurb:tr('dark_fiber.open_sesame_blurb')},
 raman:{n:'Raman Noodle',v:'sienna',rw:1,max:64,ghz:4800,reachX:1.25,hutX:2,cost:110000,lvl:5,blurb:tr('dark_fiber.raman_noodle_blurb')},
 cl:{n:'ROADMaster 9000 C+L',v:'sienna',max:128,ghz:9600,cost:140000,lvl:6,blurb:tr('dark_fiber.lights_the_l_band_as_well')},
 scl:{n:'ROADMaster Triple Band',v:'sienna',rw:1,max:192,ghz:14400,reachX:0.9,cost:300000,lvl:9,blurb:tr('dark_fiber.triple_band_blurb')},
};
/* A menu of line systems (Real optics, docs/optical-rework.md Proposal 7): rw ones are offered only there. reachX scales
   every optic's reach on it, maxSpan caps an optical span (no huts: Metro Gnome), hutX what its amplifiers and huts
   cost (0: none, 2: Raman pumps). Open Sesame (open) is alien to nobody, and alien waves sold on it fetch WW_OPEN more.
   One line system per pair: l.sysP, one id per lit pair (pair 0 is l.sys, which classic games and older code read). */
const WW_OPEN=1.2,sysOk=k=>!!DF_SYS[k]&&(!DF_SYS[k].rw||optRw()),sysHx=y=>optRw()&&DF_SYS[y]&&DF_SYS[y].hutX!=null?DF_SYS[y].hutX:1,
  sysSpanOk=(y,km)=>!(optRw()&&DF_SYS[y]&&km>DF_SYS[y].maxSpan),pSys=(l,p)=>l.sysP&&l.sysP[p]||l.sys;
const AMP_EVERY=100, AMP_COST=8000, AMP_MO=300;
/* Real optics (docs/optical-rework.md Proposal 4): glass is cheap, lighting is dear. Your own trench holds 24 pairs;
   its huts cost HUT_MO a month per 100 km once, shared by every pair lit in it (sysAmpMo), and each pair's amplifiers
   AMP_RW each. PAIRS_LV, which doubles pairs in the classic game, is a bulk optics contract there (optCost). */
const HUT_MO=600,AMP_RW=12000,PAIRS_RW=24,OPT_BULK=0.85,ampUp=own=>own&&optRw()?AMP_RW:AMP_COST;
/* Your own trench holds more than one fiber pair (#35). Once a ROADMaster is full you can light the next pair:
   another ROADMaster and another chain of amplifiers, 64 more channels. Regen huts are shared. */
const isRdm=y=>y==='roadm'||y==='cl'||!!DF_SYS[y]&&!!DF_SYS[y].rw;
const PAIRS_MAX=4,PAIRS_BIG=8,PAIRS_LV=12,SUB_PAIRS_MAX=8,SUB_PAIR_UP=1500000,pairsMax=l=>l.seat?Math.max(1,l.pairs|0):l.cs?sysPairsMax(l):l.sub?SUB_PAIRS_MAX:optRw()?trCap(l):glassLvl()>=PAIRS_LV?PAIRS_BIG:PAIRS_MAX,chMax=l=>DF_SYS[l.sys].max*(isRdm(l.sys)&&l.own?Math.max(1,l.pairs|0):1),
  pairCost=(l,y)=>DF_SYS[y||(isRdm(l.sys)?l.sys:'roadm')].cost+(l.sub?SUB_PAIR_UP:ampCount(l.km)*ampUp(l.own)*(y?sysHx(y):1));
/* Real optics (optRw()): a pair has a spectrum budget (ghz) instead of channel slots, and each optic takes its width of it
   at any speed it runs (the baud rate stays when the modulation drops). The fixed mux passes optics up to wmax wide.
   Read through these helpers only, so vendors and a line system per pair can extend them. Alien waves are sold in
   WW_GHZ blocks: a stored slot is one block. */
const WW_GHZ=75,sysGhz=l=>DF_SYS[l.sys].ghz,optGhz=(o,l)=>OPT[o].ghz,
  // Pairs with a line system each (l.sysP, Real optics), or the pairs of one system as before.
  pN=l=>l.sysP&&optRw()?l.sysP.length:isRdm(l.sys)&&l.own?Math.max(1,l.pairs|0):1,
  sysWmax=l=>{if(!(l.sysP&&optRw()))return DF_SYS[l.sys].wmax||Infinity;let w=0;for(const y of l.sysP)w=Math.max(w,DF_SYS[y].wmax||Infinity);return w;},
  ghzMax=l=>{if(!(l.sysP&&optRw()))return sysGhz(l)*(isRdm(l.sys)&&l.own?Math.max(1,l.pairs|0):1);let g=0;for(const y of l.sysP)g+=DF_SYS[y].ghz;
    // A booked migration (l.mnt, 39-line-systems.js): never more than the pairs will have after it, so nothing added meanwhile is left over.
    const m=l.mnt,z=m&&DF_SYS[m.y],x=m&&DF_SYS[l.sysP[m.p]];if(z&&x&&z.ghz<x.ghz)g+=z.ghz-x.ghz;return g;},
  // What a fiber's optics take, over its runs of one optic as dfLit() adds them up.
  // Express waves through the fiber (39-optical-grid.js) take their width too.
  ghzUsed=l=>{let w=lpGhzOn(l),o=null,x=0;for(const c of l.ch||[]){if(c!==o){o=c;x=OPT[c]?optGhz(c,l):0;}w+=x;}return w;};
const OPT={
 zr4:{n:'Ackackia 400ZR+',v:'ackackia',open:1,ghz:75,g:400,cost:12000,reach:1500,modes:[[400,1500],[200,3000]],rg:1,lvl:2,sys:'lite',blurb:tr('dark_fiber.coherent_pluggable_in_the_router_no')},
 zr8:{n:'Sizzle 800ZR+',v:'sizzle',open:1,ghz:150,g:800,cost:22000,reach:900,modes:[[800,900],[400,1800],[200,3600]],rg:2,lvl:3,sys:'lite',blurb:tr('dark_fiber.twice_the_speed_shorter_reach')},
 tp16:{n:'Sienna WaveMagic 1.6T',v:'sienna',ghz:175,g:1600,cost:70000,reach:4000,modes:[[1600,4000],[1200,5500],[800,7000],[400,12000]],rg:2,lvl:4,sys:'roadm',blurb:tr('dark_fiber.big_shelf_big_reach_big_invoice')},
 tp32:{n:'Sienna WaveMagic 3.2T',v:'sienna',ghz:300,g:3200,cost:130000,reach:1500,modes:[[3200,1500],[1600,4000],[1200,5500],[800,7000],[400,12000]],rg:4,lvl:8,sys:'roadm',blurb:tr('dark_fiber.twice_the_wavemagic_full_speed_only')},
 tp16k:{n:'Knockia Knock-Knock 1.6T',v:'knockia',rw:1,ghz:175,g:1600,cost:56000,reach:4000,modes:[[1600,4000],[1200,5500],[800,7000],[400,12000]],rg:2,lvl:4,sys:'roadm',blurb:tr('dark_fiber.knockia_s_1_6t_shelf_cheaper')},
};
/* Vendors on the line (Real optics, docs/optical-rework.md Proposal 6). A transponder on another vendor's line system is
   an alien wave and loses ALIEN_X of every mode's reach; open-standard ZR+ pluggables and the passive fixed mux (open)
   never. rw: offered only in Real optics games. Nothing is saved: the vendor follows from what is installed. */
const ALIEN_X=0.85,OPT_V={ackackia:'Ackackia',knockia:'Knockia',sienna:'Sienna',sizzle:'Sizzle'};
const optOk=o=>!OPT[o].rw||optRw(),alien=(o,l,y)=>{const O=OPT[o],Y=DF_SYS[y||l.sys];return !!Y&&!O.open&&!Y.open&&O.v!==Y.v&&optRw();};
// A lit fiber carrying at least one alien wave: the channels come in runs of one optic, so one check per run.
const mixedLine=l=>{if(sysMix(l))return sysPack(l).G.some(([o,y])=>alien(o,l,y));let o=null;for(const c of l.ch||[])if(c!==o){o=c;if(alien(c,l))return true;}return false;};
/* A fiber whose pairs run different line systems, or with one pair down (a migration night, a Raman connector): its
   channels packed onto its pairs in order, each run of one optic onto the first pairs that pass it and have room. G: one
   [optic, system, count] per piece; P: each pair's system, width it passes and spectrum left. Channels that fit nowhere
   ride pair 0 (an old fiber over budget keeps them), except while a pair is down: those were on it and are dark.
   lost: how many fit nowhere; xd: the express waves that fit on no ROADM pair (dark while a pair is down).
   A fiber of one system on every pair needs none of this: dfLit() and the rest read l.sys as ever. */
const pDown=l=>l.pDown&&l.pDown.until>S.day?l.pDown.p:-1,
  sysMix=l=>{const P=l.sysP;if(!P||!optRw())return false;if(pDown(l)>=0)return true;for(let i=1;i<P.length;i++)if(P[i]!==P[0])return true;return false;};
function sysPack(l,down=pDown(l),ys=l.sysP||[l.sys]){const P=ys.map((y,i)=>({y,w:DF_SYS[y].wmax||Infinity,room:i===down?0:DF_SYS[y].ghz,n:0})),G=[],xd=[];let lost=0;
  // Express waves through it first, on the first ROADM pair with room (39-optical-grid.js).
  for(const k of lpsOn(l)){const w=OPT[k.x.o].ghz,q=P.find(q=>lpSysOk(q.y)&&w<=q.w&&q.room>=w);if(q)q.room-=w;else xd.push(k);}
  const put=(o,n)=>{if(!OPT[o])return;const w=optGhz(o,l);for(const q of P){if(!n)break;if(w>q.w||q.room<w)continue;const k=Math.min(n,Math.floor(q.room/w));q.room-=k*w;q.n+=k;n-=k;G.push([o,q.y,k]);}
    if(n){lost+=n;if(down<0)G.push([o,P[0].y,n]);}};
  let o=null,n=0;for(const c of l.ch||[]){if(c!==o){if(o)put(o,n);o=c;n=0;}n++;}if(o)put(o,n);return {P,G,lost,xd};}
// Huts per pair (Real optics): none for a fiber of Metro Gnomes only, double where a Raman pair pumps.
const hutX=l=>{if(!optRw())return 1;let x=0;for(let p=0;p<pN(l);p++)x=Math.max(x,sysHx(pSys(l,p)));return x;};
// Alien waves sold on Open Sesame fetch WW_OPEN more: by the share of the fiber's spectrum on it.
const wwOpenX=l=>{if(!optRw())return 1;let o=0,t=0;for(let p=0;p<pN(l);p++){const y=pSys(l,p),g=DF_SYS[y].ghz;t+=g;if(y==='open')o+=g;}return t?1+(WW_OPEN-1)*o/t:1;};
// A leased fiber pair, per month. Dear enough that it pays off at a couple of 400G waves, as dark fiber does (#203);
// a lease already signed keeps its price (l.mo).
const dfLeaseMo=km=>Math.round(600+km*1.5);
const dfBuildCost=km=>Math.round((25000+km*120)*hwMul('build'));
const dfBuildDays=(km,st)=>leadDays(Math.round((120+km*0.25)*(st?STRAIGHT.days:1))+rvLead()),IRU_DAYS=30;// rvLead: a rival has the crews (38-rival-moves.js)
/* Low-latency builds of your own land fiber (Real optics, docs/optical-rework.md Proposal 10): a straight route
   (rights of way along the great circle, as built for traders) and hollow-core fiber (light in an air core, about
   47% faster than in glass; still young, so short routes and late). They multiply the construction cost (digCost). */
const STRAIGHT={lat:1.03,cost:1.6,days:1.5},HC={lat:0.68,cost:5,km:1000,lvl:8};
const dfDigX=(st,hc)=>(st?STRAIGHT.cost:1)*(hc?HC.cost:1),hcOk=km=>optRw()&&km<=HC.km&&glassLvl()>=HC.lvl;
const ampCount=km=>Math.max(0,Math.floor(km/AMP_EVERY));
const fmtCap=g=>g>=999950?(+(g/1e6).toFixed(g>=9.995e6?0:1))+'P':g>=1000?(+(g/1000).toFixed(1))+'T':g+'G';
const WAVECO=['Zay-No Fiber','Loomin’ Technologies','Clown Castle Fiber','Bolt Technology','youNetworks','EXAggerated Infrastructure'];
const MONTHS=[tr('common.jan'),tr('common.feb'),tr('common.mar'),tr('common.apr'),tr('common.may'),tr('common.jun'),tr('common.jul'),tr('common.aug'),tr('common.sep'),tr('common.oct'),tr('common.nov'),tr('common.dec')];
const REG={AM:tr('common.americas'),SA:tr('common.south_america'),EU:tr('common.europe'),AF:tr('common.africa'),AS:tr('common.asia'),OC:tr('common.oceania')};
// A leased wave a month: a base plus its km, by size, and dearer on subsea (WAVE_SUBX).
const WAVE_SUBX=1.8,waveKm=km=>300+km*1.2,waveMo=(km,sub,tier)=>Math.round(waveKm(km)*LT[tier].m*(sub?WAVE_SUBX:1));
const FABS=[
 {id:'mgp',name:'Megapork',col:'#FF5A1F',cities:['mel','bne','per','adl','icn','sea','sjc','dal','chi','ash','nyc','mia','lon','ams','fra','par','mrs','sto','mad','sin','hkg','tok','syd','jnb'],blurb:tr('dark_fiber.elastic_interconnection_now_with')},
 {id:'pkf',name:'PocketFabric',col:'#00A896',cities:['sea','sjc','dal','chi','ash','nyc','mia','sao','lon','ams','fra'],blurb:tr('dark_fiber.a_whole_network_fabric_that_fits')},
 {id:'ccn',name:'Consolation Connect',col:'#8E44AD',cities:['icn','lon','fra','ams','mrs','bom','sin','hkg','tok','syd','lag','jnb'],blurb:tr('dark_fiber.strong_in_asia_and_africa_every')},
];
const FAB=Object.fromEntries(FABS.map(f=>[f.id,f]));
/* A fabric port (NNI) comes in 10G, 100G or 400G, as fast as the router takes (portOk), and bundles into a LAG like
   any other port (#140): more than 400G is more members. Fabrics sell nothing faster. Monthly, the first month up
   front; cheaper per Gbps the faster it is. 10G and 100G keep the prices they always had. */
const NNI_MO=[500,1200,3000];
const NNI=NNI_MO.map((mo,i)=>({n:PORT[i].n,g:PORT[i].g,mo}));
const VXC=[{n:'10G',g:10,m:1},{n:'50G',g:50,m:2.4},{n:'100G',g:100,m:3.6}];
const vxcMo=(km,sub,t)=>Math.round((150+km*0.12)*VXC[t].m*(sub?2:1));
const MET={prefer:{l:tr('common.prefer'),f:0.5},normal:{l:tr('common.normal'),f:1},avoid:{l:tr('common.avoid'),f:4},backup:{l:tr('common.backup_only'),f:60}};
// Custom metrics: a multiplier on the distance cost (f) or an absolute IGP cost (w), capped like an OSPF metric.
const MET_LIM={f:[0.1,100],w:[1,65535]};
const clampM=(k,v)=>{const [lo,hi]=MET_LIM[k];v=Math.min(hi,Math.max(lo,v));return k==='w'?Math.round(v):Math.round(v*100)/100;};
const PREF={high:tr('common.prefer'),normal:tr('common.normal'),low:tr('common.backup_only')};
const edgeKey=l=>l.a<l.b?l.a+'|'+l.b:l.b+'|'+l.a;
// The routing metric of a city pair (edgeKey), followed by every link between the two cities without its own (l.met, #437).
// A custom metric is stored as {k:'f'|'w',v}: a multiplier, or an exact cost whatever the distance.
const linkMet=(l,k=edgeKey(l))=>l.met!==undefined?l.met:(S.pairMet&&S.pairMet[k])||'normal';
// The cost of a link of km with the metric m, as Dijkstra sees it.
const metW=(m,km)=>typeof m==='object'?(m.k==='w'?m.v:(km+60)*m.v):(km+60)*MET[m].f;
const linkW=(l,k)=>metW(linkMet(l,k),l.km);
// A metric's multiplier (null: an exact cost).
const metF=m=>typeof m==='object'?(m.k==='w'?null:m.v):MET[m].f;
/* The order these links of a pair fill in, as a rank for each: the lowest first, links on standby after all others,
   and those with the same rank share the load. Multipliers go by multiplier, so links of any length on the same one
   share; exact costs go by cost. Between the two, an exact cost meets what the next multiplier costs on its shortest link.
   Every lit link of the pair counts for that, down or not: a cut must not change the order of the links left. */
function fillRanks(ls,k){if(!ls.some(l=>l.met!==undefined))return ls.map(l=>l.standby?1:0);
  const all=[...new Set(ls.concat(lpAll().filter(l=>edgeKey(l)===k&&capOf(l)>0)))],at=new Map();let n=0;
  for(const sb of [false,true]){const F=new Map(),W=new Map();
    for(const l of all){if(!!l.standby!==sb)continue;const m=linkMet(l,k),f=metF(m),M=f===null?W:F,v=f===null?m.v:f;let g=M.get(v);if(!g)M.set(v,g={v,w:Infinity,ls:[]});g.w=Math.min(g.w,linkW(l,k));g.ls.push(l);}
    const [A,B]=[F,W].map(M=>[...M.values()].sort((x,y)=>x.v-y.v));
    while(A.length||B.length){const d=!A.length?1:!B.length?-1:Math.round(A[0].w)-B[0].w;
      for(const g of d?[(d<0?A:B).shift()]:[A.shift(),B.shift()])for(const l of g.ls)at.set(l,n);
      n++;}}
  return ls.map(l=>at.get(l));}
// What a pair costs when some of its live links have a metric of their own: that of the links that fill first (first).
function pairLead(ls,k){const r=fillRanks(ls,k),lo=Math.min(...r),first=ls.filter((l,i)=>r[i]===lo);return {first,w:Math.min(...first.map(l=>linkW(l,k)))};}
