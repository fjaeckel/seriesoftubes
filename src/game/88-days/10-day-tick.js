/* ---------- daily tick ---------- */
/* A day is a few steps around its routing: dayPre() (the world moves on), then dayPost() (bills, moods, offers, the
   intern's shift). dayRun() is the whole day as a generator: each yield is a compute() it needs before going on, the
   day's own routing first, then a recompute after a failure or after the intern's jobs. dayTick() (tests, the fallback)
   answers each with compute() on the spot; in play the route worker answers them (28-route-worker.js), and the page
   only runs the steps in between. Same steps, same random numbers either way: routing draws none. (A failure
   routes as a step too, failureRun(); an event still routes on the spot: it reads R right away, every few weeks.) */
// UI.tick: what the day itself announces, which quiet notifications may keep to the NOC log.
// yield DAY_REST: no routing, only a place where the day may let a frame through when it has run long (rwGo()).
const DAY_REST=1;
function* dayRun(){const d=yield* dayPreRun();if(d===false)return;yield;yield* dayPost(d);}
// A step yields undefined (a routing), DAY_REST, or a sales trial ({trial}, 95-standing-orders.js) to answer with the
// customer it signs off or null (dayAnswer()): here at once, in play by the route worker.
const dayStep=(g,v)=>{UI.tick=true;try{return g.next(v);}finally{UI.tick=false;}};
// The intern's fiber test ({dark}, 95-standing-orders.js) is asked the same way, and answers true or false; so is a day
// without one metro ({metro}, 60-features/99-quality-levels.js), which answers with the cities that would suffer.
const dayAsk=y=>!!y&&(!!y.trial||!!y.dark||!!y.metro);
const dayAnswer=y=>y.metro?qlMetroTrial(y):y.dark?opsDarkTrial(y):offerTrial(y.trial,y.hx);
// The same trial overtaken by an action (a customer gone shifts S.biz, so hx no longer points at the right ones):
// its checks, the customer and who is happy, made again on the game as it is now.
const dayAgain=y=>{if(y.metro)return qlMetroTrial(qlAsk(y.metro));if(y.dark)return opsDarkAgain(y);const o=y.o;if(!o||!S.offers.includes(o))return null;const b=offerTrialOf(o);return b?offerTrial(b,offerHealthy(b)):null;};
function dayGo(g,step=dayStep){let v;for(let s=step(g);!s.done;s=step(g,v)){v=undefined;const y=s.value;if(y===DAY_REST)continue;if(dayAsk(y))v=dayAnswer(y);else compute();}}
function dayTick(){dayGo(dayRun());}
// dayPre(): the world's morning all at once; dayPreRun() the same with a place or two to let a frame through.
function dayPre(){const g=dayPreRun();for(;;){const s=g.next();if(s.done)return s.value;}}
function* dayPreRun(){
  if(!S||S.lost||!rule('clock'))return false; // no clock (puzzles): no days, no bills, nothing fires
  wrHandAll(); // a day forced past an open War Room: the night shift takes over first
  S.day++;
  const d=S.day;
  // Each part of the day says what its notices are about (NCAT, 30-settings.js): the settings decide what pops up.
  catDo('world',()=>dkTick(d));catDo('peer',()=>{ixPriceWar(d);peeringDeskDay(d);pniDay(d);});catDo('world',()=>mergerDay(d));
  yield DAY_REST;
  if(!S.phpDone&&d>45&&Math.random()<1/400)catDo('world',elephant);
  if(R&&R.teMoved)S.stats.teMax=Math.max(S.stats.teMax||0,R.teMoved);
  {const t1=!!S.won&&isTier1();if(S.t1Now&&!t1)ntc('goal',tr('day_tick.you_are_no_longer_tier_1',{why:t1Why()}),'bad');S.t1Now=t1;}
  // Real optics: the day after a save first loads with the new reach, one notice if any fiber will run slower when its grace ends.
  if(optRw()&&d===S.reachGrace-REACH_GRACE+1){const sl=S.links.filter(l=>l.kind==='df'&&rchOld(l)&&(l.ch||[]).some(c=>optG(c,{...l,id:0})<optG(c,l)));
    if(sl.length)ntc('build',trn('day_tick.old_reach_grace',sl.length,{d:S.reachGrace-d,day:dateStr(S.reachGrace)}),'bad',[{l:tr('common.open'),act:'selLink',args:{id:sl[0].id}}]);}
  if(S.grace&&S.grace.until===d){ntc('peer',tr('day_tick.the_courtesy_route_has_ended_new'),'bad',[{l:tr('common.open_noc'),act:'leftTab',args:{t:'noc'}}]);}
  catDo('inc',()=>{if(R)ddosTrack(ddosAll(S,false).filter(a=>a.until>=d));ddosExpire();ddosTick();});
  // What the Great Firewall drops is not your outage: it alone kept Anchors Away's 99.5% out of reach (playtest).
  if(R&&R.demand>0)S.stats.clean=(R.served+(R.gfwLost||0))/R.demand>=0.995?(S.stats.clean||0)+1:0;
  qlMorning(d);
  if(S.scn&&S.scn.id==='redsea')S.stats.asiaRun=asiaG()>=RS_G?(S.stats.asiaRun||0)+1:0;
  if(S.ev.php===d)ntc('world',tr('day_tick.the_internet_is_back_half_of'),'good');
  for(const k in S.peers){const [id,c]=k.split('@'),sn=snub(id,c);if(!sn)continue;delete S.peers[k];S.stats.depeered=(S.stats.depeered||0)+1;
    {const v={net:esc(NET[id].name),ix:esc(ixName(c)),city:esc(CITY[ixCity(c)].name),why:esc(sn.why)};catDo('peer',()=>toastT1(ixNamesCity(c)?tr('day_tick.net_de_peered_you_at_ix',v):tr('day_tick.net_de_peered_you_at_ix_caef',v),'bad'));}}
  if(S.cnLic&&S.cnLic.state==='pending'&&d>=S.cnLic.ready){S.cnLic.state='ok';ntc('goal',tr('day_tick.license_granted_your_joint_venture'),'goal');sfx('coin');}
  // cable ships: home again, sent to waiting cuts (50-cable-ships.js)
  catDo('inc',shipDay);
  // rented spectrum: the host's windows, cuts and neighbours (37-spectrum-rent.js)
  catDo('inc',()=>rsDay(d));
  // a shunt fault on a branch leg may give way into a cut (25-branch-faults.js)
  catDo('inc',()=>buShuntDay(d));
  // resolve incidents
  for(const i of S.inc.slice())if(i.until<=d){const o=incOpen(i),l=o&&o.a==='link'&&S.links.find(x=>x.id===o.v),where=l?CITY[l.a].name+'–'+CITY[l.b].name:o&&o.a==='city'?CITY[o.v].name:'';clearInc(i);
    ntc('inc',where?tr('day_tick.resolved_what_where_is_back_to',{what:incTitle(i.type),where:esc(where)}):tr('day_tick.resolved_what',{what:incTitle(i.type)}),'good',[],o);}
  // Real optics: line-system migrations booked a week ago (39-line-systems.js, #537).
  mntDay(d);
  // Express waves whose buyer left (39-optical-grid.js): their optics go back on the shelf.
  if(optRw())lpPrune();
  yield DAY_REST;
  // eyeball growth / churn uses last computed service
  for(const c in S.pops){const p=S.pops[c];if(!p.bb)continue;const sf=sfOf(R,c)*((R.bbF&&R.bbF[c])??1)*rvBbSf(c),P=eyeP(c)*rvBbCap(c)*repCap(c);// Rival ISPs share the city (38-rival-isps.js), and reputation caps it (38-reputation.js)
    if(sf>=0.9){const g=(CITY[c].be&&!(p.boost>d)?0.35:1)*0.025*(scnRule('boom')?1.5:1)*(p.boost>d?2:1)*sf*(0.7+0.6*(R.peerShare||0))*(CITY[c].reg==='AS'&&!CITY[c].cn?1.6:1);p.bb.d+=g*p.bb.d*(1-p.bb.d/P);}
    else p.bb.d=Math.max(Math.min(3,P),p.bb.d*(1-(0.9-sf)*0.04*repSour())-repOver(p.bb.d,P));
    repDay(c,sf);}
  return d;}
function* dayPost(d){
  // Lifeline (#556): the offers the day finds; any new one that touches a POP cut off from home is dropped.
  const had=modeOn('lifeline')?new Set(S.offers):null;
  yield* catRun('inc',ddosNewsRun());ddosTrack();
  for(const t of S.transit){(t.hist=t.hist||[]).push(R.useT[t.id]||0);if(t.hist.length>30)t.hist.shift();}
  t1Day(d);// Wholesale: Tier 1 held, a day at a time (49-transit-policy.js)
  S.cash+=(R.revMo-R.costMo)/monLen(d);
  S.stats.peak=Math.max(S.stats.peak,R.served);volDay();
  S.hist=S.hist||[];S.hist.push({d,dem:+R.demand.toFixed(2),srv:+R.served.toFixed(2),c:+(R.egT.c||0).toFixed(2),p:+(R.egT.p||0).toFixed(2),ix:+(R.egT.ix||0).toFixed(2),t:+(R.egT.t||0).toFixed(2),l2:+(R.egT.l2||0).toFixed(2),rev:Math.round(R.revMo),cost:Math.round(R.costMo),cash:Math.round(S.cash),inc:S.inc.length});if(S.hist.length>180)S.hist.shift();
  {const top=custLevel();if(top>(S.lvl||1)){for(let lv=(S.lvl||1)+1;lv<=top;lv++){track('level_'+lv);ntc('goal',lvToast(lv),'goal');}S.lvl=top;sfx('coin');}}
  for(const l of S.links){if(l.kind!=='df')continue;
    if(l.ready===d){delete l.lay;ntc('build',`<b>${l.own?tr('day_tick.your_fiber_is_finished_a_b',{a:CITY[l.a].name,b:CITY[l.b].name}):tr('day_tick.dark_fiber_handed_over_a_b',{a:CITY[l.a].name,b:CITY[l.b].name})}</b><br>${(l.ch||[]).length?tr('day_tick.channels_are_lighting_up_now'):tr('day_tick.it_is_dark_add_optics_to')}`,'goal',[{l:tr('common.open'),act:'selLink',args:{id:l.id}}]);sfx('coin');}
    if(l.own&&l.ready>d&&!sysFollow(l,d)&&Math.random()<0.012){const extra=10+Math.floor(Math.random()*40);setCableReady(l,l.ready+leadDays(extra));ntc('build',tr('day_tick.construction_delay_n_days_why_a',{n:leadDays(extra),why:pick(l.sub?SEA_DELAYS.map(x=>tr(x)):[tr('day_tick.archaeologists_found_a_roman'),tr('day_tick.a_protected_hamster_species_lives'),tr('day_tick.the_railway_changed_its_mind_about'),tr('day_tick.the_drilling_crew_hit_a_granite'),tr('day_tick.a_town_council_wants_a_public'),tr('day_tick.somebody_else_s_gas_main_was'),tr('day_tick.the_permit_office_lost_your_permit')]),a:CITY[l.a].name,b:CITY[l.b].name}),'');}}
  // DDoS protection SLA: a protected customer under attack who goes down, or is blackholed, is paid out (once per attack).
  for(const a of ddosAll()){
    for(const b of S.biz)if(b.type==='scrub'&&b.id===a.tgt&&!(a.sla||[]).includes(b.id)&&(a.bh||ddosSf(a)<0.85)){
      (a.sla||(a.sla=[])).push(b.id);b.slaFor=a.start;S.cash-=SLA_PEN;b.mood=Math.max(0,b.mood-18);S.stats.sla=(S.stats.sla||0)+1;
      ntc('cust',tr('day_tick.sla_breach_name_the_attack_on',{name:esc(b.name),city:CITY[a.city].name,pen:fmt$(SLA_PEN)}),'bad');sfx('err');}}
  // businesses mood
  const ids=linkIds(),rOk=reachSolo()>0.99,frr=(coreFrr()&&S.links.some(l=>l.cut)?.5:1)*(rule('moods')==='patient'?.5:1);const bhT=new Set(ddosAll().filter(a=>a.bh).map(a=>a.tgt));let nb=0;TERR={S,gen:RW.gen,m:null};NCAT='cust';try{for(const b of S.biz.slice()){if(++nb%256===0)yield DAY_REST;if(eventTick(b,d)||capPendTick(b,d))continue;b.pm=b.mood;if(bhT.has(b.id))continue;const sf=bizSf(b,ids),reachOk=BIZ_T[b.type].l2||BIZ_T[b.type].fiber||rOk||scnRule('local'),scrubOk=b.type!=='scrub'||(hasScrub()&&!scrubFar(b.city)),divOk=reqOk(b),lcX=lcBreach(b,d);
    if(sf>=0.95&&reachOk&&scrubOk&&divOk)b.mood=Math.min(100,b.mood+2);
    else if(S.day-(b.since||0)<15){}
    else{const dm=frr*(Math.max(0,0.95-sf)*45+(!reachOk?3:0)+(!scrubOk?4:0)+(!divOk?3:0)+lcX);b.mood-=BIZ_T[b.type].orbit?Math.min(dm,PIE_PATIENCE):dm;
      // An orbit customer served in full but promised more (the shark's full sky) grumbles, and never cancels over it.
      if(BIZ_T[b.type].orbit&&sf>=0.95&&reachOk)b.mood=Math.max(b.mood,Math.min(b.pm,PIE_GRUMBLE));
      // A transit customer (Wholesale) leaving mid-term is a lost network: cool-down, tally, and a sourer mood.
      if(govHeld(b))b.mood=Math.max(b.mood,GOV_FLOOR);// they complain and bill first (govSlaDay)
      if(b.mood<=0){if(b.type==='tcust'&&txOn()){clGone(b,'sad');txMood(b.net,'svcDn',txPers(b.net).svc);}else{S.biz=S.biz.filter(x=>x!==b);rvLeave(b);}toast(tr('day_tick.name_cancelled_too_many_outages_and',{name:esc(b.name),city:CITY[b.city].name})+rvGot(b),'bad');sfx('err');}
      else if(b.mood<30&&!b.warned){b.warned=b.warn60=true;const why=bizWhy(b)[0];
        toast(tr('day_tick.name_is_furious_fix_service_in',{name:esc(b.name),city:CITY[b.city].name})+(why?`<br><i>${esc(why)}</i>`:''),'bad',[{l:tr('common.show_me'),act:'custGo',args:{id:b.id}}]);sfx('err');}
      // A Hyperscaler's tenants say so in the NOC log first; the toast waits until they are furious (38-hyper-director.js).
      else if(b.mood<60&&!b.warn60&&pref('warnUnhappy')){b.warn60=true;const why=bizWhy(b)[0];(hsQuiet()?logNote:toast)(tr('day_tick.name_is_getting_unhappy_happiness_p',{name:esc(b.name),p:Math.round(b.mood),city:CITY[b.city].name})+(why?`<br><i>${esc(why)}</i>`:''),'',[{l:tr('common.show_me'),act:'custGo',args:{id:b.id}}]);}}
    if(b.mood>60)b.warned=false;if(b.mood>75)b.warn60=false;}}finally{TERR=null;NCAT=null;}
  yield DAY_REST;
  // contracts: renewals, growth, haggles and leaving (75-customer-lifecycle.js)
  catDo('cust',()=>clDay(d));
  catDo('cust',()=>govDay(d));// legacy circuits and government networks (80-simulation/61-gov.js)
  // the sales desk: meetings booked, golf played (38-sales-desk.js)
  catDo('staff',()=>salesDay(d));yield* catRun('staff',slRenRun(d));
  yield DAY_REST;
  // own IX members join (a Wholesale game's join and leave by their ledger instead: 49-own-exchange-market.js)
  if(!txOn())for(const c in S.myIx){const m=S.myIx[c];if(d>=m.next&&m.members.length<myFab(c).max){
    const cands=myIxCands(c);
    if(cands.length){const n=ixRiv(c)?rivIxPick(c,cands):(cands.sort((a,b)=>(a.pol==='open'?0:1)-(b.pol==='open'?0:1)||b.share-a.share),Math.random()<.6?cands[0]:pick(cands));m.members.push(n.id);ntc('peer',tr('day_tick.net_joined_ix_another_member_paying',{net:esc(n.name),ix:esc(m.name),fee:fmt$(MYIX_FEE)}),'good');sfx('coin');}
    // Players with a port on it draw networks in sooner (89-fedplay-ix.js).
    // A rival exchange draws them in more slowly (22-rival-ix.js).
    m.next=d+fedIxNext(c,Math.round((8+Math.floor(Math.random()*10))*(ixRiv(c)?rivIxSlow(c):1)));}}
  catDo('money',()=>loanTick(d));
  rlcDay(d);// routers reach their end of sale and support (96-router-life.js)
  if(rule('money')==='infinite'&&S.cash<1e8)S.cash=1e9;
  // offers
  // Under Autarky an offer joining a city nothing can link to never comes, whoever made it (#553).
  S.offers=S.offers.filter(o=>o.exp>d);islePrune();
  catDo('deals',()=>cmDay(d));
  // The AI boom's offers are drawn beside the ordinary ones, with room of their own (38-ai-boom.js): none takes an ordinary one's place.
  catDo('deals',()=>{const p=(0.05+0.01*(S.lvl||1))*(ppol()==='closed'?0.6:1)*(confSpOn()?SP_OFFERS:1)*salesSpawn(),x=aiBoom()-1,
    call=boom=>{const n0=S.offers.length;spawnOffer(boom);islePrune();pathReqs(n0);mktPrice(n0);salesShape(n0);};
    if(S.offers.filter(o=>!govOffer(o)&&o.type!=='tcust'&&!o.boom).length<5&&Math.random()<p)call(false);
    if(x>0&&boomN()<AI_OPEN&&Math.random()<p*x)call(true);});
  cutOffersDrop(had);
  // Rival ISPs: bids on the day's offers, deals lost to them, their stunts (38-rival-isps.js)
  catDo('deals',()=>rvDay(d));
  yield DAY_REST;
  // failures & events
  // Chaos (the rules) scales how often: calm waits about three times as long, spicy comes almost twice as often, none never.
  let dirty=false;const cm=chaosMul();
  // A visiting chaos monkey does the breaking instead (its snips replace these while it is here).
  yield* catRun('inc',mkTickRun(d));
  // Levels 14 to 16: the day's paper test, or a year's blackout (60-features/99-quality-levels.js).
  yield* catRun('inc',qlDayRun(d));
  // A Hyperscaler's director (38-hyper-director.js) holds the usual failures back while another crisis is on.
  if(cm&&d>=S.nextFail&&!mkOn()&&hsDirAsk('classic')){dirty=true;yield* catRun('inc',failureRun());const size=S.links.length+Object.keys(S.pops).length;S.nextFail=d+Math.round((Math.max(22,50-size*1.5)+Math.floor(Math.random()*25))*(scnRule('chaos')?0.5:1)/cm);}
  // Anchors Away: on top of the usual failures, ships drag anchors over each Baltic seabed link (about three cuts a link-year).
  if(cm&&d>45&&scnRule('anchors')){const n=S.links.filter(l=>l.kind!=='vxc'&&!linkDown(l)&&anchorProne(l)).length;if(n&&Math.random()<Math.min(5,+S.scn.rules.anchors||1)*n/365){dirty=true;yield* catRun('inc',failureRun('cut'));}}
  if(cm&&d>=S.nextEvent){dirty=true;yield* catRun('world',eventRun());S.nextEvent=d+Math.round((45+Math.floor(Math.random()*45))/cm);}
  if(dirty)yield;
  // the sales desk signs and declines deals, when the player lets it (39-sales-auto.js), then the intern's shift sees them
  yield* catRun('staff',slAutoRun(d));
  if(opsHired())yield DAY_REST;
  yield* catRun('staff',opsRun(d));
  if(optxOn())yield DAY_REST;
  yield* catRun('staff',optxRun(d));
  if(pstOn())yield DAY_REST;
  yield* catRun('staff',pstRun(d));
  if(S.pie){pieDay(d);pieTier();}
  fedLostDay();// players you cannot reach: the NOC warns (89-fedplay-unreached.js)
  if(S.fed&&fedPlayDay())yield;// a swap partner's wave comes or goes (89-fedplay-deals.js)
  // payday floaters
  if(cal(d).d===1){for(const c in S.pops){let v=(R.cityEye[c]*sfOf(R,c)*EYE_RATE)+S.biz.filter(b=>b.city===c).reduce((a,b)=>a+b.bw*b.rate,0);v=v-R.cityEye[c]*sfOf(R,c)*EYE_RATE*(1-arpuOf(c)*(CITY[c].au&&!realEco()?1:1-accessCut(c)));if(v>500)floater(CITY[c].x,CITY[c].y-30,'+'+fmt$(v),'#16A866');}sfx('coin');}
  catDo('goal',()=>{checkGoals();scnTick(d);});
  catDo('conf',()=>confTick(d));
  catDo('deals',()=>specDay(d));
  if(txOn())catDo('deals',()=>txDay(d));// Wholesale's market (42-transit-market.js)
  cutOffersDrop(had);
  // money trouble
  if(S.cash<0){S.neg++;if(S.neg===1)ntc('money',tr('day_tick.you_are_in_the_red_cancel'),'bad',hyper()?[{l:tr('common.open'),act:'bank',args:{}}]:[]);}
  else S.neg=0;
  if(S.cash<-100000){if(rule('broke')==='rescue')catDo('money',rescueLoan);else{S.lost=true;track('bankrupt');showLose();return;}}
  {const c=cal(d);if(c.m===0&&c.d===1&&[2,3,5].includes(c.y))track('game_year_'+c.y,true);}
  aiBoomDay(d);// New Year: the AI boom grows, new campuses open (38-ai-boom.js)
  if(d%10===0)save();
}
// boom: a call of the AI boom (38-ai-boom.js), drawn from the same bag but kept only when it is an AI kind.
function spawnOffer(boom){if(hyper()){hsSpawn();return;} // a Hyperscaler sells cloud bundles, nothing else (37-hyper.js)
  const mine=spMine(Object.keys(S.pops).filter(bizCity)),lv=lvl();
  const types=['dia','dia','game','host'];if(mine.length>=2)types.push('l2vpn','l2vpn');if(S.day>60)types.push('scrub');
  if(lv>=2)types.push('isp','stream','edu','host','hft','bulk','event','event');if(mine.length>=3&&lv>=2)types.push('sdwan','sdwan');
  // A broker's callers are mostly carriers who want capacity on its glass (#300).
  const mOn=megaOn(),bk=broker(),dfR=S.links.some(l=>l.kind==='df'&&l.ready<=S.day),dfO=S.links.some(l=>l.kind==='df'&&l.own&&l.ready<=S.day);
  if(dfR)types.push('wwave','wwave');if(dfO)types.push('dfpair');if(bk){if(dfR)types.push('wwave','wwave','wwave','wwave');if(dfO)types.push('dfpair','dfpair','dfpair');}if(lv>=3)types.push('gpu','gpu','onramp','onramp');if(lv>=4)types.push('ai','ai','hyper','hyper');
  if(lv>=3&&mOn.some(m=>mine.includes(m.c)))types.push('ingest');if(lv>=4&&mOn.some(m=>mine.includes(m.c)))types.push('aiwan','aiwan','mtrain');if((lv>=4||bk)&&dfO)types.push('pairs');
  if(lv>=5)types.push('esport');if(lv>=6&&mine.length>=2)types.push('sov','sov');if(lv>=LC_LV&&mine.length>=2)types.push('lowlat','lowlat');if(lv>=8)types.push('cgame','cgame');if(lv>=9)types.push('metav','metav');if(lv>=11&&mOn.some(m=>mine.includes(m.c)))types.push('agi');if(lv>=13&&mine.length>=2)types.push('mars');if(lv>=14)types.push('emerg','emerg');if(lv>=15&&S.ql.h.length>1)types.push('orch','orch');
  const br=mine.filter(c=>CITY[c].br);if(br.length)types.push('provedor','provedor','provedor');
  // Countries with thousands of ASNs (Brazil's provedores, US regionals) are full of small ISPs shopping for transit.
  const dense=mine.filter(c=>(CITY_PDB[c]||[])[2]>=2000);if(lv>=2&&dense.length)types.push('isp');
  const fabC=mine.filter(c=>FABS.some(f=>f.cities.includes(c)));if(lv>=2&&fabC.length){types.push('fabip','fabip');if(mine.length>=2)types.push('fabl2');}
  // What your network can already serve calls too, at a lower weight and the smallest size (#187).
  const sp=spots(),spT=[...new Set(sp.map(s=>s.t))],bq=charter()==='boutique';for(const x of spT){types.push(x);if(x==='hft'&&bq)types.push(x,x);}if(bq&&lv>=2)types.push('hft','hft');
  types.push(...coreProducts(mine));
  // Scrub Shift: the customers floods love call more often (gamers three times, hosting and scrubbing twice), always at your level.
  if(wrOn())for(const x of types.slice())if(DD_W[x])types.push(...Array(DD_W[x]>=5?2:1).fill(x));
  txDrop(types);
  const t=pick(types),T=BIZ_T[t];if(boom&&(!AI_X[t]||T.lv>lv))return;
  if(T.lv>lv&&spT.includes(t)){spawnSpot(t,pick(sp.filter(s=>s.t===t)));return;}
  if(T.event||T.sdwan||T.fiber||T.mega){spawnSpecial(t,boom);return;}
  if(T.nni){const city=pick(fabC),prov=pick(FABS.filter(f=>f.cities.includes(city))).id,bw=pick(T.opts),others=mine.filter(c=>c!==city),city2=T.l2&&others.length?pick(others):null;if(T.l2&&!city2)return;
    const base=pick(BIZ_N.filter(n=>!S.usedNames.includes(n)).concat(BIZ_N)).replace(/ (Inc\.|Co\.|Ltd)$/,'');const name=tr('day_tick.name_via_fab',{name:base,fab:FAB[prov].name});useName(base);
    const rate=T.l2?Math.round((150+kmBetween(city,city2)*0.08)*T.km):T.rate;
    S.offers.push({id:uid(),city,city2,prov,name,type:t,bw,rate,reqs:['nni'],exp:S.day+40});return;}
  let city=(Math.random()<0.65&&mine.length)?pick(mine):pick(cnOk()?OFFC.concat(cnOpen):OFFC),city2=null;
  if(T.l2){city=pick(mine);const pool=(Math.random()<(T.lv>=3?0.8:0.6)?mine:OFFC).filter(c=>c!==city);city2=pick(pool.length?pool:OFFC.filter(c=>c!==city));}
  let bw=boom?pick(aiOpts(t)):T.lv>=2?pick(T.opts):pick(T.opts.slice(0,mine.length>=4?4:3));
  const list=(T.names||BIZ_N).filter(n=>!S.usedNames.includes(n));
  let name=list.length?pick(list):(T.names?pick(T.names):'Startup #'+Math.floor(Math.random()*999));
  useName(name);
  if(t==='provedor')city=pick(br);
  if(t==='isp'&&dense.length&&Math.random()<0.5)city=pick(dense);
  if(t==='hft'){const fin=['nyc','chi','lon','fra','tok','sin','hkg','ams','ash'],mf=mine.filter(c=>fin.includes(c));city=mf.length?pick(mf):pick(mine);city2=pick(fin.filter(c=>c!==city));}
  if(T.strict){const h=S.ql.h.filter(c=>mine.includes(c));if(h.length<2)return;city=pick(h);city2=pick(h.filter(c=>c!==city));if(!isFinite(qlFloor(city,city2)))return;}
  let rate=T.l2?Math.round((150+kmBetween(city,city2)*0.08)*T.km*(T.lat?latPay():1)):T.rate;
  if(CITY[city].au&&!T.l2&&!T.fiber&&!T.event){rate=Math.round(rate*AU_ARPU);bw=Math.min(bw,pick(T.opts.slice(0,2)));}
  if(boom)rate=Math.round(rate*aiVol(t,bw));
  if(T.div&&!reqCan('diverse',{city,city2}))return;
  const reqs=T.div?['diverse']:T.lat?['lat']:T.must?[T.must]:[];if((t==='hyper'||t==='ai'||t==='gpu')&&Math.random()<0.4)reqs.push('metro');const pool=Object.keys(REQS).filter(k=>!reqs.includes(k)&&!REQS[k].only&&(!REQS[k].l2||T.l2)&&(!REQS[k].ip||!T.l2)&&reqCan(k,{city,city2}));
  if(Math.random()<(T.lv>=3?0.65:0.3))reqs.push(pick(pool));
  if(T.lv>=3&&Math.random()<0.35){const more=pool.filter(k=>!reqs.includes(k));if(more.length)reqs.push(pick(more));}
  const r2=Math.round(rate*(1+reqs.reduce((a,k)=>a+REQS[k].bonus,0)));
  // A latency ceiling must be one something you can build meets (#273), as diverse paths must be possible.
  const latMax=T.lat?T.strict?+(qlFloor(city,city2)*qlLat()).toFixed(1):latMaxOf(city,city2):null;if(T.lat&&!(Math.min(latFloor(city,city2),bestLat(city,city2))<=latMax))return;
  S.offers.push({id:uid(),city,city2,name,type:t,bw,rate:r2,reqs,latMax,exp:S.day+40,...(boom?{boom:1}:{})});
}
