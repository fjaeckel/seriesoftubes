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
     next get desperate.
   - q [reactions due {k 'pop'|'fib'|'hw'|'slot'|'court'|'war', w, d (the day it answers), c | a,b | id}], rx the
     earliest day of the next answer, ls the day your moves were last looked at, mc price cuts you made lately.
   - cf a carrier of yours a rival is courting mid-term, or null: {id, w, f (the share of its price the rival offers),
     until}; ct[customer id]: the term already courted. cx the earliest day of the next courting.
   - fs a fire sale of a rival's fiber, or null: {w, a, b, km, price, until}. ctc[city]: the day a rival's price cut
     next to your new POP ends.
   - hw the supply squeeze, or null: {k 'opt'|'rt'|'build', w, until, mul, ph 'c' cornered | 's' its surplus on sale,
     res 1 once you reserved your allocation}. sh a cable ship a rival has booked, or null: {id, w, until}.
   For the map (read only, cheap): rvPops(w) its POP city ids; rvLinks(w) its links [{a, b, k, d, live, c}]; rvNet()
   every live rival's links [{w, key (roster key), a, b, k, live, c}]; rvRoute(a,b) the rivals with lit glass between a
   and b. Pricing: rvRtF(a,b,p) the price factor on a route (1 none), rvDemF(a,b) the demand factor; rvHwMul(k),
   rvLead() and rvShipHeld(id) for the supply chain. */
// Each rival's building habits: lp days between links, cp the chance it copies one of your routes when it builds, k the
// kind of glass it lays on land, bd days to build it, lm what a link costs it a month (only the ones that can go bust
// pay), km how far it reaches for a link of its own.
const RV_NET={tk:{lp:70,cp:0.35,k:'df',bd:220,lm:1.2e4,km:900},cs:{lp:30,cp:0.9,k:'lit',bd:35,lm:5e3,km:1500},br:{lp:20,cp:0.7,k:'df',bd:150,lm:2e4,km:2500},
 nn:{lp:55,cp:0.45,k:'df',bd:200,lm:1e4,km:1200},hb:{lp:40,cp:0.55,k:'lit',bd:45,lm:6e3,km:2500},gr:{lp:45,cp:0.3,k:'df',bd:160,lm:8e3,km:500},
 ob:{lp:160,cp:0.15,k:'lit',bd:60,lm:5e3,km:20000,sat:1},bs:{lp:50,cp:0.5,k:'df',bd:180,lm:1.2e4,km:1200}};
// RV_COPY: what a route must earn you a month before rivals copy it. RV_CUT_*: what one rival's parallel glass takes off
// the price there (leased waves only touch the smaller products); RV_FLOOR: the most they can take.
const RV_COPY=3000,RV_CUT_DF=0.16,RV_CUT_LIT=0.1,RV_FLOOR=0.5,RV_LMAX=48,RV_COCKY=4,RV_DESP=-4;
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
function rvLinkAdd(x,a,b,k,d,c){if(a===b||x.l.some(L=>L.a===(a<b?a:b)&&L.b===(a<b?b:a)))return null;const L={a:a<b?a:b,b:a<b?b:a,k,d};if(c)L.c=1;x.l.push(L);if(x.l.length>RV_LMAX)x.l.shift();return L;}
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
/* What you earn on each route you hold fiber on, a month: its carriers' bills, plus an IRU's up-front spread over two
   years, and the day its oldest carrier signed. What copycats look at. */
function rvYours(){const ids=new Map(),out=new Map();for(const l of S.links)if(l.kind==='df')ids.set(l.id,l);
  for(const b of S.biz){const l=b.link&&ids.get(b.link);if(!l||capPend(b))continue;const k=edgeKey(l);let e=out.get(k);if(!e)out.set(k,e={a:l.a<l.b?l.a:l.b,b:l.a<l.b?l.b:l.a,inc:0,since:S.day});
    e.inc+=bizMo(b)+(b.type==='dfpair'?dfLeaseMo(l.km)*0.9:0);e.since=Math.min(e.since,b.since||0);}
  return out;}
// What a city earns you a month (expansion follows the money): customers there, and broadband.
function rvCityInc(c){let v=0;for(const b of S.biz||[])if(b.city===c||b.city2===c)v+=bizMo(b);const p=S.pops&&S.pops[c];return v+(p&&p.bb?20000:0);}
// A streak: wins in a row make a rival cocky, losses desperate.
function rvSk(w,win){const x=S.rv&&S.rv.r[w];if(!x||x.out)return;const was=rvForm(x);x.sk=clamp(win?(x.sk<0?1:x.sk+1):(x.sk>0?-1:x.sk-1),-8,8);
  if(rvForm(x)===1&&was!==1)toast(`${rvIcon(w)} ${rvHead(RV_COCKY_H,'ck|'+S.day+'|'+w,{rival:esc(rvName(w))})}`,'warn');}
/* A rival builds its next link: a copy of one of your best routes (more likely the more it earns, if this rival copies),
   or its own: the newest city of its footprint without glass, to the nearest one it has. A cocky rival builds sooner
   and sometimes overreaches (a link it cannot fill: some months later it stumbles and may sell it off). */
function rvBuild(d,w){const V=S.rv,x=V.r[w],N=rvNet0(x),form=rvForm(x);
  x.lk=d+Math.max(5,Math.round(N.lp*(form===1?0.55:1)*(0.7+0.6*rvU('lk|'+w+'|'+d))));
  const have=new Set(x.l.map(L=>L.a+'|'+L.b)),mine=[...rvYours().values()].filter(e=>e.inc>=RV_COPY&&e.since<=d-45&&!have.has(e.a+'|'+e.b)).sort((p,q)=>q.inc-p.inc||(p.a<q.a?-1:1));
  let L=null;
  if(mine.length&&rvU('cp|'+w+'|'+d)<N.cp*(form===1?1.4:form<0?0.6:1)){const t=mine.reduce((a,e)=>a+e.inc,0);let u=rvU('cw|'+w+'|'+d)*t,e=mine[0];for(const y of mine){u-=y.inc;if(u<0){e=y;break;}}
    L=rvCopy(d,w,e.a,e.b);}
  else{const linked=new Set(x.l.flatMap(L=>[L.a,L.b]));const c=x.cities.slice().reverse().find(c=>!linked.has(c)&&x.cities.length>1);
    let a=null,b=null;if(c&&!N.sat){let bk=Infinity;for(const y of x.cities)if(y!==c){const k=kmBetween(c,y);if(k<bk){bk=k;a=c;b=y;}}if(bk>N.km*1.5)a=null;}
    if(a){const k=rvKindAt(x,a,b);L=rvLinkAdd(x,a,b,k,d+Math.round(N.bd*(k==='sub'?1.5:1)*(0.6+0.5*rvU('bd|'+w+'|'+d))));if(L&&k==='sub')rvBookShip(d,w,a);}}
  if(L&&form===1&&rvU('ov|'+w+'|'+d)<0.4)L.o=Math.max(L.d,d)+45+Math.floor(rvU('ovd|'+w+'|'+d)*60);
  // A cocky rival on a building spree leans on the vendors too.
  if(L&&form===1&&!V.hw&&rvU('hwc|'+w+'|'+d)<0.25)rvCorner(d,w,L.k==='lit'?'opt':'build');
  return L;}
// A copy of your route a–b: announced now, lit when built. Its ends join the rival's footprint.
function rvCopy(d,w,a,b){const x=S.rv.r[w],N=rvNet0(x),k=rvKindAt(x,a,b);
  const L=rvLinkAdd(x,a,b,k,d+Math.round(N.bd*(k==='sub'?1.5:1)*(0.7+0.6*rvU('cb|'+w+'|'+a+b))),1);if(!L)return null;
  for(const c of [a,b])if(!x.cities.includes(c))x.cities.push(c);if(k==='sub')rvBookShip(d,w,a);
  toast(`${rvIcon(w)} ${rvHead(x.k==='cs'?RV_ANN_CS:RV_ANN,'ann|'+w+'|'+L.a+L.b,{rival:esc(rvName(w)),a:CITY[a].name,b:CITY[b].name,date:dateStr(L.d)})}`,'warn',[{l:tr('rivals_ui.board'),act:'rvOpen',args:{}}]);
  return L;}
/* Your moves, looked at once a day: new POPs, new fiber (yours or leased), a big new customer, and price cuts (matching
   rivals' prices). Each may get an answer a few days later; at most two wait at a time, one of each kind. */
const RV_RX={pop:0.55,fib:0.85,court:0.5,war:1};
function rvQ1(d,k,w,o){const V=S.rv;if(w<0||V.q.length>=2||V.q.some(q=>q.k===k)||rvU('rq|'+k+'|'+d+'|'+(o.c||o.a||o.id||''))>=(RV_RX[k]||1))return;
  V.q.push({k,w,d:d+3+Math.floor(rvU('rqd|'+k+'|'+d)*7),...o});}
// The rival that answers a move at c: one of the two nearest, the cockier the likelier.
function rvNearW(c,f){const ws=[0,1,2].filter(w=>rvLive(w)&&(!f||f(w)));if(!ws.length)return -1;
  const dist=w=>{const x=S.rv.r[w];let m=Infinity;for(const y of x.cities){const k=kmBetween(c,y);if(k<m)m=k;}return m/(1+0.3*Math.max(0,x.sk));};
  ws.sort((p,q)=>dist(p)-dist(q)||p-q);return ws[ws.length>1&&rvU('nw|'+c+'|'+S.day)<0.3?1:0];}
function rvSpot(d){const V=S.rv,since=V.ls;V.ls=d;if(d<RV_START+10)return;
  for(const c in S.pops){const p=S.pops[c];if(p.day>=since&&p.day<d)rvQ1(d,'pop',rvNearW(c),{c});}
  for(const l of S.links){if(l.kind!=='df'||!(l.day>=since&&l.day<d))continue;const w=rvNearW(l.a);
    if(layOwn(l)&&rvU('sl|'+l.id)<0.5)rvQ1(d,'slot',w,{id:l.id});else rvQ1(d,'fib',w,{a:l.a,b:l.b});
    if(l.own&&!V.hw&&rvU('pb|'+l.id)<0.35)rvQ1(d,'hw',w,{c:l.a});}
  const big=Math.max(15000,0.08*((R&&R.revMo)||0));
  for(const b of S.biz)if(b.since>=since&&b.since<d&&clOn(b)&&(rvKind(b.type)||RV_FIB.includes(b.type))&&bizMo(b)>=big)rvQ1(d,'court',rvNearW(b.city),{id:b.id});
  if(V.mc>=3){V.mc=0;rvQ1(d,'war',[0,1,2].find(w=>rvDo(w,'war'))??-1,{});}}
// An answer, when its day comes and the last one is far enough behind.
function rvAnswer(d){const V=S.rv;if(!V.q.length||d<V.rx)return;const i=V.q.findIndex(q=>q.d<=d);if(i<0)return;const q=V.q.splice(i,1)[0];if(!rvLive(q.w))return;
  V.rx=d+12+Math.floor(rvU('rx|'+d)*10);const x=V.r[q.w],v={rival:esc(rvName(q.w))};
  if(q.k==='pop'&&S.pops[q.c]){if(!x.cities.includes(q.c)){x.cities.push(q.c);const n=x.cities.filter(c=>c!==q.c).sort((p,r)=>kmBetween(q.c,p)-kmBetween(q.c,r))[0];
      if(n&&!rvNet0(x).sat)rvLinkAdd(x,q.c,n,rvKindAt(x,q.c,n),d+20+Math.floor(rvU('pl|'+d)*40));}
    V.ctc[q.c]=d+60;toast(`${rvIcon(q.w)} ${rvHead(RV_NEXT,'nx|'+q.c+'|'+d,{...v,city:CITY[q.c].name})}`,'warn');}
  else if(q.k==='fib'&&isCity(q.a)&&isCity(q.b))rvCopy(d,q.w,q.a,q.b);
  else if(q.k==='hw')rvCorner(d,q.w,['opt','rt','build'][Math.floor(rvU('hk|'+d)*3)]);
  else if(q.k==='slot'){const l=S.links.find(y=>y.id===q.id);if(l&&layOwn(l)&&S.day<layStart(l)){const n=25+Math.floor(rvU('sd|'+d)*25);l.ready+=n;
      toast(`${rvIcon(q.w)} ${rvHead(RV_SLOT,'sl|'+q.id,{...v,n,a:CITY[l.a].name,b:CITY[l.b].name})}`,'bad',[{l:tr('common.show_me'),act:'dashLink',args:{id:l.id}}]);}}
  else if(q.k==='court'){const b=S.biz.find(y=>y.id===q.id);if(b&&!V.cf)rvCourt(d,q.w,b,0.85,RV_COURT);}
  else if(q.k==='war'&&!V.st)rvWarStart(d,q.w);}
/* Courting a carrier (or a big customer) mid-term: the rival offers it a lower price; match it (its bill drops to that
   share for the rest of its term) or let it go (it pays two months to break the contract). No answer in two weeks: it goes. */
function rvCourt(d,w,b,f,L){const V=S.rv;V.cf={id:b.id,w,f:Math.round(f*100)/100,until:d+14};V.ct[b.id]=b.te||0;const now=bizMo(b);
  toast(`${rvIcon(w)} ${rvHead(L,'cf|'+b.name+'|'+d,{rival:esc(rvName(w)),name:esc(b.name),price:fmt$(now*V.cf.f),p:pct(1-V.cf.f)})}<br>${tr('rivals.cf_choice',{date:dateStr(V.cf.until)})}`,'warn',
    [{l:tr('rivals.cf_match',{price:fmt$(now*V.cf.f)}),act:'rvCf',args:{a:'match'}},{l:tr('rivals.cf_go',{fee:fmt$(now*2)}),act:'rvCf',args:{a:'go'}}]);}
const rvCf=()=>{const C=S.rv&&S.rv.cf;if(!C)return null;const b=S.biz.find(y=>y.id===C.id);return b?{...C,b}:null;};
// Your carriers on routes the rivals have lit: one of them is courted every month or so (the one that pays most).
function rvCourtDay(d){const V=S.rv;if(V.cf){const C=rvCf();if(!C||!rvLive(C.w)){V.cf=null;return;}if(d>=C.until)rvCfEnd(false);return;}
  if(d<V.cx)return;V.cx=d+28+Math.floor(rvU('cx|'+d)*24);const m=rvEdges(),ids=new Map();for(const l of S.links)if(l.kind==='df')ids.set(l.id,l);
  let best=null,bk=0;for(const b of S.biz){if(!RV_FIB.includes(b.type)||!clOn(b)||capPend(b)||V.ct[b.id]===b.te||!(b.te-d>40))continue;const l=ids.get(b.link);if(!l)continue;
    const e=m.get(edgeKey(l));if(!e)continue;const v=bizMo(b);if(v>bk){bk=v;best={b,l,e};}}
  if(!best)return;const {b,l,e}=best,w=e.ws[Math.floor(rvU('cfw|'+b.name+'|'+d)*e.ws.length)],p=b.type==='mwave'?cmWP(b.g):'w400';
  rvCourt(d,w,b,clamp(rvRtF(l.a,l.b,p)-0.05,0.55,0.9),RV_CF_H);}
// Matched, or let go (or no answer).
function rvCfEnd(match){const V=S.rv,C=rvCf();V.cf=null;if(!C)return;const {b,w}=C,x=V.r[w],v={rival:esc(rvName(w)),name:esc(b.name)};
  if(match){b.rate=Math.max(1,Math.round(b.rate*C.f));V.mc++;rvSk(w,false);x.mood=Math.max(0,x.mood-3);x.bt++;toast(tr('rivals.cf_kept',{...v,price:fmt$(bizMo(b))}),'good');return;}
  const fee=Math.round(bizMo(b)*2);S.cash+=fee;RV_TAKE=w;clGone(b,'cheap');RV_TAKE=-1;x.lt++;x.n++;x.mood=Math.min(100,x.mood+4);rvSk(w,true);
  toast(`${rvIcon(w)} ${rvHead(RV_CF_GONE,'cg|'+b.name,{...v,fee:fmt$(fee)})}`,'bad');}
/* The supply chain: a rival corners a kind of hardware (your price goes up, a new dig waits longer), then often dumps
   its surplus cheap. A price lock with your vendor (30-supply-chain.js) or reserving your allocation covers you. */
function rvCorner(d,w,k){const V=S.rv;if(V.hw||!rvLive(w))return;const n=40+Math.floor(rvU('hn|'+d)*30);V.hw={k,w,until:d+n,mul:Math.round((1.3+0.25*rvU('hm|'+d))*100)/100,ph:'c'};
  toast(`${rvIcon(w)} ${rvHead(RV_HW[k],'hw|'+k+'|'+d,{rival:esc(rvName(w)),p:pct(V.hw.mul-1),n})}${hwLock()?'<br>'+tr('supply_chain.your_price_lock_covers_you_until',{date:dateStr(hwLock().until)}):''}`,hwLock()?'':'warn',
    hwLock()?[]:[{l:tr('rivals.hw_reserve',{cost:fmt$(rvHwCost())}),act:'rvHwRes',args:{}}]);}
const rvHw=()=>{const H=S&&S.rv&&S.rv.hw;return H&&H.until>S.day&&rvOn()?H:null;};
function rvHwMul(k){const H=rvHw();if(!H||H.k!==k)return 1;return H.ph==='s'?0.75:H.res?1:H.mul;}
const rvLead=()=>{const H=rvHw();return H&&H.ph==='c'&&H.k==='build'&&!H.res&&!hwLock()?40:0;};
const rvHwCost=()=>Math.round((40000+15000*Object.keys(S.pops).length)/1000)*1000;
function rvHwDay(d){const V=S.rv,H=V.hw;if(!H||d<H.until)return;if(H.ph==='c'&&rvLive(H.w)&&rvU('su|'+H.until)<0.55){H.ph='s';H.until=d+30;delete H.res;
    toast(`${rvIcon(H.w)} ${rvHead(RV_SURPLUS,'sp|'+d,{rival:esc(rvName(H.w)),what:tr(RV_WHAT[H.k]),date:dateStr(H.until)})}`,'good');return;}V.hw=null;}
// Cable ships: a rival laying subsea glass books the club ship nearest to it for a month or so; a cut of yours in that
// club's waters waits for another ship, or a private charter (50-cable-ships.js).
function rvBookShip(d,w,c){const V=S.rv;if(V.sh&&V.sh.until>d)return;const ss=SHIPS.filter(s=>s.club!=='prv'&&CITY[s.home]&&shipFree(s));if(!ss.length)return;
  const s=ss.sort((p,q)=>kmBetween(c,p.home)-kmBetween(c,q.home)||(p.id<q.id?-1:1))[0];V.sh={id:s.id,w,until:d+25+Math.floor(rvU('sh|'+d)*20)};
  if(S.links.some(l=>l.sub))toast(`${rvIcon(w)} ${rvHead(RV_SHIP,'shh|'+d,{rival:esc(rvName(w)),ship:s.n,date:dateStr(V.sh.until)})}`,'warn');}
const rvShipHeld=id=>!!(S&&S.rv&&S.rv.sh&&S.rv.sh.id===id&&S.rv.sh.until>S.day&&rvOn());
/* Momentum, once a day: an overreach catches up with a cocky rival (it stumbles, and may sell that fiber off); a
   desperate one (a losing streak, or no confidence left) reaches for a fire sale or a stunt, at most every four months. */
function rvFsOk(L){return L.k==='df'&&L.d<=S.day&&(S.pops[L.a]||S.pops[L.b])&&dfAllowed(L.a,L.b)&&!S.links.some(l=>l.kind==='df'&&edgeKey(l)===L.a+'|'+L.b);}
function rvSale(d,w,L){const V=S.rv;if(V.fs||!rvFsOk(L))return false;const km=landKm(L.a,L.b);
  V.fs={w,a:L.a,b:L.b,km,price:Math.round(dfBuildCost(km)*0.4/1000)*1000+10000,until:d+30};return true;}
function rvMomentum(d,w){const V=S.rv,x=V.r[w],v={rival:esc(rvName(w))};
  for(const L of x.l)if(L.o&&d>=L.o){delete L.o;x.mood=Math.max(0,x.mood-20);x.sk=-2;const fs=rvSale(d,w,L);
    toast(`${rvIcon(w)} ${rvHead(RV_TRIP,'tr|'+w+'|'+d,{...v,a:CITY[L.a].name,b:CITY[L.b].name})}${fs?'<br>'+tr('rivals.fs_line',{a:CITY[L.a].name,b:CITY[L.b].name,price:fmt$(V.fs.price),date:dateStr(V.fs.until)}):''}`,fs?'goal':'',
      fs?[{l:tr('rivals.fs_buy',{price:fmt$(V.fs.price)}),act:'rvFsBuy',args:{}}]:[]);break;}
  if(rvForm(x)!==-1||d<(x.dp||0))return;x.dp=d+120;const L=x.l.slice().reverse().find(rvFsOk),fs=!!L&&rvSale(d,w,L);
  if(!fs){V.dw=w;V.nx=Math.min(V.nx,d+3);}
  toast(`${rvIcon(w)} ${rvHead(RV_DESP_H,'ds|'+w+'|'+d,v)}${fs?'<br>'+tr('rivals.fs_line',{a:CITY[L.a].name,b:CITY[L.b].name,price:fmt$(V.fs.price),date:dateStr(V.fs.until)}):''}`,fs?'goal':'warn',
    fs?[{l:tr('rivals.fs_buy',{price:fmt$(V.fs.price)}),act:'rvFsBuy',args:{}}]:[]);}
const rvFs=()=>{const F=S&&S.rv&&S.rv.fs;return F&&F.until>S.day&&rvOn()?F:null;};
// Buying a fire sale: the rival's fiber becomes yours, lit by nothing yet, with a POP at the far end if you need one.
function rvFsTake(){const F=rvFs();if(!F)return false;const {a,b}=S.pops[F.a]?F:{a:F.b,b:F.a},km=F.km;
  const sys=['roadm','lite'].find(y=>DF_SYS[y]&&techOk('sys',y,DF_SYS[y].lvl)&&sysSpanOk(y,km))||'lite';if(!spend(F.price))return false;
  if(!S.pops[b]&&!osOn(b)){S.pops[b]={day:S.day,bb:null,boost:0,down:0,routers:1,gen:false,rgen:0};popStdApply(b);}
  const id=uid(),l={id,a,b,kind:'df',own:true,sys,ch:[],km,sub:false,cable:null,mo:Math.round(km*0.15),trench:id,cut:0,day:S.day,ready:S.day,spares:false};if(optRw())l.sysP=[sys];
  S.links.push(l);tplApply(l);const x=S.rv.r[F.w];x.l=x.l.filter(L=>!(L.a===F.a&&L.b===F.b));if(RV_ROSTER[x.k].bust)x.cash+=F.price;rvSk(F.w,false);S.rv.fs=null;return true;}
/* The day, from rvDay: builds, answers, courting, momentum, the supply chain. Cheap: a few comparisons per rival. */
function rvMovesDay(d){const V=S.rv;rvSpot(d);
  // Form fades: a streak loses a step every month nothing happens to it.
  V.r.forEach((x,w)=>{if(x.out)return;if(d%30===0&&x.sk)x.sk-=Math.sign(x.sk);if(d>=x.lk)rvBuild(d,w);
    for(const L of x.l)if(L.c&&L.d===d)toast(`${rvIcon(w)} ${rvHead(RV_LIT,'lt|'+w+'|'+L.a+L.b,{rival:esc(rvName(w)),a:CITY[L.a].name,b:CITY[L.b].name,p:pct(1-rvRtF(L.a,L.b))})}`,'bad');
    rvMomentum(d,w);});
  rvAnswer(d);rvCourtDay(d);rvHwDay(d);
  if(V.fs&&V.fs.until<=d)V.fs=null;if(V.sh&&V.sh.until<=d)V.sh=null;for(const c in V.ctc)if(V.ctc[c]<=d)delete V.ctc[c];}
// Saves: a rival's links and streak (an older save seeds its links from its footprint), and the rest of the state.
function rvFixNet(x0,o,day){const L=Array.isArray(x0.l)?x0.l:null;o.sk=clamp(Math.round(+x0.sk||0),-8,8);o.lk=Number.isFinite(+x0.lk)?Math.round(+x0.lk):day+rvNet0(o).lp;
  if(Number.isFinite(+x0.dp))o.dp=Math.round(+x0.dp);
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
  if(Number.isInteger(V.dw)&&V.dw>=0&&V.dw<3)R.dw=V.dw;}
