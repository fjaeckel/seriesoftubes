/* ---------- Public sector, part two: security clearance, blocs, defence and intelligence (61-gov.js) ----------
   Researched December 2026, then exaggerated a little, and even-handed: every bloc vets carriers the same way.
   - Clearance (G.clr[cc]): a defence ministry buys only from a carrier it has vetted, like the US Team Telecom review or
     a facility clearance. It costs GOV_CLR plus a share of the country's size and takes GOV_CLR_DAYS. A review refuses
     a carrier with a POP in a rival bloc's country (Team Telecom turned down the Hong Kong leg of a Pacific cable for
     less) or cleared by a rival bloc already.
   - Blocs (GOV_BLOC): the Western alliance (Five Eyes, NATO, the EU and their close partners), China, and Russia with
     Belarus. The West is rival to both; everyone else is in no bloc and vets anyone. Opening a POP in a rival bloc's
     country later puts the clearance under review: close it within GOV_CLR_WARN days or lose it, and every defence
     and intelligence customer there with it.
   - Defence backbones and intelligence links (TS/SCI networks): offered only in a country that cleared you, in-country,
     diverse, with encryptors at every site (Type 1 / SINA-style boxes, G.enc).
   - Grid teleprotection (a line differential relay wants 5 ms or less, a steady path), railway signalling, school
     districts' networks (E-Rate in the US) and election night results. */
const GOV_CLR=200000,GOV_CLR_P=2000,GOV_CLR_MAX=2e6,GOV_CLR_DAYS=90,GOV_CLR_WARN=60,GOV_ENC=30000,GOV_ENC_MO=500,GOV_TELE_KM=700;
// Who vets with whom. Two blocs are rivals when either lists the other.
const GOV_W=['AL','AT','AU','BE','BG','CA','CY','CZ','DE','DK','EE','ES','FI','FR','GB','GR','HR','HU','IE','IS','IT','JP','KR','LT','LU','LV','ME','MK','MT','NL','NO','NZ','PL','PT','RO','SE','SI','SK','TR','US'];
const GOV_BLOC={...Object.fromEntries(GOV_W.map(c=>[c,'w'])),CN:'c',HK:'c',MO:'c',RU:'r',BY:'r'};
const GOV_RIVAL={w:['c','r'],c:['w'],r:['w']};
const GOV_BLOC_N={w:N_('gov.bloc_w'),c:N_('gov.bloc_c'),r:N_('gov.bloc_r')};
const govRivals=(a,b)=>!!a&&!!b&&(GOV_RIVAL[a]||[]).includes(b);
Object.assign(BIZ_T,{
 school:{l:tr('gov.school_district_network'),opts:[1,2,5],pay:800,rate:0,l2:true,sdwan:true,gov:'wan',lv:4,n:[3,6],min:3,
  names:['Gold Star School District','Detention Hall Data Net','Pop Quiz Public Schools','Hall Pass Network','Show and Tell Unified','Snow Day Schools WAN',
   'Dog Ate My Packets District','Recess Routing Board','Chalk and Talk Academies','Permission Slip Networks','Substitute Teacher Subnet']},
 tele:{l:tr('gov.grid_teleprotection_link'),opts:[0.01,0.1],pay:3500,rate:0,l2:true,lat:true,gov:'tele',pair:true,lv:5,min:2,
  names:['Watt Happens Grid Co.','Ohm Sweet Ohm Utilities','Current Affairs Power','Resistance Is Futile Electric','Live Wire Transmission','Grid Expectations Ltd',
   'Shock and Ohm Transmission','Fuse Your Imagination','Pylon the Pressure','Amp-le Supply Co.','Transformers, Not in Disguise']},
 rail:{l:tr('gov.railway_signalling_network'),opts:[0.5,1,2],pay:2200,rate:0,l2:true,sdwan:true,gov:'rail',lv:5,n:[3,5],min:3,
  names:['Mind the Gap Signalling','Wrong Kind of Leaves Railways','Next Stop Networks','Delayed Departures Rail','Platform Nine Telecom','Sleeper Service Signals',
   'Signal Failure at Dave','Leaves on the LAN','Rail Replacement Bus Net','Ghost Train Telemetry','Choo Choo Choose Us']},
 elect:{l:tr('gov.election_night_results'),opts:[100,200,400],rate:0,event:true,gov:'elect',lv:5,min:1,
  names:['Count Every Packet','Exit Poll Express','Swingometer Streaming','Recount Ready Results','Hanging Chad Hosting','Too Close to Call Net',
   'Landslide or Not Live','Margin of Error Media','Ballot Box Broadband','Still Counting Network','Pie Chart Productions']},
 def:{l:tr('gov.defence_backbone'),opts:[10,20,40],pay:6000,rate:0,l2:true,sdwan:true,gov:'def',clr:true,lv:6,n:[3,5],min:3,
  names:['Joint Forces Fibre','Command and Control-Alt-Delete','Barracks Backbone','Operation Overlay','Fort Knox Networks','Mess Hall Mesh',
   'Lockheed Martini','Northrop Grumbling','Raytheoff and On Again','General Dynamite','BAE Watch Systems','Rheinmeddle','Thales of the Unexpected','Boeing Boeing Gone','Four Thousand Dollar Hammer Co.']},
 intel:{l:tr('gov.intelligence_link'),opts:[40,100],pay:15000,rate:0,l2:true,sdwan:true,gov:'intel',clr:true,lv:7,n:[2,2],min:2,
  names:['Need-to-Know Networks','Redacted Redundancy','Eyes Only Express','Plausibly Deniable Data','The Agency You Never Heard Of','Burn After Routing',
   'Palantired','Definitely a Bakery Ltd','Three Raccoons in a Trench Coat Agency','Unmarked Van Networks','No Comment Communications','Flower Delivery Van Outside']},
});
Object.assign(GOV_REQ,{school:['incountry'],tele:['lat','steady','incountry'],rail:['incountry','steady','sitesdiv'],elect:[],def:['incountry','sitesdiv','crypto','cleared'],intel:['incountry','sitesdiv','crypto','gens','cleared']});
const govClrOk=cc=>{const x=S.gov&&S.gov.clr[cc];return !!x&&(x.st==='ok'||x.st==='warn');};
Object.assign(REQS,{
 crypto:{only:true,bonus:0,l:()=>tr('gov.req_crypto'),ok:b=>bCities(b).every(c=>!!S.gov&&S.gov.enc[c]!==undefined)},
 cleared:{only:true,bonus:0,l:o=>tr('gov.req_cleared',{country:esc(ccName(govCc(o)))}),ok:b=>govClrOk(govCc(b))},
});
const govSize=cc=>CITIES.reduce((a,c)=>a+(c.cc===cc?c.P:0),0);
const govClrCost=cc=>Math.min(GOV_CLR_MAX,Math.round((GOV_CLR+govSize(cc)*GOV_CLR_P)/1e4)*1e4);
// Why a review would refuse you today, or null: a POP in a rival bloc's country, or a rival bloc's clearance.
function govClrWhy(cc){const B=GOV_BLOC[cc];if(!B)return null;
  const pop=Object.keys(S.pops).sort().find(c=>govRivals(B,GOV_BLOC[CITY[c].cc]));if(pop)return {k:'pop',c:pop};
  const G=S.gov;if(G)for(const k of Object.keys(G.clr).sort())if(k!==cc&&govRivals(B,GOV_BLOC[k]))return {k:'clr',cc:k};return null;}
// Countries with enough POPs for a defence ministry to notice you (from the level it buys at).
const govClrCands=()=>lvl()<BIZ_T.def.lv?[]:[...new Set(Object.keys(S.pops).filter(bizCity).map(c=>CITY[c].cc))].filter(cc=>Object.keys(S.pops).filter(c=>CITY[c].cc===cc).length>=BIZ_T.def.min).sort();
// Once a day: reviews finish, a POP in a rival bloc's country starts a review of a clearance, and a review not answered
// in time ends it. First time a country could buy, it says so.
function govClrDay(d){const G=S.gov;
  for(const cc of Object.keys(G.clr).sort()){const x=G.clr[cc],w=govClrWhy(cc),n=esc(ccName(cc));
    if(x.st==='rev'&&d>=x.d){if(w){delete G.clr[cc];toast(govClrWhyTxt(cc,w,true),'bad');}else{x.st='ok';toast(tr('gov.clr_granted',{country:n}),'goal');sfx('coin');}continue;}
    if(x.st==='ok'&&w){x.st='warn';x.d=d+GOV_CLR_WARN;toast(govClrWhyTxt(cc,w,false)+' '+tr('gov.clr_warn_fix',{d:dateStr(x.d)}),'bad');sfx('alert');continue;}
    if(x.st==='warn'){if(!w){x.st='ok';toast(tr('gov.clr_restored',{country:n}),'good');}else if(d>=x.d){delete G.clr[cc];toast(tr('gov.clr_revoked',{country:n}),'bad');sfx('err');}}}
  for(const cc of govClrCands()){if(G.told[cc]||G.clr[cc])continue;G.told[cc]=1;
    toast(tr('gov.clr_invite',{country:esc(ccName(cc)),cost:fmt$(govClrCost(cc)),d:GOV_CLR_DAYS}),'goal',[{l:tr('gov.clr_apply'),act:'govClr',args:{cc}}]);}}
function govClrWhyTxt(cc,w,no){const n=esc(ccName(cc));const why=w.k==='pop'?tr('gov.clr_why_pop',{city:esc(CITY[w.c].name),bloc:tr(GOV_BLOC_N[GOV_BLOC[CITY[w.c].cc]])}):tr('gov.clr_why_clr',{country:esc(ccName(w.cc))});
  return no?tr('gov.clr_refused',{country:n,why}):tr('gov.clr_warn',{country:n,why});}
// Two cities of one country close enough for a relay's 5 ms, that something you could build reaches in time.
function govSpawnPair(t,T,all,d){const ps=[];for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++)if(kmBetween(all[i],all[j])<=GOV_TELE_KM)ps.push([all[i],all[j]]);if(!ps.length)return;
  const [a,b]=govPick(ps,'p|'+d),latMax=latMaxOf(a,b);if(!(Math.min(latFloor(a,b),bestLat(a,b))<=latMax))return;
  const bw=govPick(T.opts,'b|'+d),nm=govName(T,d);S.offers.push({id:uid(),city:a,city2:b,name:nm,type:t,bw,rate:Math.round(T.pay/bw),reqs:GOV_REQ[t].slice(),latMax,exp:d+40});}
// Election night: results for one night or two, from the country's biggest city where you are.
function govSpawnEvent(t,T,all,d){const city=all[0],bw=govPick(T.opts,'b|'+d),dur=1+Math.floor(govR('du|'+d)*2),start=d+12+Math.floor(govR('st|'+d)*14);
  S.offers.push({id:uid(),city,city2:null,name:tr('customers_and_events.name_in_city',{name:govName(T,d),city:CITY[city].name}),type:t,bw,rate:0,reqs:[],start,dur,fee:Math.round(bw*dur*90),exp:start-2});}
const govName=(T,d)=>{const list=T.names.filter(n=>!S.usedNames.includes(n)),nm=list.length?govPick(list,'m|'+d):govPick(T.names,'m|'+d);useName(nm);return nm;};
