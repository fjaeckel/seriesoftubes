/* ---------- Wholesale: named networks buy transit from you ----------
   A Normal game's challenge option. Everything here asks txOn() first, so a classic game never takes these paths.
   A Hyperscaler sells cloud only (M7): picked after the start, it switches the option off. */
const txOn=()=>modeOn('wholesale')&&!hyper();
// The wholesale rule: how far under the street price you sell. The bar: the share of traffic under which Selective refuses.
const TX_CUT=[0,0.10,0.20,0.30],TX_BAR=[0.001,0.003,0.01];
// Gbps a network buys per unit of its traffic share (0.15% buys about 200 Gbps); prospects open at once; days a network
// will not ask again after you declined it or let its offer expire.
const TX_VOL=133e3,TX_OPEN=3,TX_NO_DECLINE=180,TX_NO_EXPIRE=90;
// A transit customer: one of the networks on the map (net: its id), an ordinary S.biz entry with city, bw and rate.
Object.assign(BIZ_T,{tcust:{l:tr('transit_market.transit_customer_a_network_on_the_map'),opts:[100,200,400,800],rate:15,lv:2,net:true}});
/* The market's state (S.tx), all sparse: m a network's mood towards you (md −100..100)
   and grudge (gu until, gw why, ga the day it takes effect, a notice running until then), na (no peering or PNI ask
   until), sg (the day it last signed with you, kept a year: 47-price-cuts.js) and sr ($ per Gbps you pay it for the traffic
   over its ratio) with sl (the days its notice had left: 48-peering-disputes.js); war a seller's losses to you in a city ('seller|city': n in the last year, d the last, p its cut); ask the
   open peering and PNI requests; ovr your exceptions (k 'peer' admitted despite the policy, 'cut' depeered); sl the
   game's salt, fixed on its first market day (45-net-ledger.js). */
const TX_ASK=3,TX_WAR_STEP=0.1,TX_WAR_MAX=0.3,TX_GW=['dep','hike','ratio','vol','fee','push'],TX_ASK_K=['peer','pni'],TX_OVR_K=['peer','cut'];
/* The settings on the policy card, S.tx.pp: r the reach of Only on my exchange (0..2),
   pni the terms of a PNI a network asks for, pf the paid level (TX_PNIF, $ a month), mf the member price level (TX_IXL),
   ms the pricing style of your exchanges, pdb the day the PearingDB listing started (0 none), tr transit (the intern
   steps), sell whether networks may ask to buy transit (49-transit-sales.js). */
const TX_PNI=['free','share','paid','ix'],TX_MS=['list','dk'],TX_TR=['keep','backup','free'],TX_PNIF=[2000,5000,10000],TX_IXL=[0.6,1,1.6];
// A paid PNI's price at level i: a fee is weighed against the transit it saves, so it moves with transit in Real economics.
const txPnif=i=>TX_PNIF[i]*(realEco()?TX_MUL:1);
// Declined by the policy, kept 30 days (at most 20); a DE-KICKS style harmonisation's cap; Tier 1 held: days to hold, days of grace.
const TX_DL=20,TX_DL_D=30,TX_DKH_MAX=2,T1_HOLD=30,T1_GRACE=14;
const txPpNew=()=>({r:0,pni:'share',pf:0,mf:1,ms:'list',pdb:0,tr:'keep',sell:'on'});
/* More sparse state: ixw public exchanges' cuts against your exchange ({'<exchange>': {n, d, p}}, as war);
   dl the networks the policy declined ({net, k, d}); tw the transit policy's watch and waits by city ({w, b, f, u, g}: 49-transit-policy.js);
   t1 Tier 1 held (r days held, m days in a row missed, l the day it was lost); tb the day the next Tier 1 tender may come (0 none yet). */
const txNew=()=>({cut:0,bar:0,no:{},m:{},war:{},ask:[],ovr:{},pp:txPpNew(),ixw:{},dl:[],tw:{},t1:{r:0,m:0,l:0},tb:0,po:-1});
const txObj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
// Is this save a Wholesale game (read from the raw save, as sanitize() will settle it)? txOn() for a save not yet loaded.
const txSaveOn=s=>{const r=s.rules;return s.mode==='normal'&&!s.scn&&!!r&&typeof r==='object'&&Array.isArray(r.mods)&&r.mods.includes('wholesale')&&s.charter!=='hyper';};
// Money in a save: a positive whole number of dollars up to $10M, else 0.
const txAmt=v=>v>0?Math.min(1e7,Math.round(+v)):0;
// A public exchange: a city's own, or a rival one (city~n). Your own rival exchange next to one (city~you) is not.
const txPubIx=x=>own(XIXM,x)||isCity(x)&&!!CITY[x].ix;
function txFix(s){const o=txObj(s.tx),n=txNew(),day=s.day|0,ws=txSaveOn(s),ok=k=>isNet(k)&&!NET[k].fed&&!(s.merged&&typeof s.merged==='object'&&isFinite(s.merged[k]));
  n.cut=int(o.cut,0,TX_CUT.length-1,0);n.bar=int(o.bar,0,TX_BAR.length-1,0);
  for(const k of Object.keys(txObj(o.no)))if(isNet(k)&&Number.isFinite(o.no[k]))n.no[k]=Math.round(o.no[k]);
  // A mood back at 0 with every day past is no entry at all.
  for(const [k,e] of Object.entries(txObj(o.m))){if(!ok(k)||!e||typeof e!=='object')continue;const x={md:int(e.md,-100,100,0)};
    if(e.gu>day&&TX_GW.includes(e.gw)){x.gu=int(e.gu,day+1,day+1e4,day+1);x.gw=e.gw;if(e.ga>day)x.ga=int(e.ga,day+1,x.gu,day+1);}
    if(e.na>day)x.na=int(e.na,day+1,day+1e4,day+1);if(day-e.sg<TX_WAR_HOLD)x.sg=int(e.sg,day-TX_WAR_HOLD+1,day,day);
    if(ws&&e.sr>0){x.sr=txC(clamp(num(e.sr),0.01,1e5));x.sl=int(e.sl,0,TX_NOTICE,TX_NOTICE);}if(x.md||x.gu||x.na||'sg' in x||x.sr)n.m[k]=x;}
  // A cut stays only where its seller still sells.
  for(const [k,e] of Object.entries(txObj(o.war))){const [sl,c,z]=k.split('|');if(z!==undefined||!isNet(sl)||!isCity(c)||!sellsAt(NET[sl],c)||!e||typeof e!=='object')continue;
    const x={n:int(e.n,0,99,0),d:int(e.d,0,day,0),p:Math.round(clamp(num(e.p),0,TX_WAR_MAX)*100)/100};if(x.n||x.p)n.war[k]=x;}
  if(Array.isArray(o.ask))for(const a of o.ask){if(n.ask.length>=TX_ASK)break;
    if(a&&typeof a==='object'&&typeof a.id==='string'&&a.id.length<40&&ok(a.net)&&TX_ASK_K.includes(a.k)&&isIx(a.city)&&Number.isFinite(a.exp)&&!n.ask.some(b=>b.id===a.id||b.net===a.net&&b.k===a.k))
      n.ask.push({id:a.id,net:a.net,k:a.k,city:a.city,exp:Math.round(a.exp),g:Math.max(0,num(a.g)),r:Math.max(0,Math.round(num(a.r)))});}
  for(const [k,e] of Object.entries(txObj(o.ovr)))if(ok(k)&&e&&TX_OVR_K.includes(e.k))n.ovr[k]={k:e.k,d:int(e.d,0,day,0)};
  if(typeof o.sl==='string'&&o.sl&&o.sl.length<=120)n.sl=o.sl;
  txFix2(s,o,n,day,ws,ok);s.tx=n;}
// The policy card's state and what hangs on it: unknown settings back to their defaults, days clamped,
// nothing that points at a city, exchange or network that is not there; none of the sparse parts in a classic game.
function txFix2(s,o,n,day,ws,ok){const p=txObj(o.pp),P=n.pp;
  P.r=int(p.r,0,2,0);P.pni=TX_PNI.includes(p.pni)?p.pni:'share';P.pf=int(p.pf,0,TX_PNIF.length-1,0);P.mf=int(p.mf,0,TX_IXL.length-1,1);
  P.ms=TX_MS.includes(p.ms)?p.ms:'list';P.pdb=int(p.pdb,0,day,0);P.tr=TX_TR.includes(p.tr)?p.tr:'keep';P.sell=TX_SELL.includes(p.sell)?p.sell:'on';
  // A cut stays only on a public exchange that is there.
  for(const [k,e] of Object.entries(txObj(o.ixw))){if(!txPubIx(k)||!e||typeof e!=='object')continue;
    const x={n:int(e.n,0,99,0),d:int(e.d,0,day,0),p:Math.round(clamp(num(e.p),0,TX_WAR_MAX)*100)/100};if(x.n||x.p)n.ixw[k]=x;}
  if(Array.isArray(o.dl))for(const e of o.dl.slice(-TX_DL))if(e&&typeof e==='object'&&ok(e.net)&&TX_ASK_K.includes(e.k)&&Number.isFinite(e.d)&&e.d>day-TX_DL_D&&e.d<=day)n.dl.push({net:e.net,k:e.k,d:Math.round(e.d)});
  // The transit policy waits only where you have a POP; a watch and a wait last a year at most.
  for(const [c,e] of Object.entries(txObj(o.tw))){if(!isCity(c)||!s.pops[c]||!e||typeof e!=='object')continue;
    const x={w:int(e.w,0,day+365,0),b:int(e.b,0,day+365,0),f:int(e.f,0,8,0)},u=int(e.u,0,9,0),g=Math.round(clamp(num(e.g),0,1e6));
    // u: days in a row under the bar (the watch's or the fall's), g: the transit peak (Gbps) the policy cancelled there.
    if(u)x.u=u;if(g>0)x.g=g;if(x.w>day||x.b>day||x.f||x.u||x.g)n.tw[c]=x;}
  // Tier 1 held: a save from before that has won holds it already, and can lose it only by the grace rule.
  const t=o.t1&&typeof o.t1==='object'&&!Array.isArray(o.t1)?o.t1:null;
  n.t1={r:t?int(t.r,0,T1_HOLD,0):ws&&s.won===true?T1_HOLD:0,m:t?int(t.m,0,T1_GRACE+1,0):0,l:t&&t.l>0&&t.l<=day?Math.round(t.l):0};
  n.tb=int(o.tb,0,day+365,0);n.po=int(o.po,-1,day,-1);
  // A tender is offered only while Tier 1 is held (its customers stay through the cure, 49-transit-policy.js).
  if(!(n.t1.r>=T1_HOLD&&n.t1.m<=T1_GRACE))s.offers=s.offers.filter(b=>!(BIZ_T[b.type]&&BIZ_T[b.type].t1));
  // On your exchanges: members' join days (an older save's members joined today, so none leaves in its first 90 days),
  // the members that keep the flat MYIX_FEE (f: an older save's, while the price is still market at the list, so the
  // update starts no exodus), the days networks left it (kept a year, not for members) and DE-KICKS style (only while
  // it is the style).
  for(const m of Object.values(s.myIx)){if(!ws){delete m.j;delete m.f;delete m.lv;delete m.dk;continue;}
    const J=txObj(m.j),j={},F=Array.isArray(m.f)?m.f:[],f=P.mf===1&&P.ms==='list'?m.members.filter(id=>!(id in J)||F.includes(id)):[];
    for(const id of m.members)j[id]=int(J[id],0,day,day);if(m.members.length)m.j=j;else delete m.j;if(f.length)m.f=f;else delete m.f;
    const V=txObj(m.lv),lv={};for(const [id,v] of Object.entries(V))if(isNet(id)&&!m.members.includes(id)&&Number.isFinite(v)&&v<=day&&day-v<TX_WAR_HOLD)lv[id]=Math.round(v);if(Object.keys(lv).length)m.lv=lv;else delete m.lv;
    const k=m.dk;if(P.ms!=='dk'||!k||typeof k!=='object'){delete m.dk;continue;}const add=[];
    if(Array.isArray(k.add))for(const a of k.add)if(add.length<3&&a&&DK_ADDONS.some(d=>d[0]===a.n)&&!add.some(b=>b.n===a.n))add.push({n:a.n,mo:int(a.mo,300,1500,300),d:int(a.d,0,day,day)});
    m.dk={h:Math.round(clamp(num(k.h,1),1,TX_DKH_MAX)*1000)/1000,add};}
  // Your exchange next to a public one: what pointed at one that did not load goes with it.
  for(const k of ['ixp','rs','ixn','ixPref','ixSite'])for(const x of Object.keys(s[k]||{}))if(ixRiv(x)&&!s.myIx[x])delete s[k][x];
  for(const k of Object.keys(s.peers))if(ixRiv(k)&&!s.myIx[k.split('@')[1]])delete s.peers[k];
  // A PNI's fee ($ a month) and the day its network stops using it (q); the transit policy's mark on a backup port (tp).
  for(const x of s.pni){if('fee' in x){const v=txAmt(x.fee);if(ws&&v)x.fee=v;else delete x.fee;}if('q' in x){if(ws&&Number.isFinite(+x.q)&&+x.q>=0)x.q=Math.min(Math.round(+x.q),day+365);else delete x.q;}}
  for(const x of s.transit)if('tp' in x&&!(ws&&x.tp===1&&x.pref==='low'))delete x.tp;}
/* A save's transit customers and prospects (sanitize(), right after the customer lists, before anything points at them).
   Only a Wholesale game that is not a Hyperscaler has them (read from the raw save as sanitize() will settle it: a
   Hyperscaler sells cloud only and picks its charter before customers come). Each names a network on the map, not merged
   away nor another player's, in a known city at a real Gbps and price, and a network buys or asks once. A Tier 1
   tender (flag t1) is a Wholesale kind too. */
function txBizFix(s){const on=txSaveOn(s),
  gone=id=>!!(s.merged&&typeof s.merged==='object'&&isFinite(s.merged[id])),seen=new Set(),
  ok=b=>(on||!BIZ_T[b.type].t1)&&(b.type!=='tcust'||on&&isNet(b.net)&&!NET[b.net].fed&&!gone(b.net)&&isCity(b.city)&&b.bw>0&&b.rate>0&&!seen.has(b.net)&&!!seen.add(b.net));
  s.biz=s.biz.filter(ok);s.offers=s.offers.filter(ok);
  // A transit customer's port on your router (49-transit-sales.js), in a Wholesale save only.
  for(const b of s.biz)if('pt' in b){const p=on&&b.type==='tcust'?txPortFix(b.pt):null;if(p)b.pt=p;else delete b.pt;}}
/* Street price: what a network would pay per Gbps a month to buy transit in a city on its own, from the
   cheapest seller there at the price you see, times its size. Not the bandwidth market (mkt()): your transit ignores it too. */
// Per Gbps a small buyer pays more than a big one: 4× at 1G to 1× at 100G, 0.85× from 400G, on log(bw).
// TX_REF: a city's street price on the map and the panels is a 10G network's.
const TX_SZ=[[1,4],[5,2.5],[10,1.6],[100,1],[400,0.85]],TX_REF=10;
function txSize(bw){const a=TX_SZ;if(!(bw>a[0][0]))return a[0][1];let i=1;while(i<a.length&&bw>=a[i][0])i++;if(i===a.length)return a[i-1][1];
  const [x0,y0]=a[i-1],[x1,y1]=a[i];return y0+(y1-y0)*Math.log(bw/x0)/Math.log(x1/x0);}
// A network never buys from itself: where it is the cheapest seller, the next one sets its price. A seller's cut there
// (47-price-cuts.js, S.tx.war) takes the street price with it, except for the seller itself.
const txStreet=(c,bw,self)=>{const t=txPx(),q=t.q[c];return q?(q[1]===self?q[2]:q[0])*txSize(bw)*(1-txCutIn(t,c,self)):0;};
// The deepest cut in a city from the day's table, leaving out one seller.
const txCutIn=(t,c,not)=>{const w=t.w[c];let p=0;if(w)for(const [s,x] of w)if(s!==not&&x>p)p=x;return p;};
/* What seller s charges a buyer of bw Gbps in city c: its own price at that size, or, where it cuts, under
   the cheapest seller there by its cut. */
function txSeller(s,c,bw){const n=NET[s];if(!n||!sellsAt(n,c))return txStreet(c,bw,null);const t=txPx(),v=transitPerG(n,c,premOnlyAt(n,c))*S.priceMul*txSize(bw),
  e=S.tx&&S.tx.war&&S.tx.war[s+'|'+c];return e&&e.p>0?Math.min(v,(t.q[c]?t.q[c][0]:v/txSize(bw))*txSize(bw))*(1-e.p):v;}
const txQuote=(c,bw,self)=>txStreet(c,bw,self)*(1-TX_CUT[S.tx?S.tx.cut:0]);
const street=c=>txStreet(c,TX_REF,null);
// Prices are signed and shown to the cent: a big buyer's street price is a few dollars.
const txC=v=>Math.round(v*100)/100,txFmt=v=>'$'+txC(v).toFixed(2);
/* The cheapest two sellers of every city and its street price; the panels and quotes only read it. q: [cheapest, its id,
   the next] per city; p: the street price; lo/hi: the cheapest and the dearest. Where nobody (else) sells, a network
   hauls from the cheapest carrier anywhere at the city's prices. The sellers' own prices do not move in a game (who
   sells where, and S.priceMul, set at its start), so q is worked out once a game (a new or loaded one is a new S); the
   cuts and the street prices once a day (txDay), on first read after a load and when a cut changes. */
let TXPX=null;
function txSellers(pm){const q={};
  const put=(n,c)=>{if(!sellsAt(n,c))return;const v=transitPerG(n,c,premOnlyAt(n,c))*pm,x=q[c]||(q[c]=[Infinity,null,Infinity]);
    if(v<x[0]){x[2]=x[0];x[0]=v;x[1]=n.id;}else if(v<x[2])x[2]=v;};
  const sell=NETS.filter(n=>n.price&&!n.fed),fr={},far=c=>{const g=CITY[c].reg;// transitPerG(n,c,false) is the region's price times the city's
    if(!(g in fr))fr[g]=sell.reduce((a,n)=>Math.min(a,n.price*((n.far&&n.far[g])||1)),Infinity);return fr[g]*regionMult(c)*pm;};
  for(const n of sell){for(const c of n.pops)put(n,c);if(n.premOnly)for(const c of n.premOnly)if(!n.pops.includes(c))put(n,c);}
  for(const C of CITIES){const x=q[C.id];if(!x){const f=far(C.id);q[C.id]=[f,null,f];}else if(x[2]===Infinity)x[2]=far(C.id);}
  return q;}
function txPx(force){const T=TXPX&&TXPX.s===S?TXPX:null;if(!force&&T&&T.d===S.day)return T;
  const pm=S.priceMul,q=T&&T.pm===pm?T.q:txSellers(pm),p={};let lo=Infinity,hi=0;
  // w: the running cuts by city, [seller, cut] (S.tx.war); a change to a cut calls txPx(true).
  const w={},W=(S.tx&&S.tx.war)||{},t={w},sz=txSize(TX_REF);for(const k in W)if(W[k].p>0){const [s,c]=k.split('|');(w[c]||(w[c]=[])).push([s,W[k].p]);}
  for(const C of CITIES){const v=p[C.id]=q[C.id][0]*sz*(1-txCutIn(t,C.id,null));if(!C.off){lo=Math.min(lo,v);hi=Math.max(hi,v);}}
  return TXPX={s:S,d:S.day,pm,q,p,lo,hi,w};}
// Live transit customers, and the one of a network. compute() and ixSessions() ask often: kept by S.biz's identity and
// length (it only grows by push and shrinks by filter, which makes a new list).
let TXC=null;
function txcMap(){const B=S.biz;if(TXC&&TXC.b===B&&TXC.n===B.length)return TXC;const l=B.filter(b=>b.type==='tcust'),m=new Map(l.map(b=>[b.net,b]));return TXC={b:B,n:B.length,l,m};}
const txCusts=()=>txOn()?txcMap().l:[];
const txCust=id=>txOn()?txcMap().m.get(id):undefined;
// How much a network likes its upstream: -5% to +25% (a stable hash of this game and the network), the base of the
// saving it needs to move (thrIn(), 45-net-ledger.js).
const txLoyal=id=>(hstr(S.asn+'|'+id)%31-5)/100;
// The day's market step, after the day's events: today's street prices, the weekly housekeeping of prospects
// (43-transit-prospects.js), the networks whose day of the month it is (45-net-ledger.js), requests that expire (46),
// price cuts that ease (47), disputes that start or end (48), declines that drop and PNIs that stop (49-paid-peering.js),
// Tier 1 tenders (49-transit-policy.js).
function txDay(d){txPx(true);txRound(d);txLedgerDay(d);myIxDay(d);txAskDay(d);txWarDay(d);txDisputeDay(d);txPpDay(d);t1bDay(d);}
