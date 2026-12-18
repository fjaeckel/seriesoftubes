/* ---------- Rival ISPs: actions (60-features/38-rival-isps.js) ----------
   Matching a bid, answering a price war or a depeering threat, buying a bust rival's customers. */
Object.assign(ACT,{
 // Sign an offer a rival bid on: at your price when you fit better, at the rival's otherwise (the accept below does it).
 rvMatch:({id}={})=>{if(!rvOn()||!S.offers.some(o=>o.id===id))return;ACT.accept({id});},
 // A price war: match it (on 1, its cut off what your customers there pay until it ends) or stop matching (on 0).
 rvWar:({on}={})=>{const P=rvOn()&&rvStunt();if(!P||P.k!=='war'||P.until<=S.day)return;P.m=on?1:0;rvBbDirty();const v={rival:esc(rvName(P.w)),reg:REG[P.reg],p:pct(P.f),date:dateStr(P.until)};
   toast(P.m?tr('rivals.matched_war',v):tr('rivals.ignored_war',v),P.m?'good':'');after();},
 // A depeering threat: pay its fee, reroute through transit (cheaper, and your customers there notice), or call its bluff.
 rvDepeer:({a}={})=>{const P=rvOn()&&rvStunt();if(!P||P.k!=='dp'||P.ph!=='ask')return;const C=rvDpCost(),v={rival:esc(rvName(P.w)),fee:fmt$(C.fee),cost:fmt$(C.route)};
   if(a==='pay'||a==='route'){const c=a==='pay'?C.fee:C.route;if(S.cash<c){toast(tr('interface.not_enough_cash_wait_for_revenue'),'bad');sfx('err');return;}S.cash-=c;
     toast(`🔌 ${a==='pay'?tr('rivals.dp_paid',v):tr('rivals.dp_routed',v)}`,a==='pay'?'':'good');
     // Paid: peace, and a smug rival. Rerouted: it depeers all the same, but everyone is served the long way round.
     if(a==='pay'){S.rv.r[P.w].mood=Math.min(100,S.rv.r[P.w].mood+5);rvStuntEnd(S.day);}else{P.ph='off';P.rt=1;P.until=S.day+10+Math.floor(rvU('off|'+P.from)*7);rvBbDirty();}}
   else if(a==='bluff')rvCall(S.day);else return;after();},
 // Buy a bust rival's customers, or let the others have them.
 rvBuy:()=>{const B=rvOn()&&rvBust();if(!B)return;
   const {L,price}=rvBustNow(B);if(!L.length){rvBustEnd(false);after();return;}if(S.cash<price){toast(tr('rivals.takeover_no_cash',{price:fmt$(price),rival:esc(rvName(B.w))}),'bad');sfx('err');return;}
   S.cash-=price;for(const b of L){useName(b.name);S.biz.push(clSign(b));}S.rv.r.forEach((x,w)=>{if(w!==B.w&&!x.out)x.mood=Math.max(0,x.mood-10);});
   toast(trn('rivals.takeover_done',L.length,{rival:esc(rvName(B.w))}),'goal');sfx('coin');rvBustEnd(true);after();},
 // A carrier courted mid-term: match the rival's price, offer an upgrade (a month's bill; it may stay), or let it go (it pays two months to leave).
 rvCf:({a}={})=>{const C=rvOn()&&rvCf();if(!C||!['match','go','up'].includes(a))return;if(a==='up'&&S.cash<bizMo(C.b)){toast(tr('interface.not_enough_cash_wait_for_revenue'),'bad');sfx('err');return;}rvCfEnd(a);after();},
 // A rival's fire sale: its fiber becomes yours.
 rvFsBuy:()=>{const F=rvOn()&&rvFs();if(!F)return;if(S.cash<F.price){toast(tr('interface.not_enough_cash_wait_for_revenue'),'bad');sfx('err');return;}const v={rival:esc(rvName(F.w)),a:CITY[F.a].name,b:CITY[F.b].name,price:fmt$(F.price)};
   if(!rvFsTake())return;toast(tr('rivals.fs_bought',v),'goal');sfx('coin');after();},
 // The supply squeeze: reserve your allocation at a premium.
 rvHwRes:()=>{const H=rvOn()&&rvHw();if(!H||H.ph!=='c'||H.res)return;const c=rvHwCost();if(!spend(c))return;H.res=1;toast(tr('rivals.hw_reserved',{cost:fmt$(c),what:tr(RV_WHAT[H.k]),date:dateStr(H.until)}),'good');after();},
 // A rival's offer for a few of your customers: sell them (the cash now, the customers its), or keep them.
 rvSell:({a}={})=>{if(!(rvOn()&&rvOb())||!['yes','no'].includes(a))return;rvSellEnd(a==='yes');after();},
 rvPass:()=>{if(!(rvOn()&&rvBust()))return;rvBustEnd(false);after();},
 // The scoreboard (93-ui/57-rival-isps.js), a depeering threat's or a takeover's window again, the offers a rival bid on.
 rvOpen:({w}={})=>rvOpenBoard(w),
 rvAskOpen:({k}={})=>{if(rvOn()&&['dp','bust'].includes(k))rvOpenAsk(k);},
 rvDeals:()=>{if(!rvOn())return;closeModal();ACT.leftTab({t:'deals'});},
});
// An offer a rival bid on: you sign at your price when you fit better, otherwise at the rival's. Offers a rival sent
// your way (fed up with it, its outage) count as won against it.
{const f=ACT.accept;ACT.accept=a=>{const o=rvOn()&&a&&S.offers.find(x=>x.id===a.id),x=o?rvOf(o):null,from=o&&o.rvW!==undefined&&S.rv.r[o.rvW]?o.rvW:-1;if(!x&&from<0)return f(a);
  const n=S.biz.length,r0=o.rate,F=x?rvFit(o,x):null;if(F&&!F.win)o.rate=Math.min(o.rate,x.bid);f(a);
  if(S.biz.length<=n){o.rate=r0;return;}const w=x?x.w:from,R1=S.rv.r[w],v={rival:esc(rvName(w)),name:esc(o.name)};R1.bt++;rvHurt(w);R1.mood=Math.max(0,R1.mood-5);rvSk(w,false);if(F&&!F.win)S.rv.mc++;
  if(x)delete S.rv.of[o.id];if(from>=0)R1.n=Math.max(0,R1.n-1);
  // A deal won at your own price gets a line now and then (the brochure one only where the rival has no POP), not every time.
  if(F&&F.win&&rvU('bq|'+rvQ(o))>=0.35)return;
  toast(from>=0?o.rvK==='ex'?tr('rivals.won_orphan',v):tr('rivals.won_back',v):F.win?(!rvAt(o.city).includes(w)&&rvU('bb|'+rvQ(o))<0.3?tr(RV_BEAT_NOPOP,v):rvHead(RV_BEAT,'beat|'+rvQ(o),v)):tr('rivals.matched',{...v,price:fmt$(rvBill(o,o.rate))}),'good');};}
