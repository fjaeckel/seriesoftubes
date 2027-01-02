/* ---------- Rival ISPs: three competitors on your map (the 'rivals' game modifier) ----------
   Off by default; a Normal game can start with it (GAME_MODS). Never in a Hyperscaler game, which has rival clouds
   (38-hyper-rivals.js) instead. Each game picks three rivals from the roster (RV_ROSTER, rvPick(): at least one of
   them able to go bust); when one goes bust, a new one from the rest of the roster enters some weeks later. Every roll
   is a hash of the game's seed S.rv.sd and what it is about (rvU), never Math.random, so a game always meets the same
   rivals and the same luck. The seed mixes the AS number with the home city and the network's name at the start (the
   suggested AS numbers come from a narrow range); saves from before it keep their AS number as the seed, and their luck.
   State, S.rv (null unless the modifier is on; made by rvNew() in beginGame, repaired by rvFix() in sanitize). A rival
   is named by its index w in S.rv.r (0–2); its personality is rvD(w), its roster entry.
   - sd the seed (above), ks [every roster key this game has met, oldest first: an entrant is never one of them].
   - r[w]: {k (the roster key), cash (dollars; only rivals that can go bust burn it), cities [city ids, its footprint,
     oldest first], n its customers (a few at the start; it grows by the deals it wins against you, your customers who
     leave in its cities, and a slow trickle of its own, quicker while its mood is high), lt customers you lost to it,
     bt contested customers you won against it, mood 0–100 (its confidence: up when it wins, down when you do), g the
     day it next tries for a new city, out 1 once bust, sb 1 once it raised its rescue round}.
   - of[offer id]: {w, bid (price per Gbps a month), d (the day it signs them)}, or {w:-1}: decided, no bid. Offers a
     rival sent you (o.rvW its index, o.rvK 'fu' fed up with it, 'dn' its outage's refugees, 'ex' orphans of a bust
     one you passed on) get no bid.
   - st: the stunt on, or null. {k:'war', w, reg, from, until, f (the cut), m (1 while you match)};
     {k:'dp', w, from, until, fee, ph 'ask' (answer by until) | 'off' (depeered until until)}; {k:'dn', w, reg, from, until}.
   - bust: a takeover offer, or null: {w, d (the day it went bust), n customers, price, until}.
   - sc: the orphans of a bust rival you passed on, still calling, or null: {w, n left, nx the day the next one calls}.
   - ne the day a new rival enters in a bust one's slot (0: none due; the scoreboard keeps three until the roster runs out).
   - nx the earliest day of the next stunt, fu of the next fed-up customer, pv of the next pivot (HashBrown);
     wn/pc (customer id: the term already warned about / decided at renewal).
   - Their networks, answers to your moves, momentum and the supply chain (38-rival-moves.js, documented there):
     r[w].l [links {a, b (city ids, a<b), k 'lit'|'df'|'sub', d the day it is lit, c 1 a copy of your route, o overreach}],
     r[w].lk (next link), sk (streak), dp; q (answers due), rx, ls, mc, cf (a carrier courted), ct, cx, fs (a fire sale),
     ctc (price cuts next to your POPs), hw (the supply squeeze), sh (a booked cable ship), dw (a desperate rival's stunt).
     The map draws rvPops(w) (x.cities: its POPs) and rvLinks(w) / rvNet() (its links by city pair, kind and day).
   - Who got where first and the race for new cities (38-rival-race.js, documented there): r[w].ad (the day each POP
     opened), r[w].bd (builds under way, announced), r[w].sl (its latest starts); bs (your broadband share per city).
   Read helpers for the interface: rvOn(), rvD(w), rvName(w), rvIcon(w), rvOf(o) the bid on an open offer or null,
   rvFit(o,x) {you, them, win, miss}, rvShare() [{w (-1 you), n, p}], rvTaunt(w), rvStunt() the stunt on or null,
   rvWarCost() what matching costs a month, rvDpCost() {fee, route}, rvBust() the takeover offer or null, rvAt(c),
   rvNote(o) the line under an offer (in bRisk()).
   Actions (90-actions/87-rival-isps.js): rvMatch {id}, rvWar {on}, rvDepeer {a:'pay'|'route'|'bluff'}, rvBuy, rvPass. */
/* The roster. n name (a pun, never translated), i icon, seed [first-choice cities] and home ('home' your city, 'near'
   the biggest other hub on your continent, or a continent), pace days between its tries at a new city (under the caps of
   38-rival-race.js), d0 cities at the start (its seed and the nearest big ones, within RV_NEAR km), km how far
   it reaches for the next city, str how much customers trust it, likes the kinds it is strongest with (and most of
   what a takeover brings), lat its strength against latency-bound deals, bid its price against yours, ag how keen it is
   to bid, dl extra days before it signs, n0 customers at the start (about what you have after a month or two), og the
   customers a year it signs by itself at mood 50 (a footprint is reach, not customers), bb its pull on home broadband
   subscribers in a city where it has a POP (38-rival-race.js), bp what its cheaper plans take off your broadband price there, cf
   the share of your price it offers a customer it courts, st its stunts, fed its
   customers get fed up and call you. Those with bust burn cash: cash at the start, base and city what they burn a
   month, arpu what a customer pays them, sb their one rescue round. Headlines: won (signs an offer you let wait), po (poaches at renewal), war,
   dn (its outage), fu (a fed-up customer), bust, sbh (the rescue round); taunt [worried, smug]. */
const RV_ROSTER={
 tk:{n:'Telekomedy',i:'🏛️',home:'home',pace:75,d0:3,km:700,str:0.72,likes:['dia','edu','sov','hft','sdwan','l2vpn','scrub'],bid:[1.0,1.15],ag:0.8,n0:6,og:3,bb:0.18,cf:0.9,st:['dp','dn'],
  won:[N_('rivals.won_tk_fax'),N_('rivals.won_tk_fired'),N_('rivals.won_tk_install')],po:[N_('rivals.po_tk_footnote'),N_('rivals.po_tk_lunch')],dn:[N_('rivals.dn_tk_pdf'),N_('rivals.dn_tk_status')],taunt:[N_('rivals.taunt_tk_0'),N_('rivals.taunt_tk_1')]},
 cs:{n:'Cheapskate Transit',i:'🛒',home:'near',pace:30,d0:3,km:1500,str:0.55,likes:['host','game','isp','provedor','stream'],bid:[0.62,0.78],ag:1.2,n0:3,og:6,bb:0.1,bp:0.06,cf:0.7,st:['war','dp','dn'],fed:1,
  won:[N_('rivals.won_cs_pinky'),N_('rivals.won_cs_upto'),N_('rivals.won_cs_coupon')],po:[N_('rivals.po_cs_half'),N_('rivals.po_cs_spreadsheet')],war:[N_('rivals.war_cs_sale'),N_('rivals.war_cs_oversub'),N_('rivals.war_cs_billboard')],
  dn:[N_('rivals.dn_cs_backup'),N_('rivals.dn_cs_phone')],fu:[N_('rivals.fu_cs_measured'),N_('rivals.fu_cs_ticket')],taunt:[N_('rivals.taunt_cs_0'),N_('rivals.taunt_cs_1')]},
 br:{n:'Burnrate Networks',i:'🔥',seed:['sjc'],home:'AM',pace:12,d0:3,km:5000,str:0.62,likes:['stream','gpu','ai','cgame','metav','esport'],bid:[0.7,0.85],ag:1.1,n0:2,og:7,bb:0.12,bp:0.04,cf:0.8,st:['war','dn'],
  bust:1,cash:2.5e7,base:1.15e6,city:6e4,arpu:1e4,sb:3e7,
  won:[N_('rivals.won_br_hoodie'),N_('rivals.won_br_kombucha'),N_('rivals.won_br_deck')],po:[N_('rivals.po_br_pingpong'),N_('rivals.po_br_lifetime')],war:[N_('rivals.war_br_free'),N_('rivals.war_br_growth')],
  dn:[N_('rivals.dn_br_friday'),N_('rivals.dn_br_ai')],bust:[N_('rivals.bust_br_ai')],sbh:N_('rivals.sb_br_vibes'),taunt:[N_('rivals.taunt_br_0'),N_('rivals.taunt_br_1')]},
 nn:{n:'Switzerlink',i:'🧀',seed:['zrh'],home:'EU',pace:40,d0:3,km:1200,str:0.66,likes:['host','edu','scrub','dia'],bid:[0.9,1.0],ag:0.7,n0:4,og:3,bb:0.1,cf:0.88,st:['dp','dn'],fed:1,
  won:[N_('rivals.won_nn_neutral'),N_('rivals.won_nn_ticket')],po:[N_('rivals.po_nn_abstain'),N_('rivals.po_nn_cheese')],dn:[N_('rivals.dn_nn_comment'),N_('rivals.dn_nn_both_sides')],
  fu:[N_('rivals.fu_nn_ticket')],taunt:[N_('rivals.taunt_nn_0'),N_('rivals.taunt_nn_1')]},
 hb:{n:'HashBrown Networks',i:'⛏️',home:'AS',pace:25,d0:3,km:3000,str:0.5,likes:['gpu','ai','host'],bid:[0.6,0.8],ag:1.0,n0:2,og:4,bb:0.05,cf:0.75,st:['war','dn'],
  bust:1,cash:2e7,base:9e5,city:5e4,arpu:8e3,sb:2e7,
  won:[N_('rivals.won_hb_token'),N_('rivals.won_hb_moon')],po:[N_('rivals.po_hb_airdrop'),N_('rivals.po_hb_nft')],war:[N_('rivals.war_hb_halving'),N_('rivals.war_hb_pump')],
  dn:[N_('rivals.dn_hb_heat'),N_('rivals.dn_hb_mining')],bust:[N_('rivals.bust_hb_rug')],sbh:N_('rivals.sb_hb_token'),taunt:[N_('rivals.taunt_hb_0'),N_('rivals.taunt_hb_1')]},
 gr:{n:'Grassroots Fiber Co-op',i:'🌱',home:'home',pace:90,d0:2,km:300,str:0.85,likes:['edu','dia','isp'],bid:[0.9,1.0],ag:0.6,dl:8,n0:3,og:2,bb:0.15,bp:0.02,cf:0.88,st:['dn'],
  won:[N_('rivals.won_gr_vote'),N_('rivals.won_gr_potluck')],po:[N_('rivals.po_gr_neighbour'),N_('rivals.po_gr_jam')],dn:[N_('rivals.dn_gr_goat'),N_('rivals.dn_gr_fair')],taunt:[N_('rivals.taunt_gr_0'),N_('rivals.taunt_gr_1')]},
 ob:{n:'Orbitrary Broadband',i:'🛰️',seed:['mia'],home:'AM',pace:8,d0:3,km:20000,str:0.5,lat:-0.3,likes:['dia','host','provedor'],bid:[0.8,0.95],ag:1.0,n0:1,og:5,bb:0.06,cf:0.85,st:['war','dn'],
  bust:1,cash:4e7,base:3e6,city:1e4,arpu:8e3,sb:3.5e7,
  won:[N_('rivals.won_ob_coverage'),N_('rivals.won_ob_dish')],po:[N_('rivals.po_ob_view'),N_('rivals.po_ob_ping')],war:[N_('rivals.war_ob_launch'),N_('rivals.war_ob_sky')],
  dn:[N_('rivals.dn_ob_storm'),N_('rivals.dn_ob_pigeon')],bust:[N_('rivals.bust_ob_deorbit')],sbh:N_('rivals.sb_ob_space'),taunt:[N_('rivals.taunt_ob_0'),N_('rivals.taunt_ob_1')]},
 bs:{n:'Bundlesaurus Cable',i:'🦕',seed:['phl'],home:'AM',pace:45,d0:3,km:1500,str:0.6,likes:['dia','stream','game'],bid:[0.75,0.9],ag:0.9,n0:5,og:3,bb:0.2,bp:0.03,cf:0.82,st:['war','dp','dn'],fed:1,
  bust:1,cash:3e7,base:2.2e6,city:4e4,arpu:1.2e4,sb:1.5e7,
  won:[N_('rivals.won_bs_landline'),N_('rivals.won_bs_channels')],po:[N_('rivals.po_bs_remote'),N_('rivals.po_bs_bundle')],war:[N_('rivals.war_bs_triple'),N_('rivals.war_bs_promo')],
  dn:[N_('rivals.dn_bs_squirrel'),N_('rivals.dn_bs_window')],fu:[N_('rivals.fu_bs_landline')],bust:[N_('rivals.bust_bs_cord')],sbh:N_('rivals.sb_bs_refi'),taunt:[N_('rivals.taunt_bs_0'),N_('rivals.taunt_bs_1')]},
};
const RV_KEYS=Object.keys(RV_ROSTER);
// RV_START: the day bids begin. RV_BID: the chance a rival in the city bids (times its keenness). RV_POACH(_WAR):
// happiness under which a customer renewing in a rival's city leaves for it (in a price war you ignore). RV_BUY: months
// of bills a takeover costs (nine: it pays back within the year if they stay, and they only land where you can serve them), for at most RV_BUY_MAX customers.
const RV_START=20,RV_BID=0.5,RV_WARN=30,RV_POACH=55,RV_POACH_WAR=80,RV_BUY=9,RV_BUY_MAX=30;
// Customer kinds rivals compete for: the everyday ones, not fiber, waves, events or capacity deals, nor the named
// networks that buy transit in a Wholesale game (net: they weigh you against their upstreams, 45-net-ledger.js).
const rvKind=t=>!!clKind(t)&&!BIZ_T[t].fiber&&!BIZ_T[t].net&&t!=='wwave';
// Shared headlines: a depeering threat and how it ends, a contested deal you win, HashBrown's quarterly pivot.
const RV_DP=[N_('rivals.dp_cat_videos'),N_('rivals.dp_ratio'),N_('rivals.dp_letter'),N_('rivals.dp_tier')];
const RV_DP_BLINK=[N_('rivals.dp_blink_intern'),N_('rivals.dp_blink_typo')];
const RV_DP_BACK=[N_('rivals.dp_back_hashtag'),N_('rivals.dp_back_golf'),N_('rivals.dp_back_forum')];
const RV_BEAT=[N_('rivals.beat_parking'),N_('rivals.beat_recount'),N_('rivals.beat_coffee'),N_('rivals.beat_reference'),N_('rivals.beat_references')],RV_BEAT_NOPOP=N_('rivals.beat_brochure');
const RV_PIVOT=[N_('rivals.pivot_ai'),N_('rivals.pivot_quantum'),N_('rivals.pivot_web3'),N_('rivals.pivot_metaverse'),N_('rivals.pivot_drones'),N_('rivals.pivot_fintech')];
// A new rival moves in; an orphan of a bust one calls.
const RV_ENTER=[N_('rivals.enter_challenger'),N_('rivals.enter_cage'),N_('rivals.enter_launch'),N_('rivals.enter_nicer')];
const RV_ORPHAN=[N_('rivals.orphan_hoodie'),N_('rivals.orphan_wifi'),N_('rivals.orphan_router')];
const BR_GROW=[N_('rivals.br_kombucha'),N_('rivals.br_mood_board'),N_('rivals.br_scooters')];
// Customers of a bust rival, when you buy them, are named the way startups are.
const RV_BUY_NAMES=['Synergy.io','Quantumly','Disruptr Labs','Hyperlooped','Blockchain Bakery','Pivot Twice Inc.','Metaverse Mattresses','Vibes as a Service','Unicorn Hatchery','Growth Hack Hostel','Seed Round Salads','Runway Rentals'];
// The game's seed: S.rv.sd once made (rvNew), the AS number for saves from before it (rvFix).
const rvSd=s=>s&&s.rv&&Number.isFinite(s.rv.sd)?s.rv.sd:hstr(((s&&s.asn)||0)+'|'+(s&&s.home)+'|'+(s&&s.name));
const rvH=(s,q)=>hstr(rvSd(s)+'|isp|'+q)%100000/100000;
const rvU=q=>rvH(S,q);
const rvMode=()=>modeOn('rivals')&&!hyper();
const rvOn=()=>rvMode()&&!!S.rv;
const rvD=w=>{const x=S&&S.rv&&S.rv.r[w];return x?RV_ROSTER[x.k]:null;};
const rvName=w=>{const D=rvD(w);return D?D.n:'';};
const rvIcon=w=>{const D=rvD(w);return D?D.i:'';};
const rvHead=(L,q,x)=>tr(L[Math.floor(rvU(q)*L.length)],x);
const rvLive=w=>{const x=S.rv&&S.rv.r[w];return !!x&&!x.out;};
const rvDo=(w,k)=>rvLive(w)&&rvD(w).st.includes(k);
// The rivals in a city (indexes).
const rvAt=c=>S.rv?S.rv.r.map((x,w)=>!x.out&&x.cities.includes(c)?w:-1).filter(w=>w>=0):[];
const rvStunt=()=>S.rv&&S.rv.st&&S.rv.st.from<=S.day?S.rv.st:null;
const rvDown=(w,reg)=>{const D=rvStunt();return !!D&&D.k==='dn'&&D.w===w&&D.reg===reg&&D.until>S.day;};
const rvWar=reg=>{const P=rvStunt();return P&&P.k==='war'&&P.reg===reg&&P.until>S.day?P:null;};
const rvIgnored=reg=>{const P=rvWar(reg);return !!P&&!P.m;};
const rvBust=()=>S.rv&&S.rv.bust&&S.rv.bust.until>S.day?S.rv.bust:null;
const rvTaunt=w=>{const x=S.rv&&S.rv.r[w];return x?tr(rvD(w).taunt[x.mood<50?0:1]):'';};
// Market share by revenue (home broadband included): you (w -1) and each rival still in business; n customers, v a month.
const rvArpu=x=>RV_ROSTER[x.k].arpu||1e4;
// Its broadband: its share of each city's market (rvBbSplit, 38-rival-race.js).
function rvBbRev(x){const D=RV_ROSTER[x.k];if(!D.bb||x.out)return 0;const w=S.rv.r.indexOf(x);let v=0;for(const c of x.cities){const e=rvBbSplit(c).r.find(y=>y.w===w);if(e)v+=e.p*eyeP(c)*EYE_RATE*arpuOf(c)*(1-accessCut(c));}return v;}
const rvRev=x=>x.out?0:x.n*rvArpu(x)+rvBbRev(x);
function rvShare(){const L=[{w:-1,n:S.biz.filter(clOn).length,v:Math.max(0,(R&&R.revMo)||0)}];if(S.rv)S.rv.r.forEach((x,w)=>{if(!x.out)L.push({w,n:x.n,v:rvRev(x)});});
  const t=L.reduce((a,x)=>a+x.v,0);return L.map(x=>({...x,p:t>0?x.v/t:1/L.length}));}
/* Home broadband (the eyeballs of 30-compute.js and the day tick): where rivals have a POP in one of your broadband cities,
   your subscribers there are capped at your share of the market (rvBbShare, which moves slowly: 38-rival-race.js) and
   their cheap plans pull your price down (bp). A price war on the continent takes subscribers too if you ignore it, or
   price if you match. While a rival has depeered you, your subscribers in the cities you share reach its network the
   long way: part of them are not served. Worked out once a day: {cap, arpu, sf} per city, nothing when the modifier is off. */
const RVBB={S:null,d:-1,m:null};
function rvBbMap(){if(!rvOn())return null;if(RVBB.S===S&&RVBB.d===S.day)return RVBB.m;const m={},P=rvStunt(),dp=P&&P.k==='dp'&&P.ph==='off'&&!P.rt&&P.until>S.day?new Set(rvMine(P.w)):null;
  for(const c in S.pops){if(!S.pops[c].bb)continue;let cap=rvBbShare(c),arpu=1;for(const w of rvAt(c))arpu*=1-(rvD(w).bp||0);
    const W=rvWar(CITY[c].reg);if(W){if(W.m)arpu*=1-W.f/2;else cap*=1-W.f/3;}
    if(cap<1||arpu<1||dp&&dp.has(c))m[c]={cap:Math.max(RV_BB_MIN,cap),arpu,sf:dp&&dp.has(c)?RV_DP_SF:1};}
  Object.assign(RVBB,{S,d:S.day,m});return m;}
const rvBbDirty=()=>{RVBB.S=null;},rvBb=c=>{const m=rvBbMap(),e=m&&m[c];return e||null;};
const rvBbCap=c=>{const e=rvBb(c);return e?e.cap:1;},rvBbArpu=c=>{const e=rvBb(c);return e?e.arpu:1;},rvBbSf=c=>{const e=rvBb(c);return e?e.sf:1;};

/* Three rivals for this network: one that can go bust (the takeover is the big moment), two more of the rest. */
function rvPick(s){const bu=RV_KEYS.filter(k=>RV_ROSTER[k].bust),first=bu[Math.floor(rvH(s,'pick0')*bu.length)];
  const rest=RV_KEYS.filter(k=>k!==first).sort((a,b)=>rvH(s,'pick|'+a)-rvH(s,'pick|'+b)||(a<b?-1:1));return [first,...rest.slice(0,2)].sort((a,b)=>RV_KEYS.indexOf(a)-RV_KEYS.indexOf(b));}
/* Footprints: from the rival's seed city, each new city the one scoring best: big, and near what it has already
   (a satellite operator barely minds the distance). Home rivals stay on your continent while it has cities. */
const rvByP=(a,b)=>(CITY[b].P||0)-(CITY[a].P||0)||(a<b?-1:1);
function rvSeed(s,D){const reg=CITY[s.home].reg;for(const c of D.seed||[])if(OFFC.includes(c))return c;if(D.home==='home')return s.home;
  const r=D.home==='near'?reg:D.home,L=OFFC.filter(c=>CITY[c].reg===r&&c!==s.home).sort(rvByP);return L[0]||s.home;}
// The city it would go for next (its footprint and builds left out): big and near what it has, more so on a continent
// where you are (it races you for it); one of yours counts for less (you were there first) unless it earns you a lot.
// At the start only within RV_NEAR km of its seed.
const RV_NEAR=1500;
function rvGrow(s,x,start){const D=RV_ROSTER[x.k],home=CITY[s.home]?CITY[s.home].reg:'EU',have=new Set(x.cities.concat((x.bd||[]).map(b=>b.c)));let cand=OFFC.filter(c=>!have.has(c));
  if(start)cand=cand.filter(c=>kmBetween(c,x.cities[0])<=RV_NEAR);
  if(D.home==='home'){const mine=cand.filter(c=>CITY[c].reg===home);if(mine.length)cand=mine;}if(!cand.length)return null;
  const yr=new Set(s===S&&S.pops?Object.keys(S.pops).map(c=>CITY[c].reg):[]);
  let best=null,bv=-1;for(const c of cand){let dm=Infinity;for(const h of x.cities){const k=kmBetween(c,h);if(k<dm)dm=k;}
    const v=(CITY[c].P||50)/(1+dm/(start?RV_NEAR:D.km))*(0.85+0.3*rvH(s,'grow|'+x.k+'|'+c))*(s===S&&S.pops?S.pops[c]?0.5*(1+Math.min(2,rvCityInc(c)/40000)):yr.has(CITY[c].reg)?2:1:1);if(v>bv){bv=v;best=c;}}
  return best;}
function rvMake(s,k){const D=RV_ROSTER[k],d=s.day||0,c0=rvSeed(s,D),x={k,cash:D.bust?Math.round(D.cash*(0.9+0.2*rvH(s,'cash0|'+k))):0,cities:[c0],ad:{[c0]:d},bd:[],sl:[],n:D.n0,lt:0,bt:0,mood:50,g:d+Math.round(D.pace*(0.5+rvH(s,'g0|'+k))),sk:0,lk:d+Math.round(RV_NET[k].lp*(0.5+rvH(s,'lk0|'+k)))};
  for(let c;x.cities.length<D.d0&&(c=rvGrow(s,x,1));){x.cities.push(c);x.ad[c]=d;}return rvTree(x,d);}
function rvNew(s){const d=s.day||0,sd=rvSd(s),t={...s,rv:{sd}},ks=rvPick(t);
  return {sd,ks,r:ks.map(k=>rvMake(t,k)),of:{},st:null,bust:null,sc:null,ne:0,nx:d+150+Math.floor(rvH(t,'nx0')*60),fu:d+90+Math.floor(rvH(t,'fu0')*40),pv:d+91,wn:{},pc:{},
    q:[],rx:d+30,ls:d,mc:0,cx:d+60,ct:{},ctc:{},cf:null,fs:null,hw:null,sh:null,pn:0,mx:d+RV_LATE,ob:null,bk:null,bs:{},ya:s.pops&&s.pops[s.home]?{[s.home]:d}:{}};}

/* Bids. A rival with the offer's city (either end) in its footprint may bid, decided once per offer. You win at your own
   price when you fit better: a POP there, the requirements met, happy customers on that continent, against how much
   customers trust the rival (more for the kinds it likes, more in a price war you ignore). Otherwise, match its price. */
// offerCustomer(): a circuit's missing path is not held against you, as it is not once signed.
function rvYou(o){const pop=bHas(o)?1:0,req=reqOk(offerCustomer(o))?1:0,reg=CITY[o.city].reg,miss=[];let t=0,k=0,g=0;
  for(const b of S.biz)if(b.mood!==undefined&&CITY[b.city]&&CITY[b.city].reg===reg){t+=b.mood;k++;}const m=k?t/k/100:0.75;
  for(const l of S.links)if((l.a===o.city||l.b===o.city)&&!(l.ready>S.day))g++;
  if(!pop)miss.push(tr('rivals.miss_pop'));if(!req)miss.push(tr('rivals.miss_reqs'));if(m<0.6)miss.push(tr('rivals.miss_happy'));
  return {v:0.4*pop+0.2*req+0.25*m+Math.min(0.15,0.05*g),miss};}
// A rival's own weight in a city: its POP there and its lit glass into it.
function rvHere(w,c){const x=S.rv.r[w];if(!x||x.out)return 0;let g=0;for(const L of x.l)if((L.a===c||L.b===c)&&L.d<=S.day)g++;return (x.cities.includes(c)?0.05:0)+Math.min(0.12,0.04*g);}
const rvQ=o=>o.type+'|'+o.city+'|'+(o.city2||'')+'|'+o.name;
function rvFit(o,x){const Y=rvYou(o),D=rvD(x.w),P=rvWar(CITY[o.city].reg),lat=BIZ_T[o.type].lat||(o.reqs||[]).includes('lat')?D.lat||0:0;
  // Its trust, the kinds it likes, its POP and glass there, how much cheaper it is, its swagger, and who was there first.
  const gap=x.bid>0&&o.rate>0?clamp(1-x.bid/o.rate,-0.3,0.5)*0.5:0,form=rvForm(S.rv.r[x.w])===1?0.05:0;
  const them=Math.max(0,D.str+(D.likes.includes(o.type)?0.12:0)+lat+rvHere(x.w,o.city)+gap+form+RV_INC_FIT*rvEdgeO(x.w,o))*(0.85+0.3*rvU('fit|'+rvQ(o)))+(P&&P.w===x.w&&!P.m?0.1:0);
  return {you:Y.v,them,win:Y.v>=them,miss:Y.miss};}
// Fiber offers (a wave or a pair on your glass) are contested only by rivals with glass of their own on that route.
const rvFibO=o=>!!o.link&&o.city2&&(BIZ_T[o.type].fiber||o.type==='wwave');
// Who may bid on an everyday offer: the rivals with a POP at either end, and a satellite operator anywhere (its coverage).
const rvBidders=o=>[...new Set(bCities(o).flatMap(rvAt).concat([0,1,2].filter(w=>rvLive(w)&&rvNet0(S.rv.r[w]).sat)))];
function rvBid(o){const V=S.rv;if(own(V.of,o.id))return V.of[o.id];let x={w:-1};const q=rvQ(o),fib=rvFibO(o);
  if((rvKind(o.type)||fib)&&!o.ref&&o.rvW===undefined&&S.day>=RV_START){const reg=CITY[o.city].reg,ws=(fib?rvRoute(o.city,o.city2):rvBidders(o)).filter(w=>!rvDown(w,reg)).sort();
    if(ws.length){const wt=w=>rvD(w).str*rvD(w).ag,t=ws.reduce((a,w)=>a+wt(w),0);let u=rvU('who|'+q)*t,w=ws[ws.length-1];for(const v of ws){u-=wt(v);if(u<0){w=v;break;}}
      const D=rvD(w),ct=bCities(o).some(c=>V.ctc[c]>S.day);if(rvU('bid|'+q)<RV_BID*D.ag*(fib?1.6:ct?1.6:1)*(fib?1:rvIncBid(w,o)*(bCities(o).some(c=>rvAt(c).includes(w))?1:0.5))){const P=rvWar(reg),cut=(P&&P.w===w?1-P.f:1)*(ct?0.92:1)*(rvForm(V.r[w])===1?0.95:1);
        x={w,bid:Math.max(1,Math.round(o.rate*(D.bid[0]+(D.bid[1]-D.bid[0])*rvU('price|'+q))*cut)),d:Math.min(o.exp-1,S.day+10+(D.dl||0)+Math.floor(rvU('d|'+q)*14))};}}}
  V.of[o.id]=x;return x;}
const rvOf=o=>{const x=S.rv&&S.rv.of[o.id];return x&&x.w>=0&&S.rv.r[x.w]?x:null;};
// The line under an offer: who bid, and whether you fit better (sign at your price) or must match (a button).
function rvNote(o){if(!rvOn()||!S.offers.includes(o))return '';
  if(o.rvW!==undefined&&rvD(o.rvW)){const v={rival:esc(rvName(o.rvW))};return `<div class="meta">${rvIcon(o.rvW)} ${o.rvK==='dn'?tr('rivals.from_outage',v):o.rvK==='ex'?tr('rivals.from_bust',v):tr('rivals.from_fedup',v)}</div>`;}
  const x=rvOf(o);if(!x)return '';const F=rvFit(o,x),v={rival:esc(rvName(x.w)),price:fmt$(rvBill(o,x.bid)),date:dateStr(x.d)};
  let h=`<div class="meta">⚔️ ${tr('rivals.bid_line',v)}</div>`;
  if(F.win)return h+`<div class="meta">✅ ${tr('rivals.you_fit_by',v)}</div>`;
  if(x.bid>=o.rate)return h+`<div class="meta">🤷 ${tr('rivals.pricier',v)}</div>`;
  return h+`<div class="why">${tr('rivals.they_fit',{...v,list:esc(F.miss.join(', ')||tr('rivals.miss_trust'))})}</div>`+(bHas(o)?`<div class="btns">${btn(tr('rivals.match',v),'rvMatch',{id:o.id},'sm')}</div>`:'');}
const rvBill=(o,rate)=>BIZ_T[o.type].fiber?rate:o.bw*rate;
// The rival courting a customer at renewal: the one waging a price war there, or one in its city, seeded on the customer.
function rvFor(b){const L=b.link&&(BIZ_T[b.type].fiber||RV_FIB.includes(b.type))?S.links.find(l=>l.id===b.link):null;
  if(L){const ws=rvRoute(L.a,L.b).filter(rvLive);return ws.length?ws[Math.floor(rvU('ren|'+b.name)*ws.length)]:-1;}
  const P=rvWar(CITY[b.city].reg),ws=[...new Set(bCities(b).flatMap(rvAt))].sort();if(P&&ws.includes(P.w))return P.w;
  return ws.length?ws[Math.floor(rvU('ren|'+b.name)*ws.length)]:-1;}
// What matching the price war costs a month: its cut of what your customers on that continent pay.
function rvWarCost(){const P=rvStunt();if(!P||P.k!=='war'||!P.m)return 0;let c=0;for(const b of S.biz)if(CITY[b.city]&&CITY[b.city].reg===P.reg)c+=bizMo(b)*P.f;return Math.round(c);}
// Your POPs in a rival's footprint, and the customers there (who notice a depeering).
const rvMine=w=>Object.keys(S.pops).filter(c=>popUp(c)&&bizCity(c)&&rvAt(c).includes(w)).sort();
const rvNear=w=>{const cs=new Set(rvMine(w));return S.biz.filter(b=>bCities(b).some(c=>cs.has(c)));};
// A depeering: the fee it asks, and what rerouting through transit costs instead.
function rvDpCost(){const D=rvStunt();return D&&D.k==='dp'?{fee:D.fee,route:D.rc||Math.round(D.fee*0.4/1000)*1000}:null;}
/* What a depeering puts at stake: a month of what you earn in the cities you share with it (customers and broadband).
   The fee is a sane slice of that (RV_DP_FEE, at most a fifth of a month's revenue); rerouting through transit costs
   less (RV_DP_RT) and keeps everyone served, a little slower; called and real, part of your subscribers there are
   not served (RV_DP_SF) and your customers there sulk (RV_DP_MOOD) until it comes back. */
const RV_DP_FEE=0.3,RV_DP_RT=0.12,RV_DP_SF=0.7,RV_DP_MOOD=[60,85];
function rvStake(w){const cs=new Set(rvMine(w));let v=0;for(const b of S.biz)if(bCities(b).some(c=>cs.has(c)))v+=bizMo(b);
  for(const c of cs)if(S.pops[c].bb&&R&&R.cityEye)v+=(R.cityEye[c]||0)*EYE_RATE*arpuOf(c)*(1-accessCut(c));return v;}

/* Renewals (hooked into clDay, 75-customer-lifecycle.js). Thirty days before a term ends, a rival in the customer's city
   may court it: the more so the stronger and cheaper the rival (its pull, rvPull) and the less happy the customer.
   The warning names how happy it must be by the end: two days before, under that it goes (RV_TAKE, rvLeft). One that
   stays renews at the price the rivals allow (rvReprice): the route's price for a carrier on a route a rival has lit,
   the war's cut in a price war you ignore, its own price again once that is over. */
function rvPull(b,w){const D=rvD(w),x=S.rv.r[w],reg=CITY[b.city].reg,P=rvWar(reg);
  return D.str*0.5+(1-(D.bid[0]+D.bid[1])/2)*1.2+(P&&P.w===w&&!P.m?0.3:0)+(rvForm(x)===1?0.1:0)+rvHere(w,b.city)+RV_INC_PULL*rvEdgeO(w,b);}
// The happiness that keeps a customer courted with roll u (none of it does when u is under the pull of a delighted one).
function rvKeep(b,w,u){const p=rvPull(b,w);return p>0?clamp(Math.ceil((110-100*u/p)/5)*5,0,100):0;}
// A rival's discount on a customer, against the price it had before any: f 1 takes it back off. Applied once, never compounded.
function rvReprice(b,f){const base=b.rate/(b.rvc||1);f=clamp(f,RV_FLOOR,1);if(f>=0.98){b.rate=Math.max(1,Math.round(base));delete b.rvc;}else{b.rate=Math.max(1,Math.round(base*f));b.rvc=Math.round(f*1000)/1000;}}
function rvRenew(d){if(!rvOn())return;const V=S.rv,ids=new Set(S.biz.map(b=>b.id));for(const f of ['wn','pc'])for(const k of Object.keys(V[f]))if(!ids.has(k))delete V[f][k];
  for(const b of S.biz.slice()){if(!clOn(b)||!b.te||b.hag)continue;const te=b.te;if(!(te>d)||te-d>RV_WARN)continue;const w=rvFor(b);
    // No rival left to court it: a discount a rival forced ends at renewal.
    if(w<0){if(b.rvc&&te-d<=2&&V.pc[b.id]!==te){V.pc[b.id]=te;rvReprice(b,1);}continue;}const reg=CITY[b.city].reg,v={rival:esc(rvName(w)),name:esc(b.name)};
    const u=rvU('pq|'+b.id+'|'+te),keep=rvKeep(b,w,u),was=V.wn[b.id]===te;
    if(V.wn[b.id]!==te&&keep>b.mood&&keep>0){V.wn[b.id]=te;toast(`⚔️ ${tr('rivals.courting',{...v,date:dateStr(te),p:keep})}`,'warn',[{l:tr('common.show_me'),act:'custGo',args:{id:b.id}}]);}
    if(te-d<=2&&V.pc[b.id]!==te){V.pc[b.id]=te;const x=V.r[w];
      if(was&&b.mood<keep){rvTake(w,b,'cheap');toast(`${rvIcon(w)} ${rvHead(rvD(w).po,'poach|'+b.name+'|'+te,{name:esc(b.name)})}`,'bad');sfx('err');}
      else{const P=rvWar(reg),fib=RV_FIB.includes(b.type)&&b.link,l=fib?S.links.find(y=>y.id===b.link):null;
        const f=P&&!P.m&&P.w===w?1-P.f:l?rvRtF(l.a,l.b,b.type==='mwave'?cmWP(b.g):'w400'):1,r0=b.rate;rvReprice(b,f);
        if(P&&!P.m&&P.w===w&&b.rate<r0)toast(tr('rivals.renewed_cheaper',{...v,p:pct(P.f)}),'warn');
        if(V.wn[b.id]===te){x.bt++;rvHurt(w,b);x.mood=Math.max(0,x.mood-4);rvSk(w,false);}}}}}

// A customer of yours who leaves (unhappy, cancelled after outages, priced out at renewal) may sign with a rival in its
// city: RV_LEFT of the everyday ones do, the rest go to the long tail. One a rival took (rvTake: poached at renewal,
// courted away mid-term) always does, whatever its kind. The one place a customer lost to a rival is counted.
// Called from clGone (75-customer-lifecycle.js) and the outage cancellation in dayTick.
const RV_LEFT=0.4;let RV_TAKE=-1;
function rvLeft(b){if(!rvOn()||!clOn(b)||!CITY[b.city])return;const take=RV_TAKE>=0;if(!take&&!rvKind(b.type))return;const w=take?RV_TAKE:rvFor(b);if(w<0||!rvLive(w))return;
  if(!take&&rvU('left|'+b.id)>=RV_LEFT)return;const x=S.rv.r[w];x.lt++;x.n++;x.mood=Math.min(100,x.mood+2);if(take)rvGain(w);}
function rvTake(w,b,why){RV_TAKE=w;try{clGone(b,why);}finally{RV_TAKE=-1;}const x=S.rv.r[w];if(x){x.mood=Math.min(100,x.mood+2);rvSk(w,true);}}

/* A day: footprints grow (and builds open), the startups burn cash, bids are lost, stunts come and go, fed-up customers call. */
function rvDay(d){if(!rvMode())return;if(!S.rv)S.rv=rvNew(S);const V=S.rv;
  V.r.forEach((x,w)=>{if(x.out)return;const D=RV_ROSTER[x.k];
    // Its own trickle of customers: og a year at mood 50, twice that at 100, half at 0; more with every link it has lit.
    // Each one is a little win of its own (a streak can come from customers it finds without you).
    if(rvU('og|'+x.k+'|'+d)<D.og*(0.5+x.mood/100)*(1+rvLive1(x)/20)/365){x.n++;rvSk(w,true);}
    // Its next city: a build, announced, under the caps of 38-rival-race.js (it tries again at its pace if they say no).
    if(d<x.g)return;x.g=d+Math.max(3,Math.round(D.pace*(0.7+0.6*rvU('g|'+x.k+'|'+d))));if(rvCanN(x,d,1))rvStart(d,w,rvGrow(S,x));});
  V.r.forEach((x,w)=>rvBurn(d,w));
  // HashBrown pivots every five to eight months (pn: pivots so far; the first is its first).
  if(d>=V.pv){V.pv=d+150+Math.floor(rvU('pvn|'+d)*90);const w=V.r.findIndex(x=>x.k==='hb'&&!x.out);if(w>=0){toast(`⛏️ ${V.pn?rvHead(RV_PIVOT,'pv|'+d,{}):tr('rivals.pivot_first')}`,'');V.pn=(V.pn||0)+1;}}
  // Offers: a bid on each new one; past its day, the rival signs them (not while it is down there).
  const ids=new Set(S.offers.map(o=>o.id));for(const k of Object.keys(V.of))if(!ids.has(k))delete V.of[k];
  for(const o of S.offers.slice()){const x=rvBid(o);if(x.w<0||d<x.d||!rvLive(x.w)||rvDown(x.w,CITY[o.city].reg))continue;
    S.offers=S.offers.filter(y=>y!==o);delete V.of[o.id];const R1=V.r[x.w];R1.lt++;R1.n++;R1.mood=Math.min(100,R1.mood+5);rvSk(x.w,true);rvGain(x.w);
    toast(`${rvIcon(x.w)} ${rvHead(rvD(x.w).won,'won|'+rvQ(o),{name:esc(o.name)})}`,'bad');}
  rvRaceDay(d);rvStuntDay(d);rvMovesDay(d);
  // A rival's customers get fed up: one calls you, in a city where you both are.
  if(d>=V.fu){V.fu=d+45+Math.floor(rvU('fu|'+d)*40);const ws=[0,1,2].filter(w=>rvLive(w)&&rvD(w).fed&&rvMine(w).length);
    if(ws.length&&S.offers.length-boomN()<8){const w=ws[Math.floor(rvU('fw|'+d)*ws.length)],cs=rvMine(w),c=cs[Math.floor(rvU('fc|'+d)*cs.length)],o=rvOffer(c,'fu|'+d,d+20);
      if(o){o.rvW=w;o.rvK='fu';S.offers.push(o);toast(`${rvIcon(w)} ${rvHead(rvD(w).fu,'fh|'+d,{name:esc(o.name),city:CITY[c].name})}`,'good',[{l:tr('common.deals'),act:'leftTab',args:{t:'deals'}}]);}}}
  // A takeover offer lapses: its customers scatter. Those you passed on call you now and then; a new rival moves in.
  if(V.bust&&V.bust.until<=d)rvBustEnd(false);
  rvOrphan(d);rvEnter(d);}
// An offer a rival sends your way (fed up with it, or its outage): an everyday kind, the smallest size, today's price.
function rvOffer(c,q,exp){const ts=['dia','host','game','isp','stream'].filter(t=>(BIZ_T[t].lv||1)<=lvl()),t=ts[Math.floor(rvU('ot|'+q)*ts.length)],T=BIZ_T[t];
  const list=(T.names||BIZ_N).filter(n=>!S.usedNames.includes(n));if(!list.length)return null;const name=list[Math.floor(rvU('on|'+q)*list.length)];useName(name);
  return {id:uid(),city:c,city2:null,name,type:t,bw:(T.opts||[1])[0],rate:Math.round((CITY[c].au?T.rate*AU_ARPU:T.rate)*mkt()),mk:mkt(),reqs:[],exp};}

/* The rivals that can go bust burn cash. Left alone, one lasts about RV_LIFE months on what it raised (its starting cash
   and its one rescue round): K a month. Competition decides the rest: every city of its footprint where you have a POP
   costs it RV_OV more (it must market against you there), a price war it wages costs it K more while it lasts, every
   contested customer it loses to you RV_HIT months of K (wasted marketing, a sales team that missed its number), every
   one it wins from you RV_GAIN of a month back. A strong, expanding player bankrupts it in two to three years; a turtle may
   never. Each raises one rescue round when nearly broke; at zero it goes bust and its customers are yours to buy (one
   takeover at a time). */
const RV_LIFE=84,RV_OV=0.15,RV_HIT=2,RV_GAIN=0.5;
const rvK=x=>{const D=RV_ROSTER[x.k];return D.bust?(D.cash+D.sb)/RV_LIFE:0;};
function rvHurt(w){const x=S.rv&&S.rv.r[w];if(x&&!x.out)x.cash-=rvK(x)*RV_HIT;}
function rvGain(w){const x=S.rv&&S.rv.r[w];if(x&&!x.out)x.cash+=rvK(x)*RV_GAIN;}
// What it burns a month.
function rvBurnMo(w){const x=S.rv.r[w],P=rvStunt();return rvK(x)*(1+RV_OV*rvMine(w).length+(P&&P.k==='war'&&P.w===w?1:0));}
function rvBurn(d,w){const V=S.rv,x=V.r[w],D=RV_ROSTER[x.k];if(!D.bust||x.out)return;
  x.cash-=rvBurnMo(w)/monLen(d);
  if(!x.sb&&x.cash<5e6){x.sb=1;const b=Math.round(D.sb*(0.8+0.4*rvU('sb|'+x.k))/1e6)*1e6;x.cash+=b;toast(`${D.i} ${tr(D.sbh,{cash:fmt$(b)})}`,'');}
  if(x.cash>=0||V.bust)return;x.out=1;x.cash=0;rvGone(w);if(V.st&&V.st.w===w)rvStuntEnd(d);for(const k of Object.keys(V.of))if(V.of[k].w===w)V.of[k]={w:-1};
  // The list is fixed now: the same customers on the day it is offered and the day it is bought.
  const B={w,d,n:0,price:0,until:d+30},L=rvBustList(B,Math.min(RV_BUY_MAX,Math.max(3,x.n)));B.n=L.length;B.price=Math.round(RV_BUY*L.reduce((a,b)=>a+bizMo(b),0)/1000)*1000;
  B.L=L.map(b=>({id:b.id,c:b.city,t:b.type,bw:b.bw,name:b.name,rate:b.rate}));
  if(!B.n){V.bust=B;rvBustEnd(false,true);return;}V.bust=B;
  toast(`${D.i} ${rvHead(D.bust,'bust|'+x.k,{n:B.n})}<br>${tr('rivals.takeover_offer',{rival:esc(D.n),price:fmt$(B.price),mo:fmt$(B.price/RV_BUY),date:dateStr(B.until)})}`,'goal',
    [{l:tr('rivals.buy',{price:fmt$(B.price)}),act:'rvBuy',args:{}},{l:tr('rivals.pass'),act:'rvPass',args:{}}]);sfx('coin');}
// A rival gone (bust, or merged into another): what it had going stops with it, so nothing is pinned on its successor.
function rvGone(w){const V=S.rv;if(V.hw&&V.hw.w===w)V.hw=null;if(V.sh&&V.sh.w===w)V.sh=null;if(V.cf&&V.cf.w===w)V.cf=null;if(V.fs&&V.fs.w===w)V.fs=null;
  V.q=V.q.filter(q=>q.w!==w);if(V.dw===w)delete V.dw;rvBbDirty();RVE.S=null;}
const rvLinkMo=x=>x.l.length*rvNet0(x).lm;
// The customers a takeover brings, made once when it is offered (B.L): its own mix, mostly the kinds it likes and the
// rest everyday deals, of every size, at 80% of today's price (they are used to free months), and only in your POPs
// that serve their customers well (where the rival was, if any of them). Only simple one-city deals: nothing with
// circuits, sites or orbits.
const rvBuyKind=t=>{const T=BIZ_T[t];return !!T&&rvKind(t)&&T.rate>0&&!T.l2&&!T.nni&&!T.orbit&&!T.br&&(T.lv||1)<=lvl();};
const rvBuyAt=()=>Object.keys(S.pops).filter(c=>popUp(c)&&bizCity(c)&&(!R||!R.cityDem||sfOf(R,c)>=0.9)).sort();
function rvBustList(B,n){if(Array.isArray(B.L))return B.L.filter(y=>S.pops[y.c]&&popUp(y.c)).map(y=>rvBuyOne(y.id,y.c,y.t,y.bw,y.name,y.rate));
  const x=S.rv.r[B.w],pops=rvBuyAt(),both=pops.filter(c=>x.cities.includes(c)),at=both.length?both:pops,out=[];
  if(!at.length)return out;const D=RV_ROSTER[x.k],every=['dia','host','game','isp','stream'],likes=D.likes.filter(rvBuyKind),ts=[...likes,...likes,...every.filter(t=>rvBuyKind(t)&&!likes.includes(t))];
  if(!ts.length)return out;const used=new Set(S.usedNames),names=RV_BUY_NAMES.flatMap(b=>[b,b+' II',b+' III',b+' IV']).filter(m=>!used.has(m));
  for(let i=0;i<n&&names.length;i++){const q=B.d+'|'+i,c=at[Math.floor(rvU('bc|'+q)*at.length)],t=ts[Math.floor(rvU('bt|'+q)*ts.length)],T=BIZ_T[t],op=T.opts||[1],name=names.splice(Math.floor(rvU('bn|'+q)*names.length),1)[0];
    // Sizes: mostly the smaller ones, now and then the biggest (u² leans low).
    const bw=op[Math.min(op.length-1,Math.floor(rvU('bs|'+q)**2*op.length))];
    out.push(rvBuyOne(uid(),c,t,bw,name,Math.round((CITY[c].au?T.rate*AU_ARPU:T.rate)*mkt()*0.8)));}
  return out;}
const rvBuyOne=(id,city,type,bw,name,rate)=>({id,city,city2:null,reqs:[],latMax:null,route:'normal',name,type,bw,rate,mood:80,since:S.day,sites:null,slots:0});
// What buying costs today: the price, less the share of the bills of any that no longer have a POP of yours to land in.
function rvBustNow(B){const L=rvBustList(B,B.n),all=Array.isArray(B.L)?B.L.reduce((a,y)=>a+(BIZ_T[y.t]&&BIZ_T[y.t].fiber?y.rate:y.bw*y.rate),0):0,mo=L.reduce((a,b)=>a+bizMo(b),0);
  return {L,price:all>0&&L.length<B.L.length?Math.round(B.price*mo/all/1000)*1000:B.price};}
// A takeover decided: bought (the customers are yours), or passed on or lapsed (most scatter to the long tail, a few go
// to the other rivals, and a handful call you over the next weeks). Either way a new rival moves in some weeks later.
const RV_SCATTER=0.15,RV_ORPHANS=4;
function rvBustEnd(bought,quiet){const V=S.rv,B=V.bust,x=V.r[B.w];V.bust=null;
  if(!bought){const live=[0,1,2].filter(rvLive);for(const w of live)V.r[w].n+=Math.round(x.n*RV_SCATTER/live.length);
    const k=Math.min(RV_ORPHANS,Math.round(x.n*0.2));if(k&&!quiet)V.sc={w:B.w,n:k,nx:S.day+5+Math.floor(rvU('sc0|'+B.d)*7)};
    if(!quiet)toast(tr('rivals.takeover_scattered',{rival:esc(RV_ROSTER[x.k].n)}),'');}
  x.n=0;x.cities=[];x.l=[];x.bd=[];x.ad={};rvGone(B.w);}
// An orphan of a bust rival calls: an offer at today's price, in one of your POPs (where the rival was, if any).
function rvOrphan(d){const V=S.rv,C=V.sc;if(!C||d<C.nx)return;if(!(C.n>0)||!V.r[C.w]||!V.r[C.w].out){V.sc=null;return;}C.nx=d+6+Math.floor(rvU('scn|'+d)*8);
  const x=V.r[C.w],pops=Object.keys(S.pops).filter(c=>popUp(c)&&bizCity(c)).sort(),both=pops.filter(c=>rvRoots(x).includes(c)),at=both.length?both:pops;if(!at.length||S.offers.length-boomN()>=10)return;
  const c=at[Math.floor(rvU('scc|'+d)*at.length)],o=rvOffer(c,'sc|'+d,d+20);C.n--;if(!C.n)V.sc=null;if(!o)return;o.rvW=C.w;o.rvK='ex';S.offers.push(o);
  toast(`${RV_ROSTER[x.k].i} ${rvHead(RV_ORPHAN,'sch|'+d,{name:esc(o.name),rival:esc(RV_ROSTER[x.k].n),city:CITY[c].name})}`,'good',[{l:tr('common.deals'),act:'leftTab',args:{t:'deals'}}]);}
// Where a bust rival was: its footprint is gone (x.cities empty), so its seed city stands in.
const rvRoots=x=>[rvSeed(S,RV_ROSTER[x.k])];
// A new rival enters in a bust one's slot, four to eight weeks after its customers were decided, from the part of the
// roster this game has not met. It starts small, on its own home turf.
function rvEnter(d){const V=S.rv,w=[0,1,2].find(w=>V.r[w].out&&!(V.bust&&V.bust.w===w)&&!(V.sc&&V.sc.w===w));
  const left=RV_KEYS.filter(k=>!V.ks.includes(k));if(w===undefined||!left.length){V.ne=0;return;}
  if(!V.ne){V.ne=d+28+Math.floor(rvU('ne|'+d)*28);return;}if(d<V.ne)return;V.ne=0;
  const k=left.sort((a,b)=>rvU('ent|'+a)-rvU('ent|'+b)||(a<b?-1:1))[0],old=RV_ROSTER[V.r[w].k],x=rvMake(S,k);V.ks.push(k);V.r[w]=x;
  for(const o of S.offers)if(o.rvW===w){delete o.rvW;delete o.rvK;}
  const D=RV_ROSTER[k];toast(`${D.i} ${rvHead(RV_ENTER,'eh|'+k,{rival:esc(D.n),old:esc(old.n),city:CITY[x.cities[0]].name,n:x.n})}`,'warn',[{l:tr('rivals_ui.board'),act:'rvOpen',args:{}}]);}

/* Stunts: one at a time, now and then once you have a few customers, by rivals that do them: a price war, a depeering
   threat, or an outage (its customers call you). */
function rvStuntDay(d){const V=S.rv,P=V.st;
  if(P){if(P.k==='war'&&P.m)S.cash-=rvWarCost()/monLen(d);
    if(P.k==='dp'&&P.ph==='off'){const cap=RV_DP_MOOD[P.rt?1:0];for(const b of rvNear(P.w))if(b.mood!==undefined)b.mood=Math.min(b.mood,cap);}
    if(P.until<=d){if(P.k==='dp'&&P.ph==='ask')rvCall(d);else rvStuntEnd(d);}return;}
  if(d<V.nx||S.biz.length<3)return;const dw=V.dw;delete V.dw;const u=rvU('st|'+d),pickW=(k,q)=>{const ws=[0,1,2].filter(w=>rvDo(w,k)&&rvMine(w).length);return ws.includes(dw)?dw:ws.length?ws[Math.floor(rvU(q+'|'+d)*ws.length)]:-1;};
  if(u<0.4||dw!==undefined&&rvDo(dw,'war')){if(rvWarStart(d,pickW('war','sw')))return;}
  else if(u<0.7){const w=pickW('dp','dw'),near=w<0?[]:rvNear(w);
    if(near.length){const st=rvStake(w),k=v=>Math.max(5000,Math.round(v/1000)*1000),fee=k(clamp(st*RV_DP_FEE,15000,Math.max(15000,0.2*((R&&R.revMo)||0)))),until=d+7;
      V.st={k:'dp',w,from:d,until,fee,rc:Math.min(fee-5000,k(st*RV_DP_RT)),ph:'ask'};rvBbDirty();const C=rvDpCost();
      toast(`🔌 ${rvHead(RV_DP,'dh|'+d,{rival:esc(rvName(w)),fee:fmt$(fee),date:dateStr(until)})}<br>${tr('rivals.dp_choice',{cost:fmt$(C.route),date:dateStr(until)})}`,'warn',
        [{l:tr('rivals.dp_pay',{fee:fmt$(fee)}),act:'rvDepeer',args:{a:'pay'}},{l:tr('rivals.dp_route',{cost:fmt$(C.route)}),act:'rvDepeer',args:{a:'route'}},{l:tr('rivals.dp_bluff'),act:'rvDepeer',args:{a:'bluff'}}]);return;}}
  else{const w=pickW('dn','ow');if(w>=0){const mine=rvMine(w),reg=CITY[mine[Math.floor(rvU('or|'+d)*mine.length)]].reg,until=d+2+Math.floor(rvU('ou|'+d)*3);
    V.st={k:'dn',w,reg,from:d,until};const cs=mine.filter(c=>CITY[c].reg===reg),n=2+(rvU('on|'+d)<0.5?1:0);let k=0;
    for(let i=0;i<n&&S.offers.length-boomN()<10;i++){const o=rvOffer(cs[Math.floor(rvU('oc|'+d+'|'+i)*cs.length)],'dn|'+d+'|'+i,d+10);if(!o)break;o.rvW=w;o.rvK='dn';S.offers.push(o);k++;}
    toast(`${rvIcon(w)} ${rvHead(rvD(w).dn,'dnh|'+d,{reg:REG[reg]})}${k?'<br>'+trn('rivals.refugees',k,{date:dateStr(d+10)}):''}`,k?'goal':'',k?[{l:tr('common.deals'),act:'leftTab',args:{t:'deals'}}]:[]);if(k)sfx('coin');return;}}
  V.nx=d+7;}// nothing fit today: try again in a week
// A price war by w on the continent where most of your customers in its footprint are (false: nowhere to wage it).
function rvWarStart(d,w){const V=S.rv,regs=w<0||!rvDo(w,'war')?[]:[...new Set(S.biz.filter(b=>rvAt(b.city).includes(w)).map(b=>CITY[b.city].reg))].sort();if(!regs.length||V.st)return false;
  const reg=regs[Math.floor(rvU('sr|'+d)*regs.length)],f=Math.round((0.15+0.1*rvU('sf|'+d))*100)/100,until=d+40+Math.floor(rvU('su|'+d)*30);V.st={k:'war',w,reg,from:d,until,f,m:0};rvBbDirty();
  toast(`📉 ${rvHead(rvD(w).war,'wh|'+d,{reg:REG[reg],p:pct(f)})}<br>${tr('rivals.war_choice',{reg:REG[reg],p:pct(f),date:dateStr(until)})}`,'warn',[{l:tr('rivals.match_war'),act:'rvWar',args:{on:1}}]);return true;}
function rvStuntEnd(d){const V=S.rv,P=V.st;V.st=null;rvBbDirty();V.nx=d+70+Math.floor(rvU('nx|'+d)*70);if(!P)return;const v={rival:esc(rvName(P.w)),reg:REG[P.reg]||''};
  if(P.k==='war')toast(rvHead(RV_WAR_OVER,'wo|'+P.from,v),'good');
  else if(P.k==='dp'&&P.ph==='off'){V.r[P.w].mood=Math.max(0,V.r[P.w].mood-10);toast(`🔌 ${rvHead(RV_DP_BACK,'db|'+d,v)}`,'good');}}
// Its bluff called (or the deadline passed unanswered): it blinks, or it really depeers for a while.
function rvCall(d){const P=S.rv.st,v={rival:esc(rvName(P.w))};rvBbDirty();
  if(rvU('blink|'+P.from)<0.4){S.rv.r[P.w].mood=Math.max(0,S.rv.r[P.w].mood-8);toast(`🔌 ${rvHead(RV_DP_BLINK,'bl|'+P.from,v)}`,'good');rvStuntEnd(d);return;}
  P.ph='off';P.until=d+10+Math.floor(rvU('off|'+P.from)*7);toast(`🔌 ${tr('rivals.dp_off',v)}`,'bad');}

/* Saves: the state as it should be, from whatever came in. Unknown rival keys are replaced from this game's pick. */
function rvFix(s){const on=s.mode==='normal'&&s.charter!=='hyper'&&!!s.rules&&Array.isArray(s.rules.mods)&&s.rules.mods.includes('rivals');
  // A rival's discount on a customer (rvReprice): only with the modifier on, and a sane share.
  for(const b of s.biz){if(b.rvc===undefined)continue;const f=+b.rvc;if(on&&Number.isFinite(f)&&f>=RV_FLOOR&&f<1)b.rvc=f;else delete b.rvc;}
  for(const o of s.offers){if(o.rvW!==undefined&&!(on&&Number.isInteger(o.rvW)&&o.rvW>=0&&o.rvW<3&&['fu','dn','ex'].includes(o.rvK))){delete o.rvW;delete o.rvK;}else if(o.rvW===undefined)delete o.rvK;}
  if(!on){s.rv=null;return;}const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v),V=obj(s.rv)?s.rv:null;if(!V||!Array.isArray(V.r)||V.r.length!==3){s.rv=rvNew(s);return;}
  const day=Math.max(0,Math.floor(+s.day||0)),n=(v,dv)=>Number.isFinite(+v)?+v:dv,I=(v,dv=0)=>Math.round(n(v,dv)),w=v=>clamp(I(v,-1),-1,2);
  const keys=[],spare=rvPick(s).concat(RV_KEYS);for(const x of V.r){const k=obj(x)&&own(RV_ROSTER,x.k)&&!keys.includes(x.k)?x.k:null;keys.push(k);}
  for(let i=0;i<3;i++)if(!keys[i])keys[i]=spare.find(k=>!keys.includes(k));
  const r=V.r.map((x0,i)=>{const k=keys[i],D=RV_ROSTER[k];if(!obj(x0)||x0.k!==k)return rvMake(s,k);const x=x0;
    const cs=[...new Set((Array.isArray(x.cities)?x.cities:[]).filter(c=>typeof c==='string'&&OFFC.includes(c)))];
    const o={k,cash:clamp(n(x.cash,D.cash||0),-1e12,1e13),cities:cs,n:Math.max(0,I(x.n,D.n0)),lt:Math.max(0,I(x.lt)),bt:Math.max(0,I(x.bt)),mood:clamp(n(x.mood,50),0,100),g:I(x.g,day+D.pace)};
    if(x.out&&(D.bust||x.mg)){o.out=1;if(x.mg)o.mg=1;}if(x.sb)o.sb=1;if(!o.out&&!o.cities.length)o.cities=[rvSeed(s,D)];rvFixNet(x,o,day);rvFixRace(x,o,day);if(o.out)o.l=[];return o;});
  // The seed: saves from before it rolled on the AS number alone, which this keeps. Every key met, the current three included.
  const sd=Number.isFinite(V.sd)?clamp(Math.floor(V.sd),0,1e10):Math.max(0,Math.floor(+s.asn||0)),ks=[];
  for(const k of (Array.isArray(V.ks)?V.ks:[]).concat(r.map(x=>x.k)))if(own(RV_ROSTER,k)&&!ks.includes(k))ks.push(k);
  const offs=new Set(s.offers.map(o=>o.id)),biz=new Set(s.biz.map(b=>b.id)),R={sd,ks,r,of:{},st:null,bust:null,sc:null,ne:Math.max(0,I(V.ne)),nx:I(V.nx,day+90),fu:I(V.fu,day+60),pv:I(V.pv,day+91),wn:{},pc:{}};
  if(obj(V.of))for(const k of Object.keys(V.of).slice(0,200)){const x=V.of[k];if(!offs.has(k)||!obj(x))continue;const v=w(x.w);R.of[k]=v<0?{w:-1}:{w:v,bid:Math.max(1,I(x.bid,1)),d:I(x.d,day)};}
  for(const f of ['wn','pc'])if(obj(V[f]))for(const k of Object.keys(V[f]).slice(0,2000))if(biz.has(k))R[f][k]=I(V[f][k]);
  const P=V.st;if(obj(P)){const v=w(P.w),b={w:v,from:I(P.from,day),until:I(P.until,day)};
    if(v>=0&&P.k==='war'&&own(REG,P.reg))R.st={k:'war',...b,reg:P.reg,f:clamp(n(P.f,0.2),0.05,0.5),m:P.m?1:0};
    else if(v>=0&&P.k==='dp'){R.st={k:'dp',...b,fee:Math.max(1000,I(P.fee,15000)),ph:P.ph==='off'?'off':'ask'};if(Number.isFinite(+P.rc)&&+P.rc>0)R.st.rc=I(P.rc);if(P.rt&&R.st.ph==='off')R.st.rt=1;}
    else if(v>=0&&P.k==='dn'&&own(REG,P.reg))R.st={k:'dn',...b,reg:P.reg};}
  const B=V.bust,bw=obj(B)?w(B.w):-1;if(bw>=0&&r[bw].out){R.bust={w:bw,d:I(B.d,day),n:clamp(I(B.n),0,RV_BUY_MAX),price:Math.max(0,I(B.price)),until:I(B.until,day)};
    // Its customers, fixed when it was offered (older saves made them again from the day it went bust).
    if(Array.isArray(B.L)){const ok=y=>obj(y)&&typeof y.id==='string'&&OFFC.includes(y.c)&&own(BIZ_T,y.t)&&rvKind(y.t)&&typeof y.name==='string'&&y.name.length<80;
      R.bust.L=B.L.filter(ok).slice(0,RV_BUY_MAX).map(y=>({id:y.id,c:y.c,t:y.t,bw:Math.max(0.1,n(y.bw,1)),name:y.name,rate:Math.max(1,I(y.rate,1))}));R.bust.n=R.bust.L.length;}}
  const C=V.sc,cw=obj(C)?w(C.w):-1;if(cw>=0&&r[cw].out&&I(C.n)>0)R.sc={w:cw,n:Math.min(RV_ORPHANS,I(C.n)),nx:I(C.nx,day)};
  rvFixMoves(V,R,s,day);rvFixBs(V,R,s,!V.r.some(x=>x&&x.ad));s.rv=R;}
