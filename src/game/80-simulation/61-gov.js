/* ---------- Public sector: legacy circuits, public-safety networks and government WANs ----------
   Researched December 2026, then exaggerated a little:
   - Legacy circuits: T1/T3/OC-3 in North America and Japan, E1/E3/STM-1 elsewhere. Alarm panels, lift phones, ATMs, PBX
     lines and grid teleprotection still ride them, at a premium (a T1 costs what a gigabit of Ethernet does), carried
     over your packet core by a circuit emulation shelf (SAToP/CESoPSN) at every site. They never grow and rarely
     leave, and each country switches its copper off one day (BT's PSTN switch-off, AT&T's copper exit).
   - Public-safety radio (P25 in the Americas, TETRA elsewhere): tower sites back to a master site, small but steady:
     simulcast keys every tower to GPS, so a circuit that traffic engineering moves around counts as a fault, and every
     site needs a generator.
   - Emergency call networks (NG911 ESInets, 000, 999, 112): diverse paths to every call centre. An outage that
     fails emergency calls brings a regulator's fine and an inquiry (Optus 2023: AUD 12M; CenturyLink 2018).
   - Air traffic control (FAA FENS, NATS): one national network per country, diverse and generator-backed.
   - Government WANs: a council, a state, then a federal government (GSA EIS, PSN/HSCN, Netze des Bundes), many offices in
     one country whose traffic must never leave it; the federal one is an MPLS VPN, so the backbone must run MPLS.
   Every customer here is a hub-and-spoke circuit (b.sites, routed like an SD-WAN) inside one country. Offers come from
   govDay() with hashed rolls (govR), never Math.random, so seeded games draw exactly as before. State: S.gov (govFix). */
const GOV_START=120,GOV_RATE=1/30,GOV_OFFERS=2,GOV_INQ=30,GOV_FINE_MIN=150000,GOV_FINE_MO=12,GOV_SUN_ASK=30,GOV_SUN_LEAVE=0.25,GOV_SUN_KEEP=3,
  GOV_ETH=0.1,GOV_ETH_PAY=0.5,GOV_CEM=8000,GOV_CEM_MO=300,GOV_CEM_AGE=0.15,
  // Size decides who may bid: public tenders ask for scale and references, so nobody public buys below this customer level.
  GOV_LV=4,
  // Service credits in months of the contract, by outage; at GOV_STRIKES within a year they leave for cause. One strike per GOV_STRIKE_GAP days.
  GOV_SLA=[1,2],GOV_STRIKES=3,GOV_STRIKE_GAP=14,GOV_FLOOR=5;
// The countries that run T-carrier; everyone else runs E-carrier.
const GOV_T1=['CA','GU','JP','PR','US'];
// Legacy sizes per site in Gbps, what one costs a month and the level it is offered from: T1/T3/OC-3, E1/E3/STM-1.
// The big ones wait: a small network living off OC-3s had no reason to build anything else.
const GOV_TDM={T:[[0.001544,'T1',550,4],[0.044736,'T3',1500,5],[0.15552,'OC-3',3000,6]],E:[[0.002048,'E1',600,4],[0.034368,'E3',1400,5],[0.15552,'STM-1',3000,6]]};
// Emergency numbers by country (112 everywhere else).
const GOV_SOS={AU:'000',CA:'911',GB:'999',MX:'911',NZ:'111',PR:'911',US:'911'};
// Where P25 radio runs (the Americas and Australia); TETRA elsewhere.
const GOV_P25=['AR','AU','BR','CA','CL','CO','MX','NZ','PR','US'];
// The UK switches copper off first, then Australia; elsewhere a year from the save's own roll.
const GOV_SUN={GB:3,AU:4};
/* The customer kinds. gov: what it is (offer rules in govKinds), pay: $ a site a month, n: [fewest, most] sites, min: POPs
   in the country it needs. max on tdm: never grows on renewal (clGrow). */
Object.assign(BIZ_T,{
 tdm:{l:tr('gov.legacy_circuits'),opts:[0.001544],max:0.001544,rate:0,l2:true,sdwan:true,gov:'tdm',lv:4,n:[2,4],min:2,
  names:['Ding-Dong Alarm Monitoring','Elevator Pitch Lift Phones','Cash Cow ATM Network','Fire-and-Forget Alarms','PRI-mordial Phone Systems','Grid-Lock Teleprotection','Signal Box Railways','Line-Powered Lifts Ltd','Ye Olde Bank of Branches','Dial-Tone Water Board','Pager Nostalgia Hospital Group','Fax Machine Appreciation Society',
   'Beep Boop Burglar Alarms','Floppy Disk Preservation Trust','Bureau of Things That Still Work','Department of Not Touching It','Copper-Bottomed Contractors','Modem Family Services']},
 p25:{l:tr('gov.public_safety_radio_backhaul'),opts:[0.01,0.05,0.1],pay:2000,rate:0,l2:true,sdwan:true,gov:'p25',lv:4,n:[3,6],min:3,
  names:['Ten-Four Trunked Radio','Over and Out County Radio','Copy That Public Safety','Squelch Patrol Network','Blue Light Trunk Network','Tetra-Pak Emergency Radio','Roger Roger Radio Authority','Push-to-Talk Partnership',
   'Can You Hear Me Now County','Static Cling Dispatch','Say Again All After Radio','Breaker Breaker Borough','Walkie-Talkie-Lookie','Loud and Unclear Comms']},
 govloc:{l:tr('gov.council_office_network'),opts:[0.5,1,2],pay:1200,rate:0,l2:true,sdwan:true,gov:'wan',lv:4,n:[2,3],min:2,
  names:['Town Hall Tubes','Parish Pump Network','Bin Collection Day WAN','Council Tax Connect','Planning Permission Pending Net','Pothole Reporting Backbone','Library Late Fees Link',
   'Ministry of Silly Walkways','Roundabout Appreciation Council','Bureau of Lost Umbrellas','Department of Temporary Traffic Cones','Speed Bump Authority','Committee to Form a Committee']},
 e911:{l:tr('gov.emergency_call_network'),opts:[0.5,1,2],pay:4000,rate:0,l2:true,sdwan:true,gov:'sos',lv:5,n:[3,5],min:3,
  names:['Lifeline Link','Call-Taker Connect','Dispatch Express','Help Is On The Way Net','Stay On The Line Network','Nearest Unit Networks',
   'Sirens and Sensibility','Don’t Panic Dispatch','What’s Your Emergency Inc.','Cat Up a Tree Response','First Responders’ Second Line']},
 govst:{l:tr('gov.state_government_network'),opts:[1,2,5],pay:1800,rate:0,l2:true,sdwan:true,gov:'wan',lv:5,n:[3,5],min:3,
  names:['Department of Departments WAN','Red Tape Routing Agency','Form 27B-6 Networks','State House Network','Office of Paperwork Reduction Net','Rubber Stamp Regional Link',
   'Bureau of Weights and Pleasures','Take a Number Networks','Triplicate Forms Division','Closed for Lunch Agency','Office of the Other Office','Window Seven Only Services']},
 govfed:{l:tr('gov.federal_government_mpls_vpn'),opts:[2,5,10],pay:2500,rate:0,l2:true,sdwan:true,gov:'fed',lv:6,n:[4,8],min:4,
  names:['Federal Bureau of Bandwidth','Ministry of Packets','Treasury of Tubes','Department of Redundancy Department','Interagency Acronym Network','Cabinet Office Cabinet Net','Bureau of Bureaucracy Backbone',
   'Lowest Bidder Solutions','Cost-Plus Plus Consulting','Booze Allen Hammered','Deloittering','Accidenture Federal','Sole Source Sorcery LLC','Beltway Bandwidth Bandits','Use It or Lose It Budget Office']},
 atc:{l:tr('gov.air_traffic_control_network'),opts:[1,2,5],pay:9000,rate:0,l2:true,sdwan:true,gov:'atc',lv:6,n:[3,6],min:3,
  names:['Clear-to-Land Ops Net','Holding Pattern Networks','Runway Incursion-Free WAN','Squawk Seven-Seven Backbone','Cleared Direct Telecom','Go-Around Ground Network',
   'Please Remain Seated Systems','Mostly Vertical Separation','Final Approach, Honest','Tower of Babble','Gate Change Authority']},
});
const GOV_REQ={tdm:['cem'],p25:['gens','steady','incountry'],govloc:['incountry'],e911:['sitesdiv','gens','incountry'],govst:['incountry'],govfed:['incountry','sitesdiv'],atc:['sitesdiv','gens','incountry']};
// Diverse paths to every site, asked of today's live links once per routing (R): emergency and ATC customers ask daily.
const GOV_DIV=new WeakMap();
// A customer's circuits as [from, to]: hub to each site, or its two ends.
const govPairs=b=>b.sites?b.sites.slice(1).map(c=>[b.sites[0],c]):b.city2?[[b.city,b.city2]]:[];
function govDivOk(b){if(!R)return false;let m=GOV_DIV.get(R);if(!m){m={g:null,k:new Map()};GOV_DIV.set(R,m);}
  for(const [h,c] of govPairs(b)){const k=h+'>'+c;let v=m.k.get(k);if(v===undefined){if(!m.g)m.g=divGraph();v=divOn(m.g,h,c);m.k.set(k,v);}if(!v)return false;}return true;}
// The cities each hub-to-site circuit runs through today (the last routing's paths).
function govPathCities(b){const out=[];if(!R||!R.l2route)return out;
  for(const [h,c] of govPairs(b)){const r=R.l2route[b.id+'>'+h+'>'+c]||R.l2route[b.id+'>'+c+'>'+h];if(r)for(const x of r)out.push(...x.ns);}return out;}
const govCc=b=>CITY[b.city].cc;
Object.assign(REQS,{
 cem:{only:true,bonus:0,l:()=>tr('gov.req_cem'),ok:b=>bCities(b).every(c=>!!S.gov&&S.gov.cem[c]!==undefined)||govEth(b)},
 gens:{only:true,bonus:0,l:()=>tr('gov.req_gens'),ok:b=>bCities(b).every(c=>S.pops[c]&&S.pops[c].gen)},
 steady:{only:true,bonus:0,l:()=>tr('gov.req_steady'),ok:b=>!(R&&R.l2split&&R.l2split[b.id])&&!(S.te&&S.te.on&&S.te.l2)},
 incountry:{only:true,bonus:0,l:o=>tr('gov.req_incountry',{country:esc(ccName(govCc(o)))}),ok:b=>{const cc=govCc(b);return govPathCities(b).every(c=>CITY[c].cc===cc);}},
 sitesdiv:{only:true,bonus:0,l:()=>tr('gov.req_sitesdiv'),ok:b=>govDivOk(b)},
});
const govBlank=()=>({cem:{},c:{},sun:{},inq:0,def:{},clr:{},enc:{},told:{},big:0});
// Public-sector offers have places of their own on the desk: they never keep an ordinary customer from calling.
const govOffer=o=>!!BIZ_T[o.type].gov||o.type==='govsat'||o.type==='relief';
// Opt-in while it is tried out: the Public Sector challenge (GAME_MODS), never in a Hyperscaler.
const govOn=()=>modeOn('gov')&&!hyper();
// A stable roll in [0,1) for this save and this question.
// FNV alone leaves keys that differ in the last digit close together: mix it (murmur3's finaliser) so rare odds come up.
const govR=q=>{let h=hstr(((S&&S.asn)||0)+'|gov|'+q);h=Math.imul(h^h>>>16,0x85ebca6b);h=Math.imul(h^h>>>13,0xc2b2ae35);return ((h^h>>>16)>>>0)/4294967296;};
const govPick=(a,q)=>a[Math.floor(govR(q)*a.length)];
// A legacy customer moved to Ethernet at its country's copper switch-off.
const govEth=b=>!!(S.gov&&S.gov.c[b.id]&&S.gov.c[b.id].eth);
// Size per site as players read it: Mbps under a gigabit, the circuit's name for a legacy one.
function govBw(b){if(b.type==='tdm'&&!govEth(b)){const t=GOV_TDM[GOV_T1.includes(govCc(b))?'T':'E'].find(x=>Math.abs(x[0]-b.bw)<1e-6);if(t)return t[1];}
  return b.bw<1?Math.round(b.bw*1000)+' Mbps':fmtG(b.bw);}
function govTerms(o){return govTerms0(o)+govIncWhy(o);}
function govTerms0(o){if(!o.sites)return govBw(o)+' · '+tr('common.price_mo',{price:fmt$(o.bw*o.rate)});return tr('customers_and_events.n_sites_list_bw_per_site',{n:o.sites.length,list:o.sites.map(c=>esc(CITY[c].name)).join(', '),bw:govBw(o),price:fmt$(o.bw*o.rate)});}
// What can be offered today: each kind with the countries where you have enough POPs for it.
function govKinds(){const lv=lvl(),by={};for(const c of Object.keys(S.pops).filter(bizCity).sort())(by[CITY[c].cc]=by[CITY[c].cc]||[]).push(c);
  const G=S.gov,out=[];for(const t of Object.keys(GOV_REQ)){const T=BIZ_T[t];if(T.lv>lv)continue;if(t==='govfed'&&!(coreOn()&&S.core.run>=1))continue;const cl=T.clr;
    const ccs=Object.keys(by).filter(cc=>by[cc].length>=T.min&&(!cl||govClrOk(cc))&&!(t==='tdm'&&G&&G.sun[cc])&&!(t==='atc'&&S.biz.concat(S.offers).some(b=>b.type==='atc'&&govCc(b)===cc)));
    if(ccs.length)out.push({t,ccs});}
  return {out,by};}
function govSpawn(d){const {out,by}=govKinds();if(!out.length)return;const K=govPick(out,'t|'+d),t=K.t,T=BIZ_T[t],cc=govPick(K.ccs,'c|'+d);
  // The biggest city hosts a national network; the rest start anywhere.
  const all=by[cc].slice().sort((a,b)=>CITY[b].P-CITY[a].P||(a<b?-1:1));if(T.pair)return govSpawnPair(t,T,all,d);if(T.event)return govSpawnEvent(t,T,all,d);
  const hub=['sos','atc','fed'].includes(T.gov)?all[0]:govPick(all,'h|'+d);
  let pool=all.filter(c=>c!==hub);if(GOV_REQ[t].includes('sitesdiv'))pool=pool.filter(c=>diversityPossible(hub,c));
  const want=T.n[0]+Math.floor(govR('n|'+d)*(T.n[1]-T.n[0]+1)),sites=[hub];
  for(let i=0;sites.length<want&&pool.length;i++)sites.push(pool.splice(Math.floor(govR('s|'+d+'|'+i)*pool.length),1)[0]);
  if(sites.length<Math.min(T.n[0],T.min))return;
  let bw,per;if(t==='tdm'){const z=govPick(GOV_TDM[GOV_T1.includes(cc)?'T':'E'].filter(x=>x[3]<=lvl()),'z|'+d);bw=z[0];per=z[2];}else{bw=govPick(T.opts,'b|'+d);per=T.pay;}
  const list=T.names.filter(n=>!S.usedNames.includes(n)),nm=list.length?govPick(list,'m|'+d):govPick(T.names,'m|'+d);useName(nm);
  const name=T.gov==='sos'?(GOV_SOS[cc]||'112')+' '+nm:nm;
  S.offers.push({id:uid(),city:hub,city2:null,sites,name,type:t,bw,rate:Math.round(per*sites.length/bw),reqs:GOV_REQ[t].slice(),exp:d+40});}
/* An emergency call network that loses service (under half of it, after it was once fully served) fails calls: the
   regulator fines you (GOV_FINE_MO months of the contract, at least GOV_FINE_MIN) and its inquiry holds new government
   deals for GOV_INQ days. Once per outage; only where things can break (chaos, rule M3). */
function govFineDay(d){const G=S.gov;if(!chaosMul()||!R||!R.l2)return;
  for(const b of S.biz){if(b.type!=='e911')continue;const c=G.c[b.id]||(G.c[b.id]={}),sf=clamp((R.l2[b.id]||0)/b.bw,0,1);
    if(sf>=0.99){c.ok=1;c.out=0;continue;}if(!c.ok||c.out||sf>=0.5)continue;c.out=1;
    const fine=Math.max(GOV_FINE_MIN,Math.round(GOV_FINE_MO*bizMo(b)));S.cash-=fine;G.inq=Math.max(G.inq,d+GOV_INQ);S.stats.govFines=(S.stats.govFines||0)+1;
    toast(tr('gov.fine',{name:esc(b.name),fine:fmt$(fine),d:GOV_INQ}),'bad',[{l:tr('common.show_me'),act:'custGo',args:{id:b.id}}]);sfx('alert');}}
// The year a country switches its copper off (the save's own roll, from year 4 to 7, unless it is known).
/* Every other government contract: an outage (under half the service, after it once ran in full) or a mood at the bottom is a
   strike, with service credits. They complain and bill before they go: only the third strike in a year ends the contract. */
const govHeld=b=>govOn()&&!!BIZ_T[b.type].gov&&!BIZ_T[b.type].event;
function govSlaDay(d){const G=S.gov;if(!R||!R.l2)return;let n=0,sum=0,first='';
  for(const b of S.biz.slice()){if(!govHeld(b))continue;const c=G.c[b.id]||(G.c[b.id]={}),sos=b.type==='e911',sf=clamp((R.l2[b.id]||0)/b.bw,0,1),low=b.mood<=GOV_FLOOR;
    if(!sos){if(sf>=0.99){c.ok=1;c.out=0;}}
    const dark=c.ok&&sf<0.5;if(!(dark&&(sos||!c.out))&&!low)continue;if(!sos&&dark)c.out=1;
    const st=(c.st||[]).filter(x=>d-x<365);if(st.length&&d-st[st.length-1]<GOV_STRIKE_GAP)continue;st.push(d);c.st=st;
    if(st.length>=GOV_STRIKES){delete G.c[b.id];clGone(b,'sad');toast(tr('gov.terminated',{name:esc(b.name),n:st.length}),'bad');sfx('err');continue;}
    if(low)b.mood=40;if(sos)continue;// its regulator's fine is in govFineDay()
    n++;sum+=Math.round(bizMo(b)*GOV_SLA[st.length-1]);first=first||b.name;}
  if(n){S.cash-=sum;S.stats.govSla=(S.stats.govSla||0)+n;toast(trn('gov.sla',n,{name:esc(first),cost:fmt$(sum)}),'bad');sfx('alert');}}
// Too small to be asked, said once; and once more when the network has grown into it.
function govBigDay(d){const G=S.gov,b=G.big||0;if(b>1)return;
  if(lvl()>=GOV_LV){G.big=2;toast(tr('gov.listed',{name:esc(S.name)}),'goal');}
  else if(!b&&d>=GOV_START){G.big=1;toast(tr('gov.too_small',{lv:GOV_LV}),'');}}
const govSunYear=cc=>GOV_SUN[cc]||4+Math.floor(govR('sun|'+cc)*4);
const govTdmIn=cc=>S.biz.filter(b=>b.type==='tdm'&&!govEth(b)&&govCc(b)===cc);
function govSunDay(d){const G=S.gov,y=cal(d).y;
  for(const cc of [...new Set(S.biz.filter(b=>b.type==='tdm').map(govCc))].sort()){const s=G.sun[cc];
    if(!s){if(y<govSunYear(cc)||!govTdmIn(cc).length)continue;G.sun[cc]={st:'ask',d:d+GOV_SUN_ASK};
      toast(tr('gov.sunset',{country:esc(ccName(cc)),n:govTdmIn(cc).length,d:dateStr(d+GOV_SUN_ASK)}),'goal',[{l:tr('gov.migrate'),act:'govSun',args:{cc,a:'mig'}},{l:tr('gov.keep'),act:'govSun',args:{cc,a:'keep'}}]);continue;}
    if(s.st==='ask'&&d>=s.d)govSunSet(cc,'mig');}
  // Offers of legacy circuits in a country going dark are withdrawn.
  S.offers=S.offers.filter(o=>!(o.type==='tdm'&&G.sun[govCc(o)]));}
// Migrate: each legacy customer becomes Ethernet at GOV_ETH per site for GOV_ETH_PAY of its price, and some leave. Keep:
// the shelves in that country cost GOV_SUN_KEEP times as much from now on.
function govSunSet(cc,a){const G=S.gov,s=G.sun[cc];if(!s||s.st!=='ask')return;s.st=a;
  if(a==='keep'){toast(tr('gov.kept',{country:esc(ccName(cc)),x:GOV_SUN_KEEP}),'');return;}
  let n=0,k=0;for(const b of govTdmIn(cc)){if(govR('leave|'+clKey(b))<GOV_SUN_LEAVE){S.biz=S.biz.filter(x=>x!==b);k++;continue;}
    const mo=bizMo(b)*GOV_ETH_PAY;b.bw=GOV_ETH;b.rate=Math.round(mo/b.bw);b.reqs=b.reqs.filter(r=>r!=='cem');(G.c[b.id]=G.c[b.id]||{}).eth=1;n++;}
  for(const c of Object.keys(G.cem))if(CITY[c].cc===cc&&!S.biz.some(b=>b.type==='tdm'&&!govEth(b)&&bCities(b).includes(c)))delete G.cem[c];
  toast(tr('gov.migrated',{country:esc(ccName(cc)),n,k}),k?'':'good');}
// Circuit emulation shelves: their upkeep grows GOV_CEM_AGE a year, and past a kept switch-off it is GOV_SUN_KEEP times that.
function govMo(){const G=S&&S.gov;if(!G)return 0;let m=0;for(const c in G.cem){if(!S.pops[c])continue;const y=Math.max(0,(S.day-G.cem[c])/365),s=G.sun[CITY[c].cc];
  m+=GOV_CEM_MO*(1+GOV_CEM_AGE*Math.floor(y))*(s&&s.st==='keep'?GOV_SUN_KEEP:1);}
  for(const c in G.enc)if(S.pops[c])m+=GOV_ENC_MO;return Math.round(m);}
// Once a day (88-days/10-day-tick.js).
function govDay(d){if(!govOn())return;if(!S.gov)S.gov=govBlank();
  govBigDay(d);govSunDay(d);govFineDay(d);govSlaDay(d);govIcAsk();govClrDay(d);govEsnDay(d);govIncDay(d);govSatDay(d);govReliefDay(d);if(chaosMul())govBombDay(d);
  if(d<GOV_START||S.gov.inq>d||S.offers.filter(o=>BIZ_T[o.type].gov).length>=GOV_OFFERS||govR('o|'+d)>=GOV_RATE)return;
  const n=S.offers.length;govSpawn(d);mktPrice(n);for(const o of S.offers.slice(n))govIncMark(o,d);}
// Saves: S.gov is null until the first government business; repaired here (80-simulation/50-sanitize.js).
function govFix(s){const g=s.gov;if(!g||typeof g!=='object'){s.gov=null;return;}
  const o=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{},cem={},enc={},c={},sun={},clr={},told={};
  for(const [k,v] of Object.entries(o(g.cem)))if(isCity(k)&&Number.isFinite(v))cem[k]=Math.max(0,Math.round(v));
  for(const [k,v] of Object.entries(o(g.enc)))if(isCity(k)&&Number.isFinite(v))enc[k]=Math.max(0,Math.round(v));
  for(const [k,v] of Object.entries(o(g.clr)))if(own(GOV_BLOC,k)||/^[A-Z]{2}$/.test(k))if(v&&['rev','ok','warn'].includes(v.st))clr[k]={st:v.st,d:Number.isFinite(v.d)?Math.round(v.d):s.day};
  for(const k of Object.keys(o(g.told)))if(/^[A-Z]{2}$/.test(k))told[k]=1;
  const ids=new Set((s.biz||[]).map(b=>b.id));
  for(const [k,v] of Object.entries(o(g.c)))if(ids.has(k)&&v&&typeof v==='object'){const x={};for(const f of ['ok','out','eth'])if(v[f])x[f]=1;if(Number.isFinite(v.esn)&&v.esn>0)x.esn=Math.min(99,Math.round(v.esn));if(['a','b','c'].includes(v.ic))x.ic=v.ic;
    if(Array.isArray(v.st)){const st=v.st.filter(Number.isFinite).map(Math.round).slice(-GOV_STRIKES);if(st.length)x.st=st;}c[k]=x;}
  for(const [k,v] of Object.entries(o(g.sun)))if(/^[A-Z]{2}$/.test(k)&&v&&['ask','mig','keep'].includes(v.st))sun[k]={st:v.st,d:Number.isFinite(v.d)?Math.round(v.d):s.day};
  const def={};for(const k of Object.keys(GOV_DEF))if(o(g.def)[k])def[k]=1;
  s.gov={big:[1,2].includes(g.big)?g.big:0,cem,c,sun,inq:Number.isFinite(g.inq)?Math.max(0,Math.round(g.inq)):0,def,clr,enc,told};}
