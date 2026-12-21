/* ---------- Public sector, part three: orbit, disasters, radio that never moves, state carriers (61-gov.js) ----------
   Researched December 2026, then exaggerated a little:
   - Sovereign orbit capacity (govsat): defence ministries buy satellite broadband by the pooled contract (the Pentagon's
     PLEO deals, Ukraine's terminals, the EU's IRIS² plans), on one condition: their traffic lands on a dish in their own
     country (BIZ_T.govsat.home, kept by pieLand()). Offered only where you are cleared (62-gov-clearance.js) and have a
     pie dish, so the orbit's books for anyone without a clearance (rule O7) do not change.
   - Disaster relief: after a hurricane, flood, quake or bushfire, the emergency agency hires deployable sites (cells on
     wheels, flyaway kits) for a week or two, at once and at a price. Only with chaos on (rule M3).
   - The radio that never moves: TETRA networks were to be replaced years ago (Britain's ESN was due in 2019 and keeps
     slipping). Each year a TETRA backhaul customer stays, the replacement slips again and it pays GOV_ESN more.
   - State carriers: where the incumbent belongs to the state, it gets the ministry's ear. A government offer there goes
     to it unless you sign within a few days (o.inc, the day it is handed over). */
const GOV_SAT_RATE=1/20,GOV_RELIEF_START=150,GOV_RELIEF=1/400,GOV_ESN=0.1,GOV_INC=[4,9];
// Countries whose biggest carrier is state-owned (majority or outright).
const GOV_STATE=['AE','CN','CU','DZ','EG','ET','IR','QA','SA','TM','UZ','VN'];
const GOV_INC_N=[N_('gov.inc_ministry'),N_('gov.inc_monopoly'),N_('gov.inc_national'),N_('gov.inc_crown')];
// Disasters by country: what the sky and the ground throw at it. Everywhere else floods.
const GOV_DIS={AU:['fire','flood'],CL:['quake'],CN:['typhoon','flood'],GR:['fire','quake'],ID:['quake'],IT:['quake'],JP:['quake','typhoon'],
  MX:['quake','hurricane'],NZ:['quake'],PH:['typhoon'],PR:['hurricane'],TR:['quake'],TW:['typhoon','quake'],US:['hurricane','fire','flood']};
const GOV_DIS_N={fire:N_('gov.dis_fire'),flood:N_('gov.dis_flood'),hurricane:N_('gov.dis_hurricane'),quake:N_('gov.dis_quake'),typhoon:N_('gov.dis_typhoon')};
Object.assign(BIZ_T,{
 govsat:{l:tr('gov.sovereign_orbit_capacity'),opts:[20,50,100],rate:38000,orbit:true,home:true,share:0.1,lv:6,
  names:['Sovereign Slice Command','Flag-Planted Uplink','Home Soil Satcom','National Crust Reserve','Border-Bound Broadband','Ground Station Zero',
   'Space Farce Procurement','Low Earth Bureaucracy','One Small Step for Paperwork','Orbital Oversight Committee','Dish Best Served Classified']},
 relief:{l:tr('gov.disaster_relief_sites'),opts:[10,20,40],rate:0,event:true,lv:4,min:1,
  names:['Cell on Wheels Brigade','Flyaway Kit Response','Sandbag Signal Corps','Emergency Mesh Unit','Tarp and Tower Relief','Rapid Deploy Packets',
   'Bring Your Own Generator Corps','Duct Tape Deployment Group','Hot Soup and Hotspots','Pop-Up Tent Telecom','Instant Internet, Just Add Water']},
});
// A TETRA backhaul customer (outside the P25 countries).
const govTetra=b=>b.type==='p25'&&!GOV_P25.includes(govCc(b));
// Sovereign orbit capacity: one offer at a time, in a cleared country with a dish, at its biggest city the sky reaches.
function govSatDay(d){if(!pieOn()||!R||!R.pie||!S.pie||lvl()<BIZ_T.govsat.lv||S.offers.some(o=>o.type==='govsat'))return;if(govR('sat|'+d)>=GOV_SAT_RATE)return;
  const T=BIZ_T.govsat,min=T.opts[0];if(pieRoom('govsat')<min)return;
  const ccs=Object.keys(S.gov.clr).filter(cc=>govClrOk(cc)&&S.pie.dishes.some(x=>S.pops[x.city]&&CITY[x.city].cc===cc)).sort();if(!ccs.length)return;
  const cc=govPick(ccs,'satc|'+d),c=CITIES.filter(x=>x.cc===cc&&!x.cn).sort((a,b)=>b.P-a.P||(a.id<b.id?-1:1)).find(x=>{const L=pieServe(x.id,'govsat');return !!L&&L.left>=min;});if(!c)return;
  const L=pieServe(c.id,'govsat'),bw=[...T.opts].reverse().find(g=>g<=Math.min(L.left,pieRoom('govsat')));if(!bw)return;
  S.offers.push({id:uid(),city:c.id,city2:null,name:govName(T,d),type:'govsat',bw,rate:T.rate,reqs:[],exp:d+40});mktPrice(S.offers.length-1);
  toast(tr('gov.sat_offer',{country:esc(ccName(cc))}),'goal');}
// Disaster relief: a country where you have POPs is hit; its agency wants sites up from tomorrow, for one or two weeks.
function govReliefDay(d){if(d<GOV_RELIEF_START||lvl()<BIZ_T.relief.lv||govR('rel|'+d)>=GOV_RELIEF*chaosMul())return;
  const by={};for(const c of Object.keys(S.pops).filter(bizCity).sort())(by[CITY[c].cc]=by[CITY[c].cc]||[]).push(c);const ccs=Object.keys(by).sort();if(!ccs.length)return;
  const cc=govPick(ccs,'relc|'+d),city=govPick(by[cc],'relp|'+d),k=govPick(GOV_DIS[cc]||['flood'],'relk|'+d),T=BIZ_T.relief,bw=govPick(T.opts,'relb|'+d),dur=7+Math.floor(govR('reld|'+d)*8);
  const o={id:uid(),city,city2:null,name:tr('customers_and_events.name_in_city',{name:govName(T,d),city:CITY[city].name}),type:'relief',bw,rate:0,reqs:[],start:d+1,dur,fee:Math.round(bw*dur*400),exp:d+1};
  S.offers.push(o);mktPrice(S.offers.length-1);toast(tr('gov.relief_call',{what:tr(GOV_DIS_N[k]),city:esc(CITY[city].name),bw:fmtG(bw),dur,fee:fmt$(o.fee)}),'goal');sfx('alert');}
// The replacement slips again: once a year of service, each TETRA customer pays GOV_ESN more.
function govEsnDay(d){const G=S.gov;for(const b of S.biz){if(!govTetra(b))continue;const y=Math.floor((d-(b.since||0))/360);if(y<1)continue;const c=G.c[b.id]||(G.c[b.id]={});
  if((c.esn||0)>=y)continue;c.esn=y;b.rate=Math.round(b.rate*(1+GOV_ESN));toast(tr('gov.esn_slip',{name:esc(b.name),n:y,p:pct(GOV_ESN)}),'good');}}
// State carriers: an offer there is handed to the incumbent on o.inc unless you sign first.
function govIncMark(o,d){const cc=govCc(o);if(!GOV_STATE.includes(cc))return;o.inc=d+GOV_INC[0]+Math.floor(govR('inc|'+o.id)*(GOV_INC[1]-GOV_INC[0]+1));}
function govIncDay(d){S.offers=S.offers.filter(o=>{if(!Number.isFinite(o.inc)||o.inc>d)return true;
  toast(tr('gov.inc_took',{who:tr(govPick(GOV_INC_N,'incn|'+o.id)),name:esc(o.name),country:esc(ccName(govCc(o)))}),'bad');return false;});}
// On the offer's terms (govTerms()): until when you can sign before the state carrier is handed it.
const govIncWhy=o=>Number.isFinite(o.inc)?' · '+tr('gov.inc_why',{d:dateStr(o.inc)}):'';
