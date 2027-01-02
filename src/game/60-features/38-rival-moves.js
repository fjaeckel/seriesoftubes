/* ---------- Rival ISPs, part two: networks of their own, copycats, answers to your moves, momentum, the supply chain ----------
   The rivals (38-rival-isps.js) build: POPs (their footprint, x.cities) and links between them, and they copy the routes
   you make money on. A rival's parallel glass on a route lowers what that route sells for (offers, renewals, the
   capacity market, capacity deals) and how much buyers want from you there, and the rivals court your carriers on it.
   Your moves get answers a few days later; a winning streak makes a rival cocky (it builds faster and overreaches), a
   losing one desperate (a price war, a depeering threat, a fire sale of its fiber). They also compete for the same
   scarce hardware and ships. Everything here rolls on rvU (hash of the game's seed), never Math.random.
   State, all in S.rv (defaults in rvNew/rvMake, repaired in rvFix), documented at the top of 38-rival-isps.js:
   - r[w].l [links {a, b (city ids, a<b), k 'lit' leased waves | 'df' its own fiber | 'sub' subsea, d the day it is
     lit (in the future while it is being built), c 1 a copy of your route, o the day an overreach catches up with it}],
     r[w].lk the day it builds its next link, r[w].sk its streak (+ wins in a row, - losses), r[w].dp the day it may
     next get desperate, r[w].nc [routes (a|b) it sold you in a fire sale: it never copies them], r[w].mg 1 once it
     merged into another rival (out, like a bust one).
   - q [reactions due {k 'pop'|'fib'|'hw'|'slot'|'court'|'war', w, d (the day it answers), c | a,b | id}], rx the
     earliest day of the next answer, ls the day your moves were last looked at, mc price cuts you made lately.
   - cf a carrier of yours a rival is courting mid-term, or null: {id, w, f (the share of its price the rival offers),
     until}; ct[customer id]: the term already courted. cx the earliest day of the next courting.
   - fs a fire sale of a rival's fiber, or null: {w, a, b, km, price (with a POP at the far end if you have none),
     until}. ctc[city]: the day a rival's price cut next to your new POP ends.
   - ob a rival's offer to buy some of your customers, or null: {w, ids [customer ids], price, until}. mx the earliest
     day of the next late-game beat (a merger, or such an offer), mgn 1 once two rivals merged (once a game).
   - hw the supply squeeze, or null: {k 'opt'|'rt'|'build', w, until, mul, ph 'c' cornered | 's' its surplus on sale,
     res 1 once you reserved your allocation}. sh a cable ship a rival has booked, or null: {id, w, until}.
   For the map (read only, cheap): rvPops(w) its POP city ids; rvLinks(w) its links [{a, b, k, d, live, c}]; rvNet()
   every live rival's links [{w, key (roster key), a, b, k, live, c}]; rvRoute(a,b) the rivals with lit glass between a
   and b. Pricing: rvRtF(a,b,p) the price factor on a route (1 none), rvDemF(a,b) the demand factor; rvHwMul(k),
   rvLead() and rvShipHeld(id) for the supply chain (nothing when the game has no market, nor ships when they are on a
   timer). */
// Each rival's building habits: lp days between links, cp the chance it copies one of your routes when it builds, k the
// kind of glass it lays on land (built in a player's lead time, rvLinkDays in 38-rival-race.js), lm what a link costs it a month (only the ones that can go bust
// pay), km how far it reaches for a link of its own.
const RV_NET={tk:{lp:70,cp:0.35,k:'df',lm:1.2e4,km:900},cs:{lp:30,cp:0.9,k:'lit',lm:5e3,km:1500},br:{lp:20,cp:0.7,k:'df',lm:2e4,km:2500},
 nn:{lp:55,cp:0.45,k:'df',lm:1e4,km:1200},hb:{lp:40,cp:0.55,k:'lit',lm:6e3,km:2500},gr:{lp:45,cp:0.3,k:'df',lm:8e3,km:500},
 ob:{lp:160,cp:0.15,k:'lit',lm:5e3,km:20000,sat:1},bs:{lp:50,cp:0.5,k:'df',lm:1.2e4,km:1200}};
// RV_COPY: what a route must earn you a month, for RV_PROVEN days, before rivals copy it; a copy lights no sooner than
// RV_HONEY days (six to twelve months) after your own glass there did. More than one copy only on a route that earns
// RV_COPY times RV_MORE. RV_CUT_*: what one rival's parallel glass takes off the price there (leased waves only touch
// the smaller products); RV_FLOOR: the most they can take. RV_LMAX: links a rival keeps (its oldest own ones retire first).
const RV_COPY=3000,RV_PROVEN=120,RV_HONEY=180,RV_MORE=[1,3,8],RV_CUT_DF=0.16,RV_CUT_LIT=0.1,RV_FLOOR=0.5,RV_LMAX=64,RV_COCKY=4,RV_DESP=-4;
const RV_FIB=['wwave','mwave','capw'];
// Headlines. Copycats announce and light up; a rival moves in next to your new POP; courts your carrier; cocky,
// overreaching and desperate rivals; fire sales; the supply chain.
const RV_ANN=[N_('rivals.ann_napkin'),N_('rivals.ann_coincidence'),N_('rivals.ann_inspired'),N_('rivals.ann_parallel')];
const RV_ANN_CS=[N_('rivals.ann_cs_upto'),N_('rivals.ann_cs_tape')];
const RV_LIT=[N_('rivals.lit_cheaper'),N_('rivals.lit_ribbon'),N_('rivals.lit_brochure')];
const RV_NEXT=[N_('rivals.next_door_wifi'),N_('rivals.next_door_sugar'),N_('rivals.next_door_banner'),N_('rivals.next_door_balloon')];
const RV_COURT=[N_('rivals.court_fruit'),N_('rivals.court_golf'),N_('rivals.court_deck')];
const RV_CF_H=[N_('rivals.cf_dinner'),N_('rivals.cf_spreadsheet'),N_('rivals.cf_latency')];
const RV_CF_GONE=[N_('rivals.cf_gone_fee'),N_('rivals.cf_gone_cake'),N_('rivals.cf_gone_card')];
const RV_COCKY_H=[N_('rivals.cocky_jet'),N_('rivals.cocky_keynote'),N_('rivals.cocky_billboard')];
const RV_TRIP=[N_('rivals.trip_empty'),N_('rivals.trip_wrong_city'),N_('rivals.trip_echo')];
const RV_DESP_H=[N_('rivals.desp_sale'),N_('rivals.desp_garage'),N_('rivals.desp_everything')];
const RV_DESP_NO=[N_('rivals.desp_war_room'),N_('rivals.desp_coupons'),N_('rivals.desp_all_hands')];
const RV_RETIRE=[N_('rivals.retire_copy_quiet'),N_('rivals.retire_copy_dust')];
const RV_MERGE=[N_('rivals.merge_synergy'),N_('rivals.merge_logo'),N_('rivals.merge_wedding')];
const RV_SELL=[N_('rivals.sell_ask_portfolio'),N_('rivals.sell_ask_cheque'),N_('rivals.sell_ask_coffee')];
const RV_HW={opt:[N_('rivals.hw_opt_coasters'),N_('rivals.hw_opt_ballpit'),N_('rivals.hw_opt_hoard')],rt:[N_('rivals.hw_rt_waitlist'),N_('rivals.hw_rt_pallets'),N_('rivals.hw_rt_shelf')],
 build:[N_('rivals.hw_build_crews'),N_('rivals.hw_build_ducts'),N_('rivals.hw_build_reels')]};
const RV_WHAT={opt:N_('rivals.what_opt'),rt:N_('rivals.what_rt'),build:N_('rivals.what_build')};
const RV_SURPLUS=[N_('rivals.surplus_shrink'),N_('rivals.surplus_ebuy'),N_('rivals.surplus_garage')];
const RV_SHIP=[N_('rivals.ship_party'),N_('rivals.ship_selfie'),N_('rivals.ship_vanity')];
const RV_SLOT=[N_('rivals.slot_beach'),N_('rivals.slot_towel'),N_('rivals.slot_permit')];
const rvNet0=x=>RV_NET[x.k]||RV_NET.tk;
const rvEk=(a,b)=>a<b?a+'|'+b:b+'|'+a;
const rvLive1=x=>{let n=0;for(const L of x.l)if(L.d<=S.day)n++;return n;};
const rvForm=x=>!x||x.out?0:x.sk>=RV_COCKY?1:x.sk<=RV_DESP||x.mood<=12?-1:0;
// A link of a rival's: the kind it lays between those two cities.
const rvKindAt=(x,a,b)=>isSub(a,b)?'sub':rvNet0(x).k;
function rvLinkAdd(x,a,b,k,d,c){if(a===b||x.l.some(L=>L.a===(a<b?a:b)&&L.b===(a<b?b:a)))return null;const L={a:a<b?a:b,b:a<b?b:a,k,d};if(c)L.c=1;x.l.push(L);
  // Over its limit it retires its oldest own link; a copy of yours only when it has nothing else, and with a headline.
  if(x.l.length>RV_LMAX){let i=x.l.findIndex(y=>!y.c);if(i<0)i=0;const o=x.l.splice(i,1)[0],w=S&&S.rv?S.rv.r.indexOf(x):-1;
    if(o.c&&w>=0&&o.d<=S.day)toast(`${rvIcon(w)} ${rvHead(RV_RETIRE,'rt|'+w+'|'+o.a+o.b,{rival:esc(rvName(w)),a:CITY[o.a].name,b:CITY[o.b].name})}`,'good');}
  return L;}
// A footprint as links: each city to the nearest one it already had (Orbitrary has the sky instead).
function rvTree(x,d){x.l=[];if(rvNet0(x).sat)return x;for(let i=1;i<x.cities.length;i++){const c=x.cities[i];let best=null,bk=Infinity;
  for(let j=0;j<i;j++){const k=kmBetween(c,x.cities[j]);if(k<bk){bk=k;best=x.cities[j];}}if(best&&bk<=Math.max(rvNet0(x).km,1500))rvLinkAdd(x,c,best,rvKindAt(x,c,best),d);}return x;}
// Read helpers (the map, the scoreboard).
const rvPops=w=>{const x=S.rv&&S.rv.r[w];return x&&!x.out?x.cities.slice():[];};
const rvLinks=w=>{const x=S.rv&&S.rv.r[w];return x&&!x.out?x.l.map(L=>({a:L.a,b:L.b,k:L.k,d:L.d,live:L.d<=S.day,c:!!L.c})):[];};
const rvNet=()=>rvOn()?S.rv.r.flatMap((x,w)=>x.out?[]:x.l.map(L=>({w,key:x.k,a:L.a,b:L.b,k:L.k,live:L.d<=S.day,c:!!L.c}))):[];
/* The routes rivals light, once a day (and again when a link is added): per route the rivals' fiber and leased waves,
   Cheapskate's share, and whether your own glass there is the fast kind (straight or hollow core), which keeps the
   latency buyers. */
const RVE={S:null,d:-1,n:-1,m:null,f:null};
function rvEdges(){if(!rvOn())return null;const V=S.rv;let n=S.links.length;for(const x of V.r)n+=x.out?0:x.l.length*1000;
  if(RVE.S===S&&RVE.d===S.day&&RVE.n===n)return RVE.m;const m=new Map(),f=new Set();
  V.r.forEach((x,w)=>{if(x.out)return;for(const L of x.l){if(L.d>S.day)continue;const k=L.a+'|'+L.b;let e=m.get(k);if(!e)m.set(k,e={df:0,lit:0,cs:0,ws:[]});
    e[L.k==='lit'?'lit':'df']++;if(x.k==='cs')e.cs++;if(!e.ws.includes(w))e.ws.push(w);}});
  for(const l of S.links)if(l.kind==='df'&&(l.straight||l.hc))f.add(edgeKey(l));
  Object.assign(RVE,{S,d:S.day,n,m,f});return m;}
const rvRoute=(a,b)=>{const m=rvEdges(),e=m&&m.get(rvEk(a,b));return e?e.ws.slice():[];};
// The price factor on a route: 1 without rivals there. The big waves (800G, 1.6T) are harder to copy, and your fast
// glass keeps half the latency buyers.
function rvRtF(a,b,p){const m=rvEdges();if(!m)return 1;const k=rvEk(a,b),e=m.get(k);if(!e)return 1;const big=p==='w800'?0.5:p==='w1600'?0.25:1;
  let c=(RV_CUT_DF*e.df+(big<1?0:RV_CUT_LIT*e.lit))*big+0.04*e.cs;if(RVE.f.has(k))c*=0.5;return Math.max(RV_FLOOR,1-c);}
function rvDemF(a,b){const m=rvEdges();if(!m)return 1;const e=m.get(rvEk(a,b));return e?1/(1+0.3*(e.df+0.7*e.lit)):1;}
// New wave and fiber-pair buyers on your route (70-customers-and-events.js) come as often as the rivals there leave them.
const rvDemOk=l=>{const f=rvDemF(l.a,l.b);return f>=1||rvU('dm|'+l.id+'|'+S.day)<f;};
/* What you earn on each route you hold fiber on, a month: its carriers' bills, plus an IRU's up-front spread over two
   years, the day its oldest carrier signed, and the day your glass there lit. What copycats look at. */
function rvYours(){const ids=new Map(),out=new Map();for(const l of S.links)if(l.kind==='df')ids.set(l.id,l);
  for(const b of S.biz){const l=b.link&&ids.get(b.link);if(!l||capPend(b))continue;const k=edgeKey(l);let e=out.get(k);if(!e)out.set(k,e={a:l.a<l.b?l.a:l.b,b:l.a<l.b?l.b:l.a,inc:0,since:S.day,lit:l.ready||0});
    e.inc+=bizMo(b)+(b.type==='dfpair'?dfLeaseMo(l.km)*0.9:0);e.since=Math.min(e.since,b.since||0);e.lit=Math.min(e.lit,l.ready||0);}
  return out;}
// The honeymoon of a route of yours: the earliest day a copy of it may light (six to twelve months after yours did).
function rvHoney(a,b){let lit=Infinity;for(const l of S.links)if(l.kind==='df'&&edgeKey(l)===rvEk(a,b))lit=Math.min(lit,l.ready||0);
  return lit===Infinity?0:lit+RV_HONEY+Math.floor(rvU('hm|'+rvEk(a,b))*RV_HONEY);}
// How many rivals have (or are building) glass on a route, and whether a route earns enough for one more copy.
const rvCopies=(a,b)=>{const k=rvEk(a,b);let n=0;for(const x of S.rv.r)if(!x.out&&x.l.some(L=>L.a+'|'+L.b===k))n++;return n;};
const rvRoom=(a,b,inc)=>{const n=rvCopies(a,b);return n<RV_MORE.length&&inc>=RV_COPY*RV_MORE[n];};
// What a city earns you a month (expansion follows the money): customers there, and broadband.
function rvCityInc(c){let v=0;for(const b of S.biz||[])if(b.city===c||b.city2===c)v+=bizMo(b);const p=S.pops&&S.pops[c];
  return v+(p&&p.bb?Math.max(20000,R&&R.cityEye?(R.cityEye[c]||0)*EYE_RATE*arpuOf(c)*(1-accessCut(c)):0):0);}
// A streak: wins in a row make a rival cocky, losses desperate.
function rvSk(w,win){const x=S.rv&&S.rv.r[w];if(!x||x.out)return;const was=rvForm(x);x.sk=clamp(win?(x.sk<0?1:x.sk+1):(x.sk>0?-1:x.sk-1),-8,8);
  if(rvForm(x)===1&&was!==1)toast(`${rvIcon(w)} ${rvHead(RV_COCKY_H,'ck|'+S.day+'|'+w,{rival:esc(rvName(w))})}`,'warn');}
/* A rival builds its next link: a copy of one of your best routes (more likely the more it earns, if this rival copies),
   or its own: the newest city of its footprint without glass, to the nearest one it has. A cocky rival builds sooner
   and sometimes overreaches (a link it cannot fill: some months later it stumbles and may sell it off). */
function rvBuild(d,w){const V=S.rv,x=V.r[w],N=rvNet0(x),form=rvForm(x);
  x.lk=d+Math.max(5,Math.round(N.lp*(form===1?0.55:1)*(0.7+0.6*rvU('lk|'+w+'|'+d))));
  // Only proven income: a route that has paid you RV_COPY a month for RV_PROVEN days, not one it sold you, room for one more.
  const have=new Set(x.l.map(L=>L.a+'|'+L.b)),nc=x.nc||[],mine=N.sat?[]:[...rvYours().values()].filter(e=>e.inc>=RV_COPY&&e.since<=d-RV_PROVEN&&!have.has(e.a+'|'+e.b)&&!nc.includes(e.a+'|'+e.b)&&rvRoom(e.a,e.b,e.inc)).sort((p,q)=>q.inc-p.inc||(p.a<q.a?-1:1));
  let L=null;
  if(mine.length&&rvU('cp|'+w+'|'+d)<N.cp*(form===1?1.4:form<0?0.6:1)){const t=mine.reduce((a,e)=>a+e.inc,0);let u=rvU('cw|'+w+'|'+d)*t,e=mine[0];for(const y of mine){u-=y.inc;if(u<0){e=y;break;}}
    L=rvCopy(d,w,e.a,e.b);}
  else{const linked=new Set(x.l.flatMap(L=>[L.a,L.b]));const c=x.cities.slice().reverse().find(c=>!linked.has(c)&&x.cities.length>1);
    let a=null,b=null;if(c&&!N.sat){let bk=Infinity;for(const y of x.cities)if(y!==c){const k=kmBetween(c,y);if(k<bk){bk=k;a=c;b=y;}}if(bk>N.km*1.5)a=null;}
    if(a){const k=rvKindAt(x,a,b);L=rvLinkAdd(x,a,b,k,d+rvLinkDays(x,a,b,k));if(L&&k==='sub')rvBookShip(d,w,a);}}
  if(L&&form===1&&rvU('ov|'+w+'|'+d)<0.4)L.o=Math.max(L.d,d)+45+Math.floor(rvU('ovd|'+w+'|'+d)*60);
  // A cocky rival on a building spree leans on the vendors too.
  if(L&&form===1&&!V.hw&&rvU('hwc|'+w+'|'+d)<0.25)rvCorner(d,w,L.k==='lit'?'opt':'build');
  return L;}
// A copy of your route a–b: announced now, lit when built. Ends it has no POP at are built too (room for them, or no copy).
function rvCopy(d,w,a,b){const x=S.rv.r[w],N=rvNet0(x),k=rvKindAt(x,a,b),far=[a,b].filter(c=>!x.cities.includes(c)&&!x.bd.some(y=>y.c===c));
  if(N.sat||(x.nc||[]).includes(rvEk(a,b))||!rvCan(x,d,far))return null;
  const L=rvLinkAdd(x,a,b,k,Math.max(rvHoney(a,b),d+rvLinkDays(x,a,b,k)),1);if(!L)return null;
  for(const c of far)rvStart(d,w,c,'c');if(k==='sub')rvBookShip(d,w,a);
  toast(`${rvIcon(w)} ${rvHead(x.k==='cs'?RV_ANN_CS:RV_ANN,'ann|'+w+'|'+L.a+L.b,{rival:esc(rvName(w)),a:CITY[a].name,b:CITY[b].name,date:dateStr(L.d)})}`,'warn',[{l:tr('rivals_ui.board'),act:'rvOpen',args:{}}]);
  return L;}
/* Your moves, looked at once a day: new POPs, new fiber (yours or leased), a big new customer, and price cuts (matching
   rivals' prices). Each may get an answer a few days later; at most two wait at a time, one of each kind. */
const RV_RX={pop:0.55,fib:0.85,court:0.5,war:1};
function rvQ1(d,k,w,o,p=1){const V=S.rv;if(w<0||V.q.length>=2||V.q.some(q=>q.k===k)||rvU('rq|'+k+'|'+d+'|'+(o.c||o.a||o.id||''))>=(RV_RX[k]||1)*p)return;
  V.q.push({k,w,d:d+3+Math.floor(rvU('rqd|'+k+'|'+d)*7),...o});}
// The rival that answers a move at c: one of the two nearest, the cockier the likelier.
function rvNearW(c,f){const ws=[0,1,2].filter(w=>rvLive(w)&&(!f||f(w)));if(!ws.length)return -1;
  const dist=w=>{const x=S.rv.r[w];let m=Infinity;for(const y of x.cities){const k=kmBetween(c,y);if(k<m)m=k;}return m/(1+0.3*Math.max(0,x.sk));};
  ws.sort((p,q)=>dist(p)-dist(q)||p-q);return ws[ws.length>1&&rvU('nw|'+c+'|'+S.day)<0.3?1:0];}
function rvSpot(d){const V=S.rv,since=V.ls;V.ls=d;if(d<RV_START+10)return;
  for(const c in S.pops){const p=S.pops[c];if(p.day>=since&&p.day<d)rvQ1(d,'pop',rvNearW(c),{c});}
  // New glass of yours (not fiber you bought ready from a rival): a rival that copies answers, as keen as it copies.
  for(const l of S.links){if(l.kind!=='df'||!(l.day>=since&&l.day<d)||l.ready<=l.day)continue;const w=rvNearW(l.a),wc=rvNearW(l.a,v=>!rvNet0(S.rv.r[v]).sat);
    if(layOwn(l)&&rvU('sl|'+l.id)<0.5)rvQ1(d,'slot',w,{id:l.id});else if(wc>=0)rvQ1(d,'fib',wc,{a:l.a,b:l.b},Math.min(1,rvNet0(S.rv.r[wc]).cp*1.2));
    if(l.own&&!V.hw&&rule('market')&&rvU('pb|'+l.id)<0.35)rvQ1(d,'hw',w,{c:l.a});}
  const big=Math.max(15000,0.08*((R&&R.revMo)||0));
  for(const b of S.biz)if(b.since>=since&&b.since<d&&clOn(b)&&(rvKind(b.type)||RV_FIB.includes(b.type))&&bizMo(b)>=big)rvQ1(d,'court',rvNearW(b.city),{id:b.id});
  if(V.mc>=3){V.mc=0;rvQ1(d,'war',[0,1,2].find(w=>rvDo(w,'war'))??-1,{});}}
// An answer, when its day comes and the last one is far enough behind.
function rvAnswer(d){const V=S.rv;if(!V.q.length||d<V.rx)return;const i=V.q.findIndex(q=>q.d<=d);if(i<0)return;const q=V.q.splice(i,1)[0];if(!rvLive(q.w))return;
  V.rx=d+12+Math.floor(rvU('rx|'+d)*10);const x=V.r[q.w],v={rival:esc(rvName(q.w))};
  // Your new POP: it starts building next door (it opens second, with a price cut and a headline: rvOpenDay), room permitting.
  if(q.k==='pop'&&S.pops[q.c]){if(!x.cities.includes(q.c))rvStart(d,q.w,q.c,'n');}
  else if(q.k==='fib'&&isCity(q.a)&&isCity(q.b)&&rvCopies(q.a,q.b)<1)rvCopy(d,q.w,q.a,q.b);
  else if(q.k==='hw')rvCorner(d,q.w,['opt','rt','build'][Math.floor(rvU('hk|'+d)*3)]);
  else if(q.k==='slot'){const l=S.links.find(y=>y.id===q.id);if(l&&layOwn(l)&&S.day<layStart(l)){const n=25+Math.floor(rvU('sd|'+d)*25);l.ready+=n;
      toast(`${rvIcon(q.w)} ${rvHead(RV_SLOT,'sl|'+q.id,{...v,n,a:CITY[l.a].name,b:CITY[l.b].name})}`,'bad',[{l:tr('common.show_me'),act:'dashLink',args:{id:l.id}}]);}}
  else if(q.k==='court'){const b=S.biz.find(y=>y.id===q.id);if(b&&!V.cf&&!rvLoyal(b))rvCourt(d,q.w,b,rvD(q.w).cf||0.85,RV_COURT);}
  else if(q.k==='war'&&!V.st)rvWarStart(d,q.w);}
/* Courting a carrier (or a big customer) mid-term: the rival offers it a lower price, as deep as its habits (cf: Cheapskate
   cuts deep, Telekomedy a little but for years). Match it (its bill drops to that share of the price it had before any
   rival cut, for the rest of its term; matching Telekomedy locks it in for two more years), sweeten the deal with an
   upgrade instead (a month's bill; the happier the customer, the likelier it stays at its price), or let it go (it pays
   two months to break the contract; one that leaves for Cheapskate's prices may come back fed up). No answer in two
   weeks: it goes. A delighted customer sometimes is not tempted at all (rvLoyal). */
const rvLoyal=b=>b.mood>=90&&rvU('loyal|'+b.id+'|'+(b.te||0))<0.4;
function rvCourt(d,w,b,f,L){const V=S.rv,cur=b.rvc||1;f=Math.min(f,0.97)/cur;if(f>=0.97)return;V.cf={id:b.id,w,f:Math.round(f*100)/100,until:d+14};V.ct[b.id]=b.te||0;const now=bizMo(b),k=S.rv.r[w].k;
  const v={rival:esc(rvName(w)),name:esc(b.name),price:fmt$(now*V.cf.f),p:pct(1-V.cf.f)},why=k==='tk'?'<br>'+tr('rivals.cf_tk_long',v):k==='cs'&&!RV_FIB.includes(b.type)?'<br>'+tr('rivals.cf_cs_back',v):'';
  toast(`${rvIcon(w)} ${rvHead(L,'cf|'+b.name+'|'+d,v)}${why}<br>${tr('rivals.cf_choice',{date:dateStr(V.cf.until)})}`,'warn',
    [{l:tr('rivals.cf_match',{price:fmt$(now*V.cf.f)}),act:'rvCf',args:{a:'match'}},{l:tr('rivals.cf_up',{cost:fmt$(now)}),act:'rvCf',args:{a:'up'}},{l:tr('rivals.cf_go',{fee:fmt$(now*2)}),act:'rvCf',args:{a:'go'}}]);}
const rvCf=()=>{const C=S.rv&&S.rv.cf;if(!C)return null;const b=S.biz.find(y=>y.id===C.id);return b?{...C,b}:null;};
// The upgrade button for a courted customer's card (93-ui/57-rival-isps.js).
const rvCfUp=C=>C&&C.b?btn(tr('rivals.cf_up',{cost:fmt$(bizMo(C.b))}),'rvCf',{a:'up'},'sm',S.cash<bizMo(C.b)):'';
// Your carriers on routes the rivals have lit: one of them is courted every month or so (the one that pays most).
function rvCourtDay(d){const V=S.rv;if(V.cf){const C=rvCf();if(!C||!rvLive(C.w)){V.cf=null;return;}if(d>=C.until)rvCfEnd('go');return;}
  if(d<V.cx)return;V.cx=d+28+Math.floor(rvU('cx|'+d)*24);const m=rvEdges(),ids=new Map();for(const l of S.links)if(l.kind==='df')ids.set(l.id,l);
  let best=null,bk=0;for(const b of S.biz){if(!RV_FIB.includes(b.type)||!clOn(b)||capPend(b)||V.ct[b.id]===b.te||!(b.te-d>40))continue;const l=ids.get(b.link);if(!l)continue;
    const e=m.get(edgeKey(l));if(!e)continue;const v=bizMo(b);if(v>bk){bk=v;best={b,l,e};}}
  if(!best)return;const {b,l,e}=best;if(rvLoyal(b)){V.ct[b.id]=b.te;return;}const w=e.ws[Math.floor(rvU('cfw|'+b.name+'|'+d)*e.ws.length)],p=b.type==='mwave'?cmWP(b.g):'w400';
  rvCourt(d,w,b,clamp(Math.min(rvRtF(l.a,l.b,p)-0.05,(rvD(w).cf||0.85)+0.08),0.55,0.92),RV_CF_H);}
// Matched, upgraded, or let go (or no answer).
function rvCfEnd(a){const V=S.rv,C=rvCf();V.cf=null;if(!C)return;const {b,w}=C,x=V.r[w],v={rival:esc(rvName(w)),name:esc(b.name)};
  if(a==='up'){const c=bizMo(b);S.cash-=c;if(rvU('up|'+b.id+'|'+S.day)<clamp((b.mood-40)/60,0.1,0.9)){b.mood=Math.min(100,b.mood+5);x.bt++;rvHurt(w);x.mood=Math.max(0,x.mood-3);rvSk(w,false);
      toast(tr('rivals.cf_up_kept',{...v,price:fmt$(bizMo(b))}),'good');return;}
    const fee=Math.round(bizMo(b)*2);S.cash+=fee;rvTake(w,b,'cheap');toast(`${rvIcon(w)} ${tr('rivals.cf_up_gone',{...v,fee:fmt$(fee)})}`,'bad');return;}
  if(a==='match'){rvReprice(b,(b.rvc||1)*C.f);if(x.k==='tk'&&b.te)b.te=Math.max(b.te,S.day+730);V.mc++;rvSk(w,false);x.mood=Math.max(0,x.mood-3);x.bt++;rvHurt(w);toast(tr('rivals.cf_kept',{...v,price:fmt$(bizMo(b))}),'good');return;}
  const fee=Math.round(bizMo(b)*2);S.cash+=fee;if(x.k==='cs'&&!RV_FIB.includes(b.type)&&rvKind(b.type))V.bk={w,name:b.name,t:b.type,bw:b.bw,c:b.city,rate:Math.round(b.rate/(b.rvc||1)),d:S.day+90+Math.floor(rvU('bk|'+b.id)*60)};
  rvTake(w,b,'cheap');toast(`${rvIcon(w)} ${rvHead(RV_CF_GONE,'cg|'+b.name,{...v,fee:fmt$(fee)})}`,'bad');}
// A customer that left for Cheapskate's prices comes back, fed up, at what it paid you.
function rvBack(d){const V=S.rv,K=V.bk;if(!K||d<K.d)return;V.bk=null;if(!rvLive(K.w)||!S.pops[K.c]||!BIZ_T[K.t]||S.offers.length-boomN()>=10||S.biz.some(b=>b.name===K.name))return;
  const o={id:uid(),city:K.c,city2:null,name:K.name,type:K.t,bw:K.bw,rate:K.rate,mk:mkt(),reqs:[],exp:d+25,rvW:K.w,rvK:'fu'};S.offers.push(o);
  toast(`${rvIcon(K.w)} ${tr('rivals.back_fed_up',{name:esc(K.name),rival:esc(rvName(K.w))})}`,'good',[{l:tr('common.deals'),act:'leftTab',args:{t:'deals'}}]);}
/* The supply chain: a rival corners a kind of hardware (your price goes up, a new dig waits longer), then often dumps
   its surplus cheap. A price lock with your vendor (30-supply-chain.js) or reserving your allocation covers you. A game
   without a hardware market (rule 'market' off) has nothing to corner. */
function rvCorner(d,w,k){const V=S.rv;if(V.hw||!rvLive(w)||!rule('market'))return;const n=40+Math.floor(rvU('hn|'+d)*30);V.hw={k,w,until:d+n,mul:Math.round((1.3+0.25*rvU('hm|'+d))*100)/100,ph:'c'};
  toast(`${rvIcon(w)} ${rvHead(RV_HW[k],'hw|'+k+'|'+d,{rival:esc(rvName(w)),p:pct(V.hw.mul-1),n})}${hwLock()?'<br>'+tr('supply_chain.your_price_lock_covers_you_until',{date:dateStr(hwLock().until)}):''}`,hwLock()?'':'warn',
    hwLock()?[]:[{l:tr('rivals.hw_reserve',{cost:fmt$(rvHwCost())}),act:'rvHwRes',args:{}}]);}
const rvHw=()=>{const H=S&&S.rv&&S.rv.hw;return H&&H.until>S.day&&rvOn()&&rule('market')?H:null;};
function rvHwMul(k){const H=rvHw();if(!H||H.k!==k)return 1;return H.ph==='s'?0.75:H.res?1:H.mul;}
const rvLead=()=>{const H=rvHw();return H&&H.ph==='c'&&H.k==='build'&&!H.res&&!hwLock()?40:0;};
const rvHwCost=()=>Math.round((40000+15000*Object.keys(S.pops).length)/1000)*1000;
function rvHwDay(d){const V=S.rv,H=V.hw;if(!H||d<H.until)return;if(H.ph==='c'&&rvLive(H.w)&&rvU('su|'+H.until)<0.55){H.ph='s';H.until=d+30;delete H.res;
    toast(`${rvIcon(H.w)} ${rvHead(RV_SURPLUS,'sp|'+d,{rival:esc(rvName(H.w)),what:tr(RV_WHAT[H.k]),date:dateStr(H.until)})}`,'good');return;}V.hw=null;}
// Cable ships: a rival laying subsea glass books the club ship nearest to it for a month or so; a cut of yours in that
// club's waters waits for another ship, or a private charter (50-cable-ships.js). Not when repairs run on a timer
// (no ships), and the headline only now and then: a busy subsea rival books often.
function rvBookShip(d,w,c){const V=S.rv;if(V.sh&&V.sh.until>d||!shipsOn())return;const ss=SHIPS.filter(s=>s.club!=='prv'&&CITY[s.home]&&shipFree(s));if(!ss.length)return;
  const s=ss.sort((p,q)=>kmBetween(c,p.home)-kmBetween(c,q.home)||(p.id<q.id?-1:1))[0];V.sh={id:s.id,w,until:d+25+Math.floor(rvU('sh|'+d)*20)};
  if(S.links.some(l=>l.sub)&&rvU('sht|'+d)<0.35)toast(`${rvIcon(w)} ${rvHead(RV_SHIP,'shh|'+d,{rival:esc(rvName(w)),ship:s.n,date:dateStr(V.sh.until)})}`,'warn');}
const rvShipHeld=id=>!!(S&&S.rv&&S.rv.sh&&S.rv.sh.id===id&&S.rv.sh.until>S.day&&rvOn()&&shipsOn());
/* Momentum, once a day: an overreach catches up with a cocky rival (it stumbles, and may sell that fiber off); a
   desperate one (a losing streak, or no confidence left) reaches for a fire sale or a stunt, at most every four months,
   and pulls itself together after it. Confidence drifts back toward 50 by itself. A fire sale is a bargain on time, not
   on money: 70 to 90% of what the trench, its line system and amplifiers would cost you, plus the POP at the far end if
   you have none, ready today instead of in a year. */
function rvFsOk(L){return L.k==='df'&&L.d<=S.day&&(S.pops[L.a]||S.pops[L.b])&&dfAllowed(L.a,L.b)&&!S.links.some(l=>l.kind==='df'&&edgeKey(l)===L.a+'|'+L.b);}
const rvFsSys=km=>['roadm','lite'].find(y=>DF_SYS[y]&&techOk('sys',y,DF_SYS[y].lvl)&&sysSpanOk(y,km))||'lite';
function rvSale(d,w,L){const V=S.rv;if(V.fs||!rvFsOk(L))return false;const km=landKm(L.a,L.b),far=S.pops[L.a]?L.b:L.a,pop=S.pops[far]||osOn(far)?0:popCost(far);
  const full=digCost(km)+sysCost(rvFsSys(km))+ampCount(km)*AMP_COST;V.fs={w,a:L.a,b:L.b,km,price:Math.round(full*(0.7+0.2*rvU('fsp|'+w+'|'+d))/1000)*1000+pop,until:d+30};return true;}
function rvMomentum(d,w){const V=S.rv,x=V.r[w],v={rival:esc(rvName(w))};
  for(const L of x.l)if(L.o&&d>=L.o){delete L.o;x.mood=Math.max(0,x.mood-20);x.sk=-2;const fs=rvSale(d,w,L);
    toast(`${rvIcon(w)} ${rvHead(RV_TRIP,'tr|'+w+'|'+d,{...v,a:CITY[L.a].name,b:CITY[L.b].name})}${fs?'<br>'+tr('rivals.fs_line',{a:CITY[L.a].name,b:CITY[L.b].name,price:fmt$(V.fs.price),date:dateStr(V.fs.until)}):''}`,fs?'goal':'',
      fs?[{l:tr('rivals.fs_buy',{price:fmt$(V.fs.price)}),act:'rvFsBuy',args:{}}]:[]);break;}
  if(rvForm(x)!==-1||d<(x.dp||0))return;x.dp=d+120;const L=x.l.slice().reverse().find(rvFsOk),fs=!!L&&rvSale(d,w,L);
  if(!fs){V.dw=w;V.nx=Math.min(V.nx,d+3);}x.sk=Math.max(x.sk,-1);x.mood=Math.max(x.mood,30);
  toast(`${rvIcon(w)} ${rvHead(fs?RV_DESP_H:RV_DESP_NO,'ds|'+w+'|'+d,v)}${fs?'<br>'+tr('rivals.fs_line',{a:CITY[L.a].name,b:CITY[L.b].name,price:fmt$(V.fs.price),date:dateStr(V.fs.until)}):''}`,fs?'goal':'warn',
    fs?[{l:tr('rivals.fs_buy',{price:fmt$(V.fs.price)}),act:'rvFsBuy',args:{}}]:[]);}
const rvFs=()=>{const F=S&&S.rv&&S.rv.fs;return F&&F.until>S.day&&rvOn()?F:null;};
// Buying a fire sale: the rival's fiber becomes yours, lit by nothing yet, with a POP at the far end if you need one.
function rvFsTake(){const F=rvFs();if(!F)return false;const {a,b}=S.pops[F.a]?F:{a:F.b,b:F.a},km=F.km;
  const sys=rvFsSys(km);if(!spend(F.price))return false;
  if(!S.pops[b]&&!osOn(b)){S.pops[b]={day:S.day,bb:null,boost:0,down:0,routers:1,gen:false,rgen:0};popStdApply(b);}
  const id=uid(),l={id,a,b,kind:'df',own:true,sys,ch:[],km,sub:false,cable:null,mo:Math.round(km*0.15),trench:id,cut:0,day:S.day,ready:S.day,spares:false};if(optRw())l.sysP=[sys];
  // The seller never copies the route it sold you (nor does the move-watcher take it for new glass: it was ready at once).
  S.links.push(l);tplApply(l);const x=S.rv.r[F.w];x.l=x.l.filter(L=>!(L.a===F.a&&L.b===F.b));x.nc=(x.nc||[]).concat(F.a+'|'+F.b).slice(-8);
  if(RV_ROSTER[x.k].bust)x.cash+=F.price;rvSk(F.w,false);S.rv.fs=null;return true;}
/* The late game, from year two on, every five to eight months: two rivals merge (a weak one into the most confident,
   which comes out cocky; a new rival takes the free slot some weeks later), or a confident rival offers to buy a few of
   your customers in the cities you share (fourteen months of their bills; say yes and they are its customers). */
const RV_LATE=540;
function rvLate(d){const V=S.rv;if(d<V.mx)return;V.mx=d+150+Math.floor(rvU('mx|'+d)*90);if(d<RV_LATE)return;
  if(rvU('lt|'+d)<0.5?!rvMerge(d)&&!rvSellAsk(d):!rvSellAsk(d)&&!rvMerge(d))V.mx=d+30;}
function rvMerge(d){const V=S.rv,ws=[0,1,2].filter(rvLive);if(ws.length<3||V.mgn||d<RV_LATE+180)return false;
  const by=ws.slice().sort((p,q)=>V.r[p].mood-V.r[q].mood||p-q),bw=by[0],aw=by[2],a=V.r[aw],b=V.r[bw];if(!(b.mood<40||rvForm(b)<0)||rvU('mg|'+d)>=0.6)return false;V.mgn=1;
  // Its cities, biggest first, as far as its share of the ceiling goes (the rest are sold off), each kept with the day it
  // arrived; they count as this month's starts.
  const room=Math.max(0,Math.floor(rvCeil(d)*rvExp(a).cf)-a.cities.length-a.bd.length);for(const c of b.cities.filter(c=>!a.cities.includes(c)).sort(rvByP).slice(0,room)){a.cities.push(c);a.ad[c]=b.ad[c]??d;a.sl=a.sl.concat(d).slice(-8);}
  for(const L of b.l)if(a.cities.includes(L.a)&&a.cities.includes(L.b))rvLinkAdd(a,L.a,L.b,L.k,L.d,L.c);
  a.n+=b.n;if(RV_ROSTER[a.k].bust&&RV_ROSTER[b.k].bust)a.cash+=Math.max(0,b.cash);a.mood=Math.min(100,a.mood+15);a.sk=Math.max(a.sk,RV_COCKY);
  if(V.st&&V.st.w===bw)rvStuntEnd(d);for(const k of Object.keys(V.of))if(V.of[k].w===bw)V.of[k]={w:-1};for(const o of S.offers)if(o.rvW===bw){delete o.rvW;delete o.rvK;}
  if(V.bk&&V.bk.w===bw)V.bk=null;if(V.ob&&V.ob.w===bw)V.ob=null;
  const old={rival:esc(rvName(aw)),other:esc(rvName(bw))};b.out=1;b.mg=1;b.n=0;b.cities=[];b.l=[];b.bd=[];b.ad={};b.cash=0;rvGone(bw);
  toast(`${rvIcon(aw)} ${rvHead(RV_MERGE,'mgh|'+d,old)}`,'warn',[{l:tr('rivals_ui.board'),act:'rvOpen',args:{w:aw}}]);return true;}
function rvSellAsk(d){const V=S.rv;if(V.ob)return false;const ws=[0,1,2].filter(w=>rvLive(w)&&S.rv.r[w].mood>=50&&rvForm(S.rv.r[w])>=0&&rvMine(w).length);if(!ws.length)return false;
  const w=ws[Math.floor(rvU('sw|'+d)*ws.length)],cs=new Set(rvMine(w)),L=S.biz.filter(b=>clOn(b)&&rvKind(b.type)&&!b.hag&&cs.has(b.city)&&!b.city2&&!capPend(b)).sort((p,q)=>p.mood-q.mood||bizMo(q)-bizMo(p)||(p.id<q.id?-1:1)).slice(0,3);
  if(L.length<2)return false;const mo=L.reduce((a,b)=>a+bizMo(b),0),price=Math.round(14*mo/1000)*1000;V.ob={w,ids:L.map(b=>b.id),price,until:d+14};
  toast(`${rvIcon(w)} ${rvHead(RV_SELL,'sa|'+d,{rival:esc(rvName(w)),n:L.length,price:fmt$(price),list:esc(L.map(b=>b.name).join(', '))})}<br>${tr('rivals.sell_choice',{mo:fmt$(mo),date:dateStr(V.ob.until)})}`,'warn',
    [{l:tr('rivals.sell_yes',{price:fmt$(price)}),act:'rvSell',args:{a:'yes'}},{l:tr('rivals.sell_no'),act:'rvSell',args:{a:'no'}}]);return true;}
// The offer for your customers: those still with you, and the price for them (less when one has left since).
function rvOb(){const O=S&&S.rv&&S.rv.ob;if(!O||O.until<=S.day||!rvOn()||!rvLive(O.w))return null;const L=S.biz.filter(b=>O.ids.includes(b.id));return L.length?{...O,L,price:L.length<O.ids.length?Math.round(O.price*L.length/O.ids.length/1000)*1000:O.price}:null;}
function rvSellEnd(yes){const V=S.rv,O=rvOb();V.ob=null;if(!O)return;const x=V.r[O.w],v={rival:esc(rvName(O.w)),n:O.L.length};
  if(!yes){x.mood=Math.max(0,x.mood-3);toast(tr('rivals.sell_kept',v),'');return;}
  S.cash+=O.price;S.biz=S.biz.filter(b=>!O.ids.includes(b.id));x.n+=O.L.length;x.mood=Math.min(100,x.mood+5);
  toast(trn('rivals.sell_done',v.n,{rival:v.rival,price:fmt$(O.price)}),'good');sfx('coin');}
// Its card beside the other answers (93-ui/57-rival-isps.js): what they pay against the price, and who each one is (a tap opens it).
function rvSellCard(){const O=rvOb();if(!O)return '';const mo=O.L.reduce((a,b)=>a+bizMo(b),0),v={rival:esc(rvName(O.w)),n:O.L.length,price:fmt$(O.price),date:dateStr(O.until)};
  const row=b=>{const te=clTermTxt(b);return `<div class="rv-sl"><div class="kv"><button class="rv-go" data-act="custGo" data-args="${esc(JSON.stringify({id:b.id}))}">${esc(b.name)}</button><b>${tr('common.price_mo',{price:fmt$(bizMo(b))})}</b></div><div class="meta">${esc(BIZ_T[b.type].l)} · ${esc(clWhere(b))} · ${fmtG(bizGbps(b))}</div><div class="meta"><span${b.mood<60?' class="bad"':''}>${tr('common.happiness_p',{p:Math.round(b.mood)})}</span>${te?' · '+te:''}</div></div>`;};
  return `<div class="inc rv-al"><div class="nm">${rvIcon(O.w)} ${tr('rivals.sell_card',v)}</div>${mo>0?`<div class="meta">${trn('rivals.sell_worth',Math.round(O.price/mo),{mo:fmt$(mo),bw:fmtG(O.L.reduce((a,b)=>a+bizGbps(b),0))})}</div>`:''}${O.L.map(row).join('')}
    <div class="btns">${btn(tr('rivals.sell_yes',v),'rvSell',{a:'yes'},'sm')}${btn(tr('rivals.sell_no'),'rvSell',{a:'no'},'ghost sm')}</div></div>`;}
/* The day, from rvDay: builds, answers, courting, momentum, the supply chain. Cheap: a few comparisons per rival. */
function rvMovesDay(d){const V=S.rv;rvSpot(d);
  // Form fades: a streak loses a step every six weeks; confidence drifts back toward 50.
  V.r.forEach((x,w)=>{if(x.out)return;if(d%45===0&&x.sk)x.sk-=Math.sign(x.sk);x.mood+=(50-x.mood)*0.01;if(d>=x.lk)rvBuild(d,w);
    for(const L of x.l)if(L.c&&L.d===d)toast(`${rvIcon(w)} ${rvHead(RV_LIT,'lt|'+w+'|'+L.a+L.b,{rival:esc(rvName(w)),a:CITY[L.a].name,b:CITY[L.b].name,p:pct(1-rvRtF(L.a,L.b))})}`,'bad');
    rvMomentum(d,w);});
  rvAnswer(d);rvCourtDay(d);rvHwDay(d);rvBack(d);rvLate(d);
  if(V.fs&&V.fs.until<=d)V.fs=null;if(V.sh&&V.sh.until<=d)V.sh=null;if(V.ob&&V.ob.until<=d)V.ob=null;for(const c in V.ctc)if(V.ctc[c]<=d)delete V.ctc[c];}
// Saves: a rival's links and streak (an older save seeds its links from its footprint), and the rest of the state.
function rvFixNet(x0,o,day){const L=Array.isArray(x0.l)?x0.l:null;o.sk=clamp(Math.round(+x0.sk||0),-8,8);o.lk=Number.isFinite(+x0.lk)?Math.round(+x0.lk):day+rvNet0(o).lp;
  if(Number.isFinite(+x0.dp))o.dp=Math.round(+x0.dp);
  if(Array.isArray(x0.nc)){const nc=x0.nc.filter(k=>typeof k==='string'&&/^[a-z0-9_]+\|[a-z0-9_]+$/.test(k)).slice(-8);if(nc.length)o.nc=nc;}
  if(!L){rvTree(o,0);return;}o.l=[];const seen=new Set();
  for(const y of L.slice(-RV_LMAX)){if(!y||typeof y!=='object'||!isCity(y.a)||!isCity(y.b)||!(y.a<y.b)||!['lit','df','sub'].includes(y.k)||seen.has(y.a+'|'+y.b))continue;seen.add(y.a+'|'+y.b);
    const z={a:y.a,b:y.b,k:y.k,d:Math.round(num(y.d,0))};if(y.c)z.c=1;if(Number.isFinite(+y.o)&&+y.o>0)z.o=Math.round(+y.o);o.l.push(z);}}
function rvFixMoves(V,R,s,day){const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v),I=(v,dv)=>Number.isFinite(+v)?Math.round(+v):dv,w=v=>clamp(I(v,-1),-1,2),biz=new Set(s.biz.map(b=>b.id));
  R.q=[];if(Array.isArray(V.q))for(const q of V.q.slice(0,2)){if(!obj(q)||!['pop','fib','hw','slot','court','war'].includes(q.k)||w(q.w)<0)continue;const y={k:q.k,w:w(q.w),d:I(q.d,day)};
    if(isCity(q.c))y.c=q.c;if(isCity(q.a)&&isCity(q.b)){y.a=q.a;y.b=q.b;}if(typeof q.id==='string')y.id=q.id;R.q.push(y);}
  R.rx=I(V.rx,day+30);R.ls=I(V.ls,day);R.mc=clamp(I(V.mc,0),0,10);R.cx=I(V.cx,day+60);R.ct={};R.ctc={};
  if(obj(V.ct))for(const k of Object.keys(V.ct).slice(0,2000))if(biz.has(k))R.ct[k]=I(V.ct[k],0);
  if(obj(V.ctc))for(const c of Object.keys(V.ctc).slice(0,200))if(isCity(c))R.ctc[c]=I(V.ctc[c],day);
  const C=V.cf;R.cf=obj(C)&&biz.has(C.id)&&w(C.w)>=0?{id:C.id,w:w(C.w),f:clamp(num(C.f,0.85),0.3,1),until:I(C.until,day)}:null;
  const F=V.fs;R.fs=obj(F)&&w(F.w)>=0&&isCity(F.a)&&isCity(F.b)&&F.a<F.b?{w:w(F.w),a:F.a,b:F.b,km:Math.max(1,I(F.km,landKm(F.a,F.b))),price:Math.max(0,I(F.price,0)),until:I(F.until,day)}:null;
  const H=V.hw;R.hw=obj(H)&&w(H.w)>=0&&['opt','rt','build'].includes(H.k)?{k:H.k,w:w(H.w),until:I(H.until,day),mul:clamp(num(H.mul,1.3),1,2),ph:H.ph==='s'?'s':'c'}:null;if(R.hw&&H.res)R.hw.res=1;
  const P=V.sh;R.sh=obj(P)&&w(P.w)>=0&&SHIPS.some(s=>s.id===P.id)?{id:P.id,w:w(P.w),until:I(P.until,day)}:null;
  if(Number.isInteger(V.dw)&&V.dw>=0&&V.dw<3)R.dw=V.dw;
  // Round three: HashBrown's pivots so far, the next late-game beat, an offer for your customers, a customer coming back.
  R.pn=clamp(I(V.pn,0),0,1000);if(V.mgn)R.mgn=1;R.mx=I(V.mx,Math.max(day+60,RV_LATE));
  // The offer keeps the ids of customers who left: rvOb() lowers its price by them.
  const O=V.ob,ow=obj(O)?w(O.w):-1;R.ob=ow>=0&&Array.isArray(O.ids)?{w:ow,ids:O.ids.filter(id=>typeof id==='string').slice(0,3),price:Math.max(0,I(O.price,0)),until:I(O.until,day)}:null;if(R.ob&&!R.ob.ids.some(id=>biz.has(id)))R.ob=null;
  const K=V.bk,kw=obj(K)?w(K.w):-1;R.bk=kw>=0&&typeof K.name==='string'&&K.name.length<80&&isCity(K.c)&&own(BIZ_T,K.t)&&rvKind(K.t)?{w:kw,name:K.name,t:K.t,bw:Math.max(0.1,num(K.bw,1)),c:K.c,rate:Math.max(1,I(K.rate,1)),d:I(K.d,day)}:null;}
