function bizSf(b,ids){const T=BIZ_T[b.type];return T.cloud?hsTenQ(R,b):T.orbit?((R.pie&&R.pie.sf[b.id])||0):T.fiber?(fiberOk(b,ids)&&!cutOff(R,b)?1:0):T.l2?clamp((R.l2[b.id]||0)/b.bw,0,1):bizSfOf(R,b.city)*((R.tgtF&&R.tgtF[b.id])??1);}
// Protected business traffic has its own served share; without the rule it shares the city's.
function bizSfOf(r,c){const d=r.bizDem&&r.bizDem[c];return teRules()&&teRules().protect&&d>1e-6?clamp(r.bizSrv[c]/d,0,1):sfBiz(r,c);}
function bCities(o){return o.sites?o.sites.slice():[o.city,o.city2].filter(Boolean);}
function bHas(o){return !!BIZ_T[o.type].cap||!!BIZ_T[o.type].orbit||bCities(o).every(c=>S.pops[c]);}
function eventLive(b){return BIZ_T[b.type].event&&S.day>=b.start&&S.day<b.start+b.dur;}
// No warning where nobody attacks (Best Effort, Change Freeze, puzzles, the sandbox's calm).
function bRisk(b){return (BIZ_T[b.type]?.gaming&&!ddosOff()?`<div class="meta">⚠️ ${tr('customers_and_events.gaming_attracts_attacks')}</div>`:'')+lcNote(b)+(b.type==='cloud'?hsRvNote(b):'')+rvNote(b);}
function bTerms(o){const T=BIZ_T[o.type];if(T.cap)return capTerms(o);if(T.gov&&!T.event)return govTerms(o);
  if(T.event){const live=S.day>=o.start;return tr('customers_and_events.bw_extra_for_d_days_when',{bw:fmtG(o.bw),d:o.dur,when:live?tr('customers_and_events.day_n_of_d',{n:S.day-o.start+1,d:o.dur}):tr('customers_and_events.starting_in_n_d',{n:o.start-S.day}),fee:fmt$(o.fee)});}
  if(T.sdwan)return tr('customers_and_events.n_sites_list_bw_per_site',{n:o.sites.length,list:o.sites.map(c=>CITY[c].name).join(', '),bw:fmtG(o.bw),price:fmt$(o.bw*o.rate)});
  if(T.fiber)return esc(o.what)+' · '+tr('common.price_mo',{price:fmt$(o.rate)});
  return fmtG(o.bw)+' · '+tr('common.price_mo',{price:fmt$(o.bw*o.rate)});}
// Events are paid once at the end, prorated by how much of the crowd you served.
function eventTick(b,d){if(!BIZ_T[b.type].event)return false;if(d<b.start)return true;
  if(d<b.start+b.dur){b.srv=(b.srv||0)+sfBiz(R,b.city);b.srvDays=(b.srvDays||0)+1;if(d===b.start)toast(tr('customers_and_events.name_starts_today_bw_of_extra',{name:esc(b.name),bw:fmtG(b.bw),city:CITY[b.city].name,d:b.dur}),'',[{l:tr('common.show_me'),act:'focusCity',args:{city:b.city}}]);return true;}
  const avg=b.srvDays?b.srv/b.srvDays:0;if(avg>=0.95)S.stats.evFull=(S.stats.evFull||0)+1;const pay=avg>=0.95?b.fee:avg>=0.7?Math.round(b.fee*avg):-Math.round(b.fee*0.2);S.cash+=pay;S.biz=S.biz.filter(x=>x!==b);
  toast(pay>=0?tr('customers_and_events.name_is_over_pay_you_delivered',{name:esc(b.name),pay:fmt$(pay),pct:pct(avg)})+(avg>=0.95?' '+tr('common.flawless'):''):tr('customers_and_events.name_was_a_disaster_only_pct',{name:esc(b.name),pct:pct(avg),pay:fmt$(-pay)}),pay>=0?'good':'bad');sfx(pay>=0?'coin':'err');return true;}
/* Where the giants actually build: gigawatt AI campuses and cloud regions, mapped to the nearest city on the map (#61:
   not just five metros; real campuses sit all over, from Oregon to Wyoming to Querétaro). w: a hub that draws more.
   on: the game year the campus opens (the AI boom, 38-ai-boom.js); until then it calls for nothing. */
const MEGA=[
 {c:'abi',n:'Star-Gait Abilene Phase Two',on:2},
 {c:'ash',n:'Data Center Alley',w:2,on:1},
 {c:'atn',n:'Peach-flops Georgia',on:1},
 {c:'auh',n:'Star-Gait UAE',on:1},
 {c:'aus',n:'Taylor-Made Texas Campus',on:1},
 {c:'bdm',n:'Boardman Bored-Room Cluster',on:2},
 {c:'bis',n:'Polar Bear Forge Dakota',on:3},
 {c:'bna',n:'Hot Chicken Cooling Plant Tennessee',on:3},
 {c:'boi',n:'Spud-ercomputer Idaho',on:4},
 {c:'bom',n:'Jam-nagar Session Gujarat',on:3},
 {c:'cbf',n:'Corn-cil Bluffs Compute Iowa',on:2},
 {c:'chi',n:'Fairweather Wisconsin',on:1},
 {c:'chi',n:'Project Rainy-er Indiana',on:1},
 {c:'cmh',n:'Prome-the-mess Ohio',on:1},
 {c:'csn',n:'Biggest Little Cluster Reno',on:1},
 {c:'cys',n:'Jade-d Wyoming Gigasite',on:4},
 {c:'cys',n:'Wind Chill Wyoming Campus',on:1},
 {c:'dal',n:'Star-Gait Abilene',on:1},
 {c:'doh',n:'Lusail Data Oasis',on:1},
 {c:'dsm',n:'Cornfield Cluster Iowa',on:1},
 {c:'dub',n:'Bring-Your-Own-Power Dublin',on:1},
 {c:'edi',n:'Blyth Spirit AI Growth Zone',on:2},
 {c:'for',n:'Short-Video Ceará Campus',on:1},
 {c:'har',n:'Three Mile Inference Pennsylvania',on:2},
 {c:'hln',n:'Big Sky Big Model Montana',on:5},
 {c:'hyd',n:'Vizag AI Hub',on:1},
 {c:'icn',n:'Ulsan AI Campus',on:1},
 {c:'jan',n:'Hyperbole Louisiana',on:1},
 {c:'kcy',n:'Burnt Ends Bit Barn',on:1},
 {c:'kul',n:'Johor Overflow',on:1},
 {c:'lan',n:'Mitten Megawatt Michigan',on:3},
 {c:'lit',n:'Colossus of Blues Memphis',on:1},
 {c:'lnk',n:'Cornhusker Cluster Nebraska',on:3},
 {c:'mad',n:'Aragón Mega-shed',on:1},
 {c:'mck',n:'Lowcountry Low-Latency Campus',on:3},
 {c:'mel',n:'AirDrunk Melbourne West',on:1},
 {c:'mtp',n:'Fairweather Two Wisconsin',on:3},
 {c:'mty',n:'Norteño Nodes Nuevo León',on:1},
 {c:'ncl',n:'Rainy-er Day Fund Indiana',on:2},
 {c:'nyc',n:'Neocloud New Jersey',on:1},
 {c:'okc',n:'Sooner-or-Later Compute Oklahoma',on:2},
 {c:'par',n:'Le Grand Calcul Paris',on:3},
 {c:'phx',n:'Mesa-ive Compute Arizona',on:1},
 {c:'poa',n:'Scala-ble AI City Rio Grande',on:4},
 {c:'qcy',n:'Columbia Basin Brain Farm',on:2},
 {c:'qro',n:'Querétaro Cluster',on:1},
 {c:'rdu',n:'Research Tri-Tangle Tensor Park',on:2},
 {c:'ric',n:'Henrico Hyperscale Hustle',on:1},
 {c:'rlp',n:'Hyperbole Phase Two Louisiana',on:4},
 {c:'ruh',n:'Desert Kingdom AI Campus',on:1},
 {c:'saf',n:'Project Jupi-terawatt New Mexico',on:3},
 {c:'scl',n:'Quilicura Region',on:1},
 {c:'sea',n:'Quincy-dence Washington',on:1},
 {c:'slc',n:'Great Salt Lake Cooling Loop',on:2},
 {c:'sle',n:'Dilly-Dalles Oregon',on:1},
 {c:'sto',n:'Star-Gait Fjord-way',on:1},
 {c:'stp',n:'Land of 10,000 Racks',on:3},
 {c:'syd',n:'AirDrunk Western Sydney',on:1},
 {c:'syd',n:'Star-Gait Down Under',on:1},
 {c:'tok',n:'Hokkaido Snow DC',on:1},
 {c:'yeg',n:'Wonder-full Valley Alberta',on:4},
 {c:'yqb',n:'Hydro-Chill Québec',on:1},
];
/* A campus is picked by its weight, less where giant circuits already crowd the city (#61): a metro that carries as much
   as the average busy one draws half as often, three times as much a quarter. Hubs stay a bit busier, never the only ones. */
function megaLoad(){const m=new Map(),add=(c,v)=>{if(c)m.set(c,(m.get(c)||0)+v);};
  for(const o of S.biz.concat(S.offers||[])){const T=BIZ_T[o.type];if(!T||!T.mega||!T.l2)continue;for(const c of bCities(o))add(c,o.bw||0);}return m;}
function megaPick(list,ld){let tot=0,k=0;for(const v of ld.values()){tot+=v;k++;}const avg=k?tot/k:0,w=list.map(m=>(m.w||1)/(1+(avg>0?(ld.get(m.c)||0)/avg:0)));
  let r=Math.random()*w.reduce((a,b)=>a+b,0);for(let i=0;i<list.length;i++){r-=w[i];if(r<0)return list[i];}return list[list.length-1];}
function spawnMega(t,T,nm,mine){
  const on=megaOn(),megaMine=on.filter(m=>mine.includes(m.c));if(!megaMine.length)return;const ld=megaLoad(),bwP=()=>pick(aiOpts(t));
  if(t==='ingest'){const m=megaPick(megaMine,ld),bw=bwP(),dur=3+Math.floor(Math.random()*4),start=S.day+10+Math.floor(Math.random()*12);
    S.offers.push({id:uid(),city:m.c,city2:null,name:tr('customers_and_events.name_at_site',{name:nm(),site:m.n}),type:t,bw,rate:0,reqs:[],start,dur,fee:Math.round(bw*dur*55*aiVol(bw)),exp:start-2,mega:true});return;}
  if(t==='aiwan'||t==='agi'){const a=megaPick(megaMine,ld),others=on.filter(m=>m.c!==a.c&&(Math.random()<0.7?mine.includes(m.c):true));if(!others.length)return;const b=megaPick(others,ld);if(!reqCan('diverse',{city:a.c,city2:b.c}))return;const km=kmBetween(a.c,b.c),bw=bwP();
    const reqs=['diverse'];if(Math.random()<0.4)reqs.push('metro');
    S.offers.push({id:uid(),city:a.c,city2:b.c,name:`${nm()}: ${a.n} ⇄ ${b.n}`,type:t,bw,rate:Math.round((150+km*0.08)*T.km*aiVol(bw)),reqs,exp:S.day+45,mega:true});return;}
  if(t==='mtrain'){const hub=megaPick(megaMine,ld),reg=CITY[hub.c].reg,pool=[...new Set(on.filter(m=>m.c!==hub.c&&CITY[m.c].reg===reg).map(m=>m.c))];if(pool.length<2)return;
    const sites=[hub.c];while(sites.length<Math.min(4,pool.length+1)&&pool.length)sites.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
    const avg=sites.slice(1).reduce((x,c)=>x+kmBetween(hub.c,c),0)/(sites.length-1),bw=bwP();
    S.offers.push({id:uid(),city:hub.c,city2:null,sites,name:tr('customers_and_events.name_hub_site',{name:nm(),site:hub.n}),type:t,bw,rate:Math.round((150+avg*0.08)*0.6*aiVol(bw)),reqs:[],exp:S.day+45,mega:true});return;}
  if(t==='pairs'){const ls=S.links.filter(l=>l.kind==='df'&&l.own&&l.ready<=S.day&&!osEnd(l)&&!trPart(l)&&!S.biz.some(b=>(b.type==='pairs'||b.type==='dfpair')&&b.link===l.id)&&!S.offers.some(o=>o.link===l.id));if(!ls.length)return;const l=pick(ls),n=100+50*Math.floor(Math.random()*7);
    S.offers.push({id:uid(),city:l.a,city2:l.b,link:l.id,what:tr('customers_and_events.n_fiber_pairs_in_your_a',{n,a:CITY[l.a].name,b:CITY[l.b].name}),name:nm(),type:t,bw:1,rate:Math.round(dfLeaseMo(l.km)*n*0.2*rvRtF(l.a,l.b,'iru')),reqs:[],exp:S.day+30,mega:true});}
}
// A Hyperscaler never takes classic circuits: its AI WANs and training runs are its own (38-hyper-traffic.js).
function spawnSpecial(t){if(hyper())return;const T=BIZ_T[t],mine=Object.keys(S.pops).filter(bizCity),lv=lvl();
  const nm=(city)=>{const all=city?T.names.filter(n=>nogOk(n,city)):T.names,list=all.filter(n=>!S.usedNames.includes(n));const n=list.length?pick(list):pick(all);useName(n);return n;};
  if(T.mega){spawnMega(t,T,nm,mine);return;}
  if(T.event){const city=Math.random()<0.85&&mine.length?pick(mine):pick(OFFC);const bw=pick(T.opts.slice(0,Math.min(T.opts.length,lv+2)));const dur=3+Math.floor(Math.random()*5),start=S.day+12+Math.floor(Math.random()*14);
    S.offers.push({id:uid(),city,city2:null,name:tr('customers_and_events.name_in_city',{name:nm(city),city:CITY[city].name}),type:t,bw,rate:0,reqs:[],start,dur,fee:Math.round(bw*dur*70),exp:start-2});return;}
  if(T.sdwan){const hub=pick(mine),n=3+Math.floor(Math.random()*4),pool=(Math.random()<0.85?mine:OFFC).filter(c=>c!==hub),sites=[hub];
    while(sites.length<n&&pool.length)sites.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);if(sites.length<3)return;
    S.offers.push({id:uid(),city:hub,city2:null,sites,name:nm(),type:t,bw:pick(T.opts),rate:(T.siteRate||700)*sites.length,reqs:[],exp:S.day+40});return;}
  const ready=S.links.filter(l=>l.kind==='df'&&l.ready<=S.day&&!osEnd(l));
  if(t==='wwave'){const u=fiberUse(),ls=ready.filter(l=>freeCh(l,u)>=1&&brFree(l)>=1&&!S.offers.some(o=>o.link===l.id)&&rvDemOk(l));if(!ls.length)return;S.offers.push(fiberOffer(t,pick(ls),nm));return;}
  if(t==='dfpair'){const u=fiberUse(),ls=ready.filter(l=>pairFree(l,u)&&brFree(l)>=BR_PAIR&&!S.offers.some(o=>o.link===l.id)&&rvDemOk(l));if(!ls.length)return;
    // An open AI campus at either end draws most of the pair leases (38-ai-boom.js).
    const on=megaOn(),cs=ls.filter(l=>megaAt(l.a,on)||megaAt(l.b,on));S.offers.push(fiberOffer(t,pick(cs.length&&Math.random()<0.7?cs:ls),nm));}
}
