/* ---------- Wholesale: networks come to you ----------
   On its day of the month (txDecide(), 45-net-ledger.js) a network that is not your customer takes
   the first of these that fits it: peering at an exchange you share (your policy answers; only a network the policy
   refuses waits for you), a PNI where its traffic with you outgrew the exchange, or transit (a prospect offer,
   43-transit-prospects.js). Peering and PNI requests wait in S.tx.ask, at most TX_ASK, for TX_ASK_DAYS; a no or an
   expiry keeps the network from asking for TX_NO_ASK days, and it may buy instead. Everything asks txOn() first and
   draws no Math.random. */
const TX_ASK_DAYS=30,TX_NO_ASK=90;
const txAskOf=id=>S.tx.ask.find(a=>a.net===id);
const txAskN=()=>txOn()?S.tx.ask.length:0;
// The ratio ×100 of what you send it to what it sends you, kept on the request for its card; 0 when unknown.
// 48-peering-disputes.js knows the pair.
const txAskR=n=>txPair(n).snd;
// A ratio ×100 as every line writes it before its ":1": one decimal, none on a whole number (4, 5, 2.3).
const txRat=r=>+(r/100).toFixed(1);
/* An exchange of yours where it would start a session if your policy let it, one the policy admits it at first (under
   Only on my exchange, yours). peerOk() is asked with the exception in place for the question (as txPolPreview() asks
   ixSessions() under another policy), so its own minimum, snubs and remote ports all count as they do for a session
   ordered by hand. */
function txAskIx(id){const O=S.tx.ovr,o=O[id],xs=[];O[id]={k:'peer',d:S.day};
  try{for(const x in S.ixp)if(isIx(x)&&ixMember(x,id)&&peerOk(id,'ix',x).ok)xs.push(x);}
  finally{if(o)O[id]=o;else delete O[id];}return xs.find(x=>!txRefuses(id,x))||xs[0]||null;}
// The peering desk took it: this week's tally counts the session with its own (40-peering-desk.js).
function txDeskAdd(x,d){const D=S.pdesk;if(!D||D.w!==Math.floor(d/7))return;D.a++;if(!D.ix.includes(x)&&D.ix.length<PDESK_IX)D.ix.push(x);}
// A request is filed, if fewer than TX_ASK wait: g the Gbps between you and r the ratio when it asked.
function txAskAdd(n,k,x,d){const A=S.tx.ask;if(A.length>=TX_ASK)return false;
  A.push({id:uid(),net:n.id,k,city:x,exp:d+TX_ASK_DAYS,g:Math.round((R.demTo[n.id]||0)*10)/10,r:txAskR(n)});
  toast(k==='pni'?tr('net_asks.new_pni',{net:esc(n.name),city:esc(CITY[ixCity(x)].name)}):tr('net_asks.new_peer',{net:esc(n.name),ix:esc(ixName(x)),city:esc(CITY[ixCity(x)].name)}),'',[],{a:'tab',v:'deals'});return true;}
/* Step 5 of a network's month. Peering comes first: a network that could peer for free asks for that and buys only
   after a no (na). Unlisted it asks not knowing your policy, which starts the session or declines at once
   (txAutoNo(), 49-paid-peering.js), and it weighs the rest at its next decision; listed on PearingDB it asks only
   where the policy admits it and goes on to its real choice. A PNI replaces a session it already has, so loyalty has
   no say there; it asks on the terms of your PNI setting (txPniT()) when it takes them. Then the best of what is left:
   joining your exchange (ix, the exchange market's L.g.ix and L.ix.x, myIxJoin()), a PNI on your terms (pp: where you charge or the
   policy turns it away), buying transit from you (tx); each must save more than thrIn(), peering first on a tie, and
   doing nothing (going around) is the rest. One you depeered yourself (ovr 'cut') asks for neither session nor PNI,
   but may buy. While a request or an offer of its own waits for your answer it does nothing else. */
function txChoose(n,L,d){const id=n.id;if(txAskOf(id)||S.offers.some(o=>o.net===id))return;
  const o=S.tx.ovr[id],cut=!!o&&o.k==='cut',e=S.tx.m[id],quiet=!!e&&e.na>d,buys=!!(n.up&&n.up.length),ls=txListed();
  // Tier 1s never ask at exchanges; a network that pays nobody has nothing to save.
  if(buys&&!cut&&n.type!=='t1'&&L.g.peer!=null&&L.g.peer>thrIn(id)&&!txFreeOf(id)){const x=txAskIx(id);
    if(x&&!txRefuses(id,x)){S.peers[id+'@'+x]=true;txDeskAdd(x,d);return;}
    if(x&&!quiet&&!ls){txAutoNo(n,'peer',d);return;}}
  if(L.pni&&!cut&&!quiet&&!txNotice(id)&&S.pops[L.c]&&!S.pni.some(p=>p.net===id)&&peerOk(id,'pni',L.c).ok){
    const x=Object.keys(S.ixp).find(x=>ixCity(x)===L.c&&ixSesHas(x,id)),t=txPniT(n),P=t==='paid'?txPpG(n,L):null;
    if(t==='free'||t==='share'||P&&P.g>0){if(x)txAskAdd(n,'pni',x,d);return;}
    if(!ls){txAutoNo(n,'pni',d);return;}}
  const th=Math.max(0,thrIn(id)),c=[];
  if(!cut&&L.g.ix!=null&&L.ix&&L.ix.x)c.push(['ix',L.g.ix]);
  if(!cut&&!quiet&&!txNotice(id)&&txPpOpen(n)&&txPpCan(n,L)){const P=txPpG(n,L);if(P)c.push(['pp',P.g]);}
  if(txBuys(n,L)&&txCan(n))c.push(['tx',L.g.tx]);
  let b=null;for(const x of c)if(x[1]>th&&(!b||x[1]>b[1]))b=x;if(!b)return;
  if(b[0]==='ix')myIxJoin(n,L.ix.x,d);else if(b[0]==='pp')txAskAdd(n,'pni',txPpX(n,L),d);else txOffer(n,L,d);}
/* A request nobody needs any more: the network is gone, buys from you, is in a dispute with you or was depeered
   (txDark()), gave notice, the exchange port or the POP is gone, or the session or PNI it asked for is there. */
function txAskMoot(a){const id=a.net,c=ixCity(a.city);
  if(!NET[id]||merged(id)||txCust(id)||txDark(id)||txNotice(id)||S.ixp[a.city]===undefined)return true;
  return a.k==='peer'?ixSesHas(a.city,id):!S.pops[c]||S.pni.some(p=>p.net===id&&p.city===c);}
const txAskDrop=a=>{S.tx.ask=S.tx.ask.filter(x=>x!==a);};
// A no ('decl') or an expiry ('exp'): its mood falls and it asks for no session or PNI for a while. It may still buy.
function txAskNo(a,ev){txMood(a.net,ev);txMSet(a.net,e=>{e.na=S.day+TX_NO_ASK;});txAskDrop(a);}
// From txDay(), after the day's decisions: requests nobody needs go, unanswered ones expire.
function txAskDay(d){if(!txOn())return;for(const a of S.tx.ask.slice()){if(txAskMoot(a))txAskDrop(a);else if(a.exp<=d)txAskNo(a,'exp');}}
// The PNI a request is for, quoted as an order by hand is (pniQuote()): the smallest port that takes the traffic.
function txAskPni(a){const g=Math.max(a.g,R&&R.demTo[a.net]||0);let t=pniMin(a.net);while(t+1<PORT.length&&portShown(t+1)&&PORT[t].g<g)t++;
  return pniQuote(ixCity(a.city),a.net,t);}
/* PNI cost sharing: a PNI a network asked for is shared, it pays half, or all of it when you outrank it.
   The ranks are the game's own: yours is tierLabel() (Tier 1, 2 or 3, what you are now), a network's its type. */
const txNetRank=n=>n.type==='t1'?1:n.type==='t2'?2:3;
const txAskSh=a=>+tierLabel().slice(5)<txNetRank(NET[a.net])?1:.5;
// The terms a PNI request is accepted on, by your PNI setting when you say yes: sh its share, fee its fee a month.
const txAskT=a=>{const t=txPniT(NET[a.net]);return t==='free'?{t,sh:0,fee:0}:t==='paid'?{t,sh:1,fee:txPnif(S.tx.pp.pf)}:{t:'share',sh:txAskSh(a),fee:0};};
/* Your answer (ACT.txAsk). Yes to peering starts the session, as an exception where your policy refuses the network
   (S.tx.ovr, read by txRefuses()); yes to a PNI orders it as you would by hand, you paying your part (sh on the PNI:
   its share), and a reason it cannot be ordered (no free port, no cash) leaves the request waiting. No: txAskNo(). */
function txAskAnswer(a,yes){const n=NET[a.net],v={net:esc(n.name),ix:esc(ixName(a.city)),city:esc(CITY[ixCity(a.city)].name)};
  if(txAskMoot(a)){txAskDrop(a);return;}
  if(!yes){txAskNo(a,'decl');toast(tr('net_asks.declined',v));return;}
  if(a.k==='peer'){const ex=txRefuses(a.net,a.city);if(ex)S.tx.ovr[a.net]={k:'peer',d:S.day};S.peers[a.net+'@'+a.city]=true;
    toast(ex?tr('net_asks.peered_exception',v):tr('net_asks.peered',v),'good');sfx('build');}
  else{const q=txAskPni(a);if(!q){txAskDrop(a);return;}if(q.why){toast(q.why,'bad');sfx('err');return;}
    const t=txAskT(a),sh=t.sh,c=Math.round(q.cost*(1-sh));if(c&&!spend(c))return;
    const lead=pniPlace(q),w={net:v.net,dc:esc(siteName(q.city,'a'))};if(!q.ex){const p=S.pni[S.pni.length-1];if(sh)p.sh=sh;if(t.fee)p.fee=t.fee;}
    toast(lead?tr('sites_peering_caches.pni_with_net_ordered_eta_a',{...w,eta:pniWhen(lead)}):tr('sites_peering_caches.pni_with_net_is_up_already',w),'good');}
  txMood(a.net,'yes');txAskDrop(a);}

/* ---------- the cards: the Deals tab, Transit Authority, the network's panel ---------- */
const txAskWhat=a=>a.k==='pni'?tr('net_asks.wants_pni',{city:esc(CITY[ixCity(a.city)].name)}):tr('net_asks.wants_peer',{ix:esc(ixName(a.city)),city:esc(CITY[ixCity(a.city)].name)});
const txAskBtns=a=>btn(tr('common.accept'),'txAsk',{id:a.id,yes:true},'green sm')+btn(tr('common.decline'),'txAsk',{id:a.id,yes:false},'ghost sm');
/* Why it asks: the traffic between you (and the ratio) when it asked; for peering what it buys otherwise, what peering
   saves it and whether your policy refuses it; for a PNI the port it would be, your part of an order's price, who
   pays the rest, and why it cannot be ordered today, as the city panel would say. net: in its own panel, where
   txSees() already says what it pays. */
function txAskBody(a,net){const n=NET[a.net],g=fmtG(a.g),m=x=>`<div class="meta">${x}</div>`;
  let h=m(a.r?tr('net_asks.traffic_ratio',{g,r:txRat(a.r)}):tr('net_asks.traffic',{g}));
  if(a.k==='pni'){const q=txAskPni(a);h+=m(tr('net_asks.pni_why',{ix:esc(ixName(a.city)),min:fmtG(n.minPni||0)}));
    if(q){const t=txAskT(a),sh=t.sh;h+=m(`${PORT[q.tier].n} PNI · ${tr('net_asks.you_pay',{price:`${fmt$(Math.round(q.cost*(1-sh)))} + ${tr('common.price_mo',{price:fmt$(pniMo({net:a.net,tier:q.tier,sh},0))})}`})}`)
      +m(t.fee?tr('paid_peering.ask_pays_fee',{net:esc(n.name),price:tr('common.price_mo',{price:fmt$(t.fee)})}):!sh?tr('paid_peering.ask_you_pay_all'):sh<1?tr('net_asks.pni_pays_half',{net:esc(n.name)}):tr('net_asks.pni_pays_all',{net:esc(n.name)}))+(q.why?`<p class="why">${q.why}</p>`:'');}
    return h;}
  const L=txLedger(n);if(L){const u=L.up&&NET[L.up],v={price:txFmt(L.pay),bw:fmtG(L.bw)};if(!net)h+=m(u?tr('net_ledger.pays_to',{...v,net:esc(u.name)}):tr('net_ledger.pays_far',v));
    if(L.peer>0)h+=m(tr('net_asks.peer_saves',{v:fmt$(L.peer)}));}
  return h+(txRefuses(a.net,a.city)?m(tr('net_asks.policy_refuses')):'');}
// One request: who, how long it waits, what it asks for and why, and the answers. ta: inside Transit Authority, whose
// window the network's panel would sit behind.
function txAskCard(a,ta){const n=NET[a.net],left=a.exp-S.day;
  return `<div class="row dl-o"><div class="grow"><div class="nm">${esc(n.name)} <span class="dl-d${left<=DL_SOON?' soon':''}">${tr('ui.n_d_left',{n:left})}</span></div>
    <div class="meta"><b>${txAskWhat(a)}</b></div>${txAskBody(a)}
    <div class="btns">${txAskBtns(a)}${ta?'':btn(tr('common.network_6974'),'netFocus',{id:a.net},'ghost sm')}</div></div></div>`;}
// The requests waiting, soonest to expire first: in the Deals tab (nothing when none wait) and in Transit Authority
// (ta: always there, with a line when nobody asks).
function txAsksHtml(ta){if(!txOn())return '';const A=S.tx.ask.filter(a=>NET[a.net]).sort((a,b)=>a.exp-b.exp);if(!A.length&&!ta)return '';
  const body=A.length?`<p class="note" style="margin:0 0 4px">${tr('net_asks.requests_note')}</p>`+A.map(a=>txAskCard(a,ta)).join(''):`<p class="meta" style="margin:0">${tr('net_asks.none')}</p>`;
  return ta?`<div class="panel2 ta-ask"><h3>📨 ${tr('net_asks.requests')}${A.length?` <span class="meta">${A.length}</span>`:''}</h3>${body}</div>`
    :`<h3 class="sub4">${tr('net_asks.requests')} <span class="meta">${A.length}</span></h3>${body}`;}
// In a network's panel: its open request, answered there too.
function txAskNet(n){const a=txOn()&&txAskOf(n.id);if(!a)return '';
  return `<div style="margin:0 0 8px"><div class="meta">📨 <b>${txAskWhat(a)}</b> · ${tr('ui.n_d_left',{n:a.exp-S.day})}</div>${txAskBody(a,true)}<div class="btns">${txAskBtns(a)}</div></div>`;}
