/* ---------- Geopolitics (a challenge mode, S.rules.mods 'geopolitics') ----------
   The map as diplomats draw it. Every entry mirrors something real (researched December 2026), then exaggerates a little:
   - Frozen borders: no carrier sells a circuit across them, so traffic goes the long way round (India and Pakistan reach each
     other via London or Singapore; Cuba has no cable to Florida; the Algeria–Morocco border has been shut since 1994).
   - Gatekeepers: one state gateway owns every border crossing (Cambodia's National Internet Gateway, Iran's TIC, Cuba's ETECSA,
     Telecom Egypt's Red-Sea-to-Med crossings). You buy waves from it at its price; no dark fiber or private cable crosses.
   - Sanctions: circuits between Russia or Belarus and the EU carry paperwork that costs money.
   - Landlocked: Central Asia, Mongolia, the Himalaya, Laos, Bolivia and Paraguay pay their neighbours' backbones to reach the sea.
     (Africa's border toll applies in every game, see borderPair().)
   - Shutdowns: governments that pull the plug most often (#KeepItOn 2025: Myanmar, India, Pakistan…) do it to your POPs too.
   - Contested waters: anchors in the Baltic, the Red Sea and the Taiwan Strait drag more often; Red Sea repairs wait months
     for Yemen's permits; Iran cuts what runs through Hormuz; Beijing sits on permits
     for work in the South China Sea and the Turkish navy turns survey ships away off Cyprus, so repairs and your own cables
     there wait; Washington presumes "no" to a new cable landing in a country it calls a foreign adversary (FCC, 2025).
   - State glass: in a gatekeeper country the state owns the fiber, so nobody sells you dark fiber there at all.
   Nothing here touches other networks: they were there before the treaties. Only what you build. */
// Pairs of countries nobody sells a circuit between. Each one says why, in a label shown when you try.
const GEO_FROZEN=[
 ['AF','PK',N_('geopolitics.frozen_af_pk')],
 ['AM','AZ',N_('geopolitics.frozen_am_az')],
 ['AM','TR',N_('geopolitics.frozen_am_tr')],
 ['BD','IN',N_('geopolitics.frozen_bd_in')],
 ['BJ','NE',N_('geopolitics.frozen_bj_ne')],
 ['CU','US',N_('geopolitics.frozen_cu_us')],
 ['CY','TR',N_('geopolitics.frozen_cy_tr')],
 ['DZ','MA',N_('geopolitics.frozen_dz_ma')],
 ['HK','US',N_('geopolitics.frozen_hk_us')],
 ['IL','IR',N_('geopolitics.frozen_il_neighbours')],
 ['IL','LB',N_('geopolitics.frozen_il_neighbours')],
 ['IL','SA',N_('geopolitics.frozen_il_sa')],
 ['IL','SY',N_('geopolitics.frozen_il_neighbours')],
 ['IL','TR',N_('geopolitics.frozen_il_tr')],
 ['IN','PK',N_('geopolitics.frozen_in_pk')],
 ['IR','US',N_('geopolitics.frozen_ir_us')],
 ['KH','TH',N_('geopolitics.frozen_kh_th')],
 ['RU','UA',N_('geopolitics.frozen_ru_ua')],
];
// The 29 UN members that do not recognise Israel (2026): no circuit runs between them and Israel, whoever is asked.
const GEO_IL_NO=['AF','BD','BN','CU','DJ','DZ','ID','IQ','IR','KM','KP','KW','LB','LY','ML','MR','MV','MY','NE','OM','PK','QA','SA','SD','SO','SY','TN','VE','YE'];
/* Countries only a short list will deal with. North Korea: China Unicom over the Yalu and a Russian railway fiber over the
   Friendship Bridge. Iran: US secondary sanctions keep almost every carrier away, so the state gateway buys from its
   neighbours (Turkey, Armenia, Azerbaijan, Iraq, Turkmenistan, Afghanistan, Pakistan), the Gulf cables that land at Bandar
   Abbas and Jask, the Iran–Oman leg of the Europe–Persia gateway, and Russian transit. */
const GEO_ONLY={
 IR:{ok:['AE','AF','AM','AZ','CN','IQ','KW','OM','PK','QA','RU','SA','TM','TR'],why:N_('geopolitics.frozen_ir_sanctions'),city:N_('geopolitics.city_ir')},
 KP:{ok:['CN','RU'],why:N_('geopolitics.frozen_kp'),city:N_('geopolitics.city_kp')},
};
// Gatekeepers: how many times the usual price the state gateway asks for a circuit across its border.
const GEO_GATE={AF:2,BY:2,CU:3,DJ:2,EG:2,ER:3,ET:2,IR:2.5,KH:2,KP:3,MM:2,SY:2.5,TM:3,VE:2};
// Russia and Belarus, and the countries that sanction them: the EU, and the rest of the G7 and its friends.
const GEO_SANCTION=2,GEO_SANCTIONED=['BY','RU'],GEO_WEST=['AU','CA','CH','GB','IS','JP','NO','NZ','US'];
const GEO_LOCKED_X=1.5,GEO_LOCKED=['AF','AM','BO','BT','KG','KZ','LA','MN','NP','PY','TJ','TM','UZ'];
// Where governments order shutdowns most (Access Now, #KeepItOn 2025), and how long one lasts here.
const GEO_SHUT=['AF','BD','CU','ET','IN','IQ','IR','MM','PK','RU','SD','SY','TM','VE'],GEO_SHUT_DAYS=[2,5];
// Waters where someone else's permit stands between you and the seabed: the South China Sea rim (a cable between two of these
// countries crosses waters Beijing claims; repair backlogs of 8 to 40 days) and Cyprus (Turkey's continental shelf claim).
const GEO_SCS=['BN','CN','HK','KH','MY','PH','SG','TH','TW','VN'],GEO_SCS_DAYS=[8,40],GEO_SCS_SURVEY=60;
const GEO_EMED=['CY'],GEO_EMED_DAYS=[7,21],GEO_EMED_SURVEY=90;
/* Waters judged by where a cable actually runs (its waypoints, lon/lat boxes), not by who it connects. The Red Sea: since
   the Rubymar's anchor cut three cables in 2024, a repair off Yemen waits for permits from two governments that do not
   speak to each other (months, not days), and the Houthis keep new cables away. Hormuz: Iran's Revolutionary Guards call
   the Gulf's cables Iranian and threaten to cut them and block the repair (2026). */
const GEO_RED_BOX=[32.3,12.4,43.6,29.9],GEO_RED_DAYS=[20,60],GEO_RED_SURVEY=75;
const GEO_HORMUZ_BOX=[55.9,25.9,57.0,26.9],GEO_HORMUZ_DAYS=[30,60];
// Washington's list (FCC 2025): a new US cable landing there is presumed denied.
const GEO_US=['AS','GU','MP','PR','US','VI'],GEO_FOE=['CN','CU','HK','IR','KP','RU','VE'];
const geoOn=()=>modeOn('geopolitics');
const geoCc=c=>CITY[c]&&CITY[c].cc;
// The label of a frozen border between two cities, or ''.
function geoFrozen(a,b){const A=geoCc(a),B=geoCc(b);if(!A||!B||A===B)return '';
  const t=GEO_FROZEN.find(([x,y])=>(A===x&&B===y)||(A===y&&B===x));if(t)return t[2];
  if((A==='IL'&&GEO_IL_NO.includes(B))||(B==='IL'&&GEO_IL_NO.includes(A)))return N_('geopolitics.frozen_il_unrecognised');
  for(const [x,o] of Object.entries(GEO_ONLY))if((A===x&&!o.ok.includes(B))||(B===x&&!o.ok.includes(A)))return o.why;
  return '';}
const geoNoTalk=(a,b)=>geoOn()?geoFrozen(a,b):'';
// The gatekeeper country a new circuit between two cities must buy from (the dearer one if both are), or null.
function geoGateCc(a,b){if(!geoOn())return null;const A=geoCc(a),B=geoCc(b);if(!A||!B||A===B)return null;const ga=GEO_GATE[A]||0,gb=GEO_GATE[B]||0;return ga||gb?(ga>=gb?A:B):null;}
const geoWest=c=>HS_EU.includes(c)||GEO_WEST.includes(c);
const geoSanctioned=(a,b)=>{const A=geoCc(a),B=geoCc(b);return A!==B&&(GEO_SANCTIONED.includes(A)&&geoWest(B)||GEO_SANCTIONED.includes(B)&&geoWest(A));};
// Landlocked: only overland, only across a border, and the dearer end counts once.
const geoLocked=(a,b)=>{const A=geoCc(a),B=geoCc(b);return A!==B&&!isSub(a,b)&&(GEO_LOCKED.includes(A)||GEO_LOCKED.includes(B));};
// Nobody sells dark fiber that starts or ends in a gatekeeper country: the state owns the glass.
const geoDfNo=(a,b)=>geoOn()&&!!(GEO_GATE[geoCc(a)]||GEO_GATE[geoCc(b)]);
// Which contested waters a subsea pair lies in: 'scs', 'emed' or ''.
function geoWaters(a,b){const A=geoCc(a),B=geoCc(b);if(!A||!B||A===B)return '';if(GEO_EMED.includes(A)||GEO_EMED.includes(B))return 'emed';return GEO_SCS.includes(A)&&GEO_SCS.includes(B)?'scs':'';}
// Where a subsea link runs, in lon/lat: its cable's waypoints, or the sea route of your own cable.
// A branched cable's pair has no waypoints of its own: cablePair() joins its segments.
function geoPath(a,b,cid){if(cid){const p=cablePair(cid,a,b);if(p)return p.ll;}
  const r=typeof seaRoutes==='function'&&isSub(a,b)?seaRoutes(a,b)[0]:null;return r?r.pts:null;}
// Where a link you have runs: your own cable (or a route on your system) by the glass it was laid as, not a fresh sea route.
const geoLinkPath=l=>l.own&&l.sub&&Array.isArray(l.seaPath)?l.seaPath:geoPath(l.a,l.b,l.cable);
// Does a path pass through a box [lon0,lat0,lon1,lat1]? Segments are sampled, so a cable passing between two
// waypoints counts, and go the short way round, so one across the Pacific stays there (#661).
function geoThrough(pts,[x0,y0,x1,y1]){if(!pts)return false;for(let i=1;i<pts.length;i++){const [ax,ay]=pts[i-1],[bx,by]=pts[i],dx=seaLon(bx-ax),dy=by-ay,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/0.25));
  for(let k=0;k<=n;k++){const x=seaLon(ax+dx*k/n),y=ay+dy*k/n;if(x>=x0&&x<=x1&&y>=y0&&y<=y1)return true;}}return false;}
// Which contested waters a subsea link (or a planned cable) lies in, the Red Sea first: it waits longest.
function geoSea(a,b,cid,p=geoPath(a,b,cid)){return geoThrough(p,GEO_RED_BOX)?'red':geoWaters(a,b);}
// Extra days a repair ship waits for permits on a cut subsea link (added to the usual shallow-water permit). ref: the
// cut; on one segment of a branched cable, the Red Sea's wait is only for a segment that runs through it.
function geoPermitDays(l,ref){if(!geoOn()||!l||!l.sub)return 0;const g=ref&&geoSeg(ref),w=geoSea(l.a,l.b,l.cable,g&&g.ll||geoLinkPath(l)),r=w==='red'?GEO_RED_DAYS:w==='scs'?GEO_SCS_DAYS:w==='emed'?GEO_EMED_DAYS:null;return r?rint(r[0],r[1]-r[0]+1):0;}
// Extra days your own cable's survey and permits take there.
function geoSurveyDays(a,b){if(!geoOn())return 0;const w=geoSea(a,b);return w==='red'?leadDays(GEO_RED_SURVEY):w==='scs'?leadDays(GEO_SCS_SURVEY):w==='emed'?leadDays(GEO_EMED_SURVEY):0;}
function geoSeaNote(a,b){const n=geoSurveyDays(a,b);if(!n)return '';const w=geoSea(a,b);return `<p class="why">🗺️ ${w==='red'?tr('geopolitics.survey_red',{n}):w==='scs'?tr('geopolitics.survey_scs',{n}):tr('geopolitics.survey_emed',{n})}</p>`;}
// Why your own cable may not land at all: Washington says no to a new landing in a foreign adversary's country.
function geoOwnCabWhy(a,b){if(!geoOn())return '';const A=geoCc(a),B=geoCc(b);const foe=GEO_US.includes(A)&&GEO_FOE.includes(B)?B:GEO_US.includes(B)&&GEO_FOE.includes(A)?A:null;
  return foe?tr('geopolitics.own_cable_fcc',{country:ccName(foe)}):'';}
// What geopolitics adds to the price of a new wave between two cities (1 outside the mode).
function geoMult(a,b){if(!geoOn()||!CITY[a]||!CITY[b])return 1;const g=geoGateCc(a,b);return (g?GEO_GATE[g]:1)*(geoSanctioned(a,b)?GEO_SANCTION:1)*(geoLocked(a,b)?GEO_LOCKED_X:1);}
// Why, in one note for the link modal.
function geoWhy(a,b){if(!geoOn())return '';const r=[],g=geoGateCc(a,b);
  if(g)r.push(tr('geopolitics.gate_note',{country:esc(ccName(g)),m:GEO_GATE[g]}));
  if(geoSanctioned(a,b))r.push(tr('geopolitics.sanction_west_note',{m:GEO_SANCTION}));
  if(geoLocked(a,b)){const L=GEO_LOCKED.includes(geoCc(a))?geoCc(a):geoCc(b);r.push(tr('geopolitics.locked_note',{country:esc(ccName(L)),m:GEO_LOCKED_X}));}
  return r.join(' ');}
// A city's place in the world, for its panel: who guards the border, whether the plug gets pulled.
function geoCityNote(c){if(!geoOn()||!CITY[c])return '';const cc=CITY[c].cc,r=[],n=esc(ccName(cc));
  // Under Autarky nothing is bought from the gateway: isleNote() says what that leaves (#553).
  if(GEO_ONLY[cc])r.push(tr(GEO_ONLY[cc].city));if(GEO_GATE[cc]&&!isleOf(c))r.push(tr('geopolitics.city_gate',{country:n,m:GEO_GATE[cc]}),tr('geopolitics.city_gate_df'));
  if(cc==='IL')r.push(tr('geopolitics.city_il',{n:GEO_IL_NO.length}));
  // Named partners only: Israel's long list is summed up above, and an allow-list says it all already.
  const fz=new Set(GEO_FROZEN.filter(([x,y])=>x===cc||y===cc).map(([x,y])=>x===cc?y:x));if(cc==='IL')GEO_IL_NO.forEach(x=>fz.delete(x));else if(GEO_IL_NO.includes(cc))fz.add('IL');
  if(fz.size)r.push(tr('geopolitics.city_frozen',{list:[...fz].map(x=>esc(ccName(x))).sort().join(', ')}));
  if(GEO_SHUT.includes(cc))r.push(tr('geopolitics.city_shutdowns',{country:n}));
  return r.length?`<p class="why">🗺️ ${r.join(' ')}</p>`:'';}
/* World events the mode adds to the day's draw (fireEvent): shutdowns where you have a POP in a country that orders them,
   and more anchors in contested waters. Like every event, none before day 50 (F1). */
function geoEvents(){if(!geoOn())return [];const o=['baltic','redsea'];if(geoShutPops().length)o.push('geoshut','geoshut');if(geoStraitLinks().length)o.push('strait');if(geoHormuzLinks().length)o.push('hormuz');return o;}
const geoShutPops=()=>Object.keys(S.pops).filter(c=>c!==S.home&&GEO_SHUT.includes(geoCc(c))&&!(S.pops[c].down>S.day));
let GEO_TW=null;const geoTwCables=()=>GEO_TW||(GEO_TW=new Set(CABLE_PAIRS.filter(p=>geoCc(p.a)==='TW'||geoCc(p.b)==='TW').map(p=>p.cid)));
// Your own cable lands in Taiwan at an end, or a route on your system runs over a segment that does.
const geoOwnTw=l=>l.own&&l.sub&&!(l.ready>S.day)&&(sysUnits(l)?geoTwUnits(l).length>0:geoCc(l.a)==='TW'||geoCc(l.b)==='TW');
const geoStraitLinks=()=>S.links.filter(l=>(l.cable?geoTwCables().has(l.cable):geoOwnTw(l))&&!(l.cut>S.day));
function geoShutdown(){const ps=geoShutPops();if(!ps.length)return;const c=pick(ps),[lo,hi]=GEO_SHUT_DAYS,n=lo+Math.floor(Math.random()*(hi-lo+1)),until=S.day+n,country=ccName(CITY[c].cc);
  S.pops[c].down=Math.max(S.pops[c].down||0,until);addInc({type:'shutdown',ref:c,until,msg:tr('geopolitics.shutdown_inc',{city:CITY[c].name,country,n}),cost:0});hsSoloSoft(S.inc[S.inc.length-1]);
  toast(tr('geopolitics.shutdown_toast',{city:esc(CITY[c].name),country:esc(country),n}),'bad');sfx('alert');evRoute();}
/* On a branched cable, or a system of yours with more than one segment, a sea cut takes only the segments in the water
   at hand (seaCut(), 30-events.js); anything else goes by its trench, as before. These are the cut keys, and the working
   links they take down. */
function geoCutUnits(ls,unitsOf){const us=[...new Set(ls.flatMap(unitsOf))].filter(u=>S.links.some(l=>cutHits(l,u)&&!(l.cut>S.day)));
  return {us,hit:S.links.filter(l=>!(l.cut>S.day)&&us.some(u=>cutHits(l,u)))};}
// A segment by its cut key, {a,b,ll} (ends a city or a BU), a catalog cable's or one of your system's, or null.
const geoSeg=k=>{const g=CSEG.get(k);if(g)return g;const o=sysSeg(k);return o&&{a:o.g.a,b:o.g.b,ll:o.g.pts};};
// The segments of a link that f picks; a link with no segments (a flat cable, your plain cable) goes by its trench.
const geoSegsOr=(l,f)=>{const k=l.cable||sysUnits(l)?linkUnits(l):[],G=k.map(geoSeg);return G.length&&G.every(Boolean)?k.filter((x,i)=>f(G[i])):[l.trench||l.id];};
// In the Taiwan Strait: the segments that land in Taiwan.
const geoTwUnits=l=>geoSegsOr(l,g=>geoCc(g.a)==='TW'||geoCc(g.b)==='TW');
function geoStrait(){const {us,hit}=geoCutUnits(geoStraitLinks(),geoTwUnits);if(!hit.length)return;const dur=20+Math.floor(Math.random()*21);
  seaCut(us,dur,N_('geopolitics.strait_inc'));toast(tr('geopolitics.strait_toast',{n:hit.length,d:dur}),'bad');sfx('alert');evRoute();}
// Hormuz: everything you run through the Strait is cut at once, and the repair waits on Tehran.
const geoHormuzLinks=()=>S.links.filter(l=>l.sub&&!(l.cut>S.day)&&!(l.ready>S.day)&&geoThrough(geoLinkPath(l),GEO_HORMUZ_BOX));
function geoHormuz(){const {us,hit}=geoCutUnits(geoHormuzLinks(),l=>geoSegsOr(l,g=>geoThrough(g.ll,GEO_HORMUZ_BOX)));if(!hit.length)return;
  const [lo,hi]=GEO_HORMUZ_DAYS,dur=lo+Math.floor(Math.random()*(hi-lo+1));
  seaCut(us,dur,N_('geopolitics.hormuz_inc'));toast(tr('geopolitics.hormuz_toast',{n:hit.length,d:dur}),'bad');sfx('alert');evRoute();}
/* Cities nothing can ever link to (#553). Autarky buys no circuits, so a city that only takes bought ones stays alone:
   mainland China (its state carriers sell foreign networks waves, never glass, a trench or a landing) and, with
   Geopolitics, a gatekeeper country (the state owns the glass and lands every cable). A lone POP there still works.
   mods: the challenges to judge by (the title screen's), else the running game's. Gives 'cn', 'gate' or ''. */
function isleOf(c,mods){const on=mods?m=>mods.includes(m):modeOn;if(!on('autarky')||!CITY[c])return '';
  return CITY[c].cn?'cn':on('geopolitics')&&GEO_GATE[CITY[c].cc]?'gate':'';}
function isleWhy(c){const k=isleOf(c),C=CITY[c];return k==='cn'?tr('autarky.isle_cn',{city:C.name}):k==='gate'?tr('autarky.isle_gate',{city:C.name,country:ccName(C.cc)}):'';}
const isleWhyAB=(a,b)=>isleWhy(a)||isleWhy(b);
// For the city panel. With Lifeline a POP there never reaches home.
function isleNote(c){const w=isleWhy(c);return w?`<p class="why">${GAME_MOD_ICON.autarky} ${esc(w)}${modeOn('lifeline')?' '+tr('autarky.isle_lifeline'):''}</p>`:'';}
// An offer that joins such a city to another city can never be delivered; one for that city alone can.
const isleOffer=o=>{const cs=bCities(o);return cs.length>1&&cs.some(c=>isleOf(c));};
const islePrune=()=>{if(modeOn('autarky'))S.offers=S.offers.filter(o=>!isleOffer(o));};
